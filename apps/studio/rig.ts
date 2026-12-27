// The studio's rig inspector: the subject's skins and joints, its blendshapes, a skeleton overlay, sockets, the material
// modes (Gốc, Wireframe, Đất sét, Trọng số, Xương chi phối) and the gaze. It reads the scene graph and never changes the game's
// own materials: a mode is a second mesh hung on each of the model's, on the same geometry and skeleton, drawn over the body
// (the weights) or in its place (the wireframe and the clay take the body off every layer while they are on). Blendshape
// overrides are applied before each draw (render hook rig.hold, apps/studio/renderhooks.ts), after the game has posed the frame.
// Every mode is changed in one place, setMode(): what it draws is compiled first (warm()), while the stage goes on
// as it was, and is then there from one frame to the next. Wireframe and clay are for every model, the weights for one with bones.
// See docs/studio/guide.md (modes, gaze, blendshape groups, the warm compile).
// Studio v2 L6: a blendshape row is a apps/studio/ui/field.ts numberField (slider, number box, reset), and every hold goes
// through the history (apps/studio/ui/history.ts); letting one go writes back the value it had when it was first held.
import { t } from "./lang";
import * as T from "three";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h, uid } from "./ui/dom";
import { button, offWhy, TOOL } from "./ui/button";
import { numberField, pressed, selectField } from "./ui/field";
import { history } from "./ui/history";
import { effect, every, signal, type Read } from "./ui/store";
import { int } from "./ui/table";
import { tokenColour } from "./ui/token-colour";
import { icon, type IconName } from "./ui/icons";
import { filteredFolds, rowFilter, rowWords } from "./ui/rowfilter";
import type { Shot } from "./stagekit/shots";
import { toast } from "./toast";
import type { CharacterEntry } from "./characters/registry";
import { clayOf, noSurface, nothing } from "./characters/clay";
import { isAway } from "./characters/away";
import { isEdge, isStudio, markStudio } from "./characters/model";

interface Skin {
  mesh: T.SkinnedMesh;
  skeleton: T.Skeleton;
}
export interface RigInfo {
  skeletons: { root: string; joints: number; meshes: string[] }[];
  meshes: { name: string; vertices: number; triangles: number; joints: number; morphs: string[] }[];
}
/** Gốc (the game's own look), Wireframe, Đất sét (one matt colour under one light), Trọng số (one bone's weights), Xương chi
 *  phối (each vertex in its leading bone's colour). */
export type RigMode = "base" | "wire" | "clay" | "weight" | "segment";
const MODES: [RigMode, string, string][] = [
  ["base", t("Original"), t("The game's materials")],
  ["wire", "Wireframe", t("The model's triangles in place of its surface")],
  ["clay", t("Clay"), t("One matt colour under one light, to see the form alone; it stays on for the next item")],
  ["weight", t("Weights"), t("Colours one bone's skin weights")],
  ["segment", t("Leading bone"), t("Each vertex has the colour of the bone that leads it")],
];
const isMode = (m: unknown): m is RigMode => MODES.some(([x]) => x === m);
const nameOf = (m: RigMode) => MODES.find(([x]) => x === m)![1];
/** A mode that shows bones. */
const ofBones = (m: RigMode) => m === "weight" || m === "segment";
/** What the rig needs from the Studio beyond the scene. */
export interface RigHost {
  canvas: HTMLCanvasElement;
  /** The subject's facing (yaw, radians), for where the gaze target starts. */
  facing(): number;
  /** The book entry of the item on stage (apps/studio/characters/registry.ts), for its gaze bones. */
  entry(): CharacterEntry | undefined;
  /** The picture's cell: the ring of Hướng nhìn lies on it, so a page over the picture covers the ring too. */
  cell: HTMLElement;
  /** Every mesh of the item on stage, with a skeleton or not (./characters/model.ts meshesOf). */
  meshes(): T.Mesh[];
  /** Why the item on stage is not there, in words: its file did not come. Empty while it is, or is on its way. */
  missing(): string;
  /** The model is still on its way, or put away for now: what it has is not known yet. */
  waits(): boolean;
  /** The camera's angle now: the button of the blendshapes turns between the face and the whole body. */
  shot(): Shot;
  /** Show the tab. */
  open(): void;
}
export interface GazeReading {
  head: string;
  /** Degrees from where the head points to the target: across (+ her left), up, and in all. */
  yaw: number;
  pitch: number;
  off: number;
  target: number[];
}

const SOCKET = /hand|weapon|socket|grip|tip|attach|holster|sheath/i;
// Finger joints are not sockets.
const FINGER = /(index|middle|ring|pinky|little|thumb)\d/i;
// Blendshape groups by name: mắt, miệng, mày, then the rest. "eyebrow" is a brow, so brows are tested first.
const FACE: [string, RegExp][] = [
  [t("Brows"), /brow/i],
  [t("Eyes"), /eye|blink|wink|lid|look/i],
  [t("Mouth"), /mouth|jaw|lip|smile|smirk|purse|stretch|frown|cheek|^(ea_)?(a|i|u|e|o|aa|ih|ou|ee|oh)$/i],
];
const FACE_ORDER = [t("Eyes"), t("Mouth"), t("Brows"), t("Other")];
const faceGroup = (name: string) => FACE.find(([, re]) => re.test(name))?.[0] ?? t("Other");
const DEG = 180 / Math.PI;
/** So many blendshapes have a box to find one in. */
const ENOUGH = 8;

