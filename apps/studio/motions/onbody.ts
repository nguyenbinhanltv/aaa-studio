// The motions of the Motion library on one character of the stage (docs/architecture/overview.md#base-motions): their rows
// in the clip list, each solved for this body when it is first played, and what the library's rules say of it there. The
// stand (../vrm-stand.ts) plays them. Which motions they are is asked anew each time, so an entry may come or go while the
// character stands.
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { bodyOf } from "../../../packages/animation/body";
import { clipOf, FPS, motionOf, timesOf, type Motion } from "../../../packages/animation/clip";
import { roomOf } from "../../../packages/animation/clothes";
import { aboutOf, judging, playing, type Verdict } from "../../../packages/animation/gate/rules";
import { outOf, outOfWall } from "../../../packages/animation/seat";
import { putThing } from "../../../packages/animation/springs";
import type { Entry } from "../../../packages/animation/text";
import { rigOf } from "../../../packages/animation/vrm";
import { named } from "../../../packages/project-api/words";
import { t } from "../lang";
import type { Clip } from "../timeline";
import { eyesOf } from "./eyes";
import { thingsFor } from "./things";
import { told } from "./words";

export interface Solved {
  clip: T.AnimationClip;
  /** Metres a second it travels, - backwards. */
  speed: number;
  /** Rounds it travels before it begins again where it stood. */
  cycles: number;
  /** It begins again where it ends. */
  loop: boolean;
  /** What it sits on and leans against. */
  on: Things;
}
export type Things = Pick<Motion, "seat" | "wall">;
export type Motions = ReturnType<typeof motionsOn>;

/** Frames of a clip that the rules read in one step, and how long the steps of one go may take where the page is never idle,
 *  ms: less than a picture of it. */
const FEW = 8,
  GO = 6;
/** When the page has nothing to draw. Safari has no word for that. */
const idle = (run: (left: () => number) => void) =>
  "requestIdleCallback" in window ? void requestIdleCallback((d) => run(() => d.timeRemaining()), { timeout: 100 }) : void setTimeout(run, 60, () => 0);

/** Reads the body as it stands: at rest, before anything else is hung on it. It throws where a bone is missing that every
 *  motion needs. `heard`: a row says something new. */
export function motionsOn(vrm: VRM, list: () => readonly Entry[], heard: () => void) {
  const body = bodyOf(rigOf(vrm));
  body.room = roomOf(body);
  /** Null: it cannot be solved on this body. */
  const solved = new Map<Entry, Solved | null>(),
    found = new Map<Entry, ReturnType<typeof told>>(),
    waiting: Generator<unknown, void>[] = [];
  let gone = false,
    asked = false,
    /** What the character sits on or leans against now, and what takes that from its hair and cloth. */
    now: Things = {},
    bare: (() => void)[] = [];
  /** Hair and cloth lie on seat and wall, but not while the rules read another motion on the same springs. */
  function cover(on: boolean) {
    for (const take of bare.splice(0)) take();
    const { seat, wall } = now,
      put = (outside: Parameters<typeof putThing>[3]) => bare.push(putThing(vrm.springBoneManager!, vrm.scene, body.space, outside));
    if (!on || !body.loose.length) return;
    if (seat) put((p) => outOf(seat, p));
    if (wall !== undefined) put((p) => outOfWall(wall, p));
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
    cover(false);
    do {
      try {
        if (waiting[0].next().done) waiting.shift();
      } catch (e) {
        waiting.shift();
        console.warn("A base motion could not be checked:", e);
      }
    } while (waiting.length && performance.now() < until);
    cover(true);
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
        on: { seat: motion.seat, wall: motion.wall },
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
  const row = (entry: Entry): Clip => {
    const { frames, stands } = timesOf(entry.is),
      dead = solved.get(entry) === null,
      { wrong, unread } = found.get(entry) ?? { wrong: [], unread: [] };
    return {
      name: entry.id,
      label: named(entry.name),
      group: t("Base motions"),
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
  const find = (name: string) => list().find(({ id }) => id === name);
  return {
    /** Their rows, in the order of the shelf. */
    clips: () => [...list()].sort((a, b) => a.order - b.order).map(row),
    has: (name: string) => !!find(name),
    /** The motion on this body, ready to play; null when it is none of these, or cannot be solved. */
    ready(name: string) {
      const entry = find(name);
      return entry ? solve(entry) : null;
    },
    /** The skin of the hair and the cloth, which lies on the floor of the stand. */
    loose: body.loose,
    /** A plain seat under the character and a wall behind it, on `ground`, for a motion that has them; none for any other. */
    furnish(on: Things, ground: T.Object3D) {
      away();
      now = on;
      cover(true);
      away = thingsFor(on, vrm.scene, body.space, ground);
    },
    /** The one the character opens in, if it can stand in it. */
    opens() {
      const entry = list().find((e) => e.as === "stand");
      return entry && solve(entry) ? entry.id : undefined;
    },
    /** The character goes: nothing is read of it any more. */
    drop() {
      gone = true;
      waiting.length = 0;
      away();
    },
  };
}
