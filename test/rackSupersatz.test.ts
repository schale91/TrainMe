// Supersatz am Rack (Wunsch des Inhabers, 31.12.2026): Frontkniebeuge und Klimmzüge gehen nicht im Wechsel, wenn die
// Klimmzugstange am Rack hängt. Mit Latzug kommt der im Supersatz, sonst beide nacheinander.
import { describe, expect, it } from "vitest"
import { einheitAusPlan } from "../src/logik/eigenerPlan"
import { jahresplanTage } from "../src/logik/ganzjahresplan"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Geraet } from "../src/logik/typen"

const KELLER: Geraet[] = ["band", "bank", "box", "dip_station", "hantelscheibe", "kabelzug", "klimmzugstange", "kurzhantel", "langhantel", "matte", "rack", "sz_stange", "wand", "schlingentrainer"]
const tage = jahresplanTage(0, 220)
const tag = tage.find((t) => t.uebungen.some((u) => u.id === "frontkniebeuge_lh"))!
const einheit = (geraete: Geraet[]) => {
  const d = leer()
  d.profil = neuesProfil("2026-12-14")
  d.profil.orte[0] = { ...d.profil.orte[0], geraete }
  return einheitAusPlan(d.profil, d, tag, "2026-12-31", 0, () => [2, 4, 6, 8])
}
const finde = (e: ReturnType<typeof einheit>, id: string) => e.plaetze.find((p) => p.uebung.id === id)

describe("Supersatz aus Rack und Klimmzugstange", () => {
  it("mit Latzug: Frontkniebeuge im Wechsel mit Latzug im Untergriff, 6 bis 10", () => {
    expect(tag.uebungen.find((u) => u.id === "frontkniebeuge_lh")!.gruppe).toBe("A")
    const e = einheit([...KELLER, "latzug"])
    const lz = finde(e, "latzug_untergriff")!
    expect(lz).toBeTruthy()
    expect(finde(e, "klimmzug_untergriff")).toBeUndefined()
    expect(lz.gruppe).toBe("A")
    expect(finde(e, "frontkniebeuge_lh")!.gruppe).toBe("A")
    expect([lz.vorgabe.wdh_von, lz.vorgabe.wdh_bis]).toEqual([6, 10])
    expect(lz.vorgabe.begruendung).toMatch(/Klimmzugstange am Rack/)
  })
  it("ohne Latzug: beide nacheinander, ohne Supersatz", () => {
    const e = einheit(KELLER)
    const front = finde(e, "frontkniebeuge_lh")!
    const unter = finde(e, "klimmzug_untergriff")!
    expect(front.gruppe).toBeUndefined()
    expect(unter.gruppe).toBeUndefined()
    expect(e.plaetze.indexOf(unter)).toBe(e.plaetze.indexOf(front) + 1)
    expect(e.hinweise.join(" ")).toMatch(/Klimmzug im Untergriff nacheinander statt im Supersatz/)
  })
  it("andere Supersätze bleiben", () => {
    expect(einheit(KELLER).plaetze.some((p) => p.gruppe === "B")).toBe(true)
  })
})
