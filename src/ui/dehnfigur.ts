// Dehnfigur: eine Frau mit Gelenkskelett (Wirbelsäule in Abschnitten, Hals, Schulterblatt, Schulter, Ellbogen,
// Unterarm, Handgelenk, Hüfte, Knie, Sprunggelenk, Zehen), gerendert mit Three.js. Sie turnt Dehnungen und
// Beweglichkeitstests im echten Tempo vor. Kleidung: Sport-Bustier und kurze Radlerhose in Espresso, weiße Socken,
// helle Laufschuhe, damit Hüfte, Knie, Schultern und Rücken gut zu sehen sind.
//
// Achsen: Die Figur blickt nach +z, links ist +x, oben +y. Einheiten in Metern, Körpergröße etwa 1,68 m.
// Wird erst geladen, wenn eine Dehnfigur sichtbar wird (eigener Teil des Bundles).

import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { clone as skelettKlon } from "three/examples/jsm/utils/SkeletonUtils.js"
import { POS_GRUND, ablauf, mische, mischeEinfach, standZu, zwischenDa, zwischenSetzen, type Dehnung, type Haltung, type Hilfsmittel, type Punkt, type Stand, type Winkel, type Ziel, type ZielPunkt } from "../logik/dehnbewegung"
import { LOCKER, Modellfigur, NACKT, RASTER } from "./modellfigur"

/** Geriggtes Modell, das statt der gezeichneten Figur gezeigt wird (falls geladen). */
let vorlage: THREE.Object3D | null = null
export function modellSetzen(m: THREE.Object3D | null) {
  vorlage = m
}

const FARBE = {
  haut: "#d6a07c",
  hautDunkel: "#c58d6a",
  stoff: "#5a362a",
  stoffHell: "#5a372b",
  socke: "#f4f4f2",
  schuh: "#e7e8ec",
  sohle: "#c9ccd3",
  haar: "#3a2318",
  auge: "#2b1c16",
  matte: "#8fa0b0",
  holz: "#b08a63",
  polster: "#3b4458",
  metall: "#a3acb8",
  scheibe: "#d23b33",
  gruen: "#2f9b4a",
  /** Rahmen der Geräte (Rack, Latzug, Bank): schwarzer Stahl */
  stahl: "#26292f",
  /** Plyo-Box und Medizinball: schwarz */
  box: "#1f2126",
  wand: "#e4e8ee",
  band: "#e8623c",
  rolle: "#3d6fd6",
  ball: "#6fb3e8",
}

const MAT = new Map<string, THREE.MeshStandardMaterial>()
const mat = (farbe: string, rau = farbe === FARBE.haut || farbe === FARBE.hautDunkel ? 0.5 : 0.75) => {
  const k = farbe + rau
  let m = MAT.get(k)
  if (!m) MAT.set(k, (m = new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: 0 })))
  return m
}

/**
 * Drehkörper entlang -y: Profil als [Abstand vom Gelenk nach unten, Radius]. Beide Enden sind abgerundet, damit
 * Gelenke ohne sichtbare Kugeln ineinander übergehen.
 */
function glied(profil: [number, number][], farbe: string, tiefe = 1, segmente = 20): THREE.Mesh {
  const [y0, r0] = profil[0]
  const [y1, r1] = profil[profil.length - 1]
  const kappe = (y: number, r: number, richtung: number) => [4, 3, 2, 1].map((i) => [y + richtung * r * Math.cos((i * Math.PI) / 10), r * Math.sin((i * Math.PI) / 10)] as [number, number])
  const voll = [...kappe(y0, r0, -1), ...profil, ...kappe(y1, r1, 1).reverse()]
  const punkte = [new THREE.Vector2(0.0005, -(y0 - r0)), ...voll.map(([y, r]) => new THREE.Vector2(Math.max(0.0005, r), -y)), new THREE.Vector2(0.0005, -(y1 + r1))]
  const geo = new THREE.LatheGeometry(punkte, segmente)
  const m = new THREE.Mesh(geo, mat(farbe))
  m.scale.z = tiefe
  m.castShadow = true
  return m
}

/** Rumpfteil entlang +y. */
function rumpf(profil: [number, number][], farbe: string, tiefe: number, breite = 1): THREE.Mesh {
  const punkte = profil.map(([y, r]) => new THREE.Vector2(Math.max(0.0005, r), y))
  const m = new THREE.Mesh(new THREE.LatheGeometry(punkte, 28), mat(farbe))
  m.scale.set(breite, 1, tiefe)
  m.castShadow = true
  return m
}

function kugel(r: number, farbe: string, pos: [number, number, number] = [0, 0, 0], skala: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(farbe))
  m.position.set(...pos)
  m.scale.set(...skala)
  m.castShadow = true
  return m
}

function kapsel(r: number, laenge: number, farbe: string, pos: [number, number, number], dreh: [number, number, number] = [0, 0, 0], skala: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, laenge, 8, 16), mat(farbe))
  m.position.set(...pos)
  m.rotation.set(...dreh)
  m.scale.set(...skala)
  m.castShadow = true
  return m
}

const rad = (g: number) => (g * Math.PI) / 180

type Seite = "l" | "r"

/** Der Körper: Knochen als Gruppen, Formen hängen an den Knochen. */
class Koerper {
  wurzel = new THREE.Group()
  becken = new THREE.Group()
  k: Record<string, THREE.Group> = {}
  /** Körperpunkte für Boden und Hilfsmittel */
  marken: Record<string, THREE.Object3D> = {}
  /** Stichproben der Oberfläche je Form, für den tiefsten Punkt */
  proben: { mesh: THREE.Mesh; punkte: THREE.Vector3[] }[] = []
  brustkorb!: THREE.Mesh
  zopf!: THREE.Group

  constructor() {
    this.wurzel.add(this.becken)
    const knochen = (name: string, eltern: THREE.Object3D, pos: [number, number, number]) => {
      const g = new THREE.Group()
      g.position.set(...pos)
      eltern.add(g)
      this.k[name] = g
      return g
    }
    const marke = (name: string, eltern: THREE.Object3D, pos: [number, number, number]) => {
      const o = new THREE.Object3D()
      o.position.set(...pos)
      eltern.add(o)
      this.marken[name] = o
    }

    // ---------- Becken und Radlerhose
    const b = this.becken
    b.add(rumpf([[-0.115, 0.12], [-0.06, 0.145], [0, 0.152], [0.05, 0.145], [0.1, 0.126]], FARBE.stoff, 0.8))
    for (const s of [1, -1]) {
      b.add(kugel(0.07, FARBE.stoff, [0.058 * s, -0.035, -0.07], [1, 1.05, 0.88]))
      // Raffung der Scrunch-Leggings: V-Naht zur Mitte
      b.add(kapsel(0.003, 0.06, "#47291f", [0.022 * s, -0.005, -0.138], [rad(-15), 0, rad(-30 * s)]))
    }
    marke("becken", b, [0, 0, 0])
    marke("gesaess", b, [0, -0.08, -0.07])

    // ---------- Wirbelsäule, Rumpf
    const lws = knochen("lws", b, [0, 0.085, -0.015])
    lws.add(rumpf([[-0.03, 0.13], [0.02, 0.112], [0.08, 0.1], [0.14, 0.106], [0.17, 0.11]], FARBE.haut, 0.7))
    // hoher Bund der Radlerhose
    lws.add(rumpf([[-0.045, 0.136], [0.02, 0.118], [0.04, 0.116]], FARBE.stoff, 0.72))
    marke("ruecken", lws, [0, 0.06, -0.08])
    const bws = knochen("bws", lws, [0, 0.14, 0])
    this.brustkorb = rumpf([[-0.02, 0.11], [0.06, 0.118], [0.14, 0.125], [0.22, 0.122], [0.27, 0.1], [0.3, 0.05]], FARBE.haut, 0.68, 1.02)
    bws.add(this.brustkorb)
    // Sport-Bustier: Unterbrustband, zwei Körbchen mit Dekolleté dazwischen, Träger
    bws.add(rumpf([[0.035, 0.122], [0.06, 0.126], [0.1, 0.129], [0.115, 0.128]], FARBE.stoff, 0.72, 1.02))
    // Rücken des Bustiers (Ringerrücken)
    const ruecken = rumpf([[0.1, 0.129], [0.17, 0.13], [0.2, 0.122]], FARBE.stoff, 0.72, 1.02)
    ruecken.position.z = -0.012
    bws.add(ruecken)
    // Brust: natürliche Form unter dem Stoff, Haut im Ausschnitt
    bws.add(kapsel(0.003, 0.03, FARBE.hautDunkel, [0, 0.135, 0.092]))
    for (const s of [1, -1]) {
      bws.add(kugel(0.058, FARBE.stoff, [0.047 * s, 0.127, 0.062], [1, 0.86, 0.68]))
      bws.add(kapsel(0.007, 0.11, FARBE.stoff, [0.068 * s, 0.24, 0.032], [rad(-28), 0, rad(16 * s)]))
      // Nacken- und Trapezlinie zur Schulter
      bws.add(kapsel(0.032, 0.075, FARBE.haut, [0.075 * s, 0.268, -0.022], [0, 0, rad(-101 * s)]))
    }
    marke("bws", bws, [0, 0.16, -0.09])

    // ---------- Hals und Kopf
    const hals = knochen("hals", bws, [0, 0.28, -0.012])
    hals.add(rumpf([[-0.03, 0.046], [0.04, 0.04], [0.11, 0.038]], FARBE.haut, 0.95))
    const kopf = knochen("kopf", hals, [0, 0.085, 0.008])
    kopf.add(kugel(0.09, FARBE.haut, [0, 0.108, 0], [0.88, 1.05, 1]))
    kopf.add(kugel(0.068, FARBE.haut, [0, 0.062, 0.028], [0.85, 0.92, 0.95]))
    kopf.add(kapsel(0.009, 0.022, FARBE.hautDunkel, [0, 0.088, 0.094], [rad(-14), 0, 0]))
    kopf.add(kapsel(0.006, 0.02, "#a8584e", [0, 0.05, 0.088], [0, 0, rad(90)]))
    for (const s of [1, -1]) {
      kopf.add(kugel(0.0105, FARBE.auge, [0.03 * s, 0.108, 0.08], [1, 0.75, 0.5]))
      kopf.add(kapsel(0.004, 0.018, FARBE.haar, [0.03 * s, 0.126, 0.083], [0, 0, rad(90 + 8 * s)]))
      kopf.add(kugel(0.018, FARBE.haut, [0.08 * s, 0.096, -0.005], [0.45, 1, 0.75]))
    }
    // Haare: anliegend mit Pferdeschwanz
    kopf.add(kugel(0.093, FARBE.haar, [0, 0.128, -0.026], [0.95, 1, 0.98]))
    // Pferdeschwanz hängt mit der Schwerkraft
    const zopf = new THREE.Group()
    zopf.position.set(0, 0.15, -0.098)
    zopf.add(kapsel(0.023, 0.13, FARBE.haar, [0, -0.085, -0.008]))
    kopf.add(zopf)
    this.zopf = zopf
    kopf.add(kugel(0.015, FARBE.stoff, [0, 0.15, -0.096]))
    marke("kopf", kopf, [0, 0.11, 0])

    // ---------- Schultergürtel und Arme
    for (const seite of ["l", "r"] as Seite[]) {
      const s = seite === "l" ? 1 : -1
      const sb = knochen("schulterblatt_" + seite, bws, [0.022 * s, 0.252, -0.005])
      const sch = knochen("schulter_" + seite, sb, [0.158 * s, 0, -0.012])
      sch.add(kugel(0.042, FARBE.haut, [0.004 * s, -0.004, 0], [0.98, 1.08, 1.02]))
      sch.add(glied([[-0.02, 0.042], [0.05, 0.042], [0.15, 0.036], [0.26, 0.03], [0.3, 0.029]], FARBE.haut))
      marke("schulter_" + seite, sch, [0, 0, 0])
      const ell = knochen("ellbogen_" + seite, sch, [0, -0.29, 0])
      ell.add(glied([[0, 0.03], [0.05, 0.033], [0.14, 0.027], [0.23, 0.021], [0.25, 0.02]], FARBE.haut, 0.82))
      marke("ellbogen_" + seite, ell, [0, 0, -0.03])
      marke("unterarm_" + seite, ell, [0, -0.13, 0])
      const hand = knochen("hand_" + seite, ell, [0, -0.245, 0])
      hand.add(kugel(0.02, FARBE.haut, [0, 0, 0], [0.8, 1, 1.1]))
      // Handfläche zur Körpermitte, Daumen nach vorn
      hand.add(kugel(0.045, FARBE.haut, [0, -0.052, 0.002], [0.36, 1, 0.82]))
      const finger = knochen("finger_" + seite, hand, [0, -0.098, 0])
      for (const [dz, l] of [[-0.021, 0.045], [-0.007, 0.06], [0.008, 0.063], [0.022, 0.056]] as [number, number][]) finger.add(kapsel(0.0085, l, FARBE.haut, [0, -l / 2, dz]))
      hand.add(kapsel(0.01, 0.04, FARBE.haut, [-0.006 * s, -0.055, 0.04], [rad(32), 0, 0]))
      marke("hand_" + seite, hand, [0, -0.09, 0])
      // Richtung des Griffs in der Faust (zum Daumen): danach liegt die Kurzhantel in der Hand
      marke("griff_" + seite, hand, [0, -0.09, 0.1])
    }

    // ---------- Beine
    for (const seite of ["l", "r"] as Seite[]) {
      const s = seite === "l" ? 1 : -1
      const h = knochen("huefte_" + seite, b, [0.086 * s, 0, 0])
      // Scrunch-Leggings in 7/8-Länge
      h.add(glied([[-0.045, 0.087], [0.05, 0.082], [0.18, 0.071], [0.3, 0.059], [0.4, 0.05], [0.43, 0.048]], FARBE.stoff, 1, 26))
      marke("oberschenkel_" + seite, h, [0, -0.21, 0])
      const knie = knochen("knie_" + seite, h, [0, -0.42, 0])
      knie.add(glied([[0, 0.048], [0.08, 0.053], [0.16, 0.049], [0.28, 0.036], [0.33, 0.033]], FARBE.stoff, 1, 24))
      knie.add(glied([[0.32, 0.031], [0.39, 0.028]], FARBE.haut, 1, 20))
      // Socke über dem Knöchel
      knie.add(glied([[0.37, 0.031], [0.41, 0.031]], FARBE.socke, 1, 18))
      marke("knie_" + seite, knie, [0, 0, 0.05])
      marke("wade_" + seite, knie, [0, -0.12, -0.04])
      const fuss = knochen("fuss_" + seite, knie, [0, -0.41, 0])
      fuss.add(kugel(0.032, FARBE.socke))
      // Laufschuh: Ferse bis Ballen, Sohle
      fuss.add(kapsel(0.044, 0.13, FARBE.schuh, [0, -0.045, 0.05], [rad(90), 0, 0], [0.92, 1, 0.78]))
      fuss.add(kapsel(0.042, 0.15, FARBE.sohle, [0, -0.072, 0.05], [rad(90), 0, 0], [1, 1, 0.32]))
      marke("ferse_" + seite, fuss, [0, -0.07, -0.05])
      marke("fuss_" + seite, fuss, [0, -0.06, 0.07])
      const zehen = knochen("zehen_" + seite, fuss, [0, -0.06, 0.135])
      zehen.add(kapsel(0.037, 0.03, FARBE.schuh, [0, 0, 0.03], [rad(90), 0, 0], [0.98, 1, 0.75]))
    }

    // Stichproben der Oberfläche
    this.wurzel.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const pos = o.geometry.getAttribute("position")
      const schritt = Math.max(1, Math.floor(pos.count / 48))
      const punkte: THREE.Vector3[] = []
      for (let i = 0; i < pos.count; i += schritt) punkte.push(new THREE.Vector3().fromBufferAttribute(pos, i))
      this.proben.push({ mesh: o, punkte })
    })
  }

  /** Haltung einnehmen und auf den Boden setzen. */
  /** Kugelgelenke, die beim Überblenden als Ganzes gedreht werden (kürzester Weg statt Winkel für Winkel) */
  static readonly KUGEL = ["schulter_l", "schulter_r", "huefte_l", "huefte_r"]

  /**
   * Zwischen zwei Haltungen überblenden. Schultern und Hüften drehen auf dem kürzesten Weg (Slerp der Drehung),
   * nicht Winkel für Winkel: Werden Heben, Ebene und Drehung einzeln überblendet, schwenkt der Ellbogen bzw. das
   * Knie unterwegs seitlich aus und wieder zurück, obwohl Anfang und Ende stimmen.
   */
  stelleGemischt(a: Haltung, b: Haltung, u: number, atem = 0) {
    const lies = (h: Haltung) => {
      this.stelle(h, 0, true)
      return Koerper.KUGEL.map((n) => this.k[n].quaternion.clone())
    }
    const qa = lies(a), qb = lies(b)
    const dreh: Record<string, THREE.Quaternion> = {}
    Koerper.KUGEL.forEach((n, i) => (dreh[n] = qa[i].slerp(qb[i], u)))
    this.stelle(mischeEinfach(a, b, u), atem, false, dreh)
  }

  /** ohneBoden: nur die Gelenke setzen (zum Auslesen); dreh: Drehung einzelner Gelenke statt aus den Winkeln */
  stelle(h: Haltung, atem = 0, ohneBoden = false, dreh?: Record<string, THREE.Quaternion>) {
    const w = h.g
    const v = (name: keyof typeof w, i: number) => w[name]?.[i] ?? 0
    const setz = (name: string, e: THREE.Euler) => this.k[name].quaternion.setFromEuler(e)
    for (const seite of ["l", "r"] as Seite[]) {
      const s = seite === "l" ? 1 : -1
      const g = (n: string, i: number) => v((n + "_" + seite) as keyof typeof w, i)
      setz("huefte_" + seite, new THREE.Euler(rad(-g("huefte", 0)), rad(-s * g("huefte", 2)), rad(s * g("huefte", 1)), "ZXY"))
      // waagerechtes Öffnen (positiv nach außen) um die Senkrechte des Beckens: Knie auch bei gebeugter Hüfte zur Seite
      if (g("huefte", 3)) this.k["huefte_" + seite].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(s * g("huefte", 3))))
      setz("knie_" + seite, new THREE.Euler(rad(g("knie", 0)), 0, 0))
      setz("fuss_" + seite, new THREE.Euler(rad(-g("fuss", 0)), 0, rad(-s * g("fuss", 1)), "XZY"))
      setz("zehen_" + seite, new THREE.Euler(rad(-g("zehen", 0)), 0, 0))
      setz("schulterblatt_" + seite, new THREE.Euler(0, rad(-s * g("schulterblatt", 1)), rad(s * g("schulterblatt", 0)), "YZX"))
      setz("schulter_" + seite, new THREE.Euler(rad(-g("schulter", 0)), rad(s * g("schulter", 2)), rad(s * g("schulter", 1)), "ZXY"))
      // waagerechtes Öffnen (positiv nach außen) um die Längsachse des Rumpfs
      if (g("schulter", 3)) this.k["schulter_" + seite].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(s * g("schulter", 3))))
      setz("ellbogen_" + seite, new THREE.Euler(rad(-g("ellbogen", 0)), rad(-s * g("ellbogen", 1)), 0, "XYZ"))
      setz("hand_" + seite, new THREE.Euler(rad(-g("hand", 1)), 0, rad(s * g("hand", 0)), "XZY"))
      // Finger beugen zur Handfläche (zur Körpermitte), strecken zum Handrücken
      setz("finger_" + seite, new THREE.Euler(0, 0, rad(-s * (g("finger", 0) - g("finger", 1))), "XYZ"))
    }
    if (dreh) for (const [n, q] of Object.entries(dreh)) this.k[n].quaternion.copy(q)
    for (const n of ["lws", "bws", "hals"] as const) setz(n, new THREE.Euler(rad(v(n, 0)), rad(v(n, 2)), rad(-v(n, 1)), "YXZ"))
    setz("kopf", new THREE.Euler(rad(v("kopf", 0)), 0, 0))
    const d = h.dreh || [0, 0, 0]
    // Neigen (Seitlage), dann Kippen (Rücken-, Bauchlage), dann Drehen um die eigene Längsachse
    this.becken.quaternion.setFromEuler(new THREE.Euler(rad(d[0]), rad(d[1]), rad(-d[2]), "ZXY"))
    const p = h.pos || POS_GRUND
    this.becken.position.set(p[0], p[1], p[2])
    this.brustkorb.scale.set(1 + atem * 0.018, 1, 0.7 * (1 + atem * 0.03))
    this.wurzel.updateMatrixWorld(true)
    if (ohneBoden) return
    // Pferdeschwanz nach unten, leicht vom Kopf weg
    const kopfQ = this.k.kopf.getWorldQuaternion(new THREE.Quaternion())
    const unten = new THREE.Vector3(0, -1, 0).applyQuaternion(kopfQ.clone().invert())
    const weg = new THREE.Vector3(0, 0, -0.35)
    this.zopf.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), unten.add(weg).normalize())
    this.wurzel.updateMatrixWorld(true)
    if (h.boden !== false) {
      const tief = this.tiefster()
      this.becken.position.y += MATTE - tief
      this.wurzel.updateMatrixWorld(true)
    }
  }

  /** Punkte der Oberfläche in Weltkoordinaten */
  weltPunkte(): THREE.Vector3[] {
    const liste: THREE.Vector3[] = []
    for (const p of this.proben) for (const q of p.punkte) liste.push(q.clone().applyMatrix4(p.mesh.matrixWorld))
    return liste
  }

  tiefster(): number {
    let min = Infinity
    const v = new THREE.Vector3()
    for (const p of this.proben) for (const q of p.punkte) min = Math.min(min, v.copy(q).applyMatrix4(p.mesh.matrixWorld).y)
    return min
  }

  /** Umriss in Weltkoordinaten (für die Kamera). */
  umriss(box: THREE.Box3) {
    const v = new THREE.Vector3()
    for (const p of this.proben) for (const q of p.punkte) box.expandByPoint(v.copy(q).applyMatrix4(p.mesh.matrixWorld))
  }

  /** Gezeigtes Modell: liefert die Stelle einer Marke an seinem Körper (sonst gilt die Rechenfigur) */
  ersatz: ((marke: THREE.Object3D) => THREE.Vector3 | null) | null = null

  punkt(p: Punkt): THREE.Vector3 {
    if (p === "haende") return this.punkt("hand_l").add(this.punkt("hand_r")).multiplyScalar(0.5)
    if (p === "knie_mitte") return this.punkt("knie_l").add(this.punkt("knie_r")).multiplyScalar(0.5)
    if (p === "fuesse") return this.punkt("fuss_l").add(this.punkt("fuss_r")).multiplyScalar(0.5)
    const m = this.marken[p]
    if (m && this.ersatz) {
      const v = this.ersatz(m)
      if (v) return v
    }
    return m ? m.getWorldPosition(new THREE.Vector3()) : this.becken.getWorldPosition(new THREE.Vector3())
  }
}

