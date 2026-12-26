// Xưởng nhân vật, step 4 Tỉ lệ (round A5, docs/planning/charakuru.md sections 2, 3.3 and 4): the user sets the size and
// place of the head and the body with a gizmo, reads them on a ruler in three frames and fits the three-view pictures
// behind the model; the agent then rigs it (request `rig`). Behaviour is the Charakuru kit 2.0.0's
// (charakuru/public/app/steps/early-3d.mjs, part-gizmo.mjs), the logic in proportion-data.ts; the interface is the
// Studio's:
//   viewport   the main view is the free frame (Tự do: the Studio camera, the gizmo on the chosen part, a click on the
//              head or the body chooses it), the front and side frames (Chính diện, Bên phải) are orthographic and
//              drawn by the same renderer into two boxes on the right of the cell, each with its ruler and its
//              three-view picture. They go through the same post chain as the main view: no second WebGL context.
//   inspector  in Bước (slot step-tools): the part, Số đo (height, head, shoulders, inseam), Nhập số with Về mặc
//              định, Ảnh ba mặt (on or off, how solid, which picture is fitted, size, height, sideways, Về mặc định)
//   frame      the source picture, when there is one
// Every action is an `avatar.*` command; a drag of the gizmo, a typed number, Về mặc định and every three-view change
// is one entry of the Studio's history (Ctrl+Z) and one save (PATCH early {proportion} or {threeView}), sent when the
// gesture ends. A step already passed, or a character the agent works on, is shown read-only.
// The parts are built on entering the step and every geometry and texture is given back on leaving it.
import { t } from "../../lang";
import "./proportion.css";
import * as T from "three";
import { renderHooks } from "../../renderhooks";
import { parseFBX } from "../../../../packages/avatar/fbx.mjs";
import { h } from "../../ui/dom";
import { keyText } from "../../ui/keymap";
import { button } from "../../ui/button";
import { commands, type Command } from "../../ui/commands";
import { numberField, pressed } from "../../ui/field";
import { drag, dragging, giveUp } from "../../ui/gesture";
import { history } from "../../ui/history";
import { tokenColour } from "../../ui/token-colour";
import { offer } from "../../ui/palette";
import { computed, effect, signal, type Read } from "../../ui/store";
import { errorWords, fileBytes, type AvatarApi, type Character, type Early } from "../api";
import type { Place } from "../steps";
import { changeScope } from "../scope";
import type { avatarStage } from "../stage";
import {
  applyPlacement,
  AXES,
  baseOf,
  bodyPoints,
  characterRows,
  defaultThreeView,
  dimsOf,
  dragMove,
  dragStart,
  fitBox,
  flatCamera,
  guideEdit,
  guidePose,
  guideReset,
  headBox,
  measureRest,
  ndc,
  numberEdit,
  placeParts,
  resetPart,
  ROLE_PART,
  rulerMarks,
  rulerSpots,
  shown as shownValue,
  threeViewOf,
  toScreen,
  withPart,
  worldPerPixel,
  type Dims,
  type Drag,
  type GuideKey,
  type GuideView,
  type HandleKey,
  type NumKey,
  type Part,
  type Picture,
  type Placements,
  type Proportion,
  type Rect,
  type Rest,
  type ThreeView,
  type Triple,
} from "./proportion-data";
import { sampleGeometry, samplePicture, type SampleRole } from "./proportion-sample";

const GROUP = t("Character workshop");
/** What the step's frame says under its title. */
export const PROPORTION_NOTE = t("Click the head or the body to choose the part. Drag an arrow to move along an axis, the white ball to move freely, the white ring to change the size.");
const PART_WORDS: Record<Part, string> = { head: t("Head"), body: t("Body") };
const VIEW_WORDS: Record<GuideView, string> = { front: t("Front view"), side: t("Right side") };
/** The camera layers of the front and side frames' rulers (the main view sees neither). */
const LAYER = { front: 5, side: 6 } as const;

