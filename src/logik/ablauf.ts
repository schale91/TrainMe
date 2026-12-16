// Automatischer Ablauf im Training (Wunsch des Inhabers, 15.12.2026, vor allem fürs Dehnen): Die App führt durch die
// ganze Einheit. Vorbereiten, Halten (bei einseitigen Übungen erst eine Seite, Seitenwechsel, dann die andere),
// Pause, nächste Übung, bis zum Ende. Halteübungen laufen von selbst, bei Wiederholungsübungen wartet der Ablauf auf
// „Satz fertig“. Hier nur der Plan der Schritte, die Anzeige steckt in ui/Ablauf.tsx.

import type { Platz, Satz } from "./typen"

export type SchrittArt = "vorbereiten" | "halten" | "seitenwechsel" | "wdh" | "pause"

export interface AblaufSchritt {
  art: SchrittArt
  /** Übung (Index in der Einheit) und Satz */
  i: number
  k: number
  /** Sekunden; bei „wdh“ 0 (wartet auf Antippen) */
  s: number
  titel: string
  text: string
  /** Nach diesem Schritt ist der Satz fertig (abhaken) */
  fertig?: boolean
}

/** Zeit zum Hinlegen oder Aufstellen vor einer neuen Übung und zum Seitenwechsel */
export const VORBEREITEN_S = 10
export const SEITENWECHSEL_S = 5

/** Schritte für alle offenen Sätze ab der ersten Übung mit offenem Satz. */
export function ablaufPlan(plaetze: Platz[], saetze: (Satz & { fertig: boolean })[][]): AblaufSchritt[] {
  const aus: AblaufSchritt[] = []
  plaetze.forEach((p, i) => {
    const ss = saetze[i] || []
    const offen = ss.map((s, k) => ({ s, k })).filter((x) => !x.s.fertig)
    if (!offen.length) return
    const u = p.uebung
    const seiten = !!u.einseitig && !p.gleichzeitig
    const zeit = u.belastung === "zeit"
    aus.push({ art: "vorbereiten", i, k: offen[0].k, s: VORBEREITEN_S, titel: u.name, text: "In Position gehen" + (offen.length > 1 ? ", " + offen.length + " Sätze" : "") })
    offen.forEach(({ s, k }, n) => {
      const satz = "Satz " + (k + 1) + " von " + ss.length
      if (zeit) {
        const sek = Math.max(1, Math.round(s.sekunden || p.vorgabe.last || 30))
        if (seiten) {
          aus.push({ art: "halten", i, k, s: sek, titel: u.name, text: satz + ", erste Seite" })
          aus.push({ art: "seitenwechsel", i, k, s: SEITENWECHSEL_S, titel: "Seite wechseln", text: u.name + ", andere Seite" })
          aus.push({ art: "halten", i, k, s: sek, titel: u.name, text: satz + ", zweite Seite", fertig: true })
        } else aus.push({ art: "halten", i, k, s: sek, titel: u.name, text: satz, fertig: true })
      } else {
        const wdh = p.vorgabe.wdh_von === p.vorgabe.wdh_bis ? String(p.vorgabe.wdh_von) : p.vorgabe.wdh_von + " bis " + p.vorgabe.wdh_bis
        aus.push({ art: "wdh", i, k, s: 0, titel: u.name, text: satz + ": " + wdh + " Wiederholungen" + (seiten ? " je Seite" : ""), fertig: true })
      }
      const letzter = n === offen.length - 1
      if (!letzter && p.vorgabe.pause_s > 0) aus.push({ art: "pause", i, k: offen[n + 1].k, s: p.vorgabe.pause_s, titel: "Pause", text: "Danach: " + u.name + ", Satz " + (offen[n + 1].k + 1) })
    })
  })
  return aus
}
