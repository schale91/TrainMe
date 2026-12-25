// Ganzjahresplan (Wunsch des Inhabers, 11.12.2026): 52 Wochen als eigener Plan, fünf Krafttage je Woche mit Sprüngen und
// Calisthenics-Skills, dazu zwei Läufe als Hinweis. Vier Phasen zu je 13 Wochen, jede aus zwei Teilen:
//   1 Grundlage (Muskelaufbau, Sehnen, Laufbasis), 2 Kraft und Schnellkraft, 3 Ausdauer und Oberkörper (Kraft halten),
//   4 Schwere Kraft und Sprungleistung.
// Leichtere Woche am Ende jedes Teils (Woche 6, 13, 19, 26, 32, 39, 45, 52): gleiches Gewicht, etwa halb so viele
// Sätze. Belegt ist der Nutzen nicht, er ist Erfahrungswissen von Trainern (Bell 2023, Delphi-Konsens); eine
// komplette Pause brachte im einzigen Versuch nichts und kostete etwas Beinkraft (Coleman 2024). Deshalb sinkt nur
// der Umfang, die Last bleibt (Spiering 2021), und wer frisch ist, darf die Woche überspringen. Eigene Testwochen und
// Peak-Wochen gibt es bewusst nicht: Ohne Wettkampf baut ein Peak nichts auf (Travis 2020), und das Maximum ergibt
// sich aus dem normalen Training. Hauptübungen laufen wie in den Powerbuilding-Plänen: ein schwerer Satz und
// leichtere Sätze danach,
// in Prozent vom Maximum, die Reserve sinkt von Woche zu Woche. Zusatzübungen steigern sich über Wiederholungsbereich
// und Reserve aus dem letzten Mal. Quellen und Herleitung stehen in docs/KONZEPT.md (Abschnitt „Ganzjahresplan“).
//
// Der Plan nennt die Übungen so, wie sie gedacht sind (z. B. Überkopfdrücken mit der Langhantel). Wer eine davon
// dauerhaft getauscht hat („Immer“), bekommt automatisch seinen Ersatz (mitErsatz in eigenerPlan.ts).
//
// Schwerpunkt Klimmzüge (wichtigstes Ziel, 11.12.2026): vier Reize je Woche statt einem Block. Montag schwer mit
// Zusatzgewicht, Dienstag wenige explosive, Mittwoch und Donnerstag Sätze mit 50 bis 70 % der Maximalzahl. Alle vier
// Wochen montags frisch die Maximalzahl testen. Die Zahl hängt fast ganz an der Kraft je Kilo Körpergewicht, deshalb
// zählen schwere Züge und das langsame Abnehmen gleichermaßen.
//
// Maximum (Wunsch vom 11.12.2026): berechnet statt getestet, und im Quartal fest. Neu berechnet wird beim Start und
// am Quartalsende (Woche 13, 26, 39, 52), als Mittel der besten drei Einheiten der letzten sechs Wochen, und nur aus
// schweren Sätzen (bis 6 Wiederholungen, höchstens 3 im Tank): Dort treffen die Formeln am besten (Reynolds 2006), und
// die Schätzung der Reserve liegt näher an der Wahrheit (Halperin 2022). Das Mittel statt des Bestwerts, weil der
// höchste von vielen ungenauen Schätzwerten systematisch zu hoch liegt; ein einzelner schwacher Tag zieht es trotzdem
// nicht nach unten. Wer mitten im Quartal klar stärker ist, kann nach der Einheit „Als Maximum übernehmen“ tippen.
//
// Deckenhöhe (Hinweis des Inhabers, 14.12.2026): Der Plan richtet sich nach der niedrigsten Decke der Trainingsorte
// (Profil, Orte). Passt eine Übung laut Katalog nicht darunter, kommt die flache Fassung: Sprünge nach vorn und zur
// Seite statt nach oben (für die Sprungkraft mindestens gleichwertig, Moran 2021; Huang 2024 fand keinen klaren
// Unterschied), Handstand im Winkel statt an der Wand, Muscle-up an tief gehängten Ringen. Handstand und Muscle-up
// in der flachen Fassung sind eigene Ableitung: Sie halten die Kraftbasis, das freie Üben ersetzen sie nicht.

import { uebung } from "../daten/uebungen/index"
import { letzterPlanTag } from "./eigenerPlan"
import { belastbaresE1rm } from "./progression"
import type { Daten, PlanTag, PlanUebung, Satz } from "./typen"

export const JAHRESPLAN = "Ganzjahresplan"
export const JAHRESPLAN_WOCHEN = 52

type WochenArt = "normal" | "deload"

interface Woche {
  nr: number
  /** Teil 1 bis 8 (je zwei pro Phase) */
  teil: number
  phase: 1 | 2 | 3 | 4
  /** Woche im Teil, ab 0 (nur Belastungswochen zählen sinnvoll) */
  i: number
  art: WochenArt
  /** Niedrigste Decke der Trainingsorte in cm; fehlt sie, gilt der Plan ohne Einschränkung */
  decke?: number
  /** false: keine Ringe an Decke oder Balken (Muscle-up-Stufen an der Stange ersetzt); fehlt es, gilt der Plan ohne Einschränkung */
  ringe?: boolean
}

/** Passt die Katalogübung unter die Decke dieser Woche? */
const passt = (w: Woche, id: string) => (uebung(id)?.hoehe_cm ?? 0) <= (w.decke ?? 9999)

/**
 * Ein Muscle-up aus dem freien Hang braucht etwa so viel Raum (eigene Schätzung: Hang mit angewinkelten Knien rund
 * 1,95 m bis zu den Händen, im Stütz liegt der Kopf rund 85 cm darüber). Darunter geht er nur an tief gehängten Ringen.
 */
export const MUSCLE_UP_HOEHE_CM = 280
const tief = (w: Woche) => (w.decke ?? 9999) < MUSCLE_UP_HOEHE_CM

const TEILE: { von: number; bis: number }[] = [
  { von: 1, bis: 6 },
  { von: 7, bis: 13 },
  { von: 14, bis: 19 },
  { von: 20, bis: 26 },
  { von: 27, bis: 32 },
  { von: 33, bis: 39 },
  { von: 40, bis: 45 },
  { von: 46, bis: 52 },
]

const PHASEN = ["Grundlage", "Kraft und Schnellkraft", "Ausdauer und Oberkörper", "Schwere Kraft und Sprungleistung"]

/** Quartalsende: letzte Woche jeder Phase, dann wird das Maximum neu berechnet */
export const quartalsende = (nr: number) => nr % 13 === 0

export function wocheVon(nr: number): Woche {
  const t = TEILE.findIndex((x) => nr >= x.von && nr <= x.bis)
  const teil = TEILE[t]
  const art: WochenArt = nr === teil.bis ? "deload" : "normal"
  return { nr, teil: t + 1, phase: (Math.floor(t / 2) + 1) as Woche["phase"], i: nr - teil.von, art }
}

/** Name des Abschnitts, z. B. „Phase 1 Grundlage, Teil 1“ */
export const abschnittVon = (w: Woche) => "Phase " + w.phase + " " + PHASEN[w.phase - 1] + ", Teil " + (((w.teil - 1) % 2) + 1)

/** Wert für die Woche im Teil; nach dem letzten Eintrag bleibt es beim letzten. */
const je = <T,>(liste: T[], i: number): T => liste[Math.min(Math.max(i, 0), liste.length - 1)]

const leicht = (w: Woche) => w.art !== "normal"

/** Sätze in leichteren Wochen: etwa 60 %, mindestens einer */
const saetzeIn = (w: Woche, n: number) => (leicht(w) ? Math.max(1, Math.round(n * 0.6)) : n)

/** Ziel-Reserve für Zusatzübungen je Woche des Teils */
function reserve(w: Woche): number {
  if (leicht(w)) return 4
  if (w.phase === 3) return 2
  return je(w.phase === 1 ? [3, 2, 2, 1, 1, 1] : [2, 2, 2, 1, 1, 1], w.i)
}

// ---------- Bausteine für Übungen ----------

interface Mehr {
  rir?: number
  pause?: number
  gruppe?: string
  hinweis?: string
  warm?: string
  text?: string
  /** Wiederholungen als Anteil der Maximalzahl im letzten Test, Test unter basis */
  maxWdh?: [number, number]
  basis?: string
}

function ue(id: string, name: string, saetze: number, von: number, bis: number, m: Mehr = {}): PlanUebung {
  const u: PlanUebung = { id, name, saetze, wdh_von: von, wdh_bis: bis }
  if (m.rir !== undefined) u.rir = m.rir
  if (m.pause !== undefined) u.pause_s = m.pause
  if (m.gruppe) u.gruppe = m.gruppe
  if (m.hinweis) u.hinweis = m.hinweis
  if (m.warm) u.aufwaermsaetze = m.warm
  if (m.text) u.wdh_text = m.text
  if (m.maxWdh) u.max_wdh = m.maxWdh
  if (m.basis) u.basis = m.basis
  return u
}

/** Halteübung in Sekunden; ohne id eine freie Übung */
function halten(id: string | undefined, name: string, saetze: number, sek: number, m: Mehr = {}): PlanUebung {
  const u: PlanUebung = { name, saetze, wdh_von: sek, wdh_bis: sek, zeit: true, pause_s: m.pause ?? 45 }
  if (id) u.id = id
  if (m.gruppe) u.gruppe = m.gruppe
  if (m.hinweis) u.hinweis = m.hinweis
  return u
}

/** Höchste Reserve im Plan: Mehr lässt sich nicht eintragen („5+“), und weiter weg vom Limit baut kaum noch auf (Robinson 2024) */
export const RESERVE_MAX = 4

/** Anteil vom Maximum für Wiederholungen und Reserve, dieselbe Formel wie beim geschätzten Maximum (Epley mit Reserve) */
export const prozentFuer = (wdh: number, rir: number) => Math.floor((100 / (1 + (wdh + rir) / 30)) * 2) / 2

/**
 * Bankdrücken mit Pause auf der Brust: etwas schwächer als ohne Pause, gerechnet mit 97 % (eigene Ableitung, Messungen
 * dazu gibt es kaum).
 */
const PAUSE_FAKTOR = 0.97

/**
 * Satz in Prozent vom Maximum (basis: Maximum einer anderen Übung). Prozent und Reserve passen zusammen (Wunsch vom
 * 25.12.2026): Die Reserve ist höchstens RESERVE_MAX, und die Prozente sind mindestens so hoch, wie es zu Wiederholungen
 * und Reserve gehört. Vorher stand z. B. Bankdrücken mit Pause 7 Wiederholungen bei 65 % mit 3 im Tank da, nach der
 * Formel sind das eher 9 im Tank.
 */
