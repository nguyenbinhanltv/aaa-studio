// Xưởng nhân vật, step 4 Tỉ lệ (round A5, docs/planning/charakuru.md section 4): the step's logic without the page,
// ported from the Charakuru kit 2.0.0 so the values the Studio saves are the kit's on the same data. What comes from where:
//   charakuru/public/app/steps/early-data.mjs   fromPlacements, toPlacements, clampPart, cleanPlacement,
//                                               defaultThreeView, cleanThreeView, threeViewOf; the server's check of a
//                                               proportion patch (charakuru/server-early.mjs)
//   charakuru/public/app/steps/early-3d.mjs     measureRest, dims, placeGuides, the number boxes (input), Về mặc định
//                                               (eReset), the three-view edits (tvSet, eTvReset), the guide's base,
//                                               the ruler's marks and the front and side frames' cameras
//   charakuru/public/app/three/part-gizmo.mjs   the gizmo's drags: an arrow, the ring, the ball
//   charakuru/public/app/three/stage.mjs        toScreen, worldPerPixel
//   charakuru/public/models.mjs                 applyPlacement (Blender metres and XYZ degrees onto a three.js group)
//   charakuru/public/image-background.mjs       characterRows (the rows a three-view picture's character takes)
// Only `three` is imported, so Node runs this file as it is: tests/avatar-proportion.mjs runs the kit's code and this
// one on the same sample and compares the numbers. No DOM here.
import { SaidError, t } from "../../lang";
import * as T from "three";

export type Part = "head" | "body";
export type Vec = { x: number; y: number; z: number };
export type Triple = [number, number, number];
export interface Placement {
  position: Triple;
  rotation: Triple;
  scale: number;
}
export type Placements = { head?: Placement | null; body?: Placement | null; hair?: Placement | null };
/** The screen's balance values (the kit's mock): the body from its feet, the head on its seat before the body's scale. */
export interface Proportion {
  bodyScale: number;
  bodyOff: Vec;
  headScale: number;
  headOff: Vec;
}
/** How the three-view pictures sit behind the model (project.json app.threeView). */
export interface ThreeView {
  visible: boolean;
  /** 0..100 */
  opacity: number;
  /** 0.5..2 */
  scale: number;
  /** Metres, -1..1. */
  y: number;
  x: { front: number; side: number };
  /** The model height the pictures were first fitted to. */
  base: number | null;
}
export interface Dims {
  /** Height from the feet, head height, shoulder width, inseam (metres). */
  h: number;
  head: number;
  sh: number;
  leg: number;
}
export interface Rest {
  sh: number;
  leg: number;
  lo: number;
}

/* ---------- early-data.mjs ---------- */
export const HEAD_SEAT = 1.6,
  BODY_HALF = 0.725,
  MIN_SCALE = 0.01;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ident = (): Placement => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 });

