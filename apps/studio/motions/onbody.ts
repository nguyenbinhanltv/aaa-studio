// The motions of the Motion library, and those that came from a file or from another character, on one character of the stage
// (docs/architecture/overview.md#base-motions): what their rows in the clip list say, each worked out for this body when it is
// first played, and what the library's rules say of it there. The stand (../vrm-stand.ts) plays them and says which ones they are.
import * as T from "three";
import { VRMHumanBoneList, type VRM } from "@pixiv/three-vrm";
import { bodyOf, type Frame } from "../../../packages/animation/body";
import { clipOf, FPS, motionOf, timesOf } from "../../../packages/animation/clip";
import { roomOf } from "../../../packages/animation/clothes";
import { fileOf, openMotion, stricter, type Filed, type Notes } from "../../../packages/animation/file";
import { aboutOf, aboutRecorded, judging, playing, type About, type Verdict } from "../../../packages/animation/gate/rules";
import { SIDES } from "../../../packages/animation/human";
import { recordingOf } from "../../../packages/animation/recorded";
import type { Seat } from "../../../packages/animation/seat";
import { putSeat } from "../../../packages/animation/springs";
import type { Entry } from "../../../packages/animation/text";
import { slidesOf } from "../../../packages/animation/told";
import { giving } from "../../../packages/animation/transfer";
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
  /** Its hips go somewhere inside the clip. */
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
export type Motions = ReturnType<typeof motionsOn>;

type Of = Entry | Laid;
const isLaid = (of: Of): of is Laid => "recorded" in of;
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
    /** Those being worked out between two pictures. */
    going = new Map<Of, Generator<undefined, Solved | null>>(),
    found = new Map<Of, ReturnType<typeof told>>(),
    slides = new Map<Of, number>(),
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
    if (sat) cover(false);
    do {
      try {
        if (waiting[0].next().done) waiting.shift();
      } catch (e) {
        waiting.shift();
        console.warn("A motion could not be checked:", e);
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

  function* solving(of: Of): Generator<undefined, Solved | null> {
    try {
      const motion = isLaid(of) ? yield* giving(of.recorded, body) : motionOf(of.is, body),
        { frames, speed, loop, seat } = motion,
        clip = clipOf(of.id, motion, body),
        about = isLaid(of) ? aboutRecorded(of.recorded, motion) : { ...aboutOf(of, motion), elsewhere: true as const };
      if (!clip.tracks.every(({ values }) => values.every((x) => Number.isFinite(x)))) throw Error("a bone would be nowhere");
      if (isLaid(of)) slides.set(of, Math.max(...SIDES.map((side) => slidesOf(body, frames, motion, side))));
      waiting.push(judge(of, clip, about));
      ask();
      return {
        clip: new T.AnimationClip(of.id, clip.duration, [...clip.tracks, ...(isLaid(of) ? of.face : eyesOf(vrm, of))]),
        speed,
        cycles: about.kind === "run" ? 2 : about.kind === "walk" ? 3 : 1,
        loop,
        seat,
        goes: isLaid(of) && !speed && goes(frames),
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
  const timesIn = (of: Of) => (isLaid(of) ? { frames: of.recorded.frames.length - 1, stands: of.recorded.stands } : timesOf(of.is));
  /** The row of one in the list, but its name there. */
  const row = (of: Of): Omit<Clip, "name" | "label" | "group"> => {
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
      if (!isLaid(of)) return fileOf(recordingOf(motionOf(of.is, body), body), { rights: { scope: "redistributable", ...of.from } });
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
      for (const all of [solved, going, found, slides]) all.clear();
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
