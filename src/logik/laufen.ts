// „Jetzt laufen“: Wer spontan läuft, bekommt für genau heute den sinnvollsten Lauf. Grundlage sind die Läufe der
// letzten Wochen (von der Uhr über die Lebenswelt oder selbst eingetragen), die Erholung der Uhr, das langfristige Ziel
// und eine anstehende Prüfung. Dazu die Einstellung für die Uhr und eine Einschätzung, wie oft gerade gelaufen wird.
//
// Fachliche Grundlagen (vereinfacht):
// - Zeiten über andere Strecken auf das Ziel umrechnen: Formel von Riegel (1981), T2 = T1 · (D2/D1)^1,06.
// - Tempobereiche aus der aktuellen 5-km-Zeit, angelehnt an die Trainingsbereiche nach Daniels: locker deutlich
//   langsamer als das Wettkampftempo, Schwelle etwas langsamer, Intervalle etwa im 5-km-Tempo.
// - Puls aus der Laktatschwellen-Herzfrequenz der Uhr: locker unter etwa 85 %, Schwelle etwa 92 bis 100 %.
// - Höchstens eine harte Einheit in 48 Stunden, Umfang pro Woche um höchstens etwa 10 % steigern, vor Prüfungen
//   2 bis 3 Tage ohne harte Belastung (Tapering).
// - Schrittfrequenz um etwa 5 bis 10 % zu erhöhen senkt die Belastung von Knie und Hüfte (Heiderscheit u. a. 2011).

import { plusTage } from "./plan"
import type { Daten, Erholung, Lauf, LaufArt, Laufeinstellung } from "./typen"

const TAG_MS = 24 * 3600 * 1000

export const ART_NAME: Record<LaufArt, string> = {
  pause: "Pause",
  regeneration: "Sehr locker (Regeneration)",
  locker: "Lockerer Dauerlauf",
  lang: "Langer lockerer Lauf",
  tempo: "Tempolauf (Schwelle)",
  intervall: "Intervalle",
  steigerung: "Locker mit Steigerungen",
  pruefung: "Prüfung",
}

const HART: LaufArt[] = ["tempo", "intervall", "pruefung"]

export function tageZwischen(von: string, bis: string): number {
  return Math.round((Date.parse(bis + "T12:00:00Z") - Date.parse(von + "T12:00:00Z")) / TAG_MS)
}

/** Zeit in Sekunden als m:ss bzw. h:mm:ss */
export function zeitText(s: number): string {
  const t = Math.round(s)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sek = String(t % 60).padStart(2, "0")
  return h ? h + ":" + String(m).padStart(2, "0") + ":" + sek : m + ":" + sek
}

/** Tempo in Sekunden pro km als m:ss */
export function tempoText(sProKm: number): string {
  return zeitText(sProKm)
}

/** "27:44", "27.44", "1:02:10" → Sekunden; ungültig → null */
export function zeitLesen(text: string): number | null {
  const teile = text.trim().replace(/[.,]/g, ":").split(":").map((x) => x.trim())
  if (!teile.length || teile.length > 3 || teile.some((x) => !/^\d+$/.test(x))) return null
  const n = teile.map(Number)
  const s = n.length === 3 ? n[0] * 3600 + n[1] * 60 + n[2] : n.length === 2 ? n[0] * 60 + n[1] : n[0] * 60
  return s > 0 ? s : null
}

/** Riegel: Zeit über eine andere Strecke */
export function umrechnen(zeit_s: number, von_m: number, auf_m: number): number {
  return zeit_s * Math.pow(auf_m / von_m, 1.06)
}

/** Alle Läufe, neueste zuerst. Selbst eingetragene, die einem Uhr-Lauf entsprechen (gleicher Tag, Strecke ±5 %), entfallen. */
export function alleLaeufe(d: Daten): Lauf[] {
  const uhr = (d.gesundheit?.garmin?.laeufe || []).map((l) => ({ ...l, quelle: "garmin" as const }))
  const eigene = (d.lauf?.eigene || []).filter((e) => !uhr.some((u) => u.datum === e.datum && Math.abs(u.distanz_m - e.distanz_m) <= e.distanz_m * 0.05)).map((l) => ({ ...l, quelle: "eigen" as const }))
  return [...uhr, ...eigene].sort((a, b) => ((b.start || b.datum) > (a.start || a.datum) ? 1 : -1))
}

