// Showcase capture mode: ?showcase=1&ratio=16x9 (or 9x16).
//
// The page stops driving itself. A capture script (scripts/render-trailer.mjs)
// waits for window.__showcaseReady, then calls window.__stepFrame(1 / 60) once
// per video frame; each call advances the whole game by exactly that much and
// renders one frame. Nothing reads the wall clock, Math.random is seeded, and
// CSS animations are stepped on the same clock, so two runs give the same film.
// An auto-pilot plays the fight; every sound it triggers is logged with its
// frame time and rendered offline afterwards (window.__renderShowcaseAudio).
import { Vector3 } from "three";
import { capture, renderCues, type Cue } from "./sound";
import { clipInfo } from "./actors";
import { VICTORY } from "./cinematics";

const query = new URLSearchParams(location.search);
export const showcase =
  query.get("showcase") === "1"
    ? { portrait: query.get("ratio") === "9x16", seconds: 35, fps: 60 }
    : null;

declare global {
  interface Window {
    __showcaseReady: Promise<void>;
    __stepFrame(dt: number): number;
    __getAudioCueLog(): Cue[];
    __renderShowcaseAudio(seconds?: number): Promise<string>;
    __showcaseTrace(): { t: number; note: string }[];
  }
}

// mulberry32: small, fast, and good enough for sparks and crits.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
let ready = () => {};
if (showcase) {
  Math.random = seeded(0x5eed);
  capture.on = true;
  document.documentElement.classList.add(
    "showcase",
    showcase.portrait ? "portrait" : "landscape",
  );
  window.__showcaseReady = new Promise<void>((resolve) => (ready = resolve));
}

// CSS transitions and keyframe animations run on the document timeline, which
// follows the wall clock. Hold each one paused and move it by hand instead.
const held = new WeakSet<Animation>();
function stepStyles(ms: number) {
  for (const a of document.getAnimations()) {
    if (held.has(a)) a.currentTime = Number(a.currentTime ?? 0) + ms;
    else {
      // New this frame (a class was just toggled): it starts from zero.
      held.add(a);
      a.pause();
      a.currentTime = 0;
    }
  }
}

// What the auto-pilot can see and touch. main.ts builds it over its own state.
export type Rig = {
  press(action: "attack" | "Shift" | "E" | "Q" | "F" | "R"): void;
  keys: Set<string>;
  hero: Vector3;
  boss: Vector3;
  busy(): boolean;
  face(): void;
  readonly state: string;
  readonly p: number;
  readonly duration: number;
  readonly serial: number;
  readonly counter: number;
  readonly phase: number;
  readonly cut: boolean;
  attackTime: number;
  parry: boolean;
  life: number;
  hp: number;
  charge: number;
  locked: boolean;
  test: boolean;
};
type Step = {
  at?: number;
  wait?: number;
  when?: () => boolean;
  run(): boolean | void;
  note?: string;
};
const PRE = 2,
  // Health the construct opens on: what the first half of the script deals,
  // on top of the 50 % at which phase two begins.
  OPENING = 89500,
  HOLD = -99;

