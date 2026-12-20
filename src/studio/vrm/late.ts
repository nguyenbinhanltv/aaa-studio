// The late steps of the VRM workshop on the shared 3D view: rig (bones, springs, joint test), expressions
// (faces with thumbnails, mouth shapes, blink, gaze and its saved range), test drive and the finished character
// (motions, rest pose, camera, VRM information, a picture for the free request). Ported from the kit's
// public/app/steps/late.mjs and three/late-stage.mjs; the request buttons stay in workspace.ts.
import * as T from "three";
import { VRMLookAtBoneApplier, type VRM } from "@pixiv/three-vrm";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { field, input, textarea } from "../ui/field";
import { select } from "../ui/select";
import { slider } from "../ui/slider";
import { checkbox, switchControl } from "../ui/toggle";
import { toast } from "./notice";
import { vrmApi, type CharacterDetail } from "./api";
import { ico, type Ico } from "./home";
import { L } from "./lang";
import type { VrmView } from "./view";

// Joint sliders: [key, label, min°, max°] (the kit's limits). Labels in the current language, read at each draw.
const tests = (): [TestKey, string, number, number][] => [
  ["arm", L("Nâng hạ tay", "Raise the arms"), -70, 70],
  ["elbow", L("Khuỷu tay", "Elbows"), 0, 110],
  ["knee", L("Đầu gối", "Knees"), 0, 100],
  ["twist", L("Vặn người", "Twist the body"), -40, 40],
  ["tilt", L("Nghiêng đầu", "Tilt the head"), -30, 30],
];
type TestKey = "arm" | "elbow" | "knee" | "twist" | "tilt";
const VOWELS = ["aa", "ih", "ou", "ee", "oh"];
const EMOTIONS = ["happy", "angry", "sad", "relaxed", "surprised", "blink", "blinkLeft", "blinkRight"];
const BLINKS = ["blink", "blinkLeft", "blinkRight"];
// Expression names shown to the user, by expression key (the kit's late-data.mjs EXPR for the English).
const exprNames = (): Record<string, string> => ({
  happy: L("Vui", "Happy"),
  angry: L("Giận", "Angry"),
  sad: L("Buồn", "Sad"),
  relaxed: L("Thư thái", "Relaxed"),
  surprised: L("Ngạc nhiên", "Surprised"),
  blink: L("Nhắm mắt", "Blink"),
  blinkLeft: L("Nháy mắt trái", "Wink (left)"),
  blinkRight: L("Nháy mắt phải", "Wink (right)"),
  aa: "A",
  ih: "I",
  ou: "U",
  ee: "E",
  oh: "O",
  neutral: L("Mặt thường", "Neutral"),
  lookUp: L("Nhìn lên", "Look up"),
  lookDown: L("Nhìn xuống", "Look down"),
  lookLeft: L("Nhìn trái", "Look left"),
  lookRight: L("Nhìn phải", "Look right"),
  blink_smile: L("Cười nhắm mắt", "Smiling closed eyes"),
  blink_smile_L: L("Cười nháy trái", "Smiling wink (left)"),
  blink_smile_R: L("Cười nháy phải", "Smiling wink (right)"),
});
const partNames = (): Record<string, string> => ({ eye: L("mắt", "eyes"), mouth: L("miệng", "mouth"), brow: L("mày", "brows") });
export function exprLabel(name: string) {
  const ex = exprNames();
  if (ex[name]) return ex[name];
  const m = /^(happy|angry|sad|relaxed|surprised)_(eye|mouth)$/.exec(name) ?? /^brow_(happy|angry|sad|relaxed|surprised)$/.exec(name);
  if (!m) return name;
  const e = ex[m[1]];
  const p = partNames()[m[2] ?? "brow"];
  return L(`${e} · ${p}`, `${e} ${p}`);
}
// Gaze: [yaw, pitch] in degrees; left and right as seen on the screen.
const GAZE: Record<string, [number, number]> = {
  front: [0, 0],
  up: [0, 90],
  down: [0, -90],
  left: [-90, 0],
  right: [90, 0],
};
const gazeLabel = (k: string) =>
  (({ front: L("Thẳng", "Front"), up: L("Lên", "Up"), down: L("Xuống", "Down"), left: L("Trái", "Left"), right: L("Phải", "Right") }) as Record<string, string>)[k] ?? k;
const motionList = (): [string, string, Ico][] => [
  ["walk", L("Đi bộ", "Walk"), "walk"],
  ["idle", L("Đứng chờ", "Idle"), "idle"],
];
const WALK = "/__vrm/walk.vrma";
// Model information choices (VRM 1.0 meta values) with their labels in the current language.
const selChoices = (): Record<string, [string, string][]> => ({
  avatar: [
    ["onlyAuthor", L("Chỉ tác giả", "Only the author")],
    ["onlySeparatelyLicensedPerson", L("Người được cấp phép", "Licensed people")],
    ["everyone", L("Mọi người", "Everyone")],
  ],
  commercial: [
    ["personalNonProfit", L("Cá nhân, phi lợi nhuận", "Personal non-profit")],
    ["personalProfit", L("Cá nhân, có lợi nhuận", "Personal profit")],
    ["corporation", L("Cả doanh nghiệp", "Corporations too")],
  ],
  modify: [
    ["prohibited", L("Không cho sửa", "Prohibited")],
    ["allowModification", L("Cho sửa", "Allowed")],
    ["allowModificationRedistribution", L("Cho sửa và phát lại", "With redistribution")],
  ],
  credit: [
    ["required", L("Phải ghi tên", "Required")],
    ["unnecessary", L("Không cần ghi tên", "Not required")],
  ],
});
const INFO_DEFAULT: Record<string, string> = { name: "", author: "", version: "1.0", contact: "", avatar: "everyone", commercial: "personalNonProfit", modify: "prohibited", credit: "required" };
const skillList = (): [string, string, string, Ico][] => [
  ["color", L("Màu và hoa văn", "Colours and patterns"), L("Màu tóc, màu áo, họa tiết", "Hair or clothes colour, patterns"), "brush"],
  ["shape", L("Sửa dáng một chút", "Small shape fixes"), L("Lọn tóc, độ dài tay áo", "A strand of hair, sleeve length"), "cube"],
  ["sway", L("Chỉnh phần đung đưa", "Swaying parts"), L("Cách lắc, độ cứng", "How they sway, stiffness"), "wave"],
  ["face", L("Thêm hoặc sửa biểu cảm", "Add or fix expressions"), L("Biểu cảm mới, dáng mắt", "A new expression, eye shape"), "face"],
  ["other", L("Việc khác", "Something else"), L("Viết tự do", "Write anything"), "sparkle"],
];
// What the kit adds to a free request (late-data.mjs RULES), shown under "Xem các quy tắc được thêm".
const rules = () =>
  L(
    `[Quy tắc sửa cơ bản (Charakuru thêm vào)]
- Thao tác Blender bằng Computer Use, không qua MCP.
- Không ghi đè lên model đã xong; sửa trong một file Blend làm việc rồi xuất từ đó.
- Sửa xong thì làm lại VRM để kiểm và qua các bước kiểm tự động.
- Sửa đúng điều người dùng nhờ, theo cách người dùng nhờ.`,
    `[Editing rules (added by Charakuru)]
- Operate Blender with Computer Use, not through MCP.
- Do not overwrite the finished model; fix it in a working Blend and export from there.
- After the fix, make the review VRM again and pass the automatic checks.
- Change what the user asked for, as the user asked.`,
  );

