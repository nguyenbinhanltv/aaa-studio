// What an agent can do in a window of the Studio (docs/planning/agent-access.md, AX6): see where it is, open a place in it,
// run a command of the table (marks.ts), take a picture of the stage, measure what a frame costs. line.ts calls it for a
// window the user opened to agents; a hidden browser of the agent's own calls it as __studio.agent(), for a picture when no
// window is open, to look for faults in a character's clips and to make a film of one (tools/studio/look.mjs). Every answer
// and every refusal is read by a model, so they are in English.
import type { Clip } from "../../../packages/project-api/scene";
import { withPicture } from "../../../packages/renderer/covered";
import { bare, clipNamed, notOne } from "../../api/clip-name";
import { clash } from "../../api/picture";
import { PARTS, type Part } from "../closeup";
import { loadOther, otherWords, t } from "../lang";
import { isMeant, type Checked } from "../faultkept";
import { clipTitle } from "../motion";
import { references, type Place, type Reference } from "../project/references";
import { agentWork, outsideWork, unsavedWork } from "../project/session";
import type { RigMode } from "../rig";
import type { StudioState } from "../state";
import { commands, type Command } from "../ui/commands";
import { choicesOf } from "../ui/palette";
import { every, signal } from "../ui/store";
import { startTask, tasks, type Task } from "../ui/tasks";
import { RATE, canFilm } from "../video/codec";
import type { Film, record } from "../video/record";
import { framesOf as filmFrames, lastFrame, shownIn } from "../video/takes";
import { videoAt } from "../videoat";
import { roomChoices } from "../vfx/labhost";
import { WORKSPACES, workspaceOf } from "../workspaces";
import { frames } from "./frames";
import { markOf } from "./marks";
import { pair, sheet } from "./sheet";

/** Why not, for the agent to read. */
export class No extends Error {}

