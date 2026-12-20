import { swordRig } from './sword-rig'
import {portrait as bindPortrait, type Expression} from "./portrait"
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { boneSpringChains, footLocks, type BoneChainSpec } from './secondary'
import { FROSTBLADE_EVENTS, attachFrostblade } from './frostblade'
import { Spring } from './motion'
import type { Pose } from './actors'
import {takeFor} from './rin04/motion'
import { jade } from './theme'
import { flySword } from './flysword'

const V = T.Vector3
const Q = T.Quaternion

export type QClipName =
  | 'Idle_Graceful'
  | 'Idle_Drawn'
  | 'Walk'
  | 'Run_Start'
  | 'Run_Loop'
  | 'Sprint_Loop'
  | 'Run_Stop'
  | 'Turn_Pivot_180'
  | 'Jump'
  | 'Fall_Loop'
  | 'Land_Soft'
  | 'Dodge_Ground'
  | 'Dodge_Back'
  | 'Dodge_Left'
  | 'Dodge_Right'
  | 'Dodge_Counter'
  | 'Stringblade_1'
  | 'Stringblade_2'
  | 'Stringblade_3'
  | 'Stringblade_4'
  | 'MidAir_1'
  | 'MidAir_2'
  | 'MidAir_3'
  | 'Plunge'
  | 'Severing_Note_Judgement'
  | 'Severing_Note_Ascendant'
  | 'Heavy_Stringblade'
  | 'Ephemeral_1'
  | 'Ephemeral_2'
  | 'Ephemeral_3'
  | 'Ephemeral_4'
  | 'Ephemeral_Dodge_Counter'
  | 'Heavens_Reckoning'
  | 'Sword_Flight_Takeoff'
  | 'Sword_Flight_Loop'
  | 'Sword_Flight_Land'
  | 'Sword_Glide_Start'
  | 'Sword_Glide_Loop'
  | 'Sword_Glide_Stop'
  | 'Sword_Dodge'
  | 'Hit_React'
  | 'Air_Hit_React'
  | 'Parry_Deflect'
  | 'Outro_Depart'
  | 'Victory_Sheathe'
  | 'Intro_Tonality_Shift'
  | 'Billows_Beneath_Heaven'

export type QStanceTag = 'Sheathed' | 'Drawn' | 'Transcendence'
export type QFlightState = 'ground' | 'enter' | 'active' | 'glide' | 'maintain' | 'exit'

export type QBladeArc = {
  c: number[]
  n: number[]
  a: number[]
  sweep: number
  r: number
  t0: number
  t1: number
}

export type QHitboxWindow = {
  start: number
  end: number
  hitstopMs: number
  heavy?: boolean
  final?: boolean
  arc?: QBladeArc
  /** A thrust draws a straight line through the target instead of a curved sweep (src/qingswarm.ts). */
  shape?: 'sweep' | 'pierce'
}

export type QVfxTrigger = {
  t: number
  kind: string
  params?: Record<string, number | string | boolean>
}

export type QClipMeta = {
  duration: number
  fps: number
  loop: boolean
  stanceTag: QStanceTag
  swordFlightState: QFlightState
  lungeVelocity: [number, number, number][]
  smearWindow: [number, number][]
  hitboxWindow: QHitboxWindow[]
  vfxTrigger: QVfxTrigger[]
  footLocks: [string, number, number][]
  cancel?: number
  speed?: number
  /** Damage scale of a retimed clip (see tools/blender/qingxiao_keyed.py). */
  power?: number
  /** The flying sword (src/flysword.ts): the clip keys its flight, when it is seen, how it is aimed. */
  fly?: boolean
  swordShow?: [number, number][]
  swordAim?: { p: [number, number, number]; w: number[] }
  root?: { forward: number[]; side: number[] }
}

export const QINGXIAO_CLIPS: readonly QClipName[] = [
  'Idle_Graceful',
  'Idle_Drawn',
  'Walk',
  'Run_Start',
  'Run_Loop',
  'Sprint_Loop',
  'Run_Stop',
  'Turn_Pivot_180',
  'Jump',
  'Fall_Loop',
  'Land_Soft',
  'Dodge_Ground',
  'Dodge_Back',
  'Dodge_Left',
  'Dodge_Right',
  'Dodge_Counter',
  'Stringblade_1',
  'Stringblade_2',
  'Stringblade_3',
  'Stringblade_4',
  'MidAir_1',
  'MidAir_2',
  'MidAir_3',
  'Plunge',
  'Severing_Note_Judgement',
  'Severing_Note_Ascendant',
  'Heavy_Stringblade',
  'Ephemeral_1',
  'Ephemeral_2',
  'Ephemeral_3',
  'Ephemeral_4',
  'Ephemeral_Dodge_Counter',
  'Heavens_Reckoning',
  'Sword_Flight_Takeoff',
  'Sword_Flight_Loop',
  'Sword_Flight_Land',
  'Sword_Glide_Start',
  'Sword_Glide_Loop',
  'Sword_Glide_Stop',
  'Sword_Dodge',
  'Hit_React',
  'Air_Hit_React',
  'Parry_Deflect',
  'Outro_Depart',
  'Victory_Sheathe',
  'Intro_Tonality_Shift',
  'Billows_Beneath_Heaven',
] as const

const LOOP_CLIPS = new Set<QClipName>([
  'Idle_Graceful',
  'Idle_Drawn',
  'Walk',
  'Run_Loop',
  'Sprint_Loop',
  'Sword_Flight_Loop',
  'Sword_Glide_Loop',
  'Fall_Loop',
])

const GAIT_CLIPS = new Set<QClipName>([
  'Walk',
  'Run_Start',
  'Run_Loop',
  'Sprint_Loop',
  'Run_Stop',
  'Turn_Pivot_180',
])

type BlendLayer = { action: T.AnimationAction; w: number; from: number; name: QClipName }

const QINGXIAO_SPRING_CHAINS: BoneChainSpec[] = [
  // Long cascading cerulean back hair (3 chains x 4 bones)
  {
    bones: ['Hair_Back_C_1', 'Hair_Back_C_2', 'Hair_Back_C_3', 'Hair_Back_C_4'],
    stiffness: 185,
    drag: 9.5,
    gravity: 2.2,
    air: 4.8,
    maxAngle: 0.42,
    radius: 0.018,
  },
  {
    bones: ['Hair_Back_L_1', 'Hair_Back_L_2', 'Hair_Back_L_3', 'Hair_Back_L_4'],
    stiffness: 175,
    drag: 9.5,
    gravity: 2.2,
    air: 5.2,
    maxAngle: 0.44,
    radius: 0.018,
  },
  {
    bones: ['Hair_Back_R_1', 'Hair_Back_R_2', 'Hair_Back_R_3', 'Hair_Back_R_4'],
    stiffness: 175,
    drag: 9.5,
    gravity: 2.2,
    air: 5.2,
    maxAngle: 0.44,
    radius: 0.018,
  },
  // Front face-framing cerulean hair locks (2 chains x 3 bones)
  {
    bones: ['Hair_Front_L_1', 'Hair_Front_L_2', 'Hair_Front_L_3'],
    stiffness: 230,
    drag: 11.5,
    gravity: 1.8,
    air: 3.4,
    maxAngle: 0.28,
    radius: 0.014,
  },
  {
    bones: ['Hair_Front_R_1', 'Hair_Front_R_2', 'Hair_Front_R_3'],
    stiffness: 230,
    drag: 11.5,
    gravity: 1.8,
    air: 3.4,
    maxAngle: 0.28,
    radius: 0.014,
  },
  // Sheer petal-like flowing sleeves (2 chains x 3 bones)
  {
    bones: ['Sleeve_L_1', 'Sleeve_L_2', 'Sleeve_L_3'],
    stiffness: 165,
    drag: 8.8,
    gravity: 3.2,
    air: 5.6,
    maxAngle: 0.48,
    radius: 0.02,
  },
  {
    bones: ['Sleeve_R_1', 'Sleeve_R_2', 'Sleeve_R_3'],
    stiffness: 165,
    drag: 8.8,
    gravity: 3.2,
    air: 5.6,
    maxAngle: 0.48,
    radius: 0.02,
  },
  // Waist sashes & flowing outer silk panels (3 chains x 3 bones)
  {
    bones: ['Sash_L_1', 'Sash_L_2', 'Sash_L_3'],
    stiffness: 195,
    drag: 9.2,
    gravity: 2.6,
    air: 4.5,
    maxAngle: 0.40,
    radius: 0.022,
  },
  {
    bones: ['Sash_R_1', 'Sash_R_2', 'Sash_R_3'],
    stiffness: 195,
    drag: 9.2,
    gravity: 2.6,
    air: 4.5,
    maxAngle: 0.40,
    radius: 0.022,
  },
  {
    bones: ['Sash_Back_1', 'Sash_Back_2', 'Sash_Back_3'],
    stiffness: 185,
    drag: 8.8,
    gravity: 2.4,
    air: 5.0,
    maxAngle: 0.44,
    radius: 0.022,
  },
  // Floating celestial silk ribbon (hagoromo) arching behind shoulders (2 chains x 4 bones)
  {
    bones: ['Hagoromo_L_1', 'Hagoromo_L_2', 'Hagoromo_L_3', 'Hagoromo_L_4'],
    stiffness: 120,
    drag: 6.8,
    gravity: 0.65,
    air: 7.4,
    maxAngle: 0.56,
    radius: 0.025,
  },
  {
    bones: ['Hagoromo_R_1', 'Hagoromo_R_2', 'Hagoromo_R_3', 'Hagoromo_R_4'],
    stiffness: 120,
    drag: 6.8,
    gravity: 0.65,
    air: 7.4,
    maxAngle: 0.56,
    radius: 0.025,
  },
]

