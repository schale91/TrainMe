// Profil und Einstellungen im iOS-Stil: gruppierte Liste, jeder Punkt öffnet eine eigene Seite.

import { useEffect, useRef, useState } from "react"
import { UEBUNGEN } from "../daten/uebungen/index"
import { SPORTARTEN, positionVon } from "../daten/vorlagen"
import { bildInfo } from "../daten/reha"
import { heute, montagVon } from "../logik/plan"
import { exportieren, importieren } from "../logik/speicher"
import type { Daten, EinmalTermin, Profil as ProfilT } from "../logik/typen"
import { TERMIN_ARTEN, kommendeTermine, terminName } from "../logik/termine"
import { Blatt, Gruppe, Schalter, Seite, Segment, Zeile } from "./ios"
import { BausteinListe } from "./Bausteine"
import { rehaAktiv } from "../logik/reha"
import { benachrichtigungErlauben, overlayErlauben, pauseStarten, pauseStoppen, timerStatus } from "./pausenTimer"
import { AusnahmenEditor, Grunddaten, KoerperEditor, OrteEditor, SportWahl, WocheEditor } from "./Profilteile"
import { dateiTeilen } from "./teilen"
import Feedback from "./Feedback"
import { SymKachel } from "./symbole"
import { gesundheitEinstellungen, gesundheitLesen, gesundheitVerbinden, gesundheitVerfuegbar } from "./gesundheit"
import { ERFAHRUNG, GELENKE, ZIELE } from "./texte"
import JahresplanSeite from "./Jahresplan"
import { phaseInfo, blockNeuStarten, phaseAm } from "../logik/jahresplan"
import type { UpdateInfo } from "../logik/update"
import { RELEASES_SEITE } from "../logik/update"
import { updateSuchen } from "./update"
import { LebensweltSeite, PlanSeite } from "./PlanSeiten"
import EntwurfSeite from "./Entwurf"
import { aenderungsText, positionen, sporte, ziele } from "../logik/auswahl"
import { vorgemerktAnwenden } from "../logik/umstellen"
import { datumText } from "./texte"
import { kopplung, modus } from "./lebenswelt"
import { entwickler, entwicklerSetzen } from "./entwickler"
import { useChatSchluessel } from "./ChatSchluessel"

export type Unterseite = null | "ziel" | "sport" | "orte" | "woche" | "koerper" | "ausnahmen" | "timer" | "sicherung" | "ueber" | "gesundheit" | "feedback" | "jahresplan" | "update" | "plan" | "lebenswelt" | "zusatz" | "termine"

