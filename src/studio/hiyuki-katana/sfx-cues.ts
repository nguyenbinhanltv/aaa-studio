// Procedural sound for HIYUKI's katana skill, cue by cue on the clip frames of the effects (src/studio/hiyuki-katana/fx.ts).
// Synthesized with src/audio/dsp.ts only, no audio files. The same table renders in the browser (sfx.ts) and offline to
// WAV for audition (tools/audio/hiyuki-katana.mjs).
import { ar, at, band, bell, crackle, glide, lowNoise, metalModes, modal, osc, panSweep, swell, thump, type Ch, type Gen, type RenderOpts } from "../../audio/dsp";
import { CUT_BORN, DOME_SWEEPS } from "./timing";

export type Cue = { id: string; f: number; sec: number; o: RenderOpts; make: (ch: Ch) => Gen };

/** A blade swish leading into contact `lead` seconds later, then a bright steel ring. */
function slash(id: string, f: number, lead: number, pitch: number, dir: number, seed: number, loud: number, ring = 1): Cue {
  return {
    id, f: f - lead * 30, sec: lead + 0.75, o: { loud, drive: 1.4, width: 0.7, fadeOut: 0.05 },
    make: (ch) => {
      const move = panSweep(ch, -0.5 * dir, 0.5 * dir, lead + 0.05);
      const centre = (t: number) => t <= lead ? glide(290, pitch, t / lead) : glide(pitch, 260, (t - lead) / 0.09);
      const hiss = band(seed + ch, 1.3, (t) => centre(t) * 2.6);
      const rush = band(seed + 5 + ch, 0.8, (t) => centre(t) * 0.4);
      const steel = modal(metalModes({ base: pitch, ratios: [1, 1.5, 2.71, 4.02, 5.3], seed, decay: 6.8, tilt: 0.8, spread: 0.45, at: lead }), ch);
      const shimmer = band(seed + 11 + ch, 3, (t) => glide(7200, 3600, (t - lead) / 0.4));
      const frost = band(seed + 13 + ch, 1.8, t => glide(5100, 1700, t / .22));
      const grain = crackle(seed + 21 + ch, 64, 173);
      const bite = band(seed + 31 + ch, 0.92, t => glide(2700, 480, (t - lead) / 0.042));
      return (t) => {
        const d = t - lead;
        const air = d < 0 ? (t / lead) ** 1.7 : Math.exp(-d * 22);
        const pan = move(t);
        const crystals = d > 0 ? frost(t) * (0.12 + grain(t)) * ar(d, .012, 8) : 0;
        const edge = 0.61 * bite(t) * ar(d, 0.0015, 54) + 0.17 * steel(t) + (d > 0 ? 0.19 * shimmer(t) * Math.exp(-d * 12) : 0);
        return pan * air * (0.8 * rush(t) + 0.31 * hiss(t)) +
          ring * edge + 0.42 * crystals;
      };
    },
  };
}
/** A low impact: thump, a crack of noise and a tail. */
function boom(id: string, f: number, sec: number, loud: number, low: number, seed: number, crack = 1): Cue {
  return {
    id, f, sec, o: { loud, drive: 1.7, width: 0.75, fadeOut: 0.1 },
    make: (ch) => {
      const core = thump(low * 2.2, low, 0.12, 4.5, 1.6);
      const blast = band(seed + ch, 0.7, (t) => glide(6000, 700, t / 0.25));
      const rumble = lowNoise(seed + 3 + ch, (t) => glide(320, 60, t / sec));
      const ring = modal(metalModes({ base: 1320, ratios: [1, 2.32, 3.9, 5.6], seed, decay: 2.4, tilt: 0.7, spread: 0.5 }), ch);
      const splinters = crackle(seed + 33 + ch, 88, 176);
      const fracture = band(seed + 29 + ch, 1.6, t => glide(5600, 1400, t / 0.36));
      const undertone = thump(low * 5, low * 1.97, 0.062, 9, 1);
      return t => 0.75 * core(t) + 0.26 * undertone(t)
        + crack * (ar(t, 0.001, 16) * 0.85 * blast(t) + ar(t, 0.009, 6) * fracture(t) * (0.18 + splinters(t)))
        + ar(t, 0.02, 2.8) * 0.48 * rumble(t) + 0.064 * ring(t);
    },
  };
}
/** Glassy tinkles: many short high modal pings scattered over `sec`. */
function tinkles(id: string, f: number, sec: number, loud: number, n: number, seed: number, base = 2600): Cue {
  return {
    id, f, sec, o: { loud, width: 0.9, fadeOut: 0.2 },
    make: (ch) => {
      const pings: Gen[] = [];
      let s = seed;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < n; k++) {
        const t0 = r() ** 1.3 * sec * 0.85;
        pings.push(at(t0, modal(metalModes({ base: base * (0.7 + r() * 1.2), ratios: [1, 2.76, 5.4], seed: seed + k, decay: 18 + r() * 20, tilt: 0.6, spread: 0.3 }), ch)));
      }
      return (t) => pings.reduce((a, g) => a + g(t), 0) * 0.35 * (1 - t / sec);
    },
  };
}
function whoosh(id: string, f: number, sec: number, loud: number, from: number, to: number, seed: number, circle = false): Cue {
  return {
    id, f, sec, o: { loud, width: 0.85, fadeOut: 0.08 },
    make: (ch) => {
      const air = band(seed + ch, 0.9, (t) => glide(from, to, t / sec));
      const hi = band(seed + 7 + ch, 2, (t) => glide(from * 4, to * 3, t / sec));
      const pan = circle ? (t: number) => 0.6 + 0.4 * Math.sin(t * 14 + (ch ? Math.PI : 0)) : () => 1;
      return (t) => swell(t / sec, 0.55, 1.4, 1.8) * pan(t) * (0.7 * air(t) + 0.3 * hi(t));
    },
  };
}

