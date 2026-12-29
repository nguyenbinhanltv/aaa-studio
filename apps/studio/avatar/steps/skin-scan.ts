// Review the loaded skin, after any repairs by the loader. This is a camera-specific hint, never an approval gate.
// The depth buffer contains opaque geometry at the centre of each pixel. Hair cards and cloth can hide the skin.
import * as T from "three";

export type Concern = "empty" | "sum" | "joint" | "bind" | "across" | "area" | "volume";
type Finding = { part: string; joint: string; reason: Concern; total: number; visible: number; first: number };
export type SkinReport = { vertices: number; meshes: number; issues: Finding[]; limited: boolean; viewProjection?: number[] };
const RES = 320;
const budget = 600_000;
const finite = (m?: T.Matrix4) => !!m && m.elements.every(Number.isFinite) && Math.abs(m.determinant()) > 1e-10;

function depthTriangle(z: Float32Array, a: T.Vector3, b: T.Vector3, c: T.Vector3) {
  if (Math.min(a.z, b.z, c.z) < -1 || Math.max(a.z, b.z, c.z) > 1) return;
  const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-9) return;
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(RES - 1, Math.floor(Math.max(a.x, b.x, c.x)));
  const low = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const high = Math.min(RES - 1, Math.floor(Math.max(a.y, b.y, c.y)));
  for (let y = low; y <= high; y++) for (let x = left; x <= right; x++) {
    const dx = x + 0.5 - a.x, dy = y + 0.5 - a.y;
    const v = (ux * dy - uy * dx) / det, u = (dx * vy - dy * vx) / det;
    if (v >= 0 && u >= 0 && u + v <= 1) {
      const index = y * RES + x;
      z[index] = Math.min(z[index], a.z + u * (b.z - a.z) + v * (c.z - a.z));
    }
  }
}

