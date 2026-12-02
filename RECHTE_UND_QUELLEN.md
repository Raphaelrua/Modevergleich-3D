# Rechte und Quellen – Prototyp «Modevergleich» 2.0 (3D)

**Datum der Überprüfung:** 10. November 2026
**Verwendungszweck:** lokaler Demonstrationsprototyp für eine Schul- oder Studienarbeit in der Schweiz
**Geprüft durch:** Entwicklung mit KI-Unterstützung (Claude, Anthropic); keine juristische Prüfung

> Dieses Dokument beschreibt die Herkunft aller Inhalte. Es ist keine Rechtsberatung. Eine hundertprozentige rechtliche Sicherheit wird ausdrücklich **nicht** behauptet. Offene Punkte sind als solche markiert.

---

## 1. Übersicht

| Bereich | Herkunft | Externe Rechte nötig? |
|---|---|---|
| Produktbilder | Zur Laufzeit aus den eigenen 3D-Kleidungsmodellen gerendert (WebGL) | Nein – Eigenentwicklung |
| 3D-Menschenmodell | Eigenes parametrisches Körpermodell im Code (`js/avatar.js`) | Nein – Eigenentwicklung |
| 3D-Kleidungsmodelle | Eigene parametrische Kleidungsmodelle im Code (`js/tryon.js`) | Nein – Eigenentwicklung |
| Stoffstrukturen, Nähte, Taschen, Knöpfe | Prozedurale Shader und im Code gezeichnete Canvas-Texturen | Nein – Eigenentwicklung |
| 3D-Renderer | Eigene WebGL2-Engine (`js/engine3d.js`) | Nein – Eigenentwicklung |
| Modehaus-Logos | Reine Schrift-Logos mit Systemschriften und CSS | Nein – Namen siehe Abschnitt 8 |
| KI-Bildgeneratoren | **Keine verwendet** | – |
| Fotos, Stockbilder, Fotos echter Personen | **Keine verwendet** | – |
| Fremde 3D-Modelle (GLB/glTF/FBX/OBJ) | **Keine verwendet** | – |
| Softwarebibliotheken (Three.js o. Ä.) | **Keine verwendet** | – |
| Schriften | Systemschriften, keine Schriftdateien | Nein |

## 2. Herkunft aller Produktbilder

- Jedes Produktbild wird im Browser aus **demselben parametrischen 3D-Kleidungsmodell** gerendert, das auch in der virtuellen Anprobe verwendet wird (`TryOn.build` → `TryOn.productImage`). Katalogbild und Anprobe stimmen daher in Farbe, Schnitt, Silhouette, Taschen, Nähten, Länge und Bundhöhe überein.
- Darstellung im «Ghost-Mannequin»-Stil (Kleidungsstück ohne sichtbaren Körper), Grösse M bzw. mittlere Grösse auf einem Referenzkörper.
- Es gibt **keine** Bilddateien im Projekt. Keine fremden Fotos dienten als Vorlage.
- Keine Markenlogos oder Schriftzüge auf den Kleidungsstücken.

## 3. Herkunft der 3D-Menschenmodelle

- **Eigenentwicklung, kein externes Modell.** Der Körper wird aus Querschnitts-Splines (Rumpf, Beine, Arme, Kopf, Hals, Füsse, Hände, Daumen) als zusammenhängende 3D-Flächen mit rund 19 000 Vertices erzeugt.
- Die Körpermasse steuern die Querschnitte direkt und kontinuierlich (parametrische Körpergeometrie anstelle von Morph Targets).
- Haare: vereinfachte 3D-Haarschale (vier Frisuren), keine Einzelsträhnen.
- **Wichtige Einschränkung:** Die Figur ist **stilisiert** und **nicht fotorealistisch** (kein modelliertes Gesicht mit Augen, keine fotobasierte Hauttextur, vereinfachte Hände und Füsse). Siehe Abschnitt 11.

### Netz-Figur: fremdes Körper-Netz (seit 1. Dezember 2026)