export function fromPlacements(placements: Placements = {}): Proportion {
  const b = placements.body || { ...ident(), position: [0, 0, BODY_HALF] as Triple },
    h = placements.head || { ...ident(), position: [0, 0, HEAD_SEAT] as Triple };
  const bs = b.scale || 1,
    z = (n: number) => Math.round(n * 1e9) / 1e9 || 0,
    bodyOff = { x: z(b.position[0]), y: z(b.position[2] - BODY_HALF * bs), z: z(-b.position[1]) };
  const headOff = { x: z((h.position[0] - bodyOff.x) / bs), y: z((h.position[2] - bodyOff.y) / bs - HEAD_SEAT), z: z((-h.position[1] - bodyOff.z) / bs) };
  return { bodyScale: bs, bodyOff, headScale: (h.scale || 1) / bs, headOff };
}
/** Rotations already in the project are kept (the screen does not rotate parts); the hair goes with the head. */
export function toPlacements(v: Proportion, placements: Placements = {}): { body: Placement; head: Placement; hair: Placement } {
  const bs = v.bodyScale,
    bo = v.bodyOff,
    ho = v.headOff,
    rot = (k: "head" | "body") => (placements[k]?.rotation || [0, 0, 0]).slice() as Triple;
  const r = (n: number) => Math.round(n * 1e6) / 1e6;
  const body = { position: [bo.x, -bo.z, bo.y + BODY_HALF * bs].map(r) as Triple, rotation: rot("body"), scale: r(bs) };
  const head = { position: [bo.x + bs * ho.x, -(bo.z + bs * ho.z), bo.y + bs * (HEAD_SEAT + ho.y)].map(r) as Triple, rotation: rot("head"), scale: r(bs * v.headScale) };
  return { body, head, hair: structuredClone(head) };
}
export function cleanPlacement(place: Placement | null | undefined): Placement {
  const vec = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => finite(n) && Math.abs(n) <= 100);
  if (!place || !vec(place.position) || !vec(place.rotation) || !finite(place.scale) || place.scale <= 0 || place.scale > 100) throw new SaidError(t("The proportion value is not valid."));
  return { position: place.position.slice() as Triple, rotation: place.rotation.slice() as Triple, scale: place.scale };
}
const validPlacement = (t: Placement) => {
  try {
    cleanPlacement(t);
    return true;
  } catch {
    return false;
  }
};
/** A part's new values, or null when they cannot be stored (not a number, or outside what cleanPlacement accepts). */
export function clampPart(part: Part, { scale, off }: { scale: number; off: Vec }, current: Proportion | null): { scale: number; off: Vec } | null {
  if (![scale, off?.x, off?.y, off?.z].every(finite)) return null;
  const v = { ...current, [part === "head" ? "headScale" : "bodyScale"]: Math.max(MIN_SCALE, scale), [part === "head" ? "headOff" : "bodyOff"]: { x: off.x, y: off.y, z: off.z } } as Proportion;
  if (current) {
    const pl = toPlacements(v);
    if (!(["head", "body"] as const).every((k) => validPlacement(pl[k]))) return null;
  }
  return { scale: part === "head" ? v.headScale : v.bodyScale, off: part === "head" ? v.headOff : v.bodyOff };
}
/** The server's check of a proportion it is sent (charakuru/server-early.mjs PATCH). */
export function proportionOk(v: unknown): v is Proportion {
  const p = v as Proportion,
    vec = (o: Vec) => !!o && (["x", "y", "z"] as const).every((k) => finite(o[k]) && Math.abs(o[k]) <= 10);
  return !!p && finite(p.headScale) && finite(p.bodyScale) && p.headScale > 0 && p.bodyScale > 0 && p.headScale <= 10 && p.bodyScale <= 10 && vec(p.headOff) && vec(p.bodyOff);
}
export const defaultThreeView = (): ThreeView => ({ visible: true, opacity: 40, scale: 1, y: 0, x: { front: 0, side: 0 }, base: null });
export function cleanThreeView(v: Partial<ThreeView> | null | undefined, old: ThreeView = defaultThreeView()): ThreeView {
  if (!v || typeof v !== "object") throw new SaidError(t("The three-view value is not valid."));
  const n = (x: unknown, lo: number, hi: number, d: number) => (finite(x) ? Math.max(lo, Math.min(hi, x)) : d);
  return {
    visible: typeof v.visible === "boolean" ? v.visible : old.visible,
    opacity: n(v.opacity, 0, 100, old.opacity),
    scale: n(v.scale, 0.5, 2, old.scale),
    y: n(v.y, -1, 1, old.y),
    x: { front: n(v.x?.front, -1, 1, old.x?.front ?? 0), side: n(v.x?.side, -1, 1, old.x?.side ?? 0) },
    base: finite(v.base) && v.base > 0 && v.base < 20 ? v.base : (old.base ?? null),
  };
}
/** The stored three-view settings over the defaults (threeViewOf, and the screen's TV()). */
export const threeViewOf = (stored: Partial<ThreeView> | null | undefined): ThreeView => ({ ...defaultThreeView(), ...(stored || {}) });

