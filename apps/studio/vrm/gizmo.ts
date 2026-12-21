// Balance gizmo of the proportion step, one part at a time (the head on its seat, the body from its feet), as the kit's
// three/part-gizmo.mjs: X/Y/Z arrows in Blender's colours (Z up), a white ball that moves freely in the view plane and
// a white ring that scales uniformly. It keeps its size on screen. Drags report a world offset and a scale; the part's
// set() decides what it accepts.
import * as T from "three";
import type { Vec3 } from "./early";
import { L } from "./lang";
import type { VrmView } from "./view";

export interface GizmoPart {
  get(): { scale: number; off: Vec3 };
  set(v: { scale: number; off: Vec3 }): void;
  anchor(): T.Vector3;
}
type Key = "x" | "y" | "z" | "s" | "free";
interface Handle {
  key: Key;
  /** The tooltip name, in the current language. */
  name: () => string;
  dir?: T.Vector3;
  hit: T.Mesh;
  vis: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[];
}
interface Drag {
  key: Key;
  dir?: T.Vector3;
  x: number;
  y: number;
  scale: number;
  off: T.Vector3;
  ax?: { x: number; y: number };
  c?: { x: number; y: number };
  r0?: number;
  plane?: T.Plane;
  p0?: T.Vector3 | null;
}

const AXES: [Key, () => string, T.Vector3, number][] = [
  ["x", () => L("Trái / phải", "Left and right"), new T.Vector3(1, 0, 0), 0xef5b6b],
  ["y", () => L("Trước / sau", "Front and back"), new T.Vector3(0, 0, -1), 0x3fbf74],
  ["z", () => L("Lên / xuống", "Up and down"), new T.Vector3(0, 1, 0), 0x4f8cf7],
];
const mat = (c: number, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false });
const hitMat = () => new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false });

export class PartGizmo {
  readonly group = new T.Group();
  private handles: Handle[] = [];
  private ring = new T.Group();
  private ray = new T.Raycaster();
  private on = false;
  private hot: Key | null = null;
  private drag: Drag | null = null;
  part: GizmoPart | null = null;

