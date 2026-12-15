import { describe, expect, it } from "vitest"
import { ablaufPlan, SEITENWECHSEL_S, VORBEREITEN_S } from "../src/logik/ablauf"
import type { Platz, Satz } from "../src/logik/typen"

const platz = (name: string, extra: Partial<Platz["uebung"]>, vorgabe: Partial<Platz["vorgabe"]>, gleichzeitig = false) =>
  ({ rolle: "mobil", muster: "mobilitaet", uebung: { id: name, name, belastung: "zeit", ...extra }, vorgabe: { saetze: 2, wdh_von: 1, wdh_bis: 1, rir: 0, last: 30, modell: "zeit", pause_s: 20, begruendung: "", ...vorgabe }, gleichzeitig }) as unknown as Platz
const satz = (fertig = false, sekunden?: number) => ({ last: null, wdh: 1, rir: 0, fertig, ...(sekunden ? { sekunden } : {}) }) as Satz & { fertig: boolean }

describe("ablaufPlan", () => {
  it("einseitige Dehnung: je Satz beide Seiten mit Seitenwechsel, Pause zwischen den Sätzen", () => {
    const s = ablaufPlan([platz("taube", { einseitig: true }, {})], [[satz(false, 45), satz(false, 45)]])
    expect(s.map((x) => x.art)).toEqual(["vorbereiten", "halten", "seitenwechsel", "halten", "pause", "halten", "seitenwechsel", "halten"])
    expect(s[0].s).toBe(VORBEREITEN_S)
    expect(s[1].s).toBe(45)
    expect(s[2].s).toBe(SEITENWECHSEL_S)
    expect(s.filter((x) => x.fertig).map((x) => x.k)).toEqual([0, 1])
  })
  it("beidseitig gleichzeitig: kein Seitenwechsel; fertige Sätze und Übungen werden übersprungen", () => {
    const s = ablaufPlan([platz("a", { einseitig: true }, {}, true), platz("b", {}, { last: 20 })], [[satz(true), satz()], [satz()]])
    expect(s.map((x) => x.art + x.i + x.k)).toEqual(["vorbereiten01", "halten01", "vorbereiten10", "halten10"])
    expect(s[3].s).toBe(20)
  })
  it("Wiederholungsübung wartet auf Antippen", () => {
    const s = ablaufPlan([platz("kb", { belastung: "wiederholungen" }, { wdh_von: 8, wdh_bis: 10, saetze: 1 })], [[satz()]])
    expect(s[1]).toMatchObject({ art: "wdh", s: 0, fertig: true })
    expect(s[1].text).toContain("8 bis 10")
  })
})
