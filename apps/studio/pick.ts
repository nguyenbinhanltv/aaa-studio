// What lies under one point of the picture (docs/planning/humanoit.md, HU12): the materials there from front to back, each
// with its mesh and the bone that moves that spot most. The figure is posed once, by the bones as they stand, and each point
// asked for goes through its triangles; the search of three.js poses every corner of every triangle anew, and takes twenty
// times as long. For a pose that stands still, as under a note: nothing here follows the pointer.
// A picture that cuts holes in a material is not looked at, so a strand of hair is hit where it is clear, too. That is why
// more than one material is named.
import * as T from "three";

export interface Hit {
  mesh: T.Mesh;
  material: T.Material;
  /** The bone that moves the spot most, by its name; "" for what hangs on none. */
  bone: string;
  /** The spot in the world, and how far it is from the eye in metres. */
  point: T.Vector3;
  far: number;
  /** The corners of its triangle, and how near the spot is to each (1 together). */
  corners: readonly number[];
  share: readonly number[];
}
/** What a note keeps of a spot, by the names in the model's file; a material without one by its type. */
export interface Under {
  material: string;
  mesh: string;
  bone?: string;
}
export const named = ({ material, mesh, bone }: Pick<Hit, "material" | "mesh" | "bone">): Under => ({ material: material.name || material.type, mesh: mesh.name, ...(bone && { bone }) });
/** A mesh as it stands: its corners in the world, measured from `base`. */
interface Posed {
  mesh: T.Mesh;
  at: Float32Array;
  /** Mirrored, so that its front is wound the other way round. */
  turned: boolean;
}
/** So many materials are told of one spot. */
const MOST = 3;

