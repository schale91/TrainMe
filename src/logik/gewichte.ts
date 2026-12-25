// Welche Lasten es mit der vorhandenen Ausrüstung wirklich gibt. Die App schlägt nie ein Gewicht vor, das man nicht
// zusammenstecken kann.

import { LASTGERAETE, MASCHINEN, type Geraet, type Gewichte, type Uebung } from "./typen"

export const LAST_GERAETE: readonly Geraet[] = LASTGERAETE

export const LEER: Gewichte = { kurzhanteln: [], stange: 0, sz_stange: 0, trap_bar: 0, multipresse_stange: 0, scheiben: [], kettlebells: [], medizinbaelle: [], maschine_schritt: 5, maschine_max: 100, baender: 0 }

const rund = (x: number) => Math.round(x * 100) / 100

/** Höchstens so viel Scheiben je Seite, wenn von jeder Sorte genug da ist. */
const MAX_SEITE = 200

/** Alle Summen je Seite aus beliebig vielen Scheiben der Sorten (in 0,05-kg-Schritten gerechnet). */
export function summenBeliebig(sorten: number[], max = MAX_SEITE): number[] {
  const einheiten = Array.from(new Set(sorten.filter((x) => x > 0).map((x) => Math.round(x * 20))))
  const grenze = Math.round(max * 20)
  const geht = new Uint8Array(grenze + 1)
  geht[0] = 1
  for (let x = 1; x <= grenze; x++) for (const e of einheiten) if (e <= x && geht[x - e]) {
    geht[x] = 1
    break
  }
  const out: number[] = []
  for (let x = 0; x <= grenze; x++) if (geht[x]) out.push(x / 20)
  return out
}

/** Alle Gesamtgewichte einer Stange: Stange plus beliebige Auswahl der Scheibenpaare. */
function stangenGewichte(stange: number, g: Gewichte): number[] {
  if (!stange) return []
  if (g.scheiben_beliebig) return summenBeliebig(g.scheiben).map((x) => rund(stange + 2 * x))
  const scheiben = g.scheiben.slice(0, 24)
  const summen = new Set<number>([0])
  for (const s of scheiben) for (const x of Array.from(summen)) summen.add(rund(x + 2 * s))
  return Array.from(summen).map((x) => rund(stange + x))
}

/** Verfügbare Lasten für ein Lastgerät, aufsteigend. */
export function verfuegbar(geraet: Geraet, g: Gewichte): number[] {
  let liste: number[] = []
  if (geraet === "kurzhantel") liste = g.kurzhanteln
  else if (geraet === "langhantel") liste = stangenGewichte(g.stange, g)
  else if (geraet === "sz_stange") liste = stangenGewichte(g.sz_stange || 0, g)
  else if (geraet === "trap_bar") liste = stangenGewichte(g.trap_bar || 0, g)
  else if (geraet === "multipresse") liste = stangenGewichte(g.multipresse_stange || 0, g)
  else if (geraet === "hantelscheibe") liste = g.scheiben
  else if (geraet === "kettlebell") liste = g.kettlebells
  else if (geraet === "medizinball") liste = g.medizinbaelle
  else if (geraet === "band") liste = Array.from({ length: g.baender }, (_, i) => i + 1)
  else if (MASCHINEN.indexOf(geraet) >= 0) {
    const schritt = g.maschine_schritt > 0 ? g.maschine_schritt : 5
    for (let x = schritt; x <= g.maschine_max + 1e-9; x += schritt) liste.push(rund(x))
  }
  return Array.from(new Set(liste.filter((x) => x > 0))).sort((a, b) => a - b)
}

/** Das schwerste verfügbare Gewicht bis höchstens ziel, sonst das leichteste. */
export function abrunden(ziel: number, liste: number[]): number | null {
  if (!liste.length) return null
  let best = liste[0]
  for (const x of liste) if (x <= ziel + 1e-9) best = x
  return best
}

/** Nächste Stufe über der aktuellen Last (oder die aktuelle, wenn es keine höhere gibt). */
export function hoeher(last: number, liste: number[]): number {
  for (const x of liste) if (x > last + 1e-9) return x
  return last
}

/** Nächste Stufe unter der aktuellen Last. */
export function niedriger(last: number, liste: number[]): number {
  let best = liste.length ? liste[0] : last
  for (const x of liste) if (x < last - 1e-9) best = x
  return best
}

/** Welche Gerätegruppe einer Übung an einem Ort passt, und welches Gerät die Last bestimmt. */
export function passendeGruppe(u: Uebung, vorhanden: Geraet[]): { gruppe: Geraet[]; last: Geraet | null } | null {
  // Kabelzug mit Rolle nur oben und unten: reicht für Kabelübungen, die an einer dieser Rollen gehen (Wunsch vom 25.12.2026)
  if (u.kabel_rolle && vorhanden.indexOf("kabelzug_oben_unten") >= 0 && vorhanden.indexOf("kabelzug") < 0) vorhanden = [...vorhanden, "kabelzug"]
  for (const gruppe of u.geraete) {
    if (gruppe.every((x) => vorhanden.indexOf(x) >= 0)) {
      return { gruppe, last: gruppe.find((x) => LAST_GERAETE.indexOf(x) >= 0) || null }
    }
  }
  return null
}

/**
 * Widerstandsbänder in ihren Kennfarben, leicht bis schwer, wie im Kraftbuch. Als Last zählt die Stufe: 1 = Gelb,
 * 2 = Rot, 3 = Schwarz, 4 = Lila, 5 = Grün, 6 = Blau, 7 = Orange.
 */
export const BANDFARBEN = [
  { id: "gelb", name: "Gelb", farbe: "#f2c94c" },
  { id: "rot", name: "Rot", farbe: "#e05252" },
  { id: "schwarz", name: "Schwarz", farbe: "#2b2b2b" },
  { id: "lila", name: "Lila", farbe: "#8e5bd6" },
  { id: "grün", name: "Grün", farbe: "#3fa65a" },
  { id: "blau", name: "Blau", farbe: "#3b7be0" },
  { id: "orange", name: "Orange", farbe: "#f08a24" },
] as const

/** Band zu einer Stufe (1 = leichtestes) */
export const bandVonStufe = (stufe: number | null | undefined) => (stufe ? BANDFARBEN[Math.round(stufe) - 1] : undefined)
/** Stufe zu einer Bandfarbe, 0 wenn unbekannt */
export const stufeVonBand = (id: string | undefined) => BANDFARBEN.findIndex((b) => b.id === id) + 1

/** Anzeige einer Last mit Einheit. */
export function lastText(last: number | null, geraet: Geraet | null): string {
  if (last === null) return "Körpergewicht"
  if (geraet === "band") return "Band " + (bandVonStufe(last)?.name ?? "Stufe " + last)
  const zahl = String(last).replace(".", ",")
  return geraet === "kurzhantel" ? zahl + " kg je Hand" : zahl + " kg"
}
