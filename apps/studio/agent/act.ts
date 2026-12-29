// What an agent can do in a window of the Studio (docs/planning/agent-access.md, AX6): see where it is, open a place in it,
// run a command of the table (marks.ts), take a picture of the stage, measure what a frame costs. line.ts calls it for a
// window the user opened to agents; a hidden browser of the agent's own calls it as __studio.agent(), for a picture when no
// window is open, to look for faults in a character's clips, with a picture of the worst, and to make a film of one
// (tools/studio/look.mjs). Every answer and every refusal is read by a model, so they are in English.
import type { Clip } from "../../../packages/project-api/scene";
import { withPicture } from "../../../packages/renderer/covered";
import { bare, clipNamed, notOne } from "../../api/clip-name";
import { clash } from "../../api/picture";
import { PARTS, type Part } from "../closeup";
import { loadOther, otherWords, t } from "../lang";
import { isMeant, type Checked } from "../faultkept";
import { clipTitle } from "../motion";
import { BASES, isOwn, POSES, SETS, SWORDPLAY } from "../motions/given";
import type { Judged } from "../motions/judged";
import { isPicture, references, type Place, type Reference } from "../project/references";
import { agentWork, outsideWork, unsavedWork } from "../project/session";
import type { RigMode } from "../rig";
import type { StudioState } from "../state";
import { commands, type Command } from "../ui/commands";
import { choicesOf } from "../ui/palette";
import { every, signal } from "../ui/store";
import { busy, startTask, tasks, type Task } from "../ui/tasks";
import { RATE, canFilm } from "../video/codec";
import type { Film, record } from "../video/record";
import { framesOf as filmFrames, lastFrame, shownIn } from "../video/takes";
import { videoAt } from "../videoat";
import { roomChoices } from "../vfx/labhost";
import { WORKSPACES, workspaceOf } from "../workspaces";
import { frames } from "./frames";
import { markOf } from "./marks";
import { pair, sheet, sizeOf, whole } from "./sheet";
import { callEnds, heldHere, jobName } from "./state";

/** Why not, for the agent to read. What stands on the stage may be a model the user keeps to themself, and what a refusal says of
 *  one is not told then (apps/mcp/kept.ts), unless it is marked `plain`: true where its words name nothing of who stands there,
 *  no clip, move, bone or job; the id of a command where they are what that command says of itself. */
export class No extends Error {
  plain?: true | string;
  static plain(words: string, of: true | string = true) {
    return Object.assign(new No(words), { plain: of });
  }
}

export interface AgentHost {
  project: string;
  snapshot(): StudioState;
  /** `late`: it was stopped, or the user went elsewhere while the item loaded; the rest was not done. */
  restore(s: Partial<StudioState>, stop?: AbortSignal): Promise<{ applied: string[]; skipped: string[]; late: boolean }>;
  link(s?: StudioState): string;
  /** No clip on the bar, as an item stands when it comes on the stage: what restore() has no word for. */
  rest(): void;
  /** The item on the stage, and the name of the item of an id, where there is one. */
  item(): { id: string; name: string };
  nameOf(id: string): string | undefined;
  /** The Character workshop has the stage, also on the way into it and out; and who stands there in place of the item, by
   *  name, in the Training room ("" for nobody). */
  workshop(): boolean;
  instead(): string;
  clips(): Clip[];
  moves(): { id: string; name: string }[];
  /** The effects placed on the item, one of them off the stage until what this gives back is called, and a promise for when
   *  they stand there. */
  placed(): { id: string; effect: string; name: string; here: boolean; shows: boolean; draws: number }[];
  without(id: string): () => void;
  settled(): Promise<unknown>;
  /** Where the camera stands; and from which side it looks, in radians round from the item's front and up, and whether it is
   *  close to a part of the item. */
  eye(): number[];
  view(): { round: number; tilt: number; part: boolean };
  /** Another version of the clip is drawn as well, over the item or beside it (apps/studio/versions); `bare`: and no effects. */
  second(): { as: "over" | "beside"; bare: boolean } | undefined;
  /** The camera as an agent moves it (apps/studio/camera.ts). */
  camera: {
    /** Both give the camera back as it stands now, once what they give is called; lent, what plays and turns stands still, and
     *  a view the user asks for ends it, as another moment does. Nobody is told where it stands meanwhile, unless it is `here`,
     *  for a picture of the place the user sees too: with `stays` it is left there. */
    keep(): () => void;
    lend(here: boolean, close?: boolean): (stays?: boolean) => void;
    readonly lent: boolean;
    /** It does not turn round the item by itself any more. */
    rest(): void;
    /** Close to a part as it stands now, from where it is seen best; false for an item without bones for it. */
    part(id: Part): boolean;
    /** So many degrees round from the item's own front: all of it, its head or a part; false as above. */
    round(degrees: number, about?: Part | "portrait"): boolean;
    /** How far round the last picture was taken, 0 to 360; and its place, which stand() takes back. */
    readonly degrees: number;
    readonly spot: number[];
    stand(spot: number[]): void;
    /** With or without perspective, until what it gives is called; why it cannot be without now, "" when it can; and whether the
     *  last picture was. */
    flatten(on: boolean): void;
    bent(): string;
    readonly flat: boolean;
  };
  /** The parts of the item the camera can go close to. */
  parts(): Part[];
  /** What the item is drawn in on the stage in place of its own look; and another one for a picture, which what comes back
   *  ends (false when it had ended before), or null where the item cannot be drawn so (apps/studio/rig.ts). */
  /** How many parts of the item are put away. */
  hidden(): number;
  look: { drawn(): { mode?: RigMode; bone?: string }; lend(mode: RigMode, bone?: string): Promise<(() => boolean) | null> };
  /** The camera and the look are the user's again, also those still on their way to a picture. */
  giveBack(): void;
  /** A note, and its place put on the stage as it was written: `gone` is what could not come back. */
  note(id: string): Promise<{ item: string; itemName: string; clip?: string; t?: number; frame?: number; ws?: string; room: boolean; look?: { mode: RigMode; bone?: string }; show(stop?: AbortSignal): Promise<{ gone: string[]; late: boolean }> } | undefined>;
  /** A move brings dark surroundings of its own just now, whatever the ground is. */
  dark(): boolean;
  /** A copy of the next frame drawn: the stage, without the panels and buttons over it. */
  frame(): Promise<HTMLCanvasElement>;
  /** A film of the clip on the stage (apps/studio/video/record.ts): why none can be taken now, whether it can have sound, and
   *  the film, null when it was stopped. */
  film: { why(): string | undefined; heard(): Promise<boolean>; take(film: Film, task: Task): ReturnType<typeof record> };
  /** Show the stage where the workspace has a page of its own over it. */
  stage(): void;
  cost(): { calls: number; triangles: number; programs: number; geometries: number; textures: number; gpuBytes: number; fps: number; p95: number; max: number };
  /** The motion check over every clip or those named (apps/studio/faultcheck.ts); null when it was stopped. */
  faults(clips?: readonly string[]): Promise<Checked | null>;
  /** What the rules of the Motion library say of a motion written as text on who stands there, once they have read it: nothing
   *  where it breaks none (apps/studio/motions/judged.ts). */
  judged(clip: string): Promise<readonly Judged[]>;
  review(clip: Clip): Promise<unknown>;
  /** What goes on that an agent must not disturb: the user's note or fight, or a long job, whoever began it. */
  engaged(): string | undefined;
}
export interface Call {
  does: "state" | "open" | "run" | "picture" | "cost" | "faults" | "film";
  args: Record<string, unknown>;
}
export interface Acted {
  answer: unknown;
  /** A JPEG, base64. */
  picture?: string;
  /** An MP4: its address in this page, for as long as the page stands (tools/studio/look.mjs saves it). */
  film?: string;
}

const text = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
const framesOf = (c: Clip) => Math.round(c.dur * (c.fps ?? 30));

