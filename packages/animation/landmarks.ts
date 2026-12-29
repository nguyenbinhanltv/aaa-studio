// OpenPose interchange. Store original pixel coordinates, never viewport pixels or image bytes.
// BODY_25 and COCO_18 share the first eight joints. Hand landmark 4 of each finger is a tip, not a VRM joint.
import type { Human, Side } from "./human";

export type Mark = [x: number, y: number, confidence: number];
export type Group = "body" | Side;
export type Size = { width: number; height: number };
export type Camera = { yaw: number; scale: number; cx: number; cy: number };
export interface Skeleton extends Size {
  body: Mark[];
  left: Mark[];
  right: Mark[];
  /** Optional distances along the camera's depth axis, in metres. */
  depths: Partial<Record<Human, number>>;
  camera: Camera;
}

const start: (Human | null)[] = ["head", "neck", "rightUpperArm", "rightLowerArm", "rightHand",
  "leftUpperArm", "leftLowerArm", "leftHand"];
const legs: Human[] = ["rightUpperLeg", "rightLowerLeg", "rightFoot", "leftUpperLeg", "leftLowerLeg", "leftFoot"];
const extra = [null, null, null, null];
const body18: (Human | null)[] = [...start, ...legs, ...extra];
const body25: (Human | null)[] = [...start, "hips", ...legs, ...extra, "leftToes", null, null, "rightToes", null, null];
const fingers = (side: Side): (Human | null)[] => [
  `${side}Hand`, `${side}ThumbMetacarpal`, `${side}ThumbProximal`, `${side}ThumbDistal`, null,
  ...(["Index", "Middle", "Ring", "Little"] as const).flatMap((finger) =>
    (["Proximal", "Intermediate", "Distal", null] as const).map((joint) => joint ? `${side}${finger}${joint}` as Human : null)),
];
const hand = { left: fingers("left"), right: fingers("right") };
export function bonesOf(s: Skeleton, group: Group) {
  return group === "body" ? s.body.length === 18 ? body18 : body25 : hand[group];
}
export function marksOf(s: Skeleton) {
  return (["body", "left", "right"] as const).flatMap((group) => s[group].flatMap((mark, i) => {
    const bone = bonesOf(s, group)[i];
    if (!bone || (group !== "body" && !i && s.body[group === "left" ? 7 : 4][2] > 0)) return [];
    return [{ bone, group, i, mark }];
  }));
}
export function blankSkeleton(width: number, height: number, metres: number, yaw = 0, count = 25): Skeleton {
  const marks = (n: number): Mark[] => Array.from({ length: n }, () => [0, 0, 0]);
  return { width, height, body: marks(count), left: [], right: [], depths: {},
    camera: { yaw, cx: width / 2, cy: height * 0.94, scale: height * 0.88 / metres } };
}
function need(value: unknown): asserts value {
  if (!value) throw Error("Invalid OpenPose skeleton");
}
export function readSkeletons(data: unknown, metres: number, size?: Size) {
  const d = data as Record<string, unknown>;
  const w = d.canvas_width ?? d.width ?? size?.width, h = d.canvas_height ?? d.height ?? size?.height;
  need(typeof w === "number" && typeof h === "number" && [w, h].every((v) => Number.isInteger(v) && v > 1 && v <= 32768));
  need(Array.isArray(d.people) && d.people.length && d.people.length <= 64);
  const people: Skeleton[] = [];
  for (const person of d.people) {
    const body = person.pose_keypoints_2d;
    need(Array.isArray(body) && [54, 75].includes(body.length) && body.every(Number.isFinite));
    const s = blankSkeleton(w, h, metres, 0, body.length / 3);
    const normalized = d.normalized === true || (d.normalized === undefined && body.every((x) => x >= 0 && x <= 1));
    function points(a: unknown, n: number) {
      const { width: w, height: h } = s;
      need(Array.isArray(a) && a.length === n * 3 && a.every(Number.isFinite));
      const out: Mark[] = [];
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i] * (normalized ? w : 1), y = a[i + 1] * (normalized ? h : 1), c = a[i + 2];
        need(c >= 0 && c <= 1 && (!c || (x >= 0 && x <= w && y >= 0 && y <= h)));
        out.push([x, y, c]);
      }
      return out;
    }
    s.body = points(body, body.length / 3);
    for (const side of ["left", "right"] as const) {
      const row = person[`hand_${side}_keypoints_2d`];
      if (row !== undefined) {
        need(Array.isArray(row) && row.length <= 63 && row.length % 3 === 0);
        s[side] = points(row, row.length / 3);
      }
    }
    need(s.body.some((p) => p[2] > 0));
    const c = person.studio_camera;
    if (c !== undefined) {
      const { yaw, scale, cx, cy } = c;
      need([yaw, scale, cx, cy].every(Number.isFinite) && scale >= 1 && scale <= 100000 && Math.abs(yaw) <= 360 && Math.abs(cx) <= w * 3 && Math.abs(cy) <= h * 3);
      s.camera = { yaw, scale, cx, cy };
    }
    for (const { bone } of marksOf(s)) {
      const z = person.studio_depths?.[bone];
      if (z !== undefined) {
        need(Number.isFinite(z) && Math.abs(z) <= 10);
        s.depths[bone] = z;
      }
    }
    people.push(s);
  }
  return people;
}

