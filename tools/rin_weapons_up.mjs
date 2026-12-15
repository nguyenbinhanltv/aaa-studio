// Rin's katana and greatsword with fewer draw calls, and nothing else changed.
//
//   node tools/rin_weapons_up.mjs [--src <folder>] [--out <folder>]
//
// Reads rin_katana.glb and rin_greatsword.glb from --src (default: the copies kept in
// work/kit/backup-rin-A1/public/assets/weapons, so it can be re-run after an install)
// and writes files of the same names to --out (default tools/blender/out/weapons-up).
//
// The Blender build (tools/blender/weapons_tripo.py) cuts each mesh into one primitive
// per material slot: gold, bright steel, dark steel and so on, all reading the same
// colour and normal maps and differing only in four numbers. src/weaponkit.ts then
// finishes each slot by what it is (metal, crystal, glow, lacquer, matte). Here every
// primitive of one mesh that forge() gives the same finish is joined into one, and
// the numbers that differed move to the vertices:
//
//   _FINISH  (4 bytes, normalised)  roughness, metalness, emission / 8, clear coat
//   _CORE    (4 bytes, normalised)  distance along the blade from blade_hilt (0) to
//                                   blade_tip (1), position across it (0 one edge,
//                                   0.5 the middle, 1 the other), 1 on the blade
//                                   fading to 0 below the guard, unused. All zeros on
//                                   a mesh with no blade (the scabbard), which keeps
//                                   one vertex layout for every mesh: a different
//                                   layout would cost a second copy of each program.
//
// src/rinweapons.ts reads both. The few glowing inlay triangles join the crystal of
// their mesh (their emission is carried per vertex), which is what brings the katana
// with its scabbard to 8 primitives and the greatsword to 4.
//
// Positions, normals, UVs, triangle order and the JPEG bytes of the textures are
// copied, not re-made: the geometry and the maps are bit for bit the same.
import fs from "node:fs";
import path from "node:path";

const arg = (flag, fallback) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : fallback);
const SRC = arg("--src", "work/kit/backup-rin-A1/public/assets/weapons");
const OUT = arg("--out", "tools/blender/out/weapons-up");
const FILES = ["rin_katana.glb", "rin_greatsword.glb"];

/** The inlays join the crystal; forge() dims crystal by this at rest, so their emission is raised to match. */
const FOLD = { glow: "crystal" };
const CRYSTAL_REST = 0.95;
const EMISSION_RANGE = 8;
const BINS = 48;

const TYPES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(file + " is not a GLB");
  const n = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + n).toString("utf8"));
  const at = 20 + n;
  const bin = b.subarray(at + 8, at + 8 + b.readUInt32LE(at));
  return { json, bin };
}

/** An accessor's values, copied out as a tight typed array. */
function values(g, index) {
  const a = g.json.accessors[index];
  if (a.sparse) throw new Error("sparse accessors are not handled");
  const view = g.json.bufferViews[a.bufferView];
  const n = TYPES[a.type];
  const C = ARRAYS[a.componentType];
  const size = C.BYTES_PER_ELEMENT * n;
  const stride = view.byteStride || size;
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const out = new C(a.count * n);
  const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < a.count; i++) bytes.set(g.bin.subarray(start + i * stride, start + i * stride + size), i * size);
  return out;
}

/** What forge() in src/weaponkit.ts would call this material. */
function kindOf(m) {
  const pbr = m.pbrMetallicRoughness || {};
  const ext = m.extensions || {};
  const e = emission(m);
  if (m.alphaMode === "BLEND") return "glass";
  if (e >= 1.2) return "glow";
  if (e > 0.05) return "crystal";
  if ((pbr.metallicFactor ?? 1) > 0.5) return "metal";
  if ((ext.KHR_materials_clearcoat?.clearcoatFactor ?? 0) > 0) return "lacquer";
  return "matte";
}

function emission(m) {
  const f = m.emissiveFactor || [0, 0, 0];
  return Math.max(...f) * (m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1);
}

