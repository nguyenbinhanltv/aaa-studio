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
