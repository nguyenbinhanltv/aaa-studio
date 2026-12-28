// The motions of the Motion library, and those that came from a file or from another character, on one character of the stage
// (docs/architecture/overview.md#base-motions): what their rows in the clip list say, each worked out for this body when it is
// first played, and what the library's rules say of it there. The stand (../vrm-stand.ts) plays them and says which ones they are.
import * as T from "three";
import { VRMHumanBoneList, type VRM } from "@pixiv/three-vrm";
import { bodyOf, type Frame } from "../../../packages/animation/body";
import { chaining } from "../../../packages/animation/chain";
import { clipOf, FPS, motionOf, timesOf, type Motion } from "../../../packages/animation/clip";
import { roomOf } from "../../../packages/animation/clothes";
import { fileOf, openMotion, stricter, type Filed, type Notes } from "../../../packages/animation/file";
import { aboutOf, aboutRecorded, judging, playing, type About, type Verdict } from "../../../packages/animation/gate/rules";
import { SIDES } from "../../../packages/animation/human";
import type { Moveset, Press } from "../../../packages/animation/moveset";
import { recordingOf } from "../../../packages/animation/recorded";
import { outOf, outOfWall } from "../../../packages/animation/seat";
import chained from "../../../packages/animation/shelf/sword-set.json";
import { putThing } from "../../../packages/animation/springs";
import type { Entry } from "../../../packages/animation/text";
import { slidesOf } from "../../../packages/animation/told";
import { giving } from "../../../packages/animation/transfer";
import { rigOf } from "../../../packages/animation/vrm";
import { named } from "../../../packages/project-api/words";
import { t } from "../lang";
import type { Clip } from "../timeline";
import { eyesOf } from "./eyes";
import { entryOf } from "./given";
import "./poses";
import { thingsFor } from "./things";
import { told } from "./words";

export interface Solved {
  clip: T.AnimationClip;
  /** Metres a second it travels, - backwards. */
  speed: number;
  /** The same to its left, - to its right. */
  aside?: number;
  /** How far it goes inside the clip itself, by each frame. "In place" takes that out, and nothing of how the hips sway. */
  way?: Motion["way"];
  /** Rounds it travels before it begins again where it stood. */
  cycles: number;
  /** It begins again where it ends. */
  loop: boolean;
  /** What it sits on and leans against. */
  on: Things;
  /** Its hips go somewhere inside the clip, and nothing says how much of that is its way. */
  goes?: boolean;
  /** "In place" holds them. */
  held?: boolean;
}
/** A motion of a file, free of the body it was recorded on. */
export interface Laid extends Pick<Filed, "recorded" | "notes"> {
  id: string;
  /** The frames a second of the file. */
  fps: number;
  /** What the file says of the face and the eyes. */
  face: T.KeyframeTrack[];
}
export type Things = Pick<Motion, "seat" | "wall">;
export type Motions = ReturnType<typeof motionsOn>;