function pz(id: string, name: string, saetze: number, wdh: number, prozent: number, rir: number, m: Mehr & { basis?: string; pause_brust?: boolean } = {}): PlanUebung {
  const r = Math.min(RESERVE_MAX, rir)
  const mindest = Math.floor(prozentFuer(wdh, r) * (m.pause_brust ? PAUSE_FAKTOR : 1) * 2) / 2
  prozent = Math.max(prozent, mindest)
  const u = ue(id, name, saetze, wdh, wdh, { ...m, rir: r })
  u.prozent = [prozent / 100, prozent / 100]
  if (m.basis) u.basis = m.basis
  return u
}

// ---------- Hauptübungen: schwerer Satz und Sätze danach ----------

type Heben = "kniebeuge" | "bank" | "kreuzheben" | "ueberkopf"

const HEBEN: Record<Heben, { id: string; name: string }> = {
  kniebeuge: { id: "kniebeuge_lh", name: "Kniebeuge" },
  bank: { id: "bankdruecken_lh", name: "Bankdrücken" },
  kreuzheben: { id: "kreuzheben_lh", name: "Kreuzheben" },
  ueberkopf: { id: "schulterdruecken_lh", name: "Überkopfdrücken" },
}

// Steigerung nicht nur über das Gewicht (Wunsch vom 11.12.2026): Das Gewicht steigt etwa jede zweite Woche. In den
// Wochen dazwischen wächst etwas anderes: eine Wiederholung mehr bei gleichem Gewicht oder ein Satz mehr. Beides ist
// belegt (Plotkin 2022: Wiederholungen statt Gewicht steigern wirkt ähnlich; Pelland 2025: mehr Sätze, mehr Zuwachs).
// Langsameres Ablassen ist bewusst keine Stufe: Ein Vorteil ist nicht belegt, und das Gewicht müsste sinken (Wilk
// 2021, Schoenfeld 2015). Welche Stellschraube sich in einer Woche dreht, liest der Hinweis aus dem Vergleich mit der
// Vorwoche ab.
/** [Wiederholungen, Prozent] */
type Top = [number, number]
/** [Sätze, Wiederholungen, Prozent] */
type Danach = [number, number, number]

interface Schema {
  top: Top[]
  danach: Danach[]
}

// Kniebeuge, Bankdrücken und Überkopfdrücken je Teil (Belastungswochen). Die Prozente passen zur Formel, mit der
// TrainMe das Maximum schätzt (Epley mit Reserve): Im schweren Satz bleibt immer mindestens eine Wiederholung im Tank.
// Die Sätze danach liegen in Phase 1 (Muskelaufbau) bei etwa 2 bis 4 im Tank, nicht weiter weg: Für Muskelzuwachs
// zählt die Nähe zum Limit, für Kraft kaum (Robinson 2024).
const SCHEMA: Schema[] = [
  // Teil 1: Einstieg, schwerer Satz mit 5 bis 6, danach 8er
  { top: [[5, 75], [6, 75], [5, 77.5], [6, 77.5], [5, 80]], danach: [[2, 8, 70], [3, 8, 70], [3, 8, 72.5], [3, 9, 72.5], [3, 8, 75]] },
  // Teil 2: wie Teil 1, etwas schwerer und mit mehr Sätzen
  { top: [[5, 77.5], [6, 77.5], [5, 80], [6, 80], [5, 82.5], [4, 85]], danach: [[3, 8, 72.5], [3, 9, 72.5], [4, 8, 72.5], [3, 8, 75], [4, 8, 75], [4, 8, 75]] },
  // Teil 3: schwerer Satz mit 4 bis 5, danach 5er und 6er
  { top: [[4, 80], [5, 80], [4, 82.5], [5, 82.5], [4, 85]], danach: [[3, 6, 72.5], [3, 6, 75], [4, 6, 75], [3, 5, 77.5], [4, 5, 77.5]] },
  // Teil 4: schwerer Satz mit 2 bis 4, danach 4er und 5er
  { top: [[3, 82.5], [4, 82.5], [3, 85], [4, 85], [3, 87.5], [2, 90]], danach: [[3, 5, 75], [3, 5, 77.5], [4, 5, 77.5], [3, 4, 80], [4, 4, 80], [3, 4, 82.5]] },
  // Teil 5 und 6: Kraft halten (wenige schwere Sätze, zwei in Reserve), siehe ERHALT
  { top: [], danach: [] },
  { top: [], danach: [] },
  // Teil 7 und 8: schwerer Satz mit 2 bis 4, danach Dreier und Vierer; keine Einzelwiederholungen
  { top: [[3, 85], [4, 85], [2, 87.5], [3, 87.5], [2, 90]], danach: [[2, 4, 77.5], [2, 4, 80], [3, 4, 80], [3, 4, 80], [2, 3, 82.5]] },
  { top: [[3, 85], [4, 85], [2, 87.5], [3, 87.5], [2, 90], [2, 90]], danach: [[2, 3, 80], [3, 3, 80], [2, 3, 82.5], [3, 3, 82.5], [3, 3, 82.5], [2, 3, 85]] },
]

/** Phase 3, Kraft halten: [Sätze, Wiederholungen, Prozent] bei zwei in Reserve (Last halten, Umfang senken: Spiering 2021) */
const ERHALT: Record<Heben, [number, number, number]> = { kniebeuge: [3, 3, 85], bank: [3, 4, 82.5], kreuzheben: [2, 3, 85], ueberkopf: [3, 5, 80] }

/** Phase 2, Teil 4, Montag: Kontrast-Kniebeuge, [Sätze, Prozent] mit je 3 Wiederholungen */
const KONTRAST: [number, number][] = [[3, 80], [4, 80], [3, 82.5], [4, 82.5], [3, 85], [4, 85]]

/** Wiederholungen, die mit diesem Anteil vom Maximum noch im Tank bleiben (Epley, wie beim geschätzten Maximum) */
export const reserveBei = (wdh: number, prozent: number) => Math.round((30 * (100 / prozent - 1) - wdh) * 2) / 2

interface Stufe {
  /** schwerer Satz: Wiederholungen und Prozent */
  twdh: number
  tp: number
  /** Sätze danach: Anzahl, Wiederholungen, Prozent */
  ds: number
  dwdh: number
  dp: number
}

/** Was eine Hauptübung in Belastungswoche i ihres Teils vorgibt */
function stufe(teil: number, i: number, h: Heben): Stufe {
  const schema = SCHEMA[teil - 1]
  let [twdh, tp] = je(schema.top, i)
  let [ds, dwdh, dp] = je(schema.danach, i)
  // Kreuzheben: im schweren Satz eine Wiederholung weniger, danach höchstens drei kürzere Sätze
  if (h === "kreuzheben") {
    twdh = Math.max(2, twdh - 1)
    dwdh = Math.max(3, dwdh - 2)
    ds = Math.min(3, ds)
  }
  // Überkopfdrücken: nie unter 4 Wiederholungen im schweren Satz
  if (h === "ueberkopf" && twdh < 4) [twdh, tp] = [4, Math.min(tp, 82.5)]
  if (h === "bank" && teil === 1 && ds < 3) ds = 3
  // Höchstens 4 im Tank (25.12.2026): Prozent mindestens passend zu Wiederholungen und Reserve, und nie leichter als in
  // der Woche davor (sonst würde eine Wiederholung mehr mit weniger Gewicht erkauft)
  tp = Math.max(tp, prozentFuer(twdh, RESERVE_MAX))
  dp = Math.max(dp, prozentFuer(dwdh, RESERVE_MAX))
  if (i > 0) {
    const vor = stufe(teil, i - 1, h)
    tp = Math.max(tp, vor.tp)
    dp = Math.max(dp, vor.dp)
  }
  return { twdh, tp, ds, dwdh, dp }
}

const EINSTIEG = "Einstieg in den Block: bewusst mit Luft nach oben."
const MEHR_GEWICHT = "Stellschraube diese Woche: mehr Gewicht."
const GLEICH = "Gleiches Gewicht und gleiche Sätze wie letzte Woche: festigen, so sauber und schnell wie möglich."

/** Tagesform: Die Prozente sind ein Vorschlag, die Reserve entscheidet (Hickmott 2022: Steuern nach Reserve ist festen Prozenten ebenbürtig). */
const TAGESFORM = " Geht es viel leichter oder schwerer als geplant (2 oder mehr Wiederholungen Unterschied im Tank), nimm 2,5 % mehr oder weniger."

/** Hinweis zum schweren Satz: Was hat sich gegenüber der Vorwoche geändert? */
function topText(jetzt: Stufe, vor: Stufe | null): string {
  if (!vor) return EINSTIEG
  if (jetzt.tp > vor.tp) return jetzt.twdh < vor.twdh ? "Stellschraube diese Woche: mehr Gewicht, dafür weniger Wiederholungen." : MEHR_GEWICHT
  if (jetzt.twdh > vor.twdh) return "Stellschraube diese Woche: gleiches Gewicht wie letzte Woche, eine Wiederholung mehr."
  return GLEICH
}

/** Hinweis zu den Sätzen danach */
function danachText(jetzt: Stufe, vor: Stufe | null): string | undefined {
  if (!vor) return undefined
  if (jetzt.dp > vor.dp) return "Stellschraube diese Woche: etwas mehr Gewicht" + (jetzt.ds < vor.ds ? ", dafür ein Satz weniger." : jetzt.dwdh < vor.dwdh ? ", dafür weniger Wiederholungen." : ".")
  if (jetzt.ds > vor.ds) return "Stellschraube diese Woche: gleiches Gewicht, ein Satz mehr."
  if (jetzt.dwdh > vor.dwdh) return "Stellschraube diese Woche: gleiches Gewicht, eine Wiederholung mehr je Satz."
  return undefined
}

/** Sprung im Kontrast zur Kniebeuge: auf die Box, unter niedriger Decke nach vorn */
const kontrastSprung = (w: Woche) => (passt(w, "box_sprung") ? "3 Sprünge auf die Box" : passt(w, "weitsprung") ? "3 Weitsprünge aus dem Stand" : "3 Skater-Sprünge je Seite")

/**
 * Kniebeuge: jede Wiederholung mit voller Absicht schnell nach oben. Mit wenig Geschwindigkeitsverlust im Satz (also
 * weit vor dem Versagen) stieg die Sprunghöhe am meisten (Rodríguez-Rosell 2021); Krafttraining allein verbessert die
 * Sprunghöhe etwa so gut wie Sprungtraining (Meta-Analyse JSSM 2025). Wichtig, wo die Decke kaum Sprünge zulässt.
 */
const SCHNELL = " Jede Wiederholung so schnell hoch wie möglich, das Ablassen kontrolliert."
const schnell = (liste: PlanUebung[]) => liste.map((u) => ({ ...u, hinweis: ((u.hinweis || "") + SCHNELL).trim() }))