// A titled card of the left column (the kit's panel()).
const box = (cls: string, title: string, ...kids: Node[]) =>
  h("section", { class: "st-vrm-box " + cls }, h("header", { class: "st-vrm-ph" }, h("span", { class: "st-vrm-pt" }, title)), h("div", { class: "st-vrm-pb" }, ...kids));
const ghosts = (n: number, shim: boolean) => Array.from({ length: n }, () => h("i", { class: "st-vrm-ghost" + (shim ? " shim" : "") }));

type Face = { name: string; vrm?: boolean; keys?: Record<string, number>; block?: boolean };
type FaceMesh = T.Mesh & { morphTargetDictionary: Record<string, number>; morphTargetInfluences: number[] };
interface Rig {
  vrm: VRM;
  faces: Face[];
  bodyFace: FaceMesh[];
  shots: Record<string, string> | null;
  octa: { std: T.Object3D[]; spr: T.Object3D[] } | null;
  gazeBase: number[] | null;
  outer: number;
  playing: string | null;
  idleT: number;
}
interface State {
  bones: boolean;
  springs: boolean;
  test: Record<TestKey, number>;
  expr: string;
  exprW: number;
  blink: boolean;
  gaze: string;
  gazeScale: number | null;
  cam: "home" | "face";
  turn: boolean;
  motion: string;
  playing: boolean;
  posing: boolean;
  pexpr: string;
  skill: string;
  req: string;
  attach: boolean;
  info: Record<string, string> | null;
  shake: number;
  note: string;
}
const fresh = (): State => ({
  bones: true,
  springs: true,
  test: { arm: 0, elbow: 0, knee: 0, twist: 0, tilt: 0 },
  expr: "",
  exprW: 1,
  blink: false,
  gaze: "camera",
  gazeScale: null,
  cam: "home",
  turn: false,
  motion: "walk",
  playing: true,
  posing: false,
  pexpr: "",
  skill: "color",
  req: "",
  attach: true,
  info: null,
  shake: 0,
  note: "",
});

/* ---------- the rig on the view ---------- */
function octahedron() {
  const w = 0.1;
  const p = [
    [0, 0, 0],
    [w, w, w],
    [-w, w, w],
    [-w, w, -w],
    [w, w, -w],
    [0, 1, 0],
  ].map(([x, y, z]) => new T.Vector3(x, y, z));
  const f = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1];
  const g = new T.BufferGeometry().setFromPoints(f.map((i) => p[i]));
  g.computeVertexNormals();
  return g;
}

function humanNodes(vrm: VRM) {
  return new Set(Object.keys(vrm.humanoid.humanBones).map((n) => vrm.humanoid.getRawBoneNode(n as never)));
}

export function boneCounts(vrm: VRM | null) {
  if (!vrm) return { bones: 0, springs: 0 };
  const hum = humanNodes(vrm);
  let springs = 0;
  for (const j of vrm.springBoneManager?.joints ?? []) if (!hum.has(j.bone)) springs++;
  return { bones: Object.keys(vrm.humanoid.humanBones).length, springs };
}

// Octahedral bones in Blender's shape: the humanoid ones light, the swaying ones orange; drawn over the body.
function buildBones(vrm: VRM) {
  const geo = octahedron();
  const edges = new T.EdgesGeometry(geo);
  const mat = (c: number, l: number) => ({
    solid: new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, depthTest: false, depthWrite: false }),
    line: new T.LineBasicMaterial({ color: l, transparent: true, opacity: 0.95, depthTest: false }),
  });
  const M = { std: mat(0xdfe3f2, 0x2c3150), spr: mat(0xffb04a, 0x9a4d00) };
  const octa = { std: [] as T.Object3D[], spr: [] as T.Object3D[] };
  vrm.scene.updateMatrixWorld(true);
  const W = (n: T.Object3D) => n.getWorldPosition(new T.Vector3());
  const add = (bone: T.Object3D, tail: T.Vector3, kind: "std" | "spr") => {
    const local = bone.worldToLocal(tail.clone());
    const len = local.length();
    if (len < 1e-4) return;
    const g = new T.Group();
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), local.normalize());
    g.scale.setScalar(len);
    const s = new T.Mesh(geo, M[kind].solid);
    const l = new T.LineSegments(edges, M[kind].line);
    s.renderOrder = l.renderOrder = 31;
    g.add(s, l);
    g.userData.wire = true;
    s.userData.wire = true;
    g.visible = false;
    bone.add(g);
    octa[kind].push(g);
  };
  const leaf = (b: T.Object3D, scale = 0.5) => {
    const p = W(b);
    const d = p.clone().sub(W(b.parent!));
    const len = T.MathUtils.clamp(d.length() * scale, 0.02, 0.14);
    return p.add(d.normalize().multiplyScalar(len));
  };
  const h = vrm.humanoid;
  const names = Object.keys(h.humanBones).filter((n) => !/Eye|jaw/.test(n));
  const node = (n: string) => h.getRawBoneNode(n as never);
  const hum = humanNodes(vrm);
  const rank = (n: string) => (/UpperLeg|Shoulder/.test(n) ? 2 : /Thumb|Index|Ring|Little/.test(n) ? 1 : 0);
  for (const n of names) {
    const b = node(n);
    if (!b) continue;
    const kids = names.filter((m) => node(m)?.parent === b).sort((a, c) => rank(a) - rank(c));
    add(b, kids.length ? W(node(kids[0])!) : leaf(b), "std");
  }
  for (const j of vrm.springBoneManager?.joints ?? []) {
    if (hum.has(j.bone)) continue;
    add(j.bone, j.child ? W(j.child) : leaf(j.bone, 0.6), "spr");
  }
  return octa;
}

