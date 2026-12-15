// Kaede's toon materials in the game (milestone 08, step 2), from work/rig07/viewer/src/toon.js (Shader06.blend's
// formulas, light06.py). Every number that drives the look comes from public/assets/kaede/materials.json.
//
// The game draws through EffectComposer: RenderPass (linear HDR) -> bloom -> grade (render.ts `post`) -> SMAA ->
// OutputPass (ACES Filmic + sRGB). Kaede's palette was approved as straight sRGB output (milestone 06: ACES made it
// pale, 16-20/255 off), so each material ends by undoing what comes after it:
//   uComp 0: nothing (a renderer that draws straight to sRGB, as the 06/07 previews)
//   uComp 1: the inverse of ACES Filmic, so OutputPass gives back the approved colour
//   uComp 2: also the inverse of the grade's colour (its warm/cool split by luminance; not its vignette)
// The result is held under the bloom threshold (uMaxY) so her pale skin does not glow; the scythe's glow may.
// ACES cannot give back three ramp colours (the bright cyan of '04 • Jade', the pale yellow of '04 • Light'): small gems.
// Nothing here is wired into the game yet: work/kaede08/ measures it against the 06/07 look.
import * as T from "three";

type Table = any;
type Preset = {
  key: number[];
  rim: number[];
  key_col: number[];
  amb_col: number[];
  rim_col: number[];
  rim_k: number;
  spec_k: number;
};
export type KaedeTex = (name: string, srgb: boolean) => T.Texture;

// three.js ACES Filmic (tonemapping_pars_fragment), as row-major matrices
const ACES_IN = new T.Matrix3().set(
  0.59719, 0.35458, 0.04823,
  0.076, 0.90834, 0.01566,
  0.0284, 0.13383, 0.83777,
);
const ACES_OUT = new T.Matrix3().set(
  1.60475, -0.53108, -0.07367,
  -0.10208, 1.10813, -0.00605,
  -0.00327, -0.07276, 1.07602,
);

/** Shared by every Kaede material. */
export const KAEDE_U = {
  uKeyDir: { value: new T.Vector3(0, 1, 1).normalize() },
  uKeyCol: { value: new T.Color(1, 1, 1) },
  uAmbCol: { value: new T.Color(1, 1, 1) },
  uRimDir: { value: new T.Vector3(0, 1, -1).normalize() },
  uRimCol: { value: new T.Color(1, 1, 1) },
  uRimK: { value: 0.35 },
  uSpecK: { value: 0.5 },
  uFaceOff: { value: 0.09 },
  uFaceSide: { value: 1 },
  uViewDir: { value: new T.Vector3(0, 0, 1) },
  uOrtho: { value: 0 },
  uToLocal: { value: new T.Matrix4() }, // world -> Kaede's model space (the face's gradient is hers, not the world's)
  uComp: { value: 2 }, // measured best (work/kaede08/view/measure.mjs): 7.3/255 from the approved look, ACES alone 11.9, none 19.5
  uExposure: { value: 1 },
  uMaxY: { value: 1.6 },
  uAcesInInv: { value: ACES_IN.clone().invert() },
  uAcesOutInv: { value: ACES_OUT.clone().invert() },
};

/** The preset's colours and strengths (materials07.json presets: 'outdoor' matches world.ts). */
export function kaedePreset(p: Preset) {
  const U = KAEDE_U;
  U.uKeyDir.value.fromArray(p.key).normalize();
  U.uRimDir.value.fromArray(p.rim).normalize();
  U.uKeyCol.value.setRGB(p.key_col[0], p.key_col[1], p.key_col[2], T.LinearSRGBColorSpace);
  U.uAmbCol.value.setRGB(p.amb_col[0], p.amb_col[1], p.amb_col[2], T.LinearSRGBColorSpace);
  U.uRimCol.value.setRGB(p.rim_col[0], p.rim_col[1], p.rim_col[2], T.LinearSRGBColorSpace);
  U.uRimK.value = p.rim_k;
  U.uSpecK.value = p.spec_k;
}

const tmpQ = new T.Quaternion();
const tmpV = new T.Vector3();
/** Per frame: the key light from the scene's sun (toward the light), the face's shadow threshold for where that
 *  light is around her (light06.face_params), her model space, and the renderer's exposure. */
