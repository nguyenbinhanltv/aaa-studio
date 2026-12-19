// A room's own WebGL renderer (STUDIO_PLAN_V2.md section 8, loop V2): a second canvas, .vx-view, over the stage
// area, with the room's lights and post chain, so the Studio scene gains no light and compiles no shader for it.
// Drawn on demand (a new frame, a resize), never while hidden; leaving the room loses the context on purpose.
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";

/** How a room is drawn: by itself (its own passes), or as a scene through the viewport's composer. */
export interface RoomLook {
  draw?(gl: T.WebGLRenderer, camera: T.PerspectiveCamera): void;
  scene?: T.Scene;
  /** The room's own pass, between the scene and the bloom. */
  pass?: Pass;
  /** The room's own pass after the bloom (a colour grade), before the output pass. */
  grade?: Pass;
  /** The renderer's tone mapping, which the output pass applies; none unless the room asks. */
  toneMapping?: T.ToneMapping;
  /** `on: false` skips the bloom for a frame (a room's glow layer); the room may change it between frames. */
  bloom?: { strength: number; radius: number; threshold: number; on?: boolean };
  /** The drawing buffer changed size (device pixels) and the camera's aspect with it. */
  resize?(width: number, height: number): void;
}
export interface RoomView {
  readonly canvas: HTMLCanvasElement;
  readonly gl: T.WebGLRenderer;
  readonly camera: T.PerspectiveCamera;
  /** An empty scene drawn after each frame: src/studio/perf.ts watches it for the room's numbers. */
  readonly meter: T.Scene;
  set(look: RoomLook): void;
  /** Draw now, if the viewport shows. */
  draw(): void;
  /** Returns what the renderer still held once the viewport's own passes were gone: 0 and 0 when the room cleaned up. */
  dispose(): { geometries: number; textures: number };
}

export function roomViewport(cell: HTMLElement): RoomView {
  const canvas = document.createElement("canvas");
  canvas.className = "vx-view";
  cell.append(canvas);
  // Headless Chrome on a busy machine can refuse a second GPU context: say so instead of drawing nothing.
  if (!canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true })) {
    canvas.remove();
    throw Error("Không mở được ngữ cảnh WebGL thứ hai cho phòng thử (trình duyệt từ chối)");
  }
  // The drawing buffer is kept, so notes and the replay check can read the picture at any moment.
  const gl = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  gl.info.autoReset = false;
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 40);
  const meter = new T.Scene();
  let look: RoomLook = {},
    composer: EffectComposer | null = null,
    glow: UnrealBloomPass | null = null,
    output: OutputPass | null = null,
    ratio = 0,
    width = 0,
    height = 0;

  /** The composer and the two passes the viewport itself adds; a room's own passes are the room's to dispose. */
  function unchain() {
    composer?.dispose();
    glow?.dispose();
    output?.dispose();
    composer = glow = output = null;
    ratio = 0;
  }
  function chain() {
    unchain();
    if (look.draw || !look.scene) return;
    composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(look.scene, camera));
    if (look.pass) composer.addPass(look.pass);
    if (look.bloom) composer.addPass((glow = new UnrealBloomPass(new T.Vector2(width || 1, height || 1), look.bloom.strength, look.bloom.radius, look.bloom.threshold)));
    if (look.grade) composer.addPass(look.grade);
    composer.addPass((output = new OutputPass()));
  }
  function fit() {
    const w = cell.clientWidth,
      h = cell.clientHeight;
    if (!w || !h) return false;
    if (w === width && h === height) return true;
    width = w;
    height = h;
    const r = Math.min(devicePixelRatio, 1.5);
    gl.setPixelRatio(r);
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // The composer keeps the pixel ratio it was made with: give it the renderer's, or a dense screen draws at 1x.
    if (composer && r !== ratio) composer.setPixelRatio((ratio = r));
    composer?.setSize(w, h);
    look.resize?.(canvas.width, canvas.height);
    return true;
  }
  function draw() {
    if (!cell.checkVisibility() || !fit()) return;
    gl.info.reset();
    if (glow) glow.enabled = look.bloom?.on !== false;
    if (look.draw) look.draw(gl, camera);
    else composer?.render();
    // Nothing to draw: it only hands the frame to the meter (its onAfterRender).
    const clear = gl.autoClear;
    gl.autoClear = false;
    gl.render(meter, camera);
    gl.autoClear = clear;
  }
  const watch = new ResizeObserver(() => {
    if (fit()) draw();
  });
  watch.observe(cell);
  return {
    canvas,
    gl,
    camera,
    meter,
    set(next) {
      look = next;
      gl.toneMapping = look.toneMapping ?? T.NoToneMapping;
      width = height = 0;
      chain();
      fit();
    },
    draw,
    dispose() {
      watch.disconnect();
      unchain();
      const left = { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
      gl.dispose();
      gl.forceContextLoss();
      canvas.remove();
      return left;
    },
  };
}
