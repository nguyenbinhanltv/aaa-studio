// The 3D of the early steps of the VRM workshop:
// - Mesh (candidates): the head or the body candidate as one grey solid to find mesh faults, wireframe on demand,
//   slow turn, and the model's numbers;
// - Tỷ lệ (proportion), as the kit's steps/early-3d.mjs: the assembled head, hair and body placed from the balance
//   values in the free view beside fixed front and side orthographic views; a click picks the head or the body, the
//   part gizmo moves and scales it (no upper limits), numbers set the same, the height ruler stands in the front and
//   side views, the height, head height, shoulder width and inseam are measured, the source picture sits in a corner,
//   and the three-view guides stand behind the model in the front and side views and in the free view while it
//   looks straight from the front, back or side.
// Values are saved by the host (PATCH .../early); this module shows them at once.
import * as T from "three";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { input } from "../ui/field";
import { slider } from "../ui/slider";
import { switchControl } from "../ui/toggle";
import { iconBtn } from "./home";
import type { EarlyView } from "./api";
import { clampPart, defaultThreeView, toPlacements, type Proportion, type ThreeView, type Vec3 } from "./early";
import { PartGizmo, type GizmoPart } from "./gizmo";
import { applyPlacement, disposeTree, loadPart, materialsOf, modelStats } from "./models";
import { lens, vrmView, type Rect, type ViewLayout, type ViewSlot, type VrmView } from "./view";
import { getLang, L, onLang } from "./lang";

type Part = "head" | "body";
const partName = (k: Part) => (k === "head" ? L("Đầu", "Head") : L("Thân", "Body"));
const ROLE_PART: Record<string, "head" | "body" | "hair"> = { body: "body", head_neutral: "head", hair: "head" };
// The ruler of the front view and the one of the side view: each camera sees only its own.
const LAYER = { front: 5, side: 6 };
const GAP = 6;

export interface PartsHost {
  id(): string;
  data(): EarlyView | null;
  readOnly(): boolean;
  proportion(): Proportion | null;
  setProportion(p: Proportion): void;
  threeView(): ThreeView;
  setThreeView(v: ThreeView): void;
  /** Redraw the right panel (numbers, model info); setProportion does not, the caller places the parts first. */
  redraw(): void;
  /** The agent is working on one of these kinds of request for this character. */
  working(kinds: string[]): boolean;
  /** The part a running "remake one part" request makes again. */
  regen(): Part | null;
  dark(): boolean;
}

interface Cand {
  key: string;
  obj: T.Group;
  stats: { v: number; t: number; m: number };
  /** Standing on the origin, centred: its size frames the turntable. */
  size: T.Vector3;
}
const PAIR: Part[] = ["head", "body"];
interface Fit {
  key: string;
  root: T.Group;
  groups: Record<string, T.Group>;
  /** Shoulder width and inseam of the unscaled body. */
  rest: { sh: number; leg: number } | null;
  box: T.Box3 | null;
}
interface Ruler {
  g: T.Group;
  layer: number;
  key: string;
}
interface Guide {
  url: string;
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null;
  top: number;
  bottom: number;
  aspect: number;
}

// The rows of a guide picture that hold the character: not the corner colour, not transparent.
function characterRows(img: HTMLImageElement | ImageBitmap) {
  const k = Math.min(1, 256 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(img.width * k));
  cv.height = Math.max(1, Math.round(img.height * k));
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, cv.width, cv.height);
  const px = g.getImageData(0, 0, cv.width, cv.height).data;
  const bg = [px[0], px[1], px[2]];
  const clear = px[3] < 16;
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < cv.height; y++) {
    for (let x = 0; x < cv.width; x++) {
      const i = (y * cv.width + x) * 4;
      const ink = px[i + 3] > 16 && (clear || Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 36);
      if (ink) {
        if (top < 0) top = y;
        bottom = y + 1;
        break;
      }
    }
  }
  return top < 0 ? { top: 0, bottom: 1 } : { top: top / cv.height, bottom: bottom / cv.height };
}

// Shoulder width and inseam of the body, read once from its vertices in the body's own (unplaced) space, as the kit:
// the crotch is the first slice from the feet with geometry at the middle (or a skirt's hem), the shoulders are just
// under the arms of the T-pose (the lowest wide slice of the upper body).
function measureRest(g: T.Object3D | undefined) {
  if (!g) return null;
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const pts: number[] = [];
  const v = new T.Vector3();
  g.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 40000));
    const mw = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      pts.push(v.x, v.y);
    }
  });
  if (!pts.length) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 1; i < pts.length; i += 2) {
    lo = Math.min(lo, pts[i]);
    hi = Math.max(hi, pts[i]);
  }
  const ht = hi - lo;
  if (!(ht > 0)) return null;
  const N = 100;
  const minX = new Array<number>(N).fill(Infinity);
  const maxX = new Array<number>(N).fill(-Infinity);
  const mid = new Array<number>(N).fill(0);
  for (let i = 0; i < pts.length; i += 2) {
    const s = Math.min(N - 1, Math.floor(((pts[i + 1] - lo) / ht) * N));
    minX[s] = Math.min(minX[s], pts[i]);
    maxX[s] = Math.max(maxX[s], pts[i]);
    if (Math.abs(pts[i]) < ht * 0.012) mid[s]++;
  }
  const w = (s: number) => (maxX[s] > minX[s] ? maxX[s] - minX[s] : 0);
  let leg = 0;
  for (let s = 3; s < 60; s++)
    if (mid[s] > 0) {
      leg = (s / N) * ht;
      break;
    }
  let wide = 0;
  for (let s = 50; s < N; s++) wide = Math.max(wide, w(s));
  let arms = -1;
  for (let s = 50; s < N; s++)
    if (w(s) > wide * 0.6) {
      arms = s;
      break;
    }
  return { sh: arms > 3 ? w(arms - 3) : wide * 0.25, leg };
}

