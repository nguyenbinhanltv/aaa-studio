// Second WebGL view for the VRM workshop: MToon avatar, orbit, optional VRMA; also any other model of the early
// steps (mesh candidates, the assembled parts) through showObject.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";
import { L, onLang } from "./lang";
import { ownStage } from "../stagekit";

/** A rectangle of the canvas in CSS pixels, from its top left. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A fixed extra view (front, side) drawn into its own rectangle of the canvas. */
export interface ViewSlot extends Rect {
  camera: T.Camera;
  before?(): void;
  after?(): void;
}
export interface ViewLayout {
  main: Rect;
  extra: ViewSlot[];
}

export interface VrmView {
  canvas: HTMLCanvasElement;
  /** Split the canvas: the orbiting camera in main, fixed cameras in the extra slots (null: the whole canvas). */
  layout(fn: ((w: number, h: number) => ViewLayout) | null): void;
  /** Where a world point is on screen (client pixels), through the orbiting camera. */
  toScreen(v: T.Vector3): { x: number; y: number };
  /** World size of one screen pixel at a point, for handles that keep their size on screen. */
  worldPerPixel(at: T.Vector3): number;
  /** The pointer in the main slot's normalized device coordinates. */
  ndc(e: { clientX: number; clientY: number }): T.Vector2;
  loadVrm(url: string): Promise<void>;
  playVrma(url: string): Promise<void>;
  stopMotion(): void;
  /** Hold the playing motion (0) or let it run (1). */
  motionSpeed(k: number): void;
  /** Load a glTF without showing it (the expression head before the VRM step). */
  loadGltf(url: string): Promise<GLTF>;
  /** Read a VRMA file the user chose; throws when it holds no VRM animation. */
  checkVrma(file: Blob): Promise<void>;
  /** The loaded VRM, if any. */
  readonly vrm: VRM | null;
  readonly controls: OrbitControls;
  readonly renderer: T.WebGLRenderer;
  /** Camera on the whole figure or on the face, gliding there (ms 0: at once). */
  focus(mode: "home" | "face", ms?: number): void;
  /** Glide the orbiting camera to look at target from pos (the kit's flyTo); ms 0 moves at once. */
  flyTo(target: T.Vector3, pos: T.Vector3, ms?: number): void;
  /** Back from an axis view to the perspective camera. */
  toPersp(): void;
  /** The axis gizmo and the show-all button at the top right of the main slot (a character's screen). */
  showGizmo(on: boolean): void;
  /** A PNG of the view on white (the free request's picture). */
  picture(): Promise<Blob | null>;
  setExpression(name: string, value: number): void;
  expressions(): string[];
  /** Show a model of the early steps instead of the VRM (null clears it). The view owns it until cleared. */
  showObject(obj: T.Object3D | null): void;
  /** Point the camera at what is shown: from the front, from the character's right, or keep the angle. */
  frameShown(side?: "front" | "side" | "keep"): void;
  /** The meshes under the pointer, nearest first. */
  pick(e: PointerEvent | MouseEvent, root: T.Object3D): T.Intersection[];
  /** Called every frame with the elapsed seconds. */
  onFrame(fn: ((dt: number) => void) | null): void;
  readonly scene: T.Scene;
  /** The orbiting camera: the 100 mm perspective one, or the orthographic one while looking along an axis. */
  readonly camera: T.PerspectiveCamera | T.OrthographicCamera;
  /** The perspective camera, whatever is shown. */
  readonly persp: T.PerspectiveCamera;
  /** The workshop's marks on the floor under the figure, its axis lines and soft shadow (hidden on the home stand);
   *  the shared stage's floor stays. */
  readonly ground: T.Object3D;
  /** The shared stage's Tối or Sáng, as the kit's theme is dark or light. */
  setTheme(dark: boolean): void;
  /** A small PNG (data URL) of one object, from the front, on a clear background: the kit's card snapshot. */
  snapshot(obj: T.Object3D, w?: number, h?: number): string;
  resize(): void;
  dispose(): void;
}

const FOCAL = 100;
/** The kit's 100 mm lens on a perspective camera (36 mm film): call again when its aspect changes. */
export const lens = (c: T.PerspectiveCamera) => {
  c.filmGauge = 36;
  c.setFocalLength(FOCAL);
};
/** The home stand's pedestal reaches 7 cm under the ground (home.ts): there the stage's floor goes under it. */
const PEDESTAL = 0.07;

