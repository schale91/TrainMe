// Töne in TrainMe (Wunsch von Alex, 30.11.2026): Glockenschlag am Ende der Satzpause und ein Klirren von Hantelscheiben
// bei einem neuen Bestwert. Abschaltbar unter Profil, Im Training. Quelle: Kenney „Impact Sounds“ (kenney.nl), CC0.
// MP3, weil iPhones OGG nicht überall abspielen. In der Android-App klingelt am Pausenende der native Timer mit
// derselben Glocke (res/raw/pause_ende.ogg), deshalb dort hier kein zweiter Ton.

import glockeUrl from "../toene/glocke.mp3"
import scheibeUrl from "../toene/scheibe.mp3"

const QUELLEN = { glocke: glockeUrl, scheibe: scheibeUrl }
export type Ton = keyof typeof QUELLEN

const geladen: Partial<Record<Ton, HTMLAudioElement>> = {}

/** Ton abspielen; an: Einstellung „Töne“ (undefined zählt als an) */
export function spiele(ton: Ton, an: boolean | undefined, lautstaerke = 0.9): void {
  if (an === false) return
  try {
    const a = geladen[ton] ?? (geladen[ton] = new Audio(QUELLEN[ton]))
    a.volume = lautstaerke
    a.currentTime = 0
    void a.play().catch(() => {
      /* ohne Ton, z. B. wenn der Browser ohne vorheriges Tippen nichts abspielt */
    })
  } catch {
    /* ohne Ton */
  }
}