const MATTE = 0.006

const KEIN_MODELL = {}
const LOESUNGEN = new WeakMap<object, WeakMap<Haltung, Haltung>>()

/** Lineares Gleichungssystem (klein, dicht) mit Gauß-Elimination und Pivotsuche */
function loeseGleichung(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((z, i) => [...z, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i
    ;[M[c], M[p]] = [M[p], M[c]]
    const piv = M[c][c] || 1e-12
    for (let i = c + 1; i < n; i++) {
      const f = M[i][c] / piv
      for (let k = c; k <= n; k++) M[i][k] -= f * M[c][k]
    }
  }
  const x = new Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n]
    for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]
    x[i] = s / (M[i][i] || 1e-12)
  }
  return x
}

// ---------------------------------------------------------------- Hilfsmittel
function zylinder(a: THREE.Vector3, b: THREE.Vector3, r: number, farbe: string): THREE.Mesh {
  const d = b.clone().sub(a)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(0.001, d.length()), 14), mat(farbe, 0.5))
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  m.castShadow = true
  return m
}
const GLAS = new THREE.MeshStandardMaterial({ color: "#dfe6ef", roughness: 0.9, transparent: true, opacity: 0.28, depthWrite: false })

function kiste(mitte: THREE.Vector3, gr: [number, number, number], farbe: string): THREE.Mesh {
  // Wände und Türrahmen halb durchsichtig, damit sie die Figur nicht verdecken
  const m = new THREE.Mesh(new THREE.BoxGeometry(...gr), farbe === FARBE.wand ? GLAS : mat(farbe, 0.8))
  m.position.copy(mitte)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Feste Hilfsmittel, ausgerichtet an der Zielhaltung. */
function festeHilfsmittel(k: Koerper, liste: Hilfsmittel[]): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  for (const h of liste) {
    const vorher = out.length
    if (h.art === "wand") {
      const p = k.punkt(h.an)
      const n = { vorn: [0, 0, 1], hinten: [0, 0, -1], links: [1, 0, 0], rechts: [-1, 0, 0], unten: [0, -1, 0] }[h.richtung]
      const dicke = 0.08
      const ab = h.abstand ?? 0.03
      const mitte = new THREE.Vector3(p.x + n[0] * (ab + dicke / 2), 1.2, p.z + n[2] * (ab + dicke / 2))
      // feste Wandfläche in der Welt (z bei vorn/hinten, x bei links/rechts): Zielpunkte liegen genau auf ihr
      if (h.ebene !== undefined) {
        if (n[2]) mitte.z = h.ebene + (n[2] * dicke) / 2
        if (n[0]) mitte.x = h.ebene + (n[0] * dicke) / 2
      }
      // breite und x: nur ein Stück Wand (Türrahmen, Wandkante), Mitte bei x
      if (h.x !== undefined) mitte.x = h.x
      const gr: [number, number, number] = n[0] ? [dicke, 2.4, h.breite ?? 1.6] : [h.breite ?? 1.6, 2.4, dicke]
      out.push(kiste(mitte, gr, FARBE.wand))
    } else if (h.art === "bank" || h.art === "stuhl" || h.art === "box") {
      const p = k.punkt(h.unter)
      // Stuhl als Halt im Stehen: die Hand liegt oben auf der Lehne, nicht über der Sitzfläche
      const lehneHalt = h.art === "stuhl" && h.unter.startsWith("hand")
      const handY = p.y
      if (lehneHalt) p.z += 0.2
      if (h.versatz) p.add(new THREE.Vector3(h.versatz[0], 0, h.versatz[1]))
      // Sitzen am Ende der Bank: die Bank reicht nach hinten, die Oberschenkel liegen vorn frei über der Kante
      else if (h.art === "bank" && !h.quer && h.unter === "gesaess") p.add(new THREE.Vector3(0, 0, -0.42))
      const gr: [number, number, number] = h.art === "bank" ? [0.3, h.hoehe, 1.1] : h.art === "stuhl" ? [0.42, h.hoehe, 0.42] : [0.45, h.hoehe, 0.4]
      if (h.art === "bank") {
        // Hantelbank: Polster oben, schwarzes Gestell mit zwei Füßen; quer: Bank steht quer zur Blickrichtung (Hip Thrust)
        const q = h.quer
        const lang = (x: number, y: number, z: number, b: number, hh: number, t: number) =>
          kiste(new THREE.Vector3(q ? p.x + z : p.x + x, y, q ? p.z + x : p.z + z), q ? [t, hh, b] : [b, hh, t], FARBE.stahl)
        out.push(kiste(new THREE.Vector3(p.x, h.hoehe - 0.04, p.z), q ? [gr[2], 0.08, gr[0]] : [gr[0], 0.08, gr[2]], FARBE.polster))
        for (const dz of [-0.4, 0.4]) {
          out.push(lang(0, (h.hoehe - 0.08) / 2, dz * gr[2], 0.06, h.hoehe - 0.08, 0.06))
          out.push(lang(0, 0.03, dz * gr[2], 0.42, 0.06, 0.07))
        }
        out.push(lang(0, h.hoehe - 0.12, 0, 0.06, 0.06, gr[2] * 0.85))
      } else out.push(kiste(new THREE.Vector3(p.x, h.hoehe / 2, p.z), gr, h.art === "box" ? FARBE.box : FARBE.polster))
      if (h.art === "stuhl") {
        const lehne = lehneHalt ? THREE.MathUtils.clamp(handY - 0.035 - h.hoehe, 0.38, 0.6) : 0.44
        out.push(kiste(new THREE.Vector3(p.x, h.hoehe + lehne / 2, p.z - 0.2), [0.42, lehne, 0.03], FARBE.polster))
      }
    } else if (h.art === "rolle") {
      // bei: feste Lage [x, z] in der Welt (der Körper rollt über die liegende Rolle)
      const p = h.bei ? new THREE.Vector3(h.bei[0], 0, h.bei[1]) : k.punkt(h.unter)
      const d = h.laengs ? new THREE.Vector3(0, 0, 0.45) : new THREE.Vector3(0.45, 0, 0)
      const m = zylinder(new THREE.Vector3(p.x, 0.075 + MATTE, p.z).sub(d), new THREE.Vector3(p.x, 0.075 + MATTE, p.z).add(d), 0.075, FARBE.rolle)
      out.push(m)
    } else if (h.art === "ball") {
      const p = k.punkt(h.unter)
      if (h.versatz) p.add(new THREE.Vector3(h.versatz[0], 0, h.versatz[1]))
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 24), mat(FARBE.ball, 0.4))
      m.position.set(p.x, 0.32, p.z)
      m.castShadow = true
      out.push(m)
    } else if (h.art === "kissen") {
      const p = k.punkt(h.unter)
      if (h.versatz) p.add(new THREE.Vector3(h.versatz[0], 0, h.versatz[1]))
      out.push(kiste(new THREE.Vector3(p.x, 0.03, p.z), [0.3, 0.05, 0.25], FARBE.polster))
    } else if (h.art === "fixierung") {
      // Querholz mittig über beiden Fersen, darunter zwei Stützen bis zum Boden
      const p = k.punkt(h.an)
      const y = p.y + (h.ueber ?? 0.075)
      out.push(zylinder(new THREE.Vector3(-0.28, y, p.z), new THREE.Vector3(0.28, y, p.z), 0.045, FARBE.polster))
      for (const sx of [-0.3, 0.3]) out.push(kiste(new THREE.Vector3(sx, y / 2, p.z), [0.04, y, 0.06], FARBE.stahl))
    } else if (h.art === "tuer") {
      const p = k.punkt(h.an)
      for (const dz of [-0.04, 0.04]) out.push(kiste(new THREE.Vector3(p.x + (p.x >= 0 ? 0.04 : -0.04), 1.05, p.z + dz), [0.06, 2.1, 0.06], FARBE.wand))
    } else if (h.art === "tisch") {
      // Tisch: Kante an den Händen, Platte 4 cm dick, 0,8 m tief zum Kopf hin, Beine an den hinteren und vorderen Ecken
      const p = k.punkt(h.an)
      const oben = p.y + 0.035
      out.push(kiste(new THREE.Vector3(0, oben - 0.02, p.z - 0.38), [1.2, 0.04, 0.8], FARBE.holz))
      for (const sx of [-0.55, 0.55]) for (const dz of [-0.05, -0.72]) out.push(kiste(new THREE.Vector3(sx, (oben - 0.04) / 2, p.z + dz), [0.05, oben - 0.04, 0.05], FARBE.holz))
    } else if (h.art === "stange") {
      const p = k.punkt(h.an)
      out.push(zylinder(new THREE.Vector3(-0.7, p.y + 0.02, p.z), new THREE.Vector3(0.7, p.y + 0.02, p.z), 0.016, FARBE.metall))
    } else if (h.art === "kabel") {
      // Latzug-Turm wie ATX LMSW-700: schwarzer Rahmen, Gewichtsblock dahinter, obere Rolle am Ausleger
      const [x, y, z] = h.rolle
      const weg = z >= 0 ? 1 : -1
      const pz = z + weg * (h.turm ?? 0.12)
      out.push(kiste(new THREE.Vector3(x, 1.12, pz), [0.09, 2.24, 0.09], FARBE.stahl))
      out.push(kiste(new THREE.Vector3(x, 0.45, pz + weg * 0.26), [0.26, 0.9, 0.16], FARBE.stahl))
      for (const dx of [-0.07, 0.07]) out.push(zylinder(new THREE.Vector3(x + dx, 0.9, pz + weg * 0.26), new THREE.Vector3(x + dx, 2.1, pz + weg * 0.26), 0.008, FARBE.metall))
      out.push(kiste(new THREE.Vector3(x, 0.03, pz + weg * 0.12), [0.6, 0.06, 0.55], FARBE.stahl))
      // Ausleger oben bis über die Rolle, wenn sie hoch hängt
      if (y > 1.4) out.push(kiste(new THREE.Vector3(x, 2.2, (pz + z) / 2), [0.1, 0.08, Math.abs(pz - z) + 0.12], FARBE.stahl))
      out.push(zylinder(new THREE.Vector3(x - 0.025, y, z), new THREE.Vector3(x + 0.025, y, z), 0.04, FARBE.stahl))
    } else if (h.art === "barren") {
      // Dip-Barren: zwei Holme längs, Pfosten zum Boden
      const p = k.punkt(h.an)
      const breit = h.breit ?? 0.27
      for (const sx of [-breit, breit]) {
        // die Faust liegt oben auf dem Holm (Handflächenmarke in der Faust)
        out.push(zylinder(new THREE.Vector3(sx, p.y - 0.055, p.z - 0.35), new THREE.Vector3(sx, p.y - 0.055, p.z + 0.35), 0.02, FARBE.stahl))
        for (const dz of [-0.3, 0.3]) out.push(kiste(new THREE.Vector3(sx, (p.y - 0.05) / 2, p.z + dz), [0.05, p.y - 0.05, 0.05], FARBE.stahl))
      }
    } else if (h.art === "schraegbank" && h.kante) {
      // Helms-Rudern: obere Kante der Lehne an der Brust (unter den Schultern), die Lehne fällt im Winkel von etwa
      // 40 Grad vor dem Körper nach vorn ab, der Sitz an ihrem unteren Ende
      const b = k.punkt("becken"), kp = k.punkt("kopf")
      const u = new THREE.Vector3(0, kp.y - b.y, kp.z - b.z).normalize()
      const vorn = new THREE.Vector3(0, -u.z, u.y)
      const kante = b.clone().addScaledVector(u, 0.27).addScaledVector(vorn, 0.155)
      const d = new THREE.Vector3(0, -Math.sin(rad(40)), Math.cos(rad(40)))
      const n = new THREE.Vector3(0, Math.cos(rad(40)), Math.sin(rad(40)))
      const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.8, 0.07), mat(FARBE.polster, 0.8))
      lehne.position.copy(kante).addScaledVector(d, 0.4).addScaledVector(n, -0.04)
      lehne.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
      lehne.castShadow = lehne.receiveShadow = true
      out.push(lehne)
      const unten = kante.clone().addScaledVector(d, 0.8)
      const sitzY = Math.min(h.hoehe, Math.max(0.12, unten.y))
      out.push(kiste(new THREE.Vector3(b.x, sitzY - 0.04, unten.z + 0.2), [0.3, 0.08, 0.36], FARBE.polster))
      for (const dz of [0.0, 0.3]) out.push(kiste(new THREE.Vector3(b.x, (sitzY - 0.08) / 2, unten.z + dz), [0.08, sitzY - 0.08, 0.08], FARBE.stahl))
      out.push(kiste(new THREE.Vector3(b.x, 0.03, unten.z + 0.15), [0.5, 0.06, 0.4], FARBE.stahl))
    } else if (h.art === "schraegbank" && h.bauch) {
      // Bauchlage auf der Schrägbank: die Lehne liegt an der Vorderseite des Rumpfs (Brust und Bauch, 12 cm vor der
      // Linie Becken–Kopf), der Sitz unter ihrem unteren Ende
      const b = k.punkt("becken"), kp = k.punkt("kopf")
      const u = new THREE.Vector3(0, kp.y - b.y, kp.z - b.z).normalize()
      const vorn = new THREE.Vector3(0, -u.z, u.y)
      // oberes Ende an der Brust unter den Schultern (das Kinn ragt darüber): darüber hängen die Arme frei nach unten
      const mitte = b.clone().addScaledVector(u, -0.08).addScaledVector(vorn, 0.205)
      const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.66, 0.07), mat(FARBE.polster, 0.8))
      lehne.position.copy(mitte)
      lehne.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u)
      lehne.castShadow = lehne.receiveShadow = true
      out.push(lehne)
      const unten = mitte.clone().addScaledVector(u, -0.33)
      const sitzY = Math.min(h.hoehe, Math.max(0.12, unten.y - 0.04))
      out.push(kiste(new THREE.Vector3(b.x, sitzY - 0.04, unten.z + 0.12), [0.3, 0.08, 0.36], FARBE.polster))
      out.push(kiste(new THREE.Vector3(b.x, (sitzY - 0.08) / 2, unten.z + 0.1), [0.08, sitzY - 0.08, 0.08], FARBE.stahl))
      out.push(kiste(new THREE.Vector3(b.x, 0.03, unten.z + 0.1), [0.5, 0.06, 0.08], FARBE.stahl))
    } else if (h.art === "schraegbank") {
      // Verstellbare Hantelbank wie ATX MBX-610: Sitz, Lehne im Winkel des Rückens, schwarzer Rahmen
      const p = k.punkt(h.unter)
      out.push(kiste(new THREE.Vector3(p.x, h.hoehe - 0.04, p.z + 0.1), [0.3, 0.08, 0.36], FARBE.polster))
      out.push(kiste(new THREE.Vector3(p.x, (h.hoehe - 0.08) / 2, p.z + 0.05), [0.08, h.hoehe - 0.08, 0.08], FARBE.stahl))
      out.push(kiste(new THREE.Vector3(p.x, 0.03, p.z - 0.1), [0.5, 0.06, 0.08], FARBE.stahl))
      const r = k.punkt(h.lehne)
      const d = new THREE.Vector3(0, r.y - h.hoehe, r.z - p.z).normalize()
      // Lehne liegt hinter dem Rücken: von der Sitzkante aus entlang des Rückens, um ihre Dicke nach hinten versetzt
      const hinten = new THREE.Vector3(0, d.z, -d.y).multiplyScalar(h.bauch ? -1 : 1)
      // Lehne 24 cm breit: hängende Arme (Schrägbank-Curl) laufen seitlich an ihr vorbei
      const lang = h.lang ?? 0.86
      const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.24, lang, 0.07), mat(FARBE.polster, 0.8))
      lehne.position.set(p.x, h.hoehe, p.z - 0.06).addScaledVector(d, 0.02 + lang / 2).addScaledVector(hinten, 0.08)
      lehne.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
      lehne.castShadow = lehne.receiveShadow = true
      out.push(lehne)
    } else if (h.art === "rack") {
      // Wand-Rack wie ATX Half Rack: zwei Pfosten 2,1 m hinter der Figur, Klimmzugstange, J-Hooks und Ablagen
      const p = k.punkt(h.an)
      const z = h.z ?? p.z - 0.25
      for (const sx of [-0.62, 0.62]) {
        out.push(kiste(new THREE.Vector3(sx, 1.05, z), [0.06, 2.1, 0.06], FARBE.stahl))
        if (h.ablage) out.push(kiste(new THREE.Vector3(sx, h.ablage, z + 0.25), [0.05, 0.05, 0.5], FARBE.stahl))
        if (h.haken) out.push(kiste(new THREE.Vector3(sx, h.haken, z + 0.06), [0.05, 0.07, 0.08], FARBE.stahl))
      }
      out.push(zylinder(new THREE.Vector3(-0.66, 2.12, z + 0.08), new THREE.Vector3(0.66, 2.12, z + 0.08), 0.016, FARBE.metall))
    }
    // Bank, deren Kante die Hände greifen (Bankdips): dort zählen die Hände nicht als Eindringen
    for (let i = vorher; i < out.length; i++) {
      out[i].name = h.art === "bank" && h.griff ? "bankgriff" : h.art
      out[i].userData.hilfsmittel = h
    }
  }
  return out
}

