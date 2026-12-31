// Eigener Plan: ein fester Plan (vom Coach, aus einem Heft oder aus dem Kraftbuch der Lebenswelt) statt der Planung
// von TrainMe. Der Plan gibt Tage, Übungen, Sätze, Wiederholungen, Prozent vom Maximum oder Reserve vor; TrainMe
// rechnet daraus das Gewicht für heute, führt Protokoll, Pausen und Supersätze. Übungen ohne Gegenstück in der
// Übungsdatenbank laufen als freie Übung („frei:<Name>“) mit eigenem Verlauf.

import { bandhilfeMoeglich } from "./bandhilfe"
import { mitVorstufe, vorstufeHeute } from "./vorstufe"
import { FREI, UEBUNGEN, uebung } from "../daten/uebungen/index"
import { abrunden, passendeGruppe } from "./gewichte"
import { stattAm } from "./bausteine"
import { belastbaresE1rm, steigerungsGrenze } from "./progression"
import { BRUECKE, LEICHT, aktiveKrankheit, nachKrankheit, rueckkehrStufen, schonEinheit, type Stufe } from "./krankheit"
import type { Daten, EigenerPlan, Einheit, Erledigt, Geraet, Ort, PlanTag, PlanUebung, Platz, Profil, Protokoll, Rolle, Uebung, Vorgabe } from "./typen"

export { FREI }

const kg = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",")

/** Übung zu einer ID: aus der Datenbank oder als freie Übung aus dem Namen. */
export const planUebung = (id: string): Uebung | undefined => uebung(id)

/** ID, unter der eine Planübung protokolliert wird. */
export function idVon(pu: PlanUebung): string {
  return pu.id && !pu.id.startsWith(FREI) && uebung(pu.id) ? pu.id : FREI + pu.name.replace(/^[A-Z]\d+:\s*/, "").trim()
}

/**
 * Planübung nach einem dauerhaften Tausch („Immer“): unter der neuen Übung, mit Sätzen, Wiederholungen und Reserve aus
 * dem Plan. Prozent vom Maximum gelten für die alte Übung und entfallen, das Gewicht kommt dann aus dem Verlauf.
 */
export function mitErsatz(daten: Pick<Daten, "ersatz">, pu: PlanUebung): PlanUebung {
  const alt = idVon(pu)
  let id = alt
  const gesehen = new Set<string>()
  while (daten.ersatz?.[id] && !gesehen.has(id)) {
    gesehen.add(id)
    id = daten.ersatz[id]
  }
  const u = id !== alt ? uebung(id) : undefined
  if (!u) return pu
  const { prozent: _p, basis: _b, max_wdh: _m, ...rest } = pu
  return { ...rest, id, name: u.name }
}

/** Ist dieser erledigte Eintrag ein Tag des eigenen Plans? */
export const planEintrag = (e: Erledigt) => typeof e.plan_nr === "number"

/** Nummer des zuletzt erledigten (trainierten oder übersprungenen) Plantags, 0 = noch keiner. */
export function letzterPlanTag(daten: Daten): number {
  let n = 0
  for (const e of daten.erledigt) if (planEintrag(e) && (e.plan_nr as number) > n) n = e.plan_nr as number
  return n
}

/**
 * Plantag zu einer Nummer. Ein Plan, der sich wiederholt, geht nach dem letzten Tag mit dem ersten weiter; die
 * Nummern zählen dabei weiter (Tag 8 eines Plans mit 7 Tagen ist wieder sein erster Tag).
 */
export function tagMitNr(plan: EigenerPlan, nr: number): PlanTag | undefined {
  const genau = plan.tage.find((t) => t.nr === nr)
  if (genau || !plan.wiederholen || !plan.tage.length) return genau
  const liste = [...plan.tage].sort((a, b) => a.nr - b.nr)
  const i = (((nr - liste[0].nr) % liste.length) + liste.length) % liste.length
  return { ...liste[i], nr }
}

/** Die nächsten offenen Tage des Plans, ab dem ersten nach dem zuletzt erledigten (sich wiederholende Pläne: anzahl Tage). */
export function offenePlanTage(daten: Daten, anzahl = 14): PlanTag[] {
  const plan = daten.eigenerPlan
  if (!plan || !plan.tage.length) return []
  const ab = letzterPlanTag(daten)
  if (plan.wiederholen) {
    const erste = Math.min(...plan.tage.map((t) => t.nr))
    const start = Math.max(ab + 1, erste)
    return Array.from({ length: anzahl }, (_, k) => tagMitNr(plan, start + k) as PlanTag)
  }
  return plan.tage.filter((t) => t.nr > ab).sort((a, b) => a.nr - b.nr)
}

export function naechsterPlanTag(daten: Daten): PlanTag | null {
  return offenePlanTage(daten)[0] ?? null
}

/** Plan zu Ende: Es gibt einen Plan, aber keinen offenen Tag mehr. */
export function planZuEnde(daten: Daten): boolean {
  return !!daten.eigenerPlan && !daten.eigenerPlan.wiederholen && daten.eigenerPlan.tage.length > 0 && !naechsterPlanTag(daten)
}

/** Maximum (1 Wiederholung) einer Übung: eingetragen (Einstufung, Kraftbuch) oder geschätzt aus den letzten drei Einheiten. */
export function maximum(daten: Daten, id: string, vor = "9999-12-31"): { kg: number; datum: string; quelle: "max" | "verlauf" } | null {
  const mw = daten.maxwerte?.[id]
  const verlauf = daten.protokoll.filter((p) => p.uebung === id && p.datum < vor).sort((a, b) => (a.datum < b.datum ? -1 : 1))
  const letzte = verlauf.slice(-3)
  let best = 0
  // je Einheit das belastbare Maximum, damit ein falsch eingetragener Satz nicht alles nach oben zieht
  for (const p of letzte) best = Math.max(best, belastbaresE1rm(p.saetze))
  const ausVerlauf = best > 0 ? { kg: Math.round(best * 10) / 10, datum: letzte[letzte.length - 1].datum, quelle: "verlauf" as const } : null
  const ausMax = mw && mw.kg > 0 ? { kg: mw.kg, datum: mw.datum, quelle: "max" as const } : null
  // Ein eingetragenes Maximum gilt, bis die Einheiten danach ein höheres ergeben
  if (ausVerlauf && ausMax) return ausVerlauf.datum > ausMax.datum && ausVerlauf.kg > ausMax.kg ? ausVerlauf : ausMax
  return ausVerlauf || ausMax
}

/**
 * Varianten, die der Plan zwar in Prozent der Grundübung angibt, die man aber deutlich anders stark hebt: Ihre
 * Prozente rechnen mit dem eigenen Maximum, sobald es eins gibt. Pausen- oder Blockvarianten gehören nicht dazu, dort
 * meint der Plan ausdrücklich die Grundübung.
 */
