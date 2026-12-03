// „Jetzt laufen“: Empfehlung aus Läufen, Erholung der Uhr, Ziel und Prüfung.
import { aktuelleForm, alleLaeufe, haeufigkeit, istHart, laufstand, sollZeit, tageZwischen, umrechnen, zeitLesen, zeitText } from "../src/logik/laufen"
import { leer, neuesProfil, pruefen } from "../src/logik/speicher"
import type { Daten, Erholung, Lauf } from "../src/logik/typen"

// Alex am 03.12.2026: 5,02 km in 27:44, Schwellenlauf, Erholungszeit danach 42 Stunden, Prüfung am 10.12.
const LAUF_0312: Lauf = { datum: "2026-12-03", start: "2026-12-03T11:07:33.000Z", distanz_m: 5018, dauer_s: 1664, puls: 161, puls_max: 181, aerob: 4, effekt: "LACTATE_THRESHOLD", schrittfrequenz: 161, kontaktzeit_ms: 277 }

function daten(laeufe: Lauf[], erholung?: Erholung): Daten {
  const d = leer()
  d.profil = neuesProfil()
  d.gesundheit = { verbunden: false, tage: {}, garmin: { stand: "2026-12-03T11:43:18+00:00", tage: {}, laeufe, erholung } }
  d.lauf = {
    ziel: { distanz_m: 5000, zeit_s: 22 * 60, datum: "2027-11-01" },
    start: { datum: "2026-12-03", zeit_s: 1658 },
    pruefung: { distanz_m: 5000, zeit_s: 28 * 60, datum: "2026-12-10", name: "Laufprüfung" },
  }
  return d
}

test("Hilfen: Zeit lesen und schreiben, Tage zählen, Riegel", () => {
  expect(zeitLesen("27:44")).toBe(1664)
  expect(zeitLesen("27.44")).toBe(1664)
  expect(zeitLesen("1:02:10")).toBe(3730)
  expect(zeitLesen("22")).toBe(1320)
  expect(zeitLesen("abc")).toBeNull()
  expect(zeitText(1664)).toBe("27:44")
  expect(zeitText(3730)).toBe("1:02:10")
  expect(tageZwischen("2026-12-03", "2026-12-10")).toBe(7)
  // 5,02 km in 27:44 entsprechen etwa 27:38 über 5 km
  expect(Math.round(umrechnen(1664, 5018, 5000))).toBe(1658)
})

test("Form, Häufigkeit und harte Läufe", () => {
  const f = aktuelleForm([LAUF_0312], "2026-12-04")
  expect(f && Math.round(f.zeit_s)).toBe(1658)
  expect(istHart(LAUF_0312)).toBe(true)
  expect(istHart({ datum: "2026-12-01", distanz_m: 4000, dauer_s: 1700, puls: 135, aerob: 2.1 })).toBe(false)
  const h = haeufigkeit([LAUF_0312, { datum: "2026-11-20", distanz_m: 4000, dauer_s: 1600 }], "2026-12-05")
  expect(h.tage7).toBe(1)
  expect(h.tage28).toBe(2)
  expect(h.proWoche).toBe(0.5)
  expect(h.tageSeit).toBe(2)
  expect(h.tageSeitHart).toBe(2)
})

test("Heute schon gelaufen: Pause", () => {
  const s = laufstand(daten([LAUF_0312], { stunden: 42.2, bereitschaft: 27, laktat_puls: 166, hrv_status: "Unbalanced" }), "2026-12-03")
  expect(s.empfehlung.art).toBe("pause")
})

test("Am Tag danach mit 18 Stunden Erholungszeit nur locker, mit 42 Stunden Pause", () => {
  expect(laufstand(daten([LAUF_0312], { stunden: 42, bereitschaft: 27, laktat_puls: 166 }), "2026-12-04").empfehlung.art).toBe("pause")
  const s = laufstand(daten([LAUF_0312], { stunden: 18, bereitschaft: 60, laktat_puls: 166 }), "2026-12-04")
  expect(["locker", "regeneration"]).toContain(s.empfehlung.art)
  // Locker: Puls unter 85 % der Schwelle
  expect(s.empfehlung.puls?.bis).toBeLessThanOrEqual(141)
  expect(s.empfehlung.uhr.join(" ")).toMatch(/Herzfrequenz/)
})