export interface AgentHost {
  project: string;
  snapshot(): StudioState;
  restore(s: Partial<StudioState>, stop?: AbortSignal): Promise<{ applied: string[]; skipped: string[] }>;
  link(s?: StudioState): string;
  /** The item on the stage, and the name of the item of an id, where there is one. */
  item(): { id: string; name: string };
  nameOf(id: string): string | undefined;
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
  /** The camera as an agent moves it (apps/studio/camera.ts). */
  camera: {
    /** Both give the camera back as it stands now, once what they give is called; lent, nobody is told meanwhile, what plays
     *  stands still, and a view the user asks for ends it. */
    keep(): () => void;
    lend(): () => void;
    readonly lent: boolean;
    /** Close to a part as it stands now, from where it is seen best; false for an item without bones for it. */
    part(id: Part): boolean;
    /** So many degrees round from the item's own front: all of it, its head or a part; false as above. */
    round(degrees: number, about?: Part | "portrait"): boolean;
    /** How far round the last picture was taken, 0 to 360; and its place, which stand() takes back. */
    readonly degrees: number;
    readonly spot: number[];
    stand(spot: number[]): void;
  };
  /** The parts of the item the camera can go close to. */
  parts(): Part[];
  /** What the item is drawn in on the stage in place of its own look; and another one for a picture, which what comes back
   *  ends (false when it had ended before), or null where the item cannot be drawn so (apps/studio/rig.ts). */
  look: { drawn(): { mode?: RigMode; bone?: string }; lend(mode: RigMode, bone?: string): Promise<(() => boolean) | null> };
  /** A note, and its place put on the stage as it was written: `gone` is what could not come back. */
  note(id: string): Promise<{ item: string; itemName: string; clip?: string; t?: number; frame?: number; ws?: string; room: boolean; look?: { mode: RigMode; bone?: string }; show(stop?: AbortSignal): Promise<{ gone: string[] }> } | undefined>;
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
  /** What the user is at that an agent must not disturb. */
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
/** From where the stage is seen, in words: the user may have turned the camera, so a preset's name does not say it. */
function viewWords(o: AgentHost, s: StudioState) {
  if (s.room) return "as the open effect room shows it";
  const { round, tilt, part } = o.view(),
    zoom = s.cam?.[2] ?? 1;
  return [sideWords((round * 180) / Math.PI), tilt > 0.6 && "from above", tilt < -0.2 && "from below", part ? "close to one part" : s.near ? "not about its middle, so part of it may be outside the picture" : s.shot === "portrait" ? "close to the head" : "all of it", zoom < 0.8 && "nearer than usual", zoom > 1.3 && "farther than usual"].filter(Boolean).join(", ");
}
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
async function state(o: AgentHost) {
  const sure = await known();
  const s = o.snapshot(),
    look = lookOf(o, s),
    clip = s.clip ? o.clips().find((c) => c.name === s.clip) : undefined,
    fps = clip?.fps ?? s.fps ?? 30;
  const film = s.clip ? references.of({ item: o.item().id, clip: s.clip }) : undefined;
  return {
    project: o.project,
    workspace: s.ws,
    item: o.item(),
    ...(s.clip && { clip: { name: s.clip, frame: Math.round((s.t ?? 0) * fps), frames: clip ? framesOf(clip) : undefined, fps, playing: !!s.run } }),
    // Its name too is the user's to show.
    ...(film && { reference: film.agents && sure ? { open: true, name: film.name } : { open: false } }),
    ...(s.fx && { move: { id: s.fx, step: s.step } }),
    ...(s.src && { source: s.src }),
    ...(s.room && { room: s.room.id }),
    camera: s.shot,
    view: viewWords(o, s),
    ground: groundOf(s.arena),
    ...(lookWords(look) && { drawn: lookWords(look) }),
    ...(o.dark() && { surroundings: "dark, brought by the move itself: the ground does not show here" }),
    effects: o.placed().filter((p) => p.here).map(({ id, effect, name, shows, draws }) => ({ placed: id, effect, name, shows, meshes: draws })),
    running: tasks.peek().map((x) => ({ name: x.label, done: x.done.peek(), of: x.total })),
    seen: !document.hidden,
    open: o.link({ ...s, mode: look.mode, bone: look.bone }),
  };
}

// ---- Commands -------------------------------------------------------------------------------------------------------
const MOST = 40;
function choices(id: string) {
  const list = id.startsWith("room.") ? roomChoices(id) : choicesOf(id)?.map((c) => ({ takes: c.args, is: c.label }));
  return list?.length ? { choices: list.slice(0, MOST), more: list.length > MOST ? list.length - MOST : undefined } : {};
}
const offBecause = (c: Command) => (c.enabled && !c.enabled() ? (c.why?.() ?? "not here, or not now") : undefined);
/** The commands an agent may run whose id, name or group has the words, in either language: all of them, or as many as any
 *  command has. */
async function listed(words: string) {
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
      off: offBecause(c),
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
async function run(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  const id = text(a.command) ?? "",
    c = commands.all().find((x) => x.id === id),
    mark = markOf(id);
  if (mark?.use === "never") throw new No(`"${id}"${c ? ` (${c.title})` : ""} is not for an agent. ${mark.why}`);
  if (!c) throw new No(mark ? `"${id}" is not here yet: ${COMES[id.split(".")[0]] ?? "it comes with its workspace"}. Open that first.` : `The Studio has no command "${id}". The window's state lists them: "commands" takes words to look for.`);
  if (!mark) throw new No(`"${id}" (${c.title}) is not marked for agents, so it stays with the user. Tell them what you would do with it.`);
  if (mark.use === "edit" && (await agentWork()).may !== "edit")
    throw new No(`"${id}" (${c.title}) changes the user's work, and they let agents only look at this project. They allow it in the Studio, in the panel Assets: Agents, "May edit". Tell them what you want to change.`);
  const off = offBecause(c);
  if (off) throw new No(`"${id}" (${c.title}) is off now: ${off}.`);
  if (a.args === undefined && mark.needs) throw new No(`"${id}" (${c.title}) needs "args": ${mark.takes}.`);
  stop?.throwIfAborted();
  let late: ReturnType<typeof setTimeout> | undefined;
  const LONG = Symbol("long");
  const got = await Promise.race([commands.run(id, a.args), new Promise((done) => (late = setTimeout(done, PATIENCE, LONG)))]);
  clearTimeout(late);
  await frames(2);
  return {
    ran: id,
    ...(got === LONG ? { still: "It is still running; the window's state says under \"running\" how far it is." } : { gave: told(got) }),
    ...(got === false && { note: `It did nothing: look at "args". It takes: ${mark.takes ?? "nothing"}.` }),
    ...(mark.use === "edit" && { saved: "Not saved: the user sees the change, can undo it with Ctrl+Z, and saves it themselves." }),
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
  if (item && !o.nameOf(item)) throw new No(`There is no item "${item}" in ${o.project}. list_contents gives the ids.`);
  if (a.frame !== undefined && !clip && !now.clip) throw new No('Name the "clip" the frame is of.');
  if (clip && move) throw new No("Name a clip or a move, not both.");
  if (ground && !Object.hasOwn(GROUND, ground)) throw new No(`There is no ground "${ground}". There are: ${Object.keys(GROUND).join(", ")}.`);
  const asked = text(a.workspace),
    named = asked === undefined ? undefined : workspaceOf(asked);
  if (asked !== undefined && !named) throw new No(`There is no workspace "${asked}". There are: ${WORKSPACES.map((w) => w.id).join(", ")}.`);
  const timed = clip !== undefined || a.frame !== undefined,
    here = STAGES.includes(now.ws) && !(timed && now.ws === "character");
  const ws = named ?? (move ? "vfx" : here ? now.ws : timed ? "animation" : "character");
  /** One step after another: when the user stops the agent, the rest is not done. */
  const go = async (s: Partial<StudioState>) => {
    stop?.throwIfAborted();
    return o.restore(s, stop);
  };
  await go({ ...(item && { item }), ws });
  stop?.throwIfAborted();
  if (item && o.item().id !== item) throw new No(`"${item}" could not be put on the stage; its file may be missing on this computer.`);
  // From here on a refusal leaves the camera as it was.
  await orBack(o.camera.keep(), stop, async () => {
    if (ground) await go({ arena: GROUND[ground as keyof typeof GROUND] });
    if (camera && !isPart(camera)) {
      const { skipped } = await go({ shot: camera as StudioState["shot"] });
      if (skipped.length) throw new No(`There is no camera angle "${camera}". Its choices: ${[...ANGLES(), ...PARTS.map((p) => p.id)].join(", ")}.`);
    }
    if (timed) {
      const said = clip ?? now.clip!,
        found = clipNamed(o.clips().map((c) => ({ c, name: c.name, label: c.label, labelVi: c.label && inOther(c.label) })), said),
        c = found.clip?.c;
      if (!c) throw new No(notOne(o.item().id, said, found));
      const frame = count(a.frame) ?? 0;
      if (frame > framesOf(c)) throw new No(`The clip "${c.name}" has the frames 0 to ${framesOf(c)}.`);
      await go({ clip: c.name, t: frame / (c.fps ?? 30) });
    }
    if (move) {
      if (!o.moves().some((m) => m.id === move)) throw new No(`${o.item().id} has no move "${move}". Its moves: ${o.moves().map((m) => m.id).join(", ") || "none"}.`);
      await go({ fx: move, step: Math.round(count(a.step) ?? 0) });
    }
    await o.settled();
    stop?.throwIfAborted();
    // From where it is seen best, which only the pose says.
    if (isPart(camera) && !o.camera.part(camera)) throw without(o, camera);
  });
  await frames(2);
  stop?.throwIfAborted();
}

// ---- A picture ------------------------------------------------------------------------------------------------------
const WIDEST = 1280;
/** The camera goes to a new place in its own time; a picture on the way there shows nothing of use. */
async function still(o: AgentHost) {
  let was = "";
  for (let n = 0; n < 90; n++) {
    const now = [...o.eye(), innerWidth].map((x) => x.toFixed(3)).join();
    if (now === was) return;
    was = now;
    await frames(3);
  }
}
/** The stage as it stands, without the panels over it. */
async function seen(o: AgentHost) {
  if (o.snapshot().ws === "charakuru") throw new No("There is no picture of the Character workshop for an agent: what is made there is private. A character that is finished can be opened as an item.");
  o.stage();
  await o.settled();
  await still(o);
  return o.frame();
}
/** How far two spots are from each other (m). */
const beside = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]));
/** The most moments of a clip in one picture. */
const MOMENTS = 8;
/** The video kept with this clip, once the user lets agents see it. */
async function shared(place: Place | undefined): Promise<Reference> {
  if (!(await known())) throw new No("The project's store did not answer, so it is not known whether you may see the reference video. Try again.");
  const ref = place && references.of(place);
  if (!ref) throw new No(`${place ? `No reference video is kept with the clip "${place.clip}"` : "There is no clip on the stage"}. The user keeps one with a clip in the Studio: workspace Animation, panel Reference, "Keep with this clip".`);
  if (!ref.agents) throw new No('The user keeps a reference video with this clip and does not let agents see it. They allow it in the Studio: workspace Animation, panel Reference, "Agents may see it".');
  return ref;
}
/** Some moments of the clip on the stage in one picture, each with the frame of its reference video beside it where it was
 *  asked for; and which they are. */
