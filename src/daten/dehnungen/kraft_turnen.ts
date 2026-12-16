// Turnübungen aus dem Ganzjahresplan mit der Dehnfigur: Handstand im Winkel und frei, Front-Lever-Stufen, Klimmzüge
// mit Brust zur Stange und im False Grip, Stütz und Dips an Ringen oder am Schlingentrainer und die Stufen zum
// Muscle-up. Ringe und Schlingentrainer hängen an zwei Gurten (Band zum Anker über den Händen).

import type { Dehnung, Haltung, Hilfsmittel, Winkel } from "../../logik/dehnbewegung"
import { B, H, HUND, STAND, folge, halte, mit, wdh } from "./basis"
import { FAUST, HAMMER, OBERGRIFF } from "./kraftbasis"
import { STANGE, hang } from "./kraft_rumpf"
import { type Ziele } from "./ziele"

// ---------------------------------------------------------------- Stange des Wand-Racks (wie kraft_rumpf.hang)
const HAND_STANGE_Y = 2.09
const GRIFF_X = 0.21
/** Becken bis Schultergelenk bei erhobenen Armen (gemessen) */
const SCHULTER_RUMPF = 0.402
const haendeAn = (y: number, x = GRIFF_X, z = 0): Ziele => ({ hand_l: { pos: [x, y, z] }, hand_r: { pos: [-x, y, z] } })
/**
 * Körper mit den Händen an Stange, Ringen oder Griffen: Schultergelenke bei (sy, sz), Rumpf um kipp geneigt (negativ:
 * nach hinten), die Arme rechnet die Figur zu den Händen.
 */
const anGriff = (handY: number, sy: number, sz: number, kipp: number, w: Winkel, x = GRIFF_X): Haltung => {
  const r = (kipp * Math.PI) / 180
  return H({ ...B("huefte", [6, 4, 0]), ...B("knie", [10]), ...B("fuss", [-20, 0]), ...B("schulter", [30, 30, 0]), ...B("ellbogen", [120, OBERGRIFF]), ...FAUST, hals: [-8, 0, 0], ...w }, [kipp, 0, 0], {
    pos: [0, sy - SCHULTER_RUMPF * Math.cos(r), sz - SCHULTER_RUMPF * Math.sin(r)],
    boden: false,
    ziele: haendeAn(handY, x),
  })
}
const RUHIG: Winkel = { ...B("knie", [30]), ...B("fuss", [-30, 0]) }

// Front Lever: aus dem Hang mit gestreckten Armen nach hinten kippen, bis der Rücken waagerecht unter der Stange liegt
/** Advanced Tuck: Rücken flach, Hüfte offen (etwa rechter Winkel), Knie gebeugt */
const ADV_TUCK: Winkel = { ...B("huefte", [95, 6, 0]), ...B("knie", [115]), ...B("fuss", [-30, 0]) }
/** Ein Bein gestreckt in Verlängerung des Rumpfs, das andere im Advanced Tuck */
const EIN_BEIN: Winkel = { huefte_l: [95, 6, 0], knie_l: [115], fuss_l: [-30, 0], huefte_r: [4, 4, 0], knie_r: [2], fuss_r: [-30, 0] }

// Brust zur Stange: Schultern über der Stange, Oberkörper leicht zurückgelehnt
const BRUST_OBEN = anGriff(HAND_STANGE_Y, HAND_STANGE_Y + 0.05, -0.12, -18, { ...RUHIG, ...B("schulter", [-30, 30, 0]), ...B("ellbogen", [120, OBERGRIFF]), hals: [-4, 0, 0] })
/** Kinn über der Stange (Klimmzug oben) */
const KINN_OBEN = anGriff(HAND_STANGE_Y, HAND_STANGE_Y - 0.06, -0.06, -6, { ...RUHIG, ...B("schulter", [20, 32, 0]), ...B("ellbogen", [130, OBERGRIFF]), hals: [-12, 0, 0] })
/** False Grip: Handwurzel oben auf dem Griff, Handgelenk gebeugt */
const FALSE_GRIP: Winkel = B("hand", [-30, 0])

