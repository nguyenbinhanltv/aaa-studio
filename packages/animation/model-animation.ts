// Preserve the original GLB document and BIN byte offsets. Only append views, accessors and the selected take.
// Bake against a detached copy of the raw nodes, never against the normalized bones of a live VRM.
import * as T from "three";
import { bodyOf, type Body } from "./body";
import { clipOf, type Motion } from "./clip";
import type { Scope } from "./file";
import { Broken, isJson, nodesOf, readGlb, whole, type Glb, type Json } from "./glb";
import { HUMANS, type Human } from "./human";
import { travel } from "./pins";
import { sourceOf } from "./source";
import { FPS } from "./text";

const MAX_BYTES = 256 * 1024 * 1024;
const align = (n: number) => Math.ceil(n / 4) * 4;
const expect = (value: unknown, problem: string) => {
  if (!value) throw new Broken(problem);
};
function list(v: unknown): Json[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || !v.every(isJson)) throw new Broken("array");
  return v;
}
const object = (v: unknown) => isJson(v) ? v : {};
function indices(glb: Glb) {
  const ext = object(glb.json.extensions);
  const one = object(object(object(ext.VRMC_vrm).humanoid).humanBones);
  const zero = list(object(object(ext.VRM).humanoid).humanBones);
  const { nodes, root } = nodesOf(glb);
  const map = new Map<Human, T.Object3D>();
  for (const bone of HUMANS) {
    const name = bone.replace("ThumbProximal", "ThumbIntermediate").replace("ThumbMetacarpal", "ThumbProximal");
    const link = one[bone] ?? zero.find((b) => b.bone === name);
    if (!isJson(link)) continue;
    const node = nodes[whole(link.node, nodes.length)];
    expect(![...map.values()].includes(node), "duplicate bone");
    map.set(bone, node);
  }
  if (!map.size) {
    const names = list(glb.json.nodes);
    for (const bone of HUMANS) {
      const matches = names.flatMap((n, i) => n.name === bone ? [nodes[i]] : []);
      if (matches.length === 1) map.set(bone, matches[0]);
    }
  }
  const mapped = sourceOf(root, map);
  if ("refused" in mapped) throw new Broken("missing " + mapped.missing.join(", "));
  const bones = mapped.nodes;
  const raw = list(glb.json.nodes);
  for (const node of bones.values()) {
    const def = raw[nodes.indexOf(node)];
    expect(def && !def.matrix && node.scale.toArray().every((v) => v > 0 && Number.isFinite(v)), "unsupported transform");
  }
  return { nodes, body: bodyOf({ root, bones }) };
}

function model(file: Uint8Array) {
  const glb = readGlb(file, MAX_BYTES);
  if (!glb || !glb.bin.length) throw new Broken("empty model");
  const { json, bin } = glb, buffers = list(json.buffers);
  expect(buffers.length === 1 && !buffers[0].uri && typeof buffers[0].byteLength === "number" &&
    buffers[0].byteLength <= bin.length && bin.length - buffers[0].byteLength <= 3, "external buffer");
  expect(list(json.images).every((v) => !v.uri || typeof v.uri === "string" && v.uri.startsWith("data:")), "external texture");
  expect(list(json.meshes).length && list(json.skins).length, "no skin");
  const chunks = new DataView(file.buffer, file.byteOffset, file.byteLength);
  expect(file.length === 28 + chunks.getUint32(12, true) + bin.length && chunks.getUint32(8, true) === file.length, "unknown chunk");
  return glb;
}
export function modelTakes(file: Uint8Array) {
  return list(model(file).json.animations).map((a, i) => String(a.name || i + 1).slice(0, 120));
}

function append(glb: Glb) {
  const { json, bin } = glb;
  const views = list(json.bufferViews), accessors = list(json.accessors);
  const blocks: Uint8Array[] = [bin];
  let offset = align(bin.length);
  const add = (data: Float32Array, type: "SCALAR" | "VEC3" | "VEC4", times = false) => {
    expect(data.length && data.every(Number.isFinite) && offset + data.byteLength < MAX_BYTES, "track");
    const bufferView = views.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength }) - 1;
    const count = data.length / (type === "VEC3" ? 3 : type === "VEC4" ? 4 : 1);
    blocks.push(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    offset += data.byteLength;
    return accessors.push({ type, bufferView, componentType: 5126, count, ...(times && { min: [data[0]], max: [data.at(-1)] }) }) - 1;
  };
  const file = () => {
    list(json.buffers)[0].byteLength = offset;
    const bytes = new TextEncoder().encode(JSON.stringify({ ...json, bufferViews: views, accessors }));
    const head = align(bytes.length);
    expect(28 + head + offset <= MAX_BYTES, "size");
    const out = new Uint8Array(28 + head + offset), view = new DataView(out.buffer);
    [0x46546c67, 2, out.length, head, 0x4e4f534a].forEach((x, i) => view.setUint32(i * 4, x, true));
    out.fill(32, 20, 20 + head).set(bytes, 20);
    view.setUint32(20 + head, offset, true);
    view.setUint32(24 + head, 0x004e4942, true);
    let at = 28 + head;
    for (const b of blocks) { out.set(b, at); at += align(b.byteLength); }
    return out;
  };
  return { add, file };
}

