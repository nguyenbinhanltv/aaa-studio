// Only the geometry of an offline study. No loader fetches resources, evaluates extensions or mutates the avatar.
import * as T from "three";
import { Broken, isJson, readGlb, whole } from "../../../../packages/animation/glb";

const LIMIT = 1024 * 1024;
function check(ok: unknown): asserts ok {
  if (!ok) throw new Broken("part");
}
export async function candidate(file: File) {
  check(file.size > 0 && file.size <= LIMIT);
  const glb = readGlb(new Uint8Array(await file.arrayBuffer()), LIMIT);
  check(glb);
  const { json, bin } = glb;
  const part = isJson(json.extras) && json.extras.studioPart;
  check(isJson(part) && part.protocol === "aaa.part/1" && typeof part.source === "string" && /^[a-f0-9]{64}$/.test(part.source));
  const kind = part.kind;
  check(kind === "hair" || kind === "accessory" || kind === "cloth");
  const lod = whole(part.lod, 3);
  check(Array.isArray(json.meshes) && json.meshes.length === 1 && isJson(json.meshes[0]));
  const list = json.meshes[0].primitives;
  check(Array.isArray(list) && list.length === 1 && isJson(list[0]) && isJson(list[0].attributes));
  const { accessors, bufferViews } = json;
  function attribute(index: unknown, type: "VEC3" | "SCALAR") {
    const vector = type === "VEC3";
    check(Array.isArray(accessors) && Array.isArray(bufferViews));
    const a = accessors[whole(index, accessors.length)];
    check(isJson(a) && a.type === type && !a.sparse && !a.normalized && !a.byteOffset && a.componentType === (vector ? 5126 : 5123));
    const view = bufferViews[whole(a.bufferView, bufferViews.length)];
    check(isJson(view) && view.buffer === 0 && !view.byteStride && !view.extensions);
    const offset = whole(view.byteOffset, bin.length, 0), n = whole(a.count, vector ? 6600 : 38000);
    const size = n * (vector ? 12 : 2);
    check(n && view.byteLength === size && offset + size <= bin.length);
    return bin.slice(offset, offset + size).buffer;
  }
  const p = new Float32Array(attribute(list[0].attributes.POSITION, "VEC3"));
  const n = new Float32Array(attribute(list[0].attributes.NORMAL, "VEC3"));
  const indices = new Uint16Array(attribute(list[0].indices, "SCALAR"));
  check(n.length === p.length && n.every((x) => Math.abs(x) <= 1.001) && p.every((x) => Math.abs(x) <= 12));
  check(indices.length % 3 === 0 && indices.every((i) => i < p.length / 3));
  const bounds = new T.Box3().setFromArray(p), size = bounds.getSize(new T.Vector3());
  check(size.length() > 0.0001);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(p, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(n, 3));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  const centre = bounds.getCenter(new T.Vector3());
  geometry.translate(-centre.x, -bounds.min.y, -centre.z);
  return { kind, lod, key: "study-" + part.source + "-" + lod, geometry, size };
}
