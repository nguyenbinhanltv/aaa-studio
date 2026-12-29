// The motions of the Motion library, and those that came from a file or from another character, on one character of the stage
// (docs/architecture/overview.md#base-motions): what their rows in the clip list say, each worked out for this body when it is
// first played, and what the library's rules say of it there. The stand (../vrm-stand.ts) plays them and says which ones they are.
import { springClock } from "../../../packages/animation/secondary";
import { bodyGuards, type SpringHit } from "../../../packages/animation/body-guards";
import * as T from "three";
import { VRMHumanBoneList, type VRM } from "@pixiv/three-vrm";
import { amiss } from "../../../packages/animation/amiss";
import { bodyOf } from "../../../packages/animation/body";
import { chaining, replaying, type Chain } from "../../../packages/animation/chain";
import { clipOf, clipping, FPS, motionOf, posedBy, timesOf, type Motion } from "../../../packages/animation/clip";
import { roomOf } from "../../../packages/animation/clothes";
import { bakeOf } from "../../../packages/animation/evaluate";
import { revisionOf } from "../../../packages/animation/identity";
import type { Residual } from "../../../packages/animation/pins";
import { outputAt } from "../../../packages/animation/timing";
import { fileOf, openMotion, stricter, type Filed, type Notes } from "../../../packages/animation/file";
import { judgeBlade } from "../../../packages/animation/gate/blade";
import { gripTrack, type GripTrack } from "../../../packages/animation/grips";
import { aboutOf, aboutRecorded, judging, playing, type About } from "../../../packages/animation/gate/rules";
import { SIDES } from "../../../packages/animation/human";
import type { Span } from "../../../packages/animation/keys";
import type { Moveset, Press } from "../../../packages/animation/moveset";
import { gripSwings, Player, swingsOf, warm } from "../../../packages/animation/playset";
import { recordingOf } from "../../../packages/animation/recorded";
import { outOf, outOfWall } from "../../../packages/animation/seat";
import chained from "../../../packages/animation/shelf/sword-set.json";
import { deepest, putThing } from "../../../packages/animation/springs";
import type { Entry, Text, Way } from "../../../packages/animation/text";
import { slidesOf } from "../../../packages/animation/told";
import { giving } from "../../../packages/animation/transfer";
import { rigOf } from "../../../packages/animation/vrm";
import { inHand, noteOf, type InHand } from "../../../packages/animation/weapon";
import { named } from "../../../packages/project-api/words";
import { t } from "../lang";
import type { Clip } from "../timeline";
import { eyesOf } from "./eyes";
import { entryOf, isOwn, movesOf, SETS, type Ran } from "./given";
import { judgedOf, nobody, type Judged } from "./judged";
import "./poses";
import { faceOfEdit, revisions, rightsNow, type Revision } from "./revision";
import { between, GO } from "./steps";
import { swordsOn } from "./sword";
import { thingsFor, toGround } from "./things";
import { told, type Found } from "./words";

export interface Solved {
  clip: T.AnimationClip;
  /** A revision reads exactly these same samples for playback, diagnostics and export. */
  edited?: { motion: Motion; residuals: Residual[]; prop: GripTrack["at"]; note?: Notes["sword"] };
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
  /** Its hips go somewhere inside the clip, and nothing says how much of that is its way: how far at the most, metres to its left and
   *  ahead. */
  goes?: Way;
  /** "In place" holds them. */
  held?: boolean;
  /** The sword in its hand. */
  sword?: InHand;
  /** The frames in which the blade cuts, one span for each blow. */
  swings?: readonly Span[];
}
/** A motion of a file, free of the body it was recorded on. */
export interface Laid extends Pick<Filed, "recorded" | "notes"> {
  id: string;
  hash: string;
  /** The frames a second of the file. */
  fps: number;
  /** What the file says of the face and the eyes. */
  face: T.KeyframeTrack[];
}
export type Things = Pick<Motion, "seat" | "wall">;
export type Motions = ReturnType<typeof motionsOn>;

