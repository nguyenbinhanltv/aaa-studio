// The scythe's own look on the weapon stand: a toon ramp over its painted picture, red veins that glow, and an ink
// outline. No hero carries it now; scythe.glb has it whole, its grip at the origin.
//
// Its colours were approved as straight sRGB, so the material ends by undoing what the game draws after it: the
// grade (render.ts `post`) and ACES Filmic. Only the glow may bloom.
import * as T from "three";

const ACES_IN = new T.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
const ACES_OUT = new T.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
const INK = [[0.0976, 0.0273, 0.0331], [0.0222, 0.0137, 0.0296], [0.0561, 0.0075, 0.016]].map((c) => new T.Vector3(...c));
const INK_WIDTH = 0.004; // m, at _inkw 1

const UNDO = /* glsl */ `
uniform float uExposure;
uniform mat3 uAcesIn, uAcesOut;
vec3 undo(vec3 c) {
  vec3 y = clamp(uAcesOut * clamp(c, 0.0, 1.0), 0.0, 1.0 / 0.983729 - 1e-3);
  vec3 A = y * 0.983729 - 1.0, B = y * 0.432951 - 0.0245786, C = y * 0.238081 + 0.000090537;
  vec3 g = max(uAcesIn * ((-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A)) * (0.6 / uExposure), 0.0) + 0.004;
  c = g;
  for (int i = 0; i < 4; i++)
    c = g / mix(vec3(0.85, 0.945, 1.11), vec3(1.075, 1.02, 0.935), smoothstep(0.07, 0.93, dot(c, vec3(0.2126, 0.7152, 0.0722))));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return l > 1.6 ? c * (1.6 / l) : c; // under the bloom threshold
}`;

/** Dress the mesh of scythe.glb, and give it its outline. */
export function scytheToon(mesh: T.Mesh) {
  const from = mesh.material as T.MeshStandardMaterial;
  const shared = { uExposure: { value: 1 }, uAcesIn: { value: ACES_IN }, uAcesOut: { value: ACES_OUT } };
  const body = new T.ShaderMaterial({
    name: "Scythe toon",
    side: T.DoubleSide,
    uniforms: { ...shared, uMap: { value: from.map }, uGlow: { value: from.emissiveMap } },
    vertexShader: /* glsl */ `
varying vec3 vN, vW;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uMap, uGlow;
varying vec3 vN, vW;
varying vec2 vUv;
${UNDO}
const vec3 KEY = normalize(vec3(-4.6, 13.0, -24.0)); // toward the arena's sun (world.ts)
const vec3 RIM = normalize(vec3(-0.597, 0.398, -0.697));
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(cameraPosition - vW);
  float f = clamp(min(0.5 * dot(N, KEY) + 0.5, 0.98), 0.0, 1.0);
  vec3 ramp = mix(mix(vec3(0.7, 0.7, 0.74), vec3(0.93, 0.93, 0.94), clamp(f / 0.43, 0.0, 1.0)), vec3(1.04, 1.03, 1.02), clamp((f - 0.43) / 0.37, 0.0, 1.0));
  vec3 paint = texture2D(uMap, vUv).rgb;
  vec3 col = paint * ramp * mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.86, 0.7), smoothstep(0.40, 0.46, f));
  col += vec3(0.85, 0.92, 1.0) * smoothstep(0.58, 0.72, 1.0 - dot(N, V)) * pow(max(dot(N, RIM), 0.0), 0.6) * 0.3;
  col = undo(col) + paint * vec3(1.0, 0.45, 0.5) * texture2D(uGlow, vUv).r * 1.4 / max(uExposure, 1e-3);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  // The same shape again, back faces only, pushed out along the normal.
  const g = mesh.geometry;
  const width = g.attributes._inkw, all = g.index!.array, kept: number[] = [];
  for (let i = 0; i < all.length; i += 3)
    if (width.getX(all[i]) > 0 && width.getX(all[i + 1]) > 0 && width.getX(all[i + 2]) > 0) kept.push(all[i], all[i + 1], all[i + 2]);
  const hull = new T.BufferGeometry();
  for (const k of ["position", "normal", "_inkw", "_inkc"]) hull.setAttribute(k, g.attributes[k]);
  hull.setIndex(kept);
  const ink = new T.Mesh(hull, new T.ShaderMaterial({
    name: "Scythe ink",
    side: T.BackSide,
    uniforms: { ...shared, uInk: { value: INK } },
    vertexShader: /* glsl */ `
attribute float _inkw, _inkc;
varying float vInk;
void main() {
  vInk = _inkc;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * _inkw * ${INK_WIDTH}, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uInk[3];
varying float vInk;
${UNDO}
void main() {
  int i = int(vInk * 2.0 + 0.5);
  gl_FragColor = vec4(undo(i == 0 ? uInk[0] : i == 1 ? uInk[1] : uInk[2]), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.material = body;
  mesh.onBeforeRender = (r) => void (shared.uExposure.value = r.toneMappingExposure);
  mesh.add(ink);
}