/**
 * Stangen wie im Heimstudio: Langhantel ATX Power Bar (schwarz, 2,2 m, 50-mm-Hülsen) mit je einer schwarzen
 * 20-kg-Bumperscheibe (45 cm); SZ-Stange 120 cm, schwarz, in der Mitte W-förmig gebogen, mit einer roten 2,5-kg- und
 * einer grünen 1-kg-Scheibe. Außen je ein schwarzer Kompressionsverschluss.
 */
function stange(k: Koerper, art: "langhantel" | "sz", von: Punkt, bis: Punkt): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  const a = k.punkt(von), b = k.punkt(bis)
  const m = a.clone().add(b).multiplyScalar(0.5)
  const d = b.clone().sub(a).normalize()
  const halb = art === "langhantel" ? 1.1 : 0.6
  const huelse = art === "langhantel" ? 0.42 : 0.26
  const innen = halb - huelse
  const p = (t: number) => m.clone().addScaledVector(d, t)
  if (art === "sz") {
    // W-Biegung zwischen den Händen, zum Unterarm hin
    const ell = k.punkt(von === "hand_l" ? "ellbogen_l" : "ellbogen_r").sub(a)
    const quer = ell.sub(d.clone().multiplyScalar(ell.dot(d)))
    const q = quer.lengthSq() > 1e-6 ? quer.normalize().multiplyScalar(0.035) : new THREE.Vector3()
    const knick = [-innen, -0.2, -0.12, 0, 0.12, 0.2, innen]
    const hub = [0, 0, 1, 0, 1, 0, 0]
    for (let i = 0; i < knick.length - 1; i++) out.push(zylinder(p(knick[i]).addScaledVector(q, hub[i]), p(knick[i + 1]).addScaledVector(q, hub[i + 1]), 0.0125, FARBE.stahl))
  } else out.push(zylinder(p(-innen), p(innen), 0.014, FARBE.stahl))
  for (const s of [-1, 1]) {
    // Bund, Hülse, Scheiben, Verschluss
    out.push(zylinder(p(s * innen), p(s * (innen + 0.03)), 0.04, FARBE.stahl))
    out.push(zylinder(p(s * (innen + 0.03)), p(s * halb), 0.025, FARBE.stahl))
    const scheiben: [number, number, string][] = art === "langhantel" ? [[0.225, 0.065, FARBE.stahl]] : [[0.11, 0.03, FARBE.scheibe], [0.085, 0.025, FARBE.gruen]]
    let x = innen + 0.035
    for (const [r, dicke, farbe] of scheiben) {
      out.push(zylinder(p(s * x), p(s * (x + dicke)), r, farbe))
      x += dicke
    }
    out.push(zylinder(p(s * x), p(s * (x + 0.035)), 0.04, FARBE.box))
  }
  return out
}

/** Latzugstange wie ATX Black Line Rotation Lat Bar: 1,2 m, gerade Mitte mit Drehwirbel, Enden schräg nach unten, Kugelenden */
function latstange(k: Koerper, von: Punkt, bis: Punkt): THREE.Object3D[] {
  const a = k.punkt(von), b = k.punkt(bis)
  const m = a.clone().add(b).multiplyScalar(0.5)
  const d = b.clone().sub(a).normalize()
  const unten = new THREE.Vector3(0, -1, 0).addScaledVector(d, d.y).normalize()
  const p = (t: number, tief = 0) => m.clone().addScaledVector(d, t).addScaledVector(unten, tief)
  const out = [zylinder(p(-0.36), p(0.36), 0.014, FARBE.stahl), zylinder(p(-0.03, -0.03), p(0.03, -0.03), 0.022, FARBE.stahl)]
  for (const s of [-1, 1]) {
    out.push(zylinder(p(s * 0.36), p(s * 0.6, 0.13), 0.014, FARBE.stahl))
    const kugel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), mat(FARBE.stahl, 0.5))
    kugel.position.copy(p(s * 0.6, 0.13))
    out.push(kugel)
  }
  return out
}

const andereSeite = <T extends string>(p: T): T => (p.endsWith("_l") ? p.slice(0, -2) + "_r" : p.endsWith("_r") ? p.slice(0, -2) + "_l" : p) as T

/** Hilfsmittel für die gespiegelte Seite: links und rechts getauscht, Kabelrolle auf der anderen Seite */
function gespiegeltesHilfsmittel(h: Hilfsmittel): Hilfsmittel {
  if (h.art === "hantel" || h.art === "kettlebell" || h.art === "gymnastikball" || h.art === "gleitscheibe") return { ...h, an: andereSeite(h.an) }
  if (h.art === "kabel") return { ...h, von: andereSeite(h.von), rolle: [-h.rolle[0], h.rolle[1], h.rolle[2]] }
  if (h.art === "bandanker") return { ...h, von: andereSeite(h.von), anker: [-h.anker[0], h.anker[1], h.anker[2]] }
  if (h.art === "stab" || h.art === "band" || h.art === "langhantel" || h.art === "sz" || h.art === "latstange" || h.art === "kabelstange") return { ...h, von: andereSeite(h.von), bis: andereSeite(h.bis) }
  return h
}

/** Bewegliche Hilfsmittel, folgen den Händen (Stab, Band, Kurzhantel). */
function beweglicheHilfsmittel(k: Koerper, liste: Hilfsmittel[]): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  for (const h of liste) {
    if (h.art === "stab") {
      const a = k.punkt(h.von), b = k.punkt(h.bis)
      const d = b.clone().sub(a).normalize()
      out.push(zylinder(a.clone().addScaledVector(d, -0.25), b.clone().addScaledVector(d, 0.25), 0.012, FARBE.holz))
    } else if (h.art === "band") out.push(zylinder(k.punkt(h.von), k.punkt(h.bis), 0.008, FARBE.band))
    else if (h.art === "hantel") {
      // Kurzhantel quer in der Faust: Griff mit zwei Scheiben
      const p = k.punkt(h.an)
      const griff = h.an === "hand_l" || h.an === "hand_r" ? k.punkt(h.an === "hand_l" ? "griff_l" : "griff_r").sub(p) : new THREE.Vector3(1, 0, 0)
      const q = griff.lengthSq() > 1e-6 ? griff.normalize() : new THREE.Vector3(1, 0, 0)
      out.push(zylinder(p.clone().addScaledVector(q, -0.09), p.clone().addScaledVector(q, 0.09), 0.014, FARBE.metall))
      for (const s of [-1, 1]) out.push(zylinder(p.clone().addScaledVector(q, s * 0.06), p.clone().addScaledVector(q, s * 0.1), 0.05, FARBE.polster))
    } else if (h.art === "kettlebell") {
      // Kettlebell: Griff quer in der Faust, die Kugel (Durchmesser etwa 20 cm) senkrecht darunter; steht sie am Boden,
      // liegt die Handfläche etwa 28 cm hoch
      const p = k.punkt(h.an)
      const griff = h.an === "hand_l" || h.an === "hand_r" ? k.punkt(h.an === "hand_l" ? "griff_l" : "griff_r").sub(p) : new THREE.Vector3(1, 0, 0)
      const q = griff.lengthSq() > 1e-6 ? griff.normalize() : new THREE.Vector3(1, 0, 0)
      out.push(zylinder(p.clone().addScaledVector(q, -0.06), p.clone().addScaledVector(q, 0.06), 0.012, FARBE.stahl))
      // kopfüber (Bottoms-up): die Kugel zeigt nach oben. Steht der Ellbogen unter der Hand (Rack-Position, über Kopf),
      // liegt die Kugel auf der Rückseite des Unterarms; sonst hängt sie senkrecht nach unten.
      const auf = h.kopfueber ? -1 : 1
      const ell = h.an === "hand_l" || h.an === "hand_r" ? k.punkt(h.an === "hand_l" ? "ellbogen_l" : "ellbogen_r") : undefined
      const zumEllbogen = ell ? ell.clone().sub(p).normalize() : new THREE.Vector3(0, -1, 0)
      const unten = !h.kopfueber && zumEllbogen.y < -0.5 ? zumEllbogen : new THREE.Vector3(0, -auf, 0)
      const mitte = p.clone().addScaledVector(unten, 0.175)
      // auf dem Unterarm liegt die Kugel außen hinten an, nicht vor dem Gesicht
      if (unten === zumEllbogen) mitte.add(new THREE.Vector3(Math.sign(p.x || 1) * 0.06, 0, -0.06))
      for (const s of [-1, 1]) out.push(zylinder(p.clone().addScaledVector(q, s * 0.06), mitte.clone().addScaledVector(q, s * 0.05).addScaledVector(unten, -0.08), 0.012, FARBE.stahl))
      out.push(kugel(0.1, FARBE.stahl, [mitte.x, mitte.y, mitte.z]))
    } else if (h.art === "langhantel" || h.art === "sz") out.push(...stange(k, h.art, h.von, h.bis))
    else if (h.art === "latstange") out.push(...latstange(k, h.von, h.bis))
    else if (h.art === "kabelstange") {
      // Kurze gerade Kabelstange (50 cm) zwischen den Händen
      const a = k.punkt(h.von), b = k.punkt(h.bis)
      const m = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a).normalize()
      out.push(zylinder(m.clone().addScaledVector(d, -0.25), m.clone().addScaledVector(d, 0.25), 0.014, FARBE.stahl))
    } else if (h.art === "bandanker") out.push(zylinder(k.punkt(h.von), new THREE.Vector3(...h.anker), 0.008, FARBE.band))
    else if (h.art === "kabel") out.push(zylinder(k.punkt(h.von), new THREE.Vector3(...h.rolle), 0.005, FARBE.metall))
    else if (h.art === "hantelscheibe") {
      // zwischen den Handflächen: Achse von Hand zu Hand
      const a = k.punkt("hand_l"), b = k.punkt("hand_r")
      const inHand = h.an === "haende" || h.an === "hand_l" || h.an === "hand_r"
      // in den Händen zwischen den Handflächen, sonst flach auf dem Körper (z. B. auf dem Rücken im Stütz)
      const m = h.an === "haende" ? a.clone().add(b).multiplyScalar(0.5) : inHand ? k.punkt(h.an) : k.punkt(h.an).add(new THREE.Vector3(0, h.hoch ?? 0.09, 0))
      const d = inHand ? b.clone().sub(a).normalize() : new THREE.Vector3(0, 1, 0)
      out.push(zylinder(m.clone().addScaledVector(d, -0.02), m.clone().addScaledVector(d, 0.02), 0.13, FARBE.stahl))
    } else if (h.art === "gymnastikball") {
      // Gymnastikball (65 cm) rollt am Boden: liegt die Ferse tiefer als oben auf dem Ball, berührt er sie von der
      // körperfernen Seite (in Richtung vom Becken zum Fuß)
      const r = 0.32
      const p = k.punkt(h.an)
      if (h.vor !== undefined) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat(FARBE.ball, 0.4))
        ball.position.set(p.x, r, p.z + h.vor)
        ball.castShadow = true
        out.push(ball)
        continue
      }
      if (h.hinter) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat(FARBE.ball, 0.4))
        ball.position.set(p.x, p.y, p.z - 0.34)
        out.push(ball)
        continue
      }
      const hh = Math.min(2 * r, Math.max(0, p.y - 0.04))
      const weg = Math.sqrt(Math.max(0, r * r - (hh - r) * (hh - r)))
      const d = p.clone().sub(k.punkt("becken")).setY(0)
      if (d.lengthSq() > 1e-6) d.normalize()
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat(FARBE.ball, 0.4))
      m.position.set(p.x + d.x * weg, r, p.z + d.z * weg)
      m.castShadow = true
      out.push(m)
    } else if (h.art === "gleitscheibe") {
      const p = k.punkt(h.an)
      out.push(zylinder(new THREE.Vector3(p.x, MATTE, p.z), new THREE.Vector3(p.x, MATTE + 0.012, p.z), 0.09, FARBE.polster))
    } else if (h.art === "medizinball") {
      // 10-kg-Ball, etwa 35 cm, zwischen den Händen
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 20), mat(FARBE.box, 0.35))
      m.position.copy(k.punkt(h.an))
      m.castShadow = true
      out.push(m)
    }
  }
  return out
}