const weightVertex = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform float uBone;
uniform float uMode;
varying float vW;
varying vec3 vSeg;
vec3 hue(float i) {
  return 0.55 + 0.45 * cos(6.2831 * (fract(i * 0.6180339) + vec3(0.0, 0.33, 0.67)));
}
float of(float idx, float w) { return abs(idx - uBone) < 0.5 ? w : 0.0; }
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vW = of(skinIndex.x, skinWeight.x) + of(skinIndex.y, skinWeight.y) + of(skinIndex.z, skinWeight.z) + of(skinIndex.w, skinWeight.w);
  float top = skinIndex.x;
  float best = skinWeight.x;
  if (skinWeight.y > best) { best = skinWeight.y; top = skinIndex.y; }
  if (skinWeight.z > best) { best = skinWeight.z; top = skinIndex.z; }
  if (skinWeight.w > best) { best = skinWeight.w; top = skinIndex.w; }
  vSeg = hue(top);
}`;
const weightFragment = /* glsl */ `
uniform float uMode;
varying float vW;
varying vec3 vSeg;
void main() {
  // Weight: dark blue at 0 through green to red at 1. Mode 1: each vertex in the colour of the bone that leads it.
  vec3 heat = vW <= 0.001 ? vec3(0.08, 0.1, 0.18) : mix(mix(vec3(0.1, 0.35, 1.0), vec3(0.2, 0.9, 0.3), smoothstep(0.0, 0.5, vW)), vec3(1.0, 0.2, 0.1), smoothstep(0.5, 1.0, vW));
  gl_FragColor = vec4(uMode > 0.5 ? vSeg : heat, 1.0);
}`;

/** `shown`: the drawer section is on screen; `stage`: the subject on stage changed (apps/studio/studio.ts). */
export function studioRig(scene: T.Scene, pane: HTMLElement, near: () => T.Vector3, key: () => string, shown: Read<boolean>, stage: Read<string>, host: RigHost) {
  let skins: Skin[] = [];
  let seenKey = "";
  /** The skins last found, and the item they are of. */
  let body: { key: string; skins: Skin[] } = { key: "", skins };
  const helpers: T.Object3D[] = [];
  let skeletonOn = false,
    socketsOn = false,
    gazeOn = false,
    mode: RigMode = "base";
  // Kept for the page's life: their programs stay linked once warm() has compiled them.
  const weight = new T.ShaderMaterial({
    vertexShader: weightVertex,
    fragmentShader: weightFragment,
    uniforms: { uBone: { value: 0 }, uMode: { value: 0 } },
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  const wire = new T.MeshBasicMaterial({ name: "studio_wire", color: tokenColour("--st-ink-wire"), wireframe: true });
  // One line material for the skeleton, the sockets and the gaze ray (the helpers' own, made shared).
  const lines = new T.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, toneMapped: false, transparent: true });
  /** What the mode that is on draws, by the mesh it hangs on. */
  const overlays = new Map<T.Mesh, T.Mesh>();
  // Bodies something stands in for: the layers they were on, and the material they had.
  const bodies = new Map<T.Mesh, { layers: number; material: T.Mesh["material"] }>();
  /** Another mode than Gốc is asked for: only then is the stage looked at for what came since. */
  const worn = signal(false);
  // mesh -> blendshape index -> value held over the game's.
  const held = new Map<T.Mesh, Map<number, number>>();
  // mesh -> blendshape index -> its value before it was first held.
  const orig = new Map<T.Mesh, Map<number, number>>();
  // The rows on the list, by "mesh|shape", for an undo to show its value.
  const rows = new Map<string, ReturnType<typeof numberField>>();

  // The renderer, camera and target of the last frame (for the compile and the gaze handle).
  let device: { r: T.WebGLRenderer; camera: T.Camera; target: T.WebGLRenderTarget | null } | null = null;
  const seen: (() => void)[] = [];

  /** The visible skins whose root stands near the subject (within 12 m: a model still loading is not someone else's). None while
   *  the item is put away: who stands there then is no item (the model of Xưởng nhân vật). */
  function find() {
    if (host.waits()) return [];
    const at = near(),
      p = new T.Vector3(),
      all: (Skin & { d: number })[] = [];
    scene.traverseVisible((o) => {
      const m = o as T.SkinnedMesh;
      // A mesh off every layer is hidden too (a rig that runs hidden to drive another body).
      if (!m.isSkinnedMesh || !m.skeleton || isStudio(m) || !(m.layers.mask || bodies.has(m))) return;
      m.skeleton.bones[0].getWorldPosition(p);
      all.push({ mesh: m, skeleton: m.skeleton, d: Math.hypot(p.x - at.x, p.z - at.z) });
    });
    const best = Math.min(...all.map((s) => s.d));
    if (!(best < 12)) return [];
    return all.filter((s) => s.d < best + 2.5).map(({ mesh, skeleton }) => ({ mesh, skeleton }));
  }
  function refresh(force = false) {
    const k = key();
    // With no skin found yet (HIYUKI or a local model still loading), look again.
    if (!force && k === seenKey && (skins.length || !find().length)) return;
    seenKey = k;
    const on = [skeletonOn, socketsOn, gazeOn] as const,
      was = mode;
    clear();
    skins = find();
    if (skins.length) body = { key: k, skins };
    letGo(skins);
    [skeletonOn, socketsOn, gazeOn] = [false, false, false];
    findHead();
    void warm();
    if (on[0]) setSkeleton(true);
    if (on[1]) setSockets(true);
    if (on[2]) setGaze(true);
    setMode(was);
    draw();
  }
  /** Every blendshape held on a mesh that is not one of `stay` goes back to the value it had. The same body read again keeps
   *  its own: they were forgotten there and yet stayed on the face, with no button to give them back. */
  function letGo(stay: Skin[] = []) {
    for (const m of [...orig.keys()]) {
      if (stay.some((s) => s.mesh === m)) continue;
      for (const i of [...(held.get(m)?.keys() ?? [])]) set(m, i, null);
      held.delete(m);
      orig.delete(m);
    }
  }
  const skeletons = () => [...new Set(skins.map((s) => s.skeleton))];
  /** What the item's clips move. Nothing is drawn on an item that is put away, but its clips are measured all the same
   *  (Quét tất cả from Xưởng nhân vật): its skins are the ones it had, as long as they are in the scene. */
  function moved() {
    if (skins.length || body.key !== key()) return skins;
    return body.skins.filter(({ mesh }) => {
      let top: T.Object3D = mesh;
      while (top.parent) top = top.parent;
      return top === scene;
    });
  }

  function info(): RigInfo {
    return {
      skeletons: skeletons().map((k) => ({
        root: k.bones[0]?.name ?? "",
        joints: k.bones.length,
        meshes: skins.filter((s) => s.skeleton === k).map((s) => s.mesh.name),
      })),
      meshes: skins.map(({ mesh }) => ({
        name: mesh.name,
        vertices: mesh.geometry.attributes.position.count,
        triangles: Math.round((mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3),
        joints: mesh.skeleton.bones.length,
        morphs: Object.keys(mesh.morphTargetDictionary ?? {}),
      })),
    };
  }

  function clear() {
    setGaze(false);
    for (const h of helpers) {
      h.removeFromParent();
      (h as T.LineSegments).geometry?.dispose();
    }
    helpers.length = 0;
    dropOverlays();
  }
  function dropOverlays() {
    for (const o of overlays.values()) o.removeFromParent();
    overlays.clear();
    for (const [b, was] of bodies) {
      b.layers.mask = was.layers;
      delete b.userData.studioHidden;
    }
    bodies.clear();
  }
  /** A mesh on the body's own geometry, skeleton and blendshapes, in another material. */
  function overlay(mesh: T.Mesh, material: T.Mesh["material"], name: string) {
    const skin = mesh as T.SkinnedMesh;
    // The Studio's own (U0.1): the Sổ nhân vật, Vật liệu, LOD, find() and the GPU memory leave it out.
    let o: T.Mesh;
    if (skin.isSkinnedMesh) {
      const s = new T.SkinnedMesh(mesh.geometry, material);
      s.bindMode = skin.bindMode;
      s.bind(skin.skeleton, skin.bindMatrix);
      o = s;
    } else if ((mesh as T.InstancedMesh).isInstancedMesh) o = new T.InstancedMesh(mesh.geometry, material, 0);
    else o = new T.Mesh(mesh.geometry, material);
    o.name = `${mesh.name} (${name})`;
    o.frustumCulled = mesh.frustumCulled;
    // Read from the body each time, as the game may change them while this is drawn: its shape, how many there are and how far
    // they reach (measured once for both), and its blendshapes, so the face lines up.
    const body = mesh as unknown as Record<string, unknown>;
    for (const k of ["geometry", "count", "instanceMatrix", "boundingSphere", "morphTargetInfluences", "morphTargetDictionary"])
      if (k in body) Object.defineProperty(o, k, { get: () => body[k], set: (v) => (body[k] = v) });
    o.renderOrder = mesh.renderOrder + 1;
    return markStudio(o);
  }
  const meshes = () => [...new Set([...skins.map((s) => s.mesh as T.Mesh), ...host.meshes()])];
  const light = (m: T.Mesh) => [m.material].flat().every(noSurface);
  /** What the wireframe and the clay stand in for: every surface of the item. */
  const surfaces = () => meshes().filter((m) => (bodies.get(m)?.layers ?? m.layers.mask) & 1 && !light(m));
  /** What the weights lie on: every skin on the item's bones, those of its other levels of detail too. */
  function weighed() {
    const own = new Set(skeletons());
    return meshes().filter((m) => own.has((m as T.SkinnedMesh).skeleton));
  }
  const clayFor = (m: T.Mesh) => (Array.isArray(m.material) ? m.material.map(clayOf) : clayOf(m.material));
  /** What draws in a mesh's place or over it, without the parts that are put away (./characters/hidden.ts) and, then, their
   *  drawn edges: one material for the whole mesh would show them. */
  function without(m: T.Mesh, by: T.Mesh["material"]): T.Mesh["material"] {
    const own = [m.material].flat();
    if (!own.some(isAway)) return by;
    const list = own.map((x, i) => (isAway(x) || isEdge(x) ? nothing : [by].flat()[Array.isArray(by) ? i : 0]));
    return Array.isArray(m.material) ? list : list[0];
  }
  function skeletonHelper(k: T.Skeleton) {
    const h = markStudio(new T.SkeletonHelper(k.bones[0]));
    (h.material as T.Material).dispose();
    h.material = lines;
    h.renderOrder = 999;
    return h;
  }
  function axes() {
    const a = markStudio(new T.AxesHelper(0.12));
    (a.material as T.Material).dispose();
    a.material = lines;
    a.renderOrder = 999;
    return a;
  }
  /** What draws `mode` now, in one step: no frame is without the body. */
  function wear() {
    dropOverlays();
    if (mode === "base") return;
    if (ofBones(mode)) {
      weight.uniforms.uMode.value = mode === "segment" ? 1 : 0;
      for (const mesh of weighed()) {
        const o = overlay(mesh, without(mesh, weight), t("weights"));
        mesh.add(o);
        overlays.set(mesh, o);
      }
      return;
    }
    for (const mesh of surfaces()) {
      // In the body's place, and hung on it: it goes where the body goes and hides when the body does.
      const o = overlay(mesh, without(mesh, mode === "wire" ? wire : clayFor(mesh)), mode === "wire" ? "wireframe" : "clay");
      if (mode === "clay") {
        // The body's shadow, from the same outline.
        o.castShadow = mesh.castShadow;
        o.customDepthMaterial = mesh.customDepthMaterial;
        o.customDistanceMaterial = mesh.customDistanceMaterial;
        o.renderOrder = mesh.renderOrder;
      }
      o.layers.mask = mesh.layers.mask;
      bodies.set(mesh, { layers: mesh.layers.mask, material: mesh.material });
      // Hidden by the Studio, not by the game: the readers still count the body, not what stands in for it.
      mesh.userData.studioHidden = true;
      mesh.layers.mask = 0;
      mesh.add(o);
      overlays.set(mesh, o);
    }
  }
  /** What was asked for last; an earlier wish that is still being compiled is dropped. */
  let turn = 0,
    there: Promise<void> = Promise.resolve();
  /** Why the item is not seen in `m`, in words: it has no bones, or draws itself. Empty when it is, or while that is not known. */
  function unseen(m: RigMode) {
    if (m === "base" || host.waits() || (ofBones(m) ? skins : host.meshes()).length) return "";
    return host.missing() || (ofBones(m) ? t("This item has no skeleton") : t("The Studio cannot change how this item is drawn"));
  }
  /** The one way from a mode to another; Gốc in place of the weights of an item without bones. The buttons and the state say the
   *  new one at once; the stage follows as soon as nothing of it is left to compile, which is at once when it was compiled before. */
  function setMode(m: RigMode) {
    if (ofBones(m) && unseen(m)) m = "base";
    mode = m;
    worn.set(m !== "base");
    const mine = ++turn;
    if (m === "base" || !cold().length) return wear();
    there = warm().then(() => void (mine === turn && wear()));
  }
  /** The clay of a body is another one now: its own code faded it, hid it or brought it back. */
  function faded(m: T.Mesh) {
    const worn = [overlays.get(m)!.material].flat();
    return [without(m, clayFor(m))].flat().some((c, i) => c !== worn[i]);
  }
  /** While a mode is on: a model that came since, and what it hung on itself or changed, is drawn in it too. */
  function follow() {
    refresh();
    if (ofBones(mode)) return weighed().some((m) => !overlays.has(m)) ? setMode(mode) : undefined;
    // One that is drawn in it and no surface any more, as its own code made it only light, has its own look back.
    if (surfaces().some((m) => bodies.get(m)?.material !== m.material || (mode === "clay" && faded(m))) || [...bodies.keys()].some(light)) setMode(mode);
  }
  every(worn, follow, 150);
  function setSkeleton(on: boolean) {
    skeletonOn = on;
    for (const h of helpers.filter((h) => h.userData.lab === "skeleton")) {
      h.removeFromParent();
      (h as T.SkeletonHelper).geometry.dispose();
    }
    helpers.splice(0, helpers.length, ...helpers.filter((h) => h.userData.lab !== "skeleton"));
    if (!on) return;
    for (const k of skeletons()) {
      const h = skeletonHelper(k);
      h.userData.lab = "skeleton";
      scene.add(h);
      helpers.push(h);
    }
  }
  function sockets() {
    return skeletons().flatMap((k) => k.bones.filter((b) => SOCKET.test(b.name) && !FINGER.test(b.name)));
  }
  function setSockets(on: boolean) {
    socketsOn = on;
    for (const h of helpers.filter((h) => h.userData.lab === "socket")) {
      h.removeFromParent();
      (h as T.AxesHelper).geometry.dispose();
    }
    helpers.splice(0, helpers.length, ...helpers.filter((h) => h.userData.lab !== "socket"));
    if (!on) return;
    for (const b of sockets()) {
      const a = axes();
      a.userData.lab = "socket";
      // In the bone's own space, so it follows the hand; its scale undone so every socket reads the same size.
      b.add(a);
      const s = new T.Vector3();
      b.getWorldScale(s);
      a.scale.setScalar(1 / Math.max(1e-4, s.x));
      helpers.push(a);
    }
  }

  // ---- Gaze -------------------------------------------------------------------
  // A ray from the head bone to a target dragged in the viewport, and how far off the head's own line the target is. The
  // head's line is the model's +Z at bind (glTF faces +Z), carried by the head bone: the rotation of its inverse bind
  // matrix takes it into the bone's own space.
  let head: T.Object3D | null = null;
  const headLine = new T.Vector3(0, 0, 1);
  const target = new T.Vector3();
  let ray: T.LineSegments | null = null;
  let handle: HTMLElement | null = null;
  let reading: GazeReading | null = null;
  const gp = new T.Vector3(),
    gf = new T.Vector3(),
    gd = new T.Vector3();
  function findHead() {
    head = null;
    const want = host.entry()?.gaze?.head;
    const name = want ? T.PropertyBinding.sanitizeNodeName(want) : null;
    for (const k of skeletons()) {
      const i = k.bones.findIndex((b) => (name ? b.name === name : /head$/i.test(b.name)));
      if (i < 0) continue;
      head = k.bones[i];
      headLine.set(0, 0, 1).applyMatrix4(new T.Matrix4().extractRotation(k.boneInverses[i])).normalize();
      break;
    }
  }
  function aimDefault() {
    if (!head) return;
    head.getWorldPosition(target);
    const y = host.facing();
    target.add(gd.set(Math.sin(y), 0, Math.cos(y)).multiplyScalar(1.5));
  }
  function setGaze(on: boolean) {
    gazeOn = on && !!head;
    if (ray) {
      ray.removeFromParent();
      ray.geometry.dispose();
      helpers.splice(helpers.indexOf(ray), 1);
      ray = null;
    }
    handle?.remove();
    handle = null;
    reading = null;
    if (!gazeOn) return;
    aimDefault();
    ray = gazeLines();
    ray.userData.lab = "gaze";
    scene.add(ray);
    helpers.push(ray);
    handle = gazeHandle();
    // First, so that whatever else lies on the picture lies over it.
    host.cell.prepend(handle);
  }
  /** The ray and a cross at the target: four segments, yellow. */
  function gazeLines() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(8 * 3), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(8 * 3).fill(1).map((v, i) => (i % 3 === 2 ? 0.2 : v)), 3));
    const l = markStudio(new T.LineSegments(g, lines));
    l.frustumCulled = false;
    l.renderOrder = 999;
    return l;
  }
  function gazeHandle() {
    const el = h("div", { data: { hook: "gaze-ring" }, class: "rig-gaze-handle", title: t("Drag to move the point it looks at"), "aria-hidden": "true" });
    let id = -1;
    const plane = new T.Plane(),
      caster = new T.Raycaster(),
      hit = new T.Vector3();
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      id = e.pointerId;
      el.setPointerCapture(id);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id || !device) return;
      const r = host.canvas.getBoundingClientRect(),
        cam = device.camera;
      caster.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam);
      plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(gd), target);
      if (caster.ray.intersectPlane(plane, hit)) target.copy(hit);
    });
    const up = (e: PointerEvent) => e.pointerId === id && (id = -1);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return el;
  }
  /** After the game posed the frame: the ray, the reading, the handle over the target. */
  function gazeFrame() {
    if (!gazeOn || !head || !ray) return;
    head.getWorldPosition(gp);
    gf.copy(headLine).transformDirection(head.matrixWorld);
    gd.subVectors(target, gp).normalize();
    const p = ray.geometry.attributes.position as T.BufferAttribute,
      c = 0.05;
    const pts = [gp, target, [target.x - c, target.y, target.z], [target.x + c, target.y, target.z], [target.x, target.y - c, target.z], [target.x, target.y + c, target.z], [target.x, target.y, target.z - c], [target.x, target.y, target.z + c]];
    pts.forEach((v, i) => (Array.isArray(v) ? p.setXYZ(i, v[0], v[1], v[2]) : p.setXYZ(i, v.x, v.y, v.z)));
    p.needsUpdate = true;
    let yaw = (Math.atan2(gd.x, gd.z) - Math.atan2(gf.x, gf.z)) * DEG;
    yaw = ((((yaw + 180) % 360) + 360) % 360) - 180;
    const pitch = (Math.asin(T.MathUtils.clamp(gd.y, -1, 1)) - Math.asin(T.MathUtils.clamp(gf.y, -1, 1))) * DEG;
    const off = gf.angleTo(gd) * DEG;
    reading = { head: head.name, yaw: +yaw.toFixed(1), pitch: +pitch.toFixed(1), off: +off.toFixed(1), target: target.toArray().map((v) => +v.toFixed(3)) };
    // The readout: two text nodes, written only when the rounded numbers change.
    const a = t("{yaw}° across · {pitch}° up or down · {off}° off", { yaw: reading.yaw, pitch: reading.pitch, off: reading.off });
    if (gazeText.data !== a) gazeText.data = a;
    if (handle && device) {
      const s = gd.copy(target).project(device.camera),
        r = host.canvas.getBoundingClientRect();
      const v = s.z < 1 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1 ? `translate(${(r.left + ((s.x + 1) / 2) * r.width).toFixed(0)}px, ${(r.top + ((1 - s.y) / 2) * r.height).toFixed(0)}px)` : "translate(-99px, -99px)";
      if (handle.style.transform !== v) handle.style.transform = v;
    }
  }

  // ---- Compile once per subject -------------------------------------------------
  let ready: Promise<void> = Promise.resolve();
  // Each mesh with what its overlays were asked for, and what they are compiled for (needs()).
  const asked = new WeakMap<T.Mesh, string>(),
    done = new WeakMap<T.Mesh, string>();
  /** What of the stage is part of every program, also of one that is not lit: its fog, and how many lights of each kind. */
  function air() {
    const lights: string[] = [];
    scene.traverseVisible((o) => void ((o as T.Light).isLight && lights.push(o.type + o.castShadow)));
    return [scene.fog ? "isFogExp2" in scene.fog : "", ...lights.sort()].join();
  }
  const needs = (m: T.Mesh, air: string) => [air, ...[clayFor(m)].flat().map((c) => c.uuid)].join();
  function cold(by = done) {
    const now = air();
    return surfaces().filter((m) => by.get(m) !== needs(m, now));
  }
  /** Programs that never said they are linked: they are waited for once. */
  const silent = new WeakSet<object>();
  const later = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  /** Compile every overlay of the subject now, hidden, into the target the game draws to: no toggle links a program after.
   *  A subject that finished loading under the same item is compiled then. One that fails is said in the console and holds up
   *  no other. */
  function warm() {
    const list = cold(asked),
      ks = skeletons();
    if (!list.length) return ready;
    const now = air();
    for (const m of list) asked.set(m, needs(m, now));
    ready = ready.then(async () => {
      if (!device) await new Promise<void>((resolve) => seen.push(resolve));
      // Out of the frame being drawn.
      await later();
      const group = new T.Group();
      for (const mesh of list) {
        if ((mesh as T.SkinnedMesh).isSkinnedMesh) group.add(overlay(mesh, weight, "warm"));
        for (const m of new Set([wire, ...[clayFor(mesh)].flat()])) if (m.visible && !noSurface(m)) group.add(overlay(mesh, m, "warm"));
      }
      if (ks[0]) group.add(skeletonHelper(ks[0]));
      group.add(axes(), gazeLines());
      const { r, camera, target: into } = device!;
      // As they stand now: what changes from here on is asked for again.
      const then = air(),
        made = list.map((m) => [m, needs(m, then)] as const);
      const was = r.getRenderTarget();
      r.setRenderTarget(into);
      r.compile(group, camera, scene);
      r.setRenderTarget(was);
      // Not compileAsync: its wait never ends once a material is let go under it, as the clay of a model taken away is, and it
      // knows the last program of a material only, which has several (for a skin, for a plain mesh). A link that is never said
      // to be done holds up one frame after this, and no other mode or item.
      const linking = () => (r.info.programs ?? []).filter((p) => !silent.has(p) && !(p as unknown as { isReady(): boolean }).isReady());
      for (const end = performance.now() + 10000; performance.now() < end && linking().length; ) await later(10);
      for (const p of linking()) silent.add(p);
      group.traverse((o) => {
        if (!(o as T.Mesh).isMesh) (o as T.LineSegments).geometry?.dispose();
      });
      group.clear();
      for (const [m, key] of made) done.set(m, key);
    }).catch((e) => console.warn("material modes not compiled:", e));
    return ready;
  }

  /** Hold or let go of one blendshape, with no history (the history's undo and redo come here). */
  function set(m: T.Mesh, i: number, value: number | null) {
    let h = held.get(m),
      o = orig.get(m);
    if (value === null) {
      if (h?.has(i) && m.morphTargetInfluences && o?.has(i)) m.morphTargetInfluences[i] = o.get(i)!;
      h?.delete(i);
      o?.delete(i);
    } else {
      if (!h) held.set(m, (h = new Map()));
      if (!o) orig.set(m, (o = new Map()));
      if (!o.has(i)) o.set(i, m.morphTargetInfluences?.[i] ?? 0);
      h.set(i, value);
      if (m.morphTargetInfluences) m.morphTargetInfluences[i] = value;
    }
    filter.tools();
    if (filter.on()) sift();
  }
  /** Hold one blendshape of one mesh at `value` over the game's; null lets the game drive it again. One entry of the
   *  history per blendshape while its slider is dragged. */
  function hold(mesh: string, shape: string, value: number | null) {
    const m = skins.find((s) => s.mesh.name === mesh)?.mesh;
    const i = m?.morphTargetDictionary?.[shape];
    if (!m || i === undefined) return false;
    const was = held.get(m)?.get(i) ?? null;
    if (was === value) return true;
    set(m, i, value);
    const show = () => rows.get(`${mesh}|${shape}`)?.set(m.morphTargetInfluences?.[i] ?? 0);
    history.push({
      label: `Blendshape ${shape}`,
      mergeKey: `rig:${mesh}:${shape}`,
      undo: () => (set(m, i, was), show()),
      redo: () => (set(m, i, value), show()),
    });
    return true;
  }
  renderHooks(scene).before("rig.hold", (r, _scene, camera, into = null) => {
    device = { r, camera, target: into };
    for (const fn of seen.splice(0)) fn();
    for (const [m, h] of held) for (const [i, v] of h) if (m.morphTargetInfluences) m.morphTargetInfluences[i] = v;
    gazeFrame();
  });

  // ---- Drawer ----------------------------------------------------------------
  // What is drawn over the body goes on and off by itself; of the material modes one is on. Each row has its name.
  const named = (text: string) => h("h3", { class: "rig-group", id: uid("rig") }, text);
  const seeName = named(t("See the rig on stage")),
    modeName = named(t("Material mode"));
  const head0 = h("div", { class: "chips", data: { hook: "rig-actions" }, role: "group", "aria-labelledby": seeName.id });
  const modeRow = h("div", { class: "chips rig-modes", data: { hook: "rig-modes" }, role: "group", "aria-labelledby": modeName.id });
  const summary = h("dl", { class: "lab-now" });
  // The names of the bones are long: the select has a line of its own, under its name.
  const boneField = selectField({ label: t("Bone", "weights"), hook: "rig-bone", class: "ui-numfield lab-body flex-wrap [&>.ui-label]:basis-full", options: [], onChange: (v) => (chosen(), pickBone(v)) });
  const boneSelect = boneField.select;
  boneSelect.title = t("Bone whose weights show");
  const weightRow = boneField.root;
  const gazeText = document.createTextNode("");
  const gazeRow = h("div", { class: "rig-gaze" }, h("p", null, gazeText));
  const shapes = h("div");
  // HU21: a box over the face shapes, once there are more than the eye takes in.
  const filter = rowFilter({
      id: "rig",
      hook: "rig-find",
      none: { hook: "rig-none" },
      group: "Rig",
      label: t("Find a blendshape"),
      title: t("Find a blendshape of the model"),
      placeholder: t("Find a blendshape…"),
      held: () => [...held.values()].some((h) => h.size > 0),
      why: t("Drag a blendshape first: nothing is held yet"),
      open: () => host.open(),
      rows: () => [...shapes.querySelectorAll<HTMLElement>("[data-row]")].filter((r) => r.checkVisibility()),
      onChange: () => sift(),
    }),
    folds = filteredFolds();
  filter.root.hidden = true;
  /** Only the rows that match, and their folds and groups; every row again with nothing asked for. */
  function sift() {
    let left = 0;
    for (const { mesh } of skins)
      for (const [name, i] of Object.entries(mesh.morphTargetDictionary ?? {})) {
        const row = rows.get(`${mesh.name}|${name}`)?.root;
        if (!row) continue;
        row.hidden = !filter.passes(rowWords(name, faceGroup(name)), !!held.get(mesh)?.has(i));
        left += +!row.hidden;
      }
    const open = (e: HTMLElement) => e.querySelectorAll("[data-row]:not([hidden])").length;
    folds(shapes.querySelectorAll("details"), (d) => d.dataset.mesh!, open, filter.on(), filter.box.value);
    for (const group of shapes.querySelectorAll<HTMLElement>('[data-hook="rig-group"]')) {
      let row = group.nextElementSibling as HTMLElement | null;
      while (row?.dataset.row && row.hidden) row = row.nextElementSibling as HTMLElement | null;
      group.hidden = !row?.dataset.row;
    }
    filter.left(left);
    // The hand was on a row that is gone.
    if (document.activeElement?.closest<HTMLElement>("[data-row]")?.hidden && shapes.contains(document.activeElement)) filter.box.focus();
  }
  /** The row of one blendshape, by "<mesh>|<blendshape>", with nothing filtered; null when the item has it not. */
  function row(id: string): HTMLElement | null {
    refresh();
    filter.clear();
    return rows.get(id)?.root ?? null;
  }
  /** The blendshapes one can go to now, for Ctrl+K. */
  const settings = () =>
    find().flatMap(({ mesh }) => Object.keys(mesh.morphTargetDictionary ?? {}).map((name) => ({ id: `rig:${mesh.name}|${name}`, name, code: "", group: faceGroup(name), of: mesh.name })));
  // A whole body shows a few pixels of a blink: the way to the face stands where its sliders are.
  const nearB = button({ variant: "outline", size: "sm", cmd: "rig.face", attrs: { class: "my-2 w-auto", "aria-pressed": "false", title: t("The camera goes to the face; pressed again, back to the whole body") } }, icon("zoomIn"), t("See the face close"));
  const drawNear = () => pressed(nearB, host.shot() === "portrait");
  every(shown, drawNear, 200);
  const away = h("p", { class: "m-0 text-sm text-balance text-dim", hidden: true, data: { hook: "rig-missing" } }),
    numbers = h("details", { data: { fold: "rig" } }, h("summary", null, t("Rig numbers")), summary);
  pane.append(away, seeName, head0, modeName, modeRow, weightRow, gazeRow, filter.root, filter.none, shapes, numbers);
  const toggles: [string, string, string, () => boolean, (on: boolean) => void][] = [
    ["rig.skeleton", t("Skeleton", "drawn"), t("Draw the skeleton over the body"), () => skeletonOn, setSkeleton],
    ["rig.sockets", t("Attachment points"), t("Axes at the hand bones, weapons and attachment points"), () => socketsOn, setSockets],
    ["rig.gaze", t("Facing"), t("A ray from the head bone to a point you can drag in the view, and how far off it is"), () => gazeOn, setGaze],
  ];
  // Studio v2 L1: every button runs a command.
  const toggleButtons = toggles.map(([id, text, title, get, set]) => {
    commands.add({
      id,
      title,
      group: "Rig",
      run() {
        refresh();
        set(!get());
        draw();
      },
    });
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    head0.append(b);
    return b;
  });
  const modeButtons = MODES.map(([m, text, title]) => {
    const b = button({ variant: "bare", cmd: "rig.mode", args: m, attrs: { title, data: { mode: m } } }, text);
    modeRow.append(b);
    return b;
  });
  /** A mode somebody asked for; it says why when the item cannot be seen so. */
  function want(m: RigMode) {
    refresh();
    const why = unseen(m);
    if (why) toast(why);
    else {
      chosen();
      setMode(m);
    }
    draw();
    return mode;
  }
  const flip = (m: RigMode) => () => void want((lent?.was ?? mode) === m ? "base" : m);
  commands.add(
    { id: "rig.mode", title: t("Material mode: Original, Wireframe, Clay, Weights, Leading bone"), group: "Rig", run: (m) => (isMode(m) ? want(m) : mode) },
    // The old toggle (docs/studio/guide.md): Trọng số on, or back to Gốc.
    { id: "rig.weights", title: t("Turn the Weights mode on or off"), group: "Rig", run: flip("weight") },
    {
      id: "rig.face",
      title: t("Camera on the face, or back on the whole body"),
      group: "Rig",
      run: () => (commands.run("camera.shot", host.shot() === "portrait" ? "full" : "portrait"), drawNear()),
    },
    {
      id: "rig.reread",
      title: t("Find the rig of the item on view again"),
      group: "Rig",
      // It says what it found: most often that is what was there, and nothing on the page moves.
      run() {
        refresh(true);
        const { meshes, skeletons } = info(),
          sum = (list: number[]) => int(list.reduce((a, b) => a + b, 0));
        toast(meshes.length ? t("Read again. Skins: {skins}, bones: {bones}, blendshapes: {shapes}.", { skins: int(meshes.length), bones: sum(skeletons.map((s) => s.joints)), shapes: sum(meshes.map((m) => m.morphs.length)) }) : missing || t("This item has no skeleton"));
      },
    },
    {
      id: "rig.release",
      title: t("Give a blendshape back to the game"),
      group: "Rig",
      run(a) {
        const { mesh, name } = a as { mesh: string; name: string };
        hold(mesh, name, null);
        const m = skins.find((s) => s.mesh.name === mesh)?.mesh,
          i = m?.morphTargetDictionary?.[name];
        if (m && i !== undefined) rows.get(`${mesh}|${name}`)?.set(m.morphTargetInfluences?.[i] ?? 0);
      },
    },
  );
  // UX7: Khung xương, Wireframe and Đất sét on the picture itself, in Nhân vật (apps/studio/mount/character.ts shows the bar there
  // while the item has a model, the first of them while it has a skeleton). What else the Rig tab draws has its switch here
  // only while it is on: the tab is Nhân vật's, and the drawing stays on the picture in Hoạt ảnh and Kỹ năng VFX. With more on
  // than fits beside the camera's bar (240 px, and 8 on each side of both) it goes on in a second row.
  commands.add(
    { id: "rig.wire", title: t("Turn Wireframe on the stage on or off"), group: "Rig", run: flip("wire") },
    { id: "rig.clay", title: t("Turn Clay on the stage on or off"), group: "Rig", run: flip("clay") },
  );
  const tool = (cmd: string, name: IconName, text: string, title: string) =>
    button({ variant: "bare", cmd, label: text, attrs: { class: TOOL, title } }, icon(name), h("span", { class: "hidden min-[1280px]:inline" }, text));
  const boneTool = tool("rig.skeleton", "bone", t("Skeleton", "drawn"), toggles[0][2]),
    wireTool = tool("rig.wire", "box", "Wireframe", MODES[1][2]),
    clayTool = tool("rig.clay", "ball", MODES[2][1], MODES[2][2]);
  const only = (cmd: string, args: unknown, [text, title]: string[], on: () => boolean) => ({ on, tool: button({ variant: "bare", cmd, args, attrs: { class: TOOL, title, "aria-pressed": "true" } }, text) });
  const rest = [
    ...toggles.slice(1).map(([id, text, title, get]) => only(id, undefined, [text, title], get)),
    ...MODES.filter(([m]) => ofBones(m)).map(([m, text, title]) => only("rig.mode", "base", [text, title], () => mode === m)),
  ];
  const bar = h(
    "div",
    { class: "sh-rig pointer-events-auto absolute bottom-2 left-2 flex max-w-[calc(100%-264px)] flex-wrap items-center gap-1 rounded-[19px] border border-solid border-line bg-panel p-1 shadow-float", role: "group", "aria-label": t("See the rig on stage"), hidden: true, data: { ui: "rig" } },
    boneTool,
    wireTool,
    clayTool,
  );
  /** Something the bar has a switch for is on. */
  const on = signal(false);
  function drawBar() {
    on.set(skeletonOn || socketsOn || gazeOn || mode !== "base");
    boneTool.setAttribute("aria-pressed", String(skeletonOn));
    wireTool.setAttribute("aria-pressed", String(mode === "wire"));
    clayTool.setAttribute("aria-pressed", String(mode === "clay"));
    for (const { on, tool } of rest) {
      if (on() === (tool.parentNode === bar)) continue;
      if (on()) bar.append(tool);
      else {
        if (tool === document.activeElement) (boneTool.hidden ? wireTool : boneTool).focus();
        tool.remove();
      }
    }
  }
  drawBar();
  head0.append(button({ variant: "bare", cmd: "rig.reread", attrs: { title: t("Find the rig of the item on view again") } }, icon("refresh"), t("Read again")));

  function bones() {
    return skeletons()[0]?.bones ?? [];
  }
  function pickBone(name: string) {
    const k = skeletons()[0];
    const i = k ? k.bones.findIndex((b) => b.name === name) : -1;
    if (i >= 0) boneSelect.selectedIndex = weight.uniforms.uBone.value = i;
    return i;
  }

  /** What the item was missing when the tab was drawn, and whether it had a model. */
  let missing = "",
    solid = false;
  /** The switches, and what goes with the mode. No row is made anew, so the user can be in one of them. */
  function drawSwitches() {
    toggleButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(toggles[i][3]())));
    modeButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(MODES[i][0] === mode)));
    // No bones to draw on an item with no skin, and nothing on one whose file did not come: those switches are off and it has
    // no numbers. The tab says why first.
    missing = host.missing();
    solid = host.meshes().length > 0;
    const none = !skins.length && (missing || t("This item has no skeleton")),
      same = none && !solid && (missing || t("The Studio cannot change how this item is drawn"));
    away.textContent =
      missing ||
      (!none ? "" : solid ? t("This item has no skeleton: only Original, Wireframe and Clay change how it looks.") : unseen(mode) ? t("{mode} does not show on this item: the Studio cannot change how it is drawn. {mode} stays on for the next item.", { mode: nameOf(mode) }) : t("This item has no skeleton, so these buttons are off."));
    away.hidden = !away.textContent;
    numbers.hidden = !away.hidden;
    for (const b of toggleButtons) offWhy(b, none);
    // Clay stays on for an item that has nothing to show it on: Gốc still turns it off.
    modeButtons.forEach((b, i) => offWhy(b, ofBones(MODES[i][0]) ? none : !(mode !== "base" && MODES[i][0] === "base") && same));
    if (!head) offWhy(toggleButtons[2], none || t("This skeleton has no head bone"));
    drawBar();
    weightRow.hidden = mode !== "weight";
    gazeRow.hidden = !gazeOn;
  }
  function draw() {
    drawSwitches();
    const r = info();
    summary.replaceChildren();
    const add = (k: string, v: string | number) => summary.append(h("dt", null, k), h("dd", null, String(v)));
    add("Skin", r.meshes.length);
    add(t("Skeleton"), r.skeletons.map((s) => `${s.root} ${s.joints}`).join(" · ") || t("none"));
    add(t("Vertices"), int(r.meshes.reduce((n, m) => n + m.vertices, 0)));
    add(t("Triangles"), int(r.meshes.reduce((n, m) => n + m.triangles, 0)));
    add("Blendshape", r.meshes.reduce((n, m) => n + m.morphs.length, 0));
    add(t("Attachment points"), sockets().length);
    add(t("Head"), head?.name ?? t("not found"));
    const list = bones();
    if (boneSelect.options.length !== list.length || boneSelect.options[0]?.value !== list[0]?.name) {
      boneSelect.replaceChildren(...list.map((b) => new Option(b.name, b.name)));
      const start = list.find((b) => /spine|chest/i.test(b.name));
      if (start) pickBone(start.name);
    }
    // What was unfolded stays unfolded when a switch redraws the list.
    const unfolded = [...shapes.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.mesh);
    shapes.replaceChildren();
    nearB.remove();
    rows.clear();
    for (const { mesh } of skins) {
      const names = Object.entries(mesh.morphTargetDictionary ?? {});
      if (!names.length) continue;
      const d = h("details", { open: unfolded.includes(mesh.name), data: { mesh: mesh.name } }, h("summary", null, `${mesh.name || t("mesh")}: ${names.length} blendshape`));
      // Grouped by name (mắt, miệng, mày, khác); every slider still goes through hold().
      if (!nearB.parentNode && names.some(([n]) => faceGroup(n) !== t("Other"))) d.append(nearB);
      for (const group of FACE_ORDER) {
        const mine = names.filter(([n]) => faceGroup(n) === group);
        if (!mine.length) continue;
        d.append(h("p", { class: "rig-group", data: { hook: "rig-group", group } }, `${group} (${mine.length})`));
        for (const [name, i] of mine) {
          // No element is added or taken out while a slider is dragged: the number box's value changes, nothing else.
          const row = numberField({
            label: name,
            class: "ui-numfield lab-field",
            min: 0,
            max: 1,
            step: 0.01,
            value: mesh.morphTargetInfluences?.[i] ?? 0,
            attrs: { data: { shape: name } },
            reset: { label: t("Give this blendshape back to the game"), cmd: "rig.release", args: { mesh: mesh.name, name }, changed: () => !!held.get(mesh)?.has(i), to: () => orig.get(mesh)?.get(i) },
            onInput: (v) => hold(mesh.name, name, v),
            onCommit: history.seal,
          });
          Object.assign(row.root.dataset, { mesh: mesh.name, row: `rig:${mesh.name}|${name}` });
          rows.set(`${mesh.name}|${name}`, row);
          d.append(row.root);
        }
      }
      shapes.append(d);
    }
    filter.root.hidden = rows.size < ENOUGH;
    if (filter.root.hidden) filter.clear();
    filter.tools();
    if (filter.on()) sift();
  }
  // The subject changed while the drawer is open or a mode is on, or the drawer opened: read its rig again (a store effect, no
  // polling).
  effect(() => {
    if (!shown() && !worn()) return;
    stage();
    refresh();
  });
  // Its file is read, or does not come, after the item is on stage: look again while there is nothing to show.
  every(shown, () => !skins.length && (find().length || host.missing() !== missing || !!host.meshes().length !== solid) && refresh(true));
  /** What the last state named and the item has not (show()). */
  let lost = "";
  /** What the model is drawn in just now, with the bone the weights are of; nothing in Gốc, or on an item not seen in it. */
  const drawn = (): { mode?: RigMode; bone?: string } => {
    const bone = mode === "weight" && bones()[weight.uniforms.uBone.value]?.name;
    return mode === "base" || unseen(mode) ? {} : { mode, ...(bone && { bone }) };
  };
  /** The user's mode and bone while an agent has others for a picture, and the end of that (lend()). */
  let lent: { user: ReturnType<typeof drawn>; was: RigMode; at: number; end(): boolean } | null = null;
  /** The mode the user has, whatever an agent has just now. */
  const look = () => lent?.user ?? drawn();
  /** Somebody chose a mode or a bone: it stays, also where it is what an agent has just now. */
  function chosen() {
    if (lent) boneSelect.selectedIndex = weight.uniforms.uBone.value = lent.at;
    lent = null;
  }

  return {
    /** The switches on the picture (UX7), and whether something they show is on. */
    bar,
    /** The item has a skeleton, so the bar has its switch. */
    boned(on: boolean) {
      if (boneTool.hidden === on) boneTool.hidden = !on;
    },
    on: on as Read<boolean>,
    info: () => (refresh(), info()),
    skeleton: (on: boolean) => (refresh(), setSkeleton(on), draw()),
    sockets: (on: boolean) => (refresh(), setSockets(on), draw(), sockets().map((b) => b.name)),
    /** The old switch: Trọng số (mode 0) or Xương chi phối (mode 1) on, or back to Gốc. */
    weight: (on: boolean, bone?: string, m = 0) => {
      refresh();
      chosen();
      setMode(on ? (m ? "segment" : "weight") : "base");
      const i = bone ? pickBone(bone) : weight.uniforms.uBone.value;
      draw();
      return i;
    },
    /** The material mode as a state keeps it (./state.ts), with the bone the weights are of; nothing in Gốc, or while it waits
     *  for the next item on one it is not seen on. */
    look,
    /** What a picture shows it in: nothing too while the item is put away and another figure stands there. */
    drawn: () => (host.waits() ? {} : drawn()),
    /** Another mode for an agent's picture, once it is drawn: what comes back ends it, and is false when it had ended before,
     *  as when the user chose one meanwhile. Null where the item is not seen in it, has not that bone, or is put away. */
    async lend(m: RigMode, bone?: string) {
      refresh();
      lent?.end();
      const user = drawn(),
        was = mode,
        at = weight.uniforms.uBone.value;
      if (host.waits() || !isMode(m) || unseen(m) || (bone !== undefined && pickBone(bone) < 0)) return null;
      const loan = (lent = {
        user,
        was,
        at,
        end() {
          if (lent !== loan) return false;
          chosen();
          setMode(was);
          drawSwitches();
          return true;
        },
      });
      setMode(m);
      drawSwitches();
      await warm();
      await there;
      return loan.end;
    },
    /** The user is at something that is about their own view, as a note: an agent's picture has to be taken again. */
    giveBack: () => lent?.end(),
    /** Its name on the page; nothing where look() has nothing. */
    label() {
      const { mode: m } = look();
      return m ? nameOf(m) : "";
    },
    /** Back to a mode a state names, once it is drawn. False when it is not one, or when the item has not what it is about:
     *  the mode is Gốc then, or the bone another one, and lost() names it. */
    async show(m: string, bone?: string) {
      refresh();
      chosen();
      const known = isMode(m) ? m : "base",
        why = known === m ? unseen(m) : m;
      setMode(why ? "base" : known);
      const named = m !== "weight" || !!why || bone === undefined || pickBone(bone) >= 0;
      lost = why || (named ? "" : t("bone {name}", { name: bone! }));
      draw();
      // A page that is not looked at draws no frame, and compiles nothing.
      await Promise.race([there, later(3000)]);
      return !lost;
    },
    lost: () => lost,
    /** Why the item cannot be seen in a mode; "" when it can. */
    unseen: (m: RigMode) => (refresh(), unseen(m)),
    /** The material mode; with an argument, switch to it. */
    mode(m?: RigMode) {
      refresh();
      if (m !== undefined) {
        if (!isMode(m)) throw new Error("no such mode: " + m);
        chosen();
        setMode(m);
        draw();
      }
      return mode;
    },
    /** The gaze ray on or off; the reading of the last frame (null when off or no head bone). */
    gaze(on?: boolean, at?: number[]) {
      refresh();
      if (on !== undefined && on !== gazeOn) {
        setGaze(on);
        draw();
      }
      if (at && gazeOn) target.fromArray(at);
      return reading;
    },
    /** Resolves once every overlay of the subject on stage is compiled, and the mode asked for stands there. */
    ready: () => (refresh(), warm().then(() => there)),
    hold,
    row,
    settings,
    /** The first skeleton's bones (the body's), of an item that is put away too. */
    bones: () => (refresh(), moved()[0]?.skeleton.bones ?? []),
    /** The subject's skins, likewise. */
    skins: () => (refresh(), moved().map((s) => s.mesh)),
    /** A blendshape's value as last drawn. */
    value(mesh: string, shape: string) {
      const m = skins.find((s) => s.mesh.name === mesh)?.mesh;
      const i = m?.morphTargetDictionary?.[shape];
      return m && i !== undefined ? m.morphTargetInfluences?.[i] ?? null : null;
    },
    /** Parts were put away or came back: what is drawn in place of the model follows at once. */
    dress: () => void (mode !== "base" && setMode(mode)),
    /** Objects the inspector has added to the scene right now. */
    added: () => helpers.length + overlays.size,
    /** What a mesh of the item is drawn with now: its own material, or what the mode draws in its place or over it. */
    paint: (m: T.Mesh) => overlays.get(m)?.material ?? m.material,
    /** Everything off and every blendshape back to the game: for a new subject. Clay stays on for it, so that two can be
     *  compared; weights would be of a bone it has not. */
    reset() {
      // The mode the user has decides, not the one an agent has just now.
      if (lent) worn.set((mode = lent.was) !== "base");
      chosen();
      setSkeleton(false);
      setSockets(false);
      setGaze(false);
      if (mode === "clay") turn++, dropOverlays();
      else setMode("base");
      letGo();
      seenKey = "";
      drawBar();
      if (shown.peek()) refresh();
    },
  };
}