/** Laktatschwellen-Puls: von der Uhr, sonst geschätzt aus harten Läufen (Ø-Puls eines Schwellenlaufs ≈ Schwelle) */
export function schwellenpuls(d: Daten, laeufe = alleLaeufe(d)): number | undefined {
  const uhr = d.gesundheit?.garmin?.erholung?.laktat_puls
  if (uhr) return uhr
  const hart = laeufe.filter((l) => l.puls && l.dauer_s >= 15 * 60 && /THRESHOLD|TEMPO/i.test(l.effekt || ""))
  return hart.length ? Math.round(Math.max(...hart.map((l) => l.puls!))) : undefined
}

/** Ob ein Lauf hart war: nach der Uhr (Trainingseffekt, Einordnung) oder dem Puls nahe der Schwelle */
export function istHart(l: Lauf, schwelle?: number): boolean {
  if (l.art) return HART.includes(l.art)
  if ((l.aerob || 0) >= 3.5) return true
  if (/THRESHOLD|VO2|ANAEROBIC|TEMPO|SPEED/i.test(l.effekt || "")) return true
  return !!(schwelle && l.puls && l.puls >= schwelle * 0.95)
}

/** Art eines vergangenen Laufs für den Rhythmus: intervall, tempo, lang oder locker */
export function artVon(l: Lauf, schwelle?: number): LaufArt {
  if (l.art) return l.art
  if (/VO2|ANAEROBIC|SPEED/i.test(l.effekt || "")) return "intervall"
  if (istHart(l, schwelle)) return "tempo"
  if (l.dauer_s >= 45 * 60) return "lang"
  return "locker"
}

export interface Form {
  /** geschätzte Zeit über die Zieldistanz */
  zeit_s: number
  aus: Lauf
}

/** Aktuelle Form: beste umgerechnete Zeit der letzten 6 Wochen (Läufe ab 3 km), sonst der letzten 4 Monate */
export function aktuelleForm(laeufe: Lauf[], heute: string, distanz_m = 5000): Form | null {
  for (const tage of [42, 120]) {
    const ab = plusTage(heute, -tage)
    const kandidaten = laeufe.filter((l) => l.datum >= ab && l.datum <= heute && l.distanz_m >= 3000)
    if (!kandidaten.length) continue
    let best: Form | null = null
    for (const l of kandidaten) {
      const z = umrechnen(l.dauer_s, l.distanz_m, distanz_m)
      if (!best || z < best.zeit_s) best = { zeit_s: z, aus: l }
    }
    return best
  }
  return null
}

export interface Haeufigkeit {
  /** Tage mit Lauf in den letzten 7 bzw. 28 Tagen (mit heute) */
  tage7: number
  tage28: number
  /** Läufe pro Woche im Schnitt der letzten 4 Wochen */
  proWoche: number
  km7: number
  /** km pro Woche im Schnitt der letzten 4 Wochen */
  kmWoche: number
  letzter?: Lauf
  /** Tage seit dem letzten Lauf (0 = heute) */
  tageSeit?: number
  heuteGelaufen: boolean
  letzterHart?: Lauf
  tageSeitHart?: number
}

export function haeufigkeit(laeufe: Lauf[], heute: string, schwelle?: number): Haeufigkeit {
  const in7 = laeufe.filter((l) => l.datum <= heute && l.datum > plusTage(heute, -7))
  const in28 = laeufe.filter((l) => l.datum <= heute && l.datum > plusTage(heute, -28))
  const km = (ls: Lauf[]) => Math.round(ls.reduce((n, l) => n + l.distanz_m, 0) / 100) / 10
  const bisHeute = laeufe.filter((l) => l.datum <= heute)
  const letzter = bisHeute[0]
  const letzterHart = bisHeute.find((l) => istHart(l, schwelle))
  return {
    tage7: new Set(in7.map((l) => l.datum)).size,
    tage28: new Set(in28.map((l) => l.datum)).size,
    proWoche: Math.round((new Set(in28.map((l) => l.datum)).size / 4) * 10) / 10,
    km7: km(in7),
    kmWoche: Math.round((km(in28) / 4) * 10) / 10,
    letzter,
    tageSeit: letzter ? tageZwischen(letzter.datum, heute) : undefined,
    heuteGelaufen: !!letzter && letzter.datum === heute,
    letzterHart,
    tageSeitHart: letzterHart ? tageZwischen(letzterHart.datum, heute) : undefined,
  }
}

