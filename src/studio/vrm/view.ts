// Second WebGL view for the VRM workshop: MToon avatar, orbit, optional VRMA; also any other model of the early
// steps (mesh candidates, the assembled parts) through showObject.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";

export interface VrmView {
  canvas: HTMLCanvasElement;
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

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = clock.getDelta();
    controls.update();
    mixer?.update(dt);
    tick?.(dt);
    vrm?.update(dt);
    gl.render(scene, camera);
  }

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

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

  resize();
  frame();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  return {
    canvas,
    scene,
    camera,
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
      const r = canvas.getBoundingClientRect();
      const ndc = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc, camera);
      return ray.intersectObject(root, true).filter((x) => (x.object as T.Mesh).isMesh && !x.object.userData.wire);
    },
    onFrame(fn) {
      tick = fn;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      tick = null;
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
