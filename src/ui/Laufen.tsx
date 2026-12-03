// „Jetzt laufen“: der passende Lauf für heute mit Einstellung für die Uhr, dazu wie oft du gerade läufst, Erholung,
// Technik und die letzten Läufe. Ohne Uhr trägst du Läufe selbst ein. Ziel und Prüfung stellst du unter Profil ein.

import { useState } from "react"
import { heute } from "../logik/plan"
import { laufstand, sollZeit, tempoText, zeitLesen, zeitText, aktuelleForm, alleLaeufe } from "../logik/laufen"
import type { Daten, Lauf, LaufArt, Laufeinstellung } from "../logik/typen"
import { Blatt, Gruppe, Seite, Zeile } from "./ios"
import { Chips, Feld } from "./teile"
import { datumText } from "./texte"
import { Sym } from "./symbole"

type Zurueck = { text: string; onClick: () => void }

const km = (m: number) => String(Math.round(m / 100) / 10).replace(".", ",")

export default function Laufen(props: { daten: Daten; aendern: (f: (d: Daten) => void) => void; zurueck: () => void; zumZiel: () => void }) {
  const tag = heute()
  const st = laufstand(props.daten, tag)
  const e = st.empfehlung
  const [eintragen, setEintragen] = useState(false)
  const ziel = props.daten.lauf?.ziel
  const pr = props.daten.lauf?.pruefung
  const erh = st.erholung
  const garmin = props.daten.gesundheit?.garmin
  return (
    <Seite titel="Jetzt laufen" untertitel={e.art === "pause" ? "Heute empfohlen: Pause" : "Heute passt: " + e.titel} zurueck={{ text: "Heute", onClick: props.zurueck }}>
      <div className={"heutekarte ruhig laufkarte" + (e.art === "pause" ? " pause" : "")}>
        <span className="heutetitel">
          <Sym name={e.art === "pause" ? "mond" : "puls"} groesse={26} />
          {e.titel}
          {e.minuten ? <small className="laufdauer">etwa {e.minuten} min</small> : null}
        </span>
        <ol className="laufablauf">
          {e.ablauf.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ol>
        {e.tempo || e.puls ? (
          <div className="laufwerte">
            {e.tempo ? (
              <span>
                <small>Tempo</small>
                <b>
                  {tempoText(e.tempo.von)} bis {tempoText(e.tempo.bis)} /km
                </b>
              </span>
            ) : null}
            {e.puls ? (
              <span>
                <small>Puls</small>
                <b>{e.puls.von ? e.puls.von + " bis " + e.puls.bis : "unter " + e.puls.bis}</b>
              </span>
            ) : null}
          </div>
        ) : null}
        {e.warum.length ? (
          <p className="heutevorschau">
            <b>Warum: </b>
            {e.warum.join(" ")}
          </p>
        ) : null}
        {e.alternative ? <p className="heutevorschau">{e.alternative}</p> : null}
      </div>

      {e.uhr.length ? (
        <Gruppe titel="Einstellung auf der Uhr">
          <ol className="laufuhr">
            {e.uhr.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        </Gruppe>
      ) : null}

      <Gruppe titel="Wie oft du gerade läufst">
        {st.rhythmus.map((x, i) => (
          <p key={i} className="laufzeile">
            {x}
          </p>
        ))}
        <Zeile titel="Letzte 7 Tage" wert={st.haeufigkeit.tage7 + (st.haeufigkeit.tage7 === 1 ? " Lauf · " : " Läufe · ") + km(st.haeufigkeit.km7 * 1000) + " km"} />
        <Zeile titel="Letzter Lauf" wert={st.haeufigkeit.letzter ? (st.haeufigkeit.tageSeit === 0 ? "heute" : st.haeufigkeit.tageSeit === 1 ? "gestern" : "vor " + st.haeufigkeit.tageSeit + " Tagen") : "noch keiner"} />
        <Zeile titel="Form über 5 km (geschätzt)" untertitel={st.form ? "aus " + km(st.form.aus.distanz_m) + " km am " + datumText(st.form.aus.datum) : undefined} wert={st.form ? zeitText(st.form.zeit_s) : "noch offen"} />
      </Gruppe>

      <Gruppe titel="Ziel" fuss="Ziel und Prüfung stellst du unter Profil, Dein Plan, Laufziel ein. Vor der Prüfung wird der Plan von selbst ruhiger.">
        <Zeile titel={ziel ? km(ziel.distanz_m) + " km in " + zeitText(ziel.zeit_s) : "Noch kein Ziel"} untertitel={ziel ? "bis " + datumText(ziel.datum) + (st.soll ? " · heute im Soll: " + zeitText(st.soll) : "") : "Zum Beispiel 5 km unter 25 Minuten"} onClick={props.zumZiel} />
        {pr ? <Zeile titel={(pr.name || "Prüfung") + ": " + km(pr.distanz_m) + " km unter " + zeitText(pr.zeit_s)} untertitel={datumText(pr.datum) + (st.bisPruefung !== undefined ? (st.bisPruefung === 0 ? " · heute" : " · in " + st.bisPruefung + " Tagen") : " · vorbei")} onClick={props.zumZiel} /> : null}
      </Gruppe>

      {erh ? (
        <Gruppe titel="Erholung laut Uhr" fuss={garmin?.stand ? "Stand " + garmin.stand.slice(11, 16) + " Uhr. Die Uhr gleicht über Garmin Connect mit Home Assistant ab." : undefined}>
          {erh.stunden !== undefined ? <Zeile titel="Erholungszeit" wert={erh.stunden > 0 ? Math.round(erh.stunden) + " h" : "erholt"} /> : null}
          {erh.bereitschaft !== undefined ? <Zeile titel="Trainingsbereitschaft" wert={String(erh.bereitschaft)} /> : null}
          {erh.hrv_status ? <Zeile titel="HRV" wert={/balanced/i.test(erh.hrv_status) && !/un/i.test(erh.hrv_status) ? "ausgeglichen" : /unbalanced/i.test(erh.hrv_status) ? "unausgeglichen" : erh.hrv_status} /> : null}
          {st.schwelle ? <Zeile titel="Puls an der Laktatschwelle" wert={String(st.schwelle)} /> : null}
        </Gruppe>
      ) : null}

      {st.technik.length ? (
        <Gruppe titel="Technik">
          {st.technik.map((x, i) => (
            <p key={i} className="laufzeile">
              {x}
            </p>
          ))}
        </Gruppe>
      ) : null}

      <Gruppe titel="Letzte Läufe" fuss={garmin ? "Läufe der Uhr kommen über die Lebenswelt. Ohne Uhr trägst du sie selbst ein." : "Trag deine Läufe nach dem Laufen ein, dann passt die Empfehlung."}>
        {st.laeufe.slice(0, 8).map((l, i) => (
          <Zeile
            key={(l.start || l.datum) + i}
            titel={km(l.distanz_m) + " km in " + zeitText(l.dauer_s)}
            untertitel={datumText(l.datum) + " · " + tempoText(l.dauer_s / (l.distanz_m / 1000)) + " /km" + (l.puls ? " · Puls " + l.puls : "") + (l.quelle === "eigen" ? " · eingetragen" : "")}
            onClick={l.quelle === "eigen" ? () => props.aendern((d) => void (d.lauf = { ...(d.lauf || {}), eigene: (d.lauf?.eigene || []).filter((x) => !(x.datum === l.datum && x.distanz_m === l.distanz_m && x.dauer_s === l.dauer_s)) })) : undefined}
            rechts={l.quelle === "eigen" ? <small className="zeilenunter">löschen</small> : undefined}
            pfeil={false}
          />
        ))}
        {!st.laeufe.length ? <Zeile titel="Noch keine Läufe" /> : null}
      </Gruppe>
      <button type="button" className="knopf voll leise" onClick={() => setEintragen(true)}>
        Lauf eintragen
      </button>
      <LaufEintragen offen={eintragen} schliessen={() => setEintragen(false)} speichern={(l) => props.aendern((d) => void (d.lauf = { ...(d.lauf || {}), eigene: [...(d.lauf?.eigene || []), l] }))} />
    </Seite>
  )
}

const ARTEN: { id: LaufArt; name: string }[] = [
  { id: "locker", name: "Locker" },
  { id: "lang", name: "Lang" },
  { id: "tempo", name: "Tempo" },
  { id: "intervall", name: "Intervalle" },
  { id: "pruefung", name: "Prüfung/Wettkampf" },
]

function LaufEintragen(props: { offen: boolean; schliessen: () => void; speichern: (l: Lauf) => void }) {
  const [datum, setDatum] = useState(heute())
  const [strecke, setStrecke] = useState("5")
  const [zeit, setZeit] = useState("")
  const [puls, setPuls] = useState("")
  const [art, setArt] = useState<LaufArt>("locker")
  const meter = Math.round(Number(strecke.replace(",", ".")) * 1000)
  const sek = zeitLesen(zeit)
  const ok = meter >= 500 && !!sek
  return (
    <Blatt offen={props.offen} onClose={props.schliessen} titel="Lauf eintragen">
      <Feld titel="Tag">
        <input type="date" value={datum} max={heute()} onChange={(x) => setDatum(x.target.value || heute())} />
      </Feld>
      <Feld titel="Strecke in km">
        <input inputMode="decimal" value={strecke} onChange={(x) => setStrecke(x.target.value)} />
      </Feld>
      <Feld titel="Zeit" text="Minuten:Sekunden, z. B. 27:44">
        <input inputMode="numeric" value={zeit} placeholder="mm:ss" onChange={(x) => setZeit(x.target.value)} />
      </Feld>
      <Feld titel="Durchschnittspuls (wenn bekannt)">
        <input inputMode="numeric" value={puls} onChange={(x) => setPuls(x.target.value)} />
      </Feld>
      <Feld titel="Art">
        <Chips werte={ARTEN} gewaehlt={[art]} einzeln onChange={(x) => x[0] && setArt(x[0])} />
      </Feld>
      {ok ? <p className="infokurz">Tempo {tempoText(sek! / (meter / 1000))} /km</p> : null}
      <button
        type="button"
        className="knopf voll"
        disabled={!ok}
        onClick={() => {
          const p = Number(puls)
          props.speichern({ datum, distanz_m: meter, dauer_s: sek!, art, ...(p > 0 ? { puls: Math.round(p) } : {}), quelle: "eigen" })
          setZeit("")
          setPuls("")
          props.schliessen()
        }}
      >
        Speichern
      </button>
    </Blatt>
  )
}

/** Profil, Laufziel: Ziel über eine Strecke bis zu einem Tag und eine Prüfung, vor der der Plan ruhiger wird */
export function LaufzielSeite(props: { daten: Daten; aendern: (f: (d: Daten) => void) => void; zurueck: Zurueck }) {
  const l: Laufeinstellung = props.daten.lauf || {}
  const [zKm, setZKm] = useState(l.ziel ? km(l.ziel.distanz_m) : "5")
  const [zZeit, setZZeit] = useState(l.ziel ? zeitText(l.ziel.zeit_s) : "")
  const [zDatum, setZDatum] = useState(l.ziel?.datum || "")
  const [pName, setPName] = useState(l.pruefung?.name || "Prüfung")
  const [pKm, setPKm] = useState(l.pruefung ? km(l.pruefung.distanz_m) : "5")
  const [pZeit, setPZeit] = useState(l.pruefung ? zeitText(l.pruefung.zeit_s) : "")
  const [pDatum, setPDatum] = useState(l.pruefung?.datum || "")
  const [meldung, setMeldung] = useState("")
  const tag = heute()
  const meter = (x: string) => Math.round(Number(x.replace(",", ".")) * 1000)

  const speichern = () => {
    const zm = meter(zKm)
    const zs = zeitLesen(zZeit)
    const pm = meter(pKm)
    const ps = zeitLesen(pZeit)
    props.aendern((d) => {
      const neu: Laufeinstellung = { ...(d.lauf || {}) }
      if (zm >= 1000 && zs && zDatum) {
        const z = { distanz_m: zm, zeit_s: zs, datum: zDatum }
        // Startwert: aktuelle Form über die Zielstrecke, sonst bleibt der alte
        const f = aktuelleForm(alleLaeufe(d), tag, zm)
        if (!neu.start || neu.ziel?.distanz_m !== zm) neu.start = f ? { datum: tag, zeit_s: Math.round(f.zeit_s) } : undefined
        neu.ziel = z
      } else delete neu.ziel
      if (pm >= 1000 && ps && pDatum) neu.pruefung = { distanz_m: pm, zeit_s: ps, datum: pDatum, name: pName.trim() || undefined }
      else delete neu.pruefung
      d.lauf = neu
    })
    setMeldung("Gespeichert.")
  }

  const soll = sollZeit(props.daten.lauf, tag)
  return (
    <Seite titel="Laufziel" zurueck={props.zurueck}>
      <Gruppe titel="Langfristiges Ziel" fuss={l.start ? "Startwert " + zeitText(l.start.zeit_s) + " am " + datumText(l.start.datum) + (soll ? ", heute im Soll: " + zeitText(soll) : "") + ". Der Plan rechnet einen gleichmäßigen Weg dorthin." : "Beim Speichern nimmt TrainMe deine aktuelle Form als Startwert."}>
        <Feld titel="Strecke in km">
          <input inputMode="decimal" value={zKm} onChange={(x) => setZKm(x.target.value)} />
        </Feld>
        <Feld titel="Zielzeit" text="z. B. 22:00">
          <input inputMode="numeric" value={zZeit} placeholder="mm:ss" onChange={(x) => setZZeit(x.target.value)} />
        </Feld>
        <Feld titel="Bis">
          <input type="date" value={zDatum} min={tag} onChange={(x) => setZDatum(x.target.value)} />
        </Feld>
      </Gruppe>
      <Gruppe titel="Prüfung oder Wettkampf" fuss="Zwei Tage vorher empfiehlt TrainMe Pause, drei bis vier Tage vorher nur locker mit Steigerungen.">
        <Feld titel="Name">
          <input value={pName} onChange={(x) => setPName(x.target.value)} />
        </Feld>
        <Feld titel="Strecke in km">
          <input inputMode="decimal" value={pKm} onChange={(x) => setPKm(x.target.value)} />
        </Feld>
        <Feld titel="Geforderte Zeit" text="z. B. 28:00">
          <input inputMode="numeric" value={pZeit} placeholder="mm:ss" onChange={(x) => setPZeit(x.target.value)} />
        </Feld>
        <Feld titel="Tag">
          <input type="date" value={pDatum} onChange={(x) => setPDatum(x.target.value)} />
        </Feld>
      </Gruppe>
      <button type="button" className="knopf voll" onClick={speichern}>
        Speichern
      </button>
      {meldung ? <p className="hinweistext">{meldung}</p> : null}
      <p className="hinweistext klein">Leer lassen, um Ziel oder Prüfung zu entfernen.</p>
    </Seite>
  )
}
