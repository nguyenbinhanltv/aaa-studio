// Rin's two bodies and their weapons (public/assets/rin, built by
// tools/blender/rin_forms.py from text-to-3D models).
//
// Neither body has animation of its own. The rig the game has always animated
// (hero.glb) keeps running every clip, blend, lean and foot plant, with its mesh
// hidden; each frame the body on show copies that pose:
//
//   - every bone takes the driver bone's turn away from its own rest pose, so
//     the two rest poses need not agree (the new arms droop a little, the old
//     right leg stands forward);
//   - arms and legs are first lined up with the driver's, so a sword arm points
//     exactly where the clip aimed it;
//   - the hips ride at the driver's height scaled by leg length, and a two-bone
//     solve then puts each ankle over the driver's, so feet neither slide nor
//     sink whatever the proportions.
//
// Weapons take the driver's socket rotation as it is and hang off the new hand
// by the same offset the socket has from the old one.
import {portrait, type Expression} from "./portrait";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const V = T.Vector3,
  Q = T.Quaternion;

/** The hit-flash uniforms Rin's own shader uses, so the new bodies flash with it. */
import { boneSpringChains, type BoneChainSpec } from "./secondary";
import { live } from "./rinblend"; // rin C2
// rin C2: the Sovereign cape hangs past the pauldron: one capsule over each
// shoulder keeps it outside. Off in the showcase (which wears the old body anyway).
const PAULDRON = [
  ["LeftShoulder", "LeftArm", 0.075],
  ["RightShoulder", "RightArm", 0.075],
] as const;
import { forge } from "./weaponkit";
import { dressRinWeapons, handOff } from "./rinweapons";

export type Tone = { flash: { value: number }; rim: { value: T.Color } };
/** vfx-r59: the galaxy suit on both bodies: amount 0..1 (set by src/dualform.ts), time for the twinkle. */
export const galaxy = { amount: { value: 0 }, time: { value: 0 } };

type Sample = { p: T.Vector3; q: T.Quaternion };
type Joint = {
  bone: T.Bone;
  parent: number;
  from: Sample | null;
  /** Driver bone's rotation in model space -> this bone's. */
  k: T.Quaternion;
  restQ: T.Quaternion;
  restP: T.Vector3;
  /** This frame, in model space. */
  q: T.Quaternion;
  p: T.Vector3;
};
type Leg = {
  up: Joint;
  shin: Joint;
  foot: Joint;
  hip: Sample;
  knee: Sample;
  ankle: Sample;
  thigh: T.Vector3;
  calf: T.Vector3;
  l1: number;
  l2: number;
  /** Rest height of this ankle, and of the driver's. */
  rise: number;
  floor: number;
};

const LIMB = /^(Left|Right)(Arm|ForeArm|UpLeg|Leg)$/,
  HAND = /^(Left|Right)Hand/,
  NEXT: Record<string, string> = {
    Arm: "ForeArm",
    ForeArm: "Hand",
    UpLeg: "Leg",
    Leg: "Foot",
  };

const a = new V(),
  b = new V(),
  c = new V(),
  d = new V(),
  one = new V(),
  qa = new Q(),
  qb = new Q(),
  m = new T.Matrix4(),
  unmodel = new T.Matrix4();

/** Cel shading over the model's own PBR maps, a dissolve for the change of
 * form, and the game's hit flash. `side` 1 shows the part of the body the
 * dissolve has reached, -1 the part it has not. */