export default function Profil(props: { daten: Daten; profilAendern: (p: ProfilT) => void; ersetzen: (d: Daten) => void; zuruecksetzen: () => void; aendern: (f: (d: Daten) => void) => void; einstufen: () => void; start?: Unterseite; update: UpdateInfo | null; updateGefunden: (u: UpdateInfo | null) => void }) {
  const profil = props.daten.profil!
  const [seite, setSeite] = useState<Unterseite>(props.start || null)
  const [vorOffen, setVorOffen] = useState(false)
  const [blockOffen, setBlockOffen] = useState(false)
  const chat = useChatSchluessel()
  const teil = { profil, aendern: props.profilAendern }
  const zurueck = { text: "Profil", onClick: () => setSeite(null) }

  if (seite === "ziel")
    return (
      <EntwurfSeite titel="Name und Erfahrung" profil={profil} speichern={props.profilAendern} schliessen={() => setSeite(null)}>
        {(p, aendern) => <Grunddaten profil={p} aendern={aendern} />}
      </EntwurfSeite>
    )
  if (seite === "sport")
    return (
      <EntwurfSeite titel="Ziel und Sport" profil={profil} speichern={props.profilAendern} schliessen={() => setSeite(null)}>
        {(p, aendern) => <SportWahl profil={p} aendern={aendern} />}
      </EntwurfSeite>
    )
  if (seite === "orte")
    return (
      <Seite titel="Orte und Geräte" zurueck={zurueck}>
        <OrteEditor {...teil} />
      </Seite>
    )
  if (seite === "termine")
    return (
      <Seite titel="Lauf oder Wettkampf" zurueck={zurueck}>
        <TermineSeite daten={props.daten} aendern={props.aendern} />
      </Seite>
    )
  if (seite === "woche")
    return (
      <Seite titel="Trainingswoche" zurueck={zurueck}>
        <WocheEditor {...teil} />
      </Seite>
    )
  if (seite === "koerper" || seite === "ausnahmen")
    return (
      <Seite titel="Körper" zurueck={zurueck}>
        <KoerperEditor {...teil} />
        <h3 className="gruppentitel">Übungen, die du nicht machst</h3>
        <AusnahmenEditor {...teil} />
      </Seite>
    )
  if (seite === "zusatz")
    return (
      <Seite titel="Zusatzeinheiten" zurueck={zurueck}>
        <BausteinListe daten={props.daten} aendern={props.aendern} />
      </Seite>
    )
  if (seite === "timer") return <TimerSeite zurueck={zurueck} toene={profil.toene} />
  if (seite === "sicherung") return <Sicherung daten={props.daten} ersetzen={props.ersetzen} zuruecksetzen={props.zuruecksetzen} zurueck={zurueck} />
  if (seite === "ueber") return <Ueber zurueck={zurueck} profil={profil} />
  if (seite === "feedback") return <Feedback zurueck={zurueck} />
  if (seite === "jahresplan") return <JahresplanSeite profil={profil} heute={heute()} aendern={props.profilAendern} zurueck={zurueck} />
  if (seite === "update") return <UpdateSeite update={props.update} gefunden={props.updateGefunden} zurueck={zurueck} />
  if (seite === "gesundheit") return <GesundheitSeite daten={props.daten} aendern={props.aendern} zurueck={zurueck} />
  if (seite === "plan") return <PlanSeite daten={props.daten} aendern={props.aendern} zurueck={zurueck} />
  if (seite === "lebenswelt") return <LebensweltSeite zurueck={zurueck} />

  const zielText = ziele(profil).map((z) => ZIELE.find((x) => x.id === z)?.name).join(", ")
  const sportText = sporte(profil).map((s) => (s === "reha" && profil.reha?.bilder.length ? profil.reha.bilder.map((b) => bildInfo(b.id).name).join(", ") : SPORTARTEN.find((x) => x.id === s)?.name) + (s === "football" && positionen(profil).length ? " (" + positionen(profil).map((id) => positionVon(id)?.kurz).join(", ") + ")" : "")).join(", ")
  const vorgemerkt = profil.vorgemerkt
  const tage = profil.woche.filter((t) => t.art === "training").length
  const phase = phaseAm(profil, heute())
  const beschwerden = profil.beschwerden.map((b) => GELENKE.find((g) => g.id === b.gelenk)?.name).join(", ")

  const eigen = profil.planart === "eigen"
  const reha = rehaAktiv(profil)
  return (
    <Seite titel="Profil" untertitel={profil.name || undefined}>
      <Gruppe titel="Über dich">
        <Zeile symbol={<SymKachel name="medaille" />} titel="Name und Erfahrung" wert={ERFAHRUNG.find((e) => e.id === profil.erfahrung)?.name} onClick={() => setSeite("ziel")} />
        <Zeile symbol={<SymKachel name={sporte(profil).indexOf("golf") >= 0 ? "golf" : sporte(profil).indexOf("reha") >= 0 ? "herz" : "hantel"} />} titel="Ziel und Sport" untertitel={sportText + " · " + zielText} onClick={() => setSeite("sport")} />
        <Zeile symbol={<SymKachel name="pflaster" />} titel="Körper" untertitel={(beschwerden ? "Beschwerden: " + beschwerden : "Keine Beschwerden") + " · " + (profil.ausgeschlossen.length ? profil.ausgeschlossen.length + " Übungen ausgelassen" : "keine Übung ausgelassen")} onClick={() => setSeite("koerper")} />
      </Gruppe>
      <Gruppe titel="Dein Plan" fuss={eigen ? "Mit eigenem Plan gibt der Plan Tage und Übungen vor. Kraftwerte zählen weiter für Prozentangaben." : "Ein Block hat 4 Aufbauwochen und eine Entlastungswoche. Nach Urlaub oder Krankheit einen neuen Block starten: Die laufende Phase beginnt von vorn, der Jahresplan rückt nach hinten."}>
        <Zeile symbol={<SymKachel name="bausteine" />} titel="Trainingsplan" wert={eigen ? props.daten.eigenerPlan?.name || "Eigener Plan" : "TrainMe plant"} onClick={() => setSeite("plan")} />
        <Zeile symbol={<SymKachel name="kalender" />} titel="Trainingswoche" wert={tage + " Trainingstage"} onClick={() => setSeite("woche")} />
        <Zeile symbol={<SymKachel name="haus" />} titel="Orte und Geräte" wert={profil.orte.map((o) => o.name).join(", ")} onClick={() => setSeite("orte")} />
        <Zeile symbol={<SymKachel name="ziel" />} titel="Lauf oder Wettkampf" untertitel="An dem Tag und am Tag davor keine Beinübungen" wert={kommendeTermine(props.daten, heute())[0] ? datumText(kommendeTermine(props.daten, heute())[0].datum) : "keiner"} onClick={() => setSeite("termine")} />
        <Zeile symbol={<SymKachel name="puls" />} titel="Zusatzeinheiten" untertitel="z. B. morgens laufen, zusätzlich oder statt Kraft" wert={profil.bausteine?.length ? String(profil.bausteine.length) : "keine"} onClick={() => setSeite("zusatz")} />
        {!eigen ? <Zeile symbol={<SymKachel name="kalender" />} titel="Jahresplan" wert={phase ? phaseInfo(phase, profil.sport).name : "festlegen"} onClick={() => setSeite("jahresplan")} /> : null}
        {vorgemerkt ? (
          <Zeile
            symbol={<SymKachel name="wiederholen" />}
            titel={"Vorgemerkt ab " + datumText(vorgemerkt.ab)}
            untertitel={aenderungsText(profil, { ...profil, ...vorgemerkt.aenderung })}
            onClick={() => setVorOffen(true)}
          />
        ) : null}
        <Zeile symbol={<SymKachel name="ziel" />} titel="Kraft und Beweglichkeit neu messen" untertitel={props.daten.einstufung?.kraft ? "zuletzt " + props.daten.einstufung.kraft.split("-").reverse().join(".") : "noch nicht erledigt"} onClick={props.einstufen} />
        {!eigen ? <Zeile symbol={<SymKachel name="wiederholen" />} titel="Neuen Block starten" untertitel="z. B. nach Urlaub oder Krankheit" onClick={() => setBlockOffen(true)} /> : null}
      </Gruppe>
      <Gruppe titel="Im Training">
        <Zeile titel="Aufwärmsätze" untertitel={profil.aufwaermen === "grosse_vier" ? "Bei Kniebeuge, Bankdrücken, Überkopfdrücken und Kreuzheben mit Langhantel" : "Bei der ersten Hauptübung des Tages, bis zum Arbeitsgewicht"} />
        <div className="segmentzeile">
          <Segment
            werte={[
              { id: "plan", name: "Erste Übung" },
              { id: "grosse_vier", name: "Große Vier" },
            ]}
            wert={profil.aufwaermen || "plan"}
            onChange={(x) => props.aendern((d) => void (d.profil!.aufwaermen = x))}
          />
        </div>
        <Zeile titel="Aufräumen am Ende" untertitel={profil.aufraeumen_min ? "Countdown nach dem letzten Satz, erst dann lässt sich das Training beenden" : "Aus: Training beenden geht sofort"} />
        <div className="segmentzeile">
          <Segment
            werte={[
              { id: "0", name: "Aus" },
              { id: "3", name: "3 min" },
              { id: "5", name: "5 min" },
              { id: "10", name: "10 min" },
            ]}
            wert={String(profil.aufraeumen_min || 0)}
            onChange={(x) => props.aendern((d) => void (d.profil!.aufraeumen_min = Number(x) || undefined))}
          />
        </div>
        <Zeile titel="Wochenjournal" untertitel="Vier kurze Fragen am letzten Trainingstag der Woche, Pflicht mit Überspringen" rechts={<Schalter an={!!profil.wochenjournal} label="Wochenjournal" onChange={(an) => props.aendern((d) => void (d.profil!.wochenjournal = an ? heute() : undefined))} />} />
        {!reha ? <Zeile titel="Krankheit" untertitel="„Ich bin krank“ auf Heute: Hals-Check, Pause, Rückkehr in Stufen" rechts={<Schalter an={!!profil.krankheit} label="Krankheit" onChange={(an) => props.aendern((d) => void (d.profil!.krankheit = an || undefined))} />} /> : null}
        <Zeile titel="Töne" untertitel="Glocke am Pausenende statt des Systemtons, Hantelscheiben beim Bestwert" rechts={<Schalter an={profil.toene !== false} label="Töne" onChange={(an) => props.aendern((d) => void (d.profil!.toene = an ? undefined : false))} />} />
        <Zeile symbol={<SymKachel name="stoppuhr" />} titel="Pausentimer" untertitel="Benachrichtigung und schwebende Uhr" onClick={() => setSeite("timer")} />
      </Gruppe>
      <Gruppe titel="App">
        <Zeile symbol={<SymKachel name="haus" />} titel="Lebenswelt" wert={modus() === "eingebettet" ? "eingebettet" : kopplung() ? "gekoppelt" : "nicht gekoppelt"} onClick={() => setSeite("lebenswelt")} />
        {chat.zeile}
        <Zeile symbol={<SymKachel name="herz" />} titel="Gesundheitsdaten" wert={props.daten.gesundheit?.verbunden ? "verbunden" : "aus"} onClick={() => setSeite("gesundheit")} />
        <Zeile symbol={<SymKachel name="archiv" />} titel="Sicherung" onClick={() => setSeite("sicherung")} />
        {modus() === "eingebettet" ? null : <Zeile symbol={<SymKachel name="import" />} titel="App-Update" wert={props.update ? props.update.version + " verfügbar" : "Version " + __VERSION__} onClick={() => setSeite("update")} />}
        <Zeile symbol={<SymKachel name="sprechblase" />} titel="Feedback, Fehler, Ideen" onClick={() => setSeite("feedback")} />
        <Zeile symbol={<SymKachel name="info" />} titel="Über TrainMe und Quellen" onClick={() => setSeite("ueber")} />
      </Gruppe>
      {chat.blatt}
      <Blatt offen={blockOffen} onClose={() => setBlockOffen(false)} titel="Neuen Block starten?">
        <p className="infokurz">Ab dieser Woche beginnt ein neuer Block mit 4 Aufbauwochen und einer Entlastungswoche. Die laufende Phase startet von vorn, der Jahresplan rückt nach hinten. Sinnvoll nach Urlaub oder Krankheit.</p>
        <button
          type="button"
          className="knopf voll"
          onClick={() => {
            props.profilAendern(blockNeuStarten(profil, montagVon(heute())))
            setBlockOffen(false)
          }}
        >
          Neuen Block ab dieser Woche
        </button>
        <button type="button" className="knopf voll leise" onClick={() => setBlockOffen(false)}>
          Abbrechen
        </button>
      </Blatt>
      <Blatt offen={vorOffen} onClose={() => setVorOffen(false)} titel="Vorgemerkte Änderung">
        {vorgemerkt ? (
          <>
            <p className="infokurz">
              Ab {datumText(vorgemerkt.ab)} gilt: {aenderungsText(profil, { ...profil, ...vorgemerkt.aenderung })}. Bis dahin bleibt der Plan, wie er ist.
            </p>
            <button
              type="button"
              className="knopf voll"
              onClick={() => {
                props.profilAendern(vorgemerktAnwenden(profil, heute(), true))
                setVorOffen(false)
              }}
            >
              Schon ab jetzt übernehmen
            </button>
            <button
              type="button"
              className="knopf voll leise"
              onClick={() => {
                props.profilAendern({ ...profil, vorgemerkt: undefined })
                setVorOffen(false)
              }}
            >
              Verwerfen
            </button>
          </>
        ) : null}
      </Blatt>
    </Seite>
  )
}