function hauptuebung(w: Woche, h: Heben): PlanUebung[] {
  const aus = hauptuebungOhneTempo(w, h)
  return h === "kniebeuge" ? schnell(aus) : aus
}

function hauptuebungOhneTempo(w: Woche, h: Heben): PlanUebung[] {
  const { id, name } = HEBEN[h]
  const kh = h === "kreuzheben"
  const warm = kh ? "4" : "3"
  // Leichtere Woche: Gewicht bleibt schwer genug, der Umfang sinkt (zwei kurze Sätze, weit weg vom Limit)
  if (w.art === "deload") return [pz(id, name, 2, kh ? 2 : 3, 80, 4, { pause: 150, warm, hinweis: "Leichtere Woche: gewohntes Gewicht, aber nur zwei kurze, saubere Sätze." })]
  if (w.phase === 3) {
    const [s, wdh, p] = ERHALT[h]
    return [pz(id, name, s, wdh, p, reserveBei(wdh, p), { pause: 180, warm, hinweis: "Kraft halten: Gewicht und Sätze bleiben in dieser Phase gleich. Der Fortschritt kommt gerade beim Laufen, Springen und am Oberkörper." + TAGESFORM })]
  }
  // Phase 2, Teil 4, Montag: Kontrast, Kniebeuge-Dreier mit Sprüngen nach jedem Satz; abwechselnd ein Satz mehr und mehr Gewicht
  if (h === "kniebeuge" && w.teil === 4) {
    const [s, p] = je(KONTRAST, w.i)
    const vor = w.i > 0 ? je(KONTRAST, w.i - 1) : null
    const text = !vor ? EINSTIEG : p > vor[1] ? "Stellschraube diese Woche: mehr Gewicht, dafür ein Satz weniger." : s > vor[0] ? "Stellschraube diese Woche: gleiches Gewicht, ein Satz mehr." : GLEICH
    return [pz(id, name + " (Kontrast)", s, 3, p, reserveBei(3, p), { pause: 210, warm, hinweis: text + TAGESFORM + " Kontrast: 60 bis 90 Sekunden nach jedem Satz " + kontrastSprung(w) + ", dann den Rest der Pause." })]
  }
  const jetzt = stufe(w.teil, w.i, h)
  const vor = w.i > 0 ? stufe(w.teil, w.i - 1, h) : null
  const top = pz(id, name + " (schwerer Satz)", 1, jetzt.twdh, jetzt.tp, reserveBei(jetzt.twdh, jetzt.tp), { pause: 180, warm, hinweis: topText(jetzt, vor) + TAGESFORM + (h === "kniebeuge" && w.phase === 4 ? " Kontrast: 60 bis 90 Sekunden danach " + kontrastSprung(w) + "." : "") })
  return [top, pz(id, name, jetzt.ds, jetzt.dwdh, jetzt.dp, Math.min(4, reserveBei(jetzt.dwdh, jetzt.dp)), { pause: 150, hinweis: danachText(jetzt, vor) })]
}

// ---------- Skills (etwa 10 Minuten im Aufwärmen) ----------

const steig = (w: Woche, start: number, schritt: number, max: number) => (leicht(w) ? start : Math.min(max, start + Math.floor(w.i / 2) * schritt))

function handstand(w: Woche, saetze: number): PlanUebung[] {
  const s = saetzeIn(w, saetze)
  // Decke zu niedrig für den gestreckten Handstand: im Winkel, Füße auf Box oder Bank (braucht etwa 1,40 m)
  if (!passt(w, "handstand_halten_wand")) {
    const RAUM = " Der gestreckte Handstand passt nicht unter deine Decke: Das hier hält Schultern und Handgelenke bereit. Frei üben kannst du ihn nur draußen oder in einem höheren Raum."
    if (w.teil === 1) return [halten("handstand_winkel_box", "Handstand im Winkel (Füße auf der Box)", s, steig(w, 20, 5, 30), { gruppe: "S", hinweis: "Hände schulterbreit am Boden, Füße auf Box oder Bank, Hüfte über die Schultern schieben, Arme gestreckt. Vorher 1 bis 2 Minuten Handgelenke vorbereiten." + RAUM })]
    if (w.teil === 2) return [halten("handstand_winkel_box", "Handstand im Winkel (Füße auf der Box)", s, steig(w, 30, 5, 40), { gruppe: "S", hinweis: "Rumpf so senkrecht wie möglich, Schultern weit nach oben schieben." + RAUM })]
    return [halten("handstand_winkel_verlagern", "Handstand im Winkel mit Gewichtsverlagerung", s, w.phase === 2 ? steig(w, 20, 5, 30) : 30, { gruppe: "S", hinweis: "Im Winkel das Gewicht langsam von einer Hand auf die andere verlagern, die entlastete Hand bleibt am Boden oder hebt kurz ab." + RAUM })]
  }
  if (w.teil === 1) return [halten("handstand_halten_wand", "Handstand an der Wand", s, steig(w, 30, 5, 40), { gruppe: "S", hinweis: "Brust zur Wand, gerade Linie. Vorher 1 bis 2 Minuten Handgelenke vorbereiten und den Radschlag-Abgang üben." })]
  if (w.teil === 2) return [halten("handstand_halten_wand", "Handstand an der Wand", s, steig(w, 40, 5, 45), { gruppe: "S", hinweis: "Brust zur Wand. Fersen und Zehen abwechselnd kurz von der Wand lösen." })]
  // Freie Kick-ups brauchen mehr Raum als der Handstand mit der Brust zur Wand: darunter weiter an der Wand, länger und mit
  // Schultertippen als Vorbereitung auf das freie Halten (eigene Ableitung)
  if (!passt(w, "handstand_frei"))
    return [halten("handstand_halten_wand", "Handstand an der Wand", s, w.phase === 2 ? steig(w, 45, 5, 60) : 60, { gruppe: "S", hinweis: "Brust zur Wand, gerade Linie. Abwechselnd eine Hand kurz zur Schulter tippen, das bereitet das freie Halten vor. Für freie Kick-ups ist die Decke zu niedrig: Die gehen nur draußen oder in einem höheren Raum." })]
  const frei = w.phase === 2 ? steig(w, 6, 2, 10) : w.phase === 3 ? steig(w, 8, 2, 15) : 15
  return [halten("handstand_frei", "Handstand frei (Kick-ups)", Math.max(3, s + 1), frei, { gruppe: "S", pause: 40, hinweis: "Freie Sekunden sammeln: Jeder Versuch zählt, Ziel sind zusammen 30 bis 90 Sekunden. Abgang über den Radschlag. Wenn es heute nicht klappt, an die Wand (Brust zur Wand, 45 Sekunden)." })]
}

function lSitz(w: Woche): PlanUebung {
  const stufe = w.teil === 1 ? "Tuck: Knie angezogen" : w.teil === 2 ? "ein Bein gestreckt, Seite je Satz wechseln" : w.phase === 2 ? "ein Bein gestreckt oder schon beide" : "beide Beine gestreckt"
  return halten("l_sitz_dip", "L-Sitz am Barren", saetzeIn(w, 4), steig(w, 8, 2, 14), { gruppe: "S", hinweis: stufe + ". Nah am Maximum, aber nie bis zum Abbruch." })
}

function frontLever(w: Woche, saetze: number): PlanUebung {
  const s = saetzeIn(w, saetze)
  if (w.phase === 1) return halten("front_lever_tuck", "Tuck Front Lever", s, steig(w, 8, 2, w.teil === 1 ? 12 : 15), { gruppe: "S", pause: 60, hinweis: "An Stange oder Ringen, Arme gestreckt, Knie zur Brust, Rücken waagerecht." })
  if (w.phase === 4) return halten("front_lever_stufe", "Front Lever (schwerste saubere Stufe)", Math.max(2, s - 1), 8, { gruppe: "S", pause: 75, hinweis: "Advanced Tuck, ein Bein gestreckt oder gegrätscht: die schwerste Stufe, die 6 bis 10 Sekunden sauber hält." })
  return halten("front_lever_advanced_tuck", "Advanced Tuck Front Lever", s, steig(w, 5, 1, w.phase === 2 ? 8 : 12), { gruppe: "S", pause: 60, hinweis: "Rücken flach, Hüfte offen. Ab 3 × 10 bis 15 Sekunden sauber: ein Bein strecken." })
}