const left = /^(left|l[_-])|[._-]l$/i, right = /^(right|r[_-])|[._-]r$/i;
export function scanSkin(root: T.Object3D, camera: T.Camera, names = new Map<T.Object3D, string>()) {
  root.updateWorldMatrix(true, true);
  camera.updateWorldMatrix(true, false);
  const depth = new Float32Array(RES * RES).fill(Infinity);
  const notes: SkinReport = { vertices: 0, meshes: 0, issues: [], limited: false };
  const hits: { world: Float32Array; flags: Map<number, Finding[]> }[] = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), v = new T.Vector3();
  const projection = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  notes.viewProjection = projection.toArray();
  const project = (p: T.Vector3) => {
    p.applyMatrix4(projection);
    p.x = (p.x + 1) * RES / 2;
    p.y = (p.y + 1) * RES / 2;
    return p;
  };
  const area = () => b.sub(a).cross(c.sub(a)).length();
  let stride = 0, triangles = 0;
  root.traverseVisible((object) => {
    const mesh = object as T.SkinnedMesh;
    if (!mesh.isMesh || mesh.userData.aid || !mesh.layers.test(camera.layers)) return;
    const material = mesh.material;
    if (Array.isArray(material) ? !material.some((m) => m?.visible) : !material.visible) return;
    for (let parent = mesh.parent; parent; parent = parent.parent) if (parent.userData.aid) return;
    const { position, skinWeight: w, skinIndex: ids } = mesh.geometry.attributes;
    const ix = mesh.geometry.index;
    if (!position) return;
    const n = position.count, size = ix?.count ?? n;
    stride += n;
    triangles += size / 3;
    if (stride > budget || triangles > 1_200_000) { notes.limited = true; return; }
    const skin = !!mesh.isSkinnedMesh;
    const part = mesh.name || mesh.parent?.name || "#" + (notes.meshes + 1);
    const joint = new Int32Array(n).fill(-1);
    const bones = mesh.skeleton?.bones ?? [];
    const labels = bones.map((node, i) => names.get(node) || node?.name || "#" + i);
    const flags = new Map<number, Finding[]>(), groups = new Map<string, Finding>();
    function flag(i: number, reason: Concern) {
      const name = labels[joint[i]] ?? (joint[i] >= 0 ? "#" + joint[i] : "—");
      const key = reason + "/" + name;
      let row = groups.get(key);
      if (!row) {
        row = { part, joint: name, reason, total: 0, visible: 0, first: i };
        groups.set(key, row);
        notes.issues.push(row);
      }
      const list = flags.get(i) ?? [];
      if (!list.includes(row)) { list.push(row); row.total++; }
      flags.set(i, list);
    }
    if (skin) { notes.meshes++; notes.vertices += n; }
    const world = new Float32Array(n * 3), ok = new Uint8Array(n);
    const badBind = skin && (!finite(mesh.bindMatrix) || !finite(mesh.bindMatrixInverse));
    const matrices = bones.map((node, i) => {
      const inverse = mesh.skeleton.boneInverses[i];
      if (!node || !finite(inverse) || badBind) return;
      return new T.Matrix4().multiplyMatrices(mesh.bindMatrixInverse, node.matrixWorld).multiply(inverse).multiply(mesh.bindMatrix);
    });
    const blend = new T.Matrix4();
    for (let i = 0; i < n; i++) {
      let valid = true;
      if (skin) {
        let total = 0, max = 0, l = 0, r = 0, unknown = false, bad = badBind;
        const entries = blend.elements;
        entries.fill(0);
        if (!w || !ids || w.itemSize !== 4 || ids.itemSize !== 4 || w.count <= i || ids.count <= i) valid = false;
        else for (let j = 0; j < 4; j++) {
          const value = w.getComponent(i, j), index = ids.getComponent(i, j);
          if (value === 0) continue;
          if (!Number.isFinite(value) || value < 0) { valid = false; continue; }
          total += value;
          if (value > max) { max = value; joint[i] = index; }
          if (!Number.isInteger(index) || !bones[index]) { unknown = true; continue; }
          if (left.test(labels[index])) l += value;
          if (right.test(labels[index])) r += value;
          const m = matrices[index];
          if (!m) { bad = true; continue; }
          for (let k = 0; k < 16; k++) entries[k] += value * m.elements[k];
        }
        if (unknown) flag(i, "joint");
        if (bad) flag(i, "bind");
        if (total < 1e-8) flag(i, "empty");
        else if (!valid || Math.abs(total - 1) > 0.005) flag(i, "sum");
        if (l > 0.12 && r > 0.12) flag(i, "across");
        valid &&= !unknown && !bad && Math.abs(total - 1) <= 0.005;
        // The determinant of the blended linear part is a local volume proxy, independent of a rigid rotation.
        if (valid && blend.determinant() < 0.34) flag(i, "volume");
      }
      if (valid) mesh.getVertexPosition(i, v);
      else v.fromBufferAttribute(position, i);
      v.applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(v.lengthSq())) {
        v.toArray(world, i * 3);
        ok[i] = valid ? 1 : 0;
      } else if (skin) flag(i, "bind");
    }
    // Only the triangles submitted for this view can obscure the skin. A hidden
    // garment can be a material group in a mesh that also contains visible parts.
    const { drawRange } = mesh.geometry;
    let drawn: Uint8Array | undefined;
    if (Array.isArray(material)) {
      drawn = new Uint8Array(size);
      for (const group of mesh.geometry.groups) {
        if (material[group.materialIndex ?? 0]?.visible) drawn.fill(1, group.start, group.start + group.count);
      }
    }
    const stop = Math.min(size, drawRange.start + drawRange.count);
    for (let i = Math.max(0, drawRange.start); i + 2 < stop; i += 3) {
      if (drawn && !drawn[i]) continue;
      const x = ix ? ix.getX(i) : i, y = ix ? ix.getX(i + 1) : i + 1, z = ix ? ix.getX(i + 2) : i + 2;
      if (!ok[x] || !ok[y] || !ok[z]) continue;
      a.fromArray(world, x * 3); b.fromArray(world, y * 3); c.fromArray(world, z * 3);
      if (skin) {
        const posed = area();
        a.fromBufferAttribute(position, x).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(position, y).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(position, z).applyMatrix4(mesh.matrixWorld);
        const rest = area();
        if (rest > 1e-9 && posed < 0.18 * rest) {
          flag(x, "area"); flag(y, "area"); flag(z, "area");
        }
        a.fromArray(world, x * 3); b.fromArray(world, y * 3); c.fromArray(world, z * 3);
      }
      depthTriangle(depth, project(a), project(b), project(c));
    }
    if (flags.size) hits.push({ world, flags });
  });
  const visible: number[] = [], other: number[] = [];
  for (const { world, flags } of hits) for (const [i, list] of flags) {
    v.fromArray(world, i * 3);
    const p = project(a.copy(v)), x = Math.floor(p.x), y = Math.floor(p.y);
    const d = depth[y * RES + x];
    // Compare the same ray in world units, across different near/far planes and projections.
    const gap = d < p.z ? b.copy(a).set(p.x * 2 / RES - 1, p.y * 2 / RES - 1, d).unproject(camera).distanceTo(v) : 0;
    const seen = x >= 0 && y >= 0 && x < RES && y < RES && Math.abs(p.z) <= 1 && gap <= 0.012;
    if (seen) for (const row of list) row.visible++;
    const points = seen ? visible : other;
    if (points.length < 90_000) points.push(v.x, v.y, v.z);
    else notes.limited = true;
  }
  notes.issues.sort((a, b) => b.visible - a.visible || b.total - a.total);
  return { report: notes, visible, other };
}
