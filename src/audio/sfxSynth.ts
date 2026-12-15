// Every combat sound effect, synthesized from code. No audio files.
//
// Each sound is layered the way a recorded one is cut together: a transient
// (the first few milliseconds), a body (resonance of the thing that was hit or
// swung), a tail, and sub weight where it should be felt. Metal, glass and stone
// are modal resonator banks; air is filtered noise that follows the motion of
// the blade; the guqin is a plucked-string loop through a wooden soundboard.
//
// Pure functions of (slot, variant): see dsp.ts for where this runs.
import {
  COMBAT_AUDIO_SLOTS,
  type BgmSlot,
  type SfxSlot,
} from './combatAudioSlots'
import {
  SR,
  TAU,
  ar,
  at,
  band,
  bell,
  chord,
  clamp,
  crackle,
  dec,
  glide,
  grainModes,
  highNoise,
  hold,
  kr,
  lowNoise,
  makeRng,
  metalModes,
  modal,
  mul,
  normalize,
  osc,
  panGain,
  panSweep,
  pluckString,
  render as renderPcm,
  reverbIR,
  soundboard,
  svf,
  swell,
  thump,
  type Ch,
  type Gen,
  type Mode,
  type Pcm,
  type RenderOpts,
} from './dsp'

const N = 7919 // seed offset between the two channels: decorrelates every noise source

const hash = (s: string) => {
  let h = 17
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0
  return h
}

// A pressed guqin string: sharp for an instant as it is plucked, then a slow
// tremble (yin); the second variant slides up into the note (chuo).
const guqinSlide =
  (variant: number): Gen =>
  (t) =>
    (1 + 0.007 * Math.exp(-t * 22)) *
    (1 + 0.0035 * Math.sin(TAU * 5.3 * t) * clamp((t - 0.22) / 0.3) * Math.exp(-t * 0.8)) *
    (variant % 2 ? 2 ** ((-0.7 * Math.exp(-t * 34)) / 12) : 1)

type Build = (s: number, v: number) => Pcm

// The mix, in one place: level of the loudest 100 ms of each sound, dB RMS.
// Slot gains in combatAudioSlots.ts apply on top of these at play time.
const LOUD: Record<SfxSlot | ExtraSound, number> = {
  sfx_dodge_whoosh: -12.5,
  sfx_perfect_dodge_slowmo: -9,
  sfx_parry_clang: -10,
  sfx_hit_light: -13.3,
  sfx_hit_heavy: -10.5,
  sfx_hit_crit_spark: -16.5,
  sfx_stagger_break: -9.5,
  sfx_player_hurt: -10,
  sfx_quick_swap_burst: -12.3,
  sfx_rin_slash_light: -14.3,
  sfx_rin_slash_heavy: -10.8,
  sfx_rin_rift_dash: -11.5,
  sfx_rin_sword_shadow_summon: -12.8,
  sfx_rin_plunge_recall: -10,
  sfx_rin_manifest_transform: -9,
  sfx_rin_greatsword_cleave: -9,
  sfx_rin_tidal_vortex: -12.8,
  sfx_rin_sky_cleave_finisher: -9,
  sfx_qing_sheathe_draw: -13.5,
  sfx_qing_guqin_pluck_single: -9,
  sfx_qing_guqin_chord_gliss: -10,
  sfx_qing_aero_slash: -12.8,
  sfx_qing_sword_flight_wind: -16,
  sfx_qing_flying_sword_volley: -13,
  sfx_qing_heavens_reckoning: -10,
  sfx_qing_liberation_burst: -9,
  sfx_boss_telegraph_parry: -15.5,
  sfx_boss_telegraph_dodge: -12.3,
  sfx_boss_claw_dash: -11,
  sfx_boss_colossal_roar: -9.1,
  sfx_boss_vortex_monolith: -9.3,
  sfx_boss_cataclysm_slam: -9,
  sfx_env_tile_shift: -9.8,
  sfx_env_grapple_hook: -13,
  sfx_ui_click_confirm: -21,
  sfx_ui_skill_ready: -13.4,
  sfx_cutscene_whoosh: -11,
  step: -17,
  rise: -12,
}

let level = -12
const render = (seconds: number, make: (ch: Ch) => Gen, o: RenderOpts = {}) =>
  renderPcm(seconds, make, { loud: level, ...o })

