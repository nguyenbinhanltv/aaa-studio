// Round A4: the mock's data of steps 1-3 (apps/studio/avatar/mock.ts), following the kit's server
// (charakuru/server-early.mjs describeEarly and its routes) and the kinds' outputs, done-checks and undo
// (charakuru/scripts/requests/kinds, tests/fixtures/avatar-workflow.json):
//   - the source picture: PNG, JPEG or WebP by its bytes, at most 8192 px a side (invalid_image), at most 20 MiB (too_large), replacing the old one;
//   - the marks: checked by the engine's own cleanMarks (packages/avatar/steps/early-data.mjs);
//   - the marked pictures for the agent: one PNG per image key, an empty body removes it;
//   - the request inputs the server computes: images {features}, image-fix {marks, redo} numbered over all 8 images in
//     the order the marks were made, regenerate {part} (anything but body is head) with the user's words and picture;
//   - what the agent registers when it completes: 8 images and 3 views (images; the marks end), new versions of the
//     marked images (image-fix; their marks end), a head and a body mesh (models), one part again (regenerate);
//   - remake from step N undoes the kinds after N: images (images, views and marks go), models (the meshes go).
// The pictures and meshes are the samples of ./sample.ts, made when first needed.
import { AvatarError, type Early } from "../api";
import type { KindId, MeshSource, StepId } from "../steps";
import { cleanMarks } from "../../../../packages/avatar/steps/early-data.mjs";
import { IMAGE_KEYS, noMarks, type Marks } from "./marks";

type Pic = { url: string; width: number; height: number; id: string };
type Model = Awaited<ReturnType<typeof import("./sample").sampleModel>>;
export interface EarlyData {
  source: { url: string; width: number | null; height: number | null } | null;
  images: Record<string, Pic | null>;
  marks: Marks;
  /** The marked pictures the screen sent (work/marks/<key>.png in the kit). */
  overlays: Record<string, Blob>;
  threeViews: Record<string, { url: string }>;
  candidates: Partial<Record<"head" | "body", Model>> | null;
  meshSource: MeshSource;
  /** How many times images and meshes were made, for the next sample's version. */
  made: { images: number; head: number; body: number };
  /** Seeded characters fill their samples on first use, up to this step. */
  fill?: StepId;
}

const SOURCE_LIMIT = 20 * 1024 ** 2;
const fail = (code: string): never => {
  throw new AvatarError(code);
};
const sample = () => import("./sample");

export const emptyEarly = (fill?: StepId): EarlyData => ({ source: null, images: {}, marks: noMarks(), overlays: {}, threeViews: {}, candidates: null, meshSource: "tripo", made: { images: 0, head: 0, body: 0 }, fill });
export const copyEarly = (e: EarlyData): EarlyData => ({ ...e, images: { ...e.images }, marks: structuredClone(e.marks), overlays: { ...e.overlays }, threeViews: { ...e.threeViews }, candidates: e.candidates && { ...e.candidates }, made: { ...e.made } });

/** A seeded character's samples, made the first time they are read; a read meanwhile waits for them. */
const filling = new WeakMap<EarlyData, Promise<void>>();
export async function filled(e: EarlyData) {
  const to = e.fill;
  if (to) {
    delete e.fill;
    filling.set(e, fill(e, to));
  }
  await filling.get(e);
  return e;
}
async function fill(e: EarlyData, to: StepId) {
  const s = await sample();
  e.source = await s.sourcePicture();
  if (to !== "source") await produce(e, "images", {});
  if (to !== "source" && to !== "images") await produce(e, "models", {});
}

/** The step's data as GET …/early answers it (the parts of steps 1-3; proportions are round A5's). */
export function describe(id: string, updatedAt: string, features: string, e: EarlyData): Early {
  return {
    id,
    updatedAt,
    source: e.source && { ...e.source },
    features,
    meshSource: e.meshSource,
    images: Object.fromEntries(IMAGE_KEYS.map((k) => [k, e.images[k] ? { ...e.images[k]! } : null])),
    marks: structuredClone(e.marks),
    threeViews: structuredClone(e.threeViews),
    threeView: null,
    production: e.candidates ? { phase: "candidates", selected: {} } : null,
    candidates: e.candidates && { head: e.candidates.head ? { ...e.candidates.head } : null, body: e.candidates.body ? { ...e.candidates.body } : null },
    assembled: [],
    placements: { head: null, body: null, hair: null },
    proportion: null,
  };
}

