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
  const guard = royal ? 0.67 : 0.757
  loft(0, [
    [0, 0, 0, 0],
    [0.095, 0, 0.43, 0.115],
    [0.19, 0, 0.615, 0.145],
    [0.39, 0, 0.69, 0.17],
    [guard - 0.103, 0, 0.78, 0.18],
    [guard - 0.044, 0, 0.99, 0.21],
    [guard, 0, 0.53, 0.17],
    [guard + 0.018, 0, 0, 0],
  ])
  const span = royal ? 1.64 : 2.72
  loft(1, [
    [guard - 0.03, 0, 0, 0],
    [guard, 0, 0.39, 0.28],
    [guard + 0.034, 0, 0.275, 0.22],
    [0.94, 0, 0.235, 0.205],
    [0.968, 0, 0, 0],
  ])
  loft(2, [
    [0.916, 0, 0, 0],
    [0.94, 0, 0.36, 0.3],
    [0.971, 0, 0.43, 0.3],
    [1, 0, 0, 0],
  ])
  for (const s of [-1, 1]) {
    // Swept quillons with a second, shorter return and open negative space.
    loft(
      2,
      [
        [guard - 0.085, span, 0, 0],
        [guard - 0.034, span * 0.72, 0.19, 0.12],
        [guard - 0.012, span * 0.49, 0.32, 0.19],
        [guard + 0.009, span * 0.22, 0.45, 0.23],
        [guard + 0.03, 0, 0, 0],
      ],
      s,
    )
    loft(
      3,
      [
        [guard - 0.022, 0.12, 0, 0],
        [guard + 0.011, span * 0.34, 0.28, 0.15],
        [guard + 0.055, span * 0.74, 0, 0],
      ],
      s,
    )
    if (royal) {
      // Gilded branches grow from a tapered central spine.
      loft(
        2,
        [
          [0.183, 0, 0, 0, 0.148],
          [0.266, 0.105, 0.037, 0.028, 0.174],
          [0.315, 0.304, 0.026, 0.022, 0.155],
          [0.35, 0.39, 0.012, 0.01, 0.145],
          [0.388, 0.56, 0, 0, 0.126],
        ],
        s,
      )
      loft(
        2,
        [
          [0.34, 0.019, 0, 0, 0.172],
          [0.406, 0.269, 0.05, 0.032, 0.164],
          [0.465, 0.335, 0.028, 0.024, 0.157],
          [0.556, 0.64, 0, 0, 0.135],
        ],
        s,
      )
      loft(
        3,
        [
          [0.233, 0.58, 0, 0],
          [0.314, 0.78, 0.108, 0.086],
          [0.353, 0.89, 0.11, 0.079],
          [0.436, 1.14, 0, 0],
        ],
        s,
      )
    }
  }
  if (royal) {
    loft(2, [
      [0.105, 0, 0, 0, 0.12],
      [0.268, 0, 0.055, 0.031, 0.168],
      [0.33, 0, 0.082, 0.04, 0.18],
      [0.401, 0, 0.229, 0.052, 0.18],
      [0.49, 0, 0.066, 0.038, 0.187],
      [0.63, 0, 0, 0, 0.205],
    ])
    loft(3, [
      [0.346, 0, 0, 0, 0.236],
      [0.401, 0, 0.156, 0.061, 0.232],
      [0.456, 0, 0, 0, 0.236],
    ])
  }
  loft(2, [
    [guard - 0.106, 0, 0, 0, 0.15],
    [guard, 0, 0.49, 0.11, 0.243],
    [guard + 0.05, 0, 0, 0, 0.22],
  ])
  if (royal) {
    // Recessed enamel under the crown with two swept prongs framing the stone.
    loft(1, [
      [guard - 0.09, 0, 0, 0, 0.36],
      [guard, 0, 0.39, 0.05, 0.36],
      [guard + 0.043, 0, 0, 0, 0.36],
    ])
    for (const s of [-1, 1]) {
      loft(
        2,
        [
          [guard - 0.126, 0.015, 0, 0, 0.35],
          [guard - 0.061, 0.23, 0.042, 0.03, 0.366],
          [guard - 0.026, 0.48, 0.058, 0.03, 0.275],
          [guard - 0.004, 0.77, 0.044, 0.02, 0.233],
          [guard + 0.041, 1.03, 0, 0, 0.142],
        ],
        s,
      )
      loft(
        1,
        [
          [guard - 0.064, 1.397, 0, 0, 0.103],
          [guard - 0.024, 1.017, 0.094, 0.019, 0.173],
          [guard + 0.001, 0.402, 0, 0, 0.248],
        ],
        s,
      )
    }
  }
  loft(3, [
    [guard - 0.062, 0, 0, 0, 0.42],
    [guard, 0, 0.245, 0.08, 0.422],
    [guard + 0.032, 0, 0, 0, 0.42],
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
