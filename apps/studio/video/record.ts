// Clips as an MP4 (docs/planning/studio-next.md, VD1 and VD2). The stage plays them in fixed steps of a sixtieth of a second, one
// drawn frame each (replay.ts film()), and every frame goes to the encoder before the next step: none is lost however slow
// the computer is, and what moves by the frame (hair, cloth, sparks) moves as it does when the clip plays. The film shows
// the stage alone, at the clips' real speed, in the view the user has now or once round from there, on the ground of the stage
// or on none. Whatever ends it, the stage is as it was.
import * as T from "three";
import type { ShellHost } from "../project/host";
import { groundsIn } from "../../../packages/project-api/environment";
import { isStudio } from "../characters/model";
import { SaidError, t } from "../lang";
import type { Moves } from "../mount/moves";
import type { Camera, Replay, Timeline } from "../mount/parts";
import { renderHooks } from "../renderhooks";
import type { subjects } from "../subject";
import { fpsOf, type Clip } from "../timeline";
import type { Task } from "../ui/tasks";
import { encoding, RATE } from "./codec";
import { mp4, type Coded } from "./mp4";

export const SIZES = {
  "1920x1080": { width: 1920, height: 1080 },
  "1280x720": { width: 1280, height: 720 },
  "1080x1920": { width: 1080, height: 1920 },
} as const;
export type SizeId = keyof typeof SIZES;
export type Quality = "full" | "phone";
/** What stands behind the character: the stage as it is, or one colour, green for who cuts the figure out. */
export type Ground = "stage" | "black" | "green";
const PLAIN: Record<Exclude<Ground, "stage">, [r: number, g: number, b: number]> = { black: [0, 0, 0], green: [0, 0.69, 0.25] };

/** Bits a second the encoder may spend; where little changes it leaves a part. Upright less than its size says: the stage is
 *  wide, so most of the picture is floor. Below half of it a glow on dark ground comes in blocks. */
const RATES: Record<SizeId, number> = { "1920x1080": 16e6, "1280x720": 8e6, "1080x1920": 11e6 };
/** A film for a phone has that half, and stays under this (bytes) however long it is. */
const PHONE = 28e6;

/** A clip from its frame `from` to `to`, both in it, in its own rate. */
export interface Take {
  clip: Clip;
  from: number;
  to: number;
}
export interface Film {
  /** One after another; in a turn, again and again until it is round. */
  takes: Take[];
  size: SizeId;
  quality: Quality;
  ground: Ground;
  /** The camera goes once round the character in so many seconds: the film's length. */
  turn?: number;
}
export interface FilmHost {
  host: Pick<ShellHost, "scene" | "canvas">;
  replay: Pick<Replay, "film">;
  cam: Pick<Camera, "state" | "restore" | "cut">;
  tl: Pick<Timeline, "current" | "at" | "pick" | "stop" | "stopped">;
  /** What plays under the bar (mount/playback.ts): the film moves it and the bar's own settings stay as they are. */
  playback: Pick<ReturnType<typeof subjects>, "play" | "seek" | "rate">;
  /** The effects placed on the character stand there. */
  settled(): Promise<unknown>;
  /** The move that plays again and again: the boss's clips end it when they begin. */
  moves: Pick<Moves, "looped" | "loop">;
  /** Nothing of the project sounds. */
  hush(on: boolean): void;
}

/** The last frame a clip has. */
export const lastFrame = (c: Clip) => Math.round(c.dur * fpsOf(c));
const lengthOf = ({ clip, from, to }: Take) => Math.round(((to - from) * RATE) / fpsOf(clip)) + 1;
/** The film's frames. */
export const framesOf = ({ takes, turn }: Pick<Film, "takes" | "turn">) => (turn ? turn * RATE : takes.reduce((n, take) => n + lengthOf(take), 0));
/** The bits a second of this film. */
const bitrate = (film: Film) => (film.quality === "full" ? RATES[film.size] : Math.min(RATES[film.size] / 2, (PHONE * 8 * RATE) / framesOf(film)));
/** What the film shows in its frame `k`: the clip, the second in it, and whether the clip begins there. */
function shownIn({ takes }: Film) {
  const lengths = takes.map(lengthOf),
    all = lengths.reduce((a, b) => a + b);
  return (k: number) => {
    let own = k % all,
      i = 0;
    while (own >= lengths[i]) own -= lengths[i++];
    const { clip, from } = takes[i];
    // Never the very end, where a clip starts again.
    return { clip, t: Math.min(from / fpsOf(clip) + own / RATE, clip.dur - 1e-3), begins: own === 0 };
  };
}