// The 35-second fight. Times are video seconds; the film opens at 0, after
// PRE seconds of fight nobody sees. A step runs once its time has come and its
// condition holds, and the steps run strictly in order.
export function autopilot(g: Rig) {
  let t = -PRE,
    cursor = 0,
    since = -PRE,
    mover: null | { until: number; dir(): Vector3; stop?(): boolean } = null;
  const drive = new Vector3(),
    v = new Vector3(),
    trace: { t: number; note: string }[] = [];
  const out = {
    // The construct's health cannot go below this, whatever lands.
    floor: 50400,
    // The next hit takes whatever health is left.
    execute: false,
    // Its vibration gauge wears down slowly: no break (and no finisher prompt).
    shred: 0.22,
    // The gameplay camera rides a little closer and lower than in play.
    boom: 0.86,
    pitch: 0.2,
    drive: null as Vector3 | null,
    trace,
    update,
    get time() {
      return t;
    },
  };
  const info = clipInfo as unknown as Record<
    string,
    { duration: number; cancel?: number }
  >;
  // Rin can start a new move: idle, or past the current clip's cancel point.
  const free = () =>
    !g.busy() &&
    (!g.duration ||
      (info[g.state]?.cancel !== undefined && g.p >= info[g.state].cancel!));
  const gap = () => g.hero.distanceTo(g.boss);
  const toBoss = () => v.subVectors(g.boss, g.hero).setY(0).normalize();
  // Round the construct (side = 1 is to Rin's left), closing in or backing off.
  const orbit = (side: number, inward: number) => () => {
    toBoss();
    return v.set(v.x * inward + v.z * side, 0, v.z * inward - v.x * side);
  };
  // Press until the move actually starts (an early press only sits in the buffer).
  function tap(
    action: Parameters<Rig["press"]>[0],
    o: Omit<Step, "run"> = {},
  ): Step {
    let serial = -1;
    return {
      note: action,
      ...o,
      run() {
        if (serial < 0) serial = g.serial;
        if (g.serial === serial) g.press(action);
        return g.serial !== serial;
      },
    };
  }
  function go(
    seconds: number,
    dir: () => Vector3,
    o: Omit<Step, "run"> & { sprint?: boolean; stop?: () => boolean } = {},
  ): Step {
    return {
      note: "move",
      ...o,
      run() {
        mover = { until: t + seconds, dir, stop: o.stop };
        if (o.sprint) g.keys.add("ShiftLeft");
      },
    };
  }
  const combo = (at: number): Step[] => [
    tap("attack", { at, when: free, note: "combo 1" }),
    tap("attack", { when: free, note: "combo 2" }),
    tap("attack", { when: free, note: "combo 3" }),
    tap("attack", { when: free, note: "combo 4" }),
  ];
  // The construct winds up a strike: gold rings ask for a parry, red for a dodge.
  const telegraph = (gold: boolean, o: Omit<Step, "run"> = {}): Step => ({
    note: gold ? "gold telegraph" : "red telegraph",
    ...o,
    run() {
      g.parry = gold;
      g.attackTime = 2.249;
    },
  });
  const quiet: Step = { run: () => void (g.attackTime = HOLD) };
  // Parry on the beat, then the riposte it opens.
  const parry = (): Step[] => [
    tap("attack", { when: () => g.attackTime >= 2.98, note: "PARRY" }),
    quiet,
    tap("attack", { wait: 0.48, when: () => g.counter > 0, note: "riposte" }),
  ];
  // Slip the strike at the last moment (time dilates), then punish it or not.
  const dodge = (side: number, counter: boolean): Step[] => [
    {
      when: () => g.attackTime >= 2.95,
      run: () => void (mover = { until: t + 0.2, dir: orbit(side, -0.25) }),
    },
    tap("Shift", { when: () => g.attackTime >= 3, note: "PERFECT DODGE" }),
    { run: () => void ((mover = null), (g.attackTime = HOLD)) },
    ...(counter
      ? [
          tap("attack", {
            wait: 0.7,
            when: () => g.counter > 0,
            note: "dodge counter",
          }),
        ]
      : []),
  ];
  const steps: Step[] = [
    // Before the film opens: three hits into the fight.
    tap("attack", { at: -1.2 }),
    tap("attack", { at: -0.7, when: free }),
    // 0.0 - 3.5  The hook: crossed cuts, the gold rings close, parry, riposte.
    tap("attack", { at: -0.13, when: free, note: "combo 3 (opens the film)" }),
    telegraph(true, { at: 0.42 }),
    tap("attack", { at: 0.33, when: free, note: "combo 4" }),
    ...parry(),
    go(0.85, orbit(1, -0.4), { at: 2.3, when: free }),
    // 3.5 - 12  Four-hit combo, perfect dodge, dodge counter, Resonance Skill.
    ...combo(3.5),
    telegraph(false, { wait: 0.3, when: free }),
    ...dodge(1, true),
    tap("E", { at: 7.6, when: free, note: "RESONANCE SKILL" }),
    go(0.75, orbit(-1, 0.15), { at: 8.9, when: free, sprint: true }),
    go(0.7, toBoss, {
      when: () => !mover,
      sprint: true,
      stop: () => gap() < 2.5,
    }),
    ...combo(10.3),
    // 12 - 20  Echo brings the construct to half health: phase two. Then Forte.
    {
      at: 12,
      when: free,
      note: "ECHO",
      run() {
        g.life = Math.min(g.life, 53000);
        out.floor = 0;
        g.press("Q");
      },
    },
    {
      when: () => g.phase === 2 && !g.busy(),
      note: "phase two",
      run() {
        out.floor = 900;
        g.charge = 100;
        g.attackTime = HOLD;
      },
    },
    go(0.6, toBoss, { wait: 0.1, sprint: true, stop: () => gap() < 3.1 }),
    tap("F", { at: 17, when: () => !mover && free(), note: "FORTE CIRCUIT" }),
    telegraph(false, { at: 18.7, when: free }),
    ...dodge(-1, false),
    // 20 - 30  Resonance Liberation, then the fight's last exchange.
    tap("R", { at: 20, note: "LIBERATION" }),
    telegraph(true, {
      at: 23.7,
      when: () => g.state !== "Ultimate_Liberation" && !g.cut,
    }),
    ...parry(),
    go(0.8, orbit(1, 0.1), { wait: 0.7, when: free, sprint: true }),
    go(0.6, toBoss, {
      when: () => !mover,
      sprint: true,
      stop: () => gap() < 2.5,
    }),
    ...combo(26.6),
    { when: free, run: () => void (g.charge = 100) },
    tap("F", { wait: 0.05, note: "FORTE CIRCUIT" }),
    // 30 - 35  The killing blow: every cut of the Resonance Skill opens at once.
    {
      at: 29.7,
      when: free,
      note: "final Resonance Skill",
      run: () => void (out.floor = 1),
    },
    tap("E"),
    {
      when: () => g.state === "Skill_Resonance" && g.p > 0.3,
      note: "execute",
      run: () => void ((out.floor = 0), (out.execute = true)),
    },
  ];
  // The film ends on the victory sequence's last shot: let that shot run on
  // (a slower orbit round Rin) instead of handing back to the gameplay camera.
  VICTORY.duration = 6.4;
  VICTORY.bars = [
    [0, 0.5],
    [0.15, 1],
    [6.4, 1],
  ];
  // ... and from lower down, so the gate's beam and rope stand over her.
  Object.assign(VICTORY.shots[1], {
    eye: [
      [0.9, 0.6, -4.5],
      [0.1, 0.66, -4.7],
      [-0.6, 0.72, -4.6],
    ],
    look: [[0, 1.5, 0]],
    fov: [35, 32],
    roll: -1,
  });
  // Mid-fight: Rin at arm's length, already hurt, the construct worn down.
  g.hero.set(0.35, 0, 0.95);
  g.boss.set(0, 0, -1.6);
  g.face();
  g.test = g.locked = true;
  g.parry = true;
  g.attackTime = HOLD;
  g.life = OPENING;
  g.hp = 10680;
  g.charge = 12;
  function update(dt: number) {
    capture.t = t;
    for (; cursor < steps.length; cursor++) {
      const s = steps[cursor];
      if (s.at !== undefined && t < s.at) break;
      if (s.wait !== undefined && t < since + s.wait) break;
      if (s.when && !s.when()) break;
      if (s.run() === false) break;
      since = t;
      if (s.note)
        trace.push({
          t: +t.toFixed(3),
          note: `${s.note}  (life ${Math.round(g.life)}, gap ${gap().toFixed(1)})`,
        });
    }
    if (mover && (t >= mover.until || mover.stop?.())) {
      mover = null;
      g.keys.delete("ShiftLeft");
    }
    out.drive = mover ? drive.copy(mover.dir()).setY(0).normalize() : null;
    t += dt;
  }
  return out;
}