// ---------------------------------------------------------------- Ringe oder Schlingentrainer an zwei Gurten
/** Gurte von den Händen senkrecht zum Anker (Decke, Balken) */
const gurte = (ankerY: number, x = 0.24): Hilfsmittel[] => [
  { art: "bandanker", von: "hand_l", anker: [x, ankerY, 0] },
  { art: "bandanker", von: "hand_r", anker: [-x, ankerY, 0] },
]
const RING_X = 0.21
/** Ringe tief: etwa auf Hüft- bis Brusthöhe (niedrige Decke) */
const RING_TIEF = 1.1
/** Für Klimmzüge unter niedriger Decke: Griffe so hoch, dass oben der Kopf unter 2,20 m bleibt */
const RING_HOCH_TIEF = 1.72
/** Stütz: Arme gestreckt, Ringe an der Hüfte, Knie gebeugt, damit die Füße frei sind */
const stuetz = (handY: number, w: Winkel = {}, kipp = 8): Haltung =>
  H({ ...B("huefte", [10, 4, 0]), ...B("knie", [80]), ...B("fuss", [-25, 0]), ...B("schulter", [-6, 10, 0]), ...B("ellbogen", [4, HAMMER]), ...FAUST, ...w }, [kipp, 0, 0], {
    pos: [0, handY + 0.12, -0.02],
    boden: false,
    ziele: haendeAn(handY, RING_X),
  })
/** Dip unten: Schultern etwa 25 cm tiefer und etwas vor den Händen, Ellbogen hinten */
const dipUnten = (handY: number): Haltung =>
  H({ ...B("huefte", [24, 4, 0]), ...B("knie", [80]), ...B("fuss", [-25, 0]), ...B("schulter", [-55, 14, 0]), ...B("ellbogen", [95, HAMMER]), ...FAUST, hals: [-10, 0, 0] }, [22, 0, 0], {
    pos: [0, handY - 0.08, 0.05],
    boden: false,
    ziele: haendeAn(handY, RING_X),
  })
/** Stehen zwischen den Griffen, Hände auf Hüfthöhe */
const zwischenGriffen = (handY: number): Haltung =>
  H({ ...B("huefte", [4, 4, 0]), ...B("knie", [8]), ...B("fuss", [0, 0]), ...B("schulter", [-6, 12, 0]), ...B("ellbogen", [30, HAMMER]), ...FAUST }, [0, 0, 0], { ziele: haendeAn(handY, RING_X) })

// ---------------------------------------------------------------- Muscle-up
// Tiefe Ringe (Decke niedrig): unter den Ringen sitzen, die Füße helfen. Hohe Ringe: aus dem freien Hang.
const MU_SITZ: Winkel = { ...B("huefte", [110, 6, 0]), ...B("knie", [120]), ...B("fuss", [10, 0]) }
const MU_HANG: Winkel = { ...B("huefte", [10, 4, 0]), ...B("knie", [20]), ...B("fuss", [-30, 0]) }
/** Füße flach am Boden vor dem Körper (tiefe Ringe) */
const fuesseAm = (z: number): Ziele => ({ fuss_l: { pos: [0.12, 0.09, z] }, fuss_r: { pos: [-0.12, 0.09, z] } })
/** Unten: Arme gestreckt nach oben, False Grip; tief: unter den Ringen sitzen, Füße am Boden */
const muUnten = (handY: number, tief: boolean): Haltung =>
  H({ ...(tief ? MU_SITZ : MU_HANG), ...B("schulter", [165, 12, 0]), ...B("ellbogen", [4, HAMMER]), ...FAUST, ...FALSE_GRIP }, [tief ? -20 : 0, 0, 0], {
    pos: tief ? [0, 0.3, -0.12] : [0, handY - 0.91, -0.02],
    boden: false,
    ziele: { ...haendeAn(handY, RING_X), ...(tief ? fuesseAm(0.32) : {}) },
  })
/** Gezogen: Ringe an der Brust, Ellbogen hinten unten */
const muBrust = (handY: number, tief: boolean): Haltung =>
  H({ ...(tief ? { ...B("huefte", [95, 6, 0]), ...B("knie", [110]), ...B("fuss", [20, 0]) } : { ...MU_HANG, ...B("huefte", [30, 4, 0]) }), ...B("schulter", [-30, 15, 0]), ...B("ellbogen", [130, HAMMER]), ...FAUST, ...FALSE_GRIP }, [-10, 0, 0], {
    pos: [0, handY - 0.48, -0.12],
    boden: false,
    ziele: { ...haendeAn(handY, RING_X), ...(tief ? fuesseAm(0.22) : {}) },
  })
