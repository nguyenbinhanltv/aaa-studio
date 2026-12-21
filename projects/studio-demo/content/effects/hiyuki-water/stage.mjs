import * as T from 'three'
import { sample } from './score.mjs'
const v = (...a) => new T.Vector3(...a),
  up = v(0, 1, 0)
const sat = (x) => Math.min(1, Math.max(0, x))
export const victims = [
  [529, -1.51, 2.87, -1.28, -0.31],
  [555, 1.34, 4.62, 1.5, -0.37],
  [656, 1.06, 8.18, -2.53, 0.84],
  [656, 3.3, 8.11, 2.14, 0.85],
]
export function stage(scene) {
  scene.background = new T.Color(0x05080f)
  scene.fog = new T.FogExp2(0x080a10, 0.027)
  const sun = new T.DirectionalLight(0xffefe4, 2.35)
  sun.position.set(-3, 8, -2)
  sun.target.position.set(0, 0, 4)
  Object.assign(sun.shadow.camera, { near: 0.1, far: 26, left: -9, right: 9, top: 9, bottom: -9 })
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.009
  sun.shadow.bias = -0.00018
  const rim = new T.DirectionalLight(0x9bcaff, 2.1)
  rim.position.set(5, 4, -5)
  const key = new T.PointLight(0xffddbf, 29, 10)
  scene.add(sun, sun.target, rim, key, new T.HemisphereLight(0xf8f7ff, 0x918596, 1.65))
  const mat = new T.MeshStandardMaterial({ color: 0x484647, roughness: 0.42, metalness: 0.24 })
  const center = { value: v() }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hub = center
    shader.vertexShader =
      'varying vec3 pos;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n pos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 pos; uniform vec3 hub;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    vec2 p=mat2(.871,.491,-.491,.871)*pos.xz*1.46;
    vec2 f=abs(fract(p)-.5);
    float k=1.-smoothstep(.479,.499,max(f.x,f.y));
    float l=fract(sin(dot(floor(p),vec2(45.12,27.63)))*21453.);
    float fine=fract(sin(dot(floor(pos.xz*362.),vec2(12.,42.)))*14521.);
    diffuseColor.rgb*= (1.75-.88*k)*(.78+.14*l+.10*fine);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float spotlight=exp(-.031*dot(pos.xz-hub.xz,pos.xz-hub.xz));
    outgoingLight*=.089+.85*spotlight;
    #include <opaque_fragment>`,
        )
  }
  const floor = new T.Mesh(new T.PlaneGeometry(160, 160), mat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader:
        'varying vec2 c;void main(){gl_FragColor=vec4(.001,.004,.01,.6*smoothstep(.46,1.44,length(c)));}',
    }),
  )
  shade.frustumCulled = false
  shade.renderOrder = 99
  scene.add(shade)
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.55, 1.13),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { k: { value: 1 } },
      vertexShader:
        'varying vec2 c;void main(){c=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 c;uniform float k;void main(){gl_FragColor=vec4(.0,.003,.012,k*exp(-dot(c,c)*19.));}',
    }),
  )
  contact.rotation.x = -Math.PI / 2
  scene.add(contact)
  const targets = practiceTargets(scene)
  return (f, model, miss) => {
    const p = model.getObjectByName('hips').getWorldPosition(v())
    const [x, z] = sample(
      [
        [0, 0, 0],
        [494, 0, -0.48],
        [526, -0.17, 2.4],
        [557, 0.25, 3.74],
        [603, 1.49, 4.82],
        [664, 2, 7.98],
        [1080, 2.1, 7.98],
      ],
      f,
    )
    // Let the charge fall away as the sword returns to rest.
    key.intensity=29-9*T.MathUtils.smoothstep(f,795,858)
    center.value.set(x, 0, z)
    key.position.set(x - 1.46, 3.68, z + 2.43)
    contact.position.set(p.x, 0.008, p.z)
    contact.material.uniforms.k.value = 0.78 / Math.max(1, p.y ** 2)
    targets(f, miss)
  }
}

