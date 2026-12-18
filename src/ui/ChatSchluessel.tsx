// Profil, Gruppe App: Claude-Schlüssel für den Chat im Training eintragen (Wunsch vom 15.12.2026). Nur mit Lebenswelt
// und nur, wenn die Datenbank den Chat für diese Person freigibt. Der Schlüssel geht einmal an die Datenbank, wird dort
// bei Anthropic geprüft und gespeichert; die App behält ihn nicht und bekommt ihn nie zurück.

import { useEffect, useState } from "react"
import { chatLaden, schluesselEntfernen, schluesselPasst, schluesselSpeichern, type ChatStand } from "../logik/kiChat"
import { heute } from "../logik/plan"
import { Blatt, Zeile } from "./ios"
import { anfrage, modus } from "./lebenswelt"
import { SymKachel } from "./symbole"

/** Zeile für die Gruppe und das zugehörige Fenster (getrennt, weil das Fenster außerhalb der Gruppe stehen muss). */
export function useChatSchluessel(): { zeile: React.ReactNode; blatt: React.ReactNode } {
  const [stand, setStand] = useState<ChatStand | null>(null)
  const [offen, setOffen] = useState(false)
  const [eingabe, setEingabe] = useState("")
  const [arbeitet, setArbeitet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [hinweis, setHinweis] = useState<string | null>(null)
  const [entfernenFrage, setEntfernenFrage] = useState(false)

  const laden = () => {
    if (modus() === "lokal") return
    void chatLaden(anfrage, heute()).then(setStand)
  }
  useEffect(laden, [])

  if (!stand?.verfuegbar) return { zeile: null, blatt: null }

  const schliessen = () => {
    setOffen(false)
    setEingabe("")
    setFehler(null)
    setEntfernenFrage(false)
  }
  const speichern = async () => {
    setArbeitet(true)
    setFehler(null)
    try {
      const r = await schluesselSpeichern(anfrage, eingabe)
      setEingabe("")
      setHinweis(r.geprueft ? "Gespeichert und von Claude bestätigt." : "Gespeichert. Claude war gerade nicht erreichbar, der Schlüssel wird bei der ersten Nachricht geprüft.")
      laden()
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err))
    } finally {
      setArbeitet(false)
    }
  }
  const entfernen = async () => {
    setArbeitet(true)
    setFehler(null)
    try {
      const r = await schluesselEntfernen(anfrage)
      setHinweis(r.eingerichtet ? "Entfernt. Der Chat nutzt jetzt den Schlüssel aus Home Assistant." : "Entfernt. Der Chat ist jetzt aus.")
      setEntfernenFrage(false)
      laden()
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err))
    } finally {
      setArbeitet(false)
    }
  }

  const wert = !stand.eingerichtet ? "nicht eingerichtet" : stand.quelle === "app" ? "eingerichtet" : "über Home Assistant"
  const zeile = <Zeile symbol={<SymKachel name="sprechblase" />} titel="Chat mit Claude" wert={wert} onClick={() => setOffen(true)} />
  const blatt = (
    <Blatt offen={offen} onClose={schliessen} titel="Chat mit Claude">
      <p className="infokurz">
        Im Training oben rechts beantwortet Claude Fragen und passt die Einheit von heute sofort an, zum Beispiel wenn eine Übung zu schwer ist oder ein Gerät fehlt. Dafür braucht es einen eigenen API-Schlüssel von Anthropic (Claude Console, Abrechnung nach Verbrauch). Er wird in deiner Lebenswelt gespeichert, nicht auf dem Handy.
      </p>
      {stand.eingerichtet && <p className="infokurz">{stand.quelle === "app" ? "Ein Schlüssel ist eingetragen. Ein neuer ersetzt ihn." : "Gerade gilt der Schlüssel aus Home Assistant. Einer von hier hat Vorrang."}</p>}
      <div className="formular">
        <label>
          <span>Neuer Schlüssel</span>
          <input type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={eingabe} onChange={(e) => setEingabe(e.target.value)} />
        </label>
      </div>
      {fehler && <p className="kichat-fehler">{fehler}</p>}
      {hinweis && !fehler && <p className="infokurz">{hinweis}</p>}
      <button type="button" className="knopf voll" disabled={arbeitet || !schluesselPasst(eingabe)} onClick={() => void speichern()}>
        {arbeitet && eingabe ? "Wird geprüft …" : "Speichern"}
      </button>
      {stand.quelle === "app" &&
        (entfernenFrage ? (
          <>
            <p className="infokurz">Schlüssel wirklich entfernen? Ohne Schlüssel in Home Assistant ist der Chat danach aus.</p>
            <button type="button" className="knopf voll gefahr" disabled={arbeitet} onClick={() => void entfernen()}>
              Ja, entfernen
            </button>
            <button type="button" className="knopf voll leise" onClick={() => setEntfernenFrage(false)}>
              Abbrechen
            </button>
          </>
        ) : (
          <button type="button" className="knopf voll leise" onClick={() => setEntfernenFrage(true)}>
            Schlüssel entfernen
          </button>
        ))}
    </Blatt>
  )
  return { zeile, blatt }
}