export const EIGENES_MAXIMUM = new Set(["kreuzheben_gegenstand"])

/** „AMRAP“, „max.“ oder „so viele wie möglich“: Wiederholungen bis kurz vor Schluss statt einer festen Zahl. */
export const istAmrap = (pu: PlanUebung) => /\bamrap\b|so viele wie m(ö|oe)glich|^max\.?(\s*wdh\.?)?$/i.test(pu.wdh_text || "")

/**
 * Erwartete Wiederholungen für einen AMRAP-Satz mit Prozent vom Maximum, nach derselben Formel wie das geschätzte
 * Maximum (Epley mit Reserve): bei 90 % und 1 im Tank etwa 2 bis 3. Ohne Prozentangabe null.
 */
export function amrapSpanne(pu: PlanUebung): { von: number; bis: number } | null {
  if (!istAmrap(pu) || !pu.prozent || pu.zeit) return null
  const anteil = (pu.prozent[0] + pu.prozent[1]) / 2
  // auf Hundertstel, damit 75 % nicht an 7,999… scheitert
  const x = Math.max(1, Math.round((30 * (1 / anteil - 1) - (pu.rir ?? 2)) * 100) / 100)
  return { von: Math.max(1, Math.floor(x)), bis: Math.max(1, Math.ceil(x)) }
}

/** Auf vorhandene Lasten abrunden; ohne bekannte Lasten auf 0,5 kg. */
function runde(x: number, lasten: number[]): number {
  if (lasten.length) return abrunden(x, lasten) ?? lasten[0]
  return Math.round(x * 2) / 2
}

function rolleVon(pu: PlanUebung, i: number): Rolle {
  if (pu.prozent) return "haupt"
  if (i === 0 && !pu.gruppe) return "haupt"
  return "neben"
}

/** Vorgabe im Wortlaut für die Anzeige, z. B. „3 × 6 bis 8 · 75 % · 2 im Tank“. */
export function planText(pu: PlanUebung): string {
  const wdh = pu.wdh_text || (pu.wdh_von === pu.wdh_bis ? String(pu.wdh_von) : pu.wdh_von + " bis " + pu.wdh_bis) + (pu.zeit ? " s" : "")
  return pu.saetze + " × " + wdh
}

/** Übung nur mit Band als Last: Lasten sind Stufen 1, 2, 3 … */
function nurBand(u: Uebung, lasten: number[]): boolean {
  return u.geraete.length > 0 && u.geraete.every((g) => g.indexOf("band") >= 0) && lasten.length > 0 && lasten.every((x, i) => x === i + 1)
}

/**
 * Vorgabe für eine Planübung: Prozent vom Maximum, sonst aus dem letzten Mal bei der Ziel-Reserve, sonst offen.
 * lasten: verfügbare Gewichte am Ort (leer: frei eintragen).
 */
/** „8“ statt „8 bis 8“ */
const spanne = (pu: PlanUebung) => (pu.wdh_von === pu.wdh_bis ? String(pu.wdh_von) : pu.wdh_von + " bis " + pu.wdh_bis)

/**
 * Höchste Zahl sauberer Wiederholungen ohne Band in den letzten sechs Wochen (Klimmzug-Test), null ohne Eintrag.
 * Die Sätze mit einem Teil der Maximalzahl liegen darunter und verfälschen den Wert nicht.
 */
export function maxWiederholungen(daten: Pick<Daten, "protokoll">, id: string, datum: string): { wdh: number; datum: string } | null {
  const ab = new Date(Date.parse(datum + "T12:00:00Z") - 42 * 86400000).toISOString().slice(0, 10)
  let best: { wdh: number; datum: string } | null = null
  for (const p of daten.protokoll)
    if (p.uebung === id && p.datum < datum && p.datum > ab)
      for (const s of p.saetze) if (!s.hilfe_band && !s.last && s.wdh > 0 && (!best || s.wdh > best.wdh)) best = { wdh: s.wdh, datum: p.datum }
  return best
}

/**
 * Beste Haltezeit beim letzten Mal (höchstens vier Wochen zurück), null ohne Eintrag. Sätze mit 0 Sekunden zählen
 * mit: Sie zeigen, dass die Stufe noch nicht ging.
 */
export function letzteHaltezeit(daten: Pick<Daten, "protokoll">, id: string, datum: string): { sekunden: number; datum: string } | null {
  const ab = new Date(Date.parse(datum + "T12:00:00Z") - 28 * 86400000).toISOString().slice(0, 10)
  let letzte: Protokoll | null = null
  for (const p of daten.protokoll) if (p.uebung === id && p.datum < datum && p.datum > ab && p.saetze.length && (!letzte || p.datum > letzte.datum)) letzte = p
  if (!letzte) return null
  return { sekunden: Math.max(0, ...letzte.saetze.map((s) => s.sekunden || 0)), datum: letzte.datum }
}

/** Wiederholungen je Satz aus dem Anteil an der Maximalzahl: mindestens 1, bei 3 und 50 bis 60 % also 1 bis 2 */
export function wdhAusMaximum(max: number, [lo, hi]: [number, number]): { von: number; bis: number } {
  const von = Math.max(1, Math.floor(max * lo))
  return { von, bis: Math.max(von, Math.round(max * hi)) }
}

