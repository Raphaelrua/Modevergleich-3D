# Testbericht – Modevergleich 2.0 (3D-Prototyp)

**Datum:** 10. November 2026
**Umgebung:** Google Chrome (headless) mit Software-WebGL2 (SwiftShader), automatisiert mit Playwright; Desktop 1440 × 900 px und Smartphone 390 × 844 px (Touch). Netzwerk während aller Tests **deaktiviert** (Offline-Modus).
**Ergebnis:** **34 von 34** automatisierten Prüfungen bestanden.

> Hinweis: Die Tests liefen mit Software-Rendering. Auf echten Geräten mit Grafikkarte ist die Darstellung in der Regel flüssiger; die Bildfrequenz wurde **nicht** gemessen.

## Testfälle aus dem Auftrag

| Nr. | Test | Ergebnis | Messwert / Nachweis |
|---|---|---|---|
| 1 | Realistischer 3D-Avatar | **Teilweise** | Echtes WebGL2-Mesh mit 19 579 Vertices (Körper), Schatten, Licht, drehbar. **Nicht fotorealistisch** (stilisierte Figur) – siehe «Nicht erfüllt». |
| 2 | Avatar um 360° drehen | Bestanden | Vorne/Seite/Hinten unterscheiden sich sichtbar; Maus-Ziehen dreht um 3,3 rad; Zoom und «Kamera zurücksetzen» funktionieren. |
| 3 | Bauchumfang 85 → 110 cm | Bestanden | Bauchwölbung der Geometrie 3,1 → 9,1 cm, Bild ändert sich. Körpergrösse 190 cm vergrössert die Figur. |
| 4 | Produktgetreue Anprobe (dunkelblaue Jeans) | Bestanden | Jeans am Avatar in exakt derselben Farbe (#26324F) wie im Katalog; Produktbild und Anprobe stammen aus demselben 3D-Modell (Taschen, Nähte, Bundhöhe, Länge). |
| 5 | «Passform anzeigen» | Bestanden | Farbzonen erscheinen direkt auf der 3D-Kleidung; Legende sichtbar; Klick auf eine Zone zeigt eine Erklärung. |
| 6 | Kleidergrösse M → L | Bestanden | Passformbewertung, Farbzonen und Empfehlungstext werden neu berechnet. |
| 7 | Händlervergleich | Bestanden | «Marke 1 – Straight Denim 01» (bis 1. Dezember 2026 «Veloria») bei 3 Händlern; alle 34 Produkte haben mindestens 3 Angebote. |
| 8 | Preisberechnung | Bestanden | Modehaus A 89.90 + 4.90 = 94.80; Modehaus B 99.00 + 0 = 99.00; Modehaus C 84.90 + 6.90 = 91.80 (günstigster Gesamtpreis hervorgehoben). Versandregeln für alle 34 Produkte geprüft. |
| 9 | Damen und Herren | Bestanden | Avatar Frau/Mann umschaltbar; Modekategorie unabhängig davon (Damen + Unisex 21, Herren + Unisex 17 Produkte). |
| 10 | Demo-Scan | Bestanden | Simulierter Ablauf in 6 Schritten; Beispielmasse werden in die Regler übernommen, Avatar aktualisiert. |
| 11 | Offline-Betrieb | Bestanden | Keine einzige externe Netzwerkanfrage; keine externen URLs im Code. |
| 12 | Lizenzen | Bestanden | `RECHTE_UND_QUELLEN.md` vorhanden; keine Fremdkomponenten. |
| 13 | Benutzerfreundlichkeit | Teilweise geprüft | Alle Hauptbereiche in der Navigation erreichbar (automatisch geprüft). Eine Nutzerbefragung oder ein Usability-Test mit Personen wurde **nicht** durchgeführt. |

## Weitere geprüfte Funktionen

| Funktion | Ergebnis |
|---|---|
| Nachvollziehbarer Demo-Ablauf: Taille 72 → 79 cm → Taille rot bei Grösse 38 → Wechsel auf Grösse 40 → Taille grün | Bestanden (38: zu eng/rot; 40: passend/grün) |
| Suche (Marke) und Filter (Modehaus, Marke) | Bestanden |
| «Angebot ansehen» öffnet interne Demo-Shopansicht, keine externen Links | Bestanden |
| Favoriten: Produkte und gespeicherte Kombinationen | Bestanden |
| Alle lokalen Daten löschen | Bestanden |
| Smartphone: Start, Anprobe, Katalog, Modehäuser, Avatar ohne horizontales Überlaufen | Bestanden |
| Touch-Steuerung dreht den Avatar | Bestanden (synthetische Touch-Ereignisse) |
| Keine JavaScript-Fehler auf Desktop und Smartphone | Bestanden |

## Nicht getestet

- Echte Smartphones und Tablets, Safari und Firefox (nur Chrome-Engine getestet).
- Bildfrequenz und Ladezeit auf schwächeren Geräten.
- Optionale Kameravorschau mit echter Kamera (Fehlerfall ohne Kamera wird abgefangen; bei lokal geöffneter Datei verweigern manche Browser den Kamerazugriff).
- Echte Pinch-Geste mit zwei Fingern (Code vorhanden, nur Ein-Finger-Drehen automatisiert getestet).
- Bildschirmleser und vollständige Barrierefreiheitsprüfung (Grundlagen: Beschriftungen, Tastatur-Drehen mit Pfeiltasten im 3D-Bereich).

## Nicht erfüllte Anforderungen

| Anforderung | Stand |
|---|---|
| Fotorealistischer digitaler Mensch (natürliches Gesicht, Hauttextur, 3D-Haare, realistische Hände und Füsse) | **Nicht erfüllt.** Der Avatar ist echtes, verformbares 3D, aber stilisiert (ohne Augen und Gesichtsdetails, Haare als Haarschale, vereinfachte Hände). In der Anwendung gekennzeichnet. |
| GLB/glTF-Menschen- und Kleidungsmodelle mit Morph Targets, Three.js | **Nicht umgesetzt.** Three.js und lizenzierte Modelle waren nicht verfügbar und durften nicht heruntergeladen werden. Ersatz: eigene WebGL2-Engine mit parametrischer Geometrie (kontinuierliche Verformung). |
| PBR-Texturen für Stoffe | Teilweise: PBR-nahe Beleuchtung mit prozeduralen Stoffstrukturen, aber keine fotografierten Texturen. |

**Fehlende Ressource:** ein nachweislich geeignet lizenziertes, realistisches Menschenmodell mit Blend Shapes (z. B. selbst aus MakeHuman exportiert oder selbst in Blender modelliert) samt Haut- und Haartexturen sowie optional Three.js (MIT-Lizenz). Mit diesen Ressourcen kann der parametrische Körper durch das realistische Modell ersetzt werden; Passformlogik, Kleidungsparameter, Preisvergleich und Oberfläche bleiben bestehen.

## Nachtrag vom 1. Dezember 2026 – überarbeitete Optik

Geändert wurden `js/avatar.js` und `js/tryon.js`:

- **Becken und Oberschenkelansatz:** Der Rumpf ragt an Hüfte und Gesäss nicht mehr als Wulst über die Beine; die Gesässrundung läuft weich in den Oberschenkel aus.
- **Hosen:** Die Mehrweite wird gleichmässig um die Körperform verteilt statt als Ellipse. Das Beckenteil geht bündig in die Hosenbeine über.
- **Bauch:** Ein grosser Bauch wölbt sich stärker nach vorne statt rundum; die Bauchlinie liegt etwas tiefer.
- **Hände:** Handfläche mit vier einzelnen Fingern und Daumen statt «Fäustling».
- **Gesicht:** Deutlichere Nase, Brauenbogen, Augenhöhlen mit geschlossenen Lidern, Lippen, Kinn; Augenbrauen in der Haarfarbe. Weiterhin stilisiert, keine offenen Augen.
- **Basis-Unterwäsche:** Eng anliegende Shorts und ein Bandeau, das nur den Rumpf umschliesst (vorher wie ein kurzes Röckchen bzw. über die Oberarme gespannt).

**Wie geprüft:** nur von Hand im Browser (Chrome-Engine, Desktop 1440 × 900 px): Körper Frau/Mann von vorne, seitlich und hinten, Bauchumfang 112 bzw. 115 cm, sieben Outfits (Jeans, Chino, Anzug, T-Shirt, Hemd, Strick, Schuhe), Seite «Virtuelle Anprobe» mit «Passform anzeigen». Keine JavaScript-Fehler.

**Nicht erneut ausgeführt:** die 34 automatisierten Playwright-Prüfungen und die Smartphone-Ansicht. Die Messwerte oben stammen vom 10. November 2026. Neu gemessen: Körper-Mesh 27 026 Vertices (vorher 19 579); Bauchwölbung bei 85 → 110 cm Bauchumfang 3,0 → 9,2 cm (vorher 3,1 → 9,1 cm).

**Weiterhin sichtbar:** Weite Hosenbeine (Wide Leg) verschmelzen von vorne zu einer Fläche. Bei sehr grossem Bauch und kleiner Hüfte entsteht eine deutliche Unterkante. Lange Haare schneiden am Rücken durch Oberteile.

## Nachtrag 2 vom 1. Dezember 2026 – Körperform, Regler, Viewer

- **Becken und Gesäss:** Das Becken wird neu aus einem Seitenprofil aufgebaut (Vorder- und Rückenlinie vorgegeben, Breite aus dem Umfang berechnet). Das Gesäss ist runder und läuft in den Oberschenkel aus, statt als Kante abzustehen. Der Unterbauch wölbt sich nur noch deutlich vor, wenn der Bauchumfang über den Hüftumfang hinausgeht.
- **Oberteile, Jacken, Kleider:** Die Mehrweite wird gleichmässig um die Körperform verteilt (wie zuvor schon bei Hosen). Der «Schnabel» am Gesäss unter Pullovern ist damit weg.
- **Regler im einfachen Modus:** Körpergrösse und Körpergewicht führen alle nicht selbst eingegebenen Masse mit (Schätzung). Brust, Bauch, Hüfte und Innenbeinlänge führen benachbarte Masse anteilig mit (z. B. Hüfte → Gesäss, Oberschenkel, Knie, Wade). Das Gewicht ist nicht mehr als «nicht in 3D» markiert.
- **Viewer:** Unter der 3D-Ansicht gibt es einen Umschalter «Weiblich / Männlich».

**Wie geprüft:** von Hand im Browser (Chrome-Engine, Desktop): Körper Frau/Mann von der Seite, von hinten und schräg; Pullover mit Jeans, Hemd mit Chino, Kleid; Gewicht 62 → 85 kg verändert Brust, Taille, Bauch, Hüfte, Gesäss, Oberschenkel und Oberarm; Umschalter im Viewer wechselt auf den männlichen Avatar. **Nicht erneut ausgeführt:** die 34 automatisierten Prüfungen und die Smartphone-Ansicht. Die Rechnung des Demo-Ablaufs wurde nachgeprüft (Taille 79 cm: Grösse 38 zu eng, Grösse 40 passend, Empfehlung 40); der geführte Präsentationsmodus selbst wurde nicht erneut durchgeklickt.

**Weiterhin sichtbar:** Am Übergang von Rumpf zu Beinen bleibt eine feine Linie (zwei getrennte Flächen).

## Nachtrag 3 vom 1. Dezember 2026 – Netz-Figur mit Kleidung

- **Figur:** Standard ist neu die «Netz-Figur»: ein fertiges Körper-Netz mit Gesicht, Augen, Fingern und Zehen, das nach den Reglern verformt wird. Unter der 3D-Ansicht lässt sich auf «Berechnet» zurückschalten.
- **Kleidung:** Hosen, Röcke, Oberteile, Kleider, Jacken, Ärmel, Kragen und Schuhe werden um das Netz gebaut (Querschnitte direkt aus dem verformten Netz). Unter Schuhen wird der Fuss des Netzes weggelassen. Passformfarben funktionieren.
- **Von Hand geprüft (Desktop, Chrome-Engine):** Frau und Mann von vorne, seitlich, hinten und schräg; Pullover + Jeans + Sneaker, Hemd + Chino + Loafer, Kleid + Stiefel, Anzug, Steppjacke + T-Shirt + Faltenrock, Hoodie + Jeans bei kräftiger Figur; «Passform anzeigen» (Taille 79 cm, Jeans Grösse 38: Taille rot, Empfehlung 40). Keine JavaScript-Fehler. Neuaufbau je Ansicht rund 0,1–0,2 s auf dem Testrechner.
- **Bekannte Schwächen:** Oberteile und Jacken wirken an den Schultern breit und im Rumpf bauchig; unter dem Sakko blitzt an der Schulter stellenweise das Hemd durch; die männliche Figur hat eine eher feminine Hüfte, weil es ein Netz für beide Geschlechter ist; Taillenhöhe und Rückenlänge wirken nicht auf das Netz; lange Haare schneiden am Rücken durch Oberteile; Produktbilder im Katalog entstehen weiterhin mit der berechneten Figur.
- **Nicht geprüft:** alle 34 Produkte einzeln, Smartphone, die 34 automatisierten Tests, der geführte Präsentationsmodus, Geschwindigkeit auf schwachen Geräten.

## Nachtrag 4 vom 2. Dezember 2026 – Haare und Männerfigur

- **Haare:** Statt einer glatten Haube bestehen die Frisuren aus drei Lagen mit einzelnen Strähnen. Die Spitzen und der Haaransatz laufen unregelmässig aus, der Glanz liegt als Band quer zur Faser, der Oberkopf ist gerundet, längere Frisuren haben einen Mittelscheitel. Lange Haare liegen hinten über der Kleidung statt hindurchzuschneiden. Kurzhaar und Dutt reichen tiefer an Ohr und Nacken.
- **Männerfigur (Netz):** schmaleres und flacheres Becken, breiterer Brustkorb, flache Brust, breitere Schultern möglich, kräftigerer Kiefer.
- **Von Hand geprüft (Desktop):** alle vier Frisuren aus der Nähe an der weiblichen Figur, Kurzhaar und Bob an der männlichen Figur, in zwei Haarfarben; Männerfigur von vorne, seitlich, hinten.
- **Bekannte Schwächen:** Die Haare sind weiterhin Flächen mit gezeichneten Strähnen, keine einzelnen Haare; aus der Nähe wirken Spitzen und Glanzband stufig; bei Kurzhaar bleibt die Seite über dem Ohr wie rasiert; die Augen der Netz-Figur wirken dunkel.
- **Nicht geprüft:** Haare zusammen mit jedem Kleidungsstück, die berechnete Figur mit den neuen Haaren aus der Nähe, Smartphone.

## Nachtrag 5 vom 6. Dezember 2026 – Gesicht, Haare, Auswahl Damen/Herren

- **Auswahl Damen/Herren (Kopfzeile):** schaltet jetzt auch die Figur um (weiblich/männlich, mit Startmassen). Dabei werden Outfit und eigene Masse zurückgesetzt. Eine gemerkte Auswahl gilt auch nach dem Neuladen für die Demo-Figur.
- **Augen (Netz-Figur):** Lederhaut, Iris mit Fasern und dunklem Rand, Pupille und Glanzpunkt statt dunkler Flecken; Augapfel füllt die Lidöffnung besser aus.
- **Gesicht (Netz-Figur):** Augenbrauen in Haarfarbe (männlich kräftiger und gerader), Wimpernlinie, Lidfalte, Lippenfarbe, leichtes Wangenrot. Alles gezeichnet, keine eigene Geometrie.
- **Haare:** ungleich breite, spitz auslaufende Strähnen statt Treppenkante; Glanz folgt der Kopfform statt einzelnen Dreiecken. Kurzhaar mit Schläfe, Koteletten, freiem Ohr und Nacken; Dutt straff nach hinten.
- **Von Hand geprüft (Desktop):** Gesicht weiblich und männlich von vorne und schräg, zwei Hauttöne, drei Haarfarben; alle vier Frisuren; Umschalten Damen/Herren auf der Startseite; Anprobe mit Pullover; berechnete Figur weiterhin lauffähig.
- **Bekannte Schwächen:** Brauen sind bei blondem Haar auf heller Haut kaum sichtbar; Augenfarbe ist fest (braun); beim Dutt laufen die Strähnen nach unten statt nach hinten; lange Haare enden an der Schulter stufig; keine Wimpern als einzelne Haare.
- **Nicht geprüft:** Smartphone, die 34 automatisierten Tests, alle Produkte, sehr dunkler und sehr heller Hautton aus der Nähe.

## Nachtrag 6 vom 6. Dezember 2026 – Wölbung an der Männerbrust

- **Befund:** Die männliche Figur zeigte mit Jacke von der Seite eine Wölbung wie eine Brust oder ein Bauch.
- **Ursache 1 (Körper):** Das Netz ist weiblich gebaut; beim Mann stand der Rippenbogen weiter vor als die Brust. Jetzt ist der Oberbauch flacher und etwas breiter, die Brust flacher und höher.
- **Ursache 2 (Kleidung):** Die Mehrweite des Oberteils wurde rundum gleich verteilt und blähte sich vorne auf. Jetzt hängt der Stoff vorne und hinten ab der Brust lotrecht; die Mittelachse bleibt ab der Brust stehen.
- **Von Hand geprüft (Desktop):** Mann von der Seite ohne Kleidung, mit T-Shirt, mit Jacke über T-Shirt; Frau mit Pullover von der Seite und schräg.
- **Nicht geprüft:** Kleider (dort gilt die Änderung nicht), die übrigen Oberteile, kräftige Figuren mit grossem Bauchumfang, die berechnete Figur (dort unverändert).

## Nachtrag 7 vom 6. Dezember 2026 – Kritische Kontrolle von Proportionen und Passform

**Körper (Netz-Figur), am Modell nachgemessen, Startmasse:**

| Mass | Mann Soll | Mann vorher | Mann jetzt | Frau Soll | Frau vorher | Frau jetzt |
|---|---|---|---|---|---|---|
| Breite über die Oberarme | ca. 50 (Schulterbreite 46 + 4) | 57,2 | 50,3 | ca. 43 (39 + 4) | 47,5 | 43,3 |
| Körpergrösse in Kopfhöhen | ca. 7,5–8 | 8,4 | 7,9 | ca. 7,5–8 | 8,1 | 7,9 |
| Brustumfang | 100 | 99 | 100 | 90 | 90 | 90 |
| Taillenumfang | 86 | 85,7 | 85,6 | 72 | 72,7 | 72,7 |
| Bauchumfang | 92 | 94,4 | 93,9 | 84 | 92,1 | 89,4 |
| Hüftumfang | 96 | 94,1 | 95,3 | 94 | 98,3 | 96,8 |
| Gesässumfang | 100 | 98,1 | 98,1 | 99 | 103 | 103 |

- **Korrigiert:** Schultern schmaler, Kopf höher (vorher zu klein für den Körper), Bauch und Hüfte der Frau näher am Sollmass.
- **Weiterhin abweichend:** Bauch der Frau rund 5 cm, Hüfte 3 cm und Gesäss 4 cm über dem eingegebenen Mass. Die schmalste Stelle des Netzes liegt rund 8 cm höher als die Taillenhöhe, mit der die Kleidung rechnet.

**Kleidung:**

- **Fehler behoben:** Ein Codeblock war am 6. Dezember versehentlich auch in den Rock-Code geraten; Röcke liessen sich mit der Netz-Figur nicht mehr anprobieren (Stand online bis zu diesem Nachtrag).
- **Kragen entfernt:** Jacken, Mäntel und Sakkos haben keinen Kragen mehr; Hemd und Polo ein schmales Halsbündchen.
- **Fall des Stoffs:** Oberteile fallen ab der Brust lotrecht (Umriss auf Brusthöhe als Grenze), seitlich liegt der Stoff zwischen Körper und Arm, die Schulterkappe ist nicht mehr breiter als der Ärmel. Unterhalb des Schritts (Mantel) fällt der Stoff frei über die Hosenbeine.
- **Weitere Korrekturen:** Faltenrock ohne Querringe; Hemd unter Sakko und Blazer eingesteckt; Hosenbund und Gesässtaschen drücken nicht mehr durch das Hemd.
- **Von Hand geprüft (Desktop, je vorne, schräg, seitlich, hinten):** Mann: T-Shirt+Jeans, Jacke, 2 Hemden+Chino, Anzug, Hoodie, Pullover, Polo+Steppjacke. Frau: Bluse+Faltenrock, T-Shirt+Jeansrock+Blazer, 2 Kleider, 2 Pullover, Mantel, Steppjacke. Dazu ein kräftiger Mann und eine kurvige Frau.
- **Bekannte Schwächen:** Oberteile wirken bei eng anliegenden Armen weiterhin kräftig, weil Ärmel und Rumpf verschmelzen; Schultern von Sakko und Jacke sind kantig; die Kapuze ist eine starre Fläche; beim kräftigen Mann verschwinden die Hände teils im Jackensaum; bei der kurvigen Frau blitzt unter dem Pullover ein dunkler Streifen.
- **Nicht geprüft:** Smartphone, die 34 automatisierten Tests, die berechnete Figur (dort gelten die Änderungen am Stoff-Fall nicht), Passform-Farben nach den Änderungen.

## Nutzertests mit Personen

**Stand: noch nicht durchgeführt.** Ablauf, Aufgaben und Fragebogen stehen in `NUTZERTEST_LEITFADEN.md`. Ergebnisse hier eintragen:

| Nr. | Datum | Person (anonym) | Gerät / Browser | Aufgaben gelöst (von 6) | SUS-Wert (0–100) | Wichtigste Beobachtung |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |

**Zusammenfassung:** (nach den Tests ausfüllen: häufigste Probleme, Durchschnitt SUS, abgeleitete Änderungen)