async function moments(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  const s = o.snapshot(),
    clip = o.clips().find((c) => c.name === s.clip);
  if (!clip) throw new No('Name the "clip" the picture is of: only a clip has "frames" and a "reference".');
  const fps = clip.fps ?? 30,
    list = a.frames === undefined ? [Math.round((s.t ?? 0) * fps)] : (a.frames as unknown[]);
  if (!Array.isArray(list) || !list.length || list.length > MOMENTS || list.some((f) => count(f) === undefined || !Number.isInteger(f))) throw new No(`"frames" is a list of 1 to ${MOMENTS} frames of the clip.`);
  if (Math.max(...(list as number[])) > framesOf(clip)) throw new No(`The clip "${clip.name}" has the frames 0 to ${framesOf(clip)}.`);
  const ref = a.reference === true ? await shared(s.clip ? { item: o.item().id, clip: s.clip } : undefined) : undefined,
    film = ref && (await references.film(ref).catch(() => null));
  if (film === null) throw new No("The reference video of this clip could not be opened; its file may be missing on this computer.");
  const cells: Parameters<typeof sheet>[0][number][] = [],
    told: { frame: number; video?: number | null; spot?: number[] }[] = [];
  try {
    for (const frame of list as number[]) {
      stop?.throwIfAborted();
      await o.restore({ clip: clip.name, t: frame / fps }, stop);
      stop?.throwIfAborted();
      // A hand or an arm is out of the picture some frames later. At the feet the camera stands, or a foot that slides stands too.
      if (isPart(text(a.camera)) && a.camera !== "feet") o.camera.part(a.camera as Part);
      const stage = await seen(o),
        of = await film?.at(frame / fps),
        words = `frame ${frame} · ${(frame / fps).toFixed(2)} s`;
      cells.push(film ? { picture: pair(stage, of === undefined ? null : film.video, { w: film.video.videoWidth, h: film.video.videoHeight }), words: `${words}   |   ${of === undefined ? "the video has no frame here" : `video frame ${of}`}` } : { picture: stage, words });
      told.push({ frame, ...(film && { video: of ?? null }), spot: o.camera.spot });
    }
    // Taken back while the pictures were made.
    if (ref && (await shared(ref)).hash !== ref.hash) throw new No("The user put another reference video in place of this one meanwhile. Take the picture again.");
  } finally {
    film?.end();
  }
  // One place for all, unless the clip brings a camera of its own or the camera went with a hand.
  const [{ spot }] = told,
    one = told.every((m) => beside(m.spot!, spot!) < 1e-3);
  return { picture: jpeg(sheet(cells)), moments: one ? told.map(({ spot: _, ...m }) => m) : told, ...(one && { spot }) };
}
/** The stage as it stands from up to four sides, measured from the item's own front, in one picture. The camera is lent for
 *  it: whatever happens it stands where it was afterwards, or where the user meanwhile put it; what plays plays on. */
