import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { shade, contact } from "../../../../packages/renderer/surfaces";
import { Spring, Recoil } from "../../../../packages/animation/motion";
import { noise } from "../../../../packages/renderer/world";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// The spectral Echo's silhouette shader (mode 2, violet spectre; 0 crimson-black ink and 1 crystalline hologram are
// its other looks).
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
// Where the fight's fixed points stand in the hero's own space (metres): the weapon trail's hilt and tip and the two
// foot shadows. They are where the first fighter's idle pose held them, measured in the game (2026-12-18), and have
// stood still since Qingxiao was the active fighter; her own sword and head come from projects/studio-demo/content/vfx/stringblade.ts.
const AT = {
  hilt: [-0.3968, 1.0087, 0.1609],
  tip: [-0.6891, 0.1743, 1.17],
  leftFoot: [0.1372, 0.019, 0.1495],
  rightFoot: [-0.1225, 0.019, -0.1272],
} satisfies Record<string, [number, number, number]>;
/** The cast around Qingxiao (projects/studio-demo/content/vfx/stringblade.ts puts her in `hero`): the Tacet Construct, the Echo's spectre and the
 *  fight's fixed points. */
export async function actors(scene: T.Scene) {
  const droneFile = await loader.loadAsync("/assets/dummy.glb");
  const drone = droneFile.scene;
  const hero = new T.Group(),
    enemy = new T.Group();
  scene.add(hero, enemy);
  enemy.add(drone);
  const { flash: hitFlash, flow: hands, rim: enemyRim, aura } = shade(drone);
  drone.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = true;
  });
  // Core and cracks at their normal brightness, nothing dissolved.
  aura.value.set(0, 1, 0);
  contact(enemy, 1.52, 0.58);
  contact(hero, 0.68, 0.47);
  const point = (at: [number, number, number]) => {
    const node = new T.Object3D();
    node.position.set(...at);
    hero.add(node);
    return node;
  };
  const hilt = point(AT.hilt),
    tip = point(AT.tip);
  contact(hero, 0.234, 0.68).position.set(...AT.leftFoot);
  contact(hero, 0.234, 0.68).position.set(...AT.rightFoot);
  const liftSpring = new Spring(),
    handL = new Spring(),
    handR = new Spring(),
    spread = new Spring(),
    stun = new Spring();
  // Physical hit reaction on the construct: shove away from the fighter, sideways sway, rim flash.
  const shove = new Recoil(230, 13),
    sway = new Recoil(190, 11),
    rimTint = new T.Color(),
    droneBase = drone.position.clone();
  let rimAmount = 0;
  function knock(weight: number, lateral: number, color: T.ColorRepresentation) {
    shove.kick(weight * 4.4);
    sway.kick(lateral * weight * 2.6);
    rimAmount = Math.min(0.95, 0.42 + weight * 0.5); // vfx-r28: a softer rim (was min(1.6, 0.75 + 0.9 w): the construct glared white)
    rimTint.set(color);
  }
  const phantom = drone.clone(true),
    spectre = spirit(phantom, scene);
  spectre.mode.value = 2;
  function warm(on: boolean) {
    phantom.visible = on;
    spectre.fade.value = on ? 0.6 : 0;
  }

  let time = 0,
    worldTime = 0;
  function animate(
    dt: number,
    flinch: number,
    broken: boolean,
    // The construct runs on the world's clock.
    worldDt = dt,
  ) {
    time += dt;
    worldTime += worldDt;
    hands.value.set(
      time,
      handL.to(0.084 * Math.sin(time * 3) + flinch * 0.16, 18, dt),
      handR.to(0.074 * Math.cos(time * 3) - flinch * 0.13, 18, dt),
      spread.to(0.053 * Math.sin(time * 2.2) + flinch * 0.103, 15, dt),
    );
    const fall = stun.to(broken ? 1 : 0, 16, worldDt);
    drone.position.y = liftSpring.to(
      0.32 + 0.085 * Math.sin(worldTime * 2.2) - flinch * 0.18 - fall * 0.26,
      22,
      worldDt,
    );
    const back = shove.step(worldDt),
      side = sway.step(worldDt);
    // The group faces the fighter along local +Z, so recoil pushes toward -Z.
    drone.position.z = droneBase.z - back;
    drone.position.x = droneBase.x + side;
    drone.rotation.x = fall * 0.68 - flinch * 0.42 - back * 1.5;
    drone.rotation.z = flinch * 0.13 - side * 1.1;
    drone.rotation.y = 0;
    hitFlash.value = flinch * flinch * 0.4; // vfx-r28: the warm body lift at 40%: at full it washed the construct to cream
    // dt is zero during hitstop, so the flash holds for the whole freeze.
    rimAmount *= Math.exp(-worldDt * 13);
    enemyRim.value.copy(rimTint).multiplyScalar(rimAmount);
    spectre.time.value = time;
  }
  return {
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
      rimAmount = 0;
    },
    knock,
    warm,
    hilt,
    tip,
  };
}
