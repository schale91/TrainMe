// Unterstützung mit einem Widerstandsband bei Körpergewichtsübungen (Klimmzug, Dips, Nordic Curl, Pistol, Liegestütz):
// Das Band nimmt einen Teil des Körpergewichts ab. Im Protokoll steht das als „minus kg“ (hilfe_kg je Satz), damit man
// sieht, wie die Hilfe über die Wochen kleiner wird. Wie viel ein Band abnimmt, hängt vom Hersteller und von der
// Dehnung ab: Die Werte hier sind grobe Startwerte und lassen sich je Farbe anpassen.

import type { Daten, Protokoll, Satz, Uebung } from "./typen"

/** Farben von leicht (wenig Hilfe) bis schwer (viel Hilfe), wie in der Bandwahl des Trainings */
export const HILFE_FARBEN = ["gelb", "rot", "schwarz", "lila", "grün", "blau", "orange"] as const

/** Grobe Startwerte in kg, die ein Band im gedehnten Zustand etwa abnimmt (je nach Hersteller sehr verschieden) */
export const HILFE_KG_START: Record<string, number> = { gelb: 5, rot: 11, schwarz: 18, lila: 25, "grün": 35, blau: 45, orange: 55 }

/** Körpergewichtsübungen, bei denen ein Band als Unterstützung üblich ist */
const MIT_BANDHILFE = new Set([
  "klimmzug",
  "klimmzug_untergriff",
  "klimmzug_neutral",
  "klimmzug_weit",
  "klimmzug_band",
  "klimmzug_exzentrisch_betont",
  "klimmzug_archer",
  "klimmzug_l_sit",
  "dips_brust",
  "dips_trizeps",
  "dips_schlingentrainer",
  "nordic",
  "nordic_band",
  "razor_curl",
  "pistol",
  "liegestuetz",
  "liegestuetz_diamant",
  "liegestuetz_archer",
  "liegestuetz_einarmig",
  "handstand_liegestuetz",
])

/**
 * Halteübungen mit Band als Unterstützung (Wunsch vom 25.12.2026): Das Band um die Stange trägt einen Teil des Körpers.
 * Statt Wiederholungen zählen die gehaltenen Sekunden, statt „im Tank“ die Sekunden Reserve.
 */
const HALTEN_MIT_BAND = new Set(["front_lever_tuck_band"])

/** Startband für eine Halteübung mit Band, solange keins gewählt ist: ein mittleres (eigene Festlegung) */
export const HALTEN_STARTBAND = "grün"

/** Reserve in Sekunden, mit der eine Halteübung mit Band passt (wie im Hinweis der Vorgabe: 3 bis 5 Sekunden) */
export const HALTEN_RESERVE_S = 3

export function bandhilfeMoeglich(u: Pick<Uebung, "id" | "belastung">): boolean {
  return (u.belastung === "wiederholungen" && MIT_BANDHILFE.has(u.id)) || (u.belastung === "zeit" && HALTEN_MIT_BAND.has(u.id))
}

/** Gewähltes Band einer Übung; bei Halteübungen mit Band ohne Wahl das Startband */
export function gewaehltesBand(daten: Pick<Daten, "bandhilfe">, u: Pick<Uebung, "id" | "belastung">): string | undefined {
  if (!bandhilfeMoeglich(u)) return undefined
  return daten.bandhilfe?.[u.id] ?? (u.belastung === "zeit" ? HALTEN_STARTBAND : undefined)
}

/** Ein Haltesatz als Satz für die Bandregeln: Sekunden statt Wiederholungen, Sekunden Reserve statt „im Tank“ */
export const halteSatz = (s: Pick<Satz, "sekunden" | "reserve_s" | "hilfe_band">): Pick<Satz, "wdh" | "rir" | "hilfe_band"> => ({ wdh: s.sekunden ?? 0, rir: s.reserve_s ?? 0, hilfe_band: s.hilfe_band })

/**
 * Vorstufe mit Band statt Tuck Front Lever (Wunsch vom 25.12.2026, eigene Festlegung der Schwellen): Wer die Haltung
 * zuletzt höchstens 2 Sekunden hielt, bekommt den Tuck Front Lever mit Band. Zurück ohne Band geht es, sobald beim
 * letzten Mal alle Sätze mit dem schwächsten Band mindestens 8 Sekunden hielten. Dieselbe Haltung mit Hilfe statt einer
 * anderen Übung: Kraft wächst am meisten in der geübten Haltung (Spezifität, ACSM 2009); Studien zu Front-Lever-Stufen
 * gibt es nicht, das Vorgehen ist Trainerpraxis.
 */
export const VORSTUFE_MIT_BAND: Record<string, { mit: string; ab_s: number; bis_s: number }> = {
  front_lever_tuck: { mit: "front_lever_tuck_band", ab_s: 2, bis_s: 8 },
}

