// Suhsin // Vermilion Fox Incarnate: the second boss, selectable from the debug
// panel. Everything about her lives here: loading both GLBs, the anime shading
// (cel body, anisotropic hair, glowing tail tips and eyes, crimson-gold rim),
// the spring chains for tails, sashes, hair and ears, her attack choreography
// on top of the shared combat clock in main.ts, and phase two: Law Incarnate,
// where the Torii arena gives way to a tile grid over a crimson void
// (src/foxarena.ts) and the colossal form looms beyond its far edge.
//
// main.ts keeps owning the fight (health, the telegraph ring, damage to Rin);
// this module only reads that state each frame and performs it.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { SPARK, EMBER, INK, type havoc } from "./havoc";
import { Spring, Recoil } from "./motion";
import { lawArena, GRID, NORMAL, BARRIER } from "./foxarena";
import { foxChase } from "./foxchase";
import { playSlot } from "./sound";

type Vfx = ReturnType<typeof havoc>;
const V = T.Vector3,
  Q = T.Quaternion;
const { sin, cos, exp, min, max, PI } = Math;
const smooth = T.MathUtils.smoothstep;

export const FOX_NAME = "Suhsin // Vermilion Fox Incarnate";
export type BossKind = "tacet" | "fox";
const VERMILION = "#ff3a1c",
  CRIMSON = "#d0102a",
  GOLD = "#ffc64a",
  WHITE = "#fff1e6",
  VIOLET_RED = "#b0207a";

/** What the fight looks like this frame (read from main.ts's closure). */
export type FoxFrame = {
  /** World-clock step (slowed by hitstop, cutscenes and Perfect Dodge). */
  dt: number;
  /** Seconds since the attack cycle began; the strike lands at 3.14. */
  attackTime: number;
  /** The telegraph is up (2.25 s .. strike). */
  warning: boolean;
  /** The telegraphed attack wants a parry (gold) rather than a dodge (red). */
  parry: boolean;
  /** Vibration break: staggered. */
  broken: boolean;
  /** Health 0..1. */
  life: number;
  /** Hit flinch 0..1 (decays in main.ts). */
  flinch: number;
  phase: number;
  hero: T.Vector3;
  /** A boss cutscene holds the fight. */
  capturing: boolean;
  /** Rin has i-frames (dodge, parry, Liberation). */
  invincible: boolean;
  /** Rin is mid-dash: she clears a fallen tile. */
  airborne: boolean;
  /** Rin's own object (the chase flips her mid-air). */
  body?: T.Object3D;
};

// The strike of every attack clip is authored at this time (seconds), which is
// how long the telegraph runs in main.ts (2.25 s .. 3.14 s).
const STRIKE = 0.89;
const ATTACKS = [
  "Fox_Claw_Arc",
  "Fox_Acrobatic_Dash",
  "Fox_Summon_Burst",
  "Fox_Spirit_Unleash",
] as const;
const ONE_SHOT = new Set<string>([
  ...ATTACKS,
  "Fox_Stagger",
  "Fox_Defeat",
  "Colossal_Beckon_Vortex",
  "Colossal_Cataclysm_Slam",
]);

// ---------------------------------------------------------------- shading
const NOISE = `
float fhash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fhash(i),fhash(i+vec2(1,0)),f.x),mix(fhash(i+vec2(0,1)),fhash(i+vec2(1,1)),f.x),f.y);}`;

type FoxUniforms = {
  time: { value: number };
  flash: { value: number };
  rim: { value: number };
  glow: { value: number };
  fade: { value: number };
  /** 0 solid .. 1 burnt away into embers. */
  dissolve: { value: number };
};

/**
 * Anime NPR material. `foxMask` (COLOR_0 baked in Blender) carries
 * r = hair, g = face front (eyes glow where the texel is vermilion),
 * b = tail length 0 base .. 1 tip, a = mist/emissive weight.
 */
function foxMaterial(
  kind: "body" | "tail" | "mist",
  map: T.Texture | null,
  u: FoxUniforms,
  tint?: T.Color,
) {
  if (kind === "mist") {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { time: u.time, fade: u.fade, glow: u.glow },
      // Tube UVs from Blender: x runs up the mist (0 base .. 1 waist), y around.
      vertexShader: `varying vec2 st;
 void main(){st=vec2(uv.y,uv.x);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform float time,fade,glow;${NOISE}
 void main(){
  float n=fnoise(vec2(st.x*14.,st.y*3.-time*.35))*.6+fnoise(vec2(st.x*31.+time*.2,st.y*7.-time*.6))*.4;
  float a=smoothstep(.0,.25,st.y)*(1.-smoothstep(.55,1.,st.y))*smoothstep(.25,.75,n);
  vec3 c=mix(vec3(1.6,.18,.08),vec3(1.2,.9,.7),smoothstep(.4,1.,st.y))*(.6+.6*glow);
  gl_FragColor=vec4(c*a*fade*.55,1.);}`,
    });
  }
  const m = new T.MeshStandardMaterial({
    map,
    color: tint ?? 0xffffff,
    roughness: kind === "tail" ? 0.9 : 0.62,
    metalness: 0,
    // Smart Mesh cloth and hair are single sheets: draw both faces.
    side: T.DoubleSide,
  });
  m.customProgramCacheKey = () => "fox-" + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      foxTime: u.time,
      foxFlash: u.flash,
      foxRim: u.rim,
      foxGlow: u.glow,
      foxDissolve: u.dissolve,
    });
    s.vertexShader =
      "attribute vec4 foxMask;varying vec4 vMask;varying vec2 vFoxUv;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vMask=foxMask;vFoxUv=uv;",
      );
    const tail = kind === "tail";
    s.fragmentShader =
      "uniform float foxTime,foxFlash,foxRim,foxGlow,foxDissolve;varying vec4 vMask;varying vec2 vFoxUv;\n" +
      NOISE +
      "\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          tail
            ? `// Tail fur: white body, vermilion toward the tip, strand streaks.
 float along=vMask.b;
 float strand=fnoise(vec2(vFoxUv.y*46.,along*6.))*.5+fnoise(vec2(vFoxUv.y*120.,along*14.))*.5;
 vec3 fur=mix(vec3(.96,.94,.92),vec3(1.,.42,.26),smoothstep(.38,.86,along+.12*(strand-.5)));
 fur=mix(fur,vec3(1.,.2,.08),smoothstep(.8,1.,along));
 diffuseColor.rgb=fur*(.86+.22*strand);`
            : "#include <map_fragment>",
        )
        .replace(
          "#include <opaque_fragment>",
          `
 // Dissolve into embers: noise burns through, with a hot edge.
 float dn=fnoise(vFoxUv*23.)*.65+fnoise(vFoxUv*71.)*.35;
 if(dn<foxDissolve*1.05)discard;
 float burn=(1.-smoothstep(0.,.08,dn-foxDissolve))*step(.001,foxDissolve);
 vec3 base=diffuseColor.rgb;
 vec3 Vd=normalize(vViewPosition);
 vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-3.,12.,-19.));
 vec3 keyDir=normalize(mat3(viewMatrix)*vec3(.45,.83,-.28));
 float edge=1.-clamp(dot(normal,Vd),0.,1.);
 // One clean cel step from the key, lifted shadows tinted toward plum.
 float key=dot(normal,keyDir);
 float lightStep=smoothstep(-.05,.06,key);
 vec3 cel=base*mix(vec3(.5,.38,.47),vec3(1.08,1.02,1.),lightStep);
 vec3 lit=mix(cel,outgoingLight,.28)+reflectedLight.directSpecular*.35;
 ${
   tail
     ? `// Emissive vermilion-to-white tip gradient, breathing slowly.
 float tip=smoothstep(.55,1.,vMask.b);
 vec3 fire=mix(vec3(3.4,.5,.16),vec3(3.6,2.6,2.1),smoothstep(.9,1.,vMask.b));
 lit+=fire*tip*tip*(.55+.25*sin(foxTime*2.1+vMask.b*7.))*foxGlow;`
     : `// Silver hair: two soft Kajiya-Kay bands along strands that run down.
 float hair=vMask.r*smoothstep(.45,.7,dot(base,vec3(.33)));
 vec3 strandT=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
 vec3 halfV=normalize(keyDir+Vd);
 float comb=(fnoise(vFoxUv*vec2(420.,9.))-.5)*.3;
 float t1=dot(normalize(strandT+normal*(comb+.12)),halfV);
 float t2=dot(normalize(strandT+normal*(comb-.2)),halfV);
 float band=smoothstep(.35,.75,pow(max(0.,1.-t1*t1),40.));
 float sheen=pow(max(0.,1.-t2*t2),10.);
 lit+=hair*smoothstep(.1,.5,dot(normal,Vd))*(vec3(.55,.52,.6)*band*(.4+.6*lightStep)+vec3(.22,.2,.3)*sheen);
 // Eyes: vermilion texels on the face front glow.
 float red=smoothstep(.12,.3,base.r-max(base.g,base.b))*smoothstep(.25,.5,base.r);
 lit+=vec3(3.,.34,.16)*red*vMask.g*(.7+.3*foxGlow);
 // Gold trim catches a little extra light.
 float gold=smoothstep(.05,.2,base.r-base.b)*smoothstep(.2,.4,base.g)*(1.-red);
 lit+=vec3(.5,.34,.1)*gold*lightStep*.6;`
 }
 // Crimson-gold Fresnel rim: gold on the sun side, crimson in shadow.
 float rimW=smoothstep(.52,.9,edge);
 vec3 rimC=mix(vec3(1.5,.16,.12),vec3(1.5,.95,.36),smoothstep(-.3,.5,dot(normal,sunDir)));
 lit+=rimC*rimW*(.45+foxRim);
 lit=lit/(1.+.28*lit);
 outgoingLight=lit+vec3(1.5,.42,.22)*foxFlash+vec3(3.,.55,.18)*burn;
 #include <opaque_fragment>`,
        );
  };
  return m;
}

