// Ganzjahresplan: 52 Wochen als eigener Plan, Klimmzüge als Schwerpunkt, Maximum berechnet und nur einmal im Quartal neu
import { describe, expect, it } from "vitest"
import { uebung } from "../src/daten/uebungen/index"
import { einheitAusPlan, naechsterPlanTag, planAbschnitte, planVorgabe } from "../src/logik/eigenerPlan"
import { JAHRESPLAN, berechnetesMaximum, jahresplanOffen, jahresplanStarten, jahresplanTage, klimmzugTest, laufA, laufB, quartalsMaximum, wocheVon } from "../src/logik/ganzjahresplan"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Daten, PlanTag, Uebung } from "../src/logik/typen"

const tage = jahresplanTage()
const woche = (nr: number) => tage.filter((t) => t.woche === nr)
const saetze = (t: PlanTag[]) => t.reduce((s, x) => s + x.uebungen.reduce((a, u) => a + u.saetze, 0), 0)

function daten(): Daten {
  const d = { ...leer(), profil: { ...neuesProfil("2026-10-01"), planart: "eigen" as const, folge: "fortlaufend" as const } }
  d.eigenerPlan = { name: "Kraftbuch", quelle: "kraftbuch", start: "2026-10-01", tage: [1, 2, 3, 4, 5].map((nr) => ({ nr, titel: "Tag " + nr, abschnitt: nr < 3 ? "Powerbuilding 2.0" : "Powerbuilding 3.0", uebungen: [{ id: "latzug", name: "Latzug", saetze: 3, wdh_von: 8, wdh_bis: 12 }] })) }
  d.erledigt = [1, 2, 3].map((n) => ({ datum: "2026-12-0" + n, art: "kraft", titel: "Tag " + n, minuten: 50, saetze: 3, xp: 10, plan_nr: n }) as Daten["erledigt"][number])
  d.maxwerte = { kniebeuge_lh: { kg: 150, datum: "2026-11-18" }, bankdruecken_lh: { kg: 120, datum: "2026-11-18" }, kreuzheben_lh: { kg: 180, datum: "2026-11-13" } }
  return d
}

