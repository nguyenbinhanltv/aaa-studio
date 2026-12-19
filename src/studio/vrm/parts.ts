// The 3D of the early steps of the VRM workshop:
// - Mesh (candidates): the head or the body candidate as one grey solid to find mesh faults, wireframe on demand,
//   slow turn, and the model's numbers;
// - Tỷ lệ (proportion): the assembled head, hair and body placed from the balance values, a click picks the head
//   or the body, numbers to set size and offsets, the height, and the three-view guides behind the model while the
//   camera looks straight from the front, back or side.
// Values are saved by the host (PATCH .../early); this module shows them at once.
import * as T from "three";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { input } from "../ui/field";
import { slider } from "../ui/slider";
import { switchControl } from "../ui/toggle";
import type { EarlyView } from "./api";
import { clampPart, defaultThreeView, toPlacements, type Proportion, type ThreeView, type Vec3 } from "./early";
import { applyPlacement, disposeTree, loadPart, materialsOf, modelStats } from "./models";
import type { VrmView } from "./view";

type Part = "head" | "body";
const PART_NAME: Record<Part, string> = { head: "Đầu", body: "Thân" };
const ROLE_PART: Record<string, "head" | "body" | "hair"> = { body: "body", head_neutral: "head", hair: "head" };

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
}

interface Cand {
  key: string;
  obj: T.Group;
  stats: { v: number; t: number; m: number };
}
interface Fit {
  key: string;
  root: T.Group;
  groups: Record<string, T.Group>;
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
  let angle = 0;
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

