import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { sceneLens } from "../core/sceneLens";
import { drawnSize, fixedFrame } from "../core/view-size";
import { pictureRests, pictureScale, pictureSharp, withPicture } from "./covered";
export const DISTORTION_LAYER = 7;

/** What a frame asks of the screen pass (render()'s arguments): a project's pass reads what it uses. */
export interface ScreenFrame {
  pulse: number;
  ult: number;
  flash: number;
  kind: number;
  stage?: { dim: number; flash: [number, number, number]; invert: number; blur: number; at: [number, number] };
}
/** A project's own screen pass after bloom: its grade, flashes and screen effects. Its shader gets the picture
 *  (tDiffuse), the refraction field (field, refractOn), the aspect and two shockwaves (wave, xy centre, z radius,
 *  w strength) from the renderer, beside its own uniforms; frame() sets those each frame. */
export interface ScreenPass {
  uniforms: Record<string, T.IUniform>;
  fragmentShader: string;
  frame?(uniforms: Record<string, T.IUniform>, f: ScreenFrame): void;
}
/** The renderer's own pass: the waves and the refraction field, nothing else (no grade, no flash). */
const NEUTRAL = `uniform sampler2D tDiffuse,field;uniform float refractOn,aspect;uniform vec4 wave[2];varying vec2 v;
 void main(){vec2 uv=v;
 for(int i=0;i<2;i++){vec4 w=wave[i];if(w.w>.001){vec2 d=uv-w.xy;d.x*=aspect;float l=length(d);
  uv-=d/max(l,1e-4)*exp(-pow((l-w.z)*9.,2.))*w.w*.035*vec2(1./aspect,1.);}}
 if(refractOn>.5)uv=clamp(uv+clamp(texture2D(field,v).xy,vec2(-.035),vec2(.035))*vec2(1./aspect,1.),.001,.999);
 gl_FragColor=vec4(texture2D(tDiffuse,uv).rgb,1.);}`;

/** The shared renderer: on `canvas` (the page's first canvas when left out), a composer with bloom, the screen pass
 *  (`screen`, the project's, else the neutral one), SMAA and output. The project's controls of it are `look`. */
