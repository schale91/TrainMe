// Automatischer Ablauf: führt mit Countdown und Ton durch die ganze Einheit (siehe logik/ablauf.ts). Die Zeit läuft
// nach der Uhr (Ende = Zeitpunkt), damit sie auch stimmt, wenn das Handy kurz hängt. Letzte drei Sekunden piepen kurz,
// am Ende einer Haltephase die Glocke, beim Start einer Haltephase ein heller Ton. Abschaltbar mit „Töne“ im Profil.

import { useEffect, useMemo, useRef, useState } from "react"
import type { AblaufSchritt } from "../logik/ablauf"
import type { Platz, UebungInfo } from "../logik/typen"
import Figur from "./Figur"
import { infoVon } from "../daten/uebungen/index"
import { useEbene } from "./ios"
import { spiele } from "./toene"
import { useWachHalten } from "./wachHalten"

let ctx: AudioContext | null = null
/** Kurzer Piepton ohne Datei; hoch = Startsignal */
function piep(an: boolean | undefined, hoch = false) {
  if (an === false) return
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = ctx ?? new AC()
    if (ctx.state === "suspended") void ctx.resume()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = hoch ? 1320 : 880
    o.type = "sine"
    const t = ctx.currentTime
    const dauer = hoch ? 0.35 : 0.12
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer)
    o.connect(g).connect(ctx.destination)
    o.start(t)
    o.stop(t + dauer + 0.02)
  } catch {
    /* ohne Ton */
  }
}

function vibriere(muster: number | number[]) {
  try {
    navigator.vibrate?.(muster)
  } catch {
    /* kein Vibrieren */
  }
}

const ART_TEXT: Record<AblaufSchritt["art"], string> = { vorbereiten: "Gleich geht es los", halten: "Halten", seitenwechsel: "Seite wechseln", wdh: "Satz", pause: "Pause" }

/** Tipps zur Übung, eine Zeile nach der anderen: erst die Ausführung, dann Tipps und typische Fehler */
function tippsAus(info: UebungInfo | null, hinweis?: string): string[] {
  const aus = [...(hinweis ? [hinweis] : []), ...(info?.ausfuehrung || []), ...(info?.tipps || []), ...(info?.fehler || []).map((f) => "Achte darauf: " + f)]
  return aus.map((t) => t.trim()).filter((t) => t.length > 0)
}

/** Eine Tippzeile mit fester Höhe (zwei Zeilen Platz), wechselt alle 7 Sekunden, damit darunter nichts springt */
function Tipps(props: { platz: Platz }) {
  const u = props.platz.uebung
  const [info, setInfo] = useState<UebungInfo | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    let weg = false
    setInfo(null)
    setN(0)
    void infoVon(u).then((x) => !weg && setInfo(x)).catch(() => {})
    return () => {
      weg = true
    }
  }, [u])
  const liste = useMemo(() => tippsAus(info, u.hinweis), [info, u.hinweis])
  useEffect(() => {
    if (liste.length < 2) return
    const t = setInterval(() => setN((x) => x + 1), 7000)
    return () => clearInterval(t)
  }, [liste])
  const text = liste.length ? liste[n % liste.length] : u.info.kurz
  return (
    <button type="button" className="ablauftipp" onClick={() => setN(n + 1)} aria-label={"Tipp: " + text + ". Antippen für den nächsten Tipp"}>
      {text}
    </button>
  )
}

