// Rangabzeichen zu den zehn Stufennamen (Neuling bis Legende): Bronze mit Balken, Silber mit Winkeln, Gold mit Winkeln
// und Sternen. Quelle: Kenney „Ranks Pack“ (kenney.nl), CC0.

import s1 from "../bilder/rang/stufe1.png"
import s2 from "../bilder/rang/stufe2.png"
import s3 from "../bilder/rang/stufe3.png"
import s4 from "../bilder/rang/stufe4.png"
import s5 from "../bilder/rang/stufe5.png"
import s6 from "../bilder/rang/stufe6.png"
import s7 from "../bilder/rang/stufe7.png"
import s8 from "../bilder/rang/stufe8.png"
import s9 from "../bilder/rang/stufe9.png"
import s10 from "../bilder/rang/stufe10.png"
import { STUFEN_NAMEN } from "../logik/spiel"

const BILDER = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10]

export function RangAbzeichen(props: { rang: number; groesse?: number }) {
  const r = Math.min(BILDER.length, Math.max(1, props.rang))
  const g = props.groesse ?? 24
  return <img className="rangabzeichen" src={BILDER[r - 1]} width={g} height={g} alt={"Abzeichen " + STUFEN_NAMEN[r - 1]} draggable={false} />
}
