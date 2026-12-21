// Studio v2 G7: the start-up warm-up, out of src/main.ts with every statement in the order it had. Under the loading
// screen it touches every clip, shows every effect pool once, looks round the arena from eight places and waits for the
// GPU, so nothing a move shows later is new to the mixer, the compositor or the GPU. settleFrames() and gpuFence() are its two waits, on their own for the
// loading of one item inside the page (plan G9c).
import type * as T from "three";
import type { actors } from "../../content/practice/actors";
import { lightRig } from "../../../../packages/core/lights";

const { sin, cos, PI } = Math;
type Cast = Awaited<ReturnType<typeof actors>>;
/** A rig or an effect pool that shows everything it owns (on), then hides it again (off). */
type Warmed = { warm(on: boolean): void };

/** `n` frames of the browser's clock. */
export const settleFrames = async (n: number) => {
  for (let i = 0; i < n; i++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
};

/** Wait until the GPU has run every command sent so far, without blocking the browser or the game clock. */
export async function gpuFence(device: T.WebGLRenderer) {
  const gl=device.getContext() as WebGL2RenderingContext;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence){
    gl.flush();
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED) await settleFrames(1);
    gl.deleteSync(fence);
  }
}

/** Returns the Studio's fixed lights, which it puts in the scene before anything compiles (null on ?qa: no Studio). */
export async function warmUp(ctx: {
  studioPage: boolean;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  device: T.WebGLRenderer;
  /** The cast's frame (projects/studio-demo/content/practice/actors.ts), its own warm pass, and the trail's fixed hilt. */
  animate: Cast["animate"];
  warm(on: boolean): void;
  hilt: T.Object3D;
  /** The fight (its parry ring), when the page built it at start-up (Studio v3 B2); else its slot's warm gate shows it. */
  fight: Warmed | null;
  party: Warmed;
  kit: { warm(on: boolean, hilt: T.Object3D, tip: T.Vector3): void };
  tipNow: T.Vector3;
  vfx: Warmed;
  fx: Warmed & { update(dt: number, camera: T.Camera, cut: boolean): void };
  environment(dt: number, ult: number, cameraDistance: number, phase?: number): void;
  /** The renderer's compile pass, and the audio bake begun as the page opened. */
  warmup(): Promise<unknown>;
  baking: Promise<unknown>;
  render(pulse: number, ult: number, flash?: number, kind?: number): void;
  /** The fight camera's frame. */
  view(dt: number): void;
}) {
  const { studioPage, scene, camera, device, animate, warm, hilt, fight, party, kit, tipNow, vfx, fx, environment, warmup, baking, render, view } = ctx;
  for (let i = 0; i < 24; i++) animate(0.02, 0, false);
  fight?.warm(true);
  // studio-10: the Studio's fixed lights (packages/core/lights.ts: the backdrop's fill, the weapon stand's key) are in the scene
  // before the warm-up, at 0 until used: the light count is part of every lit program, so a light added later recompiles them.
  const studioLights = studioPage ? lightRig(scene) : null;
  party.warm(true)
  kit.warm(true, hilt, tipNow);
  warm(true);
  vfx.warm(true);
  fx.warm(true);
  environment(0, 0, 4.25);
  fx.update(0.04, camera, true);
  await document.fonts.load("italic bold 28px Georgia", "1234567890");
  await Promise.all([warmup(), baking]);
  // Look around once from the middle and from a crane height, so every mesh and
  // texture in the arena is on the GPU before play: the Studio's cameras show parts
  // of it the gameplay camera never faced during loading.
  camera.fov = 80;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 8; i++) {
    const high = i > 5,
      turn = (i * PI) / 3;
    camera.position.set(
      high ? (i - 6.5) * 16 : 0,
      high ? 9 : 2.2,
      high ? 11 : 0,
    );
    camera.lookAt(high ? 0 : sin(turn) * 9, 1.5, high ? 0 : cos(turn) * 9);
    camera.updateMatrixWorld();
    render(0, 0);
  }
  view(0);
  render(1, 1, 1, 1);
  render(1, 1, 1);
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  fight?.warm(false);
  party.warm(false)
  kit.warm(false, hilt, tipNow);
  warm(false);
  vfx.warm(false);
  fx.warm(false);
  render(0, 0);
  // compileAsync waits for programs, but the eight landscape renders above
  // may still be queued. Wait without blocking the browser or the game clock.
  await gpuFence(device);
  return studioLights;
}

/** Studio v2 G9c: the warm gate of an item loaded inside the page (projects/studio-demo/content/items.ts ItemSlot). Its programs are built
 *  with compileAsync into the target the game draws to (on the canvas three would build the tone-mapped variant play
 *  never uses), every texture its materials hold is uploaded, then one real frame is drawn with it shown (the shadow
 *  pass builds a skinned mesh's depth variant only there; the Studio's cover hides that frame), and the GPU is waited
 *  for. `progress` gets the share done, 0 to 1. The count of each light type is part of every lit program (and of the
 *  shadow pass's depth variants): `without` names lights shown now that the item may also be shown without (the item on
 *  stage brought them, hanging from it, and takes them when the next one comes: HIYUKI's katana light), so the compile
 *  and the real frame run once as the stage is and once with what each hangs from hidden, as without that item. */
export async function warmObject(
  roots: T.Object3D[],
  ctx: {
    device: T.WebGLRenderer;
    scene: T.Scene;
    camera: T.Camera;
    /** The render target the game's scene pass draws into. */
    target(): T.WebGLRenderTarget | null;
    /** Show (true) or hide (false) everything the item owns, wherever it stands, for the real frame. */
    show(on: boolean): void;
    /** Draw one frame of the game as play does. */
    render(): void;
    progress?(share: number): void;
    without?: T.Light[];
  },
) {
  const { device, scene, camera } = ctx;
  const off = [...new Set((ctx.without ?? []).map((l) => (l.parent && l.parent !== scene ? l.parent : l)))].filter((o) => o.visible);
  /** `fn` once as the stage is, and once with `off` hidden; each run is synchronous. */
  const each = <R>(fn: () => R): R[] => {
    const out = [fn()];
    if (off.length) {
      for (const o of off) o.visible = false;
      try {
        out.push(fn());
      } finally {
        for (const o of off) o.visible = true;
      }
    }
    return out;
  };
  const was = device.getRenderTarget();
  device.setRenderTarget(ctx.target());
  // compileAsync builds the programs at once; only the wait for them is async.
  const jobs = each(() => roots.map((o) => device.compileAsync(o, camera, scene))).flat();
  device.setRenderTarget(was);
  await Promise.all(jobs);
  ctx.progress?.(0.6);
  const textures = new Set<T.Texture>();
  const take = (v: unknown) => {
    if ((v as T.Texture | null)?.isTexture) textures.add(v as T.Texture);
  };
  for (const root of roots)
    root.traverse((o) => {
      for (const m of [(o as T.Mesh).material ?? []].flat()) {
        for (const v of Object.values(m)) take(v);
        const u = (m as T.ShaderMaterial).uniforms;
        if (u) for (const k in u) take(u[k]?.value);
      }
    });
  for (const t of textures) device.initTexture(t);
  ctx.progress?.(0.8);
  ctx.show(true);
  try {
    each(() => ctx.render());
  } finally {
    ctx.show(false);
  }
  await settleFrames(1);
  await gpuFence(device);
  ctx.progress?.(1);
}
