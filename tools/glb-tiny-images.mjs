// Replace every image embedded in a GLB by one pixel. Geometry, skins and animation keep their bytes
// (meshopt-packed views included); only offsets move.
//   node tools/glb-tiny-images.mjs <in.glb> <out.glb> [--magenta]
// For Qingxiao's old rig (public/assets/qingxiao/qingxiao.glb): it runs hidden, with every layer off
// (projects/studio-demo/content/vfx/frostblade.ts), so its 3.4 MB of pictures were downloaded and never drawn.
// Default pixel by image name: *_normal a flat normal, *_rm rough and not metal, anything else mid grey.
// --magenta paints every one magenta, to check on screen that nothing draws them.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
const [src, dst, flag] = process.argv.slice(2);
const buf = readFileSync(src);
const jl = buf.readUInt32LE(12);
const doc = JSON.parse(buf.subarray(20, 20 + jl));
const bin = buf.subarray(20 + jl + 8, 20 + jl + 8 + buf.readUInt32LE(20 + jl));

const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, "ascii"), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, crc]); };
const pixel = ([r, g, b]) => { const head = Buffer.alloc(13); head.writeUInt32BE(1, 0); head.writeUInt32BE(1, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.from([0, r, g, b]))), chunk("IEND", Buffer.alloc(0))]); };
const colour = (name) => (flag === "--magenta" ? [255, 0, 255] : /_normal$/.test(name) ? [128, 128, 255] : /_rm$/.test(name) ? [255, 255, 0] : [128, 128, 128]);

// Every span of the GLB's own buffer that a view uses, in file order: plain views, and the packed bytes of meshopt views.
const spans = [];
const imageOf = new Map(doc.images.map((im, i) => [im.bufferView, i]));
doc.bufferViews.forEach((v, i) => {
  const m = v.extensions?.EXT_meshopt_compression;
  if (m) { if (m.buffer !== 0) throw new Error("packed bytes outside buffer 0"); spans.push({ at: m.byteOffset || 0, len: m.byteLength, set: (o) => { m.byteOffset = o; }, view: i }); }
  else if (v.buffer === 0) spans.push({ at: v.byteOffset || 0, len: v.byteLength, set: (o) => { v.byteOffset = o; }, view: i, plain: v });
});
spans.sort((p, q) => p.at - q.at);
const parts = []; let at = 0, saved = 0;
for (const s of spans) {
  let bytes = bin.subarray(s.at, s.at + s.len);
  if (imageOf.has(s.view)) {
    const im = doc.images[imageOf.get(s.view)];
    const tiny = pixel(colour(im.name || ""));
    saved += bytes.length - tiny.length; bytes = tiny;
    s.plain.byteLength = tiny.length; im.mimeType = "image/png";
  }
  const pad = (4 - (bytes.length % 4)) % 4;
  s.set(at); parts.push(bytes, Buffer.alloc(pad)); at += bytes.length + pad;
}
doc.buffers[0].byteLength = at;
let json = Buffer.from(JSON.stringify(doc), "utf8");
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(parts);
const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + json.length + 8 + body.length, 8);
jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(dst, Buffer.concat([head, jh, json, bh, body]));
console.log(`${src} ${buf.length} → ${dst} ${28 + json.length + body.length} bytes; ${doc.images.length} images replaced, ${saved} bytes of pictures dropped`);
