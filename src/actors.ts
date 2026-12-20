import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { theme } from "./theme";
import { shade, contact } from "./surfaces";
import { Spring, Recoil } from "./motion";
import { noise } from "./world";
import { clipInfo, type Pose } from "./rin04/motion";
export { clipInfo, type Pose, type ClipEvent } from "./rin04/motion";
import { absentRin04 } from "./rin04/absent";
import type { loadRin04 } from "./rin04/player";
const V = T.Vector3,
  Q = T.Quaternion;
export function travel(name: Pose, p: number) {
  const f = clipInfo[name].root?.forward;
  if (!f) return 0;
  const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1),
    i = Math.min(f.length - 2, Math.floor(x));
  return f[i] + (f[i + 1] - f[i]) * (x - i);
}
export const reach = (name: Pose) => travel(name, 1);
// Root yaw of the clip at phase p (radians): the hero turns by it while the clip plays.
export function twist(name: Pose, p: number) {
  const f = clipInfo[name].turn;
  if (!f) return 0;
  const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1),
    i = Math.min(f.length - 2, Math.floor(x));
  return f[i] + (f[i + 1] - f[i]) * (x - i);
}
// The same for sideways travel (to her left), which only the side dodges have.
export function drift(name: Pose, p: number) {
  const f = clipInfo[name].root?.side;
  if (!f) return 0;
  const x = T.MathUtils.clamp(p, 0, 1) * (f.length - 1),
    i = Math.min(f.length - 2, Math.floor(x));
  return f[i] + (f[i + 1] - f[i]) * (x - i);
}
// Dodges that only move her; the counter is an attack.
export const dodges = new Set<Pose>(["Dodge_Forward", "Dodge_Back", "Dodge_Left", "Dodge_Right"]);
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
function spirit(g: T.Object3D, scene: T.Object3D) {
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
/** Studio v2 G9c: a stand-in for one of Rin's joints whose world matrix is always the one `of()` gives now: on a page
 *  that opened without her, the fight's readers (the trail, the impact kit, the camera) keep one object while the joint
 *  behind it changes from the stand-in's (src/rin04/absent.ts) to hers once she loads in the page. Only read (world
 *  position, quaternion); nothing is parented to it. */
class Follower extends T.Object3D {
  constructor(private of: () => T.Object3D) {
    super();
    this.matrixAutoUpdate = false;
  }
  override updateWorldMatrix(updateParents: boolean) {
    const o = this.of();
    o.updateWorldMatrix(updateParents, false);
    this.matrixWorld.copy(o.matrixWorld);
  }
  override updateMatrixWorld() {
    this.updateWorldMatrix(true);
  }
}
type Native = Omit<Awaited<ReturnType<typeof loadRin04>>, "vfx">;
/** `withRin`: Rin is on stage. Her model and effects are a chunk of their own, which the game without her never asks for. */
export async function actors(scene: T.Scene, withRin: boolean) {
  const [first, droneFile] = await Promise.all([
    withRin ? import("./rin04/player").then((m) => m.loadRin04()) : absentRin04(),
    loader.loadAsync("/assets/dummy.glb"),
  ]);
  // Studio v2 G9c: Rin may load in the page later (bringRin below): what is hers can change once.
  let native: Native = first,
    model = native.scene,
    blade = native.relic;
  const drone = droneFile.scene;
  const hero = new T.Group(),
    enemy = new T.Group();
  scene.add(hero, enemy);
  hero.add(model);
  enemy.add(drone);
  hero.add(native.effects);
  let { flash: playerFlash, rim: playerRim } = native.tone;
  const { flash: hitFlash, flow: hands, rim: enemyRim, aura } = shade(drone);
  const hull: T.Mesh[] = [];
  drone.traverse((o) => o instanceof T.Mesh && hull.push(o));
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
  const bone = (name: string) => native.anchors[name];
  // Without her at start-up, the joints the fight keeps are stand-ins that follow whichever of her is on stage.
  const joint = (name: string) => (withRin ? bone(name) : new Follower(() => bone(name)));
  const hilt = joint("blade_hilt"),
    tip = joint("blade_tip"),
    chest = joint("Spine2");
  const leftFoot = contact(hero, 0.234, 0.68),
    rightFoot = contact(hero, 0.234, 0.68);
  const liftSpring = new Spring(),
    handL = new Spring(),
    handR = new Spring(),
    spread = new Spring(),
    stun = new Spring();
  // Physical hit reaction on the construct: shove away from Rin, sideways sway, rim flash.
  const shove = new Recoil(230, 13),
    sway = new Recoil(190, 11),
    rimTint = new T.Color(),
    droneBase = drone.position.clone(),
    heroTint = new T.Color();
  let rimAmount = 0,
    heroRim = 0;
  function knock(weight: number, lateral: number, color: T.ColorRepresentation) {
    shove.kick(weight * 4.4);
    sway.kick(lateral * weight * 2.6);
    rimAmount = Math.min(0.95, 0.42 + weight * 0.5); // vfx-r28: a softer rim (was min(1.6, 0.75 + 0.9 w): the construct glared white)
    rimTint.set(color);
  }
  function hurt(color: T.ColorRepresentation) {
    heroRim = 1;
    heroTint.set(color);
  }
  // ---- Afterimages ----------------------------------------------------------
  const afterimages = (into: T.Object3D) =>
    Array.from({ length: 5 }, () => {
      const g = clone(model),
        uniforms = spirit(g, into),
        pairs: [T.Object3D, T.Object3D][] = [];
      model.traverse((o) => {
        if (o instanceof T.Bone) pairs.push([o, g.getObjectByName(o.name)!]);
      });
      return { g, uniforms, pairs, life: 0, max: 1 };
    });
  let ghosts = afterimages(scene);
  let ghostAt = 0;
  // Freeze Rin's exact current pose as a fading silhouette.
  function imprint(
    mode = 0,
    seconds = 0.42,
    tint?: T.ColorRepresentation,
    at: T.Vector3 = hero.position,
  ) {
    const a = ghosts[ghostAt++ % ghosts.length];
    a.g.position.copy(at);
    a.g.quaternion.copy(hero.quaternion);
    for (const [from, to] of a.pairs) {
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
    }
    a.g.visible = true;
    a.life = a.max = seconds;
    a.uniforms.mode.value = mode;
    a.uniforms.tint.value.set(tint ?? theme.core);
    a.uniforms.edge.value.set(mode === 3 ? theme.core : mode ? "#9ad8ff" : theme.edge);
  }
  const phantom = drone.clone(true),
    spectre = spirit(phantom, scene);
  spectre.mode.value = 2;
  function warm(on: boolean) {
    for (const a of ghosts) {
      a.g.visible = on;
      a.uniforms.fade.value = on ? 0.6 : 0;
      a.life = 0;
    }
    phantom.visible = on;
    spectre.fade.value = on ? 0.6 : 0;
  }

  const fabricGroup = new T.Group();
  scene.add(fabricGroup);
  let time = 0,
    worldTime = 0;
  const origin = new V();
  function animate(
    dt: number,
    name: Pose,
    serial: number,
    p: number,
    _speed: number,
    flinch: number,
    broken: boolean,
    // The construct runs on the world's clock, which cutscenes can slow.
    worldDt = dt,
  ) {
    native.advance(dt, name, serial, p);
    time += dt;
    worldTime += worldDt;
    // A performed pose arrives on the cutscene's clock, so the hands track it
    // tightly (and through hitstop) instead of easing after it.
    const pw = puppet.weight,
      hdt = pw > 0 ? Math.max(dt, worldDt) : dt,
      snap = pw > 0 ? 34 : 18;
    hands.value.set(
      time,
      handL.to(0.084 * Math.sin(time * 3) + flinch * 0.16 + puppet.hands.x * pw, snap, hdt),
      handR.to(0.074 * Math.cos(time * 3) - flinch * 0.13 + puppet.hands.y * pw, snap, hdt),
      spread.to(
        0.053 * Math.sin(time * 2.2) + flinch * 0.103 + puppet.hands.z * pw,
        pw > 0 ? 30 : 15,
        hdt,
      ),
    );
    aura.value.set(puppet.dissolve, puppet.power, puppet.cracks);
    for (const m of hull) m.castShadow = puppet.dissolve < 0.3;
    droneShadow.visible = puppet.dissolve < 0.45;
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
    if (pw > 0) drone.quaternion.premultiply(puppetQ.copy(still).slerp(puppet.quaternion, pw));
    drone.scale.setScalar(1 + (puppet.scale - 1) * pw);
    hitFlash.value = flinch * flinch * 0.4; // vfx-r28: the warm body lift at 40%: at full it washed the construct to cream
    // dt is zero during hitstop, so the flash holds for the whole freeze.
    rimAmount *= Math.exp(-worldDt * 13);
    enemyRim.value.copy(rimTint).multiplyScalar(rimAmount);
    heroRim *= Math.exp(-dt * 9);
    playerRim.value.copy(heroTint).multiplyScalar(heroRim * 0.7);
    playerFlash.value = name === "Hit_React" ? 0.52 : 0;
    for (const a of ghosts)
      if (a.life > 0) {
        a.life -= dt;
        a.uniforms.fade.value = Math.max(0, a.life / a.max);
        a.uniforms.time.value = time;
        if (a.life <= 0) a.g.visible = false;
      }
    spectre.time.value = time;
    bone("LeftFoot").getWorldPosition(origin);
    hero.worldToLocal(origin);
    leftFoot.position.set(origin.x, 0.019, origin.z);
    leftFoot.visible = origin.y < 0.21;
    bone("RightFoot").getWorldPosition(origin);
    hero.worldToLocal(origin);
    rightFoot.position.set(origin.x, 0.019, origin.z);
    rightFoot.visible = origin.y < 0.21;
  }
  /** Studio v2 G9c: Rin loaded in the page takes the stand-in's place (a page that opened without her): her model and
   *  effects join the hero's group, hidden if the stand-in was, and her five afterimages are made again in `slot` (her
   *  item slot, src/core/items.ts). The fight's joints follow her from their next read. */
  async function bringRin(slot: T.Object3D, progress?: (share: number) => void) {
    const next = await import("./rin04/player").then((m) => m.loadRin04(progress));
    const shown = model.visible;
    hero.remove(model, native.effects);
    native = next;
    model = next.scene;
    blade = next.relic;
    model.visible = shown;
    hero.add(model, next.effects);
    ({ flash: playerFlash, rim: playerRim } = next.tone);
    for (const a of ghosts) a.g.removeFromParent();
    ghosts = afterimages(slot);
    return { native: next, afterimages: ghosts.map((a) => a.g) };
  }
  /** Put the construct's stagger spring straight into (or out of) its slump. */
  function slump(on: boolean) {
    if (on && stun.x < 0.5) liftSpring.reset(liftSpring.x - 0.26);
    stun.reset(on ? 1 : 0);
  }
  return {
    get model() {
      return model;
    },
    fabricGroup,
    get blade() {
      return blade;
    },
    get clips() {
      return native.animations;
    },
    hero,
    enemy,
    drone,
    phantom,
    spectre,
    animate,
    /** The studio: the construct comes to rest (hover and hands at the start of their cycle, no recoil, no flash), and the
     *  clock it and the echo's spectre run on starts from 0 again, so a replay run draws them the same every time. */
    rewind() {
      time = worldTime = 0;
      liftSpring.reset(0.32);
      handL.reset(0);
      handR.reset(0.074);
      spread.reset(0);
      stun.reset(0);
      shove.reset();
      sway.reset();
      rimAmount = heroRim = 0;
    },
    /** The studio: show the playing clip's own pose from the next frame on (no blend left over). */
    get native() {
      return native;
    },
    snap: () => native.snap(),
    stride: () => native.stride(),
    blend: () => native.blend(),
    imprint,
    bringRin,

    knock,
    hurt,
    warm,
    height: () => native.height(),
    puppet,
    slump,
    hilt,
    tip,
    chest,
    head: joint("Head"),
  };
}
