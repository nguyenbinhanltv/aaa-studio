// The kit's FBX parts (mesh candidates and the assembled head, hair and body) read in the Studio, placed the way the
// kit and its Blender scripts place them: the file's own axes and unit (fbx-settings.ts), the recorded source
// orientation, the normalization, then project.json placements in Blender metres and XYZ degrees.
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { fbxSettings } from "./fbx-settings";
import { L } from "./lang";

export interface PartFile {
  path: string;
  url: string;
  normalization?: { scale: number; offset: number[] } | null;
  orientation?: number[] | null;
  resources?: { path: string; url: string }[];
}

export interface Placement {
  position: number[];
  rotation: number[];
  scale: number;
}

// Blender (x right, y back-to-front, z up) to three (x right, y up, z towards the viewer).
const b2t = (p: number[]) => new T.Vector3(p[0], p[2], -p[1]);
const zUp = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);

export function applyPlacement(group: T.Object3D, t: Placement) {
  group.position.copy(b2t(t.position));
  group.scale.setScalar(t.scale);
  // Blender's XYZ Euler is three's intrinsic ZYX, taken through the change of up axis.
  const q = new T.Quaternion().setFromEuler(new T.Euler(...(t.rotation.map((n) => (n * Math.PI) / 180) as [number, number, number]), "ZYX"));
  group.quaternion.copy(zUp).multiply(q).multiply(zUp.clone().invert());
  group.updateMatrixWorld(true);
}

// The matrix from the file's axes and unit to metres, Y up.
function sourceMatrix(s: Record<string, number>) {
  const v = { CoordAxis: 0, CoordAxisSign: 1, UpAxis: 1, UpAxisSign: 1, FrontAxis: 2, FrontAxisSign: 1, UnitScaleFactor: 1, ...s };
  const rows = (["Coord", "Up", "Front"] as const).map((k) => {
    const row = [0, 0, 0];
    const axis = v[`${k}Axis`];
    const sign = v[`${k}AxisSign`];
    if (![0, 1, 2].includes(axis) || ![1, -1].includes(sign)) throw new Error(L("Trục FBX không hợp lệ.", "Invalid FBX axes."));
    row[axis] = sign;
    return row;
  });
  const unit = v.UnitScaleFactor * 0.01;
  if (!Number.isFinite(unit) || unit <= 0) throw new Error(L("Đơn vị FBX không hợp lệ.", "Invalid FBX unit."));
  const [a, b, c] = rows;
  const m = new T.Matrix4().set(a[0], a[1], a[2], 0, b[0], b[1], b[2], 0, c[0], c[1], c[2], 0, 0, 0, 0, 1);
  if (Math.abs(m.determinant() - 1) > 1e-6) throw new Error(L("Hệ trục FBX này chưa hỗ trợ.", "This FBX axis system is not supported yet."));
  return m.scale(new T.Vector3(unit, unit, unit));
}

/** One part file as the kit shows it: parsed, axes fixed, source orientation, normalization. */
export async function loadPart(d: PartFile): Promise<T.Group> {
  const res = await fetch(d.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${d.path}`);
  const buf = await res.arrayBuffer();
  const dir = d.path.slice(0, d.path.lastIndexOf("/") + 1);
  const resources = d.resources ?? [];
  const manager = new T.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.startsWith("blob:") || url.startsWith("data:")) return url;
    let name = url;
    try {
      name = decodeURIComponent(url);
    } catch {
      /* keep it */
    }
    name = name.replaceAll("\\", "/").replace(/^\.\//, "");
    const base = name.split("/").pop();
    const hit = resources.find((r) => r.path === dir + name || r.path === name) ?? resources.find((r) => r.path.split("/").pop() === base);
    return hit ? hit.url : "data:,";
  });
  const waiting = new Promise<void>((done) => (manager.onLoad = done));
  manager.itemStart("parse");
  const root = new FBXLoader(manager).parse(buf, "");
  manager.itemEnd("parse");
  await waiting;
  root.traverse((o) => {
    const m = (o as T.Mesh).material;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) x.side = T.DoubleSide;
  });
  const src = new T.Group();
  src.matrixAutoUpdate = false;
  src.matrix.copy(sourceMatrix(fbxSettings(buf)));
  src.add(root);
  let oriented: T.Object3D = src;
  if (d.orientation?.some((n) => n !== 0)) {
    oriented = new T.Group();
    applyPlacement(oriented, { position: [0, 0, 0], rotation: d.orientation, scale: 1 });
    oriented.add(src);
  }
  const n = d.normalization ?? { scale: 1, offset: [0, 0, 0] };
  const normal = new T.Group();
  normal.scale.setScalar(n.scale);
  normal.position.fromArray(n.offset);
  normal.add(oriented);
  normal.updateMatrixWorld(true);
  return normal;
}

export const materialsOf = (m: T.Mesh) => (Array.isArray(m.material) ? m.material : [m.material]).filter(Boolean);

export function disposeTree(root: T.Object3D | null | undefined) {
  if (!root) return;
  const tex = new Set<T.Texture>();
  root.traverse((o) => {
    const m = o as T.Mesh;
    m.geometry?.dispose();
    if (!m.material) return;
    for (const x of materialsOf(m)) {
      for (const v of Object.values(x)) if (v instanceof T.Texture) tex.add(v);
      x.dispose();
    }
  });
  tex.forEach((t) => t.dispose());
}

/** Vertices, triangles and materials of a model, wireframes left out. */
export function modelStats(root: T.Object3D) {
  let v = 0;
  let t = 0;
  const mats = new Set<T.Material>();
  root.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh || m.userData.wire) return;
    const g = m.geometry;
    v += g.attributes.position.count;
    t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    materialsOf(m).forEach((x) => mats.add(x));
  });
  return { v, t: Math.round(t), m: mats.size };
}