function createNprBodyMaterial(
  src: T.MeshStandardMaterial,
  uniforms: {
    jadeRim: { value: number }
    restScale: { value: T.Vector3 }
    restOffset: { value: T.Vector3 }
    headTurn: { value: T.Matrix3 }
  },
) {
  const mat = new T.MeshStandardMaterial({
    map: src.map ?? null,
    normalMap: src.normalMap ?? null,
    normalScale: new T.Vector2(0.45, 0.45),
    roughnessMap: src.roughnessMap ?? null,
    metalnessMap: src.metalnessMap ?? null,
    roughness: 0.76,
    metalness: 0.06,
  })
  mat.customProgramCacheKey = () => 'qingxiao_female_npr_body_v2'
  mat.onBeforeCompile = (s) => {
    s.uniforms.restScale = uniforms.restScale
    s.uniforms.restOffset = uniforms.restOffset
    s.uniforms.jadeRim = uniforms.jadeRim
    s.uniforms.headTurn = uniforms.headTurn
    s.vertexShader =
      'uniform vec3 restScale, restOffset;\nvarying vec3 qRestPoint;\n' +
      s.vertexShader.replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\n qRestPoint = position * restScale + restOffset;',
      )
    s.fragmentShader =
      'uniform float jadeRim;\nuniform mat3 headTurn;\nvarying vec3 qRestPoint;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(vViewPosition);
        vec3 keyDir = normalize(mat3(viewMatrix) * vec3(-0.38, 0.84, 0.42));
        vec3 sunDir = normalize(mat3(viewMatrix) * vec3(-3.0, 12.0, -19.0));
        vec3 base = diffuseColor.rgb;
        // Smooth front-flattened ellipsoid normal blend on Qingxiao's face (1.72m proportions).
        float warmSkin = smoothstep(0.06, 0.22, base.r - base.b) * smoothstep(0.45, 0.72, base.r);
        float faceRegion = warmSkin * smoothstep(1.38, 1.43, qRestPoint.y) * (1. - smoothstep(1.62, 1.66, qRestPoint.y)) * smoothstep(-0.04, 0.01, qRestPoint.z);
        vec3 dome = (qRestPoint - vec3(0.0, 1.52, -0.01)) * vec3(1.0, 0.78, 1.25) + vec3(0.0, 0.0, 0.035);
        vec3 faceN = normalize(mat3(viewMatrix) * (headTurn * normalize(dome)));
        vec3 shadeN = normalize(mix(normal, faceN, faceRegion * 0.90));
        float key = dot(shadeN, keyDir) + 0.14 * faceRegion;
        float celStep = smoothstep(-0.07, 0.035, key);
        vec3 celTone = base * mix(vec3(0.62, 0.69, 0.78), vec3(1.09, 1.09, 1.08), celStep);
        vec3 lit = mix(celTone, outgoingLight, 0.24 * (1. - 0.78 * faceRegion)) + reflectedLight.directSpecular * 0.36 * (1. - faceRegion);
        // Silky Kajiya-Kay anisotropic sheen on cerulean-to-icy-cyan cascading hair.
        // Hair and eyes use the packed mask and calibrated lid projection.
        // Crisp celadon-cyan Fresnel rim lighting.
        float edge = 1.0 - clamp(dot(normal, eye), 0.0, 1.0);
        float crispRim = smoothstep(0.60, 0.84, edge) * (0.45 + 0.55 * smoothstep(-0.25, 0.45, dot(normal, sunDir)));
        float softRim = pow(edge, 2.8);
        float rimScale = mix(1.0, 0.55, faceRegion);
        lit += vec3(0.22, 0.98, 0.92) * rimScale * (softRim * (0.11 + jadeRim * 0.44) + crispRim * (0.30 + jadeRim * 0.48));
        lit *= 1.0 - 0.28 * smoothstep(0.90, 0.98, edge);
        outgoingLight = lit / (1.0 + 0.24 * lit);
        #include <opaque_fragment>`,
      )
  }
  return mat
}

function createWeaponMaterial(src: T.MeshStandardMaterial, jadeRim: { value: number }) {
  const mat = new T.MeshStandardMaterial({
    map: src.map ?? null,
    normalMap: src.normalMap ?? null,
    normalScale: new T.Vector2(0.7, 0.7),
    roughnessMap: src.roughnessMap ?? null,
    metalnessMap: src.metalnessMap ?? null,
    roughness: 0.28,
    metalness: 0.52,
  })
  mat.customProgramCacheKey = () => 'qingxiao_celestial_jian_mat'
  mat.onBeforeCompile = (s) => {
    s.uniforms.jadeRim = jadeRim
    s.fragmentShader =
      'uniform float jadeRim;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(vViewPosition);
        float edge = 1.0 - clamp(dot(normal, eye), 0.0, 1.0);
        float rim = smoothstep(0.42, 0.86, edge);
        float crystal = smoothstep(0.05, 0.22, diffuseColor.g - diffuseColor.r);
        outgoingLight += vec3(0.18, 0.98, 0.92) * (rim * (0.42 + jadeRim * 0.95) + crystal * (0.28 + jadeRim * 0.42));
        #include <opaque_fragment>`,
      )
  }
  return mat
}

/**
 * Bone-driven translucent cyan-and-gold celestial silk ribbon (hagoromo) directly
 * following Qingxiao's 8 real Hagoromo_L_1..4 & Hagoromo_R_1..4 SpringBones in world space.
 */