export interface CopyOptions {
  name: string;
  scope: Scope;
  inPlace: boolean;
  replace?: number;
  expressions?: readonly string[];
  weight?: (name: string, t: number) => number;
  /** Inspect the appended float tracks for local diagnostics. Never changes the exported payload. */
  measureTracks?: boolean;
  /** Optional tracks from a fixed-step secondary motion bake, in raw node coordinates. */
  secondary?: ReadonlyMap<number, Float32Array>;
}

/** Sample explicitly keyed VRM 1.0 morph binds. Reject conflicting material, procedural and binary conversions. */
function morphs(json: Json, o: CopyOptions, samples: number) {
  const groups = new Map<number, { count: number; values: Float32Array }>();
  const fields = object(object(object(json.extensions).VRMC_vrm).expressions);
  const presets = object(fields.preset), custom = object(fields.custom);
  const nodes = list(json.nodes), meshes = list(json.meshes);
  const skipped: string[] = [];
  for (const name of o.expressions ?? []) {
    const expression = object(presets[name] ?? custom[name]);
    const binds = list(expression.morphTargetBinds);
    if (!o.weight || !binds.length || list(expression.materialColorBinds).length || list(expression.textureTransformBinds).length) {
      skipped.push(name);
      continue;
    }
    for (const bind of binds) {
      const i = whole(bind.node, nodes.length);
      const mesh = meshes[whole(nodes[i].mesh, meshes.length)];
      const count = list(list(mesh.primitives)[0]?.targets).length;
      const index = whole(bind.index, count);
      expect(count > 0 && samples * count < 4_000_000 && typeof bind.weight === "number" && Number.isFinite(bind.weight), "morph");
      let target = groups.get(i);
      if (!target) {
        const values = new Float32Array(count * samples);
        const resting = nodes[i].weights ?? mesh.weights;
        if (Array.isArray(resting) && resting.length === count) for (let j = 0; j < samples; j++) values.set(resting, j * count);
        groups.set(i, target = { count, values });
      }
      for (let j = 0; j < samples; j++) {
        const w = o.weight(name, j / FPS), at = j * count + index;
        target.values[at] = T.MathUtils.clamp(target.values[at] + Number(bind.weight) * (expression.isBinary ? +(w > 0.5) : w), 0, 1);
      }
    }
  }
  return { groups, skipped };
}

/** A VRM spring setup applies to every take. Disable it only in the separate, single-take copy.
 * Keep the source settings in its metadata for tools that restore the simulation. */
function bakedSetup(json: Json, o: CopyOptions, n: number) {
  if (!o.secondary?.size) return;
  const extensions = object(json.extensions), original = object(extensions.VRMC_springBone);
  const takes = list(json.animations);
  expect(takes.length === 0 || (takes.length === 1 && o.replace === 0), "other takes still need the springs");
  const nodes = list(json.nodes);
  const expected = new Set<number>();
  for (const item of list(original.springs)) {
    for (const joint of list(item.joints).slice(0, -1)) {
      const i = whole(joint.node, nodes.length);
      expect(!nodes[i].matrix && !expected.has(i), "ambiguous spring");
      expected.add(i);
    }
  }
  expect(expected.size === o.secondary.size, "incomplete spring bake");
  for (const [i, values] of o.secondary) {
    expect(expected.has(i) && values.length === n * 4, "secondary length");
    for (let j = 0; j < values.length; j += 4) {
      expect(Math.abs(Math.hypot(values[j], values[j + 1], values[j + 2], values[j + 3]) - 1) < 1e-4, "spring rotation");
    }
  }
  delete extensions.VRMC_springBone;
  for (const key of ["extensionsUsed", "extensionsRequired"]) {
    if (!Array.isArray(json[key])) continue;
    const left = json[key].filter((entry) => entry !== "VRMC_springBone");
    if (left.length) json[key] = left;
    else delete json[key];
  }
  return original;
}

