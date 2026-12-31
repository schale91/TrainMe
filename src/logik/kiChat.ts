// KI-Chat im Training (nur mit Lebenswelt, nur für den Inhaber): Die App schickt ihre Nachricht mit einer Lage
// (heutiger Plan, aktuelle Übung, schon eingetragene Sätze, Übungsliste mit IDs und möglichen Ersatzübungen) an die
// Datenbank der Lebenswelt; die fragt Claude. Claude kann die laufende Einheit sofort ändern (logik/kiAenderung.ts) und
// sammelt Wünsche, die abends gesichtet werden. Hier nur die reinen Teile, die Anzeige steckt in ui/KiChat.tsx.

import type { Anfrage } from "./abgleich"
import type { ChatAenderung } from "./kiAenderung"
import { uebungsListe } from "./kiAenderung"
import { uebung } from "../daten/uebungen/index"
import type { Daten, Platz, Satz } from "./typen"

export interface ChatNachricht {
  rolle: "ich" | "claude"
  text: string
  zeit: number
  /** Zahl der Wünsche, die Claude aus dieser Nachricht notiert hat */
  wuensche?: number
  /** Zahl der Änderungen an der Einheit, die Claude mit dieser Nachricht vorgeschlagen hat */
  aenderungen?: number
}

export interface ChatWunsch {
  id: string
  art: "app" | "plan" | "fehler" | "frage" | "sonstiges"
  titel: string
  beschreibung: string
  tag: string
  zeit: number
  stand: "offen" | "erledigt" | "abgelehnt"
  antwort: string
}

export interface ChatStand {
  verfuegbar: boolean
  eingerichtet: boolean
  /** Woher der Schlüssel kommt: aus TrainMe (app), aus der Konfiguration der Datenbank oder keiner */
  quelle: "app" | "konfiguration" | ""
  nachrichten: ChatNachricht[]
  wuensche: ChatWunsch[]
}

export interface ChatKontext {
  datum: string
  uhrzeit?: string
  version?: string
  seite?: string
  einheit?: string
  uebung?: string
  satz?: string
  plan?: string
  eingetragen?: string
  /** Übungen des Tages mit Nummer und ID, damit Claude sie ändern kann */
  uebungen?: string
  /** Mögliche Ersatzübungen je Stelle */
  auswahl?: string
  /** Dauerhaft getauschte Übungen („Immer tauschen“ oder dauerhafter Tausch im Chat), damit Claude sie nicht wieder vorschlägt */
  dauerhaft?: string
  /** Seine letzten Notizen nach dem Training */
  notizen?: string
}

const nameVon = (id: string) => uebung(id)?.name ?? id.replace(/^frei:/, "")

/** Dauerhafte Tausche als Text, eine Zeile je Übung */
export function dauerhaftText(d: Pick<Daten, "ersatz">): string {
  return Object.entries(d.ersatz || {}).map(([von, nach]) => nameVon(von) + " → " + nameVon(nach)).join("\n")
}

/** Notizen nach dem Training aus den letzten 60 Tagen vor datum, neueste zuerst, höchstens 10 */
export function notizenText(d: Pick<Daten, "protokoll">, datum: string): string {
  const ab = new Date(new Date(datum + "T12:00:00").getTime() - 60 * 86400000).toISOString().slice(0, 10)
  const gesehen = new Set<string>()
  const zeilen: string[] = []
  for (const p of [...d.protokoll].filter((p) => p.notiz?.trim() && p.datum >= ab && p.datum <= datum).sort((a, b) => (a.datum < b.datum ? 1 : -1))) {
    const t = p.datum + ": " + p.notiz!.trim()
    if (gesehen.has(t)) continue
    gesehen.add(t)
    zeilen.push(t)
    if (zeilen.length >= 10) break
  }
  return zeilen.join("\n")
}

const zahl = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",")

