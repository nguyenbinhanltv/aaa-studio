// The motions of the characters that the project made or saved (docs/planning/motion-library.md, "How it is kept"). Every one
// has the base motions of the library by itself; what the user changed is kept: a pose of the library, a motion from the
// project's shelf of files or one written as text for this project, a set of moves, one moved in the list, the way to stand, how
// far the arms hang from the body. Kept in this browser as the user goes and saved with the project ("motion.given",
// apps/studio/project/parts.ts), a map: "<item> <id of the motion>" for a motion, the item alone for the arms. An entry this
// build cannot read stays as it is and is not in the list.
import type { Moveset } from "../../../packages/animation/moveset";
import type { Run } from "../../../packages/animation/playset";
import { BASE } from "../../../packages/animation/shelf/base";
import type { Entry, Source, Text, Use } from "../../../packages/animation/text";
import { named } from "../../../packages/project-api/words";
import { otherWords, t } from "../lang";
import { laid, text, within, type OnItem } from "../project/laid";
import { laidSteps, type Step } from "../project/laidstep";
import { opensToo } from "../project/place";
import { FIGURE_ITEM } from "../workspaces";

/** A motion given to a character: an entry of the library, a file of the project's shelf, a set of moves with all of them, or a text
 *  written for this project, which agents do (apps/api/motion-text.ts). A text is called as its key says, "own-<8 hex>", and may be
 *  anything until it is solved. */
interface Given extends OnItem {
  motion?: string;
  file?: string;
  set?: string;
  text?: Text;
  /** Who wrote the text. */
  from?: unknown;
  /** A text's name, or a file's as it was kept, for when the shelf cannot be read. The record there goes before it. */
  name?: string;
  as?: Use;
  /** A move that came with a set and is written down only for what it is used as: once it is no more, it is not either. */
  used?: true;
  order: number;
}
/** How far the arms of a character hang from its body, in centimetres, corrected by hand. */
interface Fit extends OnItem {
  arms: number;
}
/** What somebody played with a set, as a motion (./last.ts). Every run is a new one. */
export interface Ran {
  id: string;
  set: Moveset;
  played: Run;
}
/** One motion in the list of a character. Its clip on the stage is called as its id. */
export interface Row {
  /** A sparse revision is resolved locally and is never a file on the motion shelf. */
  edit?: import("../../../packages/animation/edit").MotionEdit;
  id: string;
  shelf: "last" | "base" | "poses" | "sword" | "project" | "file";
  /** What it says of its name; for a file the shelf may know a newer one (./shelf.ts). */
  name: string;
  /** The place within its shelf. */
  order: number;
  /** The text that it is solved from, of the library or of the project; else it is a set, a file of the project, or one that is only
   *  opened (./opening.ts). */
  entry?: Entry;
  /** Whose text that is, of one written for the project: under one id two characters may have two versions of it. */
  of?: string;
  /** It is a set of moves: under its name plays its chain. */
  moveset?: Moveset;
  /** It is in the list because of this set. */
  set?: string;
  /** It is the last run. */
  ran?: Ran;
  /** How long it is, in seconds, where only the file it came in says so. */
  long?: number;
}

/** The groups of the list and of the chooser. The last run stands alone and says its name itself. */
export const SHELVES: Record<Row["shelf"], string> = { last: "", file: t("From the file"), project: t("In this project"), poses: t("Poses"), sword: t("Movesets"), base: t("Base motions") };
const LIBRARY = new Map<string, Entry>(BASE.map((e) => [e.id, e]));
/** A text of the library by its id. */
export const entryOf = (id: string) => LIBRARY.get(id);
const USES: readonly unknown[] = ["stand", "walk", "run", "jump"] satisfies Use[];
/** The most the arms may hang from the body, cm. */
export const ARMS_MOST = 20;
/** Between two rows that were put one after the other. */
const STEP = 1000;