const SFX: Record<SfxSlot, Build> = {
  // ---------------------------------------------------------------- core combat
  sfx_dodge_whoosh: (s, v) => {
    const dur = 0.3
    const top = [4300, 5200][v % 2]
    const dir = v % 2 ? 1 : -1
    return render(dur, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.5 * dir, 0.5 * dir, dur)
      const e = kr((t) => swell(t / dur, 0.42, 1.7, 1.4))
      const air = band(cs, 1.2, (t) => 700 + (top - 700) * bell(t / dur, 0.8))
      const hiss = highNoise(cs + 3, 6200)
      const cloth = mul(
        lowNoise(cs + 5, (t) => glide(620, 240, t / dur)),
        kr((t) => swell(t / dur, 0.2, 1, 2.2)),
      )
      return (t) => {
        const a = e(t)
        return (air(t) * a * 0.9 + hiss(t) * a * a * 0.2) * pan(t) + cloth(t) * 0.24
      }
    })
  },

  sfx_perfect_dodge_slowmo: (s) => {
    const bells = metalModes({
      base: 1318.5,
      ratios: [1, 1.498, 2, 2.997],
      seed: s,
      decay: 3.2,
      decayK: 0.5,
      tilt: 0.6,
      amp: 0.16,
      spread: 0.8,
    })
    return render(1.1, (ch) => {
      const cs = s + ch * N
      const sub = thump(230, 34, 0.5, 2.7, 1.6)
      // Time winding down: a tone falling two octaves, slightly apart in each ear.
      const stop = mul(
        osc((t) => glide(1760, 392, t / 0.85) * (ch ? 1.006 : 0.994)),
        kr((t) => ar(t, 0.004, 3.4)),
      )
      const air = mul(
        band(cs, 0.9, (t) => glide(5200, 480, t / 0.9)),
        kr((t) => ar(t, 0.01, 4)),
      )
      const tick = mul(highNoise(cs + 1, 5000), dec(70))
      const ring = modal(bells, ch)
      return (t) => sub(t) * 0.9 + stop(t) * 0.16 + air(t) * 0.36 + tick(t) * 0.4 + ring(t)
    })
  },

  sfx_parry_clang: (s, v) => {
    const base = [1180, 1290][v % 2]
    // Two blades meet: one rings free, the other is damped by the hand that holds it.
    const blades = [
      ...metalModes({
        base,
        ratios: [1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.21, 6.13, 7.47, 9.02],
        seed: s,
        decay: 3.4,
        decayK: 0.9,
        tilt: 0.55,
        amp: 0.42,
        spread: 0.7,
      }),
      ...metalModes({
        base: base * 0.81,
        ratios: [1, 1.62, 2.41, 3.3, 4.6],
        seed: s + 5,
        decay: 9,
        decayK: 0.7,
        tilt: 0.6,
        amp: 0.26,
        spread: 0.5,
        at: 0.004,
      }),
    ]
    return render(
      1.5,
      (ch) => {
        const cs = s + ch * N
        const ring = modal(blades, ch)
        const snap = mul(highNoise(cs, 5200), dec(60))
        const bite = mul(
          band(cs + 1, 1.3, (t) => glide(6800, 2400, t / 0.08)),
          dec(32),
        )
        const punch = thump(175, 52, 0.07, 30, 1.8)
        const weight = thump(82, 36, 0.4, 7, 1.4)
        const sizzle = highNoise(cs + 2, 8000)
        const spark = crackle(cs + 3, 160, 500)
        const sparkEnv = dec(11)
        return (t) =>
          ring(t) +
          snap(t) * 0.6 +
          bite(t) * 0.5 +
          punch(t) * 0.7 +
          weight(t) * 0.5 +
          sizzle(t) * spark(t) * sparkEnv(t) * 0.14
      },
      { drive: 1.2 },
    )
  },

  sfx_hit_light: (s, v) => {
    const f0 = [190, 215, 172][v % 3]
    const top = [6800, 7600, 5900][v % 3]
    const tick = metalModes({
      base: [2900, 3400, 2600][v % 3],
      ratios: [1, 1.59, 2.71],
      seed: s,
      decay: 38,
      decayK: 0.5,
      amp: 0.2,
      spread: 0.5,
    })
    return render(
      0.3,
      (ch) => {
        const cs = s + ch * N
        const click = mul(highNoise(cs, 4200), dec(130))
        const thud = thump(f0, 46, 0.08, 22, 2.2)
        const slice = mul(
          band(cs + 1, 1.4, (t) => glide(top, 900, t / 0.12)),
          dec(27),
        )
        const smack = mul(band(cs + 2, 2, 430), dec(42))
        const steel = modal(tick, ch)
        return (t) => click(t) * 0.6 + thud(t) + slice(t) * 0.6 + smack(t) * 0.35 + steel(t)
      },
      { drive: 1.3 },
    )
  },

  sfx_hit_heavy: (s, v) => {
    const f0 = [132, 114][v % 2]
    const plate = metalModes({
      base: [310, 270][v % 2],
      ratios: [1, 1.67, 2.39, 3.65],
      seed: s,
      decay: 9,
      decayK: 0.6,
      amp: 0.16,
      spread: 0.5,
    })
    return render(
      0.95,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 3000), dec(95))
        const boom = thump(f0, 30, 0.35, 4.6, 2.4)
        const crunch = mul(
          band(cs + 1, 0.9, (t) => glide(3800, 160, t / 0.3)),
          dec(11),
        )
        const rumble = mul(
          lowNoise(cs + 2, 140),
          kr((t) => ar(t, 0.02, 4.5)),
        )
        const ring = modal(plate, ch)
        return (t) => crack(t) * 0.65 + boom(t) * 1.15 + crunch(t) * 0.55 + rumble(t) * 0.32 + ring(t)
      },
      { drive: 1.6 },
    )
  },

  sfx_hit_crit_spark: (s, v) => {
    const f = [2217, 2489][v % 2]
    const glass = [
      ...metalModes({
        base: f,
        ratios: [1, 1.502, 2.74, 3.76, 5.1],
        seed: s,
        decay: 10,
        decayK: 0.45,
        tilt: 0.6,
        amp: 0.3,
        spread: 0.8,
      }),
      ...grainModes({
        seed: s + 9,
        count: 14,
        t0: 0,
        t1: 0.16,
        skew: 1.6,
        hz: [4500, 11000],
        decay: [120, 320],
        amp: [0.08, 0.2],
      }),
    ]
    return render(0.45, (ch) => {
      const snap = mul(highNoise(s + ch * N, 9000), dec(34))
      const ring = modal(glass, ch)
      return (t) => ring(t) + snap(t) * 0.26
    })
  },

  sfx_stagger_break: (s) => {
    const shards = [
      ...grainModes({
        seed: s,
        count: 38,
        t0: 0,
        t1: 0.36,
        skew: 1.7,
        hz: [1800, 9500],
        decay: [12, 60],
        amp: [0.05, 0.14],
      }),
      // Late pieces still landing after the break.
      ...grainModes({
        seed: s + 3,
        count: 16,
        t0: 0.3,
        t1: 1.15,
        hz: [3000, 11000],
        decay: [30, 90],
        amp: [0.02, 0.06],
      }),
    ]
    return render(
      1.5,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 2500), dec(70))
        const boom = thump(125, 26, 0.6, 3.2, 2.2)
        const burst = mul(
          band(cs + 1, 0.9, (t) => glide(5200, 300, t / 0.25)),
          dec(9),
        )
        const fall = mul(
          osc((t) => glide(880, 110, t / 0.5) * (ch ? 1.004 : 0.996)),
          kr((t) => ar(t, 0.003, 6)),
        )
        const glass = modal(shards, ch)
        return (t) => crack(t) * 0.75 + boom(t) * 1.1 + burst(t) * 0.55 + fall(t) * 0.2 + glass(t)
      },
      { drive: 1.5 },
    )
  },

  sfx_player_hurt: (s, v) => {
    const f0 = [150, 132][v % 2]
    return render(
      0.38,
      (ch) => {
        const cs = s + ch * N
        const thud = thump(f0, 42, 0.1, 17, 2.6)
        const body = mul(
          lowNoise(cs, (t) => glide(700, 140, t / 0.2)),
          dec(15),
        )
        const cloth = mul(
          band(cs + 1, 1, (t) => glide(1800, 700, t / 0.2)),
          dec(20),
        )
        // A minor second under the hit: the ear reads it as "that hurt".
        const sting = mul(
          chord([196, 207.65], ch, 0.004, s),
          kr((t) => ar(t, 0.002, 11)),
        )
        return (t) => thud(t) + body(t) * 0.42 + cloth(t) * 0.16 + sting(t) * 0.07
      },
      { drive: 1.5 },
    )
  },

  sfx_quick_swap_burst: (s, v) => {
    const f = [659.25, 783.99][v % 2]
    const dir = v % 2 ? 1 : -1
    const chime = [
      ...metalModes({
        base: f,
        ratios: [1, 1.5, 2, 3, 4.01],
        seed: s,
        decay: 6.5,
        decayK: 0.4,
        tilt: 0.7,
        amp: 0.26,
        spread: 0.8,
        at: 0.09,
      }),
      ...grainModes({
        seed: s + 7,
        count: 10,
        t0: 0.1,
        t1: 0.4,
        hz: [4000, 9500],
        decay: [60, 160],
        amp: [0.03, 0.08],
      }),
    ]
    return render(0.55, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.6 * dir, 0.6 * dir, 0.4)
      const rush = mul(
        band(cs, 1.1, (t) => glide(600, 5200, t / 0.3)),
        kr((t) => swell(t / 0.42, 0.6, 1.5, 2)),
      )
      const pop = thump(240, 90, 0.05, 30, 1.5)
      const ring = modal(chime, ch)
      return (t) => rush(t) * pan(t) * 0.5 + pop(t) * 0.42 + ring(t)
    })
  },

  // ---------------------------------------------------------------- Rin
  sfx_rin_slash_light: (s, v) => {
    const dur = [0.26, 0.23, 0.3][v % 3]
    const top = [4600, 5600, 3900][v % 3]
    const low = [520, 640, 440][v % 3]
    const dir = v % 2 ? 1 : -1
    const edgeRing = metalModes({
      base: [5200, 6100, 4700][v % 3],
      ratios: [1, 1.52],
      seed: s,
      decay: 24,
      amp: 0.05,
      spread: 0.6,
      at: dur * 0.3,
    })
    return render(dur, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.6 * dir, 0.6 * dir, dur)
      const e = kr((t) => swell(t / dur, 0.42, 1.9, 1.5))
      // The whistle follows the speed of the blade: up to the middle of the cut, then down.
      const f: Gen = (t) => low + (top - low) * bell(t / dur, 0.85)
      const edge = band(cs, 2.4, f)
      const air = band(cs + 1, 0.8, (t) => f(t) * 0.55)
      const hiss = highNoise(cs + 2, 7000)
      const ring = modal(edgeRing, ch)
      return (t) => {
        const a = e(t)
        return (edge(t) * 0.75 + air(t) * 0.55 + hiss(t) * a * 0.18) * a * pan(t) + ring(t)
      }
    })
  },

  sfx_rin_slash_heavy: (s, v) => {
    const dur = 0.42
    const top = [3300, 2800][v % 2]
    const dir = v % 2 ? 1 : -1
    return render(
      dur,
      (ch) => {
        const cs = s + ch * N
        const pan = panSweep(ch, -0.6 * dir, 0.6 * dir, dur)
        const e = kr((t) => swell(t / dur, 0.4, 1.7, 1.4))
        const f: Gen = (t) => 300 + (top - 300) * bell(t / dur, 0.8)
        const edge = band(cs, 2, f)
        const air = band(cs + 1, 0.8, (t) => f(t) * 0.5)
        const whomp = lowNoise(cs + 2, 190)
        const weight = at(dur * 0.28, thump(120, 50, 0.2, 12, 1.5))
        return (t) => {
          const a = e(t)
          return (edge(t) * 0.7 + air(t) * 0.65) * a * pan(t) + whomp(t) * a * 0.3 + weight(t) * 0.3
        }
      },
      { drive: 1.1 },
    )
  },

  sfx_rin_rift_dash: (s, v) => {
    const top = [6000, 6800][v % 2]
    return render(0.36, (ch) => {
      const cs = s + ch * N
      const e = kr((t) => swell(t / 0.36, 0.68, 2, 3))
      const zip = band(cs, 1.7, (t) => glide(700, top, t / 0.26))
      // The rift itself: a rising FM tone that sounds torn rather than sung.
      const fc = kr((t) => glide(180, 1400, t / 0.26) * (ch ? 1.01 : 0.99))
      let ph = 0
      const pop = at(0.25, mul(highNoise(cs + 1, 7000), dec(55)))
      const sub = thump(95, 45, 0.1, 14)
      return (t) => {
        const a = e(t)
        ph += (TAU * fc(t)) / SR
        const rift = Math.sin(ph + 3 * a * Math.sin(ph * 2.41))
        return zip(t) * a * 0.8 + rift * a * 0.22 + pop(t) * 0.4 + sub(t) * 0.28
      }
    })
  },

  sfx_rin_sword_shadow_summon: (s, v) => {
    const base = [1318.5, 1480][v % 2]
    const bar = metalModes({
      base,
      ratios: [1, 2.76, 5.4, 8.93],
      seed: s,
      decay: 3.6,
      decayK: 0.55,
      tilt: 0.9,
      amp: 0.34,
      spread: 0.8,
    })
    return render(0.95, (ch) => {
      const cs = s + ch * N
      const ring = modal(bar, ch)
      const halo = mul(
        band(cs, 3.5, base * 4),
        kr((t) => ar(t, 0.07, 9)),
      )
      const shing = mul(
        highNoise(cs + 1, 9000),
        kr((t) => ar(t, 0.025, 18)),
      )
      return (t) => ring(t) + halo(t) * 0.06 + shing(t) * 0.09
    })
  },

  sfx_rin_plunge_recall: (s) =>
    render(
      1.05,
      (ch) => {
        const cs = s + ch * N
        const hit = 0.28
        const rise = mul(
          chord([392, 490, 588, 784, 1176], ch, 0.004, s),
          kr((t) => (t < hit ? (t / hit) ** 1.8 : Math.exp(-(t - hit) * 13))),
        )
        const suck = mul(
          band(cs, 1.2, (t) => glide(400, 5200, t / hit)),
          kr((t) => (t < hit ? (t / hit) ** 2.2 : Math.exp(-(t - hit) * 140))),
        )
        const slam = at(hit, thump(140, 28, 0.4, 5, 2.4))
        const crack = at(hit, mul(highNoise(cs + 1, 2800), dec(80)))
        const crunch = at(
          hit,
          mul(
            band(cs + 2, 0.9, (t) => glide(4200, 140, t / 0.35)),
            dec(10),
          ),
        )
        const debris = at(hit, mul(lowNoise(cs + 3, 120), dec(4)))
        return (t) =>
          rise(t) * 0.07 + suck(t) * 0.28 + slam(t) * 1.15 + crack(t) * 0.7 + crunch(t) * 0.55 + debris(t) * 0.28
      },
      { drive: 1.5 },
    ),

  sfx_rin_manifest_transform: (s) =>
    render(
      1.4,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 3200), dec(60))
        const sub = thump(150, 32, 0.9, 2.2, 1.9)
        const rush = mul(
          band(cs + 1, 0.8, (t) => glide(5400, 500, t / 0.6)),
          kr((t) => ar(t, 0.01, 5)),
        )
        const halo = mul(
          chord([440, 659.25, 880, 1318.5, 1975.5], ch, 0.0035, s),
          kr((t) => ar(t, 0.12, 2.4)),
        )
        const lift = mul(
          osc((t) => glide(220, 880, t / 0.5) * (ch ? 1.005 : 0.995)),
          kr((t) => bell(t / 0.55, 1.2)),
        )
        const wash = mul(
          lowNoise(cs + 2, (t) => glide(900, 260, t / 1.4)),
          kr((t) => bell(t / 1.4, 0.8)),
        )
        return (t) =>
          crack(t) * 0.55 + sub(t) + rush(t) * 0.4 + halo(t) * 0.1 + lift(t) * 0.12 + wash(t) * 0.22
      },
      { drive: 1.4 },
    ),

  sfx_rin_greatsword_cleave: (s, v) => {
    const dur = 0.52
    const hi = [1300, 1080][v % 2]
    const dir = v % 2 ? 1 : -1
    const hum = metalModes({
      base: [176, 158][v % 2],
      ratios: [1, 1.51, 2.29],
      seed: s,
      decay: 9,
      amp: 0.1,
      spread: 0.4,
    })
    return render(
      dur,
      (ch) => {
        const cs = s + ch * N
        const pan = panSweep(ch, -0.5 * dir, 0.5 * dir, dur)
        const e = kr((t) => swell(t / dur, 0.45, 1.6, 1.4))
        const f: Gen = (t) => 220 + (hi - 220) * bell(t / dur, 0.8)
        const blade = band(cs, 1.3, f)
        const air = lowNoise(cs + 1, (t) => f(t) * 0.6)
        const whomp = at(dur * 0.3, thump(80, 40, 0.3, 9, 1.6))
        const ring = modal(hum, ch)
        return (t) => (blade(t) * 0.7 + air(t) * 0.5) * e(t) * pan(t) + whomp(t) * 0.55 + ring(t)
      },
      { drive: 1.2 },
    )
  },

  sfx_rin_tidal_vortex: (s) =>
    render(1.45, (ch) => {
      const cs = s + ch * N
      const e = kr((t) => swell(t / 1.45, 0.5, 1.3, 1.6))
      // The swirl circles the listener: its position rotates with the same LFO that opens the filter.
      const rot = kr((t) => panGain(ch, 0.7 * Math.sin(TAU * 2.6 * t)))
      const deep = lowNoise(cs, (t) => 165 + 185 * Math.sin(TAU * 2.6 * t) ** 2, 1.2)
      const swirl = band(cs + 1, 2.2, (t) => glide(520, 1900, t / 1.45) * (1 + 0.25 * Math.sin(TAU * 5.2 * t + ch)))
      const spray = band(cs + 2, 0.7, (t) => glide(900, 3400, t / 1.45))
      const sub = osc(55)
      const pulse = kr((t) => 0.6 + 0.4 * Math.sin(TAU * 2.6 * t))
      return (t) =>
        (deep(t) * 0.9 + swirl(t) * 0.4 * rot(t) + spray(t) * 0.3 + sub(t) * pulse(t) * 0.3) * e(t)
    }),

  sfx_rin_sky_cleave_finisher: (s) => {
    const modes = [
      ...grainModes({
        seed: s,
        count: 40,
        t0: 0,
        t1: 0.42,
        skew: 1.7,
        hz: [2300, 9800],
        decay: [16, 70],
        amp: [0.04, 0.11],
      }),
      ...grainModes({
        seed: s + 3,
        count: 18,
        t0: 0.4,
        t1: 1.6,
        hz: [3500, 11000],
        decay: [30, 90],
        amp: [0.015, 0.045],
      }),
      ...metalModes({
        base: 466,
        ratios: [1, 2.32, 3.91, 5.74, 7.6],
        seed: s + 1,
        decay: 1.6,
        decayK: 0.7,
        tilt: 0.9,
        amp: 0.2,
        spread: 0.7,
      }),
    ]
    return render(
      2.3,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 2500), dec(45))
        const tear = mul(
          band(cs + 1, 1, (t) => glide(3400, 260, t / 0.16)),
          dec(14),
        )
        const sub = thump(70, 22, 1.4, 1.8, 2.2)
        const roll = mul(
          lowNoise(cs + 2, (t) => 92 + 56 * Math.sin(8.5 * t), 1.3),
          kr((t) => ar(t, 0.025, 2.1) * (0.75 + 0.25 * Math.sin(TAU * 11 * t + ch))),
        )
        const wind = mul(
          band(cs + 3, 0.7, (t) => glide(900, 300, t / 2.3)),
          kr((t) => ar(t, 0.1, 2.5)),
        )
        const ring = modal(modes, ch)
        return (t) =>
          crack(t) * 0.85 + tear(t) * 0.65 + sub(t) * 1.2 + roll(t) * 0.55 + wind(t) * 0.16 + ring(t)
      },
      { drive: 1.6 },
    )
  },

  // ---------------------------------------------------------------- Qingxiao
  sfx_qing_sheathe_draw: (s, v) => {
    const modes = [
      ...metalModes({
        base: [3680, 4120][v % 2],
        ratios: [1, 1.78, 2.47],
        seed: s,
        decay: 60,
        decayK: 0.4,
        amp: 0.4,
        spread: 0.3,
      }),
      // The blade rings once it clears the scabbard.
      ...metalModes({
        base: [4120, 4480][v % 2],
        ratios: [1, 1.5, 2.1],
        seed: s + 1,
        decay: 9,
        decayK: 0.5,
        amp: 0.09,
        spread: 0.7,
        at: 0.12,
      }),
    ]
    return render(0.42, (ch) => {
      const cs = s + ch * N
      const e = kr((t) => ar(t, 0.03, 8.5))
      // Steel on the scabbard throat: two narrow resonances rising together.
      const shing = band(cs, 9, (t) => glide(2600, 7800, t / 0.3))
      const shing2 = band(cs + 1, 7, (t) => glide(2600, 7800, t / 0.3) * 1.51)
      const silk = highNoise(cs + 2, 6000)
      const thud = thump(200, 90, 0.03, 55)
      const ring = modal(modes, ch)
      return (t) => (shing(t) * 0.5 + shing2(t) * 0.28 + silk(t) * 0.1) * e(t) + thud(t) * 0.25 + ring(t)
    })
  },

  sfx_qing_guqin_pluck_single: (s, v) => {
    const dur = 2
    const str = normalize(
      pluckString({
        hz: v % 2 ? 220.4 : 220,
        seconds: dur,
        seed: s,
        sustain: 3.4,
        damp: 0.3,
        pos: 0.15,
        tone: 2400,
        slide: guqinSlide(v),
      }),
    )
    return render(
      dur,
      (ch) => {
        const body = soundboard(str, ch)
        const nail = mul(band(s + ch * N, 1.2, 2600), dec(95))
        return (t) => body(t) + nail(t) * 0.05
      },
      { fadeOut: 0.12 },
    )
  },

  sfx_qing_guqin_chord_gliss: (s, v) => {
    const dur = 2.2
    const notes = v % 2 ? [246.94, 330, 392, 493.88, 659.25] : [220, 293.66, 330, 440, 587.33]
    const gap = v % 2 ? 0.032 : 0.042
    const mixed = [new Float32Array(Math.round(dur * SR)), new Float32Array(Math.round(dur * SR))]
    notes.forEach((hz, i) => {
      const last = i === notes.length - 1
      // The top string slides a whole tone: up on one variant, down on the other.
      const tone = v % 2 ? 2 : -2
      const slide: Gen = last
        ? (t) => guqinSlide(0)(t) * 2 ** ((tone * (1 - clamp((t - 0.1) / 0.26) ** 1.4) * -1 + tone) / 12 - tone / 12)
        : guqinSlide(0)
      const str = normalize(
        pluckString({
          hz,
          seconds: dur - i * gap,
          seed: s + i * 17,
          sustain: 3.2 - i * 0.2,
          damp: 0.3,
          pos: 0.15,
          tone: 2400 + i * 200,
          slide,
        }),
      )
      const off = Math.round(i * gap * SR)
      const pan = -0.45 + (0.9 * i) / (notes.length - 1)
      const w = 0.5 / (1 + i * 0.12)
      for (let c = 0; c < 2; c++) {
        const g = w * panGain(c as Ch, pan)
        const dst = mixed[c]
        for (let k = 0; k < str.length && off + k < dst.length; k++) dst[off + k] += str[k] * g
      }
    })
    return render(dur, (ch) => soundboard(mixed[ch], ch), { fadeOut: 0.12 })
  },

  sfx_qing_aero_slash: (s, v) => {
    const dir = v % 2 ? 1 : -1
    const jade = metalModes({
      base: [1174.66, 1318.5, 1046.5][v % 3],
      ratios: [1, 1.5, 2.76],
      seed: s,
      decay: 6.5,
      decayK: 0.4,
      tilt: 0.8,
      amp: 0.12,
      spread: 0.7,
      at: 0.03,
    })
    return render(0.46, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.6 * dir, 0.6 * dir, 0.3)
      const lead = mul(
        band(cs, 1.4, (t) => glide(660, 6400, t / 0.14)),
        kr((t) => bell(Math.min(0.999, t / 0.27))),
      )
      const tail = mul(
        band(cs + 1, 0.8, (t) => glide(5400, 420, t / 0.46)),
        kr((t) => ar(t, 0.03, 7.5)),
      )
      const airy = mul(
        highNoise(cs + 2, 7500),
        kr((t) => swell(t / 0.46, 0.25, 1.2, 2.4)),
      )
      const ring = modal(jade, ch)
      return (t) => lead(t) * 0.6 * pan(t) + tail(t) * 0.42 + airy(t) * 0.18 + ring(t)
    })
  },

  sfx_qing_sword_flight_wind: (s) =>
    render(
      3.2,
      (ch) => {
        const cs = s + ch * N
        const p = ch * 1.3 // each ear hears its own gust
        const bed = band(cs, 0.8, (t) => 420 + 380 * (0.5 + 0.5 * Math.sin(TAU * t * 0.625 + p)))
        const whistle = band(cs + 1, 5, (t) => 1280 + 460 * Math.sin(TAU * t * 0.3125 + 1.2 + p))
        const low = lowNoise(cs + 2, 150)
        const lv = kr((t) => 0.62 + 0.38 * Math.sin(TAU * t * 0.625 + p))
        return (t) => bed(t) * lv(t) * 0.6 + whistle(t) * 0.1 + low(t) * 0.3
      },
      { loop: true },
    ),

  sfx_qing_flying_sword_volley: (s, v) => {
    const hz = [1760, 1975.5, 2217.5][v % 3]
    const dir = v % 2 ? 1 : -1
    const crystal = metalModes({
      base: hz * 2.02,
      ratios: [1, 1.5],
      seed: s,
      decay: 14,
      amp: 0.08,
      spread: 0.7,
    })
    return render(0.36, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.7 * dir, 0.7 * dir, 0.36)
      const zip = mul(
        band(cs, 2.3, (t) => glide(1600, 7600, t / 0.36)),
        kr((t) => bell(t / 0.36, 1.2)),
      )
      const tone = mul(
        osc((t) => glide(hz, hz * 1.35, t / 0.36)),
        dec(10),
      )
      const ring = modal(crystal, ch)
      return (t) => (zip(t) * 0.6 + tone(t) * 0.2) * pan(t) + ring(t)
    })
  },

  sfx_qing_heavens_reckoning: (s) => {
    const rnd = makeRng(s + 29)
    // Sixteen swords land one after another, left and right in turn.
    const rain: Mode[] = []
    for (let i = 0; i < 16; i++) {
      const hz = 1500 + Math.abs(rnd()) * 3200
      const pan = (i % 2 ? 0.7 : -0.7) * (0.4 + 0.6 * Math.abs(rnd()))
      rain.push({ at: i * 0.028, hz, decay: 24, amp: 0.1, pan })
      rain.push({ at: i * 0.028, hz: hz * 1.503, decay: 32, amp: 0.04, pan })
    }
    const gong = metalModes({
      base: 330,
      ratios: [1, 1.5, 2.67, 3.67, 5.33],
      seed: s + 1,
      decay: 2.2,
      decayK: 0.5,
      tilt: 0.8,
      amp: 0.24,
      spread: 0.5,
    })
    return render(
      1.6,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 2800), dec(60))
        const sub = thump(100, 26, 0.85, 2.6, 2)
        const wave = mul(
          band(cs + 1, 0.8, (t) => glide(4800, 140, t / 0.7)),
          dec(5.2),
        )
        const ring = modal([...rain, ...gong], ch)
        return (t) => crack(t) * 0.45 + sub(t) + wave(t) * 0.48 + ring(t)
      },
      { drive: 1.4 },
    )
  },

  sfx_qing_liberation_burst: (s) => {
    const dur = 2.3
    // Under the blast, one open low string: the move is still hers.
    const low = normalize(
      pluckString({ hz: 110, seconds: dur, seed: s, sustain: 4, damp: 0.28, pos: 0.12, tone: 3200 }),
    )
    const sparkle = grainModes({
      seed: s + 2,
      count: 26,
      t0: 0.05,
      t1: 1.4,
      hz: [2500, 9000],
      decay: [20, 70],
      amp: [0.02, 0.06],
    })
    return render(
      dur,
      (ch) => {
        const cs = s + ch * N
        const sub = thump(74, 22, 1.5, 1.75, 2)
        const beam = mul(
          band(cs, 1, (t) => glide(7800, 220, t / 1.7)),
          dec(2.6),
        )
        const tide = mul(
          lowNoise(cs + 1, (t) => glide(1800, 320, t / dur)),
          kr((t) => bell((t / dur) ** 0.65)),
        )
        const halo = mul(chord([440, 587.33, 659.25, 880, 1318.5], ch, 0.0035, s), dec(1.6))
        const qin = soundboard(low, ch)
        const crack = mul(highNoise(cs + 2, 3000), dec(50))
        const ring = modal(sparkle, ch)
        return (t) =>
          sub(t) * 1.1 + beam(t) * 0.36 + tide(t) * 0.25 + halo(t) * 0.14 + qin(t) * 1.1 + crack(t) * 0.45 + ring(t)
      },
      { drive: 1.5 },
    )
  },

  // ---------------------------------------------------------------- boss, world, UI
  sfx_boss_telegraph_parry: (s) => {
    // A clean bright bell: the cue has to be readable through anything else playing.
    const modes: Mode[] = []
    ;[1, 1.5, 2.02, 3.01].forEach((ratio, i) => {
      const hz = 1320 * ratio
      const pan = (i % 2 ? 0.4 : -0.4) * (i ? 1 : 0)
      modes.push({ hz, amp: 0.26 / (i + 1), decay: 6.2 + i * 1.8, at: i * 0.016, pan })
      modes.push({ hz: hz * 1.004, amp: 0.15 / (i + 1), decay: 7 + i * 1.8, at: i * 0.016, pan: -pan })
    })
    return render(0.55, (ch) => {
      const ring = modal(modes, ch)
      const tick = mul(highNoise(s + ch * N, 6000), dec(300))
      return (t) => ring(t) + tick(t) * 0.07
    })
  },

  sfx_boss_telegraph_dodge: (s) =>
    render(0.5, (ch) => {
      // Low and growling, rising: nothing like the parry bell.
      const e = kr((t) => bell(t / 0.5, 0.9))
      const a = osc((t) => glide(280, 340, t / 0.5) * (ch ? 1.004 : 0.996))
      const b = osc((t) => glide(415, 495, t / 0.5) * (ch ? 0.996 : 1.004))
      const trem = kr((t) => 0.7 + 0.3 * Math.sin(TAU * 19 * t))
      const sub = osc(70)
      const glint = mul(osc(1160), dec(9.5))
      const growl = band(s + ch * N, 2, (t) => glide(300, 520, t / 0.5))
      return (t) => {
        const env = e(t)
        return (
          Math.tanh((a(t) * 0.9 + b(t) * 0.65) * 1.8) * env * trem(t) * 0.4 +
          sub(t) * env * 0.25 +
          glint(t) * 0.16 +
          growl(t) * env * 0.1
        )
      }
    }),

  sfx_boss_claw_dash: (s, v) => {
    const dur = 0.4
    const hi = [4400, 3700][v % 2]
    const dir = v % 2 ? 1 : -1
    return render(
      dur,
      (ch) => {
        const cs = s + ch * N
        const pan = panSweep(ch, -0.6 * dir, 0.6 * dir, dur)
        const e = kr((t) => swell(t / dur, 0.28, 1, 1.7))
        // Three claws: three narrow streaks falling together, torn by a fast flutter.
        const f: Gen = (t) => glide(hi, 240, t / dur)
        const c1 = band(cs, 2.6, f)
        const c2 = band(cs + 1, 2.6, (t) => f(t) * 1.37)
        const c3 = band(cs + 2, 2.6, (t) => f(t) * 1.83)
        const rasp = kr((t) => 0.72 + 0.2 * Math.sin(TAU * 61 * t) + 0.08 * Math.sin(TAU * 97 * t + ch))
        const body = thump(210, 58, 0.2, 11, 1.8)
        return (t) => (c1(t) * 0.6 + c2(t) * 0.45 + c3(t) * 0.3) * e(t) * rasp(t) * pan(t) + body(t) * 0.5
      },
      { drive: 1.3 },
    )
  },

  sfx_boss_colossal_roar: (s) => {
    const dur = 2.2
    return render(
      dur,
      (ch) => {
        const cs = s + ch * N
        const f0 = kr(
          (t) =>
            glide(132, 52, t / dur) * (1 + 0.035 * Math.sin(TAU * 6.5 * t) + 0.02 * Math.sin(TAU * 17 * t)),
        )
        const env = kr((t) => Math.min(1, t / 0.14) * Math.exp(-Math.max(0, t - 0.4) * 1.5))
        const fry = lowNoise(cs + 1, 38) // slow random flutter of the throat
        const breath = band(cs + 2, 1.4, (t) => glide(1100, 320, t / dur))
        const rumble = lowNoise(cs + 3, 95)
        // A throat is a set of resonances: the growl is pushed through three moving formants.
        const tune = ch ? 1.04 : 0.96
        const formants = [
          { f: svf(4.5), hz: hold((t) => glide(560, 360, t / dur) * tune), g: 1 },
          { f: svf(6), hz: hold((t) => glide(1250, 820, t / dur) * tune), g: 0.7 },
          { f: svf(7), hz: hold((t) => glide(2700, 2100, t / dur) * tune), g: 0.35 },
        ]
        let ph = 0
        return (t) => {
          ph += (TAU * f0(t)) / SR
          const air = breath(t)
          const src =
            Math.tanh(
              2.6 *
                Math.sin(ph + 2.4 * Math.sin(ph * 1.52) + 1.2 * Math.sin(ph * 3.07)) *
                (1 + 0.55 * fry(t)),
            ) +
            air * 0.35
          let voice = 0
          for (const r of formants) {
            r.f.run(src, r.hz(t))
            voice += r.f.bp * r.g
          }
          return (voice * 1.2 + src * 0.25 + Math.sin(ph * 0.5) * 0.5 + rumble(t) * 0.45 + air * 0.2) * env(t)
        }
      },
      { drive: 1.4 },
    )
  },

  sfx_boss_vortex_monolith: (s, v) => {
    const rock = grainModes({
      seed: s,
      count: 16,
      t0: 0,
      t1: 0.28,
      skew: 1.5,
      hz: [280, 1500],
      decay: [30, 85],
      amp: [0.12, 0.3],
      spread: 0.6,
    })
    return render(
      0.95,
      (ch) => {
        const cs = s + ch * N
        const thud = thump([118, 96][v % 2], 28, 0.5, 4.8, 2.2)
        const grit = mul(
          lowNoise(cs, (t) => glide(1400, 140, t / 0.95)),
          dec(5.2),
        )
        const swirl = mul(
          band(cs + 1, 1.3, (t) => glide(420, 1650, t / 0.95)),
          kr((t) => bell(t / 0.95) * panGain(ch, 0.6 * Math.sin(TAU * 3.1 * t))),
        )
        const crack = mul(highNoise(cs + 2, 2200), dec(70))
        const stone = modal(rock, ch)
        return (t) => thud(t) + grit(t) * 0.48 + swirl(t) * 0.3 + crack(t) * 0.38 + stone(t)
      },
      { drive: 1.5 },
    )
  },

  sfx_boss_cataclysm_slam: (s) => {
    const rocks = grainModes({
      seed: s,
      count: 34,
      t0: 0,
      t1: 1.3,
      skew: 1.8,
      hz: [220, 1800],
      decay: [18, 70],
      amp: [0.08, 0.26],
      spread: 0.9,
    })
    return render(
      2.4,
      (ch) => {
        const cs = s + ch * N
        const crack = mul(highNoise(cs, 2000), dec(40))
        const sub = thump(86, 19, 1.6, 1.65, 2.6)
        const shock = mul(
          band(cs + 1, 0.8, (t) => glide(3600, 65, t / 1.5)),
          dec(2.8),
        )
        const debris = band(cs + 2, 1.3, (t) => glide(5800, 420, t / 2.4))
        const falling = crackle(cs + 3, 70, 60)
        const debrisEnv = dec(3)
        const rumble = mul(
          lowNoise(cs + 4, (t) => 70 + 25 * Math.sin(5.5 * t), 1.1),
          kr((t) => ar(t, 0.05, 1.5) * (0.8 + 0.2 * Math.sin(TAU * 9 * t + ch))),
        )
        const stone = modal(rocks, ch)
        return (t) =>
          crack(t) * 0.85 +
          sub(t) * 1.3 +
          shock(t) * 0.55 +
          debris(t) * falling(t) * debrisEnv(t) * 0.45 +
          rumble(t) * 0.5 +
          stone(t)
      },
      { drive: 1.8 },
    )
  },

  sfx_env_tile_shift: (s, v) => {
    const ticks = grainModes({
      seed: s,
      count: 7,
      t0: 0.02,
      t1: 0.34,
      hz: [600, 2400],
      decay: [60, 140],
      amp: [0.08, 0.2],
      spread: 0.6,
    })
    return render(
      0.46,
      (ch) => {
        const cs = s + ch * N
        const e = kr((t) => bell(t / 0.46, 0.9))
        const grind = band(cs, [1.2, 1.5, 1][v % 3], (t) => glide(980, 260, t / 0.46))
        // Stone on stone sticks and slips: the grind comes in pulses.
        const slip = kr((t) => 0.5 + 0.5 * Math.abs(Math.sin(TAU * 27.5 * t)) ** 0.6)
        const clunk = thump([105, 92, 118][v % 3], 36, 0.2, 11, 1.8)
        const rubble = mul(
          lowNoise(cs + 1, (t) => glide(460, 110, t / 0.46)),
          dec(7.5),
        )
        const stone = modal(ticks, ch)
        return (t) => grind(t) * e(t) * slip(t) * 0.55 + clunk(t) * 0.75 + rubble(t) * 0.45 + stone(t)
      },
      { drive: 1.2 },
    )
  },

  sfx_env_grapple_hook: (s, v) => {
    const latch = metalModes({
      base: [2950, 3280][v % 2],
      ratios: [1, 1.47, 2.31],
      seed: s,
      decay: 36,
      decayK: 0.4,
      amp: 0.4,
      spread: 0.4,
    })
    return render(0.58, (ch) => {
      const cs = s + ch * N
      const e = kr((t) => bell((t / 0.58) ** 0.8))
      const cable = band(cs, 3.2, (t) => glide(1100, 6800, t / 0.58))
      const flutter = kr((t) => 0.7 + 0.3 * Math.sin(TAU * 88 * t))
      const hum = osc((t) => glide(240, 720, t / 0.58) * (ch ? 1.005 : 0.995))
      const clink = modal(latch, ch)
      return (t) => cable(t) * e(t) * flutter(t) * 0.6 + hum(t) * e(t) * 0.14 + clink(t)
    })
  },

  sfx_ui_click_confirm: (s, v) => {
    const f = [1568, 1760][v % 2]
    return render(
      0.09,
      () => {
        const a = osc(f)
        const b = osc(f * 2)
        const d = dec(58)
        const tick = mul(highNoise(s, 5000), dec(500))
        return (t) => (a(t) * 0.42 + b(t) * 0.18) * d(t) + tick(t) * 0.05
      },
      { fadeOut: 0.004, width: 0 },
    )
  },

  sfx_ui_skill_ready: () => {
    const modes: Mode[] = [
      { hz: 880, amp: 0.34, decay: 9.5 },
      { hz: 881.8, amp: 0.2, decay: 9, pan: 0.5 },
      { hz: 1318.5, amp: 0.36, decay: 7.2, at: 0.075, pan: -0.3 },
      { hz: 1321.5, amp: 0.2, decay: 7, at: 0.075, pan: 0.4 },
      { hz: 2637, amp: 0.14, decay: 9, at: 0.075 },
      { hz: 3955.5, amp: 0.05, decay: 12, at: 0.075, pan: 0.3 },
    ]
    return render(0.55, (ch) => modal(modes, ch))
  },

  sfx_cutscene_whoosh: (s, v) => {
    const dur = 0.75
    const pk = [3400, 2800][v % 2]
    const dir = v % 2 ? 1 : -1
    return render(dur, (ch) => {
      const cs = s + ch * N
      const pan = panSweep(ch, -0.8 * dir, 0.8 * dir, dur)
      const e = kr((t) => bell(t / dur, 1.2))
      const f: Gen = (t) => {
        const u = t / dur
        return u < 0.45 ? glide(260, pk, u / 0.45) : glide(pk, 180, (u - 0.45) / 0.55)
      }
      const air = band(cs, 1, f)
      const wide = lowNoise(cs + 1, (t) => f(t) * 0.5)
      const hiss = highNoise(cs + 2, 6500)
      const sub = osc((t) => glide(95, 36, t / dur))
      return (t) => {
        const a = e(t)
        return (air(t) * 0.7 + wide(t) * 0.5 + hiss(t) * a * 0.15) * a * pan(t) + sub(t) * a * 0.4
      }
    })
  },
}

