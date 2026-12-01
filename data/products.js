/* =====================================================================
   Demo-Daten (FIKTIV): Modehäuser, Marken, Produkte, Varianten, Angebote
   Als .js statt .json, damit die Anwendung auch per Doppelklick
   (file://) ohne Webserver lädt.
   ===================================================================== */
'use strict';

/* Plattformname – an dieser einen Stelle austauschbar */
/* Plattformname und Logo: Die Bilddatei unter BRAND.logo wird verwendet, sobald sie vorhanden ist; sonst erscheint die im Code gezeichnete Ersatzmarke. */
const BRAND = { name: 'OneFit', logo: 'assets/images/onefit-logo.png', claim: 'Dein Körper. Dein Stil. Dein bester Preis.', version: 'Prototyp 2.0 (3D-Demo)' };

/* Fiktive Modehäuser – neutrale IDs SHOP_A … SHOP_F, neutrale Namen (Modehaus A–F), austauschbar */
const SHOPS = [
  { id: 'SHOP_A', name: 'Modehaus A', focus: 'Moderne Alltagsmode', desc: 'Vielseitige Alltagsmode für Damen und Herren – unkompliziert kombinierbar.', logo: 'lg-a', c1: '#B79B78', c2: '#F6EFE5', fee: 4.90, freeFrom: 120, days: [2, 3], factor: 1.00,
    cats: ['T-Shirts', 'Pullover', 'Jeans', 'Blusen', 'Hemden', 'Kleider', 'Röcke', 'Chinos', 'Jacken', 'Schuhe'] },
  { id: 'SHOP_B', name: 'Modehaus B', focus: 'Sportliche und urbane Mode', desc: 'Urbane Streetwear, Sneaker und funktionale Jacken mit sportlichem Charakter.', logo: 'lg-b', c1: '#2F3A40', c2: '#E9EEF0', fee: 0, freeFrom: 0, days: [3, 4], factor: 1.08,
    cats: ['T-Shirts', 'Pullover', 'Jacken', 'Jeans', 'Schuhe', 'Chinos'] },
  { id: 'SHOP_C', name: 'Modehaus C', focus: 'Elegante Damen- und Herrenmode', desc: 'Feine Stoffe und klare Schnitte: Blazer, Anzüge, Kleider und elegante Begleiter.', logo: 'lg-c', c1: '#4B3542', c2: '#F3ECEF', fee: 6.90, freeFrom: 150, days: [1, 2], factor: 0.97,
    cats: ['Blazer', 'Kleider', 'Blusen', 'Anzüge', 'Hemden', 'Röcke', 'Jacken', 'Schuhe', 'Pullover', 'Jeans'] },
  { id: 'SHOP_D', name: 'Modehaus D', focus: 'Denim und Freizeitmode', desc: 'Spezialisiert auf Jeans und entspannte Freizeitmode – von Raw Denim bis Hoodie.', logo: 'lg-d', c1: '#2E4057', c2: '#E8EDF3', fee: 5.90, freeFrom: 80, days: [2, 4], factor: 0.98,
    cats: ['Jeans', 'T-Shirts', 'Hemden', 'Pullover', 'Jacken', 'Röcke', 'Chinos', 'Schuhe'] },
  { id: 'SHOP_E', name: 'Modehaus E', focus: 'Minimalistische und zeitlose Mode', desc: 'Reduzierte Designs in ruhigen Farben, gemacht für viele Saisons.', logo: 'lg-e', c1: '#7D827C', c2: '#F1F2EF', fee: 7.90, freeFrom: 200, days: [3, 5], factor: 0.95,
    cats: ['Pullover', 'T-Shirts', 'Blusen', 'Hemden', 'Kleider', 'Blazer', 'Chinos', 'Anzüge', 'Schuhe'] },
  { id: 'SHOP_F', name: 'Modehaus F', focus: 'Trendmode und moderne Basics', desc: 'Aktuelle Trends und günstige Basics – schnell wechselnde Kollektionen.', logo: 'lg-f', c1: '#B5654A', c2: '#F8ECE6', fee: 3.90, freeFrom: null, days: [2, 3], factor: 1.03,
    cats: ['T-Shirts', 'Kleider', 'Röcke', 'Jeans', 'Pullover', 'Jacken', 'Blusen', 'Schuhe'] }
];