/** Übergang: Brust über die Ringe nach vorn, Ellbogen zeigen nach hinten oben */
const muUebergang = (handY: number, tief: boolean): Haltung =>
  H({ ...(tief ? { ...B("huefte", [70, 6, 0]), ...B("knie", [80]), ...B("fuss", [10, 0]) } : { ...B("huefte", [40, 4, 0]), ...B("knie", [30]), ...B("fuss", [-30, 0]) }), ...B("schulter", [-60, 16, 0]), ...B("ellbogen", [120, HAMMER]), ...FAUST, hals: [-20, 0, 0] }, [35, 0, 0], {
    pos: [0, handY - 0.18, -0.18],
    boden: false,
    ziele: { ...haendeAn(handY, RING_X), ...(tief ? fuesseAm(-0.05) : {}) },
  })
const muscleUp = (handY: number, tief: boolean, ankerY: number): Dehnung =>
  folge(
    "schraeg",
    [
      [muUnten(handY, tief), 1.2, tief ? "Unter den Ringen sitzen, False Grip" : "Im False Grip hängen, Schultern aktiv"],
      [muBrust(handY, tief), 1.2, tief ? "Ringe zur Brust ziehen, Füße helfen" : "Explosiv ziehen, Ringe zur Brust"],
      [muUebergang(handY, tief), 1.2, "Brust über die Ringe nach vorn drehen"],
      [stuetz(handY), 1.2, "In den Stütz drücken"],
      [muUnten(handY, tief), 1.8, "Kontrolliert zurück nach unten"],
    ],
    { hilfsmittel: gurte(ankerY) },
  )
const muNegativ = (handY: number, ankerY: number): Dehnung =>
  folge(
    "schraeg",
    [
      [stuetz(handY), 1.0, "Oben im Stütz"],
      [muUebergang(handY, true), 2.0, "Langsam durch den Übergang ablassen"],
      [muBrust(handY, true), 1.5, "Weiter bis in den Hang"],
      [muUnten(handY, true), 1.0, "Absetzen"],
    ],
    { hilfsmittel: gurte(ankerY) },
  )

// ---------------------------------------------------------------- Handstand
/** Im Winkel: Hände am Boden, Füße auf der Box (50 cm), Hüfte über den Schultern (wie Pike-Liegestütz erhöht) */
const BOX: Hilfsmittel = { art: "box", unter: "fuss_l", hoehe: 0.5, versatz: [-0.1, -0.05] }
const imWinkel = (kipp: number, huefte: number, quer = 0, schulter = 175): Haltung => {
  const ziele: Ziele = {}
  for (const sx of [1, -1] as const) {
    const n = sx === 1 ? "l" : "r"
    ziele[`hand_${n}`] = { pos: [sx * 0.2, 0.055, 0.5] }
    ziele[`fuss_${n}`] = { pos: [sx * 0.1, 0.565, -0.2] }
  }
  return mit(HUND, { dreh: [kipp, 0, quer], g: { ...HUND.g, lws: [0, 0, 0], bws: [0, 0, 0], ...B("huefte", [huefte, 4, 0]), ...B("knie", [4]), ...B("schulter", [schulter, 14, 0]), ...B("ellbogen", [3, 90]), ...B("hand", [85, 0]), ...B("zehen", [40]) }, pos: [0, 0.95, 0.05], boden: false, beckenFrei: true, ziele })
}
const HANDSTAND: Haltung = H({ ...B("huefte", [4, 6, 0]), ...B("knie", [4]), ...B("fuss", [-30, 0]), ...B("schulter", [176, -4, 0]), ...B("ellbogen", [4, 90]), ...B("hand", [80, 0]), hals: [-20, 0, 0] }, [180, 0, 0])
/** Anlauf zum Kick-up: Ausfallschritt, Arme gestreckt über dem Kopf */
const KICK_START: Haltung = mit(STAND, { g: { huefte_l: [40, 4, 0], knie_l: [30], fuss_l: [10, 0], huefte_r: [-15, 4, 0], knie_r: [4], fuss_r: [-20, 0], ...B("schulter", [176, -4, 0]), ...B("ellbogen", [4, 90]) } })

