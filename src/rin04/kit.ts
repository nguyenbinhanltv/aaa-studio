// Rin04 kit numbers (work/rin-express/kit/kit.json, approved with the skill plan).
// Hit frames come from the clips themselves (clips.json, the animation truth);
// power and guard per hit come from here, in the units of src/main.ts's damage table
// (boss: 100000 life, 100 guard). Approved changes: Viền Lửa's second hit is at
// frame 29 (was 22); Huyết Nhật keeps its 16 small hits and the last one at 306.
export type Move = {
  /** Clip id in Rin04.glb. */
  clip: string;
  /** Frame the swing starts. */
  wind: number;
  /** Frame the swing sound starts, when the blade's fast stretch comes later than `wind` (Rin 002): the whoosh's
   *  loudest moment (light ~110 ms, heavy ~180 ms in) lands on the blade's fastest frame. Defaults to `wind`.
   *  Several frames for a move with several fast bursts (Rin 003: A2's follow-through, A5's opening and closing). */
  cue?: number | number[];
  /** First frame the next move may start (the clip's own end for chained takes). */
  next?: number;
  /** [power, guard] per hit, in clip order. */
  hits: [number, number][];
  range: number;
  /** Thực gained when the move lands, and clusters it leaves in the target. */
  gain: number;
  mark: number;
  /** Hit-stop tier: light 0.045, heavy 0.08, cluster 0.02, ult 0.14 (s). */
  stop: number;
  /** Hit-stop per hit when the hits differ (Huyết Nhật: 0.02 per column, 0.14 on the last). */
  stops?: number[];
  /** Hit frames for takes without authored marks (the older M05 Held_Burst). */
  at?: number[];
};
const L = 0.045,
  H = 0.08;
export const KIT: Record<string, Move> = {
  A1: { clip: "A1", wind: 8, hits: [[360, 4], [580, 6]], range: 2.8, gain: 4, mark: 0, stop: L },
  A2: { clip: "A2", wind: 8, cue: [8, 31], hits: [[430, 5], [660, 7]], range: 3.2, gain: 4, mark: 1, stop: L },
  A3: { clip: "A3", wind: 12, hits: [[200, 2], [200, 2], [200, 2], [200, 2], [900, 8]], range: 4, gain: 5, mark: 2, stop: L },
  A4: { clip: "A4", wind: 10, cue: 16, hits: [[600, 7], [700, 7]], range: 3.6, gain: 4, mark: 1, stop: L },
  A5: { clip: "A5", wind: 14, cue: [0, 39], hits: [[1100, 11], [1300, 13]], range: 4, gain: 5, mark: 0, stop: H },
  // E deals damage within 3 m (milestone 4 decision; the 2.6H ring is only the marker).
  E: { clip: "E", wind: 14, next: 84, hits: [[1200, 9], [3000, 21]], range: 3, gain: 12, mark: 2, stop: H },
  F: { clip: "F", wind: 8, cue: 43, next: 62, hits: [], range: 9, gain: 0, mark: 0, stop: 0.02 },
  K: { clip: "K", wind: 12, next: 66, hits: [[1800, 18]], range: 5, gain: 0, mark: 0, stop: H },
  B1: { clip: "B1", wind: 6, next: 34, hits: [[650, 6], [650, 6]], range: 4.5, gain: 0, mark: 0, stop: L },
  B2: { clip: "B2", wind: 6, next: 38, hits: [[420, 4], [420, 4], [420, 5]], range: 5, gain: 0, mark: 0, stop: L },
  B3: { clip: "B3", wind: 8, next: 60, hits: Array.from({ length: 8 }, () => [210, 2] as [number, number]), range: 4.5, gain: 0, mark: 0, stop: L },
  B4: { clip: "B4", wind: 16, cue: 44, next: 96, hits: [[1600, 14], [2000, 16]], range: 5.5, gain: 0, mark: 0, stop: H },
  N: { clip: "N", wind: 10, next: 48, hits: [[600, 6]], range: 6, gain: 0, mark: 0, stop: 0.02 },
  C: { clip: "C", wind: 6, cue: 2, next: 40, hits: [[1350, 9], [2200, 13]], range: 5, gain: 15, mark: 2, stop: H },
  // Rin 025: no second whoosh at f12: P only plays on a landed parry, and that whoosh covered the clang's ring
  // (1.3-3.2 kHz, 200-400 ms in) by 18 dB; the clang voices the follow-through.
  P: { clip: "P", wind: 0, next: 22, hits: [[0, 0]], range: 7, gain: 15, mark: 0, stop: L },
  J: { clip: "J", wind: 6, next: 44, hits: [[1300, 12]], range: 2.6, gain: 5, mark: 1, stop: H },
  IN: { clip: "IN", wind: 8, cue: 21, next: 60, hits: [[2400, 18]], range: 4, gain: 20, mark: 2, stop: H },
  // Short Huyết Nhật from the second cast: Held_Burst, main contact at frame 103.
  // Rin 034: the blade is held still all take, so no sword whoosh at f22: the eclipse rush (peak +0.25 s) at f88 and the
  // eclipse drop (peak +0.04 s) at f101 both crest on the f103 contact, as the two fingers come down.
  Held_Burst: { clip: "Held_Burst", wind: 22, cue: [88, 101], next: 164, hits: [[15000, 60]], range: 12, gain: 0, mark: 0, stop: 0.14, at: [103] },
  R: {
    clip: "R",
    wind: 0,
    // Control returns at 6.4 s.
    next: 384,
    hits: [...Array.from({ length: 16 }, () => [450, 1] as [number, number]), [7800, 44]],
    range: 12,
    gain: 0,
    mark: 0,
    stop: 0.14,
    stops: [...Array.from({ length: 16 }, () => 0.02), 0.14],
  },
};
/** Hồi Thực: per cluster 420 power, 3 Thực; the pull ends on a 700/6 hit. */
export const RECALL = { power: 420, gain: 3, first: 24, every: 3, last: 52, finish: [700, 6] as [number, number] };
export const ECLIPSE = { seconds: 12, ultBonus: 3000 };
/** Nhật Quỹ's dial: 12 columns, one every 20 frames from the main hit (one turn in 4 s);
 *  E again (Vặn Giờ) fires the rest within 0.5 s, 15% stronger. */
export const DIAL = { columns: 12, power: 320, guard: 2, every: 20 / 60, start: 40 / 60, twist: 0.5, boost: 1.15 };