/* ---------- models.mjs: Blender placements on three.js groups ---------- */
export const b2t = (p: Triple) => new T.Vector3(p[0], p[2], -p[1]);
const axis = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
export function applyPlacement(group: T.Object3D, t: Placement = ident()) {
  group.position.copy(b2t(t.position));
  group.scale.setScalar(t.scale);
  // Blender XYZ Euler rotates X, then Y, then Z (three.js intrinsic ZYX).
  const q = new T.Quaternion().setFromEuler(new T.Euler(...(t.rotation.map((n) => (n * Math.PI) / 180) as Triple), "ZYX"));
  group.quaternion.copy(axis).multiply(q).multiply(axis.clone().invert());
  group.updateMatrixWorld(true);
}
/** The roles of the assembled parts and the placement each one takes. */
export const ROLE_PART: Record<string, "head" | "body" | "hair"> = { body: "body", head_neutral: "head", hair: "hair" };
/** The assembled parts placed by the balance values (early-3d.mjs place). */
export function placeParts(groups: Record<string, T.Object3D>, root: T.Object3D, p: Proportion, placements: Placements) {
  const pl = toPlacements(p, placements || {});
  for (const [role, g] of Object.entries(groups)) applyPlacement(g, pl[ROLE_PART[role]] || pl.head);
  root.updateMatrixWorld(true);
}

/* ---------- early-3d.mjs: what the step measures ---------- */
/** The whole model's box, as three.js reads it from the placed parts (visible or not). */
export function fitBox(root: T.Object3D) {
  const v = root.visible;
  root.visible = true;
  const b = new T.Box3().setFromObject(root);
  root.visible = v;
  return b;
}
export function headBox(groups: Record<string, T.Object3D>) {
  const b = new T.Box3();
  for (const g of ["head_neutral", "hair"].map((r) => groups[r]).filter(Boolean)) b.expandByObject(g);
  return b;
}
/** The body's points in its own (unplaced) space, x and y of each (the kit samples at most 40 000 a mesh). */
export function bodyPoints(g: T.Object3D) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(),
    pts: number[] = [],
    v = new T.Vector3();
  g.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position,
      step = Math.max(1, Math.floor(pos.count / 40000)),
      mw = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      pts.push(v.x, v.y);
    }
  });
  return pts;
}
/** Shoulder width and inseam of the body, from its points (measureRest), at the body scale it was read with. */
export function measureRest(pts: ArrayLike<number>, bodyScale: number): Rest | null {
  const scale = 1 / (bodyScale || 1);
  if (!pts.length) return null;
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 1; i < pts.length; i += 2) {
    lo = Math.min(lo, pts[i]);
    hi = Math.max(hi, pts[i]);
  }
  const h = hi - lo,
    N = 100,
    minX = new Array<number>(N).fill(Infinity),
    maxX = new Array<number>(N).fill(-Infinity),
    mid = new Array<number>(N).fill(0);
  for (let i = 0; i < pts.length; i += 2) {
    const s = Math.min(N - 1, Math.floor(((pts[i + 1] - lo) / h) * N));
    minX[s] = Math.min(minX[s], pts[i]);
    maxX[s] = Math.max(maxX[s], pts[i]);
    if (Math.abs(pts[i]) < h * 0.012) mid[s]++;
  }
  const w = (s: number) => (maxX[s] > minX[s] ? maxX[s] - minX[s] : 0);
  // The crotch: going up from the feet, the first slice with geometry at the middle (or the hem of a skirt).
  let leg = 0;
  for (let s = 3; s < 60; s++)
    if (mid[s] > 0) {
      leg = (s / N) * h;
      break;
    }
  // The shoulders: just under the arms of the T-pose (the lowest wide slice in the upper body).
  let wide = 0;
  for (let s = 50; s < N; s++) wide = Math.max(wide, w(s));
  let arms = -1;
  for (let s = 50; s < N; s++)
    if (w(s) > wide * 0.6) {
      arms = s;
      break;
    }
  const sh = arms > 3 ? w(arms - 3) : wide * 0.25;
  return { sh: sh * (1 / scale) * scale, leg, lo };
}
type BoxLike = { min: Vec; max: Vec; isEmpty(): boolean };
/** Height from the feet, head height, shoulder width and inseam (dims). */
export function dimsOf(p: Proportion | null, box: BoxLike | null, head: BoxLike, rest: Rest | null): Dims | null {
  if (!p || !box || box.isEmpty()) return null;
  return { h: box.max.y - p.bodyOff.y, head: head.isEmpty() ? 0 : head.max.y - head.min.y, sh: (rest?.sh || 0) * p.bodyScale, leg: (rest?.leg || 0) * p.bodyScale };
}
/** The guides' base: the model height when they were first fitted, as the kit stores it. */
export const baseOf = (d: Dims) => Math.round(d.h * 1e4) / 1e4;

