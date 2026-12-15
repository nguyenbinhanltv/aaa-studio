// Rin's dual-form kit. In her base form she plants three sigil blades around
// the arena (Vow, Rift, Tide), marks the target with Gale Scar, and recalls the
// blades in one plunging strike. With a full Resonance Energy bar she takes the
// Sovereign form for twelve seconds: taller, hovering, a greatsword of light
// over her own blade, a moveset that builds Zeal, and at 120 Zeal the Skyrend
// finisher that returns her to base.
//
// main.ts owns the fight; this module only asks it to start a clip, deal a hit
// or flash the frame, through `Host`. Everything drawn here is pooled and built
// once, so nothing allocates or compiles during play.
import * as T from "three";
import "./dualform.css";
import { type Pose, clipInfo } from "./actors";
import { live } from "./rinblend"; // rin C2
import { type impactKit } from "./impact";
import { type effects } from "./fx";
import { type Havoc, SPARK, EMBER, PETAL } from "./havoc";
import { type Key, notice, colors } from "./ui";
import { theme, tempest } from "./theme";
import { rinStorm } from "./sky"; // vfx-r31: her own storm sky (was billows, Qingxiao's)
import { sfx, warmSfx } from "./formsfx";
import { formVfx } from "./formvfx";
import type { Beat, Cutscene } from "./cutscene";
import { RIN_TRANSFORM } from "./rincinematics";
import { rinCine } from "./rinult"; // vfx-r45
import { galaxy } from "./rinforms"; // vfx-r59
import {
  chargeClock,
  echoMaterials,
  echoMeshes,
  lateGeometry,
  rinWeapons,
  setCharge,
  setSheath,
  tintCharge,
  warmWeapons,
} from "./rinweapons";

const V = T.Vector3,
  { clamp, lerp, smoothstep: smooth } = T.MathUtils,
  UP = new V(0, 1, 0);
export const ZEAL = 120,
  FORM_SECONDS = 12,
  BLADE_SECONDS = 20,
  SCAR_MAX = 6;
// D2: Skyrend's black-and-white frames: the post pass's kind, frames held.
// vfx-r53: timed on the clip (0.95 s, r48 0.73 s): white, the strokes inverted, the brush mass, white strokes on
// black, the white line, inverted again.
const INK: [number, number][] = [
  [8, 4],
  [9, 8],
  [7, 9],
  [5, 18],
  [6, 12],
  [9, 6],
];
const SKETCH_HOLD = 0.7; // vfx-r53: the line drawing holds as long as the clip's (0.42)
const INK_LONGER = (57 - 12) / 60 + (SKETCH_HOLD - 0.42); // vfx-r53: seconds later than r44's ink and line drawing, for the hand-back
const HOVER = 0.16,
  GLIDE = 1.45,
  STATURE = 1.18,
  SCAR_SECONDS = 15,
  SCAR_TICK = 3,
  ARENA = 11.4;
type Result = "ok" | "busy" | "no";
type Input = "attack" | "Space" | Key;
// Vow comes from the fourth basic hit, Rift from the heavy, Tide from the skill.
const BLADES = [
  { name: "Vow", buff: "Covenant" },
  { name: "Rift", buff: "Sunder" },
  { name: "Tide", buff: "Stillwater" },
] as const;
// Sovereign basic chain: clip, damage per hit, Zeal per hit.
const CHAIN: [Pose, number, number][] = [
  ["Sov_Combo_1", 1500, 8],
  ["Sov_Combo_2", 1750, 10],
  ["Sov_Combo_3", 2300, 6],
  ["Sov_Combo_4", 3000, 14],
  ["Sov_Combo_5", 3400, 18],
];
// What she is shown doing between moves while she wears the form: the game's
// own states keep their names, only the clip on the rig changes.
const WORN: Partial<Record<Pose, Pose>> = {
  Idle_Graceful: "Sov_Idle",
  Run_Start: "Sov_Glide",
  Run_Loop: "Sov_Glide",
  Walk: "Sov_Glide",
  Sprint_Loop: "Sov_Glide",
  Turn_Pivot_180: "Sov_Glide",
  // rin C2: the glide eases out over its own stop clip (the gown swings on).
  Run_Stop: live ? "Sov_Glide_Stop" : "Sov_Idle",
  Run_Stop_L: live ? "Sov_Glide_Stop" : "Sov_Idle",
  Walk_Start: "Sov_Glide",
  Walk_Stop: live ? "Sov_Glide_Stop" : "Sov_Idle",
  Hit_React: "Sov_Flinch",
};
type Move = { kind: string; clip: Pose; stage: number; count: number };

export type Host = {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  hero: T.Group;
  hilt: T.Object3D;
  tip: T.Object3D;
  chest: T.Object3D;
  target: T.Vector3;
  canvas: HTMLCanvasElement;
  vfx: Havoc;
  kit: Awaited<ReturnType<typeof impactKit>>;
  fx: ReturnType<typeof effects>;
  /** The renderer's bend-field scene; with it the glass shapes refract. */
  distortion?: T.Scene;
  /** The final pass's screen accents (src/render.ts); 0 leaves the image alone. */
  accent?: {
    fringe: { value: number };
    sketch: { value: number };
    white: { value: number };
    storm?: { value: number }; // vfx-r30: the ultimate's storm grade
    glare?: { value: number }; // vfx-r36: the cyan colour return
    soft?: { value: number }; // vfx-r45: the soft edge
    bloom?: { value: number }; // vfx-r45: bloom boost
  };
  /** Play one of her sequences through the game's cutscene director. */
  play?: (
    sequence: Cutscene,
    on?: (beat: Beat) => void,
    end?: (skipped: boolean) => void,
  ) => void;
  /** Named beats for the video overlay (src/cutin.ts; rin E), and "stop". */
  cue?: (name: string, index?: number) => void;
  enabled: boolean;
  qa: boolean;
  /** Rin is the fighter on the field. */
  active(): boolean;
  /** A sequence, the pause menu or the victory screen has the controls. */
  busy(): boolean;
  state(): Pose;
  /** Phase of the current clip, 0 when none is playing. */
  p(): number;
  /** May the current clip be left for an attack (false) or a skill (true)? */
  free(skill: boolean): boolean;
  /** Face the target and start a clip: 0 closes the gap, 1 dashes through, 2 stays put. */
  begin(name: Pose, mode?: number): void;
  idle(): void;
  hit(power: number, shred: number, heavy: boolean, hold?: number): void;
  /** Damage with no hitstop or shake, that never finishes the target. */
  erode(n: number): number;
  hp(v?: number): number;
  cd(): Record<Key, number>;
  protect(seconds: number): void;
  frame(kind: number, frames: number): void;
  shake(weight: number): void;
  freeze(seconds: number): void;
  pulse(v: number): void;
  /** The next basic attack continues the base chain at this stage (0-based). */
  chain(stage: number): void;
  drain(): void;
  /** The game's own input path, as a key or the mouse would reach it. */
  press(a: "attack" | Key): void;
  /** Rin's modelled bodies, when loaded: 0 = base form, 1 = Sovereign. With
   * them on, the kit leaves its own greatsword and halo of light off. */
  wear?: (amount: number) => void;
};

const vertexShader = `varying vec2 vUv;varying vec3 vN,vV;
void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  // One program for every shape here; `mode` picks the pattern. With `ink` the
  // same shape is drawn dark and opaque, to sit under its own additive glow.
  fragmentShader = `uniform vec3 a,b;uniform float fade,time,mode,ink,grow;varying vec2 vUv;varying vec3 vN,vV;
// vfx-r38: one ribbon of the sky tear: x its mask, y its lit outer edge. an: angle from the fan's axis,
// t: 0 at the root to 1 at the rim, cen: its angle, w0/w1: half width at root and rim, bend: sweep at the rim, len: its length.
vec2 rib(float an,float t,float cen,float w0,float w1,float bend,float len){float d=an-cen-bend*t*t,hw=mix(w0,w1,smoothstep(0.,.6,t/len))*smoothstep(len,len*.55,t)*(1.-.12*sin(t*8.+cen*9.)); // vfx-r42: a blade, pointed at its tip
 float m=smoothstep(hw,hw-.015,abs(d))*smoothstep(len,len-.2,t+.06*sin(an*37.+cen*5.));
 return vec2(m,m*smoothstep(.035,0.,hw-abs(d))*step(0.,d*sign(cen+.001)));}
