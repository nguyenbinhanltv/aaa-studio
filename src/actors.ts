import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { theme } from "./theme";
import { shade, contact } from "./surfaces";
import { Spring, Recoil } from "./motion";
import { noise } from "./world";
import { springBones, footLocks } from "./secondary";
import { posture } from "./posture";
import { inertia, idleLife, bodyGhosts, feetPin, inertial as rinInertial } from "./rinblend"; // rin C2
import data from "./clips.json";
const V = T.Vector3,
  Q = T.Quaternion;

// Blade arc of one hit in Rin's local frame (three axes: +Z forward, +Y up):
// centre, plane normal, start axis, swept angle, radius and normalized start/end time.
export type Arc = {
  c: number[];
  n: number[];
  a: number[];
  sweep: number;
  r: number;
  t0: number;
  t1: number;
};
export type Strike = {
  hitboxActive: [number, number];
  hitstopMs: number;
  smearStart: number | null;
  smearEnd: number | null;
  vfxSpawn: number;
  distortionPulse: number;
  sfxTrigger: number;
};
type Timeline = {
  duration: number;
  footLocks: [string, number, number][];
  lungeVelocityCurve: number[][];
  strikes: Strike[];
  cues: { name: string; vfxSpawn: number; sfxTrigger: number }[];
};
export let timing: Record<string, Timeline>;
export type ClipEvent = {
  strike?: Strike;
  name: string;
  t: number;
  arc?: Arc;
  scale?: number;
  final?: boolean;
  n?: number;
};
export type ClipInfo = {
  duration: number;
  loop: boolean;
  events: ClipEvent[];
  cancel?: number;
  speed?: number;
  /** Seconds to cross-fade into this clip, where it sets its own. */
  fade?: number;
  root?: { forward: number[]; side: number[] };
};
export type Pose = Exclude<keyof typeof data.clips, "Skill_Echo">;
// Authored in Blender (tools/blender/rin_clips.py) and exported next to the GLB.
export const clipInfo = data.clips as unknown as Record<
  Pose | "Skill_Echo",
  ClipInfo
>;
async function loadTimelines() {
  const response = await fetch("/assets/anim-events.json");
  if (!response.ok) throw Error("Missing animation events");
  timing = await response.json();
  for (const [name, info] of Object.entries(clipInfo)) {
    const data = timing[name];
    if (data.duration !== info.duration)
      throw Error("Stale animation timeline " + name);
    if (info.root) {
      const curve = data.lungeVelocityCurve;
      let distance = 0;
      info.root.forward = curve.map(([, speed], i) => {
        const current = distance;
        distance += (speed * info.duration) / (curve.length - 1);
        return current;
      });
    }
    let i = 0;
    for (const event of [...info.events]) {
      if (event.name === "hit") {
        const strike = data.strikes[i++];
        event.strike = strike;
        event.t = strike.hitboxActive[0];
        if (event.arc)
          info.events.push({ ...event, name: "arc", t: strike.vfxSpawn });
        if (strike.smearStart !== null)
          info.events.push({ ...event, name: "smear", t: strike.smearStart });
      } else {
        const cue = data.cues.find(
          (c) =>
            c.name === event.name && Math.abs(c.sfxTrigger - event.t) < 0.001,
        );
        if (cue) event.t = cue.sfxTrigger;
      }
    }
    info.events.sort((a, b) => a.t - b.t);
  }
}
// Baked root-motion curve: metres travelled along Rin's facing at phase p.
export function travel(name: Pose, p: number) {
  const f = clipInfo[name].root?.forward;
  if (!f) return 0;
  const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1),
    i = Math.min(f.length - 2, Math.floor(x));
  return f[i] + (f[i + 1] - f[i]) * (x - i);
}
export const reach = (name: Pose) => travel(name, 1);
// The same for sideways travel (to her left), which only the side dodges have.
export function drift(name: Pose, p: number) {
  const f = clipInfo[name].root?.side;
  if (!f) return 0;
  const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1),
    i = Math.min(f.length - 2, Math.floor(x));
  return f[i] + (f[i + 1] - f[i]) * (x - i);
}
// Dodges that only move her; the counter is an attack.
export const dodges = new Set<Pose>([
  "Dodge_Forward",
  "Dodge_Back",
  "Dodge_Left",
  "Dodge_Right",
]);
// Free movement: these hand over to each other without a move starting.
const gaits = new Set<Pose>([
  "Run_Start",
  "Run_Loop",
  "Run_Stop",
  "Run_Stop_L",
  "Turn_Pivot_180",
]);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// Afterimages and the spectral Echo share one silhouette shader:
// mode 0 = crimson-black ink, 1 = crystalline hologram, 2 = violet spectre.
const spiritVertex = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN,vV,vW;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vN=normalize(transformedNormal);vV=-mvPosition.xyz;
vW=(modelMatrix*vec4(transformed,1.)).xyz;}`;
const spiritFragment =
  noise +
  `