/** Einzelne Termine wie Laufprüfung oder Wettkampf: eintragen und löschen */
function TermineSeite(props: { daten: Daten; aendern: (f: (d: Daten) => void) => void }) {
  const [datum, setDatum] = useState("")
  const [art, setArt] = useState<EinmalTermin["art"]>("lauf")
  const [name, setName] = useState("")
  const kommend = kommendeTermine(props.daten, heute())
  const neu = () => {
    if (!datum) return
    props.aendern((d) => void (d.termine = [...(d.termine || []).filter((t) => t.datum >= heute()), { datum, art, ...(name.trim() ? { name: name.trim() } : {}) }]))
    setDatum("")
    setName("")
  }
  return (
    <>
      <Gruppe titel="Kommende Termine" fuss="Am Tag selbst und am Tag davor plant TrainMe keine Beinübungen und keine Sprünge. Krafttraining für die Beine verschlechtert die Laufleistung für etwa 24 bis 48 Stunden (Doma et al. 2017).">
        {kommend.length ? (
          kommend.map((t) => (
            <Zeile
              key={t.datum + t.art}
              titel={terminName(t)}
              untertitel={datumText(t.datum)}
              rechts={
                <button type="button" className="textknopf" onClick={() => window.confirm(terminName(t) + " am " + datumText(t.datum) + " löschen?") && props.aendern((d) => void (d.termine = (d.termine || []).filter((x) => !(x.datum === t.datum && x.art === t.art))))}>
                  Löschen
                </button>
              }
            />
          ))
        ) : (
          <Zeile titel="Noch kein Termin eingetragen" />
        )}
      </Gruppe>
      <Gruppe titel="Neuer Termin">
        <div className="terminneu">
          <Segment werte={TERMIN_ARTEN} wert={art} onChange={setArt} />
          <input type="date" aria-label="Datum" value={datum} min={heute()} onChange={(e) => setDatum(e.target.value)} />
          <input type="text" aria-label="Name, zum Beispiel Laufprüfung" placeholder="Name, z. B. Laufprüfung (freiwillig)" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="knopf voll" disabled={!datum} onClick={neu}>
            Eintragen
          </button>
        </div>
      </Gruppe>
    </>
  )
}