interface Assembled {
  role: string;
  path: string;
  url: string;
  normalization?: { scale: number; offset: Triple } | null;
  orientation?: Triple | null;
  resources?: { path: string; url: string }[];
}
interface Data {
  id: string;
  updatedAt: string | null;
  source: { url: string } | null;
  assembled: Assembled[];
  placements: Placements;
  proportion: Proportion | null;
  threeViews: Record<string, { url: string }>;
  threeView: ThreeView;
}
const asData = (e: Early): Data => ({
  id: e.id,
  updatedAt: e.updatedAt,
  source: e.source,
  assembled: (e.assembled as Assembled[]) ?? [],
  placements: (e.placements as Placements) ?? {},
  proportion: (e.proportion as Proportion | null) ?? null,
  threeViews: e.threeViews ?? {},
  threeView: threeViewOf(e.threeView as Partial<ThreeView> | null),
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Give back everything an object holds on the GPU (as the stage does for a step's content). */
function free(o: T.Object3D) {
  o.traverse((n) => {
    const m = n as T.Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat()) {
      if (!mat) continue;
      for (const v of Object.values(mat)) if (v instanceof T.Texture) v.dispose();
      mat.dispose();
    }
  });
  o.removeFromParent();
}

/* ---------- the parts ---------- */
const COLORS: Record<SampleRole, number> = { body: 0xb9bcc3, head_neutral: 0xe6cfbf, hair: 0x5d5466 }; // check-ui: ok the sample model's materials
/** A Blender XYZ rotation as a group around the model (orient). */
function orient(root: T.Object3D, o?: Triple | null) {
  if (!o || o.every((n) => n === 0)) return root;
  const g = new T.Group();
  applyPlacement(g, { position: [0, 0, 0], scale: 1, rotation: o });
  g.add(root);
  return g;
}
/** The FBX file's own axes and unit (models.mjs sourceMatrix). */
function sourceMatrix(settings: Record<string, number> = {}) {
  const s: Record<string, number> = { CoordAxis: 0, CoordAxisSign: 1, UpAxis: 1, UpAxisSign: 1, FrontAxis: 2, FrontAxisSign: 1, UnitScaleFactor: 1, ...settings };
  const rows = ["Coord", "Up", "Front"].map((k) => {
    const row = [0, 0, 0];
    row[s[k + "Axis"]] = s[k + "AxisSign"];
    return row;
  });
  const unit = s.UnitScaleFactor * 0.01;
  return new T.Matrix4().set(...(rows[0] as Triple), 0, ...(rows[1] as Triple), 0, ...(rows[2] as Triple), 0, 0, 0, 0, 1).scale(new T.Vector3(unit, unit, unit));
}
/** One assembled part as the kit shows it: its FBX (or the mock's sample), normalized, then turned. In MToon's place, a
 *  toon material on the same colour map. */
async function loadPart(a: Assembled): Promise<T.Object3D> {
  let model: T.Object3D;
  if (a.url.startsWith("mock:")) {
    const role = a.url.slice(5) as SampleRole;
    const mesh = new T.Mesh(sampleGeometry(role), new T.MeshStandardMaterial({ color: COLORS[role] ?? COLORS.body, roughness: 0.8 }));
    mesh.castShadow = true;
    model = mesh;
  } else {
    const bytes = await fileBytes(a.url, { cache: "no-store" });
    const manager = new T.LoadingManager();
    const dir = a.path.slice(0, a.path.lastIndexOf("/") + 1);
    manager.setURLModifier((url) => {
      if (url.startsWith("blob:") || url.startsWith("data:")) return url;
      const name = decodeURIComponent(url).replaceAll("\\", "/").replace(/^\.\//, "");
      const list = a.resources ?? [];
      const hit = list.find((r) => r.path === dir + name || r.path === name) ?? list.find((r) => r.path.split("/").pop() === name.split("/").pop());
      return hit?.url ?? "data:,";
    });
    const root = parseFBX(bytes, manager);
    const made = new Map<T.Material, T.Material>();
    root.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const conv = (x: T.Material) => {
        if (!made.has(x)) {
          const src = x as T.MeshStandardMaterial;
          made.set(x, new T.MeshToonMaterial({ map: src.map ?? null, color: src.color ?? new T.Color(), transparent: src.transparent, alphaTest: src.alphaTest, side: T.DoubleSide }));
        }
        return made.get(x)!;
      };
      m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
    });
    for (const x of made.keys()) x.dispose();
    const wrap = new T.Group();
    wrap.matrixAutoUpdate = false;
    wrap.matrix.copy(sourceMatrix(root.userData.fbxSettings));
    wrap.add(root);
    model = wrap;
  }
  const n = a.normalization || { scale: 1, offset: [0, 0, 0] as Triple },
    normal = new T.Group();
  normal.scale.setScalar(n.scale);
  normal.position.fromArray(n.offset);
  normal.add(orient(model, a.orientation));
  return normal;
}
/** A three-view picture: its texture and the rows its character takes (the kit reads them at 512 px at most). */
async function loadPicture(url: string): Promise<{ map: T.Texture; pic: Picture }> {
  if (url.startsWith("mock:")) {
    const p = samplePicture(url.slice(5) as "front" | "side" | "back");
    const c = document.createElement("canvas");
    c.width = p.width;
    c.height = p.height;
    c.getContext("2d")!.putImageData(new ImageData(p.data, p.width, p.height), 0, 0);
    const rows = characterRows(p.data, p.width, p.height);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return { map, pic: { frame: rows ? { top: rows.top / p.height, bottom: rows.bottom / p.height } : { top: 0, bottom: 1 }, aspect: p.width / p.height } };
  }
  const map = await new T.TextureLoader().loadAsync(url);
  map.colorSpace = T.SRGBColorSpace;
  const img = map.image as HTMLImageElement;
  const pic: Picture = { frame: { top: 0, bottom: 1 }, aspect: img.width / img.height };
  const k = Math.min(1, 512 / Math.max(img.width, img.height)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const rows = characterRows(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  if (rows) pic.frame = { top: rows.top / c.height, bottom: rows.bottom / c.height };
  return { map, pic };
}

/* ---------- the ruler (stage-plus.mjs) ---------- */
function buildRuler(g: T.Group, height: number, layer: number) {
  for (const c of g.children.slice()) free(c);
  const rad = height * 0.0016,
    tick = height * 0.025,
    mat = () => new T.MeshBasicMaterial({ color: tokenColour("--st-ink-height"), toneMapped: false });
  const bar = (x: number, y: number, len: number, flat = false) => {
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), mat());
    m.scale.set(rad, len, rad);
    m.position.set(x, y, 0);
    if (flat) m.rotation.z = Math.PI / 2;
    m.layers.set(layer);
    g.add(m);
  };
  bar(0, height / 2, height);
  bar(0, 0, tick * 1.5, true);
  bar(0, height, tick * 1.5, true);
  for (const { v, major, label } of rulerMarks(height).marks) {
    bar(-tick * (major ? 0.5 : 0.25), v, tick * (major ? 1 : 0.5), true);
    if (!label) continue;
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 96;
    const c = cv.getContext("2d")!;
    c.font = "600 64px system-ui, sans-serif";
    c.textAlign = "right";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = 10;
    c.strokeStyle = tokenColour("--st-ink-height-halo");
    c.fillStyle = tokenColour("--st-ink-height-words");
    c.strokeText(label, 248, 48);
    c.fillText(label, 248, 48);
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    const lab = new T.Mesh(new T.PlaneGeometry(height * 0.075, height * 0.028), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    lab.position.set(-tick * 1.2 - height * 0.0375, v, 0);
    lab.layers.set(layer);
    g.add(lab);
  }
}

/* ---------- the gizmo (part-gizmo.mjs) ---------- */
interface Handle {
  key: HandleKey;
  name: string;
  dir: T.Vector3 | null;
  hit: T.Mesh;
  vis: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[];
}
function makeGizmo() {
  const mat = (c: `--${string}`, o = 1) => new T.MeshBasicMaterial({ color: tokenColour(c), transparent: true, opacity: o, depthTest: false, depthWrite: false });
  const hitMat = () => new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const group = new T.Group();
  group.name = "avatar_proportion_gizmo";
  group.visible = false;
  const handles: Handle[] = [];
  for (const [key, name, dir, color] of AXES) {
    const a = new T.Group();
    const shaft = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.17, 12), mat(color));
    shaft.position.y = 0.125;
    const tip = new T.Mesh(new T.ConeGeometry(0.024, 0.06, 20), mat(color));
    tip.position.y = 0.24;
    const hit = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.25, 8), hitMat());
    hit.position.y = 0.15;
    a.add(shaft, tip, hit);
    a.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    group.add(a);
    handles.push({ key, name, dir, hit, vis: [shaft, tip] });
  }
  const ring = new T.Group();
  const torus = new T.Mesh(new T.TorusGeometry(0.32, 0.007, 8, 72), mat("--st-ink-handle", 0.9)),
    torusHit = new T.Mesh(new T.TorusGeometry(0.32, 0.035, 8, 48), hitMat());
  ring.add(torus, torusHit);
  group.add(ring);
  handles.push({ key: "s", name: t("Resize"), dir: null, hit: torusHit, vis: [torus] });
  const ball = new T.Mesh(new T.SphereGeometry(0.032, 20, 14), mat("--st-ink-handle", 0.95)),
    ballHit = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), hitMat());
  group.add(ball, ballHit);
  handles.push({ key: "free", name: t("Move freely"), dir: null, hit: ballHit, vis: [ball] });
  group.traverse((o) => (o.renderOrder = 40));
  return { group, ring, handles };
}

