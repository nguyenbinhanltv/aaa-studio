/**
 * Rin's katana, scabbard and greatsword after tools/rin_weapons_up.mjs, the light
 * shell over the greatsword, and the look of her summoned echo blades.
 *
 * The script joins the primitives of each weapon that src/weaponkit.ts finishes
 * the same way, and moves what differed between them to the vertices:
 *
 *   _finish  roughness, metalness, emission / 8, clear coat
 *   _core    blades only: along the blade (0 at blade_hilt, 1 at blade_tip),
 *            across it (0 and 1 the two edges), 1 on the blade and 0 below the guard
 *
 * dressRinWeapons() extends the materials forge() made so they read those, which
 * gives the look of the separate materials with half the draw calls, and adds:
 *
 * - the energy core: setCharge(weapon, 0..1) lights the blade from the guard up,
 *   behind a soft front that reaches the tip at 1. At 0 nothing is added.
 * - the hand-off: handOff(blend) takes the katana away from point to pommel as the
 *   form blend rises, then the scabbard, and draws the greatsword from pommel to
 *   point, each behind a bright seam. It is a cut along the weapon (discard), not
 *   transparency, so nothing needs sorting.
 *
 * All of it is always in the program, so none of it compiles anything in play or
 * costs a draw call. A weapon file without _finish (the files as they were before
 * the script) is left exactly as forge() made it.
 */
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

type Dial = { value: number };

/** Azure Tempest; tintCharge() follows the kit's palette. */
const palette = {
  core: { value: new T.Color("#28bcff") },
  edge: { value: new T.Color("#7eeaff") },
  light: { value: new T.Color("#ecffff") },
};
/** Seconds, for the pulses that run up a charged blade. Whoever drives the charge advances it. */
export const chargeClock: Dial = { value: 0 };

type Dressed = { charge: Dial; show: Dial; rest: Dial };
/** How bright the greatsword's resting core is (vfx-r29); the katana has none. */
export const GREAT_REST = 1;
const dials = new WeakMap<T.Object3D, Dressed>();
const dressed: T.Object3D[] = [];
/** The weapons Rin's bodies carry, once src/rinforms.ts has loaded them. */
export const rinWeapons: { katana?: T.Object3D; scabbard?: T.Object3D; great?: T.Object3D } = {};

const vertexHead = /* glsl */ `
attribute vec4 _finish;
attribute vec4 _core;
uniform vec2 rwSpan;
varying vec4 rwFinish;
varying vec3 rwCore;
varying float rwAxis;
`;
const fragmentHead = /* glsl */ `
varying vec4 rwFinish;
varying vec3 rwCore;
varying float rwAxis;
uniform float rwCharge, rwTime, rwShow, rwRest;
uniform vec3 rwBody, rwEdge, rwLight;
`;
const cut = /* glsl */ `
 float rwCut = rwShow * 1.06 - rwAxis;
 if (rwCut < 0.) discard;`;