type Of = Entry | Laid | Moveset | Ran | Revision;
const isEdit = (of: Of): of is Revision => "edit" in of;
const isLaid = (of: Of): of is Laid => "recorded" in of;
const isSet = (of: Of): of is Moveset => "moves" in of;
const isRan = (of: Of): of is Ran => "played" in of;
/** Hips that go less, metres on a leg of the texts, only shift their weight. */
const GOES = 0.15;
/** Frames of a clip that the rules read in one step. */
const FEW = 8;
/** The longest text that is worked out, seconds; the server takes half of it. */
const LONGEST = 60;
/** When the page has nothing to draw. Safari has no word for that. */
const idle = (run: (left: () => number) => void) =>
  "requestIdleCallback" in window ? void requestIdleCallback((d) => run(() => d.timeRemaining()), { timeout: 100 }) : void setTimeout(run, 60, () => 0);
/** When its feet stand and how long it is; null for a text that does not say it. One of the project may come from any program, and
 *  everything else is counted from this. What is amiss is asked first: a turn by a billion degrees has as many steps. */
function timesIn(is: Text) {
  try {
    if (amiss(is)) return null;
    const times = timesOf(is),
      { frames, stands } = times,
      inside = SIDES.every((side) => stands[side].every(([from, to]) => from >= 0 && to <= 2 * frames));
    return Number.isInteger(frames) && frames > 0 && frames <= LONGEST * FPS && inside ? times : null;
  } catch {
    return null;
  }
}

