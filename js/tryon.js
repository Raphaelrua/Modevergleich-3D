/* =====================================================================
   TryOn – parametrische 3D-Kleidungsmodelle (Eigenentwicklung)
   Jedes Kleidungsstück wird aus seinen Produkt- und Grössendaten als
   echtes 3D-Mesh um den aktuellen Avatar-Körper erzeugt:
   Radius je Querschnitt = max(Körper + Stoffdicke, Kleidungsmass),
   konvex «überbrückt» wie Stoff, Lagen übereinander ohne Durchdringung.
   Details (Nähte, Taschen, Knöpfe) als eigene, im Code gezeichnete
   Texturen. Zonen-IDs je Vertex für die farbliche Passformanalyse.
   ===================================================================== */
'use strict';

const TryOn = (() => {
  const PI = Math.PI, TAU = PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const { add, scl, norm, cross } = E3D.V3;
  const { sect, range, PHIS, ell } = Avatar;

  /* ---------- 2D-Helfer ---------- */
  function hull(P) {
    const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function radial(poly, c, phi) { // Abstand vom Zentrum c bis zum Polygonrand in Richtung phi
    const dx = Math.cos(phi), dz = Math.sin(phi); let best = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ex = b[0] - a[0], ez = b[1] - a[1], ax = a[0] - c[0], az = a[1] - c[1];
      const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
      const t = (ax * ez - az * ex) / den, s = (ax * dz - az * dx) / den;
      if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t > best) best = t;
    }
    return best;
  }
  const perim = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
  /* Körper-Netz: Umfänge je Zeile glätten, sonst schwankt die Mehrweite und der Stoff bekommt Querrillen */
  const smoothArr = (a, it) => { for (let n = 0; n < it; n++) { const q = a.slice(); for (let i = 1; i < a.length - 1; i++) a[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; } return a; };
  const centroid = P => { let x = 0, z = 0; P.forEach(p => { x += p[0]; z += p[1]; }); return [x / P.length, z / P.length]; };

  /* ---------- Körperquerschnitte ---------- */
  const N = 64;
  const PH = PHIS(N);
  /* Mit Körper-Netz (B.mx) kommen die Querschnitte direkt aus dem Netz, sonst aus der berechneten Figur */
  const armLocal = (B, d, n) => (B.mx && B.mx.arm(d)) || PHIS(n).map(f => sect(B.arm.sample(d), f));
  function torsoPts(B, y) { if (B.mx) { const q = B.mx.torso(Math.max(y, B.yCrotch - 0.5)); if (q) return q; } const P = B.torso.sample(Math.max(y, B.yCrotch - 0.5)); return PHIS(48).map(f => sect(P, f)); }
  function legPts(B, s, y) { if (B.mx) { const q = B.mx.leg(s, y); if (q) return q; } const P = B.leg.sample(y); return PHIS(36).map(f => { const [x, z] = sect(P, f); return [s * P.X + x, P.Z + z]; }); }
  function deltoidPts(B, y) { // Oberarmansatz in die Hülle einbeziehen -> natürliche Schulter
    if (y > B.yShoulder + 2 || y < B.yArm - (B.mx ? 0.5 : 6)) return [];
    const out = [];
    for (const s of [-1, 1]) for (const d of (B.mx ? [-1, 1, 3] : [-3, -1, 1, 3, 5, 7])) {
      const F = B.armFrame(s, d); if (Math.abs(F.c[1] - y) > 2.2) continue;
      armLocal(B, d, 16).forEach(([x, z]) => { const q = add(add(F.c, scl(F.e1, x)), scl(F.e2, z)); out.push([q[0], q[2]]); });
    }
    return out;
  }
  function bodyPoly(B, y, layers) {
    let pts = deltoidPts(B, y);
    if (y >= B.yCrotch - 0.4) pts = pts.concat(torsoPts(B, y));
    if (y < B.yCrotch + 11) pts = pts.concat(legPts(B, -1, y), legPts(B, 1, y));
    for (const L of layers || []) { const q = L.at && L.at(y); if (q) pts = pts.concat(q);
      if (L.legAt && y < B.yCrotch + 3) for (const sd of [-1, 1]) { const ql = L.legAt(sd, y); if (ql) pts = pts.concat(ql); } } // Hosenbeine zählen zur Hülle: Mantel und langes Hemd fallen darüber
    return hull(pts);
  }
  /* Lage (für das Übereinanderziehen): liefert Querschnittspunkte bei y */
  function layerFrom(rows) { // rows: [{y, pts:[[x,z]...]}] absteigend
    return { at: y => {
      if (y > rows[0].y + 0.01 || y < rows[rows.length - 1].y - 0.01) return null;
      for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1]; if (y <= a.y && y >= b.y) { const t = (a.y - y) / ((a.y - b.y) || 1); return a.pts.map((p, k) => [lerp(p[0], b.pts[k][0], t), lerp(p[1], b.pts[k][1], t)]); } }
      return rows[rows.length - 1].pts; } };
  }

  /* Ring eines Kleidungsstücks um ein Hüllpolygon */
  function ring(poly, c, G, t, opt = {}) {
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; poly.forEach(p => { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mnz = Math.min(mnz, p[1]); mxz = Math.max(mxz, p[1]); });
    const ratio = clamp((mxx - mnx) / Math.max(1, mxz - mnz), 1.0, 1.6) * (opt.round ? 0.9 : 1);
    const e = G ? ell(G, Math.max(1, ratio)) : null;
    return PH.map(f => {
      const rb = radial(poly, c, f) + t;
      let r = rb;
      if (e) { const re = e.a * e.b / Math.sqrt((e.b * Math.cos(f)) ** 2 + (e.a * Math.sin(f)) ** 2); if (re > r) r = re; }
      if (opt.mod) r *= opt.mod(f);
      return r;
    });
  }
  function drape(rows, fromIdx, slope) { // Stoff fällt: Radius darf nach unten nur begrenzt abnehmen
    for (let i = Math.max(1, fromIdx); i < rows.length; i++) { const dy = Math.abs(rows[i - 1].y - rows[i].y); for (let k = 0; k < N; k++) rows[i].r[k] = Math.max(rows[i].r[k], rows[i - 1].r[k] - slope * dy); }
  }
  function smoothRows(rows, it = 1) { // leichte vertikale Glättung gegen Kanten
    for (let n = 0; n < it; n++) for (let i = 1; i < rows.length - 1; i++) for (let k = 0; k < N; k++) rows[i].r[k] = Math.max(rows[i].r[k], (rows[i - 1].r[k] + rows[i + 1].r[k]) / 2 * 0.98);
  }
  /* Körper-Netz: Querschnitte schwanken von Zeile zu Zeile leicht – Kerben auffüllen, damit der Stoff glatt fällt */
  function fill(B, rows, it = 3) {
    if (!B.mx) return;
    for (let n = 0; n < it; n++) for (let i = 1; i < rows.length - 1; i++) { const a = rows[i - 1].r, b = rows[i].r, c = rows[i + 1].r; for (let k = 0; k < b.length; k++) { const v = (a[k] + 2 * b[k] + c[k]) / 4; if (v > b[k]) b[k] = v; } }
    const base = rows.map(r => r.r.slice()); // danach leicht glätten, höchstens 2 mm unter die aufgefüllte Form
    for (let n = 0; n < 6; n++) { const prev = rows.map(r => r.r.slice()); for (let i = 1; i < rows.length - 1; i++) for (let k = 0; k < prev[i].length; k++) rows[i].r[k] = Math.max(base[i][k] - 0.3, (prev[i - 1][k] + 2 * prev[i][k] + prev[i + 1][k]) / 4); }
  }
  const ringPts = (row) => PH.map((f, k) => [row.c[0] + Math.cos(f) * row.r[k], row.y, row.c[1] + Math.sin(f) * row.r[k]]);
  const asLayer = rows => layerFrom(rows.map(r => ({ y: r.y, pts: PH.map((f, k) => [r.c[0] + Math.cos(f) * r.r[k], r.c[1] + Math.sin(f) * r.r[k]]) })));

  /* ---------- Kleidungsstücke ---------- */
  const THICK = { tee: 0.3, polo: 0.35, blouse: 0.35, shirt: 0.4, sweater: 0.7, hoodie: 1.0, puffer: 2.2, trench: 0.9, blazer: 0.75, field: 0.9, dress: 0.3, suit: 0.75, jeans: 0.45, chino: 0.4, skirt: 0.4 };

  /* Oberkörper-Hülle (Oberteil, Jacke, Kleid) */
  function upperShell(B, it, layers, zoneOf) {
    const p = it.p, g = it.g, f = p.fit, dress = p.slot === 'dress', outer = it.kind === 'outer';
    const t = (f.chunky ? 1.3 : THICK[p.type] || 0.4);
    const yTop = B.yNeck + 0.6, hemY = Math.max(2, B.yNeck + 0.8 - g.len);
    const shA = g.shoulder / 2 - 0.4;
    const Gat = y => {
      if (y >= B.yArm) return null;
      if (y >= B.yChest) return lerp(g.chest * 0.97, g.chest, (B.yArm - y) / (B.yArm - B.yChest));
      if (dress) {
        if (y >= B.yWaist) return lerp(g.chest, g.waist, (B.yChest - y) / (B.yChest - B.yWaist));
        if (y >= B.ySeat) return lerp(g.waist, g.seat, (B.yWaist - y) / (B.yWaist - B.ySeat));
        const flare = f.skirt === 'flare' ? 1.75 : 1.04;
        return lerp(g.seat, g.seat * flare, clamp((B.ySeat - y) / Math.max(1, B.ySeat - hemY), 0, 1));
      }
      if (y >= B.yBelly) return lerp(g.chest, g.belly, (B.yChest - y) / (B.yChest - B.yBelly));
      return g.belly * 1.02 + Math.max(0, B.yHip - y) * (outer ? 0.32 : 0.12);
    };
    const ys = range(yTop, hemY, Math.max(30, Math.round((yTop - hemY) / 1.6)));
    const polys = ys.map(y => bodyPoly(B, y, layers)), pers = smoothArr(polys.map(perim), B.mx ? 6 : 0), czs = smoothArr(polys.map(q => centroid(q)[1]), B.mx ? 4 : 0);
    /* Körper-Netz: ab der Brust abwärts bleibt die Mittelachse stehen. Sonst wandert sie mit dem Körperschwerpunkt nach vorne,
       und der fallende Stoff (gleicher Radius um eine verschobene Achse) wölbt sich vorne wie ein Bauch oder eine Brust. */
    const iC = B.mx ? ys.findIndex(y => y < B.yChest) : -1, czFix = iC >= 0 ? czs[iC] * 0.6 : 0;
    const rows = ys.map((y, ri) => {
      const poly = polys[ri], c = iC >= 0 && ri >= iC ? [0, czFix] : y >= B.yCrotch + 2 ? [0, czs[ri] * 0.6] : [0, czs[ri]];
      let G = Gat(y);
      const puff = p.type === 'puffer' ? (fz => 1 + 0.03 * Math.abs(Math.sin(PI * (yTop - y) / 7.5))) : null;
      // Mehrweite gleichmässig um die Körperform verteilen: das Oberteil folgt Brust, Bauch und Gesäss, statt als Ellipse abzustehen
      const ease = G ? clamp((G - pers[ri]) / TAU, 0, 30) : 0;
      const r = ring(poly, c, null, (y > B.yShoulder - 1 ? t * 0.7 + 0.2 : t) + ease, { mod: puff });
      if (['Oversize', 'Relaxed'].includes(p.cut) && y <= B.yShoulder - 1.5 && y >= B.yArm - 3) { // überschnittene Schulter
        PH.forEach((ff, k) => { const lat = Math.abs(Math.cos(ff)); if (lat > 0.9) r[k] = Math.max(r[k], shA * lat); });
      }
      return { y, c, r, rb: r.map(v => v - ease) };
    });
    if (B.mx) drape(rows, rows.findIndex(r => r.y < B.yArm - 0.5), 1.0); // unter der Achsel läuft die Schulterweite schräg aus statt als Stufe
    fill(B, rows);
    const chestIdx = rows.findIndex(r => r.y < B.yChest);
    const loose = ['Relaxed', 'Oversize'].includes(p.cut) || outer || p.type === 'blouse' || p.type === 'shirt' || (dress && f.skirt === 'flare');
    drape(rows, chestIdx, dress ? (f.skirt === 'flare' ? 0.15 : 1.2) : loose ? 0.25 : 0.9);
    /* Körper-Netz: Stoff hängt vorne und hinten von Brust und Schulterblatt lotrecht herab. Die Mehrweite an Taille und Bauch
       geht in die Seiten, statt sich vorne wie ein Bauch (oder eine Brust) zu wölben. Nur wo der Körper selbst weiter vorsteht, gilt der Körper. */
    if (B.mx && !dress && chestIdx > 0) {
      /* Umriss auf Brusthöhe (um die feste Mittelachse) als Lot: darunter steht der Stoff in keiner Richtung weiter ab als dort */
      const lim = new Float32Array(N), cz0 = rows[chestIdx].c[1];
      const hasBottom = (layers || []).some(L => L.bottom), overBottom = y => (hasBottom ? 1.0 * clamp((B.yWaist + 12 - y) / 12, 0, 1) : 0), wLow = y => clamp((y - (B.yCrotch + 2)) / 8, 0, 1); // unterhalb des Schritts (Mantel, langes Hemd) fällt der Stoff frei wie bisher; // über Hosenbund, Gürtelschlaufen und Taschen
      rows.forEach(r => { if (r.y > B.yChest + 1.5 || r.y < B.yChest - 3) return; PH.forEach((ff, k) => { const x = Math.cos(ff) * r.r[k], z = r.c[1] + Math.sin(ff) * r.r[k] - cz0, d = Math.hypot(x, z);
        let a = Math.atan2(z, x); if (a < 0) a += TAU; const j = Math.round(a / TAU * N) % N; if (d > lim[j]) lim[j] = d; }); });
      for (let n = 0; n < 2; n++) for (let k = 0; k < N; k++) lim[k] = Math.max(lim[k], (lim[(k + N - 1) % N] + lim[(k + 1) % N]) / 2 * 0.99);
      const keep = loose ? 0.3 : 0.2;
      rows.forEach(r => { if (r.y >= B.yChest - 3) return; for (let k = 0; k < N; k++) { const over = r.r[k] - lim[k]; if (over > 0) r.r[k] = lerp(r.r[k], Math.max(r.rb[k] + (0.5 + overBottom(r.y)), lim[k] + over * keep), wLow(r.y)); } }); // über Hosenbund und Taschen etwas Abstand
      /* Seitlich liegt der Stoff zwischen Körper und Arm: nicht breiter als bis knapp in den Ärmel hinein */
      const armIn = []; for (let d = 0; d <= B.L; d += 1.5) { const Fr = B.armFrame(1, d), A = B.arm.sample(d); armIn.push([Fr.c[1], Fr.c[0] - Math.min(A.a, A.b) * 0.55]); }
      rows.forEach(r => { if (r.y > B.yArm - 2 || r.y < armIn[armIn.length - 1][0]) return; let best = armIn[0]; for (const q of armIn) if (Math.abs(q[0] - r.y) < Math.abs(best[0] - r.y)) best = q;
        const xin = best[1], w = clamp((B.yArm - 2 - r.y) / 5, 0, 1) * wLow(r.y); PH.forEach((ff, k) => { const cs = Math.abs(Math.cos(ff)); if (cs < 0.3) return; const x = cs * r.r[k]; if (x > xin) r.r[k] = Math.max(r.rb[k] + (0.3 + overBottom(r.y)), lerp(r.r[k], xin / cs, w)); }); });
      /* Schulterkappe: nicht breiter als der Ärmel an derselben Höhe, sonst steht sie wie ein Vordach über dem Ärmel */
      const armOut = []; for (let d = 0; d <= 16; d += 1) { const Fr = B.armFrame(1, d), A = B.arm.sample(d); armOut.push([Fr.c[1], Fr.c[0], Fr.c[2], Math.max(A.a, A.b) + t + 0.4 + (layers.some(L => !L.bottom && L.at) ? 1.1 : 0)]); }
      rows.forEach(r => { if (r.y > armOut[0][0] || r.y < B.yArm - 3) return; let q = armOut[0]; for (const e of armOut) if (Math.abs(e[0] - r.y) < Math.abs(q[0] - r.y)) q = e;
        PH.forEach((ff, k) => { const cs = Math.cos(ff), sn = Math.sin(ff); if (Math.abs(cs) < 0.35) return;
          for (let n = 0; n < 24; n++) { const x = Math.abs(cs * r.r[k]), z = r.c[1] + sn * r.r[k]; if (x < q[1] - q[3] * 0.3 || Math.hypot(x - q[1], z - q[2]) <= q[3] || r.r[k] <= r.rb[k]) break; r.r[k] = Math.max(r.rb[k], r.r[k] * 0.985); } }); });
      fill(B, rows, 2);
    }
    if (f.skirt === 'pleat') rows.forEach(r => { if (r.y < B.ySeat) r.r = r.r.map((v, k) => v * (1 + 0.02 * Math.abs(Math.sin(PH[k] * 18)))); });
    const geo = new E3D.Geo();
    geo.loft(rows.map(ringPts), { v: rows.map(r => (yTop - r.y) / (yTop - hemY)), zone: (ri, ci) => zoneOf(rows[ri].y, ri, rows.length, 'body', hemY) });
    return { geo, rows, yTop, hemY, t, layer: asLayer(rows) };
  }

  /* Ärmel entlang des Arms */
  function sleeve(B, s, it, under, zoneOf) {
    const p = it.p, g = it.g, L = B.L; if (!g.sleeve) return null;
    const outer = it.kind === 'outer';
    const t = (p.fit.chunky ? 1.1 : THICK[p.type] || 0.4) + (under ? 0.5 : 0);
    const topG = g.arm, cuffG = g.chest * 0.17 + ({ Slim: 3, Regular: 6, Relaxed: 10, Oversize: 14 }[p.cut] || 6) + (outer ? 5 : 0);
    const d0 = p.cut === 'Oversize' ? 4 : 1.5, dEnd = clamp(g.sleeve - 2, 7, L + 3.5), short = dEnd < L * 0.5;
    const ds = range(d0, dEnd, Math.max(10, Math.round((dEnd - d0) / 1.6)));
    const rows = ds.map(d => {
      const body = armLocal(B, Math.min(d, L + 2), 36);
      let pts = body; if (under) { const u = under(d); if (u) pts = pts.concat(u); }
      const poly = hull(pts);
      let G = short ? lerp(topG, topG * 0.9, d / Math.max(1, dEnd)) * (p.slot === 'dress' ? 1.2 : 1) : lerp(topG, cuffG, clamp(d / L, 0, 1));
      if (d > L) G = Math.max(G, cuffG);
      const puff = p.type === 'puffer' ? 1 + 0.035 * Math.abs(Math.sin(PI * d / 7.5)) : 1;
      const full = ring(poly, [0, 0], G, t, { round: true }).map(v => v * puff);
      if (!B.mx || d > 10) return { d, r: full };
      const tight = ring(poly, [0, 0], null, t), w = clamp((d - d0) / (10 - d0), 0, 1), ws = w * w * (3 - 2 * w); // Ärmelansatz läuft aus der Schulter heraus statt als Stufe
      return { d, r: full.map((v, k) => lerp(Math.min(v, tight[k] + 0.4), v, ws)) };
    });
    fill(B, rows);
    const pts3 = rows.map(row => { const F = B.armFrame(s, row.d); return PH.map((f, k) => add(add(F.c, scl(F.e1, Math.cos(f) * row.r[k])), scl(F.e2, Math.sin(f) * row.r[k]))); });
    const geo = new E3D.Geo();
    geo.loft(pts3, { flip: s < 0, v: rows.map((r, i) => i / (rows.length - 1)), zone: (ri) => zoneOf(rows[ri].d, ri, rows.length, 'sleeve', dEnd) });
    const at = d => { if (d < rows[0].d || d > rows[rows.length - 1].d) return null; let i = 0; while (i < rows.length - 2 && d > rows[i + 1].d) i++; const a = rows[i], b = rows[i + 1], tt = (d - a.d) / ((b.d - a.d) || 1); return PH.map((f, k) => { const r = lerp(a.r[k], b.r[k], tt); return [Math.cos(f) * r, Math.sin(f) * r]; }); };
    return { geo, at, dEnd };
  }

  /* Hose: Bund-/Gesässteil + zwei Beine */
  function pants(B, it, layers, zoneOf) {
    const p = it.p, g = it.g, t = THICK[p.type] || 0.42, leg = p.fit.leg || 'straight';
    const wbY = p.fit.rise === 'high' ? B.yWaist + 0.5 : B.yWaist - 3.5;
    const hemRaw = B.yCrotch - g.inseam, hemY = Math.max(1.2, hemRaw), stack = hemRaw < 1.2;
    const ysP = range(wbY, B.yCrotch + 1, 18);
    const Gp = y => y >= B.ySeat ? lerp(g.waist, g.seat, clamp((wbY - y) / Math.max(1, wbY - B.ySeat), 0, 1)) : g.seat * lerp(1, 0.9, clamp((B.ySeat - y) / (B.ySeat - B.yCrotch), 0, 1));
    // Mehrweite gleichmässig um die Körperform verteilen (statt Ellipse) -> Bund und Gesäss folgen der Hüfte,
    // zum Schritt hin läuft die Mehrweite aus, damit das Beckenteil bündig in die Hosenbeine übergeht.
    const thighTop = g.thigh * 1.06;
    const easeLegTop = clamp((thighTop - perim(hull(legPts(B, 1, B.yCrotch + 3)))) / TAU, 0, 5);
    const polysP = ysP.map(y => bodyPoly(B, y, layers)), persP = smoothArr(polysP.map(perim), B.mx ? 4 : 0);
    const rowsP = ysP.map((y, ri) => {
      const poly = polysP[ri], c = [0, centroid(poly)[1] * 0.6];
      const fade = clamp((y - B.yCrotch - 1) / Math.max(1, B.ySeat - B.yCrotch - 1), 0, 1);
      const ease = lerp(easeLegTop, clamp((Gp(y) - persP[ri]) / TAU, 0, 5), fade);
      return { y, c, r: ring(poly, c, null, t + ease) };
    });
    fill(B, rowsP);
    const pelvis = new E3D.Geo();
    pelvis.loft(rowsP.map(ringPts), { capBottom: true, v: rowsP.map(r => (wbY - r.y) / (wbY - B.yCrotch - 1)), zone: ri => zoneOf(rowsP[ri].y, ri, rowsP.length, 'pelvis', wbY) });
    const kneeG = g.thigh * ({ straight: 0.74, wide: 0.98, tapered: 0.66, relaxed: 0.8 }[leg] || 0.74);
    const hemG = leg === 'wide' ? g.thigh * 1.08 : kneeG * ({ straight: 0.97, tapered: 0.8, relaxed: 0.92 }[leg] || 0.95);
    const Gz = y => y > B.yCrotch - 2 ? g.thigh * 1.06 : y > B.yKnee ? lerp(g.thigh, kneeG, (B.yCrotch - 2 - y) / (B.yCrotch - 2 - B.yKnee)) : lerp(kneeG, hemG, clamp((B.yKnee - y) / Math.max(1, B.yKnee - hemY), 0, 1));
    const legs = [-1, 1].map(s => {
      const ys = range(B.yCrotch + 3, hemY, Math.max(24, Math.round((B.yCrotch + 3 - hemY) / 2.2)));
      const rows = ys.map(y => {
        const P = B.leg.sample(y); let pts = legPts(B, s, y);
        for (const L of layers || []) { const q = L.legAt && L.legAt(s, y); if (q) pts = pts.concat(q); }
        const poly = hull(pts), c = [s * P.X + (leg === 'wide' ? s * 1.2 : 0), P.Z];
        const k = stack && y < 12 ? 1 + 0.04 * (1 + Math.sin(y * 1.6)) : 1;
        return { y, c, r: ring(poly, c, null, t + clamp((Gz(y) * k - perim(poly)) / TAU, 0, 14)) };
      });
      fill(B, rows);
      // Oberer Beinansatz deckt die Bundunterkante ab
      const geo = new E3D.Geo();
      geo.loft(rows.map(ringPts), { v: rows.map(r => (B.yCrotch + 3 - r.y) / (B.yCrotch + 3 - hemY)), zone: ri => zoneOf(rows[ri].y, ri, rows.length, 'leg', hemY) });
      return { s, geo, rows };
    });
    const legLayer = { legAt: (s, y) => { const L = legs.find(l => l.s === s); const lay = asLayer(L.rows); return lay.at(y); } };
    return { pelvis, legs, wbY, hemY, stack, layer: asLayer(rowsP), legLayer };
  }

  /* Rock */
  function skirt(B, it, layers, zoneOf) {
    const g = it.g, f = it.p.fit, t = 0.4;
    const wbY = B.yWaist + 0.5, hemY = Math.max(3, wbY - g.len);
    const flare = f.skirt === 'pleat' ? 1.32 : f.skirt === 'aline' ? 1.3 : 1.05;
    const Gz = y => y >= B.ySeat ? lerp(g.waist, g.seat, clamp((wbY - y) / (wbY - B.ySeat), 0, 1)) : lerp(g.seat, g.seat * flare, clamp((B.ySeat - y) / Math.max(1, B.ySeat - hemY), 0, 1));
    const ys = range(wbY, hemY, Math.max(24, Math.round((wbY - hemY) / 1.7)));
    const cSk = [0, centroid(bodyPoly(B, B.ySeat, layers))[1] * 0.7]; // unter dem Gesäss bleibt die Mittelachse stehen, sonst entstehen Querringe
    const rows = ys.map(y => { const poly = bodyPoly(B, y, layers), c = y < B.ySeat ? cSk : [0, centroid(poly)[1] * 0.7]; return { y, c, r: ring(poly, c, Gz(y), y < B.yCrotch ? t + 0.8 : t) }; });
    fill(B, rows);
    drape(rows, rows.findIndex(r => r.y < B.ySeat), 0.08);
    if (B.mx) { const i0 = rows.findIndex(r => r.y < B.ySeat - 4); if (i0 > 0) for (let n = 0; n < 5; n++) { const q = rows.map(r => r.r.slice()); for (let i = i0; i < rows.length - 1; i++) for (let k = 0; k < N; k++) rows[i].r[k] = (q[i - 1][k] + 2 * q[i][k] + q[i + 1][k]) / 4; } } // frei fallender Rockteil: glatt
    if (f.skirt === 'pleat') rows.forEach(r => { if (r.y < B.yHip) r.r = r.r.map((v, k) => v * (1 + 0.028 * Math.abs(Math.sin(PH[k] * 20)) * clamp((B.yHip - r.y) / 10, 0, 1))); });
    const geo = new E3D.Geo();
    geo.loft(rows.map(ringPts), { v: rows.map(r => (wbY - r.y) / (wbY - hemY)), zone: ri => zoneOf(rows[ri].y, ri, rows.length, 'skirt', hemY) });
    return { geo, rows, hemY, layer: asLayer(rows) };
  }

  /* Kragen, Bündchen, Kapuze */
  function collar(B, it, pad) {
    const p = it.p, nk = B.nk, geo = new E3D.Geo(), type = p.type, neck = p.fit.neck;
    const ringAt = (y, ex, zoff = 0) => PH.map(f => [(nk.a + ex) * Math.cos(f), y, (B.nkZ || 0) + zoff - 0.2 + (nk.b + ex) * Math.sin(f)]);
    if ((neck === 'collar' || neck === 'polo' || neck === 'stand') && pad) return null; // abstehende Kragen weggelassen: sie standen wie ein Teller vom Hals ab
    if (neck === 'collar' || neck === 'polo' || neck === 'stand') { // Hemd und Polo: schmales Halsbündchen statt Kragen
      const ex = 0.5 + (THICK[type] || 0.3);
      geo.loft([ringAt(B.yNeck + 1.6, ex - 0.15, 0.1), ringAt(B.yNeck + 0.5, ex + 0.25), ringAt(B.yNeck - 0.4, ex + 0.35)], { v: [0, 0.5, 1] });
    } else if (neck === 'collar' || neck === 'polo') {
      const ex = 0.9 + pad;
      geo.loft([ringAt(B.yNeck + 3.6, ex, 0.4), ringAt(B.yNeck + 1.5, ex + 0.1, 0.2), ringAt(B.yNeck - 0.5, ex + 0.3)], { v: [0, 0.5, 1] }); // Kragensteg
      geo.loft([ringAt(B.yNeck + 3.9, ex + 0.35, 0.4), ringAt(B.yNeck + 1.5, ex + 1.6, 0.2), ringAt(B.yNeck - 1.4, ex + 3.0, 0)], { v: [0, 0.5, 1] }); // Kragenblatt
    } else if (neck === 'stand') {
      const ex = 2.2 + pad;
      geo.loft([ringAt(B.yNeck + 6.5, ex - 0.4, 0.6), ringAt(B.yNeck + 3, ex, 0.3), ringAt(B.yNeck - 0.5, ex + 0.6)], { v: [0, 0.5, 1] });
    } else if (neck === 'hood') {
      geo.loft([ringAt(B.yNeck + 2.5, 2.4, -0.4), ringAt(B.yNeck + 0.5, 3.4, -0.6), ringAt(B.yNeck - 1.5, 3.6, -0.8)], { v: [0, 0.5, 1] });
      const rows = range(B.yNeck + 9, B.yArm - 3, 10).map((y, i, arr) => { const k = i / (arr.length - 1), R = lerp(nk.a + 4, nk.a + 7.5, Math.sin(k * PI) * 0.6 + k * 0.4); const ring2 = []; for (let j = 0; j <= 24; j++) { const f = lerp(PI * 1.12, PI * 1.88, j / 24); ring2.push([R * Math.cos(f) * 1.15, y, -1.5 + R * Math.sin(f) * (0.9 - 0.2 * k)]); } return ring2; });
      Avatar.openSheet(geo, rows);
    } else if (neck === 'crew' || neck === 'scoop') {
      const ex = (neck === 'scoop' ? 1.6 : 0.5) + pad + (THICK[type] || 0.3);
      geo.loft([ringAt(B.yNeck + 1.0, ex - 0.15, 0.1), ringAt(B.yNeck + 0.4, ex + 0.25), ringAt(B.yNeck - 0.4, ex + 0.35)], { v: [0, 0.5, 1] });
    } else return null;
    return geo;
  }

  /* Schuhe */
  function shoe(B, s, it, ghostX) {
    const t = it.p.type, geo = new E3D.Geo(), sole = new E3D.Geo();
    const Bx = ghostX !== undefined ? { ...B, foot: { ...B.foot, X: ghostX } } : B; // X wird je Seite gespiegelt
    const m = t === 'boot' ? 0.6 : 0.45, soleH = t === 'sneaker' ? 2.6 : t === 'boot' ? 1.8 : 1.0;
    const up = Avatar.footRows(Bx, s, { margin: m, low: t === 'loafer' ? 0.88 : 1, base: soleH * 0.6 });
    geo.loft(up.rows, { capTop: true, capBottom: true, v: up.rows.map((_, i) => i / (up.rows.length - 1)), zone: ri => (ri / up.rows.length > 0.62 ? ZONES.foot : ri / up.rows.length > 0.35 ? ZONES.width : 0) });
    const so = Avatar.footRows(Bx, s, { margin: m + 0.35, low: soleH / 7.4, base: 0 });
    sole.loft(so.rows, { capTop: true, capBottom: true, zone: ri => (ri / so.rows.length > 0.62 ? ZONES.foot : 0) });
    let shaft = null, open = null;
    if (t !== 'boot') { // Einstiegsöffnung
      let top = 0, cx = 0, cz = 0, n = 0; up.rows.forEach((row, i) => { if (i > 3 && i < 9) row.forEach(p => { if (p[1] > top) top = p[1]; }); });
      up.rows.slice(3, 8).forEach(row => row.forEach(p => { cx += p[0]; cz += p[2]; n++; }));
      cx /= n; cz /= n; open = new E3D.Geo();
      const rr = [3.1, 4.2]; const rows = [0, 1].map(k => PHIS(24).map(f => [cx + Math.cos(f) * rr[0] * (k ? 1 : 0.02), top + 0.15, cz - 1.2 + Math.sin(f) * rr[1] * (k ? 1 : 0.02)]));
      open.loft(rows, { flip: true });
    }
    if (t === 'boot') {
      shaft = new E3D.Geo();
      const X = s * (ghostX !== undefined ? ghostX : B.foot.X);
      const rows = range(16.5, 3.5, 8).map(y => { const Pl = B.leg.sample(Math.max(y, 4.5)); const r = Math.max(Pl.a, Pl.b) + 0.9 + (y < 8 ? (8 - y) * 0.5 : 0); return PH.map(f => [(B.mx ? s * Pl.X : X) + Math.cos(f) * r, y, (B.mx ? Pl.Z : -1.2) + Math.sin(f) * r * (y < 8 ? 1.25 : 1.05)]); });
      shaft.loft(rows, { v: rows.map((_, i) => i / 7) });
    }
    return { geo, sole, shaft, open };
  }

  /* ---------- Detailtexturen (eigene Zeichnungen auf Canvas) ---------- */
  const texCache = new Map();
  function tex(key, draw) {
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const x = cv.getContext('2d'); draw(x, 512, 512);
    texCache.set(key, cv); return cv;
  }
  const U = u => u * 512, V = v => v * 512;
  function stitchL(x, pts, col = 'rgba(214,160,80,.95)', w = 2, dash = [6, 4]) { x.save(); x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(U(p[0]), V(p[1])) : x.moveTo(U(p[0]), V(p[1])))); x.stroke(); x.restore(); }
  function lineL(x, pts, col, w = 2) { stitchL(x, pts, col, w, []); }
  function both(x, fn) { fn(0); }
  function btn(x, u, v, r, col) { x.fillStyle = col; x.beginPath(); x.arc(U(u), V(v), r, 0, TAU); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; x.stroke(); }
  function detailTex(p, piece, info) {
    const t = p.type, key = t + '|' + piece + '|' + p.id + '|' + JSON.stringify(info || {});
    return tex(key, (x, W, H) => {
      x.clearRect(0, 0, W, H);
      const den = p.tex === 'denim', st = den ? 'rgba(212,155,72,.95)' : 'rgba(0,0,0,.28)', dk = 'rgba(0,0,0,.32)', lt = 'rgba(255,255,255,.22)';
      const side = (col = dk) => { for (const u of [0.002, 0.5, 0.998]) lineL(x, [[u, 0], [u, 1]], col, 2); };
      if (piece === 'pelvis') {
        const vb = info.wbV;
        lineL(x, [[0, vb], [1, vb]], dk, 2.5); stitchL(x, [[0, vb - 0.02], [1, vb - 0.02]], st); stitchL(x, [[0, vb + 0.03], [1, vb + 0.03]], st);
        for (const u of [0.13, 0.37, 0.62, 0.75, 0.88]) { x.fillStyle = dk; x.fillRect(U(u) - 5, 0, 10, V(vb + 0.05)); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(U(u) - 3, 0, 6, V(vb + 0.05)); }
        btn(x, 0.25, vb * 0.5, 7, den ? '#A88A55' : 'rgba(30,30,30,.7)');
        if (t === 'jeans') {
          stitchL(x, [[0.258, vb], [0.258, 0.55], [0.245, 0.64], [0.235, 0.62]], st); lineL(x, [[0.25, vb], [0.25, 0.66]], dk, 2);
          for (const sg of [-1, 1]) { stitchL(x, [[0.25 + sg * 0.07, vb], [0.25 + sg * 0.09, 0.22], [0.25 + sg * 0.13, 0.32], [0.25 + sg * 0.18, 0.34]], st); lineL(x, [[0.25 + sg * 0.065, vb], [0.25 + sg * 0.085, 0.23], [0.25 + sg * 0.125, 0.33], [0.25 + sg * 0.18, 0.35]], dk, 2); btn(x, 0.25 + sg * 0.07, vb + 0.02, 4, '#B07A45'); }
          stitchL(x, [[0.33, vb + 0.02], [0.33, 0.2], [0.37, 0.2], [0.37, vb + 0.02]], st);
          lineL(x, [[0.56, 0.3], [0.75, 0.2], [0.94, 0.3]], dk, 2); stitchL(x, [[0.56, 0.33], [0.75, 0.23], [0.94, 0.33]], st);
          for (const c of [0.67, 0.83]) { const w = 0.055; x.fillStyle = 'rgba(0,0,0,.06)'; x.beginPath(); x.moveTo(U(c - w), V(0.38)); x.lineTo(U(c + w), V(0.38)); x.lineTo(U(c + w * 0.9), V(0.82)); x.lineTo(U(c), V(0.9)); x.lineTo(U(c - w * 0.9), V(0.82)); x.closePath(); x.fill(); stitchL(x, [[c - w, 0.38], [c + w, 0.38], [c + w * 0.9, 0.82], [c, 0.9], [c - w * 0.9, 0.82], [c - w, 0.38]], st); stitchL(x, [[c - w * 0.6, 0.55], [c, 0.62], [c + w * 0.6, 0.55]], st); }
        } else {
          lineL(x, [[0.25, vb], [0.25, 0.62]], dk, 2); stitchL(x, [[0.262, vb], [0.262, 0.58], [0.25, 0.63]], 'rgba(0,0,0,.25)');
          for (const sg of [-1, 1]) lineL(x, [[0.25 + sg * 0.11, vb], [0.25 + sg * 0.19, 0.42]], dk, 2.5);
          for (const c of [0.67, 0.83]) { lineL(x, [[c - 0.05, 0.4], [c + 0.05, 0.4]], dk, 3); btn(x, c, 0.37, 4, 'rgba(30,30,30,.6)'); }
        }
        side(den ? 'rgba(0,0,0,.25)' : dk);
      } else if (piece === 'leg') {
        for (const u of [0.002, 0.5, 0.998]) { lineL(x, [[u, 0], [u, 1]], dk, 2.5); if (den) { stitchL(x, [[u + 0.012, 0], [u + 0.012, 1]], st); stitchL(x, [[u - 0.012, 0], [u - 0.012, 1]], st); } }
        lineL(x, [[0, 0.985], [1, 0.985]], dk, 2); stitchL(x, [[0, 0.96], [1, 0.96]], st);
        if (den) { /* keine künstlichen Waschungseffekte */ }
        else { lineL(x, [[0.25, 0], [0.25, 1]], 'rgba(255,255,255,.18)', 3); lineL(x, [[0.75, 0], [0.75, 1]], 'rgba(255,255,255,.12)', 3); }
      } else if (piece === 'body' || piece === 'sleeve') {
        const vh = info.hemV ?? 0.97;
        if (piece === 'body') side('rgba(0,0,0,.18)');
        const rib = ['sweater', 'hoodie'].includes(t);
        if (rib) { const v0 = piece === 'body' ? 1 - info.ribV : 1 - info.ribV; for (let u = 0; u < 1; u += 0.006) lineL(x, [[u, v0], [u, 1]], 'rgba(0,0,0,.2)', 1.5); lineL(x, [[0, v0], [1, v0]], 'rgba(0,0,0,.25)', 2); }
        else if (t !== 'puffer') { stitchL(x, [[0, vh], [1, vh]], 'rgba(0,0,0,.3)', 1.6, [5, 3]); stitchL(x, [[0, vh - 0.012], [1, vh - 0.012]], 'rgba(0,0,0,.3)', 1.6, [5, 3]); }
        if (piece === 'body') {
          if (t === 'shirt' || t === 'polo') {
            const ve = t === 'polo' ? 0.22 : 1; lineL(x, [[0.238, 0], [0.238, ve]], dk, 2); lineL(x, [[0.262, 0], [0.262, ve]], dk, 2);
            const nb = t === 'polo' ? 2 : 7; for (let i = 0; i < nb; i++) btn(x, 0.25, 0.04 + i * (ve - 0.08) / Math.max(1, nb - 1), 5, 'rgba(250,248,240,.95)');
            if (p.id === 'HM-801') { const u0 = 0.3, u1 = 0.36; x.fillStyle = 'rgba(0,0,0,.04)'; x.fillRect(U(u0), V(0.12), U(u1 - u0), V(0.16)); stitchL(x, [[u0, 0.12], [u0, 0.28], [u1, 0.28], [u1, 0.12]], 'rgba(0,0,0,.3)', 1.6, [4, 3]); }
            lineL(x, [[0.55, 0.1], [0.95, 0.1]], 'rgba(0,0,0,.18)', 2);
          }
          if (t === 'hoodie') { x.fillStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.moveTo(U(0.17), V(0.92 - info.ribV)); x.lineTo(U(0.33), V(0.92 - info.ribV)); x.lineTo(U(0.3), V(0.6)); x.lineTo(U(0.2), V(0.6)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; x.stroke(); lineL(x, [[0.235, 0.02], [0.23, 0.2]], 'rgba(255,255,255,.75)', 4); lineL(x, [[0.265, 0.02], [0.27, 0.2]], 'rgba(255,255,255,.75)', 4); }
          if (t === 'puffer') { for (let v = info.quilt; v < 1; v += info.quilt) { lineL(x, [[0, v], [1, v]], 'rgba(0,0,0,.45)', 2.5); lineL(x, [[0, v + 0.008], [1, v + 0.008]], 'rgba(255,255,255,.12)', 2); } lineL(x, [[0.25, 0], [0.25, 1]], 'rgba(160,160,160,.95)', 4); lineL(x, [[0.25, 0], [0.25, 1]], 'rgba(0,0,0,.5)', 1); }
          if (t === 'field') { lineL(x, [[0.25, 0], [0.25, 1]], 'rgba(120,110,90,.95)', 4); for (const sg of [-1, 1]) for (const [v0, v1] of [[0.17, 0.36], [0.55, 0.8]]) { const u0 = 0.25 + sg * 0.035, u1 = 0.25 + sg * 0.13; x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(U(Math.min(u0, u1)), V(v0), U(Math.abs(u1 - u0)), V(v1 - v0)); stitchL(x, [[u0, v0], [u0, v1], [u1, v1], [u1, v0], [u0, v0]], 'rgba(0,0,0,.35)', 1.6, [4, 3]); x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(U(Math.min(u0, u1)), V(v0), U(Math.abs(u1 - u0)), V(0.04)); btn(x, (u0 + u1) / 2, v0 + 0.03, 4, 'rgba(60,50,40,.8)'); } }
          if (t === 'blazer' || t === 'suit' || t === 'trench') {
            const vB = info.vB, hw = info.hw;
            for (const sg of [-1, 1]) { x.fillStyle = 'rgba(0,0,0,.09)'; x.beginPath(); x.moveTo(U(0.25 + sg * hw), 0); x.lineTo(U(0.25 + sg * (hw + 0.055)), 0); x.lineTo(U(0.25 + sg * (hw + 0.05)), V(vB * 0.35)); x.lineTo(U(0.25 + sg * 0.006), V(vB)); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.stroke(); }
            lineL(x, [[0.25, vB], [0.245, 1]], 'rgba(0,0,0,.4)', 2);
            if (t === 'trench') { for (const v of [vB + 0.03, vB + 0.13, vB + 0.23]) for (const sg of [-1, 1]) btn(x, 0.25 + sg * 0.04, v, 6, 'rgba(40,30,20,.75)'); lineL(x, [[0.28, vB], [0.282, 1]], 'rgba(0,0,0,.3)', 2); }
            else btn(x, 0.25, vB + 0.02, 6, 'rgba(25,25,25,.8)');
            for (const sg of [-1, 1]) { x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(U(0.25 + sg * 0.1) - 22, V(0.62), 44, 12); x.strokeStyle = 'rgba(0,0,0,.3)'; x.strokeRect(U(0.25 + sg * 0.1) - 22, V(0.62), 44, 12); }
            if (t !== 'trench') lineL(x, [[0.17, 0.2], [0.21, 0.19]], 'rgba(0,0,0,.35)', 3);
          }
          if (info.beltV) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, V(info.beltV) - 10, W, 20); lineL(x, [[0, info.beltV - 0.02], [1, info.beltV - 0.02]], 'rgba(0,0,0,.3)', 1.5); lineL(x, [[0, info.beltV + 0.02], [1, info.beltV + 0.02]], 'rgba(0,0,0,.3)', 1.5); if (t === 'trench') { x.strokeStyle = 'rgba(40,30,20,.8)'; x.lineWidth = 4; x.strokeRect(U(0.29) - 10, V(info.beltV) - 12, 20, 24); } else { x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(U(0.27), V(info.beltV), 14, 9, 0, 0, TAU); x.fill(); lineL(x, [[0.27, info.beltV], [0.26, info.beltV + 0.14]], 'rgba(0,0,0,.25)', 6); } }
        } else { // Ärmel
          if (['shirt'].includes(t) && info.long) { lineL(x, [[0, 0.9], [1, 0.9]], 'rgba(0,0,0,.3)', 2); btn(x, 0.5, 0.95, 4, 'rgba(250,248,240,.95)'); }
          if (t === 'puffer') for (let v = info.quilt; v < 1; v += info.quilt) { lineL(x, [[0, v], [1, v]], 'rgba(0,0,0,.45)', 2.5); }
          if (t === 'polo') { for (let u = 0; u < 1; u += 0.008) lineL(x, [[u, 0.88], [u, 1]], 'rgba(0,0,0,.18)', 1.5); }
        }
      } else if (piece === 'skirt') {
        lineL(x, [[0, info.wbV], [1, info.wbV]], dk, 2.5);
        if (p.fit.denim) { stitchL(x, [[0, info.wbV + 0.02], [1, info.wbV + 0.02]], st); lineL(x, [[0.25, info.wbV], [0.25, 1]], dk, 2); stitchL(x, [[0.262, info.wbV], [0.262, 1]], st); for (let i = 0; i < 6; i++) btn(x, 0.25, info.wbV + 0.06 + i * 0.15, 6, '#A88A55'); for (const sg of [-1, 1]) stitchL(x, [[0.25 + sg * 0.07, info.wbV], [0.25 + sg * 0.1, 0.25], [0.25 + sg * 0.17, 0.3]], st); stitchL(x, [[0, 0.97], [1, 0.97]], st); }
        else stitchL(x, [[0, 0.985], [1, 0.985]], 'rgba(0,0,0,.25)', 1.5, [4, 3]);
        side('rgba(0,0,0,.15)');
      } else if (piece === 'collar') {
        lineL(x, [[0, 0.03], [1, 0.03]], 'rgba(0,0,0,.25)', 2); stitchL(x, [[0, 0.12], [1, 0.12]], 'rgba(0,0,0,.25)', 1.5, [4, 3]);
        if (['crew', 'scoop'].includes(p.fit.neck)) for (let u = 0; u < 1; u += 0.006) lineL(x, [[u, 0], [u, 1]], 'rgba(0,0,0,.14)', 1.5);
      } else if (piece === 'shoe') {
        lineL(x, [[0, 0.995], [1, 0.995]], 'rgba(0,0,0,.2)', 2);
        if (t === 'sneaker') { for (let i = 0; i < 5; i++) { const v = 0.36 + i * 0.05; lineL(x, [[0.2, v], [0.3, v + 0.015]], 'rgba(235,232,225,.95)', 5); lineL(x, [[0.2, v + 0.015], [0.3, v]], 'rgba(220,216,208,.95)', 5); } stitchL(x, [[0.05, 0.7], [0.25, 0.86], [0.45, 0.7]], 'rgba(0,0,0,.3)', 1.6, [4, 3]); lineL(x, [[0, 0.22], [1, 0.22]], 'rgba(0,0,0,.12)', 2); }
        if (t === 'loafer') { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(U(0.14), V(0.42), U(0.22), V(0.06)); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(U(0.25), V(0.45), 18, 6, 0, 0, TAU); x.fill(); stitchL(x, [[0.08, 0.55], [0.25, 0.92], [0.42, 0.55]], 'rgba(0,0,0,.35)', 2, [4, 3]); }
        if (t === 'boot') { for (const u of [0.0, 0.5]) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.moveTo(U(u - 0.06), V(0)); x.lineTo(U(u + 0.06), V(0)); x.lineTo(U(u), V(0.45)); x.closePath(); x.fill(); } }
      } else if (piece === 'shaft') {
        for (const u of [0.0, 0.5, 1.0]) { x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.moveTo(U(u - 0.07), 0); x.lineTo(U(u + 0.07), 0); x.lineTo(U(u), V(0.8)); x.closePath(); x.fill(); }
        x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(U(0.73), 0, 18, V(0.12));
      }
    });
  }

  /* ---------- Materialien ---------- */
  const MAT = {
    cotton: { rough: 0.85, spec: 0.12, sheen: 0.35, pat: 'cotton', patS: 1 }, denim: { rough: 0.85, spec: 0.12, sheen: 0.3, pat: 'denim', patS: 1, bump: 1.4 },
    knit: { rough: 0.95, spec: 0.05, sheen: 0.5, pat: 'knit', patS: 1, bump: 2.2 }, rib: { rough: 0.9, spec: 0.08, sheen: 0.4, pat: 'rib', patS: 1, bump: 1.4 },
    wool: { rough: 0.95, spec: 0.06, sheen: 0.55, pat: 'wool', patS: 1, bump: 1.0 }, linen: { rough: 0.85, spec: 0.1, sheen: 0.3, pat: 'linen', patS: 1, bump: 1.3 },
    satin: { rough: 0.32, spec: 0.75, sheen: 0.55, pat: 'none' }, canvas: { rough: 0.85, spec: 0.1, sheen: 0.25, pat: 'canvas', patS: 1, bump: 1.0 },
    twill: { rough: 0.8, spec: 0.14, sheen: 0.3, pat: 'twill', patS: 1, bump: 0.9 }, suiting: { rough: 0.7, spec: 0.2, sheen: 0.35, pat: 'suiting', patS: 1.6, bump: 0.6 },
    nylon: { rough: 0.45, spec: 0.42, sheen: 0.3, pat: 'none' }, leather: { rough: 0.35, spec: 0.8, sheen: 0.15, pat: 'none' }, suede: { rough: 0.95, spec: 0.05, sheen: 0.7, pat: 'suede', patS: 1, bump: 0.8 },
    oxford: { rough: 0.85, spec: 0.1, sheen: 0.3, pat: 'oxford', patS: 1, bump: 0.6 }, pique: { rough: 0.85, spec: 0.1, sheen: 0.35, pat: 'pique', patS: 1, bump: 1.2 }
  };
  const mat = (it, extra = {}) => ({ color: E3D.hex2lin(it.col), inner: 0.55, ...(MAT[it.p.tex] || MAT.cotton), ...extra });

  /* ---------- Produkt -> Kleidungsteile ---------- */
  function itemsFor(p, colorKey, si, li) {
    const col = C[colorKey][1], g = garmentFor(p, si, li);
    if (p.slot === 'suit') return [{ p: { ...p, type: 'suit', slot: 'outer' }, col, g, kind: 'outer', pid: p.id }, { p: { ...p, type: 'chino', slot: 'suit', fit: { ...p.fit, rise: 'mid' } }, col, g, kind: 'suitpants', pid: p.id }];
    const kind = p.slot === 'outer' ? 'outer' : p.slot === 'dress' ? 'dress' : p.slot === 'shoes' ? 'shoes' : p.slot === 'bottom' ? 'bottom' : 'top';
    return [{ p, col, g, kind, pid: p.id }];
  }

  /* ---------- Gesamtes Outfit als 3D-Teile ---------- */
  /* opts: { ghost: Produktbild ohne Körper, zones: {pid: [zone…]} } */
  function build(B, items, opts = {}) {
    const out = [];
    const by = k => items.find(i => i.kind === k);
    const top = by('top'), bottom = by('bottom'), outer = by('outer'), dress = by('dress'), shoes = by('shoes'), suitP = by('suitpants');
    let upper = dress || top;
    if (!upper && outer && !opts.ghost) upper = { p: { id: '_base', type: 'tee', slot: 'top', cut: 'Regular', fit: { len: B.m.backLength + 22, sleeve: 20, neck: 'crew' }, tex: 'cotton' }, g: { chest: B.m.chest + 12, belly: Math.max(B.m.belly, B.m.waist) + 14, arm: B.m.upperArm + 6, shoulder: B.m.shoulder + 0.5, len: B.m.backLength + 22, sleeve: 20 }, col: '#E9E4DB', kind: 'top', base: true };
    if (!upper && outer && opts.ghost) upper = null;
    const zoneFn = (it) => {
      const zs = (opts.zones && opts.zones[it.pid]) ? new Set(opts.zones[it.pid].map(z => z.key)) : null;
      const has = k => !zs || zs.has(k);
      return (y, ri, n, kindPart, ref) => {
        let k = null; const part = kindPart === 'body' ? 'upper' : kindPart;
        const pick = (...ks) => ks.find(has) || null;
        if (part === 'upper') { // ref = Saumhöhe
          if (y < ref + 4.5 && has('len')) k = 'len';
          else if (y >= B.yShoulder - 3) k = pick('shoulder', 'chest');
          else if (y >= B.yUnder - 2) k = pick('chest');
          else if (y >= B.yHip) k = pick('belly', 'waist');
          else if (y >= B.yCrotch - 10) k = pick('seat', 'belly');
          else k = null;
        } else if (part === 'sleeve') { // y = Abstand d, ref = Ärmelende
          if (y > ref - 4.5 && has('sleeve')) k = 'sleeve'; else if (y < 3.5) k = pick('shoulder'); else if (y < B.L * 0.42 || ref < B.L * 0.5) k = pick('arm');
        } else if (part === 'pelvis') {
          if (y > ref - 6.5) k = pick('waist'); else k = pick('seat');
        } else if (part === 'leg') {
          if (ri >= n - 3) k = pick('inseam'); else if (y > B.yCrotch - 16) k = pick('thigh');
        } else if (part === 'skirt') {
          if (ri >= n - 3) k = pick('len'); else if (y > B.yWaist - 4) k = pick('waist'); else if (y > B.yCrotch - 8) k = pick('seat');
        }
        return k ? ZONES[k] : 0;
      };
    };
    if (opts.base && !opts.ghost) {
      const baseIt = { p: { tex: 'cotton' }, col: '#D9D2C6', kind: 'base', pid: '_base' };
      if (!(bottom && bottom.p.type !== 'skirt') && !suitP && !dress && !(bottom && bottom.p.type === 'skirt')) {
        // Eng anliegende Shorts, die der Körperform folgen und am Schritt enden (kein «Röckchen»)
        const ys = range(B.yHip + 1.5, B.yCrotch + 0.2, 28), rows = ys.map(y => { const poly = bodyPoly(B, y, []), c = [0, centroid(poly)[1] * 0.6]; return { y, c, r: ring(poly, c, null, 0.4) }; });
        const g1 = new E3D.Geo(); g1.loft(rows.map(ringPts), { capBottom: true }); out.push({ geo: g1, mat: mat(baseIt), pid: '_base', kind: 'base' });
      }
      if (B.F && !(dress || top)) {
        const ys = range(B.yArm - 2.5, B.yUnder - 2, 10), rows = ys.map(y => { const poly = hull(torsoPts(B, y)), c = [0, centroid(poly)[1] * 0.6]; return { y, c, r: ring(poly, c, null, 0.25) }; });
        const g2 = new E3D.Geo(); g2.loft(rows.map(ringPts)); out.push({ geo: g2, mat: mat(baseIt), pid: '_base', kind: 'base' });
      }
    }
    const push = (geo, it, extra, piece) => { if (geo) out.push({ geo, mat: mat(it, extra), pid: it.pid, kind: it.kind, piece }); };
    const layers = [];
    // Schuhe
    let shoeLayer = null;
    if (shoes) {
      for (const s of [-1, 1]) {
        const sh = shoe(B, s, shoes, opts.ghost ? 12 : undefined);
        const tx = detailTex(shoes.p, 'shoe');
        push(sh.geo, shoes, { map: tx }, 'shoe');
        const soleCol = shoes.p.type === 'sneaker' ? '#EFECE5' : shoes.p.type === 'boot' ? '#2A2622' : '#3B2C22';
        push(sh.sole, { ...shoes, col: soleCol, p: { ...shoes.p, tex: 'leather' } }, { rough: 0.7, spec: 0.2, pat: 'none' }, 'sole');
        if (sh.shaft) push(sh.shaft, shoes, { map: detailTex(shoes.p, 'shaft') }, 'shaft');
        if (sh.open) push(sh.open, { ...shoes, col: '#2B2420' }, { pat: 'none', rough: 0.9, spec: 0, inner: 1 }, 'open');
      }
      if (shoes.p.type === 'boot') shoeLayer = { legAt: (s, y) => { if (y > 17) return null; const Pl = B.leg.sample(Math.max(y, 4.5)); const r = Math.max(Pl.a, Pl.b) + 1.3; return PHIS(24).map(f => [s * (B.mx ? Pl.X : B.foot.X) + Math.cos(f) * r, (B.mx ? Pl.Z : -1.2) + Math.sin(f) * r * 1.1]); } };
    }
    // Hose oder Rock
    let pantsRes = null, skirtRes = null;
    const pit = (bottom && bottom.p.type !== 'skirt') ? bottom : suitP;
    if (pit) {
      pantsRes = pants(B, pit, shoeLayer ? [shoeLayer] : [], zoneFn(pit, 'pants'));
      const zf = zoneFn(pit, 'pants');
      const wbV = 3.6 / (pantsRes.wbY - B.yCrotch - 1);
      pantsRes.pelvis.zone = pantsRes.pelvis.zone; // (Zonen bereits gesetzt)
      push(pantsRes.pelvis, pit, { map: detailTex(pit.p, 'pelvis', { wbV: +wbV.toFixed(3) }) }, 'pelvis');
      pantsRes.legs.forEach(L => push(L.geo, pit, { map: detailTex(pit.p, 'leg') }, 'leg'));
      pantsRes.layer.bottom = true; layers.push(pantsRes.layer, pantsRes.legLayer);
    }
    if (bottom && bottom.p.type === 'skirt') {
      skirtRes = skirt(B, bottom, [], zoneFn(bottom, 'skirt'));
      push(skirtRes.geo, bottom, { map: detailTex(bottom.p, 'skirt', { wbV: +(3.4 / (B.yWaist + 0.5 - skirtRes.hemY)).toFixed(3) }) }, 'skirt');
      skirtRes.layer.bottom = true; layers.push(skirtRes.layer);
    }
    // Oberteil / Kleid
    let upRes = null, upSleeves = {};
    if (upper) {
      if (outer && ['suit', 'blazer'].includes(outer.p.type) && upper.kind === 'top') upper = { ...upper, g: { ...upper.g, len: Math.min(upper.g.len, B.yNeck + 0.8 - (B.yHip + 3)) } }; // unter Sakko und Blazer ist das Oberteil eingesteckt
      upRes = upperShell(B, upper, layers, zoneFn(upper, 'upper'));
      const nk = neckOf(upper.p), len = upRes.yTop - upRes.hemY;
      const cut = nk.v ? [0.25, -1, Math.min(0.9, nk.v / len), 0.085] : null;
      const info = { hemV: +(1 - 1.6 / len).toFixed(3), ribV: +(5 / len).toFixed(3), beltV: upper.p.fit.belt ? +((upRes.yTop - B.yWaist - 1) / len).toFixed(3) : 0 };
      push(upRes.geo, upper, { map: detailTex(upper.p, 'body', info), cut }, 'body');
      for (const s of [-1, 1]) {
        const sl = sleeve(B, s, upper, null, zoneFn(upper, 'sleeve'));
        if (sl) { push(sl.geo, upper, { map: detailTex(upper.p, 'sleeve', { long: sl.dEnd > B.L * 0.6, ribV: 0.12, quilt: 0.1 }) }, 'sleeve'); upSleeves[s] = sl; }
      }
      const cg = collar(B, upper, 0);
      if (cg) push(cg, upper, { map: detailTex(upper.p, 'collar'), cut: ['collar', 'polo'].includes(upper.p.fit.neck) ? [0.25, -1, 1.2, 0.02] : null }, 'collar');
      layers.push(upRes.layer);
    }
    // Jacke / Blazer / Sakko
    if (outer) {
      const extraT = upper ? (upper.p.fit && upper.p.fit.chunky ? 1.0 : 0.4) : 0;
      const o2 = { ...outer, g: { ...outer.g } };
      const res = upperShell(B, o2, layers, zoneFn(outer, 'upper'));
      const nk = neckOf(outer.p), len = res.yTop - res.hemY;
      let cut = null, info = { hemV: +(1 - 1.8 / len).toFixed(3), ribV: 0.05, quilt: +(7.5 / len).toFixed(3) };
      if (nk.lapel) { const zB = outer.p.type === 'trench' ? B.yChest - 5 : B.yWaist + 3; const vB = (res.yTop - zB) / len; cut = [0.25, -1, vB, 0.1]; info = { ...info, vB: +vB.toFixed(3), hw: 0.1 }; }
      if (outer.p.fit.belt) info.beltV = +((res.yTop - B.yWaist - 0.5) / len).toFixed(3);
      push(res.geo, outer, { map: detailTex(outer.p, 'body', info), cut }, 'body');
      for (const s of [-1, 1]) {
        const under = upSleeves[s] ? upSleeves[s].at : null;
        const sl = sleeve(B, s, outer, under, zoneFn(outer, 'sleeve'));
        if (sl) push(sl.geo, outer, { map: detailTex(outer.p, 'sleeve', { long: true, quilt: +(7.5 / B.L).toFixed(3) }) }, 'sleeve');
      }
      const cg = collar(B, outer, extraT + 0.6);
      if (cg) push(cg, outer, { map: detailTex(outer.p, 'collar') }, 'collar');
      if (false && nk.lapel) { // Kragen hinten (weggelassen)
        const ringAt = (y, ex) => PH.map(f => [(B.nk.a + ex) * Math.cos(f), y, (B.nkZ || 0) - 0.4 + (B.nk.b + ex) * Math.sin(f)]);
        const g2 = new E3D.Geo(); g2.loft([ringAt(B.yNeck + 3.2, 1.6 + extraT), ringAt(B.yNeck + 0.5, 2.6 + extraT), ringAt(B.yNeck - 1.5, 3.6 + extraT)], { v: [0, 0.5, 1] });
        push(g2, outer, { cut: [0.25, -1, 1.5, 0.11] }, 'collar');
      }
    }
    out.forEach(o => o.geo.normals());
    return out;
  }
  const neckOf = p => ({ v: p.fit.neck === 'v' ? (p.slot === 'dress' ? 12 : 9.5) : 0, lapel: p.fit.neck === 'lapel' });

  /* Farbpalette der Zonen (linear) für den Shader */
  function zoneColors(zones) {
    const arr = new Float32Array(48);
    for (let i = 0; i < 16; i++) { const c = E3D.hex2lin(FIT_COLORS.none); arr.set(c, i * 3); }
    (zones || []).forEach(z => arr.set(E3D.hex2lin(z.color), z.id * 3));
    return arr;
  }

  /* ---------- Produktbilder direkt aus den 3D-Modellen ---------- */
  let imgR = null, imgCanvas = null;
  const imgCache = new Map(), queue = [];
  let busy = false;
  function productImage(p, colorKey, cb) {
    const key = p.id + '|' + colorKey;
    if (imgCache.has(key)) { cb && cb(imgCache.get(key)); return imgCache.get(key); }
    queue.push({ p, colorKey, key, cb });
    if (!busy) pump();
    return null;
  }
  function pump() {
    busy = true;
    const job = queue.shift();
    if (!job) { busy = false; return; }
    if (imgCache.has(job.key)) { job.cb && job.cb(imgCache.get(job.key)); setTimeout(pump, 0); return; }
    try {
      if (!imgR) { imgCanvas = document.createElement('canvas'); imgCanvas.width = 480; imgCanvas.height = 600; imgR = E3D.create(imgCanvas, { preserve: true }); }
      if (!imgR) throw new Error('WebGL nicht verfügbar');
      const p = job.p, sex = p.g === 'H' ? 'H' : 'D', m = defaultMeasures(p.g === 'U' ? 'H' : sex);
      const B = Avatar.build(m, p.g === 'U' ? 'H' : sex), T = SIZE_TABLES[p.sys], si = Math.floor((T.sizes.length - 1) / 2);
      const parts = build(B, itemsFor(p, job.colorKey, si, 1), { ghost: true });
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      parts.forEach(o => { const b = o.geo.bounds(); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], b.mn[k]); mx[k] = Math.max(mx[k], b.mx[k]); } });
      const meshes = parts.map(o => ({ mesh: imgR.mesh(o.geo), mat: o.mat }));
      const ctr = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2], h = mx[1] - mn[1], w = mx[0] - mn[0];
      const shoes = p.slot === 'shoes';
      const yaw = shoes ? 0.95 : -0.28, pitch = shoes ? 0.42 : 0.06, fov = 0.42;
      const dz = mx[2] - mn[2], rad = Math.hypot(w, h, dz) / 2;
      const span = shoes ? rad * 2.05 : Math.max(h * 1.2, w * 1.25, 18);
      const d = span / 2 / Math.tan(fov / 2) * 1.08;
      const eye = [ctr[0] + Math.sin(yaw) * Math.cos(pitch) * d, ctr[1] + Math.sin(pitch) * d, ctr[2] + Math.cos(yaw) * Math.cos(pitch) * d];
      imgR.render({ items: meshes, cam: { eye, target: ctr }, fov, floor: false });
      const url = imgCanvas.toDataURL('image/png');
      meshes.forEach(x => x.mesh.del());
      imgCache.set(job.key, url);
      job.cb && job.cb(url);
    } catch (e) { console.warn('Produktbild', e); job.cb && job.cb(null); }
    setTimeout(pump, 0);
  }

  return { build, itemsFor, zoneColors, productImage, imgCache };
})();