/** Übungen auf dem Weg zum Muscle-up, je nach Teil */
function muscleUp(w: Woche, donnerstag: boolean): PlanUebung[] {
  const g = { gruppe: "S", pause: 60 }
  const hang = (s: number) => halten("false_grip_hang", "False-Grip-Hang an den Ringen", saetzeIn(w, s), steig(w, 15, 5, w.teil === 1 ? 25 : 30), { ...g, hinweis: "Handgelenk über dem Ring, Schultern aktiv." })
  const frei = (name: string, s: number, von: number, bis: number, hinweis: string, id?: string) => {
    const u = ue(id ?? "", name, saetzeIn(w, s), von, bis, { ...g, rir: 2, hinweis })
    if (!id) delete u.id
    return u
  }
  // Unter niedriger Decke: an tief gehängten Ringen, damit der Kopf über den Händen Platz hat
  const t = tief(w)
  const DECKE = " Kommt der Kopf über der Stange der Decke nahe, an tief gehängten Ringen ziehen (Ringe zur Brust)."
  const TIEF = "Ringe etwa auf Brusthöhe hängen, damit der Kopf im Stütz unter der Decke bleibt. "
  // Ohne Ringe an Decke oder Balken (Schlingentrainer an der Tür trägt kein freies Hängen): Zug- und Stützkraft an
  // Stange und Barren, die Muscle-up-Stufen kommen, sobald Ringe hängen. Auswahl der Ersatzübungen: eigene Ableitung.
  if (w.ringe === false) {
    const OHNE = " Muscle-up-Stufen brauchen Ringe an einem Deckenhaken oder Balken. Sobald sie hängen, unter Profil, Orte und Geräte „Ringe an Decke oder Balken“ anhaken."
    const stangeHang = (s: number) => halten("false_grip_hang", "False-Grip-Hang an der Stange", saetzeIn(w, s), steig(w, 10, 2, w.teil === 1 ? 20 : 25), { ...g, hinweis: "Handwurzel oben auf der Stange, Handgelenk darüber gebeugt, Schultern aktiv. Kiste unter die Füße, wenn es noch nicht frei geht." })
    const negativ = () => frei("Klimmzug, langsam ablassen", 3, 2, 2, "Oben starten (Kiste oder Sprung), in 4 bis 5 Sekunden ganz ablassen. Ohne Gewicht eintragen." + OHNE, "klimmzug_exzentrisch_betont")
    const explosiv = () => (t ? frei("Explosiver Klimmzug", 3, 3, 3, "So schnell wie möglich hochziehen, Ziel Brusthöhe. Weit weg vom Versagen." + DECKE, "klimmzug_explosiv") : frei("Brust-zur-Stange-Klimmzug", 3, 3, 3, "Explosiv ziehen, bis die Brust die Stange berührt. Ohne Gewicht eintragen.", "klimmzug_brust_zur_stange"))
    if (w.phase === 1) return donnerstag ? [negativ(), stangeHang(2)] : [frei("Explosiver Klimmzug", 3, 3, 3, "So schnell wie möglich hochziehen, Ziel Brusthöhe. Weit weg vom Versagen." + (t ? DECKE : ""), "klimmzug_explosiv"), stangeHang(2)]
    if (w.teil === 3) return donnerstag ? [negativ()] : [explosiv(), stangeHang(2)]
    if (w.teil === 4) return donnerstag ? [negativ()] : [frei("False-Grip-Klimmzug an der Stange", 3, 3, 3, "Mit False Grip ziehen, Brust zur Stange. Ohne Gewicht eintragen.", "klimmzug_false_grip")]
    return [{ ...explosiv(), saetze: saetzeIn(w, w.phase === 4 ? 3 : 4), hinweis: (explosiv().hinweis || "") + OHNE }]
  }
  if (w.phase === 1) return donnerstag ? [frei("Muscle-up-Übergang an tiefen Ringen", 3, 3, 3, "Füße am Boden, langsam vom Zug in den Stütz drehen. Ohne Gewicht eintragen.", "muscle_up_uebergang_tief"), hang(2)] : [frei("Explosiver Klimmzug", 3, 3, 3, "So schnell wie möglich hochziehen, Ziel Brusthöhe. Weit weg vom Versagen." + (t ? DECKE : ""), "klimmzug_explosiv"), hang(2)]
  if (w.teil === 3)
    return donnerstag
      ? [frei("Muscle-up-Übergang an tiefen Ringen", 3, 3, 3, "Füße am Boden, so wenig Beinhilfe wie möglich. Ohne Gewicht eintragen.", "muscle_up_uebergang_tief")]
      : [t ? frei("Explosiver Klimmzug an den Ringen", 3, 3, 3, "Ringe so hängen, dass über dem Kopf Platz bleibt. Explosiv ziehen, bis die Ringe an der Brust sind. Ohne Gewicht eintragen.", "klimmzug_explosiv_ringe") : frei("Brust-zur-Stange-Klimmzug", 3, 3, 3, "Explosiv ziehen, bis die Brust die Stange berührt. Ohne Gewicht eintragen.", "klimmzug_brust_zur_stange"), hang(2)]
  if (w.teil === 4) return donnerstag ? [frei("Negativ-Muscle-up", 3, 2, 2, (t ? TIEF + "Knie anwinkeln. " : "") + "Aus dem Stütz in 3 bis 5 Sekunden kontrolliert durch den Übergang ablassen. Ohne Gewicht eintragen.", "muscle_up_negativ")] : [frei("False-Grip-Klimmzug an den Ringen", 3, 3, 3, "Bis die Ringe an der Brust sind. Ohne Gewicht eintragen.", "klimmzug_false_grip")]
  if (t) {
    const RAUM = " Den Muscle-up aus dem freien Hang gibt deine Decke nicht her: Dafür braucht es draußen eine Stange oder einen höheren Raum."
    if (w.teil === 5) return [frei("Ring-Muscle-up an tiefen Ringen (mit Fußhilfe)", 4, 2, 2, TIEF + "Start im Kniestand, die Füße helfen nur so viel wie nötig. Höchstens 3 bis 5 Qualitätsversuche. Ohne Gewicht eintragen." + RAUM, "muscle_up_tief_fusshilfe")]
    return [frei("Ring-Muscle-up an tiefen Ringen", w.phase === 4 ? 3 : 4, 1, 2, TIEF + "Start im Kniestand oder Sitz aus dem False Grip, mit so wenig Fußhilfe wie möglich. Höchstens 3 bis 5 Qualitätsversuche. Ohne Gewicht eintragen." + RAUM, "muscle_up_tief")]
  }
  if (w.teil === 5) return [frei("Ring-Muscle-up (mit Hilfe)", 4, 2, 2, "Mit Fußhilfe oder leichtem Absprung. Höchstens 3 bis 5 Qualitätsversuche. Ohne Gewicht eintragen.", "muscle_up_ringe_hilfe")]
  return [frei("Ring-Muscle-up", w.phase === 4 ? 3 : 4, 1, 2, "Strikt aus dem False-Grip-Hang, sonst mit so wenig Hilfe wie möglich. Höchstens 3 bis 5 Qualitätsversuche. Ohne Gewicht eintragen.", "muscle_up_ringe")]
}

function ringstuetz(w: Woche): PlanUebung {
  // Der Stütz selbst braucht wenig Höhe, wenn die Ringe tief hängen
  const TIEF = passt(w, "dips_schlingentrainer") ? "" : " Ringe etwa auf Hüfthöhe hängen und die Knie anwinkeln, dann bleibt der Kopf unter der Decke."
  if (w.phase >= 3) return ue("dips_schlingentrainer", "Ring-Dips", saetzeIn(w, 3), 5, 8, { rir: 2, gruppe: "S", pause: 60, hinweis: "Ringe eng am Körper, oben nach außen drehen. Nur so tief, wie die Schulter es schmerzfrei mitmacht." + TIEF })
  return halten("ring_stuetz", "Ringstütz", saetzeIn(w, 3), steig(w, 20, 5, 30), { gruppe: "S", hinweis: (w.teil === 1 ? "Arme gestreckt, Ringe ruhig am Körper." : "Arme gestreckt, Ringe oben leicht nach außen drehen.") + TIEF })
}

// ---------- Sprünge (Montag eher hoch, Freitag eher weit, einbeinig und seitlich) ----------

const LANDUNG = "Leise landen, Knie über den Füßen. Jede Wiederholung mit voller Qualität, lieber eine weniger."

function sprung(id: string, name: string, saetze: number, wdh: number, hinweis?: string): PlanUebung {
  return ue(id, name, saetze, wdh, wdh, { gruppe: "P", pause: 60, rir: 3, hinweis })
}

/** Alle Katalogübungen einer Liste passen unter die Decke */
const allePassen = (w: Woche, liste: PlanUebung[]) => liste.every((u) => !u.id || passt(w, u.id))

const WEIT = "Weitsprung aus dem Stand"
const EIN_VOR = "Einbeinsprung nach vorn mit Halten"
const EIN_SEIT = "Einbeinsprung seitlich nach außen mit Halten"
const SERIE_SEIT = "Seitliche Sprungserie"
const SKATER = "Skater-Sprung mit Halten"

/**
 * Montag unter niedriger Decke: beidbeinig nach vorn statt nach oben, mit ähnlich vielen Sätzen und Bodenkontakten
 * wie in der hohen Fassung. Reaktive Sprünge (kurze Kontakte) bleiben als Pogo-Sprünge und Sprungserien erhalten.
 */
function spruengeMontagFlach(w: Woche): PlanUebung[] {
  const pogo = (s: number, n: number, h?: string) => sprung("pogo_spruenge", "Pogo-Sprünge", s, n, h)
  if (leicht(w)) return [pogo(2, 10, LANDUNG), sprung("weitsprung", WEIT, 2, 3, "Nicht maximal, Landung zwei Sekunden halten.")]
  if (w.teil === 1) return [pogo(je([2, 3, 3, 3, 3], w.i), je([10, 10, 10, 10, 12], w.i), "Kleine Amplitude, kurze Bodenkontakte. " + LANDUNG), sprung("weitsprung", WEIT, je([2, 2, 3, 3, 3], w.i), je([4, 4, 4, 5, 5], w.i), "Etwa 80 % deiner Weite, Landung zwei Sekunden halten, zurückgehen.")]
  if (w.teil === 2) return [pogo(3, 12, LANDUNG), sprung("weitsprung", WEIT, 3, 5, "Landung zwei Sekunden halten, zurückgehen."), sprung("einbeinsprung_vor", EIN_VOR, w.i < 3 ? 2 : 3, 2, "2 je Bein, Landung zwei Sekunden halten.")]
  if (w.phase === 2) return [pogo(2, 10, LANDUNG), sprung("seitliche_bounds", SERIE_SEIT, 3, 4, "Fortlaufend von Bein zu Bein, kurze Bodenkontakte."), sprung("weitsprung", WEIT, 2, 3, "Auf Weite, volle Pause, Landung stehen.")]
  if (w.phase === 3) return [sprung("pogo_einbeinig", "Einbeinige Pogo-Sprünge", 2, 6, "6 je Bein, steifes Sprunggelenk, kurzer Bodenkontakt. Nur beschwerdefrei: Bei Sehnenschmerz über 3 von 10 am Folgetag beidbeinig bleiben."), sprung("weitsprung_serie", "Weitsprünge in Serie", 3, 3, "Drei Sprünge am Stück mit kurzem Bodenkontakt. Reicht die Länge des Raums nicht, zwei am Stück."), pogo(2, 10)]
  return [sprung("weitsprung", WEIT, 4, 1, "Maximale Weite, volle Pause, Weite messen."), sprung("einbeinsprung_vor", EIN_VOR, 4, 1, "Je Satz 1 je Bein, auf Weite, Landung stehen."), pogo(2, 10)]
}

/** Freitag unter niedriger Decke: einbeinig und seitlich, Landen zuerst */
function spruengeFreitagFlach(w: Woche): PlanUebung[] {
  const snap = sprung("snap_down", "Snap-down", 2, 5, "Aus dem Zehenstand schnell in die Landeposition fallen, die Arme nur bis Kopfhöhe heben. " + LANDUNG)
  if (leicht(w)) return [snap, sprung("skater", SKATER, 2, 4, "Abwechselnd, Landung zwei Sekunden halten.")]
  if (w.teil === 1) return [snap, sprung("skater", SKATER, je([2, 3, 3, 3, 3], w.i), je([5, 5, 5, 5, 6], w.i), "Abwechselnd, Landung zwei Sekunden halten."), sprung("linienspruenge_seitlich", "Seitliche Linienhüpfer", je([1, 1, 2, 2, 2], w.i), je([10, 10, 8, 10, 10], w.i), "Flach und schnell über eine Linie.")]
  if (w.teil === 2) return [snap, sprung("skater", SKATER, 3, 5, "Abwechselnd, Landung halten."), sprung("linienspruenge_seitlich", "Seitliche Linienhüpfer", 2, 10), sprung("weitsprung", WEIT, 2, 3, "Nicht maximal, Landung zwei Sekunden halten.")]
  if (w.phase === 2) return [sprung("weitsprung", WEIT, 4, 3, "Landung halten."), sprung("einbeinsprung_vor", EIN_VOR, 3, 3), sprung("skater", SKATER, 2, 6)]
  if (w.phase === 3) return [sprung("seitliche_bounds", SERIE_SEIT, 3, 5, "Fortlaufend von Bein zu Bein, kurze Bodenkontakte."), sprung("einbeinsprung_vor", EIN_VOR, 3, 3, "Auf Rasen oder Matte."), sprung("weitsprung", WEIT, 3, 3)]
  return [sprung("weitsprung_serie", "Weitsprünge in Serie", 3, 3, "Drei Sprünge am Stück, Weite messen. Reicht die Länge des Raums nicht, zwei am Stück."), sprung("skater", SKATER, 2, 6), sprung("einbeinsprung_seitlich", EIN_SEIT, 3, 2, "2 je Bein, auf Weite, Landung stehen.")]
}

