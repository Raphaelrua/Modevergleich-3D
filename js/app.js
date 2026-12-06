/* =====================================================================
   Modevergleich – Anwendung (Zustand, Routing, Seiten, Interaktionen)
   Läuft vollständig lokal. Keine Netzwerkanfragen, kein Tracking.
   ===================================================================== */
'use strict';

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function chf(v) { const [i, d] = v.toFixed(2).split('.'); return 'CHF ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, '’') + '.' + d; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num1 = v => (Math.round(v * 10) / 10).toString();
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignorieren */ } }
};
/* Fehlt die Logodatei, wird das Bild entfernt und die gezeichnete Ersatzmarke erscheint (kein Inline-Skript wegen CSP). */
document.addEventListener('error', e => { const t = e.target; if (t && t.classList && t.classList.contains('logo-img')) t.remove(); }, true);
const K_PREFS = 'modevergleich3.prefs', K_BODY = 'modevergleich3.body';
const ALL_KEYS = MEASURES.map(r => r[0]);

/* ---------- Zustand ---------- */
function demoAvatar(sex) { return { sex, skin: sex === 'D' ? 1 : 2, hair: sex === 'D' ? 'lang' : 'kurz', hairColor: sex === 'D' ? 0 : 1, shape: 'neutral', m: defaultMeasures(sex) }; }
const S = { fashion: 'D', av: demoAvatar('D'), mode: 'simple', estimate: false, outfit: {}, sel: {}, favs: [], outfits: [], persist: false, entered: [], source: 'demo', tour: -1, fit: false, visited: false, savedAt: null };
S.model = typeof AvatarMesh !== 'undefined' && AvatarMesh.ready ? 'netz' : 'calc'; // Figur: Körper-Netz, falls vorhanden, sonst berechnet
Stage3D.setModel(S.model);
(function load() {
  const p = store.get(K_PREFS, null);
  if (p) { S.fashion = p.fashion || 'D'; S.favs = (p.favs || []).filter(id => P_BY_ID[id]); S.outfits = p.outfits || []; S.persist = !!p.persist; S.visited = !!p.visited; }
  if (S.persist) {
    const b = store.get(K_BODY, null);
    if (b && b.av) { S.av = { ...demoAvatar(b.av.sex), ...b.av, m: { ...defaultMeasures(b.av.sex), ...b.av.m } }; Object.assign(S, { mode: b.mode || 'simple', outfit: b.outfit || {}, sel: b.sel || {}, entered: b.entered || [], source: b.source || 'manual', savedAt: b.savedAt || null }); }
  }
  if (S.source === 'demo' && S.av.sex !== S.fashion) S.av = demoAvatar(S.fashion); // gemerkte Auswahl Damen/Herren bestimmt die Demo-Figur
})();
function savePrefs() { store.set(K_PREFS, { fashion: S.fashion, favs: S.favs, outfits: S.outfits, persist: S.persist, visited: S.visited }); }
function saveBody(force) { if (!S.persist && !force) return false; S.savedAt = new Date().toISOString(); return store.set(K_BODY, { av: S.av, mode: S.mode, outfit: S.outfit, sel: S.sel, entered: S.entered, source: S.source, savedAt: S.savedAt }); }
let saveT = null;
function autosave() { clearTimeout(saveT); saveT = setTimeout(() => { if (S.persist) { saveBody(); updateSaveStatus(); } }, 400); }

const shopById = id => SHOPS.find(s => s.id === id);
const shopLogo = (id, cls = '') => { const s = shopById(id); return `<span class="slogo ${s.logo} ${cls}" style="--c1:${s.c1};--c2:${s.c2}">${esc(s.name)}</span>`; };

/* ---------- Produktlogik ---------- */
const kindOf = p => (p.slot === 'suit' ? 'outer' : p.slot);
function getSel(p) {
  const s = S.sel[p.id] || {}, rec = recommend(p, S.av.m);
  const color = s.color && p.colors.includes(s.color) ? s.color : p.colors[0];
  const si = s.si !== undefined ? s.si : rec.best.si;
  const li = s.li !== undefined ? s.li : rec.li;
  return { color, si, li, rec, manual: s.si !== undefined };
}
function setSel(p, patch) { S.sel[p.id] = { ...(S.sel[p.id] || {}), ...patch }; autosave(); }
function fixSize(p) { const s = getSel(p); if (S.sel[p.id] && S.sel[p.id].si !== undefined) return; setSel(p, { si: s.si, li: s.li }); }
const sizeLabel = (p, si, li) => garmentFor(p, si, li).size;
function matFam(p) {
  const m = p.mat.toLowerCase(), f = [];
  if (m.includes('baumwolle')) f.push('Baumwolle'); if (m.includes('leinen')) f.push('Leinen');
  if (/wolle|merino|kaschmir/.test(m.replace('baumwolle', ''))) f.push('Wolle'); if (m.includes('viskose')) f.push('Viskose');
  if (/polyester|polyamid/.test(m)) f.push('Synthetik'); if (m.includes('leder')) f.push('Leder');
  return f;
}
const MAT_FAMS = ['Baumwolle', 'Leinen', 'Wolle', 'Viskose', 'Synthetik', 'Leder'];
const G_LABEL = { D: 'Damen', H: 'Herren', U: 'Unisex' };

/* ---------- Outfit ---------- */
const SLOT_LABEL = { top: 'Oberteil', bottom: 'Hose/Rock', outer: 'Jacke/Blazer', dress: 'Kleid', suit: 'Anzug', shoes: 'Schuhe' };
function wear(pid) {
  const p = P_BY_ID[pid], o = S.outfit;
  ({ top: () => { delete o.dress; }, bottom: () => { delete o.dress; delete o.suit; }, outer: () => { delete o.suit; }, dress: () => { delete o.top; delete o.bottom; delete o.suit; }, suit: () => { delete o.outer; delete o.bottom; delete o.dress; }, shoes: () => {} })[p.slot]();
  o[p.slot] = pid; fixSize(p); autosave();
}
function outfitItems() {
  const items = [];
  for (const slot of ['shoes', 'bottom', 'suit', 'dress', 'top', 'outer']) {
    const pid = S.outfit[slot]; if (!pid || !P_BY_ID[pid]) continue;
    const p = P_BY_ID[pid], s = getSel(p);
    items.push(...TryOn.itemsFor(p, s.color, s.si, s.li));
  }
  return items;
}
function stageSource(focusPid) {
  return () => {
    const zones = {};
    if (focusPid && P_BY_ID[focusPid]) { const p = P_BY_ID[focusPid], s = getSel(p); zones[focusPid] = evaluateSize(p, S.av.m, s.si, s.li).zones; }
    return { m: S.av.m, sex: S.av.sex, model: S.model, look: { skin: SKIN_TONES[S.av.skin], hair: S.av.hair, hairColor: HAIR_COLORS[S.av.hairColor][1] }, items: outfitItems(), zones };
  };
}
let rafR = false;
function refresh3D() { if (rafR) return; rafR = true; requestAnimationFrame(() => { rafR = false; Stage3D.refresh(); }); }

/* ---------- Körpermasse ---------- */
function scaleFactor(k, Hh, W, sex) { const e = SCALE_EXP[k]; if (!e) return 1; const r = defaultMeasures(sex); return Math.pow(Hh / r.height, e[0]) * Math.pow(W / r.weight, e[1]); }
/* Einfacher Modus: ein Regler führt benachbarte, nicht selbst eingegebene Masse anteilig mit, damit die Proportionen stimmig bleiben */
const LINKS = { chest: { underbust: 0.85, backWidth: 0.2, shoulder: 0.1, upperArm: 0.15, neck: 0.1 }, waist: { underbust: 0.15 }, belly: { waist: 0.25 }, hip: { seat: 1, thigh: 0.4, knee: 0.1, calf: 0.12 }, inseam: { outseam: 1 } };
function setMeasure(key, v, opt = {}) {
  const m = S.av.m, d = M_BY_KEY[key];
  v = +clamp(v, d.min, d.max).toFixed(1);
  const old = m[key];
  if ((S.estimate || S.mode === 'simple') && (key === 'height' || key === 'weight')) { // einfacher Modus: Grösse und Gewicht führen alle nicht selbst eingegebenen Masse mit
    const H1 = key === 'height' ? v : m.height, W1 = key === 'weight' ? v : m.weight;
    for (const k of ALL_KEYS) { if (k === 'height' || k === 'weight' || S.entered.includes(k)) continue; const dd = M_BY_KEY[k]; m[k] = +clamp(m[k] * scaleFactor(k, H1, W1, S.av.sex) / scaleFactor(k, m.height, m.weight, S.av.sex), dd.min, dd.max).toFixed(1); }
  }
  if (S.mode === 'simple' && LINKS[key]) for (const [k, f] of Object.entries(LINKS[key])) { if (S.entered.includes(k)) continue; const dd = M_BY_KEY[k]; m[k] = +clamp(m[k] + (v - old) * f, dd.min, dd.max).toFixed(1); }
  m[key] = v;
  if (!opt.silent) { if (!S.entered.includes(key)) S.entered.push(key); if (S.source === 'demo') S.source = 'manual'; }
  autosave();
}
function applyShape(id) {
  const list = BODY_SHAPES[S.av.sex], old = list.find(s => s.id === S.av.shape) || list[0], nw = list.find(s => s.id === id) || list[0];
  new Set([...Object.keys(old.f), ...Object.keys(nw.f)]).forEach(k => { const d = M_BY_KEY[k]; S.av.m[k] = +clamp(S.av.m[k] / (old.f[k] || 1) * (nw.f[k] || 1), d.min, d.max).toFixed(1); });
  S.av.shape = nw.id; autosave();
}
function deriveScan(sex, Hh, build) {
  const r = defaultMeasures(sex), bmi = { schlank: 20.3, mittel: 23.2, kraeftig: 27.6 }[build] || 23, W = Math.round(bmi * (Hh / 100) ** 2), rnd = seeded(sex + Hh + build), m = {};
  for (const k of ALL_KEYS) { if (k === 'height') { m[k] = Hh; continue; } if (k === 'weight') { m[k] = W; continue; } const d = M_BY_KEY[k]; m[k] = +clamp(Math.round(r[k] * scaleFactor(k, Hh, W, sex) * (1 + (rnd() - 0.5) * 0.03) / d.step) * d.step, d.min, d.max).toFixed(1); }
  return m;
}
function syncMeasureInputs(except) { $$('[data-m]').forEach(inp => { if (inp === except) return; const v = S.av.m[inp.dataset.m]; if (v !== undefined && String(inp.value) !== String(v)) inp.value = v; }); }
function onBodyChanged(except) { syncMeasureInputs(except); refresh3D(); if (PAGE_HOOK.body) PAGE_HOOK.body(); }

