// Optional shader lab. The TSL imports and GPU device only belong to a user-requested comparison.
// Keep the BRDF, UV mask and view gain aligned with the linear MToon contribution in stylize.ts.
import * as G from 'three/webgpu'
import { attribute, clamp, dot, float, normalView, normalize, positionViewDirection, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl'

function nodes(p, colour) {
  const direction = positionViewDirection
  const facing = clamp(dot(normalView, direction), 0, 1)
  const rim = smoothstep(0.18, 0.92, float(1).sub(facing))
  const half = normalize(direction.add(vec3(0.28, 0.75, 0.58)))
  const spec = clamp(dot(half, normalView), 0, 1)
  const x = uniform(0), z = uniform(1), gain = uniform(1)
  const side = smoothstep(-0.4, 0.65, z).mul(0.25).add(0.75)
  const iris = uv().sub(vec2(p.u / 100, p.v / 100)).div(Math.max(p.radius / 100, 0.001))
  let mask = p.mask === 'iris' ? float(1).sub(smoothstep(0.88, 1, iris.length()))
    : p.mask === 'red' ? clamp(attribute('color', 'vec3').x, 0, 1) : float(1)
  let band
  switch (p.role) {
    case 'skin': band = smoothstep(0.72, 1, spec).mul(0.3); break
    case 'cloth': band = smoothstep(0.16, 0.95, spec).mul(0.45); break
    case 'hair': {
      const ridge = normalView.y.add(normalView.x.mul(0.11)).sub(0.27).abs()
      band = float(1).sub(smoothstep(0.02, 0.12, ridge)).mul(smoothstep(0.12, 0.9, facing))
      break
    }
    case 'metal': band = smoothstep(0.89, 0.98, spec).add(smoothstep(0.45, 0.94, rim).mul(0.5)); break
    case 'eye': {
      const spot = iris.add(vec2(0.21, 0.24)).sub(vec2(x, 0).mul(0.16))
      band = float(1).sub(smoothstep(0.065, 0.16, spot.length())).mul(smoothstep(0.3, 0.72, facing))
      mask = mask.mul(smoothstep(0.12, 0.55, z))
      break
    }
    default: throw Error('role')
  }
  const linear = new G.Color(colour)
  const base = vec3(linear.r, linear.g, linear.b)
  const shade = float(1).sub(facing.mul(0.5)).mul(side).mul(p.shade / 100)
  const highlight = band.mul(p.gloss / 100).add(rim.mul(p.rim / 100))
  const material = new G.MeshBasicNodeMaterial()
  material.colorNode = base.add(base.mul(shade).add(highlight).mul(gain).mul(mask))
  return { material, view(yaw) {
    x.value = Math.sin(yaw)
    z.value = Math.cos(yaw)
    gain.value = G.MathUtils.lerp(p.profile / 100, z.value > 0 ? 1 : p.back / 100,
      G.MathUtils.smoothstep(Math.abs(z.value), 0, 1))
  } }
}

export async function gpuViews(p, geometry, colour, size, capture, active) {
  const renderer = new G.WebGPURenderer({ antialias: false, alpha: true, forceWebGL: false })
  let shader
  try {
    await renderer.init()
    if (!renderer.backend.isWebGPUBackend || !active()) return false
    const scene = new G.Scene()
    shader = nodes(p, colour)
    scene.add(new G.Mesh(geometry, shader.material))
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(size, size, false)
    capture(renderer, scene, shader.view)
    return true
  } finally {
    shader?.material.dispose()
    renderer.dispose()
  }
}