/** Sollzeit für heute auf dem Weg vom Start zum Ziel (gleichmäßig), oder null */
export function sollZeit(e: Laufeinstellung | undefined, heute: string): number | null {
  if (!e?.ziel || !e.start) return null
  const gesamt = tageZwischen(e.start.datum, e.ziel.datum)
  if (gesamt <= 0) return e.ziel.zeit_s
  const anteil = Math.min(1, Math.max(0, tageZwischen(e.start.datum, heute) / gesamt))
  return e.start.zeit_s + (e.ziel.zeit_s - e.start.zeit_s) * anteil
}

export interface Empfehlung {
  art: LaufArt
  titel: string
  /** grobe Dauer in Minuten (ohne Pause: 0) */
  minuten: number
  /** Ablauf in Schritten */
  ablauf: string[]
  /** Tempobereich in s/km */
  tempo?: { von: number; bis: number }
  /** Pulsbereich */
  puls?: { von?: number; bis: number }
  /** Einstellung auf der Uhr, Schritt für Schritt */
  uhr: string[]
  /** Warum gerade das */
  warum: string[]
  /** Wer trotzdem laufen will (bei Pause) */
  alternative?: string
}

export interface Laufstand {
  laeufe: Lauf[]
  form: Form | null
  haeufigkeit: Haeufigkeit
  schwelle?: number
  erholung?: Erholung
  /** Tage bis zur Prüfung (0 = heute), wenn eine ansteht */
  bisPruefung?: number
  soll: number | null
  empfehlung: Empfehlung
  /** Einschätzung, wie oft gerade gelaufen wird und was sinnvoll wäre */
  rhythmus: string[]
  /** Hinweise zur Lauftechnik aus Schrittfrequenz und Kontaktzeit */
  technik: string[]
}

const UHR_HINWEIS = "Menünamen je nach Garmin-Modell leicht anders."

function pulsBis(schwelle: number | undefined, anteil: number): number | undefined {
  return schwelle ? Math.round(schwelle * anteil) : undefined
}

/** Empfehlung für heute */
export function laufstand(d: Daten, heute: string): Laufstand {
  const laeufe = alleLaeufe(d)
  const e = d.lauf
  const distanz = e?.ziel?.distanz_m || 5000
  const schwelle = schwellenpuls(d, laeufe)
  const form = aktuelleForm(laeufe, heute, distanz)
  const h = haeufigkeit(laeufe, heute, schwelle)
  const erholung = d.gesundheit?.garmin?.erholung
  const pr = e?.pruefung && e.pruefung.datum >= heute ? e.pruefung : undefined
  const bisPruefung = pr ? tageZwischen(heute, pr.datum) : undefined
  const soll = sollZeit(e, heute)
  // Tempo je km aus der aktuellen Form; ohne Läufe vorsichtig aus dem Ziel der Prüfung oder 6:00/km
  const p5 = form ? form.zeit_s / (distanz / 1000) : pr ? pr.zeit_s / (pr.distanz_m / 1000) : 360
  const empfehlung = waehlen({ heute, h, erholung, schwelle, p5, bisPruefung, pruefung: pr, form })
  return { laeufe, form, haeufigkeit: h, schwelle, erholung, bisPruefung, soll, empfehlung, rhythmus: rhythmus(h, e, form, soll), technik: technik(laeufe) }
}

interface Lage {
  heute: string
  h: Haeufigkeit
  erholung?: Erholung
  schwelle?: number
  p5: number
  bisPruefung?: number
  pruefung?: Laufeinstellung["pruefung"]
  form: Form | null
}