function TimerSeite(props: { zurueck: { text: string; onClick: () => void }; toene?: boolean }) {
  const [status, setStatus] = useState<{ nativ: boolean; overlay: boolean; benachrichtigung: boolean } | null>(null)
  const [test, setTest] = useState(false)
  const pruefen = () => void timerStatus().then(setStatus)
  // Testpause: prüft Benachrichtigung und schwebende Uhr ohne Training, es wird nichts gespeichert
  const testStarten = () => {
    void pauseStarten(Date.now() + 20_000, "Testpause", "Nur ein Test, es wird nichts gespeichert", props.toene !== false)
    setTest(true)
  }
  const testStoppen = () => {
    void pauseStoppen()
    setTest(false)
  }
  useEffect(() => {
    pruefen()
    const zurueck = () => document.visibilityState === "visible" && pruefen()
    document.addEventListener("visibilitychange", zurueck)
    return () => document.removeEventListener("visibilitychange", zurueck)
  }, [])
  return (
    <Seite titel="Pausentimer" zurueck={props.zurueck}>
      <p className="hinweistext">Nach jedem abgehakten Satz läuft die Pause. Sie läuft weiter, wenn du TrainMe verlässt, zum Beispiel für YouTube. Am Ende klingelt und vibriert es.</p>
      {status && !status.nativ ? <p className="hinweistext">Im Browser läuft der Timer nur, solange TrainMe offen ist. In der Android-App geht mehr.</p> : null}
      <Gruppe titel="Anzeigen" fuss="„Über anderen Apps“ zeigt eine kleine, verschiebbare Uhr über allem, auch über Videos. Android fragt dafür einmal nach der Erlaubnis „Über anderen Apps einblenden“. Antippen der Uhr öffnet TrainMe.">
        <Zeile titel="Benachrichtigung mit Restzeit" untertitel="Auch auf dem Sperrbildschirm" rechts={<Schalter an={!!status?.benachrichtigung} onChange={() => void benachrichtigungErlauben().then(pruefen)} label="Benachrichtigung" />} />
        <Zeile titel="Über anderen Apps" untertitel="Schwebende Uhr, z. B. über YouTube" rechts={<Schalter an={!!status?.overlay} onChange={() => void overlayErlauben()} label="Über anderen Apps" />} />
      </Gruppe>
      {status?.nativ || modus() === "eingebettet" ? (
        <Gruppe titel="Testen" fuss="Startet eine Pause von 20 Sekunden, ganz ohne Training; es wird nichts gespeichert. Danach TrainMe verlassen, zum Beispiel zum Startbildschirm oder zu YouTube: Die Uhr sollte schweben, die Benachrichtigung die Restzeit zeigen, und am Ende klingelt und vibriert es.">
          {test ? (
            <Zeile symbol={<SymKachel name="stoppuhr" />} titel="Testpause stoppen" onClick={testStoppen} pfeil={false} />
          ) : (
            <Zeile symbol={<SymKachel name="stoppuhr" />} titel="Testpause starten (20 s)" onClick={testStarten} pfeil={false} />
          )}
        </Gruppe>
      ) : null}
    </Seite>
  )
}