// ---------------------------------------------------------------- Nicht durch Boden und Gegenstände
/** Fester Gegenstand, für viele Punkttests vorbereitet */
interface Hindernis {
  m: THREE.Mesh
  inv: THREE.Matrix4
  rot: THREE.Quaternion
  s: THREE.Vector3
}
function hindernis(m: THREE.Mesh): Hindernis {
  m.updateMatrixWorld(true)
  m.geometry.boundingBox ?? m.geometry.computeBoundingBox()
  return { m, inv: m.matrixWorld.clone().invert(), rot: m.getWorldQuaternion(new THREE.Quaternion()), s: m.getWorldScale(new THREE.Vector3()) }
}

/**
 * Schub (Welt), der den Punkt p aus dem Gegenstand schiebt, bei Kästen zur Seite des Körpers (Becken) hin, damit
 * eine Hand an der Wand nicht auf die andere Seite gedrückt wird. null, wenn der Punkt außen liegt.
 */
function herausschieben(h: Hindernis, p: THREE.Vector3, koerper: THREE.Vector3): THREE.Vector3 | null {
  const g = h.m.geometry
  const l = p.clone().applyMatrix4(h.inv)
  const welt = (v: THREE.Vector3, laenge: number) => v.normalize().applyQuaternion(h.rot).multiplyScalar(laenge)
  // Ball und liegende Rolle: man liegt darauf, also senkrecht nach oben heraus (nicht seitlich in den Boden)
  const oben = new THREE.Vector3(0, 1, 0).applyQuaternion(h.rot.clone().invert())
  const hoch = (a: number, b: number, c: number, ua: number, ub: number, uc: number, r: number) => {
    const pu = a * ua + b * ub + c * uc
    const t = -pu + Math.sqrt(Math.max(0, pu * pu - (a * a + b * b + c * c - r * r)))
    return new THREE.Vector3(0, t * h.s.x, 0)
  }
  if (g instanceof THREE.SphereGeometry) {
    const r = g.parameters.radius
    if (l.length() >= r) return null
    return hoch(l.x, l.y, l.z, oben.x, oben.y, oben.z, r)
  }
  if (g instanceof THREE.CylinderGeometry) {
    const r = g.parameters.radiusTop, hh = g.parameters.height / 2
    const rl = Math.hypot(l.x, l.z)
    if (rl >= r || Math.abs(l.y) >= hh) return null
    if (Math.abs(oben.y) < 0.3) return hoch(l.x, 0, l.z, oben.x, 0, oben.z, r)
    const radial = (r - rl) * h.s.x, axial = (hh - Math.abs(l.y)) * h.s.y
    if (radial <= axial) return welt(rl > 1e-6 ? new THREE.Vector3(l.x, 0, l.z) : new THREE.Vector3(1, 0, 0), radial)
    return welt(new THREE.Vector3(0, Math.sign(l.y) || 1, 0), axial)
  }
  const b = g.boundingBox!
  if (!b.containsPoint(l)) return null
  const k = koerper.clone().applyMatrix4(h.inv)
  let best: THREE.Vector3 | null = null
  let min = Infinity
  const lokalOben = Math.abs(oben.y) > 0.9 ? "y" : null
  for (const a of ["x", "y", "z"] as const) {
    const plus = k[a] >= (b.min[a] + b.max[a]) / 2
    // nie nach unten in den Boden drücken (Fuß an der Wand, Knie vor dem Kasten)
    if (a === lokalOben && plus !== oben.y > 0) continue
    const tiefe = (plus ? b.max[a] - l[a] : l[a] - b.min[a]) * h.s[a]
    if (tiefe < min) {
      min = tiefe
      const r = new THREE.Vector3()
      r[a] = plus ? 1 : -1
      best = welt(r, tiefe)
    }
  }
  return best
}

/** Gehaltene Gegenstände (Stange zum Hängen) berühren die Hände absichtlich */
const GEHALTEN = new Set(["stange"])

// ---------------------------------------------------------------- Gelenk-Einblendung
/** Knochenlinien: Gelenk zu Gelenk; „@…“ ist eine Marke am Ende (Scheitel, Hand, Fußspitze) */
const KETTE: [string, string][] = [
  ["becken", "lws"],
  ["lws", "bws"],
  ["bws", "hals"],
  ["hals", "kopf"],
  ["kopf", "@kopf"],
  ...(["l", "r"] as const).flatMap((s): [string, string][] => [
    ["hals", "schulter_" + s],
    ["schulter_" + s, "ellbogen_" + s],
    ["ellbogen_" + s, "hand_" + s],
    ["hand_" + s, "@hand_" + s],
    ["becken", "huefte_" + s],
    ["huefte_" + s, "knie_" + s],
    ["knie_" + s, "fuss_" + s],
    ["fuss_" + s, "@fuss_" + s],
  ]),
]
/** Einstellung für alle Figuren: Gelenke und Knochenlinien durch Körper und Kleidung hindurch zeigen */
export const anzeige = { gelenke: false }

const LINIE = new THREE.MeshBasicMaterial({ color: "#45d6ff", depthTest: false, transparent: true, opacity: 0.9 })
const PUNKT = new THREE.MeshBasicMaterial({ color: "#ffffff", depthTest: false, transparent: true, opacity: 0.95 })
const LINIE_GEO = new THREE.CylinderGeometry(1, 1, 1, 8)
const PUNKT_GEO = new THREE.SphereGeometry(1, 12, 8)

class Skelett {
  gruppe = new THREE.Group()
  linien: THREE.Mesh[] = []
  punkte: THREE.Mesh[] = []
  constructor() {
    for (let i = 0; i < KETTE.length; i++) {
      const l = new THREE.Mesh(LINIE_GEO, LINIE)
      l.renderOrder = 998
      this.linien.push(l)
      this.gruppe.add(l)
      const p = new THREE.Mesh(PUNKT_GEO, PUNKT)
      p.renderOrder = 999
      p.scale.setScalar(0.018)
      this.punkte.push(p)
      this.gruppe.add(p)
    }
  }
  stelle(ort: (name: string) => THREE.Vector3) {
    const y = new THREE.Vector3(0, 1, 0)
    KETTE.forEach(([a, b], i) => {
      const pa = ort(a), pb = ort(b)
      const d = pb.clone().sub(pa)
      const l = this.linien[i]
      l.position.copy(pa).add(pb).multiplyScalar(0.5)
      l.quaternion.setFromUnitVectors(y, d.clone().normalize())
      l.scale.set(0.006, Math.max(0.001, d.length()), 0.006)
      // Punkt am Gelenk (Anfang der Linie); Endmarken bekommen keinen
      this.punkte[i].position.copy(pa)
    })
  }
}

// ---------------------------------------------------------------- Szene und Kamera
const BLICK: Record<string, [number, number, number]> = {
  vorn: [0, 0.25, 1],
  seite: [1, 0.22, 0.12],
  seite_links: [-1, 0.22, 0.12],
  schraeg: [0.78, 0.3, 0.72],
  hinten: [0.15, 0.3, -1],
  oben: [0.55, 1.1, 0.55],
}

/**
 * Zielpunkt einer Zwischenhaltung. Hände und Ellbogen bewegen sich um die Schulter, Füße, Fersen und Knie um die
 * Hüfte: Richtung auf dem kürzesten Bogen, Abstand gleichmäßig. Gerade gemischt liefe etwa die Hand beim Überzug oder
 * Frontheben auf der Sehne näher an der Schulter vorbei, der Arm müsste unterwegs einknicken und der Ellbogen schwenkte
 * zur Seite aus. Gerechnet wird im Rahmen des Zielpunkts (Welt, Schultern, Becken oder Brustkorb).
 */
function zwischenOrt(n: ZielPunkt, za: Ziel, zb: Ziel, u: number, oa: Record<string, THREE.Vector3>, ob: Record<string, THREE.Vector3>): [number, number, number] {
  const gerade = [0, 1, 2].map((i) => za.pos[i] + (zb.pos[i] - za.pos[i]) * u) as [number, number, number]
  // ruhender Punkt (etwa die freie Hand an der Hüfte) bleibt genau stehen
  if (Math.hypot(za.pos[0] - zb.pos[0], za.pos[1] - zb.pos[1], za.pos[2] - zb.pos[2]) < 0.005) return gerade
  const seite = n.slice(-1)
  const wurzel = (za.bezug || "welt") + ":" + (n.startsWith("hand_") || n.startsWith("ellbogen_") ? "schulter_" : "huefte_") + seite
  const a0 = oa[wurzel], b0 = ob[wurzel]
  if (!a0 || !b0) return gerade
  const va = new THREE.Vector3(...za.pos).sub(a0), vb = new THREE.Vector3(...zb.pos).sub(b0)
  const la = va.length(), lb = vb.length()
  if (la < 0.05 || lb < 0.05) return gerade
  // Nur Drehbewegungen um das Gelenk (Abstand bleibt etwa gleich, z. B. Überzug, Frontheben). Ziehen und Drücken
  // (Hand kommt deutlich näher, z. B. Face Pull, Rudern) laufen wirklich gerade.
  if (Math.max(la, lb) / Math.min(la, lb) > 1.3) return gerade
  const da = va.clone().divideScalar(la), db = vb.clone().divideScalar(lb)
  // fast entgegengesetzt: Bogen nicht eindeutig, dann gerade
  if (da.dot(db) < -0.95) return gerade
  const q = new THREE.Quaternion().setFromUnitVectors(da, db)
  const dir = da.applyQuaternion(new THREE.Quaternion().slerp(q, u))
  const mitte = a0.clone().lerp(b0, u)
  return mitte.addScaledVector(dir, la + (lb - la) * u).toArray() as [number, number, number]
}

/**
 * Punkt im Bogen um ein mitbewegtes Gelenk (Hand um den Ellbogen, Fuß um das Knie). Der Unterarm (Unterschenkel)
 * wird mit dem Oberarm (Oberschenkel) mitgedreht, und nur die Beugung dazwischen ändert sich gleichmäßig, wie bei
 * einem Scharniergelenk. ra, rb: Schulter bzw. Hüfte an Anfang und Ende.
 */
function bogenUm(ga: THREE.Vector3, gb: THREE.Vector3, g: THREE.Vector3, pa: THREE.Vector3, pb: THREE.Vector3, u: number, ra?: THREE.Vector3, rb?: THREE.Vector3): [number, number, number] {
  const gerade = pa.clone().lerp(pb, u).toArray() as [number, number, number]
  const va = pa.clone().sub(ga), vb = pb.clone().sub(gb)
  const la = va.length(), lb = vb.length()
  if (la < 0.02 || lb < 0.02) return gerade
  const a = va.divideScalar(la), b = vb.divideScalar(lb)
  // Drehung des oberen Glieds von Anfang bis jetzt (und bis zum Ende)
  let qJetzt = new THREE.Quaternion(), qEnde = new THREE.Quaternion()
  if (ra && rb) {
    const oa = ga.clone().sub(ra).normalize(), ob = gb.clone().sub(rb).normalize()
    if (oa.dot(ob) > -0.95) {
      qEnde = new THREE.Quaternion().setFromUnitVectors(oa, ob)
      qJetzt = new THREE.Quaternion().slerp(qEnde, u)
    }
  }
  const f0 = a.clone().applyQuaternion(qJetzt)
  const f1 = b.clone().applyQuaternion(qEnde.clone().invert()).applyQuaternion(qJetzt)
  if (f0.dot(f1) < -0.95) return gerade
  const q = new THREE.Quaternion().setFromUnitVectors(f0, f1)
  return g.clone().addScaledVector(f0.applyQuaternion(new THREE.Quaternion().slerp(q, u)), la + (lb - la) * u).toArray() as [number, number, number]
}

/** Restfehler je gelöster Haltung (m), für den Rückfall bei unerreichbaren Zwischenzielen */
const RESTE = new WeakMap<Haltung, number>()

class Buehne {
  szene = new THREE.Scene()
  koerper = new Koerper()
  kamera = new THREE.PerspectiveCamera(28, 4 / 3, 0.01, 30)
  fest: THREE.Object3D[] = []
  beweglich: THREE.Object3D[] = []
  modell: Modellfigur | null = null
  mitte = new THREE.Vector3()
  abstand = 3

  d: Dehnung
  /** Größter Restfehler des Lösers je Haltung (Meter), für die Prüfung */
  restfehler = 0
  /** wie weit eine Wand weichen musste, weil eine Phase in sie hineinragte (Kontakt der Zielhaltung geht verloren) */
  wandVersatz = 0
  /** Zielpunkt mit dem größten Restfehler */
  restWo = ""
  /** Verschiebung durch Ausweichen im letzten Bild (Boden, Gegenstände) */
  schub = new THREE.Vector3()
  schubWas = new Set<string>()
  tiefsterPunkt = new THREE.Vector3()