function waehlen(l: Lage): Empfehlung {
  const { h, erholung, bisPruefung } = l
  const warum: string[] = []
  // Prüfung heute
  if (bisPruefung === 0 && l.pruefung) return pruefung(l)
  // Heute schon gelaufen
  if (h.heuteGelaufen) return pause(l, ["Du bist heute schon gelaufen. Die Erholung danach macht dich schneller."])
  // 1 bis 2 Tage vor der Prüfung: ausruhen
  if (bisPruefung !== undefined && bisPruefung <= 2) return pause(l, [`Noch ${bisPruefung === 1 ? "1 Tag" : bisPruefung + " Tage"} bis zur Prüfung: Ausgeruht ankommen bringt mehr als jeder Lauf jetzt.`])
  // Erholung der Uhr
  const stunden = erholung?.stunden ?? 0
  const bereit = erholung?.bereitschaft
  if (stunden >= 24 || (bereit !== undefined && bereit < 25)) {
    const grund = stunden >= 24 ? `Die Uhr meldet noch ${Math.round(stunden)} Stunden Erholungszeit.` : `Die Trainingsbereitschaft ist mit ${bereit} sehr niedrig.`
    return pause(l, [grund, "Heute ist Pause der beste Trainingsreiz."])
  }
  let nurLocker = false
  if (stunden > 0) {
    warum.push(`Noch ${Math.round(stunden)} Stunden Erholungszeit laut Uhr: heute nur locker.`)
    nurLocker = true
  }
  if (bereit !== undefined && bereit < 50) {
    warum.push(`Trainingsbereitschaft ${bereit}: heute nichts Hartes.`)
    nurLocker = true
  }
  if (erholung?.hrv_status && /unbalanced|low|poor/i.test(erholung.hrv_status)) {
    warum.push("HRV nicht ausgeglichen: Der Körper verarbeitet noch etwas.")
    nurLocker = true
  }
  // Abstand zur letzten harten Einheit
  if (h.tageSeitHart !== undefined && h.tageSeitHart < 2) {
    warum.push("Die letzte harte Einheit ist weniger als 48 Stunden her.")
    nurLocker = true
  }
  // Viele Läufe in kurzer Zeit
  if (h.tage7 >= 5) return pause(l, [`${h.tage7} Läufe in den letzten 7 Tagen: Gönn dir heute einen Tag ohne.`])
  if (h.tageSeit === 1 && h.tage7 >= 3) {
    warum.push("Gestern gelaufen und schon einige Läufe diese Woche.")
    nurLocker = true
  }
  // Prüfung in 3 bis 4 Tagen: locker mit Steigerungen
  if (bisPruefung !== undefined && bisPruefung <= 4) return steigerung(l, [...warum, `Prüfung in ${bisPruefung} Tagen: locker bleiben, Beine mit kurzen Steigerungen wach halten.`])
  // Lange Pause: Wiedereinstieg
  if (h.tageSeit === undefined || h.tageSeit >= 10) return locker(l, [...warum, h.tageSeit === undefined ? "Noch keine Läufe bekannt: Wir starten locker und schauen, wo du stehst." : `Letzter Lauf vor ${h.tageSeit} Tagen: locker wieder einsteigen.`], 25)
  if (nurLocker) return h.tageSeit !== undefined && h.tageSeit <= 1 ? regeneration(l, warum) : locker(l, warum, 30)
  // Rhythmus der Woche: eine harte Einheit, ein langer Lauf, der Rest locker
  const letzte7 = (art: LaufArt) => l.h.letzter && l.h.tage7 > 0 && alleArten(l).some((a) => a === art)
  const hartDieseWoche = l.h.letzterHart !== undefined && (l.h.tageSeitHart ?? 99) <= 7
  if (!hartDieseWoche) {
    // Prüfung in 5 bis 6 Tagen: einmal das Prüfungstempo üben statt Intervallen
    if (bisPruefung !== undefined && bisPruefung <= 6) return pruefungstempo(l, [`Prüfung in ${bisPruefung} Tagen: einmal das Tempo der Prüfung üben, danach nur noch locker.`])
    const vorher = l.h.letzterHart ? artVon(l.h.letzterHart, l.schwelle) : "tempo"
    return vorher === "intervall" ? tempo(l, ["Seit über einer Woche keine harte Einheit: Heute ist der Tempolauf dran."]) : intervall(l, ["Seit über einer Woche keine harte Einheit: Heute sind Intervalle dran, sie heben dein Tempo am stärksten."])
  }
  // Vor der Prüfung keinen langen Lauf mehr, Umfang zurückfahren
  if (bisPruefung !== undefined && bisPruefung <= 6) return locker(l, [`Prüfung in ${bisPruefung} Tagen und die harte Einheit ist erledigt: Umfang zurückfahren, nur locker.`], 25)
  if (!letzte7("lang") && (l.h.tageSeit ?? 0) >= 2) return lang(l, ["Harte Einheit diese Woche erledigt, aber noch kein langer Lauf: Der baut die Ausdauer für das Ziel auf."])
  return locker(l, ["Diese Woche sind harte Einheit und langer Lauf erledigt: Jetzt locker Umfang sammeln."], 35)
}

