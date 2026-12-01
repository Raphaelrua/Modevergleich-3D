/* =====================================================================
   Preisvergleich (simulierte Daten)
   Identische Produkte = gleiche Produkt-ID UND gleiche Variante (Farbe).
   Gesamtpreis = Produktpreis + Versand gemäss Regel des Modehauses
   (Warenkorb mit einem Artikel).
   ===================================================================== */
'use strict';

const Price = (() => {
  const shopById = id => SHOPS.find(s => s.id === id);
  function rows(p, color, size) {
    return p.offers.map(o => {
      const ship = shippingFor(o.shop, o.price);
      return { o, shop: o.shop, price: o.price, ship, total: +(o.price + ship).toFixed(2), hasColor: o.colors.includes(color), hasSize: size ? o.sizes.includes(size) : true, days: o.days, variant: variantId(p, color) };
    });
  }
  function compare(p, color, size, opt = {}) {
    const all = rows(p, color, size);
    const elig = all.filter(r => r.hasColor && (!opt.onlySize || r.hasSize));
    const best = elig.reduce((a, b) => (!a || b.total < a.total ? b : a), null);
    const worst = elig.reduce((a, b) => (!a || b.total > a.total ? b : a), null);
    const key = opt.sort || 'total';
    const val = r => (key === 'price' ? r.price : key === 'ship' ? r.ship : key === 'days' ? r.days : r.total);
    all.sort((a, b) => (b.hasColor - a.hasColor) || (opt.onlySize ? b.hasSize - a.hasSize : 0) || val(a) - val(b));
    return { rows: all, best, worst, saving: best && worst ? +(worst.total - best.total).toFixed(2) : 0 };
  }
  const minPrice = p => Math.min(...p.offers.map(o => o.price));
  const minTotal = p => Math.min(...p.offers.map(o => o.price + shippingFor(o.shop, o.price)));
  function bestTotal(p, color) { const r = rows(p, color).filter(x => x.hasColor); return r.reduce((a, b) => (b.total < a.total ? b : a), r[0]); }
  function availability(p, color, size) { const r = rows(p, color, size).filter(x => x.hasColor && x.hasSize); return { n: r.length, of: p.offers.length }; }
  return { rows, compare, minPrice, minTotal, bestTotal, availability, shopById };
})();
