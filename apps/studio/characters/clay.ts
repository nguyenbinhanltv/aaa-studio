// Clay: a model in one matt colour under one light that hangs on the camera, so its form shows without its pictures, and two
// models are lit the same wherever they stand. The light is the picture of a lit ball (three's matcap), so none is added to
// the stage and none of the stage's reaches it. The model's own materials are read and never written.
import * as T from "three";
import { tokenColour } from "../ui/token-colour";
import { ownVisible } from "./away";

type Source = T.Material & { map?: T.Texture | null; alphaMap?: T.Texture | null; flatShading?: boolean; isOutline?: boolean; isMToonMaterial?: boolean; isShaderMaterial?: boolean; isShadowMaterial?: boolean };

/** No surface of the model: what only adds light, a see-through shader of an effect, a shadow on nothing, a mask that writes no
 *  colour. No mode draws it in another way. */
export function noSurface(m: T.Material) {
  const { isShaderMaterial, isMToonMaterial, isShadowMaterial } = m as Source;
  return m.blending !== T.NormalBlending || !m.colorWrite || !!isShadowMaterial || (m.transparent && !!isShaderMaterial && !isMToonMaterial);
}

/** The lit ball: from above and a little from the left, soft, with a dull shine. Its lower edge keeps some light, so the form
 *  stays apart from a dark ground. */
function lit() {
  const n = 128,
    data = new Uint8Array(n * n * 4),
    key = new T.Vector3(-0.4, 0.62, 0.68).normalize(),
    half = key.clone().add(new T.Vector3(0, 0, 1)).normalize(),
    at = new T.Vector3(),
    dot = new T.Color();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      at.set(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1, 0);
      at.clampLength(0, 1).setZ(Math.sqrt(Math.max(0, 1 - at.lengthSq())));
      const soft = Math.max(0, (at.dot(key) + 0.3) / 1.3),
        light = 0.12 + 0.1 * (at.y * 0.5 + 0.5) + 0.7 * soft * soft + 0.08 * Math.max(0, at.dot(half)) ** 24;
      dot.setScalar(Math.min(1, light)).convertLinearToSRGB();
      data.set([dot.r * 255, dot.g * 255, dot.b * 255, 255], (y * n + x) * 4);
    }
  const ball = new T.DataTexture(data, n, n);
  ball.name = "studio_clay";
  ball.colorSpace = T.SRGBColorSpace;
  ball.minFilter = ball.magFilter = T.LinearFilter;
  ball.needsUpdate = true;
  return ball;
}
let ball: T.DataTexture | undefined;
/** One clay for all that is solid, by its sides; kept for the page's life, as its programs are. */
const solid = new Map<string, T.Material>();
/** Those of a material with holes, its own: they go when that one does. */
const holed = new WeakMap<T.Material, Map<string, T.Material>>();
/** Draws nothing. */
export const nothing = new T.MeshBasicMaterial({ name: "studio_clay", visible: false });

/** The same light on a colour of its own, for a body that is made here. */
export const matt = (color: T.ColorRepresentation, side: T.Side) => new T.MeshMatcapMaterial({ color, side, matcap: (ball ??= lit()), fog: false });

/** The clay in place of `m`; `m` itself when it is no surface. Not drawn (`visible` false): a drawn edge, and what lets more than
 *  half of the light through, as a blush on a cheek does: solid, it would be a mask over the face. */
export function clayOf(m: T.Material): T.Material {
  const { map, alphaMap, flatShading = false, isOutline } = m as Source;
  if (noSurface(m)) return m;
  if (isOutline || !ownVisible(m) || (m.transparent && m.opacity < 0.5)) return nothing;
  // What is cut out by a picture stays cut out by it; its colours are not drawn.
  const holes = (m.transparent || m.alphaTest > 0) && !!(map || alphaMap),
    // With holes: what of it another program is needed for.
    key = [m.side, m.shadowSide, flatShading, ...(holes ? [map?.channel, alphaMap?.channel, m.alphaTest > 0] : [])].join();
  if (holes && !holed.has(m)) holed.set(m, new Map());
  const kept = holes ? holed.get(m)! : solid,
    known = kept.get(key);
  // Its pictures, and as much of it as there is of the material now.
  if (known && holes) Object.assign(known, { map: map ?? null, alphaMap: alphaMap ?? null, opacity: m.opacity, alphaTest: m.alphaTest });
  if (known) return known;
  const clay = new T.MeshMatcapMaterial({
    name: "studio_clay",
    color: tokenColour("--st-ink-clay"),
    matcap: (ball ??= lit()),
    side: m.side,
    shadowSide: m.shadowSide,
    flatShading,
    fog: false,
    ...(holes && { map: map ?? null, alphaMap: alphaMap ?? null, opacity: m.opacity, alphaTest: m.alphaTest }),
  });
  kept.set(key, clay);
  if (holes) {
    // Without an alphaTest of its own the shadow is drawn whole, by the program that drew it before.
    const half = !m.alphaTest;
    clay.onBeforeCompile = (s) =>
      void (s.fragmentShader = s.fragmentShader
        .replace("#include <map_fragment>", "#ifdef USE_MAP\n\tdiffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif")
        .replace("#include <alphatest_fragment>", half ? "if ( diffuseColor.a < 0.5 ) discard;" : "#include <alphatest_fragment>"));
    clay.customProgramCacheKey = () => "studio_clay" + (half ? "_half" : "");
    m.addEventListener("dispose", () => clay.dispose());
  }
  return clay;
}
