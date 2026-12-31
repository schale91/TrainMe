// Änderungen, die Claude im Chat an der laufenden Einheit vorschlägt, sofort umsetzen (Wunsch vom 15.12.2026).
// Die Datenbank prüft nur Art und Grenzen; hier wird geprüft, ob Stelle und Übung wirklich passen, und umgesetzt, ohne
// je einen abgehakten Satz zu verlieren. Rein und ohne Oberfläche, damit es sich testen lässt; die Hilfen (Platz mit
// neuer Übung, Startsätze, RIR-Ziele) kommen aus dem Training.

import { rirNeuZielen } from "./rirverlauf"
import type { Platz, Satz, Uebung, Vorgabe } from "./typen"

export interface ChatAenderung {
  art: "tauschen" | "vorgabe" | "weglassen" | "hinzufuegen"
  /** Nummer der Übung in der Liste „Übungen heute“, ab 1 */
  stelle: number | null
  uebung: string | null
  saetze: number | null
  wdh_von: number | null
  wdh_bis: number | null
  sekunden: number | null
  rir: number | null
  /** tauschen: auch in den folgenden Einheiten (die Übung geht für ihn generell nicht, z. B. Material oder zu schwer) */
  dauerhaft?: boolean | null
}

type Eingabe = Satz & { fertig: boolean }

export interface Hilfen<S extends Eingabe> {
  /** Übung zu einer ID, wenn sie heute an diesem Ort erlaubt ist; sonst null */
  uebungFuer: (id: string) => Uebung | null
  /** Platz mit neuer Übung (wie beim Tauschen) */
  platzMit: (alt: Platz, u: Uebung) => Platz
  /** Vorbelegte Sätze für einen Platz */
  start: (p: Platz) => S[]
  /** RIR-Ziele je Satz */
  rirZiele: (u: Uebung, v: Vorgabe, saetze: number) => number[]
}

export interface Ergebnis<S> {
  plaetze: Platz[]
  saetze: S[][]
  /** Was geändert wurde, je Änderung ein kurzer Satz */
  texte: string[]
  /** Was nicht ging und warum */
  abgelehnt: string[]
  /** Dauerhaft getauscht: von welcher Übung zu welcher (die App merkt sich das wie „Immer tauschen“) */
  dauerhaft: { von: string; nach: string }[]
}

const BELASTUNG: Record<Uebung["belastung"], string> = { gewicht: "mit Gewicht", wiederholungen: "Wiederholungen", zeit: "Halten in Sekunden", distanz: "Strecke in Metern" }

const spanne = (v: Pick<Vorgabe, "wdh_von" | "wdh_bis">) => (v.wdh_von === v.wdh_bis ? String(v.wdh_von) : v.wdh_von + " bis " + v.wdh_bis)

/** Vorgabe kurz: „5 × 8 s“, „3 × 3, RIR 2“ */
export function kurzVorgabe(p: Platz, saetze = p.vorgabe.saetze): string {
  const v = p.vorgabe
  if (p.uebung.belastung === "zeit") return saetze + " × " + (v.last || 30) + " s"
  if (p.uebung.belastung === "distanz") return saetze + " × " + (v.last || 0) + " m"
  return saetze + " × " + spanne(v) + ", RIR " + v.rir
}

/** Übungen des Tages für den Chat, eine Zeile je Übung mit Nummer, ID, Name, Belastungsart, Vorgabe und Stand. */
export function uebungsListe(plaetze: Platz[], saetze: Eingabe[][]): string {
  return plaetze
    .map((p, i) => {
      const ss = saetze[i] || []
      const fertig = ss.filter((s) => s.fertig).length
      return i + 1 + ". " + p.uebung.id + ": " + p.uebung.name + " (" + BELASTUNG[p.uebung.belastung] + "), " + kurzVorgabe(p, ss.length) + ", " + fertig + " von " + ss.length + " Sätzen fertig"
    })
    .join("\n")
}

/** Mögliche Ersatzübungen je Stelle (gleiches Bewegungsmuster, an diesem Ort erlaubt), höchstens max je Stelle. */
export function auswahlListe(plaetze: Platz[], ersatz: (i: number) => Uebung[], max = 8): string {
  return plaetze
    .map((p, i) => {
      const liste = ersatz(i).slice(0, max)
      return liste.length ? "Statt " + (i + 1) + ". " + p.uebung.name + ": " + liste.map((u) => u.id + " (" + u.name + ")").join(", ") : ""
    })
    .filter(Boolean)
    .join("\n")
}