  constructor(
    d: Dehnung,
    readonly haltenS?: number,
  ) {
    this.d = d
    const s = this.szene
    s.add(new THREE.HemisphereLight("#ffffff", "#9b8a7a", 0.95))
    const sonne = new THREE.DirectionalLight("#fff6ea", 2.1)
    sonne.position.set(2.2, 4.5, 3)
    sonne.castShadow = true
    // 1024 reicht für die kleine Figur und braucht ein Viertel des Speichers und der Rechenzeit
    sonne.shadow.mapSize.set(1024, 1024)
    sonne.shadow.radius = 3
    const sc = sonne.shadow.camera
    sc.left = -2
    sc.right = 2
    sc.top = 2
    sc.bottom = -2
    sc.far = 12
    s.add(sonne)
    const gegen = new THREE.DirectionalLight("#d8e6ff", 0.7)
    gegen.position.set(-3, 2.5, -2)
    s.add(gegen)
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.22 }))
    boden.rotation.x = -Math.PI / 2
    boden.receiveShadow = true
    s.add(boden)
    const matte = kiste(new THREE.Vector3(0, MATTE / 2, 0), [0.62, MATTE, 1.85], FARBE.matte)
    s.add(matte)
    s.add(this.koerper.wurzel)
    if (vorlage) {
      // Die gezeichnete Figur rechnet die Haltung unsichtbar weiter, das Modell zeigt sie
      this.koerper.stelle({ g: {} })
      this.modell = new Modellfigur(skelettKlon(vorlage), this.koerper)
      const modell = this.modell
      this.koerper.ersatz = (m) => modell.punkt(m)
      this.koerper.wurzel.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).visible = false
      })
      s.add(this.modell.modell)
    }

    // Zielpunkte (Füße am Boden, Hände an der Stange) in Winkel umrechnen, an der angezeigten Figur
    const d0 = d
    this.d = this.loeseDehnung(d)
    this.zuordnen(d0, this.d)
    d = this.d

    // Hilfsmittel an der Zielhaltung ausrichten, Kamera auf den ganzen Ablauf
    const box = new THREE.Box3()
    const proben = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
    const gesamt = this.laenge()
    const ziel = d.ziel || d.schritte?.[Math.floor((d.schritte.length - 1) / 2)]?.h || d.start
    this.koerper.stelle(ziel)
    this.modell?.uebernehmen(ziel.boden !== false)
    const alleH = d.hilfsmittel || []
    const ausr = d.ausrichten ?? []
    this.fest = festeHilfsmittel(this.koerper, alleH.filter((_, i) => ausr[i] === undefined))
    // Geräte, die an einem anderen Schritt stehen (Bank am Sitzen, Box an der Landung)
    for (const s of new Set(ausr.filter((x): x is number => x !== undefined))) {
      const h = d.schritte?.[s]?.h ?? (s === 0 ? d.start : ziel)
      this.koerper.stelle(h)
      this.modell?.uebernehmen(h.boden !== false)
      this.fest.push(...festeHilfsmittel(this.koerper, alleH.filter((_, i) => ausr[i] === s)))
    }
    this.koerper.stelle(ziel)
    this.modell?.uebernehmen(ziel.boden !== false)
    for (const o of this.fest) s.add(o)
    for (const o of this.fest) this.festBasis.set(o, o.position.clone())
    this.sitzAnpassen(ziel)
    this.wandAnpassen()
    // Mit festen Punkten auf einem Gerät (Rolle, Ball, Kissen): die Figur auf das Gerät setzen und die Bodenkontakte neu lösen
    if (d0.fest?.length && this.fest.length) {
      const neu = this.aufGeraetSetzen(d0)
      if (neu) {
        this.d = neu
        this.zuordnen(d0, neu)
        d = neu
      }
    }
    for (const u of proben) {
      this.stelle(u * gesamt)
      if (this.modell) this.modell.umriss(box)
      else this.koerper.umriss(box)
    }
    for (const o of this.fest) if (o instanceof THREE.Mesh && !(o.geometry instanceof THREE.BoxGeometry && o.scale.y > 2)) box.expandByObject(o)
    box.getCenter(this.mitte)
    const gr = box.getSize(new THREE.Vector3())
    this.radius = Math.max(gr.x, gr.y, gr.z) / 2
    // Für den Bildausschnitt ohne große Flächen (Wand, Tür): sie dürfen am Rand abgeschnitten sein
    const eng = new THREE.Box3()
    for (const u of proben) {
      this.stelle(u * gesamt)
      if (this.modell) this.modell.umriss(eng)
      else this.koerper.umriss(eng)
    }
    for (const o of this.fest) {
      if (!(o instanceof THREE.Mesh)) continue
      const g = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())
      if (Math.max(g.x, g.y, g.z) < 1.3) eng.union(new THREE.Box3().setFromObject(o))
    }
    this.rahmen = eng.isEmpty() ? box.clone() : eng
    this.rahmen.getCenter(this.mitte)
  }

  radius = 1
  /** Umriss der ganzen Bewegung mit Geräten: die Kamera rahmt ihn genau (Wunsch des Inhabers: Figur füllt mehr vom Bild) */
  rahmen: THREE.Box3 | null = null

  laenge(): number {
    let n = 0
    const d = this.d
    const t = (x: number) => standZu(d, x, this.haltenS)
    // Länge einer Seite aus der Abfolge (über standZu nicht direkt erreichbar)
    void t
    if (d.art === "folge") n = (d.schritte || []).reduce((a, s) => a + s.s, 0)
    else if (d.art === "halten") n = 1.5 + (d.ein ?? 4) + (this.haltenS ?? d.halten ?? 30) + (d.aus ?? 3)
    else n = (d.ein ?? 2) + (d.halten ?? 0) + (d.aus ?? d.ein ?? 2)
    return d.seiten ? 2 * n : n
  }

  festBasis = new Map<THREE.Object3D, THREE.Vector3>()
  skelett: Skelett | null = null

  /** Ort eines Gelenks bzw. einer Endmarke an der gezeigten Figur */
  /** Gelöste Haltungen, gemeinsam für alle Figuren mit demselben Modell */
  private get geloest(): WeakMap<Haltung, Haltung> {
    const schluessel: object = vorlage ?? KEIN_MODELL
    let m = LOESUNGEN.get(schluessel)
    if (!m) LOESUNGEN.set(schluessel, (m = new WeakMap()))
    return m
  }

  private loeseDehnung(d0: Dehnung): Dehnung {
    const d = this.festHalten(d0)
    const l = (h: Haltung | undefined) => (h ? this.loese(h) : h)
    if (!d.start.ziele && !d.ziel?.ziele && !d.schritte?.some((x) => x.h.ziele)) return d
    const neu: Dehnung = { ...d, start: l(d.start)!, ziel: l(d.ziel), schritte: d.schritte?.map((x) => ({ ...x, h: l(x.h)! })) }
    // Zwischenhaltungen für jeden Übergang zwischen zwei Haltungen mit Zielpunkten
    const paare: [Haltung, Haltung][] = []
    if (d.art === "folge" && d.schritte?.length) d.schritte.forEach((x, i) => paare.push([d.schritte![(i + d.schritte!.length - 1) % d.schritte!.length].h, x.h]))
    else if (d.ziel) paare.push([d.start, d.ziel])
    for (const [a, b] of paare) {
      if (!a.ziele || !b.ziele || a === b) continue
      const la = this.loese(a), lb = this.loese(b)
      if (zwischenDa(la, lb)) continue
      const liste: Haltung[] = []
      // Schultern und Hüften an Anfang und Ende: Hände und Füße laufen dazwischen auf einem Bogen um sie herum
      const oa = this.wurzelOrte(la), ob = this.wurzelOrte(lb)
      const versuche: { bogen: Haltung; gerade: Haltung }[] = []
      for (let k = 1; k < 6; k++) {
        const u = k / 6
        const m = mische(a, b, u)
        const ziele: Haltung["ziele"] = {}
        // Rückfall: gerade gemischt wie früher, falls Bogen oder Kette nicht erreichbar sind
        const zieleGerade: Haltung["ziele"] = {}
        for (const [n, za] of Object.entries(a.ziele) as [ZielPunkt, Ziel][]) {
          const zb = b.ziele[n]
          if (!zb || (zb.bezug ?? "welt") !== (za.bezug ?? "welt")) continue
          // Ellbogen und Knie mit Hand bzw. Fuß: als Kette (siehe unten), sonst folgen sie frei
          const sx = n.slice(-1)
          if (n.startsWith("ellbogen_") && a.ziele[`hand_${sx}` as ZielPunkt]) continue
          if (n.startsWith("knie_") && (a.ziele[`fuss_${sx}` as ZielPunkt] || a.ziele[`ferse_${sx}` as ZielPunkt])) continue
          ziele[n] = { bezug: za.bezug, pos: zwischenOrt(n, za, zb, u, oa, ob) }
          zieleGerade[n] = { bezug: za.bezug, pos: [0, 1, 2].map((i) => za.pos[i] + (zb.pos[i] - za.pos[i]) * u) as [number, number, number] }
        }
        // Kette Schulter–Ellbogen–Hand bzw. Hüfte–Knie–Fuß, wenn beide Enden Ellbogen und Hand (Knie und Fuß) vorgeben
        // und sich die Hand (der Fuß) bewegt: Ellbogen im Bogen um die Schulter, Hand im Bogen um den Ellbogen. Die
        // Gliedlängen bleiben so erhalten, und der Ellbogen bleibt auf seiner Bahn (etwa beim Skull Crusher fest).
        // Bleibt die Hand (der Fuß) stehen, folgt das mittlere Gelenk wie bisher frei.
        for (const sx of ["l", "r"] as const)
          for (const [mitte, enden] of [
            [`ellbogen_${sx}`, [`hand_${sx}`]],
            [`knie_${sx}`, [`fuss_${sx}`, `ferse_${sx}`]],
          ] as [ZielPunkt, ZielPunkt[]][]) {
            const ma = a.ziele[mitte], mb = b.ziele[mitte]
            if (!ma || !mb || (ma.bezug ?? "welt") !== (mb.bezug ?? "welt")) continue
            const da = enden.filter((e) => a.ziele![e] && b.ziele![e] && (a.ziele![e]!.bezug ?? "welt") === (ma.bezug ?? "welt"))
            if (!da.length) continue
            const bewegt = da.some((e) => new THREE.Vector3(...a.ziele![e]!.pos).distanceTo(new THREE.Vector3(...b.ziele![e]!.pos)) > 0.01)
            if (!bewegt) continue
            const m0 = zwischenOrt(mitte, ma, mb, u, oa, ob)
            ziele[mitte] = { bezug: ma.bezug, pos: m0 }
            const wurzel = (ma.bezug || "welt") + ":" + (mitte.startsWith("ellbogen_") ? "schulter_" : "huefte_") + sx
            for (const e of da) ziele[e] = { bezug: ma.bezug, pos: bogenUm(new THREE.Vector3(...ma.pos), new THREE.Vector3(...mb.pos), new THREE.Vector3(...m0), new THREE.Vector3(...a.ziele![e]!.pos), new THREE.Vector3(...b.ziele![e]!.pos), u, oa[wurzel], ob[wurzel]) }
          }
        // Startwert: Mischung der gelösten Enden. Ohne Beckenlage (Figur liegt, kniet oder sitzt auf dem Boden) bleibt
        // auch die Zwischenhaltung auf dem Boden, sonst stünde sie auf der Grundhöhe des Beckens und schwebte.
        const ml = mische(la, lb, u)
        const basis = { ...m, g: ml.g, ...(a.beckenFrei || b.beckenFrei ? { pos: ml.pos, beckenFrei: true } : {}), ...(a.drehFrei || b.drehFrei ? { pos: ml.pos, dreh: ml.dreh, drehFrei: true } : {}), boden: m.pos ? false : m.boden }
        versuche.push({ bogen: { ...basis, ziele }, gerade: { ...basis, ziele: zieleGerade } })
      }
      // Bogen und Kette nur, wo sie die Bewegung wirklich ruhiger machen: entscheidend ist, wie weit Ellbogen und Knie
      // über den ganzen Übergang seitlich hin und her schwenken. Erst gerade wie früher; nur wenn das wackelt, auch im
      // Bogen rechnen und den nehmen, wenn er ruhiger läuft und seine Ziele nicht deutlich schlechter trifft (läuft etwa
      // der ganze Körper mit wie beim Bärengang, bleibt es gerade). Je Bewegung eine Fassung, gemischt je Bild gäbe
      // Sprünge. So kostet der Bogen nur dort Rechenzeit, wo er etwas bringt.
      const rest0 = this.restfehler, wo0 = this.restWo
      const gerade = versuche.map((v) => this.loese(v.gerade))
      const wG = this.schwenk([la, ...gerade, lb])
      if (wG < 0.003) liste.push(...gerade)
      else {
        const restG = Math.max(0, ...gerade.map((h) => RESTE.get(h) ?? 0))
        const restA = this.restfehler, woA = this.restWo
        this.restfehler = rest0
        this.restWo = wo0
        const bogen = versuche.map((v) => this.loese(v.bogen))
        const restB = Math.max(0, ...bogen.map((h) => RESTE.get(h) ?? 0))
        const wB = this.schwenk([la, ...bogen, lb])
        if (wB < wG - 0.002 && restB <= restG + 0.01) liste.push(...bogen)
        else {
          this.restfehler = restA
          this.restWo = woA
          liste.push(...gerade)
        }
      }
      zwischenSetzen(la, lb, liste)
    }
    return neu
  }

  /**
   * d.fest: die genannten Punkte bleiben in allen Phasen an ihrer Lage in der Zielhaltung (z. B. die Hand an der Wand,
   * der Standfuß am Boden). Dafür bekommen alle anderen Haltungen diese Punkte als Zielpunkte.
   */
  /** Originalhaltungen einer Dehnung auf die gelösten abbilden (Messwerkzeug: stelleHaltung) */
  private zuordnung = new Map<Haltung, Haltung>()
  private zuordnen(a: Dehnung, b: Dehnung) {
    this.zuordnung.set(a.start, b.start)
    if (a.ziel && b.ziel) this.zuordnung.set(a.ziel, b.ziel)
    a.schritte?.forEach((x, i) => b.schritte?.[i] && this.zuordnung.set(x.h, b.schritte[i].h))
  }
  /** feste Punkte aus der Zielhaltung (vor dem Ausweichen), für das Nachsetzen auf ein Gerät */
  private festOrte?: Partial<Record<ZielPunkt, Ziel>>
  /**
   * Liegt die Figur auf einem Gerät (Rolle, Ball, Kissen), hebt es sie an und die Bodenkontakte schweben. Hier wird
   * jede Haltung um ihren Versatz angehoben und mit den festen Punkten neu gelöst, damit Hände und Füße am Boden bleiben.
   */
  private aufGeraetSetzen(d0: Dehnung): Dehnung | undefined {
    const haltungen: Haltung[] = [this.d.start, ...(this.d.ziel ? [this.d.ziel] : []), ...(this.d.schritte?.map((x) => x.h) ?? [])]
    const versatz = new Map<Haltung, THREE.Vector3>()
    let groesster = 0
    for (const h of haltungen) {
      this.koerper.wurzel.position.set(0, 0, 0)
      this.koerper.stelle(h)
      this.modell?.uebernehmen(h.boden !== false)
      const c = this.ausweichen()
      // Lage des Beckens nach dem Absetzen auf den Boden plus Versatz durch das Gerät
      versatz.set(h, this.gelenkOrt("becken").add(c))
      groesster = Math.max(groesster, c.length())
    }
    if (groesster < 0.01 || !this.festOrte) return undefined
    const anheben = (orig: Haltung, geloest: Haltung): Haltung => {
      const b = versatz.get(geloest)!
      return { ...orig, pos: [b.x, b.y, b.z], boden: false }
    }
    const d1: Dehnung = {
      ...d0,
      start: anheben(d0.start, this.d.start),
      ziel: d0.ziel && this.d.ziel ? anheben(d0.ziel, this.d.ziel) : d0.ziel,
      schritte: d0.schritte?.map((x, i) => ({ ...x, h: anheben(x.h, this.d.schritte![i].h) })),
    }
    const orte = this.festOrte
    this.festOrteVorgabe = orte
    const neu = this.loeseDehnung(d1)
    this.festOrteVorgabe = undefined
    return neu
  }
  private festOrteVorgabe?: Partial<Record<ZielPunkt, Ziel>>
  private festHalten(d: Dehnung): Dehnung {
    if (!d.fest?.length) return d
    const ziel = d.ziel || d.schritte?.[Math.floor((d.schritte.length - 1) / 2)]?.h || d.start
    // beim Nachsetzen auf ein Gerät: die schon bestimmten Orte für alle Haltungen, auch die Zielhaltung
    if (this.festOrteVorgabe) {
      const orte = this.festOrteVorgabe
      // das Becken bleibt auf der angehobenen Lage (sonst sänke es zurück ins Gerät)
      const m = (h: Haltung | undefined) => (h ? { ...h, ziele: { ...h.ziele, ...orte }, boden: false, beckenFrei: false, drehFrei: true } : h)
      return { ...d, start: m(d.start)!, ziel: m(d.ziel), schritte: d.schritte?.map((x) => ({ ...x, h: m(x.h)! })) }
    }
    const gz = this.loese(ziel)
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle(gz)
    this.modell?.uebernehmen(gz.boden !== false)
    const orte: Partial<Record<ZielPunkt, Ziel>> = {}
    for (const n of d.fest) {
      const v = n.startsWith("knie_") || n.startsWith("ellbogen_") ? this.gelenkOrt(n) : this.koerper.punkt(n)
      orte[n] = { pos: [v.x, v.y, v.z] }
    }
    this.festOrte = orte
    // Absenken der Zielhaltung auf den Boden: die anderen Haltungen ohne eigene Lage bekommen denselben Versatz
    const b = this.gelenkOrt("becken"), g0 = gz.pos ?? POS_GRUND
    const versatz: [number, number, number] = gz.pos && gz.boden === false ? [0, 0, 0] : [b.x - g0[0], b.y - g0[1], b.z - g0[2]]
    const mitFest = (h: Haltung): Haltung => {
      if (h === ziel) return h
      const p = h.pos ?? POS_GRUND
      const pos: [number, number, number] = h.pos && h.boden === false ? p : [p[0] + versatz[0], p[1] + versatz[1], p[2] + versatz[2]]
      return { ...h, ziele: { ...h.ziele, ...orte }, boden: false, pos, beckenFrei: true }
    }
    const neu = new Map<Haltung, Haltung>()
    const m = (h: Haltung | undefined) => {
      if (!h) return h
      if (!neu.has(h)) neu.set(h, mitFest(h))
      return neu.get(h)!
    }
    return { ...d, start: m(d.start)!, ziel: m(d.ziel), schritte: d.schritte?.map((x) => ({ ...x, h: m(x.h)! })) }
  }

  /**
   * Wie weit Ellbogen und Knie über eine Folge gelöster Haltungen seitlich um die Linie Schulter–Hand bzw. Hüfte–Fuß
   * hin und her schwenken (m, Summe über alle vier Glieder): Weg minus Nettodrehung, mitbewegt mit der Linie.
   */
  private schwenk(folge: Haltung[]): number {
    const glieder = (["l", "r"] as const).flatMap((s) => [["schulter_" + s, "ellbogen_" + s, "hand_" + s], ["huefte_" + s, "knie_" + s, "fuss_" + s]])
    const bilder = folge.map((h) => {
      this.koerper.wurzel.position.set(0, 0, 0)
      this.koerper.stelle({ ...h, boden: false, pos: h.pos ?? POS_GRUND }, 0, true)
      this.modell?.uebernehmen(false)
      const o: Record<string, THREE.Vector3> = {}
      for (const g of glieder) for (const n of g) o[n] = this.gelenkOrt(n)
      return o
    })
    let summe = 0
    for (const [oben, mitte, unten] of glieder) {
      let vorher: THREE.Vector3 | null = null, weg = 0, netto = 0
      for (const b of bilder) {
        const a = b[unten].clone().sub(b[oben]).normalize()
        const v = b[mitte].clone().sub(b[oben])
        const p = v.addScaledVector(a, -v.dot(a))
        if (p.length() < 0.03) { vorher = null; continue }
        if (vorher) {
          const q = vorher.clone().addScaledVector(a, -vorher.dot(a))
          if (q.length() > 0.02) {
            const w = Math.atan2(q.clone().cross(p).dot(a), q.dot(p)) * (p.length() + q.length()) / 2
            weg += Math.abs(w)
            netto += w
          }
        }
        vorher = p
      }
      summe += weg - Math.abs(netto)
    }
    return summe
  }

  /** Schulter- und Hüftgelenke einer gelösten Haltung in dem Rahmen, in dem der Löser rechnet (ohne Absenken) */
  private wurzelOrte(h: Haltung): Record<string, THREE.Vector3> {
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle({ ...h, boden: false, pos: h.pos ?? POS_GRUND }, 0, true)
    this.modell?.uebernehmen(false)
    // je Bezugsrahmen der Zielpunkte (Welt, Schultern, Becken, Brustkorb) die Lage der Gelenke in diesem Rahmen
    const rahmen: Record<string, (v: THREE.Vector3) => THREE.Vector3> = {
      welt: (v) => v,
      schultern: (v) => v.sub(this.gelenkOrt("schulter_l").add(this.gelenkOrt("schulter_r")).multiplyScalar(0.5)).applyQuaternion(this.koerper.k.bws.getWorldQuaternion(new THREE.Quaternion()).invert()),
      becken: (v) => v.sub(this.gelenkOrt("becken")).applyQuaternion(this.koerper.becken.getWorldQuaternion(new THREE.Quaternion()).invert()),
      bws: (v) => v.sub(this.gelenkOrt("bws")).applyQuaternion(this.koerper.k.bws.getWorldQuaternion(new THREE.Quaternion()).invert()),
    }
    const aus: Record<string, THREE.Vector3> = {}
    for (const [r, f] of Object.entries(rahmen)) for (const s of ["l", "r"]) for (const n of ["schulter_", "huefte_"]) aus[r + ":" + n + s] = f(this.gelenkOrt(n + s))
    return aus
  }

  /**
   * Winkel der Beine und Arme so bestimmen, dass die Zielpunkte erreicht werden (Levenberg-Marquardt mit
   * numerischer Ableitung, gemessen an der angezeigten Figur).
   */
  private loese(h: Haltung): Haltung {
    if (!h.ziele) return h
    const fertig = this.geloest.get(h)
    if (fertig) return fertig
    const ziele = h.ziele
    const g: Winkel = {}
    for (const [k, w] of Object.entries(h.g)) if (w) g[k as keyof Winkel] = [...w]
    const params: [keyof Winkel, number][] = []
    const nutze = (n: keyof Winkel, i: number[]) => {
      const w = g[n] ?? []
      for (const j of i) {
        while (w.length <= j) w.push(0)
        params.push([n, j])
      }
      g[n] = w
    }
    for (const s of ["l", "r"] as Seite[]) {
      if (ziele[`fuss_${s}`] || ziele[`ferse_${s}`] || ziele[`knie_${s}`]) {
        nutze(`huefte_${s}`, [0, 1, 2, 3])
        nutze(`knie_${s}`, [0])
        nutze(`fuss_${s}`, [0, 1])
      }
      if (ziele[`hand_${s}`] || ziele[`ellbogen_${s}`]) {
        nutze(`schulter_${s}`, [0, 1, 2])
        nutze(`ellbogen_${s}`, [0])
        if (ziele[`hand_${s}`] && ziele[`ellbogen_${s}`]) nutze(`hand_${s}`, [0])
      }
    }
    // Becken verschiebbar: drei weitere Unbekannte in Zentimetern (damit die Schrittweite zu den Winkeln passt)
    const pos: [number, number, number] = [...(h.pos ?? POS_GRUND)] as [number, number, number]
    const nPos = h.beckenFrei ? 3 : 0
    // Neigung des Beckens verstellbar: drei weitere Unbekannte in Grad
    const dreh: [number, number, number] = [...(h.dreh ?? [0, 0, 0])] as [number, number, number]
    const nDreh = h.drehFrei ? 3 : 0
    const start = [...params.map(([n, i]) => g[n]![i]), ...pos.slice(0, nPos).map((v) => v * 100), ...dreh.slice(0, nDreh)]
    const setze = (x: number[]) =>
      x.forEach((v, j) => {
        if (j < params.length) g[params[j][0]]![params[j][1]] = v
        else if (j < params.length + nPos) pos[j - params.length] = v / 100
        else dreh[j - params.length - nPos] = v
      })
    const roh: Haltung = { ...h, g, ziele: undefined, boden: false, pos, dreh }
    const welt = (z: Ziel): THREE.Vector3 => {
      const v = new THREE.Vector3(...z.pos)
      if (!z.bezug || z.bezug === "welt") return v
      if (z.bezug === "schultern") {
        const m = this.gelenkOrt("schulter_l").add(this.gelenkOrt("schulter_r")).multiplyScalar(0.5)
        return v.applyQuaternion(this.koerper.k.bws.getWorldQuaternion(new THREE.Quaternion())).add(m)
      }
      const knochen = z.bezug === "becken" ? this.koerper.becken : this.koerper.k[z.bezug]
      return v.applyQuaternion(knochen.getWorldQuaternion(new THREE.Quaternion())).add(this.gelenkOrt(z.bezug))
    }
    const reste = (x: number[]): number[] => {
      setze(x)
      this.koerper.stelle(roh)
      this.modell?.uebernehmen(false)
      const r: number[] = []
      for (const [n, z] of Object.entries(ziele) as [ZielPunkt, Ziel][]) {
        const ist = n.startsWith("knie_") || n.startsWith("ellbogen_") ? this.gelenkOrt(n) : this.koerper.punkt(n)
        const d = ist.sub(welt(z))
        r.push(d.x * 10, d.y * 10, d.z * 10)
      }
      // Knie über den Zehen: Knie in der senkrechten Ebene durch Knöchel und Fußrichtung
      for (const s of ["l", "r"] as Seite[]) {
        const fs = ziele[`fuss_${s}`], fe = ziele[`ferse_${s}`]
        if (!fs || !fe || ziele[`knie_${s}`]) continue
        const richtung = welt(fs).sub(welt(fe)).setY(0).normalize()
        const quer = new THREE.Vector3(richtung.z, 0, -richtung.x)
        // erst mit gebeugtem Knie sinnvoll: gestreckt liegt das Knie auf der Linie Hüfte–Knöchel
        const beuge = Math.min(1, Math.max(0, (g[`knie_${s}`]?.[0] ?? 0) / 50))
        r.push(this.gelenkOrt(`knie_${s}`).sub(this.gelenkOrt(`fuss_${s}`)).dot(quer) * 7 * beuge)
      }
      // sanft beim Startwert bleiben
      x.forEach((v, j) => r.push((v - start[j]) * (j < params.length ? 0.002 : 0.004)))
      return r
    }
    let x = [...start]
    let r = reste(x)
    let kosten = r.reduce((a, b) => a + b * b, 0)
    let lambda = 0.01
    for (let it = 0; it < 80 && kosten > 1e-7; it++) {
      const J: number[][] = []
      const schritt = 0.25
      for (let j = 0; j < x.length; j++) {
        const y = [...x]
        y[j] += schritt
        const rj = reste(y)
        J.push(rj.map((v, i) => (v - r[i]) / schritt))
      }
      // (JᵀJ + λ·diag) Δ = -Jᵀr
      const n = x.length
      const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => J[a].reduce((s2, v, i) => s2 + v * J[b][i], 0)))
      const bvec = Array.from({ length: n }, (_, a) => -J[a].reduce((s2, v, i) => s2 + v * r[i], 0))
      let besser = false
      for (let versuch = 0; versuch < 6 && !besser; versuch++) {
        const M = A.map((zeile, a) => zeile.map((v, b) => v + (a === b ? lambda * (A[a][a] + 1e-6) : 0)))
        const delta = loeseGleichung(M, bvec)
        const neu = x.map((v, j) => v + Math.max(-25, Math.min(25, delta[j])))
        const rn = reste(neu)
        const kn = rn.reduce((a, b) => a + b * b, 0)
        if (kn < kosten) {
          x = neu
          r = rn
          kosten = kn
          lambda = Math.max(1e-4, lambda / 3)
          besser = true
        } else lambda *= 4
      }
      if (!besser) break
    }
    setze(x)
    // Restfehler der Zielpunkte in Metern
    const rest = reste(x)
    let groesster = 0
    const namen = Object.keys(ziele)
    let wo = ""
    for (let i = 0; i + 2 < namen.length * 3; i += 3) {
      const d = Math.hypot(rest[i], rest[i + 1], rest[i + 2]) / 10
      if (d > groesster) [groesster, wo] = [d, namen[i / 3]]
    }
    if (groesster > this.restfehler) this.restWo = wo
    this.restfehler = Math.max(this.restfehler, groesster)
    const fertigH: Haltung = {
      ...h,
      g: Object.fromEntries(Object.entries(g).map(([k, w]) => [k, (w as number[]).map((v) => Math.round(v * 10) / 10)])) as Winkel,
      ziele: undefined,
      ...(nPos ? { pos: pos.map((v) => Math.round(v * 1000) / 1000) as [number, number, number], boden: false } : {}),
      ...(nDreh ? { dreh: dreh.map((v) => Math.round(v * 10) / 10) as [number, number, number] } : {}),
    }
    this.geloest.set(h, fertigH)
    RESTE.set(fertigH, groesster)
    return fertigH
  }

  gelenkOrt(name: string): THREE.Vector3 {
    if (name.startsWith("@")) return this.koerper.punkt(name.slice(1) as Punkt)
    const m = this.modell?.gelenkPunkt(name)
    if (m) return m
    return (name === "becken" ? this.koerper.becken : this.koerper.k[name]).getWorldPosition(new THREE.Vector3())
  }

  /** Sichtbare Haut als Punkte in Weltkoordinaten */
  punkte(): THREE.Vector3[] {
    const liste: THREE.Vector3[] = []
    const v = new THREE.Vector3()
    if (this.modell) for (const p of this.modell.proben) for (const i of p.index) liste.push(p.mesh.localToWorld(p.mesh.getVertexPosition(i, v)).clone())
    else for (const p of this.koerper.proben) for (const q of p.punkte) liste.push(q.clone().applyMatrix4(p.mesh.matrixWorld))
    return liste
  }

  hindernisse(): Hindernis[] {
    const liste: Hindernis[] = []
    for (const o of this.fest) if (!GEHALTEN.has(o.name)) o.traverse((x) => (x as THREE.Mesh).isMesh && liste.push(hindernis(x as THREE.Mesh)))
    return liste
  }

  /**
   * Sitzfläche (Bank, Stuhl, Kasten) auf die Höhe des Modells in der Zielhaltung senken: das Modell hat andere
   * Proportionen als die gerechnete Figur und säße sonst im Polster. Die Füße bleiben dabei auf dem Boden.
   */
  private sitzAnpassen(ziel: Haltung) {
    if (!this.fest.some((o) => /bank|stuhl|box/.test(o.name))) return
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle(ziel)
    this.modell?.uebernehmen(ziel.boden !== false)
    const pk = this.punkte()
    const unten = Math.max(0, MATTE - Math.min(...pk.map((p) => p.y)))
    const becken = this.koerper.becken.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, unten, 0))
    for (const art of ["bank", "stuhl", "box"]) {
      // Box oder Stufe unter dem Fuß ist kein Sitz: ihre Höhe gehört zur Übung (Step-up, Stufe runter)
      const unterFuss = (o: THREE.Object3D) => /^(fuss|ferse|zehen)/.test(String((o.userData.hilfsmittel as { unter?: string } | undefined)?.unter ?? ""))
      const teile = this.fest.filter((o) => o.name === art && !unterFuss(o)) as THREE.Mesh[]
      if (!teile.length) continue
      const grenzen = (m: THREE.Mesh) => {
        const bb = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!)
        return { oben: m.position.y + bb.max.y * m.scale.y, unten: m.position.y + bb.min.y * m.scale.y }
      }
      // Sitzfläche: beim Stuhl das Teil am Boden (die Lehne ragt höher), sonst das oberste (Polster der Bank, Box)
      const sitz = art === "stuhl" ? teile.find((m) => grenzen(m).unten < 0.01) ?? teile[0] : teile.reduce((a, b) => (grenzen(b).oben > grenzen(a).oben ? b : a))
      const h = hindernis(sitz)
      let tief = 0
      for (const p of pk) {
        const v = herausschieben(h, p.clone().setY(p.y + unten), becken)
        // nur von oben eingesunken zählt, seitlich (Füße am Kasten) schiebt die Figur weg
        if (v && v.y > 0.7 * v.length()) tief = Math.max(tief, v.length())
      }
      // Sitz unter dem Gesäß, das in der Zielhaltung knapp darüber schwebt (Box Squat, Sitzen am Stuhl): der Sitz
      // wächst bis zu 15 cm an das Gesäß heran; weiter weg ist die Zielhaltung ein Stand (Aufstehen vom Stuhl)
      if (tief < 0.005) {
        const unterGesaess = (sitz.userData.hilfsmittel as { unter?: string } | undefined)?.unter === "gesaess"
        if (!unterGesaess) continue
        const bb = new THREE.Box3().setFromObject(sitz)
        const ueber = pk.filter((p) => p.x >= bb.min.x && p.x <= bb.max.x && p.z >= bb.min.z && p.z <= bb.max.z && p.y + unten > bb.max.y - 0.02)
        if (!ueber.length) continue
        const luecke = Math.min(...ueber.map((p) => p.y + unten)) - bb.max.y
        if (luecke < 0.01 || luecke > 0.15) continue
        tief = -luecke
      }
      tief = Math.min(tief, grenzen(sitz).oben - 0.06)
      for (const m of teile) {
        const g = grenzen(m)
        if (g.unten < 0.01) {
          // steht auf dem Boden (Box, Bein der Bank): kürzer werden
          const hoehe = g.oben - g.unten
          const neu = Math.max(0.03, hoehe - tief)
          m.scale.y *= neu / hoehe
          m.position.y = neu / 2
        } else m.position.y -= tief
        this.festBasis.set(m, m.position.clone())
      }
    }
  }

  /**
   * Wände stehen an der Zielhaltung. Ragt in einer anderen Phase ein Körperteil hinein, rückt die Wand um dieses Maß
   * weg, statt die Figur samt Füßen über den Boden zu schieben.
   */
  private wandAnpassen() {
    const waende = this.fest.filter((o) => o.name === "wand") as THREE.Mesh[]
    if (!waende.length) return
    const gesamt = this.laenge() / (this.d.seiten ? 2 : 1)
    const becken = this.koerper.becken.getWorldPosition(new THREE.Vector3())
    const lagen: THREE.Vector3[][] = []
    // Zielhaltung zuerst: an ihr liegt der Kontakt, die anderen Phasen dürfen die Wand nicht weiter wegdrücken
    const ziel = this.d.ziel || this.d.schritte?.[Math.floor((this.d.schritte.length - 1) / 2)]?.h || this.d.start
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle(ziel)
    this.modell?.uebernehmen(ziel.boden !== false)
    lagen.push(this.punkte())
    for (let i = 0; i <= 24; i++) {
      const st = standZu(this.d, (i / 24) * gesamt * 0.999, this.haltenS)
      this.koerper.wurzel.position.set(0, 0, 0)
      this.stelleStand({ ...st, atem: 0 })
      this.modell?.uebernehmen(st.haltung.boden !== false)
      lagen.push(this.punkte())
    }
    for (const w of waende) {
      const bb = w.geometry.boundingBox ?? (w.geometry.computeBoundingBox(), w.geometry.boundingBox!)
      const gr = bb.getSize(new THREE.Vector3())
      const achse = gr.x < gr.z ? "x" : "z"
      const dicke = Math.min(gr.x, gr.z)
      const seite = Math.sign(w.position[achse] - becken[achse]) || 1
      const flaeche = w.position[achse] - (seite * dicke) / 2
      let tief = 0
      // nur Punkte vor der Wandfläche zählen (Türrahmen, Wandkante: daneben ist frei)
      const quer = achse === "x" ? "z" : "x"
      const halb = gr[quer] / 2
      let tiefZiel = 0
      lagen.forEach((pk, i) => {
        for (const p of pk) if (Math.abs(p[quer] - w.position[quer]) <= halb && p.y <= w.position.y + gr.y / 2) tief = Math.max(tief, seite * (p[achse] - flaeche))
        if (i === 0) tiefZiel = Math.max(0, tief)
      })
      // gemessen wird nur, was über den Hautkontakt der Zielhaltung hinausgeht
      this.wandVersatz = Math.max(this.wandVersatz, tief - tiefZiel)
      if (tief > 0.003) {
        w.position[achse] += seite * (tief + 0.002)
        this.festBasis.set(w, w.position.clone())
      }
    }
  }

  /** Figur aus Boden und festen Gegenständen schieben. Liefert den Versatz (Welt). */
  private ausweichen(start?: THREE.Vector3): THREE.Vector3 {
    const c = start ? start.clone() : new THREE.Vector3()
    const hin = this.hindernisse()
    const pk = this.punkte()
    const becken = this.koerper.becken.getWorldPosition(new THREE.Vector3())
    const q = new THREE.Vector3()
    // Stangen und Kanten, die die Hände greifen (Rack, Barren, Tischkante): die Faust umschließt sie, Hände zählen dort nicht als Eindringen
    const haende = [this.koerper.punkt("hand_l"), this.koerper.punkt("hand_r")]
    const ohneHaende = pk.filter((p) => haende.every((h) => p.distanceTo(h) > 0.11))
    const gegriffen = (h: Hindernis) => /^(rack|barren|stange|tisch|bankgriff)$/.test(h.m.name)
    for (let runde = 0; runde < 8; runde++) {
      const schritt = new THREE.Vector3()
      let min = Infinity
      for (const p of pk) min = Math.min(min, p.y + c.y)
      if (min < MATTE - 0.002) schritt.y = MATTE - min
      for (const h of hin) {
        let groesster: THREE.Vector3 | null = null
        for (const p of gegriffen(h) ? ohneHaende : pk) {
          const v = herausschieben(h, q.copy(p).add(c).add(schritt), becken.clone().add(c))
          if (v && (!groesster || v.lengthSq() > groesster.lengthSq())) groesster = v
        }
        if (groesster) {
          schritt.add(groesster)
          this.schubWas.add(`${h.m.name || "?"}@${pk.length ? "" : ""}${groesster.toArray().map((x) => x.toFixed(2)).join(",")}`)
        }
      }
      if (schritt.lengthSq() < 1e-6) break
      c.add(schritt)
    }
    return c
  }

  /** Eine Haltung direkt zeigen (Werkzeug): mit Zielpunkten gelöst, Gegenstände wie im Ablauf */
  /** Ein Bild der Bewegung stellen: beim Überblenden mit gedrehten Kugelgelenken, sonst die Haltung */
  stelleStand(st: Stand) {
    if (st.paar && st.paar.u > 0 && st.paar.u < 1) this.koerper.stelleGemischt(st.paar.a, st.paar.b, st.paar.u, st.atem)
    else this.koerper.stelle(st.haltung, st.atem)
  }

  stelleHaltung(h: Haltung) {
    const g = this.zuordnung.get(h) ?? this.loese(h)
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle(g)
    this.modell?.uebernehmen(g.boden !== false)
    this.schub.set(0, 0, 0)
    // tiefster Hautpunkt vor dem Ausweichen (Werkzeug: wo die Figur in den Boden taucht)
    this.tiefsterPunkt = this.punkte().reduce((a, b) => (b.y < a.y ? b : a), new THREE.Vector3(0, 9, 0))
    if (this.fest.length || g.boden === false) {
      const c = this.ausweichen()
      this.schub.copy(c)
      if (c.lengthSq() > 1e-8) {
        this.koerper.wurzel.position.copy(c)
        this.koerper.wurzel.updateMatrixWorld(true)
        if (this.modell) {
          this.modell.modell.position.add(c)
          this.modell.modell.updateMatrixWorld(true)
        }
      }
    }
  }

  /** Höhe der Fläche unter einem Punkt: Oberkante einer Box, Stufe, Bank … darunter, sonst der Boden */
  private auflageUnter(p: THREE.Vector3): number {
    let y = MATTE
    const box = new THREE.Box3()
    for (const o of this.fest) {
      if (GEHALTEN.has(o.name)) continue
      o.traverse((x) => {
        if (!(x as THREE.Mesh).isMesh) return
        box.setFromObject(x)
        if (p.x < box.min.x - 0.02 || p.x > box.max.x + 0.02 || p.z < box.min.z - 0.02 || p.z > box.max.z + 0.02) return
        if (box.max.y <= p.y + 0.03 && box.max.y > y) y = box.max.y
      })
    }
    return y
  }

  /** Haltungen, in denen die Rechenfigur auf dem Boden liegt oder steht (nicht Flugphase, Hang oder nur auf der Bank) */
  private amBoden = new WeakMap<Haltung, boolean>()

  private liegtAuf(h: Haltung): boolean {
    let ja = this.amBoden.get(h)
    if (ja !== undefined) return ja
    this.festSpiegeln(false)
    this.koerper.wurzel.position.set(0, 0, 0)
    this.koerper.stelle(h)
    ja = this.koerper.tiefster() < MATTE + 0.02
    if (!ja && this.modell) {
      this.modell.uebernehmen(h.boden !== false)
      const c = this.fest.length || h.boden === false ? this.ausweichen() : new THREE.Vector3()
      ja = Math.min(...this.punkte().map((p) => p.y)) + c.y < MATTE + 0.02
    }
    this.amBoden.set(h, ja)
    return ja
  }

  /** Feste Gegenstände stehen gerade gespiegelt (zweite Seite) */
  private festGespiegelt = false

  /** Zweite Seite: Box, Stuhl, Wand an der Seite wechseln mit der Figur auf die andere Seite */
  private festSpiegeln(ja: boolean) {
    if (ja === this.festGespiegelt) return
    this.festGespiegelt = ja
    for (const o of this.fest) {
      o.position.x = -o.position.x
      o.rotation.y = -o.rotation.y
      o.rotation.z = -o.rotation.z
      const basis = this.festBasis.get(o)
      if (basis) basis.x = -basis.x
      o.updateMatrixWorld(true)
    }
  }

  stelle(t: number): Stand {
    const st = standZu(this.d, t, this.haltenS)
    // Übergang zwischen zwei Haltungen auf dem Boden (z. B. aus dem Stand ins Liegen): auch dazwischen auf dem Boden
    const uebergang = !!st.enden && this.liegtAuf(st.enden[0]) && this.liegtAuf(st.enden[1])
    this.festSpiegeln(st.gespiegelt)
    this.koerper.wurzel.position.set(0, 0, 0)
    this.stelleStand(st)
    this.modell?.uebernehmen(st.haltung.boden !== false)
    // Das Modell hat andere Maße als die Rechenfigur: steht oder liegt diese auf dem Boden, einer Box oder Stufe,
    // setzt sich auch das Modell dort ab (sonst schwebt es, z. B. auf der Box um die Differenz der Beinlänge)
    let absenken: THREE.Vector3 | undefined
    if (uebergang) {
      const unten = Math.min(...this.punkte().map((p) => p.y))
      if (unten > MATTE + 0.01) absenken = new THREE.Vector3(0, MATTE - unten, 0)
    } else if (this.modell) {
      // der Punkt der Rechenfigur, der einer Fläche am nächsten ist (Standfuß auf der Box, Rücken am Boden …)
      let tp = new THREE.Vector3(0, Infinity, 0)
      let auflage = MATTE
      for (const p of this.koerper.weltPunkte()) {
        if (p.y - MATTE > tp.y - auflage + 0.6) continue
        const a = this.auflageUnter(p)
        if (p.y - a < tp.y - auflage) {
          tp = p
          auflage = a
        }
      }
      if (tp.y - auflage < 0.02) {
        // nur die Haut über dieser Stelle zählt (der freie Fuß darf neben der Box tiefer hängen)
        const nah = this.punkte().filter((p) => Math.hypot(p.x - tp.x, p.z - tp.z) < 0.15)
        const unten = nah.length ? Math.min(...nah.map((p) => p.y)) : auflage
        if (unten > auflage + 0.01) absenken = new THREE.Vector3(0, auflage - unten, 0)
      }
    }
    // Nur nötig mit Gegenständen oder ohne Bodenkontakt (sonst steht die Figur schon auf dem Boden)
    this.schub.set(0, 0, 0)
    if (this.fest.length || st.haltung.boden === false || absenken) {
      const c = this.ausweichen(absenken)
      this.schub.copy(c)
      if (c.lengthSq() > 1e-8) {
        this.koerper.wurzel.position.copy(c)
        this.koerper.wurzel.updateMatrixWorld(true)
        if (this.modell) {
          this.modell.modell.position.add(c)
          this.modell.modell.updateMatrixWorld(true)
          this.modell.haareFallen(MATTE)
        }
      }
      // Die Stange hängt an den Händen: sie wandert mit
      for (const o of this.fest) if (GEHALTEN.has(o.name)) o.position.copy(this.festBasis.get(o)!).add(c)
    }
    this.modell?.gesicht(t)
    if (anzeige.gelenke) {
      if (!this.skelett) {
        this.skelett = new Skelett()
        this.szene.add(this.skelett.gruppe)
      }
      this.skelett.gruppe.visible = true
      this.skelett.stelle((n) => this.gelenkOrt(n))
    } else if (this.skelett) this.skelett.gruppe.visible = false
    for (const o of this.beweglich) this.szene.remove(o)
    // Zweite Seite: was die rechte Hand hielt, hält jetzt die linke
    this.beweglich = beweglicheHilfsmittel(this.koerper, (this.d.hilfsmittel || []).map((h) => (st.gespiegelt ? gespiegeltesHilfsmittel(h) : h)))
    for (const o of this.beweglich) this.szene.add(o)
    return st
  }

  /** Vom Nutzer gewischte Drehung (Bogenmaß), Zoom und Verschiebung des Blickpunkts (m), zusätzlich zur Ansicht der Übung */
  blick = { azi: 0, hoehe: 0, nah: 1, x: 0, y: 0 }
  /** Prüfwerkzeug: Kamera auf ein Gelenk richten (z. B. fuss_l), Abstand in m */
  fokus: { gelenk: string; abstand: number } | null = null

  rahme(seiten: number) {
    const r = new THREE.Vector3(...(BLICK[this.d.ansicht] || BLICK.schraeg)).normalize()
    const azi = Math.atan2(r.x, r.z) + this.blick.azi
    const hoehe = THREE.MathUtils.clamp(Math.asin(r.y) + this.blick.hoehe, -0.05, 1.5)
    const dir = new THREE.Vector3(Math.cos(hoehe) * Math.sin(azi), Math.sin(hoehe), Math.cos(hoehe) * Math.cos(azi))
    const fov = rad(this.kamera.fov)
    this.kamera.aspect = seiten
    // Verschiebung quer zur Blickrichtung (rechts und oben im Bild)
    const rechts = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize()
    const oben = new THREE.Vector3().crossVectors(dir, rechts).normalize()
    // Abstand so, dass alle Ecken des Umrisses mit etwas Rand ins Bild passen (statt einer Kugel um den Umriss)
    let noetig = (this.radius * 1.12) / Math.sin(fov / 2) / Math.min(1, seiten)
    if (this.rahmen) {
      const tv = Math.tan(fov / 2), th = tv * seiten
      const b = this.rahmen
      let d = 0
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const c = new THREE.Vector3(x, y, z).sub(this.mitte)
        const tiefe = c.dot(dir)
        d = Math.max(d, tiefe + Math.abs(c.dot(rechts)) / th, tiefe + Math.abs(c.dot(oben)) / tv)
      }
      noetig = d * 1.16
    }
    const mitte = this.fokus ? this.gelenkOrt(this.fokus.gelenk as never) : this.mitte
    const ziel = mitte.clone().addScaledVector(rechts, this.blick.x).addScaledVector(oben, this.blick.y)
    if (this.fokus) {
      this.kamera.position.copy(ziel).addScaledVector(dir, this.fokus.abstand)
      this.kamera.lookAt(ziel)
      this.kamera.updateProjectionMatrix()
      return
    }
    this.kamera.position.copy(ziel).addScaledVector(dir, Math.max(this.rahmen ? 0.9 : 1.6, noetig) / this.blick.nah)
    this.kamera.lookAt(ziel)
    this.kamera.updateProjectionMatrix()
  }
}