// ---- Where the window is --------------------------------------------------------------------------------------------
/** A side in words, by the degrees round from the item's front. */
function sideWords(degrees: number) {
  const turn = ((degrees % 360) + 540) % 360 - 180,
    far = Math.abs(turn),
    side = turn > 0 ? "left" : "right";
  return far < 35 ? "from the front" : far < 70 ? `from the front and its ${side}` : far < 110 ? `from its ${side} side` : far < 145 ? `from behind and its ${side}` : "from behind";
}
/** The Versions tab has two bodies on the stage: which of them is the clip. By the sides of the picture: those of the item are
 *  its own, and it may face any way. */
const SECOND = { beside: "with another version of the clip on the left of the picture and the clip itself on the right", over: "with another version of the clip over it, in one colour where the two differ" };
function secondWords(o: AgentHost) {
  const second = o.second();
  return second && SECOND[second.as] + (second.bare ? ", effects hidden" : "");
}
const joined = (...words: (string | false | undefined)[]) => words.filter(Boolean).join(", ");
/** From where the stage is seen, in words: the user may have turned the camera, so a preset's name does not say it. */
function viewWords(o: AgentHost, s: StudioState) {
  if (s.room) return "as the open effect room shows it";
  const { round, tilt, part } = o.view(),
    zoom = s.cam?.[2] ?? 1;
  return [sideWords((round * 180) / Math.PI), tilt > 0.6 && "from above", tilt < -0.2 && "from below", o.camera.flat && FLAT, part ? "close to one part" : s.near ? "not about its middle, so part of it may be outside the picture" : s.shot === "portrait" ? "close to the head" : "all of it", zoom < 0.8 && "nearer than usual", zoom > 1.3 && "farther than usual"].filter(Boolean).join(", ");
}
const FLAT = "without perspective";
/** The shared stage has two grounds, each with its light; the Training room has others, by their id. */
const GROUND = { light: "studio", dark: "neutral-grid:dark" };
const groundOf = (key: string) => (Object.entries(GROUND).find(([, k]) => k === key) ?? [key])[0];
/** Asks the store what the user lets agents see, each time before it is told or shown: another window may have taken it back.
 *  False where it gives no answer. */
const known = () => references.fresh().then(() => true, () => false);
/** What "show" takes, as the material modes of the Rig tab. */
const LOOKS: Record<string, RigMode> = { original: "base", clay: "clay", wireframe: "wire" };
function lookWords({ mode, bone }: { mode?: RigMode; bone?: string }) {
  if (mode === "clay") return "in clay";
  if (mode === "wire") return "as a wireframe";
  if (mode === "weight") return `in the weights of the bone ${bone}`;
  return mode === "segment" ? "in the colours of the bones that lead it" : undefined;
}
/** What the item is drawn in on the stage; an open effect room has a look of its own. */
const lookOf = (o: AgentHost, s = o.snapshot()) => (s.room ? {} : o.look.drawn());
const state = async (o: AgentHost) => named(o, await known());
/** `sure`: what known() said just now. Nothing is waited for here, so that a picture and its words are of the same frame. */
function named(o: AgentHost, sure: boolean) {
  const s = o.snapshot(),
    look = lookOf(o, s),
    clip = s.clip ? o.clips().find((c) => c.name === s.clip) : undefined,
    fps = clip?.fps ?? s.fps ?? 30,
    hidden = s.room || o.workshop() ? 0 : o.hidden(),
    bare = !!o.second()?.bare;
  const ref = s.clip ? references.of({ item: o.item().id, clip: s.clip }) : undefined;
  return {
    project: o.project,
    workspace: s.ws,
    item: o.item(),
    ...(s.clip && { clip: { name: s.clip, frame: Math.round((s.t ?? 0) * fps), frames: clip ? framesOf(clip) : undefined, fps, playing: !!s.run } }),
    // Its name too is the user's to show, and by its id a picture is asked for.
    ...(ref && { reference: { ...(ref.agents && sure ? { open: true, name: ref.name, ...(isPicture(ref) && { id: references.idOf(ref) }) } : { open: false }), ...(isPicture(ref) && { picture: true }) } }),
    ...(s.fx && { move: { id: s.fx, step: s.step } }),
    ...(s.src && { source: s.src }),
    ...(s.room && { room: s.room.id }),
    camera: s.shot,
    view: joined(viewWords(o, s), s.room ? undefined : secondWords(o)),
    ground: groundOf(s.arena),
    ...(lookWords(look) && { drawn: lookWords(look) }),
    // Counted only: what the parts are called stays with who made the model.
    ...(hidden && { away: `${hidden} ${hidden === 1 ? "part" : "parts"} of the model put away, which no picture or film here shows` }),
    ...(o.dark() && { surroundings: "dark, brought by the move itself: the ground does not show here" }),
    effects: o.placed().filter((p) => p.here).map(({ id, effect, name, shows, draws }) => ({ placed: id, effect, name, shows: shows && !bare, meshes: bare ? 0 : draws })),
    running: tasks.peek().map((x) => ({ name: jobName(x, o.item().id), done: x.done.peek(), of: x.total })),
    seen: !document.hidden,
    // Who is made in the Character workshop is private, and the state is of the item behind them.
    open: o.link({ ...s, held: o.workshop() ? undefined : heldHere(), mode: look.mode, bone: look.bone }),
  };
}

// ---- Commands -------------------------------------------------------------------------------------------------------
const MOST = 40;
/** A character's clips begin with the base motions, and what the user gave it comes after them: an agent has to see that too. */
const MOST_CHOICES = 100;
function choices(id: string) {
  const list = id.startsWith("room.") ? roomChoices(id) : choicesOf(id)?.map((c) => ({ takes: c.args, is: c.label }));
  return list?.length ? { choices: list.slice(0, MOST_CHOICES), more: list.length > MOST_CHOICES ? list.length - MOST_CHOICES : undefined } : {};
}
/** Why a command does nothing now, in its own words. Those of one that waits for a job have its name in them. */
function offBecause(c: Command, item: string) {
  if (!c.enabled || c.enabled()) return undefined;
  const why = c.why?.() ?? "not here, or not now",
    job = busy.peek();
  return job ? why.replace(job.label, () => jobName(job, item)) : why;
}
/** The commands an agent may run whose id, name or group has the words, in either language: all of them, or as many as any
 *  command has. */