const LINIE = "Seitliche Linienhüpfer"

/**
 * Sehr niedrige Decke (unter etwa 2,30 m): nur flache Sprünge zur Seite. Gleiche Satzzahl wie in der hohen Fassung.
 * Dass sie allein die Sprunghöhe steigern, ist nicht belegt (keine Meta-Analyse nur zu seitlichen Sprüngen); die
 * Sprungkraft trägt hier vor allem das schwere, schnelle Kniebeugen und Kreuzheben (Meta-Analyse JSSM 2025).
 */
function spruengeMontagSeitlich(w: Woche): PlanUebung[] {
  const linie = (s: number, n: number, h?: string) => sprung("linienspruenge_seitlich", LINIE, s, n, h ?? "Flach und schnell über eine Linie, kurze Bodenkontakte. " + LANDUNG)
  if (leicht(w)) return [linie(2, 10), sprung("skater", SKATER, 2, 4, "Abwechselnd, Landung zwei Sekunden halten.")]
  if (w.teil === 1) return [linie(je([2, 3, 3, 3, 3], w.i), je([10, 10, 10, 10, 12], w.i)), sprung("skater", SKATER, je([2, 2, 3, 3, 3], w.i), je([4, 4, 4, 5, 5], w.i), "Abwechselnd, Landung zwei Sekunden halten, so weit wie die Decke es erlaubt flach bleiben.")]
  if (w.teil === 2) return [linie(3, 12), sprung("skater", SKATER, 3, 5, "Abwechselnd, Landung halten."), sprung("seitliche_bounds", SERIE_SEIT, w.i < 3 ? 2 : 3, 4, "Fortlaufend von Bein zu Bein, flach.")]
  if (w.phase === 2) return [linie(2, 12), sprung("seitliche_bounds", SERIE_SEIT, 3, 4, "Fortlaufend von Bein zu Bein, kurze Bodenkontakte."), sprung("skater", SKATER, 2, 4, "Auf Weite, volle Pause, Landung stehen.")]
  if (w.phase === 3) return [sprung("seitliche_bounds", SERIE_SEIT, 3, 6, "Fortlaufend, kurze Bodenkontakte."), sprung("skater", SKATER, 3, 4, "Auf Weite, Landung stehen."), linie(2, 12)]
  return [sprung("skater", SKATER, 4, 2, "Maximale Weite zur Seite, volle Pause, Landung stehen."), sprung("seitliche_bounds", SERIE_SEIT, 4, 3, "Auf Weite, volle Pause."), linie(2, 12)]
}

function spruengeFreitagSeitlich(w: Woche): PlanUebung[] {
  const linie = (s: number, n: number) => sprung("linienspruenge_seitlich", LINIE, s, n, "Flach und schnell über eine Linie.")
  if (leicht(w)) return [sprung("skater", SKATER, 2, 4, "Abwechselnd, Landung zwei Sekunden halten. " + LANDUNG), linie(2, 10)]
  if (w.teil === 1) return [sprung("skater", SKATER, 2, 4, "Abwechselnd, Landung zwei Sekunden halten. " + LANDUNG), sprung("seitliche_bounds", SERIE_SEIT, je([2, 3, 3, 3, 3], w.i), je([4, 4, 4, 4, 5], w.i), "Fortlaufend von Bein zu Bein, flach."), linie(je([1, 1, 2, 2, 2], w.i), 10)]
  // Drei Übungen statt vier (mehr flache Sprünge zur Seite gibt es nicht), gleiche Zahl an Sätzen
  if (w.teil === 2) return [sprung("skater", SKATER, 2, 5, LANDUNG), sprung("seitliche_bounds", SERIE_SEIT, 4, 5, "Fortlaufend von Bein zu Bein, flach."), linie(3, 12)]
  if (w.phase === 2) return [sprung("skater", SKATER, 4, 3, "Auf Weite, Landung halten."), sprung("seitliche_bounds", SERIE_SEIT, 3, 4), linie(2, 12)]
  if (w.phase === 3) return [sprung("seitliche_bounds", SERIE_SEIT, 3, 6, "Fortlaufend, kurze Bodenkontakte."), sprung("skater", SKATER, 3, 4, "Auf Rasen oder Matte."), linie(3, 12)]
  return [sprung("seitliche_bounds", SERIE_SEIT, 3, 4, "Auf Weite, volle Pause."), sprung("skater", SKATER, 2, 6), linie(3, 12)]
}

function spruengeMontag(w: Woche): PlanUebung[] {
  const hoch = spruengeMontagHoch(w)
  if (allePassen(w, hoch)) return hoch
  const flach = spruengeMontagFlach(w)
  return allePassen(w, flach) ? flach : spruengeMontagSeitlich(w)
}

function spruengeFreitag(w: Woche): PlanUebung[] {
  const hoch = spruengeFreitagHoch(w)
  if (allePassen(w, hoch)) return hoch
  const flach = spruengeFreitagFlach(w)
  return allePassen(w, flach) ? flach : spruengeFreitagSeitlich(w)
}

function spruengeMontagHoch(w: Woche): PlanUebung[] {
  if (leicht(w)) return [sprung("pogo_spruenge", "Pogo-Sprünge", 2, 10, LANDUNG), sprung("box_sprung", "Sprung auf die Box", 2, 3, "Absteigen, nicht abspringen.")]
  if (w.teil === 1) return [sprung("pogo_spruenge", "Pogo-Sprünge", je([2, 3, 3, 3, 3], w.i), je([10, 10, 10, 10, 12], w.i), "Kleine Amplitude, kurze Bodenkontakte. " + LANDUNG), sprung("box_sprung", "Sprung auf die Box", je([2, 2, 3, 3, 3], w.i), je([4, 4, 4, 5, 5], w.i), "Mittlere Höhe, absteigen, nicht abspringen.")]
  if (w.teil === 2) return [sprung("pogo_spruenge", "Pogo-Sprünge", 3, 12, LANDUNG), sprung("box_sprung", "Sprung auf die Box", 3, 5, "Absteigen, nicht abspringen."), sprung("strecksprung", "Strecksprung", w.i < 3 ? 2 : 3, 4, "Landung zwei Sekunden halten.")]
  if (w.phase === 2) return [sprung("pogo_spruenge", "Pogo-Sprünge", 2, 10, LANDUNG), sprung("hocksprung", "Hocksprung", 3, 4, "Wie über eine niedrige Hürde, nach jeder Landung kurz stabil stehen."), sprung("box_sprung", "Sprung auf die Box", 2, 3, "Hohe Box, absteigen.")]
  if (w.phase === 3) return [sprung("drop_jump", "Niedersprung mit Absprung", 3, 4, "Aus 20 bis 30 cm, kurzer Bodenkontakt. Nur beschwerdefrei: Bei Sehnenschmerz über 3 von 10 am Folgetag stattdessen nur landen (Niedersprung mit Landung)."), sprung("box_sprung", "Sprung auf die Box", 3, 3, "Absteigen."), sprung("pogo_spruenge", "Pogo-Sprünge", 2, 10)]
  return [sprung("box_sprung", "Sprung auf die Box", 4, 1, "Maximale Höhe, volle Pause, absteigen."), sprung("weitsprung", "Weitsprung aus dem Stand", 4, 1, "Auf Weite, Landung stehen."), sprung("pogo_spruenge", "Pogo-Sprünge", 2, 10)]
}

function spruengeFreitagHoch(w: Woche): PlanUebung[] {
  if (leicht(w)) return [sprung("snap_down", "Snap-down", 2, 5, LANDUNG), sprung("squat_jump_pause", "Squat Jump aus der Hocke", 2, 4)]
  if (w.teil === 1) return [sprung("snap_down", "Snap-down", 2, 5, "Aus dem Zehenstand schnell in die Landeposition fallen. " + LANDUNG), sprung("squat_jump_pause", "Squat Jump aus der Hocke", je([2, 3, 3, 3, 3], w.i), je([5, 5, 5, 5, 6], w.i)), sprung("linienspruenge_seitlich", "Seitliche Linienhüpfer", je([1, 1, 2, 2, 2], w.i), je([10, 10, 8, 10, 10], w.i), "Flach und schnell über eine Linie.")]
  if (w.teil === 2) return [sprung("snap_down", "Snap-down", 2, 5, LANDUNG), sprung("squat_jump_pause", "Squat Jump aus der Hocke", 3, 5), sprung("linienspruenge_seitlich", "Seitliche Linienhüpfer", 2, 10), sprung("weitsprung", "Weitsprung aus dem Stand", 2, 3, "Nicht maximal, Landung zwei Sekunden halten.")]
  if (w.phase === 2) return [sprung("weitsprung", "Weitsprung aus dem Stand", 4, 3, "Landung halten."), sprung("einbeinsprung_vor", "Einbeinsprung nach vorn mit Halten", 3, 3), sprung("skater", "Skater-Sprung mit Halten", 2, 6)]
  if (w.phase === 3) return [sprung("hocksprung", "Hocksprung", 3, 5, "Fortlaufend, kurze Bodenkontakte."), sprung("einbeinsprung_vor", "Einbeinsprung nach vorn mit Halten", 3, 3, "Auf Rasen oder Matte."), sprung("weitsprung", "Weitsprung aus dem Stand", 3, 3)]
  return [sprung("weitsprung_serie", "Weitsprünge in Serie", 3, 3, "Drei Sprünge am Stück, Weite messen."), sprung("skater", "Skater-Sprung mit Halten", 2, 6), sprung("strecksprung", "Strecksprung", 3, 3, "Maximale Höhe, volle Pause.")]
}

// ---------- Die fünf Tage ----------

/**
 * Supersatz: beide Übungen abwechselnd, mit gleich vielen Sätzen (Wunsch des Inhabers, 16.12.2026). Welche Zahl gilt,
 * ist eine praktische Entscheidung, keine Studienfrage (gezählt werden die Sätze je Muskel und Woche, Schoenfeld 2017,
 * Pelland 2025; gleiche oder ungleiche Satzzahl im Supersatz wurde nie verglichen). Eigene Ableitung: „mehr“ hebt die
 * kleine, wenig ermüdende Übung auf die höhere Zahl (Face Pull, Flys, Seitheben); „weniger“ behält eine bewusste
 * Kürzung bei (schwere Beine, Hauptübung, Phase 4).
 */