export function kaedeFrame(model: T.Object3D, keyDir: T.Vector3, exposure = 1) {
  const U = KAEDE_U;
  U.uKeyDir.value.copy(keyDir).normalize();
  model.updateWorldMatrix(true, false);
  U.uToLocal.value.copy(model.matrixWorld).invert();
  model.getWorldQuaternion(tmpQ);
  tmpV.copy(U.uKeyDir.value).applyQuaternion(tmpQ.invert()); // in her space: +Z ahead, +X her left
  tmpV.y = 0;
  if (tmpV.lengthSq() < 1e-8) {
    U.uFaceOff.value = 0.09;
    U.uFaceSide.value = 1;
  } else {
    tmpV.normalize();
    U.uFaceOff.value = -0.435 + 0.525 * tmpV.z;
    U.uFaceSide.value = tmpV.x >= 0 ? 1 : -1;
  }
  U.uExposure.value = exposure;
}

// The same inverse on the CPU (outline colours, checks).
function fit(v: number) {
  return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
}
function fitInv(y: number) {
  y = Math.min(Math.max(y, 0), 1 / 0.983729 - 1e-3);
  const A = y * 0.983729 - 1, B = y * 0.432951 - 0.0245786, C = y * 0.238081 + 0.000090537;
  return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A);
}
/** ACES Filmic as OutputPass applies it, before sRGB encoding (linear in, linear 0-1 out). */
export function acesFilmic(c: T.Vector3, exposure = 1) {
  const v = c.clone().multiplyScalar(exposure / 0.6).applyMatrix3(ACES_IN);
  v.set(fit(v.x), fit(v.y), fit(v.z)).applyMatrix3(ACES_OUT);
  return v.clampScalar(0, 1);
}
/** The linear colour that ACES Filmic turns into `c`. */
export function acesInverse(c: T.Vector3, exposure = 1) {
  const y = c.clone().applyMatrix3(KAEDE_U.uAcesOutInv.value);
  y.set(fitInv(y.x), fitInv(y.y), fitInv(y.z)).applyMatrix3(KAEDE_U.uAcesInInv.value);
  return y.multiplyScalar(0.6 / exposure).max(new T.Vector3());
}

