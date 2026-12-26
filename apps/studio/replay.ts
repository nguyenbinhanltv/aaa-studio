// The studio's replay check: does a move look the same every time it is played? In fixed-step mode each drawn frame
// moves the game by exactly 1/60 s, whatever the real frame took; after `frames` steps the game holds still and the
// picture is captured (downscaled). Two runs of the same move are compared pixel by pixel. Math.random is seeded while
// a run plays and the camera comes to rest on the held pose, so what differs comes from clocks in the effects that do
// not start from the same value each run.
// Plan: docs/roadmap.md, loop 7.
// Studio v2 L7: the 16:9 frame. A picture is the largest 16:9 box in the middle of the canvas, not the whole canvas
// squeezed to 320x180: a baseline saved with the inspector open compares with the inspector folded. Studio v2 L9: the
// canvas is the viewport cell, whose size and shape follow the panels, so while fixed steps run (or hold) the picture
// is drawn at one 16:9 size, FRAME, whatever the cell (packages/core/view-size.ts fixFrame), and shown whole in the cell;
// the studio camera frames its subject in it. A baseline saved at 1366x768 compares at 1920x1080 or with the panels
// moved.
// `REV` is that frame's version, kept with every baseline (apps/studio/compare.ts): a baseline of another version is
// shown as old and not compared. `scout()` steps a move to its end without pictures, so its own frames can be chosen.
// `film()` is the clock of a recording (apps/studio/video/record.ts): the picture at a size of its own, and the game moves
// only by the steps asked for.
import { fixFrame, type Size } from "../../packages/core/view-size";
import { needPicture, withPicture } from "../../packages/renderer/covered";

const STEP = 1 / 60;
// The camera's time a frame while a run is held: its exponential ease is then at rest within a frame or two.
const HOLD = 1;
/** The seed of Math.random while fixed steps run. Studio v2 A4: a setting (the inspector's "Seed", StudioState.seed);
 *  this default keeps the baselines saved before it comparable. */
export const SEED = 0x9e3779b9;

/** Mulberry32: a small seeded generator in place of Math.random while a run plays. The effects draw from Math.random
 *  (sparks and embers in Studio Demo's content/vfx/havoc.ts and Studio Demo's runtime/effects/fx.ts, the angle of Echo Slam's fissures in src/main.ts), so seeded,
 *  each run draws the same. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** `run` with Math.random seeded from `seed`; the game's own is back after, even if the run fails. */
function seededRun<R>(seed: number, run: () => Promise<R>): Promise<R> {
  // Drawn also where a page covers the stage: a run counts drawn frames, and its pictures are of them.
  return withPicture(async () => {
    const random = Math.random;
    Math.random = seeded(seed);
    try {
      return await run();
    } finally {
      Math.random = random;
    }
  });
}
const W = 320,
  H = 180;
/** The size (device px) the picture is drawn at while fixed steps run or hold (Studio v2 L9). */
const FRAME = { width: 1280, height: 720 };
/** The version of the frame pictures are taken in. 1: the whole canvas at 320x180; 2 (L7): the 16:9 frame; 3 (L9):
 *  the fixed 1280x720 frame (pictures of version 2 differ from it by up to 0.14 changed: the old fighter's E 0.10, R 0.06);
 *  4 (Studio v3 N1): the same frame on the shared stage (apps/studio/stagekit/), so baselines saved on the old backdrop
 *  show as old. */
export const REV = 4;
/** The largest 16:9 box in the middle of a rectangle. */
function frame169(w: number, h: number) {
  const fw = Math.min(w, (h * 16) / 9),
    fh = (fw * 9) / 16;
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
}

export interface Frame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
export interface Difference {
  /** Mean absolute difference over all channels, 0..255. */
  mean: number;
  /** Share of pixels where any channel differs by more than 8/255. */
  changed: number;
}