/* ---------- the number boxes and Về mặc định ---------- */
export type NumKey = "h" | "s" | "x" | "y" | "z";
/** The value a number box shows (syncNums): height and offsets in cm with one decimal, size in whole %. */
export function shown(p: Proportion, part: Part, key: NumKey, d: Dims | null): string {
  const body = part === "body",
    sc = body ? p.bodyScale : p.headScale,
    off = body ? p.bodyOff : p.headOff;
  return key === "s" ? String(Math.round(sc * 100)) : key === "h" ? (d ? (d.h * 100).toFixed(1) : "") : (off[key] * 100).toFixed(1);
}
/** A number typed in a box (input): which part it sets and the values it asks for; null when it changes nothing. The
 *  height scales the whole body so that it reaches the value. */
export function numberEdit(p: Proportion, part: Part, key: NumKey, value: number, d: Dims | null): { part: Part; scale: number; off: Vec } | null {
  if (!Number.isFinite(value)) return null;
  const body = part === "body";
  if (key === "h") return d && d.h > 0 ? { part: "body", scale: (p.bodyScale * (value / 100)) / d.h, off: p.bodyOff } : null;
  if (key === "s") return { part, scale: value / 100, off: body ? p.bodyOff : p.headOff };
  return { part, scale: body ? p.bodyScale : p.headScale, off: { ...(body ? p.bodyOff : p.headOff), [key]: value / 100 } };
}
/** setPart: the part's new values put in place, or the same object when they cannot be stored. */
export function withPart(p: Proportion, part: Part, v: { scale: number; off: Vec }): Proportion {
  const c = clampPart(part, v, p);
  if (!c) return p;
  return part === "head" ? { ...p, headScale: c.scale, headOff: c.off } : { ...p, bodyScale: c.scale, bodyOff: c.off };
}
/** Về mặc định (eReset): the part back to size 1 on its seat. */
export const resetPart = (p: Proportion, part: Part): Proportion =>
  part === "body" ? { ...p, bodyScale: 1, bodyOff: { x: 0, y: 0, z: 0 } } : { ...p, headScale: 1, headOff: { x: 0, y: 0, z: 0 } };