const paar = (g: string, a: PlanUebung, b: PlanUebung, pause: number, zahl: "mehr" | "weniger" = "mehr"): PlanUebung[] => {
  const n = zahl === "mehr" ? Math.max(a.saetze, b.saetze) : Math.min(a.saetze, b.saetze)
  return [
    { ...a, saetze: n, gruppe: g, pause_s: pause },
    { ...b, saetze: n, gruppe: g, pause_s: pause },
  ]
}

const TEMPO_WADE = "Schwer und langsam: 3 Sekunden hoch, 3 Sekunden runter, volle Bewegung. Das baut die Achillessehne für Laufen und Springen auf."
const DROP = "Letzter Satz als Dropsatz: zweimal Gewicht senken und ohne Pause weiter."
/** Klimmzug-Test: Woche 1, dann alle vier Wochen (montags, frisch): ein Satz, daraus rechnen sich die Sätze danach */
export const klimmzugTest = (nr: number) => nr % 4 === 1

/**
 * Schwere Klimmzüge am Montag. Wer im Test unter 8 schafft, kann keine Sätze mit 5 bis 7 Wiederholungen: dann viele
 * kurze Sätze ohne Gewicht und Negative für mehr Umfang. Welche Methode die Zahl am schnellsten steigert, ist offen
 * (randomisierter Vergleich ohne Unterschied zwischen normalen, beschwerten und Negativ-Klimmzügen); belegt ist nur,
 * dass mehr Sätze mehr Kraft bringen (Pelland 2025). Die Schwelle 8 ist eigene Ableitung.
 */
const KLIMMZUG_SCHWER = (p: number) =>
  "Unter 8 Klimmzügen im letzten Test: ohne Zusatzgewicht (0 kg eintragen), 2 bis 3 sauber je Satz und nach dem letzten Satz 2 Negative (oben starten, in 3 bis 5 Sekunden ablassen). Ab 8: Kurzhantel zwischen den Füßen oder Scheibe am Gurt, so viel, dass die Sätze bei " +
  (p === 1 ? "5 bis 7" : p === 3 ? "4 bis 6" : "3 bis 5") +
  " Wiederholungen liegen; sind alle am oberen Ende sauber, 2 kg mehr."

const KLIMMZUG_ANTEIL = (w: Woche) => (w.phase === 1 ? "50 bis 60 %" : w.phase === 4 ? "etwa 60 %" : "60 bis 70 %") + " deiner Maximalzahl"
/**
 * Dieselben Anteile als Zahl: Die Wiederholungen je Satz rechnen sich aus dem letzten Test (bei 3 Klimmzügen 1 bis 2).
 * Etwa die Hälfte der möglichen Wiederholungen je Satz steigert die Zahl mindestens so gut wie Sätze nahe am
 * Versagen (Sánchez-Moreno et al. 2020, kleine randomisierte Studie mit Geübten, Abbruch bei 25 statt 50 % Geschwindigkeitsverlust).
 */
const KLIMMZUG_ZAHL = (w: Woche): [number, number] => (w.phase === 1 ? [0.5, 0.6] : w.phase === 4 ? [0.6, 0.6] : [0.6, 0.7])

function tagA(w: Woche): PlanUebung[] {
  const r = reserve(w)
  const p = w.phase
  const klimm = klimmzugTest(w.nr)
    ? ue("klimmzug", "Klimmzug im Obergriff (Test)", 1, 1, 25, { rir: 0, text: "max.", warm: "1", hinweis: "Maximalzahl strikt: aus dem gestreckten Hang bis Kinn über die Stange, ohne Schwung. Die Zahl merken: Mittwoch und Donnerstag rechnen ihre Sätze daraus." })
    : ue("klimmzug_gewicht", "Klimmzug, schwer", saetzeIn(w, 4), 2, p === 1 ? 7 : p === 3 ? 6 : 5, { rir: Math.max(1, r), warm: "1", hinweis: KLIMMZUG_SCHWER(p) })
  const schraeg = ue("schraegbankdruecken_kh", "Schrägbankdrücken mit Kurzhanteln", saetzeIn(w, p === 4 ? 2 : 3), p === 2 || p === 4 ? 6 : 8, p === 2 || p === 4 ? 10 : 12, { rir: Math.max(1, r - 1), warm: "1" })
  const wade = ue("wadenheben", "Wadenheben einbeinig", saetzeIn(w, p === 4 ? 2 : 3), p === 2 ? 6 : 8, p === 2 ? 8 : 10, { rir: Math.max(1, r), hinweis: TEMPO_WADE })
  const seit = ue("seitheben_kabel_einarmig", "Seitheben am Kabel", saetzeIn(w, 3), 12, p === 3 ? 20 : 15, { rir: Math.max(0, r - 1) })
  const aus: PlanUebung[] = [...handstand(w, 4), lSitz(w), ...spruengeMontag(w), ...hauptuebung(w, "kniebeuge"), ...(klimmzugTest(w.nr) ? [{ ...klimm, pause_s: 180 }, { ...schraeg, pause_s: 90 }] : paar("A", klimm, schraeg, 90, "weniger"))]
  if (p === 1 || p === 3) aus.push(...paar("B", wade, seit, 60))
  else aus.push({ ...wade, pause_s: 60 })
  return aus
}

function tagB(w: Woche): PlanUebung[] {
  const r = reserve(w)
  const p = w.phase
  const hip = ue("hip_thrust_lh", "Hip Thrust mit Langhantel", saetzeIn(w, p >= 3 ? 2 : 3), p === 1 ? 8 : 6, p === 1 ? 12 : 10, { rir: Math.max(2, r), warm: "1", hinweis: "Mittelschwer, kein Muskelkater-Reiz: Morgen sind die Laufintervalle." })
  const rudern = p === 2 ? ue("rudern_kh_brust", "Brustgestütztes Rudern mit Kurzhanteln", saetzeIn(w, 3), 8, 10, { rir: Math.max(1, r - 1), warm: "1" }) : ue("rudern_kabel", "Rudern am Kabelzug sitzend", saetzeIn(w, 3), p === 4 ? 8 : 10, p === 4 ? 10 : 12, { rir: Math.max(1, r - 1), warm: "1" })
  const n = saetzeIn(w, p === 1 || p === 3 ? 3 : 2)
  const curl = ue("bizeps_kh", "Bizepscurls mit Kurzhanteln", n, p === 2 ? 8 : 10, p === 2 ? 12 : 15, { rir: Math.max(0, r - 1), hinweis: leicht(w) ? undefined : DROP })
  const trizeps = ue("trizeps_ueberkopf_seil", "Trizepsstrecken über Kopf", n, p === 2 ? 8 : 10, p === 2 ? 12 : 15, { rir: Math.max(0, r - 1), hinweis: leicht(w) ? undefined : DROP })
  const aus: PlanUebung[] = [frontLever(w, 5), ...muscleUp(w, false), ...hauptuebung(w, "bank"), ...paar("A", hip, rudern, 90, "weniger")]
  // Phase 3: zusätzlicher Supersatz für Brust und Rücken
  if (p === 3) aus.push(...paar("C", ue("schraegbankdruecken_kh", "Schrägbankdrücken mit Kurzhanteln", saetzeIn(w, 3), 8, 12, { rir: 1 }), ue("latzug", "Latzug, weiter Griff", saetzeIn(w, 3), 8, 12, { rir: 1 }), 75))
  aus.push(...paar("B", curl, trizeps, 60))
  if (p === 1) aus.push(ue("pallof_kabel", "Pallof Press am Kabelzug", saetzeIn(w, 2), 10, 10, { rir: 2, pause: 30, hinweis: "10 je Seite." }))
  else if (p === 2) aus.push(halten("hollow_hold", "Hollow Body Hold", saetzeIn(w, 3), 25, { pause: 30 }))
  return aus
}

function tagC(w: Woche): PlanUebung[] {
  const r = reserve(w)
  const p = w.phase
  const dips =
    p === 1
      ? ue("dips_brust", "Dips an der Dip-Station", saetzeIn(w, 3), 6, w.teil === 1 ? 10 : 12, { rir: Math.max(2, r), warm: "1", hinweis: "Bis der Oberarm waagerecht ist, 2 Sekunden ablassen, nie bis zum Versagen." })
      : ue("dips_gewicht", "Dips mit Zusatzgewicht", saetzeIn(w, p === 4 ? 3 : 4), p === 3 ? 5 : p === 4 ? 3 : 4, p === 3 ? 8 : p === 4 ? 5 : 6, { rir: 2, warm: "1", hinweis: "Bis der Oberarm waagerecht ist, 2 Sekunden ablassen." })
  const latzug = ue("latzug", "Latzug, weiter Griff", saetzeIn(w, p === 3 ? 4 : 3), p === 1 ? 10 : p === 3 ? 8 : 6, p === 1 || p === 3 ? 12 : 10, { rir: Math.max(1, r - 1), warm: "1" })
  const klimm = ue("klimmzug", "Klimmzug im Obergriff", saetzeIn(w, w.teil === 1 || p === 4 ? 4 : 5), 1, 10, { rir: Math.max(2, r), text: KLIMMZUG_ANTEIL(w), maxWdh: KLIMMZUG_ZAHL(w), hinweis: "Jeder Satz mit " + KLIMMZUG_ANTEIL(w) + ", gerechnet aus dem letzten Test. Klimmzüge kommen vor dem Latzug, damit die Zahl frisch erreichbar ist. Alle vier Wochen montags die Maximalzahl neu testen. Ziehen Ellbogen oder Schulter, einen Satz weglassen statt durchbeißen." })
  const face = ue("face_pull", "Face Pull am Kabel", saetzeIn(w, p === 2 || p === 4 ? 2 : 3), 12, 15, { rir: 1 })
  const seit = ue("seitheben", "Seitheben mit Kurzhanteln", saetzeIn(w, p === 3 ? 3 : 2), 12, 20, { rir: Math.max(0, r - 1), pause: 60, hinweis: leicht(w) ? undefined : DROP })
  const aus: PlanUebung[] = [...handstand(w, 4), ringstuetz(w), ...paar("A", klimm, face, 90), ...paar("B", dips, latzug, 90)]
  if (p === 2) aus.push(...paar("C", ue("knieheben_haengend", "Knieheben im Hang", saetzeIn(w, 3), 8, 12, { rir: 1 }), seit, 60))
  else if (p === 4) aus.push(seit)
  else aus.push(...paar("C", ue("hammercurl", "Hammercurls", saetzeIn(w, p === 3 ? 3 : 2), p === 3 ? 10 : 12, 15, { rir: Math.max(0, r - 1) }), ue("trizeps_kabel_seil", "Trizepsdrücken am Seil", saetzeIn(w, p === 3 ? 3 : 2), p === 3 ? 10 : 12, 15, { rir: Math.max(0, r - 1) }), 45), seit)
  return aus
}

