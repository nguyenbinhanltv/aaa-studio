// A clip as an MP4 (docs/planning/studio-next.md, VD1). The stage plays it in fixed steps of a sixtieth of a second, one
// drawn frame each (replay.ts film()), and every frame goes to the encoder before the next step: none is lost however slow
// the computer is, and what moves by the frame (hair, cloth, sparks) moves as it does when the clip plays. The film shows
// the stage alone, at the clip's real speed, in the view the user has now. Whatever ends it, the stage is as it was.
import type * as T from "three";
import type { ShellHost } from "../project/host";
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

/** Bits a second the encoder may spend; where little changes it leaves a part. Upright less than its size says: the stage is
 *  wide, so most of the picture is floor. Below half of it a glow on dark ground comes in blocks. */
const RATES: Record<SizeId, number> = { "1920x1080": 16e6, "1280x720": 8e6, "1080x1920": 11e6 };
/** A film for a phone has that half, and stays under this (bytes) however long it is. */
const PHONE = 28e6;

export interface Film {
  /** The first and the last frame of the clip, in its own rate. */
  from: number;
  to: number;
  size: SizeId;
  quality: Quality;
}
export interface FilmHost {
  host: Pick<ShellHost, "scene" | "canvas">;
  replay: Pick<Replay, "film">;
  cam: Pick<Camera, "state" | "restore" | "cut">;
  tl: Pick<Timeline, "current" | "at">;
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
/** The film's frames, from the clip's frame `from` to `to`, both in it. */
export const framesOf = (c: Clip, from: number, to: number) => Math.round(((to - from) * RATE) / fpsOf(c)) + 1;
/** The bits a second of this film. */
const bitrate = (c: Clip, { from, to, size, quality }: Film) => (quality === "full" ? RATES[size] : Math.min(RATES[size] / 2, (PHONE * 8 * RATE) / framesOf(c, from, to)));

/** The clip runs up to half a second before its first frame in the film, so that hair and cloth hang as they do there. */
const RUN_UP = RATE / 2;
/** Frames the encoder may have waiting: more would only hold memory. */
const WAITING = 6;

/** Take frames of the film, from its frame `first` to `last` in each piece, one after another, at `rate` bits a second; null
 *  when it was stopped. The stage is as it was once this is done, whatever ended it. */
async function shoot(o: FilmHost, clip: Clip, film: Film, rate: number, pieces: [first: number, last: number][], signal: AbortSignal, runUp: number, taken = () => {}): Promise<Coded | null> {
  const { host, replay, cam, tl, playback, moves } = o,
    size = SIZES[film.size];
  await o.settled();
  if (signal.aborted) return null;
  const coded: Coded = { frames: [], description: new Uint8Array(), colour: {} };
  let fault: unknown,
    wake = () => {},
    given = 0,
    shown = -1;
  const encoder = new VideoEncoder({
    output(chunk, about) {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      coded.frames.push({ bytes, key: chunk.type === "key" });
      // Frames shown in another order than they are read in would each need their time in the file, which has none.
      if (chunk.timestamp <= shown) fault = new Error("the encoder reorders frames");
      shown = chunk.timestamp;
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
  const before = { t: tl.at().t ?? 0, rate: playback.rate(), view: cam.state(), looped: moves.looped };
  const show = hideLines(host.scene);
  o.hush(true);
  try {
    encoder.configure(encoding(size.width, size.height, Math.round(rate)));
    await replay.film(size, async (step) => {
      const start = film.from / fpsOf(clip),
        // Never the very end, where a clip starts again.
        at = (k: number) => Math.min(start + k / RATE, clip.dur - 1e-3);
      for (const [first, last] of pieces) {
        const from = first - Math.min(runUp, Math.floor((start + first / RATE) * RATE + 1e-6));
        playback.play(clip.name);
        playback.rate(1);
        playback.seek(at(from));
        // The framing of the film's shape, at once.
        cam.cut();
        for (let k = from; k <= last && !signal.aborted; k++) {
          await step(k === from ? 0 : at(k) - at(k - 1));
          if (tl.current?.name !== clip.name) throw new SaidError(t("Another clip came on the stage, so the film was not made."));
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
    show();
    if (tl.current?.name === clip.name) {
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
export async function record(o: FilmHost, clip: Clip, film: Film, task: Task): Promise<Blob | null> {
  const { width, height } = SIZES[film.size],
    coded = await shoot(o, clip, film, bitrate(clip, film), [[0, framesOf(clip, film.from, film.to) - 1]], task.signal, RUN_UP, task.step);
  return coded && new Blob(mp4(coded, width, height), { type: "video/mp4" });
}

/** The size is told from so many pieces of the film, each of so many frames. */
const PIECES = 7,
  PIECE = 8;
const TOLD_FROM = PIECES * PIECE;
/** With so much more to spend than the film: its pieces begin with a frame that stands alone, which the film has once a second. */
const ROOM = 1.25;
/** How large the film will be (bytes), told from short pieces spread over it, a second of the stage in all: somebody who
 *  stands and listens takes half of what a move does whose effects fill the picture, and a plain model a tenth; and a clip
 *  that holds still for a while takes next to nothing there. Null when it was stopped. */
export async function measure(o: FilmHost, clip: Clip, film: Film, signal: AbortSignal): Promise<number | null> {
  const n = framesOf(clip, film.from, film.to),
    rate = bitrate(clip, film),
    short = n <= TOLD_FROM,
    firsts = short ? [0] : Array.from({ length: PIECES }, (_, i) => Math.round(((n - PIECE) * (i + 0.5)) / PIECES));
  const coded = await shoot(o, clip, film, short ? rate : rate * ROOM, firsts.map((k) => [k, short ? n - 1 : k + PIECE - 1]), signal, 0);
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
 *  points), until what this gives back is called. A look of the model itself, Wireframe or Weights, is the view the user has. */
function hideLines(scene: T.Scene) {
  const lines: T.Object3D[] = [];
  scene.traverse((o) => void (isStudio(o) && !(o as T.Mesh).isMesh && lines.push(o)));
  let hidden: T.Object3D[] = [];
  const hooks = renderHooks(scene);
  const off = [
    hooks.before("film.hide", () => {
      hidden = lines.filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
    }),
    hooks.after("film.show", () => {
      for (const o of hidden) o.visible = true;
    }),
  ];
  return () => off.forEach((f) => f());
}
