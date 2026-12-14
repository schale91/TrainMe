// KI-Chat im Training: Knopf oben rechts, Fenster von unten mit den Nachrichten des Tages, Eingabe und den Wünschen.
// Nur mit Lebenswelt und nur, wenn die Datenbank den Chat für diese Person freigibt (verfuegbar). Logik in logik/kiChat.ts.

import { useEffect, useRef, useState } from "react"
import { ART_NAME, chatLaden, chatSenden, STAND_NAME, type ChatKontext, type ChatNachricht, type ChatStand } from "../logik/kiChat"
import { Blatt, Icon } from "./ios"
import { anfrage, modus } from "./lebenswelt"

const uhr = (ms: number) => {
  const d = new Date(ms)
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
}

/** Knopf und Fenster. kontext wird erst beim Senden gelesen, damit die Lage aktuell ist. */
export default function KiChat(props: { tag: string; kontext: () => ChatKontext }) {
  const [stand, setStand] = useState<ChatStand | null>(null)
  const [offen, setOffen] = useState(false)
  const [text, setText] = useState("")
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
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
    // Eigene Nachricht gleich zeigen, die Antwort kommt nach ein paar Sekunden
    const vorher = stand.nachrichten
    setStand({ ...stand, nachrichten: [...vorher, { rolle: "ich", text: t, zeit: Date.now() }] })
    setText("")
    try {
      const r = await chatSenden(anfrage, props.tag, t, props.kontext())
      setStand((s) => (s ? { ...s, nachrichten: r.nachrichten, wuensche: [...r.wuensche, ...s.wuensche] } : s))
    } catch (err) {
      setStand((s) => (s ? { ...s, nachrichten: vorher } : s))
      setText(t)
      setFehler(err instanceof Error ? err.message : String(err))
    } finally {
      setSendet(false)
    }
  }

  const heute = stand.wuensche.filter((w) => w.tag === props.tag || w.stand !== "offen").slice(0, 12)
  return (
    <>
      <button type="button" className="rundknopf info" aria-label="Chat mit Claude" onClick={() => setOffen(true)}>
        <Icon name="chat" groesse={17} dick={2.2} />
      </button>
      <Blatt offen={offen} onClose={() => setOffen(false)} titel="Chat mit Claude" hoch>
        <div className="kichat">
          {!stand.eingerichtet && <p className="kichat-hinweis">Der Chat ist noch nicht eingerichtet: In Home Assistant in der App „Lebenswelt Datenbank“ unter Konfiguration den Claude-Schlüssel eintragen.</p>}
          {stand.nachrichten.length === 0 && stand.eingerichtet && (
            <p className="kichat-hinweis">Frag etwas zur Übung oder sag, was dir in der App fehlt, zum Beispiel eine Stoppuhr. Wünsche werden notiert und abends gesichtet; am Plan ändert der Chat selbst nichts.</p>
          )}
          {stand.nachrichten.map((n: ChatNachricht, i) => (
            <div key={i} className={"kichat-blase " + (n.rolle === "ich" ? "ich" : "claude")}>
              <div>{n.text}</div>
              <small>
                {uhr(n.zeit)}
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
    </>
  )
}