// What a later Studio wrote beside what is known here stays when the entry is written again.
const store = laid<Given | Fit>("motionGiven", (p) => {
  const item = text(p.item, 200);
  if (!item) return null;
  if (p.arms !== undefined) return within(p.arms, 0, ARMS_MOST) ? { ...p, item, arms: p.arms } : null;
  const motion = text(p.motion, 200),
    file = text(p.file, 200),
    set = text(p.set, 200),
    says = p.text && typeof p.text === "object" ? (p.text as Text) : undefined;
  if ([motion, file, set, says].filter(Boolean).length !== 1 || !within(p.order, -1e9, 1e9)) return null;
  const { as, name, used, ...rest } = p;
  return {
    ...rest,
    item,
    order: p.order,
    ...(motion ? { motion } : file ? { file } : set ? { set } : { text: says }),
    ...(text(name, 200) && { name: text(name, 200) }),
    ...(USES.includes(as) && { as: as as Use }),
    ...(used === true && { used }),
  };
});
const change = laidSteps(store);
export const onGiven = store.on;

const keyOf = (item: string, id: string) => `${item} ${id}`;
const isGiven = (p: Given | Fit | undefined): p is Given => !!p && "order" in p;
/** One that was written for this project, by the id the server gives it (apps/api/motions.ts OWN_ID): a project of somebody else may
 *  hold anything under such a name, and the id goes into a clip, a link and the text for an agent. */
export const isOwn = (id: string) => /^own-[0-9a-f]{8}$/.test(id);
/** Whether the key and what stands under it speak of the same motion of the same item. */
const agrees = (key: string, id: string, p: Given) => key === keyOf(p.item, id) && (p.text ? isOwn(id) : (p.motion ?? p.file ?? p.set) === id);
/** What the project says of the motion on the item. */
const said = (item: string, id: string) => {
  const key = keyOf(item, id),
    p = store.all().get(key);
  return isGiven(p) && agrees(key, id, p) ? p : undefined;
};
/** The same of one item, or of all. */
const saidOf = (item?: string) =>
  [...store.all()].flatMap(([key, p]) => {
    if (!isGiven(p) || (item !== undefined && p.item !== item)) return [];
    const id = key.slice(p.item.length + 1);
    return agrees(key, id, p) ? [{ item: p.item, id, order: p.order, p }] : [];
  });
const inOrder = (a: Pick<Row, "order" | "id">, b: Pick<Row, "order" | "id">) => a.order - b.order || (a.id < b.id ? -1 : 1);

/** An entry of the library as a row that no character was given. */
const ofLibrary = (shelf: Row["shelf"]) => (entry: Entry): Row => ({ id: entry.id, shelf, name: named(entry.name), order: entry.order, entry });
export const ofFile = (id: string, name: string): Row => ({ id, shelf: "project", name, order: 0 });
/** The texts of the project as entries, by their keys. One stays the same until its text is another: what was worked out from it hangs
 *  on it (./onbody.ts). */
const entries = new Map<string, { of: Given; says: string; entry: Entry }>();
function writtenAs(id: string, p: Given): Entry {
  const key = keyOf(p.item, id),
    had = entries.get(key);
  if (had?.of === p) return had.entry;
  const says = JSON.stringify(p.text),
    name = p.name ?? id,
    entry = Object.assign(had?.says === says ? had.entry : { is: p.text! }, { id, name: { en: name, vi: name }, order: p.order, from: sourceOf(p.from) });
  entries.set(key, { of: p, says, entry });
  return entry;
}
function sourceOf(from: unknown): Source {
  const { author, source, licence, seen } = (from && typeof from === "object" ? from : {}) as Partial<Record<keyof Source, unknown>>,
    word = (v: unknown) => text(v, 1000) ?? "";
  return { author: word(author), source: word(source), licence: word(licence), ...(word(seen) && { seen: word(seen) }) };
}
const ofText = (id: string, p: Given): Row => ({ id, shelf: "project", name: p.name ?? id, order: p.order, entry: writtenAs(id, p), of: p.item });
/** Every motion written for the project, once: as the item has it, else as the grey figure has it, on which agents write, else as
 *  whoever comes first. */
export function ownOnes(item: string): Row[] {
  const all = saidOf().filter(({ p }) => p.text),
    first = (id: string) => all.find((x) => x.id === id && x.item === item) ?? all.find((x) => x.id === id && x.item === FIGURE_ITEM) ?? all.find((x) => x.id === id)!;
  return [...new Set(all.map(({ id }) => id))].map((id) => ofText(id, first(id).p));
}
/** A row that was read a while ago, as it is written now, for the item or for whom it was taken from: an agent corrects a text while
 *  somebody tries it. */