/** Welche Übung statt der Planübung dran ist: die Vorstufe mit Band oder die Übung selbst */
export function mitVorstufe(protokoll: Pick<Protokoll, "uebung" | "datum" | "saetze">[], id: string, datum: string): string {
  const v = VORSTUFE_MIT_BAND[id]
  if (!v) return id
  const letzte = (x: string) => protokoll.filter((p) => p.uebung === x && p.datum < datum && p.saetze.length).sort((a, b) => (a.datum < b.datum ? -1 : 1)).slice(-1)[0]
  const ohne = letzte(id)
  const mit = letzte(v.mit)
  if (mit && (!ohne || mit.datum >= ohne.datum)) {
    const geschafft = mit.saetze.every((s) => s.hilfe_band === HILFE_FARBEN[0] && (s.sekunden ?? 0) >= v.bis_s)
    return geschafft ? id : v.mit
  }
  if (ohne && Math.max(0, ...ohne.saetze.map((s) => s.sekunden ?? 0)) <= v.ab_s) return v.mit
  return id
}

/** kg, die ein Band dieser Farbe abnimmt: eigener Wert oder Startwert */
export function hilfeKg(daten: Pick<Daten, "bandhilfe_kg">, farbe: string): number {
  return daten.bandhilfe_kg?.[farbe] ?? HILFE_KG_START[farbe] ?? 0
}

/** Text für die Anzeige, z. B. „−35 kg“ */
export function hilfeText(kg: number): string {
  return "−" + String(Math.round(kg * 10) / 10).replace(".", ",") + " kg"
}

/** Übungen, bei denen (fast) das ganze Körpergewicht bewegt wird: Dort lässt sich die nötige Hilfe ausrechnen */
const GANZES_GEWICHT = /^(klimmzug|dips_)/

/**
 * Vorschlag nach einem Satz mit Band.
 * - Zu leicht (mehr Wiederholungen als vorgegeben oder mindestens zwei mehr im Tank als geplant): das nächstschwächere Band.
 * - Zu schwer (weniger Wiederholungen als vorgegeben und nicht mehr im Tank als geplant): ein stärkeres Band. Die
 *   Reserve muss dafür nicht 0 sein: Wer bei „6 bis 8 mit 1 im Tank“ nach 2 Wiederholungen aufhört, braucht mehr Hilfe.
 * Wie viel stärker: Ist das Körpergewicht bekannt und wird es bei der Übung ganz bewegt (Klimmzug, Dips), rechnet die
 * Schätzformel (Epley mit Reserve) aus, wie viel Hilfe für die untere Grenze der Vorgabe nötig wäre; gewählt wird das
 * schwächste Band, das so viel abnimmt. Sonst das nächststärkere.
 */
export function hilfeVorschlag(
  farbe: string,
  s: Pick<Satz, "wdh" | "rir">,
  wdh_von: number,
  wdh_bis: number,
  rir: number,
  rechnen?: { uebung: string; koerper_kg?: number; kg: (farbe: string) => number },
): { farbe: string; richtung: "weniger" | "mehr" } | null {
  const i = HILFE_FARBEN.indexOf(farbe as (typeof HILFE_FARBEN)[number])
  if (i < 0) return null
  if ((s.wdh > wdh_bis || s.rir >= rir + 2) && i > 0) return { farbe: HILFE_FARBEN[i - 1], richtung: "weniger" }
  if (s.wdh < wdh_von && s.rir <= rir && i < HILFE_FARBEN.length - 1) {
    let ziel = i + 1
    const koerper = rechnen?.koerper_kg
    if (rechnen && koerper && koerper > 0 && GANZES_GEWICHT.test(rechnen.uebung)) {
      const bewegt = koerper - rechnen.kg(farbe)
      if (bewegt > 0) {
        const max = bewegt * (1 + (s.wdh + s.rir) / 30)
        const noetig = koerper - max / (1 + (wdh_von + rir) / 30)
        // 2 kg Spielraum: Die kg je Band sind ohnehin nur geschätzt
        while (ziel < HILFE_FARBEN.length - 1 && rechnen.kg(HILFE_FARBEN[ziel]) < noetig - 2) ziel++
      }
    }
    return { farbe: HILFE_FARBEN[ziel], richtung: "mehr" }
  }
  return null
}

/**
 * Vorschlag schon vor dem ersten Satz, aus dem letzten Mal: Gemessen wird am besten Satz mit dem Band, das gerade
 * gewählt ist. So steht das passendere Band da, bevor der erste Satz wieder zu schwer oder zu leicht ist.
 */