// The proportion step's slots: the free view on the left, front over side on the right (the kit's 1fr / .62fr).
function slots(W: number, H: number) {
  const col = Math.round(((W - GAP) * 0.62) / 1.62);
  const half = Math.floor((H - GAP) / 2);
  return {
    main: { x: 0, y: 0, w: W - col - GAP, h: H },
    front: { x: W - col, y: 0, w: col, h: half },
    side: { x: W - col, y: H - half, w: col, h: half },
  };
}

export function partsUi(host: PartsHost) {
  let view: VrmView | null = null;
  const cand: Record<Part, Cand | null> = { head: null, body: null };
  let fit: Fit | null = null;
  const guides: Record<string, Guide> = {};
  const loading = new Set<string>();
  const bad = new Set<string>();
  let showing: "candidates" | "proportion" | null = null;
  let candPart: Part = "head";
  let part: Part = "head";
  let wire = false;
  let spin = true;
  // The mesh check (the kit's early-3d.mjs): each candidate alone on a turntable cell, the cameras turning (the body a
  // little behind until Face front lines them up); the selected one on its own orbit view in the right column, a
  // second renderer showing a clone that shares the mesh. Enlarge moves that view over the workspace.
  let candA = 0;
  let candSync = false;
  let zoom3d = false;
  const candGroup = new T.Group();
  const cellCam: Record<Part, T.PerspectiveCamera> = { head: new T.PerspectiveCamera(22, 1, 0.01, 80), body: new T.PerspectiveCamera(22, 1, 0.01, 80) };
  let cells: HTMLElement | null = null;
  const miniHost = h("div", { class: "st-vrm-mview" });
  let mini: VrmView | null = null;
  let miniObj: T.Object3D | null = null;
  let miniKey = "";
  let gizmo: PartGizmo | null = null;
  let rulers: Ruler[] | null = null;
  let rulerKey = "";
  let overlay: HTMLElement | null = null;
  // The overlay is built once per visit of the proportion step: its words follow a change of language through this.
  let overlayLang: (() => void) | null = null;
  let slotKey = "";
  let inset = false;
  let tvAdj = false;
  let tvSide: "front" | "side" = "front";
  const folds = new Set<string>(["dims"]);
  const flats: Record<"front" | "side", T.OrthographicCamera> = { front: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), side: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50) };
  flats.front.layers.enable(LAYER.front);
  flats.side.layers.enable(LAYER.side);
  const solid = new T.MeshStandardMaterial({ color: 0xc4c7cd, roughness: 0.78, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wireMat = new T.LineBasicMaterial({ color: 0x4b62d6, transparent: true, opacity: 0.38 });

  async function track(key: string, fn: () => Promise<void>) {
    if (loading.has(key) || bad.has(key)) return;
    loading.add(key);
    try {
      await fn();
    } catch (e) {
      console.warn("vrm part", key, e);
      bad.add(key);
    } finally {
      loading.delete(key);
      show();
      host.redraw();
    }
  }

  // make: build the lines even when hidden (a clone made afterwards shares them).
  function setWire(o: T.Object3D, on: boolean, make = on) {
    if (make && !o.userData.wired) {
      o.userData.wired = true;
      const ms: T.Mesh[] = [];
      o.traverse((m) => (m as T.Mesh).isMesh && !m.userData.wire && ms.push(m as T.Mesh));
      for (const m of ms) {
        const l = new T.LineSegments(new T.WireframeGeometry(m.geometry), wireMat);
        l.userData.wire = true;
        m.add(l);
      }
    }
    o.traverse((x) => x.userData.wire && (x.visible = on));
  }

  // New data from the server: load what changed.
  function data(d: EarlyView) {
    const id = host.id();
    for (const k of ["head", "body"] as Part[]) {
      const c = d.candidates?.[k];
      const key = c?.path ?? "";
      if ((cand[k]?.key ?? "") === key) continue;
      if (!key || !c) {
        disposeTree(cand[k]?.obj);
        cand[k] = null;
        continue;
      }
      void track("cand:" + key, async () => {
        const normal = await loadPart(c);
        if (host.id() !== id) return disposeTree(normal);
        const obj = new T.Group();
        obj.add(normal);
        obj.updateMatrixWorld(true);
        const b = new T.Box3().setFromObject(obj);
        const ct = b.getCenter(new T.Vector3());
        normal.position.sub(new T.Vector3(ct.x, b.min.y, ct.z));
        const stats = modelStats(obj);
        const size = b.getSize(new T.Vector3());
        const old = new Set<T.Material>();
        obj.traverse((m) => {
          const mesh = m as T.Mesh;
          if (!mesh.isMesh) return;
          materialsOf(mesh).forEach((x) => old.add(x));
          mesh.material = solid;
        });
        old.forEach((x) => x.dispose());
        disposeTree(cand[k]?.obj);
        cand[k] = { key, obj, stats, size };
      });
    }
    const parts = d.assembled ?? [];
    const pkey = parts.map((p) => p.path).join("|");
    if ((fit?.key ?? "") !== pkey) {
      if (!pkey) {
        disposeTree(fit?.root);
        fit = null;
      } else
        void track("fit:" + pkey, async () => {
          const root = new T.Group();
          const groups: Record<string, T.Group> = {};
          for (const p of parts) {
            const g = new T.Group();
            g.userData.role = p.role;
            g.add(await loadPart(p));
            groups[p.role] = g;
            root.add(g);
          }
          if (host.id() !== id) return disposeTree(root);
          toon(root);
          disposeTree(fit?.root);
          fit = { key: pkey, root, groups, rest: null, box: null };
          place();
          fit.rest = measureRest(groups.body);
        });
    }
    for (const [side, v] of Object.entries(d.threeViews ?? {})) {
      if (guides[side]?.url === v.url) continue;
      const entry: Guide = (guides[side] = { url: v.url, mesh: null, top: 0, bottom: 1, aspect: 1 });
      new T.TextureLoader().load(v.url, (tex) => {
        if (guides[side] !== entry) return tex.dispose();
        tex.colorSpace = T.SRGBColorSpace;
        const img = tex.image as HTMLImageElement;
        entry.aspect = img.width / img.height;
        try {
          Object.assign(entry, characterRows(img));
        } catch (e) {
          console.warn("three view rows", e);
        }
        entry.mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
        entry.mesh.renderOrder = -1;
        entry.mesh.visible = false;
        if (showing === "proportion") view?.scene.add(entry.mesh);
      });
    }
  }

  // The assembled parts in a toon look, as the VRM will read (base colour map, alpha and sides kept).
  function toon(root: T.Object3D) {
    const made = new Map<T.Material, T.Material>();
    root.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      const conv = (x: T.Material) => {
        if (!made.has(x)) {
          const src = x as T.MeshStandardMaterial;
          made.set(x, new T.MeshToonMaterial({ map: src.map ?? null, color: src.color ?? new T.Color(0xffffff), transparent: src.transparent, alphaTest: src.alphaTest, side: T.DoubleSide }));
        }
        return made.get(x)!;
      };
      m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
    });
    for (const x of made.keys()) x.dispose();
  }

  function place() {
    const p = host.proportion();
    if (!fit || !p) return;
    const pl = toPlacements(p, host.data()?.placements ?? {});
    for (const [role, g] of Object.entries(fit.groups)) applyPlacement(g, pl[ROLE_PART[role] ?? "head"]);
    fit.root.updateMatrixWorld(true);
    fit.box = null;
    rulerKey = "";
  }

  const fitBox = () => (fit ? (fit.box ??= new T.Box3().setFromObject(fit.root)) : null);
  function headBox() {
    const hb = new T.Box3();
    for (const r of ["head_neutral", "hair"]) if (fit?.groups[r]) hb.expandByObject(fit.groups[r]);
    return hb;
  }

  function dims() {
    const p = host.proportion();
    const b = fitBox();
    if (!fit || !p || !b || b.isEmpty()) return null;
    const hb = headBox();
    return { h: b.max.y - p.bodyOff.y, head: hb.isEmpty() ? 0 : hb.max.y - hb.min.y, sh: (fit.rest?.sh ?? 0) * p.bodyScale, leg: (fit.rest?.leg ?? 0) * p.bodyScale, box: b };
  }

  function hideGuides() {
    for (const g of Object.values(guides)) if (g.mesh) g.mesh.visible = false;
  }

  // The guide of the side a camera looks at straight on, always beyond the model. The free view shows it only while
  // it looks straight from the front, back or side; the front and side views always do.
  function placeGuides(cam: T.Camera, straight = false) {
    hideGuides();
    const tv = host.threeView();
    const d = dims();
    if (!tv.visible || !d) return;
    const dir = cam.getWorldDirection(new T.Vector3());
    if (!straight && (Math.abs(dir.y) > 0.05 || Math.max(Math.abs(dir.x), Math.abs(dir.z)) < 0.998)) return;
    const b = d.box;
    const gap = Math.max(0.05, (b.max.y - b.min.y) * 0.05);
    let side: string;
    let pos: T.Vector3;
    let rot: number;
    let mirror = false;
    if (Math.abs(dir.z) >= Math.abs(dir.x)) {
      if (dir.z < 0) [side, pos, rot] = ["front", new T.Vector3(tv.x.front, 0, b.min.z - gap), 0];
      else [side, pos, rot] = ["back", new T.Vector3(tv.x.front, 0, b.max.z + gap), Math.PI];
    } else if (dir.x > 0) [side, pos, rot] = ["side", new T.Vector3(b.max.x + gap, 0, tv.x.side), -Math.PI / 2];
    else [side, pos, rot, mirror] = ["side", new T.Vector3(b.min.x - gap, 0, tv.x.side), Math.PI / 2, true];
    const e = guides[side] ?? (side === "back" ? null : guides.front);
    if (!e?.mesh) return;
    const foot = host.proportion()?.bodyOff.y ?? 0;
    const base = tv.base ?? d.h;
    const ph = (base * tv.scale) / Math.max(0.05, e.bottom - e.top);
    const pw = ph * e.aspect;
    const yb = foot + tv.y - ph * (1 - e.bottom);
    e.mesh.position.set(pos.x, yb + ph / 2, pos.z);
    e.mesh.rotation.set(0, rot, 0);
    e.mesh.scale.set(mirror ? -pw : pw, ph, 1);
    e.mesh.material.opacity = tv.opacity / 100;
    e.mesh.visible = true;
  }

  // The height ruler (the kit's stage-plus.mjs): one beside the character for the front view, one for the side view.
  let rod: T.CylinderGeometry | null = null;
  function buildRuler(r: Ruler, height: number) {
    for (const c of r.g.children.slice()) {
      const m = c as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
      m.material.map?.dispose();
      m.material.dispose();
      if (m.geometry !== rod) m.geometry.dispose();
      r.g.remove(m);
    }
    const rad = height * 0.0016;
    const tick = height * 0.025;
    const mat = new T.MeshBasicMaterial({ color: 0x70d1d4, toneMapped: false });
    rod ??= new T.CylinderGeometry(1, 1, 1, 8);
    const bar = (x: number, y: number, len: number, flat = false) => {
      const m = new T.Mesh(rod!, mat);
      m.scale.set(rad, len, rad);
      m.position.set(x, y, 0);
      if (flat) m.rotation.z = Math.PI / 2;
      m.layers.set(r.layer);
      r.g.add(m);
    };
    bar(0, height / 2, height);
    bar(0, 0, tick * 1.5, true);
    bar(0, height, tick * 1.5, true);
    const step = height > 1.2 ? 0.1 : 0.05;
    for (let i = 0; i * step <= height + 1e-6; i++) {
      const v = i * step;
      const major = i % 5 === 0;
      bar(-tick * (major ? 0.5 : 0.25), v, tick * (major ? 1 : 0.5), true);
      if (!major) continue;
      const cv = document.createElement("canvas");
      cv.width = 256;
      cv.height = 96;
      const c = cv.getContext("2d")!;
      c.font = "600 64px Inter, sans-serif";
      c.textAlign = "right";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = 10;
      c.strokeStyle = "#141725";
      c.fillStyle = "#bff0f1";
      const txt = (v * 100).toFixed(0);
      c.strokeText(txt, 248, 48);
      c.fillText(txt, 248, 48);
      const tex = new T.CanvasTexture(cv);
      tex.colorSpace = T.SRGBColorSpace;
      const lab = new T.Mesh(new T.PlaneGeometry(height * 0.075, height * 0.028), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
      lab.position.set(-tick * 1.2 - height * 0.0375, v, 0);
      lab.layers.set(r.layer);
      r.g.add(lab);
    }
  }
  function setRulers(height: number | null) {
    if (!view) return;
    if (!rulers) rulers = [LAYER.front, LAYER.side].map((layer) => ({ g: new T.Group(), layer, key: "" }));
    for (const r of rulers) {
      if (r.g.parent !== view.scene) view.scene.add(r.g);
      r.g.visible = height != null;
      if (height == null) continue;
      const key = height.toFixed(4);
      if (key === r.key) continue;
      r.key = key;
      buildRuler(r, height);
    }
  }
  // The front ruler on the character's right-hand side of the front view, the side one in front of it.
  function placeRulers(b: T.Box3, foot: number) {
    if (!rulers) return;
    const gap = Math.max(0.06, (b.max.y - foot) * 0.06);
    const [f, s] = rulers;
    f.g.position.set(b.min.x - gap, foot, (b.min.z + b.max.z) / 2);
    f.g.rotation.y = 0;
    s.g.position.set((b.min.x + b.max.x) / 2, foot, b.max.z + gap);
    s.g.rotation.y = -Math.PI / 2;
  }
  function dropRulers() {
    for (const r of rulers ?? []) {
      buildRuler(r, 0);
      for (const c of r.g.children.slice()) r.g.remove(c);
      r.g.removeFromParent();
    }
    rulers = null;
    rod?.dispose();
    rod = null;
  }

  // The front and side views: orthographic, framing the whole character from its feet, the side one from its right.
  function flatSlot(which: "front" | "side", r: Rect) {
    const cam = flats[which];
    const d = dims();
    const ht = Math.max(0.3, d?.h ?? 1.6);
    const a = r.w / Math.max(1, r.h);
    // Wide enough for the arms of the T-pose and the ruler with its numbers beside them.
    const b = d?.box;
    const ruler = Math.max(0.06, ht * 0.06) + ht * 0.11;
    const half = !b ? 0 : which === "front" ? Math.max(Math.abs(b.min.x - ruler), Math.abs(b.max.x)) : Math.max(Math.abs(b.min.z), Math.abs(b.max.z + ruler));
    const vh = Math.max(ht * 1.12, (half * 2.08) / a);
    const foot = host.proportion()?.bodyOff.y ?? 0;
    const y = foot + ht * 0.5;
    Object.assign(cam, { left: (-vh * a) / 2, right: (vh * a) / 2, top: vh / 2, bottom: -vh / 2 });
    if (which === "side") cam.position.set(-10, y, 0);
    else cam.position.set(0, y, 10);
    cam.lookAt(0, y, 0);
    cam.updateProjectionMatrix();
    return {
      ...r,
      camera: cam,
      before() {
        if (gizmo) gizmo.group.visible = false;
        placeGuides(cam, true);
      },
      after() {
        gizmo?.update();
        if (view) placeGuides(view.camera);
      },
    };
  }
  function layout(W: number, H: number): ViewLayout {
    const s = slots(W, H);
    const key = [s.main, s.front, s.side].map((r) => `${r.x},${r.y},${r.w},${r.h}`).join("|");
    if (key !== slotKey && overlay) {
      slotKey = key;
      const at = (el: Element | null, r: Rect) => el instanceof HTMLElement && Object.assign(el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
      at(overlay.querySelector(".st-vrm-slot-main"), s.main);
      at(overlay.querySelector(".st-vrm-slot-front"), s.front);
      at(overlay.querySelector(".st-vrm-slot-side"), s.side);
    }
    return { main: s.main, extra: [flatSlot("front", s.front), flatSlot("side", s.side)] };
  }

  // The slot names, the source picture and the gizmo's tooltip, over the canvas.
  function makeOverlay(v: VrmView) {
    const tip = h("div", { class: "st-vrm-tip", hidden: true });
    const src = host.data()?.source?.url;
    const srcCap = h("span", { class: "st-vrm-vcap" });
    const sizeBtn = h("button", { type: "button", on: { click: () => ((inset = !inset), fig?.classList.toggle("big", inset)) } }, "⤢");
    const fig = src ? h("figure", { class: "st-vrm-inset" + (inset ? " big" : "") }, h("img", { src, alt: "" }), srcCap, sizeBtn) : null;
    const freeCap = h("span", { class: "st-vrm-vcap" });
    const pickHint = h("em", { class: "st-vrm-cap2" });
    const frontCap = h("span", { class: "st-vrm-vcap" });
    const sideCap = h("span", { class: "st-vrm-vcap" });
    const texts = () => {
      srcCap.textContent = L("Ảnh gốc", "Source");
      sizeBtn.setAttribute("aria-label", L("Đổi cỡ ảnh gốc", "Change the size"));
      sizeBtn.title = L("Đổi cỡ ảnh gốc", "Change the size");
      freeCap.textContent = L("Tự do", "Free view");
      pickHint.textContent = L("Bấm vào đầu hoặc thân để chọn", "Click the head or body");
      frontCap.textContent = L("Trước", "Front");
      sideCap.textContent = L("Bên", "Side");
    };
    texts();
    overlayLang?.();
    const off = onLang(texts);
    overlayLang = () => void off();
    const el = h(
      "div",
      { class: "st-vrm-over" },
      h("div", { class: "st-vrm-slot-main" }, freeCap, pickHint, fig),
      h("div", { class: "st-vrm-slot-front" }, frontCap),
      h("div", { class: "st-vrm-slot-side" }, sideCap),
      tip,
    );
    v.canvas.after(el);
    slotKey = "";
    return el;
  }
  function showTip(t: { name: string; x: number; y: number } | null) {
    const tip = overlay?.querySelector<HTMLElement>(".st-vrm-tip");
    if (!tip || !overlay) return;
    tip.hidden = !t;
    if (!t) return;
    const r = overlay.getBoundingClientRect();
    tip.textContent = t.name;
    Object.assign(tip.style, { left: t.x - r.left + 12 + "px", top: t.y - r.top - 28 + "px" });
  }

  // The gizmo moves the head on its seat and the whole body from its feet.
  const PARTS: Record<Part, GizmoPart> = {
    head: {
      get: () => ({ scale: host.proportion()!.headScale, off: host.proportion()!.headOff }),
      set: (v) => setPart("head", v.scale, v.off, true),
      anchor: () => headBox().getCenter(new T.Vector3()),
    },
    body: {
      get: () => ({ scale: host.proportion()!.bodyScale, off: host.proportion()!.bodyOff }),
      set: (v) => setPart("body", v.scale, v.off, true),
      anchor: () => {
        const o = host.proportion()!.bodyOff;
        return new T.Vector3(o.x, o.y, o.z);
      },
    },
  };

  let framed = "";
  const wired = new WeakSet<HTMLCanvasElement>();
  // Put on the view what the step shows.
  function show() {
    if (!view || !showing) return;
    if (showing === "candidates") return showCands();
    const obj = fit?.root;
    const key = obj ? `${showing}:${obj.uuid}` : "";
    if (key === framed) return;
    framed = key;
    view.showObject(obj ?? null);
    for (const g of Object.values(guides)) if (g.mesh) view.scene.add(g.mesh);
  }

  // Both candidates in the scene, each drawn alone in its cell; the selected one on the right view.
  function showCands() {
    if (!view || showing !== "candidates") return;
    const objs = PAIR.map((k) => cand[k]?.obj).filter((o): o is T.Group => !!o);
    const key = "cand:" + objs.map((o) => o.uuid).join(",");
    if (key !== framed) {
      framed = key;
      candGroup.clear();
      for (const o of objs) {
        setWire(o, false, true);
        candGroup.add(o);
      }
      view.showObject(candGroup);
    }
    drawCells();
    showMini();
  }

  // The two cells over the canvas: a spinner while a mesh loads, a shimmer while the agent makes them.
  function drawCells() {
    if (!view) return;
    const d = host.data();
    const shim = host.working(["models", "regenerate"]);
    const cell = (k: Part) => {
      const c = d?.candidates?.[k];
      if (!c || (host.working(["regenerate"]) && host.regen() === k)) return h("i", { class: "st-vrm-cell ghost" + (shim ? " shim" : "") });
      const look = () => {
        if (candPart === k) return;
        candPart = k;
        host.redraw();
      };
      const keys = (e: Event) => {
        const key = (e as KeyboardEvent).key;
        if (key !== "Enter" && key !== " ") return;
        e.preventDefault();
        look();
      };
      return h(
        "div",
        { class: "st-vrm-cell" + (candPart === k ? " on" : ""), role: "button", tabindex: 0, "aria-pressed": String(candPart === k), data: { part: k }, on: { click: look, keydown: keys } },
        h("div", { class: "st-vrm-cvp", data: { vp: k } }, bad.has("cand:" + c.path) ? h("span", { class: "st-vrm-hint" }, L("Không đọc được mesh này.", "Could not read this mesh.")) : cand[k] ? null : h("span", { class: "st-vrm-spin" })),
        h("div", { class: "st-vrm-cl" }, partName(k)),
      );
    };
    const el = h("div", { class: "st-vrm-cells" }, ...PAIR.map(cell));
    if (cells?.isConnected) cells.replaceWith(el);
    else view.canvas.after(el);
    cells = el;
  }

  // The canvas draws only the turntables, into the cells' rectangles.
  function candLayout(): ViewLayout {
    const main = { x: 0, y: 0, w: 0, h: 0 };
    if (!view || !cells || zoom3d) return { main, extra: [] };
    const at = view.canvas.getBoundingClientRect();
    const extra: ViewSlot[] = [];
    for (const k of PAIR) {
      const vp = cells.querySelector(`[data-vp="${k}"]`);
      const c = cand[k];
      if (!vp || !c) continue;
      const r = vp.getBoundingClientRect();
      extra.push(turnSlot(k, c, { x: r.left - at.left, y: r.top - at.top, w: r.width, h: r.height }));
    }
    return { main, extra };
  }
  function turnSlot(k: Part, c: Cand, r: Rect): ViewSlot {
    const cam = cellCam[k];
    const s = c.size;
    cam.aspect = r.w / Math.max(1, r.h);
    lens(cam);
    const tv = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const th = candA + (candSync ? 0 : k === "body" ? 0.35 : 0);
    const d = Math.max(s.y / 2 / tv, Math.max(s.x, s.z) / 2 / (tv * cam.aspect)) * 1.12;
    const y = s.y / 2;
    cam.position.set(Math.sin(th) * d, y + d * 0.06, Math.cos(th) * d);
    cam.lookAt(0, y, 0);
    cam.near = Math.max(0.005, d / 200);
    cam.far = d * 20;
    cam.updateProjectionMatrix();
    return { ...r, camera: cam, before: () => solo(k), after: () => solo(null) };
  }
  function solo(k: Part | null) {
    for (const p of PAIR) {
      const o = cand[p]?.obj;
      if (o) o.visible = k === null || p === k;
    }
    if (view) view.ground.visible = k === null;
  }

  function showMini() {
    const c = cand[candPart];
    if (!c) return;
    if (!mini) {
      mini = vrmView(miniHost);
      mini.showGizmo(true);
      miniKey = "";
    }
    mini.setTheme(host.dark());
    if (miniKey !== c.obj.uuid) {
      miniKey = c.obj.uuid;
      miniObj = c.obj.clone();
      miniObj.visible = true;
      mini.showObject(miniObj);
    }
    if (miniObj) setWire(miniObj, wire, false);
  }
  function leaveCands() {
    cells?.remove();
    cells = null;
    solo(null);
    candGroup.clear();
    mini?.dispose();
    mini = null;
    miniObj = null;
    miniKey = "";
    zoom3d = false;
  }

  const wireBtn = () =>
    iconBtn(
      "wire",
      L("Khung dây", "Wireframe"),
      () => {
        wire = !wire;
        host.redraw();
      },
      { pressed: wire },
    );
  // The right column's view of the selected part (the kit's candView).
  function candView() {
    showCands();
    if (!host.data()?.candidates?.[candPart]) return null;
    return h(
      "section",
      { class: "st-vrm-box st-vrm-rvp" },
      h("header", { class: "st-vrm-ph" }, h("span", { class: "st-vrm-pt" }, partName(candPart)), h("span", { class: "st-vrm-tools" }, wireBtn(), iconBtn("expand", L("Phóng to", "Enlarge"), () => ((zoom3d = true), host.redraw())))),
      zoom3d ? h("div", { class: "st-vrm-mview" }) : miniHost,
    );
  }
  // Enlarged: the same view over the workspace; the shrink button or Esc puts it back.
  function zoomLayer() {
    if (!zoom3d || showing !== "candidates" || !cand[candPart]) return null;
    return h(
      "div",
      { class: "st-vrm-zoomm" },
      h(
        "section",
        { class: "st-vrm-zbox" },
        h("header", { class: "st-vrm-ph" }, h("span", { class: "st-vrm-pt" }, partName(candPart)), h("span", { class: "st-vrm-tools" }, wireBtn(), iconBtn("shrink", L("Thu nhỏ", "Shrink"), () => ((zoom3d = false), host.redraw())))),
        miniHost,
      ),
    );
  }
  function candTools() {
    return [
      iconBtn("rotate", L("Xoay chậm", "Turn slowly"), () => ((spin = !spin), host.redraw()), { pressed: spin }),
      iconBtn("front", L("Nhìn từ trước", "Face front"), () => ((candA = 0), (candSync = true)), { tip: L("Xoay mọi ứng viên về hướng trước", "Turns every candidate to face front") }),
    ];
  }

  function tick(dt: number) {
    if (showing === "candidates") {
      if (spin) candA += dt * 0.45;
      return;
    }
    if (showing !== "proportion" || !view) return;
    const d = dims();
    const p = host.proportion();
    if (gizmo) {
      if (gizmo.part !== PARTS[part]) gizmo.use(PARTS[part]);
      gizmo.setOn(!!d && !!p && !host.readOnly());
      gizmo.update();
    }
    setRulers(d ? d.h : null);
    if (d && p) {
      const k = JSON.stringify(p);
      if (k !== rulerKey) {
        rulerKey = k;
        placeRulers(d.box, p.bodyOff.y);
      }
    }
    placeGuides(view.camera);
    const tv = host.threeView();
    if (d && tv.base == null && !host.readOnly()) host.setThreeView({ ...tv, base: Math.round(d.h * 1e4) / 1e4 });
  }

  function attach(v: VrmView, step: "candidates" | "proportion") {
    view = v;
    showing = step;
    framed = "";
    v.onFrame(tick);
    const d = host.data();
    if (d) data(d);
    show();
    if (step === "proportion") {
      leaveCands();
      if (!overlay) overlay = makeOverlay(v);
      v.layout(layout);
      gizmo ??= new PartGizmo(v, showTip);
    } else {
      leaveProportion();
      v.layout(candLayout);
    }
    if (wired.has(v.canvas)) return;
    wired.add(v.canvas);
    // A click (no drag) on the model picks the head or the body; a press on a gizmo handle never reaches here.
    let down: [number, number] | null = null;
    v.canvas.addEventListener("pointerdown", (e) => {
      if (showing === "proportion" && e.button === 0) down = [e.clientX, e.clientY];
    });
    v.canvas.addEventListener("pointerup", (e) => {
      if (!down || !fit || showing !== "proportion") return;
      const [x, y] = down;
      down = null;
      if (Math.hypot(e.clientX - x, e.clientY - y) > 4) return;
      let o: T.Object3D | null = view?.pick(e, fit.root)[0]?.object ?? null;
      while (o && !o.userData.role) o = o.parent;
      if (!o) return;
      const next: Part = o.userData.role === "body" ? "body" : "head";
      if (next !== part) {
        part = next;
        host.redraw();
      }
    });
  }

  // Out of the proportion step: one view on the whole canvas again, no gizmo, rulers or overlay.
  function leaveProportion() {
    view?.layout(null);
    gizmo?.dispose();
    gizmo = null;
    dropRulers();
    overlay?.remove();
    overlay = null;
    overlayLang?.();
    overlayLang = null;
    tvAdj = false;
  }

  // quiet: a gizmo drag; the panel's numbers follow in place instead of a redraw on every move.
  function setPart(which: Part, scale: number, off: Vec3, quiet = false) {
    const p = host.proportion();
    if (!p || host.readOnly()) return;
    const next = clampPart(which, scale, off, p);
    if (!next) return;
    host.setProportion(next);
    place();
    if (quiet) syncNums();
    else host.redraw();
  }

  const cm = (v: number) => `${(v * 100).toFixed(1)} cm`;
  let panelRoot: HTMLElement | null = null;
  function syncNums() {
    const p = host.proportion();
    if (!p || !panelRoot) return;
    const body = part === "body";
    const sc = body ? p.bodyScale : p.headScale;
    const off = body ? p.bodyOff : p.headOff;
    const d = dims();
    for (const el of panelRoot.querySelectorAll<HTMLInputElement>("input[data-num]")) {
      if (document.activeElement === el) continue;
      const k = el.dataset.num!;
      el.value = k === "s" ? String(Math.round(sc * 100)) : k === "h" ? (d ? (d.h * 100).toFixed(1) : "") : (off[k as keyof Vec3] * 100).toFixed(1);
    }
    if (d) for (const el of panelRoot.querySelectorAll<HTMLElement>("[data-dim]")) el.textContent = cm(d[el.dataset.dim as "h" | "head" | "sh" | "leg"]);
  }

  function candidatesPanel() {
    const c = cand[candPart];
    if (!host.data()?.candidates) return null;
    const n = (x: number) => x.toLocaleString(getLang() === "en" ? "en-US" : "vi-VN");
    return h(
      "div",
      { class: "st-vrm-sec" },
      h("p", { class: "st-vrm-label" }, L("Mô hình", "Model")),
      h("div", { class: "st-vrm-kv" }, h("span", null, L("Đỉnh", "Vertices")), h("b", null, c ? n(c.stats.v) : "—"), h("span", null, L("Tam giác", "Triangles")), h("b", null, c ? n(c.stats.t) : "—"), h("span", null, L("Vật liệu", "Materials")), h("b", null, c ? String(c.stats.m) : "—")),
    );
  }

  function num(key: string, label: string, value: string, unit: string, color: string, onSet: (v: number) => void, ro: boolean, step = 0.1) {
    const el = input({ type: "number", step: String(step), value, readOnly: ro, "aria-label": label, "data-num": key });
    el.addEventListener("change", () => {
      const v = parseFloat(el.value);
      if (Number.isFinite(v)) onSet(v);
    });
    return h("label", { class: "st-vrm-numin" }, h("span", null, h("i", { class: "st-vrm-dot", style: { background: color } }), label), el, h("em", null, unit));
  }

  // A fold of the right panel that keeps its open state across redraws.
  function fold(key: string, title: string, value: Node | string | null, ...body: Node[]) {
    const el = h("details", { class: "st-vrm-fold", open: folds.has(key) }, h("summary", null, h("span", null, title), value ? h("b", null, value) : null), h("div", { class: "st-vrm-fbody" }, ...body));
    el.addEventListener("toggle", () => (el.open ? folds.add(key) : folds.delete(key)));
    return el;
  }

  function proportionPanel() {
    const p = host.proportion();
    if (!p || !host.data()?.assembled?.length) return h("p", { class: "st-vrm-hint" }, L("Chưa lắp ráp xong. Tỷ lệ chỉnh được sau bước tách UV và lắp.", "Not assembled yet. The proportions can be fitted after UV unwrapping and assembly."));
    if (!fit) return h("p", { class: "st-vrm-hint" }, bad.size ? L("Không đọc được bản lắp ráp.", "Could not read the assembled model.") : L("Đang nạp bản lắp ráp…", "Loading the assembled model…"));
    const ro = host.readOnly();
    const body = part === "body";
    const sc = body ? p.bodyScale : p.headScale;
    const off = body ? p.bodyOff : p.headOff;
    const d = dims();
    const seg = h(
      "div",
      { class: "st-vrm-seg", role: "group", "aria-label": L("Phần đang chỉnh", "Part") },
      ...(["head", "body"] as Part[]).map((k) => button({ variant: part === k ? "secondary" : "outline", size: "sm", attrs: { "aria-pressed": String(part === k) }, onClick: () => ((part = k), host.redraw()) }, partName(k))),
    );
    const dim = (k: "h" | "head" | "sh" | "leg") => h("b", { "data-dim": k }, d ? cm(d[k]) : "—");
    const sizes = fold(
      "dims",
      L("Chiều cao", "Height"),
      dim("h"),
      h("div", { class: "st-vrm-kv" }, h("span", null, L("Cao đầu", "Head height")), dim("head"), h("span", null, L("Rộng vai", "Shoulder width")), dim("sh"), h("span", null, L("Dài chân trong", "Inseam")), dim("leg")),
    );
    const axis = (k: keyof Vec3, label: string, color: string) => num(k, label, (off[k] * 100).toFixed(1), "cm", color, (v) => setPart(part, sc, { ...off, [k]: v / 100 }), ro);
    const nums = fold(
      "nums",
      L("Nhập số", "Numbers"),
      null,
      num("h", L("Chiều cao", "Height"), d ? (d.h * 100).toFixed(1) : "", "cm", "#70d1d4", (v) => d && d.h > 0 && setPart("body", (p.bodyScale * (v / 100)) / d.h, p.bodyOff), ro, 0.5),
      num("s", L(`Cỡ ${partName(part).toLowerCase()}`, `${partName(part)} size`), String(Math.round(sc * 100)), "%", "#9a6bf5", (v) => setPart(part, v / 100, off), ro, 1),
      axis("x", L("Trái / phải", "Left/right"), "#ef5b6b"),
      axis("z", L("Trước / sau", "Front/back"), "#3fbf74"),
      axis("y", L("Lên / xuống", "Up/down"), "#4f8cf7"),
      ...(ro ? [] : [button({ variant: "outline", size: "sm", onClick: () => setPart(part, 1, { x: 0, y: 0, z: 0 }) }, L("Về mặc định", "Reset"))]),
    );
    const out: Node[] = [h("p", { class: "st-vrm-label" }, L("Phần cần chỉnh", "Part")), seg, sizes, nums];
    out.push(
      h(
        "div",
        { class: "st-vrm-seg" },
        button({ variant: "outline", size: "sm", onClick: () => view?.frameShown("front") }, L("Nhìn trước", "Front view")),
        button({ variant: "outline", size: "sm", onClick: () => view?.frameShown("side") }, L("Nhìn bên", "Side view")),
      ),
    );
    if (Object.keys(host.data()?.threeViews ?? {}).length) {
      const tv = host.threeView();
      out.push(fold("tv", L("Ảnh ba mặt", "Three views"), tv.visible ? L("Đang hiện", "On") : null, guidePanel(ro)));
    }
    panelRoot = h("div", { class: "st-vrm-sec" }, ...out);
    return panelRoot;
  }

  // The fitting of the three-view guides opens in place; it turns the free view straight to the side it fits.
  const snap = (side: "front" | "side") => view?.frameShown(side);
  function guidePanel(ro: boolean) {
    const tv = host.threeView();
    const set = (patch: Partial<ThreeView>) => !ro && host.setThreeView({ ...host.threeView(), ...patch });
    const vis = switchControl({ label: L("Chồng lên mô hình", "Overlay"), checked: tv.visible, disabled: ro, onChange: (on) => (set({ visible: on }), host.redraw()) });
    const row = (label: string, min: number, max: number, step: number, value: number, unit: string, onInput: (v: number) => void) => {
      const out = h("output", null, value.toFixed(step < 1 ? 1 : 0) + unit);
      const sl = slider({ label, min, max, step, value, disabled: ro, onInput: (v) => ((out.textContent = v.toFixed(step < 1 ? 1 : 0) + unit), onInput(v)) });
      return h("label", { class: "st-vrm-sl" }, h("span", null, label), sl.root, out);
    };
    const opacity = row(L("Độ đậm", "Opacity"), 0, 100, 1, tv.opacity, "%", (v) => set({ opacity: v }));
    const onRow = h("label", { class: "st-vrm-sw-row" }, vis.root, L("Chồng lên mô hình", "Overlay"));
    if (!tvAdj)
      return h(
        "div",
        { class: "st-vrm-sub" },
        onRow,
        opacity,
        h("p", { class: "st-vrm-hint" }, L("Ở khung tự do, ảnh chỉ hiện khi nhìn thẳng từ trước, sau hoặc bên. Khung Trước và Bên luôn hiện.", "In the free view they show only while it looks straight from the front, back or side. The Front and Side views always show them.")),
        ro ? null : button({ variant: "outline", size: "sm", onClick: () => (set({ visible: true }), (tvAdj = true), folds.add("tv"), snap(tvSide), host.redraw()) }, L("Khớp vị trí và cỡ", "Fit position and size")),
      );
    const side = h(
      "div",
      { class: "st-vrm-seg", role: "group", "aria-label": L("Mặt đang khớp", "View being fitted") },
      ...(["front", "side"] as const).map((k) =>
        button({ variant: tvSide === k ? "secondary" : "outline", size: "sm", attrs: { "aria-pressed": String(tvSide === k) }, onClick: () => ((tvSide = k), snap(k), host.redraw()) }, k === "front" ? L("Trước", "Front") : L("Bên", "Side")),
      ),
    );
    return h(
      "div",
      { class: "st-vrm-sub st-vrm-tvadj" },
      onRow,
      h("p", { class: "st-vrm-label" }, L("Khớp vị trí và cỡ", "Fit position and size")),
      side,
      row(L("Cỡ", "Size"), 80, 120, 1, Math.round(tv.scale * 100), "%", (v) => set({ scale: v / 100 })),
      row(L("Chân", "Feet"), -10, 10, 0.5, tv.y * 100, " cm", (v) => set({ y: v / 100 })),
      row(L("Trái / phải", "Left/right"), -10, 10, 0.5, tv.x[tvSide] * 100, " cm", (v) => set({ x: { ...host.threeView().x, [tvSide]: v / 100 } })),
      opacity,
      h(
        "div",
        { class: "st-vrm-seg" },
        button({ variant: "outline", size: "sm", onClick: () => (set({ ...defaultThreeView(), visible: tv.visible, opacity: tv.opacity, base: tv.base }), host.redraw()) }, L("Về mặc định", "Reset")),
        button({ variant: "secondary", size: "sm", onClick: () => ((tvAdj = false), host.redraw()) }, L("Xong", "Done")),
      ),
    );
  }

  return {
    attach,
    /** Leave the view (it is being disposed or shows something else). */
    detach() {
      view?.onFrame(null);
      hideGuides();
      leaveProportion();
      leaveCands();
      view = null;
      showing = null;
      framed = "";
    },
    data,
    /** The proportion changed on the server or locally: place the parts again. */
    place,
    candidatesPanel,
    candView,
    candTools,
    zoomLayer,
    /** Esc: out of the enlarged view first. */
    escape() {
      if (!zoom3d) return false;
      zoom3d = false;
      host.redraw();
      return true;
    },
    proportionPanel,
    /** The part whose mesh the candidates step shows, for "regenerate". */
    candPart: () => candPart,
    reset() {
      leaveCands();
      for (const k of ["head", "body"] as Part[]) {
        disposeTree(cand[k]?.obj);
        cand[k] = null;
      }
      disposeTree(fit?.root);
      fit = null;
      for (const g of Object.values(guides)) {
        g.mesh?.removeFromParent();
        g.mesh?.geometry.dispose();
        g.mesh?.material.map?.dispose();
        g.mesh?.material.dispose();
      }
      for (const k of Object.keys(guides)) delete guides[k];
      loading.clear();
      bad.clear();
      part = "head";
      candPart = "head";
      framed = "";
    },
  };
}
