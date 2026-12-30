// A single optional WebGL2 variant of an existing MToon material. Do not replace the skin, maps, UVs or alpha.
// Put our uniforms on the program's table, outside Shader Lab's list of held uniforms.
import * as T from "three";
import { masks, roles, type Look } from "../project/actor-look";

const shade = "gl_FragColor = vec4( col, diffuseColor.a );";
const project = "gl_Position.z += 1E-6 * gl_Position.w;";
const start = "void main() {";
const vertex = `
uniform vec3 aaaInk;
uniform vec4 aaaSlot;
uniform vec4 aaaEye;
varying vec3 aaaMask;
void main() {
  aaaMask = vec3(uv, 0.0);
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    aaaMask.z = color.r;
  #endif
`;
const wide = `
  if (aaaInk.z > 0.0 && all(greaterThan(aaaInk.xy, vec2(0.0)))) {
    vec4 base = projectionMatrix * vec4(mvPosition.xyz, 1.0);
    vec2 projected = transformedNormal.xy * vec2(projectionMatrix[0].x, projectionMatrix[1].y) * aaaInk.xy;
    #ifdef FLIP_SIDED
      projected *= -1.0;
    #endif
    float lengthPx = length(projected);
    if (lengthPx > 0.00001) {
      float distanceUV = length((aaaMask.xy - aaaSlot.xy) / max(aaaSlot.z, 0.001));
      float blend = aaaSlot.w > 1.5 ? 1.0 - smoothstep(0.88, 1.0, distanceUV)
                  : aaaSlot.w > 0.5 ? clamp(aaaMask.z, 0.0, 1.0) : 1.0;
      if (aaaEye.w > 3.5) blend *= smoothstep(0.12, 0.55, aaaEye.z);
      base.xy += (projected / lengthPx) * (2.0 * aaaInk.z * base.w / aaaInk.xy);
      gl_Position = mix(gl_Position, base, blend);
    }
  }
`;
const fragment = `
uniform vec4 aaaLook;
uniform vec4 aaaSlot;
uniform vec4 aaaEye;
varying vec3 aaaMask;
void main() {
`;
// Contributions to col are in linear space, before the material's correction, tone mapping and colour space chunks.
const accents = `
  #ifndef OUTLINE
    if (aaaLook.w > 0.0) {
      vec3 viewDir = normalize(vViewPosition);
      float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
      vec2 iris = (aaaMask.xy - aaaSlot.xy) / max(aaaSlot.z, 0.001);
      float localMask = aaaSlot.w > 1.5 ? 1.0 - smoothstep(0.88, 1.0, length(iris))
                      : aaaSlot.w > 0.5 ? clamp(aaaMask.z, 0.0, 1.0) : 1.0;
      float rim = smoothstep(0.18, 0.92, 1.0 - facing);
      vec3 halfVec = normalize(viewDir + vec3(0.28, 0.75, 0.58));
      float spec = clamp(dot(halfVec, normal), 0.0, 1.0);
      float band = smoothstep(0.67, 0.91, spec);
      float side = mix(0.75, 1.0, smoothstep(-0.4, 0.65, aaaEye.z));
      if (aaaEye.w < 0.5) {
        band = 0.3 * smoothstep(0.72, 1.0, spec);
      } else if (aaaEye.w < 1.5) {
        band = 0.45 * smoothstep(0.16, 0.95, spec);
      } else if (aaaEye.w < 2.5) {
        float ridge = abs(normal.y + 0.11 * normal.x - 0.27);
        band = (1.0 - smoothstep(0.02, 0.12, ridge)) * smoothstep(0.12, 0.9, facing);
      } else if (aaaEye.w < 3.5) {
        band = smoothstep(0.89, 0.98, spec) + 0.5 * smoothstep(0.45, 0.94, rim);
      } else {
        vec2 spot = iris + vec2(0.21, 0.24) - 0.16 * clamp(aaaEye.xy, vec2(-1.0), vec2(1.0));
        band = (1.0 - smoothstep(0.065, 0.16, length(spot))) * smoothstep(0.3, 0.72, facing);
        localMask *= smoothstep(0.12, 0.55, aaaEye.z);
      }
      vec3 result = col * max(0.0, 1.0 + aaaLook.x * (1.0 - 0.5 * facing) * side);
      result += vec3(band * aaaLook.y + rim * aaaLook.z);
      col = mix(col, result, aaaLook.w * localMask);
    }
  #endif
`;