function alleArten(l: Lage): LaufArt[] {
  // vereinfachend: nur der Rhythmus der letzten 7 Tage interessiert, erkennbar an harten und langen Läufen
  const arten: LaufArt[] = []
  if (l.h.letzterHart && (l.h.tageSeitHart ?? 99) <= 7) arten.push(artVon(l.h.letzterHart, l.schwelle))
  if (l.h.letzter && l.h.letzter.dauer_s >= 45 * 60 && (l.h.tageSeit ?? 99) <= 7) arten.push("lang")
  return arten
}

function lockerPuls(l: Lage) {
  const bis = pulsBis(l.schwelle, 0.85)
  return bis ? { bis } : undefined
}

function lockerTempo(l: Lage) {
  return { von: Math.round(l.p5 + 60), bis: Math.round(l.p5 + 90) }
}

function uhrLocker(l: Lage, puls?: { bis: number }): string[] {
  return puls
    ? [`Laufen wählen, Menü öffnen (Taste „Hoch“ gedrückt halten) → Laufeinstellungen → Alarme → Neu hinzufügen → Herzfrequenz → Hoch: ${puls.bis}.`, "Datenseite mit Herzfrequenz anzeigen. Piept es, langsamer werden oder kurz gehen.", UHR_HINWEIS]
    : [`Laufen wählen, Menü → Laufeinstellungen → Alarme → Pace → Langsam: ${tempoText(lockerTempo(l).bis)}, Schnell: ${tempoText(lockerTempo(l).von)} /km.`, "Faustregel ohne Pulsgurt: Du kannst dabei in ganzen Sätzen reden.", UHR_HINWEIS]
}

function pause(l: Lage, warum: string[]): Empfehlung {
  const puls = pulsBis(l.schwelle, 0.75)
  return {
    art: "pause",
    titel: ART_NAME.pause,
    minuten: 0,
    ablauf: ["Heute nicht laufen. Spazierengehen, Mobility oder Dehnen sind in Ordnung."],
    uhr: [],
    warum,
    alternative: `Wenn du unbedingt raus willst: höchstens 20 Minuten sehr langsam${puls ? `, Puls unter ${puls}` : ""}. Das bringt aber nichts für das Ziel.`,
  }
}

function regeneration(l: Lage, warum: string[]): Empfehlung {
  const bis = pulsBis(l.schwelle, 0.78)
  return {
    art: "regeneration",
    titel: ART_NAME.regeneration,
    minuten: 20,
    ablauf: ["20 Minuten sehr langsam laufen, Gehpausen sind erlaubt."],
    tempo: { von: Math.round(l.p5 + 90), bis: Math.round(l.p5 + 120) },
    puls: bis ? { bis } : undefined,
    uhr: uhrLocker(l, bis ? { bis } : undefined),
    warum,
  }
}

function locker(l: Lage, warum: string[], minuten: number): Empfehlung {
  const puls = lockerPuls(l)
  return {
    art: "locker",
    titel: ART_NAME.locker,
    minuten,
    ablauf: [`${minuten} Minuten gleichmäßig locker laufen. Du kannst dabei reden.`],
    tempo: lockerTempo(l),
    puls,
    uhr: uhrLocker(l, puls),
    warum,
  }
}

function lang(l: Lage, warum: string[]): Empfehlung {
  const puls = lockerPuls(l)
  // Langer Lauf: aus dem aktuellen Wochenumfang ableiten, 40 bis 75 Minuten
  const minuten = Math.max(40, Math.min(75, Math.round((l.h.kmWoche * 0.35 * l.p5 * 1.25) / 60 / 5) * 5 || 40))
  return {
    art: "lang",
    titel: ART_NAME.lang,
    minuten,
    ablauf: [`${minuten} Minuten ruhig und gleichmäßig. Lieber zu langsam als zu schnell.`, "Unterwegs trinken, wenn es über eine Stunde geht."],
    tempo: lockerTempo(l),
    puls,
    uhr: uhrLocker(l, puls),
    warum,
  }
}

