import { describe, expect, it } from "vitest"
import { DEHNUNGEN } from "../src/daten/dehnungen"
import { uebung } from "../src/daten/uebungen/index"
import { einheitAusPlan } from "../src/logik/eigenerPlan"
import { jahresplanTage } from "../src/logik/ganzjahresplan"
import { leer, neuesProfil } from "../src/logik/speicher"

// Wunsch des Inhabers (15.12.2026): Die Turnübungen im Ganzjahresplan brauchen Anleitung und Figur, und eine
// Körpergewichtsübung darf kein Gewicht vorgeben.
const NEU = ["front_lever_tuck", "klimmzug_explosiv", "false_grip_hang"]

describe("Turnübungen im Ganzjahresplan", () => {
  it("haben einen Katalogeintrag und eine Figur", () => {
    for (const id of NEU) {
      expect(uebung(id), id).toBeDefined()
      expect(DEHNUNGEN[id], id).toBeDefined()
    }
  })
  it("alle Übungen aller Tage haben Katalogeintrag und Figur, bei jeder Deckenhöhe", () => {
    for (const decke of [undefined, 220, 300]) {
      const fehlt: string[] = []
      for (const tag of jahresplanTage(0, decke))
        for (const u of tag.uebungen) {
          if (!u.id || !uebung(u.id)) fehlt.push(`${tag.nr} ${u.name}: kein Katalogeintrag`)
          else if (!DEHNUNGEN[u.id]) fehlt.push(`${tag.nr} ${u.name}: keine Figur`)
        }
      expect([...new Set(fehlt)], `Decke ${decke ?? "ohne Angabe"}`).toEqual([])
    }
  })
  it("Tag 2 nutzt die Katalogübungen statt freier Übungen", () => {
    const ids = jahresplanTage(0, 220)[1].uebungen.map((u) => u.id)
    for (const id of NEU) expect(ids).toContain(id)
  })
  it("Explosiver Klimmzug ohne Gewicht, Halteübungen in Sekunden", () => {
    const d = leer()
    d.profil = neuesProfil("2026-12-14")
    const tag = jahresplanTage(0, 220)[1]
    const e = einheitAusPlan(d.profil, d, tag, "2026-12-15", 0, () => [2, 4, 6, 8])
    const p = (id: string) => e.plaetze.find((x) => x.uebung.id === id)!
    expect(p("klimmzug_explosiv").uebung.belastung).toBe("wiederholungen")
    expect(p("klimmzug_explosiv").vorgabe.last).toBeNull()
    expect(p("klimmzug_explosiv").vorgabe.begruendung).not.toMatch(/Gewicht/)
    expect(p("front_lever_tuck").uebung.belastung).toBe("zeit")
    expect(p("front_lever_tuck").vorgabe.begruendung).toContain("8 s")
    expect(p("front_lever_tuck").vorgabe.begruendung).not.toContain("8 bis 8")
    expect(p("false_grip_hang").uebung.belastung).toBe("zeit")
  })
})
