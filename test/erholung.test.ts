// Erholungs-Check je Muskelgruppe: erster Arbeitssatz gegen das letzte Mal, „nicht erholt“ erst nach zwei schwächeren
// Einheiten hintereinander, Vorschlag „ein Satz weniger“ im eigenen Plan, kein „mehr Sätze“ für nicht erholte Gruppen
import { describe, expect, it } from "vitest"
import { einheitAusPlan, planAusText } from "../src/logik/eigenerPlan"
import { ABFALL, erholungJeGruppe, erholungsVergleiche, ersterSatz } from "../src/logik/erholung"
import { zuordnen } from "../src/logik/kraftbuch"
import { rueckblick, uebernehmen } from "../src/logik/rueckblick"
import { beispielReha, leer, neuesProfil } from "../src/logik/speicher"
import type { Daten, Protokoll, Satz } from "../src/logik/typen"

const s = (last: number, wdh: number, rir = 1): Satz => ({ last, wdh, rir })
const p = (datum: string, id: string, saetze: Satz[]): Protokoll => ({ datum, uebung: id, saetze })
const gruppeVon = (id: string) => (id === "latzug" ? "ruecken" : id === "bankdruecken_lh" ? "brust" : null)
const immer = () => true

function aufbau(): Daten {
  const profil = { ...neuesProfil("2026-10-05"), ziel: "muskelaufbau" as const, planart: "eigen" as const, folge: "fortlaufend" as const }
  const text = Array.from({ length: 12 }, (_, i) => "Tag " + (i + 1) + ": Tag " + (i + 1) + "\nLatzug 3 x 10-12\nLateral Raise 2 x 12-15").join("\n")
  return { ...leer(), profil, eigenerPlan: planAusText(text, "Test", zuordnen) }
}

describe("Erholungs-Check", () => {
  it("erster Arbeitssatz: mit Gewicht, ohne vertippte Sätze und ohne Band", () => {
    expect(ersterSatz([{ last: null, wdh: 10, rir: 2 }, { ...s(60, 10), unplausibel: true }, s(55, 9)])).toEqual(s(55, 9))
    expect(ersterSatz([{ ...s(0, 8), hilfe_kg: 20 }])).toBeNull()
  })

  it("vergleicht nur ähnliche erste Sätze und nur an Tagen, die zählen", () => {
    const pr = [p("2026-11-02", "latzug", [s(60, 10, 2)]), p("2026-11-04", "latzug", [s(60, 8)]), p("2026-11-06", "latzug", [s(40, 15)]), p("2026-11-09", "latzug", [s(55, 8)])]
    const v = erholungsVergleiche(pr, gruppeVon, (d) => d !== "2026-11-06")
    // 04.11. gegen 02.11.; 06.11. zählt nicht (z. B. Entlastung); 09.11. gegen 04.11.
    expect(v.map((x) => x.vorher + ">" + x.datum)).toEqual(["2026-11-02>2026-11-04"])
    expect(v[0].erholt).toBe(false)
    expect(v[0].neu / v[0].alt).toBeLessThan(1 - ABFALL)
    // zu verschieden (15 statt 10 Wiederholungen, 40 statt 60 kg): kein Vergleich
    expect(erholungsVergleiche(pr.slice(1, 3), gruppeVon, immer)).toEqual([])
  })

  it("„nicht erholt“ erst nach zwei schwächeren Einheiten, ein schwacher Tag allein ergibt noch kein Urteil", () => {
    const eins = erholungsVergleiche([p("2026-11-02", "latzug", [s(60, 10, 2)]), p("2026-11-04", "latzug", [s(60, 8)])], gruppeVon, immer)
    expect(erholungJeGruppe(eins, "2026-11-08")).toEqual({})
    const zwei = erholungsVergleiche([p("2026-11-02", "latzug", [s(60, 10, 2)]), p("2026-11-04", "latzug", [s(60, 8)]), p("2026-11-06", "latzug", [s(55, 8)])], gruppeVon, immer)
    expect(erholungJeGruppe(zwei, "2026-11-08").ruecken.stand).toBe("knapp")
    const wieder = erholungsVergleiche([p("2026-11-02", "latzug", [s(60, 10, 2)]), p("2026-11-04", "latzug", [s(60, 8)]), p("2026-11-06", "latzug", [s(60, 10, 2)])], gruppeVon, immer)
    expect(erholungJeGruppe(wieder, "2026-11-08").ruecken.stand).toBe("erholt")
  })

  it("Wochenrückblick: Gruppe „nicht erholt“, Vorschlag ein Satz weniger, kein „mehr Sätze“, wirkt im Plan", () => {
    const d = aufbau()
    d.protokoll.push(p("2026-10-13", "latzug", [s(60, 10, 2), s(60, 10, 1)]), p("2026-10-20", "latzug", [s(60, 8), s(60, 8)]), p("2026-10-27", "latzug", [s(55, 8), s(55, 8)]))
    const r = rueckblick(d, "2026-10-26", "2026-11-02")
    expect(r.erholung.ruecken).toBe("knapp")
    expect(r.vorschlaege.some((x) => x.art === "saetze" && x.gruppe === "ruecken")).toBe(false)
    const v = r.vorschlaege.find((x) => x.art === "erholung")
    expect(v && v.art === "erholung" ? v.teile.map((t) => t.uebung + " -" + t.minus) : []).toEqual(["latzug -1"])
    uebernehmen(d, v!, "2026-11-02")
    expect(d.satzplus?.latzug?.n).toBe(-1)
    const e = einheitAusPlan(d.profil!, d, d.eigenerPlan!.tage[0], "2026-11-02", 0, () => [])
    expect(e.plaetze.find((x) => x.uebung.id === "latzug")!.vorgabe.saetze).toBe(2)
    expect(e.hinweise.join(" ")).toMatch(/Weniger Sätze als im Plan bei .*\(-1\)/)
    // gerade übernommen: kommt nicht gleich wieder
    expect(rueckblick(d, "2026-10-26", "2026-11-03").vorschlaege.some((x) => x.art === "erholung")).toBe(false)
  })

  it("Entlastungswochen zählen nicht, und in der Reha ist der Check aus", () => {
    const d = aufbau()
    d.protokoll.push(p("2026-10-13", "latzug", [s(60, 10, 2)]), p("2026-10-20", "latzug", [s(60, 8)]), p("2026-10-27", "latzug", [s(55, 8)]))
    d.erledigt.push({ datum: "2026-10-27", art: "kraft", titel: "Tag 3", minuten: 40, saetze: 2, xp: 10, entlastung: true } as Daten["erledigt"][number])
    expect(rueckblick(d, "2026-10-26", "2026-11-02").erholung.ruecken).toBeUndefined()
    // Reha: Schmerz und Phase steuern das Training, kein Erholungs-Check
    const r = aufbau()
    r.protokoll.push(p("2026-10-13", "latzug", [s(60, 10, 2)]), p("2026-10-20", "latzug", [s(60, 8)]), p("2026-10-27", "latzug", [s(55, 8)]))
    r.profil = { ...beispielReha("2026-10-05"), planart: "eigen" }
    expect(rueckblick(r, "2026-10-26", "2026-11-02").erholung).toEqual({})
  })
})