function tempo(l: Lage, warum: string[]): Empfehlung {
  const t = { von: Math.round(l.p5 + 12), bis: Math.round(l.p5 + 22) }
  const puls = l.schwelle ? { von: Math.round(l.schwelle * 0.92), bis: l.schwelle } : undefined
  return {
    art: "tempo",
    titel: ART_NAME.tempo,
    minuten: 41,
    ablauf: ["10 Minuten einlaufen", `2 × 8 Minuten zügig (${tempoText(t.von)} bis ${tempoText(t.bis)} /km), dazwischen 3 Minuten locker traben`, "10 Minuten auslaufen"],
    tempo: t,
    puls,
    uhr: [
      "Training → Intervalle → Bearbeiten:",
      "Intervall: Zeit 8:00 · Pause: Zeit 3:00 (Traben) · Wiederholungen: 2",
      "Aufwärmen: 10:00 · Abwärmen: 10:00 (oder „Offen“)",
      `Alarm: Laufeinstellungen → Alarme → Pace → Bereich ${tempoText(t.von)} bis ${tempoText(t.bis)} /km`,
      UHR_HINWEIS,
    ],
    warum,
  }
}

function intervall(l: Lage, warum: string[]): Empfehlung {
  const t = { von: Math.round(l.p5 - 15), bis: Math.round(l.p5 - 5) }
  const wdh = l.h.kmWoche >= 15 ? 6 : 5
  return {
    art: "intervall",
    titel: ART_NAME.intervall,
    minuten: 20 + wdh * 6,
    ablauf: ["10 Minuten einlaufen, dann 3 kurze Steigerungen", `${wdh} × 800 m schnell (${tempoText(t.von)} bis ${tempoText(t.bis)} /km), dazwischen 2 Minuten traben oder gehen`, "10 Minuten auslaufen"],
    tempo: t,
    puls: l.schwelle ? { von: l.schwelle, bis: Math.round(l.schwelle * 1.06) } : undefined,
    uhr: [
      "Training → Intervalle → Bearbeiten:",
      `Intervall: Distanz 0,80 km · Pause: Zeit 2:00 · Wiederholungen: ${wdh}`,
      "Aufwärmen: 10:00 · Abwärmen: Offen",
      `Alarm: Laufeinstellungen → Alarme → Pace → Bereich ${tempoText(t.von)} bis ${tempoText(t.bis)} /km`,
      UHR_HINWEIS,
    ],
    warum,
  }
}

function steigerung(l: Lage, warum: string[]): Empfehlung {
  const puls = lockerPuls(l)
  return {
    art: "steigerung",
    titel: ART_NAME.steigerung,
    minuten: 25,
    ablauf: ["20 Minuten locker", "4 × 20 Sekunden zügig steigern (nicht sprinten), dazwischen 1 Minute gehen", "5 Minuten austraben"],
    tempo: lockerTempo(l),
    puls,
    uhr: [...uhrLocker(l, puls).slice(0, -1), "Bei jeder Steigerung die Runden-Taste drücken.", UHR_HINWEIS],
    warum,
  }
}

function zielTempo(l: Lage): number {
  const pr = l.pruefung!
  // 2 % Puffer unter der geforderten Zeit, aber nicht schneller als die aktuelle Form
  const gefordert = (pr.zeit_s * 0.98) / (pr.distanz_m / 1000)
  return Math.round(l.form ? Math.max(gefordert, l.p5) : gefordert)
}

function pruefungstempo(l: Lage, warum: string[]): Empfehlung {
  const p = zielTempo(l)
  return {
    art: "tempo",
    titel: "Prüfungstempo üben",
    minuten: 35,
    ablauf: ["10 Minuten einlaufen", `3 × 1 km im Prüfungstempo (${tempoText(p)} /km), dazwischen 2 Minuten gehen`, "10 Minuten auslaufen"],
    tempo: { von: p - 5, bis: p + 5 },
    uhr: ["Training → Intervalle → Intervall: Distanz 1,00 km · Pause: Zeit 2:00 · Wiederholungen: 3", `Alarm: Pace-Bereich ${tempoText(p - 5)} bis ${tempoText(p + 5)} /km`, UHR_HINWEIS],
    warum,
  }
}

