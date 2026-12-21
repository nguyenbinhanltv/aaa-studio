import * as T from 'three'
import type { QClipMeta, QClipName } from '../vfx/stringblade'

// Values are sampled in clip space. Only reactions use confirmed contacts.
// The mixer supplies loop phase, the combat clock supplies one-shot phase.
const smooth = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b)
const pulse = (t: number, a: number, b: number, c: number) => smooth(t, a, b) * (1 - smooth(t, b, c))
const sat = (x: number) => T.MathUtils.clamp(x, 0, 1)

export function sampleActing(name: QClipName, meta: QClipMeta, p: number, landed: number) {
  const t = p * meta.duration,
    hits = meta.hitboxWindow
  const end = hits.at(-1)?.start ?? 0.5
  const envelope = meta.loop ? 1 : smooth(p, 0, 0.12) * (1 - smooth(p, 0.72, 1))
  const breath = Math.sin(p * Math.PI * 2)
  const step = Math.sin(p * Math.PI * 4)
  let focus = 0.1,
    brow = 0,
    anger = 0,
    pain = 0,
    call = 0,
    smile = 0,
    smirk = 0,
    calm = 0,
    up = 0,
    wide = 0,
    lip = 0
  let nod = 0,
    lean = 0,
    roll = 0,
    open = 0,
    wind = 0,
    turn = 0,
    seal = 0,
    look = 1
  let accent = 0,
    recoil = 0,
    cast = 0
  for (let i = 0; i < hits.length; i++) {
    const age = t - hits[i].start * meta.duration
    accent = Math.max(accent, pulse(age, -0.17, -0.03, 0.14))
    cast = Math.max(cast, pulse(age, -0.135, 0.012, 0.22))
    if (landed & (1 << i)) recoil = Math.max(recoil, pulse(age, 0, 0.052, 0.21))
  }
  if (hits.length) {
    focus = 0.22 + 0.35 * envelope + 0.18 * accent
    brow = 0.24 * envelope + 0.17 * accent
    seal = smooth(t, 0, 0.095) * (1 - smooth(p, 0.73, 1))
    lean = 0.025 * accent - 0.021 * recoil
    look = 0.47
    wind = 0.38 * envelope
  }
  switch (name) {
    case 'Billows_Beneath_Heaven': {
      const lock = pulse(t, 0.19, 0.47, 0.73)
      const command = pulse(t, 0.514, 0.647, 0.802)
      const drop = pulse(t, 1.86, end * meta.duration, 2.38)
      const exhale = pulse(t, 2.22, 2.45, 2.81)
      focus = 0.18 + 0.48 * envelope + 0.16 * lock - 0.21 * command
      brow = 0.09 + 0.37 * lock + 0.45 * command + 0.52 * drop
      call = 0.53 * command + 0.24 * drop
      lip = 0.09 * pulse(t, 0.06, 0.18, 0.29) + 0.14 * exhale
      calm = 0.24 * (1 - envelope) + 0.21 * exhale
      anger = 0.17 * drop
      nod = 0.044 * lock - 0.055 * command + 0.047 * drop
      lean = -0.022 * lock + 0.044 * command + 0.033 * drop
      wind = 0.25 * envelope + 0.33 * command + 0.37 * drop
      look = 0.14 * (1 - lock)
      seal *= 0.84 + 0.16 * command
      break
    }
    case 'Idle_Graceful':
    case 'Idle_Drawn': {
      const ready = name === 'Idle_Drawn'
      calm = ready ? 0.12 : 0.32 + 0.04 * breath
      focus = ready ? 0.33 : 0.055
      lean = 0.009 * breath
      nod = -0.006 * breath
      break
    }
    case 'Walk':
    case 'Run_Loop':
    case 'Sprint_Loop': {
      const intensity = name === 'Walk' ? 0.28 : name === 'Run_Loop' ? 0.68 : 1
      focus = 0.14 + 0.38 * intensity
      brow = 0.14 * intensity
      lean = intensity * (0.028 + 0.009 * step)
      roll = 0.016 * breath * intensity
      nod = -0.55 * lean
      open = 0.038 * intensity
      wind = 0.78 * intensity
      break
    }
    case 'Run_Start':
    case 'Run_Stop':
    case 'Turn_Pivot_180':
      focus = 0.21 + 0.26 * envelope
      lean = (name === 'Run_Stop' ? -0.048 : 0.036) * envelope
      turn = name === 'Turn_Pivot_180' ? 0.09 * pulse(p, 0, 0.25, 0.73) : 0
      look = name === 'Turn_Pivot_180' ? 1 - 0.88 * envelope : 0.73
      open = 0.037 * envelope
      wind = 0.52 * envelope
      break
    case 'Jump':
    case 'Fall_Loop':
    case 'Land_Soft':
      nod = (name === 'Jump' ? -0.059 : 0.051) * envelope
      lean = name === 'Land_Soft' ? 0.074 * pulse(p, 0, 0.24, 0.9) : 0
      up = 0.16 * envelope
      focus = 0.31
      wind = 0.38 * envelope
      break
    case 'Sword_Flight_Takeoff':
    case 'Sword_Flight_Loop':
    case 'Sword_Flight_Land':
    case 'Sword_Glide_Start':
    case 'Sword_Glide_Loop':
    case 'Sword_Glide_Stop':
    case 'Sword_Dodge': {
      const glide = name.startsWith('Sword_Glide') || name === 'Sword_Dodge'
      const land = name.endsWith('Land') || name.endsWith('Stop')
      focus = 0.24 + (glide ? 0.34 : 0.1) * envelope
      calm = glide ? 0 : 0.21 * envelope
      brow = glide ? 0.23 * envelope : 0
      wind = (glide ? 0.94 : 0.43) * envelope
      nod = (land ? 0.049 : -0.031) * envelope
      lean = (land ? -0.03 : glide ? 0.052 : 0.012 * breath) * envelope
      open = 0.04 * envelope
      break
    }
    case 'Dodge_Back':
    case 'Dodge_Ground':
    case 'Dodge_Left':
    case 'Dodge_Right':
      focus = 0.24 + 0.41 * envelope
      up = 0.18 * pulse(p, 0, 0.18, 0.46)
      turn = (name === 'Dodge_Left' ? -1 : name === 'Dodge_Right' ? 1 : 0) * 0.072 * envelope
      roll = -turn * 0.46
      wind = 0.61 * envelope
      break
    case 'Hit_React':
    case 'Air_Hit_React':
      wide = 0.36 * pulse(p, 0, 0.078, 0.19)
      pain = 0.81 * pulse(p, 0.055, 0.194, 0.73)
      brow = 0.26 * pain
      nod = -0.067 * pain
      lean = -0.065 * pain
      look = 1 - pain
      wind = 0.54 * envelope
      break
    case 'Parry_Deflect':
    case 'Dodge_Counter':
    case 'Ephemeral_Dodge_Counter':
      focus = 0.28 + 0.42 * envelope
      brow = 0.46 * pulse(p, 0, 0.26, 0.64)
      smirk = 0.24 * pulse(p, 0.34, 0.6, 0.91)
      nod = 0.033 * envelope
      break
    case 'Stringblade_1':
    case 'Stringblade_2':
    case 'Stringblade_3':
    case 'Stringblade_4':
    case 'Ephemeral_1':
    case 'Ephemeral_2':
    case 'Ephemeral_3':
    case 'Ephemeral_4': {
      const level = Number(name.at(-1)),
        enhanced = name.startsWith('Ephemeral')
      turn = (level % 2 ? 1 : -1) * (0.021 + 0.007 * level) * accent
      brow += 0.043 * level * envelope
      anger = (enhanced ? 0.18 : 0.11) * accent
      if (level === 4)
        call = 0.28 * pulse(t, end * meta.duration - 0.11, end * meta.duration, end * meta.duration + 0.19)
      else if (enhanced) smirk = 0.1 * envelope
      break
    }
    case 'Heavy_Stringblade':
    case 'Heavens_Reckoning':
      call =
        (name === 'Heavens_Reckoning' ? 0.59 : 0.31) *
        pulse(t, end * meta.duration - 0.14, end * meta.duration, end * meta.duration + 0.21)
      anger = 0.21 * envelope
      open = 0.055 * envelope
      lean += 0.039 * cast
      break
    case 'Severing_Note_Judgement':
    case 'Severing_Note_Ascendant':
      anger = 0.24 * accent
      nod = (name.endsWith('Ascendant') ? -0.058 : 0.042) * accent
      call = 0.32 * cast
      break
    case 'MidAir_1':
    case 'MidAir_2':
    case 'MidAir_3':
    case 'Plunge':
      nod = 0.057 * envelope
      open = 0.049 * envelope
      wind = 0.65 * envelope
      if (name === 'Plunge' || name === 'MidAir_3') call = 0.35 * cast
      break
    case 'Intro_Tonality_Shift':
      up = 0.17 * envelope
      call = 0.31 * cast
      break
    case 'Outro_Depart':
    case 'Victory_Sheathe':
      calm = 0.36 * envelope
      smile = (name === 'Victory_Sheathe' ? 0.45 : 0.23) * pulse(p, 0.12, 0.57, 1)
      nod = 0.046 * pulse(p, 0.34, 0.61, 0.94)
      look = 1 - 0.86 * envelope
      break
    default: {
      const exhaustive: never = name
      void exhaustive
    }
  }
  // Suppress overlapping shapes instead of clipping individual vertices.
  return {
    Focus: sat(focus * (1 - pain)),
    BrowTense: sat(brow * (1 - 0.48 * anger)),
    Anger: anger,
    Pain: pain,
    Call: call,
    Smile: smile,
    Smirk: smirk,
    Calm: calm,
    BrowUp: up,
    Surprise: wide,
    LipCorners: lip,
    look,
    nod,
    turn,
    lean,
    roll,
    open,
    wind,
    seal,
    recoil,
  }
}
export type Acting = ReturnType<typeof sampleActing>