const core = /* glsl */ `
 totalEmissiveRadiance *= rwFinish.z * 8.;
 // The seam at the moving end while the weapon is being taken away or drawn.
 totalEmissiveRadiance += rwLight * 5. * step(rwShow, .995) * smoothstep(.035, 0., rwCut);
 if (rwRest > 0.) {
   // vfx-r29: frozen water. A cyan vein down the blade at rest, a softer band round it, and slow
   // light moving through it like water under ice; tapered at the guard and the tip.
   float rwA = rwCore.x, rwX = rwCore.y * 2. - 1.;
   float rwVein = exp(-rwX * rwX / .025);
   float rwBand = exp(-rwX * rwX / .22);
   float rwIce = .7 + .3 * sin(rwA * 19. + 1.4 * sin(rwA * 53. + rwTime * .7) - rwTime * 1.3);
   float rwEnds = smoothstep(0., .08, rwA) * smoothstep(1.02, .86, rwA);
   vec3 rwFrozen = (rwBody * rwBand * .45 + rwEdge * rwVein * 1.15) * rwIce * rwEnds;
   totalEmissiveRadiance += rwFrozen * rwCore.z * rwRest * (1. - .6 * min(1., rwCharge * 2.));
 }
 if (rwCharge > 0.) {
   float rwAlong = rwCore.x, rwAcross = rwCore.y * 2. - 1.;
   // The front: under the guard at 0, past the tip at 1.
   float rwFront = rwCharge * 1.24 - .12;
   float rwLit = smoothstep(rwFront + .1, rwFront - .1, rwAlong);
   float rwHead = exp(-pow((rwAlong - rwFront) / .055, 2.));
   float rwLine = exp(-rwAcross * rwAcross / .03);
   float rwGlow = exp(-rwAcross * rwAcross / .45);
   float rwRim = smoothstep(.7, 1., abs(rwAcross));
   float rwPulse = .8 + .2 * sin(rwAlong * 34. - rwTime * 9.);
   vec3 rwAdd = rwBody * rwGlow * .55 + rwEdge * rwRim * .7 + mix(rwEdge, rwLight, rwLine) * rwLine * 2.2 * rwPulse;
   rwAdd = rwAdd * rwLit + rwLight * rwHead * (.5 + 1.6 * rwLine);
   totalEmissiveRadiance += rwAdd * rwCore.z * min(1., rwCharge * 6.);
 }`;

function after(source: string, chunk: string, code: string) {
  const mark = `#include <${chunk}>`;
  if (!source.includes(mark)) console.warn(`rinweapons: the shader has no ${chunk}`);
  return source.replace(mark, mark + "\n" + code);
}

function dress(root: T.Object3D) {
  const dial: Dressed = { charge: { value: 0 }, show: { value: 1 }, rest: { value: 0 } };
  dials.set(root, dial);
  dressed.push(root);
  // The weapon's length in its own frame, for the cut: 0 at the pommel or mouth, 1 at the far end.
  const box = new T.Box3();
  root.traverse((n) => {
    if (!(n instanceof T.Mesh)) return;
    n.geometry.computeBoundingBox();
    box.union(n.geometry.boundingBox!);
  });
  const span = { value: new T.Vector2(box.min.y, 1 / Math.max(1e-4, box.max.y - box.min.y)) };
  const seen = new Set<T.Material>();
  root.traverse((n) => {
    if (!(n instanceof T.Mesh) || !n.geometry.getAttribute("_finish")) return;
    const m = n.material as T.MeshPhysicalMaterial;
    if (seen.has(m)) return;
    seen.add(m);
    const key = m.customProgramCacheKey,
      compile = m.onBeforeCompile;
    m.customProgramCacheKey = () => key.call(m) + "-rin";
    m.onBeforeCompile = (s, renderer) => {
      compile.call(m, s, renderer);
      Object.assign(s.uniforms, {
        rwCharge: dial.charge,
        rwShow: dial.show,
        rwRest: dial.rest,
        rwSpan: span,
        rwTime: chargeClock,
        rwBody: palette.core,
        rwEdge: palette.edge,
        rwLight: palette.light,
      });
      // The scabbard's _core is all zeros: no blade, no light.
      s.vertexShader =
        vertexHead +
        after(
          s.vertexShader,
          "begin_vertex",
          " rwFinish = _finish;\n rwCore = _core.xyz;\n rwAxis = (position.y - rwSpan.x) * rwSpan.y;",
        );
      let f = fragmentHead + s.fragmentShader;
      f = after(f, "clipping_planes_fragment", cut);
      f = after(f, "roughnessmap_fragment", " roughnessFactor = rwFinish.x;");
      f = after(f, "metalnessmap_fragment", " metalnessFactor = rwFinish.y;");
      f = after(f, "emissivemap_fragment", core);
      f = after(
        f,
        "lights_physical_fragment",
        "#ifdef USE_CLEARCOAT\n material.clearcoat = saturate(rwFinish.w);\n#endif",
      );
      s.fragmentShader = f;
    };
    m.needsUpdate = true;
  });
}

