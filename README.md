# OneFit 2.0 – 3D-Prototyp (früherer Arbeitstitel «Modevergleich»)

Schulischer Demonstrationsprototyp: Preisvergleich über sechs fiktive Modehäuser, persönlicher 3D-Avatar, virtuelle 3D-Anprobe mit farblicher Passformanalyse und regelbasierte Grössenempfehlung.

## Starten (ohne Installation, ohne Internet)

1. ZIP entpacken. Die Ordnerstruktur nicht verändern.
2. `index.html` doppelklicken. Es braucht keinen Webserver.
3. Empfohlen: aktuelles **Chrome oder Edge** (auch Firefox und Safari mit WebGL 2 möglich). Die 3D-Darstellung benötigt **WebGL 2** und eine einigermassen aktuelle Grafikkarte; ältere Geräte können langsamer sein.

Falls ein Browser lokale Dateien blockiert, alternativ einen einfachen lokalen Server im Ordner starten:
`python3 -m http.server 8000` und dann `http://localhost:8000` öffnen.

## Präsentation

- Auf **«Demo starten»** klicken (oben rechts, auf dem Smartphone im Menü ☰).
- Unten erscheint die Präsentationsleiste. Jeder Klick auf **«Weiter»** führt den nächsten Schritt aus:
  1. Jeans am 3D-Avatar
  2. Taille vergrössern (72 → 79 cm) – die Figur verformt sich
  3. Passform anzeigen – der Taillenbereich wird rot, Empfehlung Grösse 40
  4. Grösse wechseln – die Taille wird grün
  5. Preise vergleichen – günstigster Gesamtpreis hervorgehoben
  6. 360° drehen
  7. Modehäuser
- Den Avatar mit der Maus oder dem Finger drehen, mit dem Mausrad bzw. zwei Fingern zoomen.

## Projektstruktur

| Pfad | Inhalt |
|---|---|
| `index.html` | Einstieg |
| `css/style.css` | Gestaltung |
| `js/engine3d.js` | Eigener WebGL2-Renderer (Licht, Schatten, Stoffe, Picking) |
| `js/avatar.js` | Parametrisches 3D-Körpermodell und Haare |
| `js/measurements.js` | Körpermasse, Messhilfen, Kennzeichnung «nicht in 3D» |
| `js/tryon.js` | 3D-Kleidungsmodelle, Detailtexturen, Passformzonen, Produktbilder |
| `js/fit-calculator.js` | Grössenempfehlung und Passformfarben |
| `js/price-comparison.js` | Preisvergleich |
| `js/stage3d.js` | 3D-Anproberaum und Steuerung |
| `js/app.js` | Seiten, Navigation, Präsentationsmodus |
| `data/products.js` | Fiktive Modehäuser, Marken, Produkte, Grössentabellen (als `.js`, damit der Doppelklick-Start ohne Server funktioniert) |
| `assets/` | Leer: alle Modelle und Bilder werden im Code erzeugt (siehe `assets/README.md`) |
| `licenses/` | Erklärung: keine Fremdkomponenten |
| `RECHTE_UND_QUELLEN.md` | Herkunft, Lizenzen, offene Punkte |
| `TESTBERICHT.md` | Durchgeführte Tests und Ergebnisse |

## Anpassen

- Plattformname: `BRAND.name` in `data/products.js`.
- Modehäuser: `SHOPS` in `data/products.js` (IDs `SHOP_A`–`SHOP_F` bleiben).
- Produkte und Preise: `PRODUCTS` in `data/products.js`.

## Wichtige Einschränkung

Der Avatar ist ein echtes, in Echtzeit verformbares 3D-Modell, aber eine **stilisierte Figur** und **kein fotorealistischer Mensch**. Ein realistisches, lizenziertes Menschenmodell (z. B. GLB mit Blend Shapes) war in der Entwicklungsumgebung nicht verfügbar. Details und Weg zur Schliessung dieser Lücke: `RECHTE_UND_QUELLEN.md`, Abschnitt 11, und `TESTBERICHT.md`.
