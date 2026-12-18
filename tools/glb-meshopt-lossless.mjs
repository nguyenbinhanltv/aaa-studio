// Pack a GLB's geometry, morph targets and animation with EXT_meshopt_compression, without changing one value.
//   node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>
// No quantization, no filter, no reordering: every buffer view decodes to the bytes it had (the script decodes
// each one and compares before it writes). For models whose shaders read raw metre positions and custom
// attributes, where `gltf-transform meshopt` or gltfpack would quantize them. Images are left as they are.
// The loader must have a meshopt decoder (GLTFLoader.setMeshoptDecoder).
// Encoder and decoder: the meshoptimizer package that @types/three installs.
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder } from "meshoptimizer/meshopt_encoder.module.js";
import { MeshoptDecoder } from "meshoptimizer/meshopt_decoder.module.js";

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error("usage: node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>"); process.exit(2); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const buf = readFileSync(src);
const jl = buf.readUInt32LE(12);
const doc = JSON.parse(buf.subarray(20, 20 + jl));
const bin = buf.subarray(20 + jl + 8, 20 + jl + 8 + buf.readUInt32LE(20 + jl));
if (doc.buffers.length !== 1) throw new Error("expected one buffer (already packed?)");

// What each view holds: the element size of its accessors, and whether they are indices.
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const indices = new Set();
for (const m of doc.meshes || []) for (const p of m.primitives) if (p.indices !== undefined) indices.add(p.indices);
const info = doc.bufferViews.map(() => ({ sizes: new Set(), index: false, plain: false, sparse: false }));
doc.accessors.forEach((a, i) => {
  if (a.sparse) for (const k of [a.sparse.indices.bufferView, a.sparse.values.bufferView]) info[k].sparse = true;
  if (a.bufferView === undefined) return;
  const v = info[a.bufferView], size = SIZE[a.componentType] * COMPS[a.type];
  v.sizes.add(size);
  if ((a.byteOffset || 0) % size) v.plain = true;
  if (indices.has(i)) v.index = true;
});
for (const im of doc.images || []) if (im.bufferView !== undefined) info[im.bufferView].plain = true;

const views = doc.bufferViews.map((v, i) => {
  const raw = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), k = info[i];
  const size = k.sizes.size === 1 ? [...k.sizes][0] : 0;
  const stride = v.byteStride || size;
  let mode = null;
  if (!k.plain && !k.sparse && size && stride === size && raw.length % stride === 0 && raw.length) {
    if (k.index) mode = stride === 2 || stride === 4 ? "INDICES" : null;
    else mode = stride % 4 === 0 && stride <= 256 ? "ATTRIBUTES" : null;
  }
  if (!mode) return { raw };
  const count = raw.length / stride;
  const packed = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode);
  if (packed.length + 4 >= raw.length) return { raw };
  const back = new Uint8Array(raw.length);
  MeshoptDecoder.decodeGltfBuffer(back, count, stride, packed, mode, "NONE");
  if (Buffer.compare(Buffer.from(back.buffer), raw) !== 0) throw new Error("view " + i + " does not decode to its own bytes");
  return { raw, packed: Buffer.from(packed), mode, stride, count };
});

const parts = []; let at = 0, fallback = 0, packedViews = 0, before = 0, after = 0;
const put = (bytes) => { const off = at, pad = (4 - (bytes.length % 4)) % 4; parts.push(bytes, Buffer.alloc(pad)); at += bytes.length + pad; return off; };
doc.bufferViews = doc.bufferViews.map((v, i) => {
  const w = views[i];
  if (!w.packed) return { ...v, byteOffset: put(w.raw) };
  packedViews++; before += w.raw.length; after += w.packed.length;
  const out = { ...v, buffer: 1, byteOffset: fallback, extensions: { ...v.extensions, EXT_meshopt_compression: { buffer: 0, byteOffset: put(w.packed), byteLength: w.packed.length, byteStride: w.stride, count: w.count, mode: w.mode } } };
  fallback += w.raw.length + ((4 - (w.raw.length % 4)) % 4);
  return out;
});
doc.buffers = [{ byteLength: at }, { byteLength: fallback, extensions: { EXT_meshopt_compression: { fallback: true } } }];
for (const k of ["extensionsUsed", "extensionsRequired"]) doc[k] = [...new Set([...(doc[k] || []), "EXT_meshopt_compression"])];

let json = Buffer.from(JSON.stringify(doc), "utf8");
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(parts);
const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + json.length + 8 + body.length, 8);
jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(dst, Buffer.concat([head, jh, json, bh, body]));
const mb = (n) => (n / 1048576).toFixed(2) + " MB";
console.log(`${src} ${mb(buf.length)} → ${dst} ${mb(28 + json.length + body.length)}; ${packedViews} of ${views.length} views packed, ${mb(before)} → ${mb(after)}, each checked to decode to its own bytes`);