export function hilfeAusLetztemMal(
  letzte: Pick<Satz, "wdh" | "rir" | "hilfe_band">[],
  farbe: string,
  wdh_von: number,
  wdh_bis: number,
  rir: number,
  rechnen?: { uebung: string; koerper_kg?: number; kg: (farbe: string) => number },
): { farbe: string; richtung: "weniger" | "mehr"; wdh: number } | null {
  const mit = letzte.filter((x) => x.hilfe_band === farbe && x.wdh > 0)
  if (!mit.length) return null
  const bester = mit.reduce((a, b) => (b.wdh > a.wdh ? b : a))
  const h = hilfeVorschlag(farbe, bester, wdh_von, wdh_bis, rir, rechnen)
  return h ? { ...h, wdh: bester.wdh } : null
}

/** Muster mit kleinen Muskeln: Wer ein Band zum ersten Mal nimmt, fängt dort mit dem leichtesten an */
const KLEINE_MUSKELN = new Set(["schulter_seitlich", "schulter_gesund", "bizeps", "trizeps", "brust_iso", "nacken", "griff", "rotation", "anti_rotation", "abduktoren", "adduktoren", "wade", "mobilitaet_schulter"])

/**
 * Welches Band als Widerstand (Band ist die Last, Stufe 1 = leichtestes)? Aus dem letzten Mal: zu leicht (mehr
 * Wiederholungen als vorgegeben oder zwei mehr im Tank) das nächststärkere, zu schwer das leichtere, sonst dasselbe.
 * Beim ersten Mal das leichteste (kleine Muskeln) oder ein mittleres Band. Die Regeln sind dieselben wie bei der
 * doppelten Progression mit Gewichten; für Bänder selbst gibt es dazu keine eigenen Studien (eigene Ableitung).
 */
export function bandVorschlag(
  u: Pick<Uebung, "muster">,
  stufen: number[],
  letzte: Pick<Satz, "last" | "wdh" | "rir">[] | undefined,
  wdh_von: number,
  wdh_bis: number,
  rir: number,
): { stufe: number; grund: string } | null {
  if (!stufen.length) return null
  const mit = (letzte || []).filter((s) => !!s.last && s.wdh > 0)
  if (mit.length) {
    const band = Math.max(...mit.map((s) => s.last as number))
    const bester = mit.filter((s) => s.last === band).reduce((a, b) => (b.wdh > a.wdh ? b : a))
    const i = Math.max(0, stufen.findIndex((x) => x >= band))
    const wdh = bester.wdh + (bester.wdh === 1 ? " Wiederholung" : " Wiederholungen")
    if ((bester.wdh > wdh_bis || bester.rir >= rir + 2) && i < stufen.length - 1) return { stufe: stufen[i + 1], grund: "Letztes Mal " + wdh + " mit " + bester.rir + " im Tank: heute das stärkere Band." }
    if (bester.wdh < wdh_von && bester.rir <= rir && i > 0) return { stufe: stufen[i - 1], grund: "Letztes Mal nur " + wdh + ": heute das leichtere Band." }
    return { stufe: stufen[i], grund: "Gleiches Band wie beim letzten Mal." }
  }
  const klein = KLEINE_MUSKELN.has(u.muster)
  return klein ? { stufe: stufen[0], grund: "Erstes Mal, kleine Muskeln: mit dem leichtesten Band anfangen." } : { stufe: stufen[Math.floor((stufen.length - 1) / 2)], grund: "Erstes Mal: mit einem mittleren Band anfangen." }
}

/**
 * Braucht man bei Klimmzug oder Dips ein Band zur Unterstützung? Aus dem besten Satz ohne Band beim letzten Mal: Lag
 * er unter der Vorgabe, rechnet die Schätzformel (Epley mit Reserve) aus, wie viel Hilfe für die untere Grenze nötig
 * ist, und schlägt das schwächste Band vor, das so viel abnimmt. Nur mit bekanntem Körpergewicht.
 */
export function hilfeBedarf(
  letzte: Pick<Satz, "wdh" | "rir" | "hilfe_band">[] | undefined,
  wdh_von: number,
  rir: number,
  rechnen: { uebung: string; koerper_kg?: number; kg: (farbe: string) => number },
): { farbe: string; wdh: number } | null {
  const koerper = rechnen.koerper_kg
  if (!koerper || koerper <= 0 || !GANZES_GEWICHT.test(rechnen.uebung)) return null
  const ohne = (letzte || []).filter((s) => !s.hilfe_band && s.wdh > 0)
  if (!ohne.length) return null
  const bester = ohne.reduce((a, b) => (b.wdh > a.wdh ? b : a))
  if (bester.wdh >= wdh_von) return null
  const max = koerper * (1 + (bester.wdh + (bester.rir ?? 0)) / 30)
  const noetig = koerper - max / (1 + (wdh_von + rir) / 30)
  const farbe = HILFE_FARBEN.find((f) => rechnen.kg(f) >= noetig - 2) ?? HILFE_FARBEN[HILFE_FARBEN.length - 1]
  return { farbe, wdh: bester.wdh }
}
