// Änderungen aus dem Chat an der laufenden Einheit (Wunsch des Inhabers, 15.12.2026): sofort umsetzen, abgehakte
// Sätze nie verlieren, nur erlaubte Übungen.
import { describe, expect, it } from "vitest"
import { uebung } from "../src/daten/uebungen/index"
import { einheitAusPlan } from "../src/logik/eigenerPlan"
import { jahresplanTage } from "../src/logik/ganzjahresplan"
import { aenderungenAnwenden, auswahlListe, uebungsListe, type ChatAenderung, type Hilfen } from "../src/logik/kiAenderung"
import { trainingsKontext } from "../src/logik/kiChat"
import { alternativen, platzMit } from "../src/logik/plan"
import { rirZiele } from "../src/logik/rirverlauf"
import { leer, neuesProfil } from "../src/logik/speicher"
import type { Platz, Satz } from "../src/logik/typen"

type E = Satz & { fertig: boolean }
const d = leer()
d.profil = neuesProfil("2026-12-14")
const profil = d.profil
const ort = profil.orte[0]
const e = einheitAusPlan(profil, d, jahresplanTage(0, 220)[1], "2026-12-15", 0, () => [2, 4, 6, 8])
const start = (p: Platz): E[] =>
  Array.from({ length: p.vorgabe.saetze }, () => (p.uebung.belastung === "zeit" ? { last: null, wdh: 1, rir: p.vorgabe.rir, sekunden: p.vorgabe.last || 30, fertig: false } : { last: p.vorgabe.last, wdh: Math.round((p.vorgabe.wdh_von + p.vorgabe.wdh_bis) / 2), rir: p.vorgabe.rir, fertig: false }))
const h: Hilfen<E> = {
  uebungFuer: (id) => uebung(id) ?? null,
  platzMit: (alt, u) => platzMit(profil, d, "2026-12-15", ort, alt, u),
  start,
  rirZiele: (u, v, n) => rirZiele(u, v, n),
}
const leerA: Omit<ChatAenderung, "art"> = { stelle: null, uebung: null, saetze: null, wdh_von: null, wdh_bis: null, sekunden: null, rir: null }
const a = (x: Partial<ChatAenderung> & Pick<ChatAenderung, "art">): ChatAenderung => ({ ...leerA, ...x })
const stelle = (id: string) => e.plaetze.findIndex((p) => p.uebung.id === id)

