// A motion as a file: a VRM animation (.vrma, VRMC_vrm_animation 1.0), which other programs open too. The body in it stands in
// its T-pose and has the lengths of the one it was recorded on. What such a file cannot say stands in its `extras`: who made the
// motion and how far it may go, when each foot stands and what each hand touches, so nobody has to find that out again.
import * as T from "three";
import { Bin, Broken, TooLong, animationOf, isJson, nodesOf, readGlb, whole, type Json } from "./glb";
import { above, HUMANS, SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { LONGEST, recordedOf, type Recorded, type Said } from "./recorded";
import { sourceOf, type Refused } from "./source";
import { FPS, type Part } from "./text";

/** How far a file may go, the strictest first, by the names of apps/api/rights.ts. */
export const SCOPES = ["private", "local-test", "redistributable"] as const;
export type Scope = (typeof SCOPES)[number];
/** Of what a file says of itself and what is said of it here, the stricter word counts. */
export const stricter = (a: Scope, b: Scope): Scope => SCOPES[Math.min(SCOPES.indexOf(a), SCOPES.indexOf(b))];

/** What a file says of its motion beside the motion itself. */
export interface Notes {
  /** An empty word: nobody said it. */
  rights: { scope: Scope; author: string; source: string; licence: string };
  /** The clip it was taken from, and the SHA-256 of the file that held it. */
  of?: { clip: string; sha256: string };
  /** **In place** may hold the hips. */
  inPlace?: boolean;
  /** Which hand holds the sword, how it lies there (metres on a leg of the texts, and a turn, seen from that hand), and in which
   *  frames it is drawn. */
  sword?: { hand: Side; at: [number, number, number]; turn: [number, number, number, number]; drawn: Span[] };
}
export interface Filed {
  recorded: Recorded;
  notes: Notes;
  /** The line of its maker, of any program. */
  credit: string;
}
/** `format`: no VRM animation. `broken`: something in it does not fit the rest. */
export interface Unread {
  refused: "format" | "broken" | Refused["refused"];
  missing: Human[];
}

// ---- Writing ----------------------------------------------------------------------------------------------------------
/** So far, in degrees and in metres on a leg of the texts, a bone may be beside its way where a key is left out. */
const TURNS = 0.2,
  MOVES = 0.0005;

export function fileOf(recorded: Recorded, notes: Notes): Uint8Array {
  const { frames, offset } = recorded,
    bones = HUMANS.filter((bone) => offset.has(bone)),
    bin = new Bin(),
    samplers: Json[] = [],
    channels: Json[] = [],
    /** How the bones lie in the file, frame by frame. A key that is left out moves a bone a little, and what hangs on it makes up
     *  for that, so nothing adds up along an arm. */
    lie = new Map<Human, T.Quaternion[]>();
  const channel = (node: number, path: "rotation" | "translation", kept: readonly number[], values: Float32Array | Int16Array) => {
    samplers.push({ input: bin.add(Float32Array.from(kept, (i) => i / FPS), "SCALAR"), output: bin.add(values, path === "rotation" ? "VEC4" : "VEC3"), interpolation: "LINEAR" });
    channels.push({ sampler: samplers.length - 1, target: { node, path } });
  };
  const nodes = bones.map((bone, node): Json => {
    const up = above(bone, (b) => offset.has(b)),
      ups = up && lie.get(up)!,
      own = alike(frames.map(({ turn }, i) => (ups ? ups[i].clone().invert().multiply(turn.get(bone)!) : turn.get(bone)!.clone()))),
      kept = keys(own, (a, b, share) => a.clone().slerp(b, share), (a, b) => a.angleTo(b) < (recorded.baked ? 0.015 : TURNS) * T.MathUtils.DEG2RAD),
      shorts = Int16Array.from(kept.flatMap((i) => own[i].toArray()), (x) => Math.round(x * 32767));
    channel(node, "rotation", kept, shorts);
    const read = kept.map((_, k) => new T.Quaternion(...(Array.from(shorts.subarray(k * 4, k * 4 + 4), (x) => x / 32767) as [number, number, number, number])).normalize());
    let k = 0;
    lie.set(
      bone,
      frames.map((_, i) => {
        while (k < kept.length - 2 && kept[k + 1] < i) k++;
        const q = kept.length > 1 ? read[k].clone().slerp(read[k + 1], (i - kept[k]) / (kept[k + 1] - kept[k])) : read[0].clone();
        return ups ? q.premultiply(ups[i]) : q;
      }),
    );
    const children = bones.flatMap((b, i) => (above(b, (o) => offset.has(o)) === bone ? [i] : []));
    return { name: bone, translation: offset.get(bone)!.toArray().map(round5), ...(children.length && { children }) };
  });
  const places = frames.map(({ at }) => at.get("hips")!),
    kept = keys(places, (a, b, share) => a.clone().lerp(b, share), (a, b) => a.distanceTo(b) < (recorded.baked ? 0.00008 : MOVES));
  channel(0, "translation", kept, Float32Array.from(kept.flatMap((i) => places[i].toArray())));

  const { author, licence, source } = notes.rights,
    credit = [author, licence, source].filter(Boolean).join(", "),
    { loop, speed, aside, stands, down, rests, hilts, own } = recorded;
  return bin.file({
    asset: { version: "2.0", generator: "METAGRIT Motion library", ...(credit && { copyright: credit }) },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    animations: [{ channels, samplers }],
    extensionsUsed: ["VRMC_vrm_animation"],
    extensions: { VRMC_vrm_animation: { specVersion: "1.0", humanoid: { humanBones: Object.fromEntries(bones.map((bone, node) => [bone, { node }])) } } },
    extras: { motion: { ...notes, ...(recorded.baked && { baked: recorded.baked }), frames: frames.length - 1, loop, speed, ...(aside && { aside }), stands, ...(down && { down }), rests, hilts, own } },
  });
}
const round5 = (x: number) => Math.round(x * 1e5) / 1e5 + 0;
/** The two signs of a turn say the same; kept alike, no player goes the long way round. */
function alike(turns: T.Quaternion[]) {
  turns.forEach((q, i) => i && q.dot(turns[i - 1]) < 0 && q.set(-q.x, -q.y, -q.z, -q.w));
  return turns;
}
/** The frames that have to be written, so that going straight from one to the next stays near all between. What stands still
 *  says so once. */
function keys<Place>(all: readonly Place[], between: (a: Place, b: Place, share: number) => Place, near: (a: Place, b: Place) => boolean) {
  if (all.every((place) => near(place, all[0]))) return [0];
  const kept = [0],
    reaches = (a: number, b: number) => all.slice(a + 1, b).every((place, u) => near(between(all[a], all[b], (u + 1) / (b - a)), place));
  for (let a = 0; a < all.length - 1; kept.push(a)) {
    let b = a + 1;
    while (b + 1 < all.length && b - a < FPS && reaches(a, b + 1)) b++;
    a = b;
  }
  return kept;
}

// ---- Reading ----------------------------------------------------------------------------------------------------------
/** Opens a VRM animation of any program. What its `extras` say is taken as far as it makes sense, and nothing is refused for it. */
export function openMotion(bytes: Uint8Array): Filed | Unread {
  try {
    const glb = readGlb(bytes),
      extension = glb && isJson(glb.json.extensions) ? glb.json.extensions.VRMC_vrm_animation : undefined;
    if (!glb || !isJson(extension)) return { refused: "format", missing: [] };
    const { root, nodes } = nodesOf(glb),
      bones = isJson(extension.humanoid) && isJson(extension.humanoid.humanBones) ? extension.humanoid.humanBones : {},
      known = new Map<Human, T.Object3D>(),
      moves = new Set<number>();
    for (const bone of HUMANS) {
      const is = bones[bone];
      if (!isJson(is)) continue;
      const node = nodes[whole(is.node, nodes.length)];
      if ([...known.values()].includes(node)) throw new Broken("bone");
      known.set(bone, node);
      // What a bone hangs on carries it. Nothing else in the file moves a person.
      for (let on: T.Object3D | null = node; on && on !== root; on = on.parent) moves.add(nodes.indexOf(on));
    }
    const clip = animationOf(glb, moves, LONGEST),
      source = known.size ? sourceOf(root, known) : { refused: "skeleton" as const, missing: [] };
    if ("refused" in source) return source;
    if (!clip) return { refused: "clip", missing: [] };
    const { extras, asset } = glb.json,
      says = isJson(extras) && isJson(extras.motion) ? extras.motion : {},
      recorded = recordedOf(source, clip, saidOf(says, Math.round(clip.duration * FPS)));
    return "refused" in recorded ? recorded : { recorded, notes: notesOf(says), credit: isJson(asset) ? line(asset.copyright) : "" };
  } catch (e) {
    if (e instanceof Broken) return { refused: e instanceof TooLong ? "long" : "broken", missing: [] };
    throw e;
  }
}
/** One line of a text from anywhere, without signs that nobody sees. */
const line = (x: unknown, most = 300) => (typeof x === "string" ? x.slice(0, 4 * most).replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().slice(0, most) : "");
const isNumber = (x: unknown, most: number): x is number => typeof x === "number" && Math.abs(x) <= most;
const some = <Item>(x: unknown, count: number, is: (one: unknown) => one is Item): x is Item[] => Array.isArray(x) && x.length <= count && x.every(is);
const isSide = (x: unknown): x is Side => SIDES.includes(x as Side);
const PARTS: Record<Part, true> = { head: true, trunk: true, leg: true, arm: true, hand: true, floor: true };

function notesOf(says: Json): Notes {
  const { rights, of, inPlace, sword } = says,
    told = isJson(rights) ? rights : {},
    notes: Notes = { rights: { scope: SCOPES.find((scope) => scope === told.scope) ?? SCOPES[0], author: line(told.author), source: line(told.source), licence: line(told.licence) } };
  if (isJson(of) && typeof of.sha256 === "string" && /^[0-9a-f]{64}$/.test(of.sha256)) notes.of = { clip: line(of.clip), sha256: of.sha256 };
  if (typeof inPlace === "boolean") notes.inPlace = inPlace;
  if (isJson(sword)) {
    const { hand, at, turn, drawn } = sword,
      frames = spansOf(drawn, Infinity),
      near = (x: unknown): x is number => isNumber(x, 10);
    if (isSide(hand) && some(at, 3, near) && at.length === 3 && some(turn, 4, near) && turn.length === 4 && Math.abs(Math.hypot(...turn) - 1) < 0.01 && frames) notes.sword = { hand, at: at as [number, number, number], turn: turn as [number, number, number, number], drawn: frames };
  }
  return notes;
}
/** Spans in their order, none over another. A stance may go on over the end of a loop. */
function spansOf(x: unknown, frames: number): Span[] | null {
  const isSpan = (one: unknown): one is [number, number] => Array.isArray(one) && one.length === 2 && one.every((i) => Number.isInteger(i) && i >= 0) && one[0] <= one[1] && one[0] <= frames && one[1] <= 2 * frames;
  return some(x, 2000, isSpan) && x.every(([from], i) => !i || from > x[i - 1][1]) ? x : null;
}
/** What the file says of its own motion, whole or not at all: then it is found out as for any other file. */
function saidOf(says: Json, frames: number): Said | undefined {
  const { loop, speed, aside, stands, down, rests, hilts, own } = says;
  if (says.frames !== frames || typeof loop !== "boolean" || !isNumber(speed, 30) || !(aside === undefined || isNumber(aside, 30)) || !isJson(stands) || !isJson(rests) || !isJson(own)) return;
  const most = (span: Span) => span[1] <= (loop ? 2 : 1) * frames,
    [left, right, both, lying] = [stands.left, stands.right, hilts, down ?? []].map((x) => spansOf(x, frames)),
    lies = SIDES.map((side) => {
      const list = rests[side];
      if (!some(list, 2000, isJson)) return null;
      const spans = list.map(({ span, on }) => ({ span: spansOf([span], frames)?.[0], on }));
      return spans.every((rest): rest is { span: Span; on: Part } => !!rest.span && most(rest.span) && typeof rest.on === "string" && Object.hasOwn(PARTS, rest.on)) ? spans : null;
    }),
    { slides, deep, wrist, inside, jerks } = own,
    told = [slides, deep, wrist, inside, jerks];
  if (!left || !right || !both || !lying || ![...left, ...right, ...both, ...lying].every(most) || !lies[0] || !lies[1] || !told.every((x): x is number => isNumber(x, 1e6) && x >= 0)) return;
  const b = says.baked;
  let baked: Said["baked"];
  if (isJson(b) && typeof b.rig === "string" && /^[0-9a-f]{16}$/.test(b.rig)) {
    const hits = some(b.hits, 4096, (x): x is number => isNumber(x, frames) && Number.isInteger(x) && x >= 0) ? b.hits : undefined;
    const way = some(b.way, frames + 1, (x): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every((v) => isNumber(v, 1000))) && b.way.length === frames + 1 ? b.way : undefined;
    baked = { rig: b.rig, ...(hits && { hits }), ...(way && { way }) };
  }
  return { ...(baked && { baked }), loop, speed, ...(aside && { aside }), stands: { left, right }, ...(lying.length && { down: lying }), rests: { left: lies[0], right: lies[1] }, hilts: both, own: { slides: told[0], deep: told[1], wrist: told[2], inside: told[3], jerks: told[4] } };
}