/* Fiktive Kleidungsmarken – bewusst neutral benannt (Marke 1–9), da Fantasienamen mit realen Anbietern kollidierten */
const BRANDS = {
  'Marke 1': 'Denim', 'Marke 2': 'Basics', 'Marke 3': 'Hemden & Blusen', 'Marke 4': 'Tailoring', 'Marke 5': 'Strick',
  'Marke 6': 'Hosen', 'Marke 7': 'Kleider & Röcke', 'Marke 8': 'Jacken', 'Marke 9': 'Schuhe'
};

/* Grössentabellen (Körpermasse je Grösse, Demo-Werte) */
const SIZE_TABLES = {
  'D-alpha': { label: 'Damen XS–XXL', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], chest: [80, 84, 89, 95, 101, 107], waist: [62, 66, 71, 77, 83, 89], seat: [88, 92, 97, 103, 109, 115], shoulder: [36, 37, 38.5, 40, 41.5, 43], ref: { backLength: 40, armLength: 58, inseam: 77, height: 168 } },
  'D-num': { label: 'Damen 34–46', sizes: ['34', '36', '38', '40', '42', '44', '46'], chest: [80, 84, 88, 92, 96, 100, 106], waist: [64, 68, 72, 76, 80, 84, 90], seat: [88, 92, 96, 100, 104, 108, 114], shoulder: [36, 37, 38, 39, 40, 41, 42.5], ref: { backLength: 40, armLength: 58, inseam: 77, height: 168 } },
  'H-alpha': { label: 'Herren S–XXL', sizes: ['S', 'M', 'L', 'XL', 'XXL'], chest: [92, 98, 104, 110, 118], waist: [80, 86, 92, 99, 108], seat: [94, 99, 104, 109, 116], shoulder: [43.5, 45.5, 47.5, 49.5, 51.5], ref: { backLength: 44, armLength: 63, inseam: 82, height: 180 } },
  'H-num': { label: 'Herren 44–56', sizes: ['44', '46', '48', '50', '52', '54', '56'], chest: [88, 92, 96, 100, 104, 108, 112], waist: [76, 80, 84, 88, 92, 98, 104], seat: [92, 96, 100, 104, 108, 112, 116], shoulder: [43, 44, 45.5, 46.5, 48, 49, 50], ref: { backLength: 44, armLength: 63, inseam: 82, height: 180 } },
  'H-W': { label: 'Herren Bundweite W30–W38', sizes: ['W30', 'W31', 'W32', 'W33', 'W34', 'W36', 'W38'], chest: [92, 94, 96, 98, 100, 104, 108], waist: [77, 79.5, 82, 84.5, 87, 92, 97], seat: [94, 96, 98, 100, 102, 107, 112], shoulder: [44, 45, 45.5, 46, 47, 48, 49], ref: { backLength: 44, armLength: 63, inseam: 82, height: 180 }, lengths: [['L30', 76.5], ['L32', 81.5], ['L34', 86.5]] },
  'U-alpha': { label: 'Unisex XS–XXL', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], chest: [86, 92, 98, 104, 110, 118], waist: [72, 78, 84, 90, 97, 106], seat: [92, 96, 100, 104, 109, 116], shoulder: [41, 43, 45, 47, 49, 51], ref: { backLength: 42, armLength: 60.5, inseam: 79.5, height: 174 } },
  'D-shoe': { label: 'Damen EU 36–42', sizes: ['36', '37', '38', '39', '40', '41', '42'], foot: [22.8, 23.5, 24.1, 24.8, 25.5, 26.1, 26.8], ref: {} },
  'H-shoe': { label: 'Herren EU 40–46', sizes: ['40', '41', '42', '43', '44', '45', '46'], foot: [25.3, 26.0, 26.7, 27.3, 28.0, 28.7, 29.3], ref: {} },
  'U-shoe': { label: 'Unisex EU 36–46', sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'], foot: [22.8, 23.5, 24.1, 24.8, 25.4, 26.0, 26.7, 27.3, 28.0, 28.7, 29.3], ref: {} }
};

