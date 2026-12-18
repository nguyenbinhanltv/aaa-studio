/**
 * The hard-surface weapons, in the game (first built by tools/blender/weapons.py, now in git history).
 *
 * forge() keeps each GLB material's own PBR values and finishes it by what it
 * is, not by its name: brushed metal (roughness streaks along the blade,
 * stretched highlights), crystal (a thin-film sheen), lacquer and enamel (the
 * clear coat the file carries), matte cord, and the glowing inlays, whose
 * emission alone is strong enough for the bloom and follows a `glow` dial.
 * Every material also takes the hit flash and rim of the character it belongs to.
 *
 * dressQingxiao() puts the new jian and scabbard where Qingxiao's old meshes
 * hang: as children of those nodes, so they keep the bones they ride, their
 * show/hide logic and the clone the Sword Flight deck makes, with no offset and
 * no frame of lag.
 */
import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export type WeaponTone = { flash: { value: number }; rim: { value: T.Color } };
type Kind = "metal" | "crystal" | "glow" | "glass" | "lacquer" | "matte";

const quiet: WeaponTone = { flash: { value: 0 }, rim: { value: new T.Color(0, 0, 0) } };

function kindOf(m: T.MeshStandardMaterial): Kind {
  const e = Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity;
  if (m.transparent) return "glass";
  if (e >= 1.2) return "glow";
  if (e > 0.05) return "crystal";
  if (m.metalness > 0.5) return "metal";
  if (m instanceof T.MeshPhysicalMaterial && m.clearcoat > 0) return "lacquer";
  return "matte";
}

const ENV: Record<Kind, number> = { metal: 1.05, crystal: 1.25, glow: 0.6, glass: 1.0, lacquer: 0.85, matte: 0.5 };

function finish(src: T.MeshStandardMaterial, glow: { value: number }, tone: WeaponTone) {
  const kind = kindOf(src);
  const m = new T.MeshPhysicalMaterial({
    name: src.name,
    color: src.color,
    metalness: src.metalness,
    roughness: src.roughness,
    emissive: src.emissive,
    emissiveIntensity: src.emissiveIntensity,
    transparent: src.transparent,
    opacity: src.opacity,
    depthWrite: !src.transparent,
    side: src.transparent ? T.DoubleSide : T.FrontSide,
    vertexColors: src.vertexColors,
    envMapIntensity: ENV[kind],
    // The Tripo builds carry painted colour and normal maps; each slot reuses them.
    map: src.map,
    normalMap: src.normalMap,
    normalScale: src.normalScale,
    emissiveMap: src.emissiveMap,
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
    aoMap: src.aoMap,
  });
  if (src instanceof T.MeshPhysicalMaterial) {
    m.clearcoat = src.clearcoat;
    m.clearcoatRoughness = src.clearcoatRoughness;
  }
  if (kind === "metal") {
    // Brushed along the length: the UVs run across the section in U and along it in V.
    m.anisotropy = 0.55;
    m.anisotropyRotation = Math.PI / 2;
  }
  if (kind === "crystal") {
    m.iridescence = 0.7;
    m.iridescenceIOR = 1.45;
    m.iridescenceThicknessRange = [240, 460];
  }
  m.customProgramCacheKey = () => "weaponkit-" + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { wkGlow: glow, wkFlash: tone.flash, wkRim: tone.rim });
    s.vertexShader =
      "varying vec3 wkPos;\n" +
      s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n wkPos = position;");
    let f =
      "varying vec3 wkPos;\nuniform float wkGlow, wkFlash;\nuniform vec3 wkRim;\n" +
      "float wkHash(float n){return fract(sin(n)*43758.5453);}\n" +
      s.fragmentShader;
    if (kind === "metal")
      // Fine streaks along the blade (object-space Y), broken every few centimetres.
      f = f.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 float wkLine = wkHash(floor(wkPos.x * 1600.) * 1.7 + floor(wkPos.z * 1600.) * 9.1 + floor(wkPos.y * 9.) * 3.3);
 roughnessFactor = clamp(roughnessFactor * mix(.78, 1.24, wkLine), .04, 1.);`,
      );
    if (kind === "glow" || kind === "crystal")
      f = f.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 float wkGraze = 1. - abs(dot(normal, normalize(vViewPosition)));
 totalEmissiveRadiance *= ${kind === "glow" ? "wkGlow * (1. + .4 * wkGraze * wkGraze)" : "mix(.75, 1.15, clamp(wkGlow - .5, 0., 1.))"};`,
      );
    f = f.replace(
      "#include <opaque_fragment>",
      `float wkEdge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
 outgoingLight += vec3(1.48, .48, .21) * wkFlash + wkRim * (.16 + 2.6 * pow(wkEdge, 1.6));
 #include <opaque_fragment>`,
    );
    s.fragmentShader = f;
  };
  return m;
}