export function vrmView(host: HTMLElement): VrmView {
  const canvas = document.createElement("canvas");
  canvas.className = "st-vrm-canvas";
  host.append(canvas);
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  // Studio v3 N3: the main scene's backdrop and floor (apps/studio/stagekit/look.ts), for this renderer of its own.
  const stage = ownStage(scene);
  stage.setMode("dark");
  // The kit's stage.mjs: a 100 mm lens on every view; an axis of the gizmo turns the view orthographic until you orbit.
  const persp = new T.PerspectiveCamera(26, 1, 0.05, 40);
  lens(persp);
  persp.position.set(0, 1.2, 2.6);
  let camera: T.PerspectiveCamera | T.OrthographicCamera = persp;
  let ortho: T.OrthographicCamera | null = null;
  let orthoH = 1;
  let toOrthoAfter = false;
  let tween: { t0: number; ms: number; fT: T.Vector3; tT: T.Vector3; fO: T.Vector3; tO: T.Vector3 } | null = null;
  let dark = true;
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.9, 0);
  controls.enableDamping = true;
  // Orbiting (not panning or zooming) leaves an axis view, as in Blender; any drag stops a glide under way.
  controls.addEventListener("start", () => {
    tween = null;
    toOrthoAfter = false;
    // OrbitControls' state (0 rotate, 3 touch rotate) is set at runtime but missing from its types.
    const state = (controls as unknown as { state: number }).state;
    if (camera === ortho && (state === 0 || state === 3)) toPersp();
  });
  scene.add(new T.HemisphereLight(0xffffff, 0x444444, 1.1));
  const key = new T.DirectionalLight(0xffffff, 1.4);
  key.position.set(1.2, 2.2, 1.6);
  scene.add(key);
  // On the stage's floor and its grid: the X (red) and Z (green) axis lines and a soft shadow, hidden together on the
  // home stand.
  const floor = new T.Group();
  scene.add(floor);
  const axisLine = (a: T.Vector3, b: T.Vector3, c: number) => {
    const l = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color: c, transparent: true, opacity: 0.6 }));
    l.position.y = 0.002;
    floor.add(l);
  };
  axisLine(new T.Vector3(-2, 0, 0), new T.Vector3(2, 0, 0), 0xef8a95);
  axisLine(new T.Vector3(0, 0, -2), new T.Vector3(0, 0, 2), 0x8fd0a0);
  const shadowTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(90,100,170,.22)");
    g.addColorStop(1, "rgba(90,100,170,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(cv);
  })();
  const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  floor.add(shadow);

  // The axis gizmo (Blender's colours, Z up) and the show-all button, at the top right of the main slot.
  const gz = document.createElement("div");
  gz.className = "st-vrm-gz";
  gz.hidden = true;
  const gcv = document.createElement("canvas");
  gcv.className = "st-vrm-gizmo";
  // Its tooltip names the axis under the pointer (empty between axes); the workshop's tooltips follow it.
  gcv.dataset.tip = "";
  gcv.width = gcv.height = 184;
  const fitBtn = document.createElement("button");
  fitBtn.type = "button";
  fitBtn.className = "st-vrm-fit";
  fitBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3"/></svg>';
  gz.append(gcv, fitBtn);
  host.append(gz);
  // Tooltips are words of the current language, looked up when shown.
  const AXES = [
    { k: "X", v: new T.Vector3(1, 0, 0), c: "#ef5b6b", tip: () => L("Nhìn từ bên phải", "View from the right") },
    { k: "-X", v: new T.Vector3(-1, 0, 0), c: "#ef5b6b", tip: () => L("Nhìn từ bên trái", "View from the left") },
    { k: "Y", v: new T.Vector3(0, 0, -1), c: "#3fbf74", tip: () => L("Nhìn từ phía sau", "View from the back") },
    { k: "-Y", v: new T.Vector3(0, 0, 1), c: "#3fbf74", tip: () => L("Nhìn từ phía trước", "View from the front") },
    { k: "Z", v: new T.Vector3(0, 1, 0), c: "#4f8cf7", tip: () => L("Nhìn từ trên xuống", "View from the top") },
    { k: "-Z", v: new T.Vector3(0, -1, 0), c: "#4f8cf7", tip: () => L("Nhìn từ dưới lên", "View from the bottom") },
  ];
  let gHover = -1;
  let gPos: { i: number; x: number; y: number; z: number }[] = [];
  let gzAt = "";

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

  let vrm: VRM | null = null;
  let shown: T.Object3D | null = null;
  let tick: ((dt: number) => void) | null = null;
  let mixer: T.AnimationMixer | null = null;
  const anims = new Map<string, Promise<VRMAnimation | null>>();
  let raf = 0;
  const clock = new T.Clock();
  let layoutFn: ((w: number, h: number) => ViewLayout) | null = null;
  let main: Rect = { x: 0, y: 0, w: 1, h: 1 };
  let extra: ViewSlot[] = [];
  gl.setClearColor(0x0d0e10);

  function draw(r: Rect, cam: T.Camera, H: number) {
    const by = H - r.y - r.h;
    gl.setViewport(r.x, by, r.w, r.h);
    gl.setScissor(r.x, by, r.w, r.h);
    gl.setScissorTest(true);
    gl.render(scene, cam);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = clock.getDelta();
    const W = Math.max(1, canvas.clientWidth);
    const H = Math.max(1, canvas.clientHeight);
    const lay = layoutFn?.(W, H) ?? null;
    main = lay ? lay.main : { x: 0, y: 0, w: W, h: H };
    extra = lay ? lay.extra.filter((s) => s.w > 1 && s.h > 1) : [];
    const a = main.w / Math.max(1, main.h);
    if (main.w > 1 && main.h > 1 && Math.abs(persp.aspect - a) > 1e-4) {
      persp.aspect = a;
      lens(persp);
      if (camera === ortho) orthoFrustum();
    }
    stepTween();
    controls.update();
    placeGizmo(W);
    drawGizmo();
    mixer?.update(dt);
    tick?.(dt);
    vrm?.update(dt);
    stage.ground(floor.visible ? 0 : -PEDESTAL);
    if (!lay) {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, W, H);
      gl.render(scene, camera);
      return;
    }
    gl.setScissorTest(false);
    gl.setViewport(0, 0, W, H);
    gl.clear();
    // A layout may give the main view no room (the mesh check draws only its two turntables).
    if (main.w > 1 && main.h > 1) draw(main, camera, H);
    for (const s of extra) {
      s.before?.();
      draw(s, s.camera, H);
      s.after?.();
    }
    gl.setScissorTest(false);
  }

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    gl.setSize(w, h, false);
    if (layoutFn) return;
    persp.aspect = w / h;
    lens(persp);
    if (camera === ortho) orthoFrustum();
  }

  /* ---------- the camera: 100 mm lens, axis views orthographic until you orbit, glides ---------- */
  function orthoFrustum() {
    if (!ortho) return;
    const a = persp.aspect;
    Object.assign(ortho, { left: -orthoH * a, right: orthoH * a, top: orthoH, bottom: -orthoH });
    ortho.updateProjectionMatrix();
  }
  function useCamera(c: T.PerspectiveCamera | T.OrthographicCamera) {
    camera = c;
    controls.object = c;
    if (vrm?.lookAt && vrm.lookAt.target) vrm.lookAt.target = c;
  }
  function toOrtho() {
    if (camera === ortho) return;
    orthoH = persp.position.distanceTo(controls.target) * Math.tan(T.MathUtils.degToRad(persp.fov / 2));
    const o = (ortho ??= new T.OrthographicCamera(-1, 1, 1, -1, -50, 100));
    o.position.copy(persp.position);
    o.quaternion.copy(persp.quaternion);
    o.up.copy(persp.up);
    o.zoom = 1;
    useCamera(o);
    orthoFrustum();
  }
  function toPersp() {
    if (camera !== ortho || !ortho) return;
    const t = controls.target;
    const d = orthoH / ortho.zoom / Math.tan(T.MathUtils.degToRad(persp.fov / 2));
    persp.position.copy(t).addScaledVector(ortho.position.clone().sub(t).normalize(), d);
    persp.up.copy(ortho.up);
    persp.lookAt(t);
    useCamera(persp);
  }
  // An instant move is set at once (a zero-length glide would leave the camera at NaN).
  function flyTo(target: T.Vector3, pos: T.Vector3, ms = 650) {
    if (![target.x, target.y, target.z, pos.x, pos.y, pos.z].every(Number.isFinite)) return;
    if (ms > 0) {
      tween = { t0: performance.now(), ms, fT: controls.target.clone(), tT: target.clone(), fO: camera.position.clone().sub(controls.target), tO: pos.clone().sub(target) };
      return;
    }
    tween = null;
    controls.target.copy(target);
    camera.position.copy(pos);
    camera.lookAt(target);
  }
  function stepTween() {
    const tw = tween;
    if (!tw) return;
    const k = Math.min(1, (performance.now() - tw.t0) / tw.ms);
    const e = 1 - Math.pow(1 - k, 3);
    const r = T.MathUtils.lerp(tw.fO.length(), tw.tO.length(), e);
    const a = tw.fO.clone().normalize();
    const q = new T.Quaternion().setFromUnitVectors(a, tw.tO.clone().normalize());
    controls.target.lerpVectors(tw.fT, tw.tT, e);
    camera.position.copy(controls.target).addScaledVector(a.applyQuaternion(new T.Quaternion().slerp(q, e)), r);
    if (k >= 1) {
      tween = null;
      if (toOrthoAfter) {
        toOrthoAfter = false;
        toOrtho();
      }
    }
  }
  function viewAxis(v: T.Vector3) {
    toPersp();
    const d = v.clone();
    if (Math.abs(d.y) > 0.9) d.z = 0.0001;
    d.normalize();
    const dist = camera.position.distanceTo(controls.target);
    flyTo(controls.target.clone(), controls.target.clone().addScaledVector(d, dist));
    toOrthoAfter = true;
  }
  // Whether the view looks along this axis from its side (or is on its way there).
  function lookingFrom(v: T.Vector3) {
    const d = tween ? tween.tO.clone() : camera.position.clone().sub(controls.target);
    return d.lengthSq() > 1e-12 && d.normalize().dot(v) > 0.999;
  }
  // The axis already looked along turns the view around, as in Blender: its tooltip names the other side.
  const tipOf = (i: number) => {
    const a = AXES[i];
    if (!lookingFrom(a.v)) return a.tip();
    return AXES.find((b) => b.k === (a.k.startsWith("-") ? a.k.slice(1) : "-" + a.k))!.tip();
  };
  // The texts of what is built once (the show-all button, the axis tooltip under the pointer), again on a change of
  // language.
  function gizmoTexts() {
    fitBtn.setAttribute("aria-label", L("Hiện toàn bộ", "Show all"));
    fitBtn.title = L("Hiện toàn bộ · Đưa cả nhân vật vào khung", "Show all · Brings the whole character back into view");
    gcv.dataset.tip = gHover < 0 ? "" : tipOf(gHover);
  }
  function gizmoHit(e: PointerEvent | MouseEvent) {
    const r = gcv.getBoundingClientRect();
    const x = ((e.clientX - r.left) * gcv.width) / r.width;
    const y = ((e.clientY - r.top) * gcv.height) / r.height;
    for (let k = gPos.length - 1; k >= 0; k--) if (Math.hypot(gPos[k].x - x, gPos[k].y - y) < gcv.width * 0.1) return gPos[k].i;
    return -1;
  }
  gcv.addEventListener("pointermove", (e) => {
    const i = gizmoHit(e);
    if (i === gHover) return;
    gHover = i;
    gcv.dataset.tip = i < 0 ? "" : tipOf(i);
  });
  gcv.addEventListener("pointerleave", () => (gHover = -1));
  gizmoTexts();
  const offLang = onLang(gizmoTexts);
  gcv.addEventListener("click", (e) => {
    const i = gizmoHit(e);
    if (i < 0) return;
    const v = AXES[i].v;
    viewAxis(lookingFrom(v) ? v.clone().negate() : v);
    gcv.dataset.tip = tipOf(i);
  });
  fitBtn.addEventListener("click", () => fit());
  // Show all: the whole character, or the whole model of an early step.
  function fit() {
    if (vrm) return focus("home");
    const o = shown;
    if (!o) return;
    toPersp();
    const [t, pos] = boxView(new T.Box3().setFromObject(o), "keep");
    flyTo(t, pos);
  }
  function placeGizmo(W: number) {
    if (gz.hidden) return;
    const at = `${Math.round(W - main.x - main.w + 8)},${Math.round(main.y + 8)}`;
    if (at === gzAt) return;
    gzAt = at;
    const [r, t] = at.split(",");
    gz.style.right = r + "px";
    gz.style.top = t + "px";
  }
  function drawGizmo() {
    if (gz.hidden || !gcv.offsetParent) return;
    const c = gcv.getContext("2d")!;
    const W = gcv.width;
    const R = W * 0.34;
    const cx = W / 2;
    const cy = W / 2;
    c.clearRect(0, 0, W, W);
    c.fillStyle = dark ? (gHover >= 0 ? "rgba(52,54,58,.95)" : "rgba(34,36,39,.8)") : gHover >= 0 ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.55)";
    c.beginPath();
    c.arc(cx, cy, W * 0.48, 0, Math.PI * 2);
    c.fill();
    if (camera === ortho) {
      c.strokeStyle = dark ? "rgba(255,255,255,.35)" : "rgba(40,44,50,.3)";
      c.lineWidth = W * 0.012;
      c.setLineDash([W * 0.03, W * 0.025]);
      c.beginPath();
      c.arc(cx, cy, W * 0.46, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }
    const inv = camera.quaternion.clone().invert();
    gPos = AXES.map((a, i) => {
      const v = a.v.clone().applyQuaternion(inv);
      return { i, x: cx + v.x * R, y: cy - v.y * R, z: v.z };
    }).sort((p, q) => p.z - q.z);
    for (const p of gPos) {
      const a = AXES[p.i];
      const pos = !a.k.startsWith("-");
      const rad = W * (pos ? 0.085 : 0.065) * (gHover === p.i ? 1.2 : 1);
      if (pos) {
        c.strokeStyle = a.c;
        c.lineWidth = W * 0.022;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(p.x, p.y);
        c.stroke();
      }
      c.globalAlpha = pos ? 1 : 0.4;
      c.fillStyle = a.c;
      c.beginPath();
      c.arc(p.x, p.y, rad, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
      if (pos) {
        c.fillStyle = "#fff";
        c.font = `700 ${W * 0.085}px 'Segoe UI',system-ui,sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(a.k, p.x, p.y + 1);
      }
    }
  }

  // A press, wheel or drag that starts in an extra slot never turns the orbiting camera.
  const inExtra = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    return extra.some((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
  };
  const guard = (e: Event) => {
    if (e.target === canvas && inExtra(e as PointerEvent)) e.stopPropagation();
  };
  host.addEventListener("pointerdown", guard, { capture: true });
  host.addEventListener("wheel", guard, { capture: true });

  // Where to stand to see a box whole: [target, camera position], with near and far set for it.
  function boxView(box: T.Box3, side: "front" | "side" | "keep"): [T.Vector3, T.Vector3] {
    const size = box.getSize(new T.Vector3());
    const mid = box.getCenter(new T.Vector3());
    const fov = (persp.fov * Math.PI) / 180;
    const dist = (Math.max(size.y, Math.max(size.x, size.z) / Math.max(persp.aspect, 0.2)) * 1.2) / (2 * Math.tan(fov / 2));
    const dir = side === "front" ? new T.Vector3(0, 0, 1) : side === "side" ? new T.Vector3(-1, 0, 0) : camera.position.clone().sub(controls.target).normalize();
    persp.near = Math.max(0.005, dist / 200);
    persp.far = dist * 40;
    persp.updateProjectionMatrix();
    return [mid, mid.clone().addScaledVector(dir, Math.max(0.6, dist))];
  }
  function frameBox(box: T.Box3, side: "front" | "side" | "keep") {
    if (box.isEmpty()) return;
    toPersp();
    const [t, pos] = boxView(box, side);
    flyTo(t, pos, 0);
  }
  // home: the whole character, from about where the camera is; face: the middle of the face (the kit's focus).
  function focus(mode: "home" | "face", ms = 700) {
    if (!vrm) return;
    toOrthoAfter = false;
    toPersp();
    const tv = Math.tan(T.MathUtils.degToRad(persp.fov / 2));
    if (mode === "face") {
      const h = vrm.humanoid;
      const l = h.getRawBoneNode("leftEye");
      const r = h.getRawBoneNode("rightEye");
      const c = l && r ? l.getWorldPosition(new T.Vector3()).add(r.getWorldPosition(new T.Vector3())).multiplyScalar(0.5) : (h.getRawBoneNode("head")?.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.07, 0.02)) ?? new T.Vector3(0, 1.4, 0));
      persp.near = 0.01;
      persp.far = 40;
      persp.updateProjectionMatrix();
      flyTo(c, c.clone().addScaledVector(new T.Vector3(0.08, 0.03, 1).normalize(), 0.31 / tv), ms);
      return;
    }
    const ht = Math.max(0.2, new T.Box3().setFromObject(vrm.scene).getSize(new T.Vector3()).y);
    const t = new T.Vector3(0, ht * 0.5, 0);
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (!Number.isFinite(dir.x) || dir.y > 0.6 || dir.y < -0.6) dir.set(0.15, 0.12, 1).normalize();
    persp.near = 0.02;
    persp.far = 100;
    persp.updateProjectionMatrix();
    flyTo(t, t.clone().addScaledVector(dir, (ht * 2.75 * Math.tan(T.MathUtils.degToRad(13))) / tv), ms);
  }

  function clearShown() {
    if (!shown) return;
    scene.remove(shown);
    shown = null;
  }

  function clearModel() {
    clearShown();
    mixer?.stopAllAction();
    mixer = null;
    if (vrm) {
      scene.remove(vrm.scene);
      VRMUtils.deepDispose(vrm.scene);
      vrm = null;
    }
  }

  function ndc(e: { clientX: number; clientY: number }) {
    const r = canvas.getBoundingClientRect();
    return new T.Vector2(((e.clientX - r.left - main.x) / main.w) * 2 - 1, -((e.clientY - r.top - main.y) / main.h) * 2 + 1);
  }

  resize();
  frame();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // The kit's Stage.snapshot: the object alone with the lights, through this renderer, then the view is put back.
  function snapshot(obj: T.Object3D, w = 200, h = 260) {
    const pr = gl.getPixelRatio();
    const tmp = new T.Scene();
    const lights = scene.children.filter((c) => (c as T.Light).isLight);
    const parent = obj.parent;
    const visible = obj.visible;
    tmp.add(...lights, obj);
    obj.visible = true;
    obj.updateMatrixWorld(true);
    const cam = new T.PerspectiveCamera(24, w / h, 0.01, 50);
    const box = new T.Box3().setFromObject(obj);
    const c = box.getCenter(new T.Vector3());
    const sz = box.getSize(new T.Vector3());
    const d = ((Math.max(sz.y, (sz.x * h) / w) * 0.62) / Math.tan(T.MathUtils.degToRad(12))) * 0.98;
    cam.position.set(c.x, c.y + d * 0.06, c.z + d);
    cam.lookAt(c);
    const cc = gl.getClearColor(new T.Color());
    const ca = gl.getClearAlpha();
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
    gl.setScissorTest(true);
    gl.setClearColor(0xffffff, 0);
    const bg = scene.background;
    gl.clear();
    gl.render(tmp, cam);
    const out = document.createElement("canvas");
    out.width = w * pr;
    out.height = h * pr;
    out.getContext("2d")!.drawImage(canvas, 0, canvas.height - h * pr, w * pr, h * pr, 0, 0, w * pr, h * pr);
    gl.setScissorTest(false);
    gl.setClearColor(cc, ca);
    scene.background = bg;
    scene.add(...lights);
    if (parent) parent.add(obj);
    else tmp.remove(obj);
    obj.visible = visible;
    return out.toDataURL("image/png");
  }

  return {
    canvas,
    scene,
    get camera() {
      return camera;
    },
    persp,
    ground: floor,
    snapshot,
    setTheme(d: boolean) {
      stage.setMode(d ? "dark" : "light");
      gl.setClearColor(d ? 0x0d0e10 : 0xeceef1);
      dark = d;
    },
    flyTo,
    toPersp,
    showGizmo(on: boolean) {
      gz.hidden = !on;
      gzAt = "";
    },
    controls,
    renderer: gl,
    get vrm() {
      return vrm;
    },
    async loadVrm(url: string) {
      clearModel();
      const gltf = await loader.loadAsync(url);
      const next = gltf.userData.vrm as VRM | undefined;
      if (!next) throw new Error(L("File không phải VRM.", "The file is not a VRM."));
      VRMUtils.rotateVRM0(next);
      // VRMA clips drive the eyes through this proxy; made once here instead of on every clip.
      if (next.lookAt) {
        const proxy = new VRMLookAtQuaternionProxy(next.lookAt);
        proxy.name = "VRMLookAtQuaternionProxy";
        next.scene.add(proxy);
      }
      vrm = next;
      scene.add(vrm.scene);
      if (vrm.lookAt) vrm.lookAt.target = camera;
      frameBox(new T.Box3().setFromObject(vrm.scene), "front");
      mixer = new T.AnimationMixer(vrm.scene);
    },
    async playVrma(url: string) {
      if (!vrm || !mixer) return;
      if (!anims.has(url)) anims.set(url, loader.loadAsync(url).then((g) => (g.userData.vrmAnimations as VRMAnimation[] | undefined)?.[0] ?? null));
      const owner = vrm;
      const anim = await anims.get(url);
      if (!anim) {
        anims.delete(url);
        throw new Error(L("File không phải VRMA.", "The file is not a VRMA."));
      }
      if (vrm !== owner || !mixer) return;
      mixer.stopAllAction();
      mixer.timeScale = 1;
      mixer.clipAction(createVRMAnimationClip(anim, vrm)).reset().play();
    },
    stopMotion() {
      mixer?.stopAllAction();
    },
    motionSpeed(k: number) {
      if (mixer) mixer.timeScale = k;
    },
    loadGltf(url: string) {
      return loader.loadAsync(url);
    },
    async checkVrma(file: Blob) {
      const url = URL.createObjectURL(file);
      try {
        const g = await loader.loadAsync(url);
        if (!(g.userData.vrmAnimations as VRMAnimation[] | undefined)?.[0]) throw new Error(L("File không có chuyển động VRM.", "The file has no VRM animation."));
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    focus,
    picture() {
      const bg = scene.background;
      scene.background = new T.Color(0xffffff);
      stage.root.visible = false;
      gl.setScissorTest(false);
      gl.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
      gl.render(scene, camera);
      stage.root.visible = true;
      scene.background = bg;
      return new Promise((done) => canvas.toBlob(done, "image/png"));
    },
    setExpression(name: string, value: number) {
      vrm?.expressionManager?.setValue(name, value);
    },
    expressions() {
      return vrm?.expressionManager ? Object.keys(vrm.expressionManager.expressionMap) : [];
    },
    showObject(obj: T.Object3D | null) {
      clearModel();
      if (!obj) return;
      shown = obj;
      scene.add(obj);
      frameBox(new T.Box3().setFromObject(obj), "front");
    },
    frameShown(side = "keep") {
      const o = shown ?? vrm?.scene;
      if (o) frameBox(new T.Box3().setFromObject(o), side);
    },
    pick(e: PointerEvent | MouseEvent, root: T.Object3D) {
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc(e), camera);
      return ray.intersectObject(root, true).filter((x) => (x.object as T.Mesh).isMesh && !x.object.userData.wire);
    },
    layout(fn) {
      layoutFn = fn;
      if (!fn) resize();
    },
    toScreen(v: T.Vector3) {
      const p = v.clone().project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + main.x + ((p.x + 1) / 2) * main.w, y: r.top + main.y + ((1 - p.y) / 2) * main.h };
    },
    worldPerPixel(at: T.Vector3) {
      if (camera === ortho) return (ortho.top - ortho.bottom) / ortho.zoom / Math.max(1, main.h);
      return (2 * camera.position.distanceTo(at) * Math.tan(T.MathUtils.degToRad(persp.fov / 2))) / Math.max(1, main.h);
    },
    ndc,
    onFrame(fn) {
      tick = fn;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      offLang();
      ro.disconnect();
      host.removeEventListener("pointerdown", guard, { capture: true });
      host.removeEventListener("wheel", guard, { capture: true });
      tick = null;
      layoutFn = null;
      clearModel();
      controls.dispose();
      stage.dispose();
      shadowTex.dispose();
      shadow.geometry.dispose();
      (shadow.material as T.Material).dispose();
      gz.remove();
      gl.dispose();
      gl.forceContextLoss();
      canvas.remove();
    },
  };
}
