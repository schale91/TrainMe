// Erholungs-Check je Muskelgruppe (Wunsch von Alex, 30.11.2026, nach einem Reel von Mike Israetel): Ist ein Muskel bis zur
// nächsten Einheit wieder voll da? Gemessen an der Leistung, nicht am Muskelkater: Muskelkater spiegelt das Ausmaß der
// Muskelschädigung schlecht wider, Kraftverlust ist das bessere Zeichen (Nosaka, Newton & Sacco 2002, Scand J Med Sci
// Sports 12: 337–346), und bei Gewöhnung nimmt der Muskelkater stark ab (Hyldahl, Chen & Nosaka 2017, Exerc Sport Sci
// Rev 45: 24–33). Kraft braucht nach dem Training 24 bis 96 Stunden, bis zum Versagen 24 bis 48 Stunden länger
// (Morán-Navarro u. a. 2017, Eur J Appl Physiol 117: 2387–2399).
//
// Verglichen wird je Übung der erste Arbeitssatz mit dem ersten Arbeitssatz beim letzten Mal derselben Übung, über das
// geschätzte Maximum (Gewicht, Wiederholungen und angegebene Reserve). Liegt es mehr als ABFALL darunter, war der Muskel
// nicht wieder voll da. Erst zweimal hintereinander gilt eine Muskelgruppe als „knapp“, damit eine schwache Tagesform
// nicht anschlägt. ABFALL und die Grenzen für vergleichbare Sätze sind eigene Festlegungen, keine Studienwerte. Ob das
// laufende Anpassen mehr Muskel bringt, ist nicht belegt (Bartolomei u. a. 2024; Hickmott u. a. 2022): Der Check soll
// vor allem verhindern, dass Volumen dazukommt, das nicht verkraftet wird. Er schlägt nur vor, ändert nichts von selbst.

import { e1rm } from "./progression"
import type { Protokoll, Satz } from "./typen"

/** Ab so viel weniger geschätztem Maximum im ersten Arbeitssatz gilt der Muskel als nicht wieder voll da */
export const ABFALL = 0.05
/** Vergleichbar sind erste Sätze mit höchstens so viel Unterschied in den Wiederholungen ... */
export const VERGLEICH_WDH = 3
/** ... und im Gewicht (Anteil); sonst schätzt die Formel zu ungleich (schwere Einzelwiederholung gegen Zehnersatz) */
export const VERGLEICH_LAST = 0.15

export interface Vergleich {
  /** Einheit, um die es geht, und die Einheit derselben Übung davor */
  datum: string
  vorher: string
  uebung: string
  gruppe: string
  /** geschätztes Maximum des ersten Arbeitssatzes davor und jetzt */
  alt: number
  neu: number
  erholt: boolean
}

export type ErholungsStand = "erholt" | "knapp"

/** Erster Arbeitssatz: erster Satz mit Gewicht und 1 bis 12 Wiederholungen, nicht vertippt, ohne Band als Hilfe */
export function ersterSatz(saetze: Satz[]): Satz | null {
  return saetze.find((s) => !!s.last && s.last > 0 && s.wdh > 0 && s.wdh <= 12 && !s.unplausibel && !s.hilfe_kg) ?? null
}

/**
 * Alle Vergleiche je Übung zwischen zwei Einheiten, die zählen. gruppeVon: Muskelgruppe, die die Übung direkt trainiert
 * (oder null). zaehlt: Tage ohne Entlastung, Krankheit, Testtag und schwache Tagesform.
 */
export function erholungsVergleiche(protokoll: Protokoll[], gruppeVon: (uebung: string) => string | null, zaehlt: (datum: string) => boolean): Vergleich[] {
  const jeUebung = new Map<string, Protokoll[]>()
  for (const p of protokoll) {
    if (p.geschaetzt || !gruppeVon(p.uebung)) continue
    const l = jeUebung.get(p.uebung)
    if (l) l.push(p)
    else jeUebung.set(p.uebung, [p])
  }
  const aus: Vergleich[] = []
  for (const [id, liste] of jeUebung) {
    const l = [...liste].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0))
    for (let k = 1; k < l.length; k++) {
      const a = l[k - 1]
      const b = l[k]
      if (a.datum === b.datum || !zaehlt(a.datum) || !zaehlt(b.datum)) continue
      const s0 = ersterSatz(a.saetze)
      const s1 = ersterSatz(b.saetze)
      if (!s0 || !s1) continue
      if (Math.abs(s1.wdh - s0.wdh) > VERGLEICH_WDH || Math.abs((s1.last as number) - (s0.last as number)) > VERGLEICH_LAST * (s0.last as number)) continue
      const alt = e1rm(s0)
      const neu = e1rm(s1)
      if (!(alt > 0 && neu > 0)) continue
      aus.push({ datum: b.datum, vorher: a.datum, uebung: id, gruppe: gruppeVon(id) as string, alt, neu, erholt: neu >= alt * (1 - ABFALL) })
    }
  }
  return aus.sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.uebung.localeCompare(b.uebung)))
}

/**
 * Stand je Muskelgruppe bis einschließlich bis: Je Trainingstag zählt der schwächste Vergleich der Gruppe. „knapp“, wenn
 * die letzten zwei Tage mit Vergleich beide nicht erholt waren, „erholt“, wenn der letzte erholt war; belege: die
 * Vergleiche der beiden letzten Tage (für den Text des Vorschlags).
 */
export function erholungJeGruppe(vergleiche: Vergleich[], bis: string): Record<string, { stand: ErholungsStand; belege: Vergleich[] }> {
  const jeGruppe = new Map<string, Map<string, Vergleich>>()
  for (const v of vergleiche) {
    if (v.datum > bis) continue
    const tage = jeGruppe.get(v.gruppe) ?? new Map<string, Vergleich>()
    jeGruppe.set(v.gruppe, tage)
    const schon = tage.get(v.datum)
    // schwächster Vergleich des Tages: kleinstes Verhältnis neu zu alt
    if (!schon || v.neu / v.alt < schon.neu / schon.alt) tage.set(v.datum, v)
  }
  const aus: Record<string, { stand: ErholungsStand; belege: Vergleich[] }> = {}
  for (const [g, tage] of jeGruppe) {
    const liste = [...tage.values()].sort((a, b) => (a.datum < b.datum ? -1 : 1))
    const letzte = liste.slice(-2)
    if (letzte.length === 2 && letzte.every((v) => !v.erholt)) aus[g] = { stand: "knapp", belege: letzte }
    else if (letzte[letzte.length - 1].erholt) aus[g] = { stand: "erholt", belege: letzte }
    // nur ein schwacher Tag: noch kein Urteil
  }
  return aus
}