export function practiceTargets(scene) {
  // Articulated practice suits. Tapered plates and separate joint balls share two draws.
  const groups = [new T.CylinderGeometry(0.84, 1, 1, 10), new T.SphereGeometry(1, 12, 9)].map((geo) => {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ roughness: 0.42, metalness: 0.54 }),
      160,
    )
    mesh.frustumCulled = false
    mesh.castShadow = true
    scene.add(mesh)
    return mesh
  })
  const dummy = new T.Object3D()
  function sentry(f, [h, x, z, dx, dz], index) {
    const t = f - h + (index === 3 ? 3 : 0),
      u = sat((t + 54) / 50),
      fade = sat((t + 54) / 12)
    if (fade < 0.001 || t > (h===656 ? 90 : 139)) return
    const flight = h === 656 ? 42 : 23
    const r = sat(t / flight),
      fly = r * (2 - r)
    const facing = Math.atan2(-dx, -dz) - 0.42
    const pivot = v(
      x + dx * fly,
      0.82 - 0.691 * fly - .38*sat((t-(h===656 ? 62 : 110))/25) + (h === 656 ? 1.36 : 0.42) * 4 * r * (1 - r),
      z + dz * fly + 6 * (1 - u),
    )
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(-1.55 * fly + 0.11 * (1 - fly), facing, 0.13 * (index % 2 ? 1 : -1) * fly, 'YXZ'),
    )
    const P = (x, y, z) => v(x, y, z).multiplyScalar(fade).applyQuaternion(q).add(pivot)
    const draw = (i, p, scale, rot, color) => {
      dummy.position.copy(p)
      dummy.scale.copy(scale).multiplyScalar(fade)
      dummy.quaternion.copy(rot)
      dummy.updateMatrix()
      const g = groups[i]
      g.setMatrixAt(g.count, dummy.matrix)
      g.setColorAt(g.count++, new T.Color(color))
    }
    const joint = (p, a, b, c, color) => draw(1, p, v(a, b, c), q, color)
    function link(a, b, w, col) {
      const d = b.clone().sub(a)
      draw(
        0,
        a.clone().lerp(b, 0.5),
        v(w, d.length() / fade, w),
        new T.Quaternion().setFromUnitVectors(up, d.normalize()),
        col,
      )
    }
    const iron = 0x555663,
      cloth = 0x202331,
      trim = 0xcc9861
    joint(P(0, 0.067, 0), 0.164, 0.17, 0.118, cloth)
    link(P(0, 0.428, 0), P(0, 0.072, 0), 0.154, iron)
    joint(P(0, 0.389, 0), 0.217, 0.155, 0.141, iron)
    link(P(0, 0.14, 0), P(0, 0.095, 0), 0.163, trim)
    joint(P(0, 0.354, 0.105), 0.173, 0.134, 0.055, cloth)
    link(P(0, 0.414, 0.163), P(0, 0.313, 0.161), 0.022, trim)
    link(P(0, 0.556, 0.016), P(0, 0.455, 0.016), 0.084, cloth)
    joint(P(0, 0.634, 0.04), 0.116, 0.141, 0.118, iron)
    joint(P(0, 0.626, 0.112), 0.113, 0.04, 0.072, cloth)
    joint(P(0, 0.63, 0.134), 0.096, 0.011, 0.06, 0xfbaa57)
    for (const sign of [-1, 1]) {
      const run = sign * Math.sin(f * 0.37 + index) * (1 - sat((t + 10) / 10))
      const hip = P(0.096 * sign, 0, 0),
        knee = P(0.16 * sign, -0.39 + 0.09 * Math.max(0, run), 0.11 + 0.172 * run),
        foot = P(0.217 * sign, -0.762 + 0.171 * Math.max(0, -run), run * 0.35 + 0.105 * sign)
      link(hip, knee, 0.098, cloth)
      link(hip, hip.clone().lerp(knee, 0.57), 0.105, iron)
      link(knee, foot, 0.081, iron)
      joint(knee, 0.085, 0.095, 0.085, iron)
      joint(foot, 0.079, 0.065, 0.129, cloth)
      const shoulder = P(0.213 * sign, 0.407, 0),
        elbow = P((0.313 + 0.116 * fly) * sign, 0.19 + 0.21 * fly, -0.034 - 0.13 * run + 0.11 * fly),
        hand = P((0.276 + 0.326 * fly) * sign, 0.126 + 0.245 * fly, 0.24 - 0.135 * run)
      link(shoulder, elbow, 0.067, cloth)
      link(elbow, hand, 0.074, iron)
      joint(shoulder, 0.124, 0.099, 0.11, iron)
      link(shoulder, shoulder.clone().lerp(elbow, 0.31), 0.112, trim)
      joint(hand, 0.058, 0.068, 0.064, cloth)
      if (sign === -1) link(hand, P(-0.424, 0.563 + 0.31 * fly, 0.593), 0.021, trim)
    }
  }
  return (f, miss) => {
    for (const g of groups) g.count = 0
    if (!miss) victims.forEach((a, i) => sentry(f, a, i))
    for (const g of groups) {
      g.instanceMatrix.needsUpdate = true
      if (g.instanceColor) g.instanceColor.needsUpdate = true
    }
  }
}
