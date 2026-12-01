/* =====================================================================
   Körpermasse: Definition, Messhilfen, geometrische Unterstützung
   geo = true  -> verändert die 3D-Körpergeometrie direkt
   geo = false -> wird gespeichert, im Prototyp aber (noch) nicht
                  geometrisch abgebildet (in der Oberfläche gekennzeichnet)
   ===================================================================== */
'use strict';

/* [key, Bezeichnung, Gruppe, min, max, step, Start Damen, Start Herren, einfacher Modus, geo, Messhilfe] */
const MEASURES = [
  ['height', 'Körpergrösse', 'Allgemein', 140, 210, 1, 168, 180, true, true, 'Ohne Schuhe, aufrecht an einer Wand: vom Scheitel bis zum Boden.'],
  ['weight', 'Körpergewicht', 'Allgemein', 40, 180, 1, 62, 78, true, true, 'Im einfachen Modus verändert das Gewicht alle Umfänge, die du nicht selbst eingegeben hast (Schätzung). Selbst eingegebene Masse bleiben unverändert.'],
  ['neck', 'Halsumfang', 'Oberkörper', 28, 55, 0.5, 33, 39, false, true, 'Locker um den Hals, knapp unterhalb des Kehlkopfs.'],
  ['shoulder', 'Schulterbreite', 'Oberkörper', 30, 58, 0.5, 39, 46, false, true, 'Am Rücken von Schulterspitze zu Schulterspitze.'],
  ['chest', 'Brustumfang', 'Oberkörper', 70, 160, 0.5, 90, 100, true, true, 'Waagrecht über die stärkste Stelle der Brust, unter den Armen hindurch.'],
  ['underbust', 'Unterbrustumfang', 'Oberkörper', 60, 150, 0.5, 76, 90, false, true, 'Direkt unterhalb der Brust waagrecht um den Oberkörper.'],
  ['chestWidth', 'Brustbreite', 'Oberkörper', 25, 50, 0.5, 32, 36, false, false, 'Vorne von Achselfalte zu Achselfalte.'],
  ['backWidth', 'Rückenbreite', 'Oberkörper', 28, 55, 0.5, 34, 40, false, true, 'Am Rücken zwischen den Achselfalten.'],
  ['backLength', 'Rückenlänge', 'Oberkörper', 34, 56, 0.5, 40, 44, false, true, 'Vom vorstehenden Halswirbel bis zur Taille. Bestimmt die Taillenhöhe des Avatars.'],
  ['torsoLength', 'Oberkörperlänge', 'Oberkörper', 50, 85, 0.5, 64, 70, false, false, 'Vom Schulter-Hals-Punkt vorne bis zum Schritt.'],
  ['frontLength', 'Vordere Oberkörperlänge', 'Oberkörper', 35, 60, 0.5, 42, 45, false, false, 'Vom Schulter-Hals-Punkt vorne über die Brust bis zur Taille.'],
  ['belly', 'Bauchumfang', 'Oberkörper', 60, 170, 0.5, 84, 92, true, true, 'Auf Höhe des Bauchnabels bzw. an der stärksten Stelle des Bauches.'],
  ['waist', 'Taillenumfang', 'Oberkörper', 55, 160, 0.5, 72, 86, true, true, 'An der schmalsten Stelle des Rumpfes, meist knapp über dem Bauchnabel.'],
  ['hip', 'Hüftumfang', 'Oberkörper', 70, 170, 0.5, 94, 96, true, true, 'Waagrecht auf Höhe der Hüftknochen. Im einfachen Modus wird der Gesässumfang mitgeführt.'],
  ['armLength', 'Armlänge', 'Arme', 50, 75, 0.5, 58, 63, false, true, 'Von der Schulterspitze über den leicht gebeugten Ellbogen bis zum Handgelenk.'],
  ['upperArm', 'Oberarmumfang', 'Arme', 20, 55, 0.5, 27, 31, false, true, 'An der stärksten Stelle des Oberarms.'],
  ['forearm', 'Unterarmumfang', 'Arme', 18, 40, 0.5, 23, 27, false, true, 'An der stärksten Stelle des Unterarms.'],
  ['elbow', 'Ellenbogenumfang', 'Arme', 18, 40, 0.5, 23, 26, false, true, 'Über den Ellenbogen bei gestrecktem Arm.'],
  ['wrist', 'Handgelenkumfang', 'Arme', 12, 22, 0.5, 15, 17, false, true, 'Direkt über dem Handgelenkknochen.'],
  ['hand', 'Handumfang', 'Arme', 15, 28, 0.5, 18.5, 21.5, false, true, 'Um die Handfläche auf Höhe der Fingergrundgelenke (ohne Daumen).'],
  ['seat', 'Gesässumfang', 'Unterkörper', 75, 170, 0.5, 99, 100, false, true, 'Waagrecht über die stärkste Stelle des Gesässes.'],
  ['thigh', 'Oberschenkelumfang', 'Unterkörper', 40, 90, 0.5, 56, 56, false, true, 'An der stärksten Stelle, knapp unter dem Schritt.'],
  ['knee', 'Knieumfang', 'Unterkörper', 28, 55, 0.5, 36, 38, false, true, 'Über die Kniemitte bei gestrecktem Bein.'],
  ['calf', 'Wadenumfang', 'Unterkörper', 26, 55, 0.5, 36, 38, false, true, 'An der stärksten Stelle der Wade.'],
  ['ankle', 'Knöchelumfang', 'Unterkörper', 18, 32, 0.5, 22, 24, false, true, 'Knapp oberhalb des Knöchels.'],
  ['inseam', 'Innenbeinlänge', 'Unterkörper', 60, 100, 0.5, 77, 82, true, true, 'Vom Schritt bis zum Boden an der Beininnenseite.'],
  ['outseam', 'Aussenbeinlänge', 'Unterkörper', 85, 130, 0.5, 101, 107, false, false, 'Von der Taille an der Beinaussenseite bis zum Boden.'],
  ['crotch', 'Schrittlänge', 'Unterkörper', 50, 100, 0.5, 66, 70, false, false, 'Von der vorderen Taille durch den Schritt bis zur hinteren Taille.'],
  ['footLength', 'Fusslänge', 'Füsse', 20, 32, 0.1, 24.5, 27.0, false, true, 'Stehend auf Papier: Ferse bis längste Zehe.'],
  ['footWidth', 'Fussbreite', 'Füsse', 7, 13, 0.1, 9.3, 10.2, false, true, 'An der breitesten Stelle des Vorfusses (Ballen).'],
  ['footGirth', 'Fussumfang', 'Füsse', 18, 32, 0.5, 23, 25.5, false, false, 'Um den Fussballen an der breitesten Stelle.'],
  ['head', 'Kopfumfang', 'Zusatz', 48, 64, 0.5, 55.5, 57.5, false, true, 'Zusätzliches Mass; beeinflusst die Kopfgrösse des Avatars.']
];
const MEASURE_GROUPS = ['Allgemein', 'Oberkörper', 'Arme', 'Unterkörper', 'Füsse', 'Zusatz'];
const M_BY_KEY = Object.fromEntries(MEASURES.map(r => [r[0], { key: r[0], label: r[1], group: r[2], min: r[3], max: r[4], step: r[5], D: r[6], H: r[7], simple: r[8], geo: r[9], help: r[10], unit: r[0] === 'weight' ? 'kg' : 'cm' }]));
const defaultMeasures = sex => Object.fromEntries(MEASURES.map(r => [r[0], sex === 'D' ? r[6] : r[7]]));