function Sicherung(props: { daten: Daten; ersetzen: (d: Daten) => void; zuruecksetzen: () => void; zurueck: { text: string; onClick: () => void } }) {
  const datei = useRef<HTMLInputElement>(null)
  const [meldung, setMeldung] = useState("")
  return (
    <Seite titel="Sicherung" zurueck={props.zurueck}>
      <Gruppe fuss="Deine Daten liegen nur auf diesem Handy. Ohne Sicherung sind sie beim Deinstallieren oder Handywechsel weg.">
        <Zeile
          symbol={<SymKachel name="export" />}
          titel="Sicherung erstellen"
          onClick={() =>
            dateiTeilen("TrainMe-Sicherung-" + heute() + ".json", exportieren(props.daten))
              .then((ok) => ok && setMeldung("Sicherung erstellt."))
              .catch((e) => setMeldung("Hat nicht geklappt: " + String(e?.message || e)))
          }
        />
        <Zeile symbol={<SymKachel name="import" />} titel="Sicherung laden" onClick={() => datei.current?.click()} />
      </Gruppe>
      <input
        ref={datei}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try {
            const d = importieren(await f.text())
            if (confirm("Alle aktuellen Daten durch die Sicherung ersetzen?")) {
              props.ersetzen(d)
              setMeldung("Sicherung geladen.")
            }
          } catch (err) {
            setMeldung("Keine gültige TrainMe-Sicherung: " + String((err as Error).message))
          }
          e.target.value = ""
        }}
      />
      {meldung ? <p className="hinweistext">{meldung}</p> : null}
      <Gruppe titel="Zurücksetzen" fuss="Löscht Profil, Protokoll und Tests auf diesem Handy.">
        <Zeile
          titel="Alles löschen"
          gefahr
          pfeil={false}
          onClick={() => {
            if (confirm("Wirklich alles löschen? Ohne Sicherung lässt sich das nicht rückgängig machen.")) props.zuruecksetzen()
          }}
        />
      </Gruppe>
    </Seite>
  )
}

