import { describe, expect, it } from "vitest"
import { bandVorschlag, hilfeBedarf } from "../src/logik/bandhilfe"
import { einheitAusPlan, maxWiederholungen, wdhAusMaximum } from "../src/logik/eigenerPlan"
import { jahresplanTage, klimmzugTest } from "../src/logik/ganzjahresplan"
import { leer, neuesProfil } from "../src/logik/speicher"

// Wünsche des Inhabers vom 16.12.2026: gleiche Satzzahl im Supersatz, Klimmzüge aus der Maximalzahl statt fester
// Spanne (bei 3 im Test keine 4 Sätze mit vielen Wiederholungen), Bandvorschlag als Farbe.
describe("Supersätze im Ganzjahresplan", () => {
  it("haben in jeder Gruppe gleich viele Sätze", () => {
    for (const decke of [undefined, 220, 300])
      for (const tag of jahresplanTage(0, decke)) {
        const gruppen = new Map<string, number[]>()
        for (const u of tag.uebungen) if (u.gruppe && u.gruppe !== "S" && u.gruppe !== "P") gruppen.set(u.gruppe, [...(gruppen.get(u.gruppe) || []), u.saetze])
        for (const [g, zahlen] of gruppen) expect(new Set(zahlen).size, tag.titel + " " + g).toBe(1)
      }
  })
  it("Klimmzug-Test steht allein, nicht im Supersatz", () => {
    const tage = jahresplanTage(0, 220)
    const test = tage.find((t) => t.uebungen.some((u) => u.name.includes("(Test)")))!
    expect(test.uebungen.find((u) => u.name.includes("(Test)"))!.gruppe).toBeUndefined()
    expect(klimmzugTest(1)).toBe(true)
  })
  it("Mittwoch: Klimmzüge frisch vor dem Latzug", () => {
    const ids = jahresplanTage(0, 220)[2].uebungen.map((u) => u.id)
    expect(ids.indexOf("klimmzug")).toBeLessThan(ids.indexOf("latzug"))
  })
})

describe("Klimmzüge aus der Maximalzahl", () => {
  it("rechnet die Wiederholungen je Satz aus dem Test", () => {
    expect(wdhAusMaximum(3, [0.5, 0.6])).toEqual({ von: 1, bis: 2 })
    expect(wdhAusMaximum(10, [0.6, 0.7])).toEqual({ von: 6, bis: 7 })
    expect(wdhAusMaximum(1, [0.5, 0.6])).toEqual({ von: 1, bis: 1 })
  })
  it("bei 3 im Test zeigt Mittwoch 1 bis 2 je Satz statt Prozent", () => {
    const d = leer()
    d.profil = neuesProfil("2026-12-14")
    d.protokoll.push({ datum: "2026-12-14", uebung: "klimmzug", saetze: [{ last: null, wdh: 3, rir: 0 }] })
    expect(maxWiederholungen(d, "klimmzug", "2026-12-16")?.wdh).toBe(3)
    const tag = jahresplanTage(0, 220)[2]
    const e = einheitAusPlan(d.profil, d, tag, "2026-12-16", 0, () => [])
    const p = e.plaetze.find((x) => x.uebung.id === "klimmzug")!
    expect(p.vorgabe.wdh_von).toBe(1)
    expect(p.vorgabe.wdh_bis).toBe(2)
    expect(p.plantext).toMatch(/× 1 bis 2$/)
    expect(p.vorgabe.begruendung).toContain("Im letzten Test 3")
  })
  it("Sätze mit Band zählen nicht als Maximalzahl", () => {
    const d = leer()
    d.protokoll.push({ datum: "2026-12-14", uebung: "klimmzug", saetze: [{ last: null, wdh: 12, rir: 2, hilfe_band: "grün", hilfe_kg: 35 }] })
    expect(maxWiederholungen(d, "klimmzug", "2026-12-16")).toBeNull()
  })
})

describe("Bandvorschlag", () => {
  it("beim ersten Mal das leichteste Band für kleine Muskeln, sonst ein mittleres", () => {
    expect(bandVorschlag({ muster: "schulter_gesund" }, [1, 2, 3], undefined, 12, 15, 2)?.stufe).toBe(1)
    expect(bandVorschlag({ muster: "ziehen_horizontal" }, [1, 2, 3], undefined, 10, 12, 2)?.stufe).toBe(2)
  })
  it("zu leicht: stärkeres Band, zu schwer: leichteres", () => {
    expect(bandVorschlag({ muster: "ziehen_horizontal" }, [1, 2, 3], [{ last: 2, wdh: 16, rir: 3 }], 10, 12, 2)?.stufe).toBe(3)
    expect(bandVorschlag({ muster: "ziehen_horizontal" }, [1, 2, 3], [{ last: 2, wdh: 6, rir: 0 }], 10, 12, 2)?.stufe).toBe(1)
    expect(bandVorschlag({ muster: "ziehen_horizontal" }, [1, 2, 3], [{ last: 2, wdh: 11, rir: 2 }], 10, 12, 2)?.stufe).toBe(2)
  })
  it("Unterstützung: unter der Vorgabe ohne Band schlägt ein Band vor", () => {
    const kg = (f: string) => ({ gelb: 5, rot: 11, schwarz: 18, lila: 25, "grün": 35, blau: 45, orange: 55 })[f] ?? 0
    const h = hilfeBedarf([{ wdh: 2, rir: 0 }], 6, 2, { uebung: "dips_brust", koerper_kg: 80, kg })
    expect(h?.farbe).toBeDefined()
    expect(kg(h!.farbe)).toBeGreaterThan(0)
    expect(hilfeBedarf([{ wdh: 8, rir: 1 }], 6, 2, { uebung: "dips_brust", koerper_kg: 80, kg })).toBeNull()
  })
})