  function setWire(o: T.Object3D, on: boolean) {
    if (on && !o.userData.wired) {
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
        const old = new Set<T.Material>();
        obj.traverse((m) => {
          const mesh = m as T.Mesh;
          if (!mesh.isMesh) return;
          materialsOf(mesh).forEach((x) => old.add(x));
          mesh.material = solid;
        });
        old.forEach((x) => x.dispose());
        disposeTree(cand[k]?.obj);
        cand[k] = { key, obj, stats };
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
          fit = { key: pkey, root, groups };
          place();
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
  }

  function dims() {
    const p = host.proportion();
    if (!fit || !p) return null;
    const b = new T.Box3().setFromObject(fit.root);
    if (b.isEmpty()) return null;
    const hb = new T.Box3();
    for (const r of ["head_neutral", "hair"]) if (fit.groups[r]) hb.expandByObject(fit.groups[r]);
    return { h: b.max.y - p.bodyOff.y, head: hb.isEmpty() ? 0 : hb.max.y - hb.min.y, box: b };
  }

  function hideGuides() {
    for (const g of Object.values(guides)) if (g.mesh) g.mesh.visible = false;
  }

  // The guide of the side the camera looks at straight on, always beyond the model.
  function placeGuides() {
    hideGuides();
    const tv = host.threeView();
    const d = dims();
    if (!view || !tv.visible || !d) return;
    const dir = view.camera.getWorldDirection(new T.Vector3());
    if (Math.abs(dir.y) > 0.05 || Math.max(Math.abs(dir.x), Math.abs(dir.z)) < 0.998) return;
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

  let framed = "";
  const wired = new WeakSet<HTMLCanvasElement>();
  // Put on the view what the step shows.
  function show() {
    if (!view || !showing) return;
    const obj = showing === "candidates" ? cand[candPart]?.obj : fit?.root;
    const key = obj ? `${showing}:${candPart}:${obj.uuid}` : "";
    if (key === framed) return;
    framed = key;
    view.showObject(obj ?? null);
    for (const g of Object.values(guides)) if (g.mesh) view.scene.add(g.mesh);
    if (obj && showing === "candidates") setWire(obj, wire);
  }

  function tick(dt: number) {
    if (showing === "candidates") {
      const o = cand[candPart]?.obj;
      if (o && spin) {
        angle += dt * 0.45;
        o.rotation.y = angle;
      }
      return;
    }
    if (showing === "proportion") {
      placeGuides();
      const tv = host.threeView();
      const d = dims();
      if (d && tv.base == null && !host.readOnly()) host.setThreeView({ ...tv, base: Math.round(d.h * 1e4) / 1e4 });
    }
  }

  function attach(v: VrmView, step: "candidates" | "proportion") {
    view = v;
    showing = step;
    framed = "";
    v.onFrame(tick);
    const d = host.data();
    if (d) data(d);
    show();
    if (wired.has(v.canvas)) return;
    wired.add(v.canvas);
    // A click (no drag) on the model picks the head or the body.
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

  function setPart(which: Part, scale: number, off: Vec3) {
    const p = host.proportion();
    if (!p || host.readOnly()) return;
    const next = clampPart(which, scale, off, p);
    if (!next) return;
    host.setProportion(next);
    place();
    host.redraw();
  }

  const cm = (v: number) => `${(v * 100).toFixed(1)} cm`;

  function candidatesPanel() {
    const c = cand[candPart];
    const has = host.data()?.candidates;
    const n = (x: number) => x.toLocaleString("vi-VN");
    const seg = h(
      "div",
      { class: "st-vrm-seg", role: "group", "aria-label": "Phần đang xem" },
      ...(["head", "body"] as Part[]).map((k) =>
        button({ variant: candPart === k ? "secondary" : "outline", size: "sm", attrs: { "aria-pressed": String(candPart === k) }, onClick: () => ((candPart = k), show(), host.redraw()) }, PART_NAME[k]),
      ),
    );
    const key = has?.[candPart]?.path;
    const state = !key ? "Chưa có mesh." : bad.has("cand:" + key) ? "Không đọc được mesh này." : !c ? "Đang nạp mesh…" : null;
    const wireSw = switchControl({ label: "Khung dây", checked: wire, onChange: (on) => ((wire = on), c && setWire(c.obj, on)) });
    const spinSw = switchControl({ label: "Xoay chậm", checked: spin, onChange: (on) => ((spin = on), !on && c && ((angle = 0), (c.obj.rotation.y = 0))) });
    return h(
      "div",
      { class: "st-vrm-sec" },
      seg,
      state ? h("p", { class: "st-vrm-hint" }, state) : null,
      h("div", { class: "st-vrm-kv" }, h("span", null, "Đỉnh"), h("b", null, c ? n(c.stats.v) : "—"), h("span", null, "Tam giác"), h("b", null, c ? n(c.stats.t) : "—"), h("span", null, "Vật liệu"), h("b", null, c ? String(c.stats.m) : "—")),
      h("label", { class: "st-vrm-sw-row" }, wireSw.root, "Khung dây"),
      h("label", { class: "st-vrm-sw-row" }, spinSw.root, "Xoay chậm"),
      button({ variant: "ghost", size: "sm", onClick: () => (c && ((angle = 0), (c.obj.rotation.y = 0)), view?.frameShown("front")) }, "Nhìn từ trước"),
    );
  }

  function num(label: string, value: string, unit: string, onSet: (v: number) => void, ro: boolean, step = 0.1) {
    const el = input({ type: "number", step: String(step), value, readOnly: ro, "aria-label": label });
    el.addEventListener("change", () => {
      const v = parseFloat(el.value);
      if (Number.isFinite(v)) onSet(v);
    });
    return h("label", { class: "st-vrm-numin" }, h("span", null, label), el, h("em", null, unit));
  }

  function proportionPanel() {
    const p = host.proportion();
    if (!p || !host.data()?.assembled?.length) return h("p", { class: "st-vrm-hint" }, "Chưa lắp ráp xong. Tỷ lệ chỉnh được sau bước tách UV và lắp.");
    if (!fit) return h("p", { class: "st-vrm-hint" }, bad.size ? "Không đọc được bản lắp ráp." : "Đang nạp bản lắp ráp…");
    const ro = host.readOnly();
    const body = part === "body";
    const sc = body ? p.bodyScale : p.headScale;
    const off = body ? p.bodyOff : p.headOff;
    const d = dims();
    const seg = h(
      "div",
      { class: "st-vrm-seg", role: "group", "aria-label": "Phần đang chỉnh" },
      ...(["head", "body"] as Part[]).map((k) => button({ variant: part === k ? "secondary" : "outline", size: "sm", attrs: { "aria-pressed": String(part === k) }, onClick: () => ((part = k), host.redraw()) }, PART_NAME[k])),
    );
    const axis = (k: keyof Vec3, label: string) => num(label, (off[k] * 100).toFixed(1), "cm", (v) => setPart(part, sc, { ...off, [k]: v / 100 }), ro);
    const nums = h(
      "div",
      { class: "st-vrm-nums" },
      num("Chiều cao", d ? (d.h * 100).toFixed(1) : "", "cm", (v) => d && d.h > 0 && setPart("body", (p.bodyScale * (v / 100)) / d.h, p.bodyOff), ro, 0.5),
      num("Cỡ " + PART_NAME[part].toLowerCase(), String(Math.round(sc * 100)), "%", (v) => setPart(part, v / 100, off), ro, 1),
      axis("x", "Trái / phải"),
      axis("z", "Trước / sau"),
      axis("y", "Lên / xuống"),
    );
    const reset = ro ? null : button({ variant: "outline", size: "sm", onClick: () => (setPart(part, 1, { x: 0, y: 0, z: 0 }), host.redraw()) }, "Về mặc định");
    const out: Node[] = [
      h("p", { class: "st-vrm-hint" }, "Bấm vào đầu hoặc thân trên mô hình để chọn phần chỉnh."),
      seg,
      h("div", { class: "st-vrm-kv" }, h("span", null, "Chiều cao"), h("b", null, d ? cm(d.h) : "—"), h("span", null, "Cao đầu"), h("b", null, d ? cm(d.head) : "—")),
      nums,
    ];
    if (reset) out.push(reset);
    const camRow = h(
      "div",
      { class: "st-vrm-seg" },
      button({ variant: "outline", size: "sm", onClick: () => view?.frameShown("front") }, "Nhìn trước"),
      button({ variant: "outline", size: "sm", onClick: () => view?.frameShown("side") }, "Nhìn bên"),
    );
    out.push(camRow);
    if (Object.keys(host.data()?.threeViews ?? {}).length) out.push(guidePanel(ro));
    return h("div", { class: "st-vrm-sec" }, ...out);
  }

  function guidePanel(ro: boolean) {
    const tv = host.threeView();
    const set = (patch: Partial<ThreeView>) => !ro && host.setThreeView({ ...host.threeView(), ...patch });
    const vis = switchControl({ label: "Hiện ảnh ba mặt", checked: tv.visible, disabled: ro, onChange: (on) => set({ visible: on }) });
    const row = (label: string, min: number, max: number, step: number, value: number, unit: string, onInput: (v: number) => void) => {
      const out = h("output", null, value.toFixed(step < 1 ? 1 : 0) + unit);
      const sl = slider({ label, min, max, step, value, disabled: ro, onInput: (v) => ((out.textContent = v.toFixed(step < 1 ? 1 : 0) + unit), onInput(v)) });
      return h("label", { class: "st-vrm-sl" }, h("span", null, label), sl.root, out);
    };
    return h(
      "div",
      { class: "st-vrm-sub" },
      h("p", { class: "st-vrm-label" }, "Ảnh ba mặt"),
      h("label", { class: "st-vrm-sw-row" }, vis.root, "Hiện phía sau mô hình"),
      h("p", { class: "st-vrm-hint" }, "Ảnh chỉ hiện khi nhìn thẳng từ trước, sau hoặc bên."),
      row("Độ đậm", 0, 100, 1, tv.opacity, "%", (v) => set({ opacity: v })),
      row("Cỡ", 80, 120, 1, Math.round(tv.scale * 100), "%", (v) => set({ scale: v / 100 })),
      row("Chân", -10, 10, 0.5, tv.y * 100, " cm", (v) => set({ y: v / 100 })),
      row("Lệch (trước)", -10, 10, 0.5, tv.x.front * 100, " cm", (v) => set({ x: { ...host.threeView().x, front: v / 100 } })),
      row("Lệch (bên)", -10, 10, 0.5, tv.x.side * 100, " cm", (v) => set({ x: { ...host.threeView().x, side: v / 100 } })),
      ro ? null : button({ variant: "outline", size: "sm", onClick: () => (set({ ...defaultThreeView(), visible: tv.visible, opacity: tv.opacity, base: tv.base }), host.redraw()) }, "Đặt lại ảnh ba mặt"),
    );
  }

  return {
    attach,
    /** Leave the view (it is being disposed or shows something else). */
    detach() {
      view?.onFrame(null);
      hideGuides();
      view = null;
      showing = null;
      framed = "";
    },
    data,
    /** The proportion changed on the server or locally: place the parts again. */
    place,
    candidatesPanel,
    proportionPanel,
    /** The part whose mesh the candidates step shows, for "regenerate". */
    candPart: () => candPart,
    reset() {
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
