/* =====================================================================
   Regelbasierte Grössenempfehlung und farbliche Passformanalyse
   SIMULIERTE PASSFORMANALYSE: Vergleich von Körpermassen mit
   Kleidungsmassen (Demo-Grössentabelle + schnittabhängige Zugaben).
   Keine Messung von Stoffspannung oder Druck, keine Zufallswerte.
   ===================================================================== */
'use strict';

const EASE = { // erlaubte Mehrweite (Kleidungsmass − Körpermass) in cm je Schnitt
  top: { chest: { Slim: [3, 9], Regular: [8, 16], Relaxed: [14, 24], Oversize: [22, 38] }, belly: { Slim: [2, 10], Regular: [6, 18], Relaxed: [12, 26], Oversize: [20, 40] }, arm: { Slim: [2, 7], Regular: [4, 10], Relaxed: [7, 15], Oversize: [10, 22] } },
  outer: { chest: { Slim: [8, 14], Regular: [12, 20], Relaxed: [16, 28], Oversize: [24, 40] }, belly: { Slim: [6, 14], Regular: [10, 22], Relaxed: [14, 30], Oversize: [22, 42] }, arm: { Slim: [5, 10], Regular: [7, 13], Relaxed: [10, 18], Oversize: [14, 26] } },
  dress: { chest: { Slim: [1, 6], Regular: [5, 12], Relaxed: [9, 20] }, waist: { Slim: [1, 6], Regular: [4, 12], Relaxed: [8, 30] }, seat: { Slim: [2, 7], Regular: [5, 14], Relaxed: [10, 40] } },
  skirt: { waist: { Slim: [0, 4], Regular: [1, 4], Relaxed: [1, 5] }, seat: { Slim: [3, 8], Regular: [5, 14], Relaxed: [8, 26] } },
  pants: { waist: { Slim: [0, 4], Regular: [1, 5], Relaxed: [2, 6] }, seat: { Slim: [2, 7], Regular: [4, 10], Relaxed: [8, 18] }, thigh: { Slim: [2, 6], Regular: [4, 10], Relaxed: [8, 20] } }
};
const SHOULDER_RANGE = { Slim: [-1.5, 1.5], Regular: [-1, 2.5], Relaxed: [1, 6], Oversize: [3, 10] };
const SHOULDER_ADD = { Slim: 0, Regular: 0.5, Relaxed: 3.5, Oversize: 6.5 };
const ZONES = { chest: 1, belly: 2, waist: 3, seat: 4, thigh: 5, shoulder: 6, arm: 7, sleeve: 8, len: 9, inseam: 10, foot: 11, width: 12 };
const ZONE_LABEL = { chest: 'Brust', belly: 'Bauch', waist: 'Taille', seat: 'Gesäss', thigh: 'Oberschenkel', shoulder: 'Schultern', arm: 'Ärmelweite', sleeve: 'Ärmellänge', len: 'Länge', inseam: 'Beinlänge', foot: 'Fusslänge', width: 'Fussbreite' };
const ZONE_WEIGHT = { chest: 1.2, belly: 1, waist: 1.3, seat: 1.1, thigh: 0.9, shoulder: 1, arm: 0.5, sleeve: 0.6, len: 0.7, inseam: 0.7, foot: 2, width: 1 };
const ZONE_MEASURE = { chest: 'chest', belly: 'belly', waist: 'waist', seat: 'seat', thigh: 'thigh', shoulder: 'shoulder', arm: 'upperArm', sleeve: 'armLength', inseam: 'inseam', foot: 'footLength', width: 'footWidth' };
/* Farbsystem: grün = passend, orange = möglicherweise problematisch, rot = zu eng/kurz, blau = zu weit/lang */
const FIT_COLORS = { ok: '#3E9A5B', warn: '#E08A1E', tight: '#D0402F', loose: '#2F6FD0', none: '#8C8A86' };
const zoneColorKey = z => (z.lvl === 0 ? 'ok' : z.lvl === 1 ? 'warn' : z.dir < 0 ? 'tight' : 'loose');