// ---------------------------------------------------------------- Ein Renderer für alle Canvas
let renderer: THREE.WebGLRenderer | null = null
let umgebungsLicht: THREE.Texture | null = null
/** Weiches Raumlicht für Spiegelungen und Schatten-Aufhellung (einmal je Renderer) */
function umgebung(r: THREE.WebGLRenderer) {
  if (!umgebungsLicht) {
    const pm = new THREE.PMREMGenerator(r)
    umgebungsLicht = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
  }
  return umgebungsLicht
}
function studio() {
  if (renderer) return renderer
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true
  // einfache Schattenfilterung: kaum sichtbarer Unterschied, deutlich weniger Rechenzeit auf dem Handy
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  return renderer
}

interface Eintrag {
  canvas: HTMLCanvasElement
  buehne: Buehne
  start: number
  sichtbar: boolean
  /** Anteil der Figur im Bild (0 bis 1): bewegt wird nur die, die am meisten zu sehen ist */
  anteil: number
  still: boolean
  melden?: (st: Stand) => void
  io?: IntersectionObserver
  /** Kurzer Tipp ohne Wischen (z. B. Vollbild öffnen); ohne diesen setzt ein Doppeltipp die Ansicht zurück */
  antippen?: () => void
}
const eintraege: Eintrag[] = []
/** Abstand zwischen zwei Bildern der bewegten Figur (15 pro Sekunde) */
const BILD_MS = 1000 / 15 - 2
let laeuft = false
let zuletzt = 0

