// The sweep of the strike as a part of clear plastic: three long blades side by side, laid exactly over the red stroke of
// the ink (wake() of ink/sweep.ts). It is written again when its tail has moved, which follows the cut out of the words' place.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, Vector3 } from 'three'
import { wake } from '../ink/sweep'
import { lerp } from '../world'

/** The point the ink composes its stroke for: straight from the fighter's right. */
const EYE = new Vector3(-9, 1.1, 0.7)
const ALONG = 56
const ROWS = 160
/** The blades: from and to across the stroke, where they begin and end along it, metres they lie nearer to the eye. */
const BLADES = [
  [-1, -0.36, 0.09, 0.93, 0],
  [-0.44, 0.42, 0, 1, 0.02],
  [0.34, 1, 0.05, 0.965, -0.01],
] as const
/** Half a section of a blade, from its rim to its middle: how far across, how thick. A bevel, a flat, a shallow groove. */
const SECTION = [[-1, 0.12], [-0.86, 0.85], [-0.8, 1], [-0.3, 1], [-0.16, 0.62], [0.16, 0.62], [0.3, 1], [0.8, 1], [0.86, 0.85], [1, 0.12]] as const
const THICK = 0.0085

export class Wake {
  readonly geometry = new BufferGeometry()
  private readonly count = BLADES.length * 2 * (ALONG + 1) * SECTION.length
  private readonly p = new BufferAttribute(new Float32Array(this.count * 3), 3).setUsage(DynamicDrawUsage)
  /** The normal, and how thick the plastic is there. */
  private readonly n = new BufferAttribute(new Float32Array(this.count * 4), 4).setUsage(DynamicDrawUsage)
  private readonly rows: { p: Vector3; across: Vector3; out: Vector3; w: number }[] = []
  private from = -1

  constructor() {
    const s = wake(),
      last = s.p.length - 1,
      curve = new CatmullRomCurve3(s.p.map((q) => new Vector3(...q)), false, 'centripetal')
    for (let k = 0; k <= ROWS; k++) {
      const v = k / ROWS,
        i = Math.min(last - 1, Math.floor(v * last)),
        p = curve.getPoint(v),
        look = p.clone().sub(EYE).normalize(),
        across = new Vector3().crossVectors(curve.getTangent(v), look).normalize()
      this.rows.push({ p, across, out: look.negate(), w: lerp(s.w[i], s.w[i + 1], v * last - i) })
    }
    const index: number[] = [],
      row = SECTION.length
    for (let side = 0; side < BLADES.length * 2; side++)
      for (let j = 0; j < ALONG; j++)
        for (let i = 0; i < row - 1; i++) {
          const a = (side * (ALONG + 1) + j) * row + i
          if (side % 2) index.push(a, a + 1, a + row + 1, a, a + row + 1, a + row)
          else index.push(a, a + row, a + row + 1, a, a + row + 1, a + 1)
        }
    this.geometry.setIndex(index).setAttribute('position', this.p).setAttribute('normal', this.n)
    this.set(0)
  }

  /** Leaves away what lies before `from`, 0 to 1. */
  set(from: number) {
    if (from === this.from) return
    this.from = from
    const q = new Vector3(),
      n = new Vector3(),
      across = new Vector3()
    let k = 0
    for (const [u0, u1, v0, v1, near] of BLADES)
      for (const side of [1, -1])
        for (let j = 0; j <= ALONG; j++) {
          const first = Math.min(v1, Math.max(v0, from + v0 * (1 - from))),
            v = lerp(first, v1, j / ALONG),
            i = Math.min(ROWS - 1, Math.floor(v * ROWS)),
            f = v * ROWS - i,
            [a, b] = [this.rows[i], this.rows[i + 1]],
            whole = lerp(a.w, b.w, f),
            // pointed at both ends, along its outer rim
            tip = Math.min(1, (Math.max(0, v - first) / 0.22) ** 0.7 + 0.03, (Math.max(0, v1 - v) / 0.2) ** 0.62 + 0.02),
            half = (whole * (u1 - u0) * tip) / 2,
            middle = whole * (u1 - (u1 - u0) / 2) + (1 - tip) * whole * 0.25,
            thick = THICK * Math.min(1, half * 18)
          across.copy(a.across).lerp(b.across, f).normalize()
          SECTION.forEach(([m, h], s) => {
            const x = middle + m * half,
              bent = 0.22 * whole * (x / whole) ** 2,
              [m0, h0] = SECTION[Math.max(0, s - 1)],
              [m1, h1] = SECTION[Math.min(SECTION.length - 1, s + 1)],
              slope = ((h1 - h0) * thick) / Math.max(1e-4, (m1 - m0) * half)
            q.copy(a.p).lerp(b.p, f).addScaledVector(across, x).addScaledVector(a.out, side * h * thick - bent + near * tip)
            n.copy(a.out).multiplyScalar(side).addScaledVector(across, side * 0.44 * (x / whole) - Math.max(-2.5, Math.min(2.5, slope))).normalize()
            this.p.setXYZ(k, q.x, q.y, q.z)
            this.n.setXYZW(k++, n.x, n.y, n.z, (0.4 + 0.6 * h) * thick * 2)
          })
        }
    this.p.needsUpdate = true
    this.n.needsUpdate = true
  }
}