/* Farben: [Name, Hex, Farbfamilie, Variantenkürzel] */
const C = {
  weiss: ['Weiss', '#F2EFE9', 'Weiss', 'WHT'], ecru: ['Ecru', '#E8DFCC', 'Beige', 'ECR'], creme: ['Creme', '#ECE2CF', 'Beige', 'CRM'], sand: ['Sand', '#D3C19E', 'Beige', 'SND'],
  beige: ['Beige', '#C6B08A', 'Beige', 'BEI'], camel: ['Camel', '#B4895A', 'Braun', 'CML'], cognac: ['Cognac', '#86512F', 'Braun', 'COG'], mokka: ['Mokka', '#685142', 'Braun', 'MOK'],
  dbraun: ['Dunkelbraun', '#46322A', 'Braun', 'DBR'], schwarz: ['Schwarz', '#1F1E1E', 'Schwarz', 'BLK'], anthrazit: ['Anthrazit', '#38383B', 'Grau', 'ANT'],
  grau: ['Grau', '#8A8987', 'Grau', 'GRY'], hgrau: ['Hellgrau', '#B6B4AF', 'Grau', 'LGR'], melange: ['Grau meliert', '#A4A29E', 'Grau', 'MEL'],
  marine: ['Marine', '#252E46', 'Blau', 'MAR'], navy: ['Navy', '#232B42', 'Blau', 'NVY'], indigo: ['Dunkelblau (Indigo)', '#26324F', 'Blau', 'IND'], dblau: ['Dunkelblau', '#222C44', 'Blau', 'DBL'],
  rinse: ['Rinse', '#1C253A', 'Blau', 'RNS'], mblau: ['Mittelblau', '#4A6185', 'Blau', 'MBL'], hblau: ['Hellblau', '#89A0C0', 'Blau', 'LBL'], hblauH: ['Hellblau', '#B8CADF', 'Blau', 'SKY'],
  graublau: ['Graublau', '#9AACBA', 'Blau', 'GBL'], salbei: ['Salbei', '#99A68E', 'Grün', 'SAG'], oliv: ['Oliv', '#5A5E45', 'Grün', 'OLV'], wald: ['Waldgrün', '#3C5143', 'Grün', 'FOR'],
  flasche: ['Flaschengrün', '#2C4739', 'Grün', 'BTL'], terra: ['Terracotta', '#B06247', 'Rot', 'TER'], rose: ['Rosé', '#D4AEA4', 'Rosa', 'ROS'], rosa: ['Zartrosa', '#E4C7C1', 'Rosa', 'PNK'],
  champ: ['Champagner', '#DECBA8', 'Beige', 'CHA'], hafer: ['Hafer', '#D6CAB4', 'Beige', 'OAT'], mgrau: ['Mittelgrau', '#76777A', 'Grau', 'MGR']
};