/* ---------- the three-view pictures ---------- */
export type GuideView = "front" | "side";
export type GuideKey = "scale" | "y" | "x" | "opacity";
/** A three-view slider moved (tvSet from input): scale in %, y and x in cm (x for the view being fitted), opacity in %. */
export function guideEdit(tv: ThreeView, key: GuideKey, value: number, view: GuideView): ThreeView {
  if (key === "scale") return { ...tv, scale: value / 100 };
  if (key === "opacity") return { ...tv, opacity: value };
  if (key === "y") return { ...tv, y: value / 100 };
  return { ...tv, x: { ...tv.x, [view]: value / 100 } };
}
/** Về mặc định of the fitting (eTvReset): size, height and both sideways offsets back, the base kept. */
export const guideReset = (tv: ThreeView): ThreeView => ({ ...tv, scale: 1, y: 0, x: { front: 0, side: 0 }, base: tv.base });
/** One picture's character rows (fractions of its height) and its aspect. */
export interface Picture {
  frame: { top: number; bottom: number };
  aspect: number;
}
export interface GuidePose {
  /** The picture shown: the side the camera looks at (side falls back to front; back has none of its own). */
  picture: "front" | "side" | "back";
  position: Vec;
  rotationY: number;
  scale: { x: number; y: number };
  opacity: number;
}
/** placeGuides: the picture of the side a camera looks at, always beyond the model, fitted to the base height. */
export function guidePose(dir: Vec, tv: ThreeView, box: BoxLike, foot: number, pictures: Partial<Record<"front" | "side" | "back", Picture>>): GuidePose | null {
  if (!tv.visible || box.isEmpty()) return null;
  const gap = Math.max(0.05, (box.max.y - box.min.y) * 0.05);
  let view: "front" | "side" | "back", pos: Vec, rot: number, mirror = false;
  if (Math.abs(dir.z) >= Math.abs(dir.x)) {
    if (dir.z < 0) [view, pos, rot] = ["front", { x: tv.x.front, y: 0, z: box.min.z - gap }, 0];
    else [view, pos, rot] = ["back", { x: tv.x.front, y: 0, z: box.max.z + gap }, Math.PI];
  } else if (dir.x > 0) [view, pos, rot] = ["side", { x: box.max.x + gap, y: 0, z: tv.x.side }, -Math.PI / 2];
  else [view, pos, rot, mirror] = ["side", { x: box.min.x - gap, y: 0, z: tv.x.side }, Math.PI / 2, true];
  const key = pictures[view] ? view : view === "back" ? null : "front";
  const e = key ? pictures[key] : null;
  if (!key || !e) return null;
  const base = tv.base || box.max.y - (foot || 0),
    f = e.frame,
    PH = (base * tv.scale) / Math.max(0.05, f.bottom - f.top),
    PW = PH * e.aspect;
  const yb = (foot || 0) + tv.y - PH * (1 - f.bottom);
  return { picture: key, position: { x: pos.x, y: yb + PH / 2, z: pos.z }, rotationY: rot, scale: { x: mirror ? -PW : PW, y: PH }, opacity: tv.opacity / 100 };
}

/* ---------- image-background.mjs: the character in a picture ---------- */
const OPAQUE = 250,
  TOLERANCE = 24,
  CORNER = 4;