test("Prüfung: drei bis vier Tage vorher Steigerungen, zwei Tage vorher Pause, am Tag die Prüfung mit Puffer", () => {
  const erholt = { stunden: 0, bereitschaft: 80, laktat_puls: 166, hrv_status: "Balanced" }
  // 5 Tage vorher: harte Einheit vom 03.12. zählt noch, kein langer Lauf mehr, nur locker
  expect(laufstand(daten([LAUF_0312], erholt), "2026-12-05").empfehlung.art).toBe("locker")
  expect(laufstand(daten([LAUF_0312], erholt), "2026-12-06").empfehlung.art).toBe("steigerung")
  expect(laufstand(daten([LAUF_0312], erholt), "2026-12-08").empfehlung.art).toBe("pause")
  expect(laufstand(daten([LAUF_0312], erholt), "2026-12-09").empfehlung.art).toBe("pause")
  const p = laufstand(daten([LAUF_0312], erholt), "2026-12-10").empfehlung
  expect(p.art).toBe("pruefung")
  // Ziel unter 28:00: Tempo nicht langsamer als 5:36 /km
  expect(p.tempo!.von + 5).toBeLessThanOrEqual(336)
  expect(p.titel).toMatch(/28:00/)
})

test("Nach der Prüfung: ohne harte Einheit in 7 Tagen kommen Intervalle, danach der lange Lauf", () => {
  const erholt = { stunden: 0, bereitschaft: 80, laktat_puls: 166, hrv_status: "Balanced" }
  const pruefungslauf: Lauf = { datum: "2026-12-10", distanz_m: 5000, dauer_s: 1640, puls: 172, aerob: 4.5, effekt: "VO2MAX" }
  const locker: Lauf = { datum: "2026-12-13", distanz_m: 5000, dauer_s: 2000, puls: 138, aerob: 2.5 }
  // 18.12.: Prüfung 8 Tage her, letzter harter Lauf war VO2max, also Tempo statt Intervall
  const e1 = laufstand(daten([locker, pruefungslauf, LAUF_0312], erholt), "2026-12-18").empfehlung
  expect(e1.art).toBe("tempo")
  expect(e1.uhr.join(" ")).toMatch(/Intervalle/)
  // 12.12.: harte Prüfung 2 Tage her, kein langer Lauf: langer Lauf
  const e2 = laufstand(daten([pruefungslauf, LAUF_0312], erholt), "2026-12-12").empfehlung
  expect(e2.art).toBe("lang")
  expect(e2.minuten).toBeGreaterThanOrEqual(40)
})

test("Rhythmus, Soll und Technik", () => {
  const s = laufstand(daten([LAUF_0312], { stunden: 0 }), "2026-12-05")
  expect(s.rhythmus.join(" ")).toMatch(/3 Läufe pro Woche/)
  expect(sollZeit(daten([]).lauf, "2026-12-03")).toBe(1658)
  expect(Math.round(sollZeit(daten([]).lauf, "2027-11-01")!)).toBe(1320)
  expect(s.technik.join(" ")).toMatch(/Metronom → 169/)
  expect(s.technik.join(" ")).toMatch(/277 ms/)
})

test("Eigene Läufe: doppelte zum Uhr-Lauf entfallen, Speichern prüft die Felder", () => {
  const d = daten([LAUF_0312])
  d.lauf!.eigene = [
    { datum: "2026-12-03", distanz_m: 5000, dauer_s: 1660, quelle: "eigen" },
    { datum: "2026-11-28", distanz_m: 3000, dauer_s: 1100, quelle: "eigen" },
  ]
  expect(alleLaeufe(d).map((l) => l.datum)).toEqual(["2026-12-03", "2026-11-28"])
  const p = pruefen(JSON.parse(JSON.stringify({ ...d, lauf: { ...d.lauf, eigene: [...d.lauf!.eigene!, { datum: "x" }] } })))
  expect(p.lauf?.eigene?.length).toBe(2)
  expect(p.lauf?.ziel?.zeit_s).toBe(1320)
  expect(p.gesundheit?.garmin?.laeufe?.length).toBe(1)
})

test("Ohne Läufe: locker einsteigen", () => {
  const d = daten([])
  delete d.lauf!.pruefung
  expect(laufstand(d, "2026-12-20").empfehlung.art).toBe("locker")
})