export function planVorgabe(daten: Daten, pu: PlanUebung, u: Uebung, lasten: number[], datum: string, rolle: Rolle): Vorgabe {
  const rir = pu.rir ?? 2
  // Ältere Übernahmen haben für AMRAP 8 bis 12 gespeichert: bei hohem Prozentsatz unmöglich
  const amrap = amrapSpanne(pu)
  if (amrap) pu = { ...pu, wdh_von: amrap.von, wdh_bis: amrap.bis }
  const mitte = Math.round((pu.wdh_von + pu.wdh_bis) / 2)
  const pause = pu.pause_s ?? (rolle === "haupt" ? 180 : pu.gruppe ? 90 : 120)
  const v: Vorgabe = { saetze: pu.saetze, wdh_von: pu.wdh_von, wdh_bis: pu.wdh_bis, rir, last: null, modell: "rir", pause_s: pause, begruendung: "", ...(pu.rir !== undefined ? { rir_fest: true } : {}) }
  if (pu.zeit) {
    v.modell = "zeit"
    v.last = mitte
    v.wdh_von = v.wdh_bis = 1
    v.begruendung = "Vorgabe aus deinem Plan: " + (pu.wdh_text || spanne(pu) + " s") + "."
    // Reserve in Sekunden: eigene Übertragung der Reserve-Skala auf Halteübungen (für Halten nicht geprüft)
    if (rolle !== "mobil" && u.art !== "mobilitaet") {
      // Blieb das letzte Mal deutlich unter der Planzeit, zählt das Geschaffte: Ziel 2 Sekunden darüber, mindestens 3.
      // Steigerung knapp über dem Geschafften: allgemeines Prinzip der progressiven Belastung; die 2 Sekunden sind
      // eigene Festlegung.
      const l = letzteHaltezeit(daten, idVon(pu), datum)
      if (bandhilfeMoeglich(u)) {
        // Mit Band als Hilfe bleibt die Zeit, das Band ändert sich (Vorschlag nach jedem Satz)
        v.begruendung += " Mit Band zur Unterstützung: so stark wählen, dass du die Zeit mit 3 bis 5 Sekunden Reserve hältst. Nach jedem Satz schlägt TrainMe ein stärkeres oder schwächeres Band vor."
      } else if (l && l.sekunden < pu.wdh_von) {
        v.last = Math.min(mitte, Math.max(3, l.sekunden + 2))
        if (v.last < mitte) v.unter_plan = true
        v.begruendung = "Letztes Mal (" + l.datum.split("-").reverse().join(".") + ") höchstens " + l.sekunden + " s, der Plan sieht " + (pu.wdh_text || spanne(pu) + " s") + " vor: heute " + v.last + " s je Satz, sauber gehalten."
        if (l.sekunden <= 2)
          v.begruendung += (idVon(pu).startsWith("front_lever") ? " Hält die Stufe noch gar nicht, mach sie leichter: Knie enger an die Brust oder ein Band um die Stange unter die Hüfte." : " Hält es noch gar nicht, mach es leichter, etwa mit den Füßen leicht auf einer Kiste.") + " Mehrere kurze saubere Versuche zählen mehr als ein wackeliger."
      } else v.begruendung += " Nah am Maximum, aber nicht bis zum Abbruch: etwa 3 bis 5 Sekunden im Tank lassen und unter „noch s“ eintragen."
    }
    return v
  }
  if (u.belastung !== "gewicht" && pu.max_wdh) {
    v.modell = "doppelt"
    const m = maxWiederholungen(daten, pu.basis || idVon(pu), datum)
    const anteil = pu.wdh_text || "ein Teil deiner Maximalzahl"
    if (m) {
      const z = wdhAusMaximum(m.wdh, pu.max_wdh)
      v.wdh_von = z.von
      v.wdh_bis = z.bis
      v.begruendung = "Im letzten Test " + m.wdh + " sauber (" + m.datum.split("-").reverse().join(".") + "): " + anteil + " sind " + (z.von === z.bis ? z.von : z.von + " bis " + z.bis) + " je Satz, " + rir + " im Tank."
      if (m.wdh <= 3) v.begruendung += " Bei so wenigen gilt: lieber 1 saubere als 2 mit Schwung; nach dem letzten Satz 1 bis 2 Negative (oben starten, in 3 bis 5 Sekunden ablassen)."
    } else {
      v.wdh_von = 1
      v.wdh_bis = 3
      v.begruendung = "Noch kein Test in den letzten sechs Wochen: je Satz etwa die Hälfte von dem, was du sauber schaffst, " + rir + " im Tank. Trag ein, was du geschafft hast."
    }
    return v
  }
  if (u.belastung !== "gewicht") {
    v.modell = "doppelt"
    v.begruendung = "Vorgabe aus deinem Plan, Ziel " + (pu.wdh_text || spanne(pu)) + " Wiederholungen mit " + rir + " im Tank."
    return v
  }
  if (pu.prozent) {
    v.modell = "prozent"
    // Im anderen Stand ist man anders stark: dann zählt das eigene Maximum, sobald es eins gibt (eingetragen oder
    // aus den eigenen Sätzen), und erst ohne eigenes das der Grundübung
    const eigenes = EIGENES_MAXIMUM.has(idVon(pu)) ? maximum(daten, idVon(pu), datum) : null
    const basis = eigenes ? idVon(pu) : pu.basis || idVon(pu)
    // Jahresplan: Das Maximum gilt das ganze Quartal, neu berechnet wird nur am Quartalsende (ganzjahresplan.ts)
    const mw = daten.eigenerPlan?.quelle === "jahresplan" ? daten.maxwerte?.[basis] : undefined
    const fest = mw && mw.kg > 0 ? { kg: mw.kg, datum: mw.datum, quelle: "max" as const } : null
    const max = eigenes || fest || maximum(daten, basis, datum)
    const [lo, hi] = pu.prozent
    const anteil = (lo + hi) / 2
    const pzt = (x: number) => String(Math.round(x * 1000) / 10).replace(".", ",")
    const pz = lo === hi ? pzt(lo) + " %" : pzt(lo) + " bis " + pzt(hi) + " %"
    if (max) {
      v.last = runde(max.kg * anteil, lasten)
      v.begruendung = pz + " von " + kg(max.kg) + " kg (" + (max.quelle === "max" ? "dein Maximum vom " + max.datum.split("-").reverse().join(".") : "geschätzt aus deinen letzten Einheiten") + (basis !== idVon(pu) ? ", " + (planUebung(basis)?.name || basis) : "") + ")."
      if (!eigenes && EIGENES_MAXIMUM.has(idVon(pu))) v.begruendung += " Für diese Variante gibt es noch keinen eigenen Wert. Ab dem ersten Mal rechnet TrainMe mit deinen eigenen Sätzen, weil man sie anders stark hebt."
    } else v.begruendung = pz + " von deinem Maximum. Unter Profil, „Kraft und Beweglichkeit neu messen“ kannst du es eintragen, dann rechnet TrainMe das Gewicht aus."
    if (amrap) v.begruendung += " AMRAP: so viele saubere Wiederholungen wie möglich, " + rir + " im Tank lassen; erwartet " + (amrap.von === amrap.bis ? "etwa " + amrap.von : "etwa " + amrap.von + " bis " + amrap.bis) + ". Trag ein, was du geschafft hast."
    return v
  }
  const verlauf = daten.protokoll.filter((p) => p.uebung === u.id && p.datum < datum).sort((a, b) => (a.datum < b.datum ? -1 : 1))
  const letzte = verlauf[verlauf.length - 1]
  const saetze = letzte ? letzte.saetze.filter((s) => s.last && s.wdh > 0) : []
  // Band: die Last ist eine Stufe (Farbe), keine kg. Ein Maximum daraus wäre Unsinn: gleiches Band wie zuletzt
  if (saetze.length && nurBand(u, lasten)) {
    v.last = Math.max(...saetze.map((s) => s.last as number))
    v.begruendung = "Gleiches Band wie beim letzten Mal. Schaffst du mehr als " + pu.wdh_bis + " Wiederholungen mit " + rir + " im Tank, nimm das nächststärkere."
    return v
  }
  if (saetze.length) {
    // belastbares Maximum (Ausreißer zählen nicht) und höchstens 7,5 % über dem zuletzt geschafften Gewicht
    const max = belastbaresE1rm(saetze)
    const grenze = steigerungsGrenze(saetze, pu.wdh_von)
    const roh = max / (1 + (mitte + rir) / 30)
    const ziel = grenze !== null ? Math.min(roh, grenze) : roh
    v.last = runde(ziel, lasten)
    const gedeckelt = grenze !== null && grenze < roh
    v.begruendung = "Geschätztes Maximum aus dem letzten Mal etwa " + kg(Math.round(max)) + " kg: für " + mitte + " Wiederholungen mit " + rir + " im Tank etwa " + kg(v.last) + " kg" + (gedeckelt ? " (höchstens 7,5 % mehr als zuletzt geschafft)" : "") + "."
    return v
  }
  const max = maximum(daten, u.id, datum)
  if (max) {
    v.last = runde(max.kg / (1 + (mitte + rir) / 30), lasten)
    v.begruendung = "Aus deinem Maximum (" + kg(max.kg) + " kg): etwa " + mitte + " Wiederholungen mit " + rir + " im Tank."
    return v
  }
  v.begruendung = "Erstes Mal: Gewicht so wählen, dass nach " + mitte + " Wiederholungen noch " + rir + " im Tank sind."
  return v
}