const offen = <S extends Eingabe>(ss: S[]) => ss.filter((s) => !s.fertig).length
const neuerSatz = <S extends Eingabe>(vorlage: S): S => ({ ...vorlage, fertig: false, um: undefined, unplausibel: undefined, drops: undefined })

/**
 * Vorgabe eines Platzes ändern (Sätze, Wiederholungen, Sekunden, RIR). Abgehakte Sätze bleiben, die Satzzahl fällt nie
 * unter die abgehakten; offene Sätze, die noch den alten Vorgabewerten entsprechen, ziehen mit.
 */
function vorgabeSetzen<S extends Eingabe>(p: Platz, ss: S[], a: ChatAenderung, h: Hilfen<S>): { p: Platz; ss: S[] } {
  const alt = p.vorgabe
  const zeit = p.uebung.belastung === "zeit"
  const von = a.wdh_von !== null && !zeit ? Math.max(1, Math.min(40, a.wdh_von)) : alt.wdh_von
  const bis = a.wdh_bis !== null && !zeit ? Math.max(von, Math.min(40, a.wdh_bis)) : Math.max(von, alt.wdh_bis)
  const fertig = ss.length - offen(ss)
  const anzahl = a.saetze !== null ? Math.max(fertig, Math.min(10, a.saetze)) : ss.length
  const vorgabe: Vorgabe = {
    ...alt,
    saetze: anzahl,
    wdh_von: von,
    wdh_bis: bis,
    ...(a.rir !== null ? { rir: Math.max(0, Math.min(4, a.rir)), rir_fest: true } : {}),
    ...(zeit && a.sekunden !== null ? { last: Math.max(1, Math.min(600, a.sekunden)) } : {}),
  }
  // Satzzahl: offene Sätze hinten anhängen oder hinten streichen
  let neu = [...ss]
  while (neu.length < anzahl) neu.push(neuerSatz(neu[neu.length - 1] ?? h.start({ ...p, vorgabe })[0]))
  while (neu.length > anzahl) {
    const k = neu.map((s) => s.fertig).lastIndexOf(false)
    if (k < 0) break
    neu = neu.filter((_, x) => x !== k)
  }
  const mitteAlt = Math.round((alt.wdh_von + alt.wdh_bis) / 2)
  const mitteNeu = Math.round((von + bis) / 2)
  neu = rirNeuZielen(neu, h.rirZiele(p.uebung, alt, ss.length), h.rirZiele(p.uebung, vorgabe, neu.length)).map((s) => {
    if (s.fertig) return s
    if (zeit) return a.sekunden !== null && vorgabe.last ? { ...s, sekunden: vorgabe.last } : s
    return !zeit && s.wdh === mitteAlt ? { ...s, wdh: mitteNeu } : s
  })
  // Der Wortlaut aus dem Plan stimmt nach einer Änderung nicht mehr
  return { p: { ...p, vorgabe, plantext: undefined }, ss: neu }
}

const hatVorgabe = (a: ChatAenderung) => a.saetze !== null || a.wdh_von !== null || a.wdh_bis !== null || a.sekunden !== null || a.rir !== null

/**
 * Änderungen umsetzen. Reihenfolge: Tauschen und Vorgaben, dann Hinzufügen, zuletzt Weglassen, damit sich die Nummern
 * nicht verschieben (weggelassene Übungen behalten ihren Platz, nur die offenen Sätze fallen weg).
 */