const MIME: [string, (b: Uint8Array) => boolean][] = [
  ["image/png", (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/webp", (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP"],
];
/** PUT …/early/source: the picture's type is read from its bytes, its size from the picture itself. */
export async function putSource(e: EarlyData, file: Blob) {
  if (file.size > SOURCE_LIMIT) fail("too_large");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const mime = MIME.find(([, is]) => is(head))?.[0] ?? fail("invalid_image");
  let size: { width: number; height: number };
  try {
    const bmp = await createImageBitmap(file);
    size = { width: bmp.width, height: bmp.height };
    bmp.close();
  } catch {
    return fail("invalid_image");
  }
  if (Math.max(size.width, size.height) > 8192) fail("invalid_image");
  e.source = { url: URL.createObjectURL(new Blob([file], { type: mime })), ...size };
}

/** PATCH …/early {marks}: the engine's check, as the server runs it. */
export function patchMarks(e: EarlyData, marks: unknown) {
  try {
    e.marks = cleanMarks(marks) as Marks;
  } catch {
    fail("bad_request");
  }
}

/** PATCH …/early {meshSource}: only in Ảnh; another source starts without the old one's meshes. */
export function setMeshSource(e: EarlyData, next: MeshSource, step: StepId) {
  if (next === e.meshSource) return;
  if (step !== "images") fail("bad_stage");
  e.meshSource = next;
  e.candidates = null;
}
/** PUT …/early/model/<part>: the mock knows a binary FBX by its first bytes only. */
export async function putModel(e: EarlyData, part: "head" | "body", file: Blob, name: string | undefined, step: StepId) {
  if (e.meshSource !== "file" || (step !== "images" && step !== "candidates")) fail("bad_stage");
  if ((await file.slice(0, 18).text()) !== "Kaydara FBX Binary") fail("bad_model");
  const m = await (await sample()).sampleModel(part, ++e.made[part]);
  e.candidates = { ...e.candidates, [part]: { ...m, name: name || part + ".fbx", url: URL.createObjectURL(file), normalization: null, orientation: [0, 0, 0] } };
}
/** PATCH …/early {turn}: a quarter turn of the user's own file. */
export function turnModel(e: EarlyData, part: "head" | "body") {
  const m = e.candidates?.[part] ?? fail("not_found");
  if (e.meshSource !== "file") fail("bad_stage");
  const o = (m.orientation as number[] | null) ?? [0, 0, 0];
  e.candidates = { ...e.candidates, [part]: { ...m, orientation: [o[0], o[1], (o[2] + 90) % 360] } };
}

/** PUT …/early/overlay/<key>. */
export function putOverlay(e: EarlyData, key: string, png: Blob) {
  if (!(IMAGE_KEYS as readonly string[]).includes(key)) fail("bad_request");
  if (png.size) e.overlays[key] = png;
  else delete e.overlays[key];
}

/** The input the server makes for a request of this kind (the kit's kinds' `input`). */
export function serverInput(kind: KindId, e: EarlyData, features: string, body: Record<string, unknown>) {
  // The mesh source goes into the requests it changes, unless it is Tripo (the kit's own requests).
  const from = e.meshSource === "tripo" ? {} : { source: e.meshSource };
  if (kind === "images") return { features: features.slice(0, 2000) };
  if (kind === "image-fix") {
    const all = e.marks.items.map((m, i) => ({ n: i + 1, image: m.key, type: m.type, note: m.note }));
    return { marks: all.filter((m) => m.type !== "whole"), redo: all.filter((m) => m.type === "whole") };
  }
  // HU11: neither the words nor the picture stand in a request without them.
  const said = typeof body.note === "string" ? body.note.trim().slice(0, 4000) : "",
    picture = body.attach === true ? { attach: true } : {};
  if (kind === "regenerate") return { part: body.part === "body" ? "body" : "head", ...(said ? { note: said } : {}), ...picture, ...from };
  if (kind === "expressions-redo") return { note: said, ...picture };
  if (kind === "models") return from;
  if (kind === "materials") return { ...body, ...from };
  return body;
}

/** What the agent registers before it reports complete; `keep` names what comes back as it was. */
export async function produce(e: EarlyData, kind: KindId, input: Record<string, unknown>, keep: readonly string[] = []) {
  const s = await sample();
  if (kind === "images") {
    const got = await s.sampleImages(++e.made.images);
    e.images = { ...got.images };
    e.threeViews = { ...got.threeViews };
    // Registering a new image for a key ends its marks (the kit's dropMarks).
    e.marks = { seq: e.marks.seq, items: [] };
    e.overlays = {};
  } else if (kind === "image-fix") {
    const keys = new Set(e.marks.items.map((m) => m.key));
    const got = await s.sampleImages(++e.made.images);
    for (const k of keys) if (!keep.includes(k)) e.images[k] = got.images[k];
    e.marks = { seq: e.marks.seq, items: e.marks.items.filter((m) => !keys.has(m.key)) };
    for (const k of keys) delete e.overlays[k];
  } else if (kind === "models") {
    e.candidates = { head: await s.sampleModel("head", ++e.made.head), body: await s.sampleModel("body", ++e.made.body) };
  } else if (kind === "regenerate" && e.candidates) {
    const part = input.part === "body" ? "body" : "head";
    if (keep.includes(part)) return;
    e.candidates = { ...e.candidates, [part]: await s.sampleModel(part, ++e.made[part]) };
  }
}

/** The kind's done-check (not_ready when it fails). */
export function done(e: EarlyData, kind: KindId) {
  if (kind === "images") return IMAGE_KEYS.every((k) => e.images[k]);
  if (kind === "models") return !!e.candidates?.head && !!e.candidates.body;
  return true;
}

/** Remake from a step: the outputs of the kinds after it go. */
export function undoAfter(e: EarlyData, from: StepId) {
  if (from === "source") {
    e.images = {};
    e.threeViews = {};
    e.marks = noMarks();
    e.overlays = {};
  }
  if (from === "source" || from === "images") e.candidates = null;
}
