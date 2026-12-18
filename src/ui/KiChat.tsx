// KI-Chat im Training: Knopf oben rechts, Fenster von unten mit den Nachrichten des Tages, Eingabe und den Wünschen.
// Nur mit Lebenswelt und nur, wenn die Datenbank den Chat für diese Person freigibt (verfuegbar). Logik in logik/kiChat.ts.
// Während Claude antwortet, ist der Bildschirm grau mit Ladebalken; Änderungen an der Einheit übernimmt das Training
// (anwenden), danach schließt sich das Fenster, damit man den neuen Plan sieht.

import { useEffect, useRef, useState } from "react"
import type { ChatAenderung } from "../logik/kiAenderung"
import { ART_NAME, chatLaden, chatSenden, STAND_NAME, type ChatKontext, type ChatNachricht, type ChatStand } from "../logik/kiChat"
import { Blatt, Icon } from "./ios"
import { anfrage, modus } from "./lebenswelt"

const uhr = (ms: number) => {
  const d = new Date(ms)
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
}

/** Grauer Bildschirm mit Ladebalken, der in etwa 30 Sekunden fast voll läuft und dann langsam weiterkriecht */
function Warten(props: { seit: number; abbrechen: () => void }) {
  const [jetzt, setJetzt] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), 200)
    return () => clearInterval(t)
  }, [])
  const s = (jetzt - props.seit) / 1000
  const anteil = Math.min(0.97, 1 - Math.exp(-s / 12))
  return (
    <div className="kichat-warten" role="alertdialog" aria-live="polite" aria-label="Claude antwortet">
      <div className="kichat-warten-karte">
        <b>Claude antwortet …</b>
        <div className="pbalken dick" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(anteil * 100)}>
          <div style={{ width: anteil * 100 + "%" }} />
        </div>
        <small>{s < 20 ? "Ändert Claude etwas an deinem Plan für heute, siehst du es gleich danach." : "Das dauert diesmal etwas länger, gleich geht es weiter."}</small>
        <button type="button" className="textknopf" onClick={props.abbrechen}>
          Nicht mehr warten
        </button>
      </div>
    </div>
  )
}

/**
 * Knopf und Fenster. kontext wird erst beim Senden gelesen, damit die Lage aktuell ist. anwenden übernimmt Änderungen
 * an der laufenden Einheit und gibt zurück, ob etwas geändert wurde.
 */