const mid = r => (r[0] + r[1]) / 2;
const cutOf = (r, cut) => r[cut] || r.Regular;

/* Kleidungsmasse einer Grösse – dieselben Werte steuern das 3D-Kleidungsmodell */
function garmentFor(p, si, li) {
  const T = SIZE_TABLES[p.sys], f = p.fit, n = T.sizes.length, c = (n - 1) / 2, off = f.offset || 0;
  const g = { size: T.sizes[si], si };
  if (p.slot === 'shoes') { g.foot = T.foot[si] + off; g.width = g.foot * (p.g === 'D' ? 0.375 : 0.38) * (f.width || 1); return g; }
  const isOuter = p.slot === 'outer' || p.slot === 'suit';
  const bellyRef = T.waist[si] + (p.g === 'D' ? 10 : 6);
  const kTop = isOuter ? EASE.outer : EASE.top;
  g.chest = T.chest[si] + mid(cutOf(p.slot === 'dress' ? EASE.dress.chest : kTop.chest, p.cut)) + off;
  g.belly = bellyRef + mid(cutOf(kTop.belly, p.cut)) + off;
  g.arm = T.chest[si] * 0.3 + mid(cutOf(kTop.arm, p.cut));
  g.shoulder = T.shoulder[si] + (SHOULDER_ADD[p.cut] || 0) + (isOuter ? 1.5 : 0);
  const kW = p.slot === 'dress' ? EASE.dress : p.type === 'skirt' ? EASE.skirt : EASE.pants;
  g.waist = T.waist[si] + mid(cutOf(kW.waist, p.cut)) + off;
  g.seat = T.seat[si] + mid(cutOf(kW.seat, p.cut)) + off;
  g.thigh = T.seat[si] * (p.g === 'D' ? 0.575 : 0.56) + mid(cutOf(EASE.pants.thigh, p.cut)) + off * 0.5;
  if (f.len) g.len = f.len + (si - c) * 1.5;
  if (f.sleeve) g.sleeve = f.sleeve + (si - c) * 1.0;
  if (f.inseam) {
    if (T.lengths) { const L = T.lengths[li ?? 1] || T.lengths[1]; g.inseam = L[1]; g.lengthLabel = L[0]; g.li = li ?? 1; g.size = T.sizes[si] + '/' + L[0]; }
    else g.inseam = f.inseam + (si - c) * 0.6;
  }
  return g;
}

function girthZone(key, garment, body, range, stretch, sizeLabel) {
  const lo = range[0] - stretch * 6, hi = range[1];
  const v = garment - body, m = (lo + hi) / 2, half = (hi - lo) / 2;
  let lvl = 0, dir = 0, pen;
  if (v < lo) { const d = lo - v; lvl = d > 3 ? 2 : 1; pen = (d / 3.5) ** 2 * 1.5 + 0.35 * lvl; dir = -1; }
  else if (v > hi) { const d = v - hi; lvl = d > 5 ? 2 : 1; pen = (d / 5) ** 2 + 0.35 * lvl; dir = 1; }
  else pen = Math.abs(v - m) / half * 0.15;
  const txt = dir < 0 ? (lvl === 2 ? 'voraussichtlich zu eng' : 'möglicherweise etwas eng') : dir > 0 ? (lvl === 2 ? 'voraussichtlich zu weit' : 'möglicherweise etwas weit') : 'voraussichtlich passend';
  return { key, kind: 'girth', lvl, dir, txt, pen: pen * ZONE_WEIGHT[key], v, body, garment, bodyRange: [garment - hi, garment - lo], size: sizeLabel,
    gauge: Math.max(-1, Math.min(1, (v - m) / (half + 8))) };
}
function lengthZone(key, garment, ideal, tol, sizeLabel, body) {
  const diff = garment - ideal, a = Math.abs(diff);
  let lvl = 0, pen = a / tol * 0.15, dir = 0;
  if (a > tol) { const d = a - tol; lvl = a > tol * 2 ? 2 : 1; pen = (d / 2.5) ** 2 * (diff < 0 ? 1.2 : 1) + 0.3 * lvl; dir = Math.sign(diff); }
  const txt = dir < 0 ? (lvl === 2 ? 'voraussichtlich zu kurz' : 'möglicherweise etwas kurz') : dir > 0 ? (lvl === 2 ? 'voraussichtlich zu lang' : 'möglicherweise etwas lang') : 'passend';
  return { key, kind: 'len', lvl, dir, txt, pen: pen * ZONE_WEIGHT[key], v: diff, body, garment, ideal, tol, size: sizeLabel, gauge: Math.max(-1, Math.min(1, diff / (tol * 3))) };
}
function rangeZone(key, garment, body, lo, hi, step, words, sizeLabel) {
  const v = garment - body, m = (lo + hi) / 2, half = (hi - lo) / 2;
  let lvl = 0, dir = 0, pen = Math.abs(v - m) / half * 0.15;
  if (v < lo) { const d = lo - v; lvl = d > step ? 2 : 1; pen = (d / step) ** 2 * 1.5 + 0.35 * lvl; dir = -1; }
  else if (v > hi) { const d = v - hi; lvl = d > step * 1.5 ? 2 : 1; pen = (d / step) ** 2 + 0.35 * lvl; dir = 1; }
  const txt = dir < 0 ? words[lvl === 2 ? 1 : 0] : dir > 0 ? words[lvl === 2 ? 3 : 2] : 'voraussichtlich passend';
  return { key, kind: 'range', lvl, dir, txt, pen: pen * ZONE_WEIGHT[key], v, body, garment, bodyRange: [garment - hi, garment - lo], size: sizeLabel, gauge: Math.max(-1, Math.min(1, (v - m) / (half + step * 2))) };
}

