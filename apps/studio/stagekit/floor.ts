// Studio v3 N1: the floor, from the old studio backdrop (Lưới trung tính, apps/studio/arenas/neutral-grid before N1).
// Three discs, one above the other: the dark floor, the grid drawn without lights (fine lines every 0.5 m, bold every
// 1 m, faded towards its rim) and the subject's shadow. The floor is unlit, so it reads the same colour from every
// camera: it reaches far enough (40 m) that the lower corners of the viewport land on it for every item in the tree.
import * as T from "three";
import { FLOOR } from "./palette";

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

export function floor() {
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
  flat(R.floor, 128, new T.MeshBasicMaterial({ name: "stage-floor", color: FLOOR.colour }), 0, 0);
  const gridMaterial = new T.ShaderMaterial({
    name: "studio-grid",
    vertexShader: GRID_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLine: { value: new T.Color(FLOOR.line) },
      uMinor: { value: FLOOR.minor },
      uMajor: { value: FLOOR.major },
      uRadius: { value: R.grid },
      uCentre: { value: new T.Vector2() },
    },
  });
  flat(R.grid, 96, gridMaterial, 0.001, 1);
  const shade = flat(R.shade, 96, new T.ShadowMaterial({ opacity: FLOOR.shade }), 0.002, 2);
  shade.receiveShadow = true;
  return {
    group,
    /** The grid fades round this ground point (world x, z). */
    centre(x: number, z: number) {
      (gridMaterial.uniforms.uCentre.value as T.Vector2).set(x, z);
    },
  };
}