function tagD(w: Woche): PlanUebung[] {
  const r = reserve(w)
  const p = w.phase
  const front = ue("frontkniebeuge_lh", "Frontkniebeuge", saetzeIn(w, p >= 3 ? 2 : 3), p === 1 ? 6 : p === 2 ? 4 : 5, p === 1 ? 8 : p === 2 ? 6 : 5, { rir: p === 1 ? 3 : 2, warm: "2", hinweis: "Mittelschwer, flache Schuhe, ohne Fersenerhöhung. Gestern waren Intervalle, morgen sind Kreuzheben und Sprünge." })
  const unter = ue("klimmzug_untergriff", "Klimmzug im Untergriff", saetzeIn(w, w.teil === 1 || p === 4 ? 3 : 4), 1, 10, { rir: Math.max(2, r), text: KLIMMZUG_ANTEIL(w), maxWdh: KLIMMZUG_ZAHL(w), basis: "klimmzug", hinweis: "Jeder Satz mit " + KLIMMZUG_ANTEIL(w) + ", gerechnet aus dem letzten Test im Obergriff." })
  const wade = ue("wadenheben_sitzend_kh", "Wadenheben sitzend", saetzeIn(w, p === 4 ? 2 : 3), p === 2 ? 10 : 12, 15, { rir: 1, hinweis: "Kurzhanteln oder Scheibe auf den Knien, unten kurz dehnen." })
  const aus: PlanUebung[] = [frontLever(w, p === 2 ? 4 : 5), ...muscleUp(w, true), ...hauptuebung(w, "ueberkopf"), ...paar("A", front, unter, 120, "weniger")]
  if (p === 1) aus.push(...paar("B", ue("bulgarisch_kh", "Bulgarische Split-Kniebeuge", saetzeIn(w, 2), 8, 10, { rir: 3, hinweis: "Leicht bleiben, morgen sind Sprünge." }), wade, 60, "weniger"))
  else if (p === 4) aus.push({ ...wade, pause_s: 60 })
  else aus.push(...paar("B", wade, ue("seitheben_kabel_einarmig", "Seitheben am Kabel", saetzeIn(w, 3), p === 3 ? 12 : 10, p === 3 ? 20 : 15, { rir: 1 }), 60))
  return aus
}

function tagE(w: Woche): PlanUebung[] {
  const r = reserve(w)
  const p = w.phase
  const pause =
    p === 1
      ? pz("bankdruecken_lh_pause", "Bankdrücken mit Pause", saetzeIn(w, 3), 7, je([65, 67.5, 67.5, 70, 70, 72.5], w.i), Math.max(2, r), { basis: "bankdruecken_lh", warm: "2", pause_brust: true })
      : p === 2
        ? pz("bankdruecken_lh_pause", "Bankdrücken mit Pause", saetzeIn(w, 3), 5, je([72.5, 75, 75, 77.5, 77.5, 80], w.i), 2, { basis: "bankdruecken_lh", warm: "2", pause_brust: true })
        : p === 3
          ? pz("bankdruecken_lh_pause", "Bankdrücken mit Pause", saetzeIn(w, 3), 7, 70, 2, { basis: "bankdruecken_lh", warm: "2", pause_brust: true })
          : pz("bankdruecken_lh_pause", "Bankdrücken mit Pause", saetzeIn(w, 2), 4, je([77.5, 77.5, 80, 80, 82.5], w.i), 2, { basis: "bankdruecken_lh", warm: "2", pause_brust: true })
  const rudern = p === 2 ? ue("rudern_kabel", "Rudern am Kabelzug sitzend", saetzeIn(w, 3), 8, 10, { rir: 1 }) : ue("rudern_kh", "Einarmiges Rudern mit Kurzhantel", saetzeIn(w, 3), p === 4 ? 8 : 10, p === 4 ? 10 : 12, { rir: Math.max(1, r - 1), hinweis: "Bei schlechter Erholung fällt diese Übung als erste weg." })
  const nordic = ue("nordic", "Nordic Ham Curl", saetzeIn(w, p === 2 ? 3 : 2), 3, p === 1 ? 5 : 4, { rir: 2, hinweis: "Nur langsam ablassen, mit den Händen abfangen und zurückdrücken." })
  const fly = ue("kabel_flys_mitte", "Kabel-Flys auf Brusthöhe", saetzeIn(w, 2), p === 2 ? 10 : 12, 15, { rir: 1 })
  const aus: PlanUebung[] = [...handstand(w, 3), frontLever(w, 3), ...spruengeFreitag(w), ...hauptuebung(w, "kreuzheben"), ...paar("A", pause, rudern, p === 2 ? 120 : 90, "weniger")]
  if (p === 3) aus.push(...paar("C", ue("schraegbankdruecken_kh", "Schrägbankdrücken mit Kurzhanteln", saetzeIn(w, 3), 10, 12, { rir: 1 }), ue("latzug_untergriff", "Latzug, Untergriff", saetzeIn(w, 3), 10, 12, { rir: 1 }), 75), { ...nordic, pause_s: 60 })
  else if (p === 4) aus.push({ ...nordic, pause_s: 60 })
  else aus.push(...paar("B", nordic, fly, 60))
  return aus
}

// ---------- Läufe (als Hinweis am Mittwoch und Freitag; gemessen wird mit der Uhr) ----------

/** Lauf B, mittwochs mittags, höchstens 40 Minuten */
export function laufB(nr: number): string {
  const w = wocheVon(nr)
  if (nr <= 3) return "25 bis 30 Minuten locker, am Ende 6 Steigerungen über je 20 Sekunden"
  if (nr <= 5) return "10 Minuten einlaufen, 10 × 30 Sekunden zügig und 30 Sekunden locker traben, 2 Minuten gehen"
  if (nr === 6) return "25 Minuten locker und 4 Steigerungen (Entlastung)"
  if (nr <= 9) return "10 Minuten einlaufen, 2 Serien mit " + (nr === 7 ? 8 : 10) + " × 15 Sekunden zügig und 15 Sekunden locker, dazwischen 3 Minuten traben"
  if (nr <= 12) return "10 Minuten einlaufen, 5 × 2 Minuten bei 90 bis 95 % der maximalen Herzfrequenz, dazwischen 2 Minuten traben"
  if (quartalsende(nr)) return "25 bis 30 Minuten locker auf der gewohnten flachen Strecke, Puls und Zeit notieren (leichtere Woche)"
  if (nr <= 18) return "10 Minuten einlaufen, " + (nr <= 15 ? "6 × 2 Minuten" : "4 × 3 Minuten") + " bei 90 bis 95 % der maximalen Herzfrequenz, 2 bis 3 Minuten traben"
  if (nr === 19) return "10 Minuten einlaufen, 10 × 30 Sekunden zügig und 30 Sekunden locker (Entlastung)"
  if (nr <= 22) return "6 Minuten einlaufen, 4 kurze Bergsprints (8 bis 10 Sekunden, 90 Sekunden Pause, der erste nur zu 80 %), dann 5 × 3 Minuten bei 90 bis 95 % mit 2 Minuten Trabpause"
  if (nr <= 25) return "10 Minuten einlaufen, 4 × 4 Minuten bei 90 bis 95 % der maximalen Herzfrequenz, 3 Minuten traben, ohne Sprints"
  if (w.art === "deload") return "10 Minuten einlaufen, 3 × 3 Minuten zügig (Entlastung)"
  if (nr <= 38) return nr % 5 === 0 ? "8 Minuten einlaufen, 5 × 3 Minuten bei 90 bis 95 %, 2 Minuten traben" : "10 Minuten einlaufen, 4 × 4 Minuten bei 90 bis 95 % der maximalen Herzfrequenz, 3 Minuten traben"
  return nr % 2 === 0 ? "10 Minuten einlaufen, 4 × 4 Minuten bei 90 bis 95 % (Erhalt)" : "8 Minuten einlaufen, 5 × 3 Minuten bei 90 bis 95 % (Erhalt)"
}

/** Lauf A am Wochenende: Minuten locker */
export function laufA(nr: number): number {
  const w = wocheVon(nr)
  if (w.art === "deload") return w.phase === 1 ? 30 : 35
  if (nr <= 5) return je([35, 37, 40, 40, 40], nr - 1)
  if (nr <= 12) return je([42, 43, 45, 45, 45, 45], nr - 7)
  if (nr <= 18) return je([45, 47, 48, 50, 50], nr - 14)
  if (nr <= 25) return je([50, 50, 50, 52, 54, 55], nr - 20)
  if (nr <= 38) return nr <= 29 ? 55 : 60
  return 55
}

// ---------- Plan zusammensetzen ----------

const TITEL = ["A · Kniebeuge, Klimmzug, Sprünge", "B · Bankdrücken, Hüfte, Rudern", "C · Oberkörper: Dips und Zug", "D · Überkopfdrücken, Frontkniebeuge", "E · Kreuzheben, Sprünge, Bankdrücken"]

function hinweisVon(w: Woche, tag: number): string | undefined {
  const teile: string[] = []
  if (w.nr === 1 && tag === 0) teile.push("Woche 1 ist der Einstieg: bewusst leicht. Wer mag, hält Ausgangswerte im Fitness-Check fest (" + [passt(w, "weitsprung") ? "Weitsprung" : "", passt(w, "strecksprung") ? "Sprunghöhe" : "", "Taille"].filter((x) => !!x).join(", ") + ").")
  if (w.art === "deload" && tag === 0) teile.push("Leichtere Woche: gleiches Gewicht, etwa halb so viele Sätze, mehr Reserve. Nichts nachholen. Fühlst du dich frisch und nichts zwickt, darfst du die Tage dieser Woche auch auslassen („Diesen Plantag auslassen“): Der Nutzen leichter Wochen ist Erfahrungswissen, nicht belegt.")
  if (quartalsende(w.nr) && tag === 0) teile.push("Quartalsende: TrainMe berechnet diese Woche deine Maxima neu, als Mittel der besten drei schweren Einheiten der letzten sechs Wochen. Die nächsten zwölf Wochen rechnen damit.")
  if (tag === 2) teile.push("Lauf heute Mittag (höchstens 40 Minuten, mindestens 6 Stunden vor dieser Einheit): " + laufB(w.nr) + ".")
  if (tag === 4) teile.push("Lauf am Wochenende: " + laufA(w.nr) + " Minuten locker im Sprechtempo. Kein Lauf mehr als 10 % länger als dein längster der letzten 30 Tage.")
  return teile.length ? teile.join(" ") : undefined
}

/**
 * Alle Tage des Jahresplans, nummeriert ab ab + 1 (fünf je Woche, Montag bis Freitag). decke: niedrigste Decke der
 * Trainingsorte in cm; ohne Angabe der Plan ohne Einschränkung.
 */