function Ueber(props: { zurueck: { text: string; onClick: () => void }; profil: ProfilT }) {
  const sp = sporte(props.profil)
  const golf = sp.indexOf("golf") >= 0
  // Je gewählter Sportart ein Satz, was der Plan dafür tut
  const SPORT_SATZ: Record<string, string> = {
    golf: "Golf: Rotation, Schnellkraft, Hüfte und Brustwirbelsäule.",
    fussball: "Fußball: keine schweren Beine vor dem Spiel, Vorbeugung für Beinbeuger und Adduktoren.",
  }
  const sportSaetze = sp.map((s) => SPORT_SATZ[s]).filter(Boolean)
  return (
    <Seite titel="Über TrainMe" zurueck={props.zurueck}>
      <Gruppe fuss={"Version " + __VERSION__ + " · offline, ohne Konto, ohne Werbung"}>
        <Zeile titel="Übungen in der Datenbank" wert={String(UEBUNGEN.length)} />
        {golf ? <Zeile titel="Golf-Übungen" wert={String(UEBUNGEN.filter((u) => u.golf).length)} /> : null}
      </Gruppe>
      <Gruppe titel="Wie TrainMe plant">
        <Zeile titel="Jahresplan" untertitel="Jeder Block hat eine Phase: Grundlage, Kraft, Schnellkraft vor der Saison, Erhalt in der Saison, danach Übergang." />
        <Zeile titel="Blöcke mit Entlastung" untertitel="4 Aufbauwochen, dann eine leichtere Woche. Die Reserve (RIR) sinkt im Block, wie in evidenzbasierten Programmen, etwa von Jeff Nippard." />
        <Zeile titel="Steigerung" untertitel="Doppelte Progression, RIR-Steuerung über das geschätzte Maximum (Epley-Formel), Gewichte immer auf deine echten Stufen gerundet." />
        {sportSaetze.length ? <Zeile titel="Sport" untertitel={sportSaetze.join(" ")} /> : null}
      </Gruppe>
      <Gruppe titel="Quellen">
        <Zeile titel="Zourdos et al. 2016" untertitel="RIR-Skala, Journal of Strength and Conditioning Research" />
        <Zeile titel="Helms et al. 2016" untertitel="RIR in der Praxis, Strength and Conditioning Journal" />
        <Zeile titel="Robinson et al. 2024" untertitel="Nähe zum Versagen, Kraft und Muskelaufbau, Sports Medicine" />
        <Zeile titel="Schoenfeld et al. 2017" untertitel="Trainingsvolumen und Muskelaufbau, Journal of Sports Sciences" />
        <Zeile titel="Bell et al. 2023" untertitel="Entlastungswochen, Sports Medicine Open" />
        <Zeile titel="ACSM Position Stand 2009" untertitel="Pausen: 2 bis 3 min bei schweren Grundübungen, 1 bis 2 min bei Ergänzungen, Medicine and Science in Sports and Exercise" />
        <Zeile titel="Grgic et al. 2018" untertitel="Pausenlänge und Kraftzuwachs, Sports Medicine" />
        <Zeile titel="Issurin 2010" untertitel="Blockperiodisierung, Sports Medicine" />
        <Zeile titel="Rønnestad et al. 2011" untertitel="Krafterhalt in der Saison, Journal of Strength and Conditioning Research" />
        {golf ? <Zeile titel="Ehlert 2020" untertitel="Krafttraining und Golfleistung, Journal of Sports Sciences" /> : null}
        {sp.indexOf("fussball") >= 0 ? <Zeile titel="van der Horst et al. 2015, Harøy et al. 2019" untertitel="Verletzungsvorbeugung im Fußball" /> : null}
        <Zeile titel="Kenney (kenney.nl)" untertitel="Rangabzeichen und Töne (Glocke, Hantelscheiben), frei nutzbar unter CC0" />
        <Zeile titel="Titleist Performance Institute" untertitel={golf ? "Golf-Screening, mytpi.com" : "Orientierungswerte für einige Beweglichkeitstests, mytpi.com"} />
      </Gruppe>
      <p className="hinweistext">TrainMe nimmt bei Beschwerden Rücksicht, ersetzt aber keine ärztliche oder physiotherapeutische Behandlung.</p>
    </Seite>
  )
}