function createBoneHagoromo(scene: T.Scene, joint: (n: string) => T.Object3D) {
  const segs = 32
  const geo = new T.PlaneGeometry(1, 1, segs, 1)
  const timeU = { value: 0 }
  const boostU = { value: 0 }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.NormalBlending,
    uniforms: { time: timeU, boost: boostU },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float time, boost;
      varying vec2 vUv;
      void main() {
        float edgeY = abs(vUv.y - 0.5) * 2.0;
        float tipFade = smoothstep(0.0, 0.10, vUv.x) * (1.0 - smoothstep(0.90, 1.0, vUv.x));
        float goldTrim = smoothstep(0.74, 0.92, edgeY);
        float sheen = 0.5 + 0.5 * sin(vUv.x * 16.0 - time * 4.5);
        vec3 silk = mix(vec3(0.52, 0.96, 0.98), vec3(0.92, 1.0, 1.0), 0.35 + 0.45 * sheen);
        vec3 gold = vec3(1.0, 0.86, 0.48);
        vec3 col = mix(silk, gold, goldTrim * 0.80) * (1.05 + boost * 0.42);
        float alpha = tipFade * (0.34 + 0.44 * goldTrim + 0.14 * sheen);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Qingxiao_Hagoromo'
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  scene.add(mesh)

  const boneNames = [
    'Hagoromo_L_4',
    'Hagoromo_L_3',
    'Hagoromo_L_2',
    'Hagoromo_L_1',
    'Hagoromo_R_1',
    'Hagoromo_R_2',
    'Hagoromo_R_3',
    'Hagoromo_R_4',
  ]
  const ctrls = Array.from({ length: boneNames.length }, () => new V())
  const curve = new T.CatmullRomCurve3(ctrls)
  const pt = new V()
  const tan = new V()
  const side = new V()
  const up = new V(0, 1, 0)
  const back = new V()
  const posAttr = geo.attributes.position as T.BufferAttribute

  return {
    mesh,
    update(dt: number, charged: boolean, heroQuat: T.Quaternion) {
      timeU.value += dt
      boostU.value = charged ? 1 : 0.15
      for (let i = 0; i < boneNames.length; i++) {
        joint(boneNames[i]).getWorldPosition(ctrls[i])
      }
      back.set(0, 0, -1).applyQuaternion(heroQuat)
      for (let i = 0; i <= segs; i++) {
        const u = i / segs
        curve.getPoint(u, pt)
        curve.getTangent(u, tan)
        side.crossVectors(tan, back)
        if (side.lengthSq() < 1e-4) side.crossVectors(tan, up)
        side.normalize()
        const halfW = 0.032 + 0.044 * Math.sin(u * Math.PI)
        // Row 0 = top edge, Row 1 = bottom edge (PlaneGeometry layout: (segs+1) verts per row)
        posAttr.setXYZ(i, pt.x + side.x * halfW, pt.y + side.y * halfW, pt.z + side.z * halfW)
        const j = i + segs + 1
        posAttr.setXYZ(j, pt.x - side.x * halfW, pt.y - side.y * halfW, pt.z - side.z * halfW)
      }
      posAttr.needsUpdate = true
    },
  }
}

export async function stringblade(
  scene: T.Scene,
  hero: T.Group,
  rin: T.Group,
  _blade: T.Group,
  fabric: T.Group,
  rinClips: T.AnimationClip[],
  expression:Expression,
) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [file, eventsRes] = await Promise.all([
    loader.loadAsync('/assets/qingxiao/qingxiao.glb'),
    fetch(FROSTBLADE_EVENTS),
  ])
  if (!eventsRes.ok) throw new Error(`Missing ${FROSTBLADE_EVENTS}`)
  const eventsPayload = (await eventsRes.json()) as { fps: number; clips: Record<QClipName, QClipMeta> }
  const meta = eventsPayload.clips
  const q = file.scene
  hero.add(q)

  const joints = new Map<string, T.Object3D>()
  q.traverse((o) => {
    if (o.name) joints.set(o.name, o)
  })
  const joint = (name: string) => joints.get(name) ?? q.getObjectByName(name)!

  const body = (q.getObjectByName('Qingxiao_Body') ??
    (() => {
      let found: T.SkinnedMesh | null = null
      q.traverse((o) => {
        if (!found && o instanceof T.SkinnedMesh) found = o
      })
      return found!
    })()) as T.SkinnedMesh

  const sword = q.getObjectByName('Qingxiao_Sword') as T.Mesh
  const scabbard = q.getObjectByName('Qingxiao_Scabbard') as T.Mesh

  body.geometry.computeBoundingBox()
  const bb = body.geometry.boundingBox!
  const spanY = Math.max(1e-4, bb.max.y - bb.min.y)
  const scaleToMeters = 1.72 / spanY
  const restScale = { value: new V(scaleToMeters, scaleToMeters, scaleToMeters) }
  const restOffset = {
    value: new V(
      -0.5 * (bb.min.x + bb.max.x) * scaleToMeters,
      -bb.min.y * scaleToMeters,
      -0.5 * (bb.min.z + bb.max.z) * scaleToMeters,
    ),
  }

  const jadeRim = { value: 0.14 }
  const headTurn = { value: new T.Matrix3() }

  body.material = createNprBodyMaterial(body.material as T.MeshStandardMaterial, {
    jadeRim,
    restScale,
    restOffset,
    headTurn,
  })
  const expressionUpdate=bindPortrait(body,joint('Head'),'qingxiao',expression)
  body.frustumCulled = false
  body.castShadow = true

  const weaponMat = createWeaponMaterial(sword.material as T.MeshStandardMaterial, jadeRim)
  sword.material = weaponMat
  sword.castShadow = true
  sword.frustumCulled = false

  scabbard.material = weaponMat
  scabbard.castShadow = true
  scabbard.frustumCulled = false

  // Underside floating Aero Celestial Jian for mid-air Sword Flight surfing (authentic Tripo sword!).
  const flightSword = sword.clone()
  flightSword.name = 'Qingxiao_Flight_Sword'
  flightSword.material = weaponMat
  flightSword.castShadow = false
  flightSword.frustumCulled = false

  // The old rig's sword is never drawn (src/frostblade.ts masks the whole rig); the spectral swords copy its shape.
  const swordGeo = sword.geometry

  const deck = new T.Group()
  deck.name = 'Qingxiao_Flight_Deck'
  flightSword.position.set(0, 0, -0.66)
  flightSword.rotation.set(Math.PI / 2, 0, 0)
  flightSword.scale.set(1.42, 1.48, 1.42)
  deck.add(flightSword)

  // 1. Streaming celadon-jade mist wake + gold slipstream lines beneath the flying Jian
  const flightTimeU = { value: 0 }
  const glideBoostU = { value: 0 }
  const flightAura = new T.Mesh(
    new T.PlaneGeometry(0.82, 2.65, 1, 12),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { time: flightTimeU, glide: glideBoostU },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        uniform float time, glide; varying vec2 v;
        float h(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float n2(vec2 p){ vec2 f=fract(p); f=f*f*(3.-2.*f); vec2 i=floor(p);
          return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
        void main(){
          float x = abs(v.x - 0.5) * 2.0;
          float speed = 1.0 + glide * 1.65;
          float mist = n2(vec2(v.x * 5.0, v.y * 7.0 - time * 6.5 * speed)) * 0.65
                     + n2(vec2(v.x * 11.0, v.y * 15.0 - time * 11.5 * speed)) * 0.35;
          float core = pow(max(0.0, 1.0 - x), 1.85);
          float len = smoothstep(0.0, 0.22, v.y) * (1.0 - smoothstep(0.76, 1.0, v.y));
          float lines = pow(0.5 + 0.5 * sin(x * 18.0 + v.y * 22.0 - time * 16.0 * speed), 5.0) * (1.0 - x);
          vec3 ink = vec3(0.012, 0.048, 0.068);
          vec3 cyan = mix(vec3(0.14, 0.94, 0.88), vec3(0.95, 1.0, 1.0), core * 0.72);
          vec3 gold = vec3(1.0, 0.83, 0.47);
          float env = len * (0.72 + 0.52 * glide);
          float inkA = core * mist * env * 0.34;
          vec3 light = (cyan * (core * (0.68 + 0.52 * mist) + lines * 0.65) + gold * lines * 0.55) * env * 1.25;
          gl_FragColor = vec4(ink * inkA + light, inkA);
        }`,
    }),
  )
  flightAura.rotation.x = -Math.PI / 2
  flightAura.position.set(0, -0.022, -0.14)
  flightAura.renderOrder = 4
  deck.add(flightAura)

  // 2. Soft crystalline celadon-gold lotus ring aura hovering cleanly beneath her heels
  const heelRing = new T.Mesh(
    new T.PlaneGeometry(0.92, 0.92),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { time: flightTimeU, glide: glideBoostU },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        uniform float time, glide; varying vec2 v;
        void main(){
          float r = length(v);
          if (r > 1.0) discard;
          float a = atan(v.y, v.x);
          float outer = exp(-pow((r - 0.84) * 18.0, 2.0));
          float inner = exp(-pow((r - 0.52) * 22.0, 2.0));
          float petal = exp(-pow((r - (0.66 + 0.09 * cos(a * 8.0 + time * 2.2))) * 22.0, 2.0));
          float ticks = smoothstep(0.76, 0.79, r) * (1.0 - smoothstep(0.89, 0.92, r)) * smoothstep(0.62, 0.9, sin(a * 24.0 - time * 3.5));
          float glow = exp(-r * r * 5.0) * 0.36;
          vec3 col = vec3(0.24, 1.0, 0.94) * (inner * 1.05 + petal * 1.15 + glow)
                   + vec3(1.0, 0.84, 0.47) * (outer * 1.1 + ticks * 0.95);
          float alpha = clamp((outer + inner + petal + ticks * 0.6 + glow) * (0.72 + 0.35 * glide), 0.0, 0.95);
          gl_FragColor = vec4(col * (0.9 + 0.45 * glide), alpha);
        }`,
    }),
  )
  heelRing.rotation.x = -Math.PI / 2
  heelRing.position.set(0, 0.004, 0.02)
  heelRing.renderOrder = 5
  deck.add(heelRing)

  // 3. Twin trailing wind-silk ribbons streaming behind the flying sword's winged crossguard
  const ribbonGeo = new T.PlaneGeometry(0.11, 2.15, 1, 18)
  ribbonGeo.translate(0, -1.075, 0)
  ribbonGeo.rotateX(Math.PI / 2)
  const makeGlideRibbon = (sideSign: number) =>
    new T.Mesh(
      ribbonGeo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { time: flightTimeU, glide: glideBoostU, side: { value: sideSign } },
        vertexShader: `
          uniform float time, glide, side;
          varying vec2 v;
          void main() {
            v = uv;
            vec3 p = position;
            float tail = 1.0 - uv.y;
            float flutter = (0.045 + 0.095 * glide) * tail;
            p.x += sin(tail * 9.0 - time * (11.0 + glide * 9.0) + side * 1.7) * flutter + side * tail * (0.14 + 0.12 * glide);
            p.y += cos(tail * 7.5 - time * (9.5 + glide * 7.0) + side) * flutter * 0.65;
            p.z *= (0.58 + 0.68 * glide);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `
          uniform float time, glide;
          varying vec2 v;
          void main() {
            float edge = 1.0 - abs(v.x - 0.5) * 2.0;
            float goldTrim = smoothstep(0.66, 0.92, abs(v.x - 0.5) * 2.0);
            float len = smoothstep(0.0, 0.16, v.y) * smoothstep(1.0, 0.72, v.y);
            float sheen = 0.65 + 0.35 * sin(v.y * 18.0 - time * 14.0);
            vec3 silk = mix(vec3(0.24, 0.98, 0.94), vec3(0.95, 1.0, 1.0), edge * 0.65);
            vec3 gold = vec3(1.0, 0.84, 0.47);
            vec3 col = mix(silk, gold, goldTrim * 0.72) * (0.85 + 0.85 * glide) * sheen;
            float a = pow(max(0.0, edge), 0.75) * len * (0.42 + 0.46 * glide);
            gl_FragColor = vec4(col, a);
          }`,
      }),
    )
  const glideRibbonL = makeGlideRibbon(1)
  const glideRibbonR = makeGlideRibbon(-1)
  glideRibbonL.position.set(0.16, -0.01, -0.42)
  glideRibbonR.position.set(-0.16, -0.01, -0.42)
  glideRibbonL.frustumCulled = false
  glideRibbonR.frustumCulled = false
  glideRibbonL.renderOrder = 6
  glideRibbonR.renderOrder = 6
  deck.add(glideRibbonL, glideRibbonR)

  // 4. Gentle cyan cloud-petal slipstream particles trailing behind the flying Jian (GPU Points, zero GC)
  const SLIP_COUNT = 72
  const slipGeo = new T.BufferGeometry()
  const slipSeed = new Float32Array(SLIP_COUNT * 4)
  const slipPos = new Float32Array(SLIP_COUNT * 3)
  let sRandS = 4129
  const sRand = () => (sRandS = (sRandS * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < SLIP_COUNT; i++) {
    slipPos[i * 3] = (sRand() - 0.5) * 0.56
    slipPos[i * 3 + 1] = (sRand() - 0.5) * 0.24
    slipPos[i * 3 + 2] = -sRand() * 2.6
    slipSeed[i * 4] = sRand()
    slipSeed[i * 4 + 1] = 0.6 + sRand() * 1.1
    slipSeed[i * 4 + 2] = sRand() * 6.283
    slipSeed[i * 4 + 3] = sRand()
  }
  slipGeo.setAttribute('position', new T.BufferAttribute(slipPos, 3))
  slipGeo.setAttribute('aSeed', new T.BufferAttribute(slipSeed, 4))
  const slipstream = new T.Points(
    slipGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: flightTimeU, glide: glideBoostU },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float time, glide;
        varying float vLife, vGold;
        void main() {
          float speed = (0.75 + glide * 1.35) * aSeed.y;
          float prog = fract(aSeed.x + time * speed);
          vec3 p = position;
          p.z = 0.28 - prog * (2.35 + glide * 1.45);
          p.x += sin(prog * 8.0 + aSeed.z) * (0.14 + 0.16 * prog);
          p.y += cos(prog * 6.0 + aSeed.z) * 0.08 + prog * 0.12;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((16.0 + 10.0 * glide) * aSeed.y / max(0.7, -mv.z), 1.5, 11.0);
          vLife = smoothstep(0.0, 0.15, prog) * (1.0 - smoothstep(0.62, 1.0, prog));
          vGold = step(0.78, aSeed.w);
        }`,
      fragmentShader: `
        varying float vLife, vGold;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float ang = atan(p.y, p.x);
          float petal = 0.58 + 0.28 * cos(ang * 3.0);
          float m = smoothstep(petal, petal * 0.2, length(p));
          if (m < 0.02) discard;
          vec3 col = mix(vec3(0.36, 1.0, 0.96), vec3(1.0, 0.86, 0.50), vGold);
          gl_FragColor = vec4(col * 1.45 * vLife, m * vLife * 0.78);
        }`,
    }),
  )
  slipstream.frustumCulled = false
  slipstream.renderOrder = 6
  deck.add(slipstream)
  joint('flight_sword_anchor').add(deck)

  // Real multi-bone SpringBone solver driving Qingxiao's 12 secondary bone chains (41 bones!)
  const springRig = boneSpringChains(
    joint,
    QINGXIAO_SPRING_CHAINS.map((c) => {
      const name=c.bones[0]
      const hair=name.startsWith('Hair'), sleeve=name.startsWith('Sleeve')
      return {...c,skipInside:true,steady:true,maxTurn:hair?11:sleeve?14:16,
        drag:c.drag*(hair?1.16:sleeve?1.10:.96), air:c.air*(hair?.86:sleeve?.94:1.08)}
    }),
  )
  const hagoromo = createBoneHagoromo(scene, joint)
  const lock = footLocks(joint)

  // Bones touched by procedural layers (flight wind-lean banking & grounded foot-lock IK):
  // snapshot pure clip quaternions each frame so there is zero drift at 1.0x or 0.5x speed.
  const posedBones = [
    'Hips',
    'Spine1',
    'Spine2',
    'Neck',
    'Head',
    'LeftUpLeg',
    'LeftLeg',
    'LeftFoot',
    'RightUpLeg',
    'RightLeg',
    'RightFoot',
  ].map((n) => [joint(n), joint(n).quaternion.clone()] as const)

  const allBones: T.Object3D[] = []
  q.traverse((o) => {
    if (o instanceof T.Bone) allBones.push(o)
  })

  // ---- Dedicated AnimationMixer for Qingxiao's 47 bespoke 60 FPS clips ----
  const qClips = file.animations
  const mixer = new T.AnimationMixer(q)
  const bank = new Map<QClipName, BlendLayer[]>()
  for (const clip of qClips) {
    clip.tracks = clip.tracks.filter((tr) => tr.name !== 'Root.position')
    const name = clip.name as QClipName
    const isLoop = LOOP_CLIPS.has(name)
    const variants = isLoop ? [clip] : [clip, clip.clone()]
    const layers: BlendLayer[] = variants.map((c) => {
      const a = mixer.clipAction(c)
      a.setLoop(isLoop ? T.LoopRepeat : T.LoopOnce, isLoop ? Infinity : 1)
      a.clampWhenFinished = !isLoop
      a.enabled = true
      a.setEffectiveWeight(0)
      a.play()
      return { action: a, w: 0, from: 0, name }
    })
    bank.set(name, layers)
  }

  // Milestone 8: the new Qingxiao plays what this hidden rig plays (src/frostblade.ts).
  const frost = await attachFrostblade(q, scene, bank)

  for (const req of QINGXIAO_CLIPS) {
    if (!bank.has(req)) throw new Error(`Missing Qingxiao GLB clip: ${req}`)
    if (!meta[req]) throw new Error(`Missing Qingxiao event metadata: ${req}`)
  }

  // The gait loops plant their feet as well (contact phases measured on the clips by
  // work/kit/qxcontact.mjs): matching the playback rate to the stride left a planted sole skating
  // 0.5-3 m/s through each step.
  const GAIT_PLANTS: [QClipName, [string, number, number][]][] = [
    ['Walk', [['fl', 0, 0.238], ['fl', 0.571, 1], ['fr', 0.206, 0.746]]],
    ['Run_Loop', [['fl', 0, 0.162], ['fr', 0.514, 0.838]]],
    ['Sprint_Loop', [['fl', 0, 0.103], ['fr', 0.517, 0.759]]],
  ]
  for (const [name, plants] of GAIT_PLANTS) if (meta[name] && !meta[name].footLocks?.length) meta[name].footLocks = plants
  const walkLayer = bank.get('Walk')![0]
  const runLayer = bank.get('Run_Loop')![0]
  const sprintLayer = bank.get('Sprint_Loop')![0]
  const walkMeta = meta.Walk
  const runMeta = meta.Run_Loop
  const sprintMeta = meta.Sprint_Loop

  let activeLayer: BlendLayer | null = null
  let activeClipName: QClipName = 'Idle_Graceful'
  let activeSerial = -1
  let blendLeft = 0
  let blendDur = 0.08
  const allLayers = [...bank.values()].flat()

  // ---- Inertialized clip switches ----
  // A switch gives the new clip full weight at once. What the mixer showed the frame before becomes a
  // per-bone offset that eases out over a time scaled to how far that bone has to go: at least the
  // pair's fade time, at most SETTLE_MAX. Weight-blending two far-apart poses (Idle_Graceful's right
  // arm is ~160 degrees from Run_Start's) let the shortest path flip sides in the middle of the fade.
  const SETTLE_RATE = 15 // rad/s at which a bone's offset is closed
  const SETTLE_SLIDE = 2.4 // m/s, the hips
  const SETTLE_MAX = 0.28
  const keyedBones = new Set<string>()
  for (const c of qClips) for (const tr of c.tracks) keyedBones.add(tr.name.split('.')[0])
  const settleBones = allBones.filter((b) => keyedBones.has(b.name) && b.name !== 'sword_ctrl')
  // The pose the mixer gave (restored before each mixer tick: the mixer skips writing a bone whose mixed
  // value has not changed, so an offset left on it would build up frame after frame) and the pose shown.
  const pureQ = settleBones.map((b) => b.quaternion.clone())
  const shownQ = settleBones.map((b) => b.quaternion.clone())
  const offQ = settleBones.map(() => new Q())
  const offT = new Float32Array(settleBones.length)
  // The hips and both legs close their offsets together, as one chain: each closing at its own pace,
  // the hips could settle before the knee and lift or sink a foot that both clips keep on the floor.
  const legChain = settleBones.map((b) => /^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/.test(b.name))
  const hipsBone = joint('Hips')
  const pureHips = hipsBone.position.clone()
  const shownHips = hipsBone.position.clone()
  const offHips = new V()
  const stepQ = new Q()
  let offHipsT = 0
  let settleBase = -1
  let settleAge = 0
  let settling = false
  let snapNext = true
  let snapped = false

  function unsettle() {
    for (let i = 0; i < settleBones.length; i++) settleBones[i].quaternion.copy(pureQ[i])
    hipsBone.position.copy(pureHips)
  }

  function settle(dt: number) {
    for (let i = 0; i < settleBones.length; i++) pureQ[i].copy(settleBones[i].quaternion)
    pureHips.copy(hipsBone.position)
    if (snapped) {
      snapped = settling = snapNext = false
      settleBase = -1
    }
    if (settleBase >= 0) {
      settling = !snapNext
      if (settling) {
        for (let i = 0; i < settleBones.length; i++) {
          const o = offQ[i].copy(settleBones[i].quaternion).invert().premultiply(shownQ[i])
          if (o.w < 0) o.set(-o.x, -o.y, -o.z, -o.w)
          offT[i] = T.MathUtils.clamp((2 * Math.acos(Math.min(1, o.w))) / SETTLE_RATE, settleBase, SETTLE_MAX)
        }
        offHips.subVectors(shownHips, hipsBone.position)
        offHipsT = T.MathUtils.clamp(offHips.length() / SETTLE_SLIDE, settleBase, SETTLE_MAX)
        let legT = offHipsT
        for (let i = 0; i < settleBones.length; i++) if (legChain[i]) legT = Math.max(legT, offT[i])
        for (let i = 0; i < settleBones.length; i++) if (legChain[i]) offT[i] = legT
        offHipsT = legT
        settleAge = 0
      }
      snapNext = false
      settleBase = -1
    } else if (settling) settleAge += Math.max(dt, 0)
    if (settling) {
      let left = false
      for (let i = 0; i < settleBones.length; i++) {
        if (settleAge >= offT[i]) continue
        left = true
        const f = 1 - T.MathUtils.smoothstep(settleAge / offT[i], 0, 1)
        settleBones[i].quaternion.premultiply(stepQ.identity().slerp(offQ[i], f))
      }
      if (settleAge < offHipsT) {
        left = true
        hipsBone.position.addScaledVector(offHips, 1 - T.MathUtils.smoothstep(settleAge / offHipsT, 0, 1))
      }
      settling = left
    }
    for (let i = 0; i < settleBones.length; i++) shownQ[i].copy(settleBones[i].quaternion)
    shownHips.copy(hipsBone.position)
  }

  function fadeDuration(from: QClipName, to: QClipName) {
    if (
      to === 'Dodge_Ground' ||
      to === 'Dodge_Back' ||
      to === 'Dodge_Left' ||
      to === 'Dodge_Right' ||
      to === 'Sword_Dodge' ||
      to === 'Dodge_Counter' ||
      to === 'Ephemeral_Dodge_Counter' ||
      to === 'Parry_Deflect' ||
      to === 'Hit_React' ||
      to === 'Air_Hit_React'
    ) {
      return 0.045
    }
    if (from === 'MidAir_3' || from === 'Plunge' || from === 'Sword_Flight_Land' || from === 'Land_Soft') {
      return 0.13
    }
    if (from === 'Stringblade_1' && to === 'Stringblade_2') return 0.095
    if (to === 'Idle_Graceful' && from === 'Idle_Drawn') return 0.24
    if (to === 'Idle_Drawn' && from === 'Idle_Graceful') return 0.20
    if (to === 'Idle_Graceful' || to === 'Idle_Drawn') {
      return from === 'Run_Loop' || from === 'Run_Start' || from === 'Walk' ? 0.16 : 0.12
    }
    if (to === 'Walk') return 0.14
    if (to === 'Run_Loop') return from === 'Run_Start' || from === 'Turn_Pivot_180' ? 0.05 : 0.11
    if (to === 'Run_Start' || to === 'Run_Stop' || to === 'Turn_Pivot_180') return 0.09
    if (to === 'Jump' || to === 'Fall_Loop' || to === 'Land_Soft') return 0.07
    if (
      to === 'Sword_Flight_Takeoff' ||
      to === 'Sword_Flight_Loop' ||
      to === 'Sword_Flight_Land' ||
      to === 'Sword_Glide_Start' ||
      to === 'Sword_Glide_Loop' ||
      to === 'Sword_Glide_Stop'
    ) {
      return 0.085
    }
    if (to === 'Outro_Depart' || to === 'Victory_Sheathe') return 0.12
    return 0.06
  }

  function playClip(name: QClipName, p: number, serial: number, dt: number, speed = 0) {
    const layers = bank.get(name) ?? bank.get('Idle_Graceful')!
    const isLoop = LOOP_CLIPS.has(name)
    if (name !== activeClipName || (!isLoop && serial !== activeSerial)) {
      const chosen =
        layers.length === 1
          ? layers[0]
          : layers[0].w <= layers[1].w
            ? layers[0]
            : layers[1]
      for (const l of allLayers) l.from = l.w
      chosen.action.reset()
      chosen.action.enabled = true
      chosen.action.play()
      if (isLoop && p > 0 && p < 1) {
        chosen.action.time = p * chosen.action.getClip().duration
      }
      // Inertialized: see settle().
      settleBase = fadeDuration(activeClipName, name)
      blendLeft = 0
      activeLayer = chosen
      activeClipName = name
      activeSerial = serial
    }
    if (!activeLayer) return

    if (blendLeft > 0) {
      blendLeft = Math.max(0, blendLeft - Math.max(dt, 1 / 240))
      const k = T.MathUtils.smoothstep(1 - blendLeft / blendDur, 0, 1)
      let total = 0
      for (const l of allLayers) {
        l.w = l === activeLayer ? l.from + (1 - l.from) * k : l.from * (1 - k)
        if (l.w < 0.001) l.w = 0
        total += l.w
      }
      if (total > 0) {
        for (const l of allLayers) l.action.setEffectiveWeight(l.w / total)
      }
    } else {
      for (const l of allLayers) {
        l.w = l === activeLayer ? 1 : 0
        l.action.setEffectiveWeight(l.w)
      }
    }

    // Phase-synced Walk / Run_Loop <-> Sprint_Loop speed blend matching authored ground stride (zero skate)
    if (name === 'Walk' && speed > 0.05) {
      const walkStride = (walkMeta.speed ?? 1.18) * walkMeta.duration
      const rate = T.MathUtils.clamp((speed / walkStride) * walkMeta.duration, 0.75, 1.55)
      walkLayer.action.setEffectiveTimeScale(rate)
      sprintLayer.action.setEffectiveWeight(0)
    } else if (name === 'Run_Loop' && speed > 0.1) {
      const gallop = T.MathUtils.smoothstep(speed, 4.8, 7.2)
      const runStride = (runMeta.speed ?? 4.0) * runMeta.duration
      const sprintStride = (sprintMeta.speed ?? 7.4) * sprintMeta.duration
      const cycles = speed / T.MathUtils.lerp(runStride, sprintStride, gallop)
      const rate = Math.max(0.65, cycles * runMeta.duration)
      runLayer.action.setEffectiveTimeScale(rate)
      const sw = runLayer.w * gallop
      if (sw > 0.002) {
        sprintLayer.action.time = (runLayer.action.time / runMeta.duration) * sprintMeta.duration
        sprintLayer.action.setEffectiveTimeScale(rate * (sprintMeta.duration / runMeta.duration))
        sprintLayer.action.setEffectiveWeight(sw)
        runLayer.action.setEffectiveWeight(Math.max(0, runLayer.w - sw))
      } else {
        sprintLayer.action.setEffectiveWeight(0)
      }
    } else if (name === 'Sprint_Loop') {
      sprintLayer.action.setEffectiveTimeScale(1)
    } else if (name === 'Run_Loop') {
      runLayer.action.setEffectiveTimeScale(1)
      sprintLayer.action.setEffectiveWeight(0)
    } else if (name === 'Walk') {
      walkLayer.action.setEffectiveTimeScale(1)
    }

    // Restore pure clip pose before mixer tick so procedural banking/foot-locks never accumulate.
    for (const [b, quat] of posedBones) b.quaternion.copy(quat)
    unsettle()
    if (isLoop) {
      mixer.update(dt)
    } else {
      const dur = activeLayer.action.getClip().duration
      activeLayer.action.time = Math.min(dur * 0.999, Math.max(0, p * dur))
      mixer.update(0)
    }
    frost.sync(dt, settleBase, snapNext || snapped)
    for (const [b, quat] of posedBones) quat.copy(b.quaternion)
    settle(dt)
  }

  playClip('Idle_Graceful', 0, 0, 0.016, 0)

  const prev = new V()
  const vel = new V()
  const footA = new V()
  const footB = new V()
  const toeA = new V()
  const toeB = new V()
  const flightQ = new Q()
  const qWorldQ = new Q()
  const local = new V()
  const headMat = new T.Matrix4()
  const forwardW = new V()
  const leftW = new V()
  const twistQ = new Q()
  const parentQ = new Q()
  const bankSpring = new Spring(0)
  const pitchSpring = new Spring(0)
  let prevHeading = hero.rotation.y

  function twistBone(b: T.Object3D, axisWorld: T.Vector3, angle: number) {
    if (Math.abs(angle) < 1e-5 || !b.parent) return
    b.parent.getWorldQuaternion(parentQ)
    twistQ.setFromAxisAngle(axisWorld, angle).multiply(parentQ).premultiply(parentQ.invert())
    b.quaternion.premultiply(twistQ)
  }

  // Departing Quick-Swap dissolving ghosts for both Rin (0) and Qingxiao (1).
  const double = (src: T.Object3D, clips: T.AnimationClip[], color: T.ColorRepresentation, into: T.Object3D) => {
    const ghost = clone(src)
    const ghostMixer = new T.AnimationMixer(ghost)
    const actions = new Map(
      clips.map((c) => {
        const a = ghostMixer.clipAction(c)
        a.setLoop(T.LoopOnce, 1)
        a.clampWhenFinished = true
        return [c.name, a]
      }),
    )
    const fade = { value: 0 }
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { fade, color: { value: new T.Color(color) } },
      vertexShader: `
#include <common>
#include <skinning_pars_vertex>
varying vec3 point;
void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
  point = transformed;
#include <project_vertex>
}`,
      fragmentShader: `varying vec3 point; uniform vec3 color; uniform float fade;
void main(){
  float d = fract(sin(dot(floor(point * 62.), vec3(5.2, 7.1, 2.1))) * 413.3);
  if (d < 1. - fade) discard;
  gl_FragColor = vec4(color * (0.18 + 0.45 * d + 1.25 * step(fade + d, 1.13)), fade * 0.84);
}`,
    })
    ghost.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = m
        o.castShadow = false
        o.frustumCulled = false
      }
    })
    ghost.visible = false
    into.add(ghost)
    return { ghost, mixer: ghostMixer, actions, fade, left: 0, act: null as T.AnimationAction | null }
  }
  const doubles = [double(rin, rinClips, '#53bdff', scene), double(q, qClips, jade.core, scene)]
  const frostGhost = frost.ghost(doubles[1].ghost)

  // Create the visible sword after cloning the swap doubles. The old rig stays masked.
  const blades = swordRig(q, frost.model)
  const fly = flySword({ hero, rig: q, clips: qClips, meta, sword, scabbard, ghost: doubles[1].ghost, anchor: frost.model.getObjectByName('halo_anchor'), swarm: frost.small })

  function depart(index: number, clipName: Pose | QClipName, p: number, rate: number) {
    const d = doubles[index]
    d.ghost.position.copy(hero.position)
    d.ghost.quaternion.copy(hero.quaternion)
    d.ghost.position.y += index ? q.position.y : 0
    d.left = 0.42
    d.mixer.stopAllAction()
    if (index) {
      const copy = d.ghost.getObjectByName('flight_sword_anchor')
      if (copy) copy.visible = clipName === 'Outro_Depart' ? false : deck.visible
    }
    const act = d.actions.get(index===0 ? takeFor(clipName as Pose) : clipName) ?? d.actions.get('Idle_Graceful')!
    act.reset().setEffectiveTimeScale(rate).play()
    act.time = act.getClip().duration * Math.min(0.96, p)
    d.mixer.update(0)
    d.act = act
    if (index) frostGhost?.(act)
  }

  /** studio-7: no fading double left behind after a swap. */
  function undepart() {
    for (const d of doubles) {
      d.left = 0
      d.ghost.visible = false
    }
  }

  // Laps of the loop playing (gait plants, below).
  let loopLap = 0
  let loopP = 0

  // index: Rin 0, Qingxiao 1
  function select(index: number) {
    const active = index === 1
    rin.visible = fabric.visible = index === 0
    q.visible = hagoromo.mesh.visible = active
    fly.rest()
    prev.copy(hero.position)
    prevHeading = hero.rotation.y
    bankSpring.reset(0)
    pitchSpring.reset(0)
    q.rotation.set(0, 0, 0)
    if (active) {
      springRig.reset()
      expression.reset()
      snapNext = true
      settling = false
    }
  }

  let clock = 0
  let groundedLast = false

  function update(
    dt: number,
    active: boolean,
    alt: number,
    drawn: boolean,
    flying: boolean,
    charged: boolean,
    real: number,
    _pluck: boolean,
    clipName: QClipName,
    phase: number,
    serial: number,
    speed = 0,
    lateral = 0,
    landed = 0,
  ) {
    for (const d of doubles) {
      d.ghost.visible = d.left > 0
      if (d.left > 0) {
        d.left -= real
        d.mixer.update(real)
        if (d === doubles[1] && d.act) frostGhost?.(d.act)
        d.fade.value = Math.min(1, Math.max(0, d.left / 0.22))
      }
    }
    hagoromo.mesh.visible = active
    if (!active) return

    const resetActing = snapNext || snapped
    if (resetActing) {
      bankSpring.reset(0)
      pitchSpring.reset(0)
      prevHeading = hero.rotation.y
      prev.copy(hero.position)
      prev.y += alt
    }
    playClip(clipName, phase, serial, dt, speed)

    clock += dt
    q.position.y = alt
    q.updateMatrixWorld(true)

    // Compute world velocity and yaw angular rate for flight wind-lean banking & grounded turn lean
    const yaw = hero.rotation.y
    const dYaw = Math.atan2(Math.sin(yaw - prevHeading), Math.cos(yaw - prevHeading))
    prevHeading = yaw
    const angular = dt > 0 ? T.MathUtils.clamp(dYaw / dt, -9, 9) : 0

    if (dt > 0) {
      vel.subVectors(q.getWorldPosition(local), prev).divideScalar(dt)
      prev.copy(local)
      if (vel.length() > 24) vel.setScalar(0)
    } else {
      vel.setScalar(0)
    }

    forwardW.set(Math.sin(yaw), 0, Math.cos(yaw))
    leftW.set(Math.cos(yaw), 0, -Math.sin(yaw))

    // Graceful wind-lean banking INTO strafing/turning during Sword Flight and grounded running.
    // In Three.js hero-local (+X left, +Y up, +Z forward), negative Z rotation leans left (+X)
    // and positive X rotation pitches forward (+Z).
    const flightLean =
      flying &&
      (clipName === 'Sword_Flight_Loop' ||
        clipName === 'Sword_Glide_Start' ||
        clipName === 'Sword_Glide_Loop' ||
        clipName === 'Sword_Glide_Stop')
        ? T.MathUtils.clamp(lateral * 0.032 + angular * 0.026, -0.22, 0.22)
        : GAIT_CLIPS.has(clipName)
          ? T.MathUtils.clamp(angular * 0.022, -0.18, 0.18) * T.MathUtils.smoothstep(speed, 0.5, 3.5)
          : 0
    const fwdPitch =
      flying && clipName === 'Sword_Flight_Loop'
        ? T.MathUtils.clamp(vel.dot(forwardW) * 0.02, -0.10, 0.14)
        : 0
    const bank = bankSpring.to(flightLean, 12, dt)
    const leanPitch = pitchSpring.to(fwdPitch, 10, dt)

    q.rotation.set(leanPitch * 0.42, 0, -bank * 0.48)
    q.updateMatrixWorld(true)
    if (Math.abs(bank) > 1e-4 || Math.abs(leanPitch) > 1e-4) {
      twistBone(joint('Spine1'), forwardW, -bank * 0.36)
      twistBone(joint('Spine1'), leftW, leanPitch * 0.34)
      twistBone(joint('Head'), forwardW, bank * 0.55)
      q.updateMatrixWorld(true)
    }

    // Grounded Foot-Lock IK: only engage when truly grounded (alt < 0.005) to prevent landing hip/leg snaps.
    const cm = meta[clipName]
    const grounded = !flying && alt < 0.005
    if (grounded && cm) {
      const resetFeet = resetActing || !groundedLast
      const normP = cm.loop
        ? (activeLayer!.action.time % cm.duration) / cm.duration
        : phase
      // A loop keeps its serial, and a plant is keyed by serial and window: count the laps so each
      // step plants anew instead of reaching back to where the first lap planted.
      if (cm.loop) {
        if (normP < loopP - 0.5) loopLap++
        loopP = normP
      }
      const plantKey = cm.loop ? serial * 64 + (loopLap % 64) : serial
      lock(dt, plantKey, normP, cm.footLocks, 0.142, angular, 0, resetFeet)
      q.updateMatrixWorld(true)
      frost.lock(dt, clipName, plantKey, normP, angular, resetFeet)
    }

    groundedLast = grounded
    expressionUpdate(dt)
    const actingPhase = cm.loop ? (activeLayer!.action.time % cm.duration) / cm.duration : phase
    frost.acting.pose(expression, dt, clipName, cm, actingPhase, serial, landed, resetActing)
    // Hover loops keep their playback time on the mixer, not on the attack clock.
    const swordPhase = flying && clipName.startsWith("Sword_") ? actingPhase : phase
    blades.pose(clipName, cm, swordPhase, flying, drawn && !charged)
    if (dt > 0) {
      springRig.update(dt, vel)
    }
    hagoromo.update(dt, charged || flying, hero.quaternion)

    headMat.extractRotation(joint('Head').matrixWorld)
    headTurn.value.setFromMatrix4(headMat)

    jadeRim.value = charged ? 0.68 : 0.16
    deck.visible = flying
    // The ultimate owns its blades. The legacy hilt glow otherwise floats between actors.
    if (clipName === 'Billows_Beneath_Heaven') fly.rest()
    else fly.update(dt, clipName, phase, serial, drawn)

    if (flying) {
      // Zero 1-frame lag: place flying Jian cleanly beneath true sandal soles (ankle + toe bottom)
      // and align its orientation 1:1 with Qingxiao's banked/pitched surfing frame.
      const anchor = deck.parent!
      joint('LeftFoot').getWorldPosition(footA)
      joint('RightFoot').getWorldPosition(footB)
      joint('LeftToeBase').getWorldPosition(toeA)
      joint('RightToeBase').getWorldPosition(toeB)
      const soleY = Math.min(footA.y - 0.165, footB.y - 0.145, toeA.y - 0.038, toeB.y - 0.051)
      deck.position.lerpVectors(footA, footB, 0.5)
      deck.position.y = soleY - 0.018
      anchor.worldToLocal(deck.position)
      deck.quaternion.copy(anchor.getWorldQuaternion(flightQ).invert()).multiply(q.getWorldQuaternion(qWorldQ))
      deck.updateMatrixWorld(true)
      flightTimeU.value = clock
      const targetGlide =
        clipName === 'Sword_Glide_Loop'
          ? 1.0
          : clipName === 'Sword_Glide_Start'
            ? 0.85
            : clipName === 'Sword_Glide_Stop'
              ? 0.35
              : T.MathUtils.clamp(vel.length() / 7.5, 0.12, 0.65)
      glideBoostU.value += (targetGlide - glideBoostU.value) * (1 - Math.exp(-Math.max(dt, 0.001) * 10))
    }
  }

  function warm(on: boolean) {
    q.visible = deck.visible = sword.visible = hagoromo.mesh.visible = on
    for (const d of doubles) {
      d.ghost.visible = on
      d.left = 0
    }
    if (on) {
      for (const c of qClips) {
        playClip(c.name as QClipName, 0.4, -100, 0.016, 0)
      }
      playClip('Idle_Graceful', 0, 0, 0.016, 0)
      snapNext = true
      settling = false
      q.updateMatrixWorld(true)
      hagoromo.update(0.016, true, hero.quaternion)
    }
  }

  function travel(name: QClipName, p: number) {
    const f = meta[name]?.root?.forward
    if (!f || f.length < 2) return 0
    const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1)
    const i = Math.min(f.length - 2, Math.floor(x))
    return f[i] + (f[i + 1] - f[i]) * (x - i)
  }

  function lungeVel(name: QClipName, p: number, out: T.Vector2) {
    const curve = meta[name]?.lungeVelocity
    if (!curve || curve.length < 2) return out.set(0, 0)
    const x = T.MathUtils.clamp(p, 0, 1) * (curve.length - 1)
    const i = Math.min(curve.length - 2, Math.floor(x))
    const u = x - i
    const a = curve[i]
    const b = curve[i + 1]
    return out.set(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u)
  }

  function walkPhase() {
    return (walkLayer.action.time / walkMeta.duration) % 1
  }

  function runPhase() {
    return (runLayer.action.time / runMeta.duration) % 1
  }

  function auditPose() {
    let nanBones = 0
    for (const b of allBones) {
      const p = b.position
      const r = b.quaternion
      if (
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isFinite(p.z) ||
        !Number.isFinite(r.x) ||
        !Number.isFinite(r.y) ||
        !Number.isFinite(r.z) ||
        !Number.isFinite(r.w)
      ) {
        nanBones++
      }
    }
    joint('LeftFoot').getWorldPosition(footA)
    joint('RightFoot').getWorldPosition(footB)
    joint('LeftToeBase').getWorldPosition(toeA)
    joint('RightToeBase').getWorldPosition(toeB)
    const minFootY = Math.min(footA.y, footB.y)
    const soleY = Math.min(footA.y - 0.165, footB.y - 0.145, toeA.y - 0.038, toeB.y - 0.051)
    let deckClearance = 0
    if (deck.visible) {
      deck.getWorldPosition(local)
      deckClearance = soleY - local.y
    }
    return {
      clip: activeClipName,
      nanBones,
      minFootY: +minFootY.toFixed(4),
      soleY: +soleY.toFixed(4),
      deckClearance: +deckClearance.toFixed(4),
    }
  }

  // Render crisp anime portraits directly from the live skinned Tripo models.
  function portrait(device: T.WebGLRenderer, i: number) {
    const studio = new T.Scene()
    const cam = new T.PerspectiveCamera(24, 1, 0.03, 8)
    const root = clone(i ? q : rin)
    root.traverse((o) => {
      o.visible = true
      if (o instanceof T.Mesh) o.frustumCulled = false
    })
    if (i) fly.strip(root)
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    studio.add(root, new T.HemisphereLight(0xf8ffff, 0x3b4d5a, 2.3))
    const key = new T.DirectionalLight(0xfff9ee, 2.3)
    key.position.set(1.1, 2.6, 3.2)
    studio.add(key)
    const rimLight = new T.DirectionalLight(i ? 0x6efbff : 0x8ad4ff, 1.45)
    rimLight.position.set(-1.5, 1.8, -1.8)
    studio.add(rimLight)
    const pmixer = new T.AnimationMixer(root)
    const idleClip = i
      ? qClips.find((c) => c.name === 'Idle_Graceful')!
      : rinClips.find((c) => c.name === 'Held_Ready')!
    pmixer.clipAction(idleClip).play()
    pmixer.update(0.03)
    root.updateMatrixWorld(true)
    const at = (root.getObjectByName('J_Bip_C_Head') ?? root.getObjectByName('Head')!).getWorldPosition(new V())
    at.y += i ? 0.045 : 0.02
    cam.position.copy(at).add(new V(-0.20, 0.04, 0.76))
    cam.lookAt(at)
    studio.background = new T.Color(i ? 0x154954 : 0x3b263b)
    const rt = new T.WebGLRenderTarget(160, 160)
    rt.texture.colorSpace = T.SRGBColorSpace
    const buf = new Uint8Array(160 * 160 * 4)
    device.setRenderTarget(rt)
    device.render(studio, cam)
    device.readRenderTargetPixels(rt, 0, 0, 160, 160, buf)
    device.setRenderTarget(null)
    rt.dispose()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 160
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), 160, 160), 0, 0)
    return canvas.toDataURL()
  }

  return {
    q,
    meta,
    travel,
    lungeVel,
    walkPhase,
    runPhase,
    auditPose,
    swordGeo,
    fly,
    select,
    depart,
    undepart,
    update,
    /** The studio: her playing clip's own pose, with no switch left to settle. */
    snap() {
      snapped = true
    },
    /** The studio: `name` now, from its first frame, snapped. Her idle loops on between entries and a move can end in
     *  another clip (Heavy Stringblade in flight), so a move would otherwise blend in from a different pose each time. */
    restart(name: QClipName) {
      playClip(name, 0, activeSerial, 0)
      if (activeLayer) activeLayer.action.time = 0
      snapped = true
    },
    warm,
    portrait,
    /** Studio v2 G9c: Rin loaded in the page takes the stand-in's place: select() shows and hides her model, and her
     *  swap double is made again from it in `into` (her item slot). Returns that double, for the warm gate. Her HUD
     *  portrait stays the one made at start-up. */
    adoptRin(model: T.Group, clips: T.AnimationClip[], into: T.Object3D) {
      rin = model
      doubles[0].ghost.removeFromParent()
      doubles[0] = double(model, clips, '#53bdff', into)
      return doubles[0].ghost
    },
    hilt: blades.hilt,
    tip: blades.tip,
    bladeStyle: blades.style,
    head: joint('Head'),
    sealFinger: frost.model.getObjectByName('RightHandMiddle3') ?? frost.model.getObjectByName('RightHand')!,
  }
}

