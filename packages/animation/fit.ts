// Confidence-weighted orthographic IK. Work in metres. Each update is a rigid rotation of a subtree,
// so the existing skeleton and all segment lengths survive a contradictory or incomplete photograph.
import * as T from "three";
import type { Body, Frame } from "./body";
import type { Human } from "./human";
import { marksOf, type Camera, type Skeleton } from "./landmarks";

function axes(c: Camera) {
  const a = c.yaw * Math.PI / 180;
  return [new T.Vector3(Math.cos(a), 0, -Math.sin(a)), new T.Vector3(0, 1, 0), new T.Vector3(Math.sin(a), 0, Math.cos(a))] as const;
}
export function projectJoint(v: T.Vector3, c: Camera) {
  const [right, up, depth] = axes(c);
  return { x: c.cx + c.scale * right.dot(v), y: c.cy - c.scale * up.dot(v), z: depth.dot(v) };
}

export function scoreFit(frame: Frame, views: Skeleton[]) {
  return views.map((s) => {
    const seen: { bone: Human; error: number }[] = [], skipped: Human[] = [];
    for (const { bone, mark: [x, y, c] } of marksOf(s)) {
      const p = frame.at.get(bone);
      if (!p || c < 0.1) { skipped.push(bone); continue; }
      const q = projectJoint(p, s.camera);
      seen.push({ bone, error: Math.hypot(q.x - x, q.y - y) });
    }
    const pixels = seen.length ? seen.reduce((sum, a) => sum + a.error, 0) / seen.length : null;
    return { seen, skipped, worst: seen.slice().sort((a, b) => b.error - a.error)[0], pixels,
      percent: pixels === null ? null : pixels * 100 / s.height };
  });
}

interface Constraint { bone: Human; axis: T.Vector3; target: number; weight: number }
function constraints(views: Skeleton[], f: Frame) {
  const rows: Constraint[] = [];
  for (const s of views) {
    const [right, up, forward] = axes(s.camera), { cx, cy, scale } = s.camera;
    for (const { bone, mark: [x, y, weight] } of marksOf(s)) {
      if (weight < 0.1 || !f.at.has(bone)) continue;
      rows.push({ bone, weight, axis: right, target: (x - cx) / scale }, { bone, weight, axis: up, target: (cy - y) / scale });
      const z = s.depths[bone];
      if (z !== undefined) rows.push({ bone, weight, axis: forward, target: z });
    }
  }
  return rows;
}

/** Three-variable damped least squares, for one pivot at a time. */
function step(rows: Constraint[], f: Frame, damping: number, pivot?: T.Vector3) {
  const m = new T.Matrix3().multiplyScalar(damping).elements;
  const d = new T.Vector3(), j = new T.Vector3();
  for (const { bone, weight, axis, target } of rows) {
    const point = f.at.get(bone)!;
    if (pivot) j.subVectors(point, pivot).cross(axis);
    else j.copy(axis);
    const { x, y, z } = j;
    d.addScaledVector(j, weight * (target - point.dot(axis)));
    m[0] += weight * x * x;
    m[1] += weight * x * y;
    m[2] += weight * x * z;
    m[4] += weight * y * y;
    m[5] += weight * y * z;
    m[8] += weight * z * z;
  }
  m[3] = m[1]; m[6] = m[2]; m[7] = m[5];
  return d.applyMatrix3(new T.Matrix3().fromArray(m).invert());
}

export function fitPose(body: Body, start: Frame, views: Skeleton[], bend = 1) {
  if (!views.length || views.length > 2 || views.some((s) => !Number.isFinite(s.camera.scale) || s.camera.scale < 1)) throw Error("Missing camera");
  const f: Frame = {
    at: new Map([...start.at].map(([b, v]) => [b, v.clone()])),
    turn: new Map([...start.turn].map(([b, q]) => [b, q.clone()])),
  };
  const rows = constraints(views, f);
  if (new Set(rows.map((r) => r.bone)).size < 3) throw Error("Need three visible landmarks");
  const descendants = new Map<Human, Human[]>();
  for (const b of f.at.keys()) {
    for (let a = body.up.get(b); a; a = body.up.get(a)) {
      if (!descendants.has(a)) descendants.set(a, []);
      descendants.get(a)!.push(b);
    }
  }
  const joints = [...descendants].flatMap(([bone, children]) => {
    const relevant = rows.filter((r) => children.includes(r.bone));
    if (!relevant.length) return [];
    const pivot = f.at.get(bone)!;
    const rotate = (axis: T.Vector3, angle: number) => {
      const q = new T.Quaternion().setFromAxisAngle(axis, angle);
      f.turn.get(bone)!.premultiply(q).normalize();
      for (const b of children) {
        f.turn.get(b)!.premultiply(q).normalize();
        f.at.get(b)!.sub(pivot).applyQuaternion(q).add(pivot);
      }
    };
    return [{ bone, pivot, relevant, rotate }];
  });
  const [right] = axes(views[0].camera);
  // A straight limb exactly parallel to the image has two possible bends with the same reprojection.
  // Start on the requested side. Depth marks and the second view can override the prior.
  for (const { bone, relevant, rotate } of joints) if (/Lower(Arm|Leg)/.test(bone) && relevant.length) {
    const arm = bone.endsWith("Arm");
    let axis = right;
    if (arm) {
      const v = f.at.get(bone)!.clone().sub(f.at.get(body.up.get(bone)!)!);
      axis = v.cross(axes(views[0].camera)[2]).normalize();
      if (!axis.lengthSq()) axis = right;
    }
    rotate(axis, (arm ? 1 : -1) * bend * 0.16);
  }
  let last = Infinity;
  for (let round = 0; round < 72; round++) {
    const d = step(rows, f, 0.02);
    d.clampLength(0, body.k * 0.25);
    for (const v of f.at.values()) v.add(d);
    for (const { pivot, relevant, rotate } of joints) {
      const delta = step(relevant, f, 0.0008 * body.k ** 2, pivot);
      const angle = delta.length();
      if (angle > 1e-7) rotate(delta.normalize(), Math.min(0.24, angle * 0.85));
    }
    const loss = rows.reduce((sum, r) => sum + r.weight * (r.target - r.axis.dot(f.at.get(r.bone)!)) ** 2, 0);
    if (!Number.isFinite(loss)) throw Error("Unsolvable landmarks");
    if (loss < 1e-9 || Math.abs(last - loss) < 1e-10) break;
    last = loss;
  }
  const ambiguous = views.length === 1 || Math.abs(Math.sin((views[1].camera.yaw - views[0].camera.yaw) * Math.PI / 180)) < 0.1;
  return { frame: f, scores: scoreFit(f, views), ambiguous };
}
