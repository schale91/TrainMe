// Brücke zum nativen Pausentimer (Android): läuft im Hintergrund weiter, zeigt die Restzeit in der Benachrichtigung
// und, wenn erlaubt, schwebend über anderen Apps. Im Browser passiert hier nichts, dort zählt die App selbst.

import { Capacitor, registerPlugin } from "@capacitor/core"
import { bruecke } from "./lebenswelt"
import { pauseMerken, timerFehler } from "./appProtokoll"

interface PausenTimerPlugin {
  start(o: { ende: number; titel: string; text: string; glocke?: boolean }): Promise<void>
  stop(): Promise<void>
  status(): Promise<{ overlay: boolean; benachrichtigung: boolean }>
  overlayErlauben(): Promise<void>
  benachrichtigungErlauben(): Promise<void>
}

const nativ = Capacitor.isNativePlatform()
const Timer = registerPlugin<PausenTimerPlugin>("PausenTimer")
let gefragt = false

/** glocke: am Ende die Glocke von TrainMe (Einstellung „Töne“), sonst der Systemton */
export async function pauseStarten(ende: number, titel: string, text: string, glocke = true): Promise<void> {
  // In der Lebenswelt stellt sie den Wecker und zeigt die Pause, auch wenn TrainMe zu ist
  const b = bruecke()
  if (b?.pause) return b.pause(ende, text || titel, titel)
  if (!nativ) return
  pauseMerken(ende, titel)
  try {
    if (!gefragt) {
      gefragt = true
      const s = await Timer.status()
      if (!s.benachrichtigung) await Timer.benachrichtigungErlauben()
    }
    await Timer.start({ ende, titel, text, glocke })
  } catch (f) {
    // ohne nativen Timer weiter, aber mitschreiben
    timerFehler(f, "start")
  }
}

export async function pauseStoppen(): Promise<void> {
  const b = bruecke()
  if (b?.pause) return b.pause(null, "")
  if (!nativ) return
  pauseMerken(null)
  try {
    await Timer.stop()
  } catch (f) {
    timerFehler(f, "stop")
  }
}

export async function timerStatus(): Promise<{ nativ: boolean; overlay: boolean; benachrichtigung: boolean }> {
  if (!nativ) return { nativ: false, overlay: false, benachrichtigung: false }
  try {
    return { nativ: true, ...(await Timer.status()) }
  } catch {
    return { nativ: true, overlay: false, benachrichtigung: false }
  }
}

export async function overlayErlauben(): Promise<void> {
  if (nativ) await Timer.overlayErlauben()
}

export async function benachrichtigungErlauben(): Promise<void> {
  if (nativ) await Timer.benachrichtigungErlauben()
}
