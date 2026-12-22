// Studio v3 N3: the shared stage in a renderer of its own: every VFX room (apps/studio/vfx/labhost.ts: the library's
// reference room since N3, the N2 rooms since the audit). The main view draws the stage through its
// post chain (packages/renderer/render.ts: the grade and the vignette of its post pass, then ACES in the output pass), which such a
// renderer does not have: the same cyclorama and floor would read some 20 levels lighter at the corners there. These
// two meshes carry that chain themselves, and only for the stage: the cyclorama as a full-frame quad and the floor disc
// with its grid in one draw. What stands on the stage keeps its own renderer's look. tests/studio-stagekit.mjs (the
// library and the rooms) compares their corners with the main scene's.
//
// Keep LOOK in step with packages/renderer/render.ts's post pass at rest (no flash, pulse, ultimate or stage screen) and its
// exposure of 1: the test above fails when they part.
import * as T from "three";
import { backdrop } from "./backdrop";
import { BLEND, GRID_LINES, R } from "./floor";
import { BACKDROP, FLOOR, GRID, type StageMode } from "./palette";

/** The main view's grade and vignette, then three.js's ACES Filmic at exposure 1, on a linear colour at a point of the
 *  frame (uv 0..1). uTone is 0 when the renderer tone maps by itself (it then applies its own ACES). */
const LOOK = /* glsl */ `
uniform float uTone;
vec3 stageFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
vec3 stageAces(vec3 c) {
  const mat3 into = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 back = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(back * stageFit(into * (c / 0.6)), 0.0, 1.0);
}
vec3 stageLook(vec3 c, vec2 uv) {
  vec2 p = uv - 0.5;
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(0.85, 0.945, 1.11), vec3(1.075, 1.02, 0.935), smoothstep(0.07, 0.93, y));
  c = max(vec3(0.0), c - 0.004) * (1.0 - dot(p, p) * 0.79);
  return uTone > 0.5 ? stageAces(c) : c;
}`;
/** After the colour: the renderer's own tone mapping (when it has one, on the canvas) and the output encoding. */
const OUT = "#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";

const SWEEP_VERTEX = "varying vec2 vUv;\nvoid main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}";
const SWEEP_FRAGMENT = `${LOOK}
uniform sampler2D map;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(stageLook(texture2D(map, vUv).rgb, vUv), 1.0);
${OUT}`;

const FLOOR_VERTEX = /* glsl */ `
varying vec2 vXZ;
varying vec3 vClip;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
  vClip = gl_Position.xyw;
}`;
// The floor and its grid as the main view blends them (./floor.ts: the grid's lines over the floor, in linear light).
const FLOOR_FRAGMENT = `${LOOK}
${GRID_LINES}
${BLEND}
uniform vec3 uFloor;
uniform sampler2D uSweep;
uniform float uBlend;
uniform vec3 uLine;
uniform float uMinor;
uniform float uMajor;
uniform float uRadius;
uniform vec2 uCentre;
varying vec2 vXZ;
varying vec3 vClip;
void main() {
  float r = length(vXZ - uCentre);
  float fade = 1.0 - smoothstep(uRadius * 0.55, uRadius, r);
  float a = max(lines(vXZ, 0.5, 1.0) * uMinor, lines(vXZ, 1.0, 1.6) * uMajor) * fade;
  vec2 uv = vClip.xy / vClip.z * 0.5 + 0.5;
  vec3 ground = mix(uFloor, texture2D(uSweep, uv).rgb, uBlend * blendAt(r));
  gl_FragColor = vec4(stageLook(mix(ground, uLine, a), uv), 1.0);
${OUT}`;

/** LOOK's stageLook() in JS, at the middle of the frame (no vignette) with ACES: the colour the cyclorama shows there.
 *  For a scene that can take no quad of its own (a shader sample whose passes draw its whole scene again with their own
 *  materials, Studio v3 N2): its plain background, as a linear colour (a cleared colour is neither graded nor tone mapped). */
export function lookColour(m: StageMode): T.Color {
  const c = new T.Color(BACKDROP[m].mid);
  const v = [c.r, c.g, c.b];
  const y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  const t = Math.min(1, Math.max(0, (y - 0.07) / 0.86)),
    s = t * t * (3 - 2 * t);
  const lo = [0.85, 0.945, 1.11],
    hi = [1.075, 1.02, 0.935];
  const g = v.map((x, i) => Math.max(0, x * (lo[i] + (hi[i] - lo[i]) * s) - 0.004) / 0.6);
  // The GLSL matrices are column-major: into[col][row].
  const into = [[0.59719, 0.076, 0.0284], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]];
  const back = [[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]];
  const mul = (m3: number[][], x: number[]) => [0, 1, 2].map((r) => m3[0][r] * x[0] + m3[1][r] * x[1] + m3[2][r] * x[2]);
  const fit = mul(into, g).map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081));
  const out = mul(back, fit).map((x) => Math.min(1, Math.max(0, x)));
  return new T.Color().setRGB(out[0], out[1], out[2], T.LinearSRGBColorSpace);
}