function GesundheitSeite(props: { daten: Daten; aendern: (f: (d: Daten) => void) => void; zurueck: { text: string; onClick: () => void } }) {
  const g = props.daten.gesundheit
  const [meldung, setMeldung] = useState("")
  const [laeuft, setLaeuft] = useState(false)
  const aktualisieren = async () => {
    setLaeuft(true)
    try {
      const tage = await gesundheitLesen(14)
      props.aendern((d) => {
        d.gesundheit = { verbunden: true, tage: { ...(d.gesundheit?.tage || {}), ...tage } }
      })
      setMeldung(Object.keys(tage).length ? "Aktualisiert." : "Verbunden, aber noch keine Werte gefunden. Zeichnet eine Uhr oder App (z. B. Garmin Connect, Samsung Health, Google Fit) in Health Connect auf?")
    } catch (e) {
      setMeldung("Lesen hat nicht geklappt: " + String((e as Error).message || e))
    }
    setLaeuft(false)
  }
  const verbinden = async () => {
    const v = await gesundheitVerfuegbar()
    if (!v.ok) {
      setMeldung((v.grund || "Health Connect ist nicht verfügbar") + ". Ab Android 14 ist Health Connect eingebaut, sonst im Play Store „Health Connect“ installieren.")
      return
    }
    try {
      const ok = await gesundheitVerbinden()
      if (!ok) {
        setMeldung("Keine Berechtigung erteilt.")
        return
      }
      await aktualisieren()
    } catch (e) {
      setMeldung("Verbinden hat nicht geklappt: " + String((e as Error).message || e))
    }
  }
  const tage = Object.entries(g?.tage || {})
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 7)
  return (
    <Seite titel="Gesundheitsdaten" zurueck={props.zurueck}>
      <p className="hinweistext">TrainMe liest über Health Connect Schritte, Schlaf, Ruhepuls und HRV, zum Beispiel von deiner Garmin-Uhr, Samsung Health oder Google Fit. Die Werte bleiben auf dem Handy und dienen nur für Hinweise zur Tagesform.</p>
      <Gruppe>
        <Zeile titel="Mit Health Connect verbinden" untertitel={g?.verbunden ? "Verbunden" : "Nur lesen, nichts wird geschrieben"} rechts={<Schalter an={!!g?.verbunden} onChange={(an) => (an ? void verbinden() : props.aendern((d) => void (d.gesundheit = { verbunden: false, tage: {} })))} label="Health Connect" />} />
        {g?.verbunden ? <Zeile titel={laeuft ? "Lese …" : "Jetzt aktualisieren"} onClick={() => void aktualisieren()} pfeil={false} /> : null}
        <Zeile titel="Berechtigungen in Health Connect" onClick={() => void gesundheitEinstellungen().catch(() => setMeldung("Health Connect lässt sich hier nicht öffnen."))} />
      </Gruppe>
      {meldung ? <p className="hinweistext">{meldung}</p> : null}
      {tage.length ? (
        <Gruppe titel="Letzte Tage">
          {tage.map(([d, w]) => (
            <Zeile
              key={d}
              titel={d.split("-").reverse().join(".")}
              untertitel={[w.schritte !== undefined ? w.schritte.toLocaleString("de-DE") + " Schritte" : "", w.schlaf_min !== undefined ? "Schlaf " + Math.floor(w.schlaf_min / 60) + " h " + (w.schlaf_min % 60) + " min" : "", w.ruhepuls ? "Ruhepuls " + w.ruhepuls : "", w.hrv ? "HRV " + w.hrv : ""].filter(Boolean).join(" · ") || "keine Werte"}
            />
          ))}
        </Gruppe>
      ) : null}
    </Seite>
  )
}

