// Einzelne Termine wie eine Laufprüfung oder ein Wettkampf (Wunsch des Inhabers, 25.12.2026): Am Tag selbst und am Tag
// davor plant TrainMe keine Beinübungen, auch keine Sprünge. Krafttraining, besonders mit viel Abbremsen (Kniebeuge,
// Kreuzheben, Sprünge, Nordic Curl), verschlechtert die Laufleistung für etwa 24 bis 48 Stunden (Doma et al. 2017,
// Übersichtsarbeit, mäßige Evidenz). Oberkörper und Rumpf bleiben, weil sie den Lauf kaum berühren (eigene Ableitung).

import type { Daten, EinmalTermin, Einheit, Muster } from "./typen"

/** Bewegungsmuster, die die Beine belasten */
const BEIN_MUSTER = new Set<Muster>(["kniebeuge", "hueftstreckung", "einbeinig", "hamstring_praevention", "schnellkraft_sprung", "sprint", "wade", "adduktoren", "abduktoren"])

export const TERMIN_ARTEN: { id: EinmalTermin["art"]; name: string }[] = [
  { id: "lauf", name: "Lauf oder Laufprüfung" },
  { id: "wettkampf", name: "Wettkampf" },
]

const morgen = (datum: string) => new Date(Date.parse(datum + "T12:00:00Z") + 86400000).toISOString().slice(0, 10)

export const terminName = (t: EinmalTermin) => t.name?.trim() || TERMIN_ARTEN.find((x) => x.id === t.art)?.name || "Termin"

/** Termin an diesem Tag oder am Tag danach */
export function terminNah(daten: Pick<Daten, "termine">, datum: string): EinmalTermin | null {
  const m = morgen(datum)
  return (daten.termine || []).find((t) => t.datum === datum) ?? (daten.termine || []).find((t) => t.datum === m) ?? null
}

/** Kommende Termine ab heute, nach Datum */
export function kommendeTermine(daten: Pick<Daten, "termine">, heute: string): EinmalTermin[] {
  return (daten.termine || []).filter((t) => t.datum >= heute).sort((a, b) => (a.datum < b.datum ? -1 : 1))
}

/** Einheit ohne Beinübungen, wenn morgen oder heute ein Termin ist; Mobilität und Regeneration bleiben, wie sie sind */
export function ohneBeineVorTermin(e: Einheit, daten: Pick<Daten, "termine">): Einheit {
  const t = terminNah(daten, e.datum)
  if (!t || e.art === "mobilitaet" || e.art === "regeneration") return e
  const bleibt = e.plaetze.filter((p) => !BEIN_MUSTER.has(p.uebung.muster))
  if (bleibt.length === e.plaetze.length) return e
  const wann = t.datum === e.datum ? "heute" : "morgen"
  const anteil = bleibt.length / Math.max(1, e.plaetze.length)
  return {
    ...e,
    plaetze: bleibt,
    minuten: Math.max(15, Math.round(e.minuten * Math.max(0.4, anteil))),
    hinweise: [terminName(t) + " " + wann + ": Beinübungen und Sprünge entfallen, damit die Beine frisch sind.", ...e.hinweise],
  }
}