export function synthSfx(slot: SfxSlot, variant: number): Pcm {
  level = LOUD[slot]
  return SFX[slot]((hash(slot) + variant * 977) >>> 0, variant)
}

export type ExtraSound = 'step' | 'rise'

/** Sounds that are not slots: the footstep and the riser used by cutscenes. */
export function synthExtra(name: ExtraSound): Pcm {
  const s = hash(name)
  level = LOUD[name]
  if (name === 'step') {
    return render(
      0.13,
      (ch) => {
        const cs = s + ch * N
        const heel = thump(175, 62, 0.05, 36, 1.6)
        const grit = mul(
          band(cs, 1, (t) => glide(3200, 700, t / 0.11)),
          dec(45),
        )
        const sole = mul(lowNoise(cs + 1, 320), dec(32))
        return (t) => heel(t) * 0.6 + grit(t) * 0.2 + sole(t) * 0.28
      },
      {},
    )
  }
  return render(
    1.15,
    (ch) => {
      const cs = s + ch * N
      const build = kr((t) => (t / 1.15) ** 1.85)
      const air = band(cs, 2.2, (t) => glide(260, 6800, t / 1.15))
      const top = highNoise(cs + 1, (t) => glide(8600, 2200, t / 1.15))
      const a = osc((t) => glide(55, 220, t / 1.15) * (ch ? 1.004 : 0.996))
      const b = osc((t) => glide(110, 440, t / 1.15) * (ch ? 0.996 : 1.004))
      return (t) => (air(t) * 0.5 + top(t) * 0.2 + a(t) * 0.36 + b(t) * 0.14) * build(t)
    },
    { fadeOut: 0.03 },
  )
}