export function jahresplanTage(ab = 0, decke?: number, ringe?: boolean): PlanTag[] {
  const aus: PlanTag[] = []
  for (let nr = 1; nr <= JAHRESPLAN_WOCHEN; nr++) {
    const w: Woche = { ...wocheVon(nr), decke, ...(ringe === false ? { ringe } : {}) }
    const tage = [tagA(w), tagB(w), tagC(w), tagD(w), tagE(w)].map(gruppenAngleichen)
    tage.forEach((uebungen, t) => {
      const tag: PlanTag = { nr: ab + aus.length + 1, titel: TITEL[t], woche: nr, abschnitt: abschnittVon(w), uebungen }
      const h = hinweisVon(w, t)
      if (h) tag.hinweis = h
      aus.push(tag)
    })
  }
  return aus
}

/**
 * Übungen einer Gruppe laufen als Runde (Supersatz, Turnblock): alle mit gleich vielen Sätzen, sonst zeigt der Plan
 * eine andere Zahl, als das Training dann durchläuft. Die größte Zahl gilt (so lief die Runde bisher schon).
 */
function gruppenAngleichen(uebungen: PlanUebung[]): PlanUebung[] {
  const max = new Map<string, number>()
  for (const u of uebungen) if (u.gruppe) max.set(u.gruppe, Math.max(max.get(u.gruppe) ?? 0, u.saetze))
  return uebungen.map((u) => (u.gruppe && max.get(u.gruppe)! !== u.saetze ? { ...u, saetze: max.get(u.gruppe)! } : u))
}

/** Fassung des Plans; steigt, wenn sich Inhalte ändern, die laufende Pläne übernehmen sollen */
export const JAHRESPLAN_FASSUNG = 7

/**
 * Niedrigste Decke der Orte, an denen laut Wochenplan trainiert wird (sonst die des ersten Orts). Der Plan läuft
 * fortlaufend und kann auf jeden Trainingstag fallen, deshalb zählt der niedrigste Raum.
 */
export function planDecke(d: Pick<Daten, "profil">): number | undefined {
  const p = d.profil
  if (!p || !p.orte?.length) return undefined
  const genutzt = (p.woche || []).filter((t) => t.art === "training").map((t) => p.orte[t.ort ?? 0])
  const orte = (genutzt.some((o) => !!o) ? genutzt : [p.orte[0]]).filter((o) => !!o)
  const hoehen = orte.map((o) => o.deckenhoehe_cm).filter((x) => x > 0)
  return hoehen.length ? Math.min(...hoehen) : undefined
}

/**
 * Hängen an den Trainingsorten Ringe an Decke oder Balken? false nur, wenn Orte eingetragen sind und keiner sie hat;
 * ohne Profil gilt der Plan ohne Einschränkung (undefined).
 */
export function planRinge(d: Pick<Daten, "profil">): boolean | undefined {
  const p = d.profil
  if (!p || !p.orte?.length) return undefined
  const genutzt = (p.woche || []).filter((t) => t.art === "training").map((t) => p.orte[t.ort ?? 0])
  const orte = (genutzt.some((o) => !!o) ? genutzt : [p.orte[0]]).filter((o) => !!o)
  return orte.some((o) => (o.geraete || []).includes("ringe_decke")) ? undefined : false
}

/** Stelle in plan.tage, an der die 52 Wochen beginnen; -1, wenn sie nicht vollständig drin stehen */
function jahresplanBeginn(tage: PlanTag[]): number {
  const n = JAHRESPLAN_WOCHEN * TITEL.length
  for (let i = 0; i + n <= tage.length; i++) {
    const a = tage[i]
    const z = tage[i + n - 1]
    if (a.woche === 1 && a.titel === TITEL[0] && z.woche === JAHRESPLAN_WOCHEN && z.titel === TITEL[TITEL.length - 1] && z.nr - a.nr === n - 1) return i
  }
  return -1
}

/** Läuft ein Jahresplan, dessen offene Tage nicht zu dieser Fassung oder zur Deckenhöhe passen? */
export function jahresplanVeraltet(d: Pick<Daten, "profil" | "eigenerPlan">): boolean {
  const plan = d.eigenerPlan
  return !!plan && plan.quelle === "jahresplan" && !(plan.fassung === JAHRESPLAN_FASSUNG && plan.decke_cm === planDecke(d) && plan.ringe === planRinge(d))
}

/**
 * Laufenden Jahresplan auf den Stand dieser Fassung und der Deckenhöhe bringen: Offene Tage werden neu erzeugt,
 * erledigte Tage, Protokoll und Maxima bleiben. Gibt zurück, wie viele offene Tage sich geändert haben.
 */
export function jahresplanAnpassen(d: Daten): number {
  const plan = d.eigenerPlan
  if (!plan || !jahresplanVeraltet(d)) return 0
  const decke = planDecke(d)
  const i = jahresplanBeginn(plan.tage)
  let anders = 0
  if (i >= 0) {
    const ab = letzterPlanTag(d)
    const neu = jahresplanTage(plan.tage[i].nr - 1, decke, planRinge(d))
    plan.tage = plan.tage.map((t, k) => {
      const n = neu[k - i]
      if (!n || n.nr !== t.nr || t.nr <= ab) return t
      if (JSON.stringify(n) !== JSON.stringify(t)) anders++
      return n
    })
  }
  plan.fassung = JAHRESPLAN_FASSUNG
  if (decke === undefined) delete plan.decke_cm
  else plan.decke_cm = decke
  const ringe = planRinge(d)
  if (ringe === undefined) delete plan.ringe
  else plan.ringe = ringe
  return anders
}

/** Offene Tage des Jahresplans im Plan */
export function jahresplanOffen(d: Daten): number {
  const plan = d.eigenerPlan
  if (!plan || plan.quelle !== "jahresplan") return 0
  const ab = letzterPlanTag(d)
  return plan.tage.filter((t) => t.nr > ab).length
}

/** Zeitraum, aus dem das Maximum berechnet wird */
export const MAXIMUM_FENSTER_TAGE = 42
/** So viele der besten Einheiten gehen ins Mittel ein */
export const MAXIMUM_EINHEITEN = 3

const HAUPT_IDS = Object.values(HEBEN).map((h) => h.id)

/**
 * Berechnetes Maximum einer Übung: Mittel der besten drei Einheiten der letzten sechs Wochen. Je Einheit zählen nur
 * schwere Sätze (bis 6 Wiederholungen, höchstens 3 im Tank); gibt es keine, alle Sätze bis 10 Wiederholungen. Auf
 * 0,5 kg gerundet, 0 ohne verwertbare Sätze.
 */
export function berechnetesMaximum(d: Daten, id: string, heute: string): number {
  const ab = new Date(Date.parse(heute + "T12:00:00Z") - MAXIMUM_FENSTER_TAGE * 86400000).toISOString().slice(0, 10)
  // Dieselbe Übung kann an einem Tag zweimal im Plan stehen (schwerer Satz und Sätze danach): eine Einheit
  const jeTag = new Map<string, Satz[]>()
  for (const p of d.protokoll) if (p.uebung === id && p.datum > ab && p.datum <= heute) jeTag.set(p.datum, [...(jeTag.get(p.datum) || []), ...p.saetze])
  const werte = (schwer: boolean) =>
    Array.from(jeTag.values())
      .map((saetze) => belastbaresE1rm(saetze.filter((s) => !!s.last && s.wdh > 0 && (schwer ? s.wdh <= 6 && (s.rir ?? 0) <= 3 : s.wdh <= 10))))
      .filter((x) => x > 0)
      .sort((a, b) => b - a)
  let w = werte(true)
  if (!w.length) w = werte(false)
  if (!w.length) return 0
  const beste = w.slice(0, MAXIMUM_EINHEITEN)
  return Math.round((beste.reduce((s, x) => s + x, 0) / beste.length) * 2) / 2
}

/** Maximum einer Hauptübung auf den berechneten Wert setzen. Dauerhaft getauschte Übungen rechnen nicht in Prozent. */
function maximumSetzen(d: Daten, id: string, heute: string): { id: string; alt: number | null; neu: number } | null {
  if (d.ersatz?.[id]) return null
  const neu = berechnetesMaximum(d, id, heute)
  if (neu <= 0) return null
  const alt = d.maxwerte?.[id]?.kg ?? null
  d.maxwerte = { ...(d.maxwerte || {}), [id]: { kg: neu, datum: heute } }
  return { id, alt, neu }
}

/**
 * Jahresplan starten: Alle offenen Tage des bisherigen Plans fallen weg, die 52 Wochen kommen dahinter. Erledigte Tage
 * und das Protokoll bleiben. Die Maxima der Hauptübungen werden aus den letzten sechs Wochen berechnet (ohne
 * verwertbare Sätze bleibt das eingetragene). Gibt zurück, wie viele offene Tage ersetzt wurden.
 */
export function jahresplanStarten(d: Daten, heute: string): number {
  const ab = letzterPlanTag(d)
  const alt = d.eigenerPlan?.tage ?? []
  const bleibt = alt.filter((t) => t.nr <= ab)
  const decke = planDecke(d)
  const ringe = planRinge(d)
  d.eigenerPlan = { name: JAHRESPLAN, quelle: "jahresplan", start: heute, tage: [...bleibt, ...jahresplanTage(ab, decke, ringe)], fassung: JAHRESPLAN_FASSUNG }
  if (decke !== undefined) d.eigenerPlan.decke_cm = decke
  if (ringe !== undefined) d.eigenerPlan.ringe = ringe
  // Anpassungen einzelner Tage gehörten zu den alten Tagen mit denselben Nummern
  if (d.tagplan) for (const k of Object.keys(d.tagplan)) if (Number(k) > ab) delete d.tagplan[k]
  if (d.profil) {
    d.profil.planart = "eigen"
    d.profil.folge = "fortlaufend"
  }
  for (const id of HAUPT_IDS) maximumSetzen(d, id, heute)
  return alt.length - bleibt.length
}

/**
 * Nach einem Tag der letzten Woche eines Quartals (trainiert oder übersprungen): Maximum der Hauptübung dieses Tages
 * neu berechnen. Gibt zurück, was sich geändert hat, sonst null.
 */
export function quartalsMaximum(d: Daten, planNr: number, heute: string): { id: string; alt: number | null; neu: number } | null {
  const plan = d.eigenerPlan
  if (!plan || plan.quelle !== "jahresplan") return null
  const tag = plan.tage.find((t) => t.nr === planNr)
  if (!tag || typeof tag.woche !== "number" || !quartalsende(tag.woche)) return null
  const id = tag.uebungen.map((u) => u.id).find((x) => !!x && HAUPT_IDS.indexOf(x) >= 0)
  return id ? maximumSetzen(d, id, heute) : null
}
