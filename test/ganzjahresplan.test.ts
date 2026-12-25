// Ganzjahresplan: 52 Wochen als eigener Plan, Klimmzüge als Schwerpunkt, Maximum berechnet und nur einmal im Quartal neu
import { describe, expect, it } from "vitest"
import { uebung } from "../src/daten/uebungen/index"
import { einheitAusPlan, naechsterPlanTag, planAbschnitte, planVorgabe, letzteHaltezeit } from "../src/logik/eigenerPlan"
import { JAHRESPLAN, berechnetesMaximum, jahresplanAnpassen, jahresplanOffen, jahresplanStarten, jahresplanTage, jahresplanVeraltet, planDecke, planRinge, klimmzugTest, laufA, prozentFuer, RESERVE_MAX, laufB, quartalsMaximum, wocheVon } from "../src/logik/ganzjahresplan"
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
    expect(woche(6)[0].uebungen.filter((u) => u.id === "kniebeuge_lh").map((u) => [u.saetze, u.prozent![0]])).toEqual([[2, 0.81]])
    // keine Einzelwiederholungen in den Hauptübungen
    for (const t of tage) for (const u of t.uebungen) if (u.prozent) expect(u.wdh_von, "Woche " + t.woche + " " + u.name).toBeGreaterThanOrEqual(2)
  })

  it("Prozent und Reserve passen zusammen, höchstens 4 im Tank (25.12.2026)", () => {
    for (const t of tage)
      for (const u of t.uebungen)
        if (u.prozent) {
          const ort = "Woche " + t.woche + " " + u.name
          expect(u.rir!, ort).toBeLessThanOrEqual(RESERVE_MAX)
          const faktor = u.id === "bankdruecken_lh_pause" ? 0.97 : 1
          expect(u.prozent[0] * 100, ort).toBeGreaterThanOrEqual(prozentFuer(u.wdh_von, u.rir!) * faktor - 0.5)
        }
    // Bankdrücken mit Pause, Woche 1: 7 Wiederholungen mit 3 im Tank sind etwa 72,5 %, nicht 65 %
    const bank = woche(1).flatMap((x) => x.uebungen).find((u) => u.id === "bankdruecken_lh_pause")!
    expect([bank.wdh_von, bank.rir, bank.prozent![0]]).toEqual([7, 3, 0.725])
    // Kreuzheben, Woche 1: schwerer Satz mit 4 im Tank statt 6
    const kh = woche(1).flatMap((x) => x.uebungen).filter((u) => u.id === "kreuzheben_lh")
    expect(kh.map((u) => [u.wdh_von, u.rir])).toEqual([[4, 4], [6, 4]])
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
    expect(knie(1).map((u) => [u.saetze, u.wdh_von, u.prozent![0]])).toEqual([[1, 5, 0.765], [2, 8, 0.71]])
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

describe("Ganzjahresplan und Deckenhöhe", () => {
  const flach = jahresplanTage(0, 240)
  const zuHoch = (t: PlanTag[], decke: number) => t.flatMap((x) => x.uebungen.filter((u) => u.id && uebung(u.id)!.hoehe_cm > decke && !/^(klimmzug|knieheben_haengend|dips_schlingentrainer)/.test(u.id)).map((u) => "Woche " + x.woche + " " + u.id))

  it("unter 2,40 m: keine Sprünge nach oben, kein freier Handstand, Muscle-up nur an tiefen Ringen", () => {
    expect(zuHoch(flach, 240)).toEqual([])
    const namen = new Set(flach.flatMap((t) => t.uebungen.map((u) => u.name)))
    for (const n of ["Sprung auf die Box", "Strecksprung", "Hocksprung", "Niedersprung mit Absprung", "Squat Jump aus der Hocke", "Handstand frei (Kick-ups)", "Ring-Muscle-up", "Brust-zur-Stange-Klimmzug", "Handstand im Winkel (Füße auf der Box)"]) expect(namen.has(n), n).toBe(false)
    // Brust zur Wand passt unter 2,40 m (so im Training gehalten, 25.12.2026), das ganze Jahr über statt freier Kick-ups
    expect(namen.has("Handstand an der Wand")).toBe(true)
    expect(woche(47).flatMap((t) => t.uebungen).some((u) => u.id === "handstand_halten_wand")).toBe(false)
    expect(flach.filter((t) => t.woche === 47).flatMap((t) => t.uebungen).some((u) => u.id === "handstand_halten_wand")).toBe(true)
    // unter 2,20 m bleibt es beim Handstand im Winkel
    const sehrFlach = new Set(jahresplanTage(0, 220).flatMap((t) => t.uebungen.map((u) => u.name)))
    expect(sehrFlach.has("Handstand im Winkel (Füße auf der Box)")).toBe(true)
    expect(sehrFlach.has("Handstand an der Wand")).toBe(false)
    expect(namen.has("Ring-Muscle-up an tiefen Ringen")).toBe(true)
    // Kein Hinweis schickt auf die Box oder nennt die Sprunghöhe
    for (const t of flach) {
      expect(t.hinweis || "").not.toMatch(/Sprunghöhe/)
      for (const u of t.uebungen) expect(u.hinweis || "", "Woche " + t.woche + " " + u.name).not.toMatch(/auf die Box|Maximale Höhe/)
    }
    // Der Kontrast zur Kniebeuge springt nach vorn
    expect(flach.find((t) => t.woche === 20)!.uebungen.find((u) => u.id === "kniebeuge_lh")!.hinweis).toMatch(/3 Weitsprünge aus dem Stand/)
  })

  it("die flache Fassung hat gleich viele Übungen, ähnlich viele Sprungsätze und passt in dieselbe Zeit", () => {
    const d = daten()
    const spruenge = (t: PlanTag) => t.uebungen.filter((u) => u.gruppe === "P")
    for (let i = 0; i < tage.length; i++) {
      expect(flach[i].uebungen.length, "Woche " + tage[i].woche + " " + tage[i].titel).toBe(tage[i].uebungen.length)
      const [a, b] = [tage[i], flach[i]].map((t) => spruenge(t).reduce((s, u) => s + u.saetze, 0))
      expect(Math.abs(a - b), "Woche " + tage[i].woche + " " + tage[i].titel).toBeLessThanOrEqual(1)
      const e = einheitAusPlan(d.profil!, d, flach[i], "2027-01-04", 0, () => [])
      expect(e.minuten, "Woche " + flach[i].woche + " " + flach[i].titel).toBeLessThanOrEqual(62)
      // Krafttraining bleibt gleich: alles außer Sprüngen und Skills
      const kraft = (t: PlanTag) => JSON.stringify(t.uebungen.filter((u) => u.gruppe !== "P" && u.gruppe !== "S" && u.id !== "kniebeuge_lh"))
      expect(kraft(flach[i])).toBe(kraft(tage[i]))
    }
    // jede Sprungeinheit mit mindestens zwei verschiedenen Übungen
    for (const t of flach) if (spruenge(t).length) expect(new Set(spruenge(t).map((u) => u.id)).size).toBe(spruenge(t).length)
  })

  it("hohe Räume behalten den Plan unverändert; 2,60 m tauscht nur, was dort nicht passt", () => {
    expect(JSON.stringify(jahresplanTage(0, 300))).toBe(JSON.stringify(tage))
    const mittel = jahresplanTage(0, 260)
    expect(zuHoch(mittel, 260)).toEqual([])
    expect(mittel[0].uebungen.some((u) => u.id === "box_sprung")).toBe(true)
    expect(mittel[0].uebungen.some((u) => u.id === "handstand_halten_wand")).toBe(true)
    // Muscle-up aus dem freien Hang braucht mehr als 2,60 m
    expect(mittel.some((t) => t.uebungen.some((u) => u.name === "Ring-Muscle-up"))).toBe(false)
  })

  it("die Decke kommt vom niedrigsten Trainingsort", () => {
    const d = daten()
    const ort = d.profil!.orte[0]
    d.profil!.orte = [{ ...ort, deckenhoehe_cm: 400 }, { ...ort, name: "Keller", deckenhoehe_cm: 240 }]
    d.profil!.woche = d.profil!.woche.map((_, i) => (i === 0 ? { art: "training", ort: 0 } : i === 2 ? { art: "training", ort: 1 } : { art: "frei" }))
    expect(planDecke(d)).toBe(240)
    d.profil!.woche = d.profil!.woche.map((_, i) => (i === 0 ? { art: "training", ort: 0 } : { art: "frei" }))
    expect(planDecke(d)).toBe(400)
  })

  it("ein laufender Plan passt seine offenen Tage an, Erledigtes bleibt", () => {
    const d = daten()
    d.profil!.orte = [{ ...d.profil!.orte[0], deckenhoehe_cm: 240 }]
    // Plan aus der Zeit vor der Anpassung: ohne Fassung, mit Sprüngen nach oben
    const alt = d.eigenerPlan!.tage.filter((t) => t.nr <= 3)
    d.eigenerPlan = { name: JAHRESPLAN, quelle: "jahresplan", start: "2026-12-14", tage: [...alt, ...jahresplanTage(3)] }
    d.erledigt.push({ datum: "2026-12-14", art: "kraft", titel: "A", minuten: 55, saetze: 20, xp: 10, plan_nr: 4 } as Daten["erledigt"][number])
    const erster = JSON.stringify(d.eigenerPlan.tage[3])
    expect(jahresplanVeraltet(d)).toBe(true)
    const anders = jahresplanAnpassen(d)
    expect(anders).toBeGreaterThan(100)
    expect(d.eigenerPlan.tage.length).toBe(3 + 260)
    expect(d.eigenerPlan.tage.map((t) => t.nr)).toEqual(Array.from({ length: 263 }, (_, i) => i + 1))
    // der erledigte Montag bleibt, wie er war; ab Dienstag gilt die flache Fassung
    expect(JSON.stringify(d.eigenerPlan.tage[3])).toBe(erster)
    expect(JSON.stringify(d.eigenerPlan.tage.slice(4))).toBe(JSON.stringify(jahresplanTage(3, 240, planRinge(d)).slice(1)))
    expect(d.eigenerPlan.decke_cm).toBe(240)
    expect(jahresplanVeraltet(d)).toBe(false)
    expect(jahresplanAnpassen(d)).toBe(0)
    // höhere Decke unter Profil, Orte: der Plan zieht nach
    d.profil!.orte = [{ ...d.profil!.orte[0], deckenhoehe_cm: 300 }]
    expect(jahresplanVeraltet(d)).toBe(true)
    jahresplanAnpassen(d)
    expect(d.eigenerPlan.tage[8].uebungen.some((u) => u.id === "box_sprung")).toBe(true)
    // andere Pläne bleiben unberührt
    const k = daten()
    expect(jahresplanVeraltet(k)).toBe(false)
    expect(jahresplanAnpassen(k)).toBe(0)
  })

  it("Starten nimmt die Deckenhöhe gleich mit", () => {
    const d = daten()
    d.profil!.orte = [{ ...d.profil!.orte[0], deckenhoehe_cm: 240 }]
    jahresplanStarten(d, "2026-12-14")
    expect(d.eigenerPlan!.decke_cm).toBe(240)
    expect(jahresplanVeraltet(d)).toBe(false)
    expect(d.eigenerPlan!.tage.some((t) => t.uebungen.some((u) => u.id === "box_sprung"))).toBe(false)
  })
})

describe("Ganzjahresplan unter 2,20 m", () => {
  const niedrig = jahresplanTage(0, 220)
  it("nur Übungen, die unter die Decke passen; Sprünge nur noch zur Seite", () => {
    const zuHoch = niedrig.flatMap((x) => x.uebungen.filter((u) => u.id && uebung(u.id)!.hoehe_cm > 220 && !/^(klimmzug|knieheben_haengend|dips_schlingentrainer|trizeps_ueberkopf|schulterdruecken_lh$)/.test(u.id)).map((u) => "Woche " + x.woche + " " + u.id))
    // Stange, Ringe und Überkopfübungen (Überkopfdrücken, Trizeps über Kopf) bleiben: Die Stange hängt im Raum, über Kopf
    // drückt man unter niedriger Decke im Sitzen oder kniend (Tausch „Immer“)
    expect(zuHoch).toEqual([])
    const ids = new Set(niedrig.flatMap((t) => t.uebungen.filter((u) => u.gruppe === "P").map((u) => u.id)))
    expect(Array.from(ids).sort()).toEqual(["linienspruenge_seitlich", "seitliche_bounds", "skater"])
    expect(niedrig[0].hinweis).toMatch(/Fitness-Check fest \(Taille\)/)
    expect(niedrig.find((t) => t.woche === 20)!.uebungen.find((u) => u.id === "kniebeuge_lh")!.hinweis).toMatch(/Skater-Sprünge/)
  })
  it("ähnlich viele Sprungsätze wie in der hohen Fassung, höchstens so viele Übungen", () => {
    for (let i = 0; i < tage.length; i++) {
      const sp = (t: PlanTag) => t.uebungen.filter((u) => u.gruppe === "P")
      expect(Math.abs(sp(tage[i]).reduce((s, u) => s + u.saetze, 0) - sp(niedrig[i]).reduce((s, u) => s + u.saetze, 0)), "Woche " + tage[i].woche + " " + tage[i].titel).toBeLessThanOrEqual(1)
      expect(sp(niedrig[i]).length).toBeLessThanOrEqual(sp(tage[i]).length)
      expect(new Set(sp(niedrig[i]).map((u) => u.id)).size).toBe(sp(niedrig[i]).length)
    }
  })
})

describe("Klimmzüge für wenige Wiederholungen", () => {
  it("Montag ohne feste Mindestzahl über 2, Mittwoch und Donnerstag ab 1 Wiederholung", () => {
    const mo = woche(2)[0].uebungen.find((u) => u.id === "klimmzug_gewicht")!
    expect(mo.wdh_von).toBe(2)
    expect(mo.hinweis).toMatch(/Unter 8 Klimmzügen/)
    expect(woche(2)[2].uebungen.find((u) => u.id === "klimmzug")!.wdh_von).toBe(1)
    expect(woche(2)[3].uebungen.find((u) => u.id === "klimmzug_untergriff")!.wdh_von).toBe(1)
  })
  it("Kniebeuge: jede Wiederholung schnell hoch", () => {
    for (const nr of [1, 7, 20, 30, 47]) for (const u of woche(nr)[0].uebungen.filter((x) => x.id === "kniebeuge_lh")) expect(u.hinweis).toMatch(/so schnell hoch wie möglich/)
  })
})

describe("freie Halteübungen", () => {
  it("werden in Sekunden erfasst, nicht mit Gewicht", () => {
    const d = daten()
    const t = jahresplanTage(0, 220)[0]
    const e = einheitAusPlan(d.profil!, d, t, "2027-01-04", 0, () => [])
    const p = e.plaetze.find((x) => x.uebung.name === "Handstand im Winkel (Füße auf der Box)")!
    expect(p.uebung.belastung).toBe("zeit")
    expect(p.vorgabe.last).toBe(20)
    const w = einheitAusPlan(d.profil!, d, jahresplanTage(0, 240)[0], "2027-01-04", 0, () => []).plaetze.find((x) => x.uebung.id === "handstand_halten_wand")!
    expect(w.vorgabe.last).toBe(30)
    const b = einheitAusPlan(d.profil!, d, tage[1], "2027-01-05", 0, () => []).plaetze.find((x) => x.uebung.name === "Tuck Front Lever")!
    expect(b.uebung.belastung).toBe("zeit")
  })

  it("Übungen einer Gruppe haben gleich viele Sätze (die Runde läuft so, wie der Plan sie zeigt)", () => {
    for (const plan of [jahresplanTage(), jahresplanTage(0, 220, false)])
      for (const t of plan) {
        const je = new Map<string, Set<number>>()
        for (const u of t.uebungen) if (u.gruppe) je.set(u.gruppe, (je.get(u.gruppe) ?? new Set()).add(u.saetze))
        for (const [g, s] of je) expect(s.size, t.titel + " Woche " + t.woche + " Gruppe " + g).toBe(1)
      }
  })

  it("ohne Ringe an Decke oder Balken: keine Ring- und Muscle-up-Übungen, dafür Stange", () => {
    const ohne = jahresplanTage(0, 240, false)
    const ids = new Set(ohne.flatMap((t) => t.uebungen.map((u) => u.id || "")))
    for (const id of ["muscle_up_uebergang_tief", "muscle_up_negativ", "muscle_up_tief", "muscle_up_tief_fusshilfe", "muscle_up_ringe", "muscle_up_ringe_hilfe", "klimmzug_explosiv_ringe"]) expect(ids.has(id), id).toBe(false)
    expect(ids.has("klimmzug_exzentrisch_betont")).toBe(true)
    const d1 = ohne.find((t) => t.titel.startsWith("D"))!
    expect(d1.uebungen.find((u) => u.id === "false_grip_hang")!.name).toBe("False-Grip-Hang an der Stange")
    // mit Ringen bleibt alles wie bisher
    expect(JSON.stringify(jahresplanTage(0, 240, undefined))).toBe(JSON.stringify(jahresplanTage(0, 240)))
    expect(jahresplanTage(0, 240).some((t) => t.uebungen.some((u) => u.id === "muscle_up_uebergang_tief"))).toBe(true)
  })

  it("Ringe aus dem Profil: nur wenn ein Trainingsort sie hat", () => {
    const d = daten()
    expect(planRinge(d)).toBe(false)
    d.profil!.orte = [{ ...d.profil!.orte[0], geraete: [...d.profil!.orte[0].geraete, "ringe_decke"] }]
    expect(planRinge(d)).toBe(undefined)
    expect(planRinge({ profil: null } as unknown as Daten)).toBe(undefined)
    // gespeicherter Plan ohne Ringe wird veraltet, sobald sie hängen
    d.profil!.orte = [{ ...d.profil!.orte[0], geraete: d.profil!.orte[0].geraete.filter((g) => g !== "ringe_decke") }]
    jahresplanStarten(d, "2026-12-14")
    expect(d.eigenerPlan!.ringe).toBe(false)
    expect(jahresplanVeraltet(d)).toBe(false)
    d.profil!.orte = [{ ...d.profil!.orte[0], geraete: [...d.profil!.orte[0].geraete, "ringe_decke"] }]
    expect(jahresplanVeraltet(d)).toBe(true)
    jahresplanAnpassen(d)
    expect(d.eigenerPlan!.ringe).toBe(undefined)
  })

  it("Haltezeit: blieb das letzte Mal weit unter dem Plan, zählt das Geschaffte", () => {
    const d = daten()
    const pu = tage.find((t) => t.titel.startsWith("D"))!.uebungen.find((u) => u.id === "front_lever_tuck")!
    const u = uebung("front_lever_tuck")!
    const ohne = planVorgabe(d, pu, u, [], "2026-12-18", "neben")
    expect(ohne.last).toBe(Math.round((pu.wdh_von + pu.wdh_bis) / 2))
    d.protokoll.push({ datum: "2026-12-15", uebung: "front_lever_tuck", saetze: [0, 1, 1, 0, 1].map((x) => ({ last: null, wdh: 1, rir: 2, sekunden: x })) })
    expect(letzteHaltezeit(d, "front_lever_tuck", "2026-12-18")).toEqual({ sekunden: 1, datum: "2026-12-15" })
    const v = planVorgabe(d, pu, u, [], "2026-12-18", "neben")
    expect(v.last).toBe(3)
    expect(v.begruendung).toContain("Band um die Stange")
    // knapp darunter: zwei Sekunden mehr als geschafft
    d.protokoll.push({ datum: "2026-12-16", uebung: "front_lever_tuck", saetze: [{ last: null, wdh: 1, rir: 2, sekunden: 5 }] })
    expect(planVorgabe(d, pu, u, [], "2026-12-18", "neben").last).toBe(Math.min(Math.round((pu.wdh_von + pu.wdh_bis) / 2), 7))
    // geschafft: Planzeit
    d.protokoll.push({ datum: "2026-12-17", uebung: "front_lever_tuck", saetze: [{ last: null, wdh: 1, rir: 2, sekunden: 12 }] })
    expect(planVorgabe(d, pu, u, [], "2026-12-18", "neben").last).toBe(Math.round((pu.wdh_von + pu.wdh_bis) / 2))
  })
})