function pruefung(l: Lage): Empfehlung {
  const pr = l.pruefung!
  const p = zielTempo(l)
  const km = pr.distanz_m / 1000
  return {
    art: "pruefung",
    titel: `${pr.name || "Prüfung"}: ${String(km).replace(".", ",")} km unter ${zeitText(pr.zeit_s)}`,
    minuten: Math.round((p * km) / 60) + 15,
    ablauf: [
      "10 bis 15 Minuten locker einlaufen, dann 3 kurze Steigerungen",
      `Ziel: ${zeitText(p * km)} (${tempoText(p)} /km), das sind etwa 2 % Puffer`,
      `Den ersten Kilometer bewusst nicht schneller als ${tempoText(p)}. Ab Kilometer ${Math.max(1, Math.round(km) - 1)} darfst du drücken.`,
    ],
    tempo: { von: p - 5, bis: p + 5 },
    uhr: ["Keine Alarme, die stören nur.", "Datenseite: Zeit, Distanz, Ø Pace. Auto Lap auf 1 km.", `Optional: Training → Virtual Partner → ${tempoText(p)} /km`, UHR_HINWEIS],
    warum: ["Heute ist die Prüfung. Viel Erfolg!"],
  }
}

function rhythmus(h: Haeufigkeit, e: Laufeinstellung | undefined, form: Form | null, soll: number | null): string[] {
  const aus: string[] = []
  const wo = String(h.proWoche).replace(".", ",")
  aus.push(`Du läufst gerade etwa ${wo}× pro Woche (Schnitt der letzten 4 Wochen), zusammen ${String(h.kmWoche).replace(".", ",")} km pro Woche.`)
  if (h.proWoche < 2) aus.push("Für dein Ziel bringt Regelmäßigkeit jetzt am meisten: 3 Läufe pro Woche, davon einer hart, einer lang, einer locker.")
  else if (h.proWoche < 3) aus.push("Ein dritter, lockerer Lauf pro Woche wäre der nächste Schritt. Den Umfang höchstens um etwa 10 % pro Woche steigern.")
  else if (h.proWoche <= 4.5) aus.push("Gute Regelmäßigkeit. Jetzt zählt die Mischung: eine harte Einheit, ein langer Lauf, der Rest locker.")
  else aus.push("Du läufst sehr oft. Achte auf genug lockere Läufe und mindestens einen Ruhetag pro Woche.")
  if (e?.ziel && form) {
    const z = e.ziel
    const diff = form.zeit_s - (soll ?? z.zeit_s)
    const zielText = `${String(z.distanz_m / 1000).replace(".", ",")} km in ${zeitText(z.zeit_s)} bis ${z.datum.split("-").reverse().join(".")}`
    if (soll !== null) aus.push(`Ziel ${zielText}. Heute wären ${zeitText(soll)} im Soll, deine Form liegt bei etwa ${zeitText(form.zeit_s)}: ${diff <= 0 ? "im Soll" : zeitText(diff) + " hinter dem Soll"}.`)
    else aus.push(`Ziel ${zielText}, deine Form liegt bei etwa ${zeitText(form.zeit_s)}.`)
  }
  return aus
}

function technik(laeufe: Lauf[]): string[] {
  const mit = laeufe.filter((l) => l.schrittfrequenz).slice(0, 5)
  const aus: string[] = []
  if (mit.length) {
    const sf = Math.round(mit.reduce((n, l) => n + l.schrittfrequenz!, 0) / mit.length)
    if (sf < 165) aus.push(`Schrittfrequenz zuletzt etwa ${sf} Schritte pro Minute. In lockeren Läufen ab und zu etwa 5 % mehr (${Math.round(sf * 1.05)}) probieren: kürzere Schritte, Landung unter dem Körper. Das senkt die Belastung von Knie und Hüfte. Auf der Uhr: Laufeinstellungen → Metronom → ${Math.round(sf * 1.05)} Schläge/Min.`)
    else aus.push(`Schrittfrequenz zuletzt etwa ${sf} Schritte pro Minute, das passt.`)
  }
  const kz = laeufe.filter((l) => l.kontaktzeit_ms).slice(0, 5)
  if (kz.length) {
    const ms = Math.round(kz.reduce((n, l) => n + l.kontaktzeit_ms!, 0) / kz.length)
    aus.push(`Bodenkontaktzeit etwa ${ms} ms. Sie sinkt von selbst mit mehr Tempo, Kraft und Sprungübungen (Lauf-ABC). Kein eigenes Ziel, eher eine Beobachtung.`)
  }
  return aus
}
