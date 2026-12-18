/*!
00GameDevs exported assets — original code only
This license applies only to original code delivered by the VFX, Shader and Object copy/download functions. Website UI code, branding, avatars and promotional images are not licensed by this notice. Third-party code retains its own copyright and license.

The MIT License

Copyright (c) 2026 00GameDevs (@00vchannel)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

Third-party dependency: Three.js (including its addons).
Keep the notices supplied with each dependency when distributing your game.
Adapted geometry from Thousand Slashes and Fire God Sword.
*/
import * as T from 'three'

function surface(points: number[], uv: number[], triangles: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(triangles)
  return geo
}

// Diamond sections with a narrow root and a separate bevel on each face.
// Origin at the tip so every size of blade can land at the same contact.
export function jian() {
  const p = [0, 0, 0],
    uv = [0.5, 0],
    idx: number[] = []
  const rings = [
    [0.15, 0.53],
    [0.24, 0.62],
    [0.76, 0.94],
    [0.83, 1],
    [0.89, 0.62],
    [0.95, 0.26],
  ]
  rings.forEach(([y, w], j) => {
    p.push(w, y, 0, 0, y, -w * 0.44, -w, y, 0, 0, y, w * 0.44)
    uv.push(1, y, 0.5, y, 0, y, 0.5, y)
    for (let k = 0; k < 4; k++) {
      const a = j * 4 + k + 1,
        b = j * 4 + ((k + 1) % 4) + 1
      if (!j) idx.push(0, b, a)
      else idx.push(a - 4, b, a, a - 4, b - 4, b)
      if (j === rings.length - 1) idx.push(1 + rings.length * 4, a, b)
    }
  })
  p.push(0, 1, 0)
  uv.push(0.5, 1)
  return surface(p, uv, idx)
}