/** Three phrases of overlapping sweeps. Internal accents use the same frame table as the arc heads. */
function domePhrase(id: string, start: number, count: number, loud: number): Cue {
  const sweeps = DOME_SWEEPS.slice(start, start + count);
  const f = sweeps[0].f - 3;
  const sec = (sweeps[count - 1].f - f) / 30 + 0.28;
  return {
    id, f, sec, o: { loud, drive: 1.15, width: 0.95, fadeOut: 0.08 },
    make: (ch) => {
      const strokes = sweeps.map((s, j) => {
        const k = start + j, seed = 510 + k * 21;
        const dir = k % 2 ? -1 : 1;
        const pan = panSweep(ch, -0.71 * dir, 0.71 * dir, 0.15);
        const pitch = [880, 1319, 986, 1175, 1480, 1319, 1760, 1976][k];
        const wind = band(seed + ch, 1.1, t => glide(320, pitch, t / 0.12));
        const ice = band(seed + 5 + ch, 2.3, t => glide(6400, 1800, t / 0.18));
        const ring = modal(metalModes({ base: pitch, ratios: [1, 2.14, 3.7, 5.73], decay: 15, seed, at: 0.1, tilt: 0.9 }), ch);
        return at((s.f - 3 - f) / 30, t => {
          const flow = swell(t / 0.2, 0.5, 1.8, 2);
          return pan(t) * (flow * (0.71 * wind(t) + 0.28 * ice(t)) + 0.125 * ring(t));
        });
      });
      return t => strokes.reduce((sum, stroke) => sum + stroke(t), 0);
    },
  };
}

/** Short cutting edges after the white flash. Each contact has its own direction and double fracture. */
function latticeCut(f: number, k: number): Cue {
  const seed = 901 + k * 37, dir = k % 2 ? 1 : -1;
  const pitch = [1110, 1976, 1480, 2217, 1661, 1319, 2489][k % 7] * (k < 7 ? 1 : 1.12);
  const accent = k < 3 || k === CUT_BORN.length - 1;
  return {
    id: "space-cut-" + k, f: f - 0.6, sec: 0.24, o: { loud: accent ? -23 : -26, width: 0.86, drive: 1.35, fadeOut: 0.06 },
    make: ch => {
      const pan = panSweep(ch, -0.64 * dir, 0.64 * dir, 0.066);
      const zip = band(seed + ch, 1.6, t => glide(7800, 680, t / 0.08));
      const snap = band(seed + 2 + ch, 0.85, pitch * 1.3);
      const edge = modal(metalModes({ base: pitch, ratios: [1, 1.49, 2.82, 4.59], seed, decay: 23, spread: 0.55, at: 0.02 }), ch);
      return t => {
        const d = t - 0.02;
        const attack = ar(d, 0.001, 78) + 0.42 * ar(d - 0.009 - (k % 4) * 0.002, 0.001, 110);
        return pan(t) * (0.5 * zip(t) * swell(t / 0.096, 0.21) + 0.8 * snap(t) * attack + 0.13 * edge(t));
      };
    },
  };
}