describe("Ganzjahresplan", () => {
  it("hat 52 Wochen mit je fünf Tagen, fortlaufend nummeriert", () => {
    expect(tage.length).toBe(260)
    expect(jahresplanTage(68).map((t) => t.nr)).toEqual(Array.from({ length: 260 }, (_, i) => 69 + i))
    for (let nr = 1; nr <= 52; nr++) expect(woche(nr).map((t) => t.titel[0])).toEqual(["A", "B", "C", "D", "E"])
    expect(new Set(tage.map((t) => t.abschnitt)).size).toBe(8)
    expect(tage[0].abschnitt).toBe("Phase 1 Grundlage, Teil 1")
    expect(tage[259].abschnitt).toBe("Phase 4 Schwere Kraft und Sprungleistung, Teil 2")
  })

  it("nennt nur Übungen aus der Datenbank; freie Übungen haben einen Namen", () => {
    for (const t of tage)
      for (const u of t.uebungen) {
        if (u.id) expect(uebung(u.id), u.id).toBeDefined()
        else expect(u.name.length).toBeGreaterThan(3)
        expect(u.saetze).toBeGreaterThanOrEqual(1)
        expect(u.wdh_bis).toBeGreaterThanOrEqual(u.wdh_von)
        if (u.prozent) {
          expect(u.prozent[0]).toBeGreaterThanOrEqual(0.6)
          expect(u.prozent[1]).toBeLessThanOrEqual(1)
        }
      }
  })

  it("leichtere Woche am Ende jedes Teils, keine Test- und keine Peak-Wochen", () => {
    const leicht = [6, 13, 19, 26, 32, 39, 45, 52]
    for (let nr = 1; nr <= 52; nr++) expect(wocheVon(nr).art, "Woche " + nr).toBe(leicht.indexOf(nr) >= 0 ? "deload" : "normal")
    for (const n of leicht) expect(saetze(woche(n)), "Woche " + n).toBeLessThan(saetze(woche(n - 1)) * 0.8)
    expect(tage.some((t) => /test/i.test(t.titel))).toBe(false)
    // leichtere Woche: Gewicht bleibt, nur der Umfang sinkt
    expect(woche(6)[0].uebungen.filter((u) => u.id === "kniebeuge_lh").map((u) => [u.saetze, u.prozent![0]])).toEqual([[2, 0.8]])
    // keine Einzelwiederholungen in den Hauptübungen
    for (const t of tage) for (const u of t.uebungen) if (u.prozent) expect(u.wdh_von, "Woche " + t.woche + " " + u.name).toBeGreaterThanOrEqual(2)
  })

  it("jede Einheit passt in etwa eine Stunde", () => {
    const d = daten()
    for (const t of tage) {
      const e = einheitAusPlan(d.profil!, d, t, "2027-01-04", 0, () => [])
      expect(e.minuten, "Woche " + t.woche + " " + t.titel).toBeLessThanOrEqual(62)
      expect(e.minuten, "Woche " + t.woche + " " + t.titel).toBeGreaterThanOrEqual(20)
    }
  })

  it("Klimmzüge sind der Schwerpunkt: vier Tage je Woche, Test alle vier Wochen am Montag", () => {
    const klimm = (t: PlanTag) => t.uebungen.some((u) => (u.id || "").startsWith("klimmzug") || /klimmzug/i.test(u.name))
    for (let nr = 1; nr <= 52; nr++) expect(woche(nr).filter(klimm).length, "Woche " + nr).toBeGreaterThanOrEqual(wocheVon(nr).phase === 1 ? 4 : 3)
    expect([1, 2, 5, 9, 26, 52].map(klimmzugTest)).toEqual([true, false, true, true, false, false])
    for (const nr of [1, 5, 9]) expect(woche(nr)[0].uebungen.some((u) => u.id === "klimmzug" && u.wdh_text === "max.")).toBe(true)
    expect(woche(2)[0].uebungen.some((u) => u.id === "klimmzug_gewicht")).toBe(true)
  })

  it("Hauptübungen: schwerer Satz und leichtere Sätze danach; es steigt immer nur eine Stellschraube", () => {
    const knie = (nr: number) => woche(nr)[0].uebungen.filter((u) => u.id === "kniebeuge_lh")
    expect(knie(1).map((u) => [u.saetze, u.wdh_von, u.prozent![0]])).toEqual([[1, 5, 0.75], [2, 8, 0.7]])
    expect(knie(3).map((u) => u.saetze)).toEqual([1, 3])
    expect(knie(5)[0].prozent![0]).toBeGreaterThan(knie(1)[0].prozent![0])
    // Von Woche zu Woche im Teil: nie leichter, und im schweren Satz wächst Gewicht oder Wiederholungszahl
    for (const teil of [[1, 5], [7, 12], [14, 18], [46, 51]]) {
      for (let nr = teil[0] + 1; nr <= teil[1]; nr++) {
        const [a, b] = [woche(nr - 1)[1], woche(nr)[1]].map((t) => t.uebungen.filter((u) => u.id === "bankdruecken_lh"))
        expect(b[0].prozent![0], "Woche " + nr).toBeGreaterThanOrEqual(a[0].prozent![0])
        expect(b[1].prozent![0], "Woche " + nr).toBeGreaterThanOrEqual(a[1].prozent![0])
        if (b[0].prozent![0] === a[0].prozent![0]) expect(b[0].wdh_von, "Woche " + nr).toBeGreaterThanOrEqual(a[0].wdh_von)
      }
    }
    // Langsames Ablassen ist keine Steigerungsstufe (nicht belegt)
    for (const t of tage) for (const u of t.uebungen) if (u.prozent) expect(u.hinweis || "").not.toMatch(/Sekunden ablassen/)
    // der Hinweis nennt, was sich gegenüber der Vorwoche wirklich ändert (Bankdrücken hat in Woche 2 keinen Satz mehr)
    expect(knie(1)[0].hinweis).toMatch(/^Einstieg/)
    expect(knie(2)[0].hinweis).toMatch(/eine Wiederholung mehr/)
    expect(knie(2)[1].hinweis).toMatch(/ein Satz mehr/)
    expect(woche(2)[1].uebungen.filter((u) => u.id === "bankdruecken_lh")[1].hinweis).toBeUndefined()
    expect(knie(3)[0].hinweis).toMatch(/mehr Gewicht, dafür weniger Wiederholungen/)
    // Sätze danach in Phase 1: zwischen 2 und 4 im Tank (Muskelaufbau braucht Nähe zum Limit)
    for (let nr = 3; nr <= 12; nr++) if (nr !== 6) expect(knie(nr)[1].rir, "Woche " + nr).toBeLessThanOrEqual(4)
    expect(knie(12)[1].rir).toBe(2)
    // der schwere Satz nennt die Regel für die Tagesform
    expect(knie(2)[0].hinweis).toMatch(/2,5 % mehr oder weniger/)
    // keine Übung mehr als zweimal am Tag
    for (const t of tage) for (const u of t.uebungen) if (u.id) expect(t.uebungen.filter((x) => x.id === u.id).length).toBeLessThanOrEqual(2)
  })

  it("Läufe stehen als Hinweis am Mittwoch und Freitag", () => {
    expect(woche(4)[2].hinweis).toContain(laufB(4))
    expect(woche(4)[4].hinweis).toContain(laufA(4) + " Minuten")
    for (let nr = 1; nr <= 52; nr++) {
      expect(laufB(nr).length).toBeGreaterThan(10)
      expect(laufA(nr)).toBeGreaterThanOrEqual(30)
      expect(laufA(nr)).toBeLessThanOrEqual(60)
    }
    // Entlastung: kürzer als die Woche davor
    expect(laufA(6)).toBeLessThan(laufA(5))
    const d = daten()
    const e = einheitAusPlan(d.profil!, d, woche(4)[2], "2027-01-06", 0, () => [])
    expect(e.hinweise.some((h) => h.startsWith("Lauf heute Mittag"))).toBe(true)
    // viele Hinweise zu Übungen stehen bei der Übung, nicht gesammelt über der Einheit
    expect(e.hinweise.length).toBeLessThanOrEqual(3)
    expect(e.plaetze.some((p) => /Brust zur Wand/.test(p.vorgabe.begruendung))).toBe(true)
  })

  it("Starten ersetzt nur die offenen Tage und macht mit Woche 1 weiter", () => {
    const d = daten()
    d.tagplan = { "2": { saetze: { "0": 4 } }, "4": { saetze: { "0": 2 } } }
    expect(jahresplanOffen(d)).toBe(0)
    expect(jahresplanStarten(d, "2026-12-12")).toBe(2)
    expect(d.eigenerPlan!.name).toBe(JAHRESPLAN)
    expect(d.eigenerPlan!.tage.length).toBe(3 + 260)
    expect(naechsterPlanTag(d)!.nr).toBe(4)
    expect(naechsterPlanTag(d)!.woche).toBe(1)
    expect(naechsterPlanTag(d)!.titel[0]).toBe("A")
    expect(Object.keys(d.tagplan!)).toEqual(["2"])
    expect(jahresplanOffen(d)).toBe(260)
    expect(planAbschnitte(d).filter((a) => a.offen > 0).length).toBe(8)
    // noch einmal starten: wieder von vorn, ohne doppelte Tage
    jahresplanStarten(d, "2026-12-13")
    expect(d.eigenerPlan!.tage.length).toBe(3 + 260)
  })

  it("das Maximum wird berechnet: Mittel der besten drei schweren Einheiten aus sechs Wochen", () => {
    const d = daten()
    const satz = (last: number, wdh: number, rir: number) => ({ last, wdh, rir })
    d.protokoll.push(
      // außerhalb der sechs Wochen: zählt nicht
      { datum: "2026-10-20", uebung: "kreuzheben_lh", saetze: [satz(150, 3, 0)] },
      { datum: "2026-11-03", uebung: "kreuzheben_lh", saetze: [satz(120, 3, 1)] },
      { datum: "2026-11-09", uebung: "kreuzheben_lh", saetze: [satz(110, 3, 2), satz(110, 3, 3)] },
      // weit weg vom Limit (4 im Tank): zu ungenau, zählt nicht
      { datum: "2026-11-30", uebung: "kreuzheben_lh", saetze: [satz(105, 3, 4), satz(105, 3, 4)] },
      { datum: "2026-12-07", uebung: "kreuzheben_lh", saetze: [satz(100, 3, 0), satz(100, 3, 0)] },
      { datum: "2026-11-13", uebung: "kniebeuge_lh", saetze: [satz(100, 1, 1), satz(100, 1, 1), satz(100, 1, 1)] },
      // zwei Plätze am selben Tag sind eine Einheit
      { datum: "2026-12-10", uebung: "kniebeuge_lh", saetze: [satz(90, 1, 3)] },
      { datum: "2026-12-10", uebung: "kniebeuge_lh", saetze: [satz(80, 5, 2.5), satz(80, 5, 2.5), satz(80, 5, 2.5)] },
      // nur lange Sätze: dann zählen Sätze bis 10 Wiederholungen
      { datum: "2026-12-01", uebung: "frontkniebeuge_lh", saetze: [satz(50, 12, 1), satz(60, 8, 2)] },
    )
    expect(berechnetesMaximum(d, "kreuzheben_lh", "2026-12-12")).toBe(125.5)
    expect(berechnetesMaximum(d, "kniebeuge_lh", "2026-12-12")).toBe(104)
    expect(berechnetesMaximum(d, "frontkniebeuge_lh", "2026-12-12")).toBe(80)
    expect(berechnetesMaximum(d, "bankdruecken_lh", "2026-12-12")).toBe(0)
    // Start: berechnete Werte gelten, ohne verwertbare Sätze bleibt das eingetragene Maximum
    jahresplanStarten(d, "2026-12-12")
    expect(d.maxwerte!.kreuzheben_lh).toEqual({ kg: 125.5, datum: "2026-12-12" })
    expect(d.maxwerte!.kniebeuge_lh).toEqual({ kg: 104, datum: "2026-12-12" })
    expect(d.maxwerte!.bankdruecken_lh).toEqual({ kg: 120, datum: "2026-11-18" })
  })

  it("das Maximum bleibt im Quartal fest und wird nur am Quartalsende neu berechnet", () => {
    const d = daten()
    jahresplanStarten(d, "2026-12-12")
    const u = uebung("kniebeuge_lh") as Uebung
    const normal = d.eigenerPlan!.tage.find((t) => t.woche === 3 && t.titel[0] === "A")!
    const pu = normal.uebungen.find((x) => x.id === "kniebeuge_lh")!
    // starke Einheiten mitten im Quartal ändern die Vorgabe nicht
    d.protokoll.push({ datum: "2027-01-04", uebung: "kniebeuge_lh", saetze: [{ last: 140, wdh: 5, rir: 1 }] })
    expect(planVorgabe(d, pu, u, [], "2027-01-11", "haupt").last).toBe(Math.round(150 * pu.prozent![0] * 2) / 2)
    // kein Quartalsende: nichts passiert
    expect(quartalsMaximum(d, normal.nr, "2027-01-11")).toBeNull()
    // Quartalsende mit einem schwachen Tag: Das Mittel der besten drei zählt, der schlechte Tag fällt heraus
    const ende = d.eigenerPlan!.tage.find((t) => t.woche === 13 && t.titel[0] === "A")!
    d.protokoll.push({ datum: "2027-02-22", uebung: "kniebeuge_lh", saetze: [{ last: 135, wdh: 5, rir: 1 }] })
    d.protokoll.push({ datum: "2027-03-01", uebung: "kniebeuge_lh", saetze: [{ last: 130, wdh: 5, rir: 2 }] })
    d.protokoll.push({ datum: "2027-03-08", uebung: "kniebeuge_lh", saetze: [{ last: 140, wdh: 3, rir: 1 }] })
    d.protokoll.push({ datum: "2027-03-15", uebung: "kniebeuge_lh", saetze: [{ last: 120, wdh: 3, rir: 1 }] })
    const r = quartalsMaximum(d, ende.nr, "2027-03-15")!
    expect(r).toEqual({ id: "kniebeuge_lh", alt: 150, neu: 160.5 })
    expect(d.maxwerte!.kniebeuge_lh).toEqual({ kg: 160.5, datum: "2027-03-15" })
    // dauerhaft getauschte Übung: kein Maximum
    d.ersatz = { schulterdruecken_lh: "schulterdruecken_kh_sitzend" }
    const ohp = d.eigenerPlan!.tage.find((t) => t.woche === 13 && t.titel[0] === "D")!
    expect(quartalsMaximum(d, ohp.nr, "2027-03-18")).toBeNull()
  })
})
