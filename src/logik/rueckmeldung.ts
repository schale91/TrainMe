// Rückmeldung nach jedem Training (Wunsch des Inhabers, 15.12.2026): je Übung ein Gefühl, Pflicht vor dem Aufräumen
// und dem Beenden, dazu freiwillig eine Notiz. Wird im Protokoll gespeichert; der Plan rechnet damit (noch) nicht.

import type { Platz } from "./typen"

export type Gefuehl = "leicht" | "passend" | "schwer" | "gut" | "kaum" | "unangenehm"

export const GEFUEHLE_KRAFT: { id: Gefuehl; name: string }[] = [
  { id: "leicht", name: "Zu leicht" },
  { id: "passend", name: "Passend" },
  { id: "schwer", name: "Zu schwer" },
]
export const GEFUEHLE_DEHNEN: { id: Gefuehl; name: string }[] = [
  { id: "gut", name: "Gut gespürt" },
  { id: "kaum", name: "Kaum gespürt" },
  { id: "unangenehm", name: "Unangenehm" },
]

export const istDehnen = (p: Platz) => p.rolle === "mobil" || p.uebung.art === "mobilitaet"

/** Auswahl für eine Übung: Dehn- und Mobilitätsübungen anders als Kraft und Ausdauer */
export const gefuehleFuer = (p: Platz) => (istDehnen(p) ? GEFUEHLE_DEHNEN : GEFUEHLE_KRAFT)

/** Nur Dehnen und Mobilität: kein Aufräumen nötig */
export const nurDehnen = (plaetze: Platz[]) => plaetze.length > 0 && plaetze.every(istDehnen)

/** Welche Übungen noch eine Rückmeldung brauchen: alle mit mindestens einem fertigen Satz */
export function fehlendeRueckmeldung(plaetze: Platz[], fertig: boolean[], gefuehl: Record<number, Gefuehl | undefined>): number[] {
  return plaetze.map((_, i) => i).filter((i) => fertig[i] && !gefuehl[i])
}