export const openPose = (s: Skeleton) => ({
  version: 1.3, normalized: false, canvas_width: s.width, canvas_height: s.height,
  people: [{ pose_keypoints_2d: s.body.flat(), hand_left_keypoints_2d: s.left.flat(), hand_right_keypoints_2d: s.right.flat(),
    studio_camera: { ...s.camera }, studio_depths: { ...s.depths } }],
});

// COCO-18 joint colours are file data. Lines use reduced intensity, so they do not move the centroid of a dot.
export const palette = Array.from({ length: 18 }, (_, i) => [0, 4, 2].map((offset) => {
  const phase = (i / 3 + offset) % 6;
  return Math.round(255 * Math.max(0, Math.min(1, Math.abs(phase - 3) - 1)));
}));
export const pairs = [[1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [1, 8], [8, 9], [9, 10],
  [1, 11], [11, 12], [12, 13], [1, 0], [0, 14], [14, 16], [0, 15], [15, 17]];
export const coco = (s: Skeleton) => s.body.length === 18 ? s.body : [...s.body.slice(0, 8), ...s.body.slice(9, 19)];

export function fromSkeletonPixels(pixels: Uint8ClampedArray, width: number, height: number, metres: number) {
  need(pixels.length === width * height * 4 && width * height <= 16_777_216);
  const s = blankSkeleton(width, height, metres, 0, 18);
  const sums = palette.map(() => ({ x: 0, y: 0, n: 0, xx: 0, yy: 0 }));
  let bright = 0, hit = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 230 || Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 247) continue;
    bright++;
    const j = palette.findIndex((c) => Math.abs(c[0] - pixels[i]) < 8 && Math.abs(c[1] - pixels[i + 1]) < 8 && Math.abs(c[2] - pixels[i + 2]) < 8);
    if (j < 0) continue;
    hit++;
    const a = sums[j], x = (i / 4) % width + 0.5, y = Math.floor(i / 4 / width) + 0.5;
    a.x += x; a.y += y; a.n++; a.xx += x * x; a.yy += y * y;
  }
  need(hit && hit / bright > 0.75);
  for (const [i, { x, y, n, xx, yy }] of sums.entries()) {
    if (n < 3) continue;
    const spread = (xx + yy) / n - (x * x + y * y) / (n * n);
    // Disjoint people, long lines and ambiguous palettes must use JSON.
    need(spread < Math.max(4, n * 0.45) && n < width * height / 100);
    s.body[i] = [x / n, y / n, 1];
  }
  need(s.body.filter((m) => m[2]).length >= 5 && s.body[1][2] && (s.body[8][2] || s.body[11][2]));
  return s;
}