export default function KiChat(props: { tag: string; kontext: () => ChatKontext; anwenden?: (a: ChatAenderung[]) => boolean }) {
  const [stand, setStand] = useState<ChatStand | null>(null)
  const [offen, setOffen] = useState(false)
  const [text, setText] = useState("")
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [seit, setSeit] = useState<number | null>(null)
  // Nummer der laufenden Anfrage: nach „Nicht mehr warten“ wird eine späte Antwort nicht mehr umgesetzt
  const lauf = useRef(0)
  // Immer die neueste Fassung: die Antwort kommt erst nach Sekunden, bis dahin kann sich das Training geändert haben
  const anwenden = useRef(props.anwenden)
  anwenden.current = props.anwenden
  const ende = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (modus() === "lokal") return
    let aus = false
    void chatLaden(anfrage, props.tag).then((s) => !aus && setStand(s))
    return () => {
      aus = true
    }
  }, [props.tag, offen])

  useEffect(() => {
    if (offen) ende.current?.scrollIntoView({ block: "end" })
  }, [offen, stand?.nachrichten.length, sendet])

  if (!stand?.verfuegbar) return null

  const senden = async () => {
    const t = text.trim()
    if (!t || sendet) return
    setSendet(true)
    setFehler(null)
    setSeit(Date.now())
    const nr = ++lauf.current
    // Eigene Nachricht gleich zeigen, die Antwort kommt nach ein paar Sekunden
    const vorher = stand.nachrichten
    setStand({ ...stand, nachrichten: [...vorher, { rolle: "ich", text: t, zeit: Date.now() }] })
    setText("")
    try {
      const r = await chatSenden(anfrage, props.tag, t, props.kontext())
      if (nr !== lauf.current) return
      setStand((s) => (s ? { ...s, nachrichten: r.nachrichten, wuensche: [...r.wuensche, ...s.wuensche] } : s))
      // Plan geändert: Fenster zu, damit man ihn gleich sieht (die Antwort steht in der Meldung und im Chat)
      if (r.aenderungen.length && anwenden.current?.(r.aenderungen)) setOffen(false)
    } catch (err) {
      if (nr !== lauf.current) return
      setStand((s) => (s ? { ...s, nachrichten: vorher } : s))
      setText(t)
      setFehler(err instanceof Error ? err.message : String(err))
    } finally {
      if (nr === lauf.current) {
        setSendet(false)
        setSeit(null)
      }
    }
  }
  const nichtWarten = () => {
    lauf.current++
    setSendet(false)
    setSeit(null)
    setFehler("Nicht mehr gewartet. Kam die Antwort doch noch an, steht sie beim nächsten Öffnen im Chat; geändert wurde dann nichts.")
  }

  const heute = stand.wuensche.filter((w) => w.tag === props.tag || w.stand !== "offen").slice(0, 12)
  return (
    <>
      <button type="button" className="rundknopf info" aria-label="Chat mit Claude" onClick={() => setOffen(true)}>
        <Icon name="chat" groesse={17} dick={2.2} />
      </button>
      <Blatt offen={offen} onClose={() => setOffen(false)} titel="Chat mit Claude" hoch>
        <div className="kichat">
          {!stand.eingerichtet && <p className="kichat-hinweis">Der Chat ist noch nicht eingerichtet: Unter Profil, „Chat mit Claude“ den Claude-Schlüssel eintragen.</p>}
          {stand.nachrichten.length === 0 && stand.eingerichtet && (
            <p className="kichat-hinweis">
              Frag etwas zur Übung oder sag, was heute nicht passt, zum Beispiel „Front Lever schaffe ich nur 2 Sekunden“ oder „Ich habe keine Ringe“. Claude passt dann die Einheit von heute sofort an, rückgängig geht über die Meldung. Wünsche an die App und an künftige Tage werden notiert und abends gesichtet.
            </p>
          )}
          {stand.nachrichten.map((n: ChatNachricht, i) => (
            <div key={i} className={"kichat-blase " + (n.rolle === "ich" ? "ich" : "claude")}>
              <div>{n.text}</div>
              <small>
                {uhr(n.zeit)}
                {n.aenderungen ? " · " + (n.aenderungen === 1 ? "1 Änderung am Plan" : n.aenderungen + " Änderungen am Plan") : ""}
                {n.wuensche ? " · " + (n.wuensche === 1 ? "1 Wunsch notiert" : n.wuensche + " Wünsche notiert") : ""}
              </small>
            </div>
          ))}
          {sendet && <div className="kichat-blase claude leise">Claude schreibt …</div>}
          {fehler && <p className="kichat-fehler">{fehler}</p>}
          <div ref={ende} />
          {stand.eingerichtet && (
            <div className="kichat-eingabe">
              <textarea
                rows={2}
                value={text}
                placeholder="Nachricht an Claude"
                maxLength={2000}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    void senden()
                  }
                }}
              />
              <button type="button" className="knopf" disabled={!text.trim() || sendet} onClick={() => void senden()}>
                Senden
              </button>
            </div>
          )}
          {heute.length > 0 && (
            <div className="kichat-wuensche">
              <b>Deine Wünsche</b>
              {heute.map((w) => (
                <div key={w.id} className={"kichat-wunsch " + w.stand}>
                  <div>
                    <span className="kichat-art">{ART_NAME[w.art] || w.art}</span> {w.titel} <small>({STAND_NAME[w.stand] || w.stand})</small>
                  </div>
                  {w.antwort && <small>{w.antwort}</small>}
                </div>
              ))}
            </div>
          )}
        </div>
      </Blatt>
      {seit !== null && <Warten seit={seit} abbrechen={nichtWarten} />}
    </>
  )
}