async function listed(words: string, item: string) {
  await loadOther();
  const all = bare(words).split(/\s+/).filter(Boolean);
  const some = commands.all().flatMap((c) => {
    const mark = markOf(c.id);
    if (!mark || mark.use === "never") return [];
    const of = bare([c.id, c.title, c.group, otherWords(c.title), otherWords(c.group)].join(" ")),
      has = all.filter((w) => of.includes(w)).length;
    return has || !all.length ? [{ c, mark, has }] : [];
  });
  const most = Math.max(0, ...some.map((x) => x.has)),
    found = some.filter((x) => x.has === most);
  return {
    commands: found.slice(0, MOST).map(({ c, mark }) => ({
      command: c.id,
      does: c.title,
      takes: mark.takes,
      changes: mark.use === "edit" || undefined,
      off: offBecause(c, item),
      // The choices of a few are worth reading; those of forty are not.
      ...(found.length <= 5 && choices(c.id)),
    })),
    more: found.length > MOST ? found.length - MOST : undefined,
  };
}
/** What a command gave back, as far as it can be told. */
function told(v: unknown) {
  if (v === undefined || typeof v === "function") return undefined;
  try {
    const s = JSON.stringify(v);
    return s === undefined ? undefined : s.length > 4000 ? s.slice(0, 4000) + " …" : (JSON.parse(s) as unknown);
  } catch {
    return undefined;
  }
}
/** Where the commands are that a workspace brings when it is first shown. */
const COMES: Record<string, string> = {
  lib: "it comes with the workspace library",
  sfx: "it comes with the workspace sfx",
  avatar: "it comes with the workspace charakuru",
  dossier: "it comes with the workspace vfx",
  room: "it is there while its effect room is open (vfx.room.open)",
  compare: "it comes with the panel lab:compare (ui.show)",
};
const PATIENCE = 20_000;
/** The long jobs agents began, which end with the line (line.ts); one the user began does not. */
export const begun = new Set<Task>();
/** A job that begins while this is at work is the agent's own. */
type Own = <R>(does: () => Promise<R>) => Promise<R>;
async function run(o: AgentHost, a: Call["args"], own: Own, stop?: AbortSignal) {
  const id = text(a.command) ?? "",
    c = commands.all().find((x) => x.id === id),
    mark = markOf(id);
  if (mark?.use === "never") throw No.plain(`"${id}"${c ? ` (${c.title})` : ""} is not for an agent. ${mark.why}`);
  if (!c) throw No.plain(mark ? `"${id}" is not here yet: ${COMES[id.split(".")[0]] ?? "it comes with its workspace"}. Open that first.` : `The Studio has no command "${id}". The window's state lists them: "commands" takes words to look for.`);
  if (!mark) throw No.plain(`"${id}" (${c.title}) is not marked for agents, so it stays with the user. Tell them what you would do with it.`);
  if (mark.use === "edit" && (await agentWork()).may !== "edit")
    throw No.plain(`"${id}" (${c.title}) changes the user's work, and they let agents only look at this project. They allow it in the Studio, in the panel Assets: Agents, "May edit". Tell them what you want to change.`);
  const off = offBecause(c, o.item().id);
  if (off) throw No.plain(`"${id}" (${c.title}) is off now: ${off}.`, id);
  if (a.args === undefined && mark.needs) throw No.plain(`"${id}" (${c.title}) needs "args": ${mark.takes}.`);
  stop?.throwIfAborted();
  let late: ReturnType<typeof setTimeout> | undefined;
  const LONG = Symbol("long");
  // A trial is useful only while the caller is connected. Disconnect its call signal after delivery so
  // the human can touch the stage and still decide whether to keep the proposal.
  const proposal = id === "motion.propose" ? new AbortController() : undefined;
  const cancel = () => proposal?.abort();
  if (proposal) stop?.addEventListener("abort", cancel, { once: true });
  const args = proposal ? { input: a.args, stop: proposal.signal } : a.args;
  let got: unknown;
  try {
    got = await own(() => Promise.race([commands.run(id, args), new Promise((done) => (late = setTimeout(done, PATIENCE, LONG)))]));
    if (proposal && got === LONG) {
      cancel();
      throw No.plain("The proposal timed out. No copy was kept.");
    }
  } finally {
    clearTimeout(late);
    if (proposal) stop?.removeEventListener("abort", cancel);
  }
  await frames(2);
  return {
    ran: id,
    ...(got === LONG ? { still: "It is still running; the window's state says under \"running\" how far it is." } : { gave: told(got) }),
    ...(got === false && { note: `It did nothing: look at "args". It takes: ${mark.takes ?? "nothing"}.` }),
    ...(mark.use === "edit" && { saved: proposal ? "Draft only. Only the user may accept and keep it." :
      "Not saved: the user sees the change, can undo it with Ctrl+Z, and saves it themselves." }),
    window: await state(o),
  };
}

// ---- A place --------------------------------------------------------------------------------------------------------
/** A clip's label in the language not shown; one put together ("S1 · Level slash") is known by its parts. */
const inOther = (label: string) => otherWords(label) || label.split(" · ").map((p) => otherWords(p) || p).join(" · ");
/** Workspaces where the stage, and with it a clip, shows. */
const STAGES = ["character", "animation", "vfx", "library"];
const isPart = (camera: string | undefined): camera is Part => PARTS.some((p) => p.id === camera);
const PLACE = ["item", "clip", "frame", "move", "step", "workspace", "camera", "ground"] as const;
const placeNamed = (a: Call["args"]) => PLACE.some((k) => a[k] !== undefined);

const ANGLES = () => (choicesOf("camera.shot") ?? []).map((c) => String(c.args));
/** The item has no bones for that part: what works in its place. */
const without = (o: AgentHost, part: Part) =>
  new No(`${o.item().id} has no ${part.endsWith("hand") ? "hand" : part === "feet" ? "foot" : "arm"} bones the Studio can read, so there is no "${part}". Take ${[...ANGLES(), ...o.parts()].map((c) => `"${c}"`).join(", ")}.`);

/** The user is not where the agent had gone, or was going. */
const ELSEWHERE = "The user went to another place in this window meanwhile, and it is theirs. Try again in a moment.";
/** What the user or a long job does here, or else `or`. */
function meanwhile(o: AgentHost, or: string) {
  const at = o.engaged(),
    job = busy.peek();
  if (!at || !job) return No.plain(at ?? or);
  // The name of a job may be that of a clip.
  return jobName(job, o.item().id) === job.label ? new No(at) : No.plain(at.replace(`"${job.label}"`, "A long job"));
}
/** Does it, and calls `back` when it fails, or as soon as it is stopped: its next step may never come. */
async function orBack<R>(back: () => void, stop: AbortSignal | undefined, does: () => Promise<R>): Promise<R> {
  stop?.addEventListener("abort", back);
  try {
    return await does();
  } catch (e) {
    if (!stop?.aborted) back();
    throw e;
  } finally {
    stop?.removeEventListener("abort", back);
  }
}
async function open(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  const item = text(a.item),
    clip = text(a.clip),
    move = text(a.move),
    camera = text(a.camera),
    ground = text(a.ground),
    now = o.snapshot();
  if (item && !o.nameOf(item)) throw No.plain(`There is no item "${item}" in ${o.project}. list_contents gives the ids.`);
  // The clip on the stage is of who stands there now.
  if (a.frame !== undefined && !clip && (!now.clip || (item && item !== o.item().id))) throw No.plain('Name the "clip" the frame is of.');
  if (clip && move) throw No.plain("Name a clip or a move, not both.");
  if (ground && !Object.hasOwn(GROUND, ground)) throw No.plain(`There is no ground "${ground}". There are: ${Object.keys(GROUND).join(", ")}.`);
  const asked = text(a.workspace),
    named = asked === undefined ? undefined : workspaceOf(asked);
  if (asked !== undefined && !named) throw No.plain(`There is no workspace "${asked}". There are: ${WORKSPACES.map((w) => w.id).join(", ")}.`);
  const timed = clip !== undefined || a.frame !== undefined,
    here = STAGES.includes(now.ws) && !(timed && now.ws === "character");
  const ws = named ?? (move ? "vfx" : here ? now.ws : timed ? "animation" : "character");
  /** Where the agent has gone; the user may go on from there. */
  const at = () => [o.item().id, o.snapshot().ws].join();
  let mine = at();
  /** One step after another: when the user stops the agent or goes elsewhere, the rest is not done. */
  const holds = () => {
    stop?.throwIfAborted();
    if (at() !== mine) throw No.plain(ELSEWHERE);
  };
  const go = async (s: Partial<StudioState>) => {
    holds();
    const done = await o.restore(s, stop);
    stop?.throwIfAborted();
    if (done.late) throw No.plain(ELSEWHERE);
    return done;
  };
  await go({ ...(item && { item }), ws });
  if (item && o.item().id !== item) throw No.plain(`"${item}" could not be put on the stage; its file may be missing on this computer.`);
  mine = at();
  // The item comes back on the stage a frame after the workshop is left, from its beginning.
  if (ws !== "charakuru" && o.workshop()) await frames(2);
  // From here on a refusal leaves the camera as it was.
  await orBack(o.camera.keep(), stop, async () => {
    // A view that was asked for does not go on turning.
    if (camera) o.camera.rest();
    if (ground) await go({ arena: GROUND[ground as keyof typeof GROUND] });
    if (camera && !isPart(camera)) {
      const { skipped } = await go({ shot: camera as StudioState["shot"] });
      if (skipped.length) throw No.plain(`There is no camera angle "${camera}". Its choices: ${[...ANGLES(), ...PARTS.map((p) => p.id)].join(", ")}.`);
    }
    if (timed) {
      const said = clip ?? now.clip!,
        found = clipNamed(o.clips().map((c) => ({ c, name: c.name, label: c.label, labelVi: c.label && inOther(c.label) })), said),
        c = found.clip?.c;
      if (!c) throw new No(notOne(o.item().id, said, found));
      if (c.written?.dead) throw new No(`The motion "${c.name}" cannot be played on ${o.item().id}: ${c.written.lost ? "its file is missing" : "its bones do not take it"}. Choose another clip.`);
      const frame = count(a.frame) ?? 0;
      if (frame > framesOf(c)) throw new No(`The clip "${c.name}" has the frames 0 to ${framesOf(c)}.`);
      await go({ clip: c.name, t: frame / (c.fps ?? 30) });
    }
    if (move) {
      if (!o.moves().some((m) => m.id === move)) throw new No(`${o.item().id} has no move "${move}". Its moves: ${o.moves().map((m) => m.id).join(", ") || "none"}.`);
      await go({ fx: move, step: Math.round(count(a.step) ?? 0) });
    }
    await o.settled();
    holds();
    // From where it is seen best, which only the pose says.
    if (isPart(camera) && !o.camera.part(camera)) throw without(o, camera);
  });
  await frames(2);
  holds();
  if (ground && o.snapshot().arena !== GROUND[ground as keyof typeof GROUND]) throw No.plain(ELSEWHERE);
}

