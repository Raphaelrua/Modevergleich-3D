/* =====================================================================
   AvatarMesh – Probe: fertiges Körper-Netz (aus body-mesh-data.js) statt
   der berechneten Figur. Das Netz wird nach den Körpermassen verformt:
   Längen über Stützhöhen, Umfänge über Verhältnisse zu den Umfängen des
   Netzes, Beine auf die Beinachsen des Avatars gesetzt, Arme entlang
   der Armhaltung des Avatars nach unten gelegt.
   Nur der Körper – Kleidung ist in diesem Modus noch nicht angepasst.
   ===================================================================== */
'use strict';

const AvatarMesh = (() => {
  if (typeof BODY_MESH_DATA === 'undefined') return { ready: false };
  const { add, scl, sub, norm, cross, dot } = E3D.V3;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const dec = (b64, T) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); };
  const P0 = dec(BODY_MESH_DATA.pos, Float32Array), I0 = dec(BODY_MESH_DATA.idx, Uint16Array), NV = P0.length / 3;
  const Z0 = -0.055; // Körperachse des Netzes (Tiefe)

  /* Körperteile: 0 Kopf · 1 Rumpf · 2 Arm · 3 Bein · 4 Hand · 5 Fuss */
  const part = new Int8Array(NV);
  for (let i = 0; i < NV; i++) {
    const a = Math.abs(P0[i * 3]), f = P0[i * 3 + 1] / 1.75; let p = 1;
    if (f > 0.86) p = 0; else if (f < 0.045) p = 5; else if (f < 0.485) p = 3;
    if (p === 1 && f >= 0.55 && f <= 0.88 && a > (f > 0.70 ? 0.178 : 0.20)) p = 2; // ab Achselhöhe gehört die ganze Schulterkappe zum Arm und dreht anteilig mit
    if (p === 2 && a > 0.46) p = 4;
    part[i] = p;
  }
  /* Doppelte Punkte (Texturnähte) zusammenfassen, damit die Normalen nahtlos sind */
  const wid = new Int32Array(NV); let NW = 0;
  { const map = new Map(); for (let i = 0; i < NV; i++) { const k = Math.round(P0[i * 3] * 1e5) + '_' + Math.round(P0[i * 3 + 1] * 1e5) + '_' + Math.round(P0[i * 3 + 2] * 1e5); let w = map.get(k); if (w === undefined) { w = NW++; map.set(k, w); } wid[i] = w; } }
  function normalsOf(P) {
    const A = new Float32Array(NW * 3);
    for (let t = 0; t < I0.length; t += 3) {
      const a = I0[t] * 3, b = I0[t + 1] * 3, c = I0[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const v of [I0[t], I0[t + 1], I0[t + 2]]) { const w = wid[v] * 3; A[w] += nx; A[w + 1] += ny; A[w + 2] += nz; }
    }
    const N = new Float32Array(NV * 3);
    for (let i = 0; i < NV; i++) { const w = wid[i] * 3, l = Math.hypot(A[w], A[w + 1], A[w + 2]) || 1; N[i * 3] = A[w] / l; N[i * 3 + 1] = A[w + 1] / l; N[i * 3 + 2] = A[w + 2] / l; }
    return N;
  }
  const N0 = normalsOf(P0);

  /* Beinachse des Netzes je Höhe (Mitte in x und z), aus den Punkten gemessen */
  const LEG = (() => {
    const step = 0.02, n = 48, cx = new Float32Array(n), cz = new Float32Array(n), mn = [], mx = [];
    for (let k = 0; k < n; k++) mn.push([9, 9]), mx.push([-9, -9]);
    for (let i = 0; i < NV; i++) {
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; if (x < 0.005 || part[i] === 2 || part[i] === 4 || part[i] === 0) continue;
      const k0 = Math.round(y / step); for (const k of [k0 - 1, k0, k0 + 1]) { if (k < 0 || k >= n || Math.abs(y - k * step) > 0.014) continue; mn[k][0] = Math.min(mn[k][0], x); mx[k][0] = Math.max(mx[k][0], x); mn[k][1] = Math.min(mn[k][1], z); mx[k][1] = Math.max(mx[k][1], z); }
    }
    for (let k = 0; k < n; k++) { cx[k] = (mn[k][0] + mx[k][0]) / 2; cz[k] = (mn[k][1] + mx[k][1]) / 2; }
    const kA = 5; for (let k = 0; k < kA; k++) { cx[k] = cx[kA]; cz[k] = cz[kA]; } // Fuss: Achse des Knöchels
    const sm = a => { let o = a.slice(); for (let it = 0; it < 8; it++) { const q = o.slice(); for (let k = kA + 1; k < n - 1; k++) q[k] = (o[k - 1] + 2 * o[k] + o[k + 1]) / 4; o = q; } return o; };
    const CX = sm(cx), CZ = sm(cz);
    const at = (T, y) => { const u = clamp(y / step, 0, n - 1.001), k = Math.floor(u); return lerp(T[k], T[k + 1], u - k); };
    let sy = 0, sx = 0, syy = 0, sxy = 0, c = 0; for (let k = 7; k <= 39; k++) { const y = k * step; sy += y; sx += cx[k]; syy += y * y; sxy += y * cx[k]; c++; }
    const bL = (c * sxy - sy * sx) / (c * syy - sy * sy), aL = (sx - bL * sy) / c; // Beinachse als Gerade (robust gegen Ausreisser)
    return { x: y => (y > 0.80 ? lerp(aL + bL * 0.80, at(CX, y), sstep((y - 0.80) / 0.06)) : aL + bL * Math.max(y, 0.10)), z: y => at(CZ, y) };
  })();

  /* Armachse des Netzes: Schulter – Ellbogen – Handgelenk – Hand (rechte Seite, Meter) */
  const AS = [0.170, 1.384, -0.103], AE = [0.318, 1.2345, -0.091], AW = [0.4365, 1.118, 0.060], AT = [0.521, 0.988, 0.166];
  const SEG = [[AS, AE], [AE, AW], [AW, AT]].map(([a, b]) => { const d = sub(b, a), len = Math.hypot(d[0], d[1], d[2]), u = scl(d, 1 / len); const a2 = norm(sub([0, 0, 1], scl(u, u[2]))), a1 = norm(cross(a2, u)); return { o: a, u, len, a1, a2 }; });
  /* lokale Armkoordinaten je Punkt (unabhängig von den Massen). An Ellbogen und Handgelenk gehört ein Punkt
     anteilig zu beiden Segmenten, damit beim Strecken des Arms kein Knick entsteht. */
  const armW = new Array(NV).fill(null);
  const local = (p, g) => { const G = SEG[g], t = dot(sub(p, G.o), G.u) / G.len, q = sub(p, add(G.o, scl(G.u, t * G.len))); return [g, t, dot(q, G.a1), dot(q, G.a2)]; };
  const JOINT = [1, 2].map(g => ({ o: SEG[g].o, n: norm(add(SEG[g - 1].u, SEG[g].u)), band: g === 1 ? 0.05 : 0.03 }));
  for (let i = 0; i < NV; i++) {
    if (part[i] !== 2 && part[i] !== 4) continue;
    const p = [Math.abs(P0[i * 3]), P0[i * 3 + 1], P0[i * 3 + 2]];
    const h1 = dot(sub(p, JOINT[0].o), JOINT[0].n), h2 = dot(sub(p, JOINT[1].o), JOINT[1].n);
    let e;
    if (h2 > -JOINT[1].band) { const w = sstep(0.5 + h2 / (2 * JOINT[1].band)); e = w >= 1 ? [[...local(p, 2), 1]] : [[...local(p, 1), 1 - w], [...local(p, 2), w]]; }
    else if (h1 > -JOINT[0].band) { const w = sstep(0.5 + h1 / (2 * JOINT[0].band)); e = w >= 1 ? [[...local(p, 1), 1]] : [[...local(p, 0), 1 - w], [...local(p, 1), w]]; }
    else e = [[...local(p, 0), 1]];
    armW[i] = e;
  }

  /* Schlichte Unterwäsche direkt aus der Körperoberfläche (leicht abgehoben): Slip für alle, Bandeau für die weibliche Figur */
  const pick = (y0, y1, ok) => { const o = []; for (let t = 0; t < I0.length; t += 3) { let k = true; for (let j = 0; j < 3; j++) { const v = I0[t + j], y = P0[v * 3 + 1]; if (y < y0 || y > y1 || !ok(part[v])) { k = false; break; } } if (k) o.push(I0[t], I0[t + 1], I0[t + 2]); } return o; };
  const UNDER = { slip: pick(0.80, 0.985, p => p === 1 || p === 3), top: pick(1.20, 1.34, p => p === 1) };

  /* Füsse: Dreiecke, die bei getragenen Schuhen weggelassen werden; Lage des Fusses im Netz */
  const I_NOFEET = (() => { const o = []; for (let t = 0; t < I0.length; t += 3) { const a = P0[I0[t] * 3 + 1], b = P0[I0[t + 1] * 3 + 1], c = P0[I0[t + 2] * 3 + 1]; if (Math.max(a, b, c) < 0.085) continue; o.push(I0[t], I0[t + 1], I0[t + 2]); } return new Uint16Array(o); })();
  const FOOT = (() => { let zmin = 9, sx = 0, n = 0; for (let i = 0; i < NV; i++) if (part[i] === 5 && P0[i * 3] > 0) { zmin = Math.min(zmin, P0[i * 3 + 2]); sx += P0[i * 3]; n++; } return { zmin, xc: sx / n }; })();

  /* Augen: zwei Kugeln, nach Blickrichtung in Lederhaut, Iris und Pupille geteilt */
  const EYE = (() => {
    const P = dec(BODY_MESH_DATA.eyePos, Float32Array).slice(), I = dec(BODY_MESH_DATA.eyeIdx, Uint16Array), n = P.length / 3;
    const c = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = 0; i < n; i++) { const e = c[P[i * 3] < 0 ? 0 : 1]; e[0] += P[i * 3]; e[1] += P[i * 3 + 1]; e[2] += P[i * 3 + 2]; e[3]++; }
    c.forEach(e => { if (e[3]) { e[0] /= e[3]; e[1] /= e[3]; e[2] /= e[3]; } });
    for (let i = 0; i < n; i++) { const e = c[P[i * 3] < 0 ? 0 : 1]; for (let k = 0; k < 3; k++) P[i * 3 + k] = e[k] + (P[i * 3 + k] - e[k]) * 0.92; P[i * 3 + 2] += 0.0012; }
    const UV = new Float32Array(n * 2); // Blickrichtung je Punkt: daraus zeichnet der Shader Iris, Pupille und Glanzpunkt
    for (let i = 0; i < n; i++) { const e = c[P[i * 3] < 0 ? 0 : 1], dx = P[i * 3] - e[0], dy = P[i * 3 + 1] - e[1], dz = P[i * 3 + 2] - 0.0012 - e[2], d = Math.hypot(dx, dy, dz) || 1; UV[i * 2] = dx / d; UV[i * 2 + 1] = dy / d; }
    const idx = [[], [], []];
    for (let t = 0; t < I.length; t += 3) {
      let mx = 0, my = 0, mz = 0; for (let k = 0; k < 3; k++) { mx += P[I[t + k] * 3] / 3; my += P[I[t + k] * 3 + 1] / 3; mz += P[I[t + k] * 3 + 2] / 3; }
      const e = c[mx < 0 ? 0 : 1], dx = mx - e[0], dy = my - e[1], dz = mz - e[2], fwd = dz / (Math.hypot(dx, dy, dz) || 1);
      idx[fwd > 0.93 ? 2 : fwd > 0.62 ? 1 : 0].push(I[t], I[t + 1], I[t + 2]);
    }
    return { P, idx, n, UV, all: new Uint16Array(I), yc: c[1][1] };
  })();

  /* Gesichtskoordinaten (cm ab Augenmitte, im unverformten Netz): danach zeichnet der Shader Brauen, Wimpern und Lippen */
  const FACE_UV = new Float32Array(NV * 2);
  for (let i = 0; i < NV; i++) { FACE_UV[i * 2] = P0[i * 3] * 100; FACE_UV[i * 2 + 1] = (P0[i * 3 + 1] - EYE.yc) * 100; }

  function geometry(B, opts = {}) {
    const m = B.m, F = B.F, H = B.H, kV = H / 175, L = B.L;
    const kh = m.head / 57.5;
    const br = F ? clamp((m.chest - m.underbust - 5) * 0.34, 0.4, 7.5) : clamp((m.chest - m.underbust - 4) * 0.12, 0, 1.8);
    /* Höhen: Knie, Schritt und Halsansatz des Avatars; Kopf in eigener Grösse */
    const hdH = Math.max(21.5 * kh, B.head.H * 0.98); // Kopfhöhe Kinn–Scheitel wie bei der berechneten Figur (das Netz allein wäre zu niedrig: Körper wirkte über 8 Köpfe hoch)
    const yK = [[0, 0], [0.50, B.yKnee], [0.84, B.yCrotch], [1.48, B.yNeck], [1.535, H - hdH], [1.75, H]];
    const yMap = y => { let i = 0; while (i < yK.length - 2 && y > yK[i + 1][0]) i++; const a = yK[i], b = yK[i + 1]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };
    /* Umfänge: Verhältnis Körpermass zu Umfang des Netzes auf derselben Höhe */
    const fSeat = m.seat / 100.5, fHip = m.hip / 95.5, fBelly = m.belly / 85.5, fWaist = m.waist / 70.5, fUnder = m.underbust / 79.1;
    const fChest = (m.chest - (F ? 2.3 : 1.2) * br) / 86, fSh = clamp((m.shoulder + 4) / 47.5, fChest * 0.9, fChest * 1.15), // Breite über die Oberarme = Schulterbreite + etwa 4 cm
       fNeck = clamp(m.neck / 34, 0.85, 1.25);
    /* Das Netz ist eher weiblich gebaut. Männliche Figur: Becken schmaler und flacher, Brustkorb breiter, Kiefer kräftiger. */
    const hx = F ? 1 : 0.93, hz = F ? 1 : 0.97, cx = F ? 1 : 1.05, cz2 = F ? 1 : 0.96, jaw = F ? 1 : 1.07;
    const TR = Avatar.track([
      { t: 0.80, fx: fSeat * hx, fz: fSeat * hz }, { t: 0.90, fx: fSeat * hx, fz: fSeat * hz }, { t: 0.99, fx: fHip * (F ? 1 : 0.98), fz: fHip * (F ? 1 : 1.03) }, { t: 1.05, fx: fBelly, fz: fBelly },
      { t: 1.14, fx: fWaist, fz: fWaist }, { t: 1.23, fx: fUnder * cx, fz: fUnder * cz2 }, { t: 1.29, fx: fChest * cx, fz: fChest * cz2 },
      { t: 1.385, fx: fSh, fz: fChest * 0.98 }, { t: 1.44, fx: fSh, fz: (fChest + fNeck) / 2 }, { t: 1.485, fx: fNeck, fz: fNeck }, { t: 1.535, fx: kh * jaw, fz: kh }, { t: 1.60, fx: kh * jaw, fz: kh }, { t: 1.66, fx: kh, fz: kh }, { t: 1.75, fx: kh, fz: kh }]);
    const LG = Avatar.track([
      { t: 0, f: m.footLength / 25.6 }, { t: 0.07, f: m.footLength / 25.6 }, { t: 0.14, f: m.ankle / 21.1 }, { t: 0.38, f: m.calf / 37.2 }, { t: 0.50, f: m.knee / 36.6 },
      { t: 0.78, f: m.thigh / 57.9 }, { t: 0.86, f: fSeat * (hx + hz) / 2 }, { t: 0.96, f: fSeat * (hx + hz) / 2 }]);
    const xHipJ = LEG.x(0.84) * 100 * fSeat * hx, xAnkle = Math.max(8.5 * kV, xHipJ * 0.86);
    const torsoT = (x, y, z) => {
      const f = TR.sample(y); let X = x * 100 * f.fx, Y = yMap(y), Z = (z - Z0) * 100 * f.fz + 1.6 * sstep((y - 1.47) / 0.07); // Kopf leicht nach vorne: passt unter die Haarschale
      if (y > 1.20 && y < 1.36 && z > -0.02) { // Brust
        const g = Math.exp(-(((y - 1.262) / 0.055) ** 2)) * Math.exp(-(((Math.abs(x) - 0.080) / 0.058) ** 2)) * sstep((z + 0.02) / 0.05);
        if (F) { Z += br * 0.95 * g; Y -= br * 0.15 * g; } else { Z -= 1.4 * g; Y += 1.6 * g; } // das Netz hat eine leichte Brust: beim Mann flacher und höher (Brustmuskel)
      }
      if (!F) { // Mann: Rippenbogen und Oberbauch stehen nicht vor die Brust; die Weite geht in die Breite statt in die Tiefe
        const w = Math.exp(-(((y - 1.175) / 0.085) ** 2)); if (z > Z0) Z *= 1 - 0.2 * w; X *= 1 + 0.07 * w;
      }
      return [X, Y, Z];
    };
    const legT = (x, y, z) => {
      const s = x < 0 ? -1 : 1, f = LG.sample(y).f, Y = yMap(y), yy = Math.max(y, 0.10);
      const Xt = lerp(xAnkle, xHipJ, clamp((yy - 0.10) / 0.74, 0, 1.15)); // natürlicher, hüftbreiter Stand
      return [s * (Xt + (Math.abs(x) - LEG.x(yy)) * 100 * f), y < 0.10 ? y * 100 * Math.min(1, f) * kV : Y, (LEG.z(yy) - Z0) * 100 * kV + (z - LEG.z(yy)) * 100 * f];
    };
    /* Arm: entlang der Armhaltung des Avatars, am Schulterpunkt des Netzes angesetzt */
    const kUp = m.upperArm / 26.5, kFo = m.forearm / 25, kWr = clamp(m.wrist / 17.5, 0.85, 1.2), kHand = clamp(m.hand / 19.5, 0.85, 1.2) * kV;
    const La = L * 0.86, L1 = La * 0.48; // Armlänge des Netzes: Schultergelenk bis Handgelenk
    const shoulder = torsoT(AS[0], AS[1], AS[2]), F0 = B.armFrame(1, 0), F0m = B.armFrame(-1, 0), dS = sub(shoulder, F0.c);
    const segPos = (g, t, a, b, s) => {
      let d, k;
      if (g === 0) { d = t < 0 ? t * SEG[0].len * 100 : t * L1; k = lerp(kUp, (kUp + kFo) / 2, clamp(t, 0, 1)); }
      else if (g === 1) { d = L1 + t * (La - L1); k = t < 0.6 ? lerp((kUp + kFo) / 2, kFo, clamp(t, 0, 1) / 0.6) : lerp(kFo, kWr, clamp((t - 0.6) / 0.4, 0, 1)); }
      else { d = La; k = kHand; }
      const Fr = B.armFrame(s, d * (L / La));
      const Fs = s > 0 ? F0 : F0m;
      let c = add(add(Fs.c, scl(sub(Fr.c, Fs.c), La / L)), [s * dS[0], dS[1], dS[2]]);
      if (g === 2) c = add(c, scl(Fr.t, t * SEG[2].len * 100 * kHand));
      return add(add(c, scl(Fr.e1, a * 100 * k)), scl(Fr.e2, b * 100 * k));
    };
    const segD = e => (e[0] === 0 ? (e[1] < 0 ? e[1] * SEG[0].len * 100 : e[1] * L1) : e[0] === 1 ? L1 + e[1] * (La - L1) : La + e[1] * SEG[2].len * 100 * kHand);
    const thA = 39.89 * Math.PI / 180 - B.al; // so weit wird der Arm aus der Netz-Haltung nach unten gedreht
    const shoulderRot = (x, y, z, w) => { const sg = x < 0 ? -1 : 1, a = thA * w, ca = Math.cos(a), sa = Math.sin(a), dx = Math.abs(x) - AS[0], dy = y - AS[1]; return torsoT(sg * (AS[0] + dx * ca + dy * sa), AS[1] - dx * sa + dy * ca, z); };
    const armPos = (i, s) => { const e = armW[i]; if (e.length === 1) return segPos(e[0][0], e[0][1], e[0][2], e[0][3], s); const a = segPos(e[0][0], e[0][1], e[0][2], e[0][3], s), b = segPos(e[1][0], e[1][1], e[1][2], e[1][3], s), w = e[1][4]; return [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)]; };
    const P = new Float32Array(NV * 3);
    for (let i = 0; i < NV; i++) {
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2], p = part[i]; let q;
      if (p === 2 || p === 4) {
        const e0 = armW[i][0], w = e0[0] === 0 ? sstep((e0[1] * SEG[0].len + 0.02) / 0.12) : 1;
        q = w >= 1 ? armPos(i, x < 0 ? -1 : 1) : w <= 0 ? torsoT(x, y, z) : (() => { const a = shoulderRot(x, y, z, w), b = armPos(i, x < 0 ? -1 : 1), u = w * w; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; })();
      } else if (y < 0.80) q = legT(x, y, z);
      else if (y < 0.92) { const a = legT(x, y, z), b = torsoT(x, y, z), w = sstep((y - 0.80) / 0.12); q = [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)]; }
      else q = torsoT(x, y, z);
      P[i * 3] = q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2];
    }
    const G = new E3D.Geo();
    G.pos = P; G.nrm = normalsOf(P); G.idx = opts.noFeet ? I_NOFEET : I0; G.n = NV;
    const uv = new Float32Array(NV * 2), zone = new Float32Array(NV);
    for (let i = 0; i < NV; i++) { uv[i * 2] = P[i * 3] * 0.9 + P[i * 3 + 2] * 0.5; uv[i * 2 + 1] = P[i * 3 + 1]; }
    G.uv = FACE_UV; G.uvc = uv; G.zone = zone;
    /* Augen folgen dem Kopf */
    const EP = new Float32Array(EYE.n * 3);
    for (let i = 0; i < EYE.n; i++) { const q = torsoT(EYE.P[i * 3], EYE.P[i * 3 + 1], EYE.P[i * 3 + 2]); EP[i * 3] = q[0]; EP[i * 3 + 1] = q[1]; EP[i * 3 + 2] = q[2]; }
    const eyes = [EYE.all].map(ix => { const g = new E3D.Geo(); g.pos = EP; g.idx = ix; g.n = EYE.n; g.uv = EYE.UV; g.uvc = g.uv; g.zone = new Float32Array(EYE.n); g.normals(); return g; });
    const lift = new Float32Array(NV * 3); for (let i = 0; i < NV * 3; i++) lift[i] = P[i] + G.nrm[i] * 0.4;
    const shell = ix => { const g = new E3D.Geo(); g.pos = lift; g.nrm = G.nrm; g.idx = ix; g.n = NV; g.uv = uv; g.uvc = uv; g.zone = zone; return g; };
    const under = [shell(UNDER.slip)]; if (F) under.push(shell(UNDER.top));
    /* ---- Körperbeschreibung für die Kleidung: Querschnitte direkt aus dem verformten Netz ---- */
    const put = (M, k, v) => { let a = M.get(k); if (!a) M.set(k, a = []); a.push(v); };
    const TB = new Map(), LB = [new Map(), new Map()], AB = new Map();
    const armFrameX = (s, d) => { const Fr = B.armFrame(s, d), Fs = s > 0 ? F0 : F0m; return { c: add(add(Fs.c, scl(sub(Fr.c, Fs.c), La / L)), [s * dS[0], dS[1], dS[2]]), t: Fr.t, e1: Fr.e1, e2: Fr.e2 }; };
    for (let i = 0; i < NV; i++) {
      const x0 = P0[i * 3], y0 = P0[i * 3 + 1], p = part[i], q = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      if (p === 2 || p === 4) {
        const e = armW[i], dI = e.length === 1 ? segD(e[0]) : lerp(segD(e[0]), segD(e[1]), e[1][4]), dT = dI * L / La;
        if (p === 2 && dT < L + 1) { const Fr = armFrameX(x0 < 0 ? -1 : 1, dT), r = sub(q, Fr.c); put(AB, Math.round(dT), [dot(r, Fr.e1), dot(r, Fr.e2)]); }
        if (e[0][0] === 0 && e[0][1] * SEG[0].len < 0.03) put(TB, Math.round(q[1]), [q[0], q[2]]); // Schulterkappe zählt zum Rumpfquerschnitt
      } else {
        if (y0 >= 0.80) put(TB, Math.round(q[1]), [q[0], q[2]]);
        if (y0 < 0.93 && y0 > 0.085) { if (x0 >= -0.004) put(LB[1], Math.round(q[1]), [q[0], q[2]]); if (x0 <= 0.004) put(LB[0], Math.round(q[1]), [q[0], q[2]]); }
      }
    }
    const slice = (M, v, min) => { for (const h of [2.2, 3.5, 5]) { const o = []; for (let k = Math.round(v - h); k <= Math.round(v + h); k++) { const a = M.get(k); if (a) for (const w of a) o.push(w); } if (o.length >= min) return o; } return null; };
    const ext = pts => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; } return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, a: (x1 - x0) / 2, b: (z1 - z0) / 2 }; };
    const yLegMin = yMap(0.10);
    /* Rumpf als geglättete Umrisstabelle (je cm Höhe 48 Richtungen): ohne Glättung schwanken die Querschnitte
       von Zeile zu Zeile und die Kleidung bekäme Querrillen */
    const NA = 48, y0T = Math.floor(B.yCrotch - 1), y1T = Math.ceil(B.yNeck + 7), NT = y1T - y0T + 1;
    const cz = new Float32Array(NT), RT = [];
    for (let k = 0; k < NT; k++) { const p = slice(TB, y0T + k, 6); cz[k] = p ? ext(p).cz : (k ? cz[k - 1] : 0); }
    for (let n = 0; n < 6; n++) { const q = cz.slice(); for (let k = 1; k < NT - 1; k++) cz[k] = (q[k - 1] + 2 * q[k] + q[k + 1]) / 4; }
    for (let k = 0; k < NT; k++) {
      const r = new Float32Array(NA), p = slice(TB, y0T + k, 6) || [];
      for (const v of p) { const dx = v[0], dz = v[1] - cz[k], d = Math.hypot(dx, dz); let a = Math.atan2(dz, dx); if (a < 0) a += Math.PI * 2; const j = Math.round(a / (Math.PI * 2) * NA) % NA; if (d > r[j]) r[j] = d; }
      for (let n = 0; n < 3; n++) for (let j = 0; j < NA; j++) { const a = r[(j + NA - 1) % NA], b = r[(j + 1) % NA]; if (r[j] < (a + b) / 2 * 0.985) r[j] = (a + b) / 2 * 0.985; } // leere Richtungen auffüllen
      for (let j = 0; j < NA; j++) r[j] = Math.max(r[j], r[(NA - j) % NA === j ? j : (NA / 2 - j + NA) % NA]); // links/rechts spiegelgleich
      RT.push(r);
    }
    { const raw = RT.map(r => r.slice()); for (let n = 0; n < 5; n++) { const q = RT.map(r => r.slice()); for (let k = 1; k < NT - 1; k++) for (let j = 0; j < NA; j++) RT[k][j] = Math.max(raw[k][j] - 0.3, (q[k - 1][j] + 2 * q[k][j] + q[k + 1][j]) / 4); } }
    const torsoAt = y => { const u = y - y0T; if (u < 0 || u > NT - 1) return null; const k = Math.min(NT - 2, Math.floor(u)), t = u - k, o = []; for (let j = 0; j < NA; j++) { const r = lerp(RT[k][j], RT[k + 1][j], t), a = j / NA * Math.PI * 2; if (r > 0.5) o.push([Math.cos(a) * r, lerp(cz[k], cz[k + 1], t) + Math.sin(a) * r]); } return o.length >= 10 ? o : null; };
    const mx = { torso: torsoAt, leg: (s, y) => slice(LB[s > 0 ? 1 : 0], Math.max(y, yLegMin), 8), arm: d => slice(AB, clamp(d, 1, L), 8) };
    const BX = Object.create(B);
    BX.mx = mx; BX.armFrame = armFrameX;
    BX.torso = { sample: y => { const p = mx.torso(y); if (!p) return B.torso.sample(y); const e = ext(p); return { a: e.a, b: e.b, off: e.cz, n: 2.2, br: 0, bu: 0, be: 0, sb: 0 }; } };
    BX.leg = { sample: y => { const p = mx.leg(1, y); if (!p) return B.leg.sample(y); const e = ext(p); return { X: e.cx, Z: e.cz, a: e.a, b: e.b, n: 2, kc: 0, cl: 0 }; } };
    BX.arm = { sample: d => { const p = mx.arm(d); if (!p) return B.arm.sample(d); const e = ext(p); return { a: e.a, b: e.b, n: 2, dl: 0, bi: 0 }; } };
    BX.yChest = yMap(1.27); BX.yUnder = yMap(1.21); BX.yArm = yMap(1.33); BX.yShoulder = yMap(1.43);
    { const p = (mx.torso(B.yNeck + 2.5) || []).filter(v => Math.abs(v[0]) < 8.5 * kV); if (p.length > 6) { const e = ext(p); BX.nk = { a: e.a, b: e.b }; BX.nkZ = e.cz; } }
    { const f = LG.sample(0.02).f, zA = (LEG.z(0.10) - Z0) * 100 * kV; BX.foot = { len: m.footLength, w: m.footWidth, X: xAnkle + (FOOT.xc - LEG.x(0.10)) * 100 * f, Z: zA + (FOOT.zmin - LEG.z(0.10)) * 100 * f + 0.2 * m.footLength }; }
    return { body: G, eyes, under, BX };
  }
  const EYE_MATS = [{ color: E3D.hex2lin('#4E3422'), rough: 0.2, spec: 0.5, sheen: 0, pat: 'eye', inner: 1 }];

  const UNDER_MAT = { color: E3D.hex2lin('#D9D2C6'), rough: 0.85, spec: 0.12, sheen: 0.35, pat: 'cotton', patS: 1, inner: 0.55 };
  return { ready: true, geometry, EYE_MATS, UNDER_MAT, verts: NV };
})();