type Of = Entry | Laid | Moveset;
const isLaid = (of: Of): of is Laid => "recorded" in of;
const isSet = (of: Of): of is Moveset => "moves" in of;
/** Hips that go less, metres on a leg of the texts, only shift their weight. */
const GOES = 0.15;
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
    measured = roomOf(body),
    turned = new Set(VRMHumanBoneList.map((bone) => vrm.humanoid.getNormalizedBoneNode(bone)?.name));
  body.room = arms === undefined ? measured : arms / 100;
  /** Null: it cannot be worked out on this body. */
  const solved = new Map<Of, Solved | null>(),
    /** The motions of a set, which its chain is put together from. */
    moves = new Map<string, Motion>(),
    /** Those being worked out between two pictures. */
    going = new Map<Of, Generator<undefined, Solved | null>>(),
    found = new Map<Of, ReturnType<typeof told>>(),
    slides = new Map<Of, number>(),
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
  function* judge(of: Of, clip: T.AnimationClip, about: About) {
    const played = yield* playing(clip, body, about, FEW),
      verdicts: Verdict[] = [];
    for (const verdict of judging(played, about)) {
      verdicts.push(verdict);
      yield;
    }
    found.set(of, told(verdicts));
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
        console.warn("A motion could not be checked:", e);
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

  const moveOn = (id: string) => moves.get(id) ?? (moves.set(id, motionOf(entryOf(id)!.is, body)), moves.get(id)!);
  function* solving(of: Of): Generator<undefined, Solved | null> {
    try {
      if (isSet(of)) {
        const { motion } = yield* chaining(of, body, moveOn, chained.presses as Press[], FEW);
        return { clip: clipOf(of.id, motion, body), speed: 0, cycles: 1, loop: false, on: {}, goes: true, held: false };
      }
      const motion = isLaid(of) ? yield* giving(of.recorded, body) : motionOf(of.is, body),
        { frames, speed, aside, way, loop, seat, wall } = motion,
        clip = clipOf(of.id, motion, body),
        about = isLaid(of) ? aboutRecorded(of.recorded, motion) : { ...aboutOf(of, motion), elsewhere: true as const };
      if (!clip.tracks.every(({ values }) => values.every((x) => Number.isFinite(x)))) throw Error("a bone would be nowhere");
      if (isLaid(of)) slides.set(of, Math.max(...SIDES.map((side) => slidesOf(body, frames, motion, side))));
      waiting.push(judge(of, clip, about));
      ask();
      return {
        clip: new T.AnimationClip(of.id, clip.duration, [...clip.tracks, ...(isLaid(of) ? of.face : eyesOf(vrm, of))]),
        speed,
        aside,
        way,
        cycles: about.kind === "run" ? 2 : about.kind === "walk" ? 3 : 1,
        loop,
        on: { seat, wall },
        goes: isLaid(of) && !speed && !aside && goes(frames),
        held: isLaid(of) && of.notes.inPlace !== false,
      };
    } catch (e) {
      console.warn(`${of.id} cannot be worked out on this body:`, e);
      // Whoever plays it is told first.
      queueMicrotask(() => gone || heard());
      return null;
    }
  }
  const goes = (frames: readonly Frame[]) => {
    const { x, z } = frames[0].at.get("hips")!;
    return frames.some(({ at }) => Math.hypot(at.get("hips")!.x - x, at.get("hips")!.z - z) > GOES * body.k);
  };
  function solve(of: Of): Solved | null {
    const had = solved.get(of);
    if (had !== undefined) return had;
    const steps = going.get(of) ?? solving(of);
    let step = steps.next();
    while (!step.done) step = steps.next();
    return done(of, step.value);
  }
  function done(of: Of, made: Solved | null) {
    going.delete(of);
    solved.set(of, made);
    return made;
  }
  /** The same where the page has nothing else to do. */
  function* preparing(of: Of) {
    while (!solved.has(of)) {
      const steps = going.get(of) ?? solving(of),
        step = steps.next();
      going.set(of, steps);
      if (step.done) done(of, step.value);
      yield;
    }
  }
  /** The same without holding the page up: pictures are drawn between its parts. */
  async function soon(of: Of): Promise<void> {
    while (!gone && !solved.has(of)) {
      const steps = going.get(of) ?? solving(of),
        until = performance.now() + GO;
      going.set(of, steps);
      do {
        const step = steps.next();
        if (step.done) return void done(of, step.value);
      } while (performance.now() < until);
      await new Promise((r) => requestAnimationFrame(r));
    }
  }

  let away = () => {};
  /** When its feet stand and how long it is, which is known before it is worked out. */
  const timesIn = (of: Entry | Laid) => (isLaid(of) ? { frames: of.recorded.frames.length - 1, stands: of.recorded.stands } : timesOf(of.is));
  /** The row of a set: its chain, whose blows and parts are the same on every body. */
  const rowOfSet = (of: Moveset): Omit<Clip, "name" | "label" | "group"> => {
    const s = (frame: number) => frame / FPS,
      dead = solved.get(of) === null,
      parts = chained.parts.map((p) => ({ clip: p.motion, from: s(p.from), to: s(p.to), at: s(p.at) }));
    return {
      fps: FPS, dur: s(chained.frames), hits: chained.hits.map(s), cancel: s(chained.leaves[0]), cancels: chained.leaves.map(s),
      phases: chained.parts.flatMap((p): [number, string][] => (p.move ? [[s(p.from), named(entryOf(p.motion)!.name)]] : [])), parts,
      written: { dead, wrong: dead ? [t("it cannot be worked out on these bones")] : faultOf(of), unread: [] },
    };
  };
  /** The first fault of its moves, with the move's name. */
  const faultOf = ({ moves }: Moveset) =>
    Object.values(moves).flatMap(({ motion }) => ((e, fault) => (fault ? [t("In {move}: {fault}", { move: named(e.name), fault })] : []))(entryOf(motion)!, found.get(entryOf(motion)!)?.wrong[0])).slice(0, 1);
  /** The row of one in the list, but its name there. */
  const row = (of: Of): Omit<Clip, "name" | "label" | "group"> => {
    if (isSet(of)) return rowOfSet(of);
    const { frames, stands } = timesIn(of),
      dead = solved.get(of) === null,
      { wrong, unread } = found.get(of) ?? { wrong: [], unread: [] },
      here = slides.get(of);
    return {
      fps: isLaid(of) ? of.fps : FPS,
      dur: frames / FPS,
      footLocks: (["left", "right"] as const).flatMap((side, foot) =>
        stands[side].flatMap(([from, to]): NonNullable<Clip["footLocks"]> => {
          const lock = (a: number, b: number): [0 | 1, number, number] => [foot as 0 | 1, a / FPS, b / FPS];
          return to > frames ? [lock(0, to - frames), lock(from, frames)] : [lock(from, to)];
        }),
      ),
      written: { dead, wrong: dead ? [t("it cannot be worked out on these bones")] : wrong, unread, ...(isLaid(of) && here !== undefined && { slides: { here, there: of.recorded.own.slides } }) },
    };
  };
  return {
    row,
    /** The motion on this body, ready to play; null when it cannot be worked out. */
    ready: solve,
    soon,
    /** It is going to be played: worked out before, where there is time. */
    prepare(of: Of) {
      waiting.push(preparing(of));
      ask();
    },
    /** A file whose motion can be put on this body: it says how a whole person moves. Null for any other. `clip`: what three-vrm
     *  made of it here. */
    open(id: string, bytes: ArrayBuffer, clip: T.AnimationClip, fps: number): Laid | null {
      const file = openMotion(new Uint8Array(bytes));
      if ("refused" in file) return null;
      return { id, fps, recorded: file.recorded, notes: file.notes, face: clip.tracks.filter(({ name }) => !turned.has(T.PropertyBinding.parseTrackName(name).nodeName)) };
    },
    /** One of them as a file. `said`: what the shelf says of it, and the stricter word counts. */
    file(of: Of, said?: Notes["rights"]) {
      if (isSet(of)) return;
      if (!isLaid(of)) {
        const motion = motionOf(of.is, body),
          { frames, speed, aside, way } = motion;
        // Who sits down goes back with the hips while the feet stay: "In place" leaves that alone here, and has to do so in the file.
        return fileOf(recordingOf(motion, body), { rights: { scope: "redistributable", ...of.from }, ...(!speed && !aside && !way && goes(frames) && { inPlace: false }) });
      }
      const { rights, ...notes } = of.notes;
      return fileOf(of.recorded, { ...notes, rights: said ? { scope: stricter(rights.scope, said.scope), author: said.author || rights.author, source: said.source || rights.source, licence: said.licence || rights.licence } : rights });
    },
    /** How far the arms hang from the body, cm, and how far they would by the measure of the clothes. */
    arms: () => ({ now: +(body.room * 100).toFixed(1), measured: +(measured * 100).toFixed(1) }),
    /** The arms hang so far from now on (undefined: as measured), and every motion is worked out anew when it is next asked for.
     *  The clips there were until now; null when nothing changed. */
    hang(cm: number | undefined): T.AnimationClip[] | null {
      const room = cm === undefined ? measured : cm / 100;
      if (room === body.room) return null;
      const were = [...solved.values()].flatMap((s) => (s ? [s.clip] : []));
      body.room = room;
      for (const all of [solved, going, found, slides, moves]) all.clear();
      waiting.length = 0;
      return were;
    },
    /** A motion that nobody plays here any more, and its clip if it had one. */
    forget(of: Of) {
      const had = solved.get(of);
      for (const all of [solved, going, found, slides]) all.delete(of);
      return had?.clip;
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
    /** The character goes: nothing is read of it any more. */
    drop() {
      gone = true;
      waiting.length = 0;
      away();
    },
  };
}
