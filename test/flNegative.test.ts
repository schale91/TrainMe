// Tuck-Front-Lever-Negative statt der Fassung mit Band (Wunsch des Inhabers, 31.12.2026): Die Bänder waren zu lang, sobald
// die Hüfte oben war. Außerdem wirken dauerhafte Tausche (aus dem Chat oder „Immer tauschen“) auch auf die Vorstufe.
import { describe, expect, it } from "vitest"
import { DEHNUNGEN } from "../src/daten/dehnungen"
import { infoVon, uebung } from "../src/daten/uebungen/index"
import { einheitAusPlan } from "../src/logik/eigenerPlan"
import { jahresplanTage } from "../src/logik/ganzjahresplan"
import { aenderungenAnwenden, type ChatAenderung, type Hilfen } from "../src/logik/kiAenderung"
import { platzMit } from "../src/logik/plan"
import { rirZiele } from "../src/logik/rirverlauf"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Daten, Platz, Protokoll, Satz } from "../src/logik/typen"
import { mitVorstufe, vorstufeHeute } from "../src/logik/vorstufe"

const prot = (datum: string, u: string, saetze: Protokoll["saetze"]): Protokoll => ({ datum, uebung: u, saetze })
const wdh = (datum: string, n: number[]) => prot(datum, "front_lever_tuck_negativ", n.map((w) => ({ last: null, wdh: w, rir: 1 })))
const null_s = [prot("2026-12-25", "front_lever_tuck", [{ last: null, wdh: 1, rir: 4, sekunden: 0 }])]

describe("Übung Tuck-Front-Lever-Negative", () => {
  it("gibt es mit Anleitung, Wiederholungen und Figur", async () => {
    const u = uebung("front_lever_tuck_negativ")!
    const info = await infoVon(u)
    expect(u.name).toBe("Tuck-Front-Lever-Negative")
    expect(u.belastung).toBe("wiederholungen")
    expect(u.schwerer).toBe("front_lever_tuck")
    expect(u.geraete.flat()).not.toContain("band")
    expect(info.ausfuehrung?.join(" ")).toMatch(/Kopfüberhang/)
    expect(info.ausfuehrung?.join(" ")).toMatch(/3 bis 5 Sekunden/)
    expect(DEHNUNGEN.front_lever_tuck_negativ?.art).toBe("folge")
  })
  it("die Box steht nirgends mehr als Hilfe beim Tuck Front Lever", async () => {
    expect((await infoVon(uebung("front_lever_tuck")!)).varianten).not.toMatch(/Box/)
    expect((await infoVon(uebung("front_lever_tuck_band")!)).varianten).not.toMatch(/Box/)
  })
})

