// Absturz in „Fortschritt“ (31.12.2026): Eine Übung nur mit Sätzen mit Band als Hilfe ergab eine leere Kraftkurve.
import { renderToString } from "react-dom/server"
import { expect, it } from "vitest"
import Fortschritt from "../src/ui/Fortschritt"
import { leer, neuesProfil } from "../src/logik/speicher"

it("Fortschritt rendert, auch wenn eine Übung nur Sätze mit Band als Hilfe hat", () => {
  const d = leer()
  d.profil = neuesProfil("2026-12-14")
  d.protokoll = [
    { datum: "2026-12-29", uebung: "klimmzug", saetze: [{ last: null, wdh: 6, rir: 1, hilfe_band: "grün", hilfe_kg: 20 }] },
    { datum: "2026-12-29", uebung: "kniebeuge_lh", saetze: [{ last: 100, wdh: 5, rir: 2 }] },
  ]
  const html = renderToString(<Fortschritt daten={d} aendern={() => {}} />)
  expect(html).toContain("Kraftkurven")
})
