// The motions of the characters that the project made or saved (docs/planning/motion-library.md, "How it is kept"). Every one
// has the base motions of the library by itself; what the user changed is kept: a pose of the library, a motion from the
// project's shelf of files or one written as text for this project, one moved in the list, the way to stand, how far the arms
// hang from the body. Kept in this browser as the user goes and saved with the project ("motion.given",
// apps/studio/project/parts.ts), a map: "<item> <id of the motion>" for a motion, the item alone for the arms. An entry this
// build cannot read stays as it is and is not in the list.
import { BASE } from "../../../packages/animation/shelf/base";
import type { Entry, Source, Text, Use } from "../../../packages/animation/text";
import { named } from "../../../packages/project-api/words";
import { otherWords, t } from "../lang";
import { laid, text, within, type OnItem } from "../project/laid";
import { laidSteps, type Step } from "../project/laidstep";
import { opensToo } from "../project/place";
import { FIGURE_ITEM } from "../workspaces";

/** A motion given to a character: an entry of the library, a file of the project's shelf, or a text written for this project,
 *  which agents do (apps/api/motion-text.ts). A text is called as its key says, "own-<8 hex>", and may be anything until it is
 *  solved. */
interface Given extends OnItem {
  motion?: string;
  file?: string;
  text?: Text;
  /** Who wrote the text. */
  from?: unknown;
  /** A text's name, or a file's as it was kept, for when the shelf cannot be read. The record there goes before it. */
  name?: string;
  as?: Use;
  order: number;
}
/** How far the arms of a character hang from its body, in centimetres, corrected by hand. */
interface Fit extends OnItem {
  arms: number;
}
/** One motion in the list of a character. Its clip on the stage is called as its id. */
export interface Row {
  id: string;
  shelf: "base" | "poses" | "project" | "file";
  /** What it says of its name; for a file the shelf may know a newer one (./shelf.ts). */
  name: string;
  /** The place within its shelf. */
  order: number;
  /** The text that it is solved from, of the library or of the project; else it is a file of the project, or one that is only opened
   *  (./opening.ts). */
  entry?: Entry;
  /** Whose text that is, of one written for the project: under one id two characters may have two versions of it. */
  of?: string;
  /** How long it is, in seconds, where only the file it came in says so. */
  long?: number;
}

/** The groups of the list and of the chooser. */
export const SHELVES: Record<Row["shelf"], string> = { file: t("From the file"), project: t("In this project"), poses: t("Poses"), base: t("Base motions") };
const LIBRARY = new Map<string, Entry>(BASE.map((e) => [e.id, e]));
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
    says = p.text && typeof p.text === "object" ? (p.text as Text) : undefined;
  if ([motion, file, says].filter(Boolean).length !== 1 || !within(p.order, -1e9, 1e9)) return null;
  const { as, name, ...rest } = p;
  return { ...rest, item, order: p.order, ...(motion ? { motion } : file ? { file } : { text: says }), ...(text(name, 200) && { name: text(name, 200) }), ...(USES.includes(as) && { as: as as Use }) };
});
const change = laidSteps(store);
export const onGiven = store.on;

const keyOf = (item: string, id: string) => `${item} ${id}`;
const isGiven = (p: Given | Fit | undefined): p is Given => !!p && "order" in p;
/** One that was written for this project, by the id the server gives it (apps/api/motions.ts OWN_ID): a project of somebody else may
 *  hold anything under such a name, and the id goes into a clip, a link and the text for an agent. */