/** What is amiss with a text, in English; null where that is only on this body. */
function whyNot(is: Text) {
  try {
    return amiss(is);
  } catch {
    return "it has not the form of a motion";
  }
}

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
    /** The motions with a sword and the chains, each worked out once: a chain is put together from the same moves. */
    moves = new Map<string, Motion>(),
    swords = swordsOn(body),
    /** Those being worked out between two pictures. */
    going = new Map<Of, Generator<undefined, Solved | null>>(),
    found = new Map<Of, ReturnType<typeof told> & { judged: readonly Judged[] }>(),
    slides = new Map<Of, number>(),
    /** What the row of a last run says, which is known once it is made. */
    ran = new Map<Of, Omit<Clip, "name" | "label" | "group">>(),
    waiting: Generator<unknown, void>[] = [];
  const dropped = new WeakSet<Revision>();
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
  function* judge(of: Of, clip: T.AnimationClip, about: About, motion: Motion, track?: GripTrack) {
    if (isEdit(of) && dropped.has(of)) return;
    try {
      const played = yield* playing(clip, body, about, FEW),
        verdicts: Found[] = [];
      for (const verdict of judging(played, about)) {
        if (isEdit(of) && dropped.has(of)) return;
        verdicts.push(verdict);
        yield;
      }
      if (!track) verdicts.push(...judgeBlade(played, motion));
      else for (const { start, last, prop } of track.held) {
        if (isEdit(of) && dropped.has(of)) return;
        // Check the actual socket in each drawn span. Never sweep across a hidden interval.
        const carried = played.carried.slice(start, last + 1);
        const hits = motion.hits?.filter((i) => i >= start && i <= last).map((i) => i - start);
        const lost = played.lost === undefined ? undefined : Math.max(0, played.lost - start);
        if (!carried.length && lost === undefined) continue;
        for (const r of judgeBlade({ ...played, carried, lost }, { sword: prop.hand, hits, loop: motion.loop }, undefined, prop))
          verdicts.push({ ...r, at: r.at === undefined ? undefined : start + r.at });
        yield;
      }
      found.set(of, { ...told(verdicts), judged: judgedOf(verdicts, isLaid(of) ? of.fps : FPS) });
    } catch (e) {
      console.warn("A motion could not be checked:", e);
      found.set(of, { wrong: [], unread: [], judged: nobody(null) });
    }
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

  function keep(id: string, motion: Motion) {
    moves.set(id, motion);
    return motion;
  }
  const moveOn = (id: string) => moves.get(id) ?? keep(id, motionOf(entryOf(id)!.is, body));
  /** A text on this body. One without a sword is in no chain, and is not kept; nor is one of the project, which may be written anew. */
  const written = ({ id, is }: Entry) => (timesOf(is).sword && !isOwn(id) ? moveOn(id) : motionOf(is, body));
  const changes = revisions(body, written);
  function* edited(of: Revision): Generator<undefined, Solved | null> {
    const program = yield* changes.working(of);
    const { motion, residuals } = yield* program.evaluate();
    const clip = yield* clipping(of.id, motion, body);
    if (dropped.has(of) || !clip.tracks.every((track) => track.values.every(Number.isFinite))) return null;
    const { base } = of;
    const about = isLaid(base) ? aboutRecorded(base.recorded, motion) : { ...aboutOf(base, motion), elsewhere: true as const };
    const track = gripTrack(body, program, (id) => {
      const input = of.inputs.get(id);
      return input && isLaid(input) ? input.notes.sword : undefined;
    });
    const notes = rightsNow(of, body, motion);
    waiting.push(judge(of, clip, about, motion, track));
    ask();
    return {
      clip: new T.AnimationClip(of.id, clip.duration, [...clip.tracks, ...faceOfEdit(vrm, of, program)]),
      edited: { motion, residuals, prop: track.at, note: track.note }, speed: motion.speed, aside: motion.aside, way: motion.way, loop: motion.loop,
      cycles: about.kind === "run" ? 2 : about.kind === "walk" ? 3 : 1, on: { seat: motion.seat, wall: motion.wall },
      goes: goes(motion), held: isLaid(base) && notes.inPlace !== false, sword: track.first, swings: gripSwings(body, motion, track),
    };
  }
  function* solving(of: Of): Generator<undefined, Solved | null> {
    try {
      if (isEdit(of)) return yield* edited(of);
      if (isSet(of)) {
        for (const { motion } of chained.parts) {
          moveOn(motion);
          yield;
        }
        const { motion, swings } = yield* chaining(of, body, moveOn, chained.presses as Press[], FEW);
        keep(of.id, motion);
        // Its row says the first fault of its moves, so each of them is looked at.
        for (const id of movesOf(of)) waiting.push(preparing(entryOf(id)!));
        ask();
        return { clip: clipOf(of.id, motion, body), speed: 0, cycles: 1, loop: false, on: {}, goes: goes(motion), sword: swordIn(motion), swings };
      }
      if (isRan(of)) {
        // Its frames are not kept, only the clip: a minute of them takes 60 MB.
        const chain = yield* replaying(of.played, of.set, body, moveOn, FEW),
          clip = yield* clipping(of.id, chain.motion, body);
        ran.set(of, rowOfRan(of, chain));
        queueMicrotask(() => gone || heard());
        return { clip, speed: 0, cycles: 1, loop: false, on: {}, goes: goes(chain.motion), sword: swordIn(chain.motion), swings: chain.swings };
      }
      if (!isLaid(of) && !timesIn(of.is)) throw Error("its text cannot be read");
      const motion = isLaid(of) ? yield* giving(of.recorded, body) : written(of),
        { frames, speed, aside, way, loop, seat, wall } = motion,
        clip = clipOf(of.id, motion, body),
        about = isLaid(of) ? aboutRecorded(of.recorded, motion) : { ...aboutOf(of, motion), elsewhere: true as const };
      if (!clip.tracks.every(({ values }) => values.every((x) => Number.isFinite(x)))) throw Error("a bone would be nowhere");
      if (isLaid(of)) slides.set(of, Math.max(...SIDES.map((side) => slidesOf(body, frames, motion, side))));
      waiting.push(judge(of, clip, about, motion));
      ask();
      return {
        clip: new T.AnimationClip(of.id, clip.duration, [...clip.tracks, ...(isLaid(of) ? of.face : eyesOf(vrm, of))]),
        speed,
        aside,
        way,
        cycles: about.kind === "run" ? 2 : about.kind === "walk" ? 3 : 1,
        loop,
        on: { seat, wall },
        // Whoever sits down goes back with the hips too, and the camera stays.
        goes: isLaid(of) || motion.sword ? goes(motion) : undefined,
        held: isLaid(of) && of.notes.inPlace !== false,
        sword: isLaid(of) ? of.notes.sword && inHand(body, of.notes.sword.hand, of.notes.sword) : swordIn(motion),
        swings: swingsOf(body, motion),
      };
    } catch (e) {
      console.warn(`${of.id} cannot be worked out on this body:`, e);
      // Whoever plays it is told first.
      queueMicrotask(() => gone || heard());
      return null;
    }
  }
  const swordIn = ({ sword }: Motion) => sword && inHand(body, sword);
  /** A motion of the library as a file, or one put together of such: `from` says whose it is. */
  function asFile(motion: Motion, { id, from: { author, source, licence } }: Pick<Entry, "id" | "from">) {
    const sword = swordIn(motion);
    return fileOf(recordingOf(motion, body), {
      // What somebody wrote for this project is his own, until he says otherwise.
      rights: { scope: isOwn(id) ? "private" : "redistributable", author, source, licence },
      // Who sits down goes back with the hips while the feet stay: "In place" leaves that alone here, and has to do so in the file.
      ...(goes(motion) && { inPlace: false }),
      ...(sword && { sword: noteOf(body, sword, motion.frames.length - 1) }),
    });
  }
  /** Where the hips of a motion that says no way of its own are furthest from where they began. */
  function goes({ frames, speed, aside, way }: Pick<Motion, "frames" | "speed" | "aside" | "way">): Way | undefined {
    if (speed || aside || way) return;
    const { x, z } = frames[0].at.get("hips")!,
      far = frames.map(({ at }): Way => [at.get("hips")!.x - x, at.get("hips")!.z - z]).reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
    return Math.hypot(...far) > GOES * body.k ? far : undefined;
  }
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
    while (!solved.has(of) && !(isEdit(of) && dropped.has(of))) {
      const steps = going.get(of) ?? solving(of),
        step = steps.next();
      going.set(of, steps);
      if (step.done) done(of, step.value);
      yield;
    }
  }
  /** The same without holding the page up: pictures are drawn between its parts. */
  const soon = async (of: Of) => void (await between(preparing(of), () => gone));

  /** The set in somebody's hands, in steps: its motions solved, and all read of them that a press needs. Where the arms are hung anew
   *  meanwhile, from the beginning. */
  function* handing(of: Moveset): Generator<undefined, Player> {
    for (;;) {
      const { room } = body;
      for (const id of new Set([...movesOf(of), ...[of.walk, of.run].flatMap(({ legs, arms }) => [legs, arms])])) {
        moveOn(id);
        yield;
      }
      const player = new Player(of, body, moveOn);
      yield* warm(player);
      if (room === body.room) return player;
    }
  }

  let away = () => {};
  /** What a row says of the sword: which one, and from when to when it cuts, once that is known on this body. A weapon of the
   *  character's own has a shape of its own, and nobody knows where its blade runs. */
  function cutsOf(of: Of, swings = solved.get(of)?.swings): Pick<Clip, "blade" | "swings"> {
    if (isEdit(of)) {
      const note = solved.get(of)?.edited?.note;
      const seconds = ([a, b]: Span): [number, number] => [a / FPS, b / FPS];
      return {
        ...(note && !swords.own(note.hand) && { blade: { node: "sword", hand: note.hand, drawn: note.drawn.map(seconds) } }),
        ...(swings?.length && { swings: swings.map(seconds) }),
      };
    }
    const hand = isLaid(of) ? of.notes.sword?.hand : timesOf(isSet(of) ? entryOf(of.stance)!.is : isRan(of) ? entryOf(of.set.stance)!.is : of.is).sword,
      drawn = isLaid(of) ? of.notes.sword?.drawn : undefined,
      seconds = ([from, to]: Span): [number, number] => [from / FPS, to / FPS];
    return {
      ...(hand && !swords.own(hand) && { blade: { node: "sword", hand, ...(drawn && { drawn: drawn.map(seconds) }) } }),
      ...(swings?.length && { swings: swings.map(seconds) }),
    };
  }
  /** From which second on a move may be left for the next one, as its set says. */
  const leavesOf = (id: string) => SETS.flatMap((r) => Object.values(r.moveset!.moves)).find(({ motion }) => motion === id)?.leaves;
  /** The row of a set: its chain, whose blows and parts are the same on every body. */
  const rowOfSet = (of: Moveset): Omit<Clip, "name" | "label" | "group"> => {
    const s = (frame: number) => frame / FPS,
      dead = solved.get(of) === null,
      parts = chained.parts.map((p) => ({ clip: p.motion, from: s(p.from), to: s(p.to), at: s(p.at) }));
    return {
      ...cutsOf(of),
      fps: FPS, dur: s(chained.frames), hits: chained.hits.map(s), cancel: s(chained.leaves[0]), cancels: chained.leaves.map(s),
      phases: chained.parts.flatMap((p): [number, string][] => (p.move ? [[s(p.from), named(entryOf(p.motion)!.name)]] : [])), parts,
      written: { dead, wrong: dead ? [t("it cannot be worked out on these bones")] : faultOf(of), unread: [] },
    };
  };
  /** The row of a last run, with what lies on its moves and where each of them began. */
  function rowOfRan(of: Ran, { motion, parts, swings, leaves }: Chain): Omit<Clip, "name" | "label" | "group"> {
    const s = (frame: number) => frame / FPS;
    return {
      ...cutsOf(of, swings),
      fps: FPS, dur: s(motion.frames.length - 1), hits: motion.hits?.map(s), cancels: leaves.map(s),
      phases: parts.flatMap((p): [number, string][] => (p.move && !p.again ? [[s(p.from), named(entryOf(p.motion)!.name)]] : [])),
      parts: parts.map((p) => ({ clip: p.motion, from: s(p.from), to: s(p.to), at: s(p.at) })),
      written: { dead: false, wrong: [], unread: [] },
    };
  }
  /** The first fault of its moves, with the move's name. */
  const faultOf = ({ moves }: Moveset) =>
    Object.values(moves).flatMap(({ motion }) => ((e, fault) => (fault ? [t("In {move}: {fault}", { move: named(e.name), fault })] : []))(entryOf(motion)!, found.get(entryOf(motion)!)?.wrong[0])).slice(0, 1);
  /** The row of one in the list, but its name there. How long it is and when its feet stand is known before it is worked out. */
  const row = (of: Exclude<Of, Ran>): Omit<Clip, "name" | "label" | "group"> => {
    if (isSet(of)) return rowOfSet(of);
    const made = solved.get(of)?.edited?.motion;
    const times = isEdit(of)
      ? { frames: made ? made.frames.length - 1 : Math.round((of.edit.clock.at(-1)?.time ?? of.edit.duration) * FPS),
          stands: made?.stands ?? { left: [], right: [] }, hits: made?.hits }
      : isLaid(of) ? { frames: of.recorded.frames.length - 1, stands: of.recorded.stands, hits: of.recorded.baked?.hits } : timesIn(of.is);
    if (!times) return { dur: 0, written: { dead: true, wrong: [], unread: [], broken: true } };
    const { frames, stands, hits = [] } = times,
      leaves = leavesOf(isEdit(of) ? of.base.id : of.id),
      cancel = isLaid(of) ? undefined : isEdit(of) && leaves !== undefined ? outputAt(of.edit, leaves) ?? undefined : leaves,
      dead = solved.get(of) === null,
      { wrong, unread } = found.get(of) ?? { wrong: [], unread: [] },
      here = slides.get(of);
    return {
      ...cutsOf(of),
      ...(hits.length && { hits: hits.map((frame) => frame / FPS) }),
      ...(cancel !== undefined && { cancel }),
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
    changes,
    springClock,
    bodyGuards: () => bodyGuards(vrm),
    /** Use the same samples and room tests as the drape rule. Positions are returned in world space. */
    roomHit(): SpringHit | undefined {
      if (!body.loose.length) return;
      const { seat, wall } = now;
      const things: Parameters<typeof putThing>[3][] = [];
      if (seat) things.push((v) => outOf(seat, v));
      if (wall !== undefined) things.push((v) => outOfWall(wall, v));
      let hit: SpringHit | undefined;
      deepest(body.loose, vrm.scene, body.space, things, (index, bone, depth, point) => {
        hit = {
          name: index < 0 ? "floor" : seat && index === 0 ? "seat" : "wall",
          chain: bone.name, mm: Math.round(depth * 10000) / 10, point: point.clone(),
        };
      });
      if (hit) hit.point.applyMatrix4(body.space.clone().invert()).applyMatrix4(vrm.scene.matrixWorld);
      return hit;
    },
    body,
    /** The row of a last run; none before it is made. */
    ran: (of: Ran) => ran.get(of),
    /** The motion on this body, ready to play; null when it cannot be worked out. */
    ready: solve,
    soon,
    /** It is going to be played: worked out before, where there is time. */
    prepare(of: Of) {
      waiting.push(preparing(of));
      ask();
    },
    handing,
    /** Puts the body as it is in a frame of a motion that is made while it plays, without a clip. */
    put: posedBy(body),
    /** A file whose motion can be put on this body: it says how a whole person moves. Null for any other. `clip`: what three-vrm
     *  made of it here. */
    open(id: string, bytes: ArrayBuffer, clip: T.AnimationClip, fps: number): Laid | null {
      const file = openMotion(new Uint8Array(bytes));
      if ("refused" in file) return null;
      return { id, hash: revisionOf(new Uint8Array(bytes)), fps, recorded: file.recorded, notes: file.notes, face: clip.tracks.filter(({ name }) => !turned.has(T.PropertyBinding.parseTrackName(name).nodeName)) };
    },
    /** One of them as a file. `said`: what the shelf says of it, and the stricter word counts. A last run is played once more for its
     *  frames, between pictures. */
    file(of: Of, said?: Notes["rights"]): Uint8Array | undefined | Promise<Uint8Array | undefined> {
      if (isEdit(of)) {
        const made = solve(of)?.edited;
        if (!made) return;
        const { motion, note } = made;
        // A changing hand or socket needs the editable JSON. A single static note would tell a different story.
        const notes = { ...rightsNow(of, body, motion), sword: note };
        if (said) notes.rights.scope = stricter(notes.rights.scope, said.scope);
        return fileOf(bakeOf(motion, body), notes);
      }
      if (isRan(of)) return between(replaying(of.played, of.set, body, moveOn, FEW), () => gone).then((chain) => chain?.motion && asFile(chain.motion, entryOf(of.set.stance)!));
      if (!isLaid(of)) {
        if (isSet(of) && !solve(of)) return;
        return isSet(of) ? asFile(moves.get(of.id)!, entryOf(of.stance)!) : asFile(written(of), of);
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
      changes.clear();
      for (const all of [solved, going, found, slides, ran, moves]) all.clear();
      waiting.length = 0;
      return were;
    },
    /** A motion that nobody plays here any more, and its clip if it had one. */
    forget(of: Of) {
      if (isEdit(of)) dropped.add(of);
      else if (!isSet(of) && !isRan(of)) changes.remove(of);
      const had = solved.get(of);
      for (const all of [solved, going, found, slides, ran]) all.delete(of);
      return had?.clip;
    },
    /** What the rules say of it on this body, once they have read it: nothing where it breaks none. */
    async judged(of: Exclude<Of, Ran>): Promise<readonly Judged[]> {
      if (isSet(of)) {
        await soon(of);
        if (gone || !solved.get(of)) return nobody(null);
        // The rules read each move by itself, and the chain is put together from them.
        const all: Judged[] = [];
        for (const id of movesOf(of)) all.push(...(await this.judged(entryOf(id)!)).map((one) => ({ ...one, move: id })));
        return all;
      }
      for (;;) {
        await soon(of);
        const { judged } = found.get(of) ?? {};
        if (judged) return judged;
        if (gone || solved.get(of) === null || (isEdit(of) && dropped.has(of))) return nobody(isLaid(of) || isEdit(of) ? null : whyNot(of.is));
        // The arms may hang another way meanwhile: then it is worked out once more.
        await new Promise((r) => setTimeout(r, 50));
      }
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
    /** A group on `ground` that lies in the axes of the character as it stands there now. */
    axesOn(ground: T.Object3D) {
      const axes = new T.Group();
      axes.applyMatrix4(toGround(vrm.scene, body.space, ground));
      ground.add(axes);
      return axes;
    },
    /** The sword of the motion that plays. */
    sword: swords,
    /** The character goes: nothing is read of it any more. */
    drop() {
      gone = true;
      changes.clear();
      waiting.length = 0;
      swords.drop();
      away();
    },
  };
}