export function asNow(item: string, row: Row): Row {
  if (!isOwn(row.id)) return row;
  const p = said(item, row.id) ?? said(row.of ?? item, row.id);
  return p ? ofText(row.id, p) : row;
}
/** What every character has by itself. */
export const BASES: readonly Row[] = BASE.map(ofLibrary("base")).sort(inOrder);
/** The poses, which a character has once they were given to it. They come later (./poses.ts). */
export let POSES: readonly Row[] = [];
/** The sets of moves, and the moves by themselves. They come with the poses. */
export let SETS: readonly Row[] = [];
export let SWORDPLAY: readonly Row[] = [];
/** By which words an entry of the library is found beside its name: what it does, in both languages. */
const does = new Map<string, string>();
/** What finds a motion: its name and what it does, in both languages. The library's own two names, since a name may also be the word of
 *  something else ("Ngồi" is Seated, and Sitting). */
export const foundBy = ({ id, name, entry, moveset }: Pick<Row, "id" | "name" | "entry" | "moveset">) =>
  [name, ((own) => (own ? (name === own.en ? own.vi : own.en) : otherWords(name)))((entry ?? moveset)?.name), does.get(id) ?? ""].filter(Boolean);
export function stock({ poses, sword, sets }: { poses: readonly Entry[]; sword: readonly Entry[]; sets: readonly Moveset[] }, words: Iterable<readonly [id: string, words: string]>) {
  for (const e of [...poses, ...sword]) LIBRARY.set(e.id, e);
  for (const [id, say] of words) does.set(id, say);
  POSES = poses.map(ofLibrary("poses")).sort(inOrder);
  SWORDPLAY = sword.map(ofLibrary("sword")).sort(inOrder);
  SETS = sets.map((moveset, i): Row => ({ id: moveset.id, shelf: "sword", name: named(moveset.name), order: i, moveset }));
}
/** The motions of a set, its stance first. Walk and run are base motions. */
export const movesOf = ({ stance, moves }: Moveset) => [...new Set([stance, ...Object.values(moves).map(({ motion }) => motion)])];
/** How many moves a set has, in words; nothing for one motion. */
export const countOf = (r: Row) => (r.moveset ? t("{n} moves", { n: movesOf(r.moveset).length }) : "");

/** The motions of a character: the base motions, then the poses, the sets and the moves it was given, and the files and the texts of
 *  the project, each in the order of the list. After a set stand its moves, in the order of the set. One of them that was given by
 *  itself too stands there and nowhere else: taken out by itself it would still be in the list. What was said of it by itself counts
 *  again once the set is gone. */
export function motionsOf(item: string): Row[] {
  const given = saidOf(item),
    project = given.flatMap(({ id, p }): Row[] => (p.text ? [ofText(id, p)] : p.file ? [{ ...ofFile(id, p.name ?? id), order: p.order }] : [])),
    of = (shelf: readonly Row[]) => given.flatMap(({ order, p }) => shelf.flatMap((r) => (r.id === (r.moveset ? p.set : p.motion) ? [{ ...r, order }] : []))),
    sets = of(SETS),
    come = new Set(sets.flatMap((r) => movesOf(r.moveset!))),
    withMoves = (r: Row): Row[] => [r, ...(r.moveset ? movesOf(r.moveset).flatMap((id) => SWORDPLAY.flatMap((m) => (m.id === id ? [{ ...m, set: r.id }] : []))) : [])],
    sword = [...sets, ...of(SWORDPLAY).filter((r) => !come.has(r.id))].sort(inOrder).flatMap(withMoves);
  return [...BASES.map((r) => ({ ...r, order: said(item, r.id)?.order ?? r.order })).sort(inOrder), ...of(POSES).sort(inOrder), ...sword, ...project.sort(inOrder)];
}
/** Those of one shelf that are moved and taken out by themselves: not the moves that come with a set. */
const movable = (item: string, shelf: Row["shelf"]) => motionsOf(item).filter((r) => r.shelf === shelf && !r.set);
const usual = (as: Use) => BASE.find((e) => e.as === as)!.id;
/** The motions a character uses to stand, the first that can be played there: what the user chose, then the library's. */
export const standsIn = (item: string): readonly string[] => [
  ...saidOf(item)
    .filter(({ p }) => p.as === "stand" && (p.motion ? LIBRARY.has(p.motion) : !p.set))
    .sort(inOrder)
    .map(({ id }) => id),
  usual("stand"),
];
opensToo((item) => standsIn(item));