/** Geht die Übung mit den Geräten am Ort? Draußen und ein Stuhl gehen immer (wie mitAlltag in plan.ts). */
/** Geht die Übung mit ihrem ersten, namensgebenden Gerät? */
const hauptgeraetDa = (u: Uebung, ort: Ort) => !!u.geraete[0] && passendeGruppe({ ...u, geraete: [u.geraete[0]] }, [...ort.geraete, ...(["draussen", "stuhl"] as Geraet[])]) !== null
const KABEL: Geraet[] = ["kabelzug", "kabelturm", "kabelzug_oben_unten"]

/**
 * Ersatz für eine Kabelübung im Plan, die am Ort nicht geht (z. B. Kabel-Flys auf Brusthöhe ohne verstellbaren Kabelzug,
 * Wunsch vom 25.12.2026): dasselbe Bewegungsmuster mit möglichst vielen gleichen Hauptmuskeln und ähnlicher Belastungsart. Die
 * Raumhöhe zählt hier nicht, die berücksichtigt der Plan selbst.
 */
export function ersatzAmOrt(u: Uebung, ort: Ort | undefined, profil: Pick<Profil, "ausgeschlossen">, gemacht: Pick<Protokoll, "uebung">[] = []): Uebung | null {
  if (!ort || !ort.geraete.length) return null
  // Eine Kabelübung, die nur mit ihrem Ausweichgerät ginge (z. B. Kabel-Flys mit Band), heißt nach dem Kabel: dann lieber
  // eine Übung, die mit ihrem eigentlichen Gerät geht
  // Nur Kabelübungen: Andere Planübungen bleiben, wie der Plan sie vorgibt (getauscht wird dann im Training)
  const kabel = (u.geraete[0] || []).some((g) => KABEL.indexOf(g) >= 0)
  if (!kabel || hauptgeraetDa(u, ort)) return null
  const punkte = (x: Uebung) => x.muskeln.filter((m) => u.muskeln.indexOf(m) >= 0).length * 2 + (x.sekundaer || []).filter((m) => (u.sekundaer || []).indexOf(m) >= 0).length * 0.5 + (x.belastung === u.belastung ? 1 : 0) - Math.abs(x.stufe - u.stufe) * 0.5 + (bekannt.has(x.id) ? 1.5 : 0)
  // Schon gemachte Übungen zuerst: Dafür gibt es Gewichte aus dem Verlauf, und man kennt sie
  const bekannt = new Set(gemacht.map((p) => p.uebung))
  const kandidaten = UEBUNGEN.filter((x) => x.muster === u.muster && x.id !== u.id && x.art === u.art && profil.ausgeschlossen.indexOf(x.id) < 0 && hauptgeraetDa(x, ort))
  if (!kandidaten.length) return null
  return kandidaten.reduce((a, b) => (punkte(b) > punkte(a) ? b : a))
}

/** Braucht die Übung in jeder Ausführung dieses Gerät? */
const brauchtImmer = (u: Uebung, g: Geraet) => u.geraete.length > 0 && u.geraete.every((x) => x.indexOf(g) >= 0)

/** Latzug statt Klimmzug, wenn die Stange im Supersatz belegt ist */
const LATZUG_STATT: Record<string, string> = { klimmzug_untergriff: "latzug_untergriff", klimmzug: "latzug", klimmzug_neutral: "latzug_neutral" }

/**
 * Supersatz aus einer Übung am Rack (z. B. Frontkniebeuge) und einer an der Klimmzugstange geht nicht, wenn die Stange am
 * Rack hängt, wie in den meisten Kellern (Wunsch des Inhabers, 31.12.2026). Dann kommt im Supersatz der passende Latzug
 * statt des Klimmzugs, wenn es am Ort einen gibt (Vorschlag des Inhabers), sonst beide nacheinander mit ihrer Pause.
 * Belege: Supersätze bringen auf Dauer ähnlich viel Kraft und Muskel wie normale Sätze und sparen nur Zeit (Zhang et al.
 * 2025, Meta-Analyse, mäßige Evidenz). Latzug und Klimmzug fordern den Latissimus ähnlich, aber nicht gleich (Doma et al.
 * 2013, Vergleich der Muskelaktivität, schwache Evidenz); Klimmzüge bleiben an den anderen Tagen im Plan. 6 bis 10
 * Wiederholungen beim Latzug sind eigene Ableitung.
 * Gibt je Stelle die Latzug-Übung zurück und die Gruppen, die getrennt werden.
 */
export function rackUndStange(pus: PlanUebung[], ort: Ort | undefined, profil: Pick<Profil, "ausgeschlossen">): { statt: Record<number, string>; trennen: Set<string> } {
  const statt: Record<number, string> = {}
  const trennen = new Set<string>()
  for (const g of Array.from(new Set(pus.map((p) => p.gruppe).filter((x): x is string => !!x)))) {
    const idx = pus.map((p, i) => (p.gruppe === g ? i : -1)).filter((i) => i >= 0)
    const u = (i: number) => planUebung(idVon(pus[i]))
    if (!idx.some((i) => { const x = u(i); return !!x && brauchtImmer(x, "rack") })) continue
    const stange = idx.find((i) => { const x = u(i); return !!x && brauchtImmer(x, "klimmzugstange") })
    if (stange === undefined) continue
    const alt = LATZUG_STATT[idVon(pus[stange])]
    const lz = alt ? uebung(alt) : undefined
    if (lz && ort && hauptgeraetDa(lz, ort) && profil.ausgeschlossen.indexOf(lz.id) < 0) statt[stange] = lz.id
    else trennen.add(g)
  }
  return { statt, trennen }
}