export const KRAFT_TURNEN: Record<string, Dehnung> = {
  front_lever_advanced_tuck: halte("seite", hang(ADV_TUCK), hang(ADV_TUCK, -86), { ein: 2, aus: 2, hinweis: "Arme gestreckt, Rücken flach, Hüfte offen, Knie gebeugt.", hilfsmittel: [STANGE] }),
  front_lever_stufe: halte("seite", hang(EIN_BEIN), hang(EIN_BEIN, -86), { ein: 2, aus: 2, hinweis: "Schwerste saubere Stufe: hier ein Bein gestreckt, das andere gebeugt.", hilfsmittel: [STANGE] }),
  klimmzug_brust_zur_stange: wdh("schraeg", hang({ ...RUHIG }), BRUST_OBEN, 1.2, { aus: 2.0, texte: ["Explosiv ziehen, bis die Brust die Stange berührt", "Kontrolliert ablassen"], hilfsmittel: [STANGE] }),
  klimmzug_false_grip: wdh("schraeg", hang({ ...RUHIG, ...FALSE_GRIP }), mit(KINN_OBEN, { g: FALSE_GRIP }), 1.4, { aus: 2.0, texte: ["Im False Grip hochziehen, Handgelenk bleibt gebeugt", "Kontrolliert ablassen"], hilfsmittel: [STANGE] }),
  ring_stuetz: halte("schraeg", zwischenGriffen(RING_TIEF), stuetz(RING_TIEF), { ein: 1.5, aus: 1.5, hinweis: "Arme gestreckt, Griffe eng an der Hüfte, Schultern nach unten.", hilfsmittel: gurte(2.18) }),
  dips_schlingentrainer: wdh("schraeg", stuetz(RING_TIEF), dipUnten(RING_TIEF), 2.0, { aus: 1.3, texte: ["Langsam ablassen, Griffe bleiben am Körper", "Hochdrücken, oben die Hände leicht nach außen drehen"], hilfsmittel: gurte(2.18) }),
  muscle_up_uebergang_tief: muscleUp(RING_TIEF, true, 2.18),
  muscle_up_negativ: muNegativ(RING_TIEF, 2.18),
  muscle_up_ringe: muscleUp(HAND_STANGE_Y, false, 3.0),
  klimmzug_explosiv_ringe: wdh("schraeg", anGriff(RING_HOCH_TIEF, RING_HOCH_TIEF - 0.5, 0, 0, { ...B("huefte", [20, 4, 0]), ...B("knie", [100]), ...B("fuss", [-30, 0]), ...B("schulter", [176, 14, 0]), ...B("ellbogen", [4, HAMMER]) }, RING_X), anGriff(RING_HOCH_TIEF, RING_HOCH_TIEF + 0.06, -0.1, -10, { ...B("huefte", [20, 4, 0]), ...B("knie", [100]), ...B("fuss", [-30, 0]), ...B("schulter", [-30, 30, 0]), ...B("ellbogen", [130, HAMMER]) }, RING_X), 0.7, { aus: 2.0, texte: ["Explosiv ziehen, bis die Griffe an der Brust sind", "Kontrolliert ablassen"], hilfsmittel: gurte(2.18) }),
  handstand_winkel_box: halte("seite", imWinkel(150, 95), imWinkel(165, 75), { ein: 2, aus: 2, hinweis: "Arme gestreckt, Hüfte über die Schultern schieben, Füße auf der Box.", hilfsmittel: [BOX] }),
  handstand_winkel_verlagern: folge(
    "schraeg",
    [
      [imWinkel(165, 75), 1.5, "Im Winkel, Hüfte über den Schultern"],
      [imWinkel(165, 75, 10), 1.5, "Gewicht auf die linke Hand verlagern"],
      [imWinkel(165, 75), 1.0, "Zurück zur Mitte"],
      [imWinkel(165, 75, -10), 1.5, "Gewicht auf die rechte Hand verlagern"],
      [imWinkel(165, 75), 1.0, "Zurück zur Mitte"],
    ],
    { hilfsmittel: [BOX] },
  ),
  handstand_frei: halte("seite", KICK_START, HANDSTAND, { ein: 1.5, aus: 1.5, hinweis: "Aus dem Ausfallschritt hochschwingen, Körper als Linie, frei halten." }),
}
// Weitere Muscle-up-Stufen an tiefen Ringen: dieselbe Bewegung, die Füße helfen mehr oder weniger
KRAFT_TURNEN.muscle_up_tief = KRAFT_TURNEN.muscle_up_uebergang_tief
KRAFT_TURNEN.muscle_up_tief_fusshilfe = KRAFT_TURNEN.muscle_up_uebergang_tief
KRAFT_TURNEN.muscle_up_ringe_hilfe = KRAFT_TURNEN.muscle_up_ringe

