// Same joint pose and camera for both samples. These are geometry estimates on the affected primitives.
// In particular the signed tetrahedra give a volume proxy for an open garment, not a pass criterion.
import * as T from "three";
import type { correctiveDrivers } from "../../../../packages/animation/corrective";
import { coverage, silhouette } from "../../../../packages/avatar/silhouette.mjs";

const size = 384;
type Drivers = NonNullable<ReturnType<typeof correctiveDrivers>>;

export function compareShape(drivers: Drivers, camera: T.Camera) {
  camera.updateWorldMatrix(true, false);
  const projection = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  function sample(meshes: T.Mesh[]) {
    const projected: Float32Array[] = [], lists: Uint32Array[] = [];
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    let seamGap = 0, pairs = 0, volume = 0, area = 0, vertices = 0, triangles = 0;
    for (const mesh of meshes) {
      const { index, attributes: { position: p, uv } } = mesh.geometry;
      const count = index?.count ?? p.count;
      vertices += p.count;
      triangles += count / 3;
      if (vertices > 200000 || triangles > 400000 || count % 3) throw Error("size");
      mesh.updateWorldMatrix(true, false);
      const world = new Float64Array(3 * p.count), screen = new Float32Array(3 * p.count);
      const indices = new Uint32Array(count);
      const byPosition = new Map<string, number>();
      const centre = new T.Vector3().setFromMatrixPosition(mesh.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        mesh.getVertexPosition(i, a).applyMatrix4(mesh.matrixWorld);
        a.toArray(world, 3 * i);
        if (uv) {
          const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e6)).join(",");
          const twin = byPosition.get(key);
          if (twin === undefined) byPosition.set(key, i);
          else if (uv.getX(twin) !== uv.getX(i) || uv.getY(twin) !== uv.getY(i)) {
            pairs++;
            seamGap = Math.max(seamGap, a.distanceTo(b.fromArray(world, 3 * twin)));
          }
        }
        a.applyMatrix4(projection);
        if (!Number.isFinite(a.lengthSq()) || Math.abs(a.z) > 1.001) throw Error("depth");
        a.toArray(screen, 3 * i);
      }
      for (let i = 0; i < count; i++) indices[i] = index ? index.getX(i) : i;
      for (let k = 0; k < indices.length; k += 3) {
        a.fromArray(world, 3 * indices[k]).sub(centre);
        b.fromArray(world, 3 * indices[k + 1]).sub(centre);
        c.fromArray(world, 3 * indices[k + 2]).sub(centre);
        b.sub(a).cross(c.sub(a));
        volume += a.dot(b) / 6;
        area += b.length() / 2;
      }
      projected.push(screen);
      lists.push(indices);
    }
    const mask = silhouette(projected, lists, 0, { x: 0, y: 0, z: 0, span: 1.92 }, size);
    return { mask, metrics: { vertices, triangles, maxSeamGapMm: pairs ? seamGap * 1000 : null,
      seamPairs: pairs, surfaceM2: area, signedVolumeM3: volume } };
  }
  const pair = drivers.pair(sample);
  if (!pair) return;
  const { before, after, weights } = pair, overlap = coverage(before.mask, after.mask);
  if (!overlap.both && !overlap.missing && !overlap.extra) return;
  return {
    masks: [before.mask, after.mask],
    report: { version: 1, size, projection: projection.toArray(), map: drivers.map(), weights,
      overlap, before: before.metrics, after: after.metrics },
  };
}
