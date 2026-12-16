import * as T from 'three'
import { type Pose, clipInfo } from './actors'
import { type impactKit } from './impact'
import { type Havoc } from './havoc'
import { type Key, notice, colors } from './ui'
import { theme, attune, jade, azure } from './theme'
import { playSlot, setFlightWind, sound } from './sound'
import { billows } from './sky'
import { Spring } from './motion'
import {
  strings,
  stringblade,
  type QClipMeta,
  type QClipName,
  type QHitboxWindow,
  type QVfxTrigger,
} from './stringblade'
import { qingxiaoVfx } from './qingvfx'
import { qingSwarm } from './qingswarm'

const V = T.Vector3
const smooth = T.MathUtils.smoothstep
const clamp = T.MathUtils.clamp
const turnAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

const Q_WALK = 1.65
const Q_RUN = 4.5
const Q_SPRINT = 7.7
// How far from her target Qingxiao stops when she attacks: the sword flies the rest (src/flysword.ts).
const Q_STANDOFF = 3.6

type Attack =
  | 'ground'
  | 'air'
  | 'plunge'
  | 'judgement'
  | 'ascend'
  | 'dodge'
  | 'swordDodge'
  | 'takeoff'
  | 'flightLand'
  | 'glideStart'
  | 'glide'
  | 'glideStop'
  | 'jump'
  | 'landSoft'
  | 'hurt'
  | 'parry'
  | 'victory'
  | 'counter'
  | 'transCounter'
  | 'heavy'
  | 'trans'
  | 'reckoning'
  | 'liberation'
  | 'entry'
  | 'preview'

type Move = {
  kind: Attack
  clip: QClipName
  meta: QClipMeta
  stage: number
  t: number
  duration: number
  hitCursor: number
  vfxCursor: number
  drawn: boolean
  serial: number
  dir: T.Vector3
}

type GaitMode = 'idle' | 'walk' | 'start' | 'run' | 'stop' | 'pivot'

export type Bars = Record<Key, number>
const blank = (): Bars => ({ Shift: 0, E: 0, Q: 0, F: 0, R: 0 })
/** qxvfx: the clips whose guqin event draws the strings; every other move only plays the pluck. */
const QX_STRING_CLIPS = new Set<QClipName>([
  'Severing_Note_Judgement',
  'Heavy_Stringblade',
  'Heavens_Reckoning',
  'Intro_Tonality_Shift',
  'Victory_Sheathe',
])
/** qxvfx: the clips that keep the floor formation, and its scale. */
const QX_RUNE_CLIPS = new Set<QClipName>(['Severing_Note_Judgement', 'Heavens_Reckoning', 'Billows_Beneath_Heaven'])
const QX_RUNE_SCALE = 0.6
const QX_DIR = new T.Vector3()
const QX_FWD = new T.Vector3()
/** qxvfx step C: one long thin cut through a hit, along the swing halfway through the arc (n, first, sweep of the
 *  clip's hitbox), or at `angle` on screen when the hit has no arc. Laid in the screen plane so it never collapses. */
function qxCut(vfx: Havoc, camera: T.Camera, at: T.Vector3, n: T.Vector3 | null, first: T.Vector3 | null, sweep: number, angle: number, len: number, width: number) {
  if (n && first) QX_DIR.copy(first).applyAxisAngle(n, sweep * 0.5).cross(n)
  else QX_DIR.set(Math.cos(angle), Math.sin(angle), 0.1).applyQuaternion(camera.quaternion)
  camera.getWorldDirection(QX_FWD)
  QX_DIR.addScaledVector(QX_FWD, -QX_DIR.dot(QX_FWD))
  if (QX_DIR.lengthSq() < 0.04) QX_DIR.set(1, 0.25, 0).applyQuaternion(camera.quaternion)
  vfx.cut(at, QX_DIR.normalize(), len, width, 0.3, jade.edge)
}

/** vfx-r2: Judgement draws no strings: its guqin event plays the pluck only (see tools/patches/wire-vfx-r2.py). */
QX_STRING_CLIPS.delete('Severing_Note_Judgement')