function UpdateSeite(props: { update: UpdateInfo | null; gefunden: (u: UpdateInfo | null) => void; zurueck: { text: string; onClick: () => void } }) {
  // Siebenmal auf „Installiert“ tippen schaltet den Entwicklermodus frei (wie bei Android)
  const [dev, setDev] = useState(entwickler)
  const tipps = useRef<number[]>([])
  const tippen = () => {
    const jetzt = Date.now()
    tipps.current = [...tipps.current.filter((t) => jetzt - t < 3000), jetzt]
    if (tipps.current.length >= 7 && !dev) {
      tipps.current = []
      entwicklerSetzen(true)
      setDev(true)
    }
  }
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState("")
  const u = props.update
  const suchen = () => {
    setLaeuft(true)
    setMeldung("")
    updateSuchen(true)
      .then((neu) => {
        props.gefunden(neu)
        if (!neu) setMeldung(__BUILD__ ? "Du hast die neueste Version." : "Diese Version wurde nicht über GitHub gebaut und sucht keine Updates.")
      })
      .catch(() => setMeldung("Keine Verbindung zu GitHub. Später noch einmal versuchen."))
      .finally(() => setLaeuft(false))
  }
  return (
    <Seite titel="App-Update" zurueck={props.zurueck}>
      <Gruppe>
        <Zeile titel="Installiert" wert={__VERSION__ + (__KANAL__ === "vorschau" ? " (Vorschau)" : "")} onClick={tippen} pfeil={false} />
        <Zeile titel="Neueste" wert={u ? u.version + (u.vorschau ? " (Vorschau)" : "") : "keine neuere"} />
        <Zeile titel={laeuft ? "Suche …" : "Nach Updates suchen"} onClick={laeuft ? undefined : suchen} pfeil={false} />
      </Gruppe>
      {meldung ? <p className="hinweistext">{meldung}</p> : null}
      {dev ? (
        <Gruppe titel="Entwicklermodus" fuss="Nur auf diesem Gerät. Zeigt Prüfwerkzeuge, z. B. den Schalter „Gelenke“ an der Dehnfigur.">
          <Zeile titel="Entwicklermodus" rechts={<Schalter an={dev} onChange={(an) => { entwicklerSetzen(an); setDev(an) }} label="Entwicklermodus" />} />
        </Gruppe>
      ) : null}
      {u ? (
        <>
          <a className="knopf voll gross" href={u.apk} target="_blank" rel="noreferrer">
            Version {u.version} herunterladen
          </a>
          <Gruppe titel="So geht es" fuss="Deine Daten bleiben erhalten: Das Update wird einfach über die alte Version installiert.">
            <Zeile titel="1. Herunterladen" untertitel="Der Link öffnet den Browser (am besten Chrome), dort lädt die APK." />
            <Zeile titel="2. Öffnen" untertitel="Benachrichtigung „Download abgeschlossen“ antippen oder im Ordner Downloads öffnen." />
            <Zeile titel="3. Installieren" untertitel="Beim ersten Mal fragt Android, ob der Browser Apps installieren darf: erlauben." />
          </Gruppe>
          {u.notizen ? (
            <Gruppe titel={"Neu in " + u.version}>
              <p className="updatenotizen">{u.notizen}</p>
            </Gruppe>
          ) : null}
        </>
      ) : null}
      <p className="hinweistext klein">
        Alle Versionen: <a href={RELEASES_SEITE} target="_blank" rel="noreferrer">GitHub Releases</a>. TrainMe sucht beim Start höchstens alle 6 Stunden nach Updates, nur mit Internet.
      </p>
    </Seite>
  )
}