export function renderer(o: { canvas?: HTMLCanvasElement; screen?: ScreenPass } = {}) {
  const { screen } = o;
  const canvas = o.canvas ?? document.querySelector("canvas")!;
  const r = new T.WebGLRenderer({
    canvas,
    antialias: false, // cleanup-r1: no MSAA; the composer's targets + SMAA do the anti-aliasing
    powerPreference: "high-performance",
  });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1;
  const camera = new T.PerspectiveCamera(50, 1, 0.06, 200),
    scene = new T.Scene();
  // cleanup-r4: hidden direct children (ghost and afterimage pools, off-stage boss sets) skip the
  // per-frame matrix pass; they are updated on the frame they are shown, and with force as before.
  // three's own pass forces every child each frame (updateMatrix marks the scene dirty); this one
  // does the same for shown children and reaches hidden ones only when the caller passes force.
  scene.updateMatrixWorld = function (force?: boolean) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
    for (const child of this.children) if (force || child.visible) child.updateMatrixWorld(true);
  };
  // A signed, half-resolution vector field. The composer's HDR read buffer
  // supplies scene colour, so there is no second arena render.
  const distortion = new T.Scene();
  const field = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const savedClear = new T.Color();
  const composer = new EffectComposer(r);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new T.Vector2(640, 360), 0.255, 0.24, 1.77);
  composer.addPass(bloom);
  let lens: ShaderPass | undefined;
  const post = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      field: { value: null },
      refractOn: { value: 0 },
      aspect: { value: 1 },
      // None: a Vector4 of its own accord has the strength 1, which bent the lower left corner of every picture.
      wave: { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] },
      ...screen?.uniforms,
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: screen?.fragmentShader ?? NEUTRAL,
  });
  post.uniforms.field.value = field.texture;
  composer.addPass(post);
  composer.addPass(new SMAAPass());
  composer.addPass(new OutputPass());
  let scale = 1;
  // Studio v2 L9: the size comes from the size provider (packages/core/view-size.ts: the Studio's viewport cell, else the
  // window). render() applies it before it draws, so the canvas is resized at most once a frame and never while
  // nothing changes; a quality step only marks it. One setDrawingBufferSize sets the pixel ratio and the size together.
  // The 2.1 MP ceiling counts the picture's own pixels. While the Studio's fixed steps run, the fixed 16:9 frame is
  // drawn at its own size, one device px to a px, whatever the cell and the quality step.
  let width = 0,
    height = 0,
    framed = false,
    drawnAt = 1,
    stale = true;
  function resize() {
    const { width: w, height: h } = drawnSize(),
      f = !!fixedFrame(),
      s = f ? 1 : pictureScale(scale);
    if (!stale && w === width && h === height && f === framed && s === drawnAt) return;
    stale = false;
    width = w;
    height = h;
    framed = f;
    drawnAt = s;
    const ratio = f ? 1 : Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))) * s;
    r.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.uniforms.aspect.value = camera.aspect;
    field.setSize(Math.ceil(w * ratio * 0.5), Math.ceil(h * ratio * 0.5));
    composer.setSize(w * ratio, h * ratio);
    bloom.setSize(w * ratio * 0.55, h * ratio * 0.55);
  }
  resize();
  // The resolution preset (0 follows the frame rate, 1 full, 2 at 75%) and the bloom pass: the project's buttons and
  // the Studio's controls set them through `look` (the renderer has no buttons of its own).
  let preset = 0;
  const look = {
    preset(next?: 0 | 1 | 2) {
      if (next !== undefined && next !== preset) {
        preset = next;
        scale = preset === 2 ? 0.75 : 1;
        stale = true;
      }
      return preset;
    },
    bloom(on?: boolean) {
      if (on !== undefined) bloom.enabled = on;
      return bloom.enabled;
    },
  };
  function quality(fps: number) {
    // The fixed frame has a size of its own: how fast it is drawn says nothing about the canvas's.
    // So does a picture that is not drawn, and one that is drawn sharp to be kept.
    if(preset||fixedFrame()||pictureRests()||pictureSharp())return;
    const next =
      fps < 49
        ? Math.max(0.64, scale - 0.12)
        : fps > 58
          ? Math.min(1, scale + 0.06)
          : scale;
    if (next !== scale) {
      scale = next;
      stale = true;
    }
  }
  // What pulse, ult, flash, kind and stage mean is the screen pass's (the project's); the neutral pass ignores them.
  const asked: ScreenFrame = { pulse: 0, ult: 0, flash: 0, kind: 0 };
  function render(pulse: number, ult: number, flash = 0, kind = 0, exposure = 1, stage?: ScreenFrame["stage"]) {
    // Something lies over all of it (./covered.ts): no drawing. Where things stand is still worked out, as a drawing would:
    // the camera and the tools read it.
    if (pictureRests()) {
      scene.updateMatrixWorld();
      return camera.updateMatrixWorld();
    }
    resize();
    r.toneMappingExposure = exposure;
    if (screen?.frame) {
      asked.pulse = pulse;
      asked.ult = ult;
      asked.flash = flash;
      asked.kind = kind;
      asked.stage = stage;
      screen.frame(post.uniforms, asked);
    }
    const active = distortion.children.some((child) => child.visible);
    post.uniforms.refractOn.value = active ? 1 : 0;
    if (active) {
      const mask = camera.layers.mask,
        alpha = r.getClearAlpha(),
        old = r.getRenderTarget();
      r.getClearColor(savedClear);
      camera.layers.set(DISTORTION_LAYER);
      r.setClearColor(0, 0);
      r.setRenderTarget(field);
      r.render(distortion, camera);
      r.setClearColor(savedClear, alpha);
      r.setRenderTarget(old);
      camera.layers.mask = mask;
    }
    const nextLens = sceneLens.get(scene);
    if (lens !== nextLens) {
      if (lens) composer.removePass(lens);
      lens = nextLens;
      if (lens) composer.insertPass(lens, composer.passes.indexOf(bloom) + 1);
    }
    composer.render();
  }
  async function warmup() {
    // cleanup-r2: compile hidden objects too (VFX pools, trails, speed lines, other characters' effects), so
    // nothing compiles on its first use mid-fight. Lights keep their state: the light count is part of
    // every lit program, and a light shown here would compile programs the game never uses.
    const seen = new Set<T.Object3D>(), flipped: [T.Object3D, boolean][] = [];
    scene.traverseVisible((o) => seen.add(o));
    scene.traverse((o) => {
      if (seen.has(o)) return;
      const want = !(o as T.Light).isLight;
      if (o.visible !== want) flipped.push([o, o.visible]), (o.visible = want);
    });
    // Compile into the composer's target, as the game draws: on the canvas three would build the
    // tone-mapped sRGB variant of every program, which play never uses.
    const target = r.getRenderTarget();
    r.setRenderTarget(composer.readBuffer);
    await r.compileAsync(scene, camera);
    r.setRenderTarget(target);
    for (const [o, v] of flipped) o.visible = v;
    camera.layers.enable(DISTORTION_LAYER);
    await r.compileAsync(distortion, camera);
    camera.layers.disable(DISTORTION_LAYER);
    await withPicture(() => {
      render(1, 0.4);
      render(0, 0);
      return new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    });
  }
  const waves = post.uniforms.wave.value as T.Vector4[];
  return {
    distortion,
    render,
    canvas,
    camera,
    scene,
    quality,
    look,
    warmup,
    waves,
    device: r,
    /** Studio v2 G9c: the target the scene pass draws into, for compiling an item loaded in the page (Studio Demo's studio/arena/warm.ts). */
    target: () => composer.readBuffer,
  };
}