function prepare(root: T.Object3D, u: FoxUniforms) {
  const meshes: T.Mesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    meshes.push(o);
    o.frustumCulled = false;
    const g = o.geometry as T.BufferGeometry;
    const name = (o.material as T.Material).name || o.name;
    const kind = /mist|orb/i.test(name)
      ? "mist"
      : /tail/i.test(name)
        ? "tail"
        : "body";
    const col = g.getAttribute("color");
    if (col) {
      g.setAttribute("foxMask", col);
      g.deleteAttribute("color");
    } else {
      // No baked mask: treat it as plain body.
      const n = g.getAttribute("position").count;
      g.setAttribute(
        "foxMask",
        new T.BufferAttribute(new Float32Array(n * 4), 4),
      );
    }
    const old = o.material as T.MeshStandardMaterial;
    o.material = foxMaterial(
      kind,
      old.map ?? null,
      u,
      old.map ? undefined : old.color,
    );
    o.castShadow = kind !== "mist";
    o.receiveShadow = false;
  });
  return meshes;
}

// ---------------------------------------------------------------- spring chains
// Position-based chains sub-stepped at 120 Hz, so they behave the same at 60 or
// 144 fps. Every point is pulled toward where the animation puts it (natural
// frequency `omega`), damped, given a little gravity, a travelling sideways sine
// (ambient undulation, stronger while she attacks) and a slow breeze, kept at
// its bone length and pushed out of the torso and thigh capsules. The root of
// each chain is pinned to the animated pose.
type Tier = {
  omega: number;
  drag: number;
  gravity: number;
  wave: number;
  rate: number;
};
const TIERS: [RegExp, Tier][] = [
  [/^Tail/, { omega: 7, drag: 3.2, gravity: 0.4, wave: 2.6, rate: 0.55 }],
  [/^Sash/, { omega: 4.5, drag: 2.4, gravity: 5, wave: 1.8, rate: 0.8 }],
  [/^Hair/, { omega: 6, drag: 4, gravity: 3.5, wave: 0.7, rate: 0.45 }],
  [/^Ear/, { omega: 16, drag: 9, gravity: 0, wave: 0.6, rate: 1.4 }],
];
type Chain = {
  tier: Tier;
  bones: T.Bone[];
  tipLocal: T.Vector3;
  pts: T.Vector3[];
  prev: T.Vector3[];
  goal: T.Vector3[];
  len: number[];
  seed: number;
};
type Capsule = { a: T.Bone; b: T.Bone; r: number };

const _a = new V(),
  _b = new V(),
  _c = new V(),
  _d = new V(),
  _q = new Q(),
  _q2 = new Q();

function springRig(root: T.Object3D, skeleton: T.Skeleton, scale: number) {
  const byName = new Map(skeleton.bones.map((b) => [b.name, b]));
  const groups = new Map<string, T.Bone[]>();
  for (const b of skeleton.bones) {
    const m = /^(Tail\d+|Sash[LR]|Hair[LCR]|Ear[LR])_(\d+)$/.exec(b.name);
    if (!m) continue;
    const list = groups.get(m[1]) ?? [];
    list[+m[2]] = b;
    groups.set(m[1], list);
  }
  const rest = new Map<T.Bone, T.Quaternion>();
  const list: Chain[] = [];
  let seed = 0;
  for (const [name, found] of groups) {
    const bones = found.filter(Boolean);
    if (bones.length < 2) continue;
    for (const b of bones) rest.set(b, b.quaternion.clone());
    const n = bones.length;
    list.push({
      tier: TIERS.find(([re]) => re.test(name))![1],
      bones,
      // The last bone has no child: its tip sits one bone length along its +Y.
      tipLocal: bones[n - 1].position.clone(),
      pts: Array.from({ length: n + 1 }, () => new V()),
      prev: Array.from({ length: n + 1 }, () => new V()),
      goal: Array.from({ length: n + 1 }, () => new V()),
      len: new Array(n).fill(0),
      seed: seed++ * 1.37,
    });
  }
  const capsule = (a: string, b: string, r: number): Capsule | null =>
    byName.has(a) && byName.has(b)
      ? { a: byName.get(a)!, b: byName.get(b)!, r: r * scale }
      : null;
  const capsules = [
    capsule("Hips", "Spine1", 0.16),
    capsule("Spine1", "Neck", 0.14),
    capsule("LeftUpLeg", "LeftLeg", 0.1),
    capsule("RightUpLeg", "RightLeg", 0.1),
  ].filter(Boolean) as Capsule[];
  const STEP = 1 / 120;
  let primed = false,
    acc = 0,
    clock = 0;
  const side = new V(),
    wind = new V();

  function goals(c: Chain) {
    const n = c.bones.length;
    for (let i = 0; i < n; i++) c.bones[i].getWorldPosition(c.goal[i]);
    c.goal[n].copy(c.tipLocal);
    c.bones[n - 1].localToWorld(c.goal[n]);
  }
  function collide(p: T.Vector3) {
    for (const k of capsules) {
      k.a.getWorldPosition(_a);
      k.b.getWorldPosition(_b);
      _c.subVectors(_b, _a);
      const t = T.MathUtils.clamp(
        _d.subVectors(p, _a).dot(_c) / Math.max(_c.lengthSq(), 1e-8),
        0,
        1,
      );
      _d.copy(_a).addScaledVector(_c, t);
      _c.subVectors(p, _d);
      const d = _c.length();
      if (d < k.r && d > 1e-6) p.copy(_d).addScaledVector(_c, k.r / d);
    }
  }
  /** Put the chain bones back to their bind pose before the mixer runs (the
   *  clips do not key hair, ears or sashes, and the springs wrote them last frame). */
  function restore() {
    for (const [b, q] of rest) b.quaternion.copy(q);
  }
  function update(dt: number, agitation: number) {
    root.updateWorldMatrix(true, true);
    for (const c of list) goals(c);
    if (!primed) {
      for (const c of list) {
        for (let i = 0; i <= c.bones.length; i++) {
          c.pts[i].copy(c.goal[i]);
          c.prev[i].copy(c.goal[i]);
        }
        for (let i = 0; i < c.bones.length; i++)
          c.len[i] = c.goal[i].distanceTo(c.goal[i + 1]);
      }
      primed = true;
    }
    root.getWorldQuaternion(_q2);
    side.set(1, 0, 0).applyQuaternion(_q2);
    acc = Math.min(acc + dt, STEP * 8);
    while (acc >= STEP) {
      acc -= STEP;
      clock += STEP;
      wind
        .set(0.6 * sin(clock * 0.5) + 0.3 * sin(clock * 1.7 + 1), 0, 0.4 * cos(clock * 0.37))
        .multiplyScalar(scale);
      for (const c of list) {
        const t = c.tier,
          n = c.bones.length,
          damp = exp(-t.drag * STEP),
          k = t.omega * t.omega;
        c.pts[0].copy(c.goal[0]);
        c.prev[0].copy(c.goal[0]);
        for (let i = 1; i <= n; i++) {
          const p = c.pts[i],
            u = i / n;
          _d.subVectors(p, c.prev[i]).multiplyScalar(damp);
          c.prev[i].copy(p);
          // Acceleration: spring to the pose (weaker toward the tip), gravity,
          // the travelling wave and the breeze.
          _a.subVectors(c.goal[i], p).multiplyScalar(k * (1 - 0.5 * u));
          _a.y -= t.gravity * scale;
          const wave =
            t.wave *
            scale *
            u *
            (1 + 1.5 * agitation) *
            sin(clock * t.rate * 2 * PI * (1 + 0.6 * agitation) - i * 0.8 + c.seed);
          _a.addScaledVector(side, wave).addScaledVector(wind, 0.4 * u);
          p.add(_d).addScaledVector(_a, STEP * STEP);
        }
        for (let i = 1; i <= n; i++) {
          const a = c.pts[i - 1],
            p = c.pts[i];
          _d.subVectors(p, a);
          p.copy(a).addScaledVector(_d, c.len[i - 1] / (_d.length() || 1e-6));
          collide(p);
          _d.subVectors(p, a);
          p.copy(a).addScaledVector(_d, c.len[i - 1] / (_d.length() || 1e-6));
        }
      }
    }
    // Turn each bone so its child lands on the simulated point.
    for (const c of list) {
      const n = c.bones.length;
      for (let i = 0; i < n; i++) {
        const bone = c.bones[i];
        bone.getWorldPosition(_a);
        if (i + 1 < n) c.bones[i + 1].getWorldPosition(_b);
        else bone.localToWorld(_b.copy(c.tipLocal));
        _b.sub(_a);
        _c.subVectors(c.pts[i + 1], _a);
        if (_b.lengthSq() < 1e-10 || _c.lengthSq() < 1e-10) continue;
        _q.setFromUnitVectors(_b.normalize(), _c.normalize());
        bone.getWorldQuaternion(_q2).premultiply(_q);
        bone.parent!.getWorldQuaternion(_q);
        bone.quaternion.copy(_q.invert().multiply(_q2));
        bone.updateMatrixWorld(true);
      }
    }
  }
  return {
    update,
    restore,
    reset() {
      primed = false;
      acc = 0;
    },
    count: list.length,
    capsules: capsules.length,
  };
}


