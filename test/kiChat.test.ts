// KI-Chat im Training: Lage für Claude und Umgang mit Antworten der Lebenswelt.
import { describe, expect, it } from "vitest"
import { chatLaden, chatSenden, trainingsKontext, vorgabeZeile } from "../src/logik/kiChat"
import type { Anfrage } from "../src/logik/abgleich"
import type { Platz } from "../src/logik/typen"

const platz = (name: string, belastung: string, v: Partial<Platz["vorgabe"]>): Platz =>
  ({ uebung: { id: name, name, belastung }, vorgabe: { saetze: 3, wdh_von: 5, wdh_bis: 5, rir: 2, last: 100, pause_s: 180, ...v } }) as unknown as Platz

describe("KI-Chat: Lage aus dem Training", () => {
  const plaetze = [platz("Kniebeuge", "gewicht", { wdh_bis: 6 }), platz("Handstand im Winkel", "zeit", { last: 20, pause_s: 0, wdh_von: 1, wdh_bis: 1 })]
  const saetze = [
    [
      { last: 100, wdh: 5, rir: 3, fertig: true },
      { last: 100, wdh: 5, rir: 2, fertig: false },
      { last: 100, wdh: 5, rir: 2, fertig: false },
    ],
    [{ last: 20, wdh: 1, rir: 2, sekunden: 20, fertig: false }],
  ]

  it("Vorgabe als Zeile mit Einheit je Belastung", () => {
    expect(vorgabeZeile(plaetze[0])).toBe("Kniebeuge: 3 × 5 bis 6, 100 kg, RIR 2, Pause 180 s")
    expect(vorgabeZeile(plaetze[1])).toBe("Handstand im Winkel: 3 × 1, 20 s, RIR 2")
  })

  it("aktuelle Übung, Satznummer und schon Eingetragenes", () => {
    const k = trainingsKontext({ datum: "2026-12-14", einheit: "Tag A", plaetze, saetze, aktiv: 0, jetzt: new Date(2026, 11, 14, 7, 5), version: "0.50.0" })
    expect(k.uhrzeit).toBe("07:05")
    expect(k.uebung).toBe("Kniebeuge")
    expect(k.satz).toBe("2 von 3")
    expect(k.plan).toBe("1. Kniebeuge: 3 × 5 bis 6, 100 kg, RIR 2, Pause 180 s\n2. Handstand im Winkel: 3 × 1, 20 s, RIR 2")
    expect(k.eingetragen).toBe("Kniebeuge: 100 kg × 5 Wdh RIR 3")
  })

  it("nach der letzten Übung: alles erledigt, nichts eingetragen fehlt", () => {
    const k = trainingsKontext({ datum: "2026-12-14", einheit: "Tag A", plaetze, saetze: [[], []], aktiv: -1 })
    expect(k.uebung).toBe("alles erledigt")
    expect(k.eingetragen).toBeUndefined()
  })
})

describe("KI-Chat: Antworten der Lebenswelt", () => {
  const mit = (status: number, daten: unknown): Anfrage => async () => ({ status, daten })

  it("ältere Lebenswelt ohne Chat: kein Fenster", async () => {
    expect(await chatLaden(mit(404, null), "2026-12-14")).toBeNull()
    expect(await chatLaden(mit(0, null), "2026-12-14")).toBeNull()
  })

  it("Stand wird bereinigt", async () => {
    const s = await chatLaden(mit(200, { verfuegbar: true, eingerichtet: false }), "2026-12-14")
    expect(s).toEqual({ verfuegbar: true, eingerichtet: false, quelle: "", nachrichten: [], wuensche: [] })
  })

  it("Senden: Fehler der Datenbank als Satz, ohne Verbindung eigener Satz", async () => {
    await expect(chatSenden(mit(409, { fehler: "Der Chat ist noch nicht eingerichtet." }), "2026-12-14", "Hallo", { datum: "2026-12-14" })).rejects.toThrow("noch nicht eingerichtet")
    await expect(chatSenden(mit(0, null), "2026-12-14", "Hallo", { datum: "2026-12-14" })).rejects.toThrow("Keine Verbindung")
    const r = await chatSenden(mit(200, { nachrichten: [{ rolle: "claude", text: "Ok", zeit: 1 }], wuensche: [] }), "2026-12-14", "Hallo", { datum: "2026-12-14" })
    expect(r.nachrichten[0].text).toBe("Ok")
  })

  it("Senden schickt Tag, Text und Lage", async () => {
    let koerper: unknown
    const a: Anfrage = async (_m, _p, k) => ((koerper = k), { status: 200, daten: { nachrichten: [] } })
    await chatSenden(a, "2026-12-14", "Stoppuhr bitte", { datum: "2026-12-14", uebung: "Plank" })
    expect(koerper).toEqual({ tag: "2026-12-14", text: "Stoppuhr bitte", kontext: { datum: "2026-12-14", uebung: "Plank" } })
  })
})
