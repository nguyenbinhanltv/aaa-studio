// Procedural sound for HIYUKI's katana skill, cue by cue on the clip frames of the effects (src/studio/hiyuki-katana/fx.ts).
// Synthesized with src/audio/dsp.ts only, no audio files. The same table renders in the browser (sfx.ts) and offline to
// WAV for audition (tools/audio/hiyuki-katana.mjs).
import { ar, at, band, bell, crackle, glide, lowNoise, metalModes, modal, osc, panSweep, swell, thump, type Ch, type Gen, type RenderOpts } from "../../audio/dsp";
import { CUT_BORN } from "./timing";

export type Cue = { id: string; f: number; sec: number; o: RenderOpts; make: (ch: Ch) => Gen };

/** A blade swish leading into contact `lead` seconds later, then a bright steel ring. */
function slash(id: string, f: number, lead: number, pitch: number, dir: number, seed: number, loud: number, ring = 1): Cue {
  const spatial = id.startsWith("space-cut-");
  return {
    id, f: f - lead * 30, sec: lead + (spatial ? 0.43 : 0.9), o: { loud, drive: 1.4, width: 0.7, fadeOut: 0.05 },
    make: (ch) => {
      const move = panSweep(ch, -0.5 * dir, 0.5 * dir, lead + 0.05);
      const centre = (t: number) => glide(420, pitch, t / lead);
      const hiss = band(seed + ch, 1.3, (t) => centre(t) * 2.6);
      const rush = band(seed + 5 + ch, 0.8, (t) => centre(t) * 0.4);
      const steel = modal(metalModes({ base: pitch, ratios: [1, 1.5, 2.71, 4.02, 5.3], seed, decay: spatial ? 13 : 7, tilt: 0.8, spread: 0.45, at: lead }), ch);
      const shimmer = band(seed + 11 + ch, 3, (t) => glide(7200, 3600, (t - lead) / 0.4));
      const frost = band(seed + 13 + ch, 1.8, t => glide(5100, 1700, t / .22));
      const grain = crackle(seed + 21 + ch, 48, 185);
      return (t) => {
        const d = t - lead;
        const air = d < 0 ? (t / lead) ** 1.7 : Math.exp(-d * 22);
        const pan = move(t);
        const crystals = d > 0 && !spatial ? frost(t) * (0.12 + grain(t)) * ar(d, .012, 8) : 0;
        const edge = 0.22 * steel(t) + (d > 0 ? 0.19 * shimmer(t) * Math.exp(-d * 12) : 0);
        return pan * air * (0.66 * rush(t) + 0.24 * hiss(t)) +
          (spatial ? 0.52 + 0.6 * pan : 1) * ring * edge + 0.23 * crystals;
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
      return (t) => 0.8 * core(t) + crack * ar(t, 0.002, 9) * 0.7 * blast(t) + ar(t, 0.02, 2.2) * 0.45 * rumble(t) + 0.1 * ring(t);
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

export const CUES: Cue[] = [
  slash("cut1", 17, 0.14, 1250, 1, 11, -17),
  slash("cut2", 27.5, 0.1, 1480, -1, 23, -17),
  tinkles("orbit", 29, 0.5, -30, 10, 31, 3400),
  whoosh("spin", 41, 0.62, -20, 300, 1400, 41, true),
  boom("spin-burst", 53, 0.55, -18, 70, 53, 0.8),
  slash("sliver", 59, 0.06, 2100, 1, 59, -26, 0.5),
  {
    id: "pop", f: 69, sec: 0.45, o: { loud: -21, width: 0.6, fadeOut: 0.1 },
    make: (ch) => {
      const core = thump(180, 60, 0.08, 8, 1.2);
      const air = band(69 + ch, 0.8, (t) => glide(900, 2400, t / 0.3));
      return (t) => 0.7 * core(t) + 0.5 * air(t) * bell(t / 0.32);
    },
  },
  {
    id: "ice-charge", f: 72, sec: 0.58, o: { loud: -20, width: 0.85, fadeOut: 0.15 },
    make: (ch) => {
      const crack = crackle(72 + ch, 70, 220);
      const glass = band(80 + ch, 2.5, (t) => glide(3000, 7000, t / 0.58));
      const hum = osc((t) => glide(220, 440, t / 0.58));
      const hum2 = osc((t) => glide(331, 662, t / 0.58));
      return (t) => swell(t / 0.58, 0.67, 1.5, 2.2) * (0.5 * glass(t) * (0.15 + crack(t)) + 0.16 * (hum(t) + 0.6 * hum2(t)));
    },
  },
  slash("iai-draw", 87, 0.05, 1760, -1, 87, -16),
  boom("iai-boom", 88, 1.1, -13, 55, 88, 1),
  tinkles("iai-sparks", 89, 0.45, -27, 16, 89, 4200),
  whoosh("ground-slash", 94, 0.35, -28, 2500, 900, 94),
  {
    id: "gather", f: 122, sec: 1.35, o: { loud: -22, width: 0.9, fadeOut: 0.12 },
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
  whoosh("star-lead", 155, 0.14, -24, 400, 3000, 155),
  boom("starburst", 159.5, 0.9, -14, 62, 159, 1),
  whoosh("dome", 163, 1.2, -21, 350, 1100, 163, true),
  tinkles("dome-sparkle", 165, 1.1, -26, 33, 165, 2950),
  slash("dome-cut-1", 168, 0.12, 1180, 1, 168, -20),
  slash("dome-cut-2", 182, 0.12, 1320, -1, 182, -20),
  slash("dome-cut-3", 196, 0.1, 1050, 1, 196, -19),
  {
    id: "implode", f: 196, sec: 0.17, o: { loud: -20, width: 0.6, fadeOut: 0.01 },
    make: (ch) => {
      const air = band(196 + ch, 0.8, (t) => glide(300, 3500, t / 0.17));
      return (t) => (t / 0.17) ** 3 * air(t);
    },
  },
  boom("flash", 201, 1.8, -11, 45, 201, 1),
  ...CUT_BORN.map((f, k) => slash("space-cut-" + k, f, 0.03, 1500 + ((k * 337) % 900), k % 2 ? 1 : -1, 300 + k, -23 - (k % 3), 0.82)),
  {
    id: "crystal", f: 226, sec: 0.6, o: { loud: -22, width: 0.8, fadeOut: 0.1 },
    make: (ch) => {
      const crack = crackle(226 + ch, 120, 160);
      const glass = band(230 + ch, 1.8, 5200);
      return (t) => ar(t, 0.005, 5) * glass(t) * (0.2 + crack(t));
    },
  },
  tinkles("crumble", 229, 1.9, -24, 55, 229, 1950),
];
