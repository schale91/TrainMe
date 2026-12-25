// Nach Rückkehr 1 · E (25.12.2026): Chat in Sekunden, Kabelrollen, Rückkehr beenden, Front Lever mit Band, Handstand an
// der Wand, Prozent passend zur Reserve, höchstens 4 im Tank, Termine ohne Beinübungen
import { describe, expect, it } from "vitest"
import { uebung } from "../src/daten/uebungen/index"
import { bandhilfeMoeglich, gewaehltesBand, halteSatz, hilfeVorschlag, mitVorstufe, HALTEN_RESERVE_S } from "../src/logik/bandhilfe"
import { ersatzAmOrt, planAusText, planWoche } from "../src/logik/eigenerPlan"
import { passendeGruppe } from "../src/logik/gewichte"
import { zuordnen } from "../src/logik/kraftbuch"
import { krankMelden, nachKrankheit, rueckkehrBeenden, schonEinheit, wiederFit, LEICHT } from "../src/logik/krankheit"
import { satzText } from "../src/logik/kiChat"
import { satzAnpassung } from "../src/logik/progression"
import { reserveOffen } from "../src/logik/satzhilfen"
import { leer, neuesProfil } from "../src/logik/speicher"
import { kommendeTermine, ohneBeineVorTermin, terminNah } from "../src/logik/termine"
import type { Daten, Einheit, Ort, Platz, Protokoll, Uebung, Vorgabe } from "../src/logik/typen"

const U = (id: string) => uebung(id) as Uebung
const vorgabe = (x: Partial<Vorgabe> = {}): Vorgabe => ({ saetze: 3, wdh_von: 6, wdh_bis: 6, rir: 3, last: 100, modell: "rir", pause_s: 120, begruendung: "", ...x })
const platz = (id: string, v: Partial<Vorgabe> = {}): Platz => ({ rolle: "haupt", muster: U(id).muster, uebung: U(id), vorgabe: vorgabe(v), warum: [] })
const einheit = (datum: string, ids: string[]): Einheit => ({ datum, titel: "E", art: "kraft", ort: 0, minuten: 60, plaetze: ids.map((id) => platz(id)), hinweise: [] })
const prot = (datum: string, uebung: string, saetze: Protokoll["saetze"]): Protokoll => ({ datum, uebung, saetze })

describe("Chat: Halteübungen in Sekunden", () => {
  it("0 s steht als 0 s da, nicht als 1 Wdh", () => {
    const p = platz("front_lever_tuck")
    expect(satzText(p, { last: null, wdh: 1, rir: 4, sekunden: 0, reserve_s: 0 })).toBe("0 s gehalten, noch 0 s im Tank")
    expect(satzText(platz("front_lever_tuck_band"), { last: null, wdh: 1, rir: 2, sekunden: 8, hilfe_band: "grün" })).toBe("8 s gehalten, Band grün")
    expect(satzText(platz("kreuzheben_lh"), { last: 107, wdh: 4, rir: 5 })).toMatch(/107 kg × 4 Wdh RIR 5/)
  })
})