/** Finish every mesh under `root` (see above); materials shared in the file stay shared. */
export function forge(root: T.Object3D, o: { glow: { value: number }; tone?: WeaponTone }) {
  const done = new Map<T.Material, T.Material>();
  root.traverse((n) => {
    if (!(n instanceof T.Mesh)) return;
    const src = n.material as T.MeshStandardMaterial;
    if (!done.has(src)) done.set(src, finish(src, o.glow, o.tone ?? quiet));
    n.material = done.get(src)!;
    n.castShadow = !(n.material as T.Material).transparent;
    n.frustumCulled = false;
  });
  return root;
}

const empty = () => {
  // One triangle of no area: the old node draws nothing, and the ghost and
  // portrait clones of the rig, which copy every mesh, draw nothing for it either.
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(9), 3));
  g.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  return g;
};

function wear(old: T.Mesh, weapon: T.Object3D, frame: T.Matrix4) {
  const rel = old.matrixWorld.clone().invert().multiply(frame);
  weapon.matrixAutoUpdate = false;
  weapon.matrix.copy(rel);
  old.add(weapon);
  old.geometry = empty();
  return rel;
}

const a = new T.Vector3(),
  b = new T.Vector3(),
  x = new T.Vector3(),
  y = new T.Vector3(),
  z = new T.Vector3();

/** The longest and widest axes of a mesh's own geometry, as world directions, and its two ends. */
function span(mesh: T.Mesh) {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!,
    size = box.getSize(new T.Vector3()),
    mid = box.getCenter(new T.Vector3()),
    axes = (["x", "y", "z"] as const).slice().sort((p, q) => size[q] - size[p]),
    long = axes[0],
    wide = axes[1];
  const end0 = mid.clone(),
    end1 = mid.clone();
  end0[long] = box.min[long];
  end1[long] = box.max[long];
  end0.applyMatrix4(mesh.matrixWorld);
  end1.applyMatrix4(mesh.matrixWorld);
  const across = new T.Vector3();
  across[wide] = 1;
  across.transformDirection(mesh.matrixWorld);
  return { end0, end1, across };
}

function frameOf(origin: T.Vector3, along: T.Vector3, across: T.Vector3, scale: number) {
  y.copy(along).normalize();
  x.copy(across).addScaledVector(y, -across.dot(y)).normalize();
  z.crossVectors(x, y);
  return new T.Matrix4().makeBasis(x, y, z).scale(new T.Vector3(scale, scale, scale)).setPosition(origin);
}

/** Lengths of the new jian from its grip centre. */
const JIAN_TIP = 1.11;

/**
 * Hang the jian and scabbard of public/assets/weapons/qingxiao_jian.glb from
 * Qingxiao's old weapon meshes. Call once, before animation, with the rig at
 * rest. `flight` is a clone of the old sword (the Sword Flight deck), dressed
 * the same way. Returns the old sword geometry, which the spectral swords copy.
 */
export function dressQingxiao(o: {
  file: GLTF;
  rig: T.Object3D;
  sword: T.Mesh;
  scabbard: T.Mesh;
  flight?: T.Mesh;
  socket: T.Object3D;
  tip: T.Object3D;
  glow: { value: number };
}) {
  const swordGeo = o.sword.geometry;
  forge(o.file.scene, { glow: o.glow });
  const jian = o.file.scene.getObjectByName("Qingxiao_Sword")!,
    sheath = o.file.scene.getObjectByName("Qingxiao_Scabbard")!;
  // Inside the rig the file's names would shadow its bones and old nodes.
  for (const w of [jian, sheath])
    w.traverse((n) => {
      n.name = "jian." + n.name;
    });
  o.rig.updateMatrixWorld(true);

  // The sword: from the socket (the grip's centre) to the tip bone, its edge
  // across the old blade's width.
  const sock = o.socket.getWorldPosition(new T.Vector3()),
    tip = o.tip.getWorldPosition(new T.Vector3()),
    scale = sock.distanceTo(tip) / JIAN_TIP,
    oldSword = span(o.sword);
  const rel = wear(o.sword, jian, frameOf(sock, a.subVectors(tip, sock), oldSword.across, scale));
  if (o.flight) {
    const copy = jian.clone();
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(rel);
    o.flight.add(copy);
    o.flight.geometry = o.sword.geometry;
  }

  // The scabbard: along the old one, its mouth at the end by the hip socket the
  // old one hangs from (tools/blender/qingxiao.py anchors it near its mouth).
  const s = span(o.scabbard),
    hip = (o.scabbard.parent ?? o.scabbard).getWorldPosition(new T.Vector3()),
    near = s.end1.distanceTo(hip) <= s.end0.distanceTo(hip),
    mouth = near ? s.end1 : s.end0,
    closed = near ? s.end0 : s.end1;
  wear(o.scabbard, sheath, frameOf(mouth, b.subVectors(closed, mouth), s.across, scale));
  return { swordGeo, jian, sheath };
}