const COMP = /* glsl */ `
uniform float uComp, uExposure, uMaxY;
uniform mat3 uAcesInInv, uAcesOutInv;
vec3 kaedeFitInv(vec3 y) {
  y = clamp(y, 0.0, 1.0 / 0.983729 - 1e-3);
  vec3 A = y * 0.983729 - 1.0, B = y * 0.432951 - 0.0245786, C = y * 0.238081 + 0.000090537;
  return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
}
// render.ts post: c *= mix(cool, warm, smoothstep(.07,.93,y)); c = max(0, c - .004)
vec3 kaedeGradeInv(vec3 g) {
  vec3 c0 = g + 0.004, c = c0;
  for (int i = 0; i < 4; i++) {
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = c0 / mix(vec3(0.85, 0.945, 1.11), vec3(1.075, 1.02, 0.935), smoothstep(0.07, 0.93, y));
  }
  return c;
}
vec3 kaedeComp(vec3 c, float cap) {
  if (uComp < 0.5) return c;
  c = uAcesInInv * kaedeFitInv(uAcesOutInv * clamp(c, 0.0, 1.0)) * (0.6 / uExposure);
  c = max(c, 0.0);
  if (uComp > 1.5) c = kaedeGradeInv(c);
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (cap > 0.5 && y > uMaxY) c *= uMaxY / y;
  return c;
}
`;

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec3 color;
attribute float _sunset;
attribute float _scalp;
varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;
varying vec3 vPowder;
varying float vSunset;
varying float vScalp;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vUv = uv;
  vPowder = color;
  vSunset = _sunset;
  vScalp = _scalp;
}`;

const HEAD = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uKeyDir, uRimDir, uViewDir;
uniform vec3 uKeyCol, uAmbCol, uRimCol;
uniform float uRimK, uSpecK, uFaceOff, uFaceSide, uOrtho;
uniform mat4 uToLocal;
varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;
varying vec3 vPowder;
varying float vSunset;
varying float vScalp;
${COMP}
float keyShadow() {
  float s = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow d = directionalLightShadows[ 0 ];
    s = getShadow( directionalShadowMap[ 0 ], d.shadowMapSize, d.shadowIntensity, d.shadowBias, d.shadowRadius, vDirectionalShadowCoord[ 0 ] );
  #endif
  return s;
}
vec3 viewDir() { return uOrtho > 0.5 ? uViewDir : normalize(cameraPosition - vW); }
`;
const TAIL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const TOON_FRAG = HEAD + /* glsl */ `
uniform sampler2D uRamp;
#ifdef USE_ALBEDO
  uniform sampler2D uAlbedo; uniform sampler2D uControl; uniform vec3 uAlbedoScale;
#endif
#ifdef USE_MAP
  uniform sampler2D uMap;
#endif
#ifdef USE_GLOW
  uniform sampler2D uGlow; uniform vec3 uGlowTint; uniform float uGlowGain;
#endif
uniform vec3 uTint;
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = viewDir();
  float ndl = dot(N, uKeyDir);
  float lit = clamp(keyShadow(), 0.0, 1.0);
  float f = 0.5 * ndl + 0.5;
  f = min(f, lit * 0.58 + 0.40);
  float ao = 1.0, hl = 0.0, cr = 0.0;
  #ifdef USE_ALBEDO
    vec3 ctl = texture2D(uControl, vUv).rgb; ao = ctl.r; hl = ctl.g; cr = ctl.b;
  #endif
  f -= (1.0 - clamp(ao / 0.9, 0.0, 1.0)) * 0.30;
  f -= cr * 0.12;
  f = clamp(f, 0.0, 1.0);
  vec3 ramp = texture2D(uRamp, vec2(f, 0.5)).rgb;
  vec3 base = ramp;
  #ifdef USE_ALBEDO
    base = ramp * texture2D(uAlbedo, vUv).rgb * uAlbedoScale;
  #endif
  #ifdef USE_MAP
    base = texture2D(uMap, vUv).rgb * ramp;
  #endif
  #ifdef USE_TINT
    base = uTint * ramp;
  #endif
  float band = smoothstep(0.40, 0.46, f);
  vec3 col = base * mix(uAmbCol, uKeyCol, band);
  float fr = smoothstep(0.58, 0.72, 1.0 - dot(N, V));
  float rim = fr * pow(max(dot(N, uRimDir), 0.0), 0.6) * uRimK;
  vec3 H = normalize(uKeyDir + V);
  float spec = smoothstep(0.90, 0.95, dot(N, H)) * hl * lit * uSpecK;
  col += uRimCol * rim + uKeyCol * spec;
  col = kaedeComp(col, 1.0);
  #ifdef USE_GLOW
    vec3 glow = texture2D(uMap, vUv).rgb * uGlowTint * texture2D(uGlow, vUv).r * uGlowGain;
    col += uComp > 0.5 ? glow / max(uExposure, 1e-3) : glow;   // the glow may bloom
  #endif
  gl_FragColor = vec4(col, 1.0);
` + TAIL + "}";

const FACE_FRAG = HEAD + /* glsl */ `
uniform sampler2D uMap, uShadowRamp, uGradRamp;
uniform vec3 uCream, uGradDir;
void main() {
  vec4 t = texture2D(uMap, vUv);
  #ifdef USE_SCALP
    vec3 c = mix(t.rgb, uCream, clamp(vScalp, 0.0, 1.0)) * vPowder;
  #else
    vec3 c = uCream * vPowder;
  #endif
  float s = uFaceSide * vSunset + 0.5 * (1.0 - uFaceSide) + uFaceOff;
  c *= texture2D(uShadowRamp, vec2(clamp(s, 0.0, 1.0), 0.5)).rgb;
  c *= texture2D(uGradRamp, vec2(clamp(dot((uToLocal * vec4(vW, 1.0)).xyz, uGradDir), 0.0, 1.0), 0.5)).rgb;
  c *= uKeyCol;
  #ifdef USE_ALPHA
    if (t.a < 0.5) discard;
  #endif
  gl_FragColor = vec4(kaedeComp(c, 1.0), 1.0);
` + TAIL + "}";

