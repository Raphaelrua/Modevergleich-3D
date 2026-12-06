/* =====================================================================
   Avatar – parametrisches 3D-Körpermodell (Eigenentwicklung)
   Der Körper wird aus Querschnitts-Splines (Rumpf, Beine, Arme, Kopf,
   Füsse) als zusammenhängende 3D-Flächen erzeugt. Jedes unterstützte
   Körpermass verändert die Geometrie kontinuierlich.
   EHRLICHER HINWEIS: stilisierte Figur ohne fotorealistisches Gesicht,
   ohne Hauttextur aus Fotos und mit vereinfachten Haaren/Händen.
   ===================================================================== */
'use strict';

const Avatar = (() => {
  const PI = Math.PI, TAU = PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const { norm, cross, dot, add, scl, sub } = E3D.V3;

  function ell(G, r) { const f = PI * (3 * (r + 1) - Math.sqrt((3 * r + 1) * (r + 3))); const b = G / f; return { a: r * b, b }; }
  const angd = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const lobe = (phi, c, w) => Math.exp(-((angd(phi, c) / w) ** 2));

  /* Monotone kubische Interpolation (Fritsch–Carlson) über Schlüsselwerte */
  function track(keys) {
    keys = keys.slice().sort((p, q) => p.t - q.t);
    const fields = Object.keys(keys[0]).filter(k => k !== 't');
    const T = keys.map(k => k.t), n = keys.length;
    const S = {};
    for (const f of fields) {
      const Y = keys.map(k => k[f] ?? 0), d = [], m = new Array(n).fill(0);
      for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / ((T[i + 1] - T[i]) || 1e-6));
      m[0] = d[0]; m[n - 1] = d[n - 2];
      for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
      for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
      S[f] = { Y, m };
    }
    const sample = t => {
      const o = {}; let i = 0;
      if (t <= T[0]) { for (const f of fields) o[f] = S[f].Y[0]; return o; }
      if (t >= T[n - 1]) { for (const f of fields) o[f] = S[f].Y[n - 1]; return o; }
      while (i < n - 2 && t > T[i + 1]) i++;
      const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      for (const f of fields) { const { Y, m } = S[f]; o[f] = h00 * Y[i] + h10 * h * m[i] + h01 * Y[i + 1] + h11 * h * m[i + 1]; }
      return o;
    };
    return { sample, t0: T[0], t1: T[n - 1] };
  }

  /* Querschnittspunkt (lokal): Superellipse + anatomische Ausbuchtungen */
  function sect(P, phi) {
    const c = Math.cos(phi), s = Math.sin(phi), e = 2 / (P.n || 2);
    let x = P.a * Math.sign(c) * Math.pow(Math.abs(c), e), z = P.b * Math.sign(s) * Math.pow(Math.abs(s), e);
    let bump = 0;
    if (P.br) bump += P.br * (lobe(phi, PI / 2 + 0.47, 0.42) + lobe(phi, PI / 2 - 0.47, 0.42));
    if (P.bu) bump += P.bu * (lobe(phi, 1.5 * PI + 0.52, 0.5) + lobe(phi, 1.5 * PI - 0.52, 0.5));
    if (P.be) bump += P.be * lobe(phi, PI / 2, 0.8);
    if (P.sb) bump += P.sb * (lobe(phi, 1.5 * PI + 0.65, 0.35) + lobe(phi, 1.5 * PI - 0.65, 0.35));
    if (P.kc) bump += P.kc * lobe(phi, PI / 2, 0.45);
    if (P.cl) bump += P.cl * lobe(phi, 1.5 * PI, 0.75);
    if (P.dl) bump += P.dl * lobe(phi, 0, 0.9);
    if (P.bi) bump += P.bi * lobe(phi, PI / 2, 0.7);
    if (P.face) bump += faceBump(P, phi);
    const r = Math.hypot(x, z) || 1;
    return [x + x / r * bump, (P.off || 0) + z + z / r * bump];
  }
  /* Gesichtszüge als weiche Erhebungen/Vertiefungen (t: 0 = Scheitel, 1 = Kinnunterkante) */
  function faceBump(P, phi) {
    const t = P.t, d = angd(phi, PI / 2), k = P.F ? 1 : 1.25;
    const g = (c, w) => Math.exp(-(((t - c) / w) ** 2)), ax = w => Math.exp(-((d / w) ** 2));
    const pair = (o, w) => lobe(phi, PI / 2 + o, w) + lobe(phi, PI / 2 - o, w);
    const s = clamp((t - 0.47) / 0.185, 0, 1);
    const nose = t < 0.655 ? (0.35 + 1.75 * s * s) * (t < 0.47 ? g(0.47, 0.03) : 1) : 2.1 * Math.exp(-(((t - 0.655) / 0.022) ** 2));
    return 0.38 * k * g(0.445, 0.04) * ax(0.62)            // Brauenbogen
      - 0.7 * g(0.505, 0.042) * pair(0.37, 0.19)           // Augenhöhlen
      + 0.22 * g(0.508, 0.02) * pair(0.37, 0.1)            // geschlossene Lider
      + nose * ax(0.075 + 0.07 * s)                        // Nasenrücken und -spitze
      + 0.55 * g(0.662, 0.02) * pair(0.17, 0.075)          // Nasenflügel
      + 0.3 * g(0.6, 0.09) * pair(0.85, 0.36)              // Wangenknochen
      + 0.3 * g(0.775, 0.055) * ax(0.42)                   // Mundpartie
      + 0.34 * g(0.752, 0.016) * ax(0.23)                  // Oberlippe
      + 0.36 * g(0.798, 0.018) * ax(0.2)                   // Unterlippe
      - 0.2 * g(0.775, 0.008) * ax(0.27)                   // Mundlinie
      - 0.15 * g(0.835, 0.02) * ax(0.3)                    // Kinn-Lippen-Furche
      + 0.55 * k * g(0.925, 0.05) * ax(0.42)               // Kinn
      + 1.0 * g(0.565, 0.06) * (lobe(phi, 0.02, 0.11) + lobe(phi, PI - 0.02, 0.11)); // Ohren
  }

  /* ---------- Körper aus Massen ---------- */
  function build(m, sex) {
    const F = sex === 'D', H = m.height;
    const headH = H * 0.13, yNeck = H - headH - H * 0.034, yShoulder = yNeck - H * 0.024;
    const yWaist = clamp(yNeck + 1 - m.backLength, H * 0.55, H * 0.67);
    const yCrotch = clamp(m.inseam, H * 0.4, yWaist - 16);
    const span = yNeck - yWaist, lo = yWaist - yCrotch;
    const yArm = yNeck - span * 0.27, yChest = yNeck - span * (F ? 0.43 : 0.38), yUnder = yNeck - span * 0.6;
    const yBelly = yWaist - lo * 0.25, yHip = yWaist - lo * 0.5, ySeat = yWaist - lo * 0.72;
    const yKnee = H * 0.285, yCalf = H * 0.205, yAnkle = H * 0.05;

    const nk = ell(m.neck, 1.08);
    const br = F ? clamp((m.chest - m.underbust - 5) * 0.34, 0.4, 7.5) : clamp((m.chest - m.underbust - 4) * 0.12, 0, 1.8);
    const ch = ell(m.chest - (F ? 2.3 : 1.2) * br, F ? 1.34 : 1.45);
    const ub = ell(m.underbust - (F ? 0.4 : 0.6) * br, F ? 1.38 : 1.42);
    const wa = ell(m.waist, F ? 1.4 : 1.3);
    // Becken nach Seitenprofil: Vorder- und Rückenlinie werden vorgegeben, die Breite ergibt sich aus dem Umfang.
    // So bleibt das gemessene Mass erhalten und die Figur sieht von der Seite menschlich aus.
    const periE = (a, b) => PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    const prof = (G, front, back) => { const b = Math.max(4, (front - back) / 2); let lo = b * 0.6, hi = b * 3.4; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (periE(mid, b) < G) lo = mid; else hi = mid; } return { a: (lo + hi) / 2, b, off: (front + back) / 2 }; };
    const be = clamp((m.belly - m.waist) * 0.1 + Math.max(0, m.belly - m.hip) * 0.3, 0, 16); // nur ein Bauch, der über die Hüfte hinausgeht, wölbt sich deutlich vor
    const bel = ell(m.belly - 1.15 * be, F ? 1.42 : 1.32);
    const bu = clamp((F ? 2.8 : 2.0) + (m.seat - m.hip) * 0.15, 0.8, 5);
    const thT = ell(m.thigh, 1.04), legZ = -1.3 - (bu - 2) * 0.1, zf = thT.b * 1.1 + legZ, legBackBase = legZ - thT.b * 1.1;
    const Ds = m.seat * (F ? 0.248 : 0.238), seatBack = -Ds * (F ? 0.61 : 0.59), seatFront = Math.max(zf + 0.6, Ds + seatBack);
    const st = prof((m.seat - 1.7 * bu) * 0.975, seatFront, seatBack + 0.85 * bu);
    const Dh = m.hip * 0.235, hp = prof(m.hip * 0.975, Math.max(Dh * 0.47, seatFront), -Dh * 0.53);
    const glu = clamp(-seatBack - 1.2 + legBackBase, 0.4, 6); // Gesässrundung, die in den Oberschenkel ausläuft
    const lowFront = zf + 0.9, lowBack = legBackBase - glu + 0.8; // unterhalb des Gesässes liegt der Rumpf innerhalb der Beine: keine Kante
    const ua = ell(m.upperArm, 0.92);
    const shHalf = m.shoulder / 2, shT = shHalf - ua.a * 0.55;
    const armA = Math.max(m.backWidth / 2 + 0.4, ch.a * 0.97);
    const seatOff = st.off;

    const torso = track([
      { t: yCrotch - 0.6, a: 2.5, b: 2, off: seatOff * 0.5, n: 2, br: 0, bu: 0, be: 0, sb: 0 },
      { t: yCrotch + (ySeat - yCrotch) * 0.26, a: st.a * 0.5, b: zf - 0.2, off: -0.8, n: 2.2, br: 0, bu: bu * 0.35, be: 0, sb: 0 },
      { t: yCrotch + (ySeat - yCrotch) * 0.6, a: st.a * 0.97, b: (lowFront - lowBack) / 2, off: (lowFront + lowBack) / 2, n: 2.3, br: 0, bu: bu * 0.25, be: 0, sb: 0 },
      { t: ySeat, a: st.a, b: st.b, off: st.off, n: 2.3, br: 0, bu, be: be * 0.4, sb: 0 },
      { t: yHip, a: hp.a, b: hp.b, off: hp.off, n: 2.3, br: 0, bu: bu * 0.4, be: be * 0.9, sb: 0 },
      { t: yBelly, a: bel.a, b: bel.b, off: 0.2 + Math.max(0, bel.b - Math.max(wa.b, hp.b)) * 0.7, n: 2.2, br: 0, bu: 0, be, sb: 0 },
      { t: yWaist, a: wa.a, b: wa.b, off: 0.2, n: 2.2, br: 0, bu: 0, be: be * 0.6, sb: 0 },
      { t: yUnder, a: ub.a, b: ub.b, off: 0.4, n: 2.25, br: br * 0.3, bu: 0, be: be * 0.15, sb: 0.2 },
      { t: yChest, a: ch.a, b: ch.b, off: F ? 0.5 : 0.8, n: 2.3, br, bu: 0, be: 0, sb: 0.5 },
      { t: (yChest + yArm) / 2, a: lerp(armA, ch.a, 0.55), b: lerp(ch.b * 0.94, ch.b, 0.55), off: 0.2, n: 2.4, br: br * 0.5, bu: 0, be: 0, sb: 0.8 },
      { t: yArm, a: armA, b: ch.b * 0.92, off: -0.4, n: 2.5, br: 0, bu: 0, be: 0, sb: 0.9 },
      { t: yShoulder, a: shT, b: ch.b * 0.76, off: -1.2, n: 2.8, br: 0, bu: 0, be: 0, sb: 0.4 },
      { t: yNeck - 1.8, a: lerp(nk.a * 1.4, shT, 0.6), b: ch.b * 0.6, off: -1.0, n: 2.3, br: 0, bu: 0, be: 0, sb: 0 },
      { t: yNeck, a: nk.a * 1.3, b: nk.b * 1.12, off: -0.6, n: 2.1, br: 0, bu: 0, be: 0, sb: 0 },
      { t: yNeck + 1.6, a: nk.a * 0.9, b: nk.b * 0.9, off: -0.3, n: 2, br: 0, bu: 0, be: 0, sb: 0 }
    ]);

    // Beine
    const th = ell(m.thigh, 1.04), kn = ell(m.knee, 1.0), cf = ell(m.calf, 0.94), an = ell(m.ankle, 1.0);
    const offTop = Math.max(st.a * 0.98 - th.a, th.a * 0.86);
    const offKnee = Math.max(kn.a + 0.5, offTop * 0.7), offAnk = Math.max(an.a + 1.4, offTop * 0.6);
    const g = (G, r) => ell(G, r);
    // Oberschenkelansatz vorne an den Unterbauch anschmiegen: das Bein tritt tangential aus dem Rumpf aus
    const torsoFrontAt = (y, x) => { const P = torso.sample(y); let best = 0, bd = 1e9; for (let i = 0; i <= 40; i++) { const q = sect(P, PI / 2 - i / 40 * PI / 2); const d = Math.abs(q[0] - x); if (d < bd) { bd = d; best = q[1]; } } return best; };
    const legBack = legZ - th.b * 1.1;
    const legTop = (dy, a, X, drop, pull, gl) => { const F = Math.max(zf, torsoFrontAt(yCrotch + dy, X) - drop) * pull + zf * (1 - pull); return { t: yCrotch + dy, a, b: (F - legBack) / 2, X, Z: (F + legBack) / 2, n: 2.1, kc: 0, cl: glu * gl }; };
    const leg = track([
      { t: 4.2, ...{ a: an.a * 0.95, b: an.b }, X: offAnk, Z: -0.6, n: 2, kc: 0, cl: 0 },
      { t: yAnkle + 1, a: an.a, b: an.b, X: offAnk, Z: -0.2, n: 2, kc: 0, cl: 0 },
      { t: lerp(yCalf, yAnkle, 0.55), ...g(lerp(m.calf, m.ankle, 0.62), 0.95), X: lerp(offKnee, offAnk, 0.78), Z: -0.6, n: 2, kc: 0, cl: 0.3 },
      { t: yCalf, ...g(m.calf - 2, 0.95), X: lerp(offKnee, offAnk, 0.42) + 0.3, Z: -0.8, n: 2, kc: 0, cl: clamp((m.calf - m.ankle) * 0.09, 0.4, 2.2) },
      { t: yKnee - 4, ...g(lerp(m.knee, m.calf, 0.45), 0.98), X: lerp(offKnee, offAnk, 0.18), Z: -0.2, n: 2, kc: 0.2, cl: 0.4 },
      { t: yKnee + 1, a: kn.a, b: kn.b, X: offKnee, Z: 0.3, n: 2.1, kc: 0.7, cl: 0 },
      { t: lerp(yCrotch, yKnee, 0.5), ...g(lerp(m.thigh, m.knee, 0.48), 1.03), X: lerp(offTop, offKnee, 0.5), Z: 0.2, n: 2, kc: 0, cl: 0 },
      { t: yCrotch - 2, a: th.a, b: th.b, X: offTop, Z: legZ * 0.8, n: 2.05, kc: 0, cl: glu * 0.45 },
      legTop(3, th.a * 1.1, st.a * 0.985 - th.a * 1.1, 0.2, 0.55, 1),
      legTop(7, th.a * 1.08, st.a * 0.95 - th.a * 1.08, 0.5, 1, 1),
      legTop(11, th.a * 1.0, st.a * 0.88 - th.a * 1.05, 1.8, 1, 0.3)
    ]);

    // Arme
    const el = ell(m.elbow, 0.95), fa = ell(m.forearm, 0.93), wr = ell(m.wrist, 0.68);
    const L = m.armLength, hl = H * 0.106, hw = m.hand * 0.205;
    const arm = track([
      { t: -3.5, a: ua.a * 0.8, b: ua.b * 0.95, n: 2, dl: 0, bi: 0 },
      { t: 0, a: ua.a * 1.1, b: ua.b * 1.15, n: 2, dl: 0.4, bi: 0 },
      { t: 4, a: ua.a * 1.12, b: ua.b * 1.08, n: 2, dl: 0.9, bi: 0 },
      { t: L * 0.26, a: ua.a, b: ua.b, n: 2, dl: 0.2, bi: 0.4 },
      { t: L * 0.47, a: el.a, b: el.b, n: 2, dl: 0, bi: 0 },
      { t: L * 0.6, a: fa.a, b: fa.b, n: 2, dl: 0, bi: 0.25 },
      { t: L * 0.86, ...ell(lerp(m.forearm, m.wrist, 0.62), 0.8), n: 2, dl: 0, bi: 0 },
      { t: L, a: wr.a, b: wr.b, n: 2.1, dl: 0, bi: 0 },
      { t: L + hl * 0.22, a: 1.45, b: hw * 0.92, n: 2.8, dl: 0, bi: 0 },
      { t: L + hl * 0.55, a: 0.95, b: hw, n: 2.6, dl: 0, bi: 0 },
      { t: L + hl * 0.82, a: 1.05, b: hw * 0.82, n: 2.6, dl: 0, bi: 0 },
      { t: L + hl, a: 0.55, b: hw * 0.4, n: 2.2, dl: 0, bi: 0 }
    ]);
    const sx = shHalf - ua.a * 0.75, sy = yShoulder - 1.6;
    // Armwinkel: Arm darf Taille/Hüfte nicht schneiden
    let al = 7 * PI / 180;
    for (; al < 22 * PI / 180; al += 0.5 * PI / 180) {
      let ok = true;
      for (const y of [yWaist + 2, yBelly, yHip, ySeat]) {
        const dz = sy - y, d = dz / Math.cos(al); if (d > L + hl * 0.7) continue;
        const X = sx + dz * Math.tan(al), r = arm.sample(d).a, tp = torso.sample(y);
        if (X - r < tp.a + (tp.be || 0) * 0.2 + 1.0) { ok = false; break; }
      }
      if (ok) break;
    }
    const B = { m, sex, F, H, headH, yNeck, yShoulder, yWaist, yCrotch, yArm, yChest, yUnder, yBelly, yHip, ySeat, yKnee, yCalf, yAnkle,
      torso, leg, arm, nk, al, sx, sy, L, hl, ankleR: an.a, foot: { len: m.footLength, w: m.footWidth, X: offAnk } };
    B.armFrame = (s, d) => armFrame(B, s, d);
    B.head = headTrack(m, H, headH, F);
    return B;
  }

  /* Armverlauf mit leicht gebeugtem Ellbogen */
  function armFrame(B, s, d) {
    const al = B.al, L = B.L, L1 = L * 0.47;
    const d1 = norm([s * Math.sin(al), -Math.cos(al), 0.03]);
    const d2 = norm(add(d1, [s * -0.02, 0, 0.15]));
    const d3 = norm(add(d2, [s * -0.06, 0, 0.04]));
    const S = [s * B.sx, B.sy, -0.8];
    const E = add(S, scl(d1, L1)), W = add(E, scl(d2, L - L1));
    let c, t;
    if (d <= L1) { c = add(S, scl(d1, d)); } else if (d <= L) { c = add(E, scl(d2, d - L1)); } else { c = add(W, scl(d3, d - L)); }
    const bl = (x, x0, w) => clamp((x - x0 + w) / (2 * w), 0, 1);
    t = norm(add(scl(d1, 1 - bl(d, L1, 4)), scl(add(scl(d2, 1 - bl(d, L, 3)), scl(d3, bl(d, L, 3))), bl(d, L1, 4))));
    const e2 = norm(cross(t, [1, 0, 0])), e1 = norm(cross(e2, t)); // e1 seitlich (+X), e2 nach vorne
    return { c, t, e1: s > 0 ? e1 : scl(e1, -1), e2 };
  }

  function headTrack(m, H, headH, F) {
    const hd = ell(m.head, 0.8);
    const T = [0, 0.06, 0.16, 0.3, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82, 0.9, 0.96, 1.0];
    const fw = [0.22, 0.6, 0.85, 0.98, 1.0, 1.0, 0.99, 0.96, 0.92, 0.86, 0.8, 0.72, 0.58, 0.42, 0.24].map((v, i) => F ? v : v * (i > 8 ? 1.1 : 1.02));
    const fd = [0.28, 0.66, 0.9, 0.99, 1.0, 1.0, 0.98, 0.95, 0.9, 0.86, 0.82, 0.78, 0.7, 0.56, 0.3];
    const off = [-0.6, -0.6, -0.5, -0.3, -0.15, -0.05, 0.05, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.3];
    const brow = [0, 0, 0, 0.1, 0.55, 0.35, 0, 0, 0, 0, 0, 0, 0, 0, 0].map(v => F ? v : v * 1.5);
    const eye = [0, 0, 0, 0, 0, -0.55, -0.6, -0.2, 0, 0, 0, 0, 0, 0, 0];
    const nose = [0, 0, 0, 0, 0, 0.25, 0.5, 0.9, 1.6, 1.3, 0.2, 0, 0, 0, 0];
    const cheek = [0, 0, 0, 0, 0, 0, 0.3, 0.4, 0.3, 0.15, 0, 0, 0, 0, 0];
    const lip = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.45, 0.3, 0, 0, 0];
    const chin = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.55, 0.35, 0].map(v => F ? v : v * 1.4);
    const ear = [0, 0, 0, 0, 0, 0.6, 1.0, 0.9, 0.4, 0, 0, 0, 0, 0, 0];
    return { a: hd.a, b: hd.b, H: headH, top: H, Z: 1.2, F, tr: track(T.map((t, i) => ({ t, wa: fw[i], wb: fd[i], off: off[i], brow: brow[i], eye: eye[i], nose: nose[i], cheek: cheek[i], lip: lip[i], chin: chin[i], ear: ear[i] }))) };
  }
  function headP(hd, t, extra = 0) {
    const s = hd.tr.sample(t);
    return { a: hd.a * s.wa + extra, b: hd.b * s.wb + extra, off: hd.Z + s.off, n: 2.15, face: !extra, t, F: hd.F, brow: s.brow, eye: s.eye, nose: s.nose, cheek: s.cheek, lip: s.lip, chin: s.chin, ear: s.ear };
  }

  /* ---------- Hilfsfunktionen für Ringe ---------- */
  const NS = 64;
  const PHIS = n => Array.from({ length: n }, (_, k) => k / n * TAU);
  function torsoRing(B, y, N = NS) { const P = B.torso.sample(y); return PHIS(N).map(f => { const [x, z] = sect(P, f); return [x, y, z]; }); }
  function legRing(B, s, y, N = 48) { const P = B.leg.sample(y); const cx = s * P.X; return PHIS(N).map(f => { const [x, z] = sect(P, f); return [cx + x, y, P.Z + z]; }); }
  function armRing(B, s, d, N = 40, extra = 0) {
    const P = B.arm.sample(d), F = B.armFrame(s, d);
    const PP = extra ? { ...P, a: P.a + extra, b: P.b + extra } : P;
    return PHIS(N).map(f => { const [x, z] = sect(PP, f); return add(add(F.c, scl(F.e1, x)), scl(F.e2, z)); });
  }
  const range = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1)));

  /* Fuss (auch Basis für Schuhe) */
  function footRows(B, s, o = {}) {
    const F = B.foot, ang = 7 * PI / 180 * s, dir = [Math.sin(ang), 0, Math.cos(ang)], lat = [Math.cos(ang), 0, -Math.sin(ang)];
    const m = o.margin || 0;
    const kt = track([
      { t: 0, w: 0.56, h: 6.6 }, { t: 0.1, w: 0.74, h: 7.6 }, { t: 0.28, w: 0.86, h: 7.4 }, { t: 0.45, w: 0.93, h: 6.0 },
      { t: 0.62, w: 1.0, h: 4.5 }, { t: 0.76, w: 0.98, h: 3.5 }, { t: 0.9, w: 0.8, h: 2.6 }, { t: 0.97, w: 0.55, h: 2.0 }, { t: 1, w: 0.3, h: 1.5 }]);
    const rows = [], N = 36, X0 = s * F.X;
    for (const t of range(0, 1, 30)) {
      const k = kt.sample(t), along = -F.len * 0.2 - m * 0.5 + t * (F.len + m * 1.5);
      const w = F.w / 2 * k.w + m * 0.8, h = (k.h * (o.low || 1)) + m * 0.6 + (o.base || 0) * 0;
      const base = o.base || 0;
      const c = [X0 + dir[0] * along, base + (h - base) / 2 + base * 0, (F.Z || 0) + dir[2] * along];
      const hh = (h - base) / 2;
      rows.push(PHIS(N).map(f => { const cs = Math.cos(f), sn = Math.sin(f); const x = w * Math.sign(cs) * Math.pow(Math.abs(cs), 0.6), y = hh * Math.sign(sn) * Math.pow(Math.abs(sn), sn < 0 ? 0.35 : 0.85); return [c[0] + lat[0] * x, base + hh + y, c[2] + lat[2] * x]; }));
    }
    return { rows, dir, lat };
  }

  /* ---------- Gesamter Körper als Geometrie ---------- */
  function geometry(B) {
    const G = new E3D.Geo();
    // Rumpf
    const ty = range(B.yNeck + 1.6, B.yCrotch - 0.6, 64);
    G.loft(ty.map(y => torsoRing(B, y)), { capBottom: true });
    // Hals
    const hd = B.head, yChin = hd.top - hd.H;
    const neckRows = range(yChin + 4, B.yNeck - 2.5, 10).map((y, i, arr) => { const k = i / (arr.length - 1); const a = B.nk.a * lerp(0.95, 1.08, k), b = B.nk.b * lerp(0.95, 1.08, k), z = lerp(1.6, -0.4, k); return PHIS(40).map(f => [a * Math.cos(f), y, z + b * Math.sin(f)]); });
    G.loft(neckRows);
    // Kopf
    G.loft(headRowsFine(B), { capTop: true, capBottom: true });
    // Beine + Füsse
    for (const s of [-1, 1]) {
      G.loft(range(B.yCrotch + 11, 4.2, 60).map(y => legRing(B, s, y)), { capBottom: true });
      const fr = footRows(B, s);
      G.loft(fr.rows, { capTop: true, capBottom: true });
    }
    // Arme + Hände + Daumen
    for (const s of [-1, 1]) {
      const dK = B.L + B.hl * 0.5; // Knöchellinie: bis hier Handfläche, danach einzelne Finger
      const ds = range(-3.5, dK, 60);
      G.loft(ds.map(d => armRing(B, s, d)), { capTop: true, capBottom: true, flip: s < 0 });
      const tube = (base, dirs, len, r0, r1, n = 12) => { // gebogener, zur Spitze verjüngter Finger
        let c = base; const rows = [];
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), dir = norm(add(scl(dirs[0], 1 - u), scl(dirs[1], u)));
          if (i) c = add(c, scl(dir, len / (n - 1)));
          const e1 = norm(cross(dir, [0, 0, 1])), e2 = norm(cross(dir, e1));
          const r = lerp(r0, r1, u) * (u > 0.8 ? Math.sqrt(Math.max(0.2, 1 - ((u - 0.8) / 0.2) ** 2)) : 1);
          rows.push(PHIS(14).map(f => add(add(c, scl(e1, Math.cos(f) * r * 0.82)), scl(e2, Math.sin(f) * r))));
        }
        G.loft(rows, { capBottom: true, capTop: true });
      };
      const K = B.armFrame(s, dK - 1.4), PK = B.arm.sample(dK), kf = PK.b / 3.9;
      const FL = [0.9, 1, 0.93, 0.74]; // Zeige-, Mittel-, Ring-, kleiner Finger
      for (let i = 0; i < 4; i++) {
        const off = PK.b * (0.69 - i * 0.46);
        const base = add(K.c, scl(K.e2, off));
        const d0 = norm(add(add(K.t, scl(K.e2, (1.5 - i) * 0.05)), scl(K.e1, -0.08)));
        const d1 = norm(add(add(K.t, scl(K.e2, (1.5 - i) * 0.03)), scl(K.e1, -0.55))); // leicht zur Handfläche gekrümmt
        tube(base, [d0, d1], B.hl * 0.44 * FL[i] + 1.4, PK.b * 0.245 * (i === 3 ? 0.88 : 1), PK.b * 0.21 * (i === 3 ? 0.88 : 1));
      }
      const W = B.armFrame(s, B.L + 2.0);
      const tb = add(add(W.c, scl(W.e2, B.arm.sample(B.L + 2.0).b * 0.72)), scl(W.e1, -0.3));
      tube(tb, [norm(add(add(W.t, scl(W.e2, 0.75)), scl(W.e1, -0.2))), norm(add(add(W.t, scl(W.e2, 0.3)), scl(W.e1, -0.45)))], B.hl * 0.36, PK.b * 0.3, PK.b * 0.23, 10);
    }
    return G.normals();
  }
  const HEAD_T = range(0, 0.4, 12).concat(range(0.41, 0.86, 58), range(0.87, 1, 9));
  const HEAD_PHI = Array.from({ length: 96 }, (_, k) => { const th = k / 96 * TAU; return th - 0.55 * Math.sin(th - PI / 2); }); // vorne dichter für Gesichtszüge
  function headRowsFine(B) {
    const hd = B.head;
    return HEAD_T.map(t => { const P = headP(hd, t, 0); const y = hd.top - t * hd.H; return HEAD_PHI.map(f => { const [x, z] = sect(P, f); return [x, y, z]; }); });
  }
  function headRows(B, extra = 0, t0 = 0, t1 = 1, n = 34) {
    const hd = B.head;
    return range(t0, t1, n).map(t => { const P = headP(hd, t, extra); const y = hd.top - t * hd.H; return PHIS(48).map(f => { const [x, z] = sect(P, f); return [x, y, z]; }); });
  }

  /* ---------- Haare (vereinfachte 3D-Haarschale) ---------- */
  function hair(B, style, noBrows, margin = 1.3) {
    const G = new E3D.Geo(), hd = B.head;
    // [vorne, seitlich, hinten] als Vielfache der Kopfhöhe, Volumen in cm
    const P = { kurz: [0.215, 0.6, 0.84, 0.7], mittel: [0.2, 0.92, 1.0, 1.1], lang: [0.17, 1.9, 2.5, 1.1], dutt: [0.22, 0.62, 0.9, 0.75] }[style] || [0.27, 0.6, 0.9, 0.7];
    const [kf, ks, kb, vol] = P;
    /* Kurze und hochgesteckte Frisuren: Haaransatz mit Schläfe, Koteletten vor dem Ohr, frei über dem Ohr, Nacken (Winkel ab Gesichtsmitte) */
    const line = (style === 'kurz' || style === 'dutt') && track((style === 'kurz'
      ? [[0, kf], [0.45, kf + 0.01], [0.75, kf + 0.06], [0.95, 0.38], [1.15, 0.5], [1.35, 0.5], [1.5, 0.44], [1.9, 0.44], [2.15, 0.62], [2.5, kb - 0.08], [PI, kb]]
      : [[0, kf], [0.6, kf + 0.03], [1.0, 0.36], [1.3, 0.43], [1.9, 0.44], [2.2, 0.62], [2.6, kb - 0.06], [PI, kb]]).map(([t, k]) => ({ t, k }))); // Dutt: straff nach hinten, ohne Koteletten
    const kOf = f => { if (line) return line.sample(Math.abs(angd(f, PI / 2))).k; const fr = Math.sin(f); return fr >= 0 ? lerp(ks, kf, Math.pow(fr, 0.6)) : lerp(ks, kb, -fr); };
    const e = 2 / 2.15, wide = headP(hd, 0.46, 0);
    const radAt = (Pp, f) => { const c = Math.cos(f), s = Math.sin(f); return [Pp.a * Math.sign(c) * Math.pow(Math.abs(c), e), Pp.b * Math.sign(s) * Math.pow(Math.abs(s), e)]; };
    const part = style !== 'kurz'; // Mittelscheitel bei längeren Frisuren
    const N = 96, R = style === 'lang' ? 46 : 30;
    /* Drei Lagen übereinander: innen dicht, aussen locker. Im Shader laufen die Spitzen je Lage unterschiedlich aus,
       dadurch entstehen Strähnen und ein unregelmässiger Haaransatz statt einer glatten Haube. */
    for (let lay = 0; lay < 3; lay++) {
      const rows = [], out = lay * 0.3, ph = lay * 2.1;
      for (const u of range(0, 1, R)) {
        rows.push(PHIS(N).map(f => {
          const k = kOf(f) * (1 + lay * 0.012), t = u * k, y = hd.top - t * hd.H;
          const swell = vol * (0.55 + 0.45 * Math.sin(PI * Math.min(1, u * 1.6))) + (u === 0 ? 0.3 : 0);
          let [x, z] = radAt(headP(hd, Math.min(t, 1), 0), f);
          let off = hd.Z + hd.tr.sample(Math.min(t, 1)).off;
          if (k > 0.85 && t > 0.46) { // Haare fallen ab der breitesten Kopfstelle gerade nach unten
            const [wx, wz] = radAt(wide, f); const wo = hd.Z + hd.tr.sample(0.46).off;
            if (Math.hypot(wx, wz) > Math.hypot(x, z)) { x = wx; z = wz; off = wo; }
            if (y < B.yNeck + 7) { const tp = B.torso.sample(Math.max(y, B.yArm + 2)); const [tx, tz] = sect(tp, f);
              const need = Math.hypot(tx, tz - off) + margin; const cur = Math.hypot(x, z) + swell; // ausserhalb von Rücken und Kleidung
              if (need > cur) { const back = Math.sqrt(Math.max(0, -Math.sin(f))) * clamp((B.yNeck + 7 - y) / 9, 0, 1), sc = 1 + (need / Math.max(1e-3, cur) - 1) * back; x *= sc; z *= sc; } } // nur hinten: seitlich liegt das Haar auf der Schulter
          }
          const clump = (0.10 + 0.16 * lay) * Math.sin(f * 11 + ph) * Math.sin(f * 5.3 + ph * 0.7) * Math.min(1, u * 2.2); // Büschel
          const dip = part ? 0.45 * Math.exp(-((angd(f, PI / 2) / 0.07) ** 2)) * Math.max(0, 1 - u * 2.2) : 0;            // Scheitel
          const r = Math.hypot(x, z) || 1, extra = swell * (style === 'mittel' ? 1 + u * 0.5 : 1) + out + clump - dip;
          const up = Math.max(0, 1 - t * 3.2), lift = (swell + out) * up; // am Oberkopf trägt das Haar nach oben auf, nicht zur Seite
          if (u === 0) return [x * 0.5, y + lift, off + z * 0.5];
          return [x + x / r * extra * (1 - up * 0.6), y + lift, off + z + z / r * extra * (1 - up * 0.6)];
        }));
      }
      G.loft(rows, { capTop: true, zone: () => lay });
    }
    for (let i = 0; i < G.n; i++) G.uvc[i * 2] = G.uv[i * 2] * 60; // Strähnen laufen entlang der Spalten (vom Wirbel zur Spitze), nicht schräg
    if (!noBrows) for (const sg of [-1, 1]) { // Augenbrauen als feine, leicht geschwungene Bögen
      const cols = 12, rowsB = [-1, 0, 1].map(q => Array.from({ length: cols }, (_, j) => {
        const u = j / (cols - 1), f = PI / 2 + sg * (0.17 + u * 0.4);
        const t = 0.447 - 0.014 * Math.sin(u * PI * 0.8) + q * 0.011 * (0.3 + 0.7 * Math.sin(PI * (0.12 + 0.76 * u)));
        const Pp = headP(hd, t, 0), [x, z] = sect(Pp, f), zz = z - Pp.off, r = Math.hypot(x, zz) || 1, o = q ? 0.05 : 0.16;
        return [x + x / r * o, hd.top - t * hd.H, z + zz / r * o];
      }));
      openSheet(G, sg > 0 ? rowsB : rowsB.slice().reverse(), 3);
    }
    if (style === 'dutt') {
      const c = [0, hd.top - hd.H * 0.2, hd.Z - hd.b - 1.6], r = 4.3;
      const rows2 = range(1, -1, 12).map(v => { const yy = c[1] + v * r * 0.85, rr = r * Math.sqrt(Math.max(0.02, 1 - v * v)); return PHIS(32).map(f => [c[0] + Math.cos(f) * rr, yy, c[2] + Math.sin(f) * rr * 0.9]); });
      G.loft(rows2, { capTop: true, capBottom: true, zone: () => 3 });
    }
    return G.normals();
  }
  function openSheet(G, rows, zone = 0) { // offene Fläche (kein geschlossener Ring)
    const R = rows.length, N = rows[0].length, base = G.n;
    for (let r = 0; r < R; r++) for (let c = 0; c < N; c++) { const p = rows[r][c]; G.pos.push(p[0], p[1], p[2]); G.uv.push(c / (N - 1), r / (R - 1)); G.uvc.push(c * 0.9, r * 2.2); G.zone.push(zone); G.n++; }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < N - 1; c++) { const a = base + r * N + c, b = a + 1, d = a + N, e = d + 1; G.idx.push(a, d, b, b, d, e); }
  }

  return { build, geometry, hair, track, sect, ell, torsoRing, legRing, armRing, footRows, headRows, headP, PHIS, range, openSheet, lobe };
})();