describe("Tuck Front Lever: Vorstufe mit Band", () => {
  it("hält man ihn gar nicht, kommt die Fassung mit Band, bis alle Sätze mit Gelb 8 s halten", () => {
    expect(mitVorstufe([], "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck")
    const null_s = [prot("2026-12-25", "front_lever_tuck", [{ last: null, wdh: 1, rir: 4, sekunden: 0 }])]
    expect(mitVorstufe(null_s, "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck_band")
    const fuenf_s = [prot("2026-12-25", "front_lever_tuck", [{ last: null, wdh: 1, rir: 2, sekunden: 5 }])]
    expect(mitVorstufe(fuenf_s, "front_lever_tuck", "2026-12-29")).toBe("front_lever_tuck")
    const mitGruen = [...null_s, prot("2026-12-29", "front_lever_tuck_band", [{ last: null, wdh: 1, rir: 2, sekunden: 8, hilfe_band: "grün" }])]
    expect(mitVorstufe(mitGruen, "front_lever_tuck", "2027-01-02")).toBe("front_lever_tuck_band")
    const mitGelb = [...mitGruen, prot("2027-01-20", "front_lever_tuck_band", [8, 9, 8].map((s) => ({ last: null, wdh: 1, rir: 2, sekunden: s, hilfe_band: "gelb" })))]
    expect(mitVorstufe(mitGelb, "front_lever_tuck", "2027-01-22")).toBe("front_lever_tuck")
    // andere Übungen bleiben, wie sie sind
    expect(mitVorstufe(null_s, "front_lever_advanced_tuck", "2026-12-29")).toBe("front_lever_advanced_tuck")
  })

  it("Band als Hilfe beim Halten: Startband Grün, Vorschlag aus Sekunden und Sekunden Reserve", () => {
    const u = U("front_lever_tuck_band")
    expect(u.belastung).toBe("zeit")
    expect(bandhilfeMoeglich(u)).toBe(true)
    expect(bandhilfeMoeglich(U("front_lever_tuck"))).toBe(false)
    expect(gewaehltesBand({}, u)).toBe("grün")
    expect(gewaehltesBand({ bandhilfe: { front_lever_tuck_band: "blau" } }, u)).toBe("blau")
    // 3 s statt 8 s ohne Reserve: stärkeres Band; 8 s mit 6 s Reserve: schwächeres
    expect(hilfeVorschlag("grün", halteSatz({ sekunden: 3, reserve_s: 0 }), 8, 8, HALTEN_RESERVE_S)).toEqual({ farbe: "blau", richtung: "mehr" })
    expect(hilfeVorschlag("grün", halteSatz({ sekunden: 8, reserve_s: 6 }), 8, 8, HALTEN_RESERVE_S)).toEqual({ farbe: "lila", richtung: "weniger" })
    expect(hilfeVorschlag("grün", halteSatz({ sekunden: 8, reserve_s: 3 }), 8, 8, HALTEN_RESERVE_S)).toBeNull()
  })
})

describe("Handstand an der Wand passt unter 2,40 m", () => {
  it("Raumhöhe 2,30 m, freie Kick-ups weiter 2,50 m", () => {
    expect(U("handstand_halten_wand").hoehe_cm).toBe(230)
    expect(U("handstand_frei").hoehe_cm).toBe(250)
  })
})

describe("5+ im Tank", () => {
  it("zählt als zu leicht, wenn höchstens 4 geplant waren", () => {
    expect(reserveOffen({ rir: 5 })).toBe(true)
    const a = satzAnpassung({ last: 100, wdh: 6, rir: 5 }, vorgabe({ rir: 4 }), "gewicht", [90, 95, 100, 102.5, 105, 110])
    expect(a?.richtung).toBe("hoch")
    // geplant 5 (z. B. ältere Pläne): wie bisher erst ab zwei mehr
    expect(satzAnpassung({ last: 100, wdh: 6, rir: 5 }, vorgabe({ rir: 5 }), "gewicht", [90, 95, 100, 105])?.richtung).toBe("gleich")
  })
})

describe("Rückkehr: höchstens 4 im Tank, und auf Wunsch vorbei", () => {
  it("die Reserve steigt nicht über 4, außer der Plan sieht schon mehr vor", () => {
    const e = einheit("2026-12-25", ["kreuzheben_lh"])
    const stufe = { art: "rueckkehr" as const, stufe: 1, anteil: 0.5, faktor: 0.9, rirPlus: 2 }
    const rir = (plan: number) => schonEinheit({ ...e, plaetze: [platz("kreuzheben_lh", { rir: plan })] }, stufe, () => [100, 90]).plaetze[0].vorgabe.rir
    expect([rir(1), rir(2), rir(3), rir(4), rir(5)]).toEqual([3, 4, 4, 4, 5])
    // leichte Einheit bei Erkältung: weiter mindestens 3 im Tank
    expect(schonEinheit({ ...e, plaetze: [platz("kreuzheben_lh", { rir: 0 })] }, LEICHT, () => [100]).plaetze[0].vorgabe.rir).toBe(3)
  })

  it("„Ich bin wieder voll fit“: keine Rückkehr-Stufen mehr, Testtage bleiben eine Woche gesperrt", () => {
    const profil = { ...neuesProfil("2026-10-05"), planart: "eigen" as const, krankheit: true }
    const d: Daten = { ...leer(), profil, eigenerPlan: { ...planAusText("Tag 1: A\nLatzug 3 x 10", "Test", zuordnen), start: "2026-11-01" } }
    krankMelden(d, "2026-12-21", [])
    wiederFit(d, "2026-12-25")
    d.erledigt.push({ datum: "2026-12-25", titel: "Rückkehr 1", minuten: 50, saetze: 15, xp: 50, rekorde: [], art: "kraft", schon: { art: "rueckkehr", stufe: 1 } })
    expect(nachKrankheit(d, "2026-12-26")!.offen.length).toBe(1)
    rueckkehrBeenden(d, "2026-12-26")
    const n = nachKrankheit(d, "2026-12-26")!
    expect(n.offen).toEqual([])
    expect(n.testAb).toBe("2027-01-01")
  })
})

describe("Lauf oder Wettkampf", () => {
  const d = { termine: [{ datum: "2027-01-15", art: "lauf" as const, name: "Laufprüfung" }] }
  it("am Tag davor und am Tag selbst keine Beinübungen, Oberkörper bleibt", () => {
    expect(terminNah(d, "2027-01-14")?.name).toBe("Laufprüfung")
    expect(terminNah(d, "2027-01-15")?.name).toBe("Laufprüfung")
    expect(terminNah(d, "2027-01-13")).toBeNull()
    const e = ohneBeineVorTermin(einheit("2027-01-14", ["kniebeuge_lh", "skater", "klimmzug", "bankdruecken_lh", "wadenheben", "nordic"]), d)
    expect(e.plaetze.map((p) => p.uebung.id)).toEqual(["klimmzug", "bankdruecken_lh"])
    expect(e.hinweise[0]).toMatch(/^Laufprüfung morgen: Beinübungen und Sprünge entfallen/)
    const sonst = einheit("2027-01-12", ["kniebeuge_lh", "klimmzug"])
    expect(ohneBeineVorTermin(sonst, d)).toBe(sonst)
    expect(kommendeTermine(d, "2027-01-16")).toEqual([])
  })

  it("wirkt in der Wochenvorschau des eigenen Plans", () => {
    const profil = { ...neuesProfil("2026-10-05"), planart: "eigen" as const }
    profil.woche = profil.woche.map(() => ({ art: "training" as const, ort: 0, minuten: 60, schwerpunkt: "kraft" as const }))
    const daten: Daten = { ...leer(), profil, termine: d.termine, eigenerPlan: { ...planAusText("Tag 1: A\nSquat 3 x 5\nLatzug 3 x 10", "Test", zuordnen), start: "2027-01-01", wiederholen: true } }
    const plus = (x: string, n: number) => new Date(Date.parse(x + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10)
    const woche = planWoche(daten.profil!, daten, "2027-01-11", "2027-01-11", plus, () => [])
    // planWoche selbst rechnet noch ohne Termine; ohneBeineVorTermin kommt in wochenplan dazu
    const mit = woche.map((e) => ohneBeineVorTermin(e, daten))
    const tag = (x: string) => mit.find((e) => e.datum === x)!.plaetze.map((p) => p.uebung.muster)
    expect(tag("2027-01-13")).toContain("kniebeuge")
    expect(tag("2027-01-14")).not.toContain("kniebeuge")
    expect(tag("2027-01-15")).not.toContain("kniebeuge")
    expect(tag("2027-01-16")).toContain("kniebeuge")
  })
})

describe("Kabelzug mit Rolle nur oben und unten", () => {
  const ort = (geraete: Ort["geraete"]) => ({ ...neuesProfil("2026-10-05").orte[0], geraete }) as Ort
  it("reicht für Übungen an der oberen oder unteren Rolle, nicht für Brusthöhe", () => {
    const da = (id: string) => passendeGruppe(U(id), ["kabelzug_oben_unten", "bank", "kurzhantel"]) !== null
    expect(da("trizeps_kabel_seil")).toBe(true)
    expect(da("kabel_curl_sz")).toBe(true)
    expect(da("face_pull")).toBe(true)
    expect(da("pallof_kabel")).toBe(false)
    expect(da("kabel_flys_einarmig")).toBe(false)
    expect(da("kabel_flys_mitte")).toBe(false)
    expect(passendeGruppe(U("trizeps_kabel_seil"), ["kabelzug_oben_unten"])?.last).toBe("kabelzug")
  })
  it("im Plan: Kabel-Flys auf Brusthöhe werden ersetzt, wenn sie am Ort nicht gehen", () => {
    const o = ort(["kabelzug_oben_unten", "bank", "kurzhantel", "langhantel", "rack", "klimmzugstange", "band", "matte"])
    const statt = ersatzAmOrt(U("kabel_flys_mitte"), o, { ausgeschlossen: [] })!
    expect(statt.muster).toBe("brust_iso")
    // schon gemachte Übung zuerst (am 25.12. Kurzhantel-Flys auf der Flachbank)
    expect(ersatzAmOrt(U("kabel_flys_mitte"), o, { ausgeschlossen: [] }, [{ uebung: "flys_kh" }])!.id).toBe("flys_kh")
    expect(passendeGruppe(statt, [...o.geraete, "draussen", "stuhl"])).not.toBeNull()
    expect(ersatzAmOrt(U("trizeps_kabel_seil"), o, { ausgeschlossen: [] })).toBeNull()
    expect(ersatzAmOrt(U("kabel_flys_mitte"), ort(["kabelturm"]), { ausgeschlossen: [] })).toBeNull()
  })
})