- **Was:** Die Standardfigur ist neu ein fertiges Menschen-Netz (14 517 Punkte, 26 756 Dreiecke) samt Augen. Über den Umschalter «Netz-Figur / Berechnet» unter der 3D-Ansicht lässt sich die frühere, selbst berechnete Figur weiterhin wählen.
- **Dateien:** `js/body-mesh-data.js` enthält die Punkte und Dreiecke aus `body_base.glb` und `eyes.glb` des Projektinhabers (aus dessen früherem Prototyp «FitScan 3D»). `js/avatar-mesh.js` ist eigener Code: Er verformt das Netz nach den Körpermassen und liefert der Kleidung die Körperquerschnitte. Die Kleidung selbst bleibt eigene, berechnete Geometrie.
- **Herkunft und Lizenz:** Laut Projektinhaber (Angabe vom 2. Dezember 2026) stammt das Netz aus MakeHuman und steht unter CC0 (gemeinfrei, keine Namensnennung nötig). Das deckt sich mit dem Kommentar im FitScan-Quelltext. **Nicht geprüft:** MakeHuman-Version, Exportweg und ein schriftlicher Lizenznachweis liegen dem Projekt nicht bei; vor einer geschäftlichen Nutzung nachtragen.
- **Folge:** Die Aussage «keine fremden 3D-Modelle» gilt nur noch für den Modus «Berechnet», für die Kleidung und für die Produktbilder.

## 4. Herkunft der 3D-Kleidungsmodelle

- **Eigenentwicklung, kein externes Modell.** Jedes der 34 Produkte hat ein parametrisches 3D-Modell, das aus Produkttyp, Schnitt, Grössentabelle und den aktuellen Körpermassen erzeugt wird (Oberteile, Ärmel, Kragen, Kapuze, Hosen mit Bund und Beinen, Röcke mit Falten, Kleider, Jacken mit Steppung, Blazer mit Revers, Schuhe mit Sohle).
- Vorgenommene Gestaltung: Detailtexturen (Nähte, Taschen, Knöpfe, Gürtelschlaufen, Steppnähte, Schnürsenkel) werden im Code auf Canvas gezeichnet; Stoffstrukturen (Denim-Köper, Strick, Rippe, Leinen, Oxford, Piqué usw.) entstehen prozedural im Shader.

## 5. Verwendete KI-Bildgeneratoren und deren Nutzungsbedingungen

- **Keine.** Es wurden keine Bilder mit KI-Bildgeneratoren erzeugt; daher waren keine Nutzungsbedingungen solcher Dienste zu prüfen.
- Hinweis: Der Programmcode und die Texte wurden mit Unterstützung eines KI-Assistenten (Claude, Anthropic) erstellt. **Offener Punkt:** Die Deklarationsregeln deiner Schule für KI-Hilfsmittel beachten.

## 6. Verwendete Softwarebibliotheken und konkrete Lizenzbedingungen

| Name | Quelle | Version | Lizenz | Erforderliche Hinweise |
|---|---|---|---|---|
| – | – | – | – | Keine externen Bibliotheken, Frameworks, CDNs oder Skripte |

- Der Auftrag nennt Three.js. Three.js (MIT-Lizenz) war in der Entwicklungsumgebung **nicht verfügbar** und durfte nicht heruntergeladen werden. Deshalb wurde ein eigener, schlanker WebGL2-Renderer geschrieben. Es sind daher keine Lizenzhinweise Dritter nötig.
- **Nur für die Entwicklung/Tests** (nicht Teil der Lieferung): Google Chrome (headless, mit Software-Rendering SwiftShader) und Playwright für Python.
- Der Ordner `licenses/` enthält entsprechend nur eine Erklärung und keine Fremdlizenzen.

## 7. Schriften

- Keine Schriftdateien, keine Webfonts. CSS nennt nur Systemschriften (z. B. `system-ui`, «Segoe UI», «Palatino Linotype», Georgia). Fehlt eine Schrift, wählt der Browser eine Ersatzschrift. Für eine spätere Hausschrift ist deren Lizenz separat zu prüfen.

## 8. Fiktive Modehäuser, Marken und Produkte

- **Modehäuser:** neutral benannt als «Modehaus A» bis «Modehaus F» (IDs `SHOP_A` bis `SHOP_F`, Namen zentral in `data/products.js`). Bis 1. Dezember 2026 hiessen sie Veylora, Kavelli, Orelune, Nivaro, Sorevia, Tavelle.
- **Kleidungsmarken:** neutral benannt als «Marke 1» bis «Marke 9». Bis 1. Dezember 2026: Veloria (1), Avenor (2), Elvane (3), Noveya (4), Solenne (5), Carvyn (6), Lurevia (7), Arvello (8), Pedora (9).
- Die früheren Fantasienamen wurden am 1. Dezember 2026 ersetzt, weil eine Websuche Überschneidungen mit realen Anbietern zeigte (siehe Stichprobe unten). Eine Recherche in Markenregistern (Swissreg/IGE, EUIPO, Zefix) wurde weiterhin **nicht** durchgeführt; sie betrifft jetzt nur noch den Plattformnamen «Modevergleich».
- **Produkte, Preise, Verfügbarkeiten:** fiktiv. Das Beispiel «Marke 1 – Straight Denim 01» (Modehaus A CHF 89.90 + 4.90, Modehaus B CHF 99.00 + gratis, Modehaus C CHF 84.90 + 6.90) entspricht dem Projektauftrag; alle weiteren Angebote werden deterministisch aus Referenzpreisen und Händlerregeln berechnet.
- Grössentabellen sind eigene Demo-Werte, nicht aus Tabellen realer Marken übernommen.