  constructor(
    private view: VrmView,
    private hover: (tip: { name: string; x: number; y: number } | null) => void,
  ) {
    const g = this.group;
    g.visible = false;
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
      g.add(a);
      this.handles.push({ key, name, dir, hit, vis: [shaft, tip] });
    }
    const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.007, 8, 72), mat(0xffffff, 0.9));
    const ringHit = new T.Mesh(new T.TorusGeometry(0.32, 0.035, 8, 48), hitMat());
    this.ring.add(ring, ringHit);
    g.add(this.ring);
    this.handles.push({ key: "s", name: () => L("Cỡ", "Size"), hit: ringHit, vis: [ring] });
    const ball = new T.Mesh(new T.SphereGeometry(0.032, 20, 14), mat(0xffffff, 0.95));
    const ballHit = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), hitMat());
    g.add(ball, ballHit);
    this.handles.push({ key: "free", name: () => L("Kéo tự do", "Move freely"), hit: ballHit, vis: [ball] });
    g.traverse((o) => (o.renderOrder = 40));
    view.scene.add(g);
    // Capture on the canvas's parent runs before the orbit controls on the canvas, so grabbing a handle never turns
    // the camera.
    this.host.addEventListener("pointerdown", this.down, { capture: true });
    view.canvas.addEventListener("pointermove", this.over);
    view.canvas.addEventListener("pointerleave", this.leave);
  }

  private get host() {
    return this.view.canvas.parentElement ?? this.view.canvas;
  }

  use(part: GizmoPart | null) {
    if (this.drag) this.end();
    this.part = part;
  }
  setOn(on: boolean) {
    this.on = on;
    if (!on && this.drag) this.end();
  }
  /** Follow the part and the camera; call once per frame. */
  update() {
    const g = this.group;
    g.visible = this.on && !!this.part;
    if (!g.visible || !this.part) return;
    g.position.copy(this.part.anchor());
    g.scale.setScalar(this.view.worldPerPixel(g.position) * 260);
    this.ring.quaternion.copy(this.view.camera.quaternion);
    const hot = this.drag?.key ?? this.hot;
    for (const p of this.handles)
      for (const m of p.vis) {
        m.material.opacity = !hot || hot === p.key ? 0.95 : 0.45;
        m.scale.setScalar(hot === p.key ? 1.15 : 1);
      }
  }

  pick(e: { clientX: number; clientY: number }) {
    if (!this.group.visible) return null;
    this.group.updateMatrixWorld(true);
    this.ray.setFromCamera(this.view.ndc(e), this.view.camera);
    const hit = this.ray.intersectObjects(
      this.handles.map((p) => p.hit),
      false,
    )[0];
    return hit ? (this.handles.find((p) => p.hit === hit.object) ?? null) : null;
  }

  private planeHit(e: PointerEvent, plane: T.Plane) {
    this.ray.setFromCamera(this.view.ndc(e), this.view.camera);
    return this.ray.ray.intersectPlane(plane, new T.Vector3());
  }

  private down = (e: PointerEvent) => {
    if (e.target !== this.view.canvas || e.button !== 0 || !this.part) return;
    const p = this.pick(e);
    if (!p) return;
    e.stopPropagation();
    e.preventDefault();
    const o = this.group.position.clone();
    const { scale, off } = this.part.get();
    const d: Drag = { key: p.key, dir: p.dir, x: e.clientX, y: e.clientY, scale, off: new T.Vector3(off.x, off.y, off.z) };
    if (p.dir) {
      const s0 = this.view.toScreen(o);
      const s1 = this.view.toScreen(o.clone().addScaledVector(p.dir, 0.1));
      d.ax = { x: (s1.x - s0.x) / 0.1, y: (s1.y - s0.y) / 0.1 };
    }
    if (p.key === "s") {
      d.c = this.view.toScreen(o);
      d.r0 = Math.max(10, Math.hypot(e.clientX - d.c.x, e.clientY - d.c.y));
    }
    if (p.key === "free") {
      d.plane = new T.Plane().setFromNormalAndCoplanarPoint(this.view.camera.getWorldDirection(new T.Vector3()), o);
      d.p0 = this.planeHit(e, d.plane);
    }
    this.drag = d;
    this.view.canvas.style.cursor = "grabbing";
    this.hover(null);
    addEventListener("pointermove", this.move);
    addEventListener("pointerup", this.end);
  };

  private move = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || !this.part) return;
    let scale = d.scale;
    const off = d.off.clone();
    if (d.ax && d.dir) {
      const len2 = d.ax.x ** 2 + d.ax.y ** 2;
      if (len2 > 1e-6) off.addScaledVector(d.dir, ((e.clientX - d.x) * d.ax.x + (e.clientY - d.y) * d.ax.y) / len2);
    }
    if (d.key === "s" && d.c && d.r0) scale = Math.max(0.01, (d.scale * Math.hypot(e.clientX - d.c.x, e.clientY - d.c.y)) / d.r0);
    if (d.key === "free" && d.plane) {
      const p = this.planeHit(e, d.plane);
      if (p && d.p0) off.add(p.sub(d.p0));
    }
    this.part.set({ scale, off: { x: off.x, y: off.y, z: off.z } });
  };

  private end = () => {
    this.drag = null;
    removeEventListener("pointermove", this.move);
    removeEventListener("pointerup", this.end);
    this.view.canvas.style.cursor = this.hot ? "grab" : "";
  };

  private over = (e: PointerEvent) => {
    if (this.drag) return;
    const p = this.pick(e);
    const k = p?.key ?? null;
    if (k === this.hot) return;
    this.hot = k;
    this.view.canvas.style.cursor = k ? "grab" : "";
    this.hover(p ? { name: p.name(), x: e.clientX, y: e.clientY } : null);
  };

  private leave = () => {
    if (this.drag || !this.hot) return;
    this.hot = null;
    this.view.canvas.style.cursor = "";
    this.hover(null);
  };

  dispose() {
    this.end();
    this.host.removeEventListener("pointerdown", this.down, { capture: true });
    this.view.canvas.removeEventListener("pointermove", this.over);
    this.view.canvas.removeEventListener("pointerleave", this.leave);
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    });
  }
}
