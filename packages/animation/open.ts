// A motion out of a file of another program: a VRM animation, a glTF (.glb, .gltf) or an FBX. What is in the file says which it is,
// not its name. Of a character that comes along only the skeleton and what its skin was made in are looked at: no picture and no mesh.
import * as T from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { openFbx } from "./fbx";
import { openMotion, SCOPES, type Filed, type Notes, type Unread } from "./file";
import { Broken, isJson, readGlb, TooBig, TooLong, type Json } from "./glb";
import { recordedOf, turnsAny } from "./recorded";
import type { Human } from "./human";
import { sourceOf, type Source } from "./source";
import { FPS } from "./text";

export interface Opened {
  /** It is a VRM animation already, and can be kept as it came. */
  vrma: boolean;
  /** The clips that move a person, in the order of the file; empty names stay empty. */
  clips: readonly { name: string; seconds: number }[];
  /** What the file says of its maker in passing, for the user to correct. */
  credit: Credit;
  /** What it says as a file of ours, which nobody corrects. */
  own?: Notes["rights"];
  /** What one of the clips does, free of the skeleton it was made for. */
  read(clip: number): Filed | Unread;
}
export type Credit = Pick<Notes["rights"], "author" | "source" | "licence">;
/** `parts`: something of it lies in other files beside it. `big`: more bytes than the page reads. `rest`: nothing in it says how
 *  its skeleton stands when nothing turns it. */
export interface Unopened extends Omit<Unread, "refused"> {
  refused: Unread["refused"] | "parts" | "big" | "rest";
}

/** Bytes of a file with a character in it, pictures and all. */
const BIGGEST = 2 ** 29;
const no = (refused: Unopened["refused"]): Unopened => ({ refused, missing: [] });
const words = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().slice(0, 300) : "");
const NOBODY = { author: "", source: "", licence: "" };

export async function openFile(bytes: Uint8Array): Promise<Opened | Unopened> {
  if (bytes.length > BIGGEST) return no("big");
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096));
  try {
    if (head.startsWith("glTF")) return await ofGlb(bytes);
    if (head.startsWith("Kaydara FBX Binary") || /FBXHeaderExtension|; FBX \d/.test(head)) {
      const { root, clips } = openFbx(bytes);
      return ofScene(root, clips, NOBODY);
    }
    if (/^(\xEF\xBB\xBF)?\s*\{/.test(head)) return await ofGltf(JSON.parse(new TextDecoder().decode(bytes)) as unknown);
    return no("format");
  } catch (e) {
    // The loaders of three.js throw all kinds of errors at a file that does not hold what it says.
    console.info("a motion file could not be read:", e);
    return no(e instanceof TooLong ? "long" : e instanceof TooBig ? "big" : "broken");
  }
}

// ---- glTF -------------------------------------------------------------------------------------------------------------
async function ofGlb(bytes: Uint8Array): Promise<Opened | Unopened> {
  const { json, bin } = readGlb(bytes, BIGGEST)!;
  if (isJson(json.extensions) && "VRMC_vrm_animation" in json.extensions) {
    const is = openMotion(bytes);
    if ("refused" in is) return is;
    return { vrma: true, clips: [{ name: "", seconds: (is.recorded.frames.length - 1) / FPS }], credit: { ...NOBODY, author: is.credit }, own: is.notes.rights, read: () => is };
  }
  return ofGltf(json, bin);
}
const listOf = (x: unknown) => (Array.isArray(x) ? x.filter(isJson) : []);
/** What of a file is not asked for: what it looks like. */
const LOOKS = ["meshes", "materials", "textures", "images", "samplers", "cameras"];
/** How numbers may lie in it. Everything else that a file wants of its reader is about its looks. */
const PACKED = ["EXT_meshopt_compression", "KHR_mesh_quantization"];

/** The numbers lie in the file, or as letters in its text, or in files beside it, of which the page knows nothing. What is read
 *  after this has one buffer, which is ours: nothing that a file says of its buffers comes through, and no address in it is asked. */