### Stichprobe Namensprüfung der früheren Namen (1. Dezember 2026)

Einfache Websuche je Name (kein Blick in Markenregister wie Swissreg, EUIPO oder Zefix, keine Rechtsberatung). Ergebnis: **Die Namen sind nicht frei.** Fast alle werden bereits von realen Anbietern verwendet, die meisten davon im Modebereich.

| Name | Rolle im Prototyp | Fund in der Websuche | Einschätzung |
|---|---|---|---|
| Veloria | Marke (Denim) | Mehrere Onlineshops für Damenmode, die auch Jeans unter «Veloria» verkaufen | **Kritisch** (gleiche Warenart) |
| Avenor | Marke (Basics) | Streetwear-Label und weitere Modeshops gleichen Namens | **Kritisch** |
| Elvane | Marke (Hemden/Blusen) | Mehrere Modelabels gleichen Namens | **Kritisch** |
| Solenne | Marke (Strick) | Damenmode-Boutique und Bekleidungsmarke gleichen Namens | **Kritisch** |
| Veylora | Modehaus | Mehrere Modeshops und ein «Atelier Veylora» | **Kritisch** |
| Kavelli | Modehaus | Activewear-Marke für Damen gleichen Namens | **Kritisch** |
| Nivaro | Modehaus | Modeshop «Nivaro Fashion» und weitere Anbieter | **Kritisch** |
| Noveya | Marke (Tailoring) | Modeanbieter «Noveya Fashion» in sozialen Medien | Auffällig |
| Lurevia | Marke (Kleider/Röcke) | Modeanbieter «Lurevia Fashion» und «Lurevia Studio» in sozialen Medien | Auffällig |
| Tavelle | Modehaus | Als Modell- bzw. Produktname in der Mode verwendet; ähnlich lautende Shops | Auffällig |
| Arvello | Marke (Jacken) | Kein gleichnamiger Treffer, aber sehr ähnliche Herrenmode-Marke «Arveilo» (verkauft Jacken) | Auffällig (Verwechslungsgefahr) |
| Carvyn | Marke (Hosen) | Kein gleichnamiger Treffer, aber ähnlich zum Modehaus «Carven» | Auffällig (Ähnlichkeit) |
| Pedora | Marke (Schuhe) | Kein gleichnamiger Treffer, aber ähnlich zu den Schuhmarken «Pedors» und «Pedro» | Auffällig (Ähnlichkeit) |
| Orelune | Modehaus | Anbieter für Duftprodukte gleichen Namens | Gering (andere Branche) |
| Sorevia | Modehaus | Anbieter für Sitzkissen gleichen Namens | Gering (andere Branche) |
| Modevergleich | Plattform | Nur als allgemeines Wort gefunden, keine gleichnamige Plattform | Unauffällig; als beschreibender Begriff kaum schützbar |

**Folgerung und Umsetzung:** Die Aussage «rein fiktive Namen» war so nicht haltbar. Modehäuser und Marken wurden deshalb am 1. Dezember 2026 im Prototyp neutralisiert («Modehaus A–F», «Marke 1–9»). Preise, Versandregeln und Produktnamen (z. B. «Straight Denim 01») sind unverändert. Die Tabelle oben dokumentiert die früheren Namen.

### Plattformname «OneFit» und Logo (seit 1. Dezember 2026)