const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function build(file) {
  const g = readGlb(path.join(SRC, file));
  const j = g.json;
  const out = { chunks: [], length: 0, views: [], accessors: [] };

  function push(bytes, target) {
    const pad = (4 - (out.length % 4)) % 4;
    if (pad) out.chunks.push(new Uint8Array(pad)), (out.length += pad);
    const view = { buffer: 0, byteOffset: out.length, byteLength: bytes.byteLength };
    if (target) view.target = target;
    out.chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    out.length += bytes.byteLength;
    return out.views.push(view) - 1;
  }
  function accessor(array, type, extra = {}) {
    const index = extra.indices ? push(array, 34963) : push(array, 34962);
    delete extra.indices;
    const componentType = +Object.keys(ARRAYS).find((k) => array instanceof ARRAYS[k]);
    return out.accessors.push({ bufferView: index, componentType, count: array.length / TYPES[type], type, ...extra }) - 1;
  }

  // Textures: forty entries point at a handful of images; keep one per image and sampler.
  const textures = [];
  const textureOf = new Map();
  const texture = (ref) => {
    if (!ref) return undefined;
    const t = j.textures[ref.index];
    const key = t.source + ":" + (t.sampler ?? "");
    if (!textureOf.has(key)) textureOf.set(key, textures.push({ sampler: t.sampler, source: t.source }) - 1);
    return { ...ref, index: textureOf.get(key) };
  };

  const tip = j.nodes.find((n) => n.name === "blade_tip")?.translation?.[1];
  const hilt = j.nodes.find((n) => n.name === "blade_hilt")?.translation?.[1];
  const materials = [];
  const report = [];

  const meshes = j.meshes.map((mesh) => {
    const owner = j.nodes.find((n) => n.mesh === j.meshes.indexOf(mesh));
    const blade = (owner.children || []).some((c) => j.nodes[c].name === "blade_tip");
    const parts = mesh.primitives.map((p) => {
      const m = j.materials[p.material];
      const pbr = m.pbrMetallicRoughness || {};
      if (pbr.metallicRoughnessTexture || m.occlusionTexture) throw new Error(m.name + ": a map this script does not carry");
      if (Object.keys(p.attributes).sort().join() !== "NORMAL,POSITION,TEXCOORD_0") throw new Error(m.name + ": unexpected attributes");
      const f = m.emissiveFactor || [0, 0, 0];
      if (f[0] !== f[1] || f[1] !== f[2]) throw new Error(m.name + ": a tinted emission cannot be carried in one number");
      return {
        m,
        kind: kindOf(m),
        position: values(g, p.attributes.POSITION),
        normal: values(g, p.attributes.NORMAL),
        uv: values(g, p.attributes.TEXCOORD_0),
        index: values(g, p.indices),
        rough: pbr.roughnessFactor ?? 1,
        metal: pbr.metallicFactor ?? 1,
        coat: m.extensions?.KHR_materials_clearcoat?.clearcoatFactor ?? 0,
        emission: emission(m),
        maps: [pbr.baseColorTexture, m.normalTexture].map((t) => (t ? j.textures[t.index].source : "-")).join("/"),
      };
    });

    // Where the blade's two edges are at each height, from every vertex of the mesh.
    let lo, hi;
    if (blade) {
      lo = new Float32Array(BINS).fill(Infinity);
      hi = new Float32Array(BINS).fill(-Infinity);
      for (const p of parts)
        for (let i = 0; i < p.position.length; i += 3) {
          const t = (p.position[i + 1] - hilt) / (tip - hilt);
          if (t < 0 || t > 1) continue;
          const k = Math.min(BINS - 1, Math.floor(t * BINS));
          lo[k] = Math.min(lo[k], p.position[i]);
          hi[k] = Math.max(hi[k], p.position[i]);
        }
      for (let k = 0; k < BINS; k++) if (lo[k] > hi[k]) throw new Error(mesh.name + ": no vertices in blade band " + k);
      for (const band of [lo, hi]) {
        const raw = band.slice();
        for (let k = 0; k < BINS; k++) band[k] = (raw[Math.max(0, k - 1)] + 2 * raw[k] + raw[Math.min(BINS - 1, k + 1)]) / 4;
      }
    }
    const edges = (t) => {
      const x = Math.max(0, Math.min(BINS - 1, t * BINS - 0.5)),
        k = Math.min(BINS - 2, Math.floor(x)),
        f = x - k;
      return [lo[k] + (lo[k + 1] - lo[k]) * f, hi[k] + (hi[k + 1] - hi[k]) * f];
    };

    // Join by finish and by the maps read.
    const kinds = new Set(parts.map((p) => p.kind));
    const groups = new Map();
    for (const p of parts) {
      const kind = FOLD[p.kind] && kinds.has(FOLD[p.kind]) ? FOLD[p.kind] : p.kind;
      const key = kind + "|" + p.maps;
      if (!groups.has(key)) groups.set(key, { kind, parts: [] });
      groups.get(key).parts.push(p);
    }

    const primitives = [];
    for (const group of groups.values()) {
      // The part that sets the material: the largest one that is of the group's own kind.
      const lead = group.parts.filter((p) => p.kind === group.kind).sort((a, b) => b.index.length - a.index.length)[0];
      const count = group.parts.reduce((n, p) => n + p.position.length / 3, 0);
      const position = new Float32Array(count * 3),
        normal = new Float32Array(count * 3),
        uv = new Float32Array(count * 2),
        finish = new Uint8Array(count * 4),
        core = new Uint8Array(count * 4),
        index = new (count > 65535 ? Uint32Array : Uint16Array)(group.parts.reduce((n, p) => n + p.index.length, 0));
      let v = 0,
        i = 0;
      for (const p of group.parts) {
        const n = p.position.length / 3;
        position.set(p.position, v * 3);
        normal.set(p.normal, v * 3);
        uv.set(p.uv, v * 2);
        const glow = lead.emission ? (p.emission / lead.emission) * (p.kind === group.kind ? 1 : 1 / CRYSTAL_REST) : 1;
        if (glow > EMISSION_RANGE) throw new Error(p.m.name + ": emission out of range");
        for (let k = 0; k < n; k++) {
          finish.set([byte(p.rough), byte(p.metal), byte(glow / EMISSION_RANGE), byte(p.coat)], (v + k) * 4);
          if (!blade) continue;
          const x = p.position[k * 3],
            y = p.position[k * 3 + 1],
            t = Math.max(0, Math.min(1, (y - hilt) / (tip - hilt))),
            [a, b] = edges(t);
          core.set([byte(t), byte((x - a) / Math.max(1e-5, b - a)), byte(smooth(hilt - 0.04, hilt + 0.02, y)), 0], (v + k) * 4);
        }
        for (let k = 0; k < p.index.length; k++) index[i + k] = p.index[k] + v;
        v += n;
        i += p.index.length;
      }
      const min = [Infinity, Infinity, Infinity],
        max = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < position.length; k++) {
        min[k % 3] = Math.min(min[k % 3], position[k]);
        max[k % 3] = Math.max(max[k % 3], position[k]);
      }
      const attributes = {
        POSITION: accessor(position, "VEC3", { min, max }),
        NORMAL: accessor(normal, "VEC3"),
        TEXCOORD_0: accessor(uv, "VEC2"),
        _FINISH: accessor(finish, "VEC4", { normalized: true }),
        _CORE: accessor(core, "VEC4", { normalized: true }),
      };

      const m = JSON.parse(JSON.stringify(lead.m));
      m.name = mesh.name + "_" + group.kind[0].toUpperCase() + group.kind.slice(1);
      const pbr = m.pbrMetallicRoughness;
      pbr.baseColorTexture = texture(pbr.baseColorTexture);
      m.normalTexture = texture(m.normalTexture);
      if (m.emissiveTexture) m.emissiveTexture = texture(m.emissiveTexture);
      primitives.push({ attributes, indices: accessor(index, "SCALAR", { indices: true }), material: materials.push(m) - 1 });
      report.push(
        `  ${mesh.name.padEnd(11)} ${group.kind.padEnd(8)} ${String(index.length / 3).padStart(6)} tris ${String(count).padStart(6)} verts  <- ` +
          group.parts.map((p) => p.m.name).join(", "),
      );
    }
    return { ...mesh, primitives };
  });

  // The images, byte for byte.
  const images = j.images.map((im) => {
    const view = j.bufferViews[im.bufferView];
    const bytes = g.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    return { ...im, bufferView: push(bytes) };
  });

  const pad = (4 - (out.length % 4)) % 4;
  if (pad) out.chunks.push(new Uint8Array(pad)), (out.length += pad);
  const used = new Set();
  for (const m of materials) for (const k of Object.keys(m.extensions || {})) used.add(k);
  const json = {
    asset: { ...j.asset, generator: j.asset.generator + " + tools/rin_weapons_up.mjs" },
    scene: j.scene,
    scenes: j.scenes,
    nodes: j.nodes,
    materials,
    meshes,
    textures,
    images,
    accessors: out.accessors,
    bufferViews: out.views,
    samplers: j.samplers,
    buffers: [{ byteLength: out.length }],
  };
  if (used.size) json.extensionsUsed = [...used];

  let text = Buffer.from(JSON.stringify(json), "utf8");
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const head = Buffer.alloc(12),
    jsonHead = Buffer.alloc(8),
    binHead = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + text.length + 8 + out.length, 8);
  jsonHead.writeUInt32LE(text.length, 0);
  jsonHead.writeUInt32LE(0x4e4f534a, 4);
  binHead.writeUInt32LE(out.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  fs.mkdirSync(OUT, { recursive: true });
  const to = path.join(OUT, file);
  fs.writeFileSync(to, Buffer.concat([head, jsonHead, text, binHead, ...out.chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength))]));

  console.log(`${file}: ${j.meshes.reduce((n, m) => n + m.primitives.length, 0)} primitives -> ${meshes.reduce((n, m) => n + m.primitives.length, 0)}, ` +
    `${j.materials.length} materials -> ${materials.length}, ${j.textures.length} textures -> ${textures.length}, ` +
    `${fs.statSync(path.join(SRC, file)).size} -> ${fs.statSync(to).size} bytes`);
  console.log(report.join("\n"));
  check(g, readGlb(to), file);
}