function toon(
  mesh: T.Mesh,
  tone: Tone,
  look: {
    reveal: { value: number };
    glow: { value: number };
    rim: { value: T.Color };
    edge: { value: T.Color };
    side: number;
    height: number;
    key: string;
  },
) {
  const mat = mesh.material as T.MeshStandardMaterial;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mat.envMapIntensity = 0.6;
  mat.customProgramCacheKey = () => "rinform" + look.key;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      reveal: look.reveal,
      lumen: look.glow,
      rimTint: look.rim,
      veilEdge: look.edge,
      flash: tone.flash,
      rimFlash: tone.rim,
      galaxyOn: galaxy.amount, // vfx-r59
      galaxyTime: galaxy.time,
    });
    s.vertexShader =
      "varying vec3 bindPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n bindPoint=position;",
      );
    s.fragmentShader =
      "varying vec3 bindPoint;uniform float reveal,lumen,flash;uniform vec3 rimTint,veilEdge,rimFlash;\n" +
      "uniform float galaxyOn,galaxyTime; // vfx-r59: the galaxy suit\n float gHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\n float gNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);\n  return mix(mix(mix(gHash(i),gHash(i+vec3(1,0,0)),f.x),mix(gHash(i+vec3(0,1,0)),gHash(i+vec3(1,1,0)),f.x),f.y),\n   mix(mix(gHash(i+vec3(0,0,1)),gHash(i+vec3(1,0,1)),f.x),mix(gHash(i+vec3(0,1,1)),gHash(i+vec3(1,1,1)),f.x),f.y),f.z);}\n float gStars(vec3 p,float s,float keep,float t){vec3 c=floor(p*s),f=fract(p*s)-.5;float h=gHash(c);\n  return step(keep,h)*smoothstep(.3,0.,length(f))*(.55+.45*sin(t*5.+h*60.));}\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
 // The change of form climbs the body, ragged at its edge.
 vec3 cell=floor(bindPoint*64.);
 float veil=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453)*.24+clamp(bindPoint.y/${look.height.toFixed(2)},0.,1.)*.76;
 float line=reveal*1.06-.03;
 if((veil-line)*${look.side.toFixed(1)}>0.)discard;
 float seam=(1.-smoothstep(0.,.05,abs(veil-line)))*step(.001,reveal)*step(reveal,.999);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 vec3 base=diffuseColor.rgb;
 vec3 V=normalize(vViewPosition);
 vec3 keyDir=normalize(mat3(viewMatrix)*vec3(.45,.83,-.28));
 vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-3.,12.,-19.));
 // The generated normal map is busy: the light step reads mostly the surface under it.
 vec3 celN=normalize(mix(nonPerturbedNormal,normal,.4));
 float edge=1.-clamp(dot(normal,V),0.,1.);
 float skin=smoothstep(.1,.24,base.r-base.b)*smoothstep(.45,.7,base.r);
 float lightStep=smoothstep(-.06,.02,dot(celN,keyDir));
 lightStep=mix(lightStep,.42+.58*lightStep,skin);
 vec3 cel=base*mix(vec3(.55,.45,.56),vec3(1.1,1.03,1.02),lightStep);
 vec3 lit=mix(cel,outgoingLight,.3)+reflectedLight.directSpecular*.5;
 // Luminous trim: the saturated cyan and azure of the texture carries its own light.
 float lum=smoothstep(.14,.36,base.b-base.r)*smoothstep(.42,.8,max(base.g,base.b));
 lit+=base*lum*lumen;
 float rim=smoothstep(.44,.88,edge)*smoothstep(-.33,.56,dot(normal,sunDir));
 float crisp=smoothstep(.7,.76,edge)*smoothstep(-.2,.3,dot(normal,sunDir));
 lit+=rimTint*(rim*.5+crisp*.42);
 lit*=1.-.5*smoothstep(.9,.975,edge);
 lit=lit/(1.+.39*lit);
 outgoingLight=lit+vec3(1.48,.48,.21)*flash+rimFlash*(.16+2.6*pow(edge,1.6))+veilEdge*seam*3.;
 if(galaxyOn>.001){ // vfx-r59: the galaxy suit, a window on deep space clinging to her
  vec3 gp=bindPoint;float gt=galaxyTime;
  float n=gNoise(gp*1.6+vec3(0.,gt*.07,0.))*.55 // vfx-r62: body-sized clouds (r59 3.1, 7.3, 16)
   +gNoise(gp*3.7-vec3(gt*.05))*.3+gNoise(gp*9.)*.15;
  vec3 gal=mix(vec3(.004,.006,.035),vec3(.32,.06,.78),smoothstep(.36,.7,n)); // vfx-r60: saturated (r59 .16,.05,.38)
  gal=mix(gal,vec3(.2,.75,1.6),smoothstep(.6,.82,n)); // vfx-r61: brighter clouds (r60 .08,.55,1.3 at .8)
  gal+=vec3(.9,.94,1.)*(gStars(gp,9.,.72,gt)*3.+gStars(gp,3.6,.86,gt*.7)*5.
   +gStars(gp,15.,.75,gt*1.3)*2.5 // vfx-r63: a denser middle layer
  ); // vfx-r62: 11 and 28 cm cells (r61 4.5, 12)
  {vec3 hc=fract(gp*3.6)-.5;gal+=vec3(.5,.7,1.2)*step(.86,gHash(floor(gp*3.6)))*exp(-length(hc)*7.)*1.2;} // vfx-r62: halo
  gal+=vec3(.45,.75,1.3)*(pow(edge,2.6)*1.+smoothstep(.82,.9,edge)*.5);
  outgoingLight=mix(outgoingLight,gal,galaxyOn);
 }
 #include <opaque_fragment>`,
        );
  };
  mat.needsUpdate = true;
}