export function proportionStep(o: {
  api: AvatarApi;
  chosen: Read<Character | null>;
  place: Read<Place | null>;
  view: Read<Place | null>;
  locked: Read<boolean>;
  shown: Read<boolean>;
  stage: ReturnType<typeof avatarStage>;
  viewport: HTMLElement;
  tools: HTMLElement;
  frame: HTMLElement;
  toast(text: string): void;
  note(line: string): void;
}) {
  const api = o.api;
  const holder = o.stage.holder;
  const scene = holder.parent as T.Scene;
  const active = computed(() => o.shown() && o.view() === "proportion" && !!o.chosen());
  /** A step already passed, or the agent at work: look, do not change. */
  const ro = computed(() => o.locked() || o.view() !== o.place());
  const data = signal<Data | null>(null);
  const prop = signal<Proportion | null>(null, same);
  const tv = signal<ThreeView>(defaultThreeView(), same);
  const part = signal<Part>("head");
  const fitting = signal<GuideView>("front");
  const dims = signal<Dims | null>(null, same);
  const status = signal<"idle" | "loading" | "ready" | "empty" | "error">("idle");
  const ready = computed(() => active() && status() === "ready");
  const editable = computed(() => ready() && !ro());
  const hasGuides = computed(() => Object.keys(data()?.threeViews ?? {}).length > 0);

  /* ---------- the 3D, built on entering and freed on leaving ---------- */
  let own: T.Group | null = null;
  let fit: { root: T.Group; groups: Record<string, T.Group>; rest: Rest | null } | null = null;
  let guides: Partial<Record<"front" | "side" | "back", { mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; pic: Picture }>> = {};
  let rulers: { front: T.Group; side: T.Group; key: string } | null = null;
  let gizmo: ReturnType<typeof makeGizmo> | null = null;
  let loadedId: string | null = null;
  let stamp: string | null = null;
  let token = 0;
  const at = new T.Vector3();
  const spot = () => holder.getWorldPosition(at);
  /** A box measured in the stage spot's own space (the kit's root stands at the origin). */
  const local = (b: T.Box3) => (b.isEmpty() ? b : b.translate(spot().clone().negate()));

  function teardown() {
    if (gesture || guideGesture) giveUp();
    token++;
    if (own) free(own);
    own = null;
    fit = null;
    guides = {};
    rulers = null;
    gizmo = null;
    loadedId = null;
    stamp = null;
    setHot(null);
    dims.set(null);
    status.set("idle");
  }
  async function enter(id: string) {
    teardown();
    const mine = token;
    loadedId = id;
    status.set("loading");
    let d: Data;
    try {
      d = asData(await api.getEarly(id));
    } catch (e) {
      if (mine !== token) return;
      status.set("error");
      o.note(t("Could not load the proportions: {e}", { e: errorWords(e) }));
      return;
    }
    if (mine !== token) return;
    stamp = d.updatedAt;
    data.set(d);
    prop.set(d.proportion);
    tv.set(d.threeView);
    if (!d.assembled.length || !d.proportion) return void status.set("empty");
    const group = new T.Group();
    group.name = "avatar_proportion";
    const root = new T.Group(),
      groups: Record<string, T.Group> = {};
    try {
      for (const a of d.assembled) {
        if (!ROLE_PART[a.role]) continue;
        const g = new T.Group();
        g.name = a.role;
        g.userData.role = a.role;
        g.add(await loadPart(a));
        groups[a.role] = g;
        root.add(g);
      }
    } catch (e) {
      free(root);
      if (mine !== token) return;
      status.set("error");
      o.note(t("Could not open the model: {e}", { e: errorWords(e) }));
      return;
    }
    if (mine !== token) return void free(root);
    group.add(root);
    for (const [view, v] of Object.entries(d.threeViews)) {
      if (!["front", "side", "back"].includes(view)) continue;
      try {
        const { map, pic } = await loadPicture(v.url);
        if (mine !== token) return void (map.dispose(), free(group));
        const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
        mesh.renderOrder = -1;
        mesh.visible = false;
        group.add(mesh);
        guides[view as "front" | "side" | "back"] = { mesh, pic };
      } catch {
        // A picture that does not load only leaves its guide out, as in the kit.
      }
    }
    if (mine !== token) return void free(group);
    const front = new T.Group(),
      side = new T.Group();
    group.add(front, side);
    rulers = { front, side, key: "" };
    gizmo = makeGizmo();
    group.add(gizmo.group);
    own = group;
    holder.add(group);
    fit = { root, groups, rest: null };
    placeNow();
    fit.rest = groups.body ? measureRest(bodyPoints(groups.body), prop.peek()!.bodyScale) : null;
    measure();
    status.set("ready");
  }
  function placeNow() {
    const p = prop.peek();
    if (!fit || !p) return;
    placeParts(fit.groups, fit.root, p, data.peek()?.placements ?? {});
  }
  const boxes = () => {
    if (!fit) return null;
    // Box3 brings only the parts' own matrices up to date, not the spot's above them.
    holder.updateWorldMatrix(true, true);
    return { box: local(fitBox(fit.root)), head: local(headBox(fit.groups)) };
  };
  /** The numbers and the rulers after a change; the guides' base once, as the kit sets it on the first frame. */
  function measure() {
    const b = boxes(),
      p = prop.peek();
    const d = b && p ? dimsOf(p, b.box, b.head, fit!.rest) : null;
    dims.set(d);
    if (d && rulers && b) {
      const key = d.h.toFixed(4);
      if (key !== rulers.key) {
        rulers.key = key;
        buildRuler(rulers.front, d.h, LAYER.front);
        buildRuler(rulers.side, d.h, LAYER.side);
      }
      const s = rulerSpots(b.box, p!.bodyOff.y);
      rulers.front.position.set(s.front.x, s.front.y, s.front.z);
      rulers.front.rotation.y = s.front.rotationY;
      rulers.side.position.set(s.side.x, s.side.y, s.side.z);
      rulers.side.rotation.y = s.side.rotationY;
    }
    const now = tv.peek();
    if (d && now.base == null && !ro.peek() && loadedId) {
      const next = { ...now, base: baseOf(d) };
      tv.set(next);
      void saveGuides(loadedId, next);
    }
  }
  effect(() => {
    const on = active(),
      c = o.chosen();
    if (!on || !c) {
      if (loadedId) teardown();
      return;
    }
    // Another character, or this one changed on the server (an undo while away, the agent): read it again. A list asked
    // before our own save and answered after it holds the time before: nothing changed there.
    if (c.id !== loadedId || (status.peek() !== "loading" && c.updatedAt > (stamp ?? "") && !saving && !gesture && !guideGesture)) void enter(c.id);
  });

  /* ---------- saving and undo ---------- */
  let saving = 0;
  let queue: Promise<unknown> = Promise.resolve();
  function send(id: string, patch: { proportion?: Proportion; threeView?: ThreeView }) {
    saving++;
    const sent = queue.then(async () => {
      try {
        const d = asData(await api.patchEarly(id, patch));
        if (id === loadedId) {
          stamp = d.updatedAt;
          data.set({ ...d, threeView: tv.peek() });
        }
        return true;
      } catch (e) {
        o.toast(t("Could not save the proportions: {e}", { e: errorWords(e) }));
        o.note(t("Could not save the proportions: {e}", { e: errorWords(e) }));
        if (id === loadedId) stamp = null;
        return false;
      } finally {
        saving--;
      }
    });
    queue = sent;
    return sent;
  }
  const saveProp = (id: string, v: Proportion) => send(id, { proportion: v });
  const saveGuides = (id: string, v: ThreeView) => send(id, { threeView: v });
  /** An undo or a redo: on screen when the character is open, saved in any case. */
  function restoreProp(id: string, v: Proportion) {
    if (id === loadedId && prop.peek()) show(v);
    return saveProp(id, v);
  }
  function show(v: Proportion) {
    prop.set(v);
    placeNow();
    measure();
  }
  function restoreGuides(id: string, v: ThreeView) {
    if (id === loadedId) tv.set(v);
    return saveGuides(id, v);
  }
  let gesture: { id: string; before: Proportion; label: string } | null = null;
  function begin(label: string) {
    const p = prop.peek();
    if (!gesture && p && loadedId) gesture = { id: loadedId, before: p, label };
  }
  /** The change is made: saved, and a step to undo; false when nothing is another. */
  function end() {
    const g = gesture;
    gesture = null;
    const after = prop.peek();
    if (!g || !after || same(g.before, after)) return false;
    void saveProp(g.id, after);
    history.push({ label: g.label, scope: changeScope(o, "proportion"), undo: () => restoreProp(g.id, g.before), redo: () => restoreProp(g.id, after) });
    return true;
  }
  /** The drag was given up: back to what was, and nothing is sent. */
  function cancel() {
    const g = gesture;
    gesture = null;
    if (g) show(g.before);
  }
  /** setPart: the part's values, kept only when they can be stored. */
  function setPart(which: Part, v: { scale: number; off: { x: number; y: number; z: number } }) {
    const p = prop.peek();
    if (!p) return;
    prop.set(withPart(p, which, v));
    placeNow();
    measure();
  }
  let guideGesture: { id: string; before: ThreeView; label: string } | null = null;
  function guideBegin(label: string) {
    if (!guideGesture && loadedId) guideGesture = { id: loadedId, before: tv.peek(), label };
  }
  function guideEnd() {
    const g = guideGesture;
    guideGesture = null;
    const after = tv.peek();
    if (!g || same(g.before, after)) return;
    void saveGuides(g.id, after);
    history.push({ label: g.label, scope: changeScope(o, "proportion"), undo: () => restoreGuides(g.id, g.before), redo: () => restoreGuides(g.id, after) });
  }
  function guideCancel() {
    const g = guideGesture;
    guideGesture = null;
    if (g) tv.set(g.before);
  }

  /* ---------- actions ---------- */
  const NUM_WORDS: Record<NumKey, string> = { h: t("Height"), s: t("Size"), x: t("Left and right"), y: t("Up and down"), z: t("Forward and back") };
  /** A number of the Nhập số boxes, as the kit's input(): live while it moves, one entry when it ends. */
  function numberLive(key: NumKey, value: number) {
    const p = prop.peek();
    if (!p || !editable.peek()) return false;
    const e = numberEdit(p, part.peek(), key, value, dims.peek());
    if (!e) return false;
    begin(t("Proportions: {x}", { x: key === "h" ? t("Height") : PART_WORDS[e.part] + ", " + NUM_WORDS[key].toLowerCase() }));
    setPart(e.part, e);
    return true;
  }
  function setNumber(a: unknown) {
    const x = (a ?? {}) as { part?: Part; key?: NumKey; value?: number };
    if (!x.key || !(x.key in NUM_WORDS) || typeof x.value !== "number") return false;
    if (x.part === "head" || x.part === "body") part.set(x.part);
    const ok = numberLive(x.key, x.value);
    end();
    return ok;
  }
  function reset() {
    const p = prop.peek();
    if (!p || !editable.peek()) return false;
    begin(t("Proportions: {PART_WORDS} back to default", { PART_WORDS: PART_WORDS[part.peek()] }));
    prop.set(resetPart(p, part.peek()));
    placeNow();
    measure();
    end();
    return true;
  }
  function choosePart(a: unknown) {
    if (dragging()) return false; // the number in the hand is this part's
    part.set(a === "head" || a === "body" ? a : part.peek() === "head" ? "body" : "head");
    return part.peek();
  }
  const GUIDE_WORDS: Record<GuideKey, string> = { scale: t("size"), y: t("up and down"), x: t("left and right"), opacity: t("opacity") };
  function guideLive(key: GuideKey, value: number) {
    if (!editable.peek() || !Number.isFinite(value)) return false;
    guideBegin(t("Three-view image: {GUIDE_WORDS}", { GUIDE_WORDS: GUIDE_WORDS[key] }));
    tv.set(guideEdit(tv.peek(), key, value, fitting.peek()));
    return true;
  }
  function setGuide(a: unknown) {
    const x = (a ?? {}) as { key?: GuideKey; value?: number; view?: GuideView };
    if (!x.key || !(x.key in GUIDE_WORDS) || typeof x.value !== "number") return false;
    if (x.view === "front" || x.view === "side") fitting.set(x.view);
    const ok = guideLive(x.key, x.value);
    guideEnd();
    return ok;
  }
  function toggleGuides(a: unknown) {
    if (!editable.peek()) return false;
    guideBegin(t("Three-view image: show or hide"));
    tv.set({ ...tv.peek(), visible: typeof a === "boolean" ? a : !tv.peek().visible });
    guideEnd();
    return tv.peek().visible;
  }
  function resetGuides() {
    if (!editable.peek()) return false;
    guideBegin(t("Three-view image back to default"));
    tv.set(guideReset(tv.peek()));
    guideEnd();
    return true;
  }

  const inStep = () => ready();
  const why = () => (!o.shown.peek() ? t("only in the Character workshop") : !active() ? t("only in the Proportions step") : status() === "empty" ? t("the head and body are not joined yet") : status() !== "ready" ? t("the model is loading") : undefined);
  const whyEdit = () => why() ?? (o.locked() ? t("the agent is working on this character") : ro() ? t("this is a past step") : undefined);
  const list: Command[] = [
    { id: "avatar.part", title: t("Change the part being set (head, body)"), group: GROUP, keys: ["Shift+P"], enabled: inStep, why, run: choosePart },
    { id: "avatar.propSet", title: t("Set a proportion number"), group: GROUP, enabled: () => editable(), why: whyEdit, run: setNumber },
    { id: "avatar.propReset", title: t("Put the part being set back to default"), group: GROUP, enabled: () => editable(), why: whyEdit, run: reset },
    { id: "avatar.guides", title: t("Show or hide the three-view image"), group: GROUP, keys: ["Shift+H"], enabled: () => editable() && hasGuides(), why: () => whyEdit() ?? t("the character has no three-view images yet"), run: toggleGuides },
    { id: "avatar.guideView", title: t("Choose the three-view image to match"), group: GROUP, enabled: () => inStep() && hasGuides(), why: () => why() ?? t("the character has no three-view images yet"), run: (v) => (!dragging() && (v === "front" || v === "side") ? (fitting.set(v), v) : false) },
    { id: "avatar.guideSet", title: t("Set a three-view number"), group: GROUP, enabled: () => editable() && hasGuides(), why: () => whyEdit() ?? t("the character has no three-view images yet"), run: setGuide },
    { id: "avatar.guideReset", title: t("Put the three-view image back to default"), group: GROUP, enabled: () => editable() && hasGuides(), why: () => whyEdit() ?? t("the character has no three-view images yet"), run: resetGuides },
  ];
  commands.add(...list);
  offer("avatar.part", () => (["head", "body"] as const).map((p) => ({ label: PART_WORDS[p], args: p })));
  offer("avatar.guideView", () => (["front", "side"] as const).map((v) => ({ label: VIEW_WORDS[v], args: v })));

  /* ---------- inspector: Bước, the step's tools ---------- */
  const state = h("p", { class: "av-muted", "aria-live": "polite" });
  const partButtons = (["head", "body"] as const).map((p) => button({ variant: "outline", size: "sm", cmd: "avatar.part", args: p, attrs: { data: { part: p }, title: t("Set the {PART_WORDS} (Shift+P changes the part)", { PART_WORDS: PART_WORDS[p].toLowerCase() }) } }, PART_WORDS[p]));
  const parts = h("div", { class: "av-prop-parts", role: "group", "aria-label": t("Part being set") }, ...partButtons);
  const DIM_WORDS: [keyof Dims, string][] = [
    ["h", t("Height")],
    ["head", t("Head height")],
    ["sh", t("Shoulder width")],
    ["leg", t("Leg length")],
  ];
  const dimCells = new Map<keyof Dims, HTMLElement>();
  const dimList = h(
    "dl",
    { class: "av-prop-dims" },
    DIM_WORDS.map(([k, words]) => {
      const dd = h("dd", { data: { dim: k } }, "—");
      dimCells.set(k, dd);
      return h("div", null, h("dt", null, words), dd);
    }),
  );
  const RANGE: Record<NumKey, [number, number, number, string]> = { h: [50, 250, 0.5, "cm"], s: [1, 300, 1, "%"], x: [-50, 50, 0.1, "cm"], z: [-50, 50, 0.1, "cm"], y: [-50, 50, 0.1, "cm"] };
  const numbers = (["h", "s", "x", "z", "y"] as const).map((key) => {
    const [min, max, step, unit] = RANGE[key];
    const f = numberField({ label: NUM_WORDS[key], min, max, step, unit, value: 0, clamp: false, attrs: { data: { num: key } }, onInput: (v) => void numberLive(key, v), onCommit: end, onCancel: cancel });
    f.root.dataset.num = key;
    return { key, f };
  });
  const resetButton = button({ variant: "outline", size: "sm", cmd: "avatar.propReset", attrs: { title: t("Put the part being set back to 100% at its own place") } }, t("Back to default"));
  const guideToggle = button({ variant: "outline", size: "sm", cmd: "avatar.guides", attrs: { title: t("Show or hide the three-view image (Shift+H)"), data: { guides: "" } } }, t("Show the three-view image"));
  const viewButtons = (["front", "side"] as const).map((v) => button({ variant: "outline", size: "sm", cmd: "avatar.guideView", args: v, attrs: { data: { fit: v } } }, VIEW_WORDS[v]));
  const guideField = (key: GuideKey, label: string, min: number, max: number, step: number, unit: string) => {
    const f = numberField({ label, min, max, step, unit, value: 0, attrs: { data: { guide: key } }, onInput: (v) => void guideLive(key, v), onCommit: guideEnd, onCancel: guideCancel });
    f.root.dataset.guide = key;
    return { key, f };
  };
  const guideFields = [guideField("opacity", t("Opacity"), 0, 100, 1, "%"), guideField("scale", t("Image size"), 80, 120, 1, "%"), guideField("y", t("Image up and down"), -10, 10, 0.5, "cm"), guideField("x", t("Image left and right"), -10, 10, 0.5, "cm")];
  const guideResetButton = button({ variant: "outline", size: "sm", cmd: "avatar.guideReset" }, t("Image back to default"));
  const guideBox = h(
    "section",
    { class: "av-prop-sec", "aria-label": t("Three-view image") },
    h("h4", { class: "av-prop-head" }, t("Three-view image")),
    h("p", { class: "av-muted" }, t("Shown behind the model in the Front view and Right side frames.")),
    guideToggle,
    h("div", { class: "av-prop-parts", role: "group", "aria-label": t("Image being matched") }, ...viewButtons),
    ...guideFields.map((g) => g.f.root),
    guideResetButton,
  );
  const panel = h(
    "div",
    { class: "av-prop", hidden: true, data: { ui: "avatar-proportion" } },
    state,
    h("section", { class: "av-prop-sec", "aria-label": t("Part being set") }, h("h4", { class: "av-prop-head" }, t("Part being set")), parts),
    h("section", { class: "av-prop-sec", "aria-label": t("Measures") }, h("h4", { class: "av-prop-head" }, t("Measures")), dimList),
    h("section", { class: "av-prop-sec", "aria-label": t("Type numbers") }, h("h4", { class: "av-prop-head" }, t("Type numbers")), ...numbers.map((n) => n.f.root), resetButton),
    guideBox,
  );
  o.tools.append(panel);
  const put = (el: HTMLElement, s: string) => {
    if (el.textContent !== s) el.textContent = s;
  };
  effect(() => {
    const on = active(),
      st = status(),
      r = ro();
    panel.hidden = !on;
    if (!on) return;
    put(state, st === "loading" ? t("Loading the model…") : st === "empty" ? t("The head and body are not joined yet: ask the agent in the Meshes step.") : st === "error" ? t("This step's model could not be opened.") : o.locked() ? t("The agent is working on this character: view only.") : r ? t("A past step: view only. Go back to this step to change it.") : keyText(t("Every change saves itself; Ctrl+Z to undo.")));
    for (const s of panel.querySelectorAll<HTMLElement>(".av-prop-sec")) s.hidden = st !== "ready";
    guideBox.hidden = st !== "ready" || !hasGuides();
  });
  effect(() => {
    const p = part();
    for (const b of partButtons) pressed(b, b.dataset.part === p);
  });
  effect(() => {
    const v = fitting();
    for (const b of viewButtons) pressed(b, b.dataset.fit === v);
  });
  effect(() => {
    const p = prop(),
      d = dims(),
      which = part();
    for (const [k, cell] of dimCells) put(cell, d ? `${(d[k] * 100).toFixed(1)} cm` : "—");
    if (!p) return;
    for (const { key, f } of numbers) {
      const s = shownValue(p, which, key, d);
      if (s !== "") f.set(+s);
    }
  });
  effect(() => {
    const t = tv(),
      v = fitting();
    pressed(guideToggle, t.visible);
    const values: Record<GuideKey, number> = { opacity: t.opacity, scale: Math.round(t.scale * 100), y: +(t.y * 100).toFixed(1), x: +(t.x[v] * 100).toFixed(1) };
    for (const { key, f } of guideFields) f.set(values[key]);
  });
  effect(() => {
    const off = !editable();
    for (const { f } of [...numbers, ...guideFields]) {
      (f.slider as HTMLInputElement).disabled = off;
      f.number.disabled = off;
    }
    for (const b of [resetButton, guideToggle, guideResetButton]) b.disabled = off;
  });

  /* ---------- the frame: the source picture ---------- */
  const sourceImg = h("img", { alt: t("Source picture") });
  const source = h("figure", { class: "av-prop-source", hidden: true }, sourceImg, h("figcaption", null, t("Source picture")));
  o.frame.append(source);
  effect(() => {
    const url = active() ? (data()?.source?.url ?? null) : null;
    source.hidden = !url;
    if (url && sourceImg.getAttribute("src") !== url) sourceImg.src = url;
  });

  /* ---------- the viewport: Tự do, Chính diện, Bên phải ---------- */
  const catcher = h("div", { class: "av-prop-catch", "aria-hidden": "true" });
  // The handle's name under the mouse, for the eye only (the handles are not reachable by keyboard; Nhập số is).
  const tip = h("span", { class: "av-prop-tip", "aria-hidden": "true", hidden: true });
  const figs = (["front", "side"] as const).map((v) => h("figure", { class: "av-prop-view", data: { view: v }, "aria-label": VIEW_WORDS[v] }, h("figcaption", null, VIEW_WORDS[v])));
  const freeTag = h("span", { class: "av-prop-free" }, t("Free", "view"));
  const views = h("div", { class: "av-prop-views", hidden: true, data: { ui: "avatar-views" } }, ...figs);
  o.viewport.prepend(catcher);
  o.viewport.append(freeTag, views, tip);
  effect(() => {
    const on = ready();
    // The two frames stand while the model is still read: shown after it, they pushed the figure aside once it was drawn.
    views.hidden = !on && !(active() && status() === "loading");
    freeTag.hidden = !on;
    if (on) queueMicrotask(measureViews);
  });

  /** The frames' boxes as shares of the canvas, read when sizes change, never per frame. */
  let canvas: HTMLCanvasElement | null = null;
  let canvasRect: Rect | null = null;
  let shares: Record<GuideView, { x: number; y: number; w: number; h: number }> | null = null;
  function measureViews() {
    if (!canvas) return;
    const c = canvas.getBoundingClientRect();
    canvasRect = { x: c.left, y: c.top, w: c.width, h: c.height };
    if (views.hidden || !c.width || !c.height) return void (shares = null);
    const s = {} as NonNullable<typeof shares>;
    figs.forEach((f, i) => {
      const r = f.getBoundingClientRect();
      s[i ? "side" : "front"] = { x: (r.left - c.left) / c.width, y: (r.top - c.top) / c.height, w: r.width / c.width, h: r.height / c.height };
    });
    shares = s;
  }
  const watch = new ResizeObserver(measureViews);
  for (const f of figs) watch.observe(f);
  watch.observe(o.viewport);
  o.stage.cover("right", views);

  const viewScene = new T.Scene();
  viewScene.background = new T.Color(0x3a3d44); // check-ui: ok the frames' own scene: its ground and its lights
  const sun = new T.DirectionalLight(0xffffff, 2); // check-ui: ok a light
  sun.position.set(1.5, 3, 4);
  viewScene.add(new T.HemisphereLight(0xffffff, 0x4a4d55, 2), sun); // check-ui: ok a light
  const flats = { front: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), side: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50) };
  flats.front.layers.enable(LAYER.front);
  flats.side.layers.enable(LAYER.side);
  let mainCam: T.Camera | null = null;
  let drawn = 0;
  let drawing = false;
  const dir = new T.Vector3();
  function hideGuides() {
    for (const g of Object.values(guides)) g!.mesh.visible = false;
  }
  function showGuide(cam: T.Camera) {
    hideGuides();
    const b = boxes(),
      p = prop.peek();
    if (!b || !p || !fit) return;
    cam.getWorldDirection(dir);
    const pose = guidePose(dir, tv.peek(), b.box, p.bodyOff.y || 0, Object.fromEntries(Object.entries(guides).map(([k, g]) => [k, g!.pic])));
    if (!pose) return;
    const m = guides[pose.picture]!.mesh;
    m.position.set(pose.position.x, pose.position.y, pose.position.z);
    m.rotation.set(0, pose.rotationY, 0);
    m.scale.set(pose.scale.x, pose.scale.y, 1);
    m.material.opacity = pose.opacity;
    m.visible = true;
  }
  const anchor = (out = new T.Vector3()) => {
    const p = prop.peek()!;
    if (part.peek() === "head" && fit) return headBox(fit.groups).getCenter(out);
    return out.set(p.bodyOff.x, p.bodyOff.y, p.bodyOff.z).add(spot());
  };
  const gizmoOn = () => !!gizmo && !!fit && !!prop.peek() && ready.peek() && !ro.peek() && !!mainCam && !!canvasRect;
  const hooks = renderHooks(scene);
  o.stage.before((renderer, camera) => {
    if (!own || drawing) return;
    if (!canvas) {
      canvas = renderer.domElement;
      watch.observe(canvas);
      measureViews();
    }
    mainCam = camera;
    // The free view is perspective: the kit shows the guides there only while it is orthographic.
    hideGuides();
    if (!gizmo) return;
    const on = gizmoOn();
    gizmo.group.visible = on;
    if (!on) return;
    const w = anchor();
    gizmo.group.position.copy(w).sub(spot());
    gizmo.group.scale.setScalar(worldPerPixel(w, camera, canvasRect!) * 260);
    gizmo.ring.quaternion.copy(camera.quaternion);
    const hotKey = pulled?.key ?? hot;
    for (const hd of gizmo.handles)
      for (const m of hd.vis) {
        m.material.opacity = !hotKey || hotKey === hd.key ? 0.95 : 0.45;
        m.scale.setScalar(hotKey === hd.key ? 1.15 : 1);
      }
    gizmo.group.updateMatrixWorld(true);
  });
  const saved = { viewport: new T.Vector4(), scissor: new T.Vector4() };
  hooks.after("proportion.views", (renderer) => {
    if (!own || !fit || drawing || !shares || status.peek() !== "ready") return;
    drawing = true;
    const rt = renderer.getRenderTarget();
    const parent = holder.parent,
      was = holder.position.clone(),
      gizmoWas = gizmo?.group.visible ?? false,
      clear = renderer.autoClear;
    const size = rt ? { w: rt.width, h: rt.height } : renderer.getSize(new T.Vector2()).toArray();
    const W = Array.isArray(size) ? size[0] : size.w,
      H = Array.isArray(size) ? size[1] : size.h;
    if (rt) {
      saved.viewport.copy(rt.viewport);
      saved.scissor.copy(rt.scissor);
    }
    const test = rt ? rt.scissorTest : renderer.getScissorTest();
    try {
      viewScene.add(holder);
      holder.position.set(0, 0, 0);
      if (gizmo) gizmo.group.visible = false;
      renderer.autoClear = true;
      const foot = prop.peek()?.bodyOff.y ?? 0;
      for (const v of ["front", "side"] as const) {
        const s = shares[v],
          x = Math.round(s.x * W),
          w = Math.round(s.w * W),
          hgt = Math.round(s.h * H),
          y = Math.round((1 - s.y - s.h) * H);
        if (w < 2 || hgt < 2) continue;
        const cam = flatCamera(flats[v], v === "side", dims.peek(), w / hgt, foot);
        showGuide(cam);
        if (rt) {
          rt.viewport.set(x, y, w, hgt);
          rt.scissor.set(x, y, w, hgt);
          rt.scissorTest = true;
          renderer.setRenderTarget(rt);
        } else {
          renderer.setViewport(x, y, w, hgt);
          renderer.setScissor(x, y, w, hgt);
          renderer.setScissorTest(true);
        }
        renderer.render(viewScene, cam);
      }
      drawn++;
    } finally {
      hideGuides();
      parent?.add(holder);
      holder.position.copy(was);
      // The frames left the spot's matrices at the origin: back on its spot for picking until the next frame.
      holder.updateWorldMatrix(true, true);
      if (gizmo) gizmo.group.visible = gizmoWas;
      renderer.autoClear = clear;
      if (rt) {
        rt.viewport.copy(saved.viewport);
        rt.scissor.copy(saved.scissor);
        rt.scissorTest = test;
        renderer.setRenderTarget(rt);
      } else {
        renderer.setViewport(0, 0, W, H);
        renderer.setScissor(0, 0, W, H);
        renderer.setScissorTest(test);
      }
      drawing = false;
    }
  });

  /* ---------- pointer: the gizmo's handles, a click on a part ---------- */
  const ray = new T.Raycaster();
  let hot: HandleKey | null = null;
  /** The handle that is dragged. */
  let pulled: Drag | null = null;
  function setHot(k: HandleKey | null, e?: PointerEvent) {
    if (k === hot) return;
    hot = k;
    if (k) catcher.dataset.on = "";
    else delete catcher.dataset.on;
    tip.hidden = !k;
    if (k && e) {
      put(tip, gizmo?.handles.find((x) => x.key === k)?.name ?? "");
      tip.style.left = `${e.clientX - o.viewport.getBoundingClientRect().left + 14}px`;
      tip.style.top = `${e.clientY - o.viewport.getBoundingClientRect().top + 14}px`;
    }
  }
  const rectNow = () => {
    if (!canvas) return null;
    const c = canvas.getBoundingClientRect();
    return (canvasRect = { x: c.left, y: c.top, w: c.width, h: c.height });
  };
  function pick(e: PointerEvent) {
    const r = rectNow();
    if (!gizmo || !gizmo.group.visible || !mainCam || !r) return null;
    holder.updateWorldMatrix(true, true);
    ray.setFromCamera(ndc(e.clientX, e.clientY, r), mainCam);
    const hit = ray.intersectObjects(gizmo.handles.map((x) => x.hit), false)[0];
    return hit ? (gizmo.handles.find((x) => x.hit === hit.object) ?? null) : null;
  }
  let down: [number, number] | null = null;
  addEventListener(
    "pointermove",
    (e) => {
      if (pulled) return;
      if (!own || (e.target !== canvas && e.target !== catcher)) return void setHot(null);
      setHot(gizmoOn() ? (pick(e)?.key ?? null) : null, e);
    },
    // Capture: the Studio camera stops the canvas's pointer events on the window (camera.ts).
    { capture: true, passive: true },
  );
  catcher.addEventListener("pointerdown", (e) => {
    const hd = e.button === 0 && !dragging() && gizmoOn() ? pick(e) : null;
    if (!hd || !mainCam || !canvasRect) return void setHot(null);
    e.preventDefault();
    const p = prop.peek()!,
      which = part.peek();
    const label = t("Proportions: {PART_WORDS}, {name}", { PART_WORDS: PART_WORDS[which], name: hd.name.toLowerCase() });
    begin(label);
    pulled = dragStart(hd.key, hd.dir, e.clientX, e.clientY, anchor(), which === "head" ? { scale: p.headScale, off: p.headOff } : { scale: p.bodyScale, off: p.bodyOff }, mainCam, canvasRect);
    catcher.dataset.drag = "";
    tip.hidden = true;
    const loose = () => {
      pulled = null;
      delete catcher.dataset.drag;
    };
    drag(catcher, e, {
      // Begun anew when an agent set the proportions meanwhile, which ends what was begun. The hand keeps its part, whichever is shown.
      move: (e) => pulled && mainCam && canvasRect && (begin(label), setPart(which, dragMove(pulled, e.clientX, e.clientY, mainCam, canvasRect))),
      end: () => (loose(), end()),
      cancel: () => (loose(), cancel()),
    });
  });
  addEventListener(
    "pointerdown",
    (e) => {
      down = own && e.target === canvas && e.button === 0 && ready.peek() && !ro.peek() ? [e.clientX, e.clientY] : null;
    },
    { capture: true, passive: true },
  );
  addEventListener(
    "pointerup",
    (e) => {
      if (!down || !fit || !mainCam) return;
      const [x, y] = down;
      down = null;
      const r = rectNow();
      if (!r || Math.hypot(e.clientX - x, e.clientY - y) > 4) return;
      ray.setFromCamera(ndc(e.clientX, e.clientY, r), mainCam);
      const hit = ray.intersectObject(fit.root, true).find((x) => (x.object as T.Mesh).isMesh);
      let n: T.Object3D | null = hit?.object ?? null;
      while (n && !n.userData.role) n = n.parent;
      if (n) part.set(n.userData.role === "body" ? "body" : "head");
    },
    { capture: true, passive: true },
  );

  /** Where a world point is on the page (for tests that drag the gizmo). */
  const page = (v: T.Vector3) => (mainCam && canvasRect ? toScreen(v, mainCam, canvasRect) : null);
  return {
    /** The step's state, plain values (for tests and agents). */
    state: () => ({
      status: status.peek(),
      readOnly: ro.peek(),
      part: part.peek(),
      fitting: fitting.peek(),
      proportion: prop.peek() && structuredClone(prop.peek()),
      threeView: structuredClone(tv.peek()),
      dims: dims.peek() && { ...dims.peek()! },
      placements: data.peek()?.placements ?? null,
      saving,
      guides: Object.keys(guides),
      views: { drawn, shares: shares && structuredClone(shares) },
      gizmo: { on: gizmoOn(), hot, dragging: !!pulled },
    }),
    /** Every save sent so far has its answer. */
    settled: () => queue.then(() => saving),
    /** The gizmo's handles and the parts on the page, in client pixels (null while the gizmo is off). */
    handles() {
      if (!gizmoOn() || !gizmo) return null;
      holder.updateWorldMatrix(true, true);
      const out: Record<string, { x: number; y: number } | null> = {};
      const w = new T.Vector3();
      for (const hd of gizmo.handles) {
        if (hd.key === "s") {
          const right = new T.Vector3(1, 0, 0).applyQuaternion(mainCam!.quaternion);
          out.s = page(gizmo.group.getWorldPosition(w).addScaledVector(right, 0.32 * gizmo.group.scale.x));
        } else if (hd.key === "free") out.free = page(gizmo.group.getWorldPosition(w));
        else out[hd.key] = page(hd.hit.getWorldPosition(w));
      }
      return out;
    },
    /** The whole figure's box on the page. */
    figure() {
      const b = fit && fitBox(fit.root);
      const at = b && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => page(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z))!);
      return at && mainCam && { left: Math.min(...at.map((p) => p.x)), right: Math.max(...at.map((p) => p.x)), top: Math.min(...at.map((p) => p.y)), bottom: Math.max(...at.map((p) => p.y)) };
    },
    /** The middle of the head and of the body on the page, for a click that chooses one. */
    parts() {
      if (!fit) return null;
      const c = (g?: T.Object3D) => (g ? page(new T.Box3().setFromObject(g).getCenter(new T.Vector3())) : null);
      const torso = fit.groups.body ? new T.Box3().setFromObject(fit.groups.body) : null;
      return { head: c(fit.groups.head_neutral), body: torso ? page(new T.Vector3((torso.min.x + torso.max.x) / 2, torso.min.y + (torso.max.y - torso.min.y) * 0.62, torso.max.z)) : null };
    },
  };
}