/** The new file against the old: same nodes, and per mesh the same triangles, the same vertices in the same box. */
function check(before, after, file) {
  const fail = (why) => {
    throw new Error(file + ": " + why);
  };
  if (JSON.stringify(before.json.nodes) !== JSON.stringify(after.json.nodes)) fail("nodes differ");
  before.json.meshes.forEach((mesh, k) => {
    const sum = (g, m) => {
      let tris = 0, verts = 0, hash = 0;
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const p of m.primitives) {
        const pos = values(g, p.attributes.POSITION);
        tris += g.json.accessors[p.indices].count / 3;
        verts += pos.length / 3;
        for (let i = 0; i < pos.length; i++) {
          min[i % 3] = Math.min(min[i % 3], pos[i]);
          max[i % 3] = Math.max(max[i % 3], pos[i]);
          hash += pos[i];
        }
      }
      return { tris, verts, min, max, hash };
    };
    const a = sum(before, mesh), b = sum(after, after.json.meshes[k]);
    if (a.tris !== b.tris || a.verts !== b.verts) fail(mesh.name + " triangle or vertex count changed");
    if (a.min.join() !== b.min.join() || a.max.join() !== b.max.join()) fail(mesh.name + " bounding box changed");
    if (Math.abs(a.hash - b.hash) > 1e-3) fail(mesh.name + " vertex positions changed");
    console.log(`  check ${mesh.name}: ${b.tris} tris, ${b.verts} verts, box ${b.min.map((v) => v.toFixed(4))} .. ${b.max.map((v) => v.toFixed(4))} unchanged`);
  });
  before.json.images.forEach((im, k) => {
    const bytes = (g, i) => {
      const v = g.json.bufferViews[g.json.images[i].bufferView];
      return g.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    };
    if (Buffer.compare(Buffer.from(bytes(before, k)), Buffer.from(bytes(after, k)))) fail("image " + im.name + " changed");
  });
  console.log(`  check images: ${before.json.images.length} unchanged, byte for byte`);
}

for (const f of FILES) build(f);