function lastText(p: Platz, last: number | null): string {
  if (last === null || last === undefined) return ""
  const b = p.uebung.belastung
  if (b === "zeit") return zahl(last) + " s"
  if (b === "distanz") return zahl(last) + " m"
  return zahl(last) + " kg"
}

/** Vorgabe einer Übung als eine Zeile, z. B. „Kniebeuge: 3 × 5 bis 6, 110 kg, RIR 3, Pause 180 s“. */
export function vorgabeZeile(p: Platz): string {
  const v = p.vorgabe
  const wdh = v.wdh_von === v.wdh_bis ? String(v.wdh_von) : v.wdh_von + " bis " + v.wdh_bis
  const teile = [v.saetze + " × " + wdh, lastText(p, v.last), "RIR " + v.rir, v.pause_s ? "Pause " + v.pause_s + " s" : ""].filter(Boolean)
  return p.uebung.name + ": " + teile.join(", ")
}

export function satzText(p: Platz, s: Satz): string {
  const l = lastText(p, s.last)
  // Halteübung: immer Sekunden, auch 0 s (sonst stand „1 Wdh“ da, Fehler vom 25.12.2026); Reserve in Sekunden
  if (p.uebung.belastung === "zeit") return (s.sekunden ?? 0) + " s gehalten" + (s.reserve_s !== undefined ? ", noch " + s.reserve_s + " s im Tank" : "") + (s.hilfe_band ? ", Band " + s.hilfe_band : "")
  const wdh = s.sekunden ? s.sekunden + " s" : s.wdh + " Wdh"
  return (l ? l + " × " : "") + wdh + " RIR " + s.rir + (s.hilfe_band ? ", Band " + s.hilfe_band : "")
}

/**
 * Lage für den Chat aus dem laufenden Training: Plan, aktuelle Übung mit Satznummer und was schon abgehakt ist.
 * aktiv: Index der Übung, die gerade dran ist (-1: alles erledigt).
 */
export function trainingsKontext(a: { datum: string; einheit: string; plaetze: Platz[]; saetze: (Satz & { fertig: boolean })[][]; aktiv: number; jetzt?: Date; version?: string; auswahl?: string; daten?: Pick<Daten, "ersatz" | "protokoll"> }): ChatKontext {
  const jetzt = a.jetzt ?? new Date()
  const k: ChatKontext = {
    datum: a.datum,
    uhrzeit: String(jetzt.getHours()).padStart(2, "0") + ":" + String(jetzt.getMinutes()).padStart(2, "0"),
    version: a.version,
    seite: "Training",
    einheit: a.einheit,
    plan: a.plaetze.map((p, i) => i + 1 + ". " + vorgabeZeile(p)).join("\n"),
    uebungen: uebungsListe(a.plaetze, a.saetze),
    ...(a.auswahl ? { auswahl: a.auswahl } : {}),
  }
  if (a.daten) {
    const t = dauerhaftText(a.daten)
    if (t) k.dauerhaft = t
    const n = notizenText(a.daten, a.datum)
    if (n) k.notizen = n
  }
  const p = a.plaetze[a.aktiv]
  if (p) {
    const ss = a.saetze[a.aktiv] || []
    k.uebung = p.uebung.name
    k.satz = Math.min(ss.length, ss.filter((s) => s.fertig).length + 1) + " von " + ss.length
  } else k.uebung = "alles erledigt"
  const fertig = a.plaetze
    .map((p, i) => ({ p, ss: (a.saetze[i] || []).filter((s) => s.fertig) }))
    .filter((x) => x.ss.length)
    .map((x) => x.p.uebung.name + ": " + x.ss.map((s) => satzText(x.p, s)).join("; "))
  if (fertig.length) k.eingetragen = fertig.join("\n")
  return k
}