// ---- A picture ------------------------------------------------------------------------------------------------------
const WIDEST = 1280;
/** The camera goes to a new place in its own time; a picture on the way there shows nothing of use. `goes` throws when nobody
 *  waits for it any more: a figure that travels takes the user's camera with it, which then never stands still. */
async function still(o: AgentHost, goes: () => void) {
  let was = "";
  for (let n = 0; n < 90; n++) {
    const now = [...o.eye(), innerWidth].map((x) => x.toFixed(3)).join();
    if (now === was) return;
    was = now;
    await frames(3);
    goes();
  }
}
/** What stands on the stage, as an answer names it: a clip that is held at its moment, one that plays at any. */
const standing = (o: AgentHost) => (({ ws, item, arena, clip, run, t, fx, step, src, room, mode, bone, hide }) => JSON.stringify([[item, clip, run ? undefined : t, fx, step, src, room?.id], ws, arena, mode, bone, hide]))(o.snapshot());
/** Of that, the item and what plays, without where and in which look it is seen. */
const onBar = (was: string) => JSON.stringify((JSON.parse(was) as unknown[])[0]);
const CHANGED = "The view was changed while the picture was taken. Take it again.";
/** Refuses what is private, and what the answer would not name: somebody else on the stage, or not what `was` there. */
function same(o: AgentHost, was?: string) {
  if (o.workshop()) throw No.plain("There is no picture of the Character workshop for an agent, and nothing is measured there: what is made in it is private. A character that is finished can be opened as an item.");
  if (o.instead()) throw No.plain(`In the Training room ${o.instead()} stands on the stage in place of ${o.item().id}. Name the "item" to look at.`);
  if (was !== undefined && standing(o) !== was) throw meanwhile(o, CHANGED);
}
/** Every frame an agent gets is taken by the `shot` this hands out: the stage as it stands, without the panels over it. The
 *  camera is lent for it, so that what plays and turns stands still, and after each frame what stands there is compared with
 *  what `was` there, which the answer names. `does` waits for nothing but its shots: the user has their part between two frames.
 *  `here`: of the place the user sees too, where the camera stays; else, and after a refusal, it stands where it was, or where
 *  the user meanwhile put it. `flat`: without perspective or with it, for these frames only. */
async function lent<R>(o: AgentHost, was: string, stop: AbortSignal | undefined, here: boolean, flat: boolean | undefined, does: (shot: () => Promise<HTMLCanvasElement>) => Promise<R>, close = false): Promise<R> {
  const mine = () => {
    stop?.throwIfAborted();
    same(o, was);
    if (!o.camera.lent) throw meanwhile(o, CHANGED);
  };
  // What may never come is waited for before: lent, the camera does not follow the mouse.
  await o.settled();
  stop?.throwIfAborted();
  same(o, was);
  const give = o.camera.lend(here, close),
    back = () => give();
  // As soon as it is stopped: its next step may never come.
  stop?.addEventListener("abort", back);
  try {
    if (flat && o.camera.bent()) throw No.plain('The picture cannot be without perspective here: an effect plays, which is drawn right only with it, or the stage of this project always has it. Leave "flat" out.');
    if (flat !== undefined) o.camera.flatten(flat);
    const got = await does(async () => {
      mine();
      await still(o, mine);
      const stage = await o.frame();
      mine();
      return stage;
    });
    mine();
    give(here);
    return got;
  } finally {
    stop?.removeEventListener("abort", back);
    back();
  }
}
/** A spot is of a picture with perspective unless it came with "flat". */
const flatOf = (a: Call["args"]) => (a.flat === undefined && a.spot !== undefined ? false : (a.flat as boolean | undefined));
const flatly = (o: AgentHost) => o.camera.flat && { flat: true };
/** How far two spots are from each other (m). */
const beside = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]));
/** The most moments of a clip in one picture. */
const MOMENTS = 8;
type Cell = Parameters<typeof sheet>[0][number];
/** The video or the picture kept with this clip, or the picture of this id on whatever clip it lies, once the user lets agents see
 *  it. Whose clip that is no answer tells: they may keep that one to themself. */
async function shared(by: Place | string | undefined): Promise<Reference> {
  if (!(await known())) throw No.plain("The project's store did not answer, so it is not known whether you may see the reference. Try again.");
  if (typeof by === "string") {
    const ref = references.named(by);
    if (!ref?.agents) throw No.plain(`No picture "${by}" is open to agents. The user keeps one with a clip in Animation, Reference, and turns on "Agents may see it". A video cannot be named here: with its own clip "reference" is true.`);
    return ref;
  }
  const ref = by && references.of(by);
  if (!ref) throw new No(`${by ? `No reference video is kept with the clip "${by.clip}", and no picture` : "There is no clip on the stage"}. The user keeps one with a clip in the Studio: workspace Animation, panel Reference, "Keep with this clip".`);
  if (!ref.agents) throw new No(`The user keeps a reference ${isPicture(ref) ? "picture" : "video"} with this clip and does not let agents see it. They allow it in the Studio: workspace Animation, panel Reference, "Agents may see it".`);
  return ref;
}
/** What "reference" names, opened. `holds` refuses what was taken back or changed while the pictures were made. */
async function besides(o: AgentHost, { reference, round }: Call["args"]) {
  if (!reference) return undefined;
  const { clip } = o.snapshot(),
    by = typeof reference === "string" ? reference : clip ? { item: o.item().id, clip } : undefined,
    ref = await shared(by),
    drawn = isPicture(ref),
    lost = () => {
      throw new No(`The reference ${drawn ? "picture" : "video"} could not be opened; its file may be missing on this computer.`);
    };
  if (round !== undefined && !drawn) throw new No('"round" goes with a reference picture, not with a video, which has one frame for each moment of the clip. Leave "round" out, or "reference".');
  return {
    image: drawn ? await references.picture(ref).catch(lost) : undefined,
    film: drawn ? undefined : await references.film(ref).catch(lost),
    told: drawn && { beside: { id: references.idOf(ref), name: ref.name } },
    async holds() {
      if ((await shared(by)).hash !== ref.hash) throw new No("The user put another reference in place of this one meanwhile. Take the picture again.");
    },
  };
}
const BESIDE = "the reference picture";
/** A clip held at one of its frames, for `take` as in lent(). `at.was` is what stood there last, and stands there now: where the
 *  user has gone since is theirs, and the clip is not put back over it. */