function testPose(vrm: VRM, t: Record<TestKey, number>) {
  const h = vrm.humanoid;
  const R = Math.PI / 180;
  h.resetNormalizedPose();
  const add = (b: string, x: number, y: number, z: number) => {
    const n = h.getNormalizedBoneNode(b as never);
    if (!n) return;
    n.rotation.x += x * R;
    n.rotation.y += y * R;
    n.rotation.z += z * R;
  };
  add("leftUpperArm", 0, 0, t.arm);
  add("rightUpperArm", 0, 0, -t.arm);
  add("leftLowerArm", 0, -t.elbow, 0);
  add("rightLowerArm", 0, t.elbow, 0);
  add("leftUpperLeg", -t.knee * 0.6, 0, 0);
  add("rightUpperLeg", -t.knee * 0.6, 0, 0);
  add("leftLowerLeg", t.knee, 0, 0);
  add("rightLowerLeg", t.knee, 0, 0);
  add("spine", 0, t.twist, 0);
  add("neck", 0, 0, t.tilt);
}

// The kit's expression map: the authored head's keys (EA_<key>) grouped into VRM expressions.
function mapFaces(keys: Set<string>): Face[] {
  const out: Face[] = [];
  const add = (name: string, comps: Record<string, number>, eyes = false) => {
    if (Object.keys(comps).every((k) => keys.has(k))) out.push({ name, keys: Object.fromEntries(Object.entries(comps).map(([k, w]) => ["EA_" + k, w])), block: eyes });
  };
  for (const k of VOWELS) add(k, { [k]: 1 });
  for (const [key, name] of [
    ["blink", "blink"],
    ["blink_L", "blinkLeft"],
    ["blink_R", "blinkRight"],
  ])
    add(name, { [key]: 1 });
  for (const e of ["happy", "angry", "sad", "relaxed", "surprised"]) add(e, { [e + "_eye"]: 1, [e + "_mouth"]: 1, ["brow_" + e]: 1 }, true);
  for (const k of keys) if (![...VOWELS, "blink", "blink_L", "blink_R"].includes(k)) add(k, { [k]: 1 }, k.includes("eye") || k.startsWith("blink_smile"));
  return out;
}

// The expression head shares the VRM's rest space and mesh names: matching meshes take its shape keys,
// others are replaced by its mesh on the head bone.
function attachFace(vrm: VRM, face: T.Object3D): FaceMesh[] {
  const byName: Record<string, FaceMesh> = {};
  face.traverse((o) => {
    const m = o as FaceMesh;
    if (m.isMesh && m.morphTargetDictionary) byName[m.name] = m;
  });
  const head = vrm.humanoid.getRawBoneNode("head");
  vrm.scene.updateMatrixWorld(true);
  face.updateMatrixWorld(true);
  const meshes: FaceMesh[] = [];
  vrm.scene.traverse((o) => {
    if ((o as T.Mesh).isMesh && byName[o.name]) meshes.push(o as FaceMesh);
  });
  const out: FaceMesh[] = [];
  for (const m of meshes) {
    const f = byName[m.name];
    if (f.geometry.attributes.position.count === m.geometry.attributes.position.count) {
      const g = m.geometry;
      g.morphAttributes.position = f.geometry.morphAttributes.position;
      if (f.geometry.morphAttributes.normal) g.morphAttributes.normal = f.geometry.morphAttributes.normal;
      g.morphTargetsRelative = f.geometry.morphTargetsRelative;
      m.morphTargetDictionary = { ...f.morphTargetDictionary };
      m.morphTargetInfluences = new Array(g.morphAttributes.position?.length ?? 0).fill(0);
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => (x.needsUpdate = true));
      out.push(m);
    } else if (head) {
      const c = new T.Mesh(f.geometry, f.material) as unknown as FaceMesh;
      c.morphTargetDictionary = { ...f.morphTargetDictionary };
      c.morphTargetInfluences = new Array(f.morphTargetInfluences.length).fill(0);
      head.matrixWorld.clone().invert().multiply(f.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      c.frustumCulled = false;
      head.add(c);
      m.visible = false;
      out.push(c);
    }
  }
  return out;
}

function facesOf(vrm: VRM, bodyFace: FaceMesh[]): Face[] {
  const em = vrm.expressionManager;
  const own = (em?.expressions ?? []).filter((e) => {
    const x = e as unknown as { binds?: unknown[]; _binds?: unknown[] };
    return (x.binds?.length ?? 0) + (x._binds?.length ?? 0) > 0;
  });
  let list: Face[];
  if (own.length) list = own.map((e) => ({ name: e.expressionName, vrm: true }));
  else {
    const keys = new Set<string>();
    for (const m of bodyFace) for (const k of Object.keys(m.morphTargetDictionary ?? {})) if (k.startsWith("EA_")) keys.add(k.slice(3));
    list = mapFaces(keys);
  }
  const rank = (n: string) => {
    const i = EMOTIONS.indexOf(n);
    return i < 0 ? (VOWELS.includes(n) ? 50 : 20) : i;
  };
  return list.sort((a, b) => rank(a.name) - rank(b.name));
}

