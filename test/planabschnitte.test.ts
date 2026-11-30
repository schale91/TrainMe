// Abschnitte des eigenen Plans: offene Tage eines Abschnitts entfernen, Testwoche anhängen
import { describe, expect, it } from "vitest"
import { TESTWOCHE, abschnittEntfernen, amrapSpanne, istAmrap, naechsterPlanTag, offenePlanTage, planAbschnitte, testwocheAnhaengen } from "../src/logik/eigenerPlan"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Daten, PlanTag } from "../src/logik/typen"

const tag = (nr: number, abschnitt: string): PlanTag => ({ nr, titel: "Tag " + nr, abschnitt, uebungen: [{ id: "latzug", name: "Latzug", saetze: 3, wdh_von: 8, wdh_bis: 12 }] })

function daten(): Daten {
  const d = { ...leer(), profil: { ...neuesProfil("2026-10-01"), planart: "eigen" as const, folge: "fortlaufend" as const } }
  d.eigenerPlan = { name: "Kraftbuch", start: "2026-10-01", tage: [...[1, 2, 3, 4].map((n) => tag(n, "Powerbuilding 2.0")), ...[5, 6, 7].map((n) => tag(n, "Powerbuilding 3.0"))] }
  d.erledigt = [1, 2].map((n) => ({ datum: "2026-11-0" + n, art: "kraft", titel: "Tag " + n, minuten: 50, saetze: 3, xp: 10, plan_nr: n }) as Daten["erledigt"][number])
  return d
}

describe("Abschnitte des eigenen Plans", () => {
  it("zählt Tage und offene Tage je Abschnitt", () => {
    expect(planAbschnitte(daten())).toEqual([
      { name: "Powerbuilding 2.0", tage: 4, offen: 2 },
      { name: "Powerbuilding 3.0", tage: 3, offen: 3 },
    ])
  })
  it("entfernt nur die offenen Tage eines Abschnitts", () => {
    const d = daten()
    expect(abschnittEntfernen(d, "Powerbuilding 3.0")).toBe(3)
    expect(offenePlanTage(d).map((t) => t.nr)).toEqual([3, 4])
    // im laufenden Abschnitt bleiben die erledigten Tage
    expect(abschnittEntfernen(d, "Powerbuilding 2.0")).toBe(2)
    expect(d.eigenerPlan!.tage.map((t) => t.nr)).toEqual([1, 2])
  })
  it("Testwoche: drei Testtage am Ende, je ein AMRAP mit 90 %", () => {
    const d = daten()
    abschnittEntfernen(d, "Powerbuilding 3.0")
    testwocheAnhaengen(d)
    const t = d.eigenerPlan!.tage.filter((x) => x.abschnitt === TESTWOCHE)
    expect(t.map((x) => x.nr)).toEqual([5, 6, 7])
    expect(t.map((x) => x.uebungen[0].id)).toEqual(["kniebeuge_lh", "bankdruecken_lh", "kreuzheben_lh"])
    expect(t.every((x) => /test/i.test(x.titel) && istAmrap(x.uebungen[0]))).toBe(true)
    // bei 90 % sind etwa 3 bis 4 Wiederholungen zu erwarten
    expect(amrapSpanne(t[0].uebungen[0])!.bis).toBeLessThanOrEqual(5)
    // es geht mit dem Rest von Powerbuilding 2.0 weiter, dann kommen die Tests
    expect(offenePlanTage(d).map((x) => x.nr)).toEqual([3, 4, 5, 6, 7])
    expect(naechsterPlanTag(d)!.nr).toBe(3)
  })
})