async function heldAt<R>(o: AgentHost, at: { was: string }, clip: Clip, frame: number, stop: AbortSignal | undefined, here: boolean, flat: boolean | undefined, take: Parameters<typeof lent<R>>[5]): Promise<R> {
  stop?.throwIfAborted();
  same(o, at.was);
  const { applied } = await o.restore({ clip: clip.name, t: frame / (clip.fps ?? 30) }, stop);
  if (applied.includes("clip")) at.was = standing(o);
  stop?.throwIfAborted();
  if (!applied.includes("clip")) throw No.plain(CHANGED);
  return lent(o, at.was, stop, here, flat, take);
}
/** Some moments of the clip on the stage in one picture, and which they are. Where "reference" was asked for, each has the frame of
 *  the video beside it; a picture has no time, and stands beside the only one or after them all. */
async function moments(o: AgentHost, a: Call["args"], was: string, sure: boolean, stop?: AbortSignal) {
  const s = o.snapshot(),
    clip = o.clips().find((c) => c.name === s.clip);
  if (!clip) throw new No('Name the "clip" the picture is of: only a clip has "frames" and a "reference".');
  const fps = clip.fps ?? 30,
    list = a.frames === undefined ? [Math.round((s.t ?? 0) * fps)] : (a.frames as unknown[]);
  if (!Array.isArray(list) || !list.length || list.length > MOMENTS || list.some((f) => count(f) === undefined || !Number.isInteger(f))) throw No.plain(`"frames" is a list of 1 to ${MOMENTS} frames of the clip.`);
  if (Math.max(...(list as number[])) > framesOf(clip)) throw new No(`The clip "${clip.name}" has the frames 0 to ${framesOf(clip)}.`);
  const laid = await besides(o, a),
    film = laid?.film,
    image = laid?.image,
    cells: Cell[] = [],
    told: { frame: number; video?: number | null; spot?: number[] }[] = [],
    at = { was };
  let now: ReturnType<typeof named> | undefined;
  try {
    for (const frame of list as number[]) {
      const stage = await heldAt(o, at, clip, frame, stop, true, flatOf(a), async (shot) => {
        // A hand or an arm is out of the picture some frames later. At the feet the camera stands, or a foot that slides stands too.
        if (isPart(text(a.camera)) && a.camera !== "feet") o.camera.part(a.camera as Part);
        const taken = await shot();
        now = { ...named(o, sure), ...flatly(o) };
        return taken;
      });
      const spot = o.camera.spot,
        of = await film?.at(frame / fps),
        words = `frame ${frame} · ${(frame / fps).toFixed(2)} s`;
      if (film) cells.push({ picture: pair(stage, of === undefined ? null : film.video, { width: film.video.videoWidth, height: film.video.videoHeight }), words: `${words}   |   ${of === undefined ? "the video has no frame here" : `video frame ${of}`}` });
      else if (image && list.length === 1) cells.push({ picture: pair(stage, image, sizeOf(image)), words: `${words}   |   ${BESIDE}` });
      else cells.push({ picture: stage, words });
      told.push({ frame, ...(film && { video: of ?? null }), spot });
    }
    if (image && list.length > 1) cells.push({ picture: whole(image, cells[0].picture), words: BESIDE });
    await laid?.holds();
  } finally {
    film?.end();
  }
  // One place for all, unless the clip brings a camera of its own or the camera went with a hand.
  const [{ spot }] = told,
    one = told.every((m) => beside(m.spot!, spot!) < 1e-3);
  return { picture: jpeg(sheet(cells)), answer: { ...now, moments: one ? told.map(({ spot: _, ...m }) => m) : told, ...(one && { spot }), ...laid?.told } };
}
/** The stage as it stands from up to four sides, measured from the item's own front, in one picture, and the user's reference
 *  picture after them where it was asked for. */
async function sides(o: AgentHost, a: Call["args"], was: string, sure: boolean, stop?: AbortSignal) {
  const s = o.snapshot(),
    about = a.camera === "portrait" || isPart(text(a.camera)) ? (a.camera as Part | "portrait") : undefined;
  if (text(a.camera) && !about && a.camera !== "full") throw new No(`There is nothing to go round called "${a.camera}". Take ${["full", "portrait", ...o.parts()].map((c) => `"${c}"`).join(", ")}.`);
  if (s.room) throw No.plain("An effect room is open in this window, with a camera of its own. Name the item to go round.");
  const laid = await besides(o, a),
    cells: Cell[] = [],
    told: { degrees: number; from: string; spot: number[] }[] = [],
    // The user's own, which the camera has again afterwards.
    view = viewWords(o, s);
  // It may come in the middle: the tab looks for the versions of a clip once it is on the bar.
  let second: string | undefined;
  const now = await lent(o, was, stop, false, flatOf(a), async (shot) => {
    for (const degrees of a.round as number[]) {
      if (!o.camera.round(degrees, about)) throw without(o, about as Part);
      const stage = await shot(),
        off = Math.abs(((o.camera.degrees - degrees + 540) % 360) - 180);
      if (off > 0.5) throw No.plain(CHANGED);
      cells.push({ picture: stage, words: `${degrees}° · ${sideWords(degrees)}` });
      const two = secondWords(o);
      second ??= two;
      told.push({ degrees, from: joined(sideWords(degrees), o.camera.flat && FLAT, two), spot: o.camera.spot });
    }
    return { ...named(o, sure), ...flatly(o) };
  });
  if (laid?.image) cells.push({ picture: whole(laid.image, cells[0].picture), words: BESIDE });
  await laid?.holds();
  await frames(2);
  return { picture: jpeg(sheet(cells)), answer: { ...now, view: joined(view, second), sides: told, ...laid?.told } };
}
/** The place of a note as its writer saw it, and what of it is there no more. */
async function noted(o: AgentHost, id: string, stop?: AbortSignal) {
  const n = await o.note(id);
  if (!n) throw No.plain(`There is no note "${id}" in ${o.project}. list_notes gives the ids.`);
  if (!o.nameOf(n.item)) throw new No(`The note "${id}" is about "${n.itemName}" (${n.item}), which is not in the project any more, so there is no picture of its place.`);
  if (n.ws === "charakuru" || n.ws === "arena") throw No.plain(`The note "${id}" was written in ${n.ws === "arena" ? "the Training room, where only the user plays" : "the Character workshop, where what is made is private"}. read_note has the picture they drew on.`);
  // The room opens as the note has it, and a drawing in it would be lost with what was there.
  const only = n.room ? outsideWork() : [];
  if (only.length) throw No.plain(`The note "${id}" was written in an effect room, and going there would throw away what only this window has: ${only.join(", ")}. Take the picture with "hidden".`);
  stop?.throwIfAborted();
  // As in open(): its clip would begin anew.
  if (o.workshop()) {
    await o.restore({ ws: "character" }, stop);
    await frames(2);
    stop?.throwIfAborted();
  }
  const back = o.camera.keep(),
    was = o.item().id;
  // The camera of an item that is gone from the stage says nothing.
  const { gone } = await orBack(() => void (o.item().id === was && back()), stop, async () => {
    const shown = await n.show(stop);
    stop?.throwIfAborted();
    if (shown.late) throw No.plain(ELSEWHERE);
    if (o.item().id !== n.item) throw No.plain(`"${n.item}", which the note is about, could not be put on the stage; its file may be missing on this computer.`);
    return shown;
  });
  await frames(2);
  stop?.throwIfAborted();
  // A clip that is shorter now is held at its end.
  const s = o.snapshot();
  if (s.item !== n.item) throw No.plain(ELSEWHERE);
  if (s.clip === n.clip && n.t !== undefined && s.t !== undefined && Math.abs(s.t - n.t) > 0.5 / (s.fps ?? 30)) gone.push(`frame ${n.frame ?? Math.round(n.t * (s.fps ?? 30))} of the clip`);
  return { gone, look: n.look };
}
/** A picture all in one look: `look`, which the user has back afterwards or as soon as the call is stopped, or the one that is
 *  on. `lost` is told of a look that cannot be shown, and the item is seen in its own; without it the call is refused. */