function zeichne(e: Eintrag, t: number) {
  const r = studio()
  const { width, height } = e.canvas
  const g = r.getSize(new THREE.Vector2())
  if (g.x !== width || g.y !== height) r.setSize(width, height, false)
  if (!e.buehne.szene.environment) {
    e.buehne.szene.environment = umgebung(r)
    e.buehne.szene.environmentIntensity = 0.45
  }
  const st = e.buehne.stelle(e.still ? e.buehne.laenge() * 0.3 : t - e.start)
  e.buehne.rahme(width / height)
  r.render(e.buehne.szene, e.buehne.kamera)
  const ctx = e.canvas.getContext("2d")
  if (ctx) {
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(r.domElement, 0, 0, width, height)
  }
  e.melden?.(st)
}

function schleife(ms: number) {
  for (let i = eintraege.length - 1; i >= 0; i--)
    if (!eintraege[i].canvas.isConnected) {
      eintraege[i].io?.disconnect()
      eintraege.splice(i, 1)
    }
  if (!eintraege.length) {
    laeuft = false
    return
  }
  // 15 Bilder pro Sekunde reichen für ruhige Übungen und schonen Akku und Prozessor. Bewegt wird immer nur eine Figur:
  // die, die am meisten im Bild ist (im Vollbild die große); die anderen bleiben als Standbild stehen.
  if (ms - zuletzt > BILD_MS) {
    zuletzt = ms
    let beste: Eintrag | null = null
    for (const e of eintraege) if (e.sichtbar && !e.still && (!beste || e.anteil > beste.anteil || (e.anteil === beste.anteil && e.canvas.width * e.canvas.height > beste.canvas.width * beste.canvas.height))) beste = e
    if (beste) zeichne(beste, ms / 1000)
  }
  requestAnimationFrame(schleife)
}

/**
 * Zeigt eine Dehnung in der Canvas, solange sie sichtbar ist. haltenS: Haltezeit aus der Vorgabe. melden bekommt
 * Phase und Restzeit für die Anzeige unter der Figur. Bei „Bewegung reduzieren“ ein Standbild in der Dehnung.
 */