// ---------------------------------------------------------------- fallback music
// Only used for a BGM slot that has no file in public/assets/bgm (or whose file
// failed to decode). Mono, 24 kHz: a placeholder, not a soundtrack.
export function synthBgm(slot: BgmSlot): { data: Float32Array; sr: number } {
  const sr = 24000
  const bpm = {
    bgm_phase1_duel: 96,
    bgm_chase_intermission: 134,
    bgm_phase2_colossal: 152,
    bgm_victory_ambient: 72,
  }[slot]
  const beat = 60 / bpm
  const totalBeats = slot === 'bgm_victory_ambient' ? 24 : 32
  const len = Math.round(sr * beat * totalBeats)
  const data = new Float32Array(len)
  const scale = [0, 2, 5, 7, 9, 12, 14, 17]
  const melody = [0, 2, 3, 5, 4, 2, 1, 3, 0, 1, 2, 6, 5, 3, 2, 1]
  const vicMelody = [0, 4, 5, 2, 3, 5, 7, 4, 2, 0, 3, 4]
  const rng = makeRng(
    slot === 'bgm_phase1_duel' ? 101 : slot === 'bgm_chase_intermission' ? 202 : slot === 'bgm_phase2_colossal' ? 303 : 404,
  )
  let noise = 0
  let air = 0
  for (let i = 0; i < len; i++) {
    const t = i / sr
    const b = t / beat
    const k = Math.floor(b)
    const u = (b - k) * beat
    const r = rng()
    noise = noise * 0.93 + 0.07 * r
    air = air * 0.97 + 0.03 * r
    let v = 0
    if (slot === 'bgm_victory_ambient') {
      const mIdx = Math.floor(b * 0.5) % vicMelody.length
      const u2 = (b * 0.5 - Math.floor(b * 0.5)) * beat * 2
      const hz = 220 * 2 ** (scale[vicMelody[mIdx]] / 12)
      const ph = TAU * hz * u2
      const chime =
        (Math.sin(ph) * 0.55 + Math.sin(ph * 2.0) * 0.25 + Math.sin(ph * 3.01) * 0.12) *
        Math.exp(-u2 * 2.4) *
        Math.min(1, u2 * 140)
      const pad =
        (Math.sin(TAU * 110 * t) * 0.36 +
          Math.sin(TAU * 165 * t + 0.4) * 0.28 +
          Math.sin(TAU * 220 * t + 1.1) * 0.18 +
          Math.sin(TAU * 329.6 * t + 0.2) * 0.1) *
        (0.55 + 0.45 * Math.sin(TAU * (t / (beat * 12))))
      v = pad * 0.34 + chime * 0.24 + air * 0.12
    } else {
      const pitch = 110 * 2 ** (scale[melody[(k + (k >= 16 ? 3 : 0)) % 16]] / 12)
      const phase = TAU * pitch * u
      const pluck =
        Math.sin(phase + 2.5 * Math.sin(phase * 2.01) * Math.exp(-u * 18)) *
        Math.exp(-u * 6.8) *
        Math.min(1, u * 300)
      const drum = Math.sin(TAU * (48 * u + 2.2 * (1 - Math.exp(-u * 34)))) * Math.exp(-u * 16)
      const sub = Math.sin(TAU * 55 * t) * (0.46 - 0.4 * Math.cos((b * Math.PI) / 2))
      const bow =
        Math.sin(phase * 2 + 0.42 * Math.sin(phase * 4) + 0.16 * Math.sin(t * 28)) *
        Math.sin(Math.PI * (b - k))
      const rush = noise * (0.18 + 0.38 * Math.sin((Math.PI * b) / 4) ** 2)
      if (slot === 'bgm_phase1_duel') {
        v = 0.31 * pluck + 0.22 * drum * (k % 2 ? 0.35 : 1) + 0.12 * sub + 0.06 * air
      } else if (slot === 'bgm_chase_intermission') {
        const snare = k % 2 === 1 ? noise * Math.exp(-u * 26) * 0.32 : 0
        v = 0.26 * pluck + 0.32 * drum + snare + rush * 0.85 + 0.11 * bow
      } else {
        const ominous = Math.sin(TAU * 36.7 * t) * (0.35 + 0.25 * Math.sin(t * 1.4))
        v = 0.28 * bow + 0.3 * sub + 0.24 * ominous + 0.33 * drum + 0.11 * pluck
      }
    }
    data[i] = v * Math.min(1, i / 280, (len - i) / 280)
  }
  return { data, sr }
}