export interface OwnStage {
  /** The cyclorama and the floor (the scene's child "stage:own"). */
  readonly root: T.Group;
  readonly mode: StageMode;
  setMode(m: StageMode): void;
  /** Stand the floor at this height (m); 0 by default. */
  ground(y: number): void;
  /** Show or hide the floor and its grid; the cyclorama stays. */
  floor(on: boolean): void;
  /** Whether the floor hides what lies under the ground (it writes depth; on by default). Off, it is only drawn under
   *  everything, as a grid of lines would be: what an effect puts below the ground shows through it. */
  solid(on: boolean): void;
  /** Take it out of the scene and free its geometries, materials and textures. */
  dispose(): void;
}

/** The shared stage in `scene`, for a renderer without the main view's post chain (see the top of this file).
 *  Both meshes are opaque and drawn first of all (renderOrder), the cyclorama without depth at the far plane, then the
 *  floor: whatever the scene draws comes after and over them. Drawn later, as the transparent pass's first parts, they
 *  covered an effect's ground decals that blend in the opaque pass without writing depth (00GameDevs' fire-explosion,
 *  energy-burst, shockwave, audit row 11). A screen effect that masks the scene's opaque meshes by their materials
 *  (00GameDevs' impact-frame, setSubjects()) refuses a custom shader: its room hides `root` while that pass runs
 *  (apps/studio/vfx/adapters/vendor.ts). */
export function ownStage(scene: T.Scene): OwnStage {
  const maps = backdrop();
  const tone = (m: T.ShaderMaterial) => (renderer: T.WebGLRenderer) => {
    m.uniforms.uTone.value = renderer.toneMapping === T.NoToneMapping ? 1 : 0;
  };
  const sweepMaterial = new T.ShaderMaterial({
    name: "stage-cyclorama-own",
    uniforms: { map: { value: maps.light }, uTone: { value: 1 } },
    vertexShader: SWEEP_VERTEX,
    fragmentShader: SWEEP_FRAGMENT,
    depthWrite: false,
  });
  const sweep = new T.Mesh(new T.PlaneGeometry(2, 2), sweepMaterial);
  sweep.name = "stage:cyclorama";
  sweep.frustumCulled = false;
  sweep.renderOrder = -1000;
  sweep.onBeforeRender = tone(sweepMaterial);
  const floorMaterial = new T.ShaderMaterial({
    name: "stage-floor-own",
    vertexShader: FLOOR_VERTEX,
    fragmentShader: FLOOR_FRAGMENT,
    uniforms: {
      uTone: { value: 1 },
      uFloor: { value: new T.Color(FLOOR.light.colour) },
      uSweep: { value: maps.light },
      uBlend: { value: FLOOR.light.blend },
      uLine: { value: new T.Color(FLOOR.light.line) },
      uMinor: { value: GRID.minor },
      uMajor: { value: GRID.major },
      uRadius: { value: R.grid },
      uCentre: { value: new T.Vector2() },
    },
  });
  const disc = new T.Mesh(new T.CircleGeometry(R.floor, 128), floorMaterial);
  disc.name = "stage:floor";
  disc.rotation.x = -Math.PI / 2;
  // Under what stands on it: after the cyclorama, before the scene's own parts.
  disc.renderOrder = -100;
  disc.onBeforeRender = tone(floorMaterial);
  const root = new T.Group();
  root.name = "stage:own";
  root.add(sweep, disc);
  scene.add(root);
  let mode: StageMode = "light";
  return {
    root,
    get mode() {
      return mode;
    },
    setMode(m) {
      mode = m;
      sweepMaterial.uniforms.map.value = maps[m];
      floorMaterial.uniforms.uFloor.value.set(FLOOR[m].colour);
      floorMaterial.uniforms.uSweep.value = maps[m];
      floorMaterial.uniforms.uBlend.value = FLOOR[m].blend;
      floorMaterial.uniforms.uLine.value.set(FLOOR[m].line);
    },
    ground(y) {
      disc.position.y = y;
    },
    floor(on) {
      disc.visible = on;
    },
    solid(on) {
      floorMaterial.depthWrite = on;
    },
    dispose() {
      root.removeFromParent();
      for (const m of [sweep, disc]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      maps.light.dispose();
      maps.dark.dispose();
    },
  };
}
