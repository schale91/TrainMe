// Profil: woher die Einheiten kommen (TrainMe plant oder eigener Plan, Tagesfolge, Plan als Text) und die Verbindung
// zur Lebenswelt (eingebettet, gekoppelt oder lokal).

import { useState } from "react"
import { TESTWOCHE, abschnittEntfernen, planAbschnitte, planAusText, planZuText, letzterPlanTag, testwocheAnhaengen } from "../logik/eigenerPlan"
import { JAHRESPLAN_WOCHEN, jahresplanOffen, jahresplanStarten } from "../logik/ganzjahresplan"
import { nurReha } from "../logik/auswahl"
import { zuordnen } from "../logik/kraftbuch"
import { heute } from "../logik/plan"
import type { Daten } from "../logik/typen"
import { Blatt, Gruppe, Schalter, Seite, Segment, Zeile } from "./ios"
import { Feld } from "./teile"
import { bruecke, koppeln, kopplung, kopplungSetzen, modus } from "./lebenswelt"

type Zurueck = { text: string; onClick: () => void }

export function PlanSeite(props: { daten: Daten; aendern: (f: (d: Daten) => void) => void; zurueck: Zurueck }) {
  const { daten } = props
  const profil = daten.profil!
  const eigen = profil.planart === "eigen"
  const [name, setName] = useState(daten.eigenerPlan?.name || "Eigener Plan")
  const [text, setText] = useState(() => (daten.eigenerPlan ? planZuText(daten.eigenerPlan) : ""))
  const [meldung, setMeldung] = useState<string | null>(null)
  // Abschnitt entfernen, Testwoche anhängen oder Ganzjahresplan starten: erst nach Bestätigung (folgenreiche Aktion)
  const [frage, setFrage] = useState<{ art: "weg"; name: string; offen: number } | { art: "test" } | { art: "jahr" } | null>(null)
  const abschnitte = planAbschnitte(daten)
  const testOffen = abschnitte.some((a) => a.name === TESTWOCHE && a.offen > 0)
  const offenGesamt = abschnitte.reduce((s, a) => s + a.offen, 0)
  // Der Ganzjahresplan ist ein Kraftplan mit schweren Grundübungen: nicht in der Reha, und nicht, solange er schon läuft
  const jahrMoeglich = !nurReha(profil) && jahresplanOffen(daten) === 0
  const abschnittAktion = (f: NonNullable<typeof frage>) => {
    const wirken = (d: Daten) => (f.art === "weg" ? void abschnittEntfernen(d, f.name) : f.art === "jahr" ? void jahresplanStarten(d, heute()) : testwocheAnhaengen(d))
    props.aendern(wirken)
    // Der Text unten zeigt den geänderten Plan, sonst brächte „Plan speichern“ die alten Tage zurück
    const kopie: Daten = { ...daten, profil: { ...profil }, tagplan: daten.tagplan ? { ...daten.tagplan } : undefined, eigenerPlan: daten.eigenerPlan ? { ...daten.eigenerPlan, tage: [...daten.eigenerPlan.tage] } : undefined }
    wirken(kopie)
    if (kopie.eigenerPlan) {
      setText(planZuText(kopie.eigenerPlan))
      setName(kopie.eigenerPlan.name)
    }
    setMeldung(f.art === "weg" ? "„" + (f.name || "Ohne Abschnitt") + "“: " + f.offen + " offene Tage entfernt." : f.art === "jahr" ? "Ganzjahresplan gestartet: " + JAHRESPLAN_WOCHEN + " Wochen, es geht mit Woche 1, Tag A weiter." : "Testwoche angehängt: Kniebeuge, Bankdrücken und Kreuzheben.")
    setFrage(null)
  }
  const vorschau = text.trim() ? planAusText(text, name, zuordnen) : null
  const frei = vorschau ? Array.from(new Set(vorschau.tage.flatMap((t) => t.uebungen.filter((u) => !u.id).map((u) => u.name)))) : []

  const uebernehmen = () => {
    if (!vorschau || !vorschau.tage.length) return setMeldung("Im Text steht noch keine Übung.")
    props.aendern((d) => {
      // Neue Nummern nach dem zuletzt erledigten Tag, damit der Plan mit seinem ersten Tag weitergeht
      const ab = letzterPlanTag(d)
      d.eigenerPlan = { ...vorschau, name, start: heute(), wiederholen: d.eigenerPlan?.wiederholen, tage: vorschau.tage.map((t, i) => ({ ...t, nr: ab + i + 1 })) }
      d.profil!.planart = "eigen"
    })
    setMeldung("Plan gespeichert: " + vorschau.tage.length + " Tage. Es geht mit dem ersten Tag weiter.")
  }

  return (
    <Seite titel="Trainingsplan" zurueck={props.zurueck}>
      <Gruppe fuss={eigen ? "Der Plan gibt Tage, Übungen, Sätze und Wiederholungen vor. TrainMe rechnet das Gewicht (Prozent vom Maximum oder aus dem letzten Mal), führt Protokoll und Pausen." : "TrainMe plant Woche für Woche nach deinem Profil, mit Blöcken, Entlastung und Jahresplan."}>
        <div className="segmentzeile">
          <Segment
            werte={[
              { id: "trainme", name: "TrainMe plant" },
              { id: "eigen", name: "Eigener Plan" },
            ]}
            wert={eigen ? "eigen" : "trainme"}
            onChange={(x) => props.aendern((d) => void (d.profil!.planart = x === "eigen" && d.eigenerPlan ? "eigen" : "trainme"))}
          />
        </div>
      </Gruppe>
      <Gruppe titel="Reihenfolge" fuss={profil.folge === "fortlaufend" ? "Es kommt immer die nächste offene Einheit am nächsten Trainingstag. Verpasstes holst du einfach nach, an freien Tagen kannst du vorziehen." : "Einheiten stehen an festen Wochentagen. Vorziehen geht, Verpasstes bleibt verpasst."}>
        <div className="segmentzeile">
          <Segment
            werte={[
              { id: "wochentage", name: "Feste Wochentage" },
              { id: "fortlaufend", name: "Fortlaufend" },
            ]}
            wert={profil.folge || "wochentage"}
            onChange={(x) => props.aendern((d) => void (d.profil!.folge = x))}
          />
        </div>
      </Gruppe>
      {eigen && daten.eigenerPlan && !daten.eigenerPlan.wiederholen ? (
        <Gruppe titel="Abschnitte" fuss="Zum Beispiel zwei Programme aus dem Kraftbuch hintereinander. Entfernen nimmt nur offene Tage heraus, Erledigtes bleibt. Die Testwoche hängt drei Tage an: Kniebeuge, Bankdrücken und Kreuzheben, je ein Satz mit 90 % so oft wie möglich. Der Ganzjahresplan ersetzt alle offenen Tage durch 52 Wochen.">
          {abschnitte.map((a) => (
            <Zeile
              key={a.name || "ohne"}
              titel={a.name || "Ohne Abschnitt"}
              untertitel={a.tage + (a.tage === 1 ? " Tag" : " Tage") + (a.offen ? ", " + a.offen + " offen" : ", alle erledigt")}
              rechts={
                a.offen > 0 ? (
                  <button type="button" className="knopf klein leise" onClick={() => setFrage({ art: "weg", name: a.name, offen: a.offen })}>
                    Entfernen
                  </button>
                ) : undefined
              }
            />
          ))}
          {!testOffen ? <Zeile titel="Testwoche anhängen" untertitel="Kniebeuge, Bankdrücken, Kreuzheben, je ein Tag" onClick={() => setFrage({ art: "test" })} /> : null}
          {jahrMoeglich ? <Zeile titel="Ganzjahresplan starten" untertitel={JAHRESPLAN_WOCHEN + " Wochen: Kraft, Klimmzüge, Sprünge, Skills und Läufe"} onClick={() => setFrage({ art: "jahr" })} /> : null}
        </Gruppe>
      ) : null}
      <Blatt offen={!!frage} onClose={() => setFrage(null)} titel={frage?.art === "weg" ? "„" + (frage.name || "Ohne Abschnitt") + "“ entfernen?" : frage?.art === "jahr" ? "Ganzjahresplan starten?" : "Testwoche anhängen?"}>
        <p className="infokurz">
          {frage?.art === "weg"
            ? "Die " + frage.offen + " offenen Tage dieses Abschnitts fallen aus dem Plan. Erledigte Einheiten und dein Protokoll bleiben."
            : frage?.art === "jahr"
              ? (offenGesamt ? "Die " + offenGesamt + " offenen Tage deines bisherigen Plans fallen weg. " : "") +
                "Dafür kommen " + JAHRESPLAN_WOCHEN + " Wochen mit je fünf Einheiten (A bis E, gedacht für Montag bis Freitag): Kniebeuge, Bankdrücken, Überkopfdrücken und Kreuzheben mit einem schweren Satz und leichteren danach, Klimmzüge viermal die Woche, Sprünge, Skills im Aufwärmen und die Läufe als Hinweis. Alle sechs bis sieben Wochen eine leichtere Woche, keine Testwochen: Dein Maximum berechnet TrainMe jetzt und danach einmal im Quartal aus deinen schweren Sätzen der letzten sechs Wochen. Sprünge und Skills richten sich nach der Deckenhöhe deines Trainingsorts (Profil, Orte). Erledigte Einheiten und dein Protokoll bleiben. Am besten an einem Montag beginnen."
              : "Ans Ende des Plans kommen drei Testtage: Kniebeuge, Bankdrücken und Kreuzheben, je nach dem Aufwärmen ein Satz mit 90 % deines Maximums so oft wie sauber möglich. Daraus schätzt TrainMe deine neuen Maxima."}
        </p>
        <button type="button" className="knopf voll" onClick={() => frage && abschnittAktion(frage)}>
          {frage?.art === "weg" ? "Offene Tage entfernen" : frage?.art === "jahr" ? "Ganzjahresplan starten" : "Testwoche anhängen"}
        </button>
        <button type="button" className="knopf voll leise" onClick={() => setFrage(null)}>
          Abbrechen
        </button>
      </Blatt>
      <Gruppe titel="Eigener Plan" fuss="Je Zeile eine Übung, z. B. „Brücke 3 x 12“, „Wandsitzen 3 x 30 s“, „Kniebeuge 4 x 5 75 %“, „Curl 3 x 10-12, 2 im Tank“. „Tag 1: Name“ beginnt einen Tag, „A1:“ und „A2:“ bilden einen Supersatz.">
        <Zeile titel="Nach dem letzten Tag von vorn" untertitel="Für Pläne, die sich wiederholen, z. B. von der Physiotherapie" rechts={<Schalter an={!!daten.eigenerPlan?.wiederholen} onChange={(an) => props.aendern((d) => void (d.eigenerPlan && (d.eigenerPlan.wiederholen = an)))} />} />
      </Gruppe>
      <Feld titel="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </Feld>
      <Feld titel="Plan">
        <textarea className="plantext" rows={14} value={text} placeholder={"Tag 1: Hüfte\nBrücke 3 x 12\nSeitlage Bein abspreizen 3 x 10 je Seite"} onChange={(e) => setText(e.target.value)} />
      </Feld>
      {vorschau ? (
        <p className="hinweistext klein">
          {vorschau.tage.length} Tage, {vorschau.tage.reduce((n, t) => n + t.uebungen.length, 0)} Übungen.
          {frei.length ? " Ohne Anleitung aus der Übungsdatenbank: " + frei.join(", ") + "." : " Alle Übungen haben eine Anleitung."}
        </p>
      ) : null}
      <button type="button" className="knopf voll" onClick={uebernehmen}>
        Plan speichern
      </button>
      {meldung ? <p className="hinweistext">{meldung}</p> : null}
      {profil.woche.some((t) => t.art === "training") && eigen ? <p className="hinweistext klein">Unter Profil, Trainingswoche kannst du einzelne Trainingstage auf „TrainMe zusätzlich“ stellen: Dort plant TrainMe neben dem Plan eigene Einheiten (in der Reha erst nach der Freigabe).</p> : null}
    </Seite>
  )
}