export function zeigeDehnung(canvas: HTMLCanvasElement, d: Dehnung, haltenS?: number, melden?: (st: Stand) => void, antippen?: () => void): () => void {
  const fenster = canvas.ownerDocument.defaultView ?? window
  const still = !!fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  const e: Eintrag = { canvas, buehne: new Buehne(d, haltenS), start: performance.now() / 1000, sichtbar: true, anteil: 1, still, melden, antippen }
  eintraege.push(e)
  zeichne(e, performance.now() / 1000)
  if ("IntersectionObserver" in fenster) {
    e.io = new fenster.IntersectionObserver(
      (es) => {
        for (const x of es) {
          e.sichtbar = x.isIntersecting
          e.anteil = x.isIntersecting ? x.intersectionRatio : 0
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    )
    e.io.observe(canvas)
  }
  if (!laeuft) {
    laeuft = true
    requestAnimationFrame(schleife)
  }
  const losLassen = wischenDreht(e)
  return () => {
    losLassen()
    e.io?.disconnect()
    const i = eintraege.indexOf(e)
    if (i >= 0) eintraege.splice(i, 1)
  }
}

/**
 * Wischen auf der Figur dreht die Ansicht frei (waagerecht um die Figur, senkrecht von unten bis oben), zwei Finger
 * zoomen (bis zehnfach) und verschieben, das Mausrad zoomt. Ein kurzer Tipp ruft antippen (Vollbild), sonst stellt ein
 * Doppeltipp die Ansicht der Übung wieder her.
 */
function wischenDreht(e: Eintrag): () => void {
  const c = e.canvas
  const finger = new Map<number, { x: number; y: number }>()
  let abstand = 0
  let mitteAlt: { x: number; y: number } | null = null
  let letzterTipp = 0
  let start = { x: 0, y: 0, t: 0 }
  let gewischt = false
  const neu = () => {
    if (e.still || !e.sichtbar) zeichne(e, performance.now() / 1000)
  }
  const zurueck = () => {
    e.buehne.blick = { azi: 0, hoehe: 0, nah: 1, x: 0, y: 0 }
    neu()
  }
  /** Bildschirm-Pixel in Meter am Blickpunkt (für das Verschieben) */
  const meterJePixel = () => {
    const k = e.buehne.kamera
    const weite = k.position.distanceTo(e.buehne.mitte) * 2 * Math.tan(rad(k.fov) / 2)
    return weite / (c.clientHeight || 300)
  }
  const ab = (ev: PointerEvent) => {
    const jetzt = performance.now()
    // Doppeltipp (auch ohne dblclick, das nicht jede WebView meldet)
    if (!e.antippen && finger.size === 0 && jetzt - letzterTipp < 320) zurueck()
    letzterTipp = jetzt
    if (finger.size === 0) {
      start = { x: ev.clientX, y: ev.clientY, t: jetzt }
      gewischt = false
    }
    finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    c.setPointerCapture?.(ev.pointerId)
    if (finger.size === 2) {
      const [a, b] = [...finger.values()]
      abstand = Math.hypot(a.x - b.x, a.y - b.y)
      mitteAlt = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      gewischt = true
    }
  }
  const zug = (ev: PointerEvent) => {
    const alt = finger.get(ev.pointerId)
    if (!alt) return
    if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) gewischt = true
    const b = e.buehne.blick
    if (finger.size === 1) {
      const breite = c.clientWidth || 300
      b.azi -= ((ev.clientX - alt.x) / breite) * Math.PI * 1.5
      b.hoehe += ((ev.clientY - alt.y) / breite) * Math.PI
    }
    finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    if (finger.size === 2) {
      const [p, q] = [...finger.values()]
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (abstand > 0) b.nah = THREE.MathUtils.clamp((b.nah * d) / abstand, 0.7, 10)
      abstand = d
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
      if (mitteAlt) {
        const s = meterJePixel()
        b.x -= (m.x - mitteAlt.x) * s
        b.y += (m.y - mitteAlt.y) * s
      }
      mitteAlt = m
    }
    neu()
  }
  const hoch = (ev: PointerEvent) => {
    finger.delete(ev.pointerId)
    abstand = 0
    mitteAlt = null
    if (finger.size === 0 && !gewischt && e.antippen && performance.now() - start.t < 300) e.antippen()
  }
  const rad_ = (ev: WheelEvent) => {
    ev.preventDefault()
    const b = e.buehne.blick
    b.nah = THREE.MathUtils.clamp(b.nah * Math.exp(-ev.deltaY * 0.0015), 0.7, 10)
    neu()
  }
  c.style.touchAction = "none"
  c.style.cursor = e.antippen ? "zoom-in" : "grab"
  c.addEventListener("pointerdown", ab)
  c.addEventListener("pointermove", zug)
  c.addEventListener("pointerup", hoch)
  c.addEventListener("pointercancel", hoch)
  c.addEventListener("wheel", rad_, { passive: false })
  return () => {
    c.removeEventListener("pointerdown", ab)
    c.removeEventListener("pointermove", zug)
    c.removeEventListener("pointerup", hoch)
    c.removeEventListener("pointercancel", hoch)
    c.removeEventListener("wheel", rad_)
  }
}

/** Prüfansichten (Entwicklermodus) für alle Figuren setzen und sofort neu zeichnen */
export function pruefansicht(a: { gelenke: boolean; raster: boolean; nackt: boolean; eng?: boolean }) {
  anzeige.gelenke = a.gelenke
  LOCKER.value = a.eng ? 0 : 1
  RASTER.value = a.raster ? 1 : 0
  NACKT.value = a.nackt ? 1 : 0
  for (const e of eintraege) zeichne(e, e.still ? 0 : performance.now() / 1000)
}

/** Standbild zu einer Zeit t (für Prüfungen und Vorschaubilder). */
export function standbild(canvas: HTMLCanvasElement, d: Dehnung, t: number, haltenS?: number, blick?: Partial<Buehne["blick"]>, fokus?: { gelenk: string; abstand: number }): Stand {
  const e: Eintrag = { canvas, buehne: new Buehne(d, haltenS), start: 0, sichtbar: true, anteil: 1, still: false }
  if (blick) Object.assign(e.buehne.blick, blick)
  if (fokus) e.buehne.fokus = fokus
  let st: Stand | null = null
  e.melden = (x) => (st = x)
  zeichne(e, t)
  return st!
}
export const _koerper = () => new Koerper()

/**
 * Prüfung (Werkzeug): Stellen im Ablauf, an denen die Figur mehr als `toleranz` Meter in den Boden oder in ein
 * Hilfsmittel eintaucht. Liefert je Fund Zeit, Gegenstand und Tiefe.
 */
export function _durchdringungen(d: Dehnung, haltenS = 8, schritt = 0.5, toleranz = 0.02) {
  const b = new Buehne(d, haltenS)
  const funde: { t: number; was: string; tiefe: number; hoehe: number }[] = []
  for (let t = 0; t < b.laenge(); t += schritt) {
    b.stelle(t)
    b.szene.updateMatrixWorld(true)
    const pk = b.punkte()
    const becken = b.koerper.becken.getWorldPosition(new THREE.Vector3())
    let unten = 0
    for (const p of pk) unten = Math.max(unten, MATTE - p.y)
    if (unten > toleranz) funde.push({ t, was: "Boden", tiefe: unten, hoehe: 0 })
    // wie beim Ausweichen: die Faust umschließt Stangen (Rack, Barren), dort zählen die Hände nicht
    const haende = [b.koerper.punkt("hand_l"), b.koerper.punkt("hand_r")]
    const ohneHaende = pk.filter((p) => haende.every((hd) => p.distanceTo(hd) > 0.11))
    for (const h of b.hindernisse()) {
      let tief = 0, hoehe = 0
      for (const p of /^(rack|barren|stange|tisch|bankgriff)$/.test(h.m.name) ? ohneHaende : pk) {
        const v = herausschieben(h, p, becken)
        if (v && v.length() > tief) {
          tief = v.length()
          hoehe = p.y
        }
      }
      if (tief > toleranz) funde.push({ t, was: h.m.name || h.m.geometry.type, tiefe: tief, hoehe })
    }
  }
  return funde
}

/**
 * Prüfwerkzeug: schwebt die gezeichnete Figur in der laufenden Animation? Für jedes Bild der kleinste Abstand der
 * Hautpunkte zum Boden oder zu einem festen Gegenstand (Bank, Rack, Stange, Wand ...). Liefert die Bilder, in denen
 * dieser Abstand über der Toleranz liegt (bei Sprüngen ist das die Flugphase).
 */
export function _schweben(d: Dehnung, haltenS = 8, schritt = 0.5, toleranz = 0.04) {
  const b = new Buehne(d, haltenS)
  const funde: { t: number; abstand: number }[] = []
  const box = new THREE.Box3()
  for (let t = 0; t < b.laenge(); t += schritt) {
    b.stelle(t)
    b.szene.updateMatrixWorld(true)
    const pk = b.punkte()
    let ab = Infinity
    for (const p of pk) ab = Math.min(ab, p.y - MATTE)
    for (const o of b.fest) o.traverse((x) => {
      if (!(x as THREE.Mesh).isMesh) return
      box.setFromObject(x)
      for (const p of pk) ab = Math.min(ab, box.distanceToPoint(p))
    })
    if (ab > toleranz) funde.push({ t, abstand: Math.round(ab * 1000) / 1000 })
  }
  return funde
}

/** Hilfsmittel, an denen der genannte Körperteil wirklich anliegen muss (gehaltene Gewichte, Bänder, Kabel nicht) */
const KONTAKT_ARTEN = /^(wand|bank|stuhl|box|schraegbank|tisch|stange|tuer|barren|rolle|ball|kissen|gymnastikball|medizinball)$/

/**
 * Prüfwerkzeug: berührt der Körperteil, der laut Übung an Wand, Bank, Kiste, Stange … liegt, diese auch? Für jedes
 * solche Hilfsmittel der kleinste Abstand der Haut rund um diesen Punkt (15 cm) zum Gegenstand über die ganze
 * Animation. Liefert die Hilfsmittel, bei denen er nie unter die Toleranz kommt.
 */
export function _kontakte(d: Dehnung, haltenS = 8, schritt = 0.25, toleranz = 0.03) {
  const b = new Buehne(d, haltenS)
  const gruppen = new Map<Hilfsmittel, THREE.Mesh[]>()
  for (const o of b.fest) {
    const h = o.userData.hilfsmittel as Hilfsmittel | undefined
    if (!h || !KONTAKT_ARTEN.test(h.art)) continue
    const liste = gruppen.get(h) || []
    o.traverse((x) => (x as THREE.Mesh).isMesh && liste.push(x as THREE.Mesh))
    gruppen.set(h, liste)
  }
  const ergebnis: { art: string; punkt: string; abstand: number; t: number }[] = []
  if (!gruppen.size) return ergebnis
  const bestes = new Map<Hilfsmittel, { abstand: number; t: number }>()
  const box = new THREE.Box3()
  for (let t = 0; t < b.laenge(); t += schritt) {
    b.stelle(t)
    b.szene.updateMatrixWorld(true)
    const pk = b.punkte()
    for (const [h, meshes] of gruppen) {
      const name = ("an" in h ? h.an : "unter" in h ? h.unter : "von" in h ? h.von : null) as Punkt | null
      if (!name) continue
      const mitte = b.koerper.punkt(name)
      // feste Wandfläche (ebene): der Punkt richtet sie nur aus, anliegen darf jeder Körperteil (Hände, Fuß, Knie)
      // unter dem Körper (Box, Bank, Rolle, Ball): der Punkt richtet es nur aus, berühren darf jeder Körperteil
      const ganz = (h.art === "wand" && h.ebene !== undefined) || "unter" in h
      const nah = ganz ? pk : pk.filter((p) => p.distanceTo(mitte) < 0.15)
      let ab = Infinity
      for (const m of meshes) {
        box.setFromObject(m)
        for (const p of nah.length ? nah : [mitte]) ab = Math.min(ab, box.distanceToPoint(p))
      }
      const alt = bestes.get(h)
      if (!alt || ab < alt.abstand) bestes.set(h, { abstand: ab, t })
    }
  }
  for (const [h, w] of bestes) {
    const name = "an" in h ? h.an : "unter" in h ? h.unter : "von" in h ? h.von : "?"
    if (w.abstand > toleranz) ergebnis.push({ art: h.art, punkt: String(name), abstand: Math.round(w.abstand * 1000) / 1000, t: w.t })
  }
  return ergebnis
}

/**
 * Messung (Werkzeug): Weltkoordinaten der Gelenke und Marken der Figur in einer Haltung, so wie sie gezeichnet wird
 * (mit Modell, Bodenkontakt und Ausweichen vor Gegenständen). Für die Prüfung gegen die Ausführung der Übung.
 */
/**
 * Werkzeug: Bahn von Knien und Ellbogen über eine Runde der Bewegung, so wie die Figur sie zeigt (n Bilder).
 * Je Bild die Gelenke Hüfte, Knie, Knöchel, Schulter, Ellbogen, Handgelenk beider Seiten (für die Messung, ob Knie
 * und Ellbogen seitlich hin und her wackeln).
 */
export function _bahn(d: Dehnung, n = 120): Record<string, [number, number, number]>[] {
  const b = new Buehne({ ...d, seiten: false }, 8)
  const gesamt = b.laenge()
  const namen = (["l", "r"] as const).flatMap((s) => ["huefte_", "knie_", "fuss_", "schulter_", "ellbogen_", "hand_"].map((x) => x + s))
  const aus: Record<string, [number, number, number]>[] = []
  for (let i = 0; i < n; i++) {
    const t = (i / n) * gesamt * 0.999
    const st = standZu(b.d, t)
    b.koerper.wurzel.position.set(0, 0, 0)
    b.stelleStand(st)
    b.modell?.uebernehmen(st.haltung.boden !== false)
    b.szene.updateMatrixWorld(true)
    const bild: Record<string, [number, number, number]> = {}
    // Phase der Bewegung (Nummer des Schritts), damit die Messung Hin und Her innerhalb einer Phase findet
    let rest = t, phase = 0
    for (const s of ablauf(b.d)) {
      if (rest <= s.s) break
      rest -= s.s
      phase++
    }
    bild._phase = [phase, 0, 0]
    for (const m of namen) {
      const v = b.gelenkOrt(m)
      bild[m] = [v.x, v.y, v.z]
    }
    aus.push(bild)
  }
  return aus
}

export function _messen(d: Dehnung, h: Haltung): Record<string, [number, number, number]> {
  const b = new Buehne({ ...d, seiten: false }, 8)
  b.schubWas.clear()
  b.stelleHaltung(h)
  b.szene.updateMatrixWorld(true)
  const aus: Record<string, [number, number, number]> = {}
  const v = (p: THREE.Vector3): [number, number, number] => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000, Math.round(p.z * 1000) / 1000]
  for (const [a, z] of KETTE) for (const n of [a, z]) if (!aus["g:" + n]) aus["g:" + n] = v(b.gelenkOrt(n))
  for (const n of Object.keys(b.koerper.marken)) aus[n] = v(b.koerper.punkt(n as Punkt))
  aus["_rest"] = [Math.round(b.restfehler * 1000) / 1000, 0, 0]
  ;(aus as Record<string, unknown>)["_restWo"] = b.restWo
  aus["_wand"] = [Math.round(b.wandVersatz * 1000) / 1000, 0, 0]
  aus["_schub"] = v(b.schub)
  aus["_tief"] = v(b.tiefsterPunkt)
  ;(aus as Record<string, unknown>)["_was"] = [...b.schubWas]
  // Vorderseite des Rumpfs im Rahmen der Schultern: je 2,5 cm den Rumpf hinauf (von -0,30 bis +0,05) die vorderste
  // Hautstelle nahe der Mitte (|x| < 7 cm), damit sich prüfen lässt, ob eine Last die Brust berührt
  const mitteS = b.gelenkOrt("schulter_l").add(b.gelenkOrt("schulter_r")).multiplyScalar(0.5)
  const inv = b.koerper.k.bws.getWorldQuaternion(new THREE.Quaternion()).invert()
  const brust = Array.from({ length: 15 }, () => -1)
  // Hände und Unterarme gehören nicht zur Brust
  const arm = (["l", "r"] as const).flatMap((s) => [b.gelenkOrt(`ellbogen_${s}`), b.gelenkOrt(`hand_${s}`), b.koerper.punkt(`hand_${s}`)])
  const nahArm = (q: THREE.Vector3) => {
    for (let i = 0; i < arm.length; i += 3) {
      const [e, w, h] = [arm[i], arm[i + 1], arm[i + 2]]
      if (q.distanceTo(h) < 0.1 || q.distanceTo(w) < 0.08) return true
      const d = w.clone().sub(e), t = Math.max(0, Math.min(1, q.clone().sub(e).dot(d) / d.lengthSq()))
      if (q.distanceTo(e.clone().addScaledVector(d, t)) < 0.06) return true
    }
    return false
  }
  for (const q of b.punkte()) {
    if (nahArm(q)) continue
    const l = q.sub(mitteS).applyQuaternion(inv)
    if (Math.abs(l.x) > 0.07) continue
    const i = Math.round((l.y + 0.3) / 0.025)
    if (i >= 0 && i < 15) brust[i] = Math.max(brust[i], Math.round(l.z * 1000) / 1000)
  }
  ;(aus as Record<string, unknown>)["_brust"] = brust
  return aus
}