function evaluateSize(p, m, si, li) {
  const T = SIZE_TABLES[p.sys], g = garmentFor(p, si, li), st = (p.fit.stretch || 0), Z = [], ref = T.ref, sz = g.size;
  const shoulderZ = outer => { const r = SHOULDER_RANGE[p.cut] || SHOULDER_RANGE.Regular, s = outer ? 1.5 : 0; return rangeZone('shoulder', g.shoulder, m.shoulder, r[0] + s, r[1] + s, 1.5, ['möglicherweise etwas schmal', 'voraussichtlich zu schmal', 'möglicherweise etwas breit', 'voraussichtlich zu breit'], sz); };
  const pantsWaistBody = p.fit.rise === 'high' ? m.waist : m.waist + (m.belly - m.waist) * 0.5;
  switch (p.slot) {
    case 'top': case 'outer': {
      const E = p.slot === 'outer' ? EASE.outer : EASE.top;
      Z.push(shoulderZ(p.slot === 'outer'));
      Z.push(girthZone('chest', g.chest, m.chest, cutOf(E.chest, p.cut), st, sz));
      Z.push(girthZone('belly', g.belly, Math.max(m.belly, m.waist), cutOf(E.belly, p.cut), st, sz));
      Z.push(girthZone('arm', g.arm, m.upperArm, cutOf(E.arm, p.cut), st, sz));
      if (g.sleeve > 30) Z.push(lengthZone('sleeve', g.sleeve, p.fit.sleeve * m.armLength / ref.armLength, 2.5, sz, m.armLength));
      Z.push(lengthZone('len', g.len, p.fit.len * m.backLength / ref.backLength, 3, sz, m.backLength));
      break;
    }
    case 'dress':
      Z.push(girthZone('chest', g.chest, m.chest, cutOf(EASE.dress.chest, p.cut), st, sz));
      Z.push(girthZone('waist', g.waist, m.waist, cutOf(EASE.dress.waist, p.cut), st, sz));
      Z.push(girthZone('seat', g.seat, m.seat, cutOf(EASE.dress.seat, p.cut), st, sz));
      if (g.sleeve > 30) Z.push(lengthZone('sleeve', g.sleeve, p.fit.sleeve * m.armLength / ref.armLength, 2.5, sz, m.armLength));
      Z.push(lengthZone('len', g.len, p.fit.len * m.height / ref.height, 4, sz, m.height));
      break;
    case 'bottom':
      if (p.type === 'skirt') {
        Z.push(girthZone('waist', g.waist, m.waist, cutOf(EASE.skirt.waist, p.cut), st * 0.5, sz));
        Z.push(girthZone('seat', g.seat, m.seat, cutOf(EASE.skirt.seat, p.cut), st, sz));
        Z.push(lengthZone('len', g.len, p.fit.len * m.height / ref.height, 4, sz, m.height));
      } else {
        Z.push(girthZone('waist', g.waist, pantsWaistBody, cutOf(EASE.pants.waist, p.cut), st * 0.5, sz));
        Z.push(girthZone('seat', g.seat, m.seat, cutOf(EASE.pants.seat, p.cut), st, sz));
        Z.push(girthZone('thigh', g.thigh, m.thigh, cutOf(EASE.pants.thigh, p.cut), st, sz));
        Z.push(lengthZone('inseam', g.inseam, (T.lengths ? m.inseam - 0.5 : p.fit.inseam * m.inseam / ref.inseam), 2.5, sz, m.inseam));
      }
      break;
    case 'suit':
      Z.push(shoulderZ(true));
      Z.push(girthZone('chest', g.chest, m.chest, cutOf(EASE.outer.chest, p.cut), st, sz));
      Z.push(lengthZone('sleeve', g.sleeve, p.fit.sleeve * m.armLength / ref.armLength, 2.5, sz, m.armLength));
      Z.push(girthZone('waist', g.waist, pantsWaistBody, cutOf(EASE.pants.waist, p.cut), st * 0.5, sz));
      Z.push(lengthZone('inseam', g.inseam, p.fit.inseam * m.inseam / ref.inseam, 2.5, sz, m.inseam));
      break;
    case 'shoes':
      Z.push(rangeZone('foot', g.foot, m.footLength, 0.0, 0.7, 0.45, ['möglicherweise etwas knapp', 'voraussichtlich zu klein', 'möglicherweise etwas gross', 'voraussichtlich zu gross'], sz));
      Z.push(rangeZone('width', g.width, m.footWidth, -0.45, 0.5, 0.35, ['möglicherweise etwas schmal', 'voraussichtlich zu schmal', 'möglicherweise etwas weit', 'voraussichtlich zu weit'], sz));
      break;
  }
  Z.forEach(z => { z.label = ZONE_LABEL[z.key]; z.id = ZONES[z.key]; z.color = FIT_COLORS[zoneColorKey(z)]; z.ck = zoneColorKey(z); });
  const pen = Z.reduce((s, z) => s + z.pen, 0);
  return { si, li: g.li, size: g.size, garment: g, zones: Z, pen, score: Math.max(3, Math.min(99, Math.round(100 - pen * 10))) };
}