/** The corners of a mesh as its shapes and its bones have them now, from `base`. */
function pose(mesh: T.Mesh, base: T.Vector3): Float32Array {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes,
    shapes = mesh.geometry.morphAttributes.position,
    much = mesh.morphTargetInfluences,
    out = new Float32Array(position.count * 3),
    skin = (mesh as T.SkinnedMesh).isSkinnedMesh ? (mesh as T.SkinnedMesh) : null;
  // One matrix from the file to the world for each bone, or the mesh's own.
  const fromBase = new T.Matrix4().makeTranslation(-base.x, -base.y, -base.z),
    toWorld = new T.Matrix4().multiplyMatrices(fromBase, mesh.matrixWorld);
  // A skin that goes with its mesh stands where its bones are, whatever the mesh does.
  if (skin) toWorld.copy(skin.bindMode === T.DetachedBindMode ? toWorld.multiply(skin.bindMatrixInverse) : fromBase);
  const ways = (skin ? skin.skeleton.bones : [null]).map((b, i) => {
    if (!skin || !b) return toWorld.elements;
    return new T.Matrix4().multiplyMatrices(toWorld, b.matrixWorld).multiply(skin.skeleton.boneInverses[i]).multiply(skin.bindMatrix).elements;
  });
  const on = shapes && much ? shapes.map((s, i) => [s, much[i] ?? 0] as const).filter(([, w]) => w) : [];
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const x0 = x,
      y0 = y,
      z0 = z,
      own = mesh.geometry.morphTargetsRelative ? 0 : 1;
    for (const [s, w] of on) {
      x += (s.getX(i) - own * x0) * w;
      y += (s.getY(i) - own * y0) * w;
      z += (s.getZ(i) - own * z0) * w;
    }
    for (let k = 0; k < (skin ? 4 : 1); k++) {
      const w = skin ? skinWeight.getComponent(i, k) : 1;
      if (!w) continue;
      const e = ways[skin ? skinIndex.getComponent(i, k) : 0];
      out[i * 3] += (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      out[i * 3 + 1] += (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      out[i * 3 + 2] += (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    }
  }
  return out;
}

/** The bone that moves a triangle's spot most; `share` says how near the spot is to each of the three corners. */
function boneAt(mesh: T.Mesh, corners: readonly number[], share: readonly number[]) {
  if (!(mesh as T.SkinnedMesh).isSkinnedMesh) {
    let on: T.Object3D | null = mesh;
    while (on && !(on as T.Bone).isBone) on = on.parent;
    return on?.name ?? "";
  }
  const { skinIndex, skinWeight } = mesh.geometry.attributes,
    by = new Map<number, number>();
  corners.forEach((v, c) => {
    for (let k = 0; k < 4; k++) by.set(skinIndex.getComponent(v, k), (by.get(skinIndex.getComponent(v, k)) ?? 0) + skinWeight.getComponent(v, k) * share[c]);
  });
  const [most] = [...by].sort((a, b) => b[1] - a[1]);
  return (mesh as T.SkinnedMesh).skeleton.bones[most[0]]?.name ?? "";
}

/** Whether a material shows: not one that is put away, nor the copy that draws an outline, nor a catcher of shadows. */
const shows = (m: T.Material | undefined): m is T.Material => !!m && m.visible && m.colorWrite && !(m as { isOutline?: boolean }).isOutline && !(m as T.ShadowMaterial).isShadowMaterial;

/** Whether an object is drawn with what hangs on it, or was until a mode of the Rig tab took its place (userData.studioHidden);
 *  what the Studio itself draws on a figure (userData.studio) is no part of it. As in apps/studio/characters/model.ts. */
const drawn = (o: T.Object3D) => (o.visible || o.userData.studioHidden === true) && o.userData.studio !== true;
/** All that is drawn of a root, itself with it: nothing where something above it is put away. */
function* parts(root: T.Object3D): Generator<T.Object3D> {
  for (let up = root.parent; up; up = up.parent) if (!up.visible) return;
  const left = [root];
  for (let o; (o = left.pop()); ) {
    if (!drawn(o)) continue;
    yield o;
    left.push(...o.children);
  }
}

/** `roots` as they stand now, seen by `camera`: ask it for as many points as you like while nothing moves. */
export function picker(roots: readonly T.Object3D[], camera: T.Camera) {
  camera.updateWorldMatrix(true, false);
  const base = new T.Vector3().setFromMatrixPosition(camera.matrixWorld),
    posed: Posed[] = [];
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    for (const o of parts(root)) {
      const mesh = o as T.Mesh;
      // A body that a mode of the Rig tab stands in for is off every layer meanwhile.
      if (!mesh.isMesh || !(mesh.userData.studioHidden === true || mesh.layers.test(camera.layers)) || !mesh.geometry.attributes.position) continue;
      // Copies of one mesh are no part of a figure.
      if ((mesh as T.InstancedMesh).isInstancedMesh || (mesh as T.BatchedMesh).isBatchedMesh) continue;
      if (![mesh.material].flat().some(shows)) continue;
      posed.push({ mesh, at: pose(mesh, base), turned: mesh.matrixWorld.determinant() < 0 });
    }
  }
  const ray = new T.Raycaster(),
    from = new T.Vector3();

  /** What lies under a point of the picture, from -1 to 1 across and from -1 (below) to 1 up: the nearest first. */
  function at(x: number, y: number): Hit[] {
    ray.setFromCamera(new T.Vector2(x, y), camera as T.PerspectiveCamera);
    const { x: dx, y: dy, z: dz } = ray.ray.direction,
      near = new Map<T.Material, { mesh: T.Mesh; far: number; corners: number[]; share: number[] }>();
    from.subVectors(ray.ray.origin, base);
    for (const { mesh, at, turned } of posed) {
      const { index, groups, drawRange, attributes } = mesh.geometry,
        count = index ? index.count : attributes.position.count,
        many = Array.isArray(mesh.material),
        whole = { start: 0, count, materialIndex: 0 };
      for (const g of many ? groups : [whole]) {
        const material = many ? (mesh.material as T.Material[])[g.materialIndex ?? 0] : (mesh.material as T.Material);
        if (!shows(material)) continue;
        // 1: only what faces the eye, -1: only what is turned away, 0: both.
        const side = material.side === T.DoubleSide ? 0 : (material.side === T.BackSide ? -1 : 1) * (turned ? -1 : 1),
          end = Math.min(count, g.start + g.count, drawRange.start + drawRange.count);
        let best = near.get(material)?.far ?? Infinity;
        for (let i = Math.max(g.start, drawRange.start); i + 2 < end; i += 3) {
          const a = index ? index.getX(i) : i,
            b = index ? index.getX(i + 1) : i + 1,
            c = index ? index.getX(i + 2) : i + 2;
          const ax = at[a * 3],
            ay = at[a * 3 + 1],
            az = at[a * 3 + 2];
          const e1x = at[b * 3] - ax,
            e1y = at[b * 3 + 1] - ay,
            e1z = at[b * 3 + 2] - az;
          const e2x = at[c * 3] - ax,
            e2y = at[c * 3 + 1] - ay,
            e2z = at[c * 3 + 2] - az;
          const px = dy * e2z - dz * e2y,
            py = dz * e2x - dx * e2z,
            pz = dx * e2y - dy * e2x;
          // Over 0 where the triangle faces the eye.
          const det = e1x * px + e1y * py + e1z * pz;
          if (!det || det * side < 0) continue;
          const tx = from.x - ax,
            ty = from.y - ay,
            tz = from.z - az;
          const u = (tx * px + ty * py + tz * pz) / det;
          if (u < 0 || u > 1) continue;
          const qx = ty * e1z - tz * e1y,
            qy = tz * e1x - tx * e1z,
            qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) / det;
          if (v < 0 || u + v > 1) continue;
          const far = (e2x * qx + e2y * qy + e2z * qz) / det;
          if (far < ray.near || far > ray.far || far >= best) continue;
          best = far;
          near.set(material, { mesh, far, corners: [a, b, c], share: [1 - u - v, u, v] });
        }
      }
    }
    return [...near]
      .sort((a, b) => a[1].far - b[1].far)
      .slice(0, MOST)
      .map(([material, { mesh, far, corners, share }]) => ({ mesh, material, bone: boneAt(mesh, corners, share), point: ray.ray.at(far, new T.Vector3()), far, corners, share }));
  }

  /** What lies in the middle of a ring drawn over the picture, or at the point inside it nearest to the middle where the
   *  figure is; nothing when the ring has none of it. */
  function inside(ring: readonly (readonly [number, number])[]): Hit[] {
    if (!ring.length) return [];
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]),
      [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
      mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2;
    const middle = at(mx, my);
    if (middle.length) return middle;
    const within = (x: number, y: number) => {
      let odd = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i],
          [bx, by] = ring[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
      }
      return odd;
    };
    // Points of a grid, nine each way, the nearest to the middle first.
    const spots = Array.from({ length: 81 }, (_, i) => [((i % 9) - 4) / 5, (Math.floor(i / 9) - 4) / 5])
      .sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
      .map(([i, j]) => [mx + (i * (x1 - x0)) / 2, my + (j * (y1 - y0)) / 2] as const);
    for (const [x, y] of spots) {
      const hits = within(x, y) ? at(x, y) : [];
      if (hits.length) return hits;
    }
    return [];
  }
  return { at, inside };
}
