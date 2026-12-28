// Studio v3 N1: the floor, from the old studio backdrop (Lưới trung tính, apps/studio/arenas/neutral-grid before N1).
// Three discs, one above the other: the dark floor, the grid drawn without lights (fine lines every 0.5 m, bold every
// 1 m, faded towards its rim) and the subject's shadow. The floor is unlit, so it reads the same colour from every
// camera: it reaches far enough (40 m) that the lower corners of the viewport land on it for every item in the tree.
import * as T from "three";
import { surroundedByDark } from "../../../packages/project-api/environment";
import { FLOOR, GRID, type StageMode } from "./palette";

const GRID_VERTEX = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
/** Anti-aliased lines every `step` metres, from the screen-space size of a metre (fwidth). Also drawn by ./look.ts. */
export const GRID_LINES = /* glsl */ `
float lines(vec2 p, float step, float width) {
  vec2 d = abs(fract(p / step - 0.5) - 0.5) * step;
  vec2 w = fwidth(p) * width;
  vec2 a = 1.0 - smoothstep(w * 0.5, w * 1.5, d);
  return max(a.x, a.y);
}`;
/** UX14: how far from the grid's middle (m) a floor that blends starts to turn into the cyclorama, and is it. */
export const BLEND = /* glsl */ `
float blendAt(float r) { return smoothstep(5.0, 26.0, r); }`;
// The floor: one colour, or that colour turning into the cyclorama behind it, read at the same point of the frame.
const FLOOR_VERTEX = /* glsl */ `
varying vec2 vXZ;
varying vec3 vClip;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
  vClip = gl_Position.xyw;
}`;
const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uFloor;
uniform sampler2D uSweep;
uniform float uBlend;
uniform vec2 uCentre;
varying vec2 vXZ;
varying vec3 vClip;
${BLEND}
void main() {
  vec3 sweep = texture2D(uSweep, vClip.xy / vClip.z * 0.5 + 0.5).rgb;
  gl_FragColor = vec4(mix(uFloor, sweep, uBlend * blendAt(length(vXZ - uCentre))), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// The lines, faded out towards the disc's rim.
const GRID_FRAGMENT = /* glsl */ `
uniform vec3 uLine;
uniform float uMinor;
uniform float uMajor;
uniform float uRadius;
uniform vec2 uCentre;
varying vec2 vXZ;
${GRID_LINES}
void main() {
  float r = length(vXZ - uCentre);
  float fade = 1.0 - smoothstep(uRadius * 0.55, uRadius, r);
  float a = max(lines(vXZ, 0.5, 1.0) * uMinor, lines(vXZ, 1.0, 1.6) * uMajor) * fade;
  gl_FragColor = vec4(uLine, a);
}`;

/** Radii (m): the floor, the grid on it, the shadow catcher (the sun's shadow camera covers 14.6 m). */
export const R = { floor: 40, grid: 7, shade: 14 };

/** `sweeps`: the cyclorama's textures (./backdrop.ts), which a floor that blends turns into. */
export function floor(sweeps: Record<StageMode, T.Texture>, scene: T.Scene) {
  const group = new T.Group();
  group.name = "stage:floor";
  const flat = (r: number, segments: number, material: T.Material, y: number, order: number) => {
    const m = new T.Mesh(new T.CircleGeometry(r, segments), material);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const middle = { value: new T.Vector2() };
  const floorMaterial = new T.ShaderMaterial({
    name: "stage-floor",
    vertexShader: FLOOR_VERTEX,
    fragmentShader: FLOOR_FRAGMENT,
    uniforms: { uFloor: { value: new T.Color(FLOOR.light.colour) }, uSweep: { value: sweeps.light }, uBlend: { value: FLOOR.light.blend }, uCentre: middle },
  });
  const ground = flat(R.floor, 128, floorMaterial, 0, 0);
  const gridMaterial = new T.ShaderMaterial({
    name: "studio-grid",
    vertexShader: GRID_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLine: { value: new T.Color(FLOOR.light.line) },
      uMinor: { value: GRID.minor },
      uMajor: { value: GRID.major },
      uRadius: { value: R.grid },
      uCentre: middle,
    },
  });
  const grid = flat(R.grid, 96, gridMaterial, 0.001, 1);
  const shadow = new T.ShadowMaterial({ opacity: FLOOR.light.shade });
  const shade = flat(R.shade, 96, shadow, 0.002, 2);
  shade.receiveShadow = true;
  let mode: StageMode = "light",
    drawn: StageMode = "light";
  function look(m: StageMode) {
    if (m === drawn) return;
    drawn = m;
    const f = FLOOR[m];
    floorMaterial.uniforms.uFloor.value.set(f.colour);
    floorMaterial.uniforms.uSweep.value = sweeps[m];
    floorMaterial.uniforms.uBlend.value = f.blend;
    gridMaterial.uniforms.uLine.value.set(f.line);
    shadow.opacity = f.shade;
  }
  // Drawn before the grid and the shadow, so all three change in the same frame.
  ground.onBeforeRender = () => look(surroundedByDark(scene) ? "dark" : mode);
  return {
    group,
    setMode: (m: StageMode) => void (mode = m),
    /** The lines on it. */
    lines: (on: boolean) => void (grid.visible = on),
    /** The grid fades round this ground point (world x, z). */
    centre(x: number, z: number) {
      middle.value.set(x, z);
    },
  };
}
