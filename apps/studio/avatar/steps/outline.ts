// A frozen copy of what was visible at inspection. No render targets, materials or stage cameras are changed.
import * as T from "three";
import { coverage, silhouette } from "../../../../packages/avatar/silhouette.mjs";
import type { Model } from "./reference";
import { outerBackground } from "./proportion-data";

export type Location = [x: number, y: number];
export type Dots = Partial<Record<"top" | "chin" | "feet" | "hip" | "shoulderA" | "shoulderB" | "hipA" | "hipB", Location>>;

export function ratios(dots: Dots, w: number, h: number, front: boolean) {
  const { top, feet, chin, hip } = dots;
  const height = feet && top && feet[1] - top[1];
  if (!top || !feet || !height || height < 0.05) return {};
  const width = (a?: Location, b?: Location) => front && a && b && Math.abs(a[0] - b[0]) > 0.001
    ? Math.abs(a[0] - b[0]) * w / (height * h) : undefined;
  return {
    heads: chin && chin[1] > top[1] + 0.01 && chin[1] < feet[1] ? height / (chin[1] - top[1]) : undefined,
    shoulders: width(dots.shoulderA, dots.shoulderB), hips: width(dots.hipA, dots.hipB),
    legs: hip && hip[1] > top[1] && hip[1] < feet[1] ? (feet[1] - hip[1]) / height : undefined,
  };
}

export const SIZE = 384;
export function captureShape(solid: NonNullable<ReturnType<Model["solid"]>>, turn: number) {
  const { root, head } = solid;
  root.updateWorldMatrix(true, true);
  const v = new T.Vector3(), box = new T.Box3(), up = new T.Vector3(0, 1, 0), origin = root.getWorldPosition(new T.Vector3());
  const points: Float32Array[] = [], lists: Uint32Array[] = [];
  const exclude = new Set<T.Object3D>();
  head?.traverse((n) => exclude.add(n));
  let total = 0;
  function visit(n: T.Object3D) {
    if (!n.visible || n.userData.aid) return;
    const mesh = n as T.SkinnedMesh;
    if (mesh.isMesh && !exclude.has(n)) {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
      const count = position.count, ix = mesh.geometry.index;
      total += count;
      if (total > 1_000_000 || (ix?.count ?? count) > 6_000_000) throw RangeError("Mesh exceeds review budget");
      const keep = new Uint8Array(count);
      const p = new Float32Array(count * 3), ids: number[] = [];
      for (let i = 0; i < count; i++) {
        let weight = 0;
        if (head && mesh.isSkinnedMesh) {
          for (let j = 0; j < 4; j++) if (exclude.has(mesh.skeleton.bones[skinIndex.getComponent(i, j)]))
            weight += skinWeight.getComponent(i, j);
        }
        if (weight > 0.5) continue;
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(origin).applyAxisAngle(up, -turn);
        if (!Number.isFinite(v.lengthSq())) continue;
        v.toArray(p, i * 3);
        keep[i] = 1;
      }
      for (let k = 0; k + 2 < (ix?.count ?? count); k += 3) {
        const a = ix ? ix.getX(k) : k, b = ix ? ix.getX(k + 1) : k + 1, c = ix ? ix.getX(k + 2) : k + 2;
        if (!keep[a] || !keep[b] || !keep[c]) continue;
        ids.push(a, b, c);
        for (const i of [a, b, c]) box.expandByPoint(v.fromArray(p, i * 3));
      }
      if (ids.length) { lists.push(new Uint32Array(ids)); points.push(p); }
    }
    n.children.forEach(visit);
  }
  visit(root);
  if (box.isEmpty()) return;
  const size = box.getSize(v);
  const span = Math.max(size.y, Math.hypot(size.x, size.z));
  if (!span || !size.y) return;
  const high = size.y, { x, y, z } = box.getCenter(new T.Vector3());
  const masks = new Map<string, Uint8Array>();
  return {
    high: high * 0.96 / span,
    at(view: string) {
      if (!masks.has(view)) {
        const angle = view === "left" ? -Math.PI / 2 : view === "back" ? Math.PI : view === "right" || view === "side" ? Math.PI / 2 : 0;
        masks.set(view, silhouette(points, lists, angle, { x, y, z, span }, SIZE));
      }
      return masks.get(view)!;
    },
  };
}

export function photograph(rgba: Uint8ClampedArray, w: number, h: number) {
  const bg = outerBackground(rgba, w, h), foreground = new Uint8Array(w * h);
  let top = h, bottom = 0, left = w, right = 0;
  for (let i = 0; i < foreground.length; i++) {
    if (bg ? bg[i] : rgba[i * 4 + 3] < 32) continue;
    const x = i % w, y = Math.floor(i / w);
    foreground[i] = 1;
    top = Math.min(top, y); bottom = y + 1;
    left = Math.min(left, x); right = Math.max(right, x + 1);
  }
  if (bottom <= top) return;
  return { foreground, top: top / h, bottom: bottom / h, centre: (left + right) / (2 * w), w, h };
}

export function overlap(image: NonNullable<ReturnType<typeof photograph>>, dots: Dots, shape: NonNullable<ReturnType<typeof captureShape>>, view: string) {
  const { w, h, centre, foreground } = image;
  const mask = shape.at(view), photo = new Uint8Array(mask.length);
  const top = dots.top?.[1] ?? image.top, bottom = dots.feet?.[1] ?? image.bottom;
  if (bottom <= top + 0.01) return;
  const ratio = (bottom - top) * h / (shape.high * SIZE);
  const mid = dots.top && dots.feet ? (dots.top[0] + dots.feet[0]) / 2 : centre;
  for (let y = 0; y < SIZE; y++) {
    const iy = Math.floor((y + 0.5 - SIZE / 2) * ratio + (top + bottom) * h / 2);
    if (iy < 0 || iy >= h) continue;
    for (let x = 0; x < SIZE; x++) {
      const ix = Math.floor((x + 0.5 - SIZE / 2) * ratio + mid * w);
      if (ix >= 0 && ix < w) photo[y * SIZE + x] = foreground[iy * w + ix];
    }
  }
  const result = coverage(photo, mask);
  if (!result.both && (!result.extra || !result.missing)) return;
  return { ...result, mask, photo };
}