// Tip at y=0. One indexed mesh per design, so the entire flying rank
// shares a draw. UV.y packs material id in its integer part and height
// in its fraction (half scale keeps the pommel in the same interval).
export function forgedSword(royal: boolean) {
  const points: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  // Sections are [height, centre, half-width, ridge depth, offset].
  type Section = [number, number, number, number, number?]
  function loft(id: number, rows: Section[], side = 1) {
    const contour =
      id === 0
        ? [
            [-1, 0],
            [-0.74, 0.6],
            [-0.22, 0.77],
            [0, 1],
            [0.22, 0.77],
            [0.74, 0.6],
            [1, 0],
            [0.74, -0.6],
            [0, -1],
            [-0.74, -0.6],
          ]
        : [
            [-1, 0],
            [0, 1],
            [1, 0],
            [0, -1],
          ]
    const n = contour.length
    rows.forEach(([y, c, w, d, z = 0], row) => {
      const first = points.length / 3
      contour.forEach(([x, h], i) => {
        points.push(c * side + x * w, y, z + d * h)
        uv.push(0.5 + 0.5 * x, id + 0.5 * y)
        if (row) {
          const a = first + i,
            b = first + ((i + 1) % n)
          indices.push(a - n, b - n, a, a, b - n, b)
        }
      })
    })
  }
  const guard = 0.606
  loft(0, [
    [0, 0, 0, 0],
    [0.109, 0, 0.37, 0.13],
    [0.413, 0, 0.78, 0.18],
    [0.508, 0, 0.93, 0.21],
    [0.55, 0, 0.81, 0.23],
    [0.581, 0, 0.92, 0.19],
    [guard, 0, 0.44, 0.17],
    [guard + 0.013, 0, 0, 0],
  ])
  const grip = royal ? 0.31 : 0.5
  loft(1, [
    [guard - 0.028, 0, 0, 0],
    [guard, 0, grip * 1.37, 0.27],
    [0.69, 0, grip, 0.24],
    [0.878, 0, grip * 0.83, 0.23],
    [0.9, 0, 0, 0],
  ])
  for (const y of [0.612, 0.872, 0.893]) {
    loft(2, [
      [y - 0.016, 0, 0, 0],
      [y, 0, grip * 1.67, 0.37],
      [y + 0.015, 0, 0, 0],
    ])
  }
  // A hollow three-point finial, open between the stamen and its enclosing petals.
  loft(2, [
    [0.884, 0, 0, 0],
    [0.96, 0, grip * 0.47, 0.144],
    [1, 0, 0, 0],
  ])
  for (const side of [-1, 1]) {
    loft(
      2,
      [
        [0.888, 0, 0, 0],
        [0.914, 0.61 * grip, 0.17, 0.12],
        [0.949, 1.02 * grip, 0.107, 0.095],
        [0.982, 1.53 * grip, 0, 0],
      ],
      side,
    )
    loft(
      2,
      [
        [0.91, grip * 0.42, 0, 0],
        [0.935, grip * 1.13, 0.104, 0.095],
        [0.97, grip * 0.38, 0, 0],
      ],
      side,
    )
  }

  // Closed feather sections travel away from the grip. The upper edge
  // sweeps back first, then each tapered tip turns up independently.
  const span = royal ? 3.12 : 4.38
  function feather(side: number, length: number, rise: number, width: number, layer: number) {
    const start = points.length / 3
    const rows = [
      [0, 0, 0],
      [0.12, 0.225, 0.42],
      [0.26, 0.488, 0.84],
      [0.4, 0.643, 1],
      [0.54, 0.699, 0.94],
      [0.68, 0.716, 0.72],
      [0.83, 0.77, 0.44],
      [0.93, 0.875, 0.22],
      [1, 1, 0],
    ]
    for (const [j, [u, lift, breadth]] of rows.entries()) {
      const x = side * (0.18 + u * length * span)
      const y = guard + rise * lift - 0.039 * layer * u
      const z = 0.09 + layer * 0.085 + Math.sin(u * Math.PI) * 0.18
      for (const [k, [v, d]] of [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ].entries()) {
        points.push(x, y + v * width * breadth, z + d * 0.113 * breadth)
        uv.push(0.5 + 0.5 * v, 3 + u * 0.5)
        if (!j) continue
        const a = start + j * 4 + k,
          b = start + j * 4 + ((k + 1) % 4)
        if (side > 0) indices.push(a - 4, a, b - 4, a, b, b - 4)
        else indices.push(a - 4, b - 4, a, a, b - 4, b)
      }
    }
  }
  for (const side of [-1, 1]) {
    feather(side, 1, 0.151, 0.034, 0)
    feather(side, 0.904, 0.125, 0.032, 1)
    feather(side, 0.741, 0.107, 0.028, 2)
    feather(side, 0.53, 0.095, 0.022, 3)
    feather(side, 0.8, 0.168, 0.008, 0)
    // Two short feather barbs pointing down the fuller.
    loft(
      4,
      [
        [0.402, 1.23, 0, 0],
        [0.503, 1.06, 0.176, 0.117],
        [0.571, 0.76, 0.19, 0.113],
        [guard, 0.21, 0, 0],
      ],
      side,
    )
  }
  loft(2, [
    [0.521, 0, 0, 0, 0.231],
    [guard, 0, 0.63, 0.14, 0.272],
    [0.66, 0, 0, 0, 0.22],
  ])
  loft(0, [
    [0.547, 0, 0, 0, 0.42],
    [guard, 0, 0.442, 0.115, 0.418],
    [0.641, 0, 0, 0, 0.417],
  ])
  return surface(points, uv, indices)
}

// Cambered, asymmetric ribbon. The trailing edge curls behind the target.
export function cut() {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= 64; i++) {
    const u = i / 64,
      a = (u - 0.5) * 3.6
    const lead = Math.pow(Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5), 0.48)
    const tail = Math.pow(Math.min(1, (1 - u) / 0.86), 0.82)
    const width = 0.45 * lead * tail
    for (let j = 0; j <= 4; j++) {
      const v = j / 4
      p.push(
        2.18 * Math.sin(a),
        (v - 0.5) * width + 0.26 * (u - 0.5),
        1.43 * Math.cos(a) - 0.7 + 0.14 * Math.sin(v * Math.PI),
      )
      uv.push(u, v)
      if (i && j) {
        const b = i * 5 + j
        idx.push(b - 6, b - 1, b, b - 6, b, b - 5)
      }
    }
  }
  return surface(p, uv, idx)
}