async function drawnIn<R>(o: AgentHost, look: { mode: RigMode; bone?: string } | undefined, lost: ((what: string) => void) | undefined, stop: AbortSignal | undefined, take: () => Promise<R>): Promise<R> {
  let back = () => true;
  const { mode = "base", bone } = o.look.drawn();
  if (look && o.snapshot().room) throw No.plain("An effect room is open in this window, and what it shows has one look only. Name the item to show.");
  if (look && (look.mode !== mode || look.bone !== bone)) {
    let loan = await o.look.lend(look.mode, look.bone);
    if (!loan && lost) {
      lost(`its look then (${lookWords(look) ?? look.mode})`);
      loan = await o.look.lend("base");
    }
    if (!loan) throw new No(`${o.item().id} can only be shown in its own look here: leave "show" out. The Studio cannot change how it is drawn, or it does not stand on the stage.`);
    back = loan;
  }
  const now = () => JSON.stringify(lookOf(o)),
    drawn = now();
  stop?.addEventListener("abort", back);
  try {
    stop?.throwIfAborted();
    const got = await take();
    stop?.throwIfAborted();
    if (now() !== drawn || !back()) throw meanwhile(o, CHANGED);
    return got;
  } finally {
    stop?.removeEventListener("abort", back);
    back();
  }
}
/** One picture of the stage: where it stands now, close to a part, or from the spot of an earlier picture. */
async function picture(o: AgentHost, a: Call["args"], was: string, sure: boolean, stop?: AbortSignal) {
  const { room } = o.snapshot(),
    spot = a.spot as number[] | undefined,
    camera = text(a.camera);
  if (spot && room) throw No.plain("An effect room is open in this window, with a camera of its own. Name the item the spot is of.");
  const { all, now } = await lent(o, was, stop, true, flatOf(a), async (shot) => {
    if (spot) o.camera.stand(spot);
    // Where it is now: in a clip that plays it has gone on since the camera went there.
    else if (isPart(camera)) o.camera.part(camera);
    const all = await shot();
    if (spot && beside(o.camera.spot, spot) > 1e-3) throw No.plain("The camera cannot stand there now: this window shows two bodies side by side. Take the picture with \"hidden\".");
    const now = named(o, sure);
    // Where it was taken from; a room has a camera of its own.
    return { all, now: { ...now, ...(!room && { spot: o.camera.spot, ...flatly(o) }), ...(spot && { view: joined(now.view.split(",")[0], "from the spot that was given", o.camera.flat && FLAT, secondWords(o)) }) } };
  }, !spot && isPart(camera));
  const scale = Math.min(1, WIDEST / all.width);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(all.width * scale));
  out.height = Math.max(1, Math.round(all.height * scale));
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(all, 0, 0, out.width, out.height);
  return { picture: jpeg(out), answer: now };
}
const jpeg = (c: HTMLCanvasElement) => c.toDataURL("image/jpeg", 0.85).split(",")[1];

// ---- What a frame costs -----------------------------------------------------------------------------------------------
async function measured(o: AgentHost, stop?: AbortSignal) {
  // Two seconds of frames of this place, none of the one before; of the stage, also while the user reads a page over it.
  await withPicture(() => (!document.hidden ? new Promise<void>((done) => setTimeout(done, 2000)) : frames(3)));
  stop?.throwIfAborted();
  const { fps, p95, max, gpuBytes, ...frame } = o.cost();
  return { frame, gpuBytes, speed: document.hidden ? null : { fps, slowest5percentMs: p95, slowestMs: max } };
}
/** `placed`: the same place again without that effect, which stays in the project and is on the stage again afterwards. */
async function cost(o: AgentHost, placed: string | undefined, stop?: AbortSignal) {
  const here = o.placed().filter((p) => p.here),
    one = here.find((p) => p.id === placed);
  if (placed && !one) throw new No(`No effect "${placed}" is placed on what the stage shows now. ${here.length ? `There: ${here.map((p) => `${p.id} (${p.name})`).join(", ")}.` : "There is none: name the item and the clip it is on."}`);
  if (one && o.second()?.bare) throw No.plain('Two versions of the clip are compared in this window, and no effects are drawn meanwhile, so what one costs does not show. Run the command version.view with "off" first.');
  if (one && !one.shows) throw new No(`"${placed}" (${one.name}) does not show at this frame: name a "frame" of the clip after it begins.`);
  /** Its numbers are those of what the answer names. */
  const stands = () => (({ ws, item, room }) => [ws, item, room?.id].join())(o.snapshot()),
    was = stands();
  const measure = async () => {
    same(o);
    const got = await measured(o, stop);
    same(o);
    if (stands() !== was) throw No.plain("The view was changed while the frame was measured. Measure it again.");
    return got;
  };
  const { gpuBytes, ...now } = await measure();
  let without: typeof now | undefined;
  if (one) {
    const back = o.without(one.id);
    // As soon as it is stopped: the user may be at a note or a film of this place.
    without = await orBack(back, stop, async () => (({ frame, speed }) => ({ frame, speed }))(await measure()));
    back();
  }
  return {
    ...now,
    gpuMegabytes: Math.round(gpuBytes / 1e6),
    ...(without && { without, adds: { calls: now.frame.calls - without.frame.calls, triangles: now.frame.triangles - without.frame.triangles } }),
    ...(document.hidden && { why: "The window is covered or in the background, where the browser draws no frames, so there is no speed to measure. Ask the user to bring it to the front." }),
    window: await state(o),
  };
}

/** So long a call waits for the one before it (ms). One that is not done by then waits for something that does not come, a file
 *  say: it is stopped, and the stage is the next one's. Only a check or a film that goes on is left alone. */
const TURN = 20_000;

// ---- What is wrong in a clip ------------------------------------------------------------------------------------------
interface Wrong {
  clip: string;
  what: "wrist" | "inside";
  side: "left" | "right";
  from: number;
  to: number;
  worst: number;
  degrees?: number;
  cm?: number;
  also?: string[];
}
async function faults(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  await open(o, { item: a.item, workspace: "animation" }, stop);
  const off = offBecause(commands.all().find((c) => c.id === "motion.faults")!, o.item().id);
  if (off) throw new No(`The motion of ${o.item().id} cannot be checked: ${off}.`);
  const names = a.clips as string[] | undefined,
    strange = names?.find((n) => !o.clips().some((c) => c.name === n));
  if (strange) throw new No(`${o.item().id} has no clip "${strange}". describe_item gives their names.`);
  const got = await o.faults(names);
  if (!got) throw new No("The check was stopped before its end.");
  // What the user said is meant is nothing to repair.
  const places = got.places.filter((f) => !isMeant(got.item, f)),
    meant = got.places.length - places.length;
  return {
    checked: got.clips,
    ...(meant && { meant }),
    places: places.map(({ what, side, much, also, since: _, ...p }): Wrong => ({ ...p, side: side ? "right" : "left", what, ...(what === "wrist" ? { degrees: Math.round(much) } : { cm: much }), ...(also.length && { also }) })),
  };
}
/** The motions written as text that the rules of the Motion library are asked about, by the names of their clips: those of this
 *  project, and of the library's, which are sound on the bodies it knows, only what was named. Of a lost one there is no text. */
function asText(o: AgentHost, names?: readonly string[]) {
  const ofLibrary = new Set([...BASES, ...POSES, ...SETS, ...SWORDPLAY].map((r) => r.id));
  return o.clips().flatMap(({ name, written }) => (written && !written.lost && (names ? names.includes(name) && (isOwn(name) || ofLibrary.has(name)) : isOwn(name)) ? [name] : []));
}
/** What the rules say of each of these on who stands there: `ruled` were read until then (ms of this page), `unruled` were not. */
async function rulesOf(o: AgentHost, clips: readonly string[], until: number, stop?: AbortSignal) {
  const rules: ({ clip: string } & Judged)[] = [],
    ruled: string[] = [];
  for (const clip of clips) {
    let late: ReturnType<typeof setTimeout> | undefined;
    const over = new Promise<undefined>((done) => (late = setTimeout(done, Math.max(0, until - performance.now())))),
      said = await Promise.race([o.judged(clip), over]);
    clearTimeout(late);
    stop?.throwIfAborted();
    if (!said) break;
    ruled.push(clip);
    // The places of its arms are in the list, without those the user meant.
    rules.push(...said.flatMap((x) => (x.rule === "arms" ? [] : [{ clip, ...x }])));
  }
  return { ruled, ...(rules.length && { rules }), ...(ruled.length < clips.length && { unruled: clips.slice(ruled.length) }) };
}
/** So long the picture of the places may take where whoever waits did not say how long they do (ms): less than a call that
 *  waits for this one gives it. */