function applyFace(rig: Rig, name: string, weight = 1, blink = 0) {
  for (const m of rig.bodyFace) m.morphTargetInfluences?.fill(0);
  const em = rig.vrm.expressionManager;
  if (em) for (const e of em.expressions) em.setValue(e.expressionName, 0);
  const x = name ? rig.faces.find((e) => e.name === name) : undefined;
  const b = BLINKS.includes(name) ? 0 : blink;
  const keys = (e: Face, w: number) => {
    for (const m of rig.bodyFace)
      for (const [k, v] of Object.entries(e.keys ?? {})) {
        const i = m.morphTargetDictionary[k];
        if (i !== undefined) m.morphTargetInfluences[i] = Math.min(1, m.morphTargetInfluences[i] + v * w);
      }
  };
  if (x) {
    if (x.vrm) em?.setValue(name, weight);
    else keys(x, weight);
  }
  if (b <= 0) return;
  const bx = rig.faces.find((e) => e.name === "blink");
  if (!bx) return;
  if (bx.vrm) return em?.setValue("blink", b);
  if (!(x && weight > 0 && x.block)) keys(bx, b);
}

// The automatic blink: now and then the eyes close quickly, stay shut a moment and open a little slower.
class Blink {
  t0 = -1;
  next = -1;
  again = false;
  weight(now: number) {
    const ease = (x: number) => x * x * (3 - 2 * x);
    if (this.next < 0) this.next = now + 1 + Math.random() * 2;
    if (this.t0 < 0) {
      if (now < this.next) return 0;
      this.t0 = now;
    }
    const t = now - this.t0;
    if (t < 0.06) return ease(t / 0.06);
    if (t < 0.1) return 1;
    if (t < 0.2) return 1 - ease((t - 0.1) / 0.1);
    this.t0 = -1;
    if (this.again) {
      this.again = false;
      this.next = now + 0.08 + Math.random() * 0.08;
    } else {
      this.next = now + 2 + Math.random() * 4;
      this.again = Math.random() < 0.2;
    }
    return 0;
  }
  reset() {
    this.t0 = this.next = -1;
    this.again = false;
  }
}

// Thumbnails framed on the face, straight from the front without perspective, eyes looking ahead.
function faceShots(view: VrmView, rig: Rig, px = 128) {
  const vrm = rig.vrm;
  const hb = vrm.humanoid;
  const l = hb.getRawBoneNode("leftEye");
  const r = hb.getRawBoneNode("rightEye");
  vrm.scene.updateMatrixWorld(true);
  const c = l && r ? l.getWorldPosition(new T.Vector3()).add(r.getWorldPosition(new T.Vector3())).multiplyScalar(0.5) : (hb.getRawBoneNode("head")?.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.07, 0.02)) ?? new T.Vector3(0, 1.4, 0));
  const half = 0.12;
  const y = c.y - 0.025;
  const cam = new T.OrthographicCamera(-half, half, half, -half, 0.1, 50);
  cam.position.set(c.x, y, c.z + 5);
  cam.lookAt(c.x, y, c.z);
  const tmp = new T.Scene();
  tmp.add(new T.HemisphereLight(0xffffff, 0x444444, 1.1));
  const key = new T.DirectionalLight(0xffffff, 1.4);
  key.position.set(1.2, 2.2, 1.6);
  tmp.add(key);
  const parent = vrm.scene.parent;
  tmp.add(vrm.scene);
  const gl = view.renderer;
  const rt = new T.WebGLRenderTarget(px, px, { samples: 4 });
  rt.texture.colorSpace = T.SRGBColorSpace;
  const look = vrm.lookAt;
  const auto = look?.autoUpdate;
  if (look) {
    look.autoUpdate = false;
    look.yaw = 0;
    look.pitch = 0;
  }
  const buf = new Uint8Array(px * px * 4);
  const shots: Record<string, string> = {};
  const out = h("canvas", { width: px, height: px });
  const ctx = out.getContext("2d")!;
  const img = ctx.createImageData(px, px);
  const was = gl.getRenderTarget();
  for (const { name } of rig.faces) {
    applyFace(rig, name, 1);
    vrm.update(0);
    gl.setRenderTarget(rt);
    gl.setClearColor(0xffffff, 0);
    gl.clear();
    gl.render(tmp, cam);
    gl.readRenderTargetPixels(rt, 0, 0, px, px, buf);
    for (let row = 0; row < px; row++) img.data.set(buf.subarray((px - 1 - row) * px * 4, (px - row) * px * 4), row * px * 4);
    ctx.putImageData(img, 0, 0);
    shots[name] = out.toDataURL("image/png");
  }
  gl.setRenderTarget(was);
  rt.dispose();
  if (look) look.autoUpdate = !!auto;
  (parent ?? view.scene).add(vrm.scene);
  applyFace(rig, "");
  return shots;
}