const UNLIT_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uTint; uniform float uHasMap; uniform vec3 uColor;
varying vec2 vUv;
${COMP}
void main() {
  vec4 t = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(uColor, 1.0);
  #ifdef USE_ALPHA
    if (t.a < 0.5) discard;
  #endif
  gl_FragColor = vec4(kaedeComp(t.rgb * uTint, 1.0), 1.0);
` + TAIL + "}";
const UNLIT_VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  #include <begin_vertex>
  #include <skinbase_vertex>
  #include <skinning_vertex>
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`;

// Blender colour ramp (linear interpolation, clamped ends) as a 256 x 1 half-float texture.
function rampTexture(stops: [number, number[]][]) {
  const n = 256, data = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    let c: number[];
    if (x <= stops[0][0]) c = stops[0][1];
    else if (x >= stops[stops.length - 1][0]) c = stops[stops.length - 1][1];
    else {
      let k = 0;
      while (stops[k + 1][0] < x) k++;
      const [p0, c0] = stops[k], [p1, c1] = stops[k + 1], t = (x - p0) / Math.max(p1 - p0, 1e-6);
      c = c0.map((v, j) => v + (c1[j] - v) * t);
    }
    for (let j = 0; j < 4; j++) data[i * 4 + j] = T.DataUtils.toHalfFloat(j < 3 ? c[j] : 1);
  }
  const tex = new T.DataTexture(data, n, 1, T.RGBAFormat, T.HalfFloatType);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.colorSpace = T.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Textures from public/assets/kaede/tex/ (webp, named like the materials' images without their extension). */
export function kaedeTextures(base = "/assets/kaede/tex/"): KaedeTex {
  const cache = new Map<string, T.Texture>(), loader = new T.TextureLoader();
  return (name, srgb) => {
    const stem = name.replace(/\.\w+$/, ""), key = stem + (srgb ? ":s" : ":l");
    let t = cache.get(key);
    if (!t) {
      t = loader.load(base + stem + ".webp");
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      t.flipY = false;
      t.anisotropy = 8;
      cache.set(key, t);
    }
    return t;
  };
}

/** One material per entry of materials.json (null where Blender drew nothing). */
export function kaedeMaterials(table: Table, tex: KaedeTex) {
  const out: Record<string, T.Material | null> = {};
  const lightsU = T.UniformsUtils.merge([T.UniformsLib.lights]);
  const U = KAEDE_U as Record<string, T.IUniform>;
  for (const [name, m] of Object.entries<any>(table.materials)) {
    let mat: T.Material;
    if (m.kind === "toon") {
      const defines: Record<string, string> = {};
      const uniforms: Record<string, T.IUniform> = { ...lightsU, ...U, uRamp: { value: rampTexture(m.ramp) }, uTint: { value: new T.Vector3(1, 1, 1) } };
      if (m.albedo) {
        defines.USE_ALBEDO = "";
        uniforms.uAlbedo = { value: tex(m.albedo, true) };
        uniforms.uControl = { value: tex(m.control, false) };
        uniforms.uAlbedoScale = { value: new T.Vector3(...(m.albedo_scale as [number, number, number])) };
      } else if (m.map) {
        defines.USE_MAP = "";
        uniforms.uMap = { value: tex(m.map, true) };
        if (m.glow) {
          defines.USE_GLOW = "";
          uniforms.uGlow = { value: tex(m.glow, false) };
          uniforms.uGlowTint = { value: new T.Vector3(...(m.glow_tint as [number, number, number])) };
          uniforms.uGlowGain = { value: m.glow_gain };
        }
      } else if (m.tint) {
        defines.USE_TINT = "";
        uniforms.uTint = { value: new T.Vector3(...(m.tint as [number, number, number])) };
      }
      mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: TOON_FRAG, uniforms, defines, lights: true, side: T.DoubleSide });
    } else if (m.kind === "face") {
      const defines: Record<string, string> = {};
      if (m.scalp) defines.USE_SCALP = "";
      if (m.alpha) defines.USE_ALPHA = "";
      const uniforms: Record<string, T.IUniform> = {
        ...lightsU, ...U, uMap: { value: tex(m.map, true) }, uShadowRamp: { value: rampTexture(m.shadow_ramp) },
        uGradRamp: { value: rampTexture(m.grad_ramp) }, uCream: { value: new T.Vector3(...(m.cream as [number, number, number])) },
        uGradDir: { value: new T.Vector3(...(m.grad_dir as [number, number, number])) },
      };
      mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FACE_FRAG, uniforms, defines, lights: true, side: T.DoubleSide });
    } else if (m.kind === "ink") {
      mat = new T.MeshBasicMaterial({ color: new T.Color().setRGB(m.color[0], m.color[1], m.color[2], T.LinearSRGBColorSpace), side: T.BackSide });
    } else {
      if (!m.map && m.alpha) {
        out[name] = null;
        continue;
      }
      mat = new T.ShaderMaterial({
        vertexShader: UNLIT_VERT, fragmentShader: UNLIT_FRAG, defines: m.alpha ? { USE_ALPHA: "" } : {}, side: T.DoubleSide,
        uniforms: {
          ...U, uMap: { value: m.map ? tex(m.map, true) : null }, uHasMap: { value: m.map ? 1 : 0 },
          uTint: { value: new T.Vector3(...((m.tint || [1, 1, 1]) as [number, number, number])) },
          uColor: { value: new T.Vector3(...((m.color || [1, 1, 1]) as [number, number, number])) },
        },
      });
    }
    mat.name = name;
    out[name] = mat;
  }
  return out;
}