const LOOKING = TURN - 2000;
/** Of that time what the rules leave to the picture (ms). */
const PICTURED = 8000;
/** The rows of the check, seen: the arm of each of the first ones close at its worst frame, all in one picture, with its number
 *  in the list and what is wrong over it. `within`: whoever waits does so many seconds from when this page was opened. The rows
 *  are there whatever becomes of this: it gives the places it came to, and `unpictured` why not the others. The clip of the user
 *  is on its frame again afterwards, also when it is stopped, unless they went elsewhere meanwhile. */
async function placesSeen(o: AgentHost, places: Wrong[], within: number | undefined, stop?: AbortSignal): Promise<{ picture?: string; pictured?: number; drawn?: string; unpictured?: string }> {
  const few = places.slice(0, MOMENTS);
  if (!few.length) return {};
  const late = AbortSignal.timeout(Math.max(0, within === undefined ? LOOKING : within * 1000 - performance.now())),
    ends = stop ? AbortSignal.any([stop, late]) : late,
    over = new Promise<never>((_, no) => ends.addEventListener("abort", () => no(ends.reason), { once: true }));
  const { clip, t: time, run, fx, step, src, room, outcome, cancelAt, layers } = o.snapshot(),
    before = standing(o),
    at = { was: before };
  const back = () => {
    // The ground, the look and the workspace are the user's to change meanwhile; what they put on the stage stays.
    if (at.was === before || onBar(standing(o)) !== onBar(at.was)) return;
    if (!clip && !fx && !src && !room) return o.rest();
    return o.restore({ clip, t: time, run, fx, step, src, room, outcome, cancelAt, layers });
  };
  const cells: Cell[] = [];
  let drawn: string | undefined, unpictured: string | undefined;
  const look = async () => {
    for (const [i, { clip: name, worst, side, degrees, cm }] of few.entries()) {
      const c = o.clips().find((x) => x.name === name)!;
      const picture = await heldAt(o, at, c, worst, ends, false, false, async (shot) => {
        if (!o.camera.part(`${side}_arm`)) throw without(o, `${side}_arm`);
        const taken = await shot();
        drawn = joined(lookWords(lookOf(o)), secondWords(o));
        return taken;
      });
      cells.push({ picture, words: `${i + 1} · ${name.length > 32 ? name.slice(0, 31) + "…" : name} · frame ${worst} · ${side} ${degrees === undefined ? `arm ${cm} cm in the body` : `hand ${degrees}°`}` });
    }
  };
  try {
    o.stage();
    // What it waits for may never come.
    await Promise.race([orBack(() => void back(), ends, () => drawnIn(o, undefined, undefined, ends, look)), over]);
    await back();
  } catch (e) {
    stop?.throwIfAborted();
    unpictured = late.aborted ? "the time was over" : e instanceof No ? e.message : "the browser could not take it";
    if (!(e instanceof No) && !late.aborted) console.warn("the picture of the places:", e);
  }
  return { ...(cells.length && { picture: jpeg(sheet(cells)) }), pictured: cells.length, ...(drawn && { drawn }), ...(unpictured && { unpictured }) };
}

// ---- A film -------------------------------------------------------------------------------------------------------------
const PLAIN = ["black", "green"];
/** A value as script for a command line, between single quotes. The name of a clip is whatever its file says: a quote in it, also a
 *  typographic one, which PowerShell takes for the same, would end them, and the rest would run as a command. */