export function lateUi(host: {
  id(): string;
  detail(): CharacterDetail | null;
  /** The step shown, the finished character included ("done"). */
  step(): string;
  /** No saving: the agent works on it, or an earlier step is being looked at. */
  readOnly(): boolean;
  /** The agent holds the character. */
  running(): boolean;
  redraw(): void;
  say(e: unknown): string;
}) {
  const W: Record<string, State> = {};
  const st = () => (W[host.id()] ??= fresh());
  let view: VrmView | null = null;
  let rig: Rig | null = null;
  let face: { url: string; obj: Promise<T.Object3D | null> } | null = null;
  let motions: { id: string; name: string; url: string }[] = [];
  let motionsLoaded = false;
  let sayT = 0;
  let current: { name: string; weight: number; blink: number } | null = null;
  let camMode = "";
  const blink = new Blink();
  let gazeTimer = 0;
  let moreOpen = false;
  let infoTimer = 0;
  // Request buttons whose state follows a text the user types (they are made in workspace.ts).
  const watched: [HTMLButtonElement, () => boolean][] = [];

  const mode = () => {
    const s = host.step();
    if (s === "rig") return "test";
    if (s === "expressions") return "face";
    return "play";
  };
  const level = () => (host.detail() as { level?: number } | null)?.level ?? 0;

  function makeRig(vrm: VRM, bodyFace: FaceMesh[]): Rig {
    return { vrm, faces: facesOf(vrm, bodyFace), bodyFace, shots: null, octa: null, gazeBase: null, outer: 12, playing: null, idleT: 0 };
  }

  // The VRM on the view changed (or not yet seen): rebuild what hangs on it.
  function sync() {
    const vrm = view?.vrm ?? null;
    if (!vrm) {
      rig = null;
      return null;
    }
    if (rig?.vrm === vrm) return rig;
    rig = makeRig(vrm, []);
    current = null;
    camMode = "";
    const d = host.detail();
    const url = d?.files?.expressions;
    if (url && !d?.integrated && !rig.faces.length && view) {
      if (face?.url !== url) face = { url, obj: view.loadGltf(url).then((g) => g.scene).catch(() => null) };
      const owner = rig;
      void face.obj.then((obj) => {
        if (!obj || rig !== owner) return;
        owner.bodyFace = attachFace(vrm, obj);
        owner.faces = facesOf(vrm, owner.bodyFace);
        owner.shots = null;
        host.redraw();
      });
    }
    return rig;
  }

  function showBones(std: boolean, spr: boolean) {
    if (!rig) return;
    if ((std || spr) && !rig.octa) rig.octa = buildBones(rig.vrm);
    if (!rig.octa) return;
    rig.octa.std.forEach((g) => (g.visible = std));
    rig.octa.spr.forEach((g) => (g.visible = spr));
  }

  const gazeScale = () => st().gazeScale ?? host.detail()?.gazeScale ?? 1;
  const gazeDegrees = (k = gazeScale()) => `${Math.round((rig?.outer ?? 12) * k)}°`;
  const boneGaze = () => rig?.vrm.lookAt?.applier instanceof VRMLookAtBoneApplier;

  function tick(dt: number) {
    if (!view) return;
    const r = sync();
    const s = st();
    const m = mode();
    view.controls.autoRotate = false;
    if (!r) return;
    const vrm = r.vrm;
    // The eyes: a chosen direction in the expressions step; elsewhere they follow the camera.
    const look = vrm.lookAt;
    if (look?.applier instanceof VRMLookAtBoneApplier) {
      const ap = look.applier;
      const maps = [ap.rangeMapHorizontalOuter, ap.rangeMapHorizontalInner, ap.rangeMapVerticalUp, ap.rangeMapVerticalDown];
      if (!r.gazeBase) {
        r.gazeBase = maps.map((x) => x.outputScale);
        r.outer = ap.rangeMapHorizontalOuter.outputScale;
      }
      const k = gazeScale();
      maps.forEach((x, i) => (x.outputScale = r.gazeBase![i] * k));
    }
    if (look) {
      const g = m === "face" ? s.gaze : "camera";
      if (g === "camera") {
        if (!look.autoUpdate || look.target !== view.camera) {
          look.target = view.camera;
          look.autoUpdate = true;
        }
      } else {
        const [y, p] = GAZE[g] ?? GAZE.front;
        look.autoUpdate = false;
        look.yaw = y;
        look.pitch = p;
      }
    }
    showBones(m === "test" && s.bones, m === "test" && s.springs);
    if (m === "test" || m === "face") {
      if (r.playing) {
        r.playing = null;
        view.stopMotion();
      }
      if (m === "test" && level() >= 3) testPose(vrm, s.test);
      else vrm.humanoid.resetNormalizedPose();
    }
    if (s.shake > 0) {
      s.shake = Math.max(0, s.shake - dt * 1.4);
      const hips = vrm.humanoid.getNormalizedBoneNode("hips");
      if (hips) hips.rotation.y = Math.sin(s.shake * 24) * 0.35 * s.shake;
    }
    if (m === "play") {
      const want = s.posing ? "pose" : s.motion;
      if (r.playing !== want) {
        r.playing = want;
        view.stopMotion();
        vrm.humanoid.resetNormalizedPose();
        const url = want === "walk" ? WALK : motions.find((x) => x.id === want)?.url;
        if (url) void view.playVrma(url).catch((e) => toast(host.say(e)));
      }
      const go = s.playing && !s.posing;
      view.motionSpeed(go ? 1 : 0);
      if (want === "pose") vrm.humanoid.resetNormalizedPose();
      if (want === "idle") {
        if (go) r.idleT += dt;
        const hb = vrm.humanoid;
        const sw = Math.sin(r.idleT * 1.6);
        hb.getNormalizedBoneNode("leftUpperArm")?.rotation.set(0, 0, -1.15);
        hb.getNormalizedBoneNode("rightUpperArm")?.rotation.set(0, 0, 1.15);
        hb.getNormalizedBoneNode("chest")?.rotation.set(sw * 0.03, 0, 0);
        hb.getNormalizedBoneNode("head")?.rotation.set(-sw * 0.02, Math.sin(r.idleT * 0.7) * 0.08, 0);
      }
      view.controls.autoRotate = s.turn;
      view.controls.autoRotateSpeed = 1.6;
    }
    // Thumbnails once per model in the steps that show faces.
    if ((m === "face" || host.step() === "done") && !r.shots && r.faces.length && level() >= 4) {
      r.shots = faceShots(view, r);
      current = null;
      host.redraw();
    }
    if (!sayT) {
      let name = "";
      let weight = 1;
      let b = 0;
      if (m === "face") {
        name = pick();
        weight = s.exprW;
        if (s.blink) b = blink.weight(performance.now() / 1000);
      } else if (host.step() === "done") name = s.pexpr;
      if (!current || current.name !== name || current.weight !== weight || current.blink !== b) {
        applyFace(r, name, weight, b);
        current = { name, weight, blink: b };
      }
    }
    const cam = m === "face" ? "face" : m === "play" ? s.cam : "home";
    if (camMode !== cam) {
      camMode = cam;
      view.focus(cam);
    }
  }

  const faceNames = () => (rig?.faces ?? []).map((f) => f.name);
  function pick() {
    const s = st();
    const names = faceNames();
    if (!names.includes(s.expr)) s.expr = names.find((n) => !VOWELS.includes(n)) ?? names[0] ?? "";
    return s.expr;
  }

  function section(title: string, ...kids: (Node | null)[]) {
    return h("div", { class: "st-vrm-sec" }, h("p", { class: "st-vrm-label" }, title), ...kids.filter((k): k is Node => !!k));
  }
  function range(label: string, min: number, max: number, step: number, value: number, text: (v: number) => string, onInput: (v: number) => void, disabled = false) {
    const out = h("output", null, text(value));
    const sl = slider({ label, min, max, step, value, disabled, onInput: (v) => ((out.textContent = text(v)), onInput(v)) });
    return h("label", { class: "st-vrm-sl" }, h("span", null, label), sl.root, out);
  }

  // The kit's ckb(): a box, the name with its count, and the colour the bones are drawn in.
  const ck = (label: string, n: number, color: string, on: boolean, set: (on: boolean) => void) =>
    h("label", { class: "st-vrm-ck" }, checkbox({ checked: on, onChange: set }).root, h("span", null, label, h("em", null, String(n))), h("b", { style: { background: color } }));

  function waitingVrm() {
    if (view?.vrm) return null;
    return h("p", { class: "st-vrm-hint" }, L("Đang nạp VRM…", "Loading the VRM…"));
  }

  /* ---------- rig ---------- */
  function rigPanel() {
    const w = waitingVrm();
    if (w) return [w];
    if (level() < 3) return [h("p", { class: "st-vrm-hint" }, L("Chưa rig. Bấm Nhờ rig ở bước Tỷ lệ.", "Not rigged yet. Press Request rigging in the Proportions step."))];
    const s = st();
    const n = boneCounts(rig?.vrm ?? null);
    const show = section(
      L("Hiện", "Show"),
      ck(L("Xương chuẩn", "Standard bones"), n.bones, "#dfe3f2", s.bones, (on) => (s.bones = on)),
      ck(L("Xương đung đưa", "Swaying parts"), n.springs, "#ffb04a", s.springs, (on) => (s.springs = on)),
    );
    const move = section(
      L("Thử khớp", "Move to check"),
      ...tests().map(([k, label, a, b]) => range(label, a, b, 1, s.test[k], (v) => `${v}°`, (v) => (s.test[k] = v))),
      h(
        "div",
        { class: "st-vrm-seg" },
        button({ variant: "outline", size: "sm", onClick: () => ((s.test = fresh().test), host.redraw()) }, L("Về tư thế đầu", "Reset")),
        button({ variant: "outline", size: "sm", onClick: () => (s.shake = 1) }, L("Lắc thử phần đung đưa", "Check the swaying parts")),
      ),
    );
    return [show, move];
  }

  /* ---------- expressions ---------- */
  function exprPanel() {
    const w = waitingVrm();
    if (w) return [w];
    if (level() < 4 || !faceNames().length) return [h("p", { class: "st-vrm-hint" }, level() < 4 ? L("Chưa có biểu cảm. Bấm Nhờ biểu cảm ở bước Rig.", "No expressions yet. Press Request expressions in the Rigging step.") : L("Đang nạp biểu cảm…", "Loading the expressions…"))];
    const s = st();
    const ro = host.readOnly();
    const cur = pick();
    const out: Node[] = [section(L("Độ mạnh", "Strength"), range(exprLabel(cur), 0, 100, 1, Math.round(s.exprW * 100), (v) => `${v}%`, (v) => (s.exprW = v / 100)))];
    const vow = VOWELS.filter((v) => faceNames().includes(v));
    if (vow.length)
      out.push(
        section(
          L("Khẩu hình", "Mouth"),
          h("div", { class: "st-vrm-vow" }, ...vow.map((v) => h("button", { type: "button", class: cur === v ? "on" : "", "aria-pressed": String(cur === v), on: { click: () => ((s.expr = v), (s.exprW = 1), host.redraw()) } }, exprLabel(v)))),
          h("button", { type: "button", class: "st-vrm-btnw", on: { click: sayVowels } }, ico("play", 14), L("Đọc lần lượt", "Play through")),
        ),
      );
    out.push(section(L("Chớp mắt", "Blink"), h("label", { class: "st-vrm-sw-row" }, switchControl({ checked: s.blink, onChange: (on) => ((s.blink = on), blink.reset()) }).root, L("Tự chớp mắt", "Blink now and then"))));
    if (boneGaze())
      out.push(
        section(
          L("Hướng nhìn", "Gaze"),
          h("label", { class: "st-vrm-sw-row" }, switchControl({ checked: s.gaze === "camera", onChange: (on) => ((s.gaze = on ? "camera" : "front"), host.redraw()) }).root, L("Nhìn theo camera", "Look at the camera")),
          h("div", { class: "st-vrm-vow" }, ...Object.keys(GAZE).map((k) => h("button", { type: "button", class: s.gaze === k ? "on" : "", "aria-pressed": String(s.gaze === k), on: { click: () => ((s.gaze = k), host.redraw()) } }, gazeLabel(k)))),
          range(L("Độ xoay mắt", "How far the eyes turn"), 50, 250, 5, Math.round(gazeScale() * 100), (v) => gazeDegrees(v / 100), (v) => saveGaze(v / 100), ro),
          h("p", { class: "st-vrm-hint" }, L("Lưu vào VRM khi xuất.", "Saved into the VRM on export.")),
        ),
      );
    const note = textarea({ rows: 3, value: s.note, readOnly: ro, placeholder: L("Ví dụ: miệng cười nhỏ lại một chút", "e.g. make the smiling mouth a little smaller") });
    note.title = L("Cần sửa gì · Đưa vào lời nhờ làm lại biểu cảm", "What to change · Goes into the request to redo the expressions");
    note.addEventListener("input", () => {
      s.note = note.value;
      refreshWatched();
    });
    out.push(section(L("Cần sửa gì", "What to change"), note));
    return out;
  }

  function exprBox() {
    const on = level() >= 4 && faceNames().length > 0;
    const s = st();
    const cur = on ? pick() : "";
    const grid = h("div", { class: "st-vrm-exg" });
    if (on) for (const n of faceNames().filter((x) => !VOWELS.includes(x))) grid.append(faceButton(n, cur === n, () => ((s.expr = n), (s.exprW = 1), host.redraw())));
    else grid.append(...ghosts(6, host.running()));
    return box("st-vrm-exl", L("Biểu cảm", "Expression"), grid);
  }

  function faceButton(n: string, on: boolean, click: () => void) {
    const shot = rig?.shots?.[n];
    return h("button", { type: "button", class: "st-vrm-face" + (on ? " on" : ""), title: exprLabel(n), "aria-pressed": String(on), on: { click } }, shot ? h("img", { src: shot, alt: "" }) : null, h("span", null, exprLabel(n)));
  }

  function sayVowels() {
    if (!rig) return;
    window.clearInterval(sayT);
    const vow = VOWELS.filter((v) => faceNames().includes(v));
    let i = 0;
    const r = rig;
    sayT = window.setInterval(() => {
      if (i < vow.length) applyFace(r, vow[i++], 1);
      else {
        window.clearInterval(sayT);
        sayT = 0;
        current = null;
      }
    }, 380);
  }

  function saveGaze(k: number) {
    const s = st();
    s.gazeScale = k;
    const id = host.id();
    window.clearTimeout(gazeTimer);
    gazeTimer = window.setTimeout(() => {
      void vrmApi
        .patchGaze(id, k)
        .then((r) => {
          const d = host.detail();
          if (d && d.id === id) d.gazeScale = r.gazeScale;
        })
        .catch((e) => toast(host.say(e)));
    }, 600);
  }

  /* ---------- test drive and the finished character ---------- */
  function motionsPanel() {
    const s = st();
    if (!motionsLoaded) {
      motionsLoaded = true;
      void vrmApi
        .motions()
        .then((list) => ((motions = list), host.redraw()))
        .catch(() => (motionsLoaded = false));
    }
    const pickMotion = (id: string) => () => {
      Object.assign(s, { motion: id, posing: false, playing: true });
      host.redraw();
    };
    const item = (on: boolean, icon: Ico, label: string, click: () => void, extra: Record<string, string> = {}) =>
      h("button", { type: "button", class: "st-vrm-mi" + (on ? " on" : ""), "aria-pressed": String(on), ...extra, on: { click } }, ico(icon, 18), h("span", null, label));
    const list = h(
      "div",
      { class: "st-vrm-mlist" },
      ...motionList().map(([id, label, icon]) => item(s.motion === id && !s.posing, icon, label, pickMotion(id))),
      ...motions.map((m) => item(s.motion === m.id && !s.posing, "walk", m.name, pickMotion(m.id))),
      item(s.posing, "tpose", L("Đứng yên", "Stand still"), () => (Object.assign(s, { posing: true, playing: false }), host.redraw())),
      h(
        "button",
        { type: "button", class: "st-vrm-mi add", disabled: host.running(), title: L("Thêm chuyển động · Chọn file VRMA (hoạt ảnh VRM). Chuyển động đã thêm dùng được cho mọi nhân vật", "Add a motion · Choose a VRMA (VRM animation) file. Added motions work with every character"), on: { click: addMotion } },
        ico("plus", 18),
        h("span", null, L("Thêm chuyển động", "Add a motion")),
      ),
    );
    return box("st-vrm-mot", L("Chuyển động", "Motions"), list);
  }

  const moving = () => !st().posing && st().playing;
  function motionName() {
    const s = st();
    if (s.posing) return L("Đang đứng", "Standing");
    return motionList().find((m) => m[0] === s.motion)?.[1] ?? motions.find((m) => m.id === s.motion)?.name ?? "";
  }

  // The viewer's title and tools (the kit's viewport() header): camera and turn for the test drive and the
  // finished character, "frame the face" for the expressions.
  function viewHead(edit: boolean): { title: string; tools: Node[] } {
    const step = host.step();
    const s = st();
    if (step === "rig") return { title: level() >= 3 ? L("Model đã rig", "Rigged model") : L("Model hiện tại", "Current model"), tools: [] };
    if (step === "expressions") {
      if (!(level() >= 4 && faceNames().length)) return { title: L("Model hiện tại", "Current model"), tools: [] };
      const faceBtn = h("button", { type: "button", class: "st-vrm-ib sm", "aria-label": L("Nhìn vào mặt", "Frame the face"), title: L("Nhìn vào mặt", "Frame the face"), on: { click: () => (camMode = "") } }, ico("face", 16));
      return { title: L(`Biểu cảm · ${exprLabel(pick())}`, `Expression · ${exprLabel(pick())}`), tools: [faceBtn] };
    }
    const cam = (k: "home" | "face", label: string) =>
      h("button", { type: "button", class: s.cam === k ? "on" : "", "aria-pressed": String(s.cam === k), on: { click: () => ((s.cam = k), (s.turn = false), host.redraw()) } }, label);
    const turn = h("button", { type: "button", class: "st-vrm-btnsm" + (s.turn ? " on" : ""), "aria-pressed": String(s.turn), on: { click: () => ((s.turn = !s.turn), host.redraw()) } }, ico("rotate", 15), L("Xoay", "Turn"));
    return { title: edit ? L("Nhân vật hiện tại", "Current character") : L("Khung xem", "Viewer"), tools: [h("span", { class: "st-vrm-vseg" }, cam("home", L("Cả người", "Body")), cam("face", L("Mặt", "Face"))), turn] };
  }

  // Under the viewer: play or pause, a moving bar while it plays, and the motion's name (the kit's k-trans).
  function transport() {
    const s = st();
    const mv = moving();
    const label = mv ? L("Tạm dừng", "Pause") : L("Chạy", "Play");
    return h(
      "footer",
      { class: "st-vrm-trans" },
      h(
        "button",
        { type: "button", class: "st-vrm-round", "aria-label": label, title: label, on: { click: () => (s.posing ? Object.assign(s, { posing: false, playing: true }) : (s.playing = !s.playing), host.redraw()) } },
        ico(mv ? "pause" : "play", 18),
      ),
      h("div", { class: "st-vrm-tl" + (mv ? " run" : "") }, h("i")),
      h("span", { class: "st-vrm-tt" }, motionName()),
    );
  }

  /** The left column of the late steps: the faces (expressions), the motions (test drive), both (finished). */
  function leftCol(): HTMLElement[] {
    const step = host.step();
    if (step === "expressions") return [exprBox()];
    if (step === "review") return [motionsPanel()];
    if (step === "done") return [motionsPanel(), pickFacePanel()];
    return [];
  }

  function addMotion() {
    const i = h("input", { type: "file", accept: ".vrma" });
    i.addEventListener("change", async () => {
      const f = i.files?.[0];
      if (!f || !view) return;
      try {
        await view.checkVrma(f);
      } catch {
        toast(L("File này không dùng làm chuyển động được", "This file cannot be used as a motion"));
        return;
      }
      try {
        const m = await vrmApi.addMotion(f);
        motions = await vrmApi.motions();
        Object.assign(st(), { motion: m.id, posing: false, playing: true });
        toast(L("Đã thêm chuyển động · ", "Motion added · ") + m.name);
        host.redraw();
      } catch (e) {
        toast(L("Không thêm được: ", "Could not add it: ") + host.say(e));
      }
    });
    i.click();
  }

  function pickFacePanel() {
    const s = st();
    const grid = h(
      "div",
      { class: "st-vrm-exg st-vrm-ex3" },
      h("button", { type: "button", class: "st-vrm-ex none" + (s.pexpr ? "" : " on"), "aria-label": L("Không", "None"), title: L("Không", "None"), "aria-pressed": String(!s.pexpr), on: { click: () => ((s.pexpr = ""), host.redraw()) } }, ico("x", 18)),
    );
    for (const n of faceNames().filter((x) => !VOWELS.includes(x))) {
      const b = faceButton(n, s.pexpr === n, () => ((s.pexpr = n), host.redraw()));
      b.querySelector("span")?.remove();
      grid.append(b);
    }
    return box("st-vrm-pex", L("Biểu cảm", "Expression"), grid);
  }

  function info() {
    const s = st();
    return (s.info ??= { ...INFO_DEFAULT, name: host.detail()?.name ?? "", ...(host.detail()?.info ?? {}) });
  }

  function infoPanel() {
    const f = info();
    const ro = host.running() || (host.readOnly() && !host.detail()?.finished);
    const text = (k: string, label: string, ph = "") => {
      const el = input({ value: f[k] ?? "", readOnly: ro, placeholder: ph });
      el.addEventListener("input", () => setInfo(k, el.value));
      return field({ label, control: el }).root;
    };
    const sel = (k: string, label: string) => field({ label, control: select({ value: f[k], disabled: ro, options: selChoices()[k].map(([value, l]) => ({ value, label: l })), onChange: (v) => setInfo(k, v) }).select }).root;
    const more = h(
      "details",
      { class: "st-vrm-more" },
      h("summary", null, L("Thêm", "More")),
      text("author", L("Tác giả", "Author")),
      h("div", { class: "st-vrm-two" }, text("version", L("Phiên bản", "Version")), text("contact", L("Liên hệ", "Contact"), "URL")),
      sel("avatar", L("Ai được đóng vai", "Who can use it")),
      sel("commercial", L("Dùng thương mại", "Commercial use")),
      sel("modify", L("Sửa đổi", "Modification")),
      sel("credit", L("Ghi tên tác giả", "Credit")),
    );
    more.open = moreOpen || !f.author?.trim();
    more.addEventListener("toggle", () => (moreOpen = more.open));
    return section(L("Thông tin model", "Model info"), text("name", L("Tên", "Name")), more);
  }

  function setInfo(k: string, v: string) {
    const s = st();
    s.info = { ...info(), [k]: v };
    const id = host.id();
    const body = s.info;
    window.clearTimeout(infoTimer);
    infoTimer = window.setTimeout(() => {
      void vrmApi
        .patchInfo(id, body)
        .then((r) => {
          const d = host.detail();
          if (d && d.id === id) d.info = r.info;
        })
        .catch((e) => toast(host.say(e)));
    }, 600);
  }

  function freePanel() {
    const s = st();
    const ro = host.running();
    const skills = h(
      "div",
      { class: "st-vrm-skills" },
      ...skillList().map(([k, label, tip, icon]) =>
        h("button", { type: "button", class: "st-vrm-skill" + (s.skill === k ? " on" : ""), "aria-pressed": String(s.skill === k), title: `${label} · ${tip}`, on: { click: () => ((s.skill = k), host.redraw()) } }, ico(icon, 18), h("b", null, label)),
      ),
    );
    const req = textarea({ rows: 5, value: s.req, readOnly: ro, placeholder: L("Ví dụ: cắt mái ngắn đi một chút", "e.g. make the bangs a little shorter") });
    req.addEventListener("input", () => {
      s.req = req.value;
      refreshWatched();
    });
    const attach = h("label", { class: "st-vrm-sw-row" }, switchControl({ checked: s.attach, disabled: ro, onChange: (on) => (s.attach = on) }).root, L("Gửi kèm ảnh khung xem này", "Attach a picture of this view"));
    const rulesBox = h("details", { class: "st-vrm-det" }, h("summary", null, ico("chev", 14), L("Xem các quy tắc được thêm", "See the rules that are added")), h("div", { class: "st-vrm-tmpl" }, rules()));
    return [section(L("Cần sửa gì", "What to change"), skills), section(L("Lời nhờ", "Your request"), req), section(L("Đính kèm", "Attached"), attach, rulesBox)];
  }

  function refreshWatched() {
    for (const [b, ok] of watched) if (b.isConnected && !b.dataset.busy) b.disabled = !ok();
  }

  return {
    attach(v: VrmView) {
      view = v;
      camMode = "";
      v.onFrame(tick);
    },
    detach() {
      if (view) {
        view.onFrame(null);
        view.controls.autoRotate = false;
        if (rig?.octa) showBones(false, false);
      }
      window.clearInterval(sayT);
      sayT = 0;
      view = null;
      rig = null;
    },
    rigPanel,
    exprPanel,
    leftCol,
    viewHead,
    transport,
    /** The test drive and the finished character's Preview: the model info. */
    infoPanel: () => [waitingVrm() ?? infoPanel()],
    /** The finished character's Request mode. */
    freePanel,
    note: () => st().note.trim(),
    freeInput: () => ({ skill: st().skill, text: st().req.trim(), attach: st().attach }),
    author: () => info().author?.trim() ?? "",
    /** A request button that turns on once its text is written. */
    watch(b: HTMLButtonElement | null, ok: () => boolean) {
      if (!b) return;
      for (let i = watched.length - 1; i >= 0; i--) if (!watched[i][0].isConnected) watched.splice(i, 1);
      // Off for another reason (busy, another character at work): typing never turns it on.
      if (b.disabled) b.dataset.busy = "1";
      else b.disabled = !ok();
      watched.push([b, ok]);
    },
    /** The free request's picture of the view, sent after the request is saved. */
    async sendPicture(requestId: string) {
      if (!st().attach || !view) return;
      const png = await view.picture();
      if (png) await vrmApi.attachRequest(requestId, png);
    },
    reset() {
      window.clearTimeout(gazeTimer);
      window.clearTimeout(infoTimer);
      face = null;
      rig = null;
      current = null;
      camMode = "";
    },
  };
}