/** Stand des Chats für einen Tag. null: keine Verbindung oder Chat nicht vorhanden (ältere Lebenswelt). */
export async function chatLaden(anfrage: Anfrage, tag: string): Promise<ChatStand | null> {
  const r = await anfrage("GET", "/api/lebenswelt/trainme/chat?tag=" + encodeURIComponent(tag))
  if (r.status !== 200 || !r.daten || typeof r.daten !== "object") return null
  const d = r.daten as Partial<ChatStand>
  const quelle = d.quelle === "app" || d.quelle === "konfiguration" ? d.quelle : ""
  return { verfuegbar: Boolean(d.verfuegbar), eingerichtet: Boolean(d.eingerichtet), quelle, nachrichten: Array.isArray(d.nachrichten) ? d.nachrichten : [], wuensche: Array.isArray(d.wuensche) ? d.wuensche : [] }
}

/** Nachricht senden. Gibt die Nachrichten des Tages, Änderungen an der Einheit und neue Wünsche zurück oder wirft mit lesbarem Satz. */
export async function chatSenden(anfrage: Anfrage, tag: string, text: string, kontext: ChatKontext): Promise<{ nachrichten: ChatNachricht[]; wuensche: ChatWunsch[]; aenderungen: ChatAenderung[] }> {
  const r = await anfrage("POST", "/api/lebenswelt/trainme/chat", { tag, text, kontext })
  const d = (r.daten || {}) as { nachrichten?: ChatNachricht[]; wuensche?: ChatWunsch[]; aenderungen?: ChatAenderung[]; fehler?: string }
  if (r.status === 0) throw new Error("Keine Verbindung zur Lebenswelt. Bitte gleich noch einmal versuchen.")
  if (r.status !== 200 || !Array.isArray(d.nachrichten)) throw new Error(d.fehler || "Der Chat hat nicht geantwortet (HTTP " + r.status + ").")
  return { nachrichten: d.nachrichten, wuensche: Array.isArray(d.wuensche) ? d.wuensche : [], aenderungen: Array.isArray(d.aenderungen) ? d.aenderungen : [] }
}

/** Form eines Claude-Schlüssels (wie in der Datenbank geprüft), damit Tippfehler gar nicht erst gesendet werden. */
export const schluesselPasst = (s: string) => /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(s.trim())

/** Schlüssel in der Datenbank speichern; sie prüft ihn bei Anthropic. Wirft mit lesbarem Satz. */
export async function schluesselSpeichern(anfrage: Anfrage, schluessel: string): Promise<{ geprueft: boolean }> {
  const r = await anfrage("PUT", "/api/lebenswelt/trainme/chat/schluessel", { schluessel: schluessel.trim() })
  const d = (r.daten || {}) as { geprueft?: boolean; fehler?: string }
  if (r.status === 0) throw new Error("Keine Verbindung zur Lebenswelt. Bitte gleich noch einmal versuchen.")
  if (r.status === 404) throw new Error("Die Lebenswelt Datenbank ist zu alt dafür. Bitte in Home Assistant aktualisieren.")
  if (r.status !== 200) throw new Error(d.fehler || "Speichern ging nicht (HTTP " + r.status + ").")
  return { geprueft: Boolean(d.geprueft) }
}

/** Schlüssel aus TrainMe entfernen. Gibt zurück, ob der Chat danach noch eingerichtet ist (Schlüssel in der Konfiguration). */
export async function schluesselEntfernen(anfrage: Anfrage): Promise<{ eingerichtet: boolean }> {
  const r = await anfrage("DELETE", "/api/lebenswelt/trainme/chat/schluessel")
  const d = (r.daten || {}) as { eingerichtet?: boolean; fehler?: string }
  if (r.status !== 200) throw new Error(d.fehler || "Entfernen ging nicht (HTTP " + (r.status || "ohne Verbindung") + ").")
  return { eingerichtet: Boolean(d.eingerichtet) }
}

export const ART_NAME: Record<ChatWunsch["art"], string> = { app: "App", plan: "Plan", fehler: "Fehler", frage: "Frage", sonstiges: "Sonstiges" }
export const STAND_NAME: Record<ChatWunsch["stand"], string> = { offen: "offen", erledigt: "erledigt", abgelehnt: "nicht umgesetzt" }