const quotable = (value: unknown) => JSON.stringify(value).replace(/[^\w {}[\]":,.\\-]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
/** So long the stage goes through the film before its pace is believed (ms). */
const PACE = 1500;
/** What each of some moments of a film shows, in one picture taken from the file itself. */
async function sheetOf(src: string, film: Film) {
  const n = filmFrames(film),
    shown = shownIn(film),
    many = Math.min(MOMENTS, n),
    at = await videoAt(src),
    cells: Cell[] = [],
    told: { second: number; frame: number }[] = [];
  try {
    for (let i = 0; i < many; i++) {
      const k = Math.round((i * (n - 1)) / Math.max(1, many - 1)),
        { clip, t } = shown(k),
        frame = Math.round(t * (clip.fps ?? 30));
      await at.to((k + 0.5) / RATE);
      const picture = Object.assign(document.createElement("canvas"), { width: at.video.videoWidth, height: at.video.videoHeight });
      picture.getContext("2d")!.drawImage(at.video, 0, 0);
      cells.push({ picture, words: `${(k / RATE).toFixed(2)} s · frame ${frame}` });
      told.push({ second: +(k / RATE).toFixed(3), frame });
    }
  } finally {
    at.end();
  }
  return { picture: jpeg(sheet(cells)), moments: told };
}
async function film(o: AgentHost, a: Call["args"], stop?: AbortSignal): Promise<Acted> {
  const { SIZES, stepsOf } = await import("../video/record");
  const size = (text(a.size) ?? "1280x720") as Film["size"],
    quality = (text(a.quality) ?? "full") as Film["quality"],
    behind = text(a.ground) ?? "",
    plain = PLAIN.includes(behind),
    turn = a.turn as number | undefined;
  if (!Object.hasOwn(SIZES, size)) throw new No(`"size" is one of ${Object.keys(SIZES).join(", ")}.`);
  if (quality !== "full" && quality !== "phone") throw new No('"quality" is "full" or "phone".');
  if (turn !== undefined && !(Number.isInteger(turn) && turn >= 3 && turn <= 20)) throw new No('"turn" is the seconds of one round, 3 to 20.');
  if (a.move !== undefined) throw new No("A film is of a clip, not of a move. describe_item names the clips.");
  const { item, clip: said, camera } = a;
  await open(o, { item, clip: said, camera, workspace: "animation", ...(a.ground !== undefined && !plain && { ground: a.ground }), ...(said !== undefined && { frame: a.from }) }, stop);
  if (!o.clips().length) throw new No(`${o.item().id} has no clips, and a film is of a clip.`);
  if (!o.snapshot().clip) throw new No('Name the "clip" the film is of.');
  if (!(await canFilm())) throw new No("The browser here cannot make an H.264 film. Chrome and Edge can.");
  const no = o.film.why();
  if (no) throw new No(`No film of ${o.item().id} can be taken now. The Studio says: "${no}"`);
  const clip = o.clips().find((c) => c.name === o.snapshot().clip)!,
    last = lastFrame(clip),
    from = count(a.from) ?? 0,
    to = count(a.to) ?? last;
  if (!(Number.isInteger(from) && Number.isInteger(to) && from < to && to <= last)) throw new No(`"from" and "to" are frames of ${clip.name}, 0 to ${last}, "to" after "from".`);
  if (a.sound === true && !(await o.film.heard())) throw new No("This project has no sounds, or this browser cannot make the sound of a film: leave \"sound\" out.");
  await still(o, () => stop?.throwIfAborted());
  const was = standing(o);

  const wanted: Film = { takes: [{ clip, from, to }], turn, size, quality, ground: plain ? (behind as Film["ground"]) : "stage", sound: a.sound === true },
    n = filmFrames(wanted),
    steps = stepsOf(wanted),
    task = startTask(t("Record video"), steps);
  stop?.addEventListener("abort", task.cancel);
  // Whoever waits for the answer waits so many seconds from when this page was opened. A film that would take longer is told
  // of as soon as its pace shows, with the way to have it all the same.
  const within = count(a.within) ?? Infinity,
    waits = signal(within < Infinity);
  let long = 0,
    paced = 0,
    begun = 0;
  every(waits, () => {
    const done = task.done.peek() - (steps - n);
    if (done <= 0) return;
    const now = performance.now();
    if (!paced) return void ([paced, begun] = [now, done]);
    if (now - paced < PACE) return;
    const whole = now + ((n - done) * (now - paced)) / Math.max(1, done - begun);
    if (whole > within * 1000) (long = whole / 1000), waits.set(false), task.cancel();
  }, 250);
  let made: Awaited<ReturnType<AgentHost["film"]["take"]>>;
  try {
    // Its sound takes as long as it plays: no need to begin.
    const heard = performance.now() / 1000 + (steps - n) / RATE;
    if (heard > within) long = heard + n / RATE;
    same(o, was);
    made = long ? null : await o.film.take(wanted, task);
  } finally {
    waits.set(false);
    task.end();
  }
  if (made) same(o, was);
  if (!made) {
    if (!long) throw new No("The film was stopped before its end.");
    const { within: _, ...rest } = a,
      at = `?${new URLSearchParams({ project: o.project, item: o.item().id })}`;
    throw new No(
      `This film of ${n} frames takes about ${Math.ceil(long / 10) * 10} s here, and the program you run in does not wait that long for a tool. Ask for fewer frames with "from" and "to", a smaller "size", or no "sound". Or take all of it in a shell, in the background, from the repository: node tools/studio/look.mjs '${at}' --limit 900 --out film.mp4 --run 'return studio.agent(${quotable({ does: "film", args: { ...rest, item: o.item().id, clip: clip.name } })})'`,
    );
  }
  const src = URL.createObjectURL(made.file),
    { picture, moments } = await sheetOf(src, wanted),
    { width, height } = SIZES[size];
  return {
    film: src,
    picture,
    answer: { ...(await state(o)), film: { from, to, seconds: +(n / RATE).toFixed(2), frames: n, width, height, megabytes: +(made.file.size / 1e6).toFixed(1), ...(turn && { turn }), ground: plain ? behind : undefined, ...(wanted.sound && { sounds: made.sounds }) }, moments },
  };
}

/** The call on the stage, and those behind it, one after the other: the camera is given back before the next moves it. */
let on: { done: Promise<unknown>; goes(): boolean; out(why: Error): void } | undefined;
let line: Promise<unknown> = Promise.resolve();
/** `stop` ends an answer nobody waits for any more. */
export function act(o: AgentHost, call: Call, stop?: AbortSignal): Promise<Acted> {
  if (call.does === "state") return once(o, call, (does) => does(), stop);
  const turn = line.then(async () => {
    if (on) {
      let late: ReturnType<typeof setTimeout> | undefined;
      const over = await Promise.race([on.done, new Promise((done) => (late = setTimeout(done, TURN, on)))]);
      clearTimeout(late);
      if (over && on.goes()) throw No.plain("The window is still at the call before this one. Ask for its state in a moment, then try again.");
      if (over) on.out(No.plain("The Studio stopped this call: it did not end in time, and the next one was waiting. Something it needs may not load."));
      on = undefined;
    }
    stop?.throwIfAborted();
    const end = new AbortController(),
      signal = stop ? AbortSignal.any([stop, end.signal]) : end.signal;
    let owns = false;
    const own: Own = async (does) => {
      owns = true;
      try {
        return await does();
      } finally {
        owns = false;
      }
    };
    callEnds((job) => {
      if (job && owns && !signal.aborted) return void begun.add(job);
      end.abort(meanwhile(o, ELSEWHERE));
      o.giveBack();
    });
    const work = once(o, call, own, signal),
      gone = new Promise<never>((_, no) => end.signal.addEventListener("abort", () => no(end.signal.reason)));
    const mine = (on = {
      done: work.then(() => {}, () => {}).then(() => void (on === mine && (on = undefined))),
      goes: () => (call.does === "film" || call.does === "faults") && tasks.peek().length > 0,
      out: (why: Error) => end.abort(why),
    });
    return { answer: Promise.race([work, gone]) };
  });
  // Without what they answered: a picture is large.
  line = turn.then(() => {}, () => {});
  return turn.then((x) => x.answer);
}
async function once(o: AgentHost, { does, args }: Call, own: Own, stop?: AbortSignal): Promise<Acted> {
  if (does !== "state" && o.engaged()) throw meanwhile(o, CHANGED);
  switch (does) {
    case "state":
      return { answer: { ...await state(o), unsaved: unsavedWork(), ...(text(args.commands) && (await listed(args.commands as string, o.item().id))) } };
    case "open":
      await open(o, args, stop);
      return { answer: await state(o) };
    case "run":
      return { answer: await run(o, args, own, stop) };
    case "picture": {
      const many = args.frames !== undefined || !!args.reference,
        no = clash(args);
      if (no) throw No.plain(no);
      if (many && args.move !== undefined) throw No.plain('"frames" and "reference" are of a clip: name a "clip" in place of the "move".');
      if (args.frames !== undefined && args.frame !== undefined) throw No.plain('Name one "frame", or several as "frames", not both.');
      // Round it the camera is lent, so what it goes round is not its view.
      const at = args.round === undefined ? args : { ...args, camera: undefined },
        note = text(args.note) ? await noted(o, args.note as string, stop) : undefined;
      if (placeNamed(at)) await open(o, args.frames === undefined ? at : { ...at, frame: (args.frames as unknown[])?.[0] }, stop);
      same(o);
      o.stage();
      const was = standing(o);
      const taken = async () => {
        const sure = await known();
        if (args.round !== undefined) return sides(o, args, was, sure, stop);
        if (many) return moments(o, args, was, sure, stop);
        const one = await picture(o, args, was, sure, stop);
        return { ...one, answer: { ...one.answer, ...(note && { note: args.note as string, ...(note.gone.length && { gone: note.gone }) }) } };
      };
      // The user's window may have a mode of its own on; a note has the one it was written in.
      if (args.show !== undefined) return drawnIn(o, { mode: LOOKS[args.show as string] }, undefined, stop, taken);
      return drawnIn(o, o.snapshot().room ? undefined : note?.look, (what) => note!.gone.push(what), stop, taken);
    }
    case "cost":
      if (placeNamed(args)) await open(o, args, stop);
      return { answer: await cost(o, text(args.placed), stop) };
    case "faults": {
      const found = await own(() => faults(o, args, stop)),
        within = count(args.within),
        ends = within === undefined ? performance.now() + LOOKING : within * 1000,
        rules = await rulesOf(o, asText(o, args.clips as string[] | undefined), ends - (found.places.length ? PICTURED : 0), stop),
        { picture, ...seen } = await placesSeen(o, found.places, within, stop);
      const asked = args.clips as string[] | undefined;
      const clip = asked?.length === 1 && o.clips().find((c) => c.name === asked[0]);
      const editing = clip && performance.now() < ends ? await o.review(clip).catch(() => undefined) : undefined;
      stop?.throwIfAborted();
      return { picture, answer: { ...found, ...rules, ...seen, ...(editing ? { editing } : {}) } };
    }
    case "film":
      return own(() => film(o, args, stop));
    default:
      throw No.plain(`There is nothing an agent does here called "${String(does)}".`);
  }
}

/** A clip or a move by the name its list shows. */
function shownName(o: AgentHost, clip?: string, move?: string) {
  if (clip) return clipTitle(o.clips().find((c) => c.name === clip) ?? { name: clip });
  return move && (o.moves().find((m) => m.id === move)?.name ?? move);
}
/** What a call does, for the user to read in the top bar. */
export function workWords(o: AgentHost, { does, args }: Call) {
  switch (does) {
    case "open":
      // By the names of the lists, not by the ids an agent calls them by. Another item's clips are known once it stands there.
      return t("opens {place}", { place: [o.nameOf(text(args.item) ?? o.item().id) ?? text(args.item), shownName(o, text(args.clip), text(args.move))].filter(Boolean).join(" · ") });
    case "run":
      return t("runs “{command}”", { command: commands.all().find((c) => c.id === args.command)?.title ?? String(args.command) });
    case "picture":
      return t("takes a picture");
    case "cost":
      return t("measures the frame");
    default:
      return t("looks at this window");
  }
}