export function team(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  hero: T.Group,
  target: T.Vector3,
  kit: Awaited<ReturnType<typeof impactKit>>,
  vfx: Havoc,
  avatar: Awaited<ReturnType<typeof stringblade>>,
  deal: (power: number, shred: number, heavy: boolean, stop: number) => void,
  impact: (kind?: number) => void,
  protect: (time: number) => void,
) {
  const guqin = strings(scene)
  const xianxia = qingxiaoVfx(scene, avatar.swordGeo)
  // The small flying swords (src/qingswarm.ts) take over the spectral swords of qingvfx.ts.
  const swarm = qingSwarm(scene, xianxia, avatar.fly)
  // vfx-r22: speed lines at the screen edge while Xiao dashes (PLAN-video step E; the FOV kick is main.ts's).
  const dashLinesMat = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { k: { value: 0 }, t: { value: 0 }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float k, t, aspect; varying vec2 v;
      float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      void main() {
        vec2 p = vec2(v.x * aspect, v.y);
        float r = length(p), a = atan(p.y, p.x) / 6.2831853 * 48.0;
        float id = floor(a), s = h(id);
        float line = (1.0 - smoothstep(0.0, 0.16 + 0.1 * s, abs(fract(a) - 0.5))) * step(0.35, s);
        float run = fract(r * 1.4 - t * (2.6 + 1.6 * s) + s * 3.0);
        float dash = smoothstep(0.0, 0.12, run) * (1.0 - smoothstep(0.35, 0.6, run));
        float edge = smoothstep(0.5, 1.15, length(v));
        gl_FragColor = vec4(vec3(0.35, 0.9, 1.0) * line * dash * edge * k * 0.85, 1.0);
      }`,
  })
  const dashLines = new T.Mesh(new T.PlaneGeometry(2, 2), dashLinesMat)
  dashLines.frustumCulled = false
  dashLines.renderOrder = 999
  dashLines.visible = false
  scene.add(dashLines)
  const pos = hero.position
  const dir = new V()
  const center = new V()
  const normal = new V()
  const right = new V()
  const temp = new V()
  const arcAxis = new V()
  const glide = new V()
  const look = new V()
  const eye = new V()
  const lunge = new T.Vector2()

  // Grounded locomotion state machine using Qingxiao's own exported root/speed curves.
  const gaitSpeed = new Spring(0)
  const gaitDir = new V(0, 0, 1)
  const gaitOld = new V()
  let gaitMode: GaitMode = 'idle'
  let gaitClip: QClipName = 'Idle_Graceful'
  let gaitT = 0
  let gaitScale = 1
  let gaitHeading = Math.PI
  let gaitYaw0 = 0
  let gaitSweep = 0
  let gaitVfxCursor = 0
  let gaitStride = 0
  let gaitP = 0
  let gaitSerial = 70000
  let wasActing = true
  let carrySpeed = 0
  let lateralBank = 0
  let drawnIdleLeft = 0
  let jumping = false
  let jumpVel = 0

  function idleClipNow(): QClipName {
    return drawnIdleLeft > 0 ? 'Idle_Drawn' : 'Idle_Graceful'
  }

  function resetGait(yaw: number, carry = 0) {
    gaitHeading = yaw
    gaitDir.set(Math.sin(yaw), 0, Math.cos(yaw))
    gaitSpeed.reset(carry)
    gaitMode = carry > 0 ? 'run' : 'idle'
    gaitClip = carry > 0 ? 'Run_Loop' : idleClipNow()
    gaitT = gaitVfxCursor = 0
    gaitP = carry > 0 ? 0.5 : 0
    gaitSerial++
  }

  function enterGait(mode: GaitMode, clip: QClipName, scale = 1) {
    gaitMode = mode
    gaitClip = clip
    gaitT = gaitVfxCursor = 0
    gaitScale = scale
    gaitSerial++
  }

  function stepGaitOneShot(dt: number, along: T.Vector3) {
    const cm = avatar.meta[gaitClip]
    const before = avatar.travel(gaitClip, gaitT / cm.duration)
    gaitT += dt * gaitScale
    const p = Math.min(1, gaitT / cm.duration)
    pos.addScaledVector(along, avatar.travel(gaitClip, p) - before)
    while (gaitVfxCursor < cm.vfxTrigger.length && cm.vfxTrigger[gaitVfxCursor].t <= p) {
      const ev = cm.vfxTrigger[gaitVfxCursor++]
      if (ev.kind === 'step') sound('step', 1, 0.42)
      else if (ev.kind === 'skid') kit.wake(pos, along)
    }
    return p
  }

  function updateGait(dt: number, move: T.Vector3, sprint: boolean, walk = false) {
    const moving = move.lengthSq() > 0.001
    if (wasActing) {
      resetGait(hero.rotation.y, moving ? carrySpeed : 0)
      carrySpeed = 0
      wasActing = false
    }
    const want = moving ? Math.atan2(move.x, move.z) : gaitHeading
    const runAuthSpeed = avatar.meta.Run_Loop.speed ?? 4.0

    if (walk && moving && gaitMode !== 'walk') {
      gaitMode = 'walk'
      gaitClip = 'Walk'
      gaitP = 0.5
    }
    if (gaitMode === 'walk' && !moving) {
      gaitMode = 'idle'
      gaitClip = idleClipNow()
      gaitSpeed.reset(0)
      gaitP = 0
    } else if (gaitMode === 'walk' && !walk && moving) {
      gaitMode = 'run'
      gaitClip = 'Run_Loop'
      gaitP = 0.5
    }

    if (gaitMode === 'idle' && moving && !walk) {
      enterGait('start', 'Run_Start', Q_RUN / runAuthSpeed)
    }
    if (gaitMode === 'stop' && moving && !walk) {
      if (gaitT / avatar.meta[gaitClip].duration < 0.3) {
        gaitMode = 'run'
        gaitClip = 'Run_Loop'
        gaitSpeed.reset(Math.max(2.5, gaitSpeed.x))
      } else {
        enterGait('start', 'Run_Start', Q_RUN / runAuthSpeed)
      }
    }
    if (gaitMode === 'start' && !moving) {
      if (gaitT / avatar.meta[gaitClip].duration < 0.52) {
        gaitMode = 'idle'
        gaitClip = idleClipNow()
      } else {
        enterGait('stop', 'Run_Stop', 0.85)
      }
    }
    if (gaitMode === 'run') {
      if (!moving) {
        enterGait('stop', 'Run_Stop', clamp(gaitSpeed.x / Q_RUN, 0.72, 1.4))
      } else if (Math.abs(turnAngle(gaitHeading, want)) > 2.3 && gaitSpeed.x > 3.1) {
        enterGait('pivot', 'Turn_Pivot_180', clamp(gaitSpeed.x / Q_RUN, 1.0, 1.38))
        gaitYaw0 = gaitHeading
        gaitSweep = turnAngle(gaitHeading, want)
        if (Math.abs(gaitSweep) > 3.1) gaitSweep = Math.PI
        gaitOld.copy(gaitDir)
      }
    }

    let snapHeading = false
    switch (gaitMode) {
      case 'idle':
        gaitSpeed.reset(0)
        if (drawnIdleLeft > 0) drawnIdleLeft = Math.max(0, drawnIdleLeft - dt)
        gaitClip = idleClipNow()
        gaitP = 0
        break
      case 'walk': {
        gaitHeading = want
        gaitDir.copy(move).normalize()
        gaitSpeed.to(Q_WALK, 8.5, dt)
        pos.addScaledVector(gaitDir, gaitSpeed.x * dt)
        gaitClip = 'Walk'
        gaitP = 0.5
        const foot = Math.floor(avatar.walkPhase() * 2)
        if (foot !== gaitStride) {
          gaitStride = foot
          sound('step', 0.88, 0.24)
        }
        break
      }
      case 'start':
        gaitHeading = want
        gaitDir.copy(move).normalize()
        gaitP = stepGaitOneShot(dt, gaitDir)
        gaitSpeed.reset(Q_RUN * T.MathUtils.smootherstep(gaitP, 0, 1))
        if (gaitP >= 1) {
          gaitMode = 'run'
          gaitClip = 'Run_Loop'
          gaitSpeed.reset(Q_RUN)
          gaitP = 0.5
        }
        break
      case 'run': {
        gaitHeading = want
        gaitDir.copy(move).normalize()
        gaitSpeed.to(sprint ? Q_SPRINT : Q_RUN, 7.5, dt)
        pos.addScaledVector(gaitDir, gaitSpeed.x * dt)
        gaitClip = 'Run_Loop'
        gaitP = 0.5
        const foot = Math.floor(avatar.runPhase() * 2)
        if (foot !== gaitStride) {
          gaitStride = foot
          sound('step', gaitSpeed.x > 6 ? 1.15 : 1, 0.36)
        }
        break
      }
      case 'stop':
        gaitP = stepGaitOneShot(dt, gaitDir)
        gaitSpeed.reset(Q_RUN * gaitScale * (1 - T.MathUtils.smootherstep(Math.min(1, gaitP * 1.55), 0, 1)))
        if (gaitP >= 1) {
          drawnIdleLeft = 0
          gaitMode = 'idle'
          gaitClip = 'Idle_Graceful'
          gaitSpeed.reset(0)
          gaitP = 0
        }
        break
      case 'pivot': {
        if (moving && Math.abs(turnAngle(gaitYaw0 + gaitSweep, want)) < 1) {
          gaitSweep += turnAngle(gaitYaw0 + gaitSweep, want)
        }
        gaitDir.set(Math.sin(gaitYaw0 + gaitSweep), 0, Math.cos(gaitYaw0 + gaitSweep))
        gaitP = stepGaitOneShot(dt, gaitT / avatar.meta[gaitClip].duration < 0.45 ? gaitOld : gaitDir)
        gaitHeading = gaitYaw0 + gaitSweep * T.MathUtils.smootherstep(gaitP, 0.06, 0.82)
        gaitSpeed.reset(Q_RUN * (0.45 + 0.55 * Math.abs(2 * gaitP - 1)))
        snapHeading = true
        if (gaitP >= 1) {
          gaitMode = 'run'
          gaitClip = 'Run_Loop'
          gaitHeading = gaitYaw0 + gaitSweep
          gaitSpeed.reset(Q_RUN)
          gaitP = 0.5
        }
        break
      }
    }

    if (snapHeading) hero.rotation.y = gaitHeading
    else hero.rotation.y += turnAngle(hero.rotation.y, gaitHeading) * (1 - Math.exp(-18 * dt))
  }

  const stats = () => ({ hp: 12000, cd: blank(), concerto: 0 })
  const members = [stats(), stats(), stats()] // Rin 0, Qingxiao 1, Kaede 2 (milestone 08)
  const initial = () => ({
    active: 0,
    heart: 0,
    cadence: 0,
    qi: 100,
    sta: 100,
    energy: 0,
    flight: false,
    alt: 0,
    trans: false,
    steps: 0,
    ground: 0,
    air: 0,
    chain: 0,
    swap: 0,
    aura: 0,
    clarity: 0,
    manifest: 0,
    erosion: 0,
    shadows: 0,
    intro: 0,
    form: 'Sheathed',
    hits: 0,
    move: '',
    clip: 'Idle_Graceful' as QClipName,
    stanceTag: 'Sheathed',
    flightState: 'ground',
    serial: 50000,
  })
  const s = initial()

  // The outgoing fighter owns at most one unresolved contact during swap-cancel.
  let release: { left: number; index: number; drawn: boolean } | null = null
  let action: Move | null = null
  let time = 0
  let shadowTimer = 0
  let refrain = 0
  let qClip: QClipName = 'Idle_Graceful'
  let qPhase = 0
  let qSerial = 0
  let qSmearing = false
  let previewLoop: QClipName | null = null
  let prevDrawn = false
  let libPluckStage = 0

  const shadowGeo = new T.OctahedronGeometry(1)
  const shades = Array.from({ length: 3 }, () => {
    const m = new T.Mesh(
      shadowGeo,
      new T.MeshBasicMaterial({
        color: new T.Color(azure.core).multiplyScalar(2.3),
        transparent: true,
        opacity: 0.82,
      }),
    )
    m.scale.set(0.044, 0.68, 0.06)
    scene.add(m)
    return m
  })
  const halo = new T.Mesh(
    new T.TorusGeometry(0.62, 0.009, 6, 64),
    new T.MeshBasicMaterial({
      color: jade.core,
      transparent: true,
      opacity: 0.74,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  scene.add(halo)

  function palette() {
    attune(s.active === 1 ? 1 : s.active === 2 ? 3 : s.manifest > 0 ? 2 : 0)
    colors()
  }

  function reset() {
    Object.assign(s, initial())
    members.forEach((m) => Object.assign(m, stats()))
    action = null
    release = null
    refrain = shadowTimer = billows.value = 0
    qClip = 'Idle_Graceful'
    qPhase = 0
    qSmearing = false
    previewLoop = null
    prevDrawn = false
    libPluckStage = 0
    wasActing = true
    lateralBank = 0
    drawnIdleLeft = 0
    jumping = false
    jumpVel = 0
    glide.setScalar(0)
    resetGait(Math.PI, 0)
    avatar.select(0)
    setFlightWind(false, 0)
    xianxia.clear()
    swarm.clear()
    palette()
    warm(false)
  }

  /** studio-7: on the ground, in her plain form, without a swap's or a move's leftovers. */
  function settle() {
    release = null
    s.trans = s.flight = false
    s.steps = s.ground = s.air = s.alt = 0
    drawnIdleLeft = 0
    s.aura = s.clarity = s.shadows = s.erosion = 0
    if (s.manifest) {
      s.manifest = 0
      palette()
    }
    avatar.undepart()
    xianxia.clear()
    swarm.clear()
  }

  function launch() {
    jumping = false
    jumpVel = 0
    s.form = 'Drawn'
    if (!s.flight) {
      s.flight = true
      s.air = 0
      s.qi = Math.max(35, s.qi)
    }
  }

  function takeoff() {
    if (s.active !== 1 || action?.kind === 'liberation') return
    s.qi = Math.max(45, s.qi)
    launch()
    start('takeoff', 'Sword_Flight_Takeoff', 1)
    notice('Sword Flight')
  }

  function hurt(_heavy = false) {
    if (s.active !== 1 || action?.kind === 'liberation') return
    jumping = false
    jumpVel = 0
    drawnIdleLeft = 2.6
    if (s.flight) {
      start('hurt', 'Air_Hit_React', 1)
    } else {
      s.alt = 0
      start('hurt', 'Hit_React', 1)
    }
  }

  function parry() {
    if (s.active !== 1 || action?.kind === 'liberation') return
    jumping = false
    jumpVel = 0
    drawnIdleLeft = 2.6
    if (!s.flight) s.alt = 0
    start('parry', 'Parry_Deflect', 1)
  }

  function victory() {
    if (s.active !== 1) return
    jumping = false
    jumpVel = 0
    land()
    s.alt = 0
    drawnIdleLeft = 0
    start('victory', 'Victory_Sheathe', 1)
  }

  function land(chain = false) {
    jumping = false
    jumpVel = 0
    s.flight = false
    s.air = 0
    s.form = 'Sheathed'
    glide.setScalar(0)
    if (chain && !s.trans) {
      s.ground = 2
      s.chain = 1.25
    }
  }

  function chord() {
    playSlot('sfx_qing_guqin_chord_gliss', 1, 0.9)
  }

  function face() {
    dir.subVectors(target, pos).setY(0).normalize()
    if (dir.lengthSq() < 0.01) dir.set(0, 0, -1)
    right.set(dir.z, 0, -dir.x)
    hero.rotation.y = Math.atan2(dir.x, dir.z)
  }

  function addShadow() {
    s.shadows = Math.min(3, s.shadows + 1)
    s.erosion = Math.min(6, s.erosion + 1)
    playSlot('sfx_rin_sword_shadow_summon', 1 + s.shadows * 0.06, 0.78)
  }

  function manifest() {
    s.manifest = 14
    addShadow()
    palette()
    notice('Azure Tempest · Manifest')
  }

  function handoff(
    index: number,
    clip: Pose,
    p: number,
    rinCarry?: { manifestLeft: number; scars: number },
  ) {
    if (index === s.active || s.swap > 0 || action?.kind === 'liberation') return false
    const old = members[s.active]
    const full = old.concerto >= 100
    const nextHit = action?.meta.hitboxWindow[action.hitCursor]
    const next = action
      ? nextHit
        ? nextHit.start * action.duration - action.t
        : Infinity
      : ((clipInfo[clip].events.find((e) => e.name === 'hit' && e.t > p)?.t ?? Infinity) - p) *
        clipInfo[clip].duration
    if (next > 0 && next <= 0.4 && pos.distanceTo(target) < 4.5) {
      release = { left: next, index: s.active, drawn: !!action?.drawn }
    }

    if (s.active === 0 && rinCarry) {
      if (rinCarry.manifestLeft > 0) {
        s.manifest = Math.max(s.manifest, rinCarry.manifestLeft)
        if (s.shadows === 0) s.shadows = 1
      }
      if (rinCarry.scars > 0) {
        s.erosion = Math.max(s.erosion, Math.min(6, rinCarry.scars))
      }
    }

    const useOutro =
      s.active === 1 &&
      (!action ||
        action.kind === 'dodge' ||
        action.kind === 'jump' ||
        action.kind === 'landSoft' ||
        action.kind === 'preview' ||
        action.kind === 'victory')
    avatar.depart(
      s.active,
      s.active === 1 ? (useOutro ? 'Outro_Depart' : qClip) : clip,
      s.active === 1 ? (useOutro ? 0 : qPhase) : p,
      1,
    )
    playSlot('sfx_quick_swap_burst', [0.94, 1.06, 1][index] ?? 1, full ? 1.15 : 0.85)
    kit.particles.emit(pos, 2.45, 0.47, 370, false, undefined, theme.core)
    if (full) {
      old.concerto = 0
      s.aura = 14
      s.intro = 0.35
      chord()
    }
    setFlightWind(false, 0)
    land()
    s.alt = 0
    s.swap = 0.78
    s.active = index
    s.ground = s.chain = 0
    action = null
    previewLoop = null
    s.move = ''
    wasActing = true
    avatar.select(index)
    palette()
    face()
    pos.copy(target).addScaledVector(dir, -2.06).addScaledVector(right, index ? 0.91 : -0.91)
    if (pos.length() > 12) pos.setLength(12)
    face()
    resetGait(hero.rotation.y, 0)
    kit.wake(pos, dir)
    kit.shock(pos, full ? 5.7 : 2.5, 0.54)
    protect(0.47)
    // Kaede (2) plays her own entry (src/kaede.ts enter(), called by main.ts swap())
    if (index === 1) {
      if (full) {
        s.qi = 100
        launch()
      }
      start('entry', full ? 'Intro_Tonality_Shift' : 'Stringblade_1', 1, undefined, full ? undefined : 0.42)
    } else if (!index && full) {
      manifest()
      kit.vortex(pos, 1.4, 2, 0.42, azure.core)
    }
    notice(
      index === 2
        ? full
          ? 'Kaede · Crimson Descent'
          : 'Kaede · Entry'
        : full
          ? index
            ? 'Tonality Shift'
            : 'Azure Tempest · Sword Shadow'
          : index
            ? 'Qingxiao · Stringblade'
            : 'Rin · Entry',
    )
    return true
  }

  function start(
    kind: Attack,
    clip: QClipName,
    stage = 1,
    moveDir?: T.Vector3,
    overrideDur?: number,
  ) {
    const meta = avatar.meta[clip]
    const drawn = meta.stanceTag !== 'Sheathed' || kind === 'entry'
    const duration = overrideDur ?? meta.duration
    const travelDir = new V()
    if (moveDir && moveDir.lengthSq() > 0.001) {
      travelDir.copy(moveDir).setY(0).normalize()
      hero.rotation.y = Math.atan2(travelDir.x, travelDir.z)
    } else {
      face()
      travelDir.copy(dir)
    }
    action = {
      kind,
      clip,
      meta,
      stage,
      t: 0,
      duration,
      hitCursor: 0,
      vfxCursor: 0,
      drawn,
      serial: ++s.serial,
      dir: travelDir,
    }
    previewLoop = null
    wasActing = true
    s.move = kind
    s.clip = clip
    s.stanceTag = meta.stanceTag
    s.flightState = meta.swordFlightState
    s.form = drawn ? 'Drawn' : 'Sheathed'
    s.chain = duration + 1
    if (meta.swordFlightState === 'enter') launch()
    const stanceShift = drawn !== prevDrawn
    prevDrawn = drawn
    if (kind === 'liberation') libPluckStage = 0
    const quietStart =
      kind === 'preview' ||
      kind === 'dodge' ||
      kind === 'swordDodge' ||
      kind === 'takeoff' ||
      kind === 'flightLand' ||
      kind === 'glideStart' ||
      kind === 'glide' ||
      kind === 'glideStop' ||
      kind === 'jump' ||
      kind === 'landSoft' ||
      kind === 'hurt' ||
      kind === 'parry' ||
      kind === 'victory'
    if (!quietStart) {
      const isSkill = kind === 'judgement' || kind === 'ascend' || kind === 'entry' || kind === 'heavy' || kind === 'reckoning' || kind === 'liberation'
      // qxvfx: no strings at a move's start; a skill's guqin event draws them, the Liberation close-up its own.
      if (stanceShift || isSkill) {
        kit.wavePulse(center.copy(pos).setY(1.12 + s.alt), isSkill ? 4.6 : 3.1, 0.34, isSkill ? 0.009 : 0.0055)
      }
      if (!drawn) playSlot('sfx_qing_sheathe_draw', 1.05, 0.82)
      playSlot('sfx_qing_guqin_pluck_single', [1, 1.125, 1.5, 1.6875][(stage - 1) % 4] * (drawn ? 1.5 : 1), 0.8)
      playSlot('sfx_qing_aero_slash', drawn ? 1.15 : 0.88, 0.72)
    }
  }

  /** Play any of Qingxiao's 47 clips directly (used by Anim Inspector & QA audits). */
  function previewClip(clip: QClipName) {
    const meta = avatar.meta[clip]
    if (!meta) return false
    jumping = false
    jumpVel = 0
    if (meta.swordFlightState === 'active' || meta.swordFlightState === 'glide' || meta.swordFlightState === 'maintain') {
      s.flight = true
      s.qi = 100
      s.alt = 1.18
    } else if (clip === 'Fall_Loop') {
      s.flight = false
      s.alt = 1.05
    } else if (meta.swordFlightState === 'ground') {
      s.flight = false
      s.alt = 0
    } else if (meta.swordFlightState === 'exit') {
      s.flight = true
      s.qi = 100
      s.alt = clip === 'Sword_Flight_Land' ? 1.22 : 1.45
    } else {
      s.flight = false
      s.alt = 0
    }
    if (meta.loop) {
      action = null
      previewLoop = clip
      s.move = ''
      s.clip = clip
      s.stanceTag = meta.stanceTag
      s.flightState = meta.swordFlightState
      qClip = clip
      qPhase = 0
      qSerial = ++s.serial
      return true
    }
    start('preview', clip, 1)
    return true
  }

  const ready = () => (s.trans ? s.steps >= 4 : s.heart >= 100 && s.cadence >= 100)

  function input(
    k: Key | 'attack' | 'Space',
    counter: boolean,
    move: T.Vector3,
    perfect = false,
    locked = false,
  ) {
    const cd = members[1].cd
    const a = action
    if (a?.kind === 'liberation' || (a?.kind === 'reckoning' && a.hitCursor === 0)) return 'busy'
    if (k === 'Shift') {
      if (cd.Shift > 0) return 'busy'
      if (s.flight) {
        if (s.sta < 20) {
          notice('Need 20 STA')
          return 'no'
        }
        s.sta -= 20
        notice('Sword Glide')
        launch()
        face()
        glide.copy(move.lengthSq() ? move : dir).normalize().multiplyScalar(8.6)
        start('glideStart', 'Sword_Glide_Start', 1, move.lengthSq() ? move : undefined)
        cd.Shift = 0.58
        protect(0.42)
        kit.wake(pos, temp.copy(glide).normalize())
        kit.wavePulse(center.copy(pos).setY(0.95 + s.alt), 2.8, 0.28, 0.012)
        playSlot('sfx_dodge_whoosh', 1.16, 0.86)
        return 'ok'
      }
      if (jumping && s.alt > 0.12) {
        cd.Shift = 0.52
        takeoff()
        protect(0.36)
        return 'ok'
      }
      if (perfect) {
        notice('Sword Dodge')
        const dodgeDir = move.lengthSq() ? move : dir
        start('swordDodge', 'Sword_Dodge', 1, dodgeDir)
        cd.Shift = 0.52
        protect(0.42)
        kit.wake(pos, temp.copy(dodgeDir).normalize())
        playSlot('sfx_dodge_whoosh', 1.24, 0.92)
        return 'ok'
      }
      // Grounded Shift: directional 4-way evasion when locked-on, or nimble wind-step forward
      notice('Wind Step')
      let dodgeClip: QClipName = 'Dodge_Ground'
      let dodgeDir: T.Vector3 | undefined = move.lengthSq() ? move : dir
      if (locked && move.lengthSq() > 0.001) {
        face()
        camera.getWorldDirection(temp).setY(0)
        if (temp.lengthSq() < 1e-4) temp.copy(dir)
        else temp.normalize()
        const fwdDot = move.dot(temp)
        const leftDot = move.x * temp.z - move.z * temp.x
        if (Math.abs(leftDot) > Math.abs(fwdDot) && Math.abs(leftDot) > 0.45) {
          dodgeClip = leftDot > 0 ? 'Dodge_Left' : 'Dodge_Right'
          dodgeDir = undefined
        } else if (fwdDot < -0.45) {
          dodgeClip = 'Dodge_Back'
          dodgeDir = undefined
        }
      }
      start('dodge', dodgeClip, 1, dodgeDir)
      cd.Shift = 0.52
      protect(0.34)
      kit.wake(pos, temp.copy(move.lengthSq() ? move : dir).normalize())
      playSlot('sfx_dodge_whoosh', 1.06, 0.84)
      return 'ok'
    }
    const ascend = k === 'E' && a && ((a.kind === 'ground' && (a.stage === 2 || a.stage === 3)) || a.kind === 'counter')
    const cancelGate = a?.meta.cancel ?? 0.64
    if (
      a &&
      a.t < a.duration * cancelGate &&
      a.kind !== 'glideStop' &&
      a.kind !== 'landSoft' &&
      !ascend &&
      !(k === 'attack' && (counter || (jumping && s.alt > 0.12))) &&
      !(k === 'Space' && s.flight) &&
      !(k === 'E' && s.flight)
    ) {
      return 'busy'
    }
    if (k === 'R') {
      if (cd.R > 0 || s.energy < 125 || s.alt > 1.75) {
        notice(cd.R ? 'Billows cooling down' : 'Requires 125 Energy near ground')
        return 'no'
      }
      jumping = false
      jumpVel = 0
      s.energy -= 125
      cd.R = 25
      s.clarity = 18
      members[1].concerto = Math.min(100, members[1].concerto + 20)
      face()
      if (pos.distanceTo(target) < 3.1) {
        pos.copy(target).addScaledVector(dir, -3.1)
        if (pos.length() > 11.8) pos.setLength(11.8)
      }
      s.hits = 0
      start('liberation', 'Billows_Beneath_Heaven', 1)
      protect(2.55)
      chord()
      kit.particles.emit(pos, 7, 1.85, 2700, true)
      notice('Billows Beneath Heaven')
      return 'ok'
    }
    if (k === 'F') {
      if (!ready()) {
        notice(s.trans ? 'Complete four strikes' : 'Fill both Forte gauges')
        return 'no'
      }
      if (s.trans) {
        launch()
        start('reckoning', 'Heavens_Reckoning', 1)
        notice('Heaven’s Reckoning')
        return 'ok'
      }
      if (s.sta < 30) {
        notice('Need 30 STA')
        return 'no'
      }
      s.sta -= 30
      s.heart = s.cadence = s.steps = 0
      s.trans = true
      s.qi = 100
      launch()
      start('heavy', 'Heavy_Stringblade', 1)
      chord()
      notice('Ephemeral Transcendence')
      return 'ok'
    }
    if (k === 'Space' || (k === 'E' && s.flight)) {
      if (!s.flight) {
        if (k === 'Space' && !jumping) {
          jumping = true
          jumpVel = 6.2
          drawnIdleLeft = 2.6
          start('jump', 'Jump', 1, move.lengthSq() ? move : undefined)
          playSlot('sfx_dodge_whoosh', 1.28, 0.62)
          return 'ok'
        }
        return 'no'
      }
      if (k === 'Space') {
        if (s.sta < 30) {
          notice('Need 30 STA')
          return 'no'
        }
        s.sta -= 30
      }
      start('plunge', k === 'Space' ? 'Plunge' : 'MidAir_3', 3)
      return 'ok'
    }
    if (k === 'E') {
      if (ascend) {
        start('ascend', 'Severing_Note_Ascendant', 1)
        launch()
        notice('Severing Note · Ascendant')
      } else {
        if (cd.E > 0) return 'no'
        jumping = false
        jumpVel = 0
        cd.E = 20
        start('judgement', 'Severing_Note_Judgement', 1)
        s.ground = 3
        notice('Severing Note · Judgement')
      }
      return 'ok'
    }
    if (k !== 'attack') return 'no'
    if (counter) {
      if (s.trans) {
        launch()
        start('transCounter', 'Ephemeral_Dodge_Counter', 1)
        notice('Ephemeral · Counter')
      } else {
        land()
        start('counter', 'Dodge_Counter', 1)
        s.ground = 3
        notice('Stringblade · Counter')
      }
      return 'ok'
    }
    if (s.trans) {
      if (s.steps >= 4) return input('F', false, move)
      launch()
      const stage = s.steps + 1
      start('trans', ('Ephemeral_' + stage) as QClipName, stage)
    } else if (s.flight || (jumping && s.alt > 0.12)) {
      if (!s.flight) launch()
      const stage = ++s.air
      if (stage === 3) start('plunge', 'MidAir_3', 3)
      else start('air', ('MidAir_' + stage) as QClipName, stage)
    } else {
      const stage = s.ground + 1
      s.ground = stage % 4
      start('ground', ('Stringblade_' + stage) as QClipName, stage)
    }
    return 'ok'
  }

  function fireVfx(a: Move, ev: QVfxTrigger) {
    const p = ev.params ?? {}
    switch (ev.kind) {
      case 'guqin':
        // qxvfx: strings for skills only, over the target when it is in reach (the Liberation close-up draws its own).
        if (QX_STRING_CLIPS.has(a.clip)) {
          const onTarget = a.clip !== 'Victory_Sheathe' && pos.distanceTo(target) < 9
          center.copy(onTarget ? target : pos).setY(onTarget ? 1.24 : 1.18 + s.alt)
          guqin.play(center, camera, 4.4, a.drawn ? -0.22 : 0.20, 0.012)
          kit.wavePulse(center, 3.4, 0.36, 0.0075)
        }
        if (p.chord) chord()
        else playSlot('sfx_qing_guqin_pluck_single', Number(p.pitch ?? 1.25), 0.78)
        break
      case 'smear':
        // qxvfx step C: no crescent smear at the hilt; the blade's own trail (src/flysword.ts) draws the swing.
        break
      case 'slash':
        playSlot('sfx_qing_aero_slash', p.heavy ? 0.92 : 1.16, p.heavy ? 0.92 : 0.72)
        break
      case 'volley':
        if (a.kind !== 'preview') {
          swarm.volley(pos, target, Number(p.count ?? 3), Number(p.spread ?? 1.8), a.kind === 'trans' && a.stage === 4)
          playSlot('sfx_qing_flying_sword_volley', 1, 0.82)
        }
        break
      case 'rune': {
        // qxvfx: the floor formation only for Judgement, Reckoning and the Liberation, smaller and dimmer.
        if (!QX_RUNE_CLIPS.has(a.clip)) break
        const lib = a.clip === 'Billows_Beneath_Heaven'
        xianxia.spawnRune(target, Number(p.radius ?? 5.2) * QX_RUNE_SCALE, Number(p.life ?? 1.6), 1.15, lib ? 0.6 : 0.45)
        break
      }
      case 'rain':
        if (a.kind !== 'preview') {
          xianxia.fireConvergence(target, 0.66)
          swarm.rain(target, Math.max(12, Number(p.count ?? 12)))
          kit.wavePulse(center.copy(target).setY(1.4), 6.5, 0.45, 0.020)
          playSlot('sfx_qing_heavens_reckoning', 1.05, 0.78)
        }
        break
      case 'beam':
        if (a.kind !== 'preview') {
          xianxia.fireColossalBeam(pos, target)
          kit.wavePulse(center.copy(target).setY(1.35), 15.5, 0.62, 0.030)
          playSlot('sfx_qing_liberation_burst', 1, 1.04)
        }
        break
      case 'ripple':
        xianxia.spawnRipple(target, Number(p.life ?? 2.35), a.kind === 'liberation' ? 1.06 : 0.84)
        break
      case 'impact':
        if (a.kind !== 'preview') impact(Number(p.kind ?? 4))
        break
      case 'wake':
        kit.wake(pos, a.dir)
        break
      case 'vortex':
        kit.vortex(pos, Number(p.radius ?? 2.1), 5, 0.85, jade.core, 0.3) // vfx-r26: a teal swirl (was theme.core 0.4: white dashed rings; qxvfx: 0.9 before)
        break
      case 'launch':
        launch()
        if (a.kind === 'ascend') swarm.orbit(6)
        break
      case 'step':
        sound('step', 1, 0.45)
        break
      case 'land':
        sound('step', 0.77, 0.86)
        if (a.meta.swordFlightState === 'exit') {
          s.alt = 0
          land(a.kind !== 'preview' && a.kind !== 'flightLand')
        }
        break
      case 'skid':
        kit.wake(pos, a.dir)
        break
      case 'sheathe':
        playSlot('sfx_qing_sheathe_draw', 0.92, 0.76)
        break
    }
  }

  function strike(a: Move, i: number, hb: QHitboxWindow) {
    if (a.kind === 'preview') {
      if (hb.arc) {
        hero.updateMatrixWorld()
        center.fromArray(hb.arc.c).applyMatrix4(hero.matrixWorld)
        normal.fromArray(hb.arc.n).transformDirection(hero.matrixWorld)
        arcAxis.fromArray(hb.arc.a).transformDirection(hero.matrixWorld)
        qxCut(vfx, camera, center, normal, arcAxis, hb.arc.sweep, 0, 4.6, 0.075) // qxvfx step C
      }
      return
    }
    const r = a.kind === 'liberation'
    const final = !!hb.final && r
    const finish = a.kind === 'reckoning'
    const slam = finish || final || a.kind === 'plunge'
    const near = pos.distanceTo(target) < (r ? 24 : a.drawn ? 4.8 : 6.3)
    center.copy(near ? target : pos).setY(1.24)
    if (r && !final) s.hits++
    // qxvfx: hits re-pluck the strings in the Liberation only, narrower and with a small sound-wave ring.
    if (r && (final || i % 2 === 0)) guqin.play(center, camera, 7.5, (i + a.stage) * 1.91, 0, 0.45)

    if (hb.shape === 'pierce' && !r) {
      swarm.pierce(pos, near ? target : temp.copy(pos).addScaledVector(a.dir, 3.6), s.alt)
    } else if (hb.arc && !r) {
      // qxvfx step C: a long thin cut through the hit along the swing, not a wide crescent.
      hero.updateMatrixWorld()
      const arcPos = near ? center : temp.fromArray(hb.arc.c).applyMatrix4(hero.matrixWorld)
      normal.fromArray(hb.arc.n).transformDirection(hero.matrixWorld)
      arcAxis.fromArray(hb.arc.a).transformDirection(hero.matrixWorld)
      qxCut(vfx, camera, arcPos, normal, arcAxis, hb.arc.sweep, 0, slam ? 7 : 4.6, slam ? 0.11 : 0.075)
    } else if (!r) {
      qxCut(vfx, camera, center, null, null, 0, (i + a.stage) * 2.38, slam ? 7 : 4.6, slam ? 0.11 : 0.075)
    }
    swarm.struck(a.kind, a.stage, near ? target : null, pos, s.alt)
    if (a.kind === 'judgement' && near) xianxia.spawnPierce(center, 0.8) // vfx-r2: a small star where Judgement lands

    if (r) {
      const angle = (i + a.stage) * 2.38
      temp.set(Math.cos(angle), Math.sin(angle), 0.17).applyQuaternion(camera.quaternion)
      const isGoldCut = !final && i % 3 === 1
      vfx.cut(
        center,
        temp,
        final ? 20 : 13.5, // vfx-r8: the last cut thinner, shorter and cyan
        final ? 0.5 : 0.14,
        final ? 0.8 : 0.36,
        final ? jade.edge : isGoldCut ? '#ffd478' : jade.edge,
        final ? 0.48 : 0.34,
        final ? 0.30 : 0.24,
      )
      if (!final) {
        swarm.streak(target, i)
      }
      playSlot('sfx_qing_guqin_pluck_single', [1, 1.125, 1.33, 1.5, 1.875][i % 5] * (i < 5 ? 1 : 2), 0.66)
      if (!final && i % 2 === 0) playSlot('sfx_qing_aero_slash', 1.24, 0.52)
    } else if (a.kind === 'trans' || a.kind === 'transCounter' || a.kind === 'judgement' || a.kind === 'ascend' || a.kind === 'heavy') {
      // Snapping luminous cyan-gold guqin-string cut thread across the boss
      const cutAng = (i + a.stage) * 1.84 + (a.drawn ? 0.35 : -0.42)
      temp.set(Math.cos(cutAng), Math.sin(cutAng), 0.12).applyQuaternion(camera.quaternion)
      vfx.cut(
        center,
        temp,
        a.kind === 'judgement' ? 6.5 : 4.2, // vfx-r16: a thinner, shorter thread
        0.05,
        0.22,
        a.kind === 'trans' && a.stage === 4 ? '#ffd478' : jade.edge,
        0.22,
        0.18,
      )
    }
    // vfx-r8: the Liberation's last hit smaller and in cyan (video under 1% near-white); the block below
    // keeps Heaven's Reckoning and plunges as they were.
    if (final) {
      // vfx-r14: one ring fewer and the others smaller; overlapping rings saturated to white.
      kit.slam(target, 3.6, jade.edge)
      kit.dome(target, 5.6, 0.72, jade.edge)
      kit.shock(target, 7.0, 0.6, '#ffd478', 0.07)
      kit.wavePulse(target, 9.0, 0.56, 0.018)
      chord()
      playSlot('sfx_qing_liberation_burst', 0.96, 1.0)
      kit.bolts(center, 8, 9)
      kit.particles.emit(center, 8.4, 1.12, 2048)
    }
    if (slam && !final) {
      // qxvfx: the Liberation's last hit at about two thirds of its old size (Reckoning unchanged).
      kit.slam(target, finish ? 6.2 : final ? 6.4 : 3.6)
      kit.dome(target, finish ? 6.4 : final ? 8.4 : 5.4, finish ? 0.66 : 0.72)
      kit.shock(target, finish ? 7.2 : final ? 8.0 : 3.8, 0.62)
      if (finish || final) {
        kit.shock(target, final ? 11.0 : 10.6, final ? 0.86 : 0.72, '#ffd478', 0.07)
        kit.wavePulse(target, final ? 11.0 : 9.8, 0.56, final ? 0.018 : 0.024)
      }
      if (a.kind === 'plunge') land(true)
      if (final) {
        chord()
        playSlot('sfx_qing_liberation_burst', 0.96, 1.0)
        kit.bolts(center, 10, 11)
        kit.particles.emit(center, 10.2, 1.12, 3072)
      } else if (finish) {
        chord()
        playSlot('sfx_qing_heavens_reckoning', 1, 1.0)
        kit.bolts(center, 8, 9.5)
        kit.particles.emit(center, 9.2, 1.05, 3072)
        s.trans = false
        s.steps = 0
        launch()
      }
    }
    if (!near) return
    if (a.kind === 'trans') s.steps = Math.max(s.steps, a.stage)
    if (!s.trans && !finish && !r && a.kind !== 'entry') {
      const rateMul = s.clarity > 0 ? 2 : 1
      const totalHits = Math.max(1, a.meta.hitboxWindow.length)
      if (a.drawn) {
        const gain = a.kind === 'counter' ? 12 : Math.round(25 / totalHits)
        s.cadence = Math.min(100, s.cadence + gain * rateMul)
      } else {
        const gain = a.kind === 'judgement' ? 45 : Math.round(29 / totalHits)
        s.heart = Math.min(100, s.heart + gain * rateMul)
      }
    }
    const weight = final
      ? 11000
      : r
        ? 565
        : finish
          ? 9800
          : a.kind === 'judgement'
            ? 3100
            : a.kind === 'entry' && s.intro > 0
              ? 4600
              : a.kind === 'heavy'
                ? 1080
                : a.kind === 'trans'
                  ? 2270
                  : a.kind.includes('ounter')
                    ? 870
                    : slam
                      ? 2730
                      : Math.round(1280 / Math.max(1, a.meta.hitboxWindow.length))
    const clarityMul = s.clarity > 0 ? 1.18 : 1
    deal(
      weight * (a.meta.power ?? 1) * (s.trans ? 1.36 : 1) * clarityMul,
      final || finish ? 38 : a.kind === 'entry' && s.intro > 0 ? 48 : r ? 2 : 9,
      slam || !!hb.heavy,
      hb.hitstopMs / 1000,
    )
  }

  function reward() {
    if (refrain) return
    const m = members[s.active]
    if (action?.kind !== 'liberation') {
      m.concerto = Math.min(100, m.concerto + 14)
      if (s.active === 1) s.energy = Math.min(125, s.energy + 17)
    }
    if (s.active === 0 && s.manifest > 0) addShadow()
  }

  function tick(dt: number, real: number, move: T.Vector3, busy: boolean, sprint = false, walk = false) {
    time += dt
    for (const [i, m] of members.entries()) {
      if (i === s.active) continue
      const bench = m.cd
      for (const k in bench) bench[k as Key] = Math.max(0, bench[k as Key] - dt)
    }
    s.swap = Math.max(0, s.swap - real)
    s.intro = Math.max(0, s.intro - real)
    s.aura = Math.max(0, s.aura - dt)
    s.clarity = Math.max(0, s.clarity - dt)
    if (s.manifest > 0 && s.active === 0) {
      s.manifest = Math.max(0, s.manifest - dt)
      if (!s.manifest) palette()
    }
    if (busy) {
      release = null
      if (action) {
        action = null
        s.move = ''
      }
      land()
      s.alt = 0
      qSmearing = false
      return
    }
    if (release && (release.left -= real) <= 0) {
      const { index, drawn } = release
      release = null
      vfx.cut(center.copy(target).setY(1.27), temp.set(0.77, 0.45, -0.3), 3.5, 0.14, 0.27, index === 1 ? jade.core : index === 2 ? '#ff3d5a' : azure.core)
      refrain = 1
      deal(920, 6, false, 0.022)
      refrain = 0
      if (index === 1 && !s.trans) {
        if (drawn) s.cadence = Math.min(100, s.cadence + 25)
        else s.heart = Math.min(100, s.heart + 29)
      }
      if (!index && s.manifest) addShadow()
    }
    if (s.shadows && (shadowTimer -= dt) <= 0) {
      shadowTimer = 1.45
      refrain = 1
      s.shadows--
      vfx.cut(center.copy(target).setY(1.28), temp.set(0.6, 1, 0.2), 5, 0.13, 0.36, azure.core)
      deal(540 + s.erosion * 106, 3, false, 0.01)
      refrain = 0
    }
    if (s.active !== 1) {
      qSmearing = false
      return
    }
    s.chain = Math.max(0, s.chain - dt)
    if (!s.chain) {
      s.ground = 0
      s.air = 0
    }
    const a = action
    if (s.flight) {
      s.qi = Math.max(0, s.qi - dt * (s.trans ? 6 : 10))
      if (!s.qi && !a) {
        start('flightLand', 'Sword_Flight_Land', 1)
      }
    } else {
      s.qi = Math.min(100, s.qi + dt * 18)
    }
    if (!a || (a.kind !== 'glide' && a.kind !== 'glideStart')) s.sta = Math.min(100, s.sta + dt * 9)

    // Altitude envelope: either grounded ballistic jump arc OR Sword Flight metadata envelope
    if (jumping) {
      s.alt += jumpVel * dt
      jumpVel -= 18.0 * dt
      if (move.lengthSq() > 0.001) pos.addScaledVector(move, 3.6 * dt)
      if (s.alt <= 0 && jumpVel <= 0) {
        s.alt = 0
        jumping = false
        jumpVel = 0
        if (!action || action.kind === 'jump') {
          start('landSoft', 'Land_Soft', 1)
        }
      }
    } else if (previewLoop !== 'Fall_Loop') {
      const aNow = action
      const descend = !!aNow && (aNow.meta.swordFlightState === 'exit' || aNow.kind === 'reckoning')
      const firstHitT = aNow?.meta.hitboxWindow[0]?.start ?? (aNow?.kind === 'flightLand' ? 0.48 : 0.5)
      const aNorm = aNow ? Math.min(1, aNow.t / aNow.duration) : 0
      const dest = s.flight
        ? descend
          ? (aNow?.kind === 'flightLand' ? 1.22 : 1.48) * (1 - smooth(aNorm, 0, Math.max(0.12, firstHitT)))
          : 1.17 + 0.088 * Math.sin(3 * time)
        : 0
      s.alt += (dest - s.alt) * (1 - Math.exp(-dt * (descend ? 26 : 13)))
    }

    const cur = action
    if (!cur) {
      qSmearing = false
      if (move.lengthSq() > 0.001) previewLoop = null
      if (previewLoop || jumping) {
        lateralBank = 0
        return
      }
      if (s.flight) {
        glide.lerp(temp.copy(move).multiplyScalar(5.7), 1 - Math.exp(-dt * 7))
        pos.addScaledVector(glide, dt)
        face()
        lateralBank = glide.dot(right)
        wasActing = true
      } else {
        lateralBank = 0
        updateGait(dt, move, sprint, walk)
      }
      return
    }

    cur.t += dt
    const p = Math.min(1, cur.t / cur.duration)
    qSmearing = cur.meta.smearWindow.some(([s0, s1]) => p >= s0 && p <= s1)

    if (cur.kind === 'glideStart') {
      pos.addScaledVector(glide, 0.78 * dt)
      lateralBank = glide.dot(right)
    } else if (cur.kind === 'glide') {
      pos.addScaledVector(glide, dt)
      lateralBank = glide.dot(right)
    } else if (cur.kind === 'glideStop') {
      pos.addScaledVector(glide, (1 - p) * 0.62 * dt)
      lateralBank = glide.dot(right) * (1 - p)
    } else if (cur.kind === 'dodge' || cur.kind === 'swordDodge') {
      avatar.lungeVel(cur.clip, p, lunge)
      if (cur.clip === 'Dodge_Back' || cur.clip === 'Dodge_Left' || cur.clip === 'Dodge_Right') {
        face()
        if (Math.abs(lunge.x) > 0.01) pos.addScaledVector(dir, lunge.x * dt)
        if (Math.abs(lunge.y) > 0.01) pos.addScaledVector(right, lunge.y * dt)
      } else {
        pos.addScaledVector(cur.dir, lunge.x * dt)
      }
      lateralBank = 0
    } else if (
      cur.kind === 'hurt' ||
      cur.kind === 'parry' ||
      cur.kind === 'takeoff' ||
      cur.kind === 'flightLand' ||
      cur.kind === 'jump' ||
      cur.kind === 'landSoft' ||
      cur.kind === 'victory'
    ) {
      avatar.lungeVel(cur.clip, p, lunge)
      if (Math.abs(lunge.x) > 0.01) pos.addScaledVector(cur.dir, lunge.x * dt)
      if (Math.abs(lunge.y) > 0.01) pos.addScaledVector(right, lunge.y * dt)
      lateralBank = 0
    } else if (cur.kind !== 'liberation' && cur.kind !== 'preview') {
      face()
      avatar.lungeVel(cur.clip, p, lunge)
      const gap = pos.distanceTo(target) - (cur.kind === 'judgement' || cur.kind === 'entry' || !avatar.fly.on ? 1.56 : Q_STANDOFF)
      if (gap > 0) {
        const bakedFwd = Math.max(0, lunge.x)
        const assist = cur.kind === 'judgement' ? 24 : 9.5
        const stepDist = Math.min(gap, Math.max(bakedFwd, assist) * dt)
        pos.addScaledVector(dir, stepDist)
      }
      if (Math.abs(lunge.y) > 0.01) pos.addScaledVector(right, lunge.y * dt)
      lateralBank = 0
    } else {
      lateralBank = 0
    }

    while (cur.vfxCursor < cur.meta.vfxTrigger.length && p >= cur.meta.vfxTrigger[cur.vfxCursor].t) {
      fireVfx(cur, cur.meta.vfxTrigger[cur.vfxCursor++])
    }
    while (cur.hitCursor < cur.meta.hitboxWindow.length && p >= cur.meta.hitboxWindow[cur.hitCursor].start) {
      const idx = cur.hitCursor++
      strike(cur, idx, cur.meta.hitboxWindow[idx])
    }

    if (cur.t >= cur.duration) {
      if (cur.kind === 'glideStart' && s.flight) {
        start('glide', 'Sword_Glide_Loop', 1, cur.dir, 0.34)
        return
      }
      if (cur.kind === 'glide' && s.flight) {
        start('glideStop', 'Sword_Glide_Stop', 1, cur.dir)
        return
      }
      const wasExit = cur.meta.swordFlightState === 'exit'
      const wasSheathed = cur.meta.stanceTag === 'Sheathed' || cur.kind === 'victory' || cur.kind === 'flightLand'
      const endedKind = cur.kind
      action = null
      s.move = ''
      qSmearing = false
      if (wasExit) {
        s.alt = 0
        carrySpeed = endedKind === 'flightLand' ? 0 : 2.8
        if (s.flight) land(endedKind !== 'preview' && endedKind !== 'flightLand')
      }
      if (!s.flight && endedKind !== 'preview') {
        drawnIdleLeft = wasSheathed ? 0 : 2.6
      }
      gaitClip = idleClipNow()
      s.form = s.flight ? 'Drawn' : drawnIdleLeft > 0 ? 'Drawn' : 'Sheathed'
      s.stanceTag = s.trans ? 'Transcendence' : s.form
      s.flightState = s.flight ? 'active' : 'ground'
      s.clip = jumping ? 'Fall_Loop' : s.flight ? 'Sword_Flight_Loop' : gaitClip
    }
  }

  function sample(base: Pose, p: number, serial: number) {
    return { pose: base, p, serial }
  }

  function visual(dt: number, real: number) {
    const a = action
    let moveSpeed = 0
    if (s.active === 1) {
      if (a) {
        qClip = a.clip
        qPhase = Math.min(1, a.t / a.duration)
        qSerial = a.serial
      } else if (previewLoop) {
        qClip = previewLoop
        qPhase = 0
        moveSpeed =
          previewLoop === 'Sprint_Loop'
            ? Q_SPRINT
            : previewLoop === 'Run_Loop'
              ? Q_RUN
              : previewLoop === 'Walk'
                ? Q_WALK
                : 0
        s.clip = qClip
        s.stanceTag = avatar.meta[qClip].stanceTag
        s.flightState = avatar.meta[qClip].swordFlightState
      } else if (jumping) {
        qClip = 'Fall_Loop'
        qPhase = 0
        s.clip = qClip
        s.stanceTag = 'Drawn'
        s.flightState = 'ground'
      } else if (s.flight) {
        qClip = 'Sword_Flight_Loop'
        qPhase = 0
        s.clip = qClip
        s.flightState = 'active'
      } else {
        qClip = gaitClip
        qPhase = gaitP
        qSerial = gaitSerial
        moveSpeed = gaitSpeed.x
        s.clip = qClip
        s.stanceTag = avatar.meta[qClip].stanceTag
        s.flightState = 'ground'
      }
    }
    const during =
      !!a &&
      (a.clip === 'Victory_Sheathe'
        ? a.t < a.duration * 0.69
        : a.clip === 'Outro_Depart'
          ? a.t < a.duration * 0.55
          : a.drawn || (a.t > 0.072 && a.t < a.duration * 0.73))
    const drawnNow =
      during ||
      s.flight ||
      jumping ||
      (!a && qClip !== 'Idle_Graceful' && qClip !== 'Run_Stop' && qClip !== 'Walk')
    avatar.fly.aim(a && a.kind !== 'preview' ? target : null)
    avatar.update(
      dt,
      s.active === 1,
      s.alt,
      drawnNow,
      s.flight,
      s.trans || s.aura > 0 || s.clarity > 0,
      real,
      a?.drawn === false || a?.kind === 'liberation',
      qClip,
      qPhase,
      qSerial,
      moveSpeed,
      lateralBank,
    )
    xianxia.update(
      dt,
      s.active === 1,
      pos,
      hero.quaternion,
      s.alt,
      s.trans,
      s.steps,
      s.flight,
      a?.kind === 'liberation',
      camera,
    )
    swarm.update(dt, s.active === 1, pos, hero.quaternion, s.alt, s.trans, s.flight,
      s.flight && (qClip === 'Sword_Glide_Start' || qClip === 'Sword_Glide_Loop'), a?.kind === 'liberation')
    guqin.update(dt)
    // vfx-r22: the speed lines follow her dashes: Judgement, Sword_Dodge and the flight glide.
    {
      const dashing =
        s.active === 1 &&
        (qClip === 'Severing_Note_Judgement' || qClip === 'Sword_Dodge' || qClip === 'Sword_Glide_Start' || qClip === 'Sword_Glide_Loop')
      const u = dashLinesMat.uniforms
      u.k.value += ((dashing ? 1 : 0) - u.k.value) * Math.min(1, dt * 10)
      u.t.value += dt
      u.aspect.value = innerWidth / Math.max(1, innerHeight)
      dashLines.visible = u.k.value > 0.01
    }
    const flightGlide =
      s.active === 1 && s.flight
        ? qClip === 'Sword_Glide_Loop'
          ? 1
          : qClip === 'Sword_Glide_Start'
            ? 0.82
            : qClip === 'Sword_Glide_Stop'
              ? 0.35
              : clamp(glide.length() / 6.5, 0.12, 0.58)
        : 0
    setFlightWind(s.active === 1 && s.flight && !previewLoop, flightGlide)
    halo.visible = s.aura > 0 || s.clarity > 0
    halo.position.copy(pos).setY(0.23 + s.alt)
    halo.rotation.set(1.39, 0.12 * Math.sin(time * 4), time)
    shades.forEach((m, i) => {
      m.visible = i < s.shadows
      m.position
        .copy(target)
        .add(
          temp.set(
            Math.sin(time * 2 + i * 2.09) * 1.34,
            1.72 + 0.18 * Math.sin(i + time * 3),
            Math.cos(time * 2 + i * 2.09) * 1.34,
          ),
        )
      m.rotation.set(0.43, time * 2 + i * 2.09, -0.38)
    })
  }

  function lens() {
    const a = action
    billows.value = 0
    if (s.intro > 0) camera.rotateZ(0.136 * Math.sin((Math.PI * s.intro) / 0.35))
    if (a?.kind !== 'liberation') return
    const t = a.t
    const amount = smooth(t, 0, 0.16) * (1 - smooth(t, 0.66, 1.02))
    billows.value = smooth(t, 0, 0.28) * (1 - smooth(t, 1.88, 2.50))
    avatar.head.getWorldPosition(look)
    eye.copy(pos).add(temp.set(0.24, 0, 0.84).applyQuaternion(hero.quaternion)).setY(look.y - 0.04)
    camera.position.lerp(eye, amount)
    const quat = camera.quaternion.clone()
    camera.lookAt(look.addScaledVector(dir, 0.02).add(temp.set(0, -0.06, 0)))
    camera.quaternion.slerp(quat, 1 - amount)
    camera.rotateZ(amount * -0.05)
    if (t > 0.10 && t < 0.80) {
      const pluckBeat = t > 0.60 ? 3 : t > 0.36 ? 2 : 1
      temp.copy(look).addScaledVector(dir, 0.28).add(center.set(0, -0.14, 0))
      if (pluckBeat !== libPluckStage) {
        libPluckStage = pluckBeat
        guqin.play(temp, camera, 3.2, 0.16 - t * 0.26, 0.024, 0) // qxvfx: strings only, no ring over the lens
      } else {
        guqin.track(temp, camera, 3.2, 0.16 - t * 0.26)
      }
    }
    camera.updateMatrixWorld()
  }

  function warm(on: boolean) {
    avatar.warm(on)
    xianxia.warm(on)
    swarm.warm(on)
    guqin.warm(on)
    billows.value = on ? 1 : 0
    halo.visible = on
    shades.forEach((m) => (m.visible = on))
  }

  return {
    s,
    members,
    reset,
    handoff,
    settle,
    manifest,
    launch,
    takeoff,
    hurt,
    parry,
    victory,
    land,
    ready,
    input,
    previewClip,
    snap: avatar.snap,
    /** studio-4: the action playing now (the studio scrubs its clock). */
    get action() { return action },
    sample,
    tick,
    visual,
    lens,
    reward,
    warm,
    auditPose: avatar.auditPose,
    meta: avatar.meta,
    get smearing() {
      return qSmearing
    },
    // vfx-r27: how hard Xiao is dashing, 0..1 (round 22's speed lines); main.ts may widen the lens with it.
    get dash() {
      return dashLinesMat.uniforms.k.value as number
    },
    get speed() {
      return gaitSpeed.x
    },
    get ultimate() {
      return action?.kind === 'liberation'
    },
    get timeFreeze() {
      return action?.kind === 'liberation' && action.t < 0.86
    },
    get acting() {
      return !!action
    },
    get multiplier() {
      return (s.aura > 0 ? 1.22 : 1) * (s.active === 1 || s.manifest ? 1 + 0.035 * s.erosion : 1)
    },
    get ascendant() {
      return !!action && (action.kind === 'counter' || (action.kind === 'ground' && [2, 3].includes(action.stage)))
    },
  }
}