/** Einheit für einen Plantag an einem Datum. lastenFuer: verfügbare Gewichte einer Übung am Ort. */
export function einheitAusPlan(profil: Profil, daten: Daten, tag: PlanTag, datum: string, ortIndex: number, lastenFuer: (u: Uebung) => number[]): Einheit {
  const eigens = daten.tagplan?.[String(tag.nr)]
  // Viele Hinweise zu einzelnen Übungen (z. B. Jahresplan): Sie stehen dann bei der Übung statt gesammelt über der Einheit
  const amPlatz = tag.uebungen.filter((pu) => pu.hinweis).length > 3
  // Hinweis je Übung: der aus dem Plan, bei einer Vorstufe ihr eigener
  const hinweisVon: (string | undefined)[] = tag.uebungen.map((pu) => pu.hinweis)
  const amRack = rackUndStange(tag.uebungen.map((pu) => mitErsatz(daten, pu)), profil.orte[ortIndex], profil)
  const plaetze: Platz[] = tag.uebungen.map((pu0, i) => {
    let pu = mitErsatz(daten, pu0)
    const lz = amRack.statt[i]
    if (lz && !eigens?.tausch?.[String(i)]) {
      const { prozent: _p, basis: _b, max_wdh: _m, wdh_text: _t, ...rest } = pu
      pu = { ...rest, id: lz, name: uebung(lz)!.name, wdh_von: 6, wdh_bis: 10, rir: Math.max(2, pu.rir ?? 2) }
      hinweisVon[i] = "Statt " + pu0.name + ", weil die Klimmzugstange am Rack hängt und dort die andere Übung des Supersatzes steht. Gewicht so wählen, dass " + pu.rir + " im Tank bleiben."
    }
    // Nur für diesen Tag getauscht (Tag vorab angesehen und angepasst): geht vor dem dauerhaften Ersatz
    const tausch = eigens?.tausch?.[String(i)]
    if (tausch && uebung(tausch)) {
      const { prozent: _p, basis: _b, ...rest } = pu0
      pu = { ...rest, id: tausch, name: uebung(tausch)!.name }
    } else {
      // Hält man die Stufe noch gar nicht (z. B. Tuck Front Lever 0 s), kommt eine Vorstufe (vorstufe.ts). Wer die Vorstufe
      // dauerhaft getauscht oder ausgeschlossen hat (z. B. im Chat), bekommt seinen Ersatz oder die Planübung.
      const id = idVon(pu)
      const stufe = mitVorstufe(daten.protokoll, id, datum)
      const heute = stufe !== id ? vorstufeHeute(daten.protokoll, id, datum) : null
      if (heute && uebung(stufe)) {
        const neu = mitErsatz(daten, { ...pu, id: stufe, name: uebung(stufe)!.name })
        if (idVon(neu) !== stufe) pu = neu
        else if (profil.ausgeschlossen.indexOf(stufe) < 0) {
          const { prozent: _p, basis: _b, max_wdh: _m, zeit: _z, wdh_text: _t, ...rest } = pu
          pu = {
            ...rest,
            id: stufe,
            name: uebung(stufe)!.name,
            saetze: heute.saetze,
            wdh_von: heute.wdh_von,
            wdh_bis: heute.wdh_bis,
            rir: heute.rir,
          }
          hinweisVon[i] = "Statt " + pu0.name + ", solange die Haltung noch nicht hält: jede Wiederholung in " + heute.tempo + " Sekunden absenken. Schaffst du in allen Sätzen 5, geht es beim nächsten Mal langsamer."
        }
      }
    }
    // Aus dem Wochenrückblick übernommen: mehr Sätze (höchstens sechs je Übung) oder nach dem Erholungs-Check weniger
    // (mindestens einer). Nicht bei Vorgaben in Prozent vom Maximum oder auf Zeit: die legt der Plan fest.
    const mehr = pu.prozent || pu.zeit ? 0 : (daten.satzplus?.[idVon(pu)]?.n ?? 0)
    if (mehr > 0) pu = { ...pu, saetze: Math.min(6, pu.saetze + mehr) }
    else if (mehr < 0) pu = { ...pu, saetze: Math.max(1, pu.saetze + mehr) }
    // Satzzahl nur für diesen Tag geändert: gilt so, wie sie eingestellt wurde
    const eigeneSaetze = eigens?.saetze?.[String(i)]
    if (typeof eigeneSaetze === "number" && eigeneSaetze >= 1) pu = { ...pu, saetze: Math.min(10, Math.round(eigeneSaetze)) }
    // Geht die Übung mit den Geräten am Ort nicht, kommt ein passender Ersatz; Prozentangaben gelten dann nicht mehr
    const geplant = planUebung(idVon(pu))
    const statt = geplant && !tausch ? ersatzAmOrt(geplant, profil.orte[ortIndex], profil, daten.protokoll) : null
    if (statt) {
      const { prozent: _p, basis: _b, max_wdh: _m, ...rest } = pu
      pu = { ...rest, id: statt.id, name: statt.name }
    }
    const roh = planUebung(idVon(pu)) as Uebung
    // Freie Übung auf Zeit (z. B. Tuck Front Lever): in Sekunden erfassen, nicht mit Gewicht und Wiederholungen
    const u: Uebung = pu.zeit && roh.id.startsWith(FREI) ? { ...roh, belastung: "zeit" } : roh
    const rolle = rolleVon(pu, i)
    const vorgabe = planVorgabe(daten, pu, u, u.id.startsWith(FREI) ? [] : lastenFuer(u), datum, rolle)
    if (amPlatz && hinweisVon[i]) vorgabe.begruendung = (vorgabe.begruendung + " " + hinweisVon[i]).trim()
    if (statt && geplant) vorgabe.begruendung = (geplant.name + " geht mit den Geräten an deinem Ort nicht, deshalb " + statt.name + ". " + vorgabe.begruendung).trim()
    // Klimmzüge nach Maximalzahl: Steht ein Test da, zeigt die Vorgabe die ausgerechneten Wiederholungen statt Prozent
    const gerechnet = !!pu.max_wdh && !pu.zeit && maxWiederholungen(daten, pu.basis || idVon(pu), datum) !== null
    const p: Platz = { rolle, muster: u.muster, uebung: u, vorgabe, warum: [], plantext: planText(gerechnet ? { ...pu, wdh_text: undefined, wdh_von: vorgabe.wdh_von, wdh_bis: vorgabe.wdh_bis } : pu) }
    if (pu.gruppe) p.gruppe = pu.gruppe
    return p
  })
  const hinweise: string[] = []
  for (const g of Array.from(amRack.trennen)) {
    const teil = plaetze.filter((p) => p.gruppe === g)
    for (const p of teil) {
      delete p.gruppe
      // Nacheinander: Die Zugübung mit Reserve braucht keine zwei Minuten (eigene Festlegung, spart die Zeit des Supersatzes zum Teil)
      if (brauchtImmer(p.uebung, "klimmzugstange")) p.vorgabe = { ...p.vorgabe, pause_s: Math.min(p.vorgabe.pause_s, 90) }
    }
    hinweise.push(teil.map((p) => p.uebung.name).join(" und ") + " nacheinander statt im Supersatz: Die Klimmzugstange hängt am Rack. Erst alle Sätze der ersten Übung, dann die der zweiten.")
  }
  if (tag.abschnitt || tag.woche) hinweise.push([daten.eigenerPlan?.name, tag.abschnitt, tag.woche ? "Woche " + tag.woche : ""].filter(Boolean).join(" · "))
  if (tag.hinweis) hinweise.push(tag.hinweis)
  if (!amPlatz) tag.uebungen.forEach((pu, i) => void (hinweisVon[i] && hinweise.push((hinweisVon[i] === pu.hinweis ? pu.name : plaetze[i].uebung.name) + ": " + hinweisVon[i])))
  const mehr = Array.from(new Set(plaetze.filter((p, i) => (daten.satzplus?.[p.uebung.id]?.n ?? 0) > 0 && !tag.uebungen[i].prozent && !tag.uebungen[i].zeit).map((p) => p.uebung.name + " (+" + daten.satzplus![p.uebung.id].n + ")")))
  if (mehr.length) hinweise.push("Mehr Sätze als im Plan bei " + mehr.join(", ") + " (aus deinem Wochenrückblick übernommen).")
  const weniger = Array.from(new Set(plaetze.filter((p, i) => (daten.satzplus?.[p.uebung.id]?.n ?? 0) < 0 && !tag.uebungen[i].prozent && !tag.uebungen[i].zeit).map((p) => p.uebung.name + " (" + daten.satzplus![p.uebung.id].n + ")")))
  if (weniger.length) hinweise.push("Weniger Sätze als im Plan bei " + weniger.join(", ") + " (Erholungs-Check aus deinem Wochenrückblick).")
  if (profil.beschwerden.length) hinweise.push("Du hast Beschwerden eingetragen. Der eigene Plan wird dafür nicht angepasst: Übungen, die wehtun, tauschen oder auslassen.")
  const minuten = Math.round(8 + plaetze.reduce((s, p) => s + (p.vorgabe.saetze * (40 + (p.gruppe ? p.vorgabe.pause_s / 2 : p.vorgabe.pause_s))) / 60, 0))
  return { datum, titel: tag.titel, art: "kraft", ort: ortIndex, minuten, plaetze, hinweise, plan_nr: tag.nr }
}