export function aenderungenAnwenden<S extends Eingabe>(plaetze: Platz[], saetze: S[][], liste: ChatAenderung[], h: Hilfen<S>): Ergebnis<S> {
  const P = [...plaetze]
  const SS = saetze.map((x) => [...x])
  const texte: string[] = []
  const abgelehnt: string[] = []
  const dauerhaft: { von: string; nach: string }[] = []
  const rang = { tauschen: 0, vorgabe: 0, hinzufuegen: 1, weglassen: 2 }
  const sortiert = [...liste].sort((a, b) => rang[a.art] - rang[b.art])
  const n = plaetze.length
  for (const a of sortiert) {
    const i = a.stelle !== null ? a.stelle - 1 : -1
    if (a.art !== "hinzufuegen" && (i < 0 || i >= n)) {
      abgelehnt.push("Übung Nummer " + a.stelle + " gibt es heute nicht.")
      continue
    }
    if (a.art === "vorgabe") {
      if (!hatVorgabe(a)) continue
      const r = vorgabeSetzen(P[i], SS[i], a, h)
      P[i] = r.p
      SS[i] = r.ss
      texte.push(P[i].uebung.name + ": jetzt " + kurzVorgabe(P[i], r.ss.length))
      continue
    }
    if (a.art === "weglassen") {
      const weg = offen(SS[i])
      if (!weg) continue
      SS[i] = SS[i].filter((s) => s.fertig)
      texte.push(P[i].uebung.name + ": " + (weg === 1 ? "1 offener Satz" : weg + " offene Sätze") + " weggelassen")
      continue
    }
    const u = a.uebung ? h.uebungFuer(a.uebung) : null
    if (!u) {
      abgelehnt.push("Die Übung „" + (a.uebung || "?") + "“ geht an diesem Ort nicht oder ist unbekannt.")
      continue
    }
    if (a.art === "tauschen") {
      const alt = P[i]
      if (u.id === alt.uebung.id) continue
      if (a.dauerhaft) dauerhaft.push({ von: alt.uebung.id, nach: u.id })
      const auchKuenftig = a.dauerhaft ? ", auch in den nächsten Einheiten" : ""
      const rest = offen(SS[i])
      if (rest === SS[i].length) {
        // Noch nichts abgehakt: an Ort und Stelle tauschen
        let p = h.platzMit(alt, u)
        p = { ...p, plantext: undefined, vorgabe: { ...p.vorgabe, saetze: SS[i].length || p.vorgabe.saetze } }
        let ss = h.start(p)
        if (hatVorgabe(a)) ({ p, ss } = vorgabeSetzen(p, ss, a, h))
        P[i] = p
        SS[i] = ss
        texte.push(alt.uebung.name + " → " + u.name + ", " + kurzVorgabe(p, ss.length) + auchKuenftig)
      } else {
        // Schon Sätze abgehakt: die bleiben bei der alten Übung, der Rest kommt mit der neuen ans Ende
        if (!rest) {
          if (a.dauerhaft) texte.push(alt.uebung.name + ": ab der nächsten Einheit " + u.name)
          else abgelehnt.push(alt.uebung.name + " ist schon fertig, da gibt es nichts mehr zu tauschen.")
          continue
        }
        SS[i] = SS[i].filter((s) => s.fertig)
        let p = h.platzMit({ ...alt, gruppe: undefined, plantext: undefined, vorgabe: { ...alt.vorgabe, saetze: rest } }, u)
        p = { ...p, vorgabe: { ...p.vorgabe, saetze: rest } }
        let ss = h.start(p)
        if (hatVorgabe(a)) ({ p, ss } = vorgabeSetzen(p, ss, a, h))
        P.push(p)
        SS.push(ss)
        texte.push(alt.uebung.name + ": restliche Sätze als " + u.name + " am Ende, " + kurzVorgabe(p, ss.length) + auchKuenftig)
      }
      continue
    }
    // hinzufuegen: Vorlage ist eine Übung mit demselben Muster, sonst die letzte
    const vorlage = P.find((p) => p.muster === u.muster) ?? P[P.length - 1]
    if (!vorlage) {
      abgelehnt.push("Ohne Übungen am Tag kann nichts dazukommen.")
      continue
    }
    const saetzeNeu = Math.max(1, Math.min(10, a.saetze ?? 2))
    let p = h.platzMit({ ...vorlage, muster: u.muster, gruppe: undefined, plantext: undefined, etikett: undefined, gleichzeitig: undefined, vorgabe: { ...vorlage.vorgabe, saetze: saetzeNeu } }, u)
    p = { ...p, vorgabe: { ...p.vorgabe, saetze: saetzeNeu } }
    let ss = h.start(p)
    if (hatVorgabe(a)) ({ p, ss } = vorgabeSetzen(p, ss, a, h))
    P.push(p)
    SS.push(ss)
    texte.push("Neu dazu: " + u.name + ", " + kurzVorgabe(p, ss.length))
  }
  return { plaetze: P, saetze: SS, texte, abgelehnt, dauerhaft }
}
