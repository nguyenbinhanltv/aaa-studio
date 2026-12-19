// Second WebGL view for the VRM workshop: MToon avatar, orbit, optional VRMA; also any other model of the early
// steps (mesh candidates, the assembled parts) through showObject.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, createVRMAnimationClip, type VRMAnimation } from "@pixiv/three-vrm-animation";

export interface VrmView {
  canvas: HTMLCanvasElement;
  loadVrm(url: string): Promise<void>;
  playVrma(url: string): Promise<void>;
  stopMotion(): void;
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
  let raf = 0;
  const clock = new T.Clock();

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = clock.getDelta();
    controls.update();
    mixer?.update(dt);
    vrm?.update(dt);
    tick?.(dt);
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
    async loadVrm(url: string) {
      clearModel();
      const gltf = await loader.loadAsync(url);
      const next = gltf.userData.vrm as VRM | undefined;
      if (!next) throw new Error("File không phải VRM.");
      VRMUtils.rotateVRM0(next);
      vrm = next;
      scene.add(vrm.scene);
      frameBox(new T.Box3().setFromObject(vrm.scene), "front");
      mixer = new T.AnimationMixer(vrm.scene);
    },
    async playVrma(url: string) {
      if (!vrm || !mixer) return;
      const gltf = await loader.loadAsync(url);
      const anim = (gltf.userData.vrmAnimations as VRMAnimation[] | undefined)?.[0];
      if (!anim) throw new Error("File không phải VRMA.");
      mixer.stopAllAction();
      mixer.clipAction(createVRMAnimationClip(anim, vrm)).play();
    },
    stopMotion() {
      mixer?.stopAllAction();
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
