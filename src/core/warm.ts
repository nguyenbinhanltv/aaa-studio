// Studio v2 G7: the start-up warm-up, out of src/main.ts with every statement in the order it had. Under the loading
// screen it touches every clip, shows every effect pool once, runs the HUD's cutscene fade and the boss sequences'
// overlays, looks round the arena from eight places and waits for the GPU, so nothing a move or a sequence shows later
// is new to the mixer, the compositor or the GPU. settleFrames() and gpuFence() are its two waits, on their own for the
// loading of one item inside the page (plan G9c).
import type * as T from "three";
import type { actors, Pose } from "../actors";
import { lightRig } from "./lights";

const $ = (id: string) => document.getElementById(id)!;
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
  /** Rin's takes by name: each is played for one frame. */
  takes: Record<string, unknown>;
  /** The rig's frame (src/actors.ts), its own warm pass, the construct's dissolve, and Rin's sword hilt. */
  animate: Cast["animate"];
  warm(on: boolean): void;
  puppet: { dissolve: number; cracks: number; weight: number };
  hilt: T.Object3D;
  /** The construct's parry ring. */
  telegraph: T.Object3D;
  party: Warmed;
  kit: { warm(on: boolean, hilt: T.Object3D, tip: T.Vector3): void };
  tipNow: T.Vector3;
  fox: Warmed | null;
  vfx: Warmed;
  fx: Warmed & { update(dt: number, camera: T.Camera, cut: boolean): void };
  boss: Warmed & { reset(): void };
  environment(dt: number, ult: number, cameraDistance: number, phase?: number): void;
  /** The renderer's compile pass, and the audio bake begun as the page opened. */
  warmup(): Promise<unknown>;
  baking: Promise<unknown>;
  render(pulse: number, ult: number, flash?: number, kind?: number): void;
  /** The fight camera's frame. */
  view(dt: number, p: number, heroDt: number): void;
}) {
  const { studioPage, scene, camera, device, takes, animate, warm, puppet, hilt, telegraph, party, kit, tipNow, fox, vfx, fx, boss, environment, warmup, baking, render, view } = ctx;
  // Touch every clip once so the mixer has bound all tracks before play starts.
    Object.keys(takes).forEach((name,i)=>animate(.2,name as Pose,-2-i,.5,0,0,false));
  for (let i = 0; i < 24; i++)
    animate(0.02, "Idle_Graceful", -1, 0, 0, 0, false);
  telegraph.visible = true;
  // studio-10: the Studio's fixed lights (src/core/lights.ts: the backdrop's fill, the weapon stand's key) are in the scene
  // before the warm-up, at 0 until used: the light count is part of every lit program, so a light added later recompiles them.
  const studioLights = studioPage ? lightRig(scene) : null;
  party.warm(true)
  kit.warm(true, hilt, tipNow);
  warm(true);
  fox?.warm(true);
  vfx.warm(true);
  fx.warm(true);
  environment(0, 0, 4.25);
  fx.update(0.04, camera, true);
  await document.fonts.load("italic bold 28px Georgia", "1234567890");
  await Promise.all([warmup(), baking]);
  // Run the HUD's cutscene fade once under the (slightly see-through) loading
  // screen, so the compositor has drawn the HUD layer at partial opacity before play.
  $("hud").classList.add("cinematic");
  // The cutscene overlays (title card, victory card, skip hint) get the same
  // treatment, and the construct is drawn once half dissolved under the phase-two
  // sky, so nothing about the four sequences is new to the GPU when they play.
  boss.warm(true);
  $("bars").classList.add("skippable");
  $("bars").style.setProperty("--bars", "6vh");
  puppet.dissolve = 0.5;
  puppet.cracks = puppet.weight = 1;
  animate(0, "Idle_Graceful", -1, 0, 0, 0, false);
  environment(0, 0.3, 4.25, 0.6);
  render(0, 0.3);
  await settleFrames(3);
  $("hud").classList.replace("cinematic", "reveal");
  await settleFrames(3);
  $("hud").classList.remove("reveal");
  boss.warm(false);
  $("bars").classList.remove("skippable");
  $("bars").style.setProperty("--bars", "0vh");
  boss.reset();
  environment(0, 0, 4.25, 0);
  fx.update(0.04, camera, true);
  // Look around once from the middle and from a crane height, so every mesh and
  // texture in the arena is on the GPU before play: cutscene cameras show parts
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
  view(0, 0, 0);
  render(1, 1, 1, 1);
  render(1, 1, 1);
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  telegraph.visible = false;
  party.warm(false)
  kit.warm(false, hilt, tipNow);
  warm(false);
  fox?.warm(false);
  vfx.warm(false);
  fx.warm(false);
  render(0, 0);
  // compileAsync waits for programs, but the eight landscape renders above
  // may still be queued. Wait without blocking the browser or the game clock.
  await gpuFence(device);
  return studioLights;
}

/** Studio v2 G9c: the warm gate of an item loaded inside the page (src/core/items.ts ItemSlot). Its programs are built
 *  with compileAsync into the target the game draws to (on the canvas three would build the tone-mapped variant play
 *  never uses), every texture its materials hold is uploaded, then one real frame is drawn with it shown (the shadow
 *  pass builds a skinned mesh's depth variant only there; the Studio's cover hides that frame), and the GPU is waited
 *  for. `progress` gets the share done, 0 to 1. */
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
  },
) {
  const { device, scene, camera } = ctx;
  const was = device.getRenderTarget();
  device.setRenderTarget(ctx.target());
  const jobs = roots.map((o) => device.compileAsync(o, camera, scene));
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
    ctx.render();
  } finally {
    ctx.show(false);
  }
  await settleFrames(1);
  await gpuFence(device);
  ctx.progress?.(1);
}