void main(){float k=0.;vec3 c=a;float f=1.-abs(dot(normalize(vN),normalize(vV)));
 if(mode<.5){k=pow(f,1.5)*1.5+.14;c=mix(a,b,f);}
 else if(mode<1.5){vec2 p=vUv*2.-1.;float r=length(p),an=atan(p.y,p.x)+time*.55;
  float ring=smoothstep(.03,0.,abs(r-.93))+smoothstep(.018,0.,abs(r-.62))*.7;
  float ticks=step(.5,fract(an*3.8197))*smoothstep(.07,0.,abs(r-.775))*.8;
  float spokes=smoothstep(.05,0.,abs(fract(an*.9549-time*.12)-.5)*r)*step(.2,r)*step(r,.6)*.55;
  k=ring+ticks+spokes+smoothstep(.9,0.,r)*.07;c=mix(a,b,clamp(ring,0.,1.));}
 else if(mode<2.5){k=pow(1.-vUv.y,2.4)*(.2+.8*pow(1.-f,2.))*(.82+.18*sin(vUv.y*46.-time*7.));c=mix(b,a,vUv.y);}
 else if(mode<3.5){float x=abs(vUv.x-.5)*2.,n=sin(vUv.y*61.+sin(vUv.y*17.)*3.)*.5+.5;
  k=(smoothstep(.2+.14*n,0.,x)*1.5+smoothstep(1.,0.,x)*.3)*smoothstep(0.,.07,vUv.y)*smoothstep(1.,.93,vUv.y);
  k*=smoothstep(.95-fade,1.3-fade,n*.5+.5);c=mix(b,a,smoothstep(0.,.5,x));}
 else if(mode<4.5){float x=abs(vUv.x-.5)*2.,core=smoothstep(.14,0.,x);
  k=(smoothstep(1.,.12,x)*.85+core*1.6)*smoothstep(0.,.1,vUv.y)*smoothstep(1.,.9,vUv.y);
  c=mix(mix(a,b,step(.5,vUv.x)),vec3(1.6),core);}
 // vfx-r33: mode 5, the opened sky tear as a fan from its root at the bottom middle.
 // vfx-r38: mode 5 rebuilt: hard-edged ribbons sweeping out of the root, each with a lit outer edge: a thick
 // accent wedge (hot pink to crimson), violet and lavender beside it, dim indigo across, cyan-blue further out.
 else if(mode<5.5){vec2 p=vec2(vUv.x-.5,vUv.y);float r=length(p)+1e-4,an=atan(p.x,p.y),t=clamp(r/.5,0.,1.);
  vec3 crim=vec3(b.r*.5,0.,b.b*.05),hot=vec3(b.r*.85,b.g*.3,b.b*1.2),vio=vec3(b.r*.28,.01,a.b*.6),lav=vec3(b.r*.32,a.g*.2,a.b*.8),
   blu=vec3(a.r*.3+.05,a.g*.15,a.b*.6+.1);
  vec2 R=rib(an,t,-.08,.04,.25,-.08,1.),V1=rib(an,t,-.36,.03,.13,-.3,.85),V2=rib(an,t,-.62,.025,.11,-.55,.7),C1=rib(an,t,-.95,.035,.21,-.85,1.),
   D1=rib(an,t,.16,.02,.1,.15,.8),B1=rib(an,t,.4,.03,.2,.4,.9),C2=rib(an,t,.8,.035,.22,.7,.65);
  float dk=mix(1.,.5,step(-.08-.08*t*t,an)); // the accent in two tones, darker on one side
  c=mix(hot,crim,smoothstep(.05,.35,t))*dk*R.x*1.4+(1.-R.x)*(vio*V1.x*1.1+lav*V2.x+blu*C1.x+vio*.45*D1.x+blu*1.1*B1.x+mix(blu,a,.4)*.8*C2.x);
  c=c*(1.-.5*t)*(.84+.16*sin(an*95.+t*16.-time*3.))+vec3(.9,.95,1.1)*(R.y+V1.y+V2.y+C1.y+B1.y+C2.y)*.95+vec3(1.5)*(exp(-r*38.)*2.4+exp(-r*9.)*.15)
   +mix(vio,blu,smoothstep(.1,1.,abs(an+.1)))*.16*smoothstep(1.5,.2,abs(an+.1))*(1.-t)*(1.-R.x);k=1.; // a faint coloured haze behind them
  if(ink>.5)k=(smoothstep(1.5,.3,abs(an+.1))*.75+max(max(R.x,D1.x),V1.x)*.25)*smoothstep(.5,.12,r);}
 // vfx-r45 (src/rinult.ts): 6 a shaft of light (open tube, dim on its near side), 7 a light sword on a quad
 // (point at u = 1, the hilt end a trail), 9 the void's dome, 10 the void's floor.
 else if(mode<6.5){float fc=1.-f,yy=vUv.y;
  k=.6*pow(fc,2.)*(.9+.1*sin(yy*23.-time*3.+vUv.x*12.))*smoothstep(0.,.12,yy)*smoothstep(1.,.75,yy)*mix(.5,1.4,yy)*(gl_FrontFacing?.4:1.); // vfx-r55: dimmer, softer sides; vfx-r51: soft, no stripes
  k*=.8+.2*sin(yy*40.-time*6.);c=mix(a,vec3(1.3),pow(fc,4.));}
 else if(mode<7.5){float x=vUv.x,yy=abs(vUv.y-.5)*2.;
  float w=mix(.1,.17,smoothstep(.25,.42,x))*smoothstep(1.,.8,x)+.015;
  float body=max(max(step(.24,x)*smoothstep(w,w*.55,yy),smoothstep(.022,0.,abs(x-.24))*step(yy,.6)),step(.13,x)*step(x,.24)*step(yy,.06));
  float halo=exp(-yy*yy*22.)*smoothstep(.1,.35,x)*smoothstep(1.05,.85,x)*.55,trail=smoothstep(0.,.24,x)*step(x,.24)*exp(-yy*yy*300.)*.9;
  k=body*1.7+halo+trail;c=mix(a,vec3(1.45),body);}
 else if(mode<8.5){vec2 p=vUv*2.-1.;float r=length(p)+1e-4,an=atan(p.y,p.x); // vfx-r49: a starburst, rays and a lens streak
  float ray=pow(abs(sin(an*7.+sin(an*3.)*.6)),24.)+pow(abs(sin(an*13.+1.7)),40.)*.7+pow(abs(cos(an*2.)),70.)*1.3;
  k=(ray*smoothstep(1.,.04,r)*(.7+.3*sin(r*9.-time*14.))+exp(-r*7.)*2.4+exp(-r*2.5)*.3+exp(-abs(p.y)*45.)*smoothstep(1.,0.,abs(p.x))*1.1)*smoothstep(1.,.86,r);
  c=mix(a,vec3(1.4),exp(-r*4.));}
 else if(mode>11.5){float g=vUv.y;if(g>grow)discard; // vfx-r56: water-glass, grown up to grow on v
  float front=smoothstep(grow-.05,grow,g)*step(grow,.995),fr=pow(f,2.2);
  float cs=pow(abs(sin(vUv.x*37.7+g*80.-time*3.+sin(g*25.+time*1.3)*2.5)),14.);
  k=fr*1.1+.02+cs*(.12+.45*fr)+front*1.4; // vfx-r58: about half (it burned out under the bloom)
 c=mix(a*.7,vec3(1.25,1.35,1.5),clamp(pow(f,3.)*1.2+front,0.,1.));}
 else if(mode>10.5){float sd=floor(time*9.)+mode*7.,yy=vUv.y; // vfx-r50: a lightning bolt, its path redrawn nine times a second
  float x0=.5+.16*sin(yy*7.+sd)+.07*sin(yy*23.+sd*2.3)+.035*sin(yy*61.+sd*5.1),d=abs(vUv.x-x0);
  float x1=x0+(yy-.55)*.6*step(.55,yy)*sin(sd*1.7),d1=abs(vUv.x-x1-.02*sin(yy*47.+sd))+step(yy,.55);
  k=(smoothstep(.01,0.,d)*2.4+exp(-d*28.)*.55+smoothstep(.007,0.,d1)*1.6+exp(-d1*40.)*.3)*smoothstep(0.,.08,yy)*smoothstep(1.,.9,yy);
  c=mix(a,vec3(1.5),smoothstep(.012,0.,min(d,d1)));}
 else{vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float e=dot(normalize(vN),upv);
  vec3 deep=vec3(.004,.012,.05),top=vec3(.05,.22,.62),col;
  if(mode<9.5){col=mix(deep,top,smoothstep(-.4,.95,e))*.4; // vfx-r54: darker again (r50 .6), so she is the bright thing in it
   float cs=sin(vUv.x*150.+time*.9+sin(vUv.y*40.)*2.)*sin(vUv.y*90.-time*1.2);
   col+=top*.4*smoothstep(.2,1.,e)*pow(max(cs*.5+.5,0.),5.)+vec3(.5,.85,1.)*pow(max(e,0.),10.)*1.4;
   vec2 g=vec2(vUv.x*160.,vUv.y*80.-time*1.5),gi=floor(g);float h=fract(sin(dot(gi,vec2(12.9898,78.233)))*43758.5453);
   col+=vec3(.6,.9,1.)*step(.985,h)*smoothstep(.25,.05,length(fract(g)-.5))*.9;
   vec2 g2=vec2(vUv.x*70.,vUv.y*34.-time*.7),gj=floor(g2);float h2=fract(sin(dot(gj,vec2(39.3,11.7)))*24634.6); // vfx-r48: bubbles, cyan wisps
   col+=vec3(.45,.85,1.)*step(.965,h2)*(smoothstep(.035,0.,abs(length(fract(g2)-.5)-.12))*.4+smoothstep(.12,0.,length(fract(g2)-.5))*.35)*smoothstep(-.3,.3,e); // vfx-r50: smaller, soft-centred
   float m1=sin(vUv.x*90.+sin(vUv.y*55.+time*.5)*2.+sin(vUv.x*23.+vUv.y*31.)*3.)*sin(vUv.y*60.+sin(vUv.x*70.-time*.4)*2.+sin(vUv.y*17.-vUv.x*41.)*3.); // vfx-r52: fainter, less regular; vfx-r51: mottled water all over (r50 one band)
   col+=vec3(.06,.3,.85)*.22*pow(abs(m1),4.)*(.6+.4*sin(vUv.x*7.+vUv.y*11.))*smoothstep(-.5,.4,e)+vec3(.1,.45,1.)*.12*smoothstep(.6,0.,abs(e-.08));}
  else{float q=length(vUv-.5);col=deep*1.4+top*.22*smoothstep(.5,0.,q)*(.6+.4*sin(q*60.-time*2.));}
  gl_FragColor=vec4(col,fade);return;}
 if(ink>.5)gl_FragColor=vec4(a,clamp(k,0.,1.)*fade);else gl_FragColor=vec4(c*k*fade,1.);}`;

export function dualForm(host: Host) {
  const { scene, camera, hero, target, vfx, kit, fx } = host,
    pos = hero.position;
  const time = { value: 0 };
  const shapes = formVfx(scene, time, host.distortion);
  const materials: { m: T.ShaderMaterial; tone: number }[] = [];
  // tone: which pair of palette colours the shape takes (see `tint`).
  function glow(mode: number, tone = 0, ink = false) {
    const m = new T.ShaderMaterial({
      uniforms: {
        a: { value: new T.Color() },
        b: { value: new T.Color() },
        fade: { value: 1 },
        time,
        mode: { value: mode },
        ink: { value: +ink },
        grow: { value: 1 }, // vfx-r56: how much of a growing shape shows, on its v (mode 12)
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: ink ? T.NormalBlending : T.AdditiveBlending,
    });
    materials.push({ m, tone: ink ? 2 : tone });
    return m;
  }
  const dark = new T.MeshBasicMaterial({ color: 0x0b1440 });
  const octa = new T.OctahedronGeometry(1),
    box = new T.BoxGeometry(1, 1, 1),
    flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    plane = new T.PlaneGeometry(1, 1),
    tube = new T.CylinderGeometry(1, 1, 1, 10, 1, true),
    arc = new T.TorusGeometry(1, 0.016, 5, 40, Math.PI * 1.25);
  const add = <O extends T.Object3D>(o: O, parent: T.Object3D = scene) => {
    o.visible = false;
    o.frustumCulled = false;
    parent.add(o);
    return o;
  };
  const cine = rinCine(glow, add); // vfx-r45: void, shaft, light swords, glass blade, lens
  let galaxyAge = -1; // vfx-r59: seconds into the galaxy suit, -1 off
  let dressLater = 0; // vfx-r47: seconds before the Sovereign body may dissolve in (the clip changes at the flash)
  const cineHilt = new V(),
    cineTip = new V();

  // The three sigil blades: an echo of her greatsword standing point-down in a
  // rune ring, under a beacon that shows where it stands from across the arena.
  // `sword` has its origin at the point. Until the model arrives (or if its file
  // is missing) a dark sword inside a shell of light stands in for it.
  const blades = BLADES.map((info, i) => {
    const group = add(new T.Group()),
      sword = new T.Group(),
      shell = glow(0),
      ring = glow(1),
      beam = glow(2);
    group.add(sword);
    const core = new T.Mesh(octa, dark),
      guard = new T.Mesh(box, dark),
      light = new T.Mesh(octa, shell),
      halo = new T.Mesh(flat, ring),
      beacon = new T.Mesh(tube, beam),
      standIn = new T.Group(),
      echoed = echoMaterials(shell.uniforms.fade, time, i * 2.1),
      echo = echoMeshes(echoed);
    core.scale.set(0.055, 0.62, 0.016);
    guard.scale.set(0.27, 0.026, 0.032);
    guard.position.y = 0.4;
    light.scale.set(0.105, 0.68, 0.05);
    standIn.add(core, guard, light);
    standIn.position.y = 1.15;
    standIn.scale.setScalar(1.45);
    materials.push({ m: echoed.ink, tone: 2 }, { m: echoed.light, tone: 0 });
    sword.add(standIn, ...echo);
    halo.scale.setScalar(1.7);
    halo.position.y = 0.035;
    // D2: the beacon kept, but thinner.
    beacon.scale.set(0.022, 7, 0.022);
    beacon.position.y = 3.5;
    group.add(halo, beacon);
    return {
      ...info,
      i,
      group,
      sword,
      standIn,
      echo,
      fades: [shell, ring, beam],
      at: new V(),
      left: 0,
      age: 0,
      // Seconds of flight left once recalled.
      fly: 0,
    };
  });
  lateGeometry("/assets/weapons/rin_echo_blade.glb", (model) => {
    for (const blade of blades) {
      for (const mesh of blade.echo) mesh.geometry = model;
      blade.standIn.visible = false;
    }
  });
  const DOWN = new V(0, -1, 0),
    turned = new T.Quaternion();
  // How full the core of each hand weapon is (src/rinweapons.ts).
  const charge = { katana: 0, great: 0, lit: false, state: "", goal: 0 };
  // Sovereign form dressing: the greatsword over her blade, two ribbons of
  // wind around her, and a rune halo at her back.
  const great = add(new T.Group()),
    greatShell = glow(0),
    ribbonGlow = glow(0, 1),
    haloGlow = glow(1);
  {
    const core = new T.Mesh(octa, dark),
      light = new T.Mesh(octa, greatShell);
    core.scale.set(0.05, 1, 0.014);
    light.scale.set(0.115, 1.06, 0.06);
    great.add(core, light);
  }
  const ribbons = [0, 1].map(() => add(new T.Mesh(arc, ribbonGlow))),
    halo = add(new T.Mesh(plane, haloGlow));
  // Skyrend: the beam across the sky, the cross flare, the scar left in the floor.
  const beamGlow = glow(4, 3),
    beam = add(new T.Mesh(plane, beamGlow)),
    beamInk = add(new T.Mesh(plane, glow(4, 0, true))),
    flareGlow = glow(4, 3),
    flares = [0, 1].map(() => add(new T.Mesh(plane, flareGlow))),
    riftGlow = glow(3),
    rift = add(new T.Mesh(flat, riftGlow)),
    riftInk = add(new T.Mesh(flat, glow(3, 0, true)));
  beamInk.renderOrder = rift.renderOrder = 1;
  beam.renderOrder = 2;
  const riftInkFade = (riftInk.material as T.ShaderMaterial).uniforms.fade,
    beamInkFade = (beamInk.material as T.ShaderMaterial).uniforms.fade;
  // D2: the wire-frame cube that tumbles out of Skyrend's shatter. Made on first
  // use, and only with the kit on: a material made here would take a material id
  // and shift every later one, which reorders the showcase's transparent draws.
  let cubeLine: T.LineBasicMaterial | null = null,
    cube: T.LineSegments | null = null;
  const cubeMesh = () => {
    if (!cube) {
      cubeLine = new T.LineBasicMaterial({
        color: theme.light,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      cube = add(
        new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), cubeLine),
      );
    }
    return cube;
  };
  let cubeLeft = 0;
  // D2: seconds left to hold Transform_In's last pose under the sequence's last
  // shots, and the serial of that clip, so the hold reads as the same clip.
  const held = { left: 0, serial: 0 };
  // D2: screen accents, each a clock that runs out (seconds left, seconds long).
  const accent = { fringe: 0, fringeLen: 1, sketch: 0, sketchLen: 1, white: 0, whiteLen: 1 };
  /** Red and blue pulled apart for a beat (80-120 ms). */
  const fringe = (seconds = 0.1) => {
    accent.fringe = accent.fringeLen = seconds;
  };
  /** The scene as a line drawing, at most 0.6 s. */
  const sketch = (seconds = 0.5) => {
    accent.sketch = accent.sketchLen = Math.min(0.6, seconds);
  };
  /** A white fade that rises and falls. */
  const whiten = (seconds = 0.5) => {
    accent.white = accent.whiteLen = seconds;
  };
  // vfx-r30: the ultimate's storm grade: `want` while the sequence plays, then
  // `after` seconds of a softer hold once colour comes back.
  const storm = { level: 0, want: 0, after: 0 };
  function accents(real: number) {
    const out = host.accent;
    if (!out) return;
    const left = (k: "fringe" | "sketch" | "white") =>
      (accent[k] = Math.max(0, accent[k] - real));
    const f = left("fringe") / accent.fringeLen,
      k = left("sketch"),
      w = left("white") / accent.whiteLen;
    out.fringe.value = f > 0 ? Math.sin(Math.PI * f) : 0;
    out.sketch.value =
      k > 0 ? smooth(accent.sketchLen - k, 0, 0.04) * smooth(k, 0, 0.14) : 0;
    out.white.value = w > 0 ? 0.6 * Math.sin(Math.PI * (1 - w) ** 0.7) : 0;
    storm.after = Math.max(0, storm.after - real);
    const goal = storm.after > 0 ? 0.8 * Math.min(1, storm.after / 0.5) : storm.want;
    storm.level += (goal - storm.level) * (1 - Math.exp(-real * 7));
    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
    // vfx-r36: the cyan lift of the colour return, strongest at the burst, gone with the storm's hold.
    if (out.glare) out.glare.value = storm.after > 0 ? Math.min(1, (0.9 - storm.after) / 0.05) * (storm.after / 0.9) ** 1.6 : 0;
    rinStorm.value = storm.level < 0.004 ? 0 : storm.level; // vfx-r31
    if (out.soft) out.soft.value = cine.soft; // vfx-r45
    if (out.bloom) out.bloom.value = cine.bloom;
  }
  // D2: Rin's own bones, for the hand and face close-ups of her sequences. The
  // first match under the hero is the rig that drives her body.
  const bones: Record<string, T.Object3D | undefined> = {};
  const bone = (name: string) =>
    (bones[name] ??= hero.getObjectByName(name) ?? undefined);

  let tinted = "";
  // Azure Tempest: sky-blue and alabaster over storm indigo, magenta in the
  // sky cleave. Any other palette: its own colours over a near-black of its hue.
  function tint() {
    tinted = theme.core;
    const storm = theme.name === "Azure Tempest",
      ink = storm ? "#0b1440" : "#1c0212",
      accent = storm ? "#ff2f8e" : "#ffd0e0";
    dark.color.set(ink);
    cubeLine?.color.set(theme.light);
    shapes.tint(theme.core, theme.light, theme.edge, ink);
    tintCharge(theme.core, theme.edge, theme.light);
    for (const { m, tone } of materials) {
      const { a, b } = m.uniforms;
      if (tone === 2) a.value.set(ink);
      else if (tone === 3) {
        a.value.set(theme.core).multiplyScalar(2.2);
        b.value.set(accent).multiplyScalar(2.2);
      } else {
        a.value.set(tone ? theme.light : theme.core).multiplyScalar(1.7);
        b.value.set(tone ? theme.edge : theme.light).multiplyScalar(1.9);
      }
    }
  }
  let stormy = true;
  function palette(on: boolean) {
    stormy = on;
    tempest(on && host.enabled);
    colors();
    tint();
    const label = document.getElementById("kitPalette");
    if (label)
      label.textContent =
        "Toggle Palette: " + (on ? "Azure Tempest" : "Havoc Crimson");
  }

  const fresh = () => ({
    // 0 = base, 1 = Sovereign. `left` > 0 with form 0 is the mid-form shift.
    form: 0,
    left: 0,
    zeal: 0,
    energy: 0,
    sta: 100,
    rest: 0,
    scars: 0,
    scarLeft: 0,
    tickIn: 0,
    alt: 0,
    vy: 0,
    air: false,
    glide: false,
    // Seconds of a scripted rise (the rising half of the enhanced heavy).
    lift: 0,
    // Plunge: the height it started from and the seconds until it lands.
    fall: 0,
    fallFrom: 0,
    stasis: 0,
    stage: 0,
    chainLeft: 0,
    // Windows for the follow-ups: heavy stage two, skill stage two.
    heavy2: 0,
    skill2: 0,
    stature: 1,
    buffs: [false, false, false],
    last: "",
  });
  const s = fresh();
  let move: Move | null = null;
  // ?formQA only: hold each impact frame this many frames, so one can be captured.
  const qa = { stretch: 1 };
  // Skyrend's own clock: seconds since it began, and since the cleave landed.
  // beat: the last of Skyrend's beats begun (D2); drawn: when the line drawing began.
  let fin: {
      t: number;
      hit: number;
      frames: number;
      side: number;
      beat: number;
      drawn: number;
      lance: boolean; // vfx-r42: the lance of light and the eye glint have fired
      glint: boolean;
      star: boolean; // vfx-r43: the white star at the wide shot has fired
    } | null = null,
    // D2: seconds left of the white line across the sky before the cut.
    lineLeft = 0,
    riftLeft = 0,
    beamLeft = 0,
    pending: { left: number; run: () => void }[] = [],
    streak = 0;
  const a = new V(),
    b = new V(),
    c = new V(),
    fwd = new V(),
    side = new V(),
    eye = new V(),
    look = new V(),
    quat = new T.Quaternion(),
    aimed = new T.Quaternion(),
    chestAt = new V();
  // Scratch for the effect shapes, so they never disturb a caller's vectors.
  const u1 = new V(),
    u2 = new V(),
    u3 = new V();
  let trailing = false;
  // The clip that carries her into or out of the glide, while it plays.
  let posed: Pose = "Idle_Graceful",
    ease: { clip: Pose; t: number; serial: number } | null = null,
    easeSerial = 0,
    glided = false;
  /** Where the blade on show starts and ends: her own, or the greatsword. */
  function bladeSpan(guard: T.Vector3, point: T.Vector3) {
    host.hilt.getWorldPosition(guard);
    host.tip.getWorldPosition(point);
    u3.subVectors(point, guard);
    const length = u3.length() || 1,
      long = asc() ? Math.max(length, 1.72 * s.stature) : length;
    point.copy(guard).addScaledVector(u3, long / length);
    guard.addScaledVector(u3, (long * 0.2) / length);
  }
  const glintAt = (tip: boolean, size: number, life: number) => {
    bladeSpan(u1, u2);
    shapes.glint(tip ? u2 : u1, size, life);
  };
  // --- D2: the layers of a hit, from the shape library. Each one a job: the
  // large clear arc, the line sigil where it lands, the star on the hit frame,
  // the mark left on the floor. (The trail that hugs the blade is drawn in view.)
  const fq = new T.Quaternion();
  /** A crescent of glass at her chest, a metre and a half ahead, along `dir`. */
  function arcAt(radius: number, roll: number, sweep = 2.1, life = 0.26, gain = 1, ahead = 1.4, dir = fwd) {
    u3.copy(pos)
      .addScaledVector(fwd, ahead - radius * 0.55)
      .setY(1.15 + s.alt);
    shapes.glassArc(u3, dir, radius, sweep, life, roll, gain);
  }
  /** The star on the exact hit frame, on the target. */
  const starAt = (size = 1, h = 1.2) => shapes.star(at(h, u3), size);
  /** A sigil drawn flat on the floor (squares, diamond) or round a point (cage). */
  function sigilAt(kind: "squares" | "diamond" | "cage", p: T.Vector3, size: number, life: number) {
    shapes.sigil(kind, p, size, life);
  }
  /** A sigil standing up and facing the camera. */
  function sigilFacing(kind: "squares" | "diamond", p: T.Vector3, size: number, life: number) {
    fq.copy(camera.quaternion);
    shapes.sigil(kind, p, size, life, fq);
  }
  // vfx-r1: a crescent turned to face the camera. The level arcs above lie in a plane that holds the
  // camera's line of sight (it sits behind her), so on screen they were a sliver. `angle` is the bulge's
  // direction on screen (0 right, PI/2 up), mirrored to her side; the pane is centred between her and
  // the target and passes through her chest.
  const camDir = new T.Vector3(), camSide = new T.Vector3(), camUp = new T.Vector3(), arcDir = new T.Vector3(), arcMid = new T.Vector3();
  function arcFacing(radius: number, angle: number, sweep = 2.1, life = 0.26, gain = 1, h = 1.15, ahead = 1.0, wave = false) { // vfx-r9
    camera.getWorldDirection(camDir);
    camSide.set(-camDir.z, 0, camDir.x).normalize();
    camUp.crossVectors(camSide, camDir).normalize();
    arcDir.copy(camSide).multiplyScalar(Math.cos(angle)).addScaledVector(camUp, Math.sin(angle));
    arcMid.copy(pos).addScaledVector(fwd, ahead).setY(h + s.alt).addScaledVector(arcDir, -radius * 0.62);
    shapes.glassArc(arcMid, arcDir, radius, sweep, life, 0, gain, camDir, wave);
  }
  /** The base chain's own marks, on each hit of Katana_Combo_1-4. */
  function chainMarks(stage: number, first: boolean, near: boolean) {
    aim();
    if (stage === 1) {
      arcFacing(2.3, -0.55, 1.9, 0.26, 1); // vfx-r1
      if (near) starAt(0.7);
    } else if (stage === 2) {
      // Low, near the floor, with a ripple under the target.
      arcFacing(2.5, -1.45, 2.2, 0.26, 1, 0.75); // vfx-r1
      shapes.ripple(at(0, u2), 0.4, 2.6, 0.4);
      if (near) starAt(0.75);
    } else if (stage === 3 && first) {
      // Rising.
      arcFacing(2.2, 1.95, 1.9, 0.28, 1.05, 1.3); // vfx-r1
      if (near) starAt(0.8, 1.5);
    } else if (stage === 3) {
      // The lunge: crystal panes along her path, breaking a quarter second later.
      u2.copy(pos).addScaledVector(fwd, -0.6).setY(0);
      u3.copy(target).addScaledVector(fwd, 1.6).setY(0);
      shapes.panels(u2, u3, 5, 1.05);
      if (near) starAt(0.9);
    } else if (stage === 4) {
      // The finisher of the chain: a sigil under the target, a column of light,
      // a dome, the Vow blade landing (plant) with water at its foot (view).
      sigilAt("squares", at(0.04, u2), 1.9, 0.9);
      vfx.pillar(at(0), 0.2, 7.5, 0.45, theme.light, 0, 0.4); // vfx-r3
      kit.dome(at(0, u2), 2.3, 0.5, theme.edge); // vfx-r3
      arcAt(2.4, -0.35, 2.3, 0.28, 1.1);
      shapes.ripple(at(0, u2), 0.6, 4.2, 0.7);
      if (near) starAt(1.2);
    }
  }
  // A dodge: a square of light under the foot she leaves from.
  function dodgeTile() {
    // vfx-r7: larger and held longer, over a lit floor tile (ref-07).
    u3.copy(pos).addScaledVector(fwd, 0.9).setY(0.04); // vfx-r17: a step ahead, clear of the HUD at the bottom edge
    sigilAt("squares", u3, 0.8, 0.5);
    shapes.floorTile(u3, 0.85, 0.55);
  }
  // Skyrend's sky line: a white hair across the sky that opens at the cut.
  function skyLine(width: number) {
    for (const [mesh, w] of [
      [beam, width],
      [beamInk, width * 1.6],
    ] as const) {
      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 4; // vfx-r33: the hair line (the fan is 5)
      mesh.position.copy(target).setY(5);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.62 * (fin?.side ?? 1));
      mesh.scale.set(w, 90, 1);
    }
  }
  // vfx-r33: the opened tear, a fan from the blow (glow mode 5), `size` metres high, root at the target.
  const fanUp = new T.Vector3();
  let fanSize = 46;
  function fanAt(size: number, open = 1) { // vfx-r38: `open` 0..1 narrows the spread; the cross at the root
    for (const mesh of [beam, beamInk]) {
      (mesh.material as T.ShaderMaterial).uniforms.mode.value = 5;
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(-0.3 * (fin?.side ?? 1));
      fanUp.set(0, 1, 0).applyQuaternion(mesh.quaternion);
      mesh.position.copy(target).setY(1).addScaledVector(fanUp, size * 0.5);
      mesh.scale.set(size * open, size, 1);
    }
    // vfx-r38: a thin white cross of light at the root, horizontal and vertical, facing the lens.
    flares.forEach((flare, i) => {
      flare.position.copy(target).setY(1);
      flare.quaternion.copy(camera.quaternion);
      flare.rotateZ(i ? 0 : Math.PI / 2);
      const g = 1 + 0.9 * clamp(1 - beamLeft / 0.85, 0, 1); // vfx-r42: the cross grows over the tear's hold
      flare.scale.set((i ? 0.07 : 0.11) * g, (i ? 9 : 34) * g, 1);
    });
  }
  let fanOpen = 1; // vfx-r38
  // The stretches of each kit clip in which the blade is cutting, as phases.
  const cuts: Partial<Record<Pose, [number, number][]>> = {};
  function cutting(clip: Pose) {
    let list = cuts[clip];
    if (!list) {
      list = cuts[clip] = [];
      if (/^(Sov_|Katana_|Skyrend|Shift_In)/.test(clip)) {
        const events = clipInfo[clip].events;
        events.forEach((e, i) => {
          if (e.name !== "swing") return;
          const end = events
            .slice(i + 1)
            .find((x) => x.name === "swing" || x.name === "swingEnd");
          list!.push([e.t, end ? end.t : e.t + 0.15]);
        });
      }
    }
    const p = host.p();
    return list.some(([from, to]) => p >= from && p <= to);
  }
  // Anticipation: what gathers before a cut, as its clip begins.
  function gather(clip: Pose) {
    const here = u1.copy(pos).setY(0);
    switch (clip) {
      case "Sov_Combo_4":
        shapes.ripple(here, 3.4, 0.4, 0.38);
        later(0.26, () => glintAt(true, 1, 0.2));
        break;
      case "Sov_Combo_5":
        shapes.ripple(here, 2.6, 0.3, 0.24);
        later(0.1, () => glintAt(false, 0.8, 0.18));
        break;
      case "Sov_Lunge":
        glintAt(false, 0.9, 0.16);
        break;
      case "Sov_Rise":
        shapes.ripple(at(0, u2), 2.4, 0.3, 0.2);
        break;
      case "Sov_Maelstrom":
        shapes.ripple(at(0, u2), 5.4, 0.6, 0.3);
        // D2: a cage closes on the target as she comes in.
        sigilAt("cage", at(1.2, u2), 1.7, 0.42);
        kit.particles.emit(
          at(1.1, u2),
          4.2,
          0.3,
          260,
          true,
          undefined,
          theme.edge,
        );
        break;
      case "Sov_Tidefall":
        shapes.ripple(at(0, u2), 4.6, 0.5, 0.36);
        shapes.glint(at(6.5, u2), 1.8, 0.4);
        break;
      case "Katana_Heavy":
        later(0.14, () => glintAt(false, 0.7, 0.18));
        // D2: a diamond star flashes at the top of the spin.
        later(0.24, () => {
          bladeSpan(u1, u2);
          sigilFacing("diamond", u2, 0.75, 0.24);
          shapes.star(u2, 0.9);
        });
        break;
      case "Katana_Skill":
        // The blade catches the light at the top of the second beat.
        later(0.4, () => glintAt(true, 1.2, 0.2));
        shapes.ripple(here, 2.4, 0.3, 0.4);
        break;
      case "Skyrend":
        shapes.ripple(here, 5, 0.5, 0.9);
        // D2: gone before the quiet beat on her face (from 1.0 s).
        shapes.whirl(here, 1.7, 2.8, 0.95, 1.2, 3, 0.7);
        later(0.75, () => glintAt(true, 2, 0.4));
        break;
    }
  }
  const asc = () => s.form === 1;
  const reach = () => pos.distanceTo(target);
  const aim = () => {
    fwd.subVectors(target, pos).setY(0);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    side.set(fwd.z, 0, -fwd.x);
  };
  const later = (left: number, run: () => void) => pending.push({ left, run });
  const at = (h: number, out = a) => out.copy(target).setY(h);

  // --- Gale Scar: stacks on the target that deal damage on a clock. ---
  function scar(n: number) {
    s.scars = Math.min(SCAR_MAX, s.scars + n);
    s.scarLeft = SCAR_SECONDS;
    if (s.tickIn <= 0) s.tickIn = SCAR_TICK;
    kit.particles.emit(at(1.3), 1.6, 0.5, 60 * n, false, undefined, theme.edge);
  }
  const scarPower = (k: number) => 260 * k * (s.buffs[0] ? 1.5 : 1);
  // One instance of the damage, now. `spend` takes a stack with it.
  function scarHit(spend: boolean) {
    if (!s.scars) return;
    const dealt = host.erode(scarPower(s.scars) * (spend ? 1.8 : 1));
    if (!dealt) return;
    sfx("tick", spend ? 0.8 : 1, spend ? 1 : 0.7);
    shapes.glint(at(1.4, u1), spend ? 0.95 : 0.6, 0.2);
    if (!spend)
      shapes.streak(
        u2.copy(u1).addScaledVector(side, -1.1).setY(1.9),
        u3.copy(u1).addScaledVector(side, 1.1).setY(0.9),
        0.16,
        0.22,
        0.8,
      );
    vfx.emit(EMBER, spend ? 16 : 7, at(1.4), {
      radius: 0.6,
      color: theme.core,
      alt: theme.light,
    });
    if (spend) {
      s.scars--;
      zeal(6);
      fx.ring(at(1.1), 2.4, 0.3, theme.edge);
    }
  }
  // Sunder: the listed hits carry the highest stack count to every target
  // nearby. There is one target in this arena, so for now it renews the mark.
  function spread() {
    if (!s.buffs[1] || !s.scars) return;
    s.scarLeft = SCAR_SECONDS;
    fx.ring(at(0.2), 5.5, 0.45, theme.core);
  }
  function zeal(n: number) {
    if (asc()) s.zeal = Math.min(ZEAL, s.zeal + n);
  }

  // --- Sigil blades. ---
  function plant(i: number) {
    const blade = blades[i];
    aim();
    if (i === 0) blade.at.copy(target).addScaledVector(side, 2.3);
    else if (i === 1)
      blade.at.copy(pos).addScaledVector(fwd, 1.1).addScaledVector(side, -1.9);
    else blade.at.copy(target).addScaledVector(fwd, 2.7);
    blade.at.y = 0;
    if (blade.at.length() > ARENA) blade.at.setLength(ARENA);
    blade.left = BLADE_SECONDS;
    blade.age = blade.fly = 0;
    // D2: water winds up round its foot as it lands, until it goes (view).
    later(0.18, () => blade.left > 0 && !blade.fly && shapes.spiral(blade.at, 0.5, 1.45, i));
    sfx("chime", 1 + i * 0.122, 0.8);
    vfx.pillar(blade.at, 0.2, 5, 0.5, theme.light);
    vfx.rune(a.copy(blade.at).setY(0.05), 1.5, 0.7, theme.core, 1.4);
    vfx.emit(SPARK, 14, a.setY(1.2), { dir: UP, cone: 0.8, speed: [2, 6] }); // vfx-r40: they rise (were all-round)
    notice("Sigil blade · " + blade.name);
  }
  const standing = () => blades.filter((blade) => blade.left > 0 && !blade.fly);

  // --- Form. ---
  function transform() {
    s.form = 1;
    s.left = FORM_SECONDS;
    s.zeal = s.energy = 0;
    s.stage = s.chainLeft = 0;
    // The form's own skill is ready as she takes it.
    host.cd().E = 0;
    // The price of the form: down to half health, unless already below it.
    host.hp(Math.min(host.hp(), 6000));
    host.begin(host.play ? "Transform_In_Cine" : "Transform_In", 2); // vfx-r46: the staged clip with the director
    move = null;
    host.protect(1.1);
    host.pulse(0.5);
    sfx("drop", 1, 1, 0);
    // Anticipation: the floor draws in under her and the wind winds up.
    // vfx-r44: only without the director; the staged sequence draws its own beats.
    if (!host.play) {
    a.copy(pos).setY(0);
    shapes.ripple(a, 4.4, 0.5, 0.62);
    shapes.whirl(a, 1.5, 2.4, 0.95, 1.4, 3, 0.6);
    vfx.rune(a, 3.1, 1.7, theme.core, -1.1);
    kit.particles.emit(
      u1.copy(pos).setY(1.1),
      3.2,
      0.62,
      360,
      true,
      undefined,
      theme.edge,
    );
    // The burst lands on the beat the clip opens her arms.
    later(0.62, () => {
      if (!asc()) return;
      host.freeze(0.08);
      host.pulse(0.9);
      host.shake(0.5);
      a.copy(pos).setY(0.05);
      vfx.pillar(a, 0.38, 6, 0.8, theme.core, 0, 0.6);
      shapes.fracture(a, 3.4, 2.4);
      shapes.ripple(a, 0.6, 6.5, 0.8);
      vfx.glowPool(a, 2.6, 1.8, theme.core);
      vfx.sphere(a.setY(1), 0.4, 3.4, 0.6, theme.edge);
      vfx.shock(a, 1.1);
      kit.vortex(pos, 1.1, 2.8, 0.8, theme.core);
      shapes.glint(u1.copy(a).setY(1.5 + s.alt), 2.6, 0.3);
      vfx.emit(PETAL, 30, a, { up: 3, speed: [2, 6], radius: 0.9 });
      vfx.emit(SPARK, 24, a, { cone: 3.1, speed: [4, 12], color: theme.light });
    });
    } // vfx-r44: end of the no-director effects
    notice("Sovereign form");
    // D2: the staged sequence (src/rincinematics.ts), through the game's director.
    if (host.play) {
      host.protect(3.0); // vfx-r44 (was 1.9)
      held.left = 0; // vfx-r46: Transform_In_Cine runs the whole sequence (r44 held Transform_In's end 2.7 s)
      dressLater = 0.5; // vfx-r52: the Sovereign body dissolves in under the white star (r47 waited for the flash at 2.66)
      host.play(RIN_TRANSFORM, (beat) => {
        if ("cue" in beat) transformBeat(beat.cue);
      });
    }
  }
  // The transformation's beats, as the sequence reaches them.
  function transformBeat(cue: string) {
    if (!asc()) return;
    const head = bone("Head"),
      l = bone("LeftHand"),
      r = bone("RightHand");
    // vfx-r44: rebuilt after the clip's transformation (C:/Users/PC/Videos/1215/1215-1.mp4, 0-2.9 s).
    if (cue === "wrists") {
      cine.room(pos, 2.62); // vfx-r47: the void from the first beat to the white flash
      cine.lens(0.3, 0.6, 2.62); // vfx-r50: half the bloom (her white hair flared)
      // Head bowed, wrists crossed: motes drift in the dark, a point of light at each palm.
      sigilAt("squares", u1.copy(pos).setY(0.04), 1.5, 0.42);
      // vfx-r48: no motes here (they read as confetti over her face); the dome has its own
      if (l && r) {
        shapes.glint(l.getWorldPosition(u1), 0.35, 0.4);
        shapes.glint(r.getWorldPosition(u2), 0.35, 0.4);
      }
    } else if (cue === "brow" && head) {
      // A line of light rising from her brow.
      head.getWorldPosition(u1);
      shapes.streak(u1, u2.copy(u1).setY(u1.y + 3.4), 0.07, 0.34, 1.2);
      shapes.star(u1, 0.5);
    } else if (cue === "wrap") {
      // Deep water closes round her from below; her palms burn at her chest. The world goes to the deep-blue
      // storm grade until the white flash.
      storm.want = 1;
      storm.level = Math.max(storm.level, 0.8);
      cine.lens(0.7, 0.75, 2.22); // vfx-r47: the void starts at the wrists (r45 opened it here)
      shapes.whirl(u1.copy(pos).setY(0.1), 0.75, 2.2, 0.4, 1.6, 3, 0.4);
      // vfx-r49: no closing ring (the clip has none)
      if (l) shapes.glint(l.getWorldPosition(u1), 0.6, 0.25);
    } else if (cue === "star") {
      // A white star bursts from her chest, a ring opening round it.
      host.pulse(0.9);
      vfx.flare(u1.copy(chestAt), theme.light, 200);
      shapes.glint(u1, 3.2, 0.35);
      shapes.star(u1, 2.2);
      cine.burst(u2.copy(chestAt), 3.4, 0.55); // vfx-r49: rays and a lens streak (was a ring)
    } else if (cue === "transform-depth") {
      host.cue?.("transform-depth");
      // A shaft of light from straight above; bubbles and motes rise round her.
      cine.shaft(pos, 1.0); // vfx-r45: a volumetric shaft (was two pillars)
      galaxyAge = 0; // vfx-r59: her body turns to deep space until the swirl
      // vfx-r48: the dome's bubbles rise round her (rinult); no streaking motes or dark embers
    } else if (cue === "swirl") {
      // A rush through a bright cyan swirl.
      shapes.whirl(u1.copy(pos).setY(0.2), 1.3, 3, 0.35, 2.4, 3, 1.6);
      kit.vortex(pos, 0.8, 3.2, 0.4, theme.edge);
      vfx.flare(u2.copy(chestAt), theme.edge, 150);
    } else if (cue === "sword") {
      // The greatsword forms above her raised arm: water-glass shards spray off it, then a star runs to the point.
      charge.lit = true;
      bladeSpan(u1, u2);
      cine.blade(u1, u2, 0.68); // vfx-r45: water-glass grows from hilt to point
      shapes.streak(u1, u2, 0.12, 0.5, 1.4);
      shapes.shards(u3.copy(u1).lerp(u2, 0.5), 14, 2.5, 0.45, 0.18);
      later(0.25, () => {
        if (!asc()) return;
        glintAt(true, 1.6, 0.3);
        shapes.star(u2, 1.1);
      });
    } else if (cue === "flash") {
      // A white flash on the cut back to the arena.
      cine.lens(0.9, 1, 0.14); // vfx-r55: the clip's grey smear at the cut (was two white frames)
      dressLater = 0; // vfx-r47: the body changes under the white flash
      whiten(0.2);
      storm.want = storm.level = 0;
    } else if (cue === "land") {
      // Back in the arena: the floor lights round her in a ring.
      u1.copy(pos).setY(0.05);
      host.shake(0.5);
      vfx.shock(u1, 1.2);
      fx.ring(u1, 6.5, 0.6, theme.edge);
      shapes.ripple(u1, 0.5, 6, 0.6);
      vfx.glowPool(u1, 3.2, 1.2, theme.core);
      vfx.emit(SPARK, 20, u1, { dir: UP, cone: 1.2, speed: [4, 10], color: theme.light });
      // vfx-r49: a burst and a beam straight up as she lands, as the clip
      cine.burst(u2.copy(pos).setY(1.0), 2.8, 0.4);
      shapes.streak(u2.copy(pos).setY(0), u3.copy(pos).setY(14), 0.3, 0.35, 1.6);
    }
  }
  function revert(quiet = false) {
    const was = asc();
    s.form = s.left = s.zeal = 0;
    s.stage = s.chainLeft = s.heavy2 = s.skill2 = s.stasis = s.lift = 0;
    s.glide = false;
    s.buffs.fill(false);
    if (was && !quiet) {
      // She sets down, unless a move of hers is still playing out.
      if (!host.busy() && host.free(true)) host.begin("Transform_Out", 2);
      shapes.ripple(u1.copy(pos).setY(0), 0.5, 3.6, 0.6);
      shapes.glint(u1.setY(1.3), 1.3, 0.26);
      sfx("shift", 0.7, 0.7);
      kit.particles.emit(pos, 2.4, 0.5, 260, false, undefined, theme.light);
      notice("Form ended");
    }
  }
  // Mid-form shift: out to base (the clock stops) or back in (it resumes).
  function shift() {
    const back = !asc();
    s.form = back ? 1 : 0;
    s.glide = false;
    s.stage = back ? 2 : 0;
    s.chainLeft = back ? clipInfo.Shift_In.duration + 0.7 : 0;
    host.begin(back ? "Shift_In" : "Shift_Out", back ? 0 : 2);
    move = back
      ? { kind: "basic", clip: "Shift_In", stage: 2, count: 0 }
      : null;
    if (!back) host.chain(2);
    sfx("shift", back ? 1 : 1.25, 0.9);
    host.pulse(0.4);
    a.copy(pos).setY(1);
    vfx.sphere(a, 0.3, 2.6, 0.35, theme.light);
    shapes.glint(a, 1.3, 0.22);
    shapes.ripple(u1.copy(pos).setY(0), back ? 3 : 0.4, back ? 0.5 : 3, 0.4);
    kit.particles.emit(pos, 2.2, 0.4, 180, false, undefined, theme.edge);
    notice(back ? "Sovereign form · resumed" : "Base form · clock held");
  }
  function spendSta(n: number) {
    if (s.sta < n) {
      notice("Need " + n + " STA");
      return false;
    }
    s.sta -= n;
    s.rest = 0.8;
    return true;
  }
  function start(kind: string, clip: Pose, stage = 1, mode = 0) {
    host.begin(clip, mode);
    move = { kind, clip, stage, count: 0 };
    gather(clip);
    sfx(asc() ? "cleave" : "gust", 1 + stage * 0.04, 0.8);
  }

  // --- Input: null hands the press back to the classic moveset. ---
  function input(k: Input): Result | null {
    if (!host.enabled || !host.active()) return null;
    if (fin) return "busy";
    const state = host.state();
    if (state === "Hit_React") return k === "Shift" ? null : "busy";
    if (k === "Space") {
      if (asc()) {
        if (!s.glide && s.sta < 12) return "no";
        s.glide = !s.glide;
        sfx("gust", s.glide ? 0.8 : 0.65, 0.6);
        return "ok";
      }
      if (s.air || !host.free(true)) return "busy";
      s.air = true;
      s.vy = 8.1;
      host.begin("Jump", 2);
      move = null;
      sfx("gust", 1.3, 0.7);
      fx.kick(pos, 0.7);
      kit.shock(pos, 1.6, 0.3);
      return "ok";
    }
    if (k === "R") {
      if (s.skill2 > 0 && asc()) return skillTwo();
      if (s.left > 0) {
        if (asc() && s.zeal >= ZEAL) return finisher();
        if (!host.free(true)) return "busy";
        shift();
        return "ok";
      }
      if (s.energy < 100) {
        notice("Resonance Energy " + Math.floor(s.energy) + " / 100");
        return "no";
      }
      if (!host.free(true)) return "busy";
      transform();
      return "ok";
    }
    if (k === "F") {
      if (!host.free(true)) return "busy";
      if (!spendSta(20)) return "no";
      s.heavy2 = 0;
      if (asc()) {
        // Tidal lunge; a tap of attack inside the window sends her up after it.
        start("heavy", "Sov_Lunge");
        later(0.3, () => (s.heavy2 = 0.75));
      } else start("heavy", "Katana_Heavy");
      return "ok";
    }
    if (k === "E" && !asc()) {
      // From range the classic dash still closes the distance (and is marked
      // in `strike`). In reach: a falling cut, then the point driven into the floor.
      if (reach() > 3.2) return null;
      if (host.cd().E) return host.cd().E <= 0.18 ? "busy" : "no";
      if (!host.free(true)) return "busy";
      start("skill", "Katana_Skill");
      host.cd().E = 14;
      return "ok";
    }
    if (k === "E" && asc()) {
      if (s.skill2 > 0) return skillTwo();
      if (host.cd().E) return host.cd().E <= 0.18 ? "busy" : "no";
      if (!host.free(true)) return "busy";
      // Stage one: the vortex. It draws the target in and opens stage two.
      start("skill", "Sov_Maelstrom", 1, 2);
      host.cd().E = 14;
      s.skill2 = 2.4;
      sfx("surge", 1, 0.9);
      kit.vortex(target, 2.6, 4.4, 1.1, theme.core);
      vfx.rune(at(0.05), 3.4, 1.2, theme.edge, 2.2);
      notice("Maelstrom");
      return "ok";
    }
    if (k !== "attack") return null;
    if (asc()) {
      if (s.heavy2 > 0) {
        s.heavy2 = 0;
        start("heavy", "Sov_Rise", 2, 2);
        s.lift = 0.72;
        return "ok";
      }
      if (!host.free(false)) return "busy";
      if (s.alt > 0.7) {
        // Two sweeps on the wing; the second lands her.
        const stage = s.stage === 1 && s.chainLeft > 0 ? 2 : 1;
        start("air", stage === 2 ? "Sov_Air_2" : "Sov_Air_1", stage, 2);
        s.stage = stage === 2 ? 0 : 1;
        s.chainLeft = stage === 2 ? 0 : 1.3;
        if (stage === 2) s.glide = false;
        return "ok";
      }
      const stage = s.chainLeft > 0 ? (s.stage % CHAIN.length) + 1 : 1;
      start("basic", CHAIN[stage - 1][0], stage, stage === 5 ? 1 : 0);
      s.stage = stage;
      s.chainLeft = clipInfo[CHAIN[stage - 1][0]].duration + 0.7;
      return "ok";
    }
    if (s.air && s.alt > 0.3 && !s.fall) {
      // Plunge. With blades standing it calls every one of them into the blow.
      const called = standing();
      if (called.length && !spendSta(30)) return "no";
      for (const blade of called) blade.fly = 0.26;
      if (called.length) sfx("chord", 1, 1, 0);
      host.begin("Katana_Plunge", 2);
      move = {
        kind: "plunge",
        clip: "Katana_Plunge",
        stage: 1,
        count: called.length,
      };
      s.fallFrom = s.alt;
      s.fall = 0.3;
      s.vy = 0;
      return "ok";
    }
    return null;
  }
  // A classic move went through: it is no longer one of this kit's.
  function did(k: Input) {
    if (!host.enabled || !host.active()) return;
    move = null;
    if (k === "E") host.cd().E = 14;
    if (k === "attack" || k === "E") sfx("gust", k === "E" ? 0.85 : 1.08, 0.5);
    if (k === "Shift") dodgeTile(); // D2
  }
  function skillTwo(): Result {
    if (!host.free(true) && host.p() < 0.42) return "busy";
    s.skill2 = 0;
    start("skill", "Sov_Tidefall", 2);
    sfx("surge", 0.72, 1);
    notice("Tidefall");
    return "ok";
  }
  function finisher(): Result {
    if (!host.free(true) && host.p() < 0.4) return "busy";
    fin = { t: 0, hit: -1, frames: 0, side: 1, beat: 0, drawn: 0, lance: false, glint: false, star: false }; // vfx-r42
    move = {
      kind: "finisher",
      clip: "Skyrend",
      stage: 1,
      count: 0,
    };
    host.begin("Skyrend", 2);
    gather("Skyrend");
    host.protect(4);
    s.glide = false;
    aim();
    // The wide shot sits on the arena-centre side of the pair.
    fin.side = fwd.x * pos.z - fwd.z * pos.x > 0 ? -1 : 1;
    sfx("surge", 0.6, 1, 0);
    sfx("drop", 1.5, 0.6, 0);
    document.getElementById("hud")?.classList.add("cinematic");
    notice("Skyrend");
    return "ok";
  }

  // --- A hit event of the current clip. True: this kit dealt with it. ---
  function strike(state: Pose, scale = 1): boolean {
    if (!host.enabled || !host.active()) return false;
    if (move && move.clip !== state) move = null;
    aim();
    const d = reach();
    if (!move) {
      // The classic moveset in her base form; the kit adds its marks to it.
      // main.ts hands over the classic name (Combo_N) for Katana_Combo_N.
      const stage = /^(?:Katana_)?Combo_(\d)$/.exec(state);
      if (stage) chainMarks(+stage[1], host.p() < 0.3, d < 3.25); // D2
      if (state === "Dodge_Counter") {
        // vfx-r5: the entry (also the swap-in): two crossing glass crescents, then a chain of five
        // rings to the target that bursts into a four-point star.
        arcFacing(2.4, -0.6, 2.0, 0.3, 1.05, 1.2, 0.8);
        later(0.07, () => arcFacing(2.4, Math.PI + 0.6, 2.0, 0.3, 1.05, 1.2, 0.8));
        u1.copy(pos).setY(1.2 + s.alt);
        u2.copy(target).sub(pos).setY(0);
        if (u2.lengthSq() < 0.01) u2.copy(fwd);
        const span = Math.min(6.5, Math.max(2.5, u2.length()));
        shapes.ringChain(u1, u2.normalize(), 3, span / 3, 2.1); // vfx-r25: three larger vortices (ref-21)
        later(0.32, () => starAt(1.3));
        // Four quick cuts where the classic counter has one.
        if (d < 3.4)
          for (let i = 0; i < 4; i++)
            later(i * 0.07, () => {
              host.hit(1180, 6, i === 3, i === 3 ? 0.09 : 0.03);
              sfx("gust", 1.2 + i * 0.1, 0.6);
              vfx.cut(
                at(1.2),
                b.set(side.x, i % 2 ? 0.7 : -0.7, side.z),
                3,
                0.1,
                0.2,
                theme.light,
              );
            });
        s.energy = Math.min(100, s.energy + 16);
        return true;
      }
      if (
        d < (state === "Combo_4" || state === "Skill_Resonance" ? 3.25 : 2.46)
      ) {
        s.energy = Math.min(
          100,
          s.energy +
            (state === "Combo_4" ? 12 : state === "Skill_Resonance" ? 14 : 7) *
              scale,
        );
        if (state === "Combo_4") {
          scar(1);
          plant(0);
        }
        if (state === "Skill_Resonance") {
          scar(2);
          plant(2);
        }
      }
      return false;
    }
    const m = move;
    m.count++;
    if (m.kind === "plunge") return (plunge(m.count - 1), true);
    if (m.kind === "finisher") return (cleave(), true);
    if (m.kind === "heavy" && !asc()) {
      // Base heavy: one wide sweep that leaves the Rift blade behind.
      if (d < 3.6) {
        host.hit(2050, 18, true);
        s.energy = Math.min(100, s.energy + 12);
      }
      vfx.cut(
        a.copy(pos).addScaledVector(fwd, 1.3).setY(1.05),
        side,
        6.5,
        0.4,
        0.3,
        theme.core,
      );
      vfx.cut(a, side, 5, 0.12, 0.36, theme.light);
      plant(1);
      shapes.ripple(u1.copy(pos).setY(0), 0.5, 3, 0.42);
      // D2: crystal panes stand up behind the target and break.
      u2.copy(target).addScaledVector(fwd, 1.2).addScaledVector(side, -1.7).setY(0);
      u3.copy(target).addScaledVector(fwd, 1.2).addScaledVector(side, 1.7).setY(0);
      shapes.panels(u2, u3, 4, 1.25);
      arcAt(2.8, 0.1, 2.6, 0.3, 1);
      if (d < 3.6) starAt(1.1);
      if (d < 3.6) {
        shapes.glint(at(1.15, u1), 1.3, 0.22);
        vfx.emit(SPARK, 16, u1, {
          dir: side,
          cone: 0.8,
          speed: [5, 14],
          color: theme.light,
        });
      }
      return true;
    }
    if (m.kind === "skill" && !asc()) {
      if (m.count === 1) {
        // The falling cut marks her target.
        if (d < 3.4) {
          host.hit(1500, 10, false, 0.04);
          s.energy = Math.min(100, s.energy + 6);
          scar(1);
          shapes.glint(at(1.3, u1), 1.1, 0.2);
        }
        vfx.cut(
          a.copy(pos).addScaledVector(fwd, 1.2).setY(1.2),
          b.set(side.x * 0.6, -0.8, side.z * 0.6),
          5,
          0.3,
          0.28,
          theme.core,
          0.3,
        );
        vfx.cut(a, b, 4, 0.1, 0.34, theme.light);
        // D2: a cage round the target, debris rising in it, two lances in a V.
        sigilAt("cage", at(1.2, u2), 1.25, 0.6);
        kit.particles.emit(at(0.3, u2), 1.1, 0.5, 110, true, undefined, theme.light);
        for (const k of [-1, 1])
          shapes.streak(
            u2.copy(target).addScaledVector(side, 2.6 * k).setY(4.4),
            at(1.1, u3),
            0.11,
            0.3,
            1.1,
          );
        if (d < 3.4) starAt(0.9);
      } else {
        // D2: the cage bursts.
        shapes.shards(at(1.2, u2), 36, 7, 0.6, 0.24);
        if (d < 3.8) starAt(1.2);
        // The point goes into the floor, and the Tide blade rises where it struck.
        if (d < 3.8) {
          host.hit(2700, 20, true, 0.1);
          s.energy = Math.min(100, s.energy + 8);
          scar(1);
        }
        plant(2);
        aim();
        u1.copy(pos).addScaledVector(fwd, 1.1).setY(0);
        kit.slam(u1, 2.6);
        shapes.fracture(u1, 3.2, 1.9);
        shapes.ripple(u1, 0.5, 4.6, 0.6);
        shapes.streak(u2.copy(u1).setY(3.2), u1, 0.4, 0.26);
        vfx.shock(u2.copy(u1).setY(0.5), 0.8);
        vfx.emit(SPARK, 20, u2, { dir: UP, cone: 0.9, speed: [3, 10] });
      }
      return true;
    }
    // Sovereign form from here on.
    const near = d < 4.1;
    a.copy(pos)
      .addScaledVector(fwd, 1.5)
      .setY(1.15 + s.alt);
    if (m.kind === "basic") {
      const [, power, gain] = CHAIN[m.stage - 1];
      if (near) {
        host.hit(
          power * scale * (m.stage === 3 ? 1.1 : 1),
          14 * scale,
          m.stage > 3,
        );
        zeal(gain);
      }
      // Wide arcs: a dark stroke under a bright one, crossing on alternate stages.
      b.set(side.x, m.stage % 2 ? 0.45 : -0.45, side.z);
      if (m.stage === 3 && m.count === 2) b.y *= -1;
      vfx.cut(a, b, 7.5, 0.5, 0.3, theme.core, 0.3);
      vfx.cut(a, b, 6, 0.13, 0.36, theme.light);
      // D2: a glass arc on every cut, a star on every hit.
      // vfx-r9: a wide deep-blue band with a bright edge across the frame (ref-18), tilted per stage.
      if (m.stage <= 3)
        arcFacing(5, Math.PI / 2 + (b.y > 0 ? 0.22 : -0.22), 1.35, 0.32, 1.1, 0.3 + s.alt * 0.5, 1.6, true);
      if (near) starAt(m.stage > 3 ? 1.3 : 1, 1.15 + s.alt * 0.5);
      if (m.stage === 4) {
        // Plates round the target, each firing one needle in a quick volley.
        shapes.discs(at(1.3, u2), 5, 2.5, 0.85);
        for (let i = 0; i < 5; i++) later(0.1 + i * 0.07, () => shapes.discFire(i));
        if (!s.buffs[2]) kit.dome(at(0, u2), 3.6, 0.9, theme.edge);
      }
      if (m.stage === 5) {
        // A blade falls inside a frame of squares; ice rises round it; a narrow bolt.
        sigilAt("squares", at(0.04, u2), 2.2, 0.8);
        shapes.streak(u2.copy(target).setY(9), at(0.2, u3), 0.45, 0.22, 1.2);
        later(0.06, () => shapes.spikeCrown(at(0, u2), 1.9, 12));
        vfx.pillar(at(0), 0.14, 10, 0.32, theme.light, 0, 0.9);
        fringe(0.1);
      }
      if (near) {
        shapes.glint(at(1.15 + s.alt * 0.5, u1), m.stage > 3 ? 1.7 : 1.1, 0.22);
        vfx.emit(SPARK, 8 + m.stage * 3, u1, {
          dir: b,
          cone: 0.7,
          speed: [5, 14],
          color: theme.light,
        });
      }
      if (m.stage === 3 && m.count === 2)
        shapes.whirl(u1.copy(pos).setY(0), 2.3, 1.3, 0.5, 1.4, 2, 1.25);
      if (m.stage === 4) {
        shapes.fracture(u1.copy(pos).addScaledVector(fwd, 0.8), 4.6, 2.2);
        shapes.ripple(u1, 0.8, 6, 0.7);
        vfx.shock(u1.setY(0.5), 0.9);
        kit.slam(c.copy(pos).addScaledVector(fwd, 0.8), 4.2);
        vfx.split(c, fwd, 9, 2.6, 1.6);
        if (s.buffs[2]) {
          // Stillwater: the dome holds the target's clock nearly still.
          s.stasis = 4;
          kit.dome(target, 4.4, 4, theme.edge);
          shapes.ripple(at(0, u1), 4.4, 4.4, 4);
          vfx.rune(at(0.05), 4.4, 4, theme.light, 0.25);
          sfx("chime", 0.5, 0.9);
          notice("Stillwater");
        }
      }
      if (m.stage === 5) {
        vfx.cut(at(1.15), fwd, 13, 0.1, 0.45, theme.light);
        shapes.streak(
          u1
            .copy(pos)
            .addScaledVector(fwd, -1.5)
            .setY(1.2 + s.alt),
          u2.copy(target).addScaledVector(fwd, 4.5).setY(1.2),
          0.55,
          0.34,
        );
        shapes.ripple(at(0, u1), 0.5, 4.2, 0.5);
        if (near) scarHit(true);
        spread();
      }
      return true;
    }
    if (m.kind === "air") {
      if (near) {
        host.hit(m.stage === 2 ? 2300 : 1700, 12, m.stage === 2);
        zeal(m.stage === 2 ? 14 : 10);
      }
      b.set(side.x, m.stage === 2 ? -0.9 : 0.3, side.z);
      vfx.cut(a, b, 8, 0.45, 0.32, theme.core, 0.3);
      vfx.cut(a, b, 6.5, 0.12, 0.38, theme.light);
      kit.wake(c.copy(pos), fwd);
      shapes.ripple(u1.copy(pos).setY(0), 0.5, 3.2, 0.45);
      if (near) shapes.glint(at(1.2 + s.alt * 0.5, u1), 1.2, 0.22);
      // D2: glass on the rising cut; the two crossing cuts fly on as waves, and
      // she lands in a white-gold splash inside a ring of outward lances.
      if (m.stage === 1) arcAt(2.5, 1.05, 2.2, 0.28, 1.05);
      else {
        u2.copy(pos).setY(1.1 + s.alt);
        shapes.crossWaves(u2, fwd, 15, 3);
        // vfx-r11: a deep-blue X of two wide bands facing the camera, crossing between her and the target (ref-19).
        const reachX = Math.min(Math.max(d, 1.5), 4),
          hX = 0.45 + s.alt * 0.4;
        arcFacing(5, Math.PI / 2 + 0.56, 1.4, 0.36, 1.1, hX, reachX, true);
        later(0.05, () => arcFacing(5, Math.PI / 2 - 0.56, 1.4, 0.36, 1.1, hX, reachX, true));
        later(0.3, () => {
          u2.copy(pos).setY(0.05);
          vfx.emit(SPARK, 26, u2, { dir: UP, cone: 1.2, speed: [3, 9], color: "#fff0c8" });
          vfx.emit(EMBER, 12, u2, { radius: 0.8, color: "#ffe2a0", alt: theme.light });
          for (let i = 0; i < 6; i++) {
            const an = (i / 6) * Math.PI * 2;
            u3.set(Math.sin(an), 0, Math.cos(an));
            vfx.cut(c.copy(u2).addScaledVector(u3, 1.7).setY(0.35), u3, 2.6, 0.08, 0.3, theme.light);
          }
        });
      }
      if (near) starAt(1.1, 1.2 + s.alt * 0.5);
      if (m.stage === 2) shapes.fracture(at(0, u1), 2.8, 1.5);
      if (m.stage === 2) {
        if (near) scarHit(true);
        spread();
      }
      return true;
    }
    if (m.kind === "heavy") {
      if (m.stage === 1) {
        if (d < 4.6) {
          host.hit(3200, 22, true);
          zeal(12);
        }
        vfx.cut(a, fwd, 9, 0.22, 0.34, theme.light);
        vfx.cut(a, fwd, 7, 0.7, 0.28, theme.core, 0.4);
        arcFacing(5.6, Math.PI / 2 - 0.12, 1.3, 0.36, 1.15, 0.25 + s.alt * 0.5, 1.8, true); // vfx-r9
        kit.wake(c.copy(pos), fwd);
        shapes.streak(
          u1
            .copy(pos)
            .addScaledVector(fwd, -4)
            .setY(1.1 + s.alt),
          u2
            .copy(pos)
            .addScaledVector(fwd, 3.2)
            .setY(1.1 + s.alt),
          0.7,
          0.34,
        );
        if (d < 4.6) shapes.glint(at(1.2, u1), 1.5, 0.24);
        // D2: the floor cracks open behind her as she goes.
        shapes.fracture(u2.copy(pos).addScaledVector(fwd, -1.3).setY(0), 1.6, 0.9);
        later(0.07, () =>
          shapes.fracture(u2.copy(pos).addScaledVector(fwd, -2.8).setY(0), 1.3, 0.8),
        );
        if (d < 4.6) starAt(1.2);
      } else {
        if (m.count === 1) {
          // D2: the launching blow, the one warm white-gold of her kit.
          vfx.emit(SPARK, 22, at(1.6, u2), {
            dir: UP,
            cone: 0.8,
            speed: [4, 12],
            color: "#fff0c8",
          });
          if (near) starAt(1.1, 1.8);
        } else {
          // D2: one very wide level wave with a dark ribbon along it, a shock ring.
          arcAt(6, 0, 2.6, 0.34, 1.25, 2.4);
          shapes.streak(
            u2.copy(pos).addScaledVector(fwd, 2.2).addScaledVector(side, -5.5).setY(1.25 + s.alt),
            u3.copy(pos).addScaledVector(fwd, 2.2).addScaledVector(side, 5.5).setY(1.25 + s.alt),
            0.3,
            0.3,
            0.6,
          );
          vfx.shock(at(0.5, u2), 1.1);
          fx.ring(at(0.1, u2), 6, 0.4, theme.edge);
          fringe(0.11);
          if (near) starAt(1.3);
        }
        if (near) {
          host.hit(2100 * scale * 2, 12, m.count === 2);
          zeal(8);
        }
        vfx.pillar(at(0), 0.7, 6.5, 0.6, theme.core, 0, 0.8);
        if (m.count === 1) shapes.whirl(at(0, u1), 1.5, 3.2, 0.75, 1.6, 3, 0.7);
        else shapes.glint(at(3, u1), 1.6, 0.26);
        vfx.cut(
          at(1.6 + m.count),
          b.set(side.x * 0.35, 1, side.z * 0.35),
          7,
          0.4,
          0.3,
          theme.light,
        );
        if (m.count === 2) spread();
      }
      return true;
    }
    if (m.kind === "skill") {
      if (m.stage === 1) {
        if (d < 7) {
          host.hit(1200, 10, false, 0.05);
          zeal(10);
        }
        vfx.shock(at(1), 0.7);
        // D2: a cross of two cuts on the target.
        for (const k of [1, -1])
          vfx.cut(at(1.2), b.set(side.x * k, 0.85, side.z * k), 6.2, 0.16, 0.3, theme.light);
        starAt(1);
        // The vortex stands over the target and tightens until Tidefall.
        shapes.whirl(at(0, u1), 3.6, 2.2, 2.2, 1, 3, 0.55);
        shapes.ripple(u1, 5.2, 0.8, 1);
        kit.vortex(target, 2, 3, 1.4, theme.core, 0.7);
        kit.particles.emit(
          at(1, u1),
          4.5,
          1.1,
          420,
          true,
          undefined,
          theme.edge,
        );
      } else {
        if (d < 5.2) {
          host.hit(4200, 30, true, 0.16);
          scarHit(true);
        }
        zeal(40);
        spread();
        host.pulse(0.8);
        // The dark shell closes on the target; it never starts round the camera.
        vfx.sphere(
          at(1.2),
          Math.min(3.6, camera.position.distanceTo(a) * 0.7),
          0.5,
          0.5,
          theme.core,
          1,
        );
        vfx.sphere(at(1.2), 0.5, 6, 0.55, theme.light);
        shapes.streak(u1.copy(target).setY(12), at(0, u2), 1.5, 0.4, 1.3);
        shapes.fracture(u2, 6.2, 2.6);
        shapes.ripple(u2, 1, 8, 0.8);
        shapes.glint(at(1.3, u1), 2.4, 0.28);
        kit.slam(at(0, c), 5.4);
        vfx.shock(at(1), 1.3);
        vfx.emit(SPARK, 36, at(0.4), { dir: UP, cone: 0.9, speed: [4, 13] });
        // D2: a dome and a frame of squares where she lands, then a ring that runs
        // the arena raising thin pillars and stars where it passes.
        kit.dome(at(0, u2), 3.2, 0.8, theme.edge);
        sigilAt("squares", at(0.04, u2), 2.8, 0.9);
        shapes.ripple(at(0, u2), 1, 12, 1);
        fringe(0.12);
        for (let i = 0; i < 8; i++) {
          const an = i * 0.785 + 0.3,
            r = 3 + (i % 4) * 2.1;
          later(r / 12, () => {
            u2.set(Math.cos(an) * r, 0, Math.sin(an) * r).add(target).setY(0);
            if (u2.length() > ARENA) u2.setLength(ARENA);
            vfx.pillar(u2, 0.05, 3.6, 0.32, theme.light, 0, 0);
            shapes.star(u2.setY(1.3), 0.6);
          });
        }
      }
      return true;
    }
    return true;
  }
  // The plunge lands: one, two or three blades arrive with it.
  function plunge(n: number) {
    s.alt = s.fall = 0;
    s.air = false;
    const near = reach() < 4.2 + n * 0.5;
    if (near) host.hit(2400 + 1500 * n, 16 + 8 * n, true, 0.1 + 0.03 * n);
    s.energy = Math.min(100, s.energy + 10 + 6 * n);
    a.copy(pos).addScaledVector(fwd, 0.9).setY(0);
    kit.slam(a, 2.3 + n * 0.6); // vfx-r3
    vfx.split(a, fwd, 6 + n * 2.2, 1.8 + n * 0.5, 1.5);
    shapes.fracture(a, 3.2 + n * 1.1, 2 + n * 0.3);
    shapes.ripple(a, 0.6, 4.5 + n * 1.5, 0.6);
    shapes.streak(u1.copy(a).setY(7 + n), a, 0.5 + 0.25 * n, 0.3);
    // D2: a white column, a frame of squares and four tall clear prisms at its corners.
    vfx.pillar(a, 0.22, 9, 0.34, theme.light, 0, 0); // vfx-r3: a thin white line, not a white mass
    sigilAt("squares", u1.copy(a).setY(0.04), 2.3, 0.9);
    // vfx-r15: prisms to her sides, off the camera's line and lower, so the column reads (ref-06).
    u1.copy(a).addScaledVector(fwd, 0.8);
    shapes.panels(u2.copy(u1).addScaledVector(side, -3.2), u3.copy(u1).addScaledVector(side, -1.8), 2, 1.9);
    shapes.panels(u2.copy(u1).addScaledVector(side, 1.8), u3.copy(u1).addScaledVector(side, 3.2), 2, 1.9);
    if (near) shapes.star(u1.copy(a).setY(1.3), 1.3);
    if (n > 0) vfx.pillar(a, 0.26 + 0.1 * n, 4 + n, 0.6, theme.light); // vfx-r3
    if (n > 1)
      for (let i = 0; i < 4; i++)
        vfx.pillar(
          b.copy(a).addScaledVector(i < 2 ? side : fwd, i % 2 ? 2.1 : -2.1),
          0.3,
          3.4,
          0.55,
          theme.core,
          0,
          0.5,
        );
    if (n > 2) {
      vfx.sphere(b.copy(a).setY(0.8), 0.6, 7, 0.6, theme.edge);
      vfx.shatter(b, 12, theme.light, 6);
      vfx.shock(b, 1.4);
      host.pulse(0.9);
    }
    const names: string[] = [];
    for (const blade of blades)
      if (blade.left > 0 && blade.fly) {
        blade.left = blade.fly = 0;
        s.buffs[blade.i] = true;
        names.push(blade.buff);
      }
    if (names.length) notice("Recall · " + names.join(" · "));
    // The landing counts as the first hit of the base chain.
    host.chain(1);
  }
  // Skyrend lands.
  function cleave() {
    if (!fin) return;
    fin.hit = 0;
    host.hit(15000 + 1800 * s.scars, 60, true, 0.2);
    host.shake(1);
    sfx("shatter", 1, 1.25, 0.03);
    // vfx-r33: the tear opens as a fan from the blow (was a straight band, 14 and 22 wide).
    fanAt((fanSize = 26), (fanOpen = 0.25)); // vfx-r38: 26 m, opening from a narrow sheaf; fanAt sets the cross
    beamLeft = 1.1; // vfx-r53: the tear holds in colour as long as the clip (0.85); vfx-r44 (was 0.6)
    lineLeft = 0;
    // The scar in the floor runs along the cleave, through the target.
    aim();
    for (const mesh of [rift, riftInk]) {
      mesh.position.copy(target).setY(mesh === rift ? 0.05 : 0.04);
      mesh.rotation.y = Math.atan2(fwd.x, fwd.z) + 0.5 * fin.side;
      mesh.scale.set(mesh === rift ? 1.1 : 1.9, 1, 17);
    }
    riftLeft = 3.0; // vfx-r53: outlasts the longer tear, ink and line drawing (2.5)
    vfx.flare(at(1.4), theme.light, 140);
    shapes.fracture(at(0, u1), 8, 3);
    shapes.ripple(u1, 1, 11, 0.9);
    shapes.glint(at(1.4, u1), 3.4, 0.35);
    // D2: the sky line has opened; blue wedges slide apart either side of it.
    host.cue?.("skyrend-cut");
    fringe(0.12);
    c.set(0, 1, 0).applyQuaternion(beam.quaternion);
    for (const k of [5, 11]) // vfx-r38: two small sprays (were four of 22)
      shapes.shards(u1.copy(at(1.2)).addScaledVector(c, k), 12, 9, 0.6, 0.5);
    // vfx-r38: one large blade wave arcing round the tear, facing the camera (were five crescents, r31/r32).
    u2.copy(camera.position).sub(target).normalize();
    u3.copy(c).applyAxisAngle(u2, 0.5 * fin.side);
    shapes.glassArc(u1.copy(target).setY(1), u3, 9.5, 2.4, 0.75, 0, 0.75, u2, true);
  }
  // Colour comes back: shards, spray, and the form is spent.
  function aftermath() {
    const tones = [theme.light, theme.edge, theme.core];
    for (let i = 0; i < 2; i++) // vfx-r40: 2x8 splinters (were 3x9); the 60 all-round sparks folded into the spray below
      vfx.shatter(at(1.2 + i * 0.5), 8, tones[i], 5 + i * 2, 0.2 - i * 0.03);
    vfx.emit(EMBER, 24, at(1.4), { // vfx-r40: 24 (were 40)
      radius: 1.6,
      color: theme.core,
      alt: theme.light,
    });
    kit.particles.emit(at(1.2), 6, 1.1, 160, true, undefined, theme.edge); // vfx-r40: 160 (were 420)
    shapes.blobs(at(1.3, u1), 4, 5.5, 0.55, 0.7); // vfx-r52: 4 (10); vfx-r36 (was 10, 4.5, 0.55, 0.75); vfx-r32: glass water
    cine.burst(at(1.3, u1), 5, 0.7); // vfx-r52: the colour return opens on a starburst, as the clip
    // vfx-r31: a cyan burst: light over the field, a spray of sparks, a large star.
    vfx.flare(at(1.3, u1), theme.edge, 260);
    vfx.emit(SPARK, 70, at(1.3), { dir: UP, cone: 1.4, speed: [8, 22], color: theme.edge }); // vfx-r40: up and out (were 90 + 60 all-round)
    shapes.star(at(1.4, u3), 4.6); // vfx-r36 (was 3.2)
    storm.want = 0;
    storm.after = 0.9;
    vfx.shock(at(1), 1.6);
    kit.slam(at(0, c), 6);
    host.pulse(1);
    shapes.whirl(at(0, u1), 2.4, 3, 0.9, 0.8, 3, 2.2);
    // D2: a field of glass shards and a wire-frame cube that tumbles and fades;
    // then thin strings of light and a white fade as the form ends.
    host.cue?.("skyrend-shatter");
    shapes.shards(at(1.3, u1), 30, 9, 0.9, 0.3); // vfx-r40: 30 (were 50)
    const cube = cubeMesh();
    cube.position.copy(at(1.5, u1));
    cube.rotation.set(0.6, 0.3, 0);
    cubeLeft = 1;
    later(0.2, () => {
      for (let i = 0; i < 7; i++) {
        const an = i * 0.9,
          r = 0.6 + (i % 3) * 0.55;
        u1.set(Math.cos(an) * r, 0, Math.sin(an) * r).add(target).setY(0);
        vfx.pillar(u1, 0.025, 9, 0.7, theme.light, 0, 0);
      }
    });
    later(0.4, () => whiten(0.45));
    s.scars = Math.max(0, s.scars - 1);
    revert(true);
  }

  // --- HUD: built once; written to only when a shown value changes. ---
  const el = (tag: string, cls = "", parent?: Element) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    parent?.append(node);
    return node;
  };
  const hud = document.getElementById("hud"),
    panel = el("div");
  panel.id = "formHud";
  const sigils = el("div", "sigils", panel),
    sigil = BLADES.map((blade) => {
      const node = el("i", "", sigils);
      node.title = blade.name;
      node.textContent = blade.name[0];
      return node;
    }),
    gauge = el("div", "gauge", panel),
    gaugeFill = el("b", "", gauge),
    gaugeText = el("span", "", gauge),
    clock = el("div", "clock", panel),
    buffs = el("div", "buffs", panel),
    bars = el("div", "bars", panel),
    energyFill = el("b", "energy", bars),
    staFill = el("b", "sta", bars),
    badge = el("span");
  badge.id = "scar";
  document.getElementById("forte")?.before(panel);
  document.querySelector("#target em")?.before(badge);
  const shown: Record<string, string | number> = {};
  // Set a property only when its value changed since the last write.
  const put = (key: string, value: string | number, write: () => void) => {
    if (shown[key] !== value) {
      shown[key] = value;
      write();
    }
  };
  let hudIn = 0;
  function drawHud(real: number) {
    const on = host.enabled && host.active();
    put("on", +on, () => hud?.classList.toggle("dual", on));
    put("asc", +asc(), () => hud?.classList.toggle("sovereign", asc()));
    if (!on || (hudIn -= real) > 0) return;
    hudIn = 0.08;
    blades.forEach((blade, i) => {
      const lit =
        blade.left > 0
          ? Math.ceil((blade.left / BLADE_SECONDS) * 10)
          : s.buffs[i]
            ? -1
            : 0;
      put("blade" + i, lit, () => {
        sigil[i].className = lit > 0 ? "up" : lit ? "held" : "";
        sigil[i].style.setProperty("--left", String(Math.max(0, lit) / 10));
      });
    });
    const held = s.left > 0;
    put("held", +held, () => panel.classList.toggle("timed", held));
    const fill = Math.round(
      held ? (s.zeal / ZEAL) * 60 : (s.energy / 100) * 60,
    );
    put(
      "fill",
      fill + (held ? 100 : 0),
      () => (gaugeFill.style.transform = `scaleX(${fill / 60})`),
    );
    const text = held
      ? `ZEAL ${Math.floor(s.zeal)} / ${ZEAL}`
      : s.energy >= 100
        ? "R · SOVEREIGN"
        : `ENERGY ${Math.floor(s.energy)}`;
    put("text", text, () => (gaugeText.textContent = text));
    put("ready", +(held ? s.zeal >= ZEAL : s.energy >= 100), () =>
      gauge.classList.toggle("ready", shown.ready === 1),
    );
    const seconds = Math.ceil(s.left * 4) / 4;
    put("clock", seconds + (asc() ? 0 : 100), () => {
      clock.style.setProperty("--left", String(s.left / FORM_SECONDS));
      clock.textContent = held
        ? asc()
          ? String(Math.ceil(s.left))
          : "II"
        : "";
    });
    const names = BLADES.filter((_, i) => s.buffs[i])
      .map((blade) => blade.buff)
      .join(" · ");
    put("buffs", names, () => (buffs.textContent = names));
    const sta = Math.round(s.sta / 2.5);
    put("sta", sta, () => (staFill.style.transform = `scaleX(${sta / 40})`));
    const energy = Math.round(s.energy / 2.5);
    put(
      "energy",
      energy,
      () => (energyFill.style.transform = `scaleX(${energy / 40})`),
    );
    const tick = s.scars ? Math.ceil((s.tickIn / SCAR_TICK) * 6) : 0;
    put("scar", s.scars * 10 + tick + (s.buffs[0] ? 100 : 0), () => {
      badge.className = s.scars ? (s.buffs[0] ? "on amp" : "on") : "";
      badge.textContent = s.scars ? "GALE SCAR ×" + s.scars : "";
      badge.style.setProperty("--left", String(tick / 6));
    });
    if (host.qa) {
      const data = JSON.stringify({
        form: s.form,
        left: +s.left.toFixed(2),
        zeal: Math.floor(s.zeal),
        energy: Math.floor(s.energy),
        sta: Math.floor(s.sta),
        scars: s.scars,
        blades: blades.map((blade) => +(blade.left > 0)),
        buffs: s.buffs.map(Number),
        alt: +s.alt.toFixed(2),
        stature: +s.stature.toFixed(3),
        stasis: +(s.stasis > 0),
        finisher: +!!fin,
        rift: +(riftLeft > 0),
        move: move?.kind ?? "",
        state: host.state(),
        pose: posed,
        palette: theme.name,
        hp: host.hp(),
      });
      put("qa", data, () => (host.canvas.dataset.form = data));
    }
  }

  // --- Each frame, after movement and before the pose is sampled. ---
  function tick(dt: number, real: number) {
    time.value += real;
    if (!host.enabled) return;
    for (let i = pending.length - 1; i >= 0; i--)
      if ((pending[i].left -= dt) <= 0) pending.splice(i, 1)[0].run();
    const on = host.active(),
      live = on && !host.busy();
    if (on) host.drain();
    if (move && host.state() !== move.clip) move = null;
    // Sovereign clock: runs only while she wears the form and nothing has paused the fight.
    if (asc() && live && !fin && (s.left -= dt) <= 0) revert();
    s.chainLeft = Math.max(0, s.chainLeft - dt);
    s.heavy2 = Math.max(0, s.heavy2 - dt);
    s.skill2 = Math.max(0, s.skill2 - dt);
    s.stasis = Math.max(0, s.stasis - dt);
    if ((s.rest -= dt) <= 0 && !s.glide) s.sta = Math.min(100, s.sta + dt * 25);
    // Maelstrom: while its window is open the vortex draws her target's guard in.
    if (s.skill2 > 1.5 && live) host.shake(0.012);
    // Gale Scar.
    if (s.scars && live) {
      if ((s.scarLeft -= dt) <= 0) s.scars = 0;
      else if ((s.tickIn -= dt * (s.buffs[0] ? 2 : 1)) <= 0) {
        s.tickIn = SCAR_TICK;
        scarHit(false);
      }
    }
    for (const blade of blades)
      if (blade.left > 0) {
        blade.age += dt;
        if (blade.fly) {
          if ((blade.fly -= dt) <= 0) blade.fly = 1e-4;
        } else if ((blade.left -= dt) <= 0) {
          blade.left = 0;
          vfx.emit(EMBER, 10, a.copy(blade.at).setY(1.2), {
            radius: 0.4,
            color: theme.core,
          });
        }
      }
    // Height: a hop and a plunge in base form, a hover and a glide in the other.
    const wears = asc() && on && !host.busy() && dressLater <= 0; // vfx-r47
    if (s.glide !== glided) {
      glided = s.glide;
      ease =
        wears && !move
          ? {
              clip: glided ? "Sov_Glide_Start" : "Sov_Glide_Stop",
              t: 0,
              serial: --easeSerial,
            }
          : null;
    }
    if (ease && ((ease.t += dt) >= clipInfo[ease.clip].duration || !wears))
      ease = null;
    if (wears) {
      s.air = false;
      s.vy = s.fall = 0;
      if (s.glide && ((s.sta -= dt * 14) <= 0 || fin)) {
        s.sta = Math.max(0, s.sta);
        s.glide = false;
      }
      if (s.glide) s.rest = 0.8;
      let goal = s.glide ? GLIDE : HOVER;
      if (s.lift > 0) {
        s.lift -= dt;
        goal += 1.5 * Math.sin(Math.PI * clamp(1 - s.lift / 0.72, 0, 1));
      }
      if (fin)
        goal =
          HOVER +
          1.1 *
            smooth(host.p(), 0.05, 0.3) *
            (1 - smooth(host.p(), 0.56, 0.74));
      s.alt = lerp(
        s.alt,
        goal,
        1 - Math.exp(-dt * (s.lift > 0 || fin ? 14 : 5)),
      );
    } else if (s.fall > 0) {
      s.fall = Math.max(0, s.fall - dt);
      s.alt = s.fallFrom * (s.fall / 0.3) ** 1.6;
    } else if (s.air) {
      s.vy -= 21 * dt;
      s.alt += s.vy * dt;
      if (s.alt <= 0) {
        s.alt = 0;
        s.air = false;
        kit.shock(pos, 1.2, 0.25);
      }
    } else s.alt = lerp(s.alt, 0, 1 - Math.exp(-dt * 9));
    pos.y = s.alt < 1e-3 ? 0 : s.alt;
    s.stature = lerp(s.stature, wears ? STATURE : 1, 1 - Math.exp(-real * 7));
    if (Math.abs(s.stature - 1) < 1e-3 && !wears) s.stature = 1;
    hero.scale.setScalar(s.stature);
    // Stillwater also steadies her: a blow lands, but does not stagger.
    if (wears && s.buffs[2] && host.state() === "Hit_React") host.idle();
  }

  // --- Each frame, once the gameplay camera is set. ---
  function view(real: number) {
    if (!host.enabled) return;
    if (tinted !== theme.core) tint();
    const on = host.active();
    host.chest.getWorldPosition(chestAt);
    for (const blade of blades) {
      // vfx-r37: in the ultimate's opening, a blade not on the field hovers lit round her raised hand.
      const hover =
        fin && fin.hit < 0 && blade.left <= 0 ? smooth(fin.t, 0, 0.12) * (1 - smooth(fin.t, 0.85, 1.05)) : 0;
      blade.group.children[1].visible = blade.group.children[2].visible = hover <= 0;
      if (hover > 0) {
        const hl = bone("LeftHand"),
          hr = bone("RightHand");
        if (hl && hr) {
          hl.getWorldPosition(u1);
          hr.getWorldPosition(u2);
          if (u2.y > u1.y) u1.copy(u2);
        } else u1.copy(chestAt).setY(chestAt.y + 0.6);
        const an = blade.i * 2.094 + time.value * 0.7;
        blade.group.visible = true;
        blade.group.position
          .copy(u1)
          .addScaledVector(side, Math.cos(an) * 0.7)
          .addScaledVector(fwd, -0.5 - 0.2 * Math.sin(an)); // behind the hand, away from the close-up lens
        blade.group.position.y += -0.55 + 0.25 * blade.i + 0.05 * Math.sin(time.value * 2 + blade.i);
        blade.sword.position.y = 0;
        blade.sword.rotation.set(0.25 * Math.sin(an), -an, 0.32 * (blade.i - 1));
        blade.sword.scale.setScalar(0.42 * (0.7 + 0.3 * hover));
        blade.fades[0].uniforms.fade.value = hover;
        continue;
      }
      const up = blade.left > 0;
      blade.group.visible = up;
      if (!up || blade.fly) shapes.spiralStop(blade.i); // D2
      if (!up) continue;
      const landed = blade.age - 0.18,
        fall = clamp(blade.age / 0.18, 0, 1),
        settle = clamp(landed / 0.25, 0, 1),
        rise = smooth(blade.age, 0.1, 0.4),
        ending = blade.fly ? 1 : smooth(blade.left, 0, 0.3);
      // Arrival: it falls 4 m in 0.18 s, drives a quarter metre into the floor,
      // overshoots 6 cm and settles, leaning a few degrees as it rings.
      let y =
        lerp(4, -0.25, fall * fall) -
        0.136 * Math.sin(Math.PI * settle) * (1 - settle);
      // Standing it breathes 3 cm at half a hertz and turns 12 degrees a second;
      // when its time is up it sinks as it fades.
      y +=
        0.03 * settle * Math.sin(time.value * Math.PI + blade.i * 2.1) -
        0.9 * (1 - ending);
      blade.sword.rotation.set(
        0,
        time.value * 0.209 + blade.i * 2.1,
        landed > 0 ? 0.07 * Math.exp(-landed * 9) * Math.cos(landed * 30) : 0,
      );
      blade.sword.scale.setScalar(1);
      blade.group.position.copy(blade.at);
      if (blade.fly) {
        // Recalled: it lifts half a metre out of its ring, then flies point-first
        // along an arc into her blade, shrinking as it merges.
        const u = 1 - blade.fly / 0.26,
          w = smooth(u, 0.25, 1);
        y += 0.5 * smooth(u, 0, 0.3);
        host.hilt.getWorldPosition(c);
        a.copy(blade.at).setY(y);
        blade.group.position.lerpVectors(a, c, w * w);
        blade.group.position.y += 0.6 * Math.sin(Math.PI * w);
        if (a.subVectors(c, blade.group.position).lengthSq() > 1e-4)
          blade.sword.quaternion.slerp(
            turned.setFromUnitVectors(DOWN, a.normalize()),
            w,
          );
        blade.sword.scale.setScalar(1 - 0.75 * w);
        y = 0;
      }
      blade.sword.position.y = y;
      blade.fades[0].uniforms.fade.value = ending;
      // D2: a faint ring and a thinner beacon now that water winds at its foot.
      blade.fades[1].uniforms.fade.value = blade.fly ? 0 : rise * ending * 0.55;
      blade.fades[2].uniforms.fade.value = blade.fly ? 0 : rise * ending * 0.3;
    }
    // Sovereign dressing follows her blade and chest.
    const worn = smooth(s.stature, 1.02, STATURE) * +on;
    ribbons[0].visible = ribbons[1].visible = worn > 0.01;
    great.visible = halo.visible = worn > 0.01 && !host.wear;
    host.wear?.(worn);
    // The core of her blade answers the chain: the katana fills stage by stage and
    // empties at rest; the greatsword fills across its first blow and stays lit
    // for as long as she holds the form. The shell of light follows it.
    chargeClock.value = time.value;
    const clipNow = host.state();
    if (clipNow !== charge.state) {
      charge.state = clipNow;
      const stage = /^(?:Katana_)?Combo_(\d)/.exec(clipNow);
      charge.goal = stage
        ? +stage[1] / 4
        : /^(Katana_|Skill_|Ultimate)/.test(clipNow)
          ? 1
          : 0;
    }
    const want = asc() || !on ? 0 : charge.goal;
    charge.katana +=
      (want - charge.katana) *
      (1 - Math.exp(-real * (want > charge.katana ? 9 : 3)));
    if (!asc() || !on) charge.lit = false;
    else if (move) charge.lit = true;
    charge.great = clamp(
      charge.great + (charge.lit ? real / 0.55 : -real * 3),
      0,
      1,
    );
    setCharge(rinWeapons.katana, charge.katana < 0.004 ? 0 : charge.katana);
    setCharge(rinWeapons.great, charge.great);
    setSheath(worn * (0.35 + 0.4 * charge.great));
    if (worn > 0.01) {
      host.hilt.getWorldPosition(a);
      host.tip.getWorldPosition(b);
      c.subVectors(b, a);
      const length = c.length() * 1.75;
      great.quaternion.setFromUnitVectors(UP, c.normalize());
      great.position.copy(a).addScaledVector(c, length * 0.52);
      great.scale.set(worn, (length / 2) * worn, worn);
      greatShell.uniforms.fade.value = worn;
      ribbonGlow.uniforms.fade.value = worn * 0.8;
      haloGlow.uniforms.fade.value = worn * 0.7;
      ribbons.forEach((ribbon, i) => {
        ribbon.position.copy(chestAt).setY(chestAt.y - 0.25 + i * 0.3);
        ribbon.rotation.set(
          Math.PI / 2 + (i ? 0.38 : -0.3),
          0,
          time.value * (i ? -2.3 : 1.7),
        );
        ribbon.scale.setScalar(0.62 + i * 0.16);
      });
      fwd.set(0, 0, 1).applyQuaternion(hero.quaternion);
      halo.position
        .copy(chestAt)
        .addScaledVector(fwd, -0.34)
        .setY(chestAt.y + 0.22);
      halo.quaternion.copy(hero.quaternion);
      halo.rotateX(Math.PI / 2);
      halo.scale.setScalar(1.5 * worn);
    }
    // The ribbon is laid along the real blade for as long as a cut lasts.
    if (on && !host.busy() && cutting(host.state())) {
      bladeSpan(u1, u2);
      // D2: in base form a lance-thin trail along the point; the heavy's lasts longer.
      if (!asc()) u1.lerp(u2, 0.62);
      if (!trailing)
        shapes.trailStart(
          asc() ? 0.34 : host.state() === "Katana_Heavy" ? 0.46 : 0.24,
          asc() ? 1.1 : 0.9,
        );
      trailing = true;
      shapes.trailPush(u1, u2);
    } else if (trailing) {
      shapes.trailEnd();
      trailing = false;
    }
    shapes.orbit(s.buffs, chestAt, +on);
    shapes.update(real, camera);
    // The floor scar burns for two and a half seconds, then dissolves.
    rift.visible = riftInk.visible = riftLeft > 0;
    if (riftLeft > 0) {
      riftLeft -= real;
      riftGlow.uniforms.fade.value = smooth(riftLeft, 0, 1.1);
      riftInkFade.value = smooth(riftLeft, 0, 0.8) * 0.9;
    }
    beam.visible =
      beamInk.visible =
      flares[0].visible =
      flares[1].visible =
        beamLeft > 0;
    // D2: before the cut, the beam is a white hair across the sky.
    if (lineLeft > 0 && beamLeft <= 0) {
      lineLeft -= real;
      beam.visible = beamInk.visible = true;
      beamGlow.uniforms.fade.value = smooth(0.6 - lineLeft, 0, 0.12) * 1.3;
      beamInkFade.value = 0.35;
    }
    if (cube) cube.visible = cubeLeft > 0;
    if (cube && cubeLine && cubeLeft > 0) {
      cubeLeft -= real;
      const u = clamp(cubeLeft, 0, 1);
      cube.rotation.x += real * 2.3;
      cube.rotation.y += real * 1.7;
      cube.scale.setScalar(1.3 + (1 - u) * 1.8);
      cubeLine.opacity = u * u;
    }
    accents(real);
    bladeSpan(cineHilt, cineTip);
    bone("RightHand")?.getWorldPosition(cineHilt); // vfx-r57: rooted in her right hand (the glass greatsword)
    cine.track(cineHilt, cineTip);
    cine.update(real, camera); // vfx-r45
    if (dressLater > 0) dressLater -= real; // vfx-r47
    if (galaxyAge >= 0) galaxyAge = asc() && galaxyAge < 1.18 ? galaxyAge + real : -1; // vfx-r59: 0.72-1.9 s
    galaxy.amount.value = galaxyAge < 0 ? 0 : Math.min(1, galaxyAge / 0.15, (1.18 - galaxyAge) / 0.25);
    held.left = Math.max(0, held.left - real);
    if (beamLeft > 0) {
      beamLeft -= real;
      const u = clamp(beamLeft / 0.85, 0, 1);
      // vfx-r30: dimmer, so the tear keeps its colour instead of burning white.
      // vfx-r38: full through the tear's hold, gone before the line drawing (was fading from the first frame).
      const hold = smooth(beamLeft, 0.2, 0.32);
      beamGlow.uniforms.fade.value = hold * 0.95;
      beamInkFade.value = hold * 0.95;
      flareGlow.uniforms.fade.value = hold * 1.1;
      fanSize = 26 + (1 - u) * 8; // vfx-r38
      fanOpen = 0.25 + 0.75 * smooth(0.85 - beamLeft, 0, 0.07);
    }
    if (fin) finale(real);
    if (beamLeft > 0) fanAt(fanSize, fanOpen); // vfx-r38; vfx-r33: after finale has placed the camera the fan faces
    drawHud(real);
  }
  // Skyrend's four beats. The gameplay camera is already set; this blends over it.
  const TEAR = 0.7; // vfx-r53: the clip's hold (0.45); vfx-r44 (was 0.2) // vfx-r30: seconds the opened tear holds in colour before the ink frames
  function finale(real: number) {
    const f = fin!;
    f.t += real;
    const p = host.p(),
      playing = host.state() === "Skyrend" && !host.busy();
    aim();
    // vfx-r31: the sky follows the storm grade (accents).
    let weight = 1,
      fov = 32,
      roll = 0; // vfx-r43: the lens leans (radians)
    // D2: seconds into the clip; the cut (hit) lands at 1.68 of its 2.84.
    const tc = p * clipInfo.Skyrend.duration;
    // vfx-r30: storm from 0.05 s until colour comes back (aftermath).
    if (storm.after <= 0) storm.want = (playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37 (was tc >= 0.05)
    cine.hold(f.hit < 0 ? 0.55 : 0.35, f.hit < 0 && tc < 1.3 ? 0.7 : 0); // vfx-r45: bloom up, soft edge on the close shots
    if (f.hit < 0 && tc < 0.32) { // vfx-r43 (was 0.4)
      // Opening: close on her lifted hand, a sigil of squares turning over the palm.
      const l = bone("LeftHand"),
        r = bone("RightHand");
      if (l && r) {
        l.getWorldPosition(u1);
        r.getWorldPosition(u2);
        look.copy(u1.y > u2.y ? u1 : u2);
      } else look.copy(chestAt).setY(chestAt.y + 0.5);
      eye
        .copy(look)
        .addScaledVector(fwd, 1.2)
        .addScaledVector(side, f.side * 0.6);
      eye.y = look.y - 0.2;
      fov = 30;
      if (f.beat < 1) {
        f.beat = 1;
        host.cue?.("skyrend-open");
        shapes.sigil("squares", u3.copy(look).setY(look.y + 0.12), 0.42, 0.5);
        storm.level = Math.max(storm.level, 0.9); // vfx-r37: the storm is in from the first frame
      }
    } else if (f.hit < 0 && tc < 1.12) { // vfx-r43 (was 1.0)
      // Beat one: a long lens on her, rising under the storm, blade to the sky;
      // her echo blades streak as light across the sky behind her.
      const u = smooth(tc, 0.32, 1.12);
      eye
        .copy(chestAt)
        .addScaledVector(fwd, 1.55 - u * 0.15) // vfx-r48: close and low on her, as the clip (r45 2.5 m)
        .addScaledVector(side, f.side * (0.95 + u * 0.25));
      eye.y = chestAt.y - 0.7 + u * 0.2;
      look.copy(chestAt).setY(chestAt.y + 0.5 + u * 0.25);
      fov = 42 + 3 * u;
      if (f.beat < 2) {
        f.beat = 2;
        host.cue?.("skyrend-sky");
        const k = f.side;
        for (let i = 0; i < 3; i++)
          later(i * 0.12, () => {
            u1.copy(pos)
              .addScaledVector(fwd, -3 - i)
              .addScaledVector(side, -7 * k)
              .setY(6 + i * 1.2);
            u2.copy(pos)
              .addScaledVector(fwd, -2 - i)
              .addScaledVector(side, 7 * k)
              .setY(4.6 + i);
            shapes.streak(u1, u2, 0.12, 0.42, 1.1);
            cine.sword(u1, u2, 0.5, 1 - i * 0.15); // vfx-r45: a light sword flies along each streak
          });
        // A wide halo arc standing behind her.
        u3.copy(chestAt).addScaledVector(fwd, -0.9).setY(chestAt.y + 0.5);
        shapes.glassArc(u3, b.copy(fwd).negate(), 3.4, 3, 0.6, Math.PI / 2, 1.2);
        // vfx-r50: lightning in the storm behind her, as the clip
        for (let i = 0; i < 2; i++) {
          u1.copy(pos)
            .addScaledVector(fwd, -9 - i * 3)
            .addScaledVector(side, (i ? -5 : 4) * k)
            .setY(8 + i * 2);
          cine.bolt(u1, 3.2 + i, 11 + i * 2, 0.75, i * 0.22);
        }
      }
      // Wind crossing the lens.
      if ((streak -= real) <= 0) {
        streak = 0.09;
        a.copy(eye).lerp(look, 0.3 + Math.random() * 0.3);
        a.y += Math.random() * 1.6 - 0.6;
        vfx.cut(
          a,
          b.copy(side).multiplyScalar(-f.side),
          2.2 + Math.random() * 2,
          0.025,
          0.26,
          theme.edge,
        );
      }
      // vfx-r42: a lance of light from her raised hand straight up through the storm; the lens follows it up.
      if (!f.lance && tc >= 0.8) { // vfx-r43 (was 0.72)
        f.lance = true;
        const l = bone("LeftHand"),
          r = bone("RightHand");
        if (l && r) {
          l.getWorldPosition(u1);
          r.getWorldPosition(u2);
          if (u2.y > u1.y) u1.copy(u2);
        } else u1.copy(chestAt).setY(chestAt.y + 0.8);
        u1.y += 0.3;
        u2.copy(u1).setY(u1.y + 42);
        shapes.streak(u1, u2, 0.18, 0.8, 1.7);
        shapes.glint(u1, 0.5, 0.25);
      }
      look.y += 1.1 * smooth(tc, 0.8, 1.08); // vfx-r48: less tilt this close (2)
    } else if (f.hit < 0 && tc < 1.3) { // vfx-r43 (was 1.36)
      // A quiet beat on her face, nothing new on screen.
      const head = bone("Head");
      if (head) head.getWorldPosition(look);
      else look.copy(chestAt).setY(chestAt.y + 0.45);
      eye
        .copy(look)
        .addScaledVector(fwd, 0.95 - 0.22 * smooth(tc, 1.12, 1.3)) // vfx-r42: a slow push in on her face (P3)
        .addScaledVector(side, f.side * 0.35);
      eye.y = look.y - 0.04;
      fov = 24;
      f.beat = 3;
      // vfx-r42: a cold glint across her eyes before the cut.
      if (!f.glint && tc >= 1.2) {
        f.glint = true;
        u1.copy(look).lerp(eye, 0.1);
        u1.y += 0.05;
        shapes.glint(u1, 0.13, 0.2);
      }
      // vfx-r42: a white wash that peaks as the cut to the wide shot comes (P3).
      // vfx-r43: no white wash here any more; the clip goes to black after her face.
    } else {
      // Beat two: wide and low, the whole cleave in frame. A hair-thin white
      // line runs across the sky, to open at the cut.
      eye
        .copy(pos)
        .lerp(target, 0.5)
        .addScaledVector(side, f.side * 8.4)
        .addScaledVector(fwd, -1.6);
      eye.y = 0.95;
      look.copy(target).lerp(pos, 0.3).setY(2.7);
      fov = 54 + 6 * smooth(tc, 1.42, 1.68); // vfx-r43 (was 60)
      // vfx-r43: a black beat after her face, then a white star at her, small under the sky, and the lens leans.
      if (f.hit < 0 && tc < 1.42) host.frame(10, 1);
      if (!f.star && f.hit < 0 && tc >= 1.42) {
        f.star = true;
        vfx.flare(u2.copy(chestAt), theme.light, 170);
        shapes.glint(u1.copy(chestAt), 3.6, 0.32);
        cine.burst(u3.copy(chestAt), 2.4, 0.45); // vfx-r49: rays (r44 a ring)
      }
      roll =
        0.17 * f.side * (f.hit < 0 ? smooth(tc, 1.42, 1.62) : 1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));
      // vfx-r38: at the cut the lens tilts up into the torn sky; it is back, behind the ink frames, before the line drawing.
      if (f.hit >= 0) {
        const up = smooth(f.hit, 0, 0.1) * (1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));
        look.y += 4.5 * up;
        eye.y -= 0.35 * up;
        fov += 8 * up;
        roll += 0.27 * f.side * up; // vfx-r43: leant right over at the cut
      }
      if (f.beat < 4 && f.hit < 0) {
        f.beat = 4;
        lineLeft = 0.6;
      }
      if (f.hit >= 0) {
        f.hit += real;
        // vfx-r30: the opened tear holds in colour for TEAR seconds first.
        // Beat three: four black-and-white frames, each held a few frames: a
        // field of shards, one white vertical line, diagonal speed lines, the
        // diagonal split. Then the arena as a line drawing, one beam to the enemy.
        // vfx-r44: a white lance runs up out of the tear at its end.
        if (f.hit - real < TEAR - 0.12 && f.hit >= TEAR - 0.12) {
          c.set(0, 1, 0).applyQuaternion(beam.quaternion);
          at(1.4, u1);
          shapes.streak(u1, u2.copy(u1).addScaledVector(c, 30), 0.35, 0.3, 2);
          shapes.glint(u1, 2.4, 0.25);
          cine.burst(u1, 3.0, 0.3); // vfx-r53: rays round the lance, as the clip goes white
        }
        if (f.hit >= TEAR) f.frames++; // vfx-r30
        let k = f.frames,
          i = 0;
        while (i < INK.length && k > INK[i][1] * qa.stretch) k -= INK[i++][1] * qa.stretch;
        if (f.frames === 0) {
          // vfx-r30: the tear, in colour.
        } else if (i < INK.length) {
          host.frame(INK[i][0], 1);
          if (k === 1) host.cue?.("skyrend-ink", i);
        } else if (!f.drawn) {
          f.drawn = f.hit;
          sketch(0.5);
          shapes.streak(chestAt, at(1.3, u1), 0.2, 0.48, 1.2);
        }
        // Beat four: colour comes back.
        else if (f.hit - f.drawn >= SKETCH_HOLD && riftLeft > 0 && asc()) aftermath(); // vfx-r53
        weight = 1 - smooth(f.hit - TEAR - INK_LONGER, 0.75, 1.3); // vfx-r48: later by the longer ink frames // vfx-r30: later by the tear's hold
      }
    }
    if (!playing && f.hit < 0) weight = 0;
    quat.copy(camera.quaternion);
    camera.position.lerp(eye, weight);
    camera.lookAt(look);
    aimed.copy(camera.quaternion);
    camera.quaternion.copy(quat).slerp(aimed, weight);
    if (f.hit < 0 && tc >= 0.32 && tc < 1.12) camera.rotateZ(-0.05 * f.side * weight);
    camera.rotateZ(roll * weight); // vfx-r43
    camera.fov = lerp(camera.fov, fov, weight);
    camera.updateProjectionMatrix();
    // D2: the sky line faces this frame's camera until the cut opens it.
    if (lineLeft > 0 && beamLeft <= 0) skyLine(0.05);
    if ((f.hit >= 0 && weight <= 0) || (!playing && f.hit < 0) || f.t > 6) {
      if (asc() && f.hit >= 0) aftermath();
      storm.want = 0; // vfx-r30: the sequence is over
      fin = null;
      move = null;
      if (!host.busy()) hud?.classList.remove("cinematic");
    }
  }

  function reset() {
    Object.assign(s, fresh());
    const cut = !!fin;
    move = fin = null;
    pending = [];
    riftLeft = beamLeft = lineLeft = cubeLeft = held.left = 0;
    host.cue?.("stop"); // rin E: an interrupted sequence clears the overlay
    accent.fringe = accent.sketch = accent.white = 0;
    storm.level = storm.want = storm.after = 0; // vfx-r30
    accents(0);
    shapes.clear();
    cine.clear(); // vfx-r45
    dressLater = 0; // vfx-r47: clear
    galaxyAge = -1; // vfx-r59: clear
    galaxy.amount.value = 0;
    trailing = glided = false;
    ease = null;
    for (const blade of blades) blade.left = blade.fly = 0;
    pos.y = 0;
    hero.scale.setScalar(1);
    if (cut) hud?.classList.remove("cinematic");
  }
  // Shown once while the renderer compiles, so no shader is built mid-fight.
  function warm(on: boolean) {
    // The HUD too: every state it can take is painted once under the loading
    // screen, so the browser builds its gradients and glows before the fight.
    hud?.classList.toggle("dual", on);
    panel.classList.toggle("timed", on);
    gauge.classList.toggle("ready", on);
    sigil[0].className = on ? "up" : "";
    sigil[1].className = on ? "held" : "";
    for (const node of sigil)
      node.style.setProperty("--left", on ? "0.6" : "0");
    clock.style.setProperty("--left", on ? "0.6" : "0");
    clock.textContent = on ? "12" : "";
    buffs.textContent = on ? "Covenant" : "";
    gaugeText.textContent = on ? "ZEAL 120 / 120" : "";
    badge.className = on ? "on amp" : "";
    badge.textContent = on ? "GALE SCAR ×3" : "";
    for (const key in shown) delete shown[key];
    for (const o of [
      great,
      halo,
      beam,
      beamInk,
      rift,
      riftInk,
      ...(host.enabled ? [cubeMesh()] : []),
      ...ribbons,
      ...flares,
      ...blades.map((blade) => blade.group),
    ])
      o.visible = on;
    shapes.warm(on);
    warmWeapons(on);
  }
  // Debug panel: "Rin Dual-Form Kit".
  const button = (id: string, run: () => void) => {
    const node = document.getElementById(id);
    if (node)
      node.onclick = () => {
        if (host.enabled && host.active() && !host.busy() && !fin) run();
        node.blur();
      };
  };
  button("kitBlades", () => {
    for (let i = 0; i < 3; i++) plant(i);
    scar(1);
    notice("Three sigil blades");
  });
  button("kitEnergy", () => {
    s.energy = 100;
    notice("Resonance Energy full · R");
  });
  button("kitZeal", () => {
    if (!s.left) transform();
    else if (!asc()) s.form = 1;
    s.zeal = ZEAL;
    notice("Zeal 120 · R");
  });
  button("kitPalette", () => palette(!stormy));
  warmSfx();
  palette(true);
  // ?formQA: tests drive the kit through the same calls the keys make.
  if (host.qa)
    Object.assign(window, {
      __form: {
        press: host.press,
        space: () => input("Space"),
        s,
        qa,
        /** Draw calls of the kit's effect shapes now. */
        drawn: () => shapes.drawn,
        built: () => shapes.built,
        /** Fire one of the newer shapes alone in front of her; `stretch` slows it for a capture. */
        vfx: (name: string, stretch = 1) => {
          shapes.stretch(stretch);
          return shapes.demo(name, pos, target);
        },
      },
    });
  /** The clip to show for what the game is playing: her hover and glide while
   * she wears the form. */
  function dress<S extends { pose: Pose; p: number; serial: number }>(
    sample: S,
  ): S {
    // D2: the transformation's last shots hold the clip's end pose.
    if (sample.pose === "Transform_In") held.serial = sample.serial;
    else if (held.left > 0 && host.enabled && sample.pose === "Idle_Graceful") {
      sample.pose = "Transform_In";
      sample.p = 1;
      sample.serial = held.serial;
      posed = sample.pose;
      return sample;
    }
    if (host.enabled && asc() && host.active()) {
      const worn = WORN[sample.pose];
      if (worn && ease && sample.pose !== "Hit_React") {
        sample.pose = ease.clip;
        sample.p = ease.t / clipInfo[ease.clip].duration;
        sample.serial = ease.serial;
      } else if (worn) sample.pose = worn;
    }
    posed = sample.pose;
    return sample;
  }

  /** The put-away to play when the game's clip `clip` runs out, or null for the
   * idle: after the last cut of a chain, when nothing is waiting to follow. */
  function after(clip: Pose, buffered: boolean): Pose | null {
    if (!host.enabled || !host.active() || host.busy() || buffered || fin)
      return null;
    if ((clip === "Combo_4" || clip === "Katana_Combo_4") && !asc())
      return "Katana_Flourish";
    if (clip === "Sov_Combo_5" && asc()) return "Sov_Flourish";
    return null;
  }

  /** The clip the base form's light chain plays at `stage` (1-4): the kit's own
   * chain (B1) while the kit is on, the classic one in the showcase and
   * ?kit=classic. The game scores both alike. */
  function chainClip(stage: number): Pose {
    const n = ((stage - 1) % 4) + 1;
    return (
      host.enabled && host.active() && !asc()
        ? "Katana_Combo_" + n
        : "Combo_" + n
    ) as Pose;
  }

  return {
    s,
    input,
    did,
    strike,
    dress,
    after,
    chainClip,
    tick,
    view,
    reset,
    warm,
    get on() {
      return host.enabled;
    },
    /** Effect shapes of this kit on screen now (one draw call each). */
    get drawn() {
      return shapes.drawn;
    },
    /** The target's attack clock, slowed inside the Stillwater dome. */
    get tempo() {
      return s.stasis > 0 ? 0.25 : 1;
    },
  };
}