/** One hair or cloth chain of a body, as tools/blender/rin_forms.py lists them. */
type ChainDef = { group: string; bones: string[]; kind: "hair" | "cloth" };
// How each kind swings. Hair stays close to the head it grows from; cloth hangs,
// trails her travel and is kept off her legs.
const springs = (defs: ChainDef[]): BoneChainSpec[] =>
  defs.map((d) =>
    d.kind === "hair"
      ? {
          bones: d.bones,
          stiffness: live ? (d.group==="HairBack"?196:228) : d.group==="HairBack"?164:208, // rin C2: hair settles
          steady:true, maxTurn:12, carry: live ? 1.5 : undefined, // rin C2
          // rin C2: hair settles: about 0.9 of critical damping (2 * sqrt(stiffness)).
          drag: live ? (d.group==="HairBack"?25:27) : d.group==="HairBack"?10.2:12,
          gravity: 1.5,
          air: 3,
          maxAngle: 0.38,
          radius: 0.02,
          collide: false,
        }
      : {
          bones: d.bones,
          steady:true, maxTurn:14, carry: live ? 1.5 : undefined, // rin C2
          stiffness: d.group.startsWith("Cape") ? 56 : 78,
          drag: d.group.startsWith("Cape") ? 6.4 : 7.8,
          gravity: 5,
          air: d.group.startsWith("Cape") ? 6 : 5,
          maxAngle: d.group.startsWith("Cape") ? 0.8 : 0.95,
          radius: 0.03,
        },
  );