/* Produkte. slot: top | bottom | outer | dress | suit | shoes ; g: D | H | U (Unisex) */
const PRODUCTS = [
  // ---------- Damen ----------
  { id: 'SJ-001', brand: 'Marke 1', name: 'Straight Denim 01', g: 'D', cat: 'Jeans', type: 'jeans', slot: 'bottom', sys: 'D-num', mat: '98% Baumwolle, 2% Elasthan', tex: 'denim', cut: 'Regular',
    fit: { stretch: 0.6, inseam: 78, rise: 'high', leg: 'straight' }, colors: ['indigo', 'hblau', 'schwarz'], price: 89.90, pop: 99, model3d: true,
    desc: 'Gerade geschnittene Jeans mit hoher Leibhöhe, fünf Taschen und klassischen Kontrastnähten. Leichter Stretchanteil.' },
  { id: 'WL-014', brand: 'Marke 1', name: 'Wide Leg Denim 02', g: 'D', cat: 'Jeans', type: 'jeans', slot: 'bottom', sys: 'D-num', mat: '100% Baumwolle', tex: 'denim', cut: 'Relaxed',
    fit: { stretch: 0.05, inseam: 80, rise: 'high', leg: 'wide', offset: -1.5 }, colors: ['mblau', 'ecru'], price: 109.00, pop: 88, model3d: true, desc: 'Weites Bein, hohe Taille, fester Denim ohne Stretch. Fällt eher klein aus.' },
  { id: 'MK-207', brand: 'Marke 7', name: 'Soft Midi Dress', g: 'D', cat: 'Kleider', type: 'dress', slot: 'dress', sys: 'D-alpha', mat: '100% Viskose', tex: 'satin', cut: 'Relaxed',
    fit: { stretch: 0.05, len: 118, sleeve: 14, neck: 'v', skirt: 'flare', belt: true }, colors: ['salbei', 'terra', 'marine'], price: 129.00, pop: 93, model3d: true, desc: 'Fliessendes Midikleid mit V-Ausschnitt, kurzen Ärmeln und Bindegürtel.' },
  { id: 'SK-118', brand: 'Marke 5', name: 'Rib Knit Dress', g: 'D', cat: 'Kleider', type: 'dress', slot: 'dress', sys: 'D-alpha', mat: '70% Merinowolle, 30% Polyamid', tex: 'rib', cut: 'Slim',
    fit: { stretch: 0.7, len: 100, sleeve: 59, neck: 'crew', skirt: 'straight' }, colors: ['camel', 'anthrazit', 'creme'], price: 149.00, pop: 81, model3d: true, desc: 'Figurnahes Rippstrickkleid in Knielänge mit langen Ärmeln.' },
  { id: 'BL-031', brand: 'Marke 3', name: 'Satin Blouse', g: 'D', cat: 'Blusen', type: 'blouse', slot: 'top', sys: 'D-alpha', mat: '100% Viskose (Satinbindung)', tex: 'satin', cut: 'Regular',
    fit: { stretch: 0, len: 64, sleeve: 59, neck: 'v' }, colors: ['champ', 'weiss', 'schwarz'], price: 69.90, pop: 85, model3d: true, desc: 'Fliessende Bluse mit V-Ausschnitt und dezentem Glanz.' },
  { id: 'BL-044', brand: 'Marke 3', name: 'Linen Blouse', g: 'D', cat: 'Blusen', type: 'shirt', slot: 'top', sys: 'D-alpha', mat: '100% Leinen', tex: 'linen', cut: 'Relaxed',
    fit: { stretch: 0, len: 67, sleeve: 57, neck: 'collar' }, colors: ['weiss', 'sand', 'hblauH'], price: 79.00, pop: 77, model3d: true, desc: 'Lässige Hemdbluse aus Leinen mit Knopfleiste und Kragen.' },
  { id: 'TS-102', brand: 'Marke 2', name: 'Essential Cotton Tee', g: 'D', cat: 'T-Shirts', type: 'tee', slot: 'top', sys: 'D-alpha', mat: '100% Bio-Baumwolle', tex: 'cotton', cut: 'Regular',
    fit: { stretch: 0.15, len: 62, sleeve: 18, neck: 'crew' }, colors: ['weiss', 'schwarz', 'melange', 'salbei'], price: 24.90, pop: 97, model3d: true, desc: 'Klassisches T-Shirt mit Rundhalsausschnitt aus weichem Single Jersey.' },
  { id: 'TS-115', brand: 'Marke 2', name: 'Rib Longsleeve', g: 'D', cat: 'T-Shirts', type: 'tee', slot: 'top', sys: 'D-alpha', mat: '95% Baumwolle, 5% Elasthan', tex: 'rib', cut: 'Slim',
    fit: { stretch: 0.85, len: 58, sleeve: 58, neck: 'scoop' }, colors: ['creme', 'schwarz', 'mokka'], price: 34.90, pop: 79, model3d: true, desc: 'Figurbetontes Langarmshirt in feiner Rippstruktur.' },
  { id: 'PU-210', brand: 'Marke 5', name: 'Everyday Knit', g: 'D', cat: 'Pullover', type: 'sweater', slot: 'top', sys: 'D-alpha', mat: '70% Wolle, 20% Viskose, 10% Kaschmir', tex: 'wool', cut: 'Regular',
    fit: { stretch: 0.35, len: 62, sleeve: 60, neck: 'crew' }, colors: ['hafer', 'grau', 'rose'], price: 119.00, pop: 90, model3d: true, desc: 'Weicher Feinstrickpullover mit Rundhals und gerippten Abschlüssen.' },
  { id: 'PU-233', brand: 'Marke 5', name: 'Chunky Knit', g: 'D', cat: 'Pullover', type: 'sweater', slot: 'top', sys: 'D-alpha', mat: '60% Baumwolle, 40% Wolle', tex: 'knit', cut: 'Oversize',
    fit: { stretch: 0.3, len: 64, sleeve: 58, neck: 'crew', chunky: true }, colors: ['ecru', 'wald'], price: 99.00, pop: 74, model3d: true, desc: 'Oversize-Pullover in Grobstrick mit überschnittenen Schultern.' },
  { id: 'JA-301', brand: 'Marke 8', name: 'Light Puffer', g: 'D', cat: 'Jacken', type: 'puffer', slot: 'outer', sys: 'D-alpha', mat: 'Obermaterial 100% Polyamid (recycelt), Füllung Polyester', tex: 'nylon', cut: 'Regular',
    fit: { stretch: 0, len: 66, sleeve: 61, neck: 'stand' }, colors: ['schwarz', 'oliv', 'sand'], price: 179.00, pop: 83, model3d: true, desc: 'Leichte Steppjacke mit Stehkragen und Reissverschluss.' },
  { id: 'JA-318', brand: 'Marke 4', name: 'Classic Trench', g: 'D', cat: 'Jacken', type: 'trench', slot: 'outer', sys: 'D-num', mat: '100% Baumwolle (Gabardine)', tex: 'twill', cut: 'Regular',
    fit: { stretch: 0, len: 100, sleeve: 61, neck: 'lapel', belt: true }, colors: ['beige', 'marine'], price: 229.00, pop: 80, model3d: true, desc: 'Zweireihiger Trenchcoat mit Gürtel und Reverskragen.' },
  { id: 'BZ-401', brand: 'Marke 4', name: 'Tailored Blazer', g: 'D', cat: 'Blazer', type: 'blazer', slot: 'outer', sys: 'D-num', mat: '64% Polyester, 33% Viskose, 3% Elasthan', tex: 'suiting', cut: 'Slim',
    fit: { stretch: 0.3, len: 70, sleeve: 60, neck: 'lapel' }, colors: ['schwarz', 'camel', 'hgrau'], price: 149.00, pop: 89, model3d: true, desc: 'Taillierter Einknopf-Blazer mit Reverskragen und Pattentaschen.' },
  { id: 'BZ-415', brand: 'Marke 4', name: 'Linen Blazer', g: 'D', cat: 'Blazer', type: 'blazer', slot: 'outer', sys: 'D-num', mat: '55% Leinen, 45% Baumwolle', tex: 'linen', cut: 'Relaxed',
    fit: { stretch: 0, len: 72, sleeve: 59, neck: 'lapel' }, colors: ['sand', 'weiss', 'salbei'], price: 139.00, pop: 72, model3d: true, desc: 'Locker geschnittener, ungefütterter Sommerblazer.' },
  { id: 'RK-501', brand: 'Marke 7', name: 'Pleated Midi Skirt', g: 'D', cat: 'Röcke', type: 'skirt', slot: 'bottom', sys: 'D-num', mat: '100% Polyester (recycelt)', tex: 'satin', cut: 'Relaxed',
    fit: { stretch: 0.1, len: 78, skirt: 'pleat' }, colors: ['champ', 'schwarz', 'wald'], price: 79.90, pop: 78, model3d: true, desc: 'Schwingender Plisseerock in Midilänge mit elastischem Bund.' },
  { id: 'RK-512', brand: 'Marke 1', name: 'A-Line Denim Skirt', g: 'D', cat: 'Röcke', type: 'skirt', slot: 'bottom', sys: 'D-num', mat: '100% Baumwolle', tex: 'denim', cut: 'Regular',
    fit: { stretch: 0, len: 52, skirt: 'aline', denim: true }, colors: ['indigo', 'hblau'], price: 59.90, pop: 70, model3d: true, desc: 'Knielanger Jeansrock in A-Linie mit Knopfleiste.' },
  { id: 'SH-601', brand: 'Marke 9', name: 'Clean Sneaker', g: 'D', cat: 'Schuhe', type: 'sneaker', slot: 'shoes', sys: 'D-shoe', mat: 'Obermaterial Glattleder, Sohle Gummi', tex: 'leather', cut: 'Regular',
    fit: { width: 1.0 }, colors: ['weiss', 'schwarz', 'sand'], price: 129.00, pop: 92, model3d: true, desc: 'Minimalistischer Sneaker aus Glattleder mit flacher Gummisohle.' },
  { id: 'SH-618', brand: 'Marke 9', name: 'Chelsea Boot', g: 'D', cat: 'Schuhe', type: 'boot', slot: 'shoes', sys: 'D-shoe', mat: 'Obermaterial Veloursleder, Sohle Gummi', tex: 'suede', cut: 'Regular',
    fit: { width: 0.97, offset: -0.2 }, colors: ['schwarz', 'cognac'], price: 169.00, pop: 76, model3d: true, desc: 'Chelsea Boot mit elastischen Seiteneinsätzen. Fällt eher schmal aus.' },
  // ---------- Herren ----------
  { id: 'SJ-701', brand: 'Marke 1', name: 'Slim Tapered Denim 03', g: 'H', cat: 'Jeans', type: 'jeans', slot: 'bottom', sys: 'H-W', mat: '99% Baumwolle, 1% Elasthan', tex: 'denim', cut: 'Slim',
    fit: { stretch: 0.45, inseam: 81.5, rise: 'mid', leg: 'tapered' }, colors: ['dblau', 'mgrau', 'schwarz'], price: 99.00, pop: 95, model3d: true, desc: 'Schmal zulaufende Jeans mit mittlerer Leibhöhe. Bundweite und Länge (L30/L32/L34) wählbar.' },
  { id: 'SJ-712', brand: 'Marke 1', name: 'Straight Denim 04', g: 'H', cat: 'Jeans', type: 'jeans', slot: 'bottom', sys: 'H-W', mat: '100% Baumwolle', tex: 'denim', cut: 'Regular',
    fit: { stretch: 0.05, inseam: 81.5, rise: 'mid', leg: 'straight' }, colors: ['mblau', 'rinse'], price: 89.00, pop: 90, model3d: true, desc: 'Zeitlose Five-Pocket-Jeans mit geradem Bein. Bundweite und Länge wählbar.' },
  { id: 'HM-801', brand: 'Marke 3', name: 'Oxford Shirt', g: 'H', cat: 'Hemden', type: 'shirt', slot: 'top', sys: 'H-alpha', mat: '100% Baumwolle (Oxford)', tex: 'oxford', cut: 'Regular',
    fit: { stretch: 0, len: 77, sleeve: 64, neck: 'collar' }, colors: ['hblauH', 'weiss', 'rosa'], price: 79.00, pop: 94, model3d: true, desc: 'Button-down-Hemd aus strukturiertem Oxfordgewebe mit Brusttasche.' },
  { id: 'HM-815', brand: 'Marke 3', name: 'Relaxed Linen Shirt', g: 'H', cat: 'Hemden', type: 'shirt', slot: 'top', sys: 'H-alpha', mat: '100% Leinen', tex: 'linen', cut: 'Relaxed',
    fit: { stretch: 0, len: 76, sleeve: 63, neck: 'collar' }, colors: ['weiss', 'sand', 'marine'], price: 89.00, pop: 80, model3d: true, desc: 'Luftiges Leinenhemd mit lockerer Passform.' },
  { id: 'TS-902', brand: 'Marke 2', name: 'Heavy Cotton Tee', g: 'H', cat: 'T-Shirts', type: 'tee', slot: 'top', sys: 'H-alpha', mat: '100% Baumwolle, 220 g/m²', tex: 'cotton', cut: 'Regular',
    fit: { stretch: 0.1, len: 72, sleeve: 22, neck: 'crew' }, colors: ['weiss', 'schwarz', 'navy', 'oliv'], price: 29.90, pop: 98, model3d: true, desc: 'Formstabiles T-Shirt aus schwerem Baumwolljersey.' },
  { id: 'TS-919', brand: 'Marke 2', name: 'Piqué Polo', g: 'H', cat: 'T-Shirts', type: 'polo', slot: 'top', sys: 'H-alpha', mat: '100% Baumwolle (Piqué)', tex: 'pique', cut: 'Slim',
    fit: { stretch: 0.2, len: 72, sleeve: 22, neck: 'polo' }, colors: ['marine', 'weiss', 'flasche'], price: 49.90, pop: 84, model3d: true, desc: 'Poloshirt aus Baumwollpiqué mit Zweiknopfleiste.' },
  { id: 'PU-1001', brand: 'Marke 5', name: 'Merino Crew', g: 'H', cat: 'Pullover', type: 'sweater', slot: 'top', sys: 'H-alpha', mat: '100% Merinowolle', tex: 'wool', cut: 'Slim',
    fit: { stretch: 0.3, len: 70, sleeve: 64, neck: 'crew' }, colors: ['anthrazit', 'navy', 'camel'], price: 109.00, pop: 88, model3d: true, desc: 'Feiner Merinopullover, schmal geschnitten.' },
  { id: 'JA-1101', brand: 'Marke 8', name: 'Urban Jacket', g: 'H', cat: 'Jacken', type: 'field', slot: 'outer', sys: 'H-alpha', mat: '100% Baumwolle (Canvas)', tex: 'canvas', cut: 'Regular',
    fit: { stretch: 0, len: 76, sleeve: 66, neck: 'collar' }, colors: ['oliv', 'sand', 'navy'], price: 189.00, pop: 82, model3d: true, desc: 'Robuste Feldjacke mit vier aufgesetzten Taschen.' },
  { id: 'JA-1118', brand: 'Marke 8', name: 'Puffer Jacket', g: 'H', cat: 'Jacken', type: 'puffer', slot: 'outer', sys: 'H-alpha', mat: 'Obermaterial 100% Polyamid, Füllung 100% Polyester (recycelt)', tex: 'nylon', cut: 'Regular',
    fit: { stretch: 0, len: 72, sleeve: 66, neck: 'stand' }, colors: ['schwarz', 'navy', 'oliv'], price: 219.00, pop: 85, model3d: true, desc: 'Warm wattierte Steppjacke mit Stehkragen.' },
  { id: 'CH-1201', brand: 'Marke 6', name: 'Modern Chino', g: 'H', cat: 'Chinos', type: 'chino', slot: 'bottom', sys: 'H-num', mat: '98% Baumwolle, 2% Elasthan', tex: 'twill', cut: 'Slim',
    fit: { stretch: 0.45, inseam: 82, rise: 'mid', leg: 'tapered' }, colors: ['beige', 'navy', 'oliv'], price: 79.00, pop: 87, model3d: true, desc: 'Schmale Chino aus Stretch-Twill mit schrägen Eingrifftaschen.' },
  { id: 'CH-1214', brand: 'Marke 6', name: 'Relaxed Chino', g: 'H', cat: 'Chinos', type: 'chino', slot: 'bottom', sys: 'H-num', mat: '100% Baumwolle', tex: 'twill', cut: 'Relaxed',
    fit: { stretch: 0, inseam: 78, rise: 'mid', leg: 'relaxed' }, colors: ['sand', 'grau', 'mokka'], price: 69.90, pop: 75, model3d: true, desc: 'Lockere Chino in verkürzter Länge.' },
  { id: 'AZ-1301', brand: 'Marke 4', name: 'Milano Suit', g: 'H', cat: 'Anzüge', type: 'suit', slot: 'suit', sys: 'H-num', mat: '100% Schurwolle', tex: 'suiting', cut: 'Slim',
    fit: { stretch: 0.1, len: 74, sleeve: 63, inseam: 83, neck: 'lapel', leg: 'tapered' }, colors: ['anthrazit', 'marine', 'mgrau'], price: 499.00, pop: 83, model3d: true, desc: 'Zweiteiliger Anzug (Sakko und Hose) in schmaler Passform.' },
  { id: 'AZ-1318', brand: 'Marke 4', name: 'Riviera Linen Suit', g: 'H', cat: 'Anzüge', type: 'suit', slot: 'suit', sys: 'H-num', mat: '100% Leinen', tex: 'linen', cut: 'Regular',
    fit: { stretch: 0, len: 75, sleeve: 63, inseam: 82, neck: 'lapel', leg: 'straight' }, colors: ['sand', 'graublau'], price: 449.00, pop: 71, model3d: true, desc: 'Leichter Sommeranzug aus Leinen, zweiteilig.' },
  { id: 'SH-1418', brand: 'Marke 9', name: 'Penny Loafer', g: 'H', cat: 'Schuhe', type: 'loafer', slot: 'shoes', sys: 'H-shoe', mat: 'Obermaterial Glattleder, Ledersohle', tex: 'leather', cut: 'Regular',
    fit: { width: 0.98, offset: 0.2 }, colors: ['dbraun', 'schwarz'], price: 189.00, pop: 73, model3d: true, desc: 'Loafer mit Zierriegel. Fällt eher gross aus.' },
  // ---------- Unisex ----------
  { id: 'PU-1014', brand: 'Marke 2', name: 'Loop Hoodie', g: 'U', cat: 'Pullover', type: 'hoodie', slot: 'top', sys: 'U-alpha', mat: '100% Bio-Baumwolle (French Terry)', tex: 'cotton', cut: 'Relaxed',
    fit: { stretch: 0.2, len: 70, sleeve: 62, neck: 'hood' }, colors: ['melange', 'schwarz', 'salbei'], price: 79.90, pop: 86, model3d: true, desc: 'Unisex-Kapuzenpullover mit Kängurutasche.' },
  { id: 'TS-950', brand: 'Marke 2', name: 'Oversized Tee', g: 'U', cat: 'T-Shirts', type: 'tee', slot: 'top', sys: 'U-alpha', mat: '100% Baumwolle', tex: 'cotton', cut: 'Oversize',
    fit: { stretch: 0.1, len: 70, sleeve: 24, neck: 'crew' }, colors: ['ecru', 'schwarz', 'oliv'], price: 34.90, pop: 82, model3d: true, desc: 'Unisex-T-Shirt mit überschnittenen Schultern und weitem Schnitt.' },
  { id: 'SH-1401', brand: 'Marke 9', name: 'Court Sneaker', g: 'U', cat: 'Schuhe', type: 'sneaker', slot: 'shoes', sys: 'U-shoe', mat: 'Obermaterial Glattleder, Sohle Gummi', tex: 'leather', cut: 'Regular',
    fit: { width: 1.02 }, colors: ['weiss', 'schwarz', 'grau'], price: 139.00, pop: 91, model3d: true, desc: 'Unisex-Ledersneaker mit leicht erhöhter Sohle.' }
];