/* Optionale Schätzung (nur wenn ausdrücklich aktiviert): Mass ∝ Grösse^h · Gewicht^w */
const SCALE_EXP = {
  neck: [-0.35, 0.35], shoulder: [0.8, 0.12], chest: [-0.45, 0.45], underbust: [-0.45, 0.45], chestWidth: [0.75, 0.15], backWidth: [0.75, 0.15],
  backLength: [1, 0], torsoLength: [1, 0], frontLength: [1, 0], waist: [-0.7, 0.7], belly: [-0.8, 0.8], hip: [-0.5, 0.5], seat: [-0.5, 0.5],
  armLength: [1, 0], upperArm: [-0.55, 0.55], forearm: [-0.4, 0.4], elbow: [-0.35, 0.35], wrist: [-0.22, 0.22], hand: [0.3, 0.1],
  thigh: [-0.55, 0.55], knee: [-0.35, 0.35], calf: [-0.45, 0.45], ankle: [-0.25, 0.25],
  inseam: [1, 0], outseam: [1, 0], crotch: [0.5, 0.3], footLength: [0.9, 0], footWidth: [0.6, 0.1], footGirth: [0.7, 0.1], head: [0.2, 0]
};

const BODY_SHAPES = {
  D: [
    { id: 'neutral', label: 'Ausgeglichen', f: {} },
    { id: 'sanduhr', label: 'Sanduhr', f: { chest: 1.04, waist: 0.92, hip: 1.03, seat: 1.04, belly: 0.95 } },
    { id: 'birne', label: 'Birne', f: { chest: 0.96, shoulder: 0.97, hip: 1.06, seat: 1.07, thigh: 1.07 } },
    { id: 'apfel', label: 'Apfel', f: { chest: 1.04, waist: 1.1, belly: 1.12, seat: 0.98 } },
    { id: 'rechteck', label: 'Rechteck', f: { chest: 0.98, waist: 1.07, hip: 0.97, seat: 0.96, belly: 1.03 } },
    { id: 'dreieck', label: 'Umgekehrtes Dreieck', f: { shoulder: 1.06, chest: 1.05, backWidth: 1.05, hip: 0.96, seat: 0.95 } }
  ],
  H: [
    { id: 'neutral', label: 'Ausgeglichen', f: {} },
    { id: 'athletisch', label: 'Athletisch (V-Form)', f: { shoulder: 1.06, chest: 1.06, backWidth: 1.06, waist: 0.95, belly: 0.95, upperArm: 1.08 } },
    { id: 'schlank', label: 'Schmal', f: { shoulder: 0.96, chest: 0.94, waist: 0.94, belly: 0.94, hip: 0.96, seat: 0.96, upperArm: 0.92, thigh: 0.94 } },
    { id: 'oval', label: 'Oval', f: { chest: 1.03, waist: 1.12, belly: 1.16, hip: 1.02 } },
    { id: 'trapez', label: 'Trapez', f: { shoulder: 1.03, chest: 1.02, hip: 1.04, seat: 1.04, thigh: 1.05 } }
  ]
};
const SKIN_TONES = ['#EBC8B0', '#DDB08F', '#C99370', '#A8714E', '#7E4E34', '#553423'];
const HAIR_COLORS = [['Dunkelbraun', '#3A2A20'], ['Schwarz', '#17130F'], ['Kastanie', '#6E4630'], ['Dunkelblond', '#9C7A4E'], ['Blond', '#CDAE78'], ['Grau', '#9C9893']];
const HAIR_STYLES = [['kurz', 'Kurz'], ['mittel', 'Bob'], ['lang', 'Lang'], ['dutt', 'Dutt']];