/** The first clip runs up to half a second before its first frame in the film, so that hair and cloth hang as they do there. */
const RUN_UP = RATE / 2;
/** Frames the encoder may have waiting: more would only hold memory. */
const WAITING = 6;

/** Take frames of the film, from its frame `first` to `last` in each piece, one after another, at `rate` bits a second; null
 *  when it was stopped. The stage is as it was once this is done, whatever ended it. */
async function shoot(o: FilmHost, film: Film, rate: number, pieces: [first: number, last: number][], { signal, step: taken }: Task, runUp: number): Promise<Coded | null> {
  const { host, replay, cam, tl, playback, moves } = o,
    size = SIZES[film.size],
    shown = shownIn(film),
    frames = framesOf(film);
  await o.settled();
  if (signal.aborted) return null;
  const coded: Coded = { frames: [], description: new Uint8Array(), colour: {} };
  let fault: unknown,
    wake = () => {},
    given = 0,
    newest = -1;
  const encoder = new VideoEncoder({
    output(chunk, about) {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      coded.frames.push({ bytes, key: chunk.type === "key" });
      // Frames shown in another order than they are read in would each need their time in the file, which has none.
      if (chunk.timestamp <= newest) fault = new Error("the encoder reorders frames");
      newest = chunk.timestamp;
      const config = about?.decoderConfig;
      if (config?.description) coded.description = new Uint8Array(config.description as ArrayBuffer);
      if (config?.colorSpace) coded.colour = config.colorSpace;
    },
    error(e) {
      fault = e;
      wake();
    },
  });
  /** One picture to the encoder, which has to keep up. */
  async function encode(key: boolean) {
    const frame = new VideoFrame(host.canvas, { timestamp: Math.round((given++ * 1e6) / RATE), duration: Math.round(1e6 / RATE), alpha: "discard" });
    encoder.encode(frame, { keyFrame: key });
    frame.close();
    while (encoder.encodeQueueSize > WAITING && !fault) await new Promise<void>((next) => encoder.addEventListener("dequeue", (wake = next) as () => void, { once: true }));
    if (fault) throw fault;
    taken();
  }
  const before = { clip: tl.current!.name, stopped: tl.stopped, t: tl.at().t ?? 0, rate: playback.rate(), view: cam.state(), looped: moves.looped };
  let on = before.clip;
  /** A clip begins at this second of it, or begins again. */
  async function begin(clip: Clip, second: number) {
    if (on !== clip.name) {
      if (!tl.pick(clip.name)) throw new SaidError(t("{name} is not on the list any more, so the film was not made.", { name: clip.name }));
      on = clip.name;
      await o.settled();
      cam.cut();
    }
    playback.play(clip.name);
    playback.rate(1);
    playback.seek(second);
  }
  const undress = dress(host.scene, film.ground);
  o.hush(true);
  try {
    encoder.configure(encoding(size.width, size.height, Math.round(rate)));
    await replay.film(size, async (step) => {
      for (const [first, last] of pieces) {
        const start = shown(first),
          from = first - Math.min(runUp, Math.floor(start.t * RATE + 1e-6));
        let was = start.t - (first - from) / RATE;
        await begin(start.clip, was);
        // The framing of the film's shape, at once.
        cam.cut();
        for (let k = from; k <= last && !signal.aborted; k++) {
          const now = k < first ? { clip: start.clip, t: start.t - (first - k) / RATE, begins: false } : shown(k),
            again = k > first && now.begins;
          if (again) await begin(now.clip, now.t);
          if (film.turn) {
            cam.restore({ ...before.view, yaw: before.view.yaw + (2 * Math.PI * k) / frames });
            cam.cut();
          }
          await step(again ? 0 : now.t - was);
          was = now.t;
          if (tl.current?.name !== now.clip.name) throw new SaidError(t("Another clip came on the stage, so the film was not made."));
          // A frame a second that can be read alone: a player goes to it at once.
          if (k >= first) await encode(k === first || k % RATE === 0);
        }
      }
      // The stage waits on its last frame until the encoder is through.
      if (!signal.aborted) await encoder.flush();
      if (fault) throw fault;
    });
    return signal.aborted ? null : coded;
  } finally {
    if (encoder.state !== "closed") encoder.close();
    undress();
    // Not when somebody else changed the clip meanwhile: the stage is theirs.
    if (tl.current?.name === on) {
      if (on !== before.clip) {
        tl.pick(before.clip);
        if (before.stopped) tl.stop(true);
      }
      playback.seek(before.t);
      playback.rate(before.rate);
      if (before.looped) moves.loop(before.looped);
    }
    cam.restore(before.view);
    cam.cut();
    o.hush(false);
  }
}