describe("KI-Chat: Änderungen an der laufenden Einheit", () => {
  const saetze = e.plaetze.map(start)
  const fl = stelle("front_lever_tuck")
  const kz = stelle("klimmzug_explosiv")
  // Erster Satz Front Lever schon abgehakt
  saetze[fl][0] = { ...saetze[fl][0], fertig: true, sekunden: 2 }

  it("Übungsliste mit Nummer, ID, Belastung und Stand", () => {
    const t = uebungsListe(e.plaetze, saetze)
    expect(t).toContain(fl + 1 + ". front_lever_tuck: Tuck Front Lever (Halten in Sekunden), 5 × 8 s, 1 von 5 Sätzen fertig")
    expect(t).toContain(kz + 1 + ". klimmzug_explosiv: ")
    const k = trainingsKontext({ datum: "2026-12-15", einheit: e.titel, plaetze: e.plaetze, saetze, aktiv: fl, auswahl: "x" })
    expect(k.uebungen).toBe(t)
    expect(k.auswahl).toBe("x")
  })

  it("Auswahl: höchstens acht Ersatzübungen je Stelle, nur IDs, die es gibt", () => {
    const t = auswahlListe(e.plaetze, (i) => alternativen(profil, ort, e.plaetze[i].muster, e.plaetze[i].uebung.id))
    for (const z of t.split("\n")) {
      const ids = z.split(": ").slice(1).join(": ").split(", ").map((x) => x.split(" (")[0])
      expect(ids.length).toBeLessThanOrEqual(8)
      for (const id of ids) expect(uebung(id), id).toBeDefined()
    }
  })

  it("Vorgabe senken: Sekunden und Sätze, der abgehakte Satz bleibt", () => {
    const r = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "vorgabe", stelle: fl + 1, sekunden: 3, saetze: 3 })], h)
    expect(r.plaetze[fl].vorgabe.last).toBe(3)
    expect(r.saetze[fl]).toHaveLength(3)
    expect(r.saetze[fl][0]).toMatchObject({ fertig: true, sekunden: 2 })
    expect(r.saetze[fl].slice(1).every((s) => !s.fertig && s.sekunden === 3)).toBe(true)
    expect(r.texte[0]).toBe("Tuck Front Lever: jetzt 3 × 3 s")
    // Unter die abgehakten Sätze geht es nie
    expect(aenderungenAnwenden(e.plaetze, saetze, [a({ art: "vorgabe", stelle: fl + 1, saetze: 1 })], h).saetze[fl]).toHaveLength(1)
    expect(aenderungenAnwenden(e.plaetze, saetze, [a({ art: "vorgabe", stelle: fl + 1, saetze: 1 })], h).saetze[fl][0].fertig).toBe(true)
  })

  it("Wiederholungen und Reserve: offene Sätze ziehen mit", () => {
    const r = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "vorgabe", stelle: kz + 1, wdh_von: 2, wdh_bis: 2, rir: 2 })], h)
    expect(r.plaetze[kz].vorgabe).toMatchObject({ wdh_von: 2, wdh_bis: 2, rir: 2, rir_fest: true })
    expect(r.saetze[kz].every((s) => s.wdh === 2 && s.rir === 2)).toBe(true)
    expect(r.plaetze[kz].plantext).toBeUndefined()
  })

  it("Tauschen vor dem ersten Satz an Ort und Stelle, danach kommt der Rest ans Ende", () => {
    const ersatz = uebung("klimmzug_band")!
    const r = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "tauschen", stelle: kz + 1, uebung: ersatz.id })], h)
    expect(r.plaetze[kz].uebung.id).toBe(ersatz.id)
    expect(r.plaetze).toHaveLength(e.plaetze.length)
    expect(r.saetze[kz]).toHaveLength(saetze[kz].length)

    const ersatzFl = uebung("unterarmstuetz")!
    const r2 = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "tauschen", stelle: fl + 1, uebung: ersatzFl.id })], h)
    expect(r2.plaetze[fl].uebung.id).toBe("front_lever_tuck")
    expect(r2.saetze[fl]).toEqual([saetze[fl][0]])
    expect(r2.plaetze[r2.plaetze.length - 1].uebung.id).toBe(ersatzFl.id)
    expect(r2.saetze[r2.saetze.length - 1]).toHaveLength(4)
  })

  it("Weglassen streicht nur offene Sätze, die Nummern bleiben; Hinzufügen hängt an", () => {
    const r = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "weglassen", stelle: fl + 1 }), a({ art: "hinzufuegen", uebung: "unterarmstuetz", saetze: 2, sekunden: 30 }), a({ art: "vorgabe", stelle: kz + 1, saetze: 2 })], h)
    expect(r.saetze[fl]).toEqual([saetze[fl][0]])
    expect(r.saetze[kz]).toHaveLength(2)
    const neu = r.plaetze[r.plaetze.length - 1]
    expect(neu.uebung.id).toBe("unterarmstuetz")
    expect(neu.vorgabe.saetze).toBe(2)
    expect(neu.vorgabe.last).toBe(30)
    expect(r.texte).toHaveLength(3)
  })

  it("Unbekannte Übung oder Stelle wird abgelehnt, nichts ändert sich", () => {
    const r = aenderungenAnwenden(e.plaetze, saetze, [a({ art: "tauschen", stelle: 1, uebung: "gibt_es_nicht" }), a({ art: "weglassen", stelle: 99 })], h)
    expect(r.texte).toHaveLength(0)
    expect(r.abgelehnt).toHaveLength(2)
    expect(r.plaetze).toEqual(e.plaetze)
    expect(r.saetze).toEqual(saetze)
  })
})