function hasTransparency(data: ArrayLike<number>) {
  for (let i = 3; i < data.length; i += 4) if (data[i] < OPAQUE) return true;
  return false;
}
function cornerColor(data: ArrayLike<number>, width: number, height: number) {
  const n = Math.max(1, Math.min(CORNER, width, height)),
    means: number[][] = [];
  for (const [x0, y0] of [
    [0, 0],
    [width - n, 0],
    [0, height - n],
    [width - n, height - n],
  ]) {
    const sum = [0, 0, 0];
    for (let y = y0; y < y0 + n; y++)
      for (let x = x0; x < x0 + n; x++) {
        const i = (y * width + x) * 4;
        sum[0] += data[i];
        sum[1] += data[i + 1];
        sum[2] += data[i + 2];
      }
    means.push(sum.map((v) => v / (n * n)));
  }
  return [0, 1, 2].map((c) => {
    const v = means.map((m) => m[c]).sort((a, b) => a - b);
    return (v[1] + v[2]) / 2;
  });
}
export function outerBackground(data: ArrayLike<number>, width: number, height: number) {
  if (hasTransparency(data)) return null;
  const [r, g, b] = cornerColor(data, width, height),
    mask = new Uint8Array(width * height),
    stack: number[] = [];
  const near = (p: number) => {
    const i = p * 4;
    return Math.abs(data[i] - r) <= TOLERANCE && Math.abs(data[i + 1] - g) <= TOLERANCE && Math.abs(data[i + 2] - b) <= TOLERANCE;
  };
  const seed = (p: number) => {
    if (!mask[p] && near(p)) {
      mask[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (stack.length) {
    const p = stack.pop()!,
      x = p % width;
    if (x > 0) seed(p - 1);
    if (x < width - 1) seed(p + 1);
    if (p >= width) seed(p - width);
    if (p < width * (height - 1)) seed(p + width);
  }
  return mask;
}
/** Rows and columns that hold the character: alpha 32 or more, or anything that is not the outer background. */
export function characterBox(data: ArrayLike<number>, width: number, height: number) {
  const mask = outerBackground(data, width, height);
  let top = height,
    bottom = 0,
    left = width,
    right = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (mask ? mask[p] : data[p * 4 + 3] < 32) continue;
      top = Math.min(top, y);
      bottom = y + 1;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
    }
  return top < bottom ? { top, bottom, left, right } : null;
}
/** The kit's function of that name: the rows alone. */
export function characterRows(data: ArrayLike<number>, width: number, height: number) {
  const box = characterBox(data, width, height);
  return box && { top: box.top, bottom: box.bottom };
}

/* ---------- the ruler and the front and side frames ---------- */
/** The ruler's marks: every 10 cm over 1.2 m (else 5 cm), a long mark with its number every fifth. */
export function rulerMarks(height: number) {
  const step = height > 1.2 ? 0.1 : 0.05,
    marks: { v: number; major: boolean; label: string | null }[] = [];
  for (let i = 0; i * step <= height + 1e-6; i++) {
    const v = i * step,
      major = i % 5 === 0;
    marks.push({ v, major, label: major ? (v * 100).toFixed(0) : null });
  }
  return { step, marks };
}
/** The front ruler on the character's right-hand side of the front view, the side one in front of it (placeRulers). */
export function rulerSpots(box: BoxLike, foot: number) {
  const gap = Math.max(0.06, (box.max.y - foot) * 0.06);
  return {
    front: { x: box.min.x - gap, y: foot, z: (box.min.z + box.max.z) / 2, rotationY: 0 },
    side: { x: (box.min.x + box.max.x) / 2, y: foot, z: box.max.z + gap, rotationY: -Math.PI / 2 },
  };
}
/** An orthographic frame from the front or the character's right, framing it from its feet (makeViews flat). */
export function flatCamera(cam: T.OrthographicCamera, side: boolean, d: Dims | null, aspect: number, foot: number) {
  const h = Math.max(0.3, d?.h || 1.6),
    vh = h * 1.12,
    y = foot + h * 0.5;
  Object.assign(cam, { left: (-vh * aspect) / 2, right: (vh * aspect) / 2, top: vh / 2, bottom: -vh / 2 });
  if (side) cam.position.set(-10, y, 0);
  else cam.position.set(0, y, 10);
  cam.lookAt(0, y, 0);
  cam.updateProjectionMatrix();
  return cam;
}

/* ---------- the gizmo (part-gizmo.mjs) and the stage's projection (stage.mjs) ---------- */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const toScreen = (v: T.Vector3, camera: T.Camera, r: Rect) => {
  const p = v.clone().project(camera);
  return { x: r.x + ((p.x + 1) / 2) * r.w, y: r.y + ((1 - p.y) / 2) * r.h };
};
/** World size of one screen pixel at a point, for handles that keep their size on screen. */
export function worldPerPixel(at: T.Vector3, c: T.Camera, r: Rect) {
  const o = c as T.OrthographicCamera;
  if (o.isOrthographicCamera) return (o.top - o.bottom) / o.zoom / r.h;
  const p = c as T.PerspectiveCamera;
  // A view offset (../stage.ts, beside the panels) shows more or less of the lens's height.
  const share = p.view?.enabled ? p.view.height / p.view.fullHeight : 1;
  return (2 * p.position.distanceTo(at) * Math.tan(T.MathUtils.degToRad(p.fov / 2)) * share) / p.zoom / r.h;
}
export const ndc = (x: number, y: number, r: Rect) => new T.Vector2(((x - r.x) / r.w) * 2 - 1, -((y - r.y) / r.h) * 2 + 1);
/** The handles: X, Y, Z arrows in the Blender colours (Blender's Y is three.js -z, its Z three.js y), the ring, the ball. */
export type HandleKey = "x" | "y" | "z" | "s" | "free";
export const AXES: readonly [HandleKey, string, T.Vector3, `--${string}`][] = [
  ["x", t("Left and right"), new T.Vector3(1, 0, 0), "--st-ink-axis-x"],
  ["y", t("Forward and back"), new T.Vector3(0, 0, -1), "--st-ink-axis-y"],
  ["z", t("Up and down"), new T.Vector3(0, 1, 0), "--st-ink-axis-z"],
];
export interface Drag {
  key: HandleKey;
  dir: T.Vector3 | null;
  x: number;
  y: number;
  scale: number;
  off: T.Vector3;
  ax?: { x: number; y: number };
  c?: { x: number; y: number };
  r0?: number;
  plane?: T.Plane;
  p0?: T.Vector3 | null;
}
const planeHit = (x: number, y: number, plane: T.Plane, camera: T.Camera, r: Rect, ray = new T.Raycaster()) => {
  ray.setFromCamera(ndc(x, y, r), camera);
  return ray.ray.intersectPlane(plane, new T.Vector3());
};
/** A press on a handle (start): what the drag needs. `o` is the gizmo's place (the part's anchor), in world space. */
export function dragStart(key: HandleKey, dir: T.Vector3 | null, x: number, y: number, o: T.Vector3, now: { scale: number; off: Vec }, camera: T.Camera, r: Rect): Drag {
  const d: Drag = { key, dir, x, y, scale: now.scale, off: new T.Vector3(now.off.x, now.off.y, now.off.z) };
  if (dir) {
    const s0 = toScreen(o, camera, r),
      s1 = toScreen(o.clone().addScaledVector(dir, 0.1), camera, r);
    d.ax = { x: (s1.x - s0.x) / 0.1, y: (s1.y - s0.y) / 0.1 };
  }
  if (key === "s") {
    d.c = toScreen(o, camera, r);
    d.r0 = Math.max(10, Math.hypot(x - d.c.x, y - d.c.y));
  }
  if (key === "free") {
    d.plane = new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()), o);
    d.p0 = planeHit(x, y, d.plane, camera, r);
  }
  return d;
}
/** The pointer moved (move): the part's new size and offset. */
export function dragMove(d: Drag, x: number, y: number, camera: T.Camera, r: Rect): { scale: number; off: Vec } {
  let scale = d.scale;
  const off = d.off.clone();
  if (d.ax && d.dir) {
    const len2 = d.ax.x ** 2 + d.ax.y ** 2;
    if (len2 > 1e-6) off.addScaledVector(d.dir, ((x - d.x) * d.ax.x + (y - d.y) * d.ax.y) / len2);
  }
  if (d.key === "s" && d.c && d.r0) scale = Math.max(0.01, (d.scale * Math.hypot(x - d.c.x, y - d.c.y)) / d.r0);
  if (d.key === "free" && d.plane) {
    const p = planeHit(x, y, d.plane, camera, r);
    if (p && d.p0) off.add(p.sub(d.p0));
  }
  return { scale, off: { x: off.x, y: off.y, z: off.z } };
}