/** Call once, after forge(). Any of the three may be missing (the check page shows one at a time). */
export function dressRinWeapons(katana?: T.Object3D, scabbard?: T.Object3D, great?: T.Object3D) {
  for (const root of [katana, scabbard, great]) if (root) dress(root);
  Object.assign(rinWeapons, { katana, scabbard, great });
  if (great) {
    dials.get(great)!.rest.value = GREAT_REST;
    great.add(sheath.mesh);
    sheath.load();
  }
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("formQA"))
    // ?formQA: __weapons.charge(0..1) lights every dressed blade.
    Object.assign(window, {
      __weapons: {
        charge: (value: number) => dressed.forEach((w) => setCharge(w, value)),
        // hold(0..1) freezes the hand-off at that blend for a capture; hold(null) lets it follow the form again.
        hold: (blend: number | null) => (held = blend),
        tint: tintCharge,
        // rest(0..1): the greatsword's resting core (vfx-r29).
        rest: (value: number) => great && (dials.get(great)!.rest.value = value),
        clock: chargeClock,
      },
    });
}

/** 0 = the weapon as it is; 1 = the core lit from guard to tip. */
export function setCharge(weapon: T.Object3D | undefined, value: number) {
  const dial = weapon && dials.get(weapon);
  if (dial) dial.charge.value = Math.max(0, Math.min(1, value));
}

let held: number | null = null;
const ramp = (x: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The form blend (0 base, 1 Sovereign) as what is left of each weapon: the katana
 * goes from point to pommel over 0.15..0.5 and the scabbard a moment after it; the
 * greatsword is drawn from pommel to point over 0.5..0.9.
 */
export function handOff(blend: number) {
  if (held !== null) blend = held;
  const set = (weapon: T.Object3D | undefined, value: number) => {
    const dial = weapon && dials.get(weapon);
    if (dial) dial.show.value = value;
  };
  set(rinWeapons.katana, 1 - ramp(blend, 0.15, 0.5));
  set(rinWeapons.scabbard, 1 - ramp(blend, 0.27, 0.5));
  set(rinWeapons.great, ramp(blend, 0.5, 0.9));
}

/** The kit's palette: body of the glow, the cutting edges, the hot line down the middle. */
export function tintCharge(body: T.ColorRepresentation, edge: T.ColorRepresentation, light: T.ColorRepresentation) {
  palette.core.value.set(body);
  palette.edge.value.set(edge);
  palette.light.value.set(light);
}

// ---------------------------------------------------------------- models that arrive late
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** One triangle of no area, with every attribute the late models carry, so programs compile before they arrive. */
function nothing() {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(9), 3));
  g.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(6), 2));
  // Normalised 16-bit, as the echo blade's vertex colours are stored: the same
  // vertex layout before and after the model arrives.
  g.setAttribute("mask", new T.Uint16BufferAttribute(new Uint16Array(12), 4, true));
  return g;
}
/**
 * The first mesh of a GLB, handed to `use` when it has loaded. The vertex colours
 * are renamed `mask`, which is what the shaders below read. A missing file is
 * reported once and `use` is never called: the caller keeps what it drew before.
 */
export function lateGeometry(url: string, use: (geometry: T.BufferGeometry) => void) {
  loader.load(
    url,
    (file) => {
      let found: T.BufferGeometry | null = null;
      file.scene.traverse((n) => {
        if (!found && n instanceof T.Mesh) found = n.geometry;
      });
      if (!found) return console.warn("rinweapons: no mesh in " + url);
      const g = found as T.BufferGeometry;
      const colour = g.getAttribute("color");
      if (colour) {
        g.setAttribute("mask", colour);
        g.deleteAttribute("color");
      }
      use(g);
    },
    undefined,
    () => console.warn("rinweapons: could not load " + url),
  );
}

const lateVertex = /* glsl */ `
attribute vec4 mask;
varying vec3 vN, vV, vMask;
varying vec2 vUv;
void main(){
 vec4 mv = modelViewMatrix * vec4(position, 1.);
 vN = normalMatrix * normal; vV = -mv.xyz; vMask = mask.rgb; vUv = uv;
 gl_Position = projectionMatrix * mv;
}`;
/**
 * An echo blade: red of the mask is its cutting edges and wing rims, green the line
 * down the blade, blue the guard and flame. Drawn twice, like the shapes of
 * src/formvfx.ts: `ink` 1 is the dark body underneath, 0 the light over it.
 */
