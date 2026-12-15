// Reads every rotation track of a GLB, meshopt-packed or not, and counts the
// keys that are not on their neighbour's side of the quaternion sphere
// (dot(previous, current) < 0), per clip.
//   node tools/glb-quats.mjs public/assets/hero.glb
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const ARRAY = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5126: Float32Array,
};
const SCALE = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5126: 1 };

export async function rotations(path) {
  const data = readFileSync(path);
  const length = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + length));
  const bin = data.subarray(28 + length);
  await MeshoptDecoder.ready;
  const views = new Map();
  function view(i) {
    if (!views.has(i)) {
      const v = json.bufferViews[i];
      const packed = v.extensions?.EXT_meshopt_compression;
      let bytes;
      if (packed) {
        bytes = new Uint8Array(packed.count * packed.byteStride);
        MeshoptDecoder.decodeGltfBuffer(
          bytes,
          packed.count,
          packed.byteStride,
          bin.subarray(
            packed.byteOffset ?? 0,
            (packed.byteOffset ?? 0) + packed.byteLength,
          ),
          packed.mode,
          packed.filter,
        );
      } else
        bytes = new Uint8Array(
          bin.buffer.slice(
            bin.byteOffset + (v.byteOffset ?? 0),
            bin.byteOffset + (v.byteOffset ?? 0) + v.byteLength,
          ),
        );
      views.set(i, [bytes, v.byteStride ?? packed?.byteStride]);
    }
    return views.get(i);
  }
  const clips = {};
  for (const clip of json.animations) {
    const tracks = (clips[clip.name] = []);
    for (const channel of clip.channels) {
      if (channel.target.path !== "rotation") continue;
      const a = json.accessors[clip.samplers[channel.sampler].output];
      const [bytes, stride] = view(a.bufferView);
      const step = stride || 4 * SIZE[a.componentType];
      const keys = [];
      for (let k = 0; k < a.count; k++) {
        const at = (a.byteOffset ?? 0) + k * step;
        const q = new ARRAY[a.componentType](
          bytes.buffer.slice(at, at + 4 * SIZE[a.componentType]),
        );
        keys.push(Array.from(q, (x) => x / SCALE[a.componentType]));
      }
      tracks.push({ bone: json.nodes[channel.target.node].name, keys });
    }
  }
  return clips;
}

/** Keys that sit on the far side of the sphere from the key before them. */
export const flips = (clips) =>
  Object.fromEntries(
    Object.entries(clips).map(([name, tracks]) => [
      name,
      tracks.reduce(
        (n, { keys }) =>
          n +
          keys.filter(
            (q, k) => k && q.reduce((s, x, i) => s + x * keys[k - 1][i], 0) < 0,
          ).length,
        0,
      ),
    ]),
  );

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const found = flips(await rotations(process.argv[2]));
  const total = Object.values(found).reduce((a, b) => a + b, 0);
  for (const [name, n] of Object.entries(found)) if (n) console.log(name, n);
  console.log(process.argv[2], "keys off their neighbour's hemisphere:", total);
}