/** Trainingstage der Woche (0 = Montag) laut Profil. */
function trainingsTage(profil: Profil): number[] {
  return profil.woche.map((t, i) => (t.art === "training" && t.quelle !== "trainme" ? i : -1)).filter((i) => i >= 0)
}

/**
 * Einheiten einer Woche aus dem eigenen Plan. Erledigte Plantage stehen an ihrem Datum; die offenen Tage kommen der
 * Reihe nach auf die verbleibenden Trainingstage ab heute (fortlaufend: Verpasstes geht nicht verloren, der nächste offene
 * Tag kommt am nächsten Trainingstag; an freien Tagen nur auf Wunsch vorgezogen).
 */
export function planWoche(profil: Profil, daten: Daten, montag: string, heute: string, plusTage: (d: string, n: number) => string, lastenFuer: (u: Uebung, ort: number) => number[], zusatz?: (p: Profil) => Einheit[]): Einheit[] {
  const plan = daten.eigenerPlan
  if (!plan) return []
  const ende = plusTage(montag, 7)
  const aus: Einheit[] = []
  // Erledigtes aus dieser Woche (auch Schon-Einheiten ohne Plantag, wieder aus ihrem Plantag gebaut)
  for (const e of daten.erledigt) {
    const schonOhneTag = !planEintrag(e) && e.schon?.nr !== undefined
    if ((!planEintrag(e) && !schonOhneTag) || e.datum < montag || e.datum >= ende || e.quelle === "uebersprungen") continue
    const tag = tagMitNr(plan, (planEintrag(e) ? e.plan_nr : e.schon!.nr) as number)
    if (!tag) continue
    const ort = profil.woche[(new Date(e.datum + "T12:00:00Z").getUTCDay() + 6) % 7]?.ort ?? 0
    const einheit = einheitAusPlan(profil, daten, tag, e.datum, ort, (u) => lastenFuer(u, ort))
    aus.push(e.schon ? schonEinheit(einheit, { ...e.schon, anteil: 1, faktor: 1, rirPlus: 0 }, (u) => lastenFuer(u, ort)) : einheit)
  }
  // Tage, an denen TrainMe zusätzlich plant (z. B. leichte Einheiten neben einem Physio-Plan). In der Reha erst nach
  // der Freigabe durch Arzt oder Physiotherapie.
  const zusatzTage = profil.woche.map((t, i) => (t.art === "training" && t.quelle === "trainme" ? i : -1)).filter((i) => i >= 0)
  if (zusatz && zusatzTage.length && (!profil.reha || profil.reha.freigabe)) {
    const nur: Profil = { ...profil, planart: "trainme", woche: profil.woche.map((t, i) => (zusatzTage.indexOf(i) >= 0 ? t : { art: "frei" as const })) }
    aus.push(...zusatz(nur))
  }
  if (heute >= ende) return aus.sort((a, b) => (a.datum < b.datum ? -1 : 1))
  const heuteErledigt = daten.erledigt.some((e) => (planEintrag(e) || !!e.schon) && e.datum === heute && e.quelle !== "uebersprungen")
  // offene Trainingstage einer Woche ab heute
  const termine = (mo: string): string[] => {
    const t = trainingsTage(profil)
      .map((i) => plusTage(mo, i))
      // Tage, an denen ein Baustein den Krafttag ersetzt, fallen weg: der Plan rückt nach hinten
      .filter((d) => d >= heute && !(d === heute && heuteErledigt) && !stattAm(profil, d))
    // An freien Tagen kommt keine Einheit: die nächste steht am nächsten Trainingstag und lässt sich vorziehen
    return t
  }
  // Alle offenen Trainingstage ab heute bis zum Ende dieser Woche, der Reihe nach: Spätere Wochen machen dort weiter,
  // wo die Wochen davor aufhören; nach dem letzten Plantag bleibt es leer
  const montagHeute = plusTage(heute, -((new Date(heute + "T12:00:00Z").getUTCDay() + 6) % 7))
  const alle: string[] = []
  for (let w = montagHeute; w <= montag; w = plusTage(w, 7)) alle.push(...termine(w))
  const offen = offenePlanTage(daten, alle.length + 2)
  // Krankheit (nur mit eingeschalteter Funktion): heute Pause oder leicht, danach Rückkehr-Stufen und höchstens eine
  // Brücke statt Testtag in der ersten Woche (siehe logik/krankheit.ts). Läuft die Krankheit noch, rechnet die Vorschau
  // so, als wäre sie morgen vorbei.
  const krank = aktiveKrankheit(daten, heute)
  const nach = krank ? null : nachKrankheit(daten, heute)
  const rest: Stufe[] = krank ? rueckkehrStufen(krank, heute) : nach ? [...nach.offen] : []
  const testAb = krank ? plusTage(heute, 8) : nach ? nach.testAb : null
  let brueckeFrei = krank ? true : nach ? nach.brueckeFrei : false
  let i = 0
  for (const datum of alle) {
    const tag = offen[i]
    if (!tag) break
    const ortRoh = profil.woche[(new Date(datum + "T12:00:00Z").getUTCDay() + 6) % 7]?.ort ?? 0
    const ort = Math.min(Math.max(0, ortRoh), Math.max(0, profil.orte.length - 1))
    const lasten = (u: Uebung) => lastenFuer(u, ortRoh)
    const basis = () => einheitAusPlan(profil, daten, tag, datum, ort, lasten)
    let e: Einheit | null
    if (krank && datum === heute) {
      // heute krank: bei reiner Erkältung eine leichte Einheit zur Wahl, sonst Pause; der Plantag bleibt
      e = krank.art === "hals" ? schonEinheit(basis(), LEICHT, lasten) : null
    } else if (testAb && datum < testAb && brueckeFrei && testTag(tag)) {
      // Testtag kurz nach der Krankheit: einmal Aufbau statt Test, der Test kommt danach
      const stufe = rest.shift()
      e = schonEinheit(basis(), { ...BRUECKE, stufe: stufe?.stufe ?? 1 }, lasten)
      brueckeFrei = false
    } else if (rest.length) {
      e = schonEinheit(basis(), rest.shift()!, lasten)
      i++
    } else {
      e = basis()
      i++
    }
    if (e && datum >= montag && datum < ende) aus.push(e)
  }
  return aus.sort((a, b) => (a.datum < b.datum ? -1 : 1))
}