export function supported(m: T.Material): m is T.ShaderMaterial {
  const shader = m as T.ShaderMaterial & { isMToonMaterial?: boolean };
  return !!shader.isMToonMaterial && shader.fragmentShader.includes(shade) && shader.vertexShader.includes(project)
    && shader.fragmentShader.includes(start) && shader.vertexShader.includes(start);
}

const rest = new T.Quaternion();
interface MaterialOwner {
  scene: T.Object3D;
  humanoid: { getNormalizedBoneNode(name: "head"): T.Object3D | null };
  meta: { metaVersion: string };
}
export function accent(mat: T.ShaderMaterial, vrm: MaterialOwner) {
  const head = vrm.humanoid.getNormalizedBoneNode("head") ?? vrm.scene;
  const enabled = new T.Vector4(), iris = new T.Vector4(), ink = new T.Vector3(), eye = new T.Vector4();
  const size = new T.Vector4(), vector = new T.Vector3(), centre = new T.Vector3(), q = new T.Quaternion();
  const compile = mat.onBeforeCompile, render = mat.onBeforeRender, key = mat.customProgramCacheKey;
  let active: Look | undefined;
  mat.customProgramCacheKey = () => key.call(mat) + "|studio.actor.1";
  mat.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    const end = shader.fragmentShader.lastIndexOf(shade);
    if (end < 0 || !shader.vertexShader.includes(project)) return;
    shader.uniforms = {
      ...shader.uniforms, aaaLook: { value: enabled }, aaaEye: { value: eye }, aaaInk: { value: ink }, aaaSlot: { value: iris },
    };
    shader.vertexShader = shader.vertexShader.replace(start, vertex).replace(project, wide + "\n" + project);
    shader.fragmentShader = (shader.fragmentShader.slice(0, end) + accents + shader.fragmentShader.slice(end)).replace(start, fragment);
  };
  mat.onBeforeRender = function (renderer, scene, camera, geometry, object, group) {
    render.call(this, renderer, scene, camera, geometry, object, group);
    const p = active;
    enabled.w = ink.z = 0;
    mat.uniformsNeedUpdate = true;
    if (!p) return;
    let owner: T.Object3D | null = object;
    while (owner && owner !== vrm.scene) owner = owner.parent;
    if (!owner || (p.mask === "red" && (!geometry.hasAttribute("color") || !mat.vertexColors)) ||
        ((p.role === "eye" || p.mask === "iris") && !geometry.hasAttribute("uv"))) return;
    camera.getWorldPosition(vector).sub(head.getWorldPosition(centre)).normalize();
    if (head.getWorldQuaternion(q).lengthSq() < 1e-8) q.copy(rest);
    vector.applyQuaternion(q.invert());
    if (vrm.meta.metaVersion === "0") { vector.x *= -1; vector.z *= -1; }
    const z = T.MathUtils.clamp(vector.z, -1, 1);
    const gain = T.MathUtils.lerp(p.profile / 100, z > 0 ? 1 : p.back / 100, T.MathUtils.smoothstep(Math.abs(z), 0, 1));
    eye.set(vector.x, vector.y, z, roles.indexOf(p.role));
    enabled.set(p.shade / 100, p.gloss / 100, p.rim / 100, gain);
    iris.set(p.u / 100, p.v / 100, p.radius / 100, masks.indexOf(p.mask));
    renderer.getCurrentViewport(size);
    ink.set(size.z, size.w, p.line);
  };
  mat.needsUpdate = true;
  return (value?: Look) => { active = value; };
}
