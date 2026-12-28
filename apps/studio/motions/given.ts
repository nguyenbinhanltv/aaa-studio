// The motions of the characters that the project made or saved (docs/planning/motion-library.md, "How it is kept"). Every one
// has the base motions of the library by itself; what the user changed is kept: a pose of the library or a motion from the
// project's shelf of files, a set of moves, one moved in the list, the way to stand, how far the arms hang from the body. Kept in this browser as the user goes and saved
// with the project ("motion.given", apps/studio/project/parts.ts), a map: "<item> <id of the motion>" for a motion, the item
// alone for the arms. An entry this build cannot read, such as a motion written as text, stays as it is and is not in the list.
import type { Moveset } from "../../../packages/animation/moveset";
import { BASE } from "../../../packages/animation/shelf/base";
import type { Entry, Use } from "../../../packages/animation/text";
import { named } from "../../../packages/project-api/words";
import { otherWords, t } from "../lang";
import { laid, text, within, type OnItem } from "../project/laid";
import { laidSteps, type Step } from "../project/laidstep";
import { opensToo } from "../project/place";

/** A motion given to a character: an entry of the library, a file of the project's shelf, or a set of moves with all of them. */
interface Given extends OnItem {
  motion?: string;
  file?: string;
  set?: string;
  /** A file's name as it was kept, for when the shelf cannot be read. The record there goes before it. */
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
/** One motion in the list of a character. Its clip on the stage is called as its id. */
export interface Row {
  id: string;
  shelf: "base" | "poses" | "sword" | "project" | "file";
  /** What it says of its name; for a file the shelf may know a newer one (./shelf.ts). */
  name: string;
  /** The place within its shelf. */
  order: number;
  /** The text of the library that it is solved from; else it is a set, a file of the project, or one that is only opened (./opening.ts). */
  entry?: Entry;
  /** It is a set of moves: under its name plays its chain. */
  moveset?: Moveset;
  /** It is in the list because of this set. */
  set?: string;
  /** How long it is, in seconds, where only the file it came in says so. */
  long?: number;
}

/** The groups of the list and of the chooser. */
export const SHELVES: Record<Row["shelf"], string> = { file: t("From the file"), project: t("In this project"), poses: t("Poses"), sword: t("Movesets"), base: t("Base motions") };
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
    set = text(p.set, 200);
  if (+!!motion + +!!file + +!!set !== 1 || !within(p.order, -1e9, 1e9)) return null;
  const { as, name, used, ...rest } = p;
  return { ...rest, item, order: p.order, ...(motion ? { motion } : file ? { file } : { set }), ...(text(name, 200) && { name: text(name, 200) }), ...(USES.includes(as) && { as: as as Use }), ...(used === true && { used }) };
});
const change = laidSteps(store);
export const onGiven = store.on;

const keyOf = (item: string, id: string) => `${item} ${id}`;
const isGiven = (p: Given | Fit | undefined): p is Given => !!p && "order" in p;
const idOf = (p: Given) => (p.motion ?? p.file ?? p.set)!;
/** What the project says of the motion on the item. */
const said = (item: string, id: string) => {
  const p = store.all().get(keyOf(item, id));
  return isGiven(p) && p.item === item && idOf(p) === id ? p : undefined;
};
const saidOf = (item: string) => [...store.all()].flatMap(([key, p]) => (isGiven(p) && key === keyOf(item, idOf(p)) && p.item === item ? [p] : []));
const inOrder = (a: Pick<Row, "order" | "id">, b: Pick<Row, "order" | "id">) => a.order - b.order || (a.id < b.id ? -1 : 1);

/** An entry of the library as a row that no character was given. */
const ofLibrary = (shelf: Row["shelf"]) => (entry: Entry): Row => ({ id: entry.id, shelf, name: named(entry.name), order: entry.order, entry });
export const ofFile = (id: string, name: string): Row => ({ id, shelf: "project", name, order: 0 });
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

/** The motions of a character: the base motions, then the poses, the sets and the moves it was given, and the files, each in the
 *  order of the list. After a set stand its moves, in the order of the set. One of them that was given by itself too stands there and
 *  nowhere else: taken out by itself it would still be in the list. What was said of it by itself counts again once the set is gone. */
export function motionsOf(item: string): Row[] {
  const given = saidOf(item),
    files = given.flatMap(({ file, name, order }): Row[] => (file ? [{ ...ofFile(file, name ?? file), order }] : [])),
    of = (shelf: readonly Row[]) => given.flatMap(({ motion, set, order }) => shelf.flatMap((r) => (r.id === (motion ?? set) ? [{ ...r, order }] : []))),
    sets = of(SETS),
    come = new Set(sets.flatMap((r) => movesOf(r.moveset!))),
    withMoves = (r: Row): Row[] => [r, ...(r.moveset ? movesOf(r.moveset).flatMap((id) => SWORDPLAY.flatMap((m) => (m.id === id ? [{ ...m, set: r.id }] : []))) : [])],
    sword = [...sets, ...of(SWORDPLAY).filter((r) => !come.has(r.id))].sort(inOrder).flatMap(withMoves);
  return [...BASES.map((r) => ({ ...r, order: said(item, r.id)?.order ?? r.order })).sort(inOrder), ...of(POSES).sort(inOrder), ...sword, ...files.sort(inOrder)];
}
/** Those of one shelf that are moved and taken out by themselves: not the moves that come with a set. */
const movable = (item: string, shelf: Row["shelf"]) => motionsOf(item).filter((r) => r.shelf === shelf && !r.set);
const usual = (as: Use) => BASE.find((e) => e.as === as)!.id;
/** The motions a character uses to stand, the first that can be played there: what the user chose, then the library's. */
export const standsIn = (item: string): readonly string[] => [
  ...saidOf(item)
    .filter((p) => p.as === "stand")
    .map((p) => ({ id: idOf(p), order: p.order }))
    .filter(({ id }) => LIBRARY.has(id) || said(item, id)?.file)
    .sort(inOrder)
    .map((p) => p.id),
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
const asSaid = (item: string, { id, name, order, entry, moveset }: Row): Given => said(item, id) ?? (entry ? { item, motion: id, order } : moveset ? { item, set: id, order } : { item, file: id, name, order });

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
    others = saidOf(item).filter((p) => p.as === "stand" && idOf(p) !== row.id),
    { as: _, ...bare } = asSaid(item, row),
    fresh = come.has(row.id) && !said(item, row.id),
    mine: Given = row.id === usual("stand") ? bare : { ...bare, ...(fresh && { used: true }), as: "stand" };
  change(
    // One that has outlived its set stands in the list by itself, and stays there.
    [...others.map(({ as: _, used, ...p }) => [keyOf(item, idOf(p)), used && come.has(idOf(p)) ? null : worth(idOf(p), p)] as const), [keyOf(item, row.id), worth(row.id, mine)]],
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
