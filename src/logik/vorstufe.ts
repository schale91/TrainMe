// Vorstufen im Plan: Hält man eine Haltung noch gar nicht, kommt statt ihrer eine leichtere Übung, bis sie wieder dran ist.
//
// Tuck Front Lever (Wunsch des Inhabers vom 31.12.2026, statt der Fassung mit Band, deren Bänder zu lang waren): Wer ihn
// zuletzt höchstens 2 Sekunden hielt, bekommt Tuck-Front-Lever-Negative, 3 Sätze mit 3 bis 5 Wiederholungen. Gesteigert
// wird erst über die Wiederholungen, dann über das Tempo: Absenken in 3, dann 4, dann 5 Sekunden. Schafft man bei einem
// Tempo alle Sätze mit 5 Wiederholungen, kommt das nächste; nach 3 × 5 in 5 Sekunden ist wieder der Tuck Front Lever dran.
// Belege: Exzentrisches Training steigert die Kraft mindestens so gut wie konzentrisches (Roig et al. 2009, Metaanalyse,
// mäßige Evidenz); Wiederholungsdauern von 0,5 bis 8 s bringen ähnlich viel Muskelaufbau (Schoenfeld et al. 2015,
// Metaanalyse). Negative als Vorstufe zum Front Lever sind Trainerpraxis, die Tempostufen und die Rückkehr zum Halten
// sind eigene Ableitung.

import type { Protokoll } from "./typen"

type Eintrag = Pick<Protokoll, "uebung" | "datum" | "saetze">

export interface Vorstufe {
  /** Übung, die statt der Planübung dran ist */
  mit: string
  /** Planübung höchstens so viele Sekunden gehalten: Vorstufe */
  ab_s: number
  saetze: number
  wdh_von: number
  wdh_bis: number
  rir: number
  /** Tempo beim Absenken, in Sekunden je Stufe */
  tempo_s: number[]
}

export const VORSTUFEN: Record<string, Vorstufe> = {
  front_lever_tuck: { mit: "front_lever_tuck_negativ", ab_s: 2, saetze: 3, wdh_von: 3, wdh_bis: 5, rir: 2, tempo_s: [3, 4, 5] },
}

const nachDatum = (a: Eintrag, b: Eintrag) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)

/** Einheiten mit der Vorstufe seit dem letzten Versuch der Planübung, älteste zuerst */
function seitLetztemVersuch(protokoll: Eintrag[], id: string, v: Vorstufe, datum: string): { ohne?: Eintrag; mit: Eintrag[] } {
  const vor = protokoll.filter((p) => p.datum < datum && p.saetze.length).sort(nachDatum)
  const ohne = vor.filter((p) => p.uebung === id).slice(-1)[0]
  return { ohne, mit: vor.filter((p) => p.uebung === v.mit && (!ohne || p.datum >= ohne.datum)) }
}

/** Stufe der Steigerung: wie oft schon alle Sätze die obere Grenze geschafft haben (0 = erstes Tempo) */
function stufeVon(mit: Eintrag[], v: Vorstufe): number {
  return mit.filter((p) => p.saetze.length >= v.saetze && p.saetze.every((s) => s.wdh >= v.wdh_bis)).length
}

/** Welche Übung statt der Planübung dran ist: die Vorstufe oder die Übung selbst */
export function mitVorstufe(protokoll: Eintrag[], id: string, datum: string): string {
  const v = VORSTUFEN[id]
  if (!v) return id
  const { ohne, mit } = seitLetztemVersuch(protokoll, id, v, datum)
  if (mit.length) return stufeVon(mit, v) >= v.tempo_s.length ? id : v.mit
  if (ohne && Math.max(0, ...ohne.saetze.map((s) => s.sekunden ?? 0)) <= v.ab_s) return v.mit
  return id
}

/** Vorgabe der Vorstufe heute: Sätze, Wiederholungen, Reserve und Tempo beim Absenken */
export function vorstufeHeute(protokoll: Eintrag[], id: string, datum: string): (Omit<Vorstufe, "tempo_s" | "ab_s"> & { tempo: number }) | null {
  const v = VORSTUFEN[id]
  if (!v) return null
  const { mit } = seitLetztemVersuch(protokoll, id, v, datum)
  const k = Math.min(stufeVon(mit, v), v.tempo_s.length - 1)
  return { mit: v.mit, saetze: v.saetze, wdh_von: v.wdh_von, wdh_bis: v.wdh_bis, rir: v.rir, tempo: v.tempo_s[k] }
}
