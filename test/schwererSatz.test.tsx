// Schwerer Satz im Plan: „Im Tank“ ist nicht vorbelegt, die folgende Zeile derselben Übung rechnet daraus
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import Training, { backoffZeile, startSaetze } from "../src/ui/Training"
import { einheitAusPlan } from "../src/logik/eigenerPlan"
import { JAHRESPLAN, jahresplanTage } from "../src/logik/ganzjahresplan"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Daten } from "../src/logik/typen"

function daten(): Daten {
  const d = { ...leer(), profil: { ...neuesProfil("2026-12-14"), planart: "eigen" as const, folge: "fortlaufend" as const } }
  d.eigenerPlan = { name: JAHRESPLAN, quelle: "jahresplan", start: "2026-12-14", tage: jahresplanTage() }
  d.maxwerte = { kniebeuge_lh: { kg: 150, datum: "2026-11-18" }, bankdruecken_lh: { kg: 120, datum: "2026-11-18" }, kreuzheben_lh: { kg: 180, datum: "2026-11-13" }, schulterdruecken_lh: { kg: 80, datum: "2026-11-18" } }
  return d
}

describe("Schwerer Satz", () => {
  it("erkennt die Zeile mit dem schweren Satz und die folgende Back-off-Zeile", () => {
    const d = daten()
    const e = einheitAusPlan(d.profil!, d, d.eigenerPlan!.tage[1], "2026-12-15", 0, () => [])
    const i = e.plaetze.findIndex((p) => p.uebung.id === "bankdruecken_lh")
    expect(i).toBeGreaterThanOrEqual(0)
    expect(e.plaetze[i].vorgabe.saetze).toBe(1)
    expect(backoffZeile(e.plaetze, i)).toBe(i + 1)
    expect(backoffZeile(e.plaetze, i + 1)).toBe(-1)
    expect(backoffZeile(e.plaetze, 0)).toBe(-1)
  })

  it("lässt „Im Tank“ beim schweren Satz offen, die übrigen Sätze sind vorbelegt", () => {
    const d = daten()
    const e = einheitAusPlan(d.profil!, d, d.eigenerPlan!.tage[1], "2026-12-15", 0, () => [])
    const i = e.plaetze.findIndex((p) => p.uebung.id === "bankdruecken_lh")
    expect(startSaetze(e.plaetze[i], d, "gleich", [], true)[0].rir_offen).toBe(true)
    expect(startSaetze(e.plaetze[i + 1], d, "gleich", []).some((s) => s.rir_offen)).toBe(false)
    // Satzform Topsatz: nur Satz 1 offen
    const top = startSaetze(e.plaetze[i + 1], d, "topsatz", [])
    expect(top.map((s) => !!s.rir_offen)).toEqual(top.map((_s, k) => k === 0))
    // Renderer kommt damit klar
    expect(renderToString(<Training daten={d} einheit={e} zurueck={() => {}} abschliessen={() => {}} ausschliessen={() => {}} />).length).toBeGreaterThan(1000)
  })
})