export function animatedCopy(file: Uint8Array, motion: Motion, o: CopyOptions, expected?: Body) {
  const glb = model(file), { json } = glb, { nodes, body } = indices(glb);
  const n = motion.frames.length;
  expect(n >= 2 && n <= 36001 && body.k > 0 && o.name.trim(), "empty clip");
  for (const [b, position] of body.at) {
    if (expected) expect((expected.at.get(b)?.distanceTo(position) ?? Infinity) < 0.0005, "different rest pose");
    expect(motion.frames[0].turn.has(b), "unmapped bone");
  }
  if (expected) expect(body.at.size === expected.at.size, "different bone set");
  const springSetup = bakedSetup(json, o, n);
  const tracks = append(glb), animations = list(json.animations);
  const channels: Json[] = [], samplers: Json[] = [], occupied = new Set<string>();
  if (o.replace !== undefined) whole(o.replace, animations.length);
  const input = tracks.add(Float32Array.from(motion.frames, (_, i) => i / FPS), "SCALAR", true);
  const expectedTracks = o.measureTracks ? new Map<string, Float32Array>() : undefined;
  const channel = (node: number, path: "rotation" | "translation" | "weights", data: Float32Array) => {
    const id = node + "/" + path;
    expect(!occupied.has(id) && nodes[node], "duplicate target");
    occupied.add(id);
    expectedTracks?.set(id, data);
    const output = tracks.add(data, path === "rotation" ? "VEC4" : path === "translation" ? "VEC3" : "SCALAR");
    const sampler = samplers.push({ input, output, interpolation: "LINEAR" }) - 1;
    channels.push({ sampler, target: { node, path } });
  };
  const frames = motion.frames.map((f, i) => {
    const [x, z] = motion.way?.[i] ?? [0, 0];
    const delta = o.inPlace ? new T.Vector3(-x, 0, -z) : travel(motion, i / FPS);
    const at = new Map(f.at);
    at.set("hips", f.at.get("hips")!.clone().add(delta));
    return { at, turn: f.turn };
  });
  for (const track of clipOf(o.name, { frames }, body).tracks) {
    const [name, attribute] = track.name.split(".");
    channel(Number(name.slice(1)), attribute === "position" ? "translation" : "rotation", track.values);
  }
  const face = morphs(json, o, n);
  for (const [i, { values }] of face.groups) channel(i, "weights", values);
  for (const [i, values] of o.secondary ?? []) {
    expect(values.length === n * 4, "secondary length");
    channel(i, "rotation", values);
  }
  const extras = { studio: { version: 1, fps: FPS, scope: o.scope, loop: motion.loop, inPlace: o.inPlace,
    spring: springSetup ? "baked" : "runtime", springSetup, hits: motion.hits?.map((v) => v / FPS) ?? [] } };
  const index = o.replace ?? animations.length;
  animations[index] = { name: o.name, samplers, channels, extras };
  json.animations = animations;
  const bytes = tracks.file();
  const output = { bytes, index, samples: n, bones: body.at.size, skipped: face.skipped, morphs: face.groups.size };
  return { ...output, ...(expectedTracks && { parity: readTracks(bytes, index, n, expectedTracks) }) };
}

// Only the new, contiguous FLOAT accessors created above. This is a serialization comparison,
// not a claim about a different player's retargeting, expression drivers or physics.
function readTracks(bytes: Uint8Array, index: number, count: number, expected: Map<string, Float32Array>) {
  try {
    const glb = readGlb(bytes, MAX_BYTES);
    if (!glb) return null;
    const { bin, json } = glb;
    const animation = list(json.animations)[index];
    const accessors = list(json.accessors), views = list(json.bufferViews);
    const channels = list(animation.channels), samplers = list(animation.samplers);
    const tracks = new Map(expected);
    function values(id: unknown, size: number, length: number) {
      const a = accessors[whole(id, accessors.length)];
      const v = views[whole(a.bufferView, views.length)];
      expect(a.componentType === 5126 && a.count === length / size && a.type === (size === 1 ? "SCALAR" : "VEC" + size) &&
        !a.byteOffset && !a.sparse && !v.byteStride && v.buffer === 0 && v.byteLength === length * 4, "shape");
      return new Float32Array(bin.buffer, bin.byteOffset + whole(v.byteOffset, bin.byteLength, 0), length);
    }
    let maxDelta = 0, compared = 0, timeDelta = 0;
    const timed = new Set<unknown>();
    for (const channel of channels) {
      const sampler = samplers[whole(channel.sampler, samplers.length)];
      const { node, path } = object(channel.target);
      const key = String(node) + "/" + String(path);
      const ref = tracks.get(key);
      if (!ref || sampler.interpolation !== "LINEAR") return null;
      tracks.delete(key);
      const got = values(sampler.output, path === "rotation" ? 4 : path === "translation" ? 3 : 1, ref.length);
      for (let i = 0; i < got.length; i++) maxDelta = Math.max(maxDelta, Math.abs(got[i] - ref[i]));
      compared += ref.length;
      if (timed.has(sampler.input)) continue;
      timed.add(sampler.input);
      const seconds = values(sampler.input, 1, count);
      for (let j = 0; j < count; j++) timeDelta = Math.max(timeDelta, Math.abs(seconds[j] - j / FPS));
    }
    if (tracks.size || !compared || !Number.isFinite(maxDelta + timeDelta)) return null;
    return { compared, maxDelta, timeDelta };
  } catch { return null; }
}