async function sides(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  const s = o.snapshot(),
    about = a.camera === "portrait" || isPart(text(a.camera)) ? (a.camera as Part | "portrait") : undefined;
  if (text(a.camera) && !about && a.camera !== "full") throw new No(`There is nothing to go round called "${a.camera}". Take ${["full", "portrait", ...o.parts()].map((c) => `"${c}"`).join(", ")}.`);
  if (s.room) throw new No("An effect room is open in this window, with a camera of its own. Name the item to go round.");
  const cells: Parameters<typeof sheet>[0][number][] = [],
    told: { degrees: number; from: string; spot: number[] }[] = [],
    back = o.camera.lend();
  /** Another item, view or moment, or a note: the stage is the user's again. */
  const moment = () => (({ item, clip, t, fx, step }) => [item, clip, t, fx, step].join())(o.snapshot()),
    held = moment();
  const mine = () => {
    stop?.throwIfAborted();
    if (!o.camera.lent || moment() !== held) throw new No(o.engaged() ?? "The view was changed while the picture was taken. Take it again.");
  };
  // As soon as it is stopped: its next step may never come.
  stop?.addEventListener("abort", back);
  try {
    for (const degrees of a.round as number[]) {
      mine();
      if (!o.camera.round(degrees, about)) throw without(o, about as Part);
      const stage = await seen(o),
        off = Math.abs(((o.camera.degrees - degrees + 540) % 360) - 180);
      mine();
      if (off > 0.5) throw new No("The view was changed while the picture was taken. Take it again.");
      cells.push({ picture: stage, words: `${degrees}° · ${sideWords(degrees)}` });
      told.push({ degrees, from: sideWords(degrees), spot: o.camera.spot });
    }
  } finally {
    stop?.removeEventListener("abort", back);
    back();
  }
  await frames(2);
  return { picture: jpeg(sheet(cells)), sides: told };
}
/** The camera at the spot of an earlier picture, or back where it was when it cannot stand there. */
async function stands(o: AgentHost, spot: number[]) {
  if (o.snapshot().room) throw new No("An effect room is open in this window, with a camera of its own. Name the item the spot is of.");
  const back = o.camera.keep();
  o.camera.stand(spot);
  await frames(2);
  if (beside(o.camera.spot, spot) < 1e-3) return;
  back();
  throw new No("The camera cannot stand there now: this window shows two bodies side by side. Take the picture with \"hidden\".");
}
/** The place of a note as its writer saw it, and what of it is there no more. */
async function noted(o: AgentHost, id: string, stop?: AbortSignal) {
  const n = await o.note(id);
  if (!n) throw new No(`There is no note "${id}" in ${o.project}. list_notes gives the ids.`);
  if (!o.nameOf(n.item)) throw new No(`The note "${id}" is about "${n.itemName}" (${n.item}), which is not in the project any more, so there is no picture of its place.`);
  if (n.ws === "charakuru" || n.ws === "arena") throw new No(`The note "${id}" was written in ${n.ws === "arena" ? "the Training room, where only the user plays" : "the Character workshop, where what is made is private"}. read_note has the picture they drew on.`);
  // The room opens as the note has it, and a drawing in it would be lost with what was there.
  const only = n.room ? outsideWork() : [];
  if (only.length) throw new No(`The note "${id}" was written in an effect room, and going there would throw away what only this window has: ${only.join(", ")}. Take the picture with "hidden".`);
  stop?.throwIfAborted();
  const back = o.camera.keep(),
    was = o.item().id;
  // The camera of an item that is gone from the stage says nothing.
  const { gone } = await orBack(() => void (o.item().id === was && back()), stop, async () => {
    const shown = await n.show(stop);
    stop?.throwIfAborted();
    if (o.item().id !== n.item) throw new No(`"${n.item}", which the note is about, could not be put on the stage; its file may be missing on this computer.`);
    return shown;
  });
  // A clip that is shorter now is held at its end.
  const s = o.snapshot();
  if (s.clip === n.clip && n.t !== undefined && s.t !== undefined && Math.abs(s.t - n.t) > 0.5 / (s.fps ?? 30)) gone.push(`frame ${n.frame ?? Math.round(n.t * (s.fps ?? 30))} of the clip`);
  return { gone, look: n.look };
}
/** A picture all in one look: `look`, which the user has back afterwards or as soon as the call is stopped, or the one that is
 *  on. `lost` is told of a look that cannot be shown, and the item is seen in its own; without it the call is refused. */
