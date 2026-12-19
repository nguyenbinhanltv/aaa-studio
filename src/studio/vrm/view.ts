// Second WebGL view for the VRM workshop: MToon avatar, orbit, optional VRMA.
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
  let mixer: T.AnimationMixer | null = null;
  let raf = 0;
  const clock = new T.Clock();

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = clock.getDelta();
    controls.update();
    mixer?.update(dt);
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

  function clearModel() {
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
    async loadVrm(url: string) {
      clearModel();
      const gltf = await loader.loadAsync(url);
      const next = gltf.userData.vrm as VRM | undefined;
      if (!next) throw new Error("File không phải VRM.");
      VRMUtils.rotateVRM0(next);
      vrm = next;
      scene.add(vrm.scene);
      const box = new T.Box3().setFromObject(vrm.scene);
      const size = box.getSize(new T.Vector3());
      const mid = box.getCenter(new T.Vector3());
      const fov = (camera.fov * Math.PI) / 180;
      const dist = (Math.max(size.y, size.x / Math.max(camera.aspect, 0.2)) * 1.2) / (2 * Math.tan(fov / 2));
      controls.target.copy(mid);
      camera.position.set(mid.x, mid.y, mid.z + Math.max(2.2, dist));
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
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      clearModel();
      controls.dispose();
      gl.dispose();
      canvas.remove();
    },
  };
}