/** The arms' number of a character, cm; undefined where it is the measured one. */
export const armsOf = (item: string) => {
  const p = store.all().get(item);
  return p && !isGiven(p) && p.item === item ? p.arms : undefined;
};
export const setArms = (item: string, arms: number | undefined, step: Step) => void change([[item, arms === undefined ? null : { item, arms }]], step);

/** An entry of a base motion with nothing in it that the library does not say itself is none. */
const worth = (id: string, p: Given): Given | null => (!p.as && p.order === BASES.find((r) => r.id === id)?.order ? null : p);
const asSaid = (item: string, { id, name, order, entry, moveset }: Row): Given =>
  said(item, id) ?? (moveset ? { item, set: id, order } : !entry ? { item, file: id, name, order } : isOwn(id) ? { item, text: entry.is, name, from: entry.from, order } : { item, motion: id, order });

/** Give the character a motion it has not, at the end of its shelf's list. */
export function give(item: string, row: Row, step: Step) {
  const last = Math.max(0, ...movable(item, row.shelf).map((r) => r.order));
  change([[keyOf(item, row.id), { ...asSaid(item, row), order: last + STEP }]], step);
}
/** Take a pose, a set, a move or a motion from the project off the character. What lies on its clip stays, for when it is given again. */
export const takeOff = (item: string, id: string, step: Step) => change([[keyOf(item, id), null]], step);

/** The character stands in this motion from now on, and in no other. */
export function standIn(item: string, row: Row, step: Step) {
  const come = new Set(motionsOf(item).flatMap((r) => (r.set ? [r.id] : []))),
    others = saidOf(item).filter(({ id, p }) => p.as === "stand" && id !== row.id),
    { as: _, ...bare } = asSaid(item, row),
    fresh = come.has(row.id) && !said(item, row.id),
    mine: Given = row.id === usual("stand") ? bare : { ...bare, ...(fresh && { used: true }), as: "stand" };
  change(
    // One that has outlived its set stands in the list by itself, and stays there.
    [...others.map(({ id, p: { as: _, used, ...p } }) => [keyOf(item, id), used && come.has(id) ? null : worth(id, p)] as const), [keyOf(item, row.id), worth(row.id, mine)]],
    step,
  );
}

/** The row among those of its shelf that can be moved; not there for a move that comes with its set. */
function placeOf(item: string, id: string) {
  const row = motionsOf(item).find((r) => r.id === id),
    list = row ? movable(item, row.shelf) : [];
  return { list, at: list.findIndex((r) => r.id === id) };
}
/** Whether the row can go one place up (-1) or down (1) in its shelf. A set goes with all its moves. */
export function canMove(item: string, id: string, by: -1 | 1) {
  const { list, at } = placeOf(item, id);
  return at >= 0 && !!list[at + by];
}
/** One place up or down. Only this row is written, with a number between its neighbours; where there is none left, all of the
 *  shelf are numbered anew. */
export function move(item: string, id: string, by: -1 | 1, step: Step) {
  if (!canMove(item, id, by)) return false;
  const { list, at } = placeOf(item, id),
    row = list[at],
    next = list[at + by].order,
    past = list[at + 2 * by]?.order ?? next + 2 * by * STEP,
    between = (next + past) / 2,
    write = (r: Row, order: number) => [keyOf(item, r.id), worth(r.id, { ...asSaid(item, r), order })] as const;
  if (between !== next && between !== past) change([write(row, between)], step);
  else {
    list.splice(at, 1);
    list.splice(at + by, 0, row);
    change(
      list.map((r, i) => write(r, (i + 1) * STEP)),
      step,
    );
  }
  return true;
}
