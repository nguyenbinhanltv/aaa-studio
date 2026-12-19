// The studio's rig inspector: the subject's skins and joints, its blendshapes, a skeleton overlay, sockets,
// and a bone weight heat map. It reads the scene graph and never changes the game's own materials:
// the heat map is a second skinned mesh on the same skeleton, drawn over the body.
// Blendshape overrides are applied in the scene's onBeforeRender, after the game has posed the frame.
// Plan: STUDIO_PLAN.md, loop 3.
import * as T from "three";
import "./lab.css";
import { bind, commands } from "./ui/commands";
import { icon } from "./ui/icons";

interface Skin {
  mesh: T.SkinnedMesh;
  skeleton: T.Skeleton;
}
export interface RigInfo {
  skeletons: { root: string; joints: number; meshes: string[] }[];
  meshes: { name: string; vertices: number; joints: number; morphs: string[] }[];
}

const SOCKET = /hand|weapon|socket|grip|tip|attach|holster|sheath/i;
// Finger joints are not sockets.
const FINGER = /(index|middle|ring|pinky|little|thumb)\d/i;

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

export function studioRig(scene: T.Scene, pane: HTMLElement, near: () => T.Vector3, key: () => string) {
  let skins: Skin[] = [];
  let seenKey = "";
  const helpers: T.Object3D[] = [];
  let skeletonOn = false,
    socketsOn = false,
    weightOn = false;
  const weight = new T.ShaderMaterial({
    vertexShader: weightVertex,
    fragmentShader: weightFragment,
    uniforms: { uBone: { value: 0 }, uMode: { value: 0 } },
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  const overlays: T.SkinnedMesh[] = [];
  // mesh -> blendshape index -> value held over the game's.
  const held = new Map<T.Mesh, Map<number, number>>();

  /** The visible skins whose root stands near the subject. */
  function find() {
    const at = near(),
      p = new T.Vector3(),
      all: (Skin & { d: number })[] = [];
    scene.traverseVisible((o) => {
      const m = o as T.SkinnedMesh;
      // A mesh off every layer is hidden too: Xiao's old rig still runs that way (src/frostblade.ts).
      if (!m.isSkinnedMesh || !m.skeleton || overlays.includes(m) || !m.layers.mask) return;
      m.skeleton.bones[0].getWorldPosition(p);
      all.push({ mesh: m, skeleton: m.skeleton, d: Math.hypot(p.x - at.x, p.z - at.z) });
    });
    if (!all.length) return [];
    const best = Math.min(...all.map((s) => s.d));
    return all.filter((s) => s.d < best + 2.5).map(({ mesh, skeleton }) => ({ mesh, skeleton }));
  }
  function refresh(force = false) {
    const k = key();
    if (!force && k === seenKey) return;
    seenKey = k;
    const on = [skeletonOn, socketsOn, weightOn] as const;
    clear();
    skins = find();
    held.clear();
    [skeletonOn, socketsOn, weightOn] = [false, false, false];
    if (on[0]) setSkeleton(true);
    if (on[1]) setSockets(true);
    if (on[2]) setWeight(true);
    draw();
  }
  const skeletons = () => [...new Set(skins.map((s) => s.skeleton))];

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
        joints: mesh.skeleton.bones.length,
        morphs: Object.keys(mesh.morphTargetDictionary ?? {}),
      })),
    };
  }

  function clear() {
    for (const h of helpers) {
      h.removeFromParent();
      (h as T.LineSegments).geometry?.dispose();
    }
    helpers.length = 0;
    for (const o of overlays) o.removeFromParent();
    overlays.length = 0;
  }
  function setSkeleton(on: boolean) {
    skeletonOn = on;
    for (const h of helpers.filter((h) => h.userData.lab === "skeleton")) {
      h.removeFromParent();
      (h as T.SkeletonHelper).geometry.dispose();
    }
    helpers.splice(0, helpers.length, ...helpers.filter((h) => h.userData.lab !== "skeleton"));
    if (!on) return;
    for (const k of skeletons()) {
      const h = new T.SkeletonHelper(k.bones[0]);
      const m = h.material as T.LineBasicMaterial;
      m.depthTest = false;
      m.transparent = true;
      h.renderOrder = 999;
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
      const a = new T.AxesHelper(0.12);
      (a.material as T.LineBasicMaterial).depthTest = false;
      a.renderOrder = 999;
      a.userData.lab = "socket";
      // In the bone's own space, so it follows the hand; its scale undone so every socket reads the same size.
      b.add(a);
      const s = new T.Vector3();
      b.getWorldScale(s);
      a.scale.setScalar(1 / Math.max(1e-4, s.x));
      helpers.push(a);
    }
  }
  function setWeight(on: boolean) {
    weightOn = on;
    for (const o of overlays) o.removeFromParent();
    overlays.length = 0;
    if (!on) return;
    for (const { mesh } of skins) {
      const o = new T.SkinnedMesh(mesh.geometry, weight);
      o.name = mesh.name + " (trọng số)";
      o.bindMode = mesh.bindMode;
      o.bind(mesh.skeleton, mesh.bindMatrix);
      o.frustumCulled = mesh.frustumCulled;
      // The same blendshapes as the body, so the face lines up.
      o.morphTargetInfluences = mesh.morphTargetInfluences;
      o.morphTargetDictionary = mesh.morphTargetDictionary;
      o.renderOrder = mesh.renderOrder + 1;
      mesh.add(o);
      overlays.push(o);
    }
  }
  function bones() {
    return skeletons()[0]?.bones ?? [];
  }
  function pickBone(name: string) {
    const k = skeletons()[0];
    const i = k ? k.bones.findIndex((b) => b.name === name) : -1;
    if (i >= 0) weight.uniforms.uBone.value = i;
    return i;
  }
  /** Hold one blendshape of one mesh at `value` over the game's; null lets the game drive it again. */
  function hold(mesh: string, shape: string, value: number | null) {
    const m = skins.find((s) => s.mesh.name === mesh)?.mesh;
    const i = m?.morphTargetDictionary?.[shape];
    if (!m || i === undefined) return false;
    let h = held.get(m);
    if (!h) held.set(m, (h = new Map()));
    if (value === null) h.delete(i);
    else h.set(i, value);
    return true;
  }
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) {
    before.apply(this, a);
    for (const [m, h] of held) for (const [i, v] of h) if (m.morphTargetInfluences) m.morphTargetInfluences[i] = v;
  };

  // ---- Drawer ----------------------------------------------------------------
  const head = document.createElement("div");
  head.className = "chips";
  const summary = document.createElement("dl");
  summary.className = "lab-now";
  const weightRow = document.createElement("div");
  weightRow.className = "lab-row lab-body";
  const boneSelect = document.createElement("select");
  boneSelect.title = "Xương xem trọng số";
  const modeSelect = document.createElement("select");
  for (const [v, t] of [
    ["0", "Trọng số xương"],
    ["1", "Xương chi phối"],
  ]) modeSelect.append(new Option(t, v));
  weightRow.append(modeSelect, boneSelect);
  const shapes = document.createElement("div");
  pane.append(head, summary, weightRow, shapes);
  const toggles: [string, string, string, () => boolean, (on: boolean) => void][] = [
    ["rig.skeleton", "Khung xương", "Vẽ khung xương lên trên cơ thể", () => skeletonOn, setSkeleton],
    ["rig.sockets", "Điểm gắn", "Trục ở các xương tay, vũ khí, điểm gắn", () => socketsOn, setSockets],
    ["rig.weights", "Trọng số", "Tô màu trọng số skin của một xương", () => weightOn, setWeight],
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
    const b = bind(document.createElement("button"), id);
    b.textContent = text;
    b.title = title;
    head.append(b);
    return b;
  });
  commands.add(
    { id: "rig.reread", title: "Tìm lại rig của mục đang xem", group: "Rig", run: () => refresh(true) },
    {
      id: "rig.release",
      title: "Trả một blendshape cho game",
      group: "Rig",
      run(a) {
        const { mesh, name, out } = a as { mesh: string; name: string; out?: HTMLElement };
        hold(mesh, name, null);
        if (out) out.textContent = "game";
      },
    },
  );
  const reread = bind(document.createElement("button"), "rig.reread");
  reread.append(icon("refresh"), "Đọc lại");
  reread.title = "Tìm lại rig của mục đang xem";
  head.append(reread);
  boneSelect.onchange = () => pickBone(boneSelect.value);
  modeSelect.onchange = () => (weight.uniforms.uMode.value = +modeSelect.value);

  function draw() {
    toggleButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(toggles[i][3]())));
    const r = info();
    summary.replaceChildren();
    const add = (k: string, v: string | number) => {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = k;
      dd.textContent = String(v);
      summary.append(dt, dd);
    };
    add("Skin", r.meshes.length);
    add("Bộ xương", r.skeletons.map((s) => `${s.root} ${s.joints}`).join(" · ") || "không có");
    add("Đỉnh", r.meshes.reduce((n, m) => n + m.vertices, 0).toLocaleString("vi"));
    add("Blendshape", r.meshes.reduce((n, m) => n + m.morphs.length, 0));
    add("Điểm gắn", sockets().length);
    const list = bones();
    if (boneSelect.options.length !== list.length || boneSelect.options[0]?.value !== list[0]?.name) {
      boneSelect.replaceChildren(...list.map((b) => new Option(b.name, b.name)));
      const start = list.findIndex((b) => /spine|chest/i.test(b.name));
      if (start >= 0) {
        boneSelect.selectedIndex = start;
        pickBone(list[start].name);
      }
    }
    weightRow.hidden = !weightOn;
    shapes.replaceChildren();
    for (const { mesh } of skins) {
      const names = Object.entries(mesh.morphTargetDictionary ?? {});
      if (!names.length) continue;
      const d = document.createElement("details");
      const s = document.createElement("summary");
      s.textContent = `${mesh.name || "lưới"}: ${names.length} blendshape`;
      d.append(s);
      for (const [name, i] of names) {
        const row = document.createElement("div");
        row.className = "lab-row";
        const label = document.createElement("label"),
          input = document.createElement("input"),
          out = document.createElement("output"),
          free = document.createElement("button");
        label.textContent = name;
        label.title = name;
        input.type = "range";
        input.min = "0";
        input.max = "1";
        input.step = "0.01";
        input.value = String(mesh.morphTargetInfluences?.[i] ?? 0);
        out.textContent = (+input.value).toFixed(2);
        free.append(icon("rotateCcw"));
        free.title = "Trả blendshape này cho game";
        free.setAttribute("aria-label", `${name}: ${free.title}`);
        input.oninput = () => {
          hold(mesh.name, name, +input.value);
          out.textContent = (+input.value).toFixed(2);
        };
        bind(free, "rig.release", { mesh: mesh.name, name, out });
        row.append(label, input, out, free);
        d.append(row);
      }
      shapes.append(d);
    }
  }
  // The subject changed while the drawer is open: read its rig again.
  setInterval(() => {
    if (pane.checkVisibility()) refresh();
  }, 500);

  return {
    info: () => (refresh(), info()),
    skeleton: (on: boolean) => (refresh(), setSkeleton(on), draw()),
    sockets: (on: boolean) => (refresh(), setSockets(on), draw(), sockets().map((b) => b.name)),
    weight: (on: boolean, bone?: string, mode = 0) => {
      refresh();
      setWeight(on);
      weight.uniforms.uMode.value = mode;
      const i = bone ? pickBone(bone) : weight.uniforms.uBone.value;
      draw();
      return i;
    },
    hold,
    /** The first skeleton's bones (the body's). */
    bones: () => (refresh(), bones()),
    /** A blendshape's value as last drawn. */
    value(mesh: string, shape: string) {
      const m = skins.find((s) => s.mesh.name === mesh)?.mesh;
      const i = m?.morphTargetDictionary?.[shape];
      return m && i !== undefined ? m.morphTargetInfluences?.[i] ?? null : null;
    },
    /** Objects the inspector has added to the scene right now. */
    added: () => helpers.length + overlays.length,
    /** Everything off and every blendshape back to the game: for a new subject. */
    reset() {
      setSkeleton(false);
      setSockets(false);
      setWeight(false);
      held.clear();
      seenKey = "";
      if (pane.checkVisibility()) refresh();
    },
  };
}