// ---------------------------------------------------------------- job stream
// The worker and the main-thread fallback both walk this list, one message per
// sound, so buffers reach the engine as they are finished.
export type SynthMsg =
  | { kind: 'sfx'; id: SfxSlot; variants: Pcm[] }
  | { kind: 'extra'; id: ExtraSound; pcm: Pcm }
  | { kind: 'ir'; pcm: Pcm }
  | { kind: 'bgm'; id: BgmSlot; data: Float32Array; sr: number }
  | { kind: 'done'; ms: number }

export const SFX_SLOTS = (Object.keys(COMBAT_AUDIO_SLOTS) as (BgmSlot | SfxSlot)[]).filter(
  (id): id is SfxSlot => COMBAT_AUDIO_SLOTS[id].category !== 'bgm',
)

export function* synthJobs(
  bgm: readonly BgmSlot[],
  contextRate: number,
  now: () => number = Date.now,
): Generator<SynthMsg> {
  const t0 = now()
  yield { kind: 'ir', pcm: reverbIR(contextRate) }
  yield { kind: 'extra', id: 'step', pcm: synthExtra('step') }
  for (const id of SFX_SLOTS) {
    const variants: Pcm[] = []
    for (let v = 0; v < COMBAT_AUDIO_SLOTS[id].variants; v++) variants.push(synthSfx(id, v))
    yield { kind: 'sfx', id, variants }
  }
  yield { kind: 'extra', id: 'rise', pcm: synthExtra('rise') }
  for (const id of bgm) yield { kind: 'bgm', id, ...synthBgm(id) }
  yield { kind: 'done', ms: now() - t0 }
}

export function transferables(m: SynthMsg): ArrayBuffer[] {
  const of = (p: Pcm) => [p.l.buffer as ArrayBuffer, p.r.buffer as ArrayBuffer]
  if (m.kind === 'sfx') return m.variants.flatMap(of)
  if (m.kind === 'extra' || m.kind === 'ir') return of(m.pcm)
  if (m.kind === 'bgm') return [m.data.buffer as ArrayBuffer]
  return []
}
