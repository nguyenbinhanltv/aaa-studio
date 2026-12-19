// Second WebGL view for the VRM workshop: MToon avatar, orbit, optional VRMA; also any other model of the early
// steps (mesh candidates, the assembled parts) through showObject.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";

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
  /** Camera on the whole figure or on the face. */
  focus(mode: "home" | "face"): void;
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
  readonly camera: T.PerspectiveCamera;
  /** The floor under the figure (hidden on the home stand). */
  readonly ground: T.Object3D;
  /** Light or dark stage, as the kit's theme. */
  setTheme(dark: boolean): void;
  /** A small PNG (data URL) of one object, from the front, on a clear background: the kit's card snapshot. */
  snapshot(obj: T.Object3D, w?: number, h?: number): string;
  resize(): void;
  dispose(): void;
}

export function vrmView(host: HTMLElement): VrmView {
  const canvas = document.createElement("canvas");
  canvas.className = "st-vrm-canvas";
  host.append(canvas);
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x1a1b1e);
  const camera = new T.PerspectiveCamera(30, 1, 0.05, 40);
  camera.position.set(0, 1.2, 2.6);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.9, 0);
  controls.enableDamping = true;
  scene.add(new T.HemisphereLight(0xffffff, 0x444444, 1.1));
  const key = new T.DirectionalLight(0xffffff, 1.4);
  key.position.set(1.2, 2.2, 1.6);
  scene.add(key);
  const floor = new T.Mesh(new T.CircleGeometry(1.6, 48), new T.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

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
    if (Math.abs(camera.aspect - a) > 1e-4) {
      camera.aspect = a;
      camera.updateProjectionMatrix();
    }
    controls.update();
    mixer?.update(dt);
    tick?.(dt);
    vrm?.update(dt);
    if (!lay) {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, W, H);
      gl.render(scene, camera);
      return;
    }
    gl.setScissorTest(false);
    gl.setViewport(0, 0, W, H);
    gl.clear();
    draw(main, camera, H);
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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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

  function frameBox(box: T.Box3, side: "front" | "side" | "keep") {
    if (box.isEmpty()) return;
    const size = box.getSize(new T.Vector3());
    const mid = box.getCenter(new T.Vector3());
    const fov = (camera.fov * Math.PI) / 180;
    const dist = (Math.max(size.y, Math.max(size.x, size.z) / Math.max(camera.aspect, 0.2)) * 1.2) / (2 * Math.tan(fov / 2));
    const dir = side === "front" ? new T.Vector3(0, 0, 1) : side === "side" ? new T.Vector3(-1, 0, 0) : camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(mid);
    camera.position.copy(mid).addScaledVector(dir, Math.max(0.6, dist));
    camera.near = Math.max(0.005, dist / 200);
    camera.far = dist * 40;
    camera.updateProjectionMatrix();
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
    camera,
    ground: floor,
    snapshot,
    setTheme(dark: boolean) {
      scene.background = new T.Color(dark ? 0x222427 : 0xe5e7ea);
      gl.setClearColor(dark ? 0x0d0e10 : 0xeceef1);
      (floor.material as T.MeshStandardMaterial).color.set(dark ? 0x2a2c31 : 0xd5d8dc);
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
      if (!next) throw new Error("File không phải VRM.");
      VRMUtils.rotateVRM0(next);
      // VRMA clips drive the eyes through this proxy; made once here instead of on every clip.
      if (next.lookAt) {
        const proxy = new VRMLookAtQuaternionProxy(next.lookAt);
        proxy.name = "VRMLookAtQuaternionProxy";
        next.scene.add(proxy);
      }
      vrm = next;
      scene.add(vrm.scene);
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
        throw new Error("File không phải VRMA.");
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
        if (!(g.userData.vrmAnimations as VRMAnimation[] | undefined)?.[0]) throw new Error("File không có chuyển động VRM.");
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    focus(mode: "home" | "face") {
      if (!vrm) return;
      if (mode === "home") return frameBox(new T.Box3().setFromObject(vrm.scene), "front");
      const h = vrm.humanoid;
      const l = h.getRawBoneNode("leftEye");
      const r = h.getRawBoneNode("rightEye");
      const c = l && r ? l.getWorldPosition(new T.Vector3()).add(r.getWorldPosition(new T.Vector3())).multiplyScalar(0.5) : (h.getRawBoneNode("head")?.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.07, 0.02)) ?? new T.Vector3(0, 1.4, 0));
      const tv = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      controls.target.copy(c);
      camera.position.copy(c).addScaledVector(new T.Vector3(0.08, 0.03, 1).normalize(), 0.2 / tv);
      camera.near = 0.01;
      camera.far = 40;
      camera.updateProjectionMatrix();
    },
    picture() {
      const bg = scene.background;
      scene.background = new T.Color(0xffffff);
      gl.setScissorTest(false);
      gl.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
      gl.render(scene, camera);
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
      return (2 * camera.position.distanceTo(at) * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / Math.max(1, main.h);
    },
    ndc,
    onFrame(fn) {
      tick = fn;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener("pointerdown", guard, { capture: true });
      host.removeEventListener("wheel", guard, { capture: true });
      tick = null;
      layoutFn = null;
      clearModel();
      controls.dispose();
      floor.geometry.dispose();
      (floor.material as T.Material).dispose();
      gl.dispose();
      gl.forceContextLoss();
      canvas.remove();
    },
  };
}