/** Testtag: Titel mit „Test“ oder ein AMRAP mit Prozentvorgabe (wie tagMerkmal in planphasen) */
const testTag = (t: PlanTag) => /\btest/i.test(t.titel) || t.uebungen.some((u) => !!u.prozent && !u.zeit && istAmrap(u))

/** Einen Plantag bewusst auslassen (zählt nicht als Training, der Plan geht mit dem nächsten Tag weiter). */
export function ueberspringen(daten: Daten, tag: PlanTag, datum: string): void {
  daten.erledigt.push({ datum, titel: tag.titel, minuten: 0, saetze: 0, xp: 0, rekorde: [], art: "kraft", plan_nr: tag.nr, quelle: "uebersprungen" })
}

/** Protokolle einer Übung, für Gewichtsvorschläge im Training. */
export function planVerlauf(daten: Daten, id: string, vor: string): Protokoll[] {
  return daten.protokoll.filter((p) => p.uebung === id && p.datum < vor)
}

/**
 * Plan aus Text, zum Beispiel vom Zettel der Physiotherapie:
 *   Tag 1: Hüfte
 *   Brücke 3 x 12
 *   Seitlage Bein abspreizen 3 x 10 je Seite
 *   Wandsitzen 3 x 30 s
 * Zeilen mit „Tag …“ oder „#“ beginnen einen Tag; „A1:“ und „A2:“ bilden einen Supersatz; „75 %“ und „2 im Tank“
 * (oder „RIR 2“, „@8“) gelten als Vorgabe. Ohne Tageszeile wird alles ein Tag.
 */
