// The motions of the Motion library on one character of the stage (docs/architecture/overview.md#base-motions): what their
// rows in the clip list say, each solved for this body when it is first played, and what the library's rules say of it there.
// The stand (../vrm-stand.ts) plays them and says which ones they are.
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { bodyOf } from "../../../packages/animation/body";
import { clipOf, FPS, motionOf, timesOf, type Motion } from "../../../packages/animation/clip";
import { roomOf } from "../../../packages/animation/clothes";
import { aboutOf, judging, playing, type Verdict } from "../../../packages/animation/gate/rules";
import type { Seat } from "../../../packages/animation/seat";
import { putSeat } from "../../../packages/animation/springs";
import type { Entry } from "../../../packages/animation/text";
import { rigOf } from "../../../packages/animation/vrm";
import { t } from "../lang";
import type { Clip } from "../timeline";
import { eyesOf } from "./eyes";
import { seatFor } from "./seat";
import { told } from "./words";

export interface Solved {
  clip: T.AnimationClip;
  /** Metres a second it travels, - backwards. */
  speed: number;
  /** Rounds it travels before it begins again where it stood. */
  cycles: number;
  /** It begins again where it ends. */
  loop: boolean;
  /** What it sits on. */
  seat?: Seat;
}
export type Motions = ReturnType<typeof motionsOn>;

/** Frames of a clip that the rules read in one step, and how long the steps of one go may take where the page is never idle,
 *  ms: less than a picture of it. */
const FEW = 8,
  GO = 6;
/** When the page has nothing to draw. Safari has no word for that. */
const idle = (run: (left: () => number) => void) =>
  "requestIdleCallback" in window ? void requestIdleCallback((d) => run(() => d.timeRemaining()), { timeout: 100 }) : void setTimeout(run, 60, () => 0);

/** Reads the body as it stands: at rest, before anything else is hung on it. It throws where a bone is missing that every
 *  motion needs. `arms`: how far they hang from it, cm, where somebody corrected that by hand. `heard`: a row says something
 *  new. */
export function motionsOn(vrm: VRM, arms: number | undefined, heard: () => void) {
  const body = bodyOf(rigOf(vrm)),
    measured = roomOf(body);
  body.room = arms === undefined ? measured : arms / 100;
  /** Null: it cannot be solved on this body. */
  const solved = new Map<Entry, Solved | null>(),
    found = new Map<Entry, ReturnType<typeof told>>(),
    waiting: Generator<unknown, void>[] = [];
  let gone = false,
    asked = false,
    /** What the character sits on now, and what takes that from under its hair and cloth. */
    sat: Seat | null = null,
    bare = () => {};
  /** Hair and cloth lie on the seat, but not while the rules read another motion on the same springs. */
  function cover(on: boolean) {
    bare();
    bare = on && sat && body.loose.length ? putSeat(vrm.springBoneManager!, vrm.scene, body.space, sat) : () => {};
  }

  /** The rules read the clip as it plays on the character itself. It stands as before whenever a picture is drawn. */
  function* judge(entry: Entry, clip: T.AnimationClip, motion: Omit<Motion, "frames">) {
    const played = yield* playing(clip, body, motion, FEW),
      verdicts: Verdict[] = [];
    for (const verdict of judging(played, { ...aboutOf(entry, motion), elsewhere: true })) {
      verdicts.push(verdict);
      yield;
    }
    found.set(entry, told(verdicts));
    heard();
  }
  function work(left: () => number) {
    asked = false;
    if (gone) return;
    const until = performance.now() + Math.max(GO, left() - GO);
    if (sat) cover(false);
    do {
      try {
        if (waiting[0].next().done) waiting.shift();
      } catch (e) {
        waiting.shift();
        console.warn("A base motion could not be checked:", e);
      }
    } while (waiting.length && performance.now() < until);
    if (sat) cover(true);
    ask();
  }
  function ask() {
    if (asked || !waiting.length) return;
    asked = true;
    idle(work);
  }

  function solve(entry: Entry): Solved | null {
    const had = solved.get(entry);
    if (had !== undefined) return had;
    let made: Solved | null = null;
    try {
      const motion = motionOf(entry.is, body),
        { frames: _, ...times } = motion,
        clip = clipOf(entry.id, motion, body);
      if (!clip.tracks.every(({ values }) => values.every((x) => Number.isFinite(x)))) throw Error("a bone would be nowhere");
      made = {
        clip: new T.AnimationClip(entry.id, timesOf(entry.is).frames / FPS, [...clip.tracks, ...eyesOf(vrm, entry)]),
        speed: motion.speed,
        cycles: "gait" in entry.is ? (entry.is.gait.run ? 2 : 3) : 1,
        loop: motion.loop,
        seat: motion.seat,
      };
      waiting.push(judge(entry, clip, times));
      ask();
    } catch (e) {
      console.warn(`${entry.id} cannot be solved on this body:`, e);
      // Whoever plays it is told first.
      queueMicrotask(() => gone || heard());
    }
    solved.set(entry, made);
    return made;
  }

  let away = () => {};
  /** The row of one in the list, but its name there. */
  const row = (entry: Entry): Omit<Clip, "name" | "label" | "group"> => {
    const { frames, stands } = timesOf(entry.is),
      dead = solved.get(entry) === null,
      { wrong, unread } = found.get(entry) ?? { wrong: [], unread: [] };
    return {
      fps: FPS,
      dur: frames / FPS,
      footLocks: (["left", "right"] as const).flatMap((side, foot) =>
        stands[side].flatMap(([from, to]): NonNullable<Clip["footLocks"]> => {
          const lock = (a: number, b: number): [0 | 1, number, number] => [foot as 0 | 1, a / FPS, b / FPS];
          return to > frames ? [lock(0, to - frames), lock(from, frames)] : [lock(from, to)];
        }),
      ),
      written: { dead, wrong: dead ? [t("it cannot be worked out on these bones")] : wrong, unread },
    };
  };
  return {
    row,
    /** The motion on this body, ready to play; null when it cannot be solved. */
    ready: solve,
    /** How far the arms hang from the body, cm, and how far they would by the measure of the clothes. */
    arms: () => ({ now: +(body.room * 100).toFixed(1), measured: +(measured * 100).toFixed(1) }),
    /** The arms hang so far from now on (undefined: as measured), and every motion is solved anew when it is next asked for.
     *  The clips there were until now; null when nothing changed. */
    hang(cm: number | undefined): T.AnimationClip[] | null {
      const room = cm === undefined ? measured : cm / 100;
      if (room === body.room) return null;
      const were = [...solved.values()].flatMap((s) => (s ? [s.clip] : []));
      body.room = room;
      solved.clear();
      found.clear();
      waiting.length = 0;
      return were;
    },
    /** The skin of the hair and the cloth, which lies on the floor of the stand. */
    loose: body.loose,
    /** A plain seat under the character, on `ground`, for a motion that sits; none for any other. */
    sit(seat: Seat | undefined, ground: T.Object3D) {
      away();
      sat = seat ?? null;
      cover(true);
      away = seat ? seatFor(seat, vrm.scene, body.space, ground) : () => {};
    },
    /** The character goes: nothing is read of it any more. */
    drop() {
      gone = true;
      waiting.length = 0;
      away();
    },
  };
}