// Nine tensioned cyan-gold guqin resonance strings with damped multi-harmonic standing waves,
// travelling pluck-node light beads, ink-edge contrast, and harmonic acoustic sound-rings.
export function strings(scene: T.Scene) {
  const geometry = new T.PlaneGeometry(1, 1, 80, 1)
  const lines = Array.from({ length: 9 }, (_, i) => {
    const u = {
      t: { value: 1 },
      index: { value: i },
      strength: { value: 1 },
      pluckPos: { value: 0.5 },
      delay: { value: 0 },
    }
    const m = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `
          uniform float t, index, strength, pluckPos, delay;
          varying vec2 v;
          varying float vAge;
          void main() {
            v = uv;
            float age = max(0.0, t - delay);
            vAge = age;
            vec3 p = position;
            // Multi-harmonic damped standing-wave vibration (1st + 2nd + 3rd harmonics)
            float freq = 52.0 + index * 4.5;
            float s1 = sin(3.14159265 * uv.x) * sin(age * freq + index * 0.8) * exp(-age * 4.0);
            float s2 = sin(6.2831853 * uv.x) * sin(age * freq * 1.98 + index * 1.4) * exp(-age * 5.8) * 0.42;
            float s3 = sin(9.424778 * uv.x) * sin(age * freq * 2.95) * exp(-age * 7.6) * 0.18;
            float pluckEnv = smoothstep(0.0, 0.025, age);
            p.y *= 0.0155;
            p.y += (index - 4.0) * 0.088 + (s1 + s2 + s3) * 0.145 * strength * pluckEnv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `
          uniform float index, pluckPos;
          varying vec2 v;
          varying float vAge;
          void main() {
            float env = smoothstep(0.0, 0.02, vAge) * (1.0 - smoothstep(0.28, 0.86, vAge));
            if (env < 0.004) discard;
            float endFade = smoothstep(0.0, 0.09, v.x) * smoothstep(1.0, 0.91, v.x);
            float dy = abs(v.y - 0.5) * 2.0;
            // Razor bright filament inside subtle abyssal ink-halo for crisp sunset contrast
            float core = exp(-dy * dy * 14.0);
            float halo = smoothstep(1.0, 0.25, dy);
            // Twin pluck-node light beads racing outward in both directions from pluckPos
            float travel = vAge * 1.95;
            float beadA = exp(-abs(v.x - (pluckPos + travel)) * 42.0);
            float beadB = exp(-abs(v.x - (pluckPos - travel)) * 42.0);
            float beads = (beadA + beadB) * (1.0 - smoothstep(0.18, 0.65, vAge));
            float shimmer = 0.72 + 0.28 * sin(v.x * 36.0 - vAge * 24.0 + index);

            float isGold = step(0.5, mod(index, 2.0));
            vec3 ink = vec3(0.008, 0.032, 0.048);
            vec3 cyan = vec3(0.18, 1.55, 1.48);
            vec3 gold = vec3(1.82, 1.34, 0.48);
            vec3 alabaster = vec3(2.1, 2.3, 2.3);

            vec3 baseCol = mix(cyan, gold, isGold * 0.62) * shimmer;
            vec3 light = (baseCol * core + alabaster * (core * core * 0.45 + beads * core * 1.15)) * endFade * env;
            float inkA = halo * (1.0 - core * 0.72) * endFade * env * 0.60;
            gl_FragColor = vec4(ink * inkA + light, inkA);
          }`,
      }),
    )
    m.frustumCulled = false
    m.renderOrder = 9
    scene.add(m)
    return m
  })

  // Expanding multi-ring harmonic acoustic sound-wave with imperial-gold frequency ticks
  const waveU = { t: { value: 1 } }
  const waveRing = new T.Mesh(
    new T.PlaneGeometry(4.2, 4.2),
    new T.ShaderMaterial({
      uniforms: waveU,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        uniform float t; varying vec2 v;
        void main(){
          float r = length(v);
          if (r > 1.0) discard;
          float a = atan(v.y, v.x);
          float front = 0.08 + t * 1.38;
          float w1 = front + 0.018 * sin(a * 9.0 + t * 14.0);
          float ring1 = exp(-pow((r - w1) * 24.0, 2.0));
          float ring2 = exp(-pow((r - front * 0.72) * 26.0, 2.0)) * 0.78;
          float ring3 = exp(-pow((r - front * 0.46) * 30.0, 2.0)) * 0.52;
          float ticks = exp(-pow((r - front * 0.86) * 28.0, 2.0)) * smoothstep(0.58, 0.9, sin(a * 36.0 - t * 6.0));
          float env = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.22, 0.78, t)) * (1.0 - smoothstep(0.84, 1.0, r));
          if (env < 0.004) discard;
          vec3 ink = vec3(0.008, 0.036, 0.052);
          vec3 cyan = vec3(0.16, 1.18, 1.12);
          vec3 gold = vec3(1.55, 1.14, 0.42);
          vec3 white = vec3(1.35, 1.48, 1.48);
          vec3 light = (cyan * (ring1 + ring3) + gold * (ring2 + ticks * 1.05) + white * pow(ring1, 3.0) * 0.35) * env;
          float inkA = clamp((ring1 * 0.42 + ring2 * 0.30) * env, 0.0, 0.48);
          gl_FragColor = vec4(ink * inkA + light, inkA);
        }`,
    }),
  )
  waveRing.frustumCulled = false
  waveRing.renderOrder = 8
  scene.add(waveRing)

  let time = 1
  let maxDur = 0.88
  let ringOn = true
  function play(at: T.Vector3, camera: T.Camera, width = 6, angle = 0.11, cascade = 0, ring = 1) {
    time = 0
    ringOn = ring > 0 // qxvfx: ring scales the sound-wave ring, 0 leaves only the strings
    maxDur = 0.88 + cascade * 8
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      line.position.copy(at)
      line.quaternion.copy(camera.quaternion)
      line.rotateZ(angle)
      line.scale.x = width
      const u = (line.material as T.ShaderMaterial).uniforms
      u.delay.value = i * cascade
      u.pluckPos.value = 0.32 + (i % 5) * 0.09
      u.strength.value = cascade > 0 ? 1.25 : 1.0
    }
    waveRing.position.copy(at)
    waveRing.quaternion.copy(camera.quaternion)
    waveRing.scale.setScalar(width * 0.27 * ring)
  }

  /** Keep the 9 foreground guqin strings taut across the Liberation close-up camera while vibrating smoothly. */
  function track(at: T.Vector3, camera: T.Camera, width: number, angle: number) {
    if (time >= maxDur) return
    for (const line of lines) {
      line.position.copy(at)
      line.quaternion.copy(camera.quaternion)
      line.rotateZ(angle)
      line.scale.x = width
    }
    waveRing.position.copy(at)
    waveRing.quaternion.copy(camera.quaternion)
  }

  function update(dt: number) {
    time += dt
    const vis = time < maxDur
    for (const line of lines) {
      line.visible = vis
      ;(line.material as T.ShaderMaterial).uniforms.t.value = time
    }
    waveRing.visible = time < 0.78 && ringOn
    waveU.t.value = time
  }
  return {
    play,
    track,
    update,
    warm: (on: boolean) => {
      time = on ? 0.22 : 2
      maxDur = 0.9
      ringOn = true // qxvfx warm
      for (const line of lines) {
        ;(line.material as T.ShaderMaterial).uniforms.delay.value = 0
      }
      update(0)
    },
  }
}
