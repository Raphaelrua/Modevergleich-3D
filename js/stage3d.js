/* =====================================================================
   Stage3D – der virtuelle Anproberaum (eine gemeinsame WebGL-Leinwand,
   die zwischen den Seiten verschoben wird). Steuerung per Maus und
   Touch: Ziehen = drehen, Mausrad/Pinch = Zoom, Klick = Zone erklären.
   ===================================================================== */
'use strict';

const Stage3D = (() => {
  let canvas = null, R = null, ok = false, host = null, ro = null;
  const cam = { yaw: 0.35, pitch: 0.06, zoom: 1, auto: false };
  let cfg = { focus: null, fit: false, onPick: null, hideOthers: false };
  let items = [], meshes = [], body = null, dirty = true, sel = -1, t0 = performance.now(), lastSig = '';
  let H = 168, yChest = 120, stats = {}, defaultModel = 'calc';

  function init() {
    if (canvas) return ok;
    canvas = document.createElement('canvas'); canvas.className = 'gl3d'; canvas.setAttribute('aria-label', '3D-Avatar, mit Maus oder Finger drehbar');
    try { R = E3D.create(canvas); ok = !!R; } catch (e) { console.error(e); ok = false; }
    if (!ok) return false;
    // Steuerung
    const pts = new Map(); let drag = null, pinch = null, moved = false;
    canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetische Ereignisse */ } pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false;
      if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.zoom }; drag = null; }
      cam.auto = false; sync(); });
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.zoom = clampZ(pinch.z * d / pinch.d); moved = true; dirty = true; return; }
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; cam.yaw = drag.yaw - dx * 0.011; cam.pitch = Math.max(-0.15, Math.min(0.7, drag.pitch + dy * 0.006)); dirty = true; }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { if (!moved && drag) pickAt(e); drag = null; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clampZ(cam.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); dirty = true; }, { passive: false });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', e => { const k = e.key; if (k === 'ArrowLeft') rotate(-0.2); else if (k === 'ArrowRight') rotate(0.2); else if (k === '+') zoom(1.15); else if (k === '-') zoom(1 / 1.15); else return; e.preventDefault(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
    ro = new ResizeObserver(() => resize());
    requestAnimationFrame(loop);
    return true;
  }
  const clampZ = z => Math.max(0.8, Math.min(3.2, z));
  function resize() {
    if (!host) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const W = Math.round(w * dpr), Hh = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; dirty = true; }
  }
  function mount(el, o = {}) {
    if (!init()) { el.innerHTML = '<div class="nogl">Die 3D-Darstellung benötigt WebGL&nbsp;2. Bitte einen aktuellen Browser verwenden (Chrome, Edge, Firefox oder Safari).</div>'; return false; }
    if (host && ro) ro.unobserve(host);
    host = el; el.prepend(canvas); ro.observe(el); resize();
    cfg = { focus: null, fit: false, onPick: null, hideOthers: true, ...o };
    if (o.auto !== undefined) cam.auto = o.auto;
    if (o.resetCam) { cam.yaw = o.yaw ?? 0.35; cam.pitch = 0.06; cam.zoom = 1; }
    lastSig = ''; refresh(); return true;
  }
  /* Szene aus App-Zustand neu aufbauen (Körper + Kleidung) */
  function refresh() {
    if (!ok || !host) return;
    const st = cfg.source ? cfg.source() : null; if (!st) return;
    const useMesh = (st.model || defaultModel) === 'netz' && typeof AvatarMesh !== 'undefined' && AvatarMesh.ready;
    const sig = JSON.stringify([useMesh, st.m, st.sex, st.look, st.items.map(i => [i.pid, i.col, i.g.size, i.kind]), cfg.fit, cfg.focus, st.zones]);
    if (sig === lastSig) { dirty = true; return; }
    lastSig = sig;
    meshes.forEach(x => x.mesh.del()); meshes = [];
    const B = Avatar.build(st.m, st.sex); H = st.m.height; yChest = B.yChest;
    const skin = { color: E3D.hex2lin(st.look.skin), rough: 0.55, spec: 0.32, sheen: 0.12, skin: true, pat: 'skin', inner: 1 };
    const hairM = { color: E3D.hex2lin(st.look.hairColor), rough: 0.42, spec: 0.55, sheen: 0.3, pat: 'hair', inner: 0.9 };
    let bv, BX = B;
    let its = st.items;
    if (cfg.fit && cfg.focus) its = its.filter(i => i.pid === cfg.focus);
    const has = k => its.some(i => i.kind === k);
    if (useMesh) { // Körper-Netz statt berechneter Figur; die Kleidung wird um das Netz gebaut
      const g = AvatarMesh.geometry(B, { noFeet: has('shoes') }); bv = g.body.n; BX = g.BX;
      meshes.push({ mesh: R.mesh(g.body), mat: { ...skin, pat: 'face', color2: E3D.hex2lin(st.look.hairColor), faceK: st.sex === 'D' ? 0 : 1 }, pickId: 1 });
      g.eyes.forEach((e, i) => meshes.push({ mesh: R.mesh(e), mat: AvatarMesh.EYE_MATS[i], pickId: 1 }));
      if (!(has('bottom') || has('dress') || has('suitpants'))) meshes.push({ mesh: R.mesh(g.under[0]), mat: AvatarMesh.UNDER_MAT, pickId: 3 });
      if (g.under[1] && !(has('top') || has('dress') || has('outer'))) meshes.push({ mesh: R.mesh(g.under[1]), mat: AvatarMesh.UNDER_MAT, pickId: 3 });
    } else { const bg = Avatar.geometry(B); meshes.push({ mesh: R.mesh(bg), mat: skin, pickId: 1 }); bv = bg.n; }
    const hairGap = has('outer') ? 4.6 : has('top') || has('dress') ? 2.8 : 1.3; // lange Haare liegen über der Kleidung
    meshes.push({ mesh: R.mesh(Avatar.hair(BX, st.look.hair, useMesh, hairGap)), mat: hairM, pickId: 2 });
    const parts = TryOn.build(BX, its, { zones: st.zones, base: !useMesh });
    parts.forEach((o, i) => {
      const z = st.zones && st.zones[o.pid];
      meshes.push({ mesh: R.mesh(o.geo), mat: { ...o.mat, zc: z ? TryOn.zoneColors(z) : null }, pickId: o.pid === cfg.focus ? 10 : 3, pid: o.pid });
    });
    items = its; dirty = true;
    stats = { meshes: meshes.length, items: its.map(i => ({ pid: i.pid, kind: i.kind, col: i.col, size: i.g.size })), bodyVerts: bv, fit: cfg.fit, belly: B.torso.sample(B.yBelly), height: B.H };
  }
  function camState() {
    if (cfg.camFn) return cfg.camFn(H, cam);
    const aspect = canvas.width / Math.max(1, canvas.height), fov = 0.62;
    const needH = H * 0.64, needW = 52 / Math.max(0.3, aspect);
    const d = Math.max(needH, needW) / Math.tan(fov / 2) / cam.zoom;
    const z = (cam.zoom - 0.8) / 2.4;
    const ty = H * 0.5 + (yChest - H * 0.5 + 6) * Math.min(1, z * 1.6);
    const eye = [Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, ty + Math.sin(cam.pitch) * d, Math.cos(cam.yaw) * Math.cos(cam.pitch) * d];
    return { eye, target: [0, ty, 0], fov };
  }
  function loop() {
    requestAnimationFrame(loop);
    if (!ok || !host || !document.body.contains(canvas)) return;
    if (cam.auto) { cam.yaw += 0.006; dirty = true; }
    const pulse = cfg.fit && sel > 0;
    if (!dirty && !pulse) return;
    const c = camState();
    R.render({ items: meshes, cam: { eye: c.eye, target: c.target }, fov: c.fov, fit: cfg.fit, sel, time: (performance.now() - t0) / 1000 });
    dirty = false;
    if (cfg.onCam) cfg.onCam(cam);
  }
  function pickAt(e) {
    if (!cfg.onPick) return;
    const r = canvas.getBoundingClientRect(), sx = canvas.width / r.width;
    const c = camState();
    const res = R.pick({ items: meshes, cam: { eye: c.eye, target: c.target }, fov: c.fov }, (e.clientX - r.left) * sx, (e.clientY - r.top) * sx);
    cfg.onPick(res, e);
  }
  function view(name) { cam.auto = false; cam.yaw = { front: 0, side: Math.PI / 2, back: Math.PI, three: 0.5 }[name] ?? 0; cam.pitch = 0.06; dirty = true; sync(); }
  function rotate(a) { cam.auto = false; cam.yaw += a; dirty = true; sync(); }
  function zoom(f) { cam.zoom = clampZ(cam.zoom * f); dirty = true; }
  function reset() { cam.yaw = 0.35; cam.pitch = 0.06; cam.zoom = 1; cam.auto = false; dirty = true; sync(); }
  function setAuto(v) { cam.auto = v; dirty = true; sync(); }
  function setFit(v) { cfg.fit = v; sel = -1; lastSig = ''; refresh(); }
  function setSel(z) { sel = z; dirty = true; }
  function sync() { if (cfg.onCam) cfg.onCam(cam); }
  return { mount, refresh, view, rotate, zoom, reset, setAuto, setFit, setSel, get ok() { return ok; }, get stats() { return stats; }, cam, get cfg() { return cfg; }, setModel(v) { defaultModel = v; lastSig = ''; refresh(); } };
})();
