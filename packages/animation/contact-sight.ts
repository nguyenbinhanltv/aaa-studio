import * as T from "three";

// A contact is a point on the current pose. Test the sight line while that pose is
// still on stage. The bounding volumes cached for normal picking can be from another
// frame. Read the deformed vertices once and leave the mesh and renderer alone.
export type Sight = "clear" | "covered" | "uncertain";
export function contactSight(camera: T.PerspectiveCamera) {
  const limit = 65_536, seen = new Uint8Array(limit), world = new Float64Array(limit * 3);
  const ray = new T.Ray(), a = new T.Vector3(), b = a.clone(), c = a.clone(), hit = a.clone();
  let remaining = 4_000_000;
  return (actor: T.Object3D, point: T.Vector3): Sight => {
    ray.origin.copy(camera.position);
    ray.direction.copy(point).sub(ray.origin);
    const distance = ray.direction.length() - 0.0005;
    if (!(distance > 0)) return "uncertain";
    ray.direction.normalize();
    let covered = false, uncertain = false, available = Math.min(remaining, 80_000);
    actor.traverseVisible((obj) => {
      if (covered || !(obj instanceof T.Mesh) || !obj.layers.test(camera.layers)) return;
      const g = obj.geometry, material = obj.material;
      const count = g.attributes.position?.count, index = g.index;
      if (!count || count > limit || obj instanceof T.InstancedMesh || !available) { uncertain = true; return; }
      seen.fill(0, 0, count);
      const flip = obj.matrixWorld.determinant() < 0;
      const vertex = (at: number, v: T.Vector3) => {
        const i = index ? index.getX(at) : at;
        if (!(i >= 0 && i < count)) return false;
        if (seen[i]) v.fromArray(world, 3 * i);
        else {
          obj.getVertexPosition(i, v).applyMatrix4(obj.matrixWorld).toArray(world, 3 * i);
          seen[i] = 1;
        }
        return Number.isFinite(v.x + v.y + v.z);
      };
      const draw = (m: T.Material | undefined, first: number, end: number) => {
        if (!m?.visible || !m.colorWrite || (m.transparent && m.opacity === 0)) return;
        const stop = Math.min(end, index?.count ?? count, g.drawRange.start + g.drawRange.count);
        const reverse = (m.side === T.BackSide) !== flip;
        for (let i = Math.max(first, g.drawRange.start); i + 2 < stop && !covered; i += 3) {
          // Bound both one frame of the cancellable scan and the whole clip.
          if (!available) { uncertain = true; return; }
          available--; remaining--;
          if (!vertex(i, a) || !vertex(i + 1, b) || !vertex(i + 2, c)) { uncertain = true; continue; }
          if (!ray.intersectTriangle(reverse ? c : a, b, reverse ? a : c, m.side !== T.DoubleSide, hit)) continue;
          const depth = hit.distanceTo(ray.origin);
          if (depth >= distance || depth < camera.near) continue;
          if (m.transparent || m.alphaTest > 0 || m.alphaHash || m.clippingPlanes?.length || ("wireframe" in m && m.wireframe)) uncertain = true;
          else covered = true;
        }
      };
      if (Array.isArray(material)) {
        for (const group of g.groups) draw(material[group.materialIndex ?? 0], group.start, group.start + group.count);
      } else draw(material, 0, Infinity);
    });
    return covered ? "covered" : uncertain ? "uncertain" : "clear";
  };
}