export const CUES: Cue[] = [
  slash("cut1", 17.5, 0.128, 1030, 1, 11, -17),
  slash("cut2", 28, 0.097, 1460, -1, 23, -16),
  tinkles("orbit", 29, 0.5, -30, 10, 31, 3400),
  whoosh("spin", 41, 0.58, -19, 230, 960, 41, true),
  boom("spin-burst", 53, 0.55, -18, 70, 53, 0.8),
  slash("sliver", 59, 0.06, 2100, 1, 59, -26, 0.5),
  {
    id: "pop", f: 70.5, sec: 0.38, o: { loud: -21, width: 0.6, fadeOut: 0.1 },
    make: (ch) => {
      const core = thump(180, 60, 0.08, 8, 1.2);
      const air = band(69 + ch, 0.8, (t) => glide(900, 2400, t / 0.3));
      return (t) => 0.7 * core(t) + 0.5 * air(t) * bell(t / 0.32);
    },
  },
  {
    id: "ice-charge", f: 72, sec: 0.48, o: { loud: -21, width: 0.85, fadeOut: 0.045 },
    make: (ch) => {
      const crack = crackle(72 + ch, 70, 220);
      const glass = band(80 + ch, 2.5, (t) => glide(1800, 6200, t / 0.48));
      const hum = osc((t) => glide(147, 295, t / 0.48));
      const hum2 = osc((t) => glide(223, 444, t / 0.48));
      const inward = band(103 + ch, 1, t => glide(190, 1500, t / 0.48));
      return t => swell(t / 0.48, 0.79, 1.2, 1.8) *
        (0.5 * glass(t) * (0.15 + crack(t)) + 0.11 * (hum(t) + 0.6 * hum2(t)) + 0.48 * inward(t));
    },
  },
  slash("iai-draw", 88, 0.082, 1690, -1, 87, -17.5),
  boom("iai-boom", 88, 1.28, -14.7, 53, 88, 1.17),
  tinkles("iai-sparks", 89, 0.71, -26, 17, 89, 2580),
  whoosh("ground-slash", 94, 0.35, -28, 2500, 900, 94),
  {
    id: "gather", f: 122, sec: 1.35, o: { loud: -24, width: 0.9, fadeOut: 0.12 },
    make: (ch) => {
      const drone = lowNoise(122 + ch, (t) => glide(90, 260, t / 1.35));
      const tone = osc((t) => glide(110, 165, t / 1.35));
      const air = band(130 + ch, 1.2, (t) => glide(600, 2400, t / 1.35));
      return (t) => swell(t / 1.35, 0.85, 1.1, 3) * (0.5 * drone(t) + 0.2 * tone(t) + 0.35 * air(t));
    },
  },
  tinkles("gather-bells", 124, 1.2, -31, 14, 124, 1900),
  whoosh("crescent-a", 131, 0.3, -30, 700, 2200, 131),
  whoosh("crescent-b", 143, 0.3, -30, 800, 2400, 143),
  whoosh("crescent-c", 151, 0.25, -29, 900, 2600, 151),
  whoosh("star-lead", 155, 0.19, -24, 400, 3000, 155),
  boom("starburst", 160.5, 0.82, -14, 64, 159, 1.27),
  whoosh("dome", 163, 1.17, -24, 270, 850, 163, true),
  tinkles("dome-sparkle", 165, 1.1, -26, 33, 165, 2950),
  domePhrase("dome-cut-1", 0, 3, -20),
  domePhrase("dome-cut-2", 3, 3, -19),
  domePhrase("dome-cut-3", 6, 2, -18),
  {
    id: "implode", f: 196, sec: 0.145, o: { loud: -20, width: 0.6, fadeOut: 0.01 },
    make: (ch) => {
      const air = band(196 + ch, 0.8, (t) => glide(300, 3500, t / 0.17));
      return t => swell(t / 0.145, 0.88, 1.9, 1) * air(t);
    },
  },
  boom("flash", 201, 1.61, -12.85, 47, 201, 1.21),
  ...CUT_BORN.map(latticeCut),
  {
    id: "crystal", f: 227.5, sec: 1.35, o: { loud: -23, width: 0.8, fadeOut: 0.1 },
    make: (ch) => {
      const crack = crackle(226 + ch, 120, 160);
      const glass = band(230 + ch, 2, t => glide(5480, 1750, t / 1.32));
      const grind = band(243 + ch, 1.8, t => glide(1450, 380, t / 1.23));
      const shards = crackle(234 + ch, 31, 103);
      return t => ar(t, 0.005, 2.45) * (glass(t) * (0.09 + crack(t)) + grind(t) * shards(t) * 1.4);
    },
  },
  tinkles("crumble", 229, 1.97, -24, 48, 229, 1720),
];