/** `canvas`: the canvas to read, or a function giving it (a room's while one is open, Studio v2 V2). */
export function studioReplay(canvas: HTMLCanvasElement | (() => HTMLCanvasElement)) {
  const source = typeof canvas === "function" ? canvas : () => canvas;
  // Steps left before the game holds still; null: real time.
  let left: number | null = null;
  // This frame is one of the fixed steps.
  let stepping = false;
  let reached: (() => void) | null = null;
  // Fixed steps taken since the run started (holdAt, capture, scout).
  let taken = 0;
  // A scout run's look after each step: false ends it.
  let looking: ((n: number) => boolean) | null = null;
  // Studio v2 A4: the seed of the next runs.
  let seed = SEED;
  // The picture is drawn at FRAME (Studio v2 L9).
  let framed = false;
  // A film is being taken: the step asked for (null: none, the stage waits) and what tells that it is drawn; `eye`, the
  // camera's time of this frame.
  let filming: { asked: { seconds: number; drawn(): void } | null; eye: number } | null = null;
  // Its sound is being taken: the clip plays at its own speed.
  let hearing = false;
  const small = document.createElement("canvas");
  small.width = W;
  small.height = H;
  const g = small.getContext("2d", { willReadFrequently: true })!;

  /** Called once a frame before the game moves, with the real time; returns the time to move by. */
  function step(raw: number) {
    if (filming) {
      const { asked } = filming;
      filming.asked = null;
      filming.eye = asked ? STEP : 0;
      asked?.drawn();
      return asked?.seconds ?? 0;
    }
    stepping = left !== null && left > 0;
    if (framed !== (left !== null)) fixFrame((framed = left !== null) ? FRAME : null);
    if (left === null) return raw;
    // The game has moved `taken` steps: a scout looks before the next one.
    if (looking && left > 0 && !looking(taken)) left = 1;
    if (left > 0) {
      left--;
      taken++;
      if (!left) queueMicrotask(() => reached?.());
      return STEP;
    }
    return 0;
  }
  const frames = (n: number) => new Promise<void>((r) => {
    const go = () => (n-- > 0 ? requestAnimationFrame(go) : r());
    go();
  });
  /** The picture on the canvas now: its 16:9 frame at 320x180. */
  async function grab(): Promise<Frame> {
    const done = needPicture();
    await frames(2);
    done();
    const c = source(),
      f = frame169(c.width, c.height);
    g.drawImage(c, f.x, f.y, f.w, f.h, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H);
    return { width: W, height: H, data: d.data };
  }
  /** Start fixed steps now, `start()` the move, and capture the picture after `n` steps. Real time again after. */
  const capture = (start: () => void, n: number, settle = 30) => seededRun(seed, () => captureRun(start, n, settle));
  async function captureRun(start: () => void, n: number, settle: number): Promise<{ frame: Frame; still: Difference }> {
    left = n;
    taken = 0;
    const done = new Promise<void>((r) => (reached = r));
    start();
    await done;
    reached = null;
    // Held still: let the studio camera settle on the frozen pose before the picture.
    await frames(settle);
    const frame = await grab();
    // The control: the same held frame a moment later must match itself.
    await frames(10);
    const still = compare(frame, await grab());
    left = null;
    return { frame, still };
  }
  /** As `capture`, at several step counts of one run: it holds at each, takes the picture, and goes on. */
  const captureMany = (start: () => void, steps: number[], settle = 30) => seededRun(seed, () => captureManyRun(start, steps, settle));
  async function captureManyRun(start: () => void, steps: number[], settle: number): Promise<Frame[]> {
    const out: Frame[] = [];
    let at = 0;
    taken = 0;
    start();
    for (const n of [...steps].sort((a, b) => a - b)) {
      left = n - at;
      at = n;
      if (left > 0) await new Promise<void>((r) => (reached = r));
      reached = null;
      left = 0;
      await frames(settle);
      out.push(await grab());
    }
    left = null;
    return out;
  }
  /** Start fixed steps now, `start()` the move and hold after `n` steps: the game stands still there until `release()`.
   *  "Back to frame N" for a live effect source (apps/studio/vfx/adapters/game.ts). */
  let holding: Promise<void> | null = null;
  function holdAt(start: () => void, n: number): Promise<void> {
    // One that has not landed yet gives way, and ends before this one begins: its end would take this one's steps, and
    // without one it would keep the stage drawn and Math.random seeded.
    if (holding) {
      reached?.();
      return holding.then(() => holdAt(start, n));
    }
    const run = seededRun(seed, async () => {
        left = Math.max(0, n);
        taken = 0;
        const done = new Promise<void>((r) => (reached = r));
        start();
        if (n > 0) await done;
        reached = null;
      }),
      over = () => void (holding = null);
    holding = run.then(over, over);
    return run;
  }
  /** Start fixed steps, `start()` the move, and call `see(n)` after each step n until it says false (or `max` steps):
   *  no pictures, real time again after. Resolves to the steps taken. */
  const scout = (start: () => void, see: (n: number) => boolean, max = 600) =>
    seededRun(seed, async () => {
      left = max;
      taken = 0;
      looking = see;
      const done = new Promise<void>((r) => (reached = r));
      try {
        start();
        await done;
      } finally {
        looking = null;
        reached = null;
        left = null;
      }
      return taken;
    });
  /** Take a film: while `shoot` runs, the picture is drawn at `size` and nothing moves but by its `step(seconds)`, the
   *  camera and the springs included. It resolves once the frame that took the step is drawn, before the browser shows it,
   *  so the canvas can be read then. */
  const film = <R>(size: Size, shoot: (step: (seconds: number) => Promise<void>) => Promise<R>) =>
    seededRun(seed, async () => {
      const mine = (filming = { asked: null, eye: 0 } as NonNullable<typeof filming>);
      fixFrame(size);
      try {
        return await shoot((seconds) => new Promise((drawn) => (mine.asked = { seconds, drawn })));
      } finally {
        filming = null;
        fixFrame(null);
      }
    });
  /** Take the sound of a film: while `hear` runs, the clip plays at its own speed, in real time. */
  const heard = async <R>(hear: () => Promise<R>) => {
    hearing = true;
    try {
      return await withPicture(hear);
    } finally {
      hearing = false;
    }
  };
  function compare(a: Frame, b: Frame): Difference {
    let sum = 0,
      changed = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const d = [0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c]));
      sum += d[0] + d[1] + d[2];
      if (Math.max(...d) > 8) changed++;
    }
    const px = a.data.length / 4;
    return { mean: +(sum / (px * 3)).toFixed(3), changed: +(changed / px).toFixed(4) };
  }
  return {
    step,
    capture,
    captureMany,
    holdAt,
    scout,
    film,
    heard,
    /** A film is being taken, its picture or its sound. */
    get filming() {
      return !!filming || hearing;
    },
    /** Held after fixed steps: the steps taken since the move started; null otherwise. */
    get heldAt() {
      return left === 0 ? taken : null;
    },
    /** Real time again after holdAt. */
    release() {
      if (!reached) left = null;
    },
    /** Fixed steps left before the hold; null in real time. */
    get remaining() {
      return left;
    },
    grab,
    compare,
    /** Studio v2 A4: the seed of Math.random in the runs from now on (an unsigned 32-bit integer). */
    get seed() {
      return seed;
    },
    set seed(n: number) {
      seed = n >>> 0;
    },
    /** Fixed steps are on, a film's too. */
    get fixed() {
      return left !== null || !!filming;
    },
    /** The studio camera's time this frame: the fixed step while a run plays, so it eases the same way every run
     *  (the game gives it the wall clock when its own time stops, as in hit-stop); a whole second a frame while the run
     *  is held, so it comes to rest on the held pose before the picture, however long those frames took; a film's step, and
     *  nothing while the film waits; real time otherwise. */
    camera(dt: number) {
      return filming ? filming.eye : stepping ? STEP : left !== null ? HOLD : dt;
    },
  };
}