// 16-bit PCM WAV, interleaved, peak-normalised to -1 dBFS.
function wav(buffer: AudioBuffer) {
  const channels = [0, 1].map((c) => buffer.getChannelData(c)),
    n = buffer.length,
    bytes = new DataView(new ArrayBuffer(44 + n * 4));
  let peak = 1e-6;
  for (const d of channels)
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const gain = (0.891 / peak) * 32767,
    text = (at: number, s: string) =>
      [...s].forEach((ch, i) => bytes.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  bytes.setUint32(4, 36 + n * 4, true);
  text(8, "WAVEfmt ");
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, 2, true);
  bytes.setUint32(24, buffer.sampleRate, true);
  bytes.setUint32(28, buffer.sampleRate * 4, true);
  bytes.setUint16(32, 4, true);
  bytes.setUint16(34, 16, true);
  text(36, "data");
  bytes.setUint32(40, n * 4, true);
  // A few milliseconds in, half a second out: no click at either end.
  for (let i = 0; i < n; i++) {
    const edge = Math.min(1, i / 240, (n - 1 - i) / 24000);
    for (let c = 0; c < 2; c++)
      bytes.setInt16(
        44 + i * 4 + c * 2,
        Math.round(channels[c][i] * gain * edge),
        true,
      );
  }
  return new Uint8Array(bytes.buffer);
}
function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Hand the page over to the capture script. `frame` advances and renders one
// frame; the pre-roll has already run, so the film's first frame is the next one.
export function install(
  frame: (dt: number) => void,
  pilot: ReturnType<typeof autopilot>,
) {
  let frames = 0;
  // Fades left over from loading end here; what loops (HUD glows) starts held.
  for (const a of document.getAnimations())
    if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  stepStyles(0);
  window.__stepFrame = (dt) => {
    stepStyles(dt * 1000);
    frame(dt);
    // Adopt whatever this frame started before the wall clock moves it.
    stepStyles(0);
    return ++frames;
  };
  window.__getAudioCueLog = () => capture.log.slice();
  window.__showcaseTrace = () => pilot.trace.slice();
  window.__renderShowcaseAudio = async (seconds = showcase!.seconds) =>
    base64(wav(await renderCues(capture.log, seconds)));
  ready();
}
export const PREROLL = PRE;