export function LebensweltSeite(props: { zurueck: Zurueck }) {
  const art = modus()
  const k = kopplung()
  const [adresse, setAdresse] = useState("")
  const [code, setCode] = useState("")
  const [meldung, setMeldung] = useState<string | null>(null)
  const [laeuft, setLaeuft] = useState(false)

  if (art === "eingebettet") {
    const b = bruecke()
    return (
      <Seite titel="Lebenswelt" zurueck={props.zurueck}>
        <p className="hinweistext">TrainMe läuft in deiner Lebenswelt{b?.name ? " (" + b.name + ")" : ""}. Deine Daten liegen in ihrer Datenbank in Home Assistant, XP bucht die Lebenswelt. Mit der gekoppelten TrainMe-App auf dem Handy siehst du dieselben Daten.</p>
      </Seite>
    )
  }
  if (art === "gekoppelt" && k) {
    return (
      <Seite titel="Lebenswelt" zurueck={props.zurueck}>
        <Gruppe fuss="Ohne Netz arbeitet TrainMe weiter und überträgt alles, sobald die Lebenswelt wieder erreichbar ist.">
          <Zeile titel="Gekoppelt" wert={k.name || "verbunden"} />
          <Zeile titel="Adresse" wert={k.adresse.replace(/^https?:\/\//, "")} />
        </Gruppe>
        <button type="button" className="knopf voll leise" onClick={() => {
          kopplungSetzen(null)
          location.reload()
        }}>
          Entkoppeln
        </button>
        <p className="hinweistext klein">Danach zeigt TrainMe wieder die Daten, die nur auf diesem Handy liegen. Die Daten der Lebenswelt bleiben dort.</p>
      </Seite>
    )
  }
  const los = () => {
    setLaeuft(true)
    setMeldung(null)
    koppeln(adresse, code)
      .then(() => location.reload())
      .catch((e: Error) => setMeldung(e.message))
      .finally(() => setLaeuft(false))
  }
  return (
    <Seite titel="Mit Lebenswelt koppeln" zurueck={props.zurueck}>
      <p className="hinweistext">Wer die Lebenswelt in Home Assistant nutzt, kann TrainMe damit koppeln: Training, Plan und Fortschritt liegen dann dort, und die Lebenswelt vergibt die XP. In der Lebenswelt unter „Handy koppeln“ TrainMe wählen und den QR-Code mit der Kamera scannen. Ohne Kamera Adresse und Code hier eingeben.</p>
      <Feld titel="Adresse von Home Assistant" text="Die Adresse, unter der Home Assistant von außen erreichbar ist.">
        <input value={adresse} inputMode="url" placeholder="https://…" onChange={(e) => setAdresse(e.target.value)} />
      </Feld>
      <Feld titel="Code">
        <input value={code} placeholder="8 Zeichen" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
      </Feld>
      <button type="button" className="knopf voll" disabled={laeuft || !adresse.trim() || code.trim().length < 6} onClick={los}>
        {laeuft ? "Kopple …" : "Koppeln"}
      </button>
      {meldung ? <p className="hinweistext warnung">{meldung}</p> : null}
      <p className="hinweistext klein">Deine bisherigen Daten auf diesem Handy bleiben erhalten und kommen nach dem Entkoppeln wieder.</p>
    </Seite>
  )
}