const CATEGORIES = {
  D: ['Jeans', 'Kleider', 'Blusen', 'T-Shirts', 'Pullover', 'Jacken', 'Blazer', 'Röcke', 'Schuhe'],
  H: ['Jeans', 'Hemden', 'T-Shirts', 'Pullover', 'Jacken', 'Chinos', 'Anzüge', 'Schuhe']
};

/* ---------- Deterministische Angebotsgenerierung (simuliert) ---------- */
function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const FIXED_OFFERS = { // exakt das Beispiel aus dem Projektauftrag
  'SJ-001': [
    { shop: 'SHOP_A', price: 89.90, missing: ['46'], colorsMissing: [], days: 2 },
    { shop: 'SHOP_B', price: 99.00, missing: ['34'], colorsMissing: ['schwarz'], days: 3 },
    { shop: 'SHOP_C', price: 84.90, missing: ['44', '46'], colorsMissing: ['hblau'], days: 1 }
  ]
};
function buildOffers(p) {
  const sizes = SIZE_TABLES[p.sys].sizes;
  if (FIXED_OFFERS[p.id]) return FIXED_OFFERS[p.id].map(o => ({ shop: o.shop, price: o.price, sizes: sizes.filter(s => !o.missing.includes(s)), colors: p.colors.filter(c => !o.colorsMissing.includes(c)), days: o.days }));
  const rnd = seeded(p.id);
  let cand = SHOPS.filter(s => s.cats.includes(p.cat)).map(s => s.id).sort((a, b) => seeded(p.id + a)() - seeded(p.id + b)());
  if (cand.length < 3) cand = cand.concat(SHOPS.map(s => s.id).filter(id => !cand.includes(id))).slice(0, 3);
  const n = Math.min(cand.length, 3 + Math.floor(rnd() * 3));
  return cand.slice(0, n).map((sid, i) => {
    const s = SHOPS.find(x => x.id === sid);
    const raw = p.price * (s.factor + (rnd() - 0.5) * 0.1);
    let price = Math.round(raw) - 0.10;
    if (rnd() < 0.3) price = Math.round(raw);
    if (i === 0 && rnd() < 0.5) price = p.price;
    let sz = sizes.filter(() => rnd() > 0.16); if (sz.length < 3) sz = sizes.slice();
    const cols = p.colors.filter((c, ci) => ci === 0 || rnd() > 0.22);
    return { shop: sid, price: +price.toFixed(2), sizes: sz, colors: cols, days: s.days[0] + Math.floor(rnd() * (s.days[1] - s.days[0] + 1)) };
  });
}
PRODUCTS.forEach(p => { p.offers = buildOffers(p); p.title = p.brand + ' – ' + p.name; });
const P_BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
const variantId = (p, color) => p.id + '-' + C[color][3];
function shippingFor(shopId, price) {
  const s = SHOPS.find(x => x.id === shopId);
  if (s.freeFrom !== null && price >= s.freeFrom) return 0;
  return s.fee;
}