const echoFragment = /* glsl */ `
uniform vec3 a, b;
uniform float fade, time, ink, seed;
varying vec3 vN, vV, vMask;
varying vec2 vUv;
void main(){
 float f = 1. - abs(dot(normalize(vN), normalize(vV)));
 float rim = pow(f, 1.7);
 if (ink > .5) { gl_FragColor = vec4(a, (.62 - .3 * rim) * (1. - .5 * vMask.g) * fade); return; }
 float flow = .75 + .25 * sin(vUv.y * 32. - time * 5. + seed);
 float k = .06 + rim * 1.25 + vMask.r * .55 + vMask.g * 1.7 * flow + vMask.b * .22;
 vec3 c = mix(a, b, clamp(rim * .8 + vMask.g, 0., 1.));
 gl_FragColor = vec4(c * k * fade, 1.);
}`;

/**
 * The two materials of one echo blade. `fade` is shared with whatever else of the
 * blade fades with it; the caller sets the colours `a` and `b` from its palette.
 */
export function echoMaterials(fade: Dial, time: Dial, seed: number) {
  const make = (ink: boolean) =>
    new T.ShaderMaterial({
      uniforms: {
        a: { value: new T.Color() },
        b: { value: new T.Color() },
        fade,
        time,
        ink: { value: +ink },
        seed: { value: seed },
      },
      vertexShader: lateVertex,
      fragmentShader: echoFragment,
      transparent: true,
      depthWrite: false,
      blending: ink ? T.NormalBlending : T.AdditiveBlending,
    });
  return { ink: make(true), light: make(false) };
}
/** Meshes for one echo blade, empty until the model arrives. */
export function echoMeshes(materials: { ink: T.Material; light: T.Material }) {
  const ink = new T.Mesh(nothing(), materials.ink),
    light = new T.Mesh(ink.geometry, materials.light);
  ink.renderOrder = 1;
  light.renderOrder = 2;
  ink.frustumCulled = light.frustumCulled = false;
  return [ink, light];
}

// ---------------------------------------------------------------- the greatsword's shell of light
const sheath = (() => {
  const fade: Dial = { value: 0 };
  const mesh = new T.Mesh(
    nothing(),
    new T.ShaderMaterial({
      uniforms: { a: palette.core, b: palette.light, fade, time: chargeClock },
      vertexShader: /* glsl */ `
varying vec3 vN, vV;
varying vec2 vUv;
void main(){
 vec4 mv = modelViewMatrix * vec4(position, 1.);
 vN = normalMatrix * normal; vV = -mv.xyz; vUv = uv;
 gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform vec3 a, b;
uniform float fade, time;
varying vec3 vN, vV;
varying vec2 vUv;
void main(){
 float f = 1. - abs(dot(normalize(vN), normalize(vV)));
 // A rim only: the steel under it must still read when the core is full.
 float k = (pow(f, 3.2) * .8 + .012) * (.8 + .2 * sin(vUv.y * 24. - time * 6.));
 gl_FragColor = vec4(mix(a, b, f) * k * fade, 1.);
}`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  mesh.name = "Greatsword_Sheath";
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.visible = false;
  let warm = false,
    ready = false;
  const show = () => (mesh.visible = warm || (ready && fade.value > 0.004));
  return {
    mesh,
    /** Fetched only once there is a greatsword to wear it. */
    load() {
      lateGeometry("/assets/weapons/rin_greatsword_sheath.glb", (g) => {
        mesh.geometry = g;
        ready = true;
      });
    },
    set(value: number) {
      fade.value = value;
      show();
    },
    warm(on: boolean) {
      warm = on;
      show();
    },
  };
})();
/** How bright the shell of light over the greatsword is, 0..1. It follows the greatsword's own visibility. */
export const setSheath = sheath.set;
/** Show the late models while the game compiles its programs under the loading screen. */
export const warmWeapons = sheath.warm;