export const isOwn = (id: string) => /^own-[0-9a-f]{8}$/.test(id);
/** Whether the key and what stands under it speak of the same motion of the same item. */
const agrees = (key: string, id: string, p: Given) => key === keyOf(p.item, id) && (p.text ? isOwn(id) : (p.motion ?? p.file) === id);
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
function entryOf(id: string, p: Given): Entry {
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
const ofText = (id: string, p: Given): Row => ({ id, shelf: "project", name: p.name ?? id, order: p.order, entry: entryOf(id, p), of: p.item });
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
/** By which words an entry of the library is found beside its name: what it does, in both languages. */
const does = new Map<string, string>();
/** What finds a motion: its name and what it does, in both languages. The library's own two names, since a name may also be the word of
 *  something else ("Ngồi" is Seated, and Sitting). */
export const foundBy = ({ id, name, entry }: Pick<Row, "id" | "name" | "entry">) => [name, entry ? (name === entry.name.en ? entry.name.vi : entry.name.en) : otherWords(name), does.get(id) ?? ""].filter(Boolean);
export function stock(poses: readonly Entry[], words: Iterable<readonly [id: string, words: string]>) {
  for (const e of poses) LIBRARY.set(e.id, e);
  for (const [id, say] of words) does.set(id, say);
  POSES = poses.map(ofLibrary("poses")).sort(inOrder);
}

/** The motions of a character: the base motions, then the poses, and the files and the texts of the project it was given, each in the
 *  order of the list. */
export function motionsOf(item: string): Row[] {
  const given = saidOf(item),
    project = given.flatMap(({ id, p }): Row[] => (p.text ? [ofText(id, p)] : p.file ? [{ ...ofFile(id, p.name ?? id), order: p.order }] : [])),
    poses = given.flatMap(({ id, order }) => POSES.flatMap((r) => (r.id === id ? [{ ...r, order }] : [])));
  return [...BASES.map((r) => ({ ...r, order: said(item, r.id)?.order ?? r.order })).sort(inOrder), ...poses.sort(inOrder), ...project.sort(inOrder)];
}
const usual = (as: Use) => BASE.find((e) => e.as === as)!.id;
/** The motions a character uses to stand, the first that can be played there: what the user chose, then the library's. */
export const standsIn = (item: string): readonly string[] => [
  ...saidOf(item)
    .filter(({ p }) => p.as === "stand" && (!p.motion || LIBRARY.has(p.motion)))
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
const asSaid = (item: string, { id, name, order, entry }: Row): Given =>
  said(item, id) ?? (!entry ? { item, file: id, name, order } : isOwn(id) ? { item, text: entry.is, name, from: entry.from, order } : { item, motion: id, order });

/** Give the character a motion it has not, at the end of its shelf's list. */
export function give(item: string, row: Row, step: Step) {
  const last = Math.max(0, ...motionsOf(item).flatMap((r) => (r.shelf === row.shelf ? [r.order] : [])));
  change([[keyOf(item, row.id), { ...asSaid(item, row), order: last + STEP }]], step);
}
/** Take a pose or a motion from the project off the character. What lies on its clip stays, for when it is given again. */
export const takeOff = (item: string, id: string, step: Step) => change([[keyOf(item, id), null]], step);

/** The character stands in this motion from now on, and in no other. */
export function standIn(item: string, row: Row, step: Step) {
  const others = saidOf(item).filter(({ id, p }) => p.as === "stand" && id !== row.id),
    { as: _, ...bare } = asSaid(item, row),
    mine: Given = row.id === usual("stand") ? bare : { ...bare, as: "stand" };
  change(
    [...others.map(({ id, p: { as: _, ...p } }) => [keyOf(item, id), worth(id, p)] as const), [keyOf(item, row.id), worth(row.id, mine)]],
    step,
  );
}

/** Whether the row can go one place up (-1) or down (1) in its shelf. */
export function canMove(item: string, id: string, by: -1 | 1) {
  const all = motionsOf(item),
    at = all.findIndex((r) => r.id === id);
  return at >= 0 && all[at + by]?.shelf === all[at].shelf;
}
/** One place up or down. Only this row is written, with a number between its neighbours; where there is none left, all of the
 *  shelf are numbered anew. */
export function move(item: string, id: string, by: -1 | 1, step: Step) {
  if (!canMove(item, id, by)) return false;
  const all = motionsOf(item),
    row = all.find((r) => r.id === id)!,
    list = all.filter((r) => r.shelf === row.shelf),
    at = list.indexOf(row),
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