async function drawnIn<R>(o: AgentHost, look: { mode: RigMode; bone?: string } | undefined, lost: ((what: string) => void) | undefined, stop: AbortSignal | undefined, take: () => Promise<R>): Promise<R> {
  let back = () => true;
  const { mode = "base", bone } = o.look.drawn();
  if (look && o.snapshot().room) throw new No("An effect room is open in this window, and what it shows has one look only. Name the item to show.");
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
    if (now() !== drawn || !back()) throw new No(o.engaged() ?? "The view was changed while the picture was taken. Take it again.");
    return got;
  } finally {
    stop?.removeEventListener("abort", back);
    back();
  }
}
async function picture(o: AgentHost) {
  const all = await seen(o),
    scale = Math.min(1, WIDEST / all.width);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(all.width * scale));
  out.height = Math.max(1, Math.round(all.height * scale));
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(all, 0, 0, out.width, out.height);
  return jpeg(out);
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
  if (one && !one.shows) throw new No(`"${placed}" (${one.name}) does not show at this frame: name a "frame" of the clip after it begins.`);
  const { gpuBytes, ...now } = await measured(o, stop);
  let without: typeof now | undefined;
  if (one) {
    const back = o.without(one.id);
    try {
      without = (({ frame, speed }) => ({ frame, speed }))(await measured(o, stop));
    } finally {
      back();
    }
  }
  return {
    ...now,
    gpuMegabytes: Math.round(gpuBytes / 1e6),
    ...(without && { without, adds: { calls: now.frame.calls - without.frame.calls, triangles: now.frame.triangles - without.frame.triangles } }),
    ...(document.hidden && { why: "The window is covered or in the background, where the browser draws no frames, so there is no speed to measure. Ask the user to bring it to the front." }),
    window: await state(o),
  };
}