describe("Vorstufe: Negative statt Tuck Front Lever", () => {
  it("hält man ihn gar nicht, kommen die Negative", () => {
    expect(mitVorstufe([], "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck")
    expect(mitVorstufe(null_s, "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck_negativ")
    const fuenf_s = [prot("2026-12-25", "front_lever_tuck", [{ last: null, wdh: 1, rir: 2, sekunden: 5 }])]
    expect(mitVorstufe(fuenf_s, "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck")
    expect(mitVorstufe(null_s, "front_lever_advanced_tuck", "2026-12-29")).toBe("front_lever_advanced_tuck")
  })
  it("auch wer bisher die Fassung mit Band hatte, bekommt die Negative", () => {
    const mitBand = [...null_s, prot("2026-12-29", "front_lever_tuck_band", [{ last: null, wdh: 1, rir: 0, sekunden: 0, hilfe_band: "grün" }])]
    expect(mitVorstufe(mitBand, "front_lever_tuck", "2027-01-02")).toBe("front_lever_tuck_negativ")
  })
  it("Steigerung: erst Wiederholungen, dann langsamer, dann wieder halten", () => {
    expect(vorstufeHeute(null_s, "front_lever_tuck", "2026-12-29")).toMatchObject({ saetze: 3, wdh_von: 3, wdh_bis: 5, tempo: 3 })
    const a = [...null_s, wdh("2027-01-02", [4, 3, 3])]
    expect(vorstufeHeute(a, "front_lever_tuck", "2027-01-05")?.tempo).toBe(3)
    const b = [...a, wdh("2027-01-05", [5, 5, 5])]
    expect(vorstufeHeute(b, "front_lever_tuck", "2027-01-08")?.tempo).toBe(4)
    const c = [...b, wdh("2027-01-08", [5, 5, 5])]
    expect(vorstufeHeute(c, "front_lever_tuck", "2027-01-12")?.tempo).toBe(5)
    expect(mitVorstufe(c, "front_lever_tuck", "2027-01-12")).toBe("front_lever_tuck_negativ")
    const d = [...c, wdh("2027-01-12", [5, 5, 5])]
    expect(mitVorstufe(d, "front_lever_tuck", "2027-01-15")).toBe("front_lever_tuck")
    // hält er danach wieder nicht, geht es von vorn los
    const e = [...d, prot("2027-01-15", "front_lever_tuck", [{ last: null, wdh: 1, rir: 0, sekunden: 1 }])]
    expect(mitVorstufe(e, "front_lever_tuck", "2027-01-19")).toBe("front_lever_tuck_negativ")
    expect(vorstufeHeute(e, "front_lever_tuck", "2027-01-19")?.tempo).toBe(3)
  })
})

/** Erster Plantag mit Tuck Front Lever */
const tag = jahresplanTage(0, 220).find((t) => t.uebungen.some((u) => u.id === "front_lever_tuck"))!
const datenMit = (x: Partial<Daten> = {}): Daten => {
  const d = leer()
  d.profil = neuesProfil("2026-12-14")
  d.protokoll = null_s
  return Object.assign(d, x)
}
const ids = (d: Daten) => einheitAusPlan(d.profil!, d, tag, "2026-12-29", 0, () => [2, 4, 6, 8]).plaetze.map((p) => p.uebung.id)

describe("Plan: Vorstufe und dauerhafte Tausche", () => {
  it("im Plan stehen die Negative mit 3 × 3 bis 5", () => {
    const d = datenMit()
    const e = einheitAusPlan(d.profil!, d, tag, "2026-12-29", 0, () => [2, 4, 6, 8])
    const p = e.plaetze.find((x) => x.uebung.id === "front_lever_tuck_negativ")!
    expect(p).toBeTruthy()
    expect(p.vorgabe.saetze).toBe(3)
    expect([p.vorgabe.wdh_von, p.vorgabe.wdh_bis]).toEqual([3, 5])
    expect(ids(d)).not.toContain("front_lever_tuck_band")
  })
  it("ein dauerhafter Tausch der Vorstufe gilt auch im Plan", () => {
    const d = datenMit({ ersatz: { front_lever_tuck_negativ: "rkc_plank" } })
    d.profil!.ausgeschlossen = ["front_lever_tuck_negativ"]
    if (!uebung("rkc_plank")) return
    expect(ids(d)).toContain("rkc_plank")
    expect(ids(d)).not.toContain("front_lever_tuck_negativ")
  })
  it("ist die Vorstufe nur ausgeschlossen, bleibt die Planübung", () => {
    const d = datenMit()
    d.profil!.ausgeschlossen = ["front_lever_tuck_negativ"]
    expect(ids(d)).toContain("front_lever_tuck")
  })
})

describe("Chat: dauerhaft tauschen", () => {
  type E = Satz & { fertig: boolean }
  const d = datenMit()
  const profil = d.profil!
  const e = einheitAusPlan(profil, d, tag, "2026-12-29", 0, () => [2, 4, 6, 8])
  const start = (p: Platz): E[] => Array.from({ length: p.vorgabe.saetze }, () => ({ last: p.vorgabe.last, wdh: p.vorgabe.wdh_von, rir: p.vorgabe.rir, sekunden: p.uebung.belastung === "zeit" ? 10 : undefined, fertig: false }))
  const h: Hilfen<E> = { uebungFuer: (id) => uebung(id) ?? null, platzMit: (alt, u) => platzMit(profil, d, "2026-12-29", profil.orte[0], alt, u), start, rirZiele: (u, v, n) => rirZiele(u, v, n) }
  const leerA: Omit<ChatAenderung, "art"> = { stelle: null, uebung: null, saetze: null, wdh_von: null, wdh_bis: null, sekunden: null, rir: null }
  const i = e.plaetze.findIndex((p) => p.uebung.id === "front_lever_tuck_negativ")
  it("meldet den Tausch für die nächsten Einheiten", () => {
    const r = aenderungenAnwenden(e.plaetze, e.plaetze.map(start), [{ ...leerA, art: "tauschen", stelle: i + 1, uebung: "hollow_hold", dauerhaft: true }], h)
    expect(r.dauerhaft).toEqual([{ von: "front_lever_tuck_negativ", nach: "hollow_hold" }])
    expect(r.texte[0]).toMatch(/auch in den nächsten Einheiten/)
  })
  it("ohne dauerhaft bleibt es bei heute", () => {
    const r = aenderungenAnwenden(e.plaetze, e.plaetze.map(start), [{ ...leerA, art: "tauschen", stelle: i + 1, uebung: "hollow_hold" }], h)
    expect(r.dauerhaft).toEqual([])
  })
})

describe("Chat-Kontext: dauerhafte Tausche und Notizen", () => {
  it("schickt beides mit, Notizen höchstens 60 Tage alt", async () => {
    const { dauerhaftText, notizenText } = await import("../src/logik/kiChat")
    expect(dauerhaftText({ ersatz: { front_lever_tuck_band: "front_lever_tuck_negativ" } })).toBe("Tuck Front Lever mit Band → Tuck-Front-Lever-Negative")
    const p = (datum: string, notiz?: string): Protokoll => ({ datum, uebung: "x", saetze: [], notiz })
    const t = notizenText({ protokoll: [p("2026-09-01", "alt"), p("2026-12-29", "Bänder zu lang"), p("2026-12-29", "Bänder zu lang"), p("2026-12-30"), p("2026-12-20", "Knie zwickt")] }, "2026-12-31")
    expect(t).toBe("2026-12-29: Bänder zu lang\n2026-12-20: Knie zwickt")
  })
})