async function ofGltf(json: unknown, inside?: Uint8Array): Promise<Opened | Unopened> {
  if (!isJson(json) || !isJson(json.asset)) return no("format");
  const buffers = Array.isArray(json.buffers) ? (json.buffers as unknown[]) : [],
    uris = buffers.map((buffer) => (isJson(buffer) ? buffer.uri : null));
  if (uris.some((uri) => typeof uri === "string" && !uri.startsWith("data:"))) return no("parts");
  const parts = uris.map((uri, i) => {
      if (typeof uri === "string") return Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (letter) => letter.charCodeAt(0));
      if (uri !== undefined || i || !inside) throw new Broken("buffer");
      return inside;
    }),
    // Each begins where any kind of number may begin.
    from = parts.map((_, i) => parts.slice(0, i).reduce((sum, { length }) => sum + Math.ceil(length / 8) * 8, 0)),
    bin = new Uint8Array(parts.length ? from[parts.length - 1] + parts[parts.length - 1].length : 0),
    /** The same place in the one buffer they all make. */
    moved = (view: Json): Json => {
      const at = from[view.buffer as number];
      if (at === undefined) throw new Broken("buffer");
      return { ...view, buffer: 0, byteOffset: ((view.byteOffset as number | undefined) ?? 0) + at };
    };
  parts.forEach((part, i) => bin.set(part, from[i]));
  const packed = (x: unknown) => (Array.isArray(x) ? x.filter((name) => PACKED.includes(name as string)) : []),
    bare: Json = {
      ...Object.fromEntries(Object.entries(json).filter(([key]) => !LOOKS.includes(key))),
      buffers: [{ byteLength: bin.length }],
      bufferViews: listOf(json.bufferViews).map((view) => {
        const is = isJson(view.extensions) && view.extensions.EXT_meshopt_compression;
        // Of a packed one the buffer beside it is a stand-in for readers that cannot unpack: it may be missing.
        return isJson(is) ? { ...view, buffer: 0, extensions: { EXT_meshopt_compression: moved(is) } } : { ...moved(view), extensions: undefined };
      }),
      extensions: undefined,
      extensionsUsed: packed(json.extensionsUsed),
      extensionsRequired: packed(json.extensionsRequired),
      nodes: listOf(json.nodes).map(({ mesh: _, camera: __, extensions: ___, ...node }) => node),
    },
    // Whatever is still an address leads nowhere.
    nowhere = new T.LoadingManager().setURLModifier(() => "data:,"),
    gltf = await new GLTFLoader(nowhere).setMeshoptDecoder(MeshoptDecoder).parseAsync(glbOf(bare, bin), "");
  // A skin says how the character stood when it was made, which is not always how it lies in the file. This one covers nothing.
  for (const i of listOf(json.skins).keys()) {
    const skin = new T.SkinnedMesh();
    skin.visible = false;
    skin.skeleton = (await gltf.parser.getDependency("skin", i)) as T.Skeleton;
    gltf.scene.add(skin);
  }
  const { extras, copyright } = json.asset,
    says = isJson(extras) ? extras : {},
    credit = { author: words(says.author) || words(copyright), source: words(says.source), licence: words(says.license) };
  return ofScene(gltf.scene, gltf.animations, credit);
}
/** The two parts of a glTF binary as one file again. */
function glbOf(json: Json, bin: Uint8Array): ArrayBuffer {
  const text = new TextEncoder().encode(JSON.stringify(json)),
    wide = Math.ceil(text.length / 4) * 4,
    long = Math.ceil(bin.length / 4) * 4,
    out = new Uint8Array(28 + wide + long),
    view = new DataView(out.buffer);
  [0x46546c67, 2, out.length, wide, 0x4e4f534a].forEach((x, i) => view.setUint32(i * 4, x, true));
  out.fill(32, 20, 20 + wide).set(text, 20);
  view.setUint32(20 + wide, long, true);
  view.setUint32(24 + wide, 0x004e4942, true);
  out.set(bin, 28 + wide);
  return out.buffer;
}

// ---- Both -------------------------------------------------------------------------------------------------------------
function ofScene(root: T.Object3D, all: readonly T.AnimationClip[], credit: Opened["credit"]): Opened | Unopened {
  const source = sourceOf(root);
  if ("refused" in source) return source;
  const clips = all.filter((clip) => turnsAny(source, clip)).map(fromStart);
  if (!clips.length) return no("clip");
  if (clips.some((clip) => caught(source, clip))) return no("rest");
  return {
    vrma: false,
    clips: clips.map(({ name, duration }) => ({ name: words(name), seconds: duration })),
    credit,
    read(i) {
      const recorded = recordedOf(source, clips[i]);
      return "refused" in recorded ? recorded : { recorded, notes: { rights: { scope: SCOPES[0], ...NOBODY } }, credit: "" };
    },
  };
}
/** Without a skin only the way the bones lie in the file says how they rest. Blender leaves them there as they were on the frame
 *  of the export, in the middle of a step: such a pose is a moment of the clip, with its knees and elbows bent. */
function caught({ root, nodes }: Source, clip: T.AnimationClip): boolean {
  let skin = false;
  root.traverse((o) => void (skin ||= !!(o as T.SkinnedMesh).isSkinnedMesh));
  if (skin) return false;
  const at = (bone: Human) => new T.Vector3().setFromMatrixPosition(nodes.get(bone)!.matrixWorld),
    bent = ["left", "right"].some((side) =>
      [["UpperLeg", "LowerLeg", "Foot"], ["UpperArm", "LowerArm", "Hand"]].some((limb) => {
        const [a, b, c] = limb.map((part) => at((side + part) as Human));
        return b.clone().sub(a).angleTo(c.sub(b)) > 12 * T.MathUtils.DEG2RAD;
      }),
    );
  if (!bent) return false;
  const people = new Set<T.Object3D>(nodes.values()),
    turned = clip.tracks.flatMap((track) => {
      const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(track.name),
        node = propertyName === "quaternion" ? (T.PropertyBinding.findNode(root, nodeName) as T.Object3D | null) : null;
      return node && people.has(node) ? [{ node, track, turn: (track as unknown as { createInterpolant(): T.Interpolant }).createInterpolant() }] : [];
    }),
    times = turned.reduce<ArrayLike<number>>((most, { track }) => (track.times.length > most.length ? track.times : most), []),
    q = new T.Quaternion();
  return Array.from(times).some((time) => turned.every(({ node, turn }) => q.fromArray(turn.evaluate(time) as ArrayLike<number>).normalize().angleTo(node.quaternion) < 2 * T.MathUtils.DEG2RAD));
}
/** Many programs count their frames from 1, so that nothing happens until the first key. */
function fromStart(clip: T.AnimationClip) {
  const moving = clip.tracks.filter(({ times }) => times.length > 1),
    first = moving.reduce((least, { times }) => Math.min(least, times[0]), Infinity);
  if (!(first > 0 && first < Infinity)) return clip;
  const tracks = clip.tracks.map((track) => {
    const moved = track.clone();
    moved.times = moved.times.map((time) => Math.max(0, time - first));
    return moved;
  });
  return new T.AnimationClip(clip.name, -1, tracks);
}