export function planAusText(text: string, name: string, zuordnen: (n: string) => string | undefined): EigenerPlan {
  const tage: PlanTag[] = []
  let tag: PlanTag | null = null
  for (const roh of text.split(/\r?\n/)) {
    const zeile = roh.trim()
    if (!zeile) continue
    const kopf = /^(?:#+\s*|tag\s*\d*\s*[:.)-]?\s*)(.*)$/i.exec(zeile)
    if (kopf && /^(#|tag\b)/i.test(zeile)) {
      tag = { nr: tage.length + 1, titel: kopf[1].trim() || "Tag " + (tage.length + 1), uebungen: [] }
      tage.push(tag)
      continue
    }
    if (!tag) {
      tag = { nr: 1, titel: name || "Plan", uebungen: [] }
      tage.push(tag)
    }
    tag.uebungen.push(uebungAusZeile(zeile, zuordnen))
  }
  return { name: name || "Eigener Plan", tage: tage.filter((t) => t.uebungen.length), start: new Date().toISOString().slice(0, 10) }
}


function uebungAusZeile(zeile: string, zuordnen: (n: string) => string | undefined): PlanUebung {
  let rest = zeile
  const gruppe = /^([A-Z])\d+\s*[:.)]\s*/.exec(rest)
  if (gruppe) rest = rest.slice(gruppe[0].length)
  const m = /^(.*?)\s+(\d+)\s*[x×]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(s|sek\.?|sekunden|min\.?|minuten)?(?=[\s,;]|$)(.*)$/i.exec(rest)
  const name = (m ? m[1] : rest).replace(/[,;:]\s*$/, "").trim()
  const pu: PlanUebung = m ? { name, saetze: +m[2], wdh_von: +m[3], wdh_bis: m[4] ? +m[4] : +m[3] } : { name, saetze: 2, wdh_von: 10, wdh_bis: 10, wdh_text: "nach Vorgabe" }
  if (m && m[5]) {
    pu.zeit = true
    if (/^min/i.test(m[5])) {
      pu.wdh_von *= 60
      pu.wdh_bis *= 60
    }
  }
  const zusatz = (m ? m[6] : "").trim()
  const pz = /(\d+(?:[.,]\d+)?)\s*(?:[-–]\s*(\d+(?:[.,]\d+)?))?\s*%/.exec(zusatz)
  if (pz) pu.prozent = [parseFloat(pz[1].replace(",", ".")) / 100, parseFloat((pz[2] || pz[1]).replace(",", ".")) / 100]
  const rir = /(\d+)\s*im\s*tank|rir\s*(\d+)/i.exec(zusatz)
  const rpe = /@\s*(\d+(?:[.,]5)?)/.exec(zusatz)
  if (rir) pu.rir = +(rir[1] || rir[2])
  else if (rpe) pu.rir = Math.max(0, 10 - parseFloat(rpe[1].replace(",", ".")))
  const hinweis = zusatz.replace(pz?.[0] || "", "").replace(rir?.[0] || "", "").replace(rpe?.[0] || "", "").replace(/^[\s,;·-]+|[\s,;·-]+$/g, "")
  if (hinweis) pu.hinweis = hinweis
  if (gruppe) pu.gruppe = gruppe[1]
  const id = zuordnen(name)
  if (id) pu.id = id
  return pu
}

/** Plan als Text zum Bearbeiten (Gegenstück zu planAusText). */
export function planZuText(plan: EigenerPlan): string {
  const zahl = (x: number) => String(Math.round(x * 1000) / 10).replace(".", ",")
  return [...plan.tage]
    .sort((a, b) => a.nr - b.nr)
    .map((t) => {
      const gruppen: Record<string, number> = {}
      const zeilen = t.uebungen.map((u) => {
        const g = u.gruppe ? u.gruppe + (gruppen[u.gruppe] = (gruppen[u.gruppe] || 0) + 1) + ": " : ""
        const wdh = u.zeit ? (u.wdh_von === u.wdh_bis ? u.wdh_von : u.wdh_von + "-" + u.wdh_bis) + " s" : u.wdh_von === u.wdh_bis ? String(u.wdh_von) : u.wdh_von + "-" + u.wdh_bis
        const extra = [u.prozent ? (u.prozent[0] === u.prozent[1] ? zahl(u.prozent[0]) : zahl(u.prozent[0]) + "-" + zahl(u.prozent[1])) + " %" : "", u.rir !== undefined ? u.rir + " im Tank" : "", u.hinweis || ""].filter(Boolean).join(", ")
        return g + u.name + " " + u.saetze + " x " + wdh + (extra ? " " + extra : "")
      })
      return ["Tag " + t.nr + ": " + t.titel, ...zeilen].join("\n")
    })
    .join("\n\n")
}

/** Anpassung an einem Plantag merken (Übung tauschen oder Satzzahl ändern), ohne den Plan selbst zu verändern. */
export function tagAnpassen(d: Daten, nr: number, a: { stelle: number; tausch?: string; saetze?: number }): void {
  const alle = { ...(d.tagplan || {}) }
  const t = { ...(alle[String(nr)] || {}) }
  if (a.tausch) {
    t.tausch = { ...(t.tausch || {}), [String(a.stelle)]: a.tausch }
    // neue Übung, neue Satzzahl: die alte Einstellung gehört zur alten Übung
    if (t.saetze) {
      const { [String(a.stelle)]: _weg, ...rest } = t.saetze
      t.saetze = rest
    }
  }
  if (typeof a.saetze === "number") t.saetze = { ...(t.saetze || {}), [String(a.stelle)]: a.saetze }
  alle[String(nr)] = t
  d.tagplan = alle
}

/** Anpassungen eines Plantags zurücknehmen: Der Tag ist wieder so, wie der Plan ihn vorgibt. */
export function tagZuruecksetzen(d: Daten, nr: number): void {
  if (!d.tagplan?.[String(nr)]) return
  const { [String(nr)]: _weg, ...rest } = d.tagplan
  d.tagplan = rest
}

/** Hat dieser Plantag eigene Anpassungen? */
export const tagAngepasst = (d: Pick<Daten, "tagplan">, nr: number | undefined) => {
  const t = nr === undefined ? undefined : d.tagplan?.[String(nr)]
  return !!t && (Object.keys(t.tausch || {}).length > 0 || Object.keys(t.saetze || {}).length > 0)
}

/**
 * Abschnitte des eigenen Plans in ihrer Reihenfolge (z. B. „Powerbuilding 2.0“, „Powerbuilding 3.0“ aus dem Kraftbuch):
 * wie viele Tage und wie viele davon noch offen sind.
 */
export function planAbschnitte(daten: Daten): { name: string; tage: number; offen: number }[] {
  const plan = daten.eigenerPlan
  if (!plan) return []
  const ab = letzterPlanTag(daten)
  const aus: { name: string; tage: number; offen: number }[] = []
  for (const t of [...plan.tage].sort((a, b) => a.nr - b.nr)) {
    const name = t.abschnitt || ""
    let a = aus.find((x) => x.name === name)
    if (!a) aus.push((a = { name, tage: 0, offen: 0 }))
    a.tage++
    if (plan.wiederholen || t.nr > ab) a.offen++
  }
  return aus
}

/** Offene Tage eines Abschnitts entfernen (Erledigtes bleibt). Ergebnis: so viele Tage fielen weg. */
export function abschnittEntfernen(d: Daten, name: string): number {
  const plan = d.eigenerPlan
  if (!plan) return 0
  const ab = letzterPlanTag(d)
  const vorher = plan.tage.length
  d.eigenerPlan = { ...plan, tage: plan.tage.filter((t) => !((t.abschnitt || "") === name && t.nr > ab)) }
  return vorher - d.eigenerPlan.tage.length
}

export const TESTWOCHE = "Testwoche"

/**
 * Testwoche ans Ende des Plans (Wunsch von Alex, 30.11.2026, vor dem Jahresplan): Kniebeuge, Bankdrücken und Kreuzheben,
 * je ein Satz mit 90 % vom Maximum so oft wie möglich (wie die Tests in Powerbuilding 3.0). Daraus schätzt TrainMe das
 * neue Maximum; echte Einzelversuche braucht es dafür nicht. Je Tag ein Test, damit jeder frisch ist.
 */
export function testwocheAnhaengen(d: Daten): void {
  const plan = d.eigenerPlan
  if (!plan) return
  const n = plan.tage.reduce((m, t) => Math.max(m, t.nr), 0)
  const test = (nr: number, titel: string, id: string, name: string): PlanTag => ({
    nr,
    titel,
    abschnitt: TESTWOCHE,
    uebungen: [{ id, name, saetze: 1, wdh_von: 1, wdh_bis: 12, wdh_text: "AMRAP", prozent: [0.9, 0.9], rir: 1, aufwaermsaetze: "5", hinweis: "Nach gründlichem Aufwärmen ein Satz mit 90 % so oft wie sauber möglich, eine Wiederholung im Tank. Aus Gewicht und Wiederholungen schätzt TrainMe dein neues Maximum." }],
  })
  d.eigenerPlan = {
    ...plan,
    tage: [...plan.tage, test(n + 1, "TEST Kniebeuge", "kniebeuge_lh", "Kniebeuge"), test(n + 2, "TEST Bankdrücken", "bankdruecken_lh", "Bankdrücken"), test(n + 3, "TEST Kreuzheben", "kreuzheben_lh", "Kreuzheben")],
  }
}