/** The film, or null when the task was stopped. */
export async function record(o: FilmHost, film: Film, task: Task): Promise<Blob | null> {
  const { width, height } = SIZES[film.size],
    coded = await shoot(o, film, bitrate(film), [[0, framesOf(film) - 1]], task, RUN_UP);
  return coded && new Blob(mp4(coded, width, height), { type: "video/mp4" });
}

/** The size is told from so many pieces of the film, each of so many frames. */
const PIECES = 7,
  PIECE = 8;
export const TOLD_FROM = PIECES * PIECE;
/** With so much more to spend than the film: its pieces begin with a frame that stands alone, which the film has once a second. */
const ROOM = 1.25;
/** How large the film will be (bytes), told from short pieces spread over it, a second of the stage in all: somebody who
 *  stands and listens takes half of what a move does whose effects fill the picture, and a plain model a tenth; and a clip
 *  that holds still for a while takes next to nothing there. Null when it was stopped. */
export async function measure(o: FilmHost, film: Film, task: Task): Promise<number | null> {
  const n = framesOf(film),
    rate = bitrate(film),
    short = n <= TOLD_FROM,
    firsts = short ? [0] : Array.from({ length: PIECES }, (_, i) => Math.round(((n - PIECE) * (i + 0.5)) / PIECES));
  const coded = await shoot(o, film, short ? rate : rate * ROOM, firsts.map((k) => [k, short ? n - 1 : k + PIECE - 1]), task, 0);
  if (!coded) return null;
  const sizes = coded.frames.map((f) => f.bytes.length),
    sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  if (short) return sum(sizes);
  // Of a piece its first frame, which stands alone, and those after the third, where the encoder has found its measure.
  const alone = sum(sizes.filter((_, i) => i % PIECE === 0)) / PIECES,
    others = sizes.filter((_, i) => i % PIECE >= 3),
    seconds = Math.ceil(n / RATE);
  // Never more than the encoder may spend.
  return Math.min(alone * seconds + (sum(others) / others.length) * (n - seconds), (rate * n) / RATE / 8);
}

/** Leave the Studio's own lines out of every frame drawn from now on (skeleton, sockets, gaze, bone paths, foot marks, joint
 *  points), and on a plain ground the stage and what a move puts round the character, until what this gives back is called. A
 *  look of the model itself, Wireframe or Weights, is the view the user has. */
function dress(scene: T.Scene, ground: Ground) {
  const colour = ground === "stage" ? null : new T.Color().setRGB(...PLAIN[ground], T.SRGBColorSpace);
  let hidden: T.Object3D[] = [],
    behind = scene.background;
  const hooks = renderHooks(scene);
  const off = [
    hooks.before("film.hide", () => {
      // Looked for in each frame: another clip brings its own.
      const out = colour ? groundsIn(scene) : [];
      scene.traverse((o) => void (isStudio(o) && !(o as T.Mesh).isMesh && out.push(o)));
      hidden = out.filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
      behind = scene.background;
      if (colour) scene.background = colour;
    }),
    hooks.after("film.show", () => {
      for (const o of hidden) o.visible = true;
      scene.background = behind;
    }),
  ];
  return () => off.forEach((f) => f());
}
