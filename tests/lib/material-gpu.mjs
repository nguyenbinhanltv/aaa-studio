// Optional, isolated TSL trial. Only the full-material metal profile on a neutral sphere.
// Leave the Studio renderer and production bundle alone. Inputs come from the WebGL2 test.
import * as T from 'three/webgpu'
import { float, vec3, normalView, positionViewDirection, clamp, dot, normalize, smoothstep, uniform } from 'three/tsl'

export async function trial({ views, settings, size, radius, distance, colour }) {
  if (!navigator.gpu) return { skipped: 'navigator.gpu is unavailable' }
  const started = performance.now()
  const renderer = new T.WebGPURenderer({ antialias: false, forceWebGL: false })
  try {
    await renderer.init()
    if (!renderer.backend.isWebGPUBackend) return { skipped: 'Three.js fell back to WebGL2' }
    const adapter = renderer.backend.device?.adapterInfo
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(35, 1, 0.01, 20)
    const geometry = new T.SphereGeometry(radius, 128, 96)
    const material = new T.MeshBasicNodeMaterial()
    const facing = clamp(dot(normalView, positionViewDirection), 0, 1)
    const rim = smoothstep(0.18, 0.92, float(1).sub(facing))
    const half = normalize(positionViewDirection.add(vec3(0.28, 0.75, 0.58)))
    const spec = clamp(dot(half, normalView), 0, 1)
    const band = smoothstep(0.89, 0.98, spec).add(smoothstep(0.45, 0.94, rim).mul(0.5))
    const z = uniform(1)
    const gain = uniform(1)
    const side = smoothstep(-0.4, 0.65, z).mul(0.25).add(0.75)
    const linear = new T.Color(colour)
    const base = vec3(linear.r, linear.g, linear.b)
    const shade = float(1).sub(facing.mul(0.5)).mul(side).mul(settings.shade / 100)
    const highlight = band.mul(settings.gloss / 100).add(rim.mul(settings.rim / 100))
    material.colorNode = base.add(base.mul(shade).add(highlight).mul(gain))
    scene.add(new T.Mesh(geometry, material))
    renderer.setSize(size, size, false)
    renderer.setClearColor(0x00ff00)
    const sheet = document.createElement('canvas')
    sheet.width = size * views.length
    sheet.height = size * 2
    const ctx = sheet.getContext('2d', { willReadFrequently: true })
    const results = []
    let coldMs
    for (const [i, { yaw, expected }] of views.entries()) {
      const picture = new Image()
      picture.src = expected
      await picture.decode()
      ctx.drawImage(picture, size * i, 0)
      camera.position.set(distance * Math.sin(yaw), 0, distance * Math.cos(yaw))
      camera.lookAt(0, 0, 0)
      z.value = Math.cos(yaw)
      gain.value = T.MathUtils.lerp(settings.profile / 100, z.value > 0 ? 1 : settings.back / 100,
        T.MathUtils.smoothstep(Math.abs(z.value), 0, 1))
      const t0 = performance.now()
      renderer.render(scene, camera)
      ctx.drawImage(renderer.domElement, size * i, size)
      const data = ctx.getImageData(size * i, 0, size, size * 2).data
      const elapsed = performance.now() - t0
      coldMs ??= performance.now() - started
      const offset = size * size * 4
      const green = k => data[k] === 0 && data[k + 1] === 255 && data[k + 2] === 0
      let overlap = 0, union = 0, max = 0, total = 0
      for (let j = 0; j < offset; j += 4) {
        const a = green(j), b = green(j + offset)
        if (a && b) continue
        union++
        if (a || b) continue
        overlap++
        for (let c = j; c < j + 3; c++) {
          const delta = Math.abs(data[c] - data[c + offset])
          total += delta
          max = Math.max(max, delta)
        }
      }
      results.push({ yaw, overlap, iou: overlap / union, mean: total / (3 * overlap), max, renderAndReadMs: elapsed })
    }
    material.dispose()
    geometry.dispose()
    return { vendor: adapter?.vendor, architecture: adapter?.architecture, coldMs, results, image: sheet.toDataURL() }
  } finally { renderer.dispose() }
}