/* Empfehlung über alle Grössen (bei Jeans mit Längen: beste Länge separat) */
function recommend(p, m) {
  const T = SIZE_TABLES[p.sys];
  let li;
  if (T.lengths) { let best = 1, bd = 1e9; T.lengths.forEach((L, i) => { const d = Math.abs(L[1] - (m.inseam - 0.5)); if (d < bd) { bd = d; best = i; } }); li = best; }
  const all = T.sizes.map((_, i) => evaluateSize(p, m, i, li));
  const best = all.reduce((a, b) => (b.pen < a.pen ? b : a));
  const sorted = [...all].sort((a, b) => a.pen - b.pen);
  const alt = sorted[1] && Math.abs(sorted[1].si - best.si) === 1 && sorted[1].score >= best.score - 6 ? sorted[1] : null;
  return { best, alt, all, li };
}
function scoreLabel(s) { return s >= 85 ? 'Sehr gute Passform' : s >= 70 ? 'Gute Passform' : s >= 50 ? 'Eingeschränkte Passform' : 'Keine passende Grösse'; }
const fmtCm = v => (Math.round(v * 10) / 10).toString().replace('.', ',') + ' cm';

/* Erklärung für eine angeklickte Zone */
function zoneExplain(p, z) {
  const art = { jeans: 'Die Jeans', chino: 'Die Chino', skirt: 'Der Rock', dress: 'Das Kleid', tee: 'Das T-Shirt', polo: 'Das Poloshirt', blouse: 'Die Bluse', shirt: p.cat === 'Blusen' ? 'Die Bluse' : 'Das Hemd', sweater: 'Der Pullover', hoodie: 'Der Hoodie', puffer: 'Die Jacke', field: 'Die Jacke', trench: 'Der Trenchcoat', blazer: 'Der Blazer', suit: 'Der Anzug', sneaker: 'Der Schuh', boot: 'Der Stiefel', loafer: 'Der Schuh' }[p.type] || 'Das Kleidungsstück';
  const bereich = { chest: 'im Brustbereich', belly: 'im Bauchbereich', waist: 'im Taillenbereich', seat: 'am Gesäss', thigh: 'an den Oberschenkeln', shoulder: 'an den Schultern', arm: 'an den Ärmeln (Oberarm)', sleeve: 'bei der Ärmellänge', len: 'bei der Länge', inseam: 'bei der Beinlänge', foot: 'in der Länge', width: 'in der Breite' }[z.key];
  const mass = { chest: 'Dein Brustumfang', belly: 'Dein Bauchumfang', waist: 'Deine Taille', seat: 'Dein Gesässumfang', thigh: 'Dein Oberschenkelumfang', shoulder: 'Deine Schulterbreite', arm: 'Dein Oberarmumfang', foot: 'Deine Fusslänge', width: 'Deine Fussbreite' }[z.key];
  if (z.kind === 'len') {
    if (z.lvl === 0) return `${art} passt ${bereich} voraussichtlich gut: Länge in Grösse ${z.size} ${fmtCm(z.garment)}, für deine Proportionen ideal ca. ${fmtCm(z.ideal)}.`;
    return `${art} könnte ${bereich} ${z.dir < 0 ? 'zu kurz' : 'zu lang'} sein: Grösse ${z.size} misst ${fmtCm(z.garment)}, für deine Masse wären etwa ${fmtCm(z.ideal)} ideal (Toleranz ±${fmtCm(z.tol)}).`;
  }
  const r = z.bodyRange, rng = `${fmtCm(Math.max(0, r[0]))} bis ${fmtCm(r[1])}`;
  if (z.lvl === 0) return `${art} passt ${bereich} voraussichtlich gut. ${mass} (${fmtCm(z.body)}) liegt im empfohlenen Bereich für Grösse ${z.size} (${rng}).`;
  const eng = z.dir < 0;
  return `${art} könnte ${bereich} ${eng ? 'zu eng' : 'zu weit'} sein. ${mass} (${fmtCm(z.body)}) liegt ${eng ? 'oberhalb' : 'unterhalb'} des empfohlenen Bereichs für Grösse ${z.size} (${rng}).`;
}
/* Empfehlungstext wie im Konzept beschrieben */
function recText(p, m, sel, rec, entered) {
  const best = rec.best, cur = evaluateSize(p, m, sel.si, sel.li);
  let s;
  if (best.si === sel.si) s = `Grösse ${best.size} dürfte am besten zu deinen Körpermassen passen.`;
  else s = `Grösse ${best.size} dürfte zu deinen Körpermassen besser passen als Grösse ${cur.size}.`;
  const weak = best.zones.filter(z => z.lvl > 0).sort((a, b) => b.lvl - a.lvl)[0];
  if (weak) s += ` ${weak.label === 'Länge' || weak.kind === 'len' ? 'Bei der ' + weak.label : 'Im Bereich ' + weak.label} könnte das Kleidungsstück dennoch ${weak.txt.replace('voraussichtlich ', '').replace('möglicherweise ', '')} ausfallen.`;
  if (best.score < 50) s = `Für deine Körpermasse ist in diesem Produkt keine gut passende Grösse hinterlegt. Am nächsten kommt Grösse ${best.size}.`;
  const unsure = [...new Set(best.zones.map(z => ZONE_MEASURE[z.key]).filter(k => k && entered && !entered.includes(k)))];
  return { text: s, unsure };
}
