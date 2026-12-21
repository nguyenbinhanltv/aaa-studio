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
  // Short diamond point, straight parallel cutting planes and a recessed
  // channel immediately below the cloud-shaped collar.
  const point = royal ? 0.153 : 0.08
  loft(0, [
    [0, 0, 0, 0],
    [point * 0.46, 0, 0.41, 0.114],
    [point, 0, 0.81, 0.174],
    [0.56, 0, 0.971, 0.196],
    [0.614, 0, 1, 0.206],
    [0.654, 0, 0.934, 0.201],
    [0.671, 0, 0.725, 0.191],
    [0.691, 0, 0.91, 0.192],
    [0.707, 0, 0.5, 0.154],
    [0.719, 0, 0, 0],
  ])
  loft(1, [
    [0.695, 0, 0, 0],
    [0.719, 0, 0.412, 0.312],
    [0.755, 0, 0.311, 0.276],
    [0.923, 0, 0.279, 0.267],
    [0.952, 0, 0.341, 0.287],
    [0.978, 0, 0, 0],
  ])
  // Small dark stepped ferrules and flared, flat pommel.
  for (const y of [0.758, 0.938]) {
    loft(2, [
      [y - 0.014, 0, 0, 0],
      [y - 0.005, 0, 0.46, 0.343],
      [y + 0.005, 0, 0.46, 0.343],
      [y + 0.011, 0, 0, 0],
    ])
  }
  loft(2, [
    [0.944, 0, 0, 0],
    [0.97, 0, 0.576, 0.355],
    [0.988, 0, 0.651, 0.404],
    [1, 0, 0, 0],
  ])
  for (const s of [-1, 1]) {
    loft(
      2,
      [
        [0.676, 1.39, 0, 0],
        [0.696, 1.19, 0.257, 0.214],
        [0.708, 1.041, 0.502, 0.282],
        [0.731, 0.704, 0.44, 0.289],
        [0.746, 0.179, 0.263, 0.241],
        [0.75, 0, 0, 0],
      ],
      s,
    )
    loft(
      1,
      [
        [0.698, 1.28, 0, 0, 0.243],
        [0.712, 0.924, 0.196, 0.077, 0.263],
        [0.733, 0.277, 0, 0, 0.278],
      ],
      s,
    )
  }
  loft(2, [
    [0.651, 0, 0, 0, 0.217],
    [0.687, 0, 0.549, 0.104, 0.279],
    [0.721, 0, 0.764, 0.13, 0.293],
    [0.753, 0, 0, 0, 0.249],
  ])
  loft(3, [
    [0.68, 0, 0, 0, 0.43],
    [0.711, 0, 0.296, 0.101, 0.421],
    [0.737, 0, 0, 0, 0.421],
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