/** The toon outline, drawn from the body: the game GLB has no hull meshes. Each vertex carries the hull's width
 *  (_inkw x inkScale, m) and colour (_inkc 0/.5/1 -> table.ink); the triangles that had one are drawn again, back
 *  faces only, pushed out along the skinned normal. Returns the outline mesh (added beside `body`) or null. */
export function kaedeOutline(body: T.SkinnedMesh, table: Table): T.SkinnedMesh | null {
  const g = body.geometry, wa = g.attributes._inkw, idx = g.index?.array;
  if (!wa || !idx || !g.attributes._inkc) return null;
  const keep: number[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (wa.getX(idx[i]) > 0 && wa.getX(idx[i + 1]) > 0 && wa.getX(idx[i + 2]) > 0) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  if (!keep.length) return null;
  const h = new T.BufferGeometry();
  for (const k of ["position", "normal", "skinIndex", "skinWeight", "_inkw", "_inkc"]) h.setAttribute(k, g.attributes[k]);
  h.setIndex(keep);
  const mat = new T.MeshBasicMaterial({ side: T.BackSide });
  const ink = (table.ink as number[][]).map((c) => new T.Vector3(c[0], c[1], c[2]));
  const scale = (table.inkScale ?? 1).toFixed(6);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uInk = { value: ink };
    sh.uniforms.uComp = KAEDE_U.uComp;
    sh.uniforms.uExposure = KAEDE_U.uExposure;
    sh.uniforms.uMaxY = KAEDE_U.uMaxY;
    sh.uniforms.uAcesInInv = KAEDE_U.uAcesInInv;
    sh.uniforms.uAcesOutInv = KAEDE_U.uAcesOutInv;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float _inkw;\nattribute float _inkc;\nvarying float vInkC;")
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>\ntransformed += normalize(objectNormal) * _inkw * ${scale}; vInkC = _inkc;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uInk[3];\nvarying float vInkC;\n${COMP}`)
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );",
        "int ic = int(vInkC * 2.0 + 0.5); vec4 diffuseColor = vec4(kaedeComp(ic == 0 ? uInk[0] : ic == 1 ? uInk[1] : uInk[2], 1.0), 1.0);");
  };
  mat.name = "Kaede ink";
  const m = new T.SkinnedMesh(h, mat);
  m.bind(body.skeleton, body.bindMatrix);
  m.frustumCulled = false;
  m.castShadow = false;
  m.name = body.name + " ink";
  body.parent?.add(m);
  m.position.copy(body.position);
  m.quaternion.copy(body.quaternion);
  m.scale.copy(body.scale);
  return m;
}