- **Name:** Die Plattform heisst neu «OneFit» (vorher Arbeitstitel «Modevergleich»), zentral in `data/products.js` (`BRAND.name`). Technische Bezeichner (Ordnername, Repository, LocalStorage-Schlüssel `modevergleich3.*`) sind unverändert.
- **Offener Punkt – Namenskollision:** Eine Websuche vom 1. Dezember 2026 zeigt mehrere reale Anbieter mit dem Namen «OneFit» bzw. «ONEFIT», vor allem Fitness-Apps und Fitness-Abos (u. a. unter onefit.com und one.fit). Das ist eine andere Branche als Mode, aber «Fit» wird dort ebenfalls auf den Körper bezogen. Eine Prüfung in Markenregistern (Swissreg/IGE, EUIPO) wurde **nicht** durchgeführt. Für die Kursarbeit vertretbar, vor einer öffentlichen oder geschäftlichen Nutzung zwingend zu klären.
- **Logo:** Vom Projektinhaber bereitgestellt (Bilddatei, vorgesehener Ablageort `assets/images/onefit-logo.png`). **Offen:** Herkunft und Nutzungsrechte des Logos (selbst gestaltet, KI-Generator mit welchen Bedingungen, oder Agentur) sind hier noch nicht dokumentiert und vom Projektinhaber zu ergänzen.
- **Ersatzmarke:** Solange die Bilddatei fehlt, zeigt die Kopfzeile eine im Code gezeichnete, vereinfachte Nachbildung (gelber offener Ring, Figur, Schriftzug mit Systemschrift). Sie ist kein Ersatz für das Originallogo.

## 9. Erforderliche Urheber- und Quellenangaben

- Keine, da keine fremden Werke verwendet werden.

## 10. Vorgenommene Änderungen gegenüber Version 1

- 2.5D-SVG-Avatar durch echte 3D-Geometrie (WebGL2) ersetzt; Kleidung als 3D-Meshes; Produktbilder aus den 3D-Modellen gerendert.
- Neue Händlernamen gemäss Auftrag (`SHOP_A`–`SHOP_F`), fiktive Marken, Unisex-Produkte, Varianten-IDs, farbliche Passformanalyse (grün/orange/rot/blau).

## 11. Nicht erfüllte Anforderungen und fehlende Ressourcen (ehrliche Einordnung)

| Anforderung | Status | Fehlende Ressource |
|---|---|---|
| Fotorealistischer Mensch (natürliches Gesicht, Hauttextur, 3D-Haare, realistische Hände) | **Nicht erfüllt** – stilisierte Figur | Ein nachweislich geeignet lizenziertes, realistisches Basismodell mit Blend Shapes (z. B. ein eigener MakeHuman-Export – die MakeHuman-Basisinhalte stehen laut Projekt unter CC0, **vor Verwendung prüfen** – oder ein eigenes Blender-Modell), Hauttexturen und Haarmodelle |
| GLB-/glTF-Modelle mit Morph Targets | **Nicht erfüllt** – parametrische Geometrie stattdessen | Siehe oben; zusätzlich ein glTF-Loader (z. B. Three.js, MIT) |
| PBR-Materialien | Teilweise – eigene, PBR-nahe Beleuchtung (GGX), keine PBR-Texturen | Fotografierte/gescannte Stofftexturen mit Lizenz |
| Echte Kleidungsmeshes | Erfüllt als **parametrische** Meshes; keine von Hand modellierten Kleidungsmodelle, Taschen teilweise als Textur | 3D-Kleidungsmodelle (z. B. eigene Modelle aus Blender oder einem Schnittmuster-Programm) |
| Stoffsimulation | Nicht umgesetzt (laut Auftrag nicht zwingend) | – |

Diese Lücken sind in der Anwendung sichtbar gekennzeichnet («stilisierte Figur, kein fotorealistischer Mensch»).

## 12. Vor einer öffentlichen oder geschäftlichen Nutzung erneut prüfen

1. Marken-, Firmen- und Domainprüfung aller Namen (Plattform, Modehäuser, Marken).
2. Lizenz jedes später eingebundenen 3D-Modells, jeder Textur und jeder Bibliothek dokumentieren (Name, Quelle, Version, Lizenz, Pflichthinweise).
3. Echte Händlerdaten nur über vertraglich geregelte Schnittstellen; Produktbilder nur mit Bildrechten.
4. Preisangaben gemäss Preisbekanntgabeverordnung (PBV) und UWG.
5. Datenschutz (revDSG, ggf. DSGVO), insbesondere bei echten Körperscans oder Kamerabildern; Körpermasse sind sensible persönliche Daten.
6. Haftung und Erwartungsmanagement: Grössenempfehlungen sind Empfehlungen.
7. Barrierefreiheit (WCAG) vertieft prüfen.
8. Offenlegung der KI-Unterstützung gemäss Vorgaben.