// ---------------------------------------------------------------- clips
type Layer = { action: T.AnimationAction; w: number; target: number };
function player(root: T.Object3D, clips: T.AnimationClip[]) {
  const mixer = new T.AnimationMixer(root);
  const layers = new Map<string, Layer>();
  for (const clip of clips) {
    const action = mixer.clipAction(clip);
    action.play();
    action.setEffectiveWeight(0);
    if (ONE_SHOT.has(clip.name)) {
      action.setLoop(T.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    layers.set(clip.name, { action, w: 0, target: 0 });
  }
  let current = "";
  let time = 0;
  let fade = 0.18;
  return {
    mixer,
    has: (n: string) => layers.has(n),
    duration: (n: string) => layers.get(n)?.action.getClip().duration ?? 1,
    get current() {
      return current;
    },
    get time() {
      return time;
    },
    play(name: string, at = 0, blend = 0.18) {
      if (!layers.has(name)) return;
      if (name !== current) {
        current = name;
        fade = blend;
      }
      time = at;
    },
    /** Advance: `scrub` sets the clip time directly (synced to the fight clock). */
    update(dt: number, scrub?: number) {
      const l = layers.get(current);
      if (!l) return;
      const d = l.action.getClip().duration;
      if (scrub !== undefined) time = scrub;
      else time += dt;
      const looped = !ONE_SHOT.has(current);
      const t = looped ? ((time % d) + d) % d : min(time, d - 1e-4);
      let sum = 0;
      for (const [name, layer] of layers) {
        layer.target = name === current ? 1 : 0;
        const k = dt > 0 ? 1 - exp(-dt / max(fade, 0.01) * 3) : 0;
        layer.w += (layer.target - layer.w) * k;
        if (layer.w < 0.002) layer.w = 0;
        sum += layer.w;
      }
      for (const [name, layer] of layers) {
        layer.action.setEffectiveWeight(sum > 0 ? layer.w / sum : 0);
        if (name === current) layer.action.time = t;
      }
      mixer.update(0);
    },
    done(name = current) {
      return current === name && time >= this.duration(name) - 1e-3;
    },
  };
}


// ---------------------------------------------------------------- the boss
/** What main.ts lends the fox for her phase-two set-piece. */
export type FoxHost = {
  /** What world() added to the scene: the Torii arena, hidden in the void. */
  stage: T.Object3D[];
  /** Damage Rin (unless she is invincible or training); true if it landed. */
  hurt(amount: number, from: T.Vector3, heavy?: boolean): boolean;
  /** Impact frame: `frames` frames, black-and-white or crimson. */
  impact(frames: number, crimson: boolean): void;
  jolt(weight: number): void;
  notice(text: string): void;
  /** Restart the attack clock; the next telegraph is a parry (gold) or not. */
  arm(parry: boolean): void;
  /** A short slow-motion burst. */
  slow?(): void;
};
type Stage = "off" | "chase" | "colossal" | "lockdown";
// Set-piece timeline (seconds into phase two).
const SLAM_CLIP = 15.2,
  SLAM = SLAM_CLIP + 3.41,
  DISSOLVE = 21,
  LOCKDOWN = 22.8;
/** Where the colossal stands: beyond the far edge, waist in the mist. */
const COLOSSAL_AT = new V(0, -6.5, -36);
const VORTEX_AT = new V(0, 12.5, -24);

export async function foxBoss(
  scene: T.Scene,
  enemy: T.Group,
  vfx: Vfx,
  host: FoxHost | null = null,
  base = "/assets/boss_fox/",
) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [duel, giant] = await Promise.all([
    loader.loadAsync(base + "boss_fox.glb"),
    loader.loadAsync(base + "boss_fox_colossal.glb"),
  ]);
  const uniforms: FoxUniforms = {
    time: { value: 0 },
    flash: { value: 0 },
    rim: { value: 0 },
    glow: { value: 1 },
    fade: { value: 1 },
    dissolve: { value: 0 },
  };
  const giantUniforms: FoxUniforms = {
    time: uniforms.time,
    flash: { value: 0 },
    rim: { value: 0.4 },
    glow: { value: 1 },
    fade: { value: 0 },
    dissolve: { value: 0 },
  };
  // Duel model: a child of the construct's group, so it shares its position,
  // facing (local +Z toward Rin) and visibility rules.
  const root = new T.Group();
  root.name = "fox_boss";
  root.add(duel.scene);
  root.visible = false;
  enemy.add(root);
  prepare(duel.scene, uniforms);
  let skeleton: T.Skeleton | null = null;
  duel.scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh && !skeleton) skeleton = o.skeleton;
  });
  const anim = player(duel.scene, duel.animations);
  const springs = skeleton ? springRig(duel.scene, skeleton, 1) : null;
  const bone = (n: string) => duel.scene.getObjectByName(n);
  const handR = bone("RightHand"),
    handL = bone("LeftHand"),
    chest = bone("Spine2") ?? bone("Spine1");

  // Colossal: the skyline form that looms out of the mist in phase two.
  const colossal = new T.Group();
  colossal.name = "fox_colossal";
  colossal.add(giant.scene);
  colossal.visible = false;
  scene.add(colossal);
  prepare(giant.scene, giantUniforms);
  let giantSkeleton: T.Skeleton | null = null;
  giant.scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh && !giantSkeleton)
      giantSkeleton = o.skeleton;
    if (o instanceof T.Mesh) o.castShadow = false;
  });
  const giantAnim = player(giant.scene, giant.animations);
  const giantSprings = giantSkeleton
    ? springRig(giant.scene, giantSkeleton, 14)
    : null;
  const giantBone = (n: string) => giant.scene.getObjectByName(n);
  const giantHand = giantBone("RightHand"),
    giantOrb = giantBone("Orb"),
    giantEmbers = ["Spine2", "Head", "LeftHand", "RightHand", "Spine", "Neck"]
      .map(giantBone)
      .filter((o): o is T.Object3D => !!o);

  // Phase two's arena (src/foxarena.ts) and the Torii arena it replaces.
  const arena = lawArena(scene, vfx);
  // The intermission between the torii and the void (src/foxchase.ts).
  const chase = foxChase(
    scene,
    vfx,
    host && {
      hurt: host.hurt,
      impact: host.impact,
      jolt: host.jolt,
      notice: host.notice,
      slow: () => host.slow?.(),
    },
  );
  const home = new V(),
    lastHero = new V();
  let chaseSpeed = 0;
  const stageShown = new Map<T.Object3D, boolean>();
  function showStage(on: boolean) {
    for (const o of host?.stage ?? []) {
      if (o instanceof T.Light) continue;
      if (!on) {
        if (!stageShown.has(o)) stageShown.set(o, o.visible);
        o.visible = false;
      } else if (stageShown.has(o)) o.visible = stageShown.get(o)!;
    }
    if (on) stageShown.clear();
  }

  let selected: BossKind = "tacet";
  let drone: T.Object3D | null = null;
  const hover = new Spring(0.32),
    lean = new Spring(),
    shove = new Recoil(230, 13);
  // studio-6: a clip the studio holds (time advanced here), its next attack.
  let studioPose: { clip: string; t: number; giant: boolean; run: boolean } | null = null,
    studioNext: string | null = null;
  let attack: string | null = null,
    attackParry = false,
    struck = false,
    dashSide = 0,
    attackCount = 0,
    lastWarning = false,
    clock = 0,
    lastLife = 1,
    defeated = false,
    defeatT = 0;
  // Set-piece state.
  let stage: Stage = "off",
    stageT = 0,
    cue = 0,
    timeline: [number, () => void][] = [],
    landed = false,
    vortexOn = false,
    sunOn = false,
    sunFall = -1,
    sunR = 1,
    dissolving = false,
    slamLife = 1,
    slamResolved = true,
    fallCooldown = 0,
    climax = 0,
    climaxForced = false,
    climaxT = 0,
    orbFly = -1;
  const giantRise = new Spring(0),
    duelOut = new Spring(0),
    descend = new Spring(0),
    barrierUp = new Spring(0),
    spiritUp = new Spring(0),
    vortexUp = new Spring(0),
    lens = new Spring(0);
  let hero = new V();
  const at = new V(),
    dir = new V(),
    side = new V(),
    p = new V(),
    q = new V(),
    sunFrom = new V(),
    orbFrom = new V();

  function setDroneVisible(on: boolean) {
    drone ??=
      enemy.children.find((c) => c !== root && !(c instanceof T.Mesh)) ?? null;
    if (drone) drone.visible = on;
  }
  function select(kind: BossKind) {
    selected = kind;
    root.visible = kind === "fox";
    setDroneVisible(kind !== "fox");
    for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))
      el.classList.toggle("on", el.dataset.boss === kind);
    // Nameplate and the intro title card.
    const plate = document.querySelector("#target");
    const title = document.querySelector("#title strong");
    const label = kind === "fox" ? FOX_NAME : "Tacet Construct";
    if (plate)
      for (const n of plate.childNodes)
        if (n.nodeType === 3 && n.textContent!.trim()) n.textContent = " " + label;
    if (title) title.textContent = label;
    reset();
  }
  function reset() {
    leave();
    attack = null;
    struck = false;
    attackCount = 0;
    defeated = false;
    lastLife = 1;
    anim.play("Fox_Idle_Float", 0, 0.01);
    springs?.reset();
    giantSprings?.reset();
  }

  // ---- phase two: Law Incarnate --------------------------------------------------
  /** Into the void: the arena swaps under a crimson impact frame. */
  function enterVoid() {
    host?.impact(3, true);
    host?.jolt(0.9);
    showStage(false);
    arena.enter();
  }
  function leave() {
    if (chase.active) {
      chase.stop();
      enemy.position.copy(home);
    }
    if (stage !== "off" || arena.active) {
      showStage(true);
      arena.leave();
    }
    stage = "off";
    stageT = cue = 0;
    timeline = [];
    landed = vortexOn = sunOn = dissolving = false;
    sunFall = orbFly = -1;
    slamResolved = true;
    climax = 0;
    climaxForced = false;
    colossal.visible = false;
    giantUniforms.fade.value = giantUniforms.dissolve.value = 0;
    uniforms.dissolve.value = 0;
    duel.scene.visible = true;
    duelOut.reset(0);
    descend.reset(0);
    barrierUp.reset(0);
    spiritUp.reset(0);
    vortexUp.reset(0);
    lens.reset(0);
    defeatT = 0;
  }
  // ---- the intermission: bridge and frost void ----------------------------------
  function startChase(f: FoxFrame) {
    leave();
    stage = "chase";
    stageT = 0;
    attack = null;
    host?.arm(false);
    host?.impact(2, true);
    host?.jolt(0.6);
    playSlot("sfx_cutscene_whoosh", 1.04, 0.92);
    playSlot("sfx_boss_colossal_roar", 1.14, 0.72);
    showStage(false);
    home.copy(enemy.position);
    chase.start(f.hero, f.body ?? null);
    lastHero.copy(f.hero);
    chaseSpeed = 0;
    anim.play("Fox_Idle_Float", 0, 0.2);
  }
  function runChase(f: FoxFrame) {
    const dt = f.dt;
    if (dt > 0) {
      const v = Math.hypot(f.hero.x - lastHero.x, f.hero.z - lastHero.z) / dt;
      chaseSpeed += (Math.min(v, 12) - chaseSpeed) * (1 - Math.exp(-dt * 8));
    }
    const through = chase.update(dt, f.hero, chaseSpeed);
    lastHero.copy(f.hero);
    // She flees ahead, looking back over her shoulder (main turns `enemy`).
    enemy.position.set(chase.flee.x, 0, chase.flee.z);
    if (dt > 0 && Math.random() < dt * 14) {
      p.copy(chase.flee);
      vfx.emit(EMBER, 2, p, {
        radius: 0.4,
        speed: [0.3, 1.2],
        color: chase.cool > 0.5 ? "#9fefff" : VERMILION,
        alt: GOLD,
      });
    }
    if (through) {
      // Through the portal: drop onto the assembling grid, facing the far edge.
      chase.stop();
      enemy.position.copy(home);
      f.hero.set(0, 0, 7.5);
      f.body?.rotation.set(0, Math.PI, 0);
      startColossal();
    }
  }
  function startColossal() {
    leave();
    enterVoid();
    stage = "colossal";
    host?.notice("Phase 2 · Law Incarnate");
    host?.arm(false);
    playSlot("sfx_boss_colossal_roar", 0.96, 1.06);
    playSlot("sfx_cutscene_whoosh", 0.9, 0.86);
    attack = null;
    anim.play("Fox_Idle_Float", 0, 0.2);
    colossal.visible = true;
    colossal.position.copy(COLOSSAL_AT).setY(-46);
    colossal.rotation.set(0, 0, 0);
    giantRise.reset(0);
    giantAnim.play("Colossal_Cradle_Orb", 0, 0.01);
    giantSprings?.reset();
    vfx.emit(EMBER, 60, at.copy(COLOSSAL_AT).setY(2), {
      radius: 8,
      up: 6,
      color: CRIMSON,
      alt: VERMILION,
    });
    timeline = [
      [4.4, () => {
        giantAnim.play("Colossal_Beckon_Vortex", 0, 0.8);
        host?.notice("Crimson Vortex");
        playSlot("sfx_boss_vortex_monolith", 0.86, 0.96);
      }],
      [5, () => (vortexOn = true)],
      ...Array.from({ length: 12 }, (_, i) => [6 + i * 0.4, () => hurl(i)] as [number, () => void]),
      [6.5, () => arena.grid.line(0, row(), 1.1, 1.8)],
      [8.1, () => arena.grid.line(1, column(), 1.1, 1.8)],
      [9.7, () => arena.grid.line(0, row(), 1, 1.6)],
      [10.9, () => (vortexOn = false)],
      [11.2, () => {
        giantAnim.play("Colossal_Cradle_Orb", 0, 1);
        host?.notice("Floor collapse · sprint to the light");
        collapse();
      }],
      [SLAM_CLIP, () => {
        giantAnim.play("Colossal_Cataclysm_Slam", 0, 0.8);
        host?.notice("Cataclysm · parry or perfect-dodge the wave");
        sunOn = true;
        sunR = 1;
      }],
      [SLAM - 0.5, () => {
        slamLife = lastLife;
        sunFall = 0;
        sunFrom.copy(arena.sun.position);
      }],
      [SLAM, slamImpact],
      [DISSOLVE, () => (dissolving = true)],
      [LOCKDOWN, () => startLockdown(false)],
    ];
  }
  const row = () => Math.floor(arena.grid.index(hero.x, hero.z) / GRID);
  const column = () => arena.grid.index(hero.x, hero.z) % GRID;
  function hurl(i: number) {
    // Every third throw at Rin, the rest at tiles around her.
    const k =
      i % 3
        ? arena.grid.index(
            hero.x + (Math.random() - 0.5) * 7,
            hero.z + (Math.random() - 0.5) * 7,
          )
        : arena.grid.index(hero.x, hero.z);
    arena.grid.tileAt(k, q).setY(0);
    arena.grid.warn(k, 1.12, NORMAL, 0);
    p.copy(VORTEX_AT).add(
      dir.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, 0),
    );
    arena.throwMonolith(p, q, 1.15);
    playSlot("sfx_boss_vortex_monolith", 1.12, 0.58);
  }
  function collapse() {
    const away = Math.atan2(hero.x, hero.z) + PI + (Math.random() - 0.5) * 1.2;
    const cx = sin(away) * 3.6,
      cz = cos(away) * 3.6;
    arena.grid.collapse(cx, cz, 3.5, 3, 3.2);
    vfx.rune(p.set(cx, 0.05, cz), 3.5, 6.2, GOLD, 0.35);
  }
  function slamImpact() {
    sunOn = false;
    sunFall = -1;
    host?.impact(2, false);
    host?.jolt(1);
    playSlot("sfx_boss_cataclysm_slam", 1, 1.08);
    arena.wave(0, 0, 12, 16);
    arena.grid.kick(0, 0, 12, 6);
    slamResolved = false;
    p.set(0, 1.2, 0);
    vfx.sphere(p, 0.8, 4.5, 0.45, VIOLET_RED, 0);
    vfx.flare(p, VIOLET_RED, 45);
    vfx.shock(p, 1.6, 0.9);
    vfx.fissure(p.setY(0), 9, 2.4, CRIMSON);
    vfx.emit(EMBER, 140, p.setY(0.6), { ring: 2, up: 4, speed: [4, 14], color: VERMILION, alt: VIOLET_RED });
    vfx.emit(SPARK, 80, p, { dir: dir.set(0, 1, 0), cone: 1.2, speed: [8, 22], color: WHITE, alt: VERMILION });
  }
  /** The shockwave's arrival at Rin: the Perfect Dodge / Parry window. */
  function waveWindow() {
    if (stage !== "colossal" || stageT < SLAM - 0.5) return false;
    if (stageT >= SLAM && slamResolved) return false;
    // When the front reaches her (it leaves the centre at SLAM, 12 m/s).
    const eta = SLAM + Math.hypot(hero.x, hero.z) / 12 - stageT;
    return eta > -0.04 && eta < 0.34;
  }
  function startLockdown(force: boolean) {
    stage = "lockdown";
    stageT = 0;
    timeline = [];
    landed = false;
    dissolving = vortexOn = sunOn = false;
    colossal.visible = false;
    giantUniforms.dissolve.value = 0;
    uniforms.dissolve.value = 0;
    duel.scene.visible = true;
    duelOut.reset(0);
    descend.reset(1);
    barrierUp.reset(0);
    climaxForced = force;
    host?.notice("Crimson Lockdown");
    playSlot("sfx_boss_colossal_roar", 1.08, 0.94);
    enemy.getWorldPosition(at);
    vfx.pillar(at, 1.4, 14, 1.3, VERMILION, 0, 1.5);
  }

  // ---- strike effects ---------------------------------------------------------
  function strikeFx(name: string, hero: T.Vector3) {
    enemy.getWorldPosition(at);
    dir.subVectors(hero, at).setY(0);
    const dist = dir.length();
    dir.normalize();
    side.set(dir.z, 0, -dir.x);
    if (climax === 2) {
      // The spirit orb leaves her hands for Rin.
      orbFly = 0;
      orbFrom.copy(arena.sun.position);
      climax = 3;
      return;
    }
    if (name === "Fox_Claw_Arc") {
      playSlot("sfx_boss_claw_dash", 1.06, 0.94);
      (handR ?? root).getWorldPosition(p);
      vfx.split(at, dir, min(9, dist + 2.5), 0.55, 0.9, VERMILION);
      vfx.emit(SPARK, 46, p, { dir, cone: 0.6, color: VERMILION, alt: GOLD });
      vfx.emit(EMBER, 24, p, { radius: 0.5, color: CRIMSON, alt: GOLD });
      vfx.flare(p, VERMILION, 40);
      vfx.cut(p, side, 3.2, 0.24, 0.5, VERMILION, 0.5, 0.5);
      if (stage === "lockdown") {
        vfx.rune(q.copy(at).setY(0.05), 2.6, 0.7, GOLD, 1.2);
        vfx.shock(p, 0.7, 0.4);
      }
    } else if (name === "Fox_Acrobatic_Dash") {
      playSlot("sfx_boss_claw_dash", 0.92, 0.96);
      q.copy(at).addScaledVector(dir, min(dist, 4));
      vfx.split(at, dir, min(10, dist + 3), 0.8, 1.1, CRIMSON);
      vfx.emit(EMBER, 40, q.setY(1), { dir, cone: 0.9, color: VERMILION, alt: WHITE });
      vfx.flare(q, VERMILION, 34);
      vfx.shock(q, 0.6);
      if (stage === "lockdown") {
        // Crimson dash slashes: three crossing cuts where Rin stands.
        const centre = hero.clone().setY(1.1);
        for (let i = 0; i < 3; i++) {
          const t = (i - 1) * 0.7,
            along = side.clone().multiplyScalar(cos(t)).add(new V(0, sin(t), 0));
          vfx.after(i * 0.06, () =>
            vfx.cut(centre, along, 4.2, 0.26, 0.45, i === 1 ? WHITE : CRIMSON, 0.6, 0.4),
          );
        }
        arena.grid.kick(hero.x, hero.z, 5, 2.5);
      }
    } else if (name === "Fox_Summon_Burst") {
      playSlot("sfx_boss_vortex_monolith", 1.06, 0.9);
      q.copy(hero).setY(0);
      vfx.pillar(q, 1.4, 6, 0.9, VERMILION, 0, 1.2);
      vfx.fissure(q, 3.2, 1.4, CRIMSON);
      vfx.emit(EMBER, 60, q.setY(0.4), { ring: 1.4, up: 3, color: VERMILION, alt: GOLD });
      vfx.flare(q, VERMILION, 46);
      vfx.shock(q, 0.8);
      if (arena.active) arena.grid.kick(hero.x, hero.z, 8, 3);
    } else {
      // Spirit Unleash: a ring of fox-fire columns around her and a burst.
      playSlot("sfx_boss_cataclysm_slam", 1.18, 0.86);
      p.copy(at).setY(1.2);
      vfx.sphere(p, 0.6, 7.5, 0.9, VERMILION, 1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2 + clock;
        q.set(at.x + cos(a) * 4.2, 0, at.z + sin(a) * 4.2);
        vfx.pillar(q, 0.9, 5, 0.8, i % 2 ? VERMILION : GOLD, 0, 0.8);
      }
      vfx.fissure(at, 7, 1.6, CRIMSON);
      vfx.emit(EMBER, 90, p, { radius: 1.2, speed: [3, 9], color: VERMILION, alt: WHITE });
      vfx.shock(p, 1.2);
      if (arena.active) arena.wave(at.x, at.z, 10, 7);
    }
  }
  function windupFx(name: string, hero: T.Vector3) {
    enemy.getWorldPosition(at);
    if (name === "Fox_Summon_Burst") {
      q.copy(hero).setY(0);
      vfx.rune(q, 1.8, 1.0, VERMILION, 1.4);
    } else if (name === "Fox_Spirit_Unleash") {
      vfx.rune(at, 4.4, 1.1, CRIMSON, -0.8);
      p.copy(at).setY(1.3);
      vfx.emit(EMBER, 40, p, { radius: 2, pull: 6, color: VERMILION, alt: GOLD });
      vfx.attract(p);
    } else if (name === "Fox_Claw_Arc") {
      (handR ?? root).getWorldPosition(p);
      vfx.emit(EMBER, 16, p, { radius: 0.2, color: GOLD, alt: VERMILION });
    }
  }

  // ---- per frame ----------------------------------------------------------------
  function update(f: FoxFrame) {
    uniforms.time.value += f.dt;
    clock += f.dt;
    hero = f.hero;
    arena.update(f.dt);
    if (selected !== "fox") return;
    setDroneVisible(false);
    const dt = f.dt;
    const life = f.life;
    // A reset (or a respawn) refills her: back to phase one and the torii.
    if (stage !== "off" && life > lastLife + 0.05) leave();
    // Half health: Law Incarnate.
    if (stage === "off" && life <= 0.5 && life > 0 && !f.capturing && !defeated)
      startChase(f);
    const holding =
      stage === "chase" || stage === "colossal" || (stage === "lockdown" && !landed);
    // Attack choreography, scrubbed to the fight's own telegraph clock.
    let scrub: number | undefined;
    if (life <= 0) {
      if (!defeated) {
        defeated = true;
        attack = null;
        anim.play("Fox_Defeat", 0, 0.12);
      }
      // The victory card and its sequence belong to the torii.
      defeatT += dt;
      if (stage !== "off" && (defeatT > 3 || f.capturing)) leave();
    } else if (holding) {
      attack = null;
      if (anim.current !== "Fox_Idle_Float") anim.play("Fox_Idle_Float", 0, 0.3);
    } else {
      if (defeated) {
        defeated = false;
        anim.play("Fox_Idle_Float", 0, 0.3);
      }
      if (f.warning && !lastWarning && !f.capturing) {
        // A new telegraph: pick the move.
        attackParry = f.parry;
        if (studioNext) {
          // studio-6
          attack = studioNext;
          studioNext = null;
        } else if (climax === 1) {
          attack = "Fox_Spirit_Unleash";
          climax = 2;
        } else if (f.parry) attack = "Fox_Claw_Arc";
        else {
          attackCount++;
          attack =
            attackCount % 2
              ? "Fox_Acrobatic_Dash"
              : stage === "lockdown"
                ? "Fox_Spirit_Unleash"
                : "Fox_Summon_Burst";
        }
        struck = false;
        dashSide = Math.random() < 0.5 ? -1 : 1;
        anim.play(attack, 0, 0.12);
        windupFx(attack, f.hero);
      }
      if (attack && anim.current === attack) {
        if (f.warning) scrub = max(0, f.attackTime - 2.25);
        else if (lastWarning && !struck) {
          // The telegraph ended without our strike frame. A parry (it deals
          // damage) or a break cuts her short; otherwise a long frame stepped
          // over the strike, so land it now and carry on from there.
          if (f.broken || life < lastLife - 1e-4) {
            struck = true;
            if (climax === 2) shatterSpirit();
            anim.play("Fox_Stagger", 0, 0.08);
            attack = null;
          } else {
            anim.play(attack, max(anim.time, STRIKE));
          }
        }
        if (attack && !struck && (scrub ?? anim.time) >= STRIKE - 0.005) {
          struck = true;
          strikeFx(attack, f.hero);
        }
        if (attack && anim.done(attack)) {
          attack = null;
          anim.play("Fox_Idle_Float", 0, 0.3);
        }
      }
      if (f.broken && anim.current !== "Fox_Stagger") {
        attack = null;
        if (climax === 1 || climax === 2) shatterSpirit();
        anim.play("Fox_Stagger", 0, 0.1);
      } else if (!f.broken && !attack && anim.current === "Fox_Stagger" && anim.done()) {
        anim.play("Fox_Idle_Float", 0, 0.35);
      }
      if (!attack && !f.broken && anim.current !== "Fox_Idle_Float" && anim.current !== "Fox_Stagger")
        anim.play("Fox_Idle_Float", 0, 0.3);
      if (life < lastLife - 1e-4) shove.kick(1.2 * (lastLife - life > 0.03 ? 2 : 1));
    }
    lastWarning = f.warning;
    springs?.restore();
    if (studioPose && !studioPose.giant) {
      // studio-6
      if (anim.current !== studioPose.clip) anim.play(studioPose.clip, 0, 0.01);
      if (studioPose.run) studioPose.t += dt;
      scrub = studioPose.t;
    }
    anim.update(dt, scrub);
    // Hover, flinch and recoil on top of the clip (the group faces +Z).
    const back = shove.step(dt);
    const lift =
      (climax === 1 || climax === 2 ? 0.9 * smooth(climaxT, 0, 1.5) : 0) +
      duelOut.x * 5 +
      descend.x * 14;
    duel.scene.position.y =
      hover.to(
        defeated ? 0 : 0.28 + 0.05 * sin(clock * 1.9) - f.flinch * 0.12,
        8,
        dt,
      ) + lift;
    duel.scene.position.z = -back * 0.35;
    duel.scene.rotation.x = lean.to(-f.flinch * 0.25 - back * 0.4, 18, dt);
    // Dash: the clip lunges forward; a little sideways arc makes it acrobatic.
    duel.scene.position.x =
      attack === "Fox_Acrobatic_Dash"
        ? dashSide * 0.6 * sin(min(1, anim.time / 1.2) * PI)
        : duel.scene.position.x * exp(-dt * 6);
    if (attack === "Fox_Acrobatic_Dash" && stage === "lockdown") {
      // In the lockdown she closes the whole gap.
      enemy.getWorldPosition(at);
      const reach = max(0, at.distanceTo(f.hero) - 1.4 - 2.2);
      duel.scene.position.z +=
        reach * smooth(anim.time, 0.45, 0.85) * (1 - smooth(anim.time, 1.05, 1.6));
    }
    uniforms.flash.value = f.flinch * f.flinch;
    uniforms.rim.value =
      attack && !struck
        ? 0.4 + 0.6 * smooth(anim.time, 0, STRIKE)
        : uniforms.rim.value * exp(-dt * 4);
    uniforms.glow.value =
      1 + (attack ? 0.8 : 0) + (stage === "lockdown" ? 0.5 : 0) - (defeated ? 0.9 : 0);
    // Gold on a parry telegraph: hands kindle while she winds up the claw.
    if (attack === "Fox_Claw_Arc" && !struck && dt > 0 && handR) {
      handR.getWorldPosition(p);
      if (Math.random() < dt * 30)
        vfx.emit(EMBER, 1, p, { radius: 0.1, color: GOLD, alt: attackParry ? GOLD : VERMILION, speed: [0.2, 0.8] });
    }
    if (attack === "Fox_Acrobatic_Dash" && dt > 0 && chest && Math.random() < dt * 40) {
      chest.getWorldPosition(p);
      vfx.emit(EMBER, 2, p, { radius: 0.3, color: VERMILION, alt: WHITE, speed: [0.3, 1.2] });
    }
    if (defeated && dt > 0 && chest && Math.random() < dt * 25) {
      chest.getWorldPosition(p);
      vfx.emit(EMBER, 2, p, { radius: 0.6, up: 1.5, color: VERMILION, alt: WHITE });
    }
    const agitation = attack
      ? struck
        ? 0.4
        : 0.6 + 0.6 * smooth(anim.time, 0.3, STRIKE)
      : stage !== "off"
        ? 0.3
        : 0;
    springs?.update(dt, agitation);
    if (handL && dt > 0 && Math.random() < dt * 3) {
      handL.getWorldPosition(p);
      vfx.emit(EMBER, 1, p, { radius: 0.05, color: VERMILION, alt: GOLD, speed: [0.1, 0.4] });
    }
    lastLife = life;
    lens.to(stage === "colossal" && stageT > 1 ? 12 : 0, 1.6, dt);
    setPiece(f);
  }

  /** Phase two, frame by frame: the timeline, the props and Rin's footing. */
  function setPiece(f: FoxFrame) {
    const dt = f.dt;
    if (stage === "off") {
      if (studioPose?.giant) updateColossal(f); // studio-6
      return;
    }
    stageT += dt;
    if (stage === "chase") {
      runChase(f);
      return;
    }
    while (cue < timeline.length && timeline[cue][0] <= stageT) timeline[cue++][1]();
    // A cue can end the set-piece (leave() from a reset inside it).
    if ((stage as Stage) === "off") return;
    fallCooldown = max(0, fallCooldown - dt);

    // The duel form rises into the mist as the colossal takes over.
    if (stage === "colossal") {
      const out = duelOut.to(1, 2.2, dt);
      uniforms.dissolve.value = out;
      if (out > 0.97) duel.scene.visible = false;
      else if (dt > 0 && chest && Math.random() < dt * 40) {
        chest.getWorldPosition(p);
        vfx.emit(EMBER, 3, p, { radius: 0.7, up: 2.5, color: VERMILION, alt: WHITE });
      }
    }
    updateColossal(f);

    // Vortex: opens over the far edge and spits monoliths at the grid.
    const vortex = vortexUp.to(vortexOn ? 1 : 0, vortexOn ? 2.2 : 3.5, dt);
    arena.vortexAmount.value = vortex;
    arena.vortex.position.copy(VORTEX_AT);
    arena.vortex.lookAt(0, 3, 6);
    arena.vortex.rotateZ(clock * 0.4);
    arena.vortex.scale.setScalar(2 + vortex * 18);
    if (vortex > 0.3 && dt > 0 && Math.random() < dt * 30) {
      const a = Math.random() * PI * 2;
      p.copy(VORTEX_AT).add(dir.set(cos(a) * 9 * vortex, sin(a) * 9 * vortex, 0));
      vfx.emit(EMBER, 2, p, { radius: 1, speed: [1, 3], color: VERMILION, alt: GOLD, size: [0.08, 0.2] });
    }

    // The energy sun: raised over the colossal, then slammed onto the grid.
    if (sunOn || sunFall >= 0) {
      if (sunFall < 0) {
        sunR = min(7, sunR + dt * 2);
        // Between the colossal's raised hands and the far edge of the grid,
        // where the gameplay camera can see it gather.
        if (giantOrb) giantOrb.getWorldPosition(p);
        else p.set(0, 18, -30);
        p.lerp(q.set(0, 12.5, -15), 0.65);
        p.y += sunR * 0.3;
        arena.sun.position.lerp(p, arena.sunAmount.value < 0.05 ? 1 : 1 - exp(-dt * 8));
      } else {
        sunFall += dt;
        const k = min(1, sunFall / 0.5);
        arena.sun.position.lerpVectors(sunFrom, p.set(0, 1.5, 0), k * k);
        if (dt > 0) vfx.emit(EMBER, 6, arena.sun.position, { radius: sunR, color: VIOLET_RED, alt: VERMILION });
      }
      arena.sunAmount.value = min(1, arena.sunAmount.value + dt * 2);
      arena.sun.scale.setScalar(sunR * (1 + 0.04 * sin(clock * 9)));
    } else if (climax === 0 || climax === 3) {
      if (orbFly < 0) arena.sunAmount.value = max(0, arena.sunAmount.value - dt * 4);
    }

    // Shockwave reaching Rin: a parry or a dodge in the window beats it.
    if (!slamResolved) {
      const r = arena.waveRadius,
        d = Math.hypot(hero.x, hero.z);
      if (r < 0 || r >= d) {
        slamResolved = true;
        if (lastLife < slamLife - 1e-4) {
          host?.notice("Cataclysm repelled");
          vfx.emit(SPARK, 60, p.copy(hero).setY(1), { dir: dir.set(0, 1, 0), cone: 1, speed: [6, 16], color: GOLD, alt: WHITE });
        } else if (r >= d && !f.invincible) {
          host?.hurt(2200, p.set(0, 0, 0), true);
        }
      }
    }

    // Floor: pillars push her, a fallen tile drops her into the void.
    for (const e of arena.events) {
      if (e.type === "monolith") {
        playSlot("sfx_boss_vortex_monolith", 0.94, 0.82);
        if (Math.hypot(e.at.x - hero.x, e.at.z - hero.z) < 1.7 && !f.invincible)
          host?.hurt(800, e.at, true);
      } else if (e.type === "pillar") {
        playSlot("sfx_env_tile_shift", 1.08, 0.78);
        arena.grid.tileAt(e.k, p);
        if (e.k % 5 === 0)
          vfx.emit(EMBER, 6, p.setY(0.3), { up: 3, speed: [2, 6], color: VERMILION, alt: GOLD });
        if (e.k === arena.grid.index(hero.x, hero.z) && !f.invincible)
          host?.hurt(700, p, false);
      } else if (e.type === "collapse" && e.k % 7 === 0) {
        playSlot("sfx_env_tile_shift", 0.84, 0.74);
        arena.grid.tileAt(e.k, p);
        vfx.emit(INK, 3, p.setY(0), { speed: [1, 3], color: "#1a0408" });
      }
    }
    arena.events.length = 0;
    const footing = arena.collide(hero, f.airborne);
    // The grid is still assembling under her for the first seconds.
    if (footing === "fall" && fallCooldown <= 0 && (stage !== "colossal" || stageT > 3)) {
      fallCooldown = 0.6;
      vfx.emit(EMBER, 30, p.copy(hero).setY(0.5), { radius: 0.6, up: -2, color: CRIMSON, alt: VERMILION });
      host?.hurt(1200, p, true);
      arena.safest(hero, q);
      hero.x = q.x;
      hero.z = q.z;
      vfx.flare(p.copy(hero).setY(1), GOLD, 30);
      vfx.rune(p.setY(0.05), 1.2, 0.8, GOLD, 1);
      host?.notice("Fell into the void");
    }

    // Lockdown: she descends inside the barrier, which keeps Rin in.
    if (stage === "lockdown") {
      const d = descend.to(0, 2.6, dt);
      const wall = barrierUp.to(1, 2.4, dt);
      arena.barrierAmount.value = wall;
      if (!landed && d < 0.02) {
        landed = true;
        descend.reset(0);
        enemy.getWorldPosition(at);
        vfx.shock(p.copy(at).setY(0.5), 1, 0.6);
        vfx.emit(EMBER, 70, p, { ring: 1.5, up: 2, speed: [3, 9], color: VERMILION, alt: WHITE });
        vfx.fissure(at, 5, 1.6, CRIMSON);
        arena.grid.kick(at.x, at.z, 10, 4.5);
        host?.jolt(0.6);
        host?.arm(false);
      }
      const limit = BARRIER - 0.6,
        r = Math.hypot(hero.x, hero.z);
      if (r > limit) {
        hero.x *= limit / r;
        hero.z *= limit / r;
        arena.barrierFlash.value = 1;
      }
      // The climax: the nine-tailed spirit rises behind her with an orb.
      if (landed && climax === 0 && !attack && !f.broken && f.life > 0 && (climaxForced || f.life <= 0.3)) {
        climax = 1;
        climaxT = 0;
        host?.arm(true);
        host?.notice("Nine-Tailed Fox Spirit");
        playSlot("sfx_boss_colossal_roar", 1.02, 0.96);
      }
      if (climax === 1 || climax === 2) {
        climaxT += dt;
        enemy.getWorldPosition(at);
        dir.subVectors(at, hero).setY(0).normalize();
        // Beyond the barrier's far wall, backlit against the void.
        arena.spirit.position.copy(at).addScaledVector(dir, 12).setY(3.9);
        const s = spiritUp.to(1, 1.6, dt);
        arena.spiritAmount.value = s;
        arena.spirit.scale.set(14 * (0.85 + 0.15 * s), 14 * (0.85 + 0.15 * s), 1);
        // The orb gathers between her hands.
        (chest ?? root).getWorldPosition(p);
        p.addScaledVector(dir, -0.55).y += 0.2;
        arena.sun.position.copy(p);
        arena.sun.scale.setScalar(0.08 + 0.32 * smooth(climaxT, 0, 2.6));
        arena.sunAmount.value = min(1, arena.sunAmount.value + dt * 3);
        if (dt > 0 && Math.random() < dt * 50)
          vfx.emit(EMBER, 2, p, { ring: 2.5, pull: 9, gravity: 0, color: GOLD, alt: VERMILION, life: [0.3, 0.6] });
      } else {
        arena.spiritAmount.value = spiritUp.to(0, 2.5, dt);
      }
      if (orbFly >= 0) {
        orbFly += dt;
        const k = min(1, orbFly / 0.18);
        arena.sun.position.lerpVectors(orbFrom, p.copy(hero).setY(1.1), k);
        if (k >= 1) {
          orbFly = -1;
          arena.sunAmount.value = 0;
          host?.impact(2, true);
          host?.jolt(0.8);
          arena.wave(hero.x, hero.z, 14, 7);
          p.copy(hero).setY(1);
          vfx.sphere(p, 0.6, 6, 0.7, VERMILION, 1);
          vfx.flare(p, WHITE, 90);
          vfx.emit(EMBER, 90, p, { radius: 1, speed: [4, 12], color: VERMILION, alt: GOLD });
        }
      }
    }
  }
  /** A parry (or a break) on the climax: the orb bursts gold, the spirit fades. */
  function shatterSpirit() {
    climax = 3;
    orbFly = -1;
    p.copy(arena.sun.position);
    arena.sunAmount.value = 0;
    vfx.emit(SPARK, 90, p, { cone: 3, speed: [6, 18], color: GOLD, alt: WHITE });
    vfx.flare(p, GOLD, 110);
    vfx.shock(p, 1.2, 0.6);
    playSlot("sfx_stagger_break", 1.08, 0.94);
    host?.notice("Spirit shattered");
  }

  function updateColossal(f: FoxFrame) {
    if (studioPose?.giant) {
      // studio-6: the colossal stands in the open for the studio.
      colossal.visible = true;
      giantUniforms.fade.value = 1;
      giantUniforms.dissolve.value = 0;
    }
    if (!colossal.visible) return;
    const dt = f.dt;
    const r = giantRise.to(1, 0.95, dt);
    colossal.position.y = -46 + (COLOSSAL_AT.y + 46) * r;
    if (dissolving) {
      const d = min(1, giantUniforms.dissolve.value + dt / 1.8);
      giantUniforms.dissolve.value = d;
      giantUniforms.fade.value = 1 - d;
      if (dt > 0)
        for (const b of giantEmbers) {
          b.getWorldPosition(p);
          vfx.emit(EMBER, 3, p, { radius: 3.5, up: 4, speed: [1, 5], life: [1, 2], color: VERMILION, alt: WHITE, size: [0.1, 0.3] });
        }
      if (d >= 1) colossal.visible = false;
    } else giantUniforms.fade.value = r;
    if (giantAnim.current === "Colossal_Beckon_Vortex" && giantHand && dt > 0 && Math.random() < dt * 20) {
      giantHand.getWorldPosition(p);
      vfx.emit(EMBER, 3, p, { radius: 2.5, speed: [1, 4], color: VERMILION, alt: WHITE, size: [0.08, 0.2] });
    }
    giantUniforms.glow.value = 1 + 0.4 * sin(clock * 0.8) + (sunOn ? 0.6 : 0);
    arena.glow.value = 1 + (sunOn ? 1.2 : 0) + 0.3 * sin(clock * 0.5);
    giantSprings?.restore();
    if (studioPose?.giant) {
      // studio-6
      if (giantAnim.current !== studioPose.clip) giantAnim.play(studioPose.clip, 0, 0.01);
      if (studioPose.run) studioPose.t += dt;
      giantAnim.update(0, studioPose.t);
    } else giantAnim.update(dt);
    giantSprings?.update(dt, 0.2);
  }

  /** Draw everything once behind the loading screen so their programs compile. */
  function warm(on: boolean) {
    arena.warm(on);
    chase.warm(on);
    if (on) {
      root.visible = true;
      colossal.visible = true;
      giantUniforms.fade.value = 1;
      giantUniforms.dissolve.value = 0.3;
      uniforms.dissolve.value = 0.3;
      colossal.position.set(0, -6, -40);
      anim.update(0.016);
      giantAnim.update(0.016);
    } else {
      root.visible = selected === "fox";
      colossal.visible = false;
      giantUniforms.fade.value = 0;
      giantUniforms.dissolve.value = 0;
      uniforms.dissolve.value = 0;
    }
  }
  anim.play("Fox_Idle_Float", 0, 0.01);
  giantAnim.play("Colossal_Cradle_Orb", 0, 0.01);
  const api = {
    root,
    colossal,
    arena,
    select,
    reset,
    update,
    warm,
    get selected() {
      return selected;
    },
    /** Her phase-two stage: off, colossal (set-piece) or lockdown (finale). */
    get stage() {
      return stage;
    },
    /** Rin's blade cannot reach her (only a parried blow counts). */
    get immune() {
      return stage === "chase" || stage === "colossal" || (stage === "lockdown" && !landed);
    },
    /** The set-piece holds the attack clock. */
    get holding() {
      return stage === "chase" || stage === "colossal" || (stage === "lockdown" && !landed);
    },
    chase,
    /** The intermission runs: main.ts lifts her arena clamp and forces the sprint. */
    get chasing() {
      return stage === "chase";
    },
    /** Where the chase runs her (null: her own input). */
    get drive() {
      return stage === "chase" ? chase.drive : null;
    },
    /** How far the camera rises with her through a grapple. */
    get lift() {
      return stage === "chase" ? chase.lift : 0;
    },
    /** Attack clock speed: the lockdown is relentless. */
    get tempo() {
      return stage === "lockdown" && landed ? 1.35 : 1;
    },
    /** Extra field of view (degrees) so the colossal set-piece fits the frame. */
    get lens() {
      return stage === "chase" ? chase.lens : lens.x;
    },
    /** 0..1 blood-red lighting for the void. */
    get eclipse() {
      return stage === "chase" ? 0.85 - 0.55 * chase.cool : arena.amount;
    },
    /** True while a set-piece blow can be parried or perfect-dodged at Rin. */
    window: () => selected === "fox" && waveWindow(),
    /** Debug panel: jump to the colossal or straight to the lockdown climax. */
    debug(kind: "chase" | "colossal" | "duel", life: number, f?: { hero: T.Vector3; body?: T.Object3D }) {
      if (selected !== "fox") select("fox");
      lastLife = life;
      defeated = false;
      if (kind === "chase") startChase({ hero: f?.hero ?? hero, body: f?.body } as FoxFrame);
      else if (kind === "colossal") startColossal();
      else {
        leave();
        enterVoid();
        startLockdown(true);
      }
    },
    /** studio-6: hold a clip (null: give her back to the fight). */
    studio: {
      pose(clip: string | null, big = false) {
        studioPose = clip ? { clip, t: 0, giant: big, run: true } : null;
        // studio-7: she is simply there; the rise out of the mist is the fight's.
        if (clip && big) giantRise.reset(1);
        if (!clip && !colossal.visible) return;
        if (!clip && stage === "off") colossal.visible = false;
      },
      get held() {
        return studioPose;
      },
      seek(t: number) {
        if (studioPose) studioPose.t = t;
      },
      run(on: boolean) {
        if (studioPose) studioPose.run = on;
      },
      next(name: string) {
        studioNext = name;
      },
      clips(big: boolean) {
        const p = big ? giantAnim : anim;
        const src = big ? giant.animations : duel.animations;
        return src.map((c) => ({ name: c.name, dur: p.duration(c.name), loop: !ONE_SHOT.has(c.name) }));
      },
      head(big: boolean) {
        return (big ? giantBone("Head") : bone("Head")) ?? (big ? giant.scene : duel.scene);
      },
    },
    /** For the inspector / QA: the clip playing now and its time. */
    state: () => ({
      clip: anim.current,
      t: anim.time,
      giant: giantAnim.current,
      giantT: giantAnim.time,
      colossal: colossal.visible,
      springs: springs?.count ?? 0,
      stage,
      stageT,
      climax,
      landed,
      chase: chase.state(),
    }),
  };
  // Read-only handle for QA scripts and the console.
  (window as unknown as { __fox: typeof api }).__fox = api;
  return api;
}