/* ---------- Bausteine ---------- */
function pimg(p, color, cls = '') { return `<img class="pimg ${cls}" data-pi="${p.id}|${color}" alt="${esc(p.title)} in ${esc(C[color][0])} – aus dem eigenen 3D-Modell gerendert" decoding="async">`; }
function hydrate() {
  $$('img[data-pi]').forEach(img => {
    if (img.dataset.done) return; img.dataset.done = '1';
    const [id, col] = img.dataset.pi.split('|'); const p = P_BY_ID[id];
    const cached = TryOn.imgCache.get(id + '|' + col);
    if (cached) { img.src = cached; return; }
    TryOn.productImage(p, col, url => { if (url) img.src = url; else img.classList.add('noimg'); });
  });
}
function fitPill(p) {
  const r = recommend(p, S.av.m), s = r.best.score;
  if (s < 50) return '<span class="fitpill low" title="Unverbindliche Demo-Passformeinschätzung">Keine passende Grösse</span>';
  return `<span class="fitpill ${s >= 75 ? '' : 'mid'}" title="Unverbindliche Demo-Passformeinschätzung">Deine Grösse ${esc(r.best.size)} · ${s} %</span>`;
}
function favBtn(pid) { const on = S.favs.includes(pid); return `<button class="fav ${on ? 'on' : ''}" data-a="fav" data-id="${pid}" aria-pressed="${on}" aria-label="${on ? 'Aus Favoriten entfernen' : 'Als Favorit speichern'}">${HEART}</button>`; }
function card(p, o = {}) {
  const sel = getSel(p);
  return `<article class="pcard fade-in">
    <a class="im" href="#/produkt/${p.id}" aria-label="${esc(p.title)} ansehen">${pimg(p, sel.color)}<span class="b3d">3D-Anprobe</span></a>
    ${favBtn(p.id)}
    <div class="bd">
      <div class="meta">${esc(p.brand)} · ${esc(p.cat)} · ${G_LABEL[p.g]}</div>
      <h3><a href="#/produkt/${p.id}">${esc(p.name)}</a></h3>
      <div class="pr"><b>${o.shop ? chf(p.offers.find(x => x.shop === o.shop).price) : 'ab ' + chf(Price.minPrice(p))}</b><span>${o.shop ? 'bei ' + esc(shopById(o.shop).name) : 'bei ' + p.offers.length + ' Modehäusern'}</span></div>
      <div class="swatches" role="group" aria-label="Farben">${p.colors.map(c => `<button class="sw sm ${c === sel.color ? 'on' : ''}" style="background:${C[c][1]}" data-a="card-color" data-id="${p.id}" data-c="${c}" aria-label="${esc(C[c][0])}" title="${esc(C[c][0])}"></button>`).join('')}</div>
      <div class="foot">${fitPill(p)}<a class="btn xs" href="#/anprobe/${p.id}">Virtuell anprobieren</a></div>
    </div></article>`;
}
function toast(msg) { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
function stageHTML(id, o = {}) {
  return `<div class="stage3d" id="${id}"><span class="st-tag">Echtzeit-3D · stilisierte Figur, kein fotorealistischer Mensch</span>
    <div class="st-zoom"><button class="icon-btn" data-a="z-in" aria-label="Vergrössern" title="Vergrössern">+</button><button class="icon-btn" data-a="z-out" aria-label="Verkleinern" title="Verkleinern">−</button><button class="icon-btn" data-a="cam-reset" aria-label="Kamera zurücksetzen" title="Kamera zurücksetzen">⟲</button></div>
    <span class="st-hint">Ziehen = drehen · Mausrad/Pinch = Zoom${o.pick ? ' · Klick auf Zone = Erklärung' : ''}</span>
    ${o.pop ? '<div class="zpop" id="zpop" hidden></div>' : ''}</div>
    ${o.tools !== false ? `<div class="st-tools"><div class="seg" role="group" aria-label="Körperform des Avatars"><button class="${S.av.sex === 'D' ? 'on' : ''}" data-a="av-sex" data-sex="D">Weiblich</button><button class="${S.av.sex === 'H' ? 'on' : ''}" data-a="av-sex" data-sex="H">Männlich</button></div>${typeof AvatarMesh !== 'undefined' && AvatarMesh.ready ? `<div class="seg" role="group" aria-label="Figur"><button class="${S.model === 'netz' ? 'on' : ''}" data-a="body-model" data-v="netz">Netz-Figur</button><button class="${S.model !== 'netz' ? 'on' : ''}" data-a="body-model" data-v="calc">Berechnet</button></div>` : ''}<div class="grp" role="group" aria-label="Ansicht"><button class="chip" data-a="view" data-v="front">Vorne</button><button class="chip" data-a="view" data-v="side">Seite</button><button class="chip" data-a="view" data-v="back">Hinten</button><button class="chip" data-a="spin" aria-pressed="false">360° drehen</button></div></div>` : ''}`;
}
function syncCamTools(cam) { const sp = $('[data-a=spin]'); if (sp) { sp.classList.toggle('on', cam.auto); sp.setAttribute('aria-pressed', cam.auto); } }

/* ---------- Seiten ---------- */
const PAGES = {}; let PAGE_HOOK = {};

PAGES.start = () => {
  const recs = forYou(4);
  const pop = PRODUCTS.filter(p => p.g === S.fashion || p.g === 'U').sort((a, b) => b.pop - a.pop).slice(0, 4);
  const first = !S.visited;
  return `<section class="hero"><div class="wrap">
    <div>
      <div class="kicker">Preisvergleich · 3D-Avatar · Virtuelle Anprobe</div>
      <h1 style="margin-top:14px">Dein Körper.<br>Dein Stil.<br><em>Dein bester Preis.</em></h1>
      <p class="lead">Finde Kleidung, die zu deinem Körper und deinem Budget passt – mit deinem persönlichen 3D-Avatar, virtueller Anprobe und intelligentem Preisvergleich.</p>
      <div class="cta"><a class="btn lg" href="#/entdecken">Jetzt Mode entdecken</a><a class="btn lg ghost" href="#/avatar">Meinen Avatar erstellen</a><button class="btn lg champ" data-a="demo">Demo starten</button></div>
      <div class="quick ${first ? 'first' : ''}">
        <div class="lbl">${first ? 'Willkommen! ' : ''}Wie möchtest du starten? Ohne Registrierung, ohne Pflicht-Scan, ohne Kamera.</div>
        <div class="quick-grid">
          <button class="qopt" data-a="quick-demo"><i>1</i><b>Mit Demo-Avatar starten</b><span>Sofort eine vorbereitete 3D-Figur nutzen.</span></button>
          <button class="qopt" data-a="quick-manual"><i>2</i><b>Körpermasse eingeben</b><span>Sieben Masse genügen – direkt per Regler.</span></button>
          <button class="qopt" data-a="quick-scan"><i>3</i><b>Demo-Körperscan ausprobieren</b><span>Simulierter Smartphone-Scan.</span></button>
        </div>
      </div>
    </div>
    <div class="hero-vis"><div class="hero-stage">${stageHTML('st-hero', { tools: false })}</div></div>
  </div></section>
  <section class="blk"><div class="wrap">
    <div class="sec-hd"><div><div class="kicker">So funktioniert es</div><h2>Drei Schritte zur passenden Kleidung</h2></div><p>In wenigen Klicks von deinen Massen zur Anprobe und zum günstigsten Angebot.</p></div>
    <div class="steps">
      <div class="card step"><div class="n">01</div><h3>Körpermasse erfassen</h3><p>Per Smartphone-Demo-Scan oder einfacher manueller Eingabe. Der 3D-Avatar passt sich sofort an.</p><a class="lnk" href="#/avatar">Zum 3D-Avatar</a></div>
      <div class="card step"><div class="n">02</div><h3>Mode entdecken</h3><p>Kleidungsstücke unterschiedlicher Modehäuser vergleichen und passende Artikel auswählen.</p><a class="lnk" href="#/entdecken">Zum Katalog</a></div>
      <div class="card step"><div class="n">03</div><h3>Virtuell anprobieren</h3><p>Passform farblich bewerten und das günstigste Angebot auswählen.</p><a class="lnk" href="#/anprobe/SJ-001">Zur Anprobe</a></div>
    </div>
  </div></section>
  <section class="blk alt"><div class="wrap">
    <div class="sec-hd"><div><div class="kicker">Für dich empfohlen</div><h2>Passend zu deinen Körpermassen</h2></div><p>Berechnet aus deinen aktuellen Massen und den Demo-Grössentabellen. ${S.source === 'demo' ? 'Derzeit mit Beispielmassen – gib deine eigenen ein, um persönliche Vorschläge zu erhalten.' : ''}</p></div>
    <div class="grid g4">${recs.map(p => card(p)).join('')}</div>
  </div></section>
  <section class="blk"><div class="wrap">
    <div class="sec-hd"><div><div class="kicker">Preisvergleich – Beispiel</div><h2>${esc(P_BY_ID['SJ-001'].title)}</h2></div><p>Verglichen wird nur dieselbe Produktvariante (Produkt-ID SJ-001, Farbe Dunkelblau, Varianten-ID ${variantId(P_BY_ID['SJ-001'], 'indigo')}). Versandkosten fliessen in den Gesamtpreis ein.</p></div>
    <div class="card cmp" style="margin-top:0">${compareHTML(P_BY_ID['SJ-001'], 'indigo', null, { compact: true })}<p class="xs muted" style="padding:12px 22px 16px;margin:0">Fiktive Demo-Preise in CHF.</p></div>
  </div></section>
  <section class="blk alt"><div class="wrap">
    <div class="sec-hd"><div><div class="kicker">Fiktive Modehäuser</div><h2>Sechs Demo-Partner mit eigenem Profil</h2></div><a class="btn ghost" href="#/modehaeuser">Alle Modehäuser</a></div>
    <div class="shops-mini">${SHOPS.map(s => `<a class="card shopmini" href="#/modehaus/${s.id}" style="--c1:${s.c1};--c2:${s.c2}">${shopLogo(s.id)}<span>${esc(s.focus)}</span></a>`).join('')}</div>
  </div></section>
  <section class="blk"><div class="wrap">
    <div class="sec-hd"><div><div class="kicker">Beliebte Demo-Produkte</div><h2>${S.fashion === 'D' ? 'Damenmode' : 'Herrenmode'} & Unisex</h2></div><a class="btn ghost" href="#/entdecken">Alle Produkte</a></div>
    <div class="grid g4">${pop.map(p => card(p)).join('')}</div>
  </div></section>
  <section class="blk alt"><div class="wrap benefits">
    <div class="card pad"><h3>Für Kundinnen und Kunden</h3><ul><li>Günstigster Gesamtpreis inklusive Versand auf einen Blick</li><li>Grössenempfehlung aus den eigenen Körpermassen</li><li>Kleidung vor dem Kauf am persönlichen 3D-Avatar ansehen</li><li>Farbliche Passformanalyse: grün, orange, rot, blau</li></ul></div>
    <div class="card pad"><h3>Für Modehäuser (Potenzial)</h3><ul><li>Ziel: weniger Fehlbestellungen und dadurch weniger Retouren</li><li>Zusätzlicher Vertriebskanal mit passender Kundschaft</li><li>Spätere Anbindung über rechtmässige Produktdaten-Schnittstellen</li><li>Nachvollziehbare, regelbasierte Passformlogik</li></ul>
    <p class="xs muted" style="margin:14px 0 0">Eine Reduktion der Retouren ist ein langfristiges Ziel und im Prototyp nicht wissenschaftlich nachgewiesen.</p></div>
  </div></section>`;
};
PAGES.start.after = () => {
  const sc = { D: { top: 'TS-102', bottom: 'SJ-001', outer: 'BZ-401', shoes: 'SH-601' }, H: { top: 'TS-902', bottom: 'SJ-701', outer: 'JA-1101', shoes: 'SH-1401' } }[S.av.sex];
  const src = () => { const o = Object.keys(S.outfit).length ? null : sc; if (!o) return stageSource()(); const items = []; Object.values(o).forEach(id => { const p = P_BY_ID[id], s = getSel(p); items.push(...TryOn.itemsFor(p, p.id === 'BZ-401' ? 'camel' : s.color, s.si, s.li)); }); return { ...stageSource()(), items }; };
  Stage3D.mount($('#st-hero'), { source: src, auto: true, resetCam: true });
  S.visited = true; savePrefs();
};
function forYou(n) {
  return PRODUCTS.filter(p => (p.g === S.fashion || p.g === 'U')).map(p => ({ p, s: recommend(p, S.av.m).best.score })).filter(x => x.s >= 80).sort((a, b) => b.s - a.s || b.p.pop - a.p.pop).slice(0, n).map(x => x.p);
}

/* ---- Katalog ---- */
const F = { q: '', g: new Set(), cats: new Set(), shops: new Set(), brands: new Set(), min: 0, max: 520, colors: new Set(), sizes: new Set(), cuts: new Set(), mats: new Set(), fitOnly: false, avail: false, sort: 'pop', open: false };
function resetFilters() { Object.assign(F, { q: '', min: 0, max: 520, fitOnly: false, avail: false, sort: 'pop' }); ['g', 'cats', 'shops', 'brands', 'colors', 'sizes', 'cuts', 'mats'].forEach(k => F[k].clear()); }
function filtered() {
  const q = F.q.trim().toLowerCase();
  const gs = F.g.size ? F.g : new Set([S.fashion, 'U']);
  let list = PRODUCTS.filter(p => gs.has(p.g));
  if (q) list = list.filter(p => [p.title, p.cat, p.mat, p.id, p.cut, p.desc, ...p.colors.map(c => C[c][0]), ...p.offers.map(o => shopById(o.shop).name)].join(' ').toLowerCase().includes(q));
  if (F.cats.size) list = list.filter(p => F.cats.has(p.cat));
  if (F.shops.size) list = list.filter(p => p.offers.some(o => F.shops.has(o.shop)));
  if (F.brands.size) list = list.filter(p => F.brands.has(p.brand));
  list = list.filter(p => Price.minTotal(p) <= F.max && Price.minTotal(p) >= F.min);
  if (F.colors.size) list = list.filter(p => p.colors.some(c => F.colors.has(C[c][2])));
  if (F.sizes.size) list = list.filter(p => p.offers.some(o => o.sizes.some(z => F.sizes.has(p.sys + ':' + z))));
  if (F.cuts.size) list = list.filter(p => F.cuts.has(p.cut));
  if (F.mats.size) list = list.filter(p => matFam(p).some(m => F.mats.has(m)));
  if (F.fitOnly) list = list.filter(p => recommend(p, S.av.m).best.score >= 75);
  if (F.avail) list = list.filter(p => { const r = recommend(p, S.av.m), sz = SIZE_TABLES[p.sys].sizes[r.best.si]; return p.offers.some(o => o.sizes.includes(sz)); });
  const s = F.sort;
  list.sort((a, b) => s === 'price-asc' ? Price.minTotal(a) - Price.minTotal(b) : s === 'price-desc' ? Price.minTotal(b) - Price.minTotal(a) : s === 'fit' ? recommend(b, S.av.m).best.score - recommend(a, S.av.m).best.score : s === 'name' ? a.title.localeCompare(b.title, 'de') : b.pop - a.pop);
  return list;
}
function gridHTML() { const list = filtered(); return { n: list.length, html: list.length ? list.map(p => card(p)).join('') : '<div class="empty" style="grid-column:1/-1"><h3>Keine Produkte gefunden</h3><p>Passe Suche oder Filter an.</p><button class="btn ghost sm" data-a="filters-reset">Filter zurücksetzen</button></div>' }; }
function refreshGrid() { const G = gridHTML(); const g = $('#grid'); if (g) g.innerHTML = G.html; const c = $('[data-count]'); if (c) c.textContent = G.n + ' Produkte'; hydrate(); }
const cb = (group, val, label, on) => `<label class="cb"><input type="checkbox" data-f="${group}" value="${esc(val)}" ${on ? 'checked' : ''}> ${label}</label>`;
PAGES.entdecken = () => {
  const gs = F.g.size ? F.g : new Set([S.fashion, 'U']);
  const prods = PRODUCTS.filter(p => gs.has(p.g)), cats = [...new Set(prods.map(p => p.cat))];
  const fams = [...new Set(PRODUCTS.flatMap(p => p.colors.map(c => C[c][2])))], famHex = f => C[Object.keys(C).find(k => C[k][2] === f)][1];
  const systems = [...new Set(prods.map(p => p.sys))], G = gridHTML(), recs = forYou(4);
  return `<div class="wrap page-hd"><div class="crumb"><a href="#/">Start</a> / Mode entdecken</div>
    <div class="row between"><div><div class="kicker">Produktkatalog · fiktive Demo-Daten</div><h1 class="h1s">Mode entdecken</h1></div></div>
    <p>Alle Produkte, Marken, Preise und Verfügbarkeiten sind fiktiv. Die Passform-Angabe jeder Karte bezieht sich auf deinen aktuellen Avatar.</p></div>
  ${recs.length ? `<div class="wrap"><div class="recbar card"><div><b>Für dich empfohlen</b><span class="small muted"> · aus deinen Körpermassen berechnet</span></div><div class="recitems">${recs.map(p => `<a href="#/anprobe/${p.id}" class="recitem">${pimg(p, getSel(p).color)}<span>${esc(p.title)}<b>${esc(recommend(p, S.av.m).best.size)} · ${recommend(p, S.av.m).best.score} %</b></span></a>`).join('')}</div></div></div>` : ''}
  <div class="wrap shop-layout">
    <aside class="filters ${F.open ? 'open' : ''}" aria-label="Filter">
      <div class="fgroup"><h4>Damen / Herren / Unisex</h4><div class="chips">${['D', 'H', 'U'].map(g => `<button class="chip ${gs.has(g) ? 'on' : ''}" data-a="fg" data-v="${g}" aria-pressed="${gs.has(g)}">${G_LABEL[g]}</button>`).join('')}</div></div>
      <div class="fgroup"><h4>Kleidungsart</h4>${cats.map(c => cb('cats', c, esc(c), F.cats.has(c))).join('')}</div>
      <div class="fgroup"><h4>Modehaus</h4>${SHOPS.map(s => cb('shops', s.id, esc(s.name), F.shops.has(s.id))).join('')}</div>
      <div class="fgroup"><h4>Marke</h4>${Object.keys(BRANDS).map(b => cb('brands', b, esc(b), F.brands.has(b))).join('')}</div>
      <div class="fgroup"><h4>Preisbereich inkl. Versand</h4><div class="row" style="gap:6px"><input type="number" min="0" max="520" step="10" value="${F.min}" data-f="min" aria-label="Mindestpreis" style="width:84px"> – <input type="number" min="0" max="520" step="10" value="${F.max}" data-f="max" aria-label="Höchstpreis" style="width:84px"> CHF</div></div>
      <div class="fgroup"><h4>Farbe</h4><div class="swatches">${fams.map(f => `<button class="sw ${F.colors.has(f) ? 'on' : ''}" style="background:${famHex(f)}" data-a="fcolor" data-v="${f}" title="${f}" aria-label="${f}" aria-pressed="${F.colors.has(f)}"></button>`).join('')}</div></div>
      <div class="fgroup"><h4>Grösse</h4>${systems.map(sy => `<div class="xs muted" style="margin:6px 0 5px">${esc(SIZE_TABLES[sy].label)}</div><div class="chips">${SIZE_TABLES[sy].sizes.map(z => `<button class="chip ${F.sizes.has(sy + ':' + z) ? 'on' : ''}" data-a="fsize" data-v="${sy}:${z}">${esc(z)}</button>`).join('')}</div>`).join('')}</div>
      <div class="fgroup"><h4>Schnittform</h4>${['Slim', 'Regular', 'Relaxed', 'Oversize'].map(c => cb('cuts', c, c, F.cuts.has(c))).join('')}</div>
      <div class="fgroup"><h4>Material</h4>${MAT_FAMS.map(m => cb('mats', m, m, F.mats.has(m))).join('')}</div>
      <div class="fgroup"><h4>Passform & Verfügbarkeit</h4><label class="cb"><input type="checkbox" data-f="fitOnly" ${F.fitOnly ? 'checked' : ''}> Gute Passform (≥ 75 %)</label><label class="cb"><input type="checkbox" data-f="avail" ${F.avail ? 'checked' : ''}> In meiner Grösse verfügbar</label></div>
      <div class="fgroup"><button class="btn ghost sm" data-a="filters-reset" style="width:100%">Filter zurücksetzen</button></div>
    </aside>
    <div>
      <div class="toolbar"><div class="search"><input type="search" placeholder="Suche nach Marke, Name, Farbe, Material, Artikelnummer …" value="${esc(F.q)}" data-f="q" aria-label="Produkte durchsuchen"></div>
        <button class="btn ghost sm filter-btn" data-a="filters-toggle">Filter ${F.open ? 'ausblenden' : 'anzeigen'}</button>
        <select data-f="sort" aria-label="Sortierung"><option value="pop">Beliebtheit</option><option value="price-asc">Preis aufsteigend</option><option value="price-desc">Preis absteigend</option><option value="fit">Beste Passform</option><option value="name">Name A–Z</option></select>
        <span class="small muted" data-count>${G.n} Produkte</span></div>
      <div class="grid" id="grid">${G.html}</div>
    </div></div>`;
};
PAGES.entdecken.after = () => { const s = $('[data-f=sort]'); if (s) s.value = F.sort; };

/* ---- Modehäuser ---- */
PAGES.modehaeuser = () => `<div class="wrap page-hd"><div class="crumb"><a href="#/">Start</a> / Modehäuser</div><div class="kicker">Fiktive Demo-Modehäuser</div><h1 class="h1s">Modehäuser</h1>
  <p>Sechs erfundene Onlineshops mit unterschiedlichem Sortiment. Die Modehäuser und Marken sind bewusst neutral benannt («Modehaus A–F», «Marke 1–9») und haben keinen Bezug zu realen Anbietern.</p></div>
  <div class="wrap shopsgrid">${SHOPS.map(s => { const n = PRODUCTS.filter(p => p.offers.some(o => o.shop === s.id)).length; return `<article class="shopcard" style="--c1:${s.c1};--c2:${s.c2}">
    <div class="shead">${shopLogo(s.id, 'big')}<span class="sid">${s.id}</span></div>
    <div class="sbody"><div class="kicker" style="color:${s.c1}">${esc(s.focus)}</div><p>${esc(s.desc)}</p>
    <dl class="specs mini"><dt>Demo-Produkte</dt><dd><b>${n}</b></dd><dt>Versand</dt><dd>${s.fee === 0 ? 'immer gratis' : chf(s.fee) + (s.freeFrom ? ', gratis ab ' + chf(s.freeFrom) : ', nie gratis')}</dd><dt>Lieferzeit</dt><dd>${s.days[0]}–${s.days[1]} Werktage</dd><dt>Sortiment</dt><dd>${esc(s.cats.join(', '))}</dd></dl>
    <a class="btn sm" href="#/modehaus/${s.id}" style="background:${s.c1};border-color:${s.c1}">Produkte entdecken</a></div></article>`; }).join('')}</div>`;
PAGES.modehaus = (id) => {
  const s = shopById(id); if (!s) return '<div class="wrap page-hd"><h1>Modehaus nicht gefunden</h1></div>';
  const list = PRODUCTS.filter(p => p.offers.some(o => o.shop === id)).sort((a, b) => b.pop - a.pop);
  return `<div class="shopbanner" style="--c1:${s.c1};--c2:${s.c2}"><div class="wrap"><div class="crumb"><a href="#/modehaeuser">Modehäuser</a> / ${esc(s.name)}</div>${shopLogo(id, 'huge')}<p>${esc(s.focus)} – ${esc(s.desc)}</p><span class="badge">Demo-Shopansicht · fiktives Modehaus · ${list.length} Produkte</span></div></div>
  <div class="wrap" style="padding:30px 24px 70px"><div class="grid">${list.map(p => card(p, { shop: id })).join('')}</div></div>`;
};

/* ---- Produktdetail ---- */
const CMP = { sort: 'total', onlySize: false };
function compareHTML(p, color, size, o = {}) {
  const r = Price.compare(p, color, size, { sort: o.sort || CMP.sort, onlySize: o.onlySize });
  const sizes = SIZE_TABLES[p.sys].sizes;
  const tr = r.rows.map(x => {
    const s = shopById(x.shop), isBest = r.best && x === r.best, ok = x.hasColor && (!o.onlySize || x.hasSize);
    const rule = s.freeFrom === 0 ? 'immer gratis' : s.freeFrom ? 'gratis ab ' + chf(s.freeFrom) : 'pauschal';
    return `<tr class="${isBest ? 'best' : ''} ${ok ? '' : 'dim'}"><td><div class="shopcell">${shopLogo(x.shop, 'sm')}${isBest ? '<span class="badge ok">Günstigster Gesamtpreis</span>' : !x.hasColor ? `<span class="xs">nicht in ${esc(C[color][0])}</span>` : o.onlySize && !x.hasSize ? `<span class="xs">Grösse ${esc(size)} nicht verfügbar</span>` : ''}</div></td>
      <td class="num">${chf(x.price)}</td><td class="num">${x.ship === 0 ? 'Gratis' : chf(x.ship)}<span class="diff">${rule}</span></td>
      <td class="num"><b>${chf(x.total)}</b>${r.best && ok && !isBest ? `<span class="diff">+ ${chf(x.total - r.best.total)}</span>` : ''}</td>
      ${o.compact ? '' : `<td><div class="szs">${sizes.map(z => `<span class="${z === size ? 'sel' : ''} ${x.o.sizes.includes(z) ? '' : 'no'}">${esc(z)}</span>`).join('')}</div><span class="diff">${x.days} Werktag${x.days > 1 ? 'e' : ''}</span></td>`}
      <td class="num"><button class="btn xs ghost" data-a="offer" data-shop="${x.shop}" data-id="${p.id}">Angebot ansehen</button></td></tr>`;
  }).join('');
  const sum = r.best ? `<div class="cmp-sum"><span>Günstigster Gesamtpreis: <b class="big">${chf(r.best.total)}</b> bei <b>${esc(shopById(r.best.shop).name)}</b></span>${r.saving > 0 ? `<span class="badge ok">Preisunterschied bis ${chf(r.saving)}</span>` : ''}</div>` : '<div class="cmp-sum warn">Kein Angebot erfüllt die gewählten Kriterien (Farbe/Grösse).</div>';
  return `${sum}<div class="tbl-scroll"><table class="offers"><thead><tr><th>Modehaus</th><th class="num">Produktpreis</th><th class="num">Versand</th><th class="num">Gesamtpreis</th>${o.compact ? '' : '<th>Grössen · Lieferzeit</th>'}<th></th></tr></thead><tbody>${tr}</tbody></table></div>`;
}
PAGES.produkt = (id) => {
  const p = P_BY_ID[id]; if (!p) return '<div class="wrap page-hd"><h1>Produkt nicht gefunden</h1><p><a href="#/entdecken">Zum Katalog</a></p></div>';
  const s = getSel(p), T = SIZE_TABLES[p.sys], size = T.sizes[s.si];
  return `<div class="wrap page-hd" style="padding-bottom:14px"><div class="crumb"><a href="#/">Start</a> / <a href="#/entdecken">Mode entdecken</a> / ${esc(p.cat)} / ${esc(p.title)}</div></div>
  <div class="wrap pdp">
    <div class="pdp-img card">${pimg(p, s.color, 'big')}<span class="imgnote">Produktbild aus dem eigenen 3D-Kleidungsmodell gerendert – identisch mit der Anprobe</span></div>
    <div>
      <div class="ttl"><div><div class="kicker">${esc(p.brand)} · ${esc(p.cat)} · ${G_LABEL[p.g]}</div><h1 class="h1s">${esc(p.title)}</h1></div>${favBtn(p.id)}</div>
      <p class="muted">${esc(p.desc)}</p>
      <div class="row"><span class="badge">ab ${chf(Price.minPrice(p))}</span><span class="badge ok">inkl. Versand ab ${chf(Price.minTotal(p))}</span><span class="small muted">bei ${p.offers.length} fiktiven Modehäusern</span></div>
      <div class="optrow"><div class="lab">Farbe: <b>${esc(C[s.color][0])}</b> · Varianten-ID <code>${variantId(p, s.color)}</code></div><div class="swatches">${p.colors.map(c => `<button class="sw ${c === s.color ? 'on' : ''}" style="background:${C[c][1]}" data-a="pd-color" data-id="${p.id}" data-c="${c}" aria-label="${esc(C[c][0])}"></button>`).join('')}</div></div>
      <div class="card pad" style="margin-top:18px"><div class="row between"><div><div class="muted small">Empfohlene Grösse für deinen Avatar</div><div class="big">${esc(s.rec.best.size)} <span class="small muted">· ${s.rec.best.score} % · ${scoreLabel(s.rec.best.score)}</span></div></div><a class="btn" href="#/anprobe/${p.id}">Virtuell anprobieren</a></div></div>
      <div class="card pad" style="margin-top:18px"><h3 style="margin-bottom:10px">Produktdaten</h3><dl class="specs">
        <dt>Produkt-ID</dt><dd>${esc(p.id)}</dd><dt>Marke</dt><dd>${esc(p.brand)} (fiktiv)</dd><dt>Material</dt><dd>${esc(p.mat)}</dd><dt>Schnitt</dt><dd>${esc(p.cut)}</dd>
        <dt>Elastizität</dt><dd>${p.fit.stretch >= 0.5 ? 'hoch' : p.fit.stretch >= 0.2 ? 'mittel' : p.fit.stretch > 0 ? 'gering' : 'keine'}</dd><dt>Grössen</dt><dd>${esc(T.sizes.join(', '))}${T.lengths ? ' · Längen ' + T.lengths.map(l => l[0]).join(', ') : ''}</dd>
        <dt>Grössentabelle</dt><dd>${esc(T.label)} (Demo-Werte)</dd><dt>3D-Modell</dt><dd>Parametrisches Kleidungsmodell (eigene Entwicklung)</dd></dl></div>
      <div class="card cmp" id="vergleich"><div class="cmp-hd"><div><div class="kicker">Simulierte Vergleichsdaten</div><h3>Preisvergleich · ${esc(C[s.color][0])}</h3></div></div>${compareHTML(p, s.color, size)}</div>
    </div></div>`;
};

/* ---- Virtuelle Anprobe (3 Spalten) ---- */
const SIMPLE_KEYS = ['height', 'weight', 'chest', 'belly', 'waist', 'hip', 'inseam'];
function mrow(d) {
  const v = S.av.m[d.key];
  return `<div class="mrow" data-row="${d.key}">
    <label for="r-${d.key}">${esc(d.label)} ${d.geo ? '' : '<span class="nogeo" title="Wird gespeichert, verändert die 3D-Form aber nicht">nicht in 3D</span>'}<button class="info-i" data-a="help" aria-label="Messhinweis zu ${esc(d.label)}" aria-expanded="false">i</button></label>
    <input type="range" id="r-${d.key}" data-m="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" aria-label="${esc(d.label)} Schieberegler">
    <div class="num"><input type="number" data-m="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" aria-label="${esc(d.label)} in ${d.unit}"><span>${d.unit}</span></div>
    <div class="mhelp" hidden>${esc(d.help)} <span class="xs">(Bereich ${d.min}–${d.max} ${d.unit})</span></div></div>`;
}
function zonesHTML(ev, p) {
  return `<ul class="zones">${ev.zones.map(z => `<li><button class="zone" data-a="zone" data-z="${z.id}" title="${esc(zoneExplain(p, z))}"><i style="background:${z.color}"></i><span class="zl">${esc(z.label)}</span><span class="zt">${esc(z.txt)}</span></button></li>`).join('')}</ul>`;
}
function legendHTML() { return `<div class="legend"><span><i style="background:${FIT_COLORS.ok}"></i>Grün: gute Passform</span><span><i style="background:${FIT_COLORS.warn}"></i>Orange: möglicherweise problematisch</span><span><i style="background:${FIT_COLORS.tight}"></i>Rot: zu eng / zu kurz</span><span><i style="background:${FIT_COLORS.loose}"></i>Blau: zu weit / zu lang</span><span><i style="background:${FIT_COLORS.none}"></i>Grau: nicht bewertet</span></div>`; }
function fitPanelHTML(p) {
  const s = getSel(p), ev = evaluateSize(p, S.av.m, s.si, s.li), rt = recText(p, S.av.m, s, s.rec, S.source === 'demo' ? ALL_KEYS : S.entered);
  const col = ev.score >= 75 ? 'var(--ok)' : ev.score >= 50 ? 'var(--warn)' : 'var(--bad)';
  return `<div class="fit-hd"><div class="ring" style="--p:${ev.score};--c:${col}"><b>${ev.score}%</b></div><div><div class="muted small">Empfohlene Grösse</div><div class="big">${esc(s.rec.best.size)}${s.rec.alt ? ` <span class="small muted">(alternativ ${esc(s.rec.alt.size)})</span>` : ''}</div><div class="small">Gewählt: Grösse ${esc(ev.size)} – ${scoreLabel(ev.score)}</div></div></div>
    <p class="rectext">${esc(rt.text)}</p>
    ${rt.unsure.length ? `<p class="note">Unsicherheit: ${rt.unsure.map(k => esc(M_BY_KEY[k].label)).join(', ')} ${rt.unsure.length > 1 ? 'wurden' : 'wurde'} nicht selbst erfasst (Start- bzw. Schätzwert).</p>` : ''}
    ${zonesHTML(ev, p)}
    <p class="xs muted" style="margin:10px 0 0">Simulierte Passformanalyse auf Basis von Körpermassen, Demo-Grössentabelle, Schnitt (${esc(p.cut)}) und Elastizität. Die Farben zeigen keine echte Stoffspannung und keinen gemessenen Druck.</p>`;
}
function sizesHTML(p) {
  const s = getSel(p), T = SIZE_TABLES[p.sys];
  const av = z => Price.availability(p, s.color, z);
  const curAv = av(T.sizes[s.si]);
  return `<div class="lab">Grösse: <b>${esc(sizeLabel(p, s.si, s.li))}</b> <span class="xs">(${esc(T.label)})</span></div>
    <div class="chips sizes" role="group" aria-label="${T.lengths ? 'Bundweite' : 'Grösse'} wählen">${T.sizes.map((z, i) => `<button class="chip ${i === s.si ? 'on' : ''} ${av(z).n ? '' : 'na'}" data-a="size" data-id="${p.id}" data-si="${i}" aria-pressed="${i === s.si}">${esc(z)}${i === s.rec.best.si ? '<span class="star" aria-label="empfohlen">★</span>' : ''}</button>`).join('')}</div>
    ${T.lengths ? `<div class="lab" style="margin-top:6px">Länge</div><div class="chips" role="group" aria-label="Länge wählen">${T.lengths.map((L, i) => `<button class="chip ${i === s.li ? 'on' : ''}" data-a="len" data-id="${p.id}" data-li="${i}">${L[0]} (${L[1]} cm)${i === s.rec.li ? '<span class="star">★</span>' : ''}</button>`).join('')}</div>` : ''}
    <div class="xs ${curAv.n ? 'muted' : 'badtxt'}">${curAv.n ? `Grösse ${esc(T.sizes[s.si])} in ${esc(C[s.color][0])} verfügbar bei ${curAv.n} von ${curAv.of} Modehäusern (fiktiv).` : `Grösse ${esc(T.sizes[s.si])} ist in dieser Farbe derzeit bei keinem Demo-Modehaus verfügbar.`} ★ = Empfehlung</div>`;
}
function outfitHTML() {
  const slots = Object.keys(S.outfit).filter(s => P_BY_ID[S.outfit[s]]);
  return `<div class="outfit"><div class="row between"><h4>Am Avatar</h4><span>${slots.length ? '<button class="lnk xs" data-a="outfit-save">Kombination speichern</button> · <button class="lnk xs" data-a="outfit-clear">Alles ausziehen</button>' : ''}</span></div>
    ${slots.length ? slots.map(sl => { const p = P_BY_ID[S.outfit[sl]], s = getSel(p); return `<div class="oitem"><div class="th">${pimg(p, s.color)}</div><div class="nm"><a href="#/anprobe/${p.id}">${esc(p.title)}</a><small>${SLOT_LABEL[sl]} · ${esc(C[s.color][0])} · Gr. ${esc(sizeLabel(p, s.si, s.li))}</small></div><button class="x" data-a="takeoff" data-slot="${sl}" aria-label="${esc(p.title)} ausziehen">×</button></div>`; }).join('') : '<p class="small muted" style="margin:0">Noch keine Kleidung gewählt.</p>'}</div>`;
}
PAGES.anprobe = (id) => {
  const p = P_BY_ID[id || S.outfit.bottom || 'SJ-001'] || P_BY_ID['SJ-001'];
  const s = getSel(p), T = SIZE_TABLES[p.sys], size = T.sizes[s.si];
  const simple = SIMPLE_KEYS.map(k => M_BY_KEY[k]), rest = MEASURES.map(r => M_BY_KEY[r[0]]).filter(d => !SIMPLE_KEYS.includes(d.key));
  const sug = suggestions(p);
  return `<div class="wrap page-hd" style="padding-bottom:12px"><div class="crumb"><a href="#/">Start</a> / <a href="#/entdecken">Mode entdecken</a> / Virtuelle Anprobe</div>
    <div class="row between"><h1 class="h1s" style="margin:0">Virtuelle Anprobe</h1><span class="badge warn">Simulierte 3D-Passformanalyse · Demo</span></div></div>
  <div class="wrap tryon">
    <aside class="col-body card pad" aria-label="Mein Körper">
      <h3>Mein Körper</h3>
      <div class="seg full" role="group" aria-label="Avatar-Körperform"><button class="${S.av.sex === 'D' ? 'on' : ''}" data-a="av-sex" data-sex="D">Frau</button><button class="${S.av.sex === 'H' ? 'on' : ''}" data-a="av-sex" data-sex="H">Mann</button></div>
      <div id="measures-simple">${simple.map(mrow).join('')}</div>
      <details class="more"><summary>Erweiterte Körpermasse (${rest.length})</summary>${rest.map(mrow).join('')}</details>
      <div class="row" style="margin-top:12px"><a class="btn sm ghost" href="#/scan">Demo-Scan starten</a><button class="btn sm ghost" data-a="load-example">Beispielwerte</button></div>
    </aside>
    <div class="col-stage">
      ${stageHTML('st-try', { pick: true, pop: true })}
      <div class="fitswitch" role="group" aria-label="Ansicht wählen"><button class="${S.fit ? '' : 'on'}" data-a="fitview" data-v="0">Normale Ansicht</button><button class="big-fit ${S.fit ? 'on' : ''}" data-a="fitview" data-v="1">Passform anzeigen</button></div>
      <div id="legend" ${S.fit ? '' : 'hidden'}>${legendHTML()}<p class="xs muted" style="margin:6px 0 0">Passformanalyse zeigt nur das gewählte Kleidungsstück. Klicke auf eine farbige Zone für eine Erklärung.</p></div>
      <div class="card">${outfitHTML()}</div>
    </div>
    <div class="col-prod">
      <div class="prodhead card pad"><div class="ph-img">${pimg(p, s.color)}</div><div><div class="kicker">${esc(p.brand)} · ${esc(p.cat)}</div><h2 class="h2s">${esc(p.name)}</h2><div class="small muted">Produkt-ID ${esc(p.id)} · Variante ${variantId(p, s.color)}</div></div>${favBtn(p.id)}</div>
      <p class="small muted" style="margin:10px 2px">${esc(p.desc)} · ${esc(p.mat)} · Schnitt ${esc(p.cut)}</p>
      <div class="optrow"><div class="lab">Farbe: <b>${esc(C[s.color][0])}</b></div><div class="swatches">${p.colors.map(c => `<button class="sw ${c === s.color ? 'on' : ''}" style="background:${C[c][1]}" data-a="pd-color" data-id="${p.id}" data-c="${c}" aria-label="${esc(C[c][0])}"></button>`).join('')}</div></div>
      <div class="optrow" id="sizes">${sizesHTML(p)}</div>
      <div class="card fitcard" id="fitpanel">${fitPanelHTML(p)}</div>
      <div class="card cmp" id="vergleich"><div class="cmp-hd"><div><div class="kicker">Simulierte Vergleichsdaten</div><h3>Preisvergleich</h3></div>
        <div class="row"><label class="toggle small"><input type="checkbox" data-a="cmp-only" ${CMP.onlySize ? 'checked' : ''}> nur Grösse ${esc(size)}</label><select data-cmp-sort aria-label="Angebote sortieren"><option value="total">Gesamtpreis</option><option value="price">Produktpreis</option><option value="ship">Versand</option><option value="days">Lieferzeit</option></select></div></div>
        <div id="cmpbody">${compareHTML(p, s.color, size, { onlySize: CMP.onlySize, compact: true })}</div></div>
      ${sug.length ? `<div class="sug"><h4>Zum Outfit kombinieren</h4><div class="sugrow">${sug.map(q => `<div class="sugitem">${pimg(q, getSel(q).color)}<span>${esc(q.title)}</span><button class="btn xs ${Object.values(S.outfit).includes(q.id) ? 'ghost' : ''}" data-a="wear" data-id="${q.id}">${Object.values(S.outfit).includes(q.id) ? 'Angezogen ✓' : 'Anziehen'}</button></div>`).join('')}</div></div>` : ''}
    </div>
  </div>`;
};
PAGES.anprobe.after = (id) => {
  const p = P_BY_ID[id || S.outfit.bottom || 'SJ-001'] || P_BY_ID['SJ-001'];
  Stage3D.mount($('#st-try'), { source: stageSource(p.id), focus: p.id, fit: S.fit, onCam: syncCamTools, onPick: (r, e) => onPick(p, r, e) });
  const sel = $('[data-cmp-sort]'); if (sel) { sel.value = CMP.sort; sel.addEventListener('change', () => { CMP.sort = sel.value; updateCompare(p); }); }
  PAGE_HOOK.body = () => { $('#fitpanel').innerHTML = fitPanelHTML(p); $('#sizes').innerHTML = sizesHTML(p); };
};
function updateCompare(p) { const s = getSel(p); $('#cmpbody').innerHTML = compareHTML(p, s.color, SIZE_TABLES[p.sys].sizes[s.si], { onlySize: CMP.onlySize, compact: true }); }
function onPick(p, r, e) {
  const pop = $('#zpop'); if (!pop) return;
  if (!S.fit) { if (r.id === 10 || r.id === 3) { pop.hidden = false; pop.innerHTML = '<b>Tipp</b><p>Aktiviere «Passform anzeigen», um die Passformzonen auf dem Kleidungsstück zu sehen und anzuklicken.</p>'; } else pop.hidden = true; return; }
  const s = getSel(p), ev = evaluateSize(p, S.av.m, s.si, s.li), z = ev.zones.find(q => q.id === r.zone);
  if (!z) { pop.hidden = true; Stage3D.setSel(-1); return; }
  showZone(p, z);
}
function showZone(p, z) {
  const pop = $('#zpop'); if (!pop) return;
  pop.hidden = false; pop.innerHTML = `<button class="x" data-a="zpop-close" aria-label="Schliessen">×</button><b><i style="background:${z.color}"></i>${esc(z.label)}: ${esc(z.txt)}</b><p>${esc(zoneExplain(p, z))}</p>`;
  Stage3D.setSel(z.id);
}
function suggestions(p) {
  const want = { top: ['bottom', 'outer', 'shoes'], bottom: ['top', 'outer', 'shoes'], outer: ['top', 'bottom', 'shoes'], dress: ['outer', 'shoes'], suit: ['top', 'shoes'], shoes: ['top', 'bottom'] }[p.slot];
  const g = p.g === 'U' ? S.av.sex : p.g;
  return want.flatMap(sl => PRODUCTS.filter(q => (q.g === g || q.g === 'U') && q.slot === sl).sort((a, b) => b.pop - a.pop).slice(0, 2)).slice(0, 6);
}

/* ---- Avatar-Studio ---- */
function measuresHTML() {
  const list = MEASURES.map(r => M_BY_KEY[r[0]]).filter(d => S.mode === 'expert' || SIMPLE_KEYS.includes(d.key));
  if (S.mode === 'simple') return `<div class="mgroup first">${list.map(mrow).join('')}</div>`;
  return MEASURE_GROUPS.map(g => { const l = list.filter(d => d.group === g); return l.length ? `<details class="mgroup" ${g === 'Allgemein' || g === 'Oberkörper' ? 'open' : ''}><summary class="gh">${g} <span class="xs muted">(${l.length})</span></summary>${l.map(mrow).join('')}</details>` : ''; }).join('');
}
function updateSaveStatus() { const el = $('[data-savestatus]'); if (el) el.textContent = S.persist ? (S.savedAt ? 'Lokal gespeichert am ' + new Date(S.savedAt).toLocaleString('de-CH') : 'Wird lokal gespeichert') : 'Nicht gespeichert – die Werte gehen beim Schliessen verloren.'; }
PAGES.avatar = () => {
  const a = S.av;
  return `<div class="wrap page-hd"><div class="crumb"><a href="#/">Start</a> / Mein 3D-Avatar</div><div class="kicker">Schritt 1 · Körpermasse erfassen</div><h1 class="h1s">Mein 3D-Avatar</h1>
    <p>Jede Änderung verformt die 3D-Geometrie sofort – kontinuierlich, nicht aus wenigen Körpertypen gewählt. Masse mit «nicht in 3D» werden gespeichert, aber im Prototyp noch nicht geometrisch dargestellt.</p></div>
  <div class="wrap studio">
    <div class="sticky">${stageHTML('st-avatar')}</div>
    <div class="panel">
      <div class="card pad"><div class="row between"><h3>Avatar</h3><span class="badge">Stilisierte 3D-Figur</span></div>
        <div class="optrow"><div class="lab">Körperform</div><div class="seg" role="group"><button class="${a.sex === 'D' ? 'on' : ''}" data-a="av-sex" data-sex="D">Weiblich</button><button class="${a.sex === 'H' ? 'on' : ''}" data-a="av-sex" data-sex="H">Männlich</button></div></div>
        <div class="optrow"><div class="lab">Proportionen (Startpunkt, danach frei anpassbar)</div><div class="chips">${BODY_SHAPES[a.sex].map(s => `<button class="chip ${a.shape === s.id ? 'on' : ''}" data-a="av-shape" data-v="${s.id}">${esc(s.label)}</button>`).join('')}</div></div>
        <div class="optrow"><div class="lab">Hautton</div><div class="swatches">${SKIN_TONES.map((c, i) => `<button class="sw ${a.skin === i ? 'on' : ''}" style="background:${c}" data-a="av-skin" data-v="${i}" aria-label="Hautton ${i + 1}"></button>`).join('')}</div></div>
        <div class="optrow"><div class="lab">Frisur</div><div class="chips">${HAIR_STYLES.map(([k, l]) => `<button class="chip ${a.hair === k ? 'on' : ''}" data-a="av-hair" data-v="${k}">${l}</button>`).join('')}</div></div>
        <div class="optrow"><div class="lab">Haarfarbe</div><div class="swatches">${HAIR_COLORS.map(([l, c], i) => `<button class="sw ${a.hairColor === i ? 'on' : ''}" style="background:${c}" data-a="av-haircol" data-v="${i}" aria-label="${l}"></button>`).join('')}</div></div></div>
      <div class="card pad"><div class="row between"><h3>Körpermasse</h3><div class="seg" role="group" aria-label="Modus"><button class="${S.mode === 'simple' ? 'on' : ''}" data-a="mode" data-v="simple">Einfach</button><button class="${S.mode === 'expert' ? 'on' : ''}" data-a="mode" data-v="expert">Erweitert</button></div></div>
        <p class="small muted" style="margin:10px 0 6px">${S.mode === 'simple' ? 'Die sieben wichtigsten Masse. Im einfachen Modus wird der Gesässumfang mit dem Hüftumfang mitgeführt.' : 'Alle ' + MEASURES.length + ' Masse, nach Körperregion gruppiert. Messhilfe über «i».'}</p>
        <label class="toggle small"><input type="checkbox" data-a="estimate" ${S.estimate ? 'checked' : ''}> Nicht erfasste Masse aus Grösse und Gewicht schätzen (optional, ungenau)</label>
        <div id="measures">${measuresHTML()}</div>
        <div class="row" style="margin-top:14px"><button class="btn sm ghost" data-a="load-example">Beispielwerte laden</button><button class="btn sm ghost" data-a="reset-body">Zurücksetzen</button><a class="btn sm ghost" href="#/scan">Körper mit Smartphone erfassen (Demo)</a></div></div>
      <div class="card pad"><h3>Speichern & Datenschutz</h3><p class="small muted" style="margin:8px 0 12px">Deine Körperdaten verlassen den Browser nie. Speichern ist freiwillig und erfolgt nur lokal (LocalStorage dieses Browsers).</p>
        <label class="toggle"><input type="checkbox" data-a="persist" ${S.persist ? 'checked' : ''}> Körperdaten lokal speichern</label><div class="small muted" data-savestatus style="margin:8px 0 14px"></div>
        <div class="row"><button class="btn sm" data-a="save-now">Daten speichern</button><button class="btn sm ghost" data-a="wipe">Alle gespeicherten Daten löschen</button></div></div>
      <div class="row"><a class="btn lg" href="#/anprobe/${S.outfit.bottom || (a.sex === 'D' ? 'SJ-001' : 'SJ-701')}">Weiter zur Anprobe</a></div>
    </div></div>`;
};
PAGES.avatar.after = () => { Stage3D.mount($('#st-avatar'), { source: stageSource(), onCam: syncCamTools }); updateSaveStatus(); };

/* ---- Demo-Körperscan ---- */
const SC = { step: 0, sex: null, height: null, build: 'mittel', consent: false, stream: null, pct: 0, timer: null, result: null };
const SCAN_STEPS = ['Start', 'Anleitung', 'Position', 'Vorderansicht', 'Seitenansicht', 'Ergebnis'];
function stopCamera() { if (SC.stream) { SC.stream.getTracks().forEach(t => t.stop()); SC.stream = null; } }
function stopScanTimer() { clearInterval(SC.timer); SC.timer = null; }
function silhouetteSVG(side) {
  const H = SC.height || 170, w = side ? 0.16 : 0.27;
  const pts = side ? 'M50,4 C56,4 58,10 57,16 C56,20 53,22 54,26 C62,30 63,44 60,58 C66,70 62,86 58,100 C57,130 56,160 58,192 L48,192 C47,160 44,130 46,100 C40,86 38,70 42,58 C38,44 40,30 47,26 C46,22 43,18 43,14 C43,8 46,4 50,4Z' : 'M50,4 C56,4 59,10 58,17 C57,22 55,24 56,27 C66,29 72,32 73,44 L76,96 L71,97 L66,50 L64,96 C66,130 64,160 63,192 L53,192 L51,120 L49,120 L47,192 L37,192 C36,160 34,130 36,96 L34,50 L29,97 L24,96 L27,44 C28,32 34,29 44,27 C45,24 43,22 42,17 C41,10 44,4 50,4Z';
  return `<svg viewBox="0 0 100 196" style="height:92%" aria-hidden="true"><path d="${pts}" fill="rgba(234,223,203,.18)" stroke="#EADFCB" stroke-width=".7" stroke-dasharray="2 1.5"/></svg>`;
}
PAGES.scan = () => {
  if (SC.sex === null) { SC.sex = S.av.sex; SC.height = Math.round(S.av.m.height); }
  const st = SC.step, prog = `<div class="progress" aria-label="Fortschritt: Schritt ${st + 1} von 6">${SCAN_STEPS.map((s, i) => `<i class="${i <= st ? 'on' : ''}" title="${s}"></i>`).join('')}</div>`;
  const video = SC.stream ? '<video autoplay playsinline muted data-cam></video>' : '';
  let left = '', right = '';
  const stage = (lbl, side, extra = '') => `<div class="scanstage">${video}<div class="sil">${silhouetteSVG(side)}</div><div class="frame"></div>${extra}<span class="lbl">${lbl}</span></div>`;
  if (st === 0) {
    left = `${prog}<span class="badge warn">Demo-Scan – simulierte Körpervermessung</span><h1 class="h1s" style="margin:14px 0 10px">Körper mit Smartphone erfassen</h1>
      <p class="muted">So könnte ein späterer Smartphone-Scan funktionieren. Im Prototyp werden <b>keine</b> Bilder ausgewertet, gespeichert oder übertragen. Die Ergebnisse sind Beispielmasse aus deiner Grössenangabe. Die manuelle Eingabe bleibt jederzeit möglich.</p>
      <div class="card pad" style="margin:18px 0"><div class="optrow" style="margin-top:0"><div class="lab">Avatar</div><div class="seg"><button class="${SC.sex === 'D' ? 'on' : ''}" data-a="sc-sex" data-v="D">Frau</button><button class="${SC.sex === 'H' ? 'on' : ''}" data-a="sc-sex" data-v="H">Mann</button></div></div>
        <div class="optrow"><label class="lab" for="sc-h">Körpergrösse als Referenz</label><div class="row"><input id="sc-h" type="number" min="140" max="210" value="${SC.height}" data-sc="height" style="width:100px"> <span class="small muted">cm</span></div></div>
        <div class="optrow"><div class="lab">Statur (für die Beispielmasse)</div><div class="chips">${[['schlank', 'Schlank'], ['mittel', 'Mittel'], ['kraeftig', 'Kräftig']].map(([k, l]) => `<button class="chip ${SC.build === k ? 'on' : ''}" data-a="sc-build" data-v="${k}">${l}</button>`).join('')}</div></div></div>
      <div class="card pad" style="margin-bottom:18px"><h3 style="font-size:1.02rem">Optionale Kameravorschau</h3><p class="small muted" style="margin:6px 0 10px">Nicht nötig. Das Bild wird nur lokal angezeigt – nicht gespeichert, nicht übertragen, nicht ausgewertet.</p>
        <label class="toggle small"><input type="checkbox" data-a="sc-consent" ${SC.consent ? 'checked' : ''}> Ich willige ein, dass der Browser für diese Vorschau auf die Kamera zugreift.</label>
        <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-a="sc-cam" ${SC.consent ? '' : 'disabled'}>${SC.stream ? 'Kamera ausschalten' : 'Kameravorschau aktivieren'}</button>${SC.stream ? '<span class="badge ok">Kamera aktiv (nur lokal)</span>' : ''}</div></div>
      <button class="btn lg" data-a="sc-next">Körper scannen</button>
      <div class="card pad phonepreview"><div class="phone"><div class="pscreen"><span>Scan-App (Konzept)</span><i></i><small>Ganzkörper im Rahmen</small></div></div><div><b>So würde der echte Scan funktionieren</b><p class="small muted">Smartphone aufstellen, Vorder- und Seitenansicht aufnehmen, Masse werden auf dem Gerät berechnet und nur mit Einwilligung übernommen.</p><p class="note"><b>QR-Code-Verbindung:</b> geplante Erweiterung, im Prototyp nicht umgesetzt und daher nicht bedienbar.</p></div></div>`;
    right = stage('Demo-Scan · Vorschau', false);
  } else if (st === 1) {
    left = `${prog}<span class="badge warn">Demo-Scan – simulierte Körpervermessung</span><h2 style="margin:14px 0 10px">Anleitung</h2>
      <ul class="checklist"><li><i>1</i><div><b>Eng anliegende Kleidung</b><br><span class="small muted">Weite Kleidung würde einen echten Scan verfälschen.</span></div></li><li><i>2</i><div><b>Smartphone auf Hüfthöhe</b><br><span class="small muted">Ca. 2 m Abstand, Kamera senkrecht.</span></div></li><li><i>3</i><div><b>Arme leicht abspreizen</b><br><span class="small muted">Füsse hüftbreit, gerade stehen.</span></div></li><li><i>4</i><div><b>Gute Beleuchtung</b><br><span class="small muted">Heller, ruhiger Hintergrund.</span></div></li></ul>
      <div class="row"><button class="btn ghost" data-a="sc-back">Zurück</button><button class="btn" data-a="sc-next">Verstanden – weiter</button></div>`;
    right = stage('Richtige Position', false);
  } else if (st === 2) {
    left = `${prog}<h2 style="margin:0 0 10px">Position einnehmen</h2><p class="muted">Stelle dich so hin, dass dein Körper vollständig in der gestrichelten Silhouette liegt.</p><div class="row"><button class="btn ghost" data-a="sc-back">Zurück</button><button class="btn" data-a="sc-next">Position bestätigen – Vorderansicht erfassen</button></div>`;
    right = stage('Positionierungshilfe', false);
  } else if (st === 3 || st === 4) {
    left = `${prog}<span class="badge warn">Simulation</span><h2 style="margin:14px 0 10px">${st === 3 ? 'Vorderansicht wird simuliert …' : 'Seitenansicht wird simuliert …'}</h2><p class="muted">${st === 3 ? 'Bitte ruhig stehen.' : 'Um 90° drehen und ruhig stehen.'} Es findet keine Bildanalyse statt.</p><div class="note">Fortschritt: <b data-pct>${SC.pct} %</b></div><div class="row" style="margin-top:16px"><button class="btn ghost" data-a="sc-cancel">Scan abbrechen</button></div>`;
    right = stage((st === 3 ? 'Vorderansicht' : 'Seitenansicht') + ' · Demo', st === 4, `<div class="line"></div><span class="pct" data-pct2>${SC.pct} %</span>`);
  } else {
    const m = SC.result;
    left = `${prog}<span class="badge warn">Demo-Scan – simulierte Körpervermessung</span><h2 style="margin:14px 0 10px">Beispiel-Körpermasse erzeugt</h2><p class="muted">Aus ${SC.height} cm und der gewählten Statur wurden ${MEASURES.length} plausible Beispielmasse erzeugt.</p>
      <div class="card pad"><table class="res-table">${SIMPLE_KEYS.map(k => `<tr><td>${esc(M_BY_KEY[k].label)}</td><td>${num1(m[k])} ${M_BY_KEY[k].unit}</td></tr>`).join('')}<tr><td class="muted">+ ${MEASURES.length - SIMPLE_KEYS.length} weitere Masse</td><td class="muted">im erweiterten Modus</td></tr></table></div>
      <div class="row" style="margin-top:18px"><button class="btn lg" data-a="sc-apply">Masse in die Regler übernehmen</button><button class="btn ghost" data-a="sc-restart">Erneut scannen</button></div>`;
    right = `<div class="scan3d">${stageHTML('st-scan', { tools: false })}</div>`;
  }
  return `<div class="wrap page-hd" style="padding-bottom:10px"><div class="crumb"><a href="#/">Start</a> / Körperscan (Demo)</div></div><div class="wrap scan"><div>${left}</div><div>${right}</div></div>`;
};
PAGES.scan.after = () => {
  const v = $('[data-cam]'); if (v && SC.stream) { v.srcObject = SC.stream; v.play && v.play().catch(() => {}); }
  if ((SC.step === 3 || SC.step === 4) && !SC.timer) SC.timer = setInterval(() => {
    SC.pct = Math.min(100, SC.pct + 4); const a = $('[data-pct]'), b = $('[data-pct2]'); if (a) a.textContent = SC.pct + ' %'; if (b) b.textContent = SC.pct + ' %';
    if (SC.pct >= 100) { stopScanTimer(); SC.pct = 0; if (SC.step === 4) SC.result = deriveScan(SC.sex, SC.height, SC.build); SC.step++; if (SC.step === 5) stopCamera(); rerender(true); }
  }, 110);
  if (SC.step === 5) { const m = SC.result, sex = SC.sex; Stage3D.mount($('#st-scan'), { source: () => ({ m, sex, look: { skin: SKIN_TONES[S.av.skin], hair: S.av.hair, hairColor: HAIR_COLORS[S.av.hairColor][1] }, items: [], zones: {} }), auto: true, resetCam: true }); }
};

/* ---- Favoriten ---- */
PAGES.favoriten = () => {
  const list = S.favs.map(id => P_BY_ID[id]).filter(Boolean);
  return `<div class="wrap page-hd"><div class="crumb"><a href="#/">Start</a> / Favoriten</div><div class="kicker">Lokal in deinem Browser gespeichert</div><h1 class="h1s">Favoriten</h1></div>
  <div class="wrap" style="padding-bottom:70px">
    <div class="row between"><h2 class="h2s">Produkte (${list.length})</h2>${list.length ? '<button class="btn ghost sm" data-a="fav-clear">Alle Produkte entfernen</button>' : ''}</div>
    ${list.length ? `<div class="grid" style="margin:16px 0 40px">${list.map(p => card(p)).join('')}</div>` : '<div class="card empty" style="margin:16px 0 40px"><p>Noch keine Produkte gemerkt. Tippe bei einem Produkt auf das Herz.</p><a class="btn" href="#/entdecken">Mode entdecken</a></div>'}
    <h2 class="h2s">Gespeicherte Kombinationen (${S.outfits.length})</h2>
    ${S.outfits.length ? `<div class="outfits">${S.outfits.map((o, i) => `<div class="card pad ofit"><div class="row between"><b>${esc(o.name)}</b><span class="xs muted">${new Date(o.date).toLocaleDateString('de-CH')}</span></div><div class="othumbs">${o.items.map(it => P_BY_ID[it.pid] ? `<div title="${esc(P_BY_ID[it.pid].title)}">${pimg(P_BY_ID[it.pid], it.color)}</div>` : '').join('')}</div><div class="small muted">${o.items.map(it => P_BY_ID[it.pid] ? esc(P_BY_ID[it.pid].title) + ' (' + esc(sizeLabel(P_BY_ID[it.pid], it.si, it.li)) + ')' : '').join(' · ')}</div><div class="row" style="margin-top:10px"><button class="btn sm" data-a="outfit-load" data-i="${i}">Erneut anprobieren</button><button class="btn sm ghost" data-a="outfit-del" data-i="${i}">Entfernen</button></div></div>`).join('')}</div>` : '<div class="card empty" style="margin-top:16px"><p>Noch keine Kombination gespeichert. In der virtuellen Anprobe «Kombination speichern» wählen.</p></div>'}
  </div>`;
};

/* ---- Datenschutz & Demo-Daten ---- */
PAGES.info = () => `<div class="wrap page-hd"><div class="crumb"><a href="#/">Start</a> / Datenschutz & Demo-Daten</div><div class="kicker">Transparenz</div><h1 class="h1s">Datenschutz und Demo-Daten</h1></div>
  <div class="wrap prose">
    <p class="note champ"><b>Schulischer Demonstrationsprototyp.</b> Alle Modehäuser, Marken, Produkte, Preise, Verfügbarkeiten und Passformbewertungen sind fiktive bzw. simulierte Beispieldaten. Es bestehen keine Partnerschaften mit realen Unternehmen.</p>
    <h2>Wo werden deine Daten gespeichert?</h2>
    <ul><li><b>Körpermasse:</b> nur im Arbeitsspeicher deines Browsers. Eine Speicherung im LocalStorage (Schlüssel <code>${K_BODY}</code>) erfolgt nur, wenn du «Körperdaten lokal speichern» aktivierst.</li>
      <li><b>Einstellungen, Favoriten, Kombinationen:</b> ohne Körperdaten im LocalStorage (<code>${K_PREFS}</code>).</li>
      <li><b>Kamera:</b> nicht nötig. Nur nach ausdrücklicher Einwilligung im Demo-Scan; Bilder werden weder gespeichert noch übertragen noch ausgewertet.</li>
      <li><b>Keine Übertragung:</b> keine Registrierung, kein Server, keine Cloud, keine Cookies, keine Analyse- oder Trackingdienste, keine externen Schriften oder Skripte.</li></ul>
    <div class="row" style="margin:6px 0 10px"><button class="btn sm" data-a="wipe">Alle lokal gespeicherten Daten löschen</button></div>
    <h2>Was ist simuliert?</h2>
    <table><tr><th>Funktion</th><th>Status im Prototyp</th></tr>
      <tr><td>3D-Avatar</td><td>Echtes, in Echtzeit verformbares 3D-Modell (WebGL, eigene Engine). <b>Stilisierte Figur</b>: kein fotorealistisches Gesicht, keine fotobasierte Haut, vereinfachte Haare und Hände.</td></tr>
      <tr><td>3D-Kleidung</td><td>Parametrische 3D-Kleidungsmodelle aus Produkt- und Grössendaten; passen sich der Körperform an. Keine physikalische Stoffsimulation.</td></tr>
      <tr><td>Passform anzeigen</td><td>Regelbasierte, simulierte Passformanalyse (Körpermass vs. Kleidungsmass + Zugabe). Keine Messung von Stoffspannung oder Druck.</td></tr>
      <tr><td>Grössenempfehlung</td><td>Regelbasiert mit Demo-Grössentabellen, unverbindlich.</td></tr>
      <tr><td>Preisvergleich</td><td>Funktioniert mit fiktiven Preisen; «Angebot ansehen» öffnet nur eine interne Demo-Shopansicht.</td></tr>
      <tr><td>Körperscan</td><td>Demonstration: Beispielmasse aus Grösse und Statur, keine Vermessung.</td></tr>
      <tr><td>QR-Code-Kopplung</td><td>Nicht umgesetzt (geplante Erweiterung).</td></tr></table>
    <h2>Körpermasse ohne 3D-Wirkung</h2><p>${MEASURES.filter(r => !r[9]).map(r => esc(r[1])).join(', ')} werden gespeichert, verändern die 3D-Form im Prototyp aber noch nicht.</p>
    <h2>Rechte und Quellen</h2><p>Alle Grafiken, 3D-Modelle, Texturen und Produktbilder werden im Code selbst erzeugt. Keine Fremdbibliotheken, keine fremden 3D-Modelle, keine Fotos. Details: <code>RECHTE_UND_QUELLEN.md</code>.</p>
  </div>`;

/* ---------- Angebot (interne Demo-Shopansicht) ---------- */
function openOffer(shopId, pid) {
  const s = shopById(shopId), p = P_BY_ID[pid], sel = getSel(p), o = p.offers.find(x => x.shop === shopId), ship = shippingFor(shopId, o.price);
  const col = o.colors.includes(sel.color) ? sel.color : o.colors[0];
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Angebot bei ${esc(s.name)}" style="--c1:${s.c1};--c2:${s.c2}">
    <div class="mhd">${shopLogo(shopId)}<div style="flex:1"><div class="xs">Interne Demo-Shopansicht · fiktives Modehaus · ${esc(s.focus)}</div></div><button class="x" data-a="modal-close" aria-label="Schliessen">×</button></div>
    <div class="mbd shopgrid"><div class="mimg">${pimg(p, col)}</div><div><div class="kicker">${esc(p.brand)} · Variante ${variantId(p, col)}</div><h3 style="font-size:1.4rem;margin:6px 0 10px">${esc(p.title)}</h3>
      <dl class="specs" style="grid-template-columns:110px 1fr"><dt>Preis</dt><dd><b>${chf(o.price)}</b></dd><dt>Versand</dt><dd>${ship === 0 ? 'Gratis' : chf(ship)}</dd><dt>Gesamt</dt><dd><b>${chf(o.price + ship)}</b></dd><dt>Farben</dt><dd>${o.colors.map(c => esc(C[c][0])).join(', ')}</dd><dt>Grössen</dt><dd>${o.sizes.map(esc).join(', ')}</dd><dt>Lieferzeit</dt><dd>${o.days} Werktage</dd></dl>
      <button class="btn" disabled style="margin-top:16px;width:100%">In den Warenkorb – in der Demo nicht verfügbar</button><p class="xs muted" style="margin-top:10px">Keine Bestellung, kein externer Link. Später würde hier eine rechtmässige Partner-Schnittstelle angebunden.</p></div></div></div>`;
  document.body.appendChild(bg); hydrate();
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); }, onKey = e => { if (e.key === 'Escape') close(); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-a=modal-close]')) close(); }); document.addEventListener('keydown', onKey);
  $('[data-a=modal-close]', bg).focus();
}

/* ---------- Präsentationsmodus: nachvollziehbarer Demo-Ablauf ---------- */
function animateMeasure(key, to, ms, done) {
  const from = S.av.m[key], t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; setMeasure(key, from + (to - from) * e, { silent: true }); onBodyChanged(); if (k < 1) requestAnimationFrame(step); else done && done(); };
  requestAnimationFrame(step);
}
const DEMO = [
  { t: 'Jeans am 3D-Avatar', d: 'Beispielavatar mit Beispielmassen geladen. Die gewählte Jeans (Grösse 38) erscheint mit Farbe, Taschen und Nähten am Avatar.', run() {} },
  { t: 'Taille vergrössern', d: 'Die Taille wird von 72 auf 79 cm vergrössert. Die 3D-Figur verändert sich sichtbar, die Passform wird neu berechnet.', run() { animateMeasure('waist', 79, 1800); } },
  { t: 'Passform anzeigen', d: 'Die Passformanalyse färbt die Jeans: Der Taillenbereich ist rot – Grösse 38 dürfte dort zu eng sein. Empfohlen wird Grösse 40.', run() { setFitView(true); setTimeout(() => { const p = P_BY_ID['SJ-001'], s = getSel(p), z = evaluateSize(p, S.av.m, s.si).zones.find(q => q.key === 'waist'); if (z) showZone(p, z); }, 300); } },
  { t: 'Grösse wechseln', d: 'Grösse 40 wird gewählt. Passform und Farbzonen werden neu berechnet – die Taille erscheint grün.', run() { const p = P_BY_ID['SJ-001']; setSel(p, { si: recommend(p, S.av.m).best.si }); onSizeChanged(p); const pop = $('#zpop'); const s = getSel(p), z = evaluateSize(p, S.av.m, s.si).zones.find(q => q.key === 'waist'); if (z) showZone(p, z); } },
  { t: 'Preise vergleichen', d: 'Dieselbe Produktvariante bei drei fiktiven Modehäusern: Versand wird addiert, der günstigste Gesamtpreis ist hervorgehoben.', run() { const el = $('#vergleich'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); } } },
  { t: '360° betrachten', d: 'Der Avatar dreht sich frei. Mit Maus oder Finger lässt er sich drehen und zoomen.', run() { setFitView(false); window.scrollTo({ top: 0, behavior: 'smooth' }); Stage3D.setAuto(true); } },
  { t: 'Modehäuser', d: 'Sechs fiktive Modehäuser mit eigenem Profil und Sortiment.', run() { location.hash = '#/modehaeuser'; } }
];
function startDemo() {
  S.fashion = 'D'; S.av = demoAvatar('D'); S.source = 'demo'; S.entered = ALL_KEYS.slice();
  S.outfit = { bottom: 'SJ-001', top: 'TS-102', shoes: 'SH-601' };
  S.sel = { 'SJ-001': { color: 'indigo', si: 2 }, 'TS-102': { color: 'weiss' }, 'SH-601': { color: 'weiss' } };
  S.fit = false; CMP.onlySize = false; CMP.sort = 'total';
  savePrefs(); autosave();
  S.tour = 0;
  if (location.hash === '#/anprobe/SJ-001') rerender(); else location.hash = '#/anprobe/SJ-001';
  Stage3D.cam.yaw = 0.25; Stage3D.cam.zoom = 1;
  toast('Demo geladen: Beispielavatar, Beispielmasse und Jeans');
}
function tourStep(i) {
  S.tour = i; renderTour();
  const st = DEMO[i];
  if (i <= 5 && location.hash !== '#/anprobe/SJ-001') { location.hash = '#/anprobe/SJ-001'; setTimeout(() => st.run(), 350); } else st.run();
}
function renderTour() {
  let el = $('#tourbar');
  if (S.tour < 0) { if (el) el.remove(); document.body.classList.remove('has-tour'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'tourbar'; el.className = 'tour'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Präsentationsmodus'); document.body.appendChild(el); }
  document.body.classList.add('has-tour');
  const st = DEMO[S.tour], nx = DEMO[S.tour + 1];
  el.innerHTML = `<div><div class="t-k">Präsentationsmodus · Schritt ${S.tour + 1}/${DEMO.length}</div><h4>${esc(st.t)}</h4><p>${esc(st.d)}</p></div>
    <div class="t-ctl">${nx ? `<button class="btn sm champ" data-a="tour-next">Weiter: ${esc(nx.t)} ▸</button>` : '<button class="btn sm champ" data-a="tour-end">Beenden</button>'}<button class="x" data-a="tour-end" aria-label="Präsentation beenden">×</button></div>
    <div class="dots">${DEMO.map((d, i) => `<button class="${i <= S.tour ? 'on' : ''}" data-a="tour-go" data-i="${i}" aria-label="Schritt ${i + 1}: ${esc(d.t)}"></button>`).join('')}</div>`;
}
function setFitView(v) {
  S.fit = v; Stage3D.setFit(v);
  $$('[data-a=fitview]').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === v));
  const lg = $('#legend'); if (lg) lg.hidden = !v;
  const pop = $('#zpop'); if (pop && !v) pop.hidden = true;
}
function onSizeChanged(p) { refresh3D(); if ($('#fitpanel')) { $('#fitpanel').innerHTML = fitPanelHTML(p); $('#sizes').innerHTML = sizesHTML(p); updateCompare(p); $$('.outfit').forEach(o => { o.outerHTML = outfitHTML(); }); hydrate(); } }

/* ---------- Kopf- und Fusszeile ---------- */
function header(route) {
  const on = r => (route === r ? 'on' : '');
  return `<div class="demobar">Demonstrationsprototyp mit fiktiven Modehäusern, Marken und Beispieldaten. <a href="#/info">Mehr erfahren</a></div>
  <header class="hdr"><div class="wrap">
    <a class="logo" href="#/" aria-label="${esc(BRAND.name)} Startseite"><img class="logo-img" src="${esc(BRAND.logo)}" alt="${esc(BRAND.name)}"><span class="logo-fb"><svg class="mk" viewBox="0 0 64 64" aria-hidden="true"><path d="M49 13.5A26 26 0 1 0 49 50.5" fill="none" stroke="#F5B800" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="17" r="6" fill="#111"/><path d="M22 26h7l3 6 3-6h7l-4 14 5 14H21l5-14z" fill="#111"/><ellipse cx="32" cy="41" rx="13" ry="3.6" fill="none" stroke="#F5B800" stroke-width="2.6"/></svg><span class="wm"><b>One</b><i>Fit</i></span></span><sup>Demo</sup></a>
    <nav class="nav" id="nav" aria-label="Hauptnavigation">
      <a href="#/" class="${on('start')}">Startseite</a><a href="#/entdecken" class="${on('entdecken')}">Mode entdecken</a><a href="#/modehaeuser" class="${on('modehaeuser') || on('modehaus')}">Modehäuser</a>
      <a href="#/avatar" class="${on('avatar')}">Mein 3D-Avatar</a><a href="#/anprobe/${S.outfit.bottom || S.outfit.dress || S.outfit.top || 'SJ-001'}" class="${on('anprobe')}">Virtuelle Anprobe</a>
      <a href="#/favoriten" class="${on('favoriten')}">Favoriten<span class="cnt" data-favcnt>${S.favs.length + S.outfits.length}</span></a>
      <a href="#/" class="nav-demo" data-a="demo">Demo starten</a>
    </nav>
    <span class="sp"></span>
    <div class="seg" role="group" aria-label="Modekategorie"><button class="${S.fashion === 'D' ? 'on' : ''}" data-a="fashion" data-g="D">Damen</button><button class="${S.fashion === 'H' ? 'on' : ''}" data-a="fashion" data-g="H">Herren</button></div>
    <button class="btn sm champ demo-btn" data-a="demo">Demo starten</button>
    <button class="menu-btn" data-a="menu" aria-label="Menü" aria-expanded="false" aria-controls="nav">☰</button>
  </div></header>`;
}
function footer() {
  return `<footer class="ft"><div class="wrap">
    <div><h4>Schulischer Demonstrationsprototyp</h4><p>Diese Anwendung wurde im Rahmen einer Schul- oder Studienarbeit entwickelt. Modehäuser, Marken, Produkte, Preise, Verfügbarkeiten und Passformbewertungen sind fiktive beziehungsweise simulierte Beispieldaten. Der Körperscan ist eine Demonstration und stellt keine tatsächliche Körpervermessung dar. Der 3D-Avatar ist eine stilisierte Figur. Es bestehen keine Partnerschaften mit realen Unternehmen.</p></div>
    <div><h4>Informationen</h4><ul><li><a href="#/info">Datenschutz & Demo-Daten</a></li><li><a href="#/scan">Körper mit Smartphone erfassen (Demo)</a></li><li><a href="RECHTE_UND_QUELLEN.md">Rechte und Quellen (Datei)</a></li><li><button class="lnk" data-a="wipe">Alle lokalen Daten löschen</button></li></ul></div>
    <div class="bottom"><span>${esc(BRAND.name)} · ${esc(BRAND.version)} · Arbeitstitel, Markenprüfung ausstehend</span><span>Offline lauffähig · keine Cookies · kein Tracking</span></div>
  </div></footer>`;
}

/* ---------- Router ---------- */
let lastRoute = '';
function parse() { const h = location.hash.replace(/^#\/?/, ''); const [r, ...rest] = h.split('/'); return { r: r || 'start', arg: decodeURIComponent(rest.join('/')) }; }
function rerender(keepScroll) {
  const { r, arg } = parse(), route = PAGES[r] ? r : 'start';
  if (route !== 'scan') { stopScanTimer(); stopCamera(); }
  PAGE_HOOK = {};
  const key = route + '/' + arg, y = window.scrollY;
  if (route === 'anprobe') { const pid = P_BY_ID[arg] ? arg : (S.outfit.bottom || 'SJ-001'); if (!Object.values(S.outfit).includes(pid)) wear(pid); fixSize(P_BY_ID[pid]); }
  $('#app').innerHTML = header(route) + `<main id="main">${PAGES[route](arg)}</main>` + footer();
  if (PAGES[route].after) PAGES[route].after(arg);
  hydrate();
  if (keepScroll || key === lastRoute) window.scrollTo(0, y); else window.scrollTo(0, 0);
  lastRoute = key; renderTour();
  document.title = `${BRAND.name} – ${{ start: 'Dein Körper. Dein Stil. Dein bester Preis.', entdecken: 'Mode entdecken', modehaeuser: 'Modehäuser', modehaus: (shopById(arg) || {}).name || 'Modehaus', avatar: 'Mein 3D-Avatar', anprobe: 'Virtuelle Anprobe', produkt: (P_BY_ID[arg] || {}).title || 'Produkt', scan: 'Demo-Körperscan', favoriten: 'Favoriten', info: 'Datenschutz & Demo-Daten' }[route]}`;
}

/* ---------- Ereignisse ---------- */
const curProduct = () => { const { r, arg } = parse(); return r === 'anprobe' ? (P_BY_ID[arg] || P_BY_ID[S.outfit.bottom] || P_BY_ID['SJ-001']) : P_BY_ID[arg]; };
const ACT = {
  fashion: b => { const g = b.dataset.g, sw = S.av.sex !== g; S.fashion = g; F.g.clear(); F.cats.clear();
    if (sw) { S.av = { ...demoAvatar(g), skin: S.av.skin }; S.outfit = {}; S.sel = {}; S.entered = []; S.source = 'demo'; autosave(); } // Damen/Herren schaltet auch die Figur um
    savePrefs(); rerender(true); if (sw) toast((g === 'D' ? 'Weibliche' : 'Männliche') + ' Figur mit Startmassen geladen'); },
  menu: b => { const n = $('#nav'); n.classList.toggle('open'); b.setAttribute('aria-expanded', n.classList.contains('open')); },
  demo: (b, e) => { if (e) e.preventDefault(); const n = $('#nav'); if (n) n.classList.remove('open'); startDemo(); },
  fav: b => { const id = b.dataset.id, i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id); savePrefs();
    $$(`[data-a=fav][data-id="${id}"]`).forEach(x => { const on = S.favs.includes(id); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    $$('[data-favcnt]').forEach(c => { c.textContent = S.favs.length + S.outfits.length; }); toast(S.favs.includes(id) ? 'Als Favorit gespeichert' : 'Aus Favoriten entfernt'); if (parse().r === 'favoriten') rerender(true); },
  'fav-clear': () => { S.favs = []; savePrefs(); rerender(true); },
  'card-color': b => { const p = P_BY_ID[b.dataset.id]; setSel(p, { color: b.dataset.c }); const art = b.closest('.pcard'); art.outerHTML = card(p); hydrate(); },
  'quick-demo': () => { S.av = demoAvatar(S.fashion); S.source = 'demo'; S.entered = []; autosave(); toast('Demo-Avatar geladen'); location.hash = '#/anprobe/' + (S.fashion === 'D' ? 'SJ-001' : 'SJ-701'); },
  'quick-manual': () => { S.mode = 'simple'; location.hash = '#/avatar'; },
  'quick-scan': () => { SC.step = 0; location.hash = '#/scan'; },
  'filters-toggle': () => { F.open = !F.open; rerender(true); },
  'filters-reset': () => { resetFilters(); rerender(true); },
  fg: b => { const v = b.dataset.v; if (!F.g.size) { F.g = new Set([S.fashion, 'U']); } F.g.has(v) ? F.g.delete(v) : F.g.add(v); if (!F.g.size) F.g.add(v); rerender(true); },
  fcolor: b => { const v = b.dataset.v; F.colors.has(v) ? F.colors.delete(v) : F.colors.add(v); b.classList.toggle('on'); b.setAttribute('aria-pressed', F.colors.has(v)); refreshGrid(); },
  fsize: b => { const v = b.dataset.v; F.sizes.has(v) ? F.sizes.delete(v) : F.sizes.add(v); b.classList.toggle('on'); refreshGrid(); },
  'pd-color': b => { setSel(P_BY_ID[b.dataset.id], { color: b.dataset.c }); rerender(true); },
  size: b => { const p = P_BY_ID[b.dataset.id]; setSel(p, { si: +b.dataset.si }); onSizeChanged(p); },
  len: b => { const p = P_BY_ID[b.dataset.id]; setSel(p, { li: +b.dataset.li }); onSizeChanged(p); },
  wear: b => { wear(b.dataset.id); toast(P_BY_ID[b.dataset.id].title + ' angezogen'); rerender(true); },
  takeoff: b => { delete S.outfit[b.dataset.slot]; autosave(); rerender(true); },
  'outfit-clear': () => { S.outfit = {}; autosave(); rerender(true); },
  'outfit-save': () => { const items = Object.values(S.outfit).map(pid => { const p = P_BY_ID[pid], s = getSel(p); return { pid, color: s.color, si: s.si, li: s.li }; }); S.outfits.push({ name: 'Kombination ' + (S.outfits.length + 1), date: new Date().toISOString(), items }); savePrefs(); $$('[data-favcnt]').forEach(c => { c.textContent = S.favs.length + S.outfits.length; }); toast('Kombination in den Favoriten gespeichert'); },
  'outfit-load': b => { const o = S.outfits[+b.dataset.i]; S.outfit = {}; o.items.forEach(it => { const p = P_BY_ID[it.pid]; if (!p) return; S.sel[p.id] = { color: it.color, si: it.si, li: it.li }; S.outfit[p.slot] = p.id; }); autosave(); location.hash = '#/anprobe/' + o.items[0].pid; },
  'outfit-del': b => { S.outfits.splice(+b.dataset.i, 1); savePrefs(); rerender(true); },
  'cmp-only': b => { CMP.onlySize = b.checked; const p = curProduct(); if (p) updateCompare(p); },
  offer: b => openOffer(b.dataset.shop, b.dataset.id),
  help: b => { const h = $('.mhelp', b.closest('.mrow')); h.hidden = !h.hidden; b.setAttribute('aria-expanded', !h.hidden); },
  'av-sex': b => { if (S.av.sex === b.dataset.sex) return; S.av = { ...demoAvatar(b.dataset.sex), skin: S.av.skin }; S.entered = []; S.source = 'demo'; autosave(); rerender(true); toast('Startmasse für die ' + (b.dataset.sex === 'D' ? 'weibliche' : 'männliche') + ' Körperform geladen'); },
  'av-shape': b => { applyShape(b.dataset.v); rerender(true); },
  'av-skin': b => { S.av.skin = +b.dataset.v; autosave(); rerender(true); },
  'av-hair': b => { S.av.hair = b.dataset.v; autosave(); rerender(true); },
  'av-haircol': b => { S.av.hairColor = +b.dataset.v; autosave(); rerender(true); },
  mode: b => { S.mode = b.dataset.v; autosave(); rerender(true); },
  estimate: b => { S.estimate = b.checked; },
  'body-model': b => { if ((S.model || 'calc') === b.dataset.v) return; S.model = b.dataset.v; Stage3D.setModel(S.model); rerender(true); toast(S.model === 'netz' ? 'Figur aus dem Körper-Netz' : 'Berechnete Figur'); },
  'load-example': () => { const keep = { skin: S.av.skin, hair: S.av.hair, hairColor: S.av.hairColor }; S.av = { ...demoAvatar(S.av.sex), ...keep }; S.source = 'demo'; S.entered = []; autosave(); onBodyChanged(); toast('Beispielwerte geladen'); },
  'reset-body': () => { S.av = demoAvatar(S.av.sex); S.entered = []; S.source = 'demo'; autosave(); rerender(true); toast('Körperdaten zurückgesetzt'); },
  persist: b => { S.persist = b.checked; savePrefs(); if (S.persist) { saveBody(true); toast('Körperdaten werden lokal gespeichert'); } else { store.del(K_BODY); S.savedAt = null; toast('Lokale Körperdaten gelöscht'); } updateSaveStatus(); },
  'save-now': () => { S.persist = true; savePrefs(); const ok = saveBody(true); const c = $('[data-a=persist]'); if (c) c.checked = true; updateSaveStatus(); toast(ok ? 'Lokal gespeichert' : 'Speichern im Browser nicht möglich'); },
  wipe: () => { store.del(K_BODY); store.del(K_PREFS); Object.assign(S, { av: demoAvatar(S.av.sex), mode: 'simple', outfit: {}, sel: {}, favs: [], outfits: [], persist: false, savedAt: null, entered: [], source: 'demo', visited: false }); stopCamera(); rerender(true); toast('Alle lokal gespeicherten Daten wurden gelöscht'); },
  'z-in': () => Stage3D.zoom(1.2), 'z-out': () => Stage3D.zoom(1 / 1.2), 'cam-reset': () => Stage3D.reset(),
  view: b => Stage3D.view(b.dataset.v), spin: () => Stage3D.setAuto(!Stage3D.cam.auto),
  fitview: b => setFitView(b.dataset.v === '1'),
  zone: b => { const p = curProduct(); if (!S.fit) setFitView(true); const s = getSel(p), z = evaluateSize(p, S.av.m, s.si, s.li).zones.find(q => q.id === +b.dataset.z); if (z) showZone(p, z); },
  'zpop-close': () => { const pop = $('#zpop'); if (pop) pop.hidden = true; Stage3D.setSel(-1); },
  'sc-sex': b => { SC.sex = b.dataset.v; rerender(true); }, 'sc-build': b => { SC.build = b.dataset.v; rerender(true); },
  'sc-consent': b => { SC.consent = b.checked; if (!SC.consent) stopCamera(); rerender(true); },
  'sc-cam': () => { if (SC.stream) { stopCamera(); rerender(true); return; } if (!SC.consent) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Kamera hier nicht verfügbar – der Demo-Scan funktioniert ohne Kamera'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(st => { SC.stream = st; if (parse().r === 'scan') rerender(true); else stopCamera(); }).catch(() => toast('Kein Kamerazugriff – der Demo-Scan läuft ohne Kamera weiter')); },
  'sc-next': () => { const h = $('[data-sc=height]'); if (h) SC.height = clamp(Math.round(+h.value || 170), 140, 210); SC.step = Math.min(5, SC.step + 1); SC.pct = 0; rerender(true); },
  'sc-back': () => { SC.step = Math.max(0, SC.step - 1); rerender(true); },
  'sc-cancel': () => { stopScanTimer(); SC.step = 0; SC.pct = 0; rerender(true); },
  'sc-restart': () => { SC.step = 0; SC.result = null; rerender(true); },
  'sc-apply': () => { const changed = S.av.sex !== SC.sex; S.av = { ...S.av, sex: SC.sex, shape: 'neutral', m: { ...SC.result } }; if (changed) S.av.hair = SC.sex === 'D' ? 'lang' : 'kurz'; S.source = 'scan'; S.entered = ALL_KEYS.slice(); autosave(); SC.step = 0; SC.result = null; toast('Demo-Masse in die Regler übernommen'); location.hash = '#/avatar'; },
  'tour-next': () => tourStep(Math.min(DEMO.length - 1, S.tour + 1)), 'tour-go': b => tourStep(+b.dataset.i), 'tour-end': () => { S.tour = -1; renderTour(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const fn = ACT[b.dataset.a]; if (!fn) return; if (b.tagName === 'A' && b.dataset.a === 'demo') e.preventDefault(); fn(b, e); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.m) { const v = parseFloat(t.value); if (isNaN(v)) return; const d = M_BY_KEY[t.dataset.m]; if (t.type === 'number' && (v < d.min || v > d.max)) return; setMeasure(t.dataset.m, v); onBodyChanged(t); return; }
  if (t.dataset.f === 'q') { F.q = t.value; refreshGrid(); return; }
  if (t.dataset.f === 'min' || t.dataset.f === 'max') { F[t.dataset.f] = +t.value || (t.dataset.f === 'max' ? 520 : 0); refreshGrid(); return; }
  if (t.dataset.sc === 'height') { const v = +t.value; if (v >= 140 && v <= 210) SC.height = Math.round(v); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.m && t.type === 'number') { const d = M_BY_KEY[t.dataset.m]; setMeasure(t.dataset.m, clamp(parseFloat(t.value) || d[S.av.sex], d.min, d.max)); t.value = S.av.m[t.dataset.m]; onBodyChanged(t); }
  const f = t.dataset.f;
  if (['cats', 'shops', 'brands', 'cuts', 'mats'].includes(f)) { t.checked ? F[f].add(t.value) : F[f].delete(t.value); refreshGrid(); }
  if (f === 'fitOnly' || f === 'avail') { F[f] = t.checked; refreshGrid(); }
  if (f === 'sort') { F.sort = t.value; refreshGrid(); }
});
window.addEventListener('hashchange', () => rerender());
window.addEventListener('beforeunload', stopCamera);
rerender();