uniform vec3 tint,edge;uniform float fade,mode,time;
varying vec3 vN,vV,vW;
void main(){
 vec3 n=normalize(vN),e=normalize(vV);
 float f=1.-abs(dot(n,e));
 float nz=fb(vW.xy*6.+vW.z*3.+vec2(0.,time*.5));
 float gone=(1.-fade)*1.15;
 float keep=smoothstep(gone-.1,gone+.03,nz+.08);
 float burn=1.-smoothstep(gone+.03,gone+.2,nz+.08);
 if(keep<.01)discard;
 vec3 glow;float a;
 if(mode<.5){
  glow=tint*(pow(f,3.4)*2.+burn*2.2)+edge*pow(f,7.)*1.2;
  a=.93*min(1.,fade*1.6);
 }else if(mode<1.5||mode>2.5){
  vec3 facet=normalize(cross(dFdx(vW),dFdy(vW)));
  float glint=pow(abs(dot(facet,normalize(vec3(.35,.8,.48)))),9.);
  float scan=.5+.5*sin(vW.y*110.-time*10.);
  glow=edge*(pow(f,1.5)*2.4+.1)+tint*(scan*.22+burn*1.6)+vec3(1.6,1.8,2.4)*glint*.9;
  a=(mode>2.5?.84:.48)*fade;
  if(mode>2.5)glow=glow*.62+vec3(.03,.001,.009);
 }else{
  float mist=fb(vW.xy*3.-vec2(0.,time*1.6));
  glow=edge*(pow(f,1.7)*2.8+mist*.35)+tint*(burn*2.+pow(f,6.)*2.);
  a=.62*fade*(1.-f*.6);
 }
 gl_FragColor=vec4(glow*keep*fade,a*keep);}`;
function spirit(g: T.Object3D, scene: T.Scene) {
  const uniforms = {
    tint: { value: new T.Color() },
    edge: { value: new T.Color() },
    fade: { value: 0 },
    mode: { value: 0 },
    time: { value: 0 },
  };
  // Premultiplied output: the glow adds while alpha lays down the dark body.
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: spiritVertex,
    fragmentShader: spiritFragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.material = mat;
      o.castShadow = false;
      o.frustumCulled = false;
      o.customDepthMaterial = undefined;
    }
  });
  g.visible = false;
  scene.add(g);
  return uniforms;
}
// rin C2: the stages of the light chains, which hand over to each other quickly.
const CHAIN = /^(Katana_)?Combo_\d$|^Sov_Combo_\d$/;
const attacks = new Set<Pose>([
  "Combo_1",
  "Combo_2",
  "Combo_3",
  "Combo_4",
  "Dodge_Counter",
  "Skill_Resonance",
  "Skill_Forte",
  "Ultimate_Liberation",
]);
// The dual-form kit's own cuts (tools/blender/rin_kit_clips.py).
for (const name of Object.keys(data.clips) as Pose[])
  if (
    /^(Sov_(Combo|Air|Lunge|Rise|Maelstrom|Tidefall)|Katana_|Skyrend|Shift_In)/.test(
      name,
    )
  )
    attacks.add(name);
export async function actors(scene: T.Scene) {
  await loadTimelines();
  const [rin, bladeFile, droneFile] = await Promise.all(
    ["hero", "blade", "dummy"].map((n) =>
      loader.loadAsync("/assets/" + n + ".glb"),
    ),
  );
  const model = rin.scene,
    blade = bladeFile.scene,
    drone = droneFile.scene;
  const hero = new T.Group(),
    enemy = new T.Group();
  scene.add(hero, enemy);
  hero.add(model);
  enemy.add(drone);
  const {
    flash: playerFlash,
    secondary,
    rim: playerRim,
    face,
    headRest,
    headTurn,
  } = shade(model);
  const {
    flash: hitFlash,
    flow: hands,
    rim: enemyRim,
    aura,
  } = shade(drone, "tacet");
  const hull: T.Mesh[] = [];
  drone.traverse((o) => o instanceof T.Mesh && hull.push(o));
  const edge = shade(blade, "blade").glow;
  const droneShadow = contact(enemy, 1.52, 0.58);
  // The construct has no skeleton: cutscenes perform it through this control rig,
  // layered over its own hover and recoil (tracks: tools/blender/cam_rig.py).
  const puppet = {
    /** 0 = the rig is ignored, 1 = fully applied. */
    weight: 0,
    position: new V(),
    quaternion: new Q(),
    scale: 1,
    /** Left gauntlet lift, right gauntlet lift, spread. */
    hands: new V(),
    /** Core and crack brightness (1 = normal), phase-two cracks 0..1. */
    power: 1,
    cracks: 0,
    dissolve: 0,
  };
  const puppetQ = new Q(),
    still = new Q();
  contact(hero, 0.68, 0.47);
  const joints = new Map<string, T.Object3D>();
  model.traverse((o) => joints.set(o.name, o));
  const bone = (name: string) => joints.get(name)!;
  // The rig's socket bone points along the blade (bone +Y) with the edge on +X;
  // the sword mesh is modelled along +Z, 3 cm below the grip centre.
  const socket = bone("weapon_socket");
  socket.add(blade);
  blade.position.set(0, 0.03, 0);
  // Blade exports can use either Y or Z as their longitudinal axis.
  const bladeEnd = blade.getObjectByName("blade_tip")!.position;
  blade.quaternion.setFromUnitVectors(
    bladeEnd.clone().normalize(),
    new V(0, 1, 0),
  );
  const hilt = bone("blade_hilt"),
    tip = bone("blade_tip"),
    hips = bone("Hips"),
    chest = bone("Spine2");
  const leftFoot = contact(hero, 0.234, 0.68),
    rightFoot = contact(hero, 0.234, 0.68);
  const liftSpring = new Spring(),
    handL = new Spring(),
    handR = new Spring(),
    spread = new Spring(),
    stun = new Spring(),
    glow = new Spring(0.32);
  let prevAngle = Math.PI;
  // Physical hit reaction on the construct: shove away from Rin, sideways sway, rim flash.
  const shove = new Recoil(230, 13),
    sway = new Recoil(190, 11),
    rimTint = new T.Color(),
    droneBase = drone.position.clone(),
    heroTint = new T.Color();
  let rimAmount = 0,
    heroRim = 0;
  function knock(
    weight: number,
    lateral: number,
    color: T.ColorRepresentation,
  ) {
    shove.kick(weight * 4.4);
    sway.kick(lateral * weight * 2.6);
    rimAmount = Math.min(0.95, 0.42 + weight * 0.5); // vfx-r28: a softer rim (was min(1.6, 0.75 + 0.9 w): the construct glared white)
    rimTint.set(color);
  }
  function hurt(color: T.ColorRepresentation) {
    heroRim = 1;
    heroTint.set(color);
  }

  // ---- AnimationMixer -------------------------------------------------------
  const mixer = new T.AnimationMixer(model);
  type Layer = { action: T.AnimationAction; w: number; from: number };
  const bank2 = new Map<string, Layer[]>();
  const upper =
    /^(Spine1|Spine2|Neck|Head|LeftShoulder|LeftArm|LeftForeArm|LeftHand)/;
  let gesture: T.AnimationAction | null = null;
  for (const clip of rin.animations) {
    // Root travel is applied to the hero group from the baked curve instead.
    clip.tracks = clip.tracks.filter((t) => t.name !== "Root.position");
    if (clip.name === "Skill_Echo") {
      // Echo is a one-handed command layered over whatever the body is doing.
      clip.tracks = clip.tracks.filter((t) => upper.test(t.name));
      T.AnimationUtils.makeClipAdditive(clip, 0, clip, 60);
      gesture = mixer.clipAction(clip);
      gesture.setLoop(T.LoopOnce, 1);
      continue;
    }
    const info = clipInfo[clip.name as Pose];
    if (!info) continue;
    // One-shots get two instances so a clip can cross-fade into itself.
    const layers = (info.loop ? [clip] : [clip, clip.clone()]).map((c) => {
      const action = mixer.clipAction(c);
      if (info.loop) action.setLoop(T.LoopRepeat, Infinity);
      else {
        action.setLoop(T.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      return { action, w: 0, from: 0 };
    });
    bank2.set(clip.name, layers);
  }
  const active = new Set<Layer>();
  let current: Layer | null = null,
    playing: Pose | null = null,
    token = -1,
    fadeT = 0,
    fadeLen = 0;
  const fadeTime = (from: Pose | null, to: Pose): number =>
    clipInfo[to].fade ??
    (dodges.has(to) || to === "Hit_React" || to === "Parry_Deflect"
      ? 0.045
      : to === "Idle_Graceful"
        ? from === "Run_Loop" || from === "Run_Start"
          ? 0.18
          : 0.12
        : to === "Run_Loop"
          ? // Start and pivot end on the loop's own pose.
            from === "Run_Start" || from === "Turn_Pivot_180"
            ? 0.05
            : 0.13
          : to === "Run_Start"
            ? 0.1
            : to === "Run_Stop" || to === "Run_Stop_L"
              ? 0.11
              : to === "Turn_Pivot_180"
                ? 0.09
                : 0.07);
  // Run and sprint are one gait: the sprint cycle rides along in phase with
  // the run cycle and the two are mixed by ground speed.
  const runLayer = bank2.get("Run_Loop")![0],
    sprintLayer = bank2.get("Sprint_Loop")![0],
    runInfo = clipInfo.Run_Loop,
    sprintInfo = clipInfo.Sprint_Loop;
  function play(name: Pose, p = 0) {
    const layers = bank2.get(name)!,
      info = clipInfo[name];
    // A one-shot has two instances so it can cross-fade into itself. Take the
    // one that is not playing: an instance still fading out is at some later
    // frame of the clip, and restarting it would snap that frame back to the
    // first while it still has weight. With both in use, take the fainter.
    const next =
      layers.find((l) => !active.has(l)) ??
      layers.reduce((a, b) =>
        b !== current && (a === current || b.w < a.w) ? b : a,
      );
    for (const l of active) l.from = l.w;
    if (!active.has(next)) {
      next.from = next.w = 0;
      next.action.reset().play();
      active.add(next);
      // A loop can be entered part-way through its cycle.
      if (info.loop) next.action.time = p * info.duration;
    }
    if (!info.loop) next.action.setEffectiveTimeScale(0);
    fadeLen = current ? fadeTime(playing, name) : 0;
    // rin C2: inertial blending plays only the new clip and carries the pose
    // difference over as an offset that dies away (src/rinblend.ts). A chain
    // stage hands over in 60-90 ms; a dodge out of an attack in 0.12 s, its feet
    // held where they were for two frames (rin C2: dodge out of an attack blends in 0.12 s).
    if (rinInertial && current) {
      const chained = CHAIN.test(name) && CHAIN.test(playing ?? ""),
        cut = dodges.has(name) && !!playing && attacks.has(playing);
      blendIn.start(
        cut
          ? 0.12
          : chained
            ? T.MathUtils.clamp(fadeLen, 0.06, 0.09)
            : T.MathUtils.clamp(fadeLen, 0.08, 0.2),
        cut ? 2 : 0,
      );
      fadeLen = 0;
      // rin C2: feet pinned: a dodge out of an attack keeps them two frames; a
      // change into or between gaits keeps the ones on the ground two frames
      // and lets go over two more.
      if (cut) pin.start(2, 0, hero.position.y, false);
      else if (gaits.has(name) || name === "Idle_Graceful" || name === "Run_Stop" || name === "Run_Stop_L" || name === "Walk_Stop")
        pin.start(2, 2, hero.position.y, true);
    }
    fadeT = 0;
    current = next;
    playing = name;
  }
  function command() {
    gesture?.reset().play();
  }

  // ---- Afterimages ----------------------------------------------------------
  const ghosts = Array.from({ length: 5 }, () => {
    const g = clone(model),
      uniforms = spirit(g, scene),
      pairs: [T.Object3D, T.Object3D][] = [];
    model.traverse((o) => {
      if (o instanceof T.Bone) pairs.push([o, g.getObjectByName(o.name)!]);
    });
    return { g, uniforms, pairs, life: 0, max: 1 };
  });
  let ghostAt = 0;
  // Freeze Rin's exact current pose as a fading silhouette.
  function imprint(
    mode = 0,
    seconds = 0.42,
    tint?: T.ColorRepresentation,
    at: T.Vector3 = hero.position,
  ) {
    // rin C2: with the new bodies on, the ghost is the body she wears.
    const a = worn
      ? worn.ghosts.take(worn.pick(), ghostShift.subVectors(at, hero.position))
      : ghosts[ghostAt++ % ghosts.length];
    if (!worn) {
      a.g.position.copy(at);
      a.g.quaternion.copy(hero.quaternion);
      for (const [from, to] of a.pairs) {
        to.position.copy(from.position);
        to.quaternion.copy(from.quaternion);
      }
    }
    a.g.visible = true;
    a.life = a.max = seconds;
    a.uniforms.mode.value = mode;
    a.uniforms.tint.value.set(tint ?? theme.core);
    a.uniforms.edge.value.set(
      mode === 3 ? theme.core : mode ? "#9ad8ff" : theme.edge,
    );
  }
  const phantom = drone.clone(true),
    spectre = spirit(phantom, scene);
  spectre.mode.value = 2;
  // rin C2: afterimage pools for the worn bodies, set by reghost().
  let worn: { ghosts: ReturnType<typeof bodyGhosts>; pick: () => number } | null =
      null,
    fading = ghosts;
  const ghostShift = new V();
  function warm(on: boolean) {
    for (const a of fading) {
      a.g.visible = on;
      a.uniforms.fade.value = on ? 0.6 : 0;
      a.life = 0;
    }
    phantom.visible = on;
    spectre.fade.value = on ? 0.6 : 0;
  }

  const fabricGroup = new T.Group();
  scene.add(fabricGroup);
  const springs = springBones(fabricGroup, bone, secondary.value),
    lock = footLocks(bone),
    pose = posture(bone, hero, model);
  // rin C2: inertial blending over every bone a clip turns, and the idle gesture.
  const turnedBones = new Set<string>();
  for (const c of rin.animations)
    for (const t of c.tracks)
      if (t.name.endsWith(".quaternion") && joints.has(t.name.slice(0, -11)))
        turnedBones.add(t.name.slice(0, -11));
  const blendIn = inertia(
      [...turnedBones].map((n) => bone(n)),
      bone("Hips"),
    ),
    life = idleLife(bone),
    pin = feetPin(bone); // rin C2: feet pinned
  // The bones those layers turn, each with the pose the clips last gave it.
  const posed = [
    "Hips",
    "Spine1",
    "Spine2",
    "Neck",
    "Head",
    ...["Left", "Right"].flatMap((s) => [s + "UpLeg", s + "Leg", s + "Foot"]),
  ].map((n) => [bone(n), bone(n).quaternion.clone()] as const);
  // What gameplay asks of the procedural layers (see posture.ts).
  const layers = {
    look: new V(),
    lookWeight: 0,
  };
  let time = 0,
    worldTime = 0;
  const origin = new V(),
    worldQ = new Q(),
    velocity = new V(),
    lastAt = new V(),
    headQ = new Q(),
    turned = new T.Matrix4();
  // The head at rest, for the face shader: where the quantized vertices really
  // are, and how far the head has turned from that pose.
  const headBone = bone("Head");
  const headRestInv = new Q();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const i = o.skeleton.bones.indexOf(headBone as T.Bone);
    if (i < 0) return;
    const unmodel = model.matrixWorld.clone().invert();
    headRest.value
      .copy(unmodel)
      .multiply(headBone.matrixWorld)
      .multiply(o.skeleton.boneInverses[i])
      .multiply(o.bindMatrix);
    headRestInv
      .setFromRotationMatrix(unmodel.multiply(headBone.matrixWorld))
      .invert();
  });
  const focus = new Spring();
  let blinkIn = 1.6,
    blink = -1,
    seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // serial changes every time gameplay (re)starts a move, even the same one.
  function animate(
    dt: number,
    name: Pose,
    serial: number,
    p: number,
    speed: number,
    flinch: number,
    broken: boolean,
    // The construct runs on the world's clock, which cutscenes can slow.
    worldDt = dt,
  ) {
    if (playing !== name || token !== serial) {
      play(name, p);
      token = serial;
    }
    const info = clipInfo[name],
      layer = current!;
    if (!info.loop)
      layer.action.time = Math.min(1, Math.max(0, p)) * info.duration;
    const gallop = T.MathUtils.smoothstep(speed, 5, 7.4),
      // Ground covered per cycle, so the feet keep pace with the ground.
      cycles =
        speed /
        T.MathUtils.lerp(
          runInfo.speed! * runInfo.duration,
          sprintInfo.speed! * sprintInfo.duration,
          gallop,
        );
    runLayer.action.setEffectiveTimeScale(
      Math.max(0.6, cycles * runInfo.duration),
    );
    fadeT += dt;
    const u = fadeLen > 0 ? T.MathUtils.smoothstep(fadeT / fadeLen, 0, 1) : 1;
    for (const l of active) {
      l.w = l.from + ((l === layer ? 1 : 0) - l.from) * u;
      l.action.setEffectiveWeight(l.w);
      if (l !== layer && u >= 1) {
        l.action.stop();
        l.w = 0;
        active.delete(l);
      }
    }
    if (!active.has(sprintLayer)) {
      const a = sprintLayer.action,
        w = runLayer.w * gallop;
      if (w > 0) {
        if (!a.isScheduled()) a.reset().play();
        a.time =
          (runLayer.action.time / runInfo.duration) * sprintInfo.duration;
        a.setEffectiveTimeScale(
          Math.max(0.6, cycles * runInfo.duration) *
            (sprintInfo.duration / runInfo.duration),
        );
        a.setEffectiveWeight(w);
        runLayer.action.setEffectiveWeight(runLayer.w - w);
      } else if (a.isScheduled()) a.stop();
    }
    // The mixer writes a bone only when its value changed. On a held pose
    // (hitstop, a clip clamped on its last frame) last frame's lean, look-at and
    // foot IK would still be on the bone and be added a second time, so the
    // clip's own pose goes back first.
    for (const [b, q] of posed) b.quaternion.copy(q);
    life.restore(); // rin C2
    blendIn.restore();
    mixer.update(dt);
    blendIn.apply(dt);
    life.update(
      dt,
      (name === "Idle_Graceful" || name === "Sov_Idle") && speed < 0.05
        ? name === "Sov_Idle"
          ? "sov"
          : "base"
        : "",
    );
    for (const [b, q] of posed) q.copy(b.quaternion);
    time += dt;
    worldTime += worldDt;
    const strike = attacks.has(name);
    const delta = hero.rotation.y - prevAngle;
    prevAngle = hero.rotation.y;
    const angular =
      dt > 0
        ? T.MathUtils.clamp(
            Math.atan2(Math.sin(delta), Math.cos(delta)) / dt,
            -9,
            9,
          )
        : 0;
    // Procedural layers over the clip: lean, drive and look-at, then the feet
    // are put back on the ground and the cloth and hair follow.
    const free = gaits.has(name) ? 1 : 0;
    pose(dt, {
      speed,
      turnRate: angular,
      ground: free * T.MathUtils.smoothstep(speed, 0.5, 3.5),
      free, // rin C2
      dash: name === "Dodge_Forward" ? Math.max(0, 1 - p * 3.2) : 0,
      look: layers.look,
      lookWeight: layers.lookWeight,
    });
    lock(
      dt,
      serial,
      p,
      timing[name].footLocks,
      hero.position.y + 0.052,
      angular,
    );
    pin.update(dt); // rin C2
    hero.getWorldPosition(origin);
    if (dt > 0) {
      velocity.subVectors(origin, lastAt).divideScalar(dt);
      // A cut or a reset is not a gust of wind.
      if (velocity.lengthSq() > 900) velocity.set(0, 0, 0);
      lastAt.copy(origin);
    }
    // Face: she blinks at rest and narrows her eyes as a strike commits.
    const intent =
      name === "Ultimate_Liberation" || name === "Clash_Finisher"
        ? 1
        : name === "Skill_Forte"
          ? 0.9
          : name === "Skill_Resonance" || name === "Dodge_Counter"
            ? 0.65
            : strike || name === "Parry_Deflect"
              ? 0.5
              : name === "Phase2_Brace"
                ? 0.4
                : 0;
    const keen = focus.to(intent, intent > focus.x ? 16 : 3.2, dt);
    blinkIn -= dt;
    if (blinkIn <= 0 && blink < 0 && keen < 0.45) {
      blink = 0;
      // Now and then a quick double blink.
      blinkIn = chance() < 0.18 ? 0.3 : 2.4 + chance() * 3.4;
    }
    let shut = 0;
    if (blink >= 0) {
      blink += dt;
      shut =
        blink < 0.055
          ? blink / 0.055
          : 1 - T.MathUtils.smoothstep(blink, 0.085, 0.2);
      if (blink > 0.2) blink = -1;
    }
    face.value.set(
      Math.max(shut, 0.05 + 0.3 * keen),
      keen,
      T.MathUtils.smoothstep(keen, 0.55, 1) * (0.8 + 0.2 * Math.sin(time * 9)),
      0,
    );
    headBone.getWorldQuaternion(headQ);
    headTurn.value.setFromMatrix4(
      turned.makeRotationFromQuaternion(headQ.multiply(headRestInv)),
    );
    // A performed pose arrives on the cutscene's clock, so the hands track it
    // tightly (and through hitstop) instead of easing after it.
    const pw = puppet.weight,
      hdt = pw > 0 ? Math.max(dt, worldDt) : dt,
      snap = pw > 0 ? 34 : 18;
    hands.value.set(
      time,
      handL.to(
        0.084 * Math.sin(time * 3) + flinch * 0.16 + puppet.hands.x * pw,
        snap,
        hdt,
      ),
      handR.to(
        0.074 * Math.cos(time * 3) - flinch * 0.13 + puppet.hands.y * pw,
        snap,
        hdt,
      ),
      spread.to(
        0.053 * Math.sin(time * 2.2) + flinch * 0.103 + puppet.hands.z * pw,
        pw > 0 ? 30 : 15,
        hdt,
      ),
    );
    aura.value.set(puppet.dissolve, puppet.power, puppet.cracks);
    for (const m of hull) m.castShadow = puppet.dissolve < 0.3;
    droneShadow.visible = puppet.dissolve < 0.45;
    edge.value
      .set(theme.core)
      .multiplyScalar(
        glow.to(
          name === "Ultimate_Liberation" ? 3 : strike ? 1.6 : 0.32,
          14,
          dt,
        ),
      );
    hero.getWorldQuaternion(worldQ);
    const fall = stun.to(broken ? 1 : 0, 16, worldDt);
    drone.position.y = liftSpring.to(
      0.32 + 0.085 * Math.sin(worldTime * 2.2) - flinch * 0.18 - fall * 0.26,
      22,
      worldDt,
    );
    const back = shove.step(worldDt),
      side = sway.step(worldDt);
    // The group faces Rin along local +Z, so recoil pushes toward -Z.
    drone.position.z = droneBase.z - back + puppet.position.z * pw;
    drone.position.x = droneBase.x + side + puppet.position.x * pw;
    drone.position.y += puppet.position.y * pw;
    drone.rotation.x = fall * 0.68 - flinch * 0.42 - back * 1.5;
    drone.rotation.z = flinch * 0.13 - side * 1.1;
    drone.rotation.y = 0;
    if (pw > 0)
      drone.quaternion.premultiply(
        puppetQ.copy(still).slerp(puppet.quaternion, pw),
      );
    drone.scale.setScalar(1 + (puppet.scale - 1) * pw);
    hitFlash.value = flinch * flinch * 0.4; // vfx-r28: the warm body lift at 40%: at full it washed the construct to cream
    // dt is zero during hitstop, so the flash holds for the whole freeze.
    rimAmount *= Math.exp(-worldDt * 13);
    enemyRim.value.copy(rimTint).multiplyScalar(rimAmount);
    heroRim *= Math.exp(-dt * 9);
    playerRim.value.copy(heroTint).multiplyScalar(heroRim * 0.7);
    playerFlash.value = name === "Hit_React" ? 0.52 : 0;
    for (const a of fading)
      if (a.life > 0) {
        a.life -= dt;
        a.uniforms.fade.value = Math.max(0, a.life / a.max);
        a.uniforms.time.value = time;
        if (a.life <= 0) a.g.visible = false;
      }
    spectre.time.value = time;
    if (fabricGroup.visible) springs(dt, velocity, worldQ.invert());
    bone("LeftFoot").getWorldPosition(origin);
    hero.worldToLocal(origin);
    leftFoot.position.set(origin.x, 0.019, origin.z);
    leftFoot.visible = origin.y < 0.21;
    bone("RightFoot").getWorldPosition(origin);
    hero.worldToLocal(origin);
    rightFoot.position.set(origin.x, 0.019, origin.z);
    rightFoot.visible = origin.y < 0.21;
  }
  /** Put the construct's stagger spring straight into (or out of) its slump. */
  function slump(on: boolean) {
    if (on && stun.x < 0.5) liftSpring.reset(liftSpring.x - 0.26);
    stun.reset(on ? 1 : 0);
  }
  // Height of Rin's centre above her standing pose (jumps, hover).
  const height = () =>
    Math.max(0, hips.getWorldPosition(origin).y - hero.position.y - 0.95);
  return {
    model,
    fabricGroup,
    blade,
    clips: rin.animations,
    tone: { flash: playerFlash, rim: playerRim },
    hero,
    enemy,
    drone,
    phantom,
    spectre,
    animate,
    /** The studio: show the playing clip's own pose from the next frame on (no blend left over). */
    snap: blendIn.snap,
    layers,
    /** Phase of the run cycle: 0 = left foot strikes, 0.5 = right. */
    stride: () => runLayer.action.time / runInfo.duration,
    /** Rig QA: the clips the mixer is blending right now, with their weights. */
    blend: () =>
      [...active].map(
        (l) =>
          [l.action.getClip().name, l.w, l.action.time] as [
            string,
            number,
            number,
          ],
      ),
    imprint,
    /** rin C2: dodge afterimages take the outline of the body she wears. */
    reghost(bodies: T.Object3D[], pick: () => number) {
      worn = { ghosts: bodyGhosts(scene, spirit, bodies), pick };
      fading = ghosts.concat(worn.ghosts.all);
    },
    command,
    knock,
    hurt,
    warm,
    height,
    puppet,
    slump,
    hilt,
    tip,
    chest,
    head: bone("Head"),
  };
}