export default function Ablauf(props: { schritte: AblaufSchritt[]; plaetze: Platz[]; geraet: (p: Platz) => string | null; toene: boolean | undefined; fertig: (i: number, k: number) => void; schliessen: () => void; tauschen?: (i: number) => void }) {
  const { schritte, toene } = props
  useWachHalten()
  // Zurückgeste oder Zurück-Taste schließt die Timer-Ansicht und führt zur Übungsliste
  useEbene(true, props.schliessen, "seite")
  const [n, setN] = useState(0)
  const [ende, setEnde] = useState<number | null>(() => (schritte[0]?.s ? Date.now() + schritte[0].s * 1000 : null))
  // Pause des Ablaufs: Restzeit in ms, solange angehalten
  const [halt, setHalt] = useState<number | null>(null)
  const [jetzt, setJetzt] = useState(Date.now())
  const letzterPiep = useRef<number>(-1)
  const fertigRef = useRef(props.fertig)
  fertigRef.current = props.fertig
  const schritt = schritte[n] as AblaufSchritt | undefined

  const gesamt = useMemo(() => schritte.reduce((a, s) => a + s.s, 0), [schritte])
  const vorbei = useMemo(() => schritte.slice(0, n).reduce((a, s) => a + s.s, 0), [schritte, n])

  const weiter = (vonHand: boolean) => {
    const s = schritte[n]
    if (!s) return
    if (s.fertig) fertigRef.current(s.i, s.k)
    if (s.art === "halten" || s.art === "wdh") {
      if (!vonHand) spiele("glocke", toene)
      vibriere([300, 100, 300])
    } else vibriere(150)
    const folge = schritte[n + 1]
    letzterPiep.current = -1
    setHalt(null)
    setN(n + 1)
    if (!folge) {
      setEnde(null)
      spiele("glocke", toene)
      return
    }
    if (folge.art === "halten") piep(toene, true)
    setEnde(folge.s ? Date.now() + folge.s * 1000 : null)
  }

  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), 200)
    return () => clearInterval(t)
  }, [])

  const restMs = halt !== null ? halt : ende !== null ? Math.max(0, ende - jetzt) : 0
  const rest = Math.ceil(restMs / 1000)
  useEffect(() => {
    if (!schritt || halt !== null || ende === null) return
    if (rest <= 3 && rest >= 1 && letzterPiep.current !== rest) {
      letzterPiep.current = rest
      piep(toene)
    }
    if (jetzt >= ende) weiter(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jetzt])

  const anhalten = () => {
    if (halt !== null) {
      setEnde(Date.now() + halt)
      setHalt(null)
    } else if (ende !== null) setHalt(Math.max(0, ende - Date.now()))
  }
  const plus = (sek: number) => {
    if (halt !== null) setHalt(halt + sek * 1000)
    else if (ende !== null) setEnde(ende + sek * 1000)
  }

  if (!schritt) {
    return (
      <div className="ablauf" role="dialog" aria-label="Automatischer Ablauf">
        <div className="ablaufkern">
          <small className="ablaufart">Geschafft</small>
          <h2>Alle Übungen durch</h2>
          <p className="hinweistext">Die Sätze sind abgehakt. Unten kannst du das Training beenden.</p>
          <button type="button" className="knopf voll gross" onClick={props.schliessen}>
            Zurück zum Training
          </button>
        </div>
      </div>
    )
  }

  const p = props.plaetze[schritt.i]
  const naechste = schritte.slice(n + 1).find((s) => s.art === "halten" || s.art === "wdh")
  // In der Pause schon die Tipps der Übung danach
  const naechsterPlatz = schritt.art === "pause" && naechste ? props.plaetze[naechste.i] : undefined
  const anteil = schritt.s ? 1 - restMs / (schritt.s * 1000) : 0
  const minuten = Math.floor(rest / 60)
  return (
    <div className={"ablauf " + schritt.art} role="dialog" aria-label="Automatischer Ablauf">
      <div className="ablaufkopf">
        <button type="button" className="textknopf ablaufzurueck" onClick={props.schliessen} aria-label="Zurück zur Übungsliste">
          ‹ Zurück
        </button>
        <div className="pbalken" role="progressbar" aria-valuenow={vorbei} aria-valuemax={gesamt}>
          <div style={{ width: (gesamt ? (vorbei / gesamt) * 100 : 0) + "%" }} />
        </div>
        <small>
          {n + 1}/{schritte.length}
        </small>
        {props.tauschen && p && p.rolle !== "ausdauer" ? (
          <button type="button" className="textknopf" onClick={() => props.tauschen?.(schritt.i)} aria-label={"Übung tauschen: " + p.uebung.name}>
            Tauschen
          </button>
        ) : null}
      </div>
      <div className="ablaufkern">
        <small className="ablaufart">{ART_TEXT[schritt.art]}</small>
        <h2>{schritt.titel}</h2>
        <p className="ablauftext">{schritt.text}</p>
        {p && schritt.art !== "pause" ? (
          <div className="ablauffigur">
            <Figur uebung={p.uebung} geraet={props.geraet(p)} haltenS={p.uebung.belastung === "zeit" ? schritt.s : undefined} />
          </div>
        ) : null}
        {p ? <Tipps platz={naechsterPlatz ?? p} /> : null}
        {schritt.art === "wdh" ? (
          <button type="button" className="knopf voll gross" onClick={() => weiter(true)}>
            Satz fertig
          </button>
        ) : (
          <>
            <div className="ablaufzahl" role="timer" aria-live="off">
              {minuten > 0 ? minuten + ":" + String(rest % 60).padStart(2, "0") : rest}
            </div>
            <div className="ablaufring">
              <div style={{ width: Math.min(100, Math.max(0, anteil * 100)) + "%" }} />
            </div>
          </>
        )}
        {/* Zeile bleibt immer stehen (notfalls leer), damit beim Wechsel der Schritte nichts springt */}
        <p className="hinweistext klein ablaufdanach">{naechste && schritt.art !== "halten" ? "Danach: " + naechste.titel : "\u00a0"}</p>
      </div>
      <div className="ablauffuss">
        {schritt.art !== "wdh" ? (
          <>
            <button type="button" className="knopf leise" onClick={() => plus(10)}>
              +10 s
            </button>
            <button type="button" className="knopf leise" onClick={anhalten}>
              {halt !== null ? "Weiter laufen" : "Anhalten"}
            </button>
          </>
        ) : null}
        <button type="button" className="knopf" onClick={() => weiter(true)}>
          {schritt.art === "halten" ? "Fertig" : "Überspringen"}
        </button>
      </div>
    </div>
  )
}