export async function rinForms(o: {
  hero: T.Group;
  /** The animated rig's scene root, a child of `hero`. */
  model: T.Object3D;
  /** The sword and cloth the old body wore: hidden while the new ones are on. */
  blade: T.Object3D;
  fabric: T.Object3D;
  tone?: Tone;
  expression:Expression;
}) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [baseFile, sovFile, katanaFile, greatFile] = await Promise.all(
    [
      "/assets/rin/base.glb",
      "/assets/rin/sovereign.glb",
      // Concept-matched hard-surface weapons (tools/blender/weapons.py).
      "/assets/weapons/rin_katana.glb",
      "/assets/weapons/rin_greatsword.glb",
    ].map((path) => loader.loadAsync(path)),
  );
  // Bodies exported before the chains existed have no list: they stay rigid.
  const chainDefs: Record<string, ChainDef[]> = await fetch(
    "/assets/rin/chains.json",
  )
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  const tone = o.tone ?? {
    flash: { value: 0 },
    rim: { value: new T.Color(0) },
  };
  const reveal = { value: 0 },
    edge = { value: new T.Color("#7fd8ff") };

  // ---- The driver: rest pose from its skin, current pose sampled each frame.
  const skinned: T.SkinnedMesh[] = [];
  o.model.traverse((n) => {
    if (n instanceof T.SkinnedMesh) skinned.push(n);
  });
  const old = skinned[0];
  if (!old) throw new Error("rinForms: the hero has no skinned mesh");
  const rest = new Map<string, Sample>(),
    live = new Map<string, Sample & { node: T.Object3D }>();
  // Rest pose: the rig as it was loaded, before any clip has touched it. (Its
  // skin cannot say: the mesh is quantized, and the transform that undoes that
  // is folded into every inverse bind matrix.) The same fold has to come out
  // of two bones alike, or a clip has already posed the rig.
  o.hero.updateWorldMatrix(true, false);
  o.model.updateMatrixWorld(true);
  unmodel.copy(o.model.matrixWorld).invert();
  const fold: number[][] = [];
  old.skeleton.bones.forEach((bone, i) => {
    const s = { p: new V(), q: new Q() };
    m.multiplyMatrices(unmodel, bone.matrixWorld).decompose(s.p, s.q, one);
    rest.set(bone.name, s);
    if (bone.name === "Hips" || bone.name === "LeftFoot")
      fold.push(m.multiply(old.skeleton.boneInverses[i]).toArray());
  });
  if (
    fold.length === 2 &&
    fold[0].some((v, i) => Math.abs(v - fold[1][i]) > 2e-3)
  )
    console.warn(
      "rinForms: the hero was not in its rest pose when the bodies were bound",
    );
  const track = (name: string) => {
    let s = live.get(name);
    if (!s) {
      const node = o.model.getObjectByName(name);
      if (!node) return null;
      live.set(name, (s = { node, p: new V(), q: new Q() }));
    }
    return s;
  };
  const socket = track("weapon_socket")!,
    grip = track("RightHand")!;

  // ---- One body: its joints in parent-first order, and how each follows.
  function body(scene: T.Group, key: string, side: number, look: number) {
    scene.updateMatrixWorld(true);
    const joints: Joint[] = [],
      at = new Map<string, number>(),
      world = new Map<string, Sample>();
    scene.traverse((n) => {
      if (!(n instanceof T.Bone)) return;
      const w = { p: new V(), q: new Q() };
      n.matrixWorld.decompose(w.p, w.q, one);
      world.set(n.name, w);
    });
    const align = new Map<string, T.Quaternion>();
    for (const [name, w] of world) {
      const hit = LIMB.exec(name);
      if (!hit) continue;
      const next = hit[1] + NEXT[hit[2]],
        mine = world.get(next),
        from = rest.get(name),
        to = rest.get(next);
      if (!mine || !from || !to) continue;
      a.subVectors(mine.p, w.p).normalize();
      b.subVectors(to.p, from.p).normalize();
      align.set(name, new Q().setFromUnitVectors(a, b));
    }
    scene.traverse((n) => {
      if (!(n instanceof T.Bone)) return;
      const w = world.get(n.name)!,
        from = rest.has(n.name) ? track(n.name) : null,
        hand = HAND.exec(n.name),
        turn = align.get(hand ? hand[1] + "ForeArm" : n.name),
        k = new Q();
      if (from) {
        k.copy(rest.get(n.name)!.q).invert();
        if (turn) k.multiply(turn);
        k.multiply(w.q);
      }
      at.set(n.name, joints.length);
      joints.push({
        bone: n,
        parent: n.parent instanceof T.Bone ? at.get(n.parent.name)! : -1,
        from,
        k,
        restQ: n.quaternion.clone(),
        restP: n.position.clone(),
        q: w.q.clone(),
        p: w.p.clone(),
      });
    });
    const joint = (name: string) => joints[at.get(name)!];
    const hips = joint("Hips"),
      hipsRest = world.get("Hips")!.p.clone(),
      hipsRestQ = world.get("Hips")!.q.clone(),
      // The armature node the root bones hang from (identity, as exported).
      rig = hips.bone.parent!,
      unrigQ = rig.getWorldQuaternion(new Q()).invert(),
      unrig = rig.matrixWorld.clone().invert();
    const legs: Leg[] = (["Left", "Right"] as const).map((s) => {
      const up = joint(s + "UpLeg"),
        shin = joint(s + "Leg"),
        foot = joint(s + "Foot");
      return {
        up,
        shin,
        foot,
        hip: track(s + "UpLeg")!,
        knee: track(s + "Leg")!,
        ankle: track(s + "Foot")!,
        thigh: shin.restP.clone().normalize(),
        calf: foot.restP.clone().normalize(),
        l1: world.get(s + "Leg")!.p.distanceTo(world.get(s + "UpLeg")!.p),
        l2: world.get(s + "Foot")!.p.distanceTo(world.get(s + "Leg")!.p),
        rise: world.get(s + "Foot")!.p.y,
        floor: rest.get(s + "Foot")!.p.y,
      };
    });
    const span = (s: string) =>
      rest.get(s + "UpLeg")!.p.distanceTo(rest.get(s + "Leg")!.p) +
      rest.get(s + "Leg")!.p.distanceTo(rest.get(s + "Foot")!.p);
    const stride = (legs[0].l1 + legs[0].l2) / span("Left");
    const hand = joint("RightHand");
    // The off hand: when the driver has both hands on the grip, this body's left
    // wrist keeps the driver's wrist-to-wrist offset, whatever its arm lengths.
    const arm = {
      up: joint("LeftArm"),
      fore: joint("LeftForeArm"),
      hand: joint("LeftHand"),
      shoulder: track("LeftArm")!,
      elbow: track("LeftForeArm")!,
      wrist: track("LeftHand")!,
      upper: joint("LeftForeArm").restP.clone().normalize(),
      lower: joint("LeftHand").restP.clone().normalize(),
      l1: world.get("LeftForeArm")!.p.distanceTo(world.get("LeftArm")!.p),
      l2: world.get("LeftHand")!.p.distanceTo(world.get("LeftForeArm")!.p),
    };
    const reachTo = new V();
    // Hair and cloth chains of this body that its file lists and its rig has.
    const specs = springs(chainDefs[key] ?? [])
      .map((spec) => ({ ...spec, bones: spec.bones.filter((n) => at.has(n)) }))
      .filter((spec) => spec.bones.length);
    const sway = specs.length
      ? boneSpringChains(
          (name) => joint(name).bone,
          specs,
          live && key === "sovereign" ? PAULDRON : [],
        )
      : null;
    const uniforms = {
      reveal,
      glow: { value: look },
      rim: { value: new T.Color() },
      edge,
      side,
      height: 1.78,
      key,
    };
    let expression:ReturnType<typeof portrait> | undefined;
    let halo: T.Object3D | undefined;
    const haloAt = new V(),
      haloQ = new Q();
    scene.traverse((n) => {
      if (n instanceof T.Mesh) {
        // Sovereign's separate halo shares the source material but has no morph attributes.
        if(n instanceof T.SkinnedMesh)n.material=n.material.clone();
        toon(n, tone, uniforms);
        if(n instanceof T.SkinnedMesh)expression=portrait(n,joint("Head").bone,key,o.expression)
      }
      if (n.name === "Halo") {
        halo = n;
        haloAt.copy(n.position);
        haloQ.copy(n.quaternion);
      }
    });

    function follow() {
      for (const j of joints) {
        const up = j.parent < 0 ? null : joints[j.parent];
        if (j.from) j.q.multiplyQuaternions(j.from.q, j.k);
        else if (up) j.q.multiplyQuaternions(up.q, j.restQ);
      }
      // Hips: the driver's travel from rest, its height scaled to these legs.
      const from = hips.from!,
        home = rest.get("Hips")!.p;
      hips.p.set(
        hipsRest.x + from.p.x - home.x,
        hipsRest.y + (from.p.y - home.y) * stride,
        hipsRest.z + from.p.z - home.z,
      );
      for (const j of joints) {
        const up = j.parent < 0 ? null : joints[j.parent];
        if (up) j.p.copy(j.restP).applyQuaternion(up.q).add(up.p);
      }
      for (const leg of legs) {
        // Ankle over the driver's ankle, as high off the floor as the driver's is.
        const h = leg.up.p;
        a.copy(leg.ankle.p)
          .setY(leg.rise + leg.ankle.p.y - leg.floor)
          .sub(h);
        const far = Math.min(a.length(), (leg.l1 + leg.l2) * 0.999),
          near = Math.max(far, Math.abs(leg.l1 - leg.l2) + 1e-3);
        a.normalize();
        // The knee bends the way the driver's does.
        b.subVectors(leg.ankle.p, leg.hip.p).normalize();
        c.subVectors(leg.knee.p, leg.hip.p);
        c.addScaledVector(b, -c.dot(b));
        c.addScaledVector(a, -c.dot(a));
        if (c.lengthSq() < 1e-8) c.set(0, 0, 1).addScaledVector(a, -a.z);
        c.normalize();
        const along =
            (leg.l1 * leg.l1 + near * near - leg.l2 * leg.l2) / (2 * near),
          out = Math.sqrt(Math.max(0, leg.l1 * leg.l1 - along * along));
        // d = knee, a = ankle, both from the hip.
        d.copy(a).multiplyScalar(along).addScaledVector(c, out);
        a.multiplyScalar(near);
        b.copy(leg.thigh).applyQuaternion(leg.up.q);
        leg.up.q.premultiply(qa.setFromUnitVectors(b, c.copy(d).normalize()));
        b.copy(leg.calf).applyQuaternion(leg.shin.q);
        leg.shin.q.premultiply(
          qa.setFromUnitVectors(b, c.subVectors(a, d).normalize()),
        );
      }
      const held =
        1 -
        T.MathUtils.smoothstep(arm.wrist.p.distanceTo(socket.p), 0.26, 0.36);
      if (held > 1e-3) {
        const shoulder = arm.up.p;
        reachTo.copy(hand.p).add(arm.wrist.p).sub(grip.p);
        a.copy(arm.hand.p).lerp(reachTo, held).sub(shoulder);
        const far = Math.min(a.length(), (arm.l1 + arm.l2) * 0.999),
          near = Math.max(far, Math.abs(arm.l1 - arm.l2) + 1e-3);
        a.normalize();
        // The elbow points the way the driver's does.
        b.subVectors(arm.wrist.p, arm.shoulder.p).normalize();
        c.subVectors(arm.elbow.p, arm.shoulder.p);
        c.addScaledVector(b, -c.dot(b));
        c.addScaledVector(a, -c.dot(a));
        if (c.lengthSq() < 1e-8) c.set(0, -1, 0).addScaledVector(a, a.y);
        c.normalize();
        const along =
            (arm.l1 * arm.l1 + near * near - arm.l2 * arm.l2) / (2 * near),
          out = Math.sqrt(Math.max(0, arm.l1 * arm.l1 - along * along));
        d.copy(a).multiplyScalar(along).addScaledVector(c, out);
        a.multiplyScalar(near);
        b.copy(arm.upper).applyQuaternion(arm.up.q);
        arm.up.q.premultiply(qa.setFromUnitVectors(b, c.copy(d).normalize()));
        b.copy(arm.lower).applyQuaternion(arm.fore.q);
        arm.fore.q.premultiply(
          qa.setFromUnitVectors(b, c.subVectors(a, d).normalize()),
        );
      }
      for (const j of joints) {
        if (!j.from && j.parent >= 0) continue;
        if (j.parent < 0) {
          j.bone.quaternion.multiplyQuaternions(unrigQ, j.q);
          if (j === hips) j.bone.position.copy(j.p).applyMatrix4(unrig);
        } else
          j.bone.quaternion.copy(joints[j.parent].q).invert().multiply(j.q);
      }
    }
    return {
      scene,
      follow,
      expression,
      sway,
      /** How far the off hand is held to the grip, 0..1 (rig QA). */
      held: () =>
        1 -
        T.MathUtils.smoothstep(arm.wrist.p.distanceTo(socket.p), 0.26, 0.36),
      hand,
      hips,
      hipsRest,
      hipsRestQ,
      bone: (name: string) => joint(name).bone,
      uniforms,
      halo: () => halo,
      haloAt,
      haloQ,
    };
  }

  const root = new T.Group();
  root.name = "RinForms";
  o.hero.add(root);
  const base = body(baseFile.scene, "base", -1, 0.9),
    sov = body(sovFile.scene, "sovereign", 1, 1.5);
  base.uniforms.rim.value.set(1, 0.59, 0.27);
  sov.uniforms.rim.value.set(0.42, 0.78, 1.25);
  root.add(base.scene, sov.scene);

  // ---- Weapons. Both are modelled in the socket's own frame.
  const katana = katanaFile.scene.getObjectByName("Katana")!,
    scabbard = katanaFile.scene.getObjectByName("Scabbard")!,
    great = greatFile.scene.getObjectByName("Greatsword")!,
    // Real PBR metal, crystal and lacquer; only the inlays glow (src/weaponkit.ts).
    weaponGlow = { value: 1 };
  for (const w of [katana, scabbard, great]) {
    forge(w, { glow: weaponGlow, tone });
    w.position.set(0, 0, 0);
    w.quaternion.identity();
  }
  // rinweapons: per-vertex finish of the joined primitives, and the charge core.
  dressRinWeapons(katana, scabbard, great);
  root.add(katana, great);
  // The scabbard rides the left hip, mouth forward, closed end down and back.
  {
    const want = new T.Matrix4().compose(
      a.copy(base.hipsRest).add(b.set(0.17, -0.02, 0.1)),
      qa
        .setFromUnitVectors(
          b.set(0, 1, 0),
          c.set(0.1, -0.84, -0.53).normalize(),
        )
        .multiply(qb.setFromAxisAngle(b.set(0, 1, 0), Math.PI / 2)),
      one.set(1, 1, 1),
    );
    // In the hip bone's rest frame (the bodies are already under the hero here,
    // so the scene graph's own matrices would include where she stands).
    m.compose(base.hipsRest, base.hipsRestQ, one.set(1, 1, 1)).invert();
    want
      .premultiply(m)
      .decompose(scabbard.position, scabbard.quaternion, scabbard.scale);
    base.hips.bone.add(scabbard);
  }

  const last = new V(),
    travel = new V();
  let on = true,
    want = 0,
    mix = 0,
    clock = 0,
    warming = false;
  old.visible = false;
  o.blade.visible = false;

  /** 0 = base form, 1 = Sovereign. The change dissolves up the body. */
  function wear(amount: number) {
    want = amount > 0.5 ? 1 : 0;
  }
  function update(dt: number) {
    if (!on) return;
    clock += dt;
    galaxy.time.value = clock; // vfx-r59
    // The second character's module shows the cloth again whenever Rin is on.
    o.fabric.visible = false;
    root.visible = o.model.visible;
    if (!root.visible) return;
    if (!warming)
      mix = Math.max(0, Math.min(1, mix + Math.sign(want - mix) * dt * 2.6));
    reveal.value = mix;
    base.scene.visible = mix < 0.999;
    sov.scene.visible = mix > 0.001;
    katana.visible = scabbard.visible = mix < 0.5;
    great.visible = !katana.visible;
    root.position.copy(o.model.position);
    root.quaternion.copy(o.model.quaternion);
    root.scale.copy(o.model.scale);
    // The driver's pose, in its own model space.
    o.hero.updateWorldMatrix(true, false);
    o.model.updateMatrixWorld(true);
    unmodel.copy(o.model.matrixWorld).invert();
    for (const s of live.values())
      m.multiplyMatrices(unmodel, s.node.matrixWorld).decompose(s.p, s.q, one);
    o.hero.getWorldPosition(a);
    if (dt > 0) travel.subVectors(a, last).divideScalar(dt).clampLength(0, 12);
    last.copy(a);
    for (const form of [base, sov]) {
      if (!form.scene.visible) continue;
      form.follow();
      form.expression?.(dt);
      form.sway?.update(dt, travel);
      form.uniforms.glow.value =
        form === sov ? 1.35 + 0.3 * Math.sin(clock * 2.4) : 0.9;
    }
    const worn = mix >= 0.5 ? sov : base,
      weapon = mix >= 0.5 ? great : katana;
    weapon.position.copy(worn.hand.p).add(socket.p).sub(grip.p);
    weapon.quaternion.copy(socket.q);
    // The greatsword swells into the hand as the form takes hold.
    const grow = mix >= 0.5 ? 0.55 + 0.45 * Math.min(1, (mix - 0.5) * 2.4) : 1;
    weapon.scale.setScalar(grow);
    weaponGlow.value =
      mix >= 0.5 ? 1.15 + 0.25 * Math.sin(clock * 2.4) : 1 + 0.08 * Math.sin(clock * 1.3);
    // rinweapons: the katana gives way to the greatsword along the blade.
    handOff(mix);
    const halo = sov.halo();
    if (halo && sov.scene.visible) {
      halo.position.copy(sov.haloAt);
      halo.position.y += 0.035 + 0.018 * Math.sin(clock * 1.7);
      halo.quaternion
        .copy(sov.haloQ)
        .multiply(qa.setFromAxisAngle(a.set(0, 1, 0), clock * 0.5));
    }
  }
  /** Show everything at once so every program compiles under the loading screen. */
  function warm(show: boolean) {
    warming = show;
    mix = show ? 0.5 : want;
    if (show) {
      update(0);
      katana.visible = scabbard.visible = great.visible = true;
    } else update(0);
  }
  /** Colour of the seam that climbs her when the form changes. */
  function tint(color: T.ColorRepresentation) {
    edge.value.set(color);
  }
  return {
    update,
    wear,
    warm,
    tint,
    /** Which form is on show, 0..1. */
    get mix() {
      return mix;
    },
    root,
    /** rin C2: the two bodies, for afterimages in her current outline. */
    bodies: [base.scene, sov.scene],
    /** Rig QA: where the driver and each body have their hips and ankles. */
    probe() {
      const r = (v: T.Vector3) => v.toArray().map((x) => +x.toFixed(3));
      const names = [
        "Hips",
        "LeftUpLeg",
        "LeftLeg",
        "LeftFoot",
        "RightFoot",
        "RightHand",
      ];
      return {
        rest: Object.fromEntries(names.map((n) => [n, r(rest.get(n)!.p)])),
        live: Object.fromEntries(names.map((n) => [n, r(live.get(n)!.p)])),
        driver: Object.fromEntries(
          names.map((n) => [n, r(live.get(n)!.node.getWorldPosition(new V()))]),
        ),
        base: Object.fromEntries(
          names.map((n) => [n, r(base.bone(n).getWorldPosition(new V()))]),
        ),
        sovereign: Object.fromEntries(
          names.map((n) => [n, r(sov.bone(n).getWorldPosition(new V()))]),
        ),
      };
    },
  };
}