// ---- What is wrong in a clip ------------------------------------------------------------------------------------------
async function faults(o: AgentHost, a: Call["args"], stop?: AbortSignal) {
  await open(o, { item: a.item, workspace: "animation" }, stop);
  const off = offBecause(commands.all().find((c) => c.id === "motion.faults")!);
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
    places: places.map(({ what, side, much, also, since: _, ...p }) => ({ ...p, side: side ? "right" : "left", what, ...(what === "wrist" ? { degrees: Math.round(much) } : { cm: much }), ...(also.length && { also }) })),
  };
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
    cells: Parameters<typeof sheet>[0][number][] = [],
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
  await still(o);
  stop?.throwIfAborted();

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
    made = long ? null : await o.film.take(wanted, task);
  } finally {
    waits.set(false);
    task.end();
  }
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

/** So long a call waits for the one before it (ms). One that is not done by then waits for something that does not come, a file
 *  say: it is stopped, and the stage is the next one's. Only a check or a film that goes on is left alone. */
const TURN = 20_000;
/** The call on the stage, and those behind it, one after the other: the camera is given back before the next moves it. */
let on: { done: Promise<unknown>; goes(): boolean; out(why: Error): void } | undefined;
let line: Promise<unknown> = Promise.resolve();
/** `stop` ends an answer nobody waits for any more. */
export function act(o: AgentHost, call: Call, stop?: AbortSignal): Promise<Acted> {
  if (call.does === "state") return once(o, call, stop);
  const turn = line.then(async () => {
    if (on) {
      let late: ReturnType<typeof setTimeout> | undefined;
      const over = await Promise.race([on.done, new Promise((done) => (late = setTimeout(done, TURN, on)))]);
      clearTimeout(late);
      if (over && on.goes()) throw new No("The window is still at the call before this one. Ask for its state in a moment, then try again.");
      if (over) on.out(new No("The Studio stopped this call: it did not end in time, and the next one was waiting. Something it needs may not load."));
      on = undefined;
    }
    stop?.throwIfAborted();
    const end = new AbortController(),
      work = once(o, call, stop ? AbortSignal.any([stop, end.signal]) : end.signal),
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
async function once(o: AgentHost, { does, args }: Call, stop?: AbortSignal): Promise<Acted> {
  if (does !== "state") {
    const at = o.engaged();
    if (at) throw new No(at);
  }
  switch (does) {
    case "state":
      return { answer: { ...await state(o), unsaved: unsavedWork(), ...(text(args.commands) && (await listed(args.commands as string))) } };
    case "open":
      await open(o, args, stop);
      return { answer: await state(o) };
    case "run":
      return { answer: await run(o, args, stop) };
    case "picture": {
      const many = args.frames !== undefined || args.reference === true,
        no = clash(args);
      if (no) throw new No(no);
      if (many && args.move !== undefined) throw new No('"frames" and "reference" are of a clip: name a "clip" in place of the "move".');
      if (args.frames !== undefined && args.frame !== undefined) throw new No('Name one "frame", or several as "frames", not both.');
      // Round it the camera is lent, so what it goes round is not its view.
      const at = args.round === undefined ? args : { ...args, camera: undefined },
        note = text(args.note) ? await noted(o, args.note as string, stop) : undefined;
      if (placeNamed(at)) await open(o, args.frames === undefined ? at : { ...at, frame: (args.frames as unknown[])?.[0] }, stop);
      if (args.spot !== undefined) await stands(o, args.spot as number[]);
      const taken = async () => {
        if (args.round !== undefined) {
          const { picture: all, sides: of } = await sides(o, args, stop);
          return { picture: all, answer: { ...await state(o), sides: of } };
        }
        if (many) {
          const { picture: all, ...of } = await moments(o, args, stop);
          return { picture: all, answer: { ...await state(o), ...of } };
        }
        const one = await picture(o),
          // Where it was taken from; a room has a camera of its own.
          now = { ...await state(o), ...(!o.snapshot().room && { spot: o.camera.spot }), ...(note && { note: args.note as string, ...(note.gone.length && { gone: note.gone }) }) };
        return { picture: one, answer: args.spot === undefined ? now : { ...now, view: `${now.view.split(",")[0]}, from the spot that was given` } };
      };
      // The user's window may have a mode of its own on; a note has the one it was written in.
      if (args.show !== undefined) return drawnIn(o, { mode: LOOKS[args.show as string] }, undefined, stop, taken);
      return drawnIn(o, o.snapshot().room ? undefined : note?.look, (what) => note!.gone.push(what), stop, taken);
    }
    case "cost":
      if (placeNamed(args)) await open(o, args, stop);
      return { answer: await cost(o, text(args.placed), stop) };
    case "faults":
      return { answer: await faults(o, args, stop) };
    case "film":
      return film(o, args, stop);
    default:
      throw new No(`There is nothing an agent does here called "${String(does)}".`);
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
