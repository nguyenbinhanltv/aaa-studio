// Kaede, the third hero (milestone 08, step 4): her body, toon materials, springs and her own controller, with the
// 20 clips of milestone 07 (public/assets/kaede, built by work/kaede08/). main.ts hands her the frame when the squad's
// active index is 2, as it hands Qingxiao (index 1) to team.ts.
//
// Moves: walk / run (start, loop, stop, 180 turn), jump and land, dodge (back, left, right), a four-strike scythe combo
// (attack), Scythe_Heavy (E), and the empowered Scythe_4 (R, once her Resonance gauge is full). She takes Hit_React when
// struck and plays Victory when the fight is won. Each strike lands on the construct from the clip's own hitbox window
// (kaede-events.json, the QClipMeta format of qingxiao-events.json), so timing and reach follow the animation.
//
// Root motion: the clips' Root bone travel is taken off the skeleton at load and applied to the hero from the
// events' `root` curves (forward, side), the way team.ts moves Qingxiao.
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { boneSpringChains, type BoneChainSpec } from "./secondary";
import { kaedeFrame, kaedeMaterials, kaedeOutline, kaedePreset, kaedeTextures, KAEDE_U } from "./kaedetoon";
import { type impactKit } from "./impact";
import { type Havoc } from "./havoc";
import { cooldowns, type Key, notice } from "./ui";
import { playSlot, sound } from "./sound";
import { kaedeTrail } from "./kaedetrail";
import { kaedeSound } from "./kaedesound";
import { kaedeGhost } from "./kaedeghost";

export const KAEDE_CLIPS = [
  "Idle", "Idle_Look", "Walk", "Run_Loop", "Run_Start", "Run_Stop", "Turn_180", "Jump", "Land",
  "Dodge_Back", "Dodge_Left", "Dodge_Right", "Scythe_1", "Scythe_2", "Scythe_3", "Scythe_4", "Scythe_Heavy",
  "Hit_React", "Intro", "Victory",
] as const;
export type KaedeClip = (typeof KAEDE_CLIPS)[number];

type Hitbox = {
  start: number;
  end: number;
  hitstopMs: number;
  heavy?: boolean;
  final?: boolean;
  arc?: { c: number[]; n: number[]; a: number[]; sweep: number; r: number; t0: number; t1: number };
};
export type KaedeMeta = {
  duration: number;
  fps: number;
  loop: boolean;
  hitboxWindow: Hitbox[];
  smearWindow: [number, number][];
  vfxTrigger: { t: number; kind: string; params?: Record<string, unknown> }[];
  cancel?: number;
  speed?: number;
  root?: { forward: number[]; side: number[] };
};
type Result = "ok" | "busy" | "no";
type Kind = "combo" | "heavy" | "ult" | "dodge" | "jump" | "land" | "hurt" | "victory" | "intro" | "entry" | "cine" | "preview";
type Cue = { t: number; fire: () => void };
type Act = { kind: Kind; clip: KaedeClip; t: number; dur: number; meta: KaedeMeta; hit: number; power: number; yaw: number;
  rf: number; rs: number; stage: number; cues: Cue[]; rate: number };
type Gait = "idle" | "walk" | "start" | "run" | "stop" | "turn";

const CRIMSON = "#ff3d5a";
// world.ts: the sun sits at (-4.6, 13, -24) from the arena centre it follows; toward it, for her toon key light
const SUN = new T.Vector3(-4.6, 13, -24).normalize();
const RUN = 3.76; // kaede-events.json Run_Loop.speed (m/s)
const WALK = 0.93;
const GRAVITY = 17;
const LEAP = 5.6;
const REACH = 4.8; // to the construct's centre: her 2.4 m scythe plus its body (team.ts: Qingxiao 4.8 drawn, 6.3 sheathed)
const HEAVY_REACH = 6;
// damage per hit (team.ts strike(): Qingxiao's ground strings are ~1280 a stage)
// entry: the swap-in strike (Scythe_1); the full one (concerto 100) is Scythe_Heavy at power ENTRY_FULL
const WEIGHT: Record<Kind, number> = { combo: 1350, heavy: 2650, ult: 5200, dodge: 0, jump: 0, land: 0, hurt: 0, victory: 0, intro: 0,
  entry: 1100, cine: 0, preview: 0 };
const ENTRY_FULL = 2.2;
// the boss cutscenes' hero beats (cinematics.ts) in her clips, and the rate that puts her blow on the beat's impact
const CINE: Record<string, [KaedeClip, number]> = {
  Intro_Draw: ["Intro", 1],
  Phase2_Brace: ["Hit_React", 1],
  Clash_Finisher: ["Scythe_Heavy", 0.82], // her slam (0.8 s into the clip) lands on the execute at ~0.97 s
};

export async function kaede(o: {
  scene: T.Scene;
  hero: T.Group;
  target: T.Vector3;
  device: T.WebGLRenderer;
  kit: Awaited<ReturnType<typeof impactKit>>;
  vfx: Havoc;
  deal: (power: number, shred: number, heavy: boolean, stop: number) => void;
  impact: (kind?: number) => void;
  protect: (time: number) => void;
  base?: string;
}) {
  const base = o.base ?? "/assets/kaede/";
  const [gltf, meta, table, chains] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + "kaede.glb"),
    fetch(base + "kaede-events.json").then((r) => r.json()) as Promise<{ fps: number; clips: Record<KaedeClip, KaedeMeta> }>,
    fetch(base + "materials.json").then((r) => r.json()),
    fetch(base + "chains.json").then((r) => r.json()),
  ]);
  const presets = { outdoor: { key: [0.55, 0.56, 0.62], rim: [-0.597, 0.398, -0.697], key_col: [1, 0.86, 0.7],
    amb_col: [0.8, 0.86, 1], rim_col: [0.85, 0.92, 1], rim_k: 0.3, spec_k: 0.65 } }; // materials07.json 'outdoor'
  kaedePreset(presets.outdoor);

  // body: the toon materials and the outline drawn from her own skin
  const model = gltf.scene;
  const mats = kaedeMaterials(table, kaedeTextures(base + "tex/"));
  const bodies: T.SkinnedMesh[] = [];
  model.traverse((n) => {
    if (!(n instanceof T.Mesh)) return;
    const key = table.standins[(n.material as T.Material).name];
    const m = key ? mats[key] : null;
    if (!m) {
      n.visible = false;
      return;
    }
    n.material = m;
    n.castShadow = n.receiveShadow = true;
    n.frustumCulled = false;
    if (n instanceof T.SkinnedMesh && n.geometry.attributes._inkw) bodies.push(n);
  });
  for (const b of bodies) kaedeOutline(b, table);
  // the scythe's glow (materials.json glow_gain): it rises with her Resonance gauge and flares through big swings
  const glows = Object.values(mats).flatMap((m) => (m instanceof T.ShaderMaterial && m.uniforms.uGlowGain ? [m.uniforms.uGlowGain] : []));
  const glowBase = glows.map((u) => u.value as number);
  let glowK = 1, clock = 0;
  const holder = new T.Group();
  holder.name = "Kaede";
  holder.add(model);
  holder.visible = false;
  o.hero.add(holder);
  const bone = (n: string) => model.getObjectByName(n) as T.Bone;
  const tip = bone("blade_tip"), hilt = bone("blade_hilt"), head = bone("J_Bip_C_Head");
  const trail = kaedeTrail(o.scene);
  const snd = kaedeSound();
  const tipAt = new T.Vector3(), hubAt = new T.Vector3();

  // clips: the Root bone's travel comes off the skeleton (the hero carries it)
  for (const c of gltf.animations) {
    for (const tr of c.tracks) {
      if (tr.name !== "Root.position") continue;
      const v = tr.values;
      for (let i = 0; i < v.length; i += 3) {
        v[i] = v[0];
        v[i + 2] = v[2];
      }
    }
  }
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(gltf.animations.map((c) => [c.name as KaedeClip, c]));
  const ghost = kaedeGhost(o.scene, model, clips, CRIMSON);
  for (const name of KAEDE_CLIPS) if (!clips.has(name) || !meta.clips[name]) throw new Error("Kaede: missing clip " + name);
  const acts = new Map(KAEDE_CLIPS.map((n) => {
    const a = mixer.clipAction(clips.get(n)!);
    const loop = meta.clips[n].loop;
    a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    return [n, a] as const;
  }));
  let playing: KaedeClip | null = null;
  function play(n: KaedeClip, fade = 0.14, at = 0) {
    const next = acts.get(n)!;
    if (playing === n && meta.clips[n].loop) return;
    const prev = playing ? acts.get(playing)! : null;
    next.reset();
    next.timeScale = 1;
    next.time = at;
    next.setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
    playing = n;
  }

  // springs: the game's solver, her chains (chains.json), the solver's Mixamo capsule names on her VRoid bones
  const specs: BoneChainSpec[] = chains.base.map((c: { bones: string[]; kind: string }) => ({ ...chains.spec[c.kind], bones: c.bones }));
  const sway = boneSpringChains((n) => bone(chains.mixamo[n] ?? n), specs, chains.capsules);

  // state
  // hits / swings: strikes that reached the construct and all strikes (tests read them)
  const s = { gauge: 0, act: null as Act | null, gait: "idle" as Gait, alt: 0, vy: 0, airborne: false, hits: 0, swings: 0, miss: "" };
  const pos = o.hero.position;
  const fwd = new T.Vector3(), side = new T.Vector3(), tmp = new T.Vector3(), at = new T.Vector3(), dirV = new T.Vector3();
  const last = new T.Vector3(), vel = new T.Vector3();
  let heading = o.hero.rotation.y, wish = heading, combo = 0, comboLeft = 0, shown = false, cd: Record<Key, number> | null = null;

  const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const yawOf = (v: T.Vector3) => Math.atan2(v.x, v.z);
  function face(move: T.Vector3, locked: boolean) {
    if (locked || pos.distanceTo(o.target) < 8) heading = yawOf(tmp.subVectors(o.target, pos));
    else if (move.lengthSq() > 0) heading = yawOf(move);
    o.hero.rotation.y = heading;
  }
  function start(kind: Kind, clip: KaedeClip, power = 1, stage = 0, fade = 0.08, rate = 1) {
    const m = meta.clips[clip];
    s.act = { kind, clip, t: 0, dur: m.duration, meta: m, hit: 0, power, yaw: heading, rf: m.root?.forward[0] ?? 0,
      rs: m.root?.side[0] ?? 0, stage, cues: cues(kind, m, clip), rate };
    play(clip, fade);
    acts.get(clip)!.timeScale = rate;
  }
  // sounds and effects on the clip's own timeline (kaede-events.json), so they follow the blade
  const SWING_PEAK = 0.18; // s: where kaedesfx swing is loudest
  const HEAVY_THUD = 0.372; // s: the thud in kaedesfx heavy
  // (times in the clip's own seconds: an act's clock runs at its rate)
  function cues(kind: Kind, m: KaedeMeta, clip: KaedeClip): Cue[] {
    const c: Cue[] = [];
    const d = m.duration;
    const ev = (k: string) => m.vfxTrigger.filter((e) => e.kind === k).map((e) => e.t * d);
    const swing = kind === "combo" || kind === "ult" || (kind === "entry" && clip === "Scythe_1");
    const slam = clip === "Scythe_Heavy" && (kind === "heavy" || kind === "entry" || kind === "cine");
    if (swing)
      m.smearWindow.forEach(([a], i) => c.push({ t: Math.max(0, a * d - SWING_PEAK),
        fire: () => snd.play("swing", kind === "ult" ? 0.86 : [1.04, 0.98, 1, 0.92][(s.act?.stage ?? 1) - 1] ?? 1, kind === "ult" ? 1 : 0.9, i) }));
    if (slam) {
      const land = ev("land")[0] ?? d * 0.42;
      // a cutscene brings its own sound; the slam's ground mark is hers
      if (kind !== "cine") c.push({ t: Math.max(0, land - HEAVY_THUD), fire: () => snd.play("heavy", 1, 1) });
      c.push({ t: land, fire: () => {
        tip.getWorldPosition(tipAt).setY(0.03);
        o.kit.slam(tipAt, kind === "entry" ? 4 : 3.4, CRIMSON);
        o.kit.particles.emit(tipAt, 1.6, 0.5, 260, false, undefined, CRIMSON);
      } });
    }
    if (kind === "ult") c.push({ t: 0, fire: () => {
      snd.play("harvest", 1, 1);
      o.kit.dome(pos, 3.4, 0.55, CRIMSON);
      o.kit.vortex(pos, 1.9, 2.6, 0.9, CRIMSON);
      o.kit.particles.emit(tmp.copy(pos).setY(1.1), 2.4, 0.7, 420, true, undefined, CRIMSON);
    } });
    if (kind === "land") c.push({ t: 0, fire: () => sound("step", 0.72, 1.1) });
    if (kind === "dodge") for (const t of ev("land")) c.push({ t: Math.min(t, d - 0.02), fire: () => sound("step", 0.9, 0.6) });
    if (kind === "jump") for (const t of ev("leap")) c.push({ t, fire: () => {
      sound("step", 1.1, 0.7);
      o.kit.particles.emit(pos, 0.9, 0.25, 90, false, undefined, CRIMSON);
    } });
    return c.sort((x, y) => x.t - y.t);
  }
  // the root curve at time t (seconds), forward and side, in metres
  function rootAt(m: KaedeMeta, t: number) {
    if (!m.root) return [0, 0];
    const f = m.root.forward, n = f.length - 1, x = Math.min(n, Math.max(0, (t / m.duration) * n)), i = Math.floor(x), k = x - i;
    const j = Math.min(n, i + 1);
    return [f[i] + (f[j] - f[i]) * k, m.root.side[i] + (m.root.side[j] - m.root.side[i]) * k];
  }
  function travel(a: Act) {
    const [f, sd] = rootAt(a.meta, a.t);
    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    side.set(-Math.cos(heading), 0, Math.sin(heading)); // her right
    pos.addScaledVector(fwd, f - a.rf).addScaledVector(side, sd - a.rs);
    a.rf = f;
    a.rs = sd;
  }

  function strike(a: Act, hb: Hitbox) {
    const light = a.kind === "combo" || (a.kind === "entry" && a.clip === "Scythe_1");
    const reach = light ? REACH : HEAVY_REACH;
    tmp.subVectors(o.target, pos).setY(0);
    const d = tmp.length();
    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    const ahead = d < 0.01 || fwd.dot(tmp.normalize()) > -0.25;
    // the cut along the scythe's swing, at the target when it is in reach
    o.hero.updateMatrixWorld();
    if (hb.arc) {
      at.fromArray(hb.arc.c).applyMatrix4(o.hero.matrixWorld);
      dirV.fromArray(hb.arc.a).transformDirection(o.hero.matrixWorld);
    } else {
      at.copy(pos).addScaledVector(fwd, 1.4).setY(1.1);
      dirV.set(1, 0.3, 0);
    }
    const near = d < reach && ahead;
    s.swings++;
    if (near) s.hits++;
    else s.miss = `d ${d.toFixed(2)} ahead ${ahead}`;
    if (near) at.copy(o.target).setY(1.2);
    const heavy = !!hb.heavy || !light;
    o.vfx.cut(at, dirV, heavy ? 5.6 : 4.2, heavy ? 0.16 : 0.11, 0.3, CRIMSON, 0.35);
    if (!near) return;
    if (heavy) {
      o.kit.shock(o.target, a.kind === "ult" ? 9 : 5.2, 0.62, CRIMSON);
      o.kit.dome(o.target, a.kind === "ult" ? 7 : 4.6, 0.6, CRIMSON);
    }
    const n = Math.max(1, a.meta.hitboxWindow.length);
    o.deal((WEIGHT[a.kind] * a.power) / (a.kind === "combo" ? n : 1), a.kind === "ult" ? 38 : a.kind === "entry" ? (heavy ? 30 : 14) : heavy ? 18 : 9,
      heavy, hb.hitstopMs / 1000);
    if (a.kind !== "ult") s.gauge = Math.min(100, s.gauge + (heavy ? 18 : 12) / (a.kind === "combo" ? n : 1));
    if (a.kind === "ult" && hb.final) o.impact(1);
  }

  function input(k: "attack" | Key | "Space", move: T.Vector3, locked: boolean): Result {
    if (s.act?.kind === "preview") s.act = null;
    const a = s.act;
    if (a && (a.kind === "ult" || a.kind === "victory" || a.kind === "intro" || a.kind === "cine")) return "busy";
    const free = !a || (a.meta.cancel !== undefined && a.t >= a.meta.cancel * a.dur) || a.kind === "land";
    if (k === "Shift") {
      if (cd && cd.Shift > 0) return "no";
      if (a && a.kind !== "combo" && a.kind !== "land" && a.kind !== "hurt" && !free) return "busy";
      if (s.airborne) return "no";
      // relative to where she faces: sideways -> Left / Right, otherwise back (she has no forward roll)
      let clip: KaedeClip = "Dodge_Back";
      if (move.lengthSq() > 0) {
        const rel = turn(heading, yawOf(move));
        if (Math.abs(rel) > 0.6 && Math.abs(rel) < 2.4) clip = rel > 0 ? "Dodge_Left" : "Dodge_Right";
      }
      if (locked || pos.distanceTo(o.target) < 8) o.hero.rotation.y = heading = yawOf(tmp.subVectors(o.target, pos));
      // an afterimage where she stood, and the wake thrown out along her step
      if (shown && playing) ghost.spawn(pos, heading, s.alt, playing, acts.get(playing)!.time, 0.3, 0);
      fwd.set(Math.sin(heading), 0, Math.cos(heading));
      side.set(-Math.cos(heading), 0, Math.sin(heading));
      const away = clip === "Dodge_Back" ? fwd.negate() : clip === "Dodge_Left" ? side.negate() : side;
      start("dodge", clip, 1, 0, 0.05);
      o.kit.wake(pos, away, CRIMSON);
      o.protect(0.42);
      if (cd) cd.Shift = cooldowns.Shift;
      playSlot("sfx_dodge_whoosh", 0.92, 0.9);
      return "ok";
    }
    if (k === "Space") {
      if (s.airborne || (a && !free)) return a ? "busy" : "no";
      start("jump", "Jump", 1, 0, 0.06);
      return "ok";
    }
    if (s.airborne) return "no";
    if (k === "attack") {
      if (a && !free) return "busy";
      const stage = a?.kind === "combo" || a?.kind === "entry" || comboLeft > 0 ? (combo % 4) + 1 : 1;
      combo = stage;
      face(move, locked);
      start("combo", ("Scythe_" + stage) as KaedeClip, 1, stage);
      return "ok";
    }
    if (k === "E") {
      if (cd && cd.E > 0) return "no";
      if (a && !free) return "busy";
      face(move, locked);
      start("heavy", "Scythe_Heavy");
      if (cd) cd.E = cooldowns.E;
      combo = 0;
      return "ok";
    }
    if (k === "R") {
      if (s.gauge < 100 || (cd && cd.R > 0)) return "no";
      if (a && !free) return "busy";
      face(move, locked);
      start("ult", "Scythe_4", 1);
      s.gauge = 0;
      o.protect(meta.clips.Scythe_4.duration);
      if (cd) cd.R = cooldowns.R;
      notice("Crimson Harvest");
      combo = 0;
      return "ok";
    }
    return "no";
  }

  function gaitUpdate(dt: number, move: T.Vector3, sprint: boolean, walk: boolean) {
    const moving = move.lengthSq() > 0;
    if (moving) wish = yawOf(move);
    const g = s.gait;
    if (g === "idle") {
      if (moving) {
        heading = wish;
        s.gait = walk ? "walk" : "start";
        play(walk ? "Walk" : "Run_Start", 0.12);
        startT = 0;
        startF = meta.clips.Run_Start.root?.forward[0] ?? 0;
      } else play(idleT > 9 ? "Idle_Look" : "Idle", 0.25);
    }
    if (s.gait === "walk") {
      if (!moving) return toIdle();
      if (!walk) {
        s.gait = "run";
        play("Run_Loop", 0.2);
      }
      heading += turn(heading, wish) * (1 - Math.exp(-10 * dt));
      pos.addScaledVector(fwd.set(Math.sin(heading), 0, Math.cos(heading)), WALK * dt);
    } else if (s.gait === "start") {
      const m = meta.clips.Run_Start;
      startT += dt;
      heading += turn(heading, wish) * (1 - Math.exp(-14 * dt));
      const [f] = rootAt(m, Math.min(startT, m.duration));
      pos.addScaledVector(fwd.set(Math.sin(heading), 0, Math.cos(heading)), f - startF);
      startF = f;
      if (!moving && startT > 0.2) return stopRun();
      if (startT >= m.duration) {
        s.gait = "run";
        play("Run_Loop", 0.12);
      }
    } else if (s.gait === "run") {
      if (!moving) return stopRun();
      if (walk) {
        s.gait = "walk";
        play("Walk", 0.25);
      }
      if (Math.abs(turn(heading, wish)) > 2.6) {
        s.gait = "turn";
        startT = 0;
        play("Turn_180", 0.08);
        return;
      }
      heading += turn(heading, wish) * (1 - Math.exp(-9 * dt));
      pos.addScaledVector(fwd.set(Math.sin(heading), 0, Math.cos(heading)), RUN * (sprint ? 1.2 : 1) * dt);
      acts.get("Run_Loop")!.timeScale = sprint ? 1.2 : 1; // her stride keeps pace with the sprint, so her feet do not slide
    } else if (s.gait === "stop") {
      const m = meta.clips.Run_Stop;
      startT += dt;
      const [f] = rootAt(m, Math.min(startT, m.duration));
      pos.addScaledVector(fwd.set(Math.sin(heading), 0, Math.cos(heading)), f - startF);
      startF = f;
      if (moving && startT > 0.25) {
        s.gait = "run";
        play("Run_Loop", 0.18);
      } else if (startT >= m.duration) toIdle();
    } else if (s.gait === "turn") {
      const m = meta.clips.Turn_180;
      startT += dt;
      if (startT >= m.duration) {
        heading += Math.PI;
        s.gait = moving ? "run" : "idle";
        play(moving ? "Run_Loop" : "Idle", 0.1);
      }
    }
    o.hero.rotation.y = heading;
  }
  let startT = 0, startF = 0, idleT = 0;
  function stopRun() {
    s.gait = "stop";
    startT = 0;
    startF = meta.clips.Run_Stop.root?.forward[0] ?? 0;
    play("Run_Stop", 0.1);
  }
  function toIdle() {
    s.gait = "idle";
    idleT = 0;
    play("Idle", 0.2);
  }

  /** One frame of her controls (main.ts calls it when she is the active hero and nothing scripted has the controls). */
  function tick(dt: number, move: T.Vector3, sprint: boolean, walk: boolean) {
    if (!shown) {
      heading = o.hero.rotation.y; // the swap has aimed the hero; she takes the field facing that way
      return;
    }
    comboLeft = Math.max(0, comboLeft - dt);
    idleT += dt;
    if (s.gait !== "idle") idleT = 0;
    // air: the leap of Jump, then falling until the ground
    if (s.airborne) {
      s.vy -= GRAVITY * dt;
      s.alt += s.vy * dt;
      if (move.lengthSq() > 0) {
        heading += turn(heading, yawOf(move)) * (1 - Math.exp(-6 * dt));
        pos.addScaledVector(move, 3.2 * dt);
        o.hero.rotation.y = heading;
      }
      if (s.alt <= 0) {
        s.alt = 0;
        s.vy = 0;
        s.airborne = false;
        start("land", "Land", 1, 0, 0.05);
        o.kit.particles.emit(pos, 1.2, 0.3, 160, false, undefined, CRIMSON);
      }
    }
    if (s.act?.kind === "cine") {
      s.act = null;
      toIdle();
    }
    const a = s.act; // after landing: Land replaces the leap
    if (a) {
      const t0 = a.t;
      a.t += dt * a.rate;
      if (a.kind === "preview") {
        // a clip on its own: its travel, no hits
        if (a.meta.loop) a.t %= a.dur;
        travel(a);
        if (a.t >= a.dur) {
          s.act = null;
          toIdle();
        }
        return;
      }
      while (a.cues.length && a.cues[0].t <= a.t) a.cues.shift()!.fire();
      if (a.kind === "jump" && !s.airborne) {
        const leap = a.meta.vfxTrigger.find((e) => e.kind === "leap");
        if (leap && t0 < leap.t * a.dur && a.t >= leap.t * a.dur) {
          s.airborne = true;
          s.vy = LEAP;
        }
      }
      if (!s.airborne || a.kind !== "jump") travel(a);
      while (a.hit < a.meta.hitboxWindow.length && a.t >= a.meta.hitboxWindow[a.hit].start * a.dur) strike(a, a.meta.hitboxWindow[a.hit++]);
      if (a.t >= a.dur && !(a.kind === "jump" && s.airborne)) {
        if (a.kind === "combo") comboLeft = 0.7;
        if (a.kind === "combo" && a.stage === 4) combo = 0;
        s.act = null;
        s.gait = "idle";
        play(move.lengthSq() > 0 ? "Run_Loop" : "Idle", 0.2);
        if (move.lengthSq() > 0) s.gait = "run";
      } else if (a.kind === "jump" && s.airborne && a.t >= a.dur) {
        a.t = a.dur; // hold the leap's last frame until she lands
      }
      return;
    }
    if (s.airborne) return;
    gaitUpdate(dt, move, sprint, walk);
  }

  function hurt() {
    if (!shown || s.act?.kind === "ult" || s.act?.kind === "dodge") return;
    s.airborne = false;
    s.alt = 0;
    s.vy = 0;
    start("hurt", "Hit_React", 1, 0, 0.04);
  }
  function victory() {
    if (!shown) return;
    s.airborne = false;
    s.alt = 0;
    start("victory", "Victory", 1, 0, 0.2);
  }
  /** Busy (cutscene, sequence): drop what she was doing. */
  function halt() {
    if (s.act && s.act.kind !== "victory" && s.act.kind !== "cine") s.act = null;
    s.airborne = false;
    s.alt = 0;
    s.vy = 0;
    if (s.gait !== "idle") {
      if (s.act) s.gait = "idle";
      else toIdle();
    }
  }
  /** A boss cutscene's hero beat (boss.ts clip()): her clip for it. False when she has none or is not on the field. */
  function cine(name: string) {
    if (!shown) return false;
    if (name === "Victory_Sheathe") {
      victory();
      return true;
    }
    const c = CINE[name];
    if (!c) return false;
    s.airborne = false;
    s.alt = 0;
    s.vy = 0;
    s.gait = "idle";
    start("cine", c[0], 1, 0, 0.06, c[1]);
    return true;
  }
  /** main.ts swap(): she comes in with a strike (the full one when the outgoing hero's concerto was full). */
  function enter(full: boolean) {
    entering = full ? 2 : 1;
  }
  let entering = 0, quiet = false;
  /** The studio: standing, gauge empty, no entry strike to come and no afterimage if she is leaving. */
  function settle() {
    entering = 0;
    quiet = true;
    reset();
    s.act = null;
    if (shown) toIdle();
  }
  /** The studio: her playing clip at `t` seconds, as that frame alone (no blend left over). */
  function seek(t: number) {
    const a = s.act;
    if (!a) return;
    const x = acts.get(a.clip)!;
    for (const o of acts.values()) if (o !== x) o.stop();
    x.stopFading().setEffectiveWeight(1).play();
    x.paused = false;
    x.enabled = true;
    a.t = x.time = t;
  }
  /** The studio's weapon stand: her scythe alone, shaft up, drawn from her own body and materials. */
  function scythe() {
    const g = new T.Group(), b = new T.Bone();
    g.add(b);
    for (const body of bodies) {
      if ((body.material as T.Material).name !== "07 Scythe toon") continue;
      const { bones, boneInverses } = body.skeleton;
      const m = new T.SkinnedMesh(body.geometry, body.material);
      m.frustumCulled = false;
      g.add(m);
      g.updateMatrixWorld(true);
      // every vertex follows the scythe's bone, which stands at the group's origin
      m.bind(new T.Skeleton(bones.map(() => b), boneInverses.map((i) => i.clone())), body.bindMatrix);
      kaedeOutline(m, table);
    }
    kaedeFrame(model, SUN, o.device.toneMappingExposure);
    return g;
  }

  /** Every frame: shown or not, the mixer, her height, her springs and her lights. */
  function visual(dt: number, active: boolean, bench: Record<Key, number>) {
    cd = bench;
    if (active !== shown) {
      shown = active;
      holder.visible = active;
      if (active) {
        heading = o.hero.rotation.y;
        s.act = null;
        s.gait = "idle";
        s.airborne = false;
        s.alt = 0;
        play("Idle", 0);
        mixer.update(0);
        model.updateMatrixWorld(true);
        sway.reset();
        o.hero.getWorldPosition(last);
        snd.play("draw", 1, 0.85);
        if (entering) {
          const full = entering === 2;
          o.hero.rotation.y = heading = yawOf(tmp.subVectors(o.target, pos));
          combo = full ? 0 : 1;
          start("entry", full ? "Scythe_Heavy" : "Scythe_1", full ? ENTRY_FULL : 1, 1, 0);
          mixer.update(0);
        }
        glowK = 1;
      } else {
        trail.clear();
        // her afterimage where she stood last frame (the swap has already moved the hero to the next one's mark)
        if (playing && !quiet) ghost.spawn(last, heading, s.alt, playing, acts.get(playing)!.time, 0.42, 1);
        s.act = null;
      }
      entering = 0;
    }
    quiet = false;
    ghost.update(dt);
    if (!shown) return;
    clock += dt;
    holder.position.y = s.alt;
    mixer.update(dt);
    holder.updateMatrixWorld(true);
    o.hero.getWorldPosition(at);
    if (dt > 0) vel.subVectors(at, last).divideScalar(dt).clampLength(0, 12);
    last.copy(at);
    if (dt > 0) sway.update(dt, vel);
    kaedeFrame(model, SUN, o.device.toneMappingExposure);
    const c = s.act;
    if (c?.kind === "cine") {
      c.t += dt * c.rate;
      while (c.cues.length && c.cues[0].t <= c.t) c.cues.shift()!.fire();
      if (c.t >= c.dur) {
        s.act = null;
        play("Idle", 0.3);
      }
    }
    // the blade's trail through each smear window (a little before and after it), brighter for the heavy and the ult
    const a = s.act;
    let on = false;
    if (a && (a.kind === "combo" || a.kind === "heavy" || a.kind === "ult" || a.kind === "entry" || a.kind === "cine" || a.kind === "preview"))
      on = a.meta.smearWindow.some(([w0, w1]) => a.t >= w0 * a.dur - 0.07 && a.t <= w1 * a.dur + 0.035);
    tip.getWorldPosition(tipAt);
    hilt.getWorldPosition(hubAt).lerp(tipAt, 0.1);
    const big = a?.kind === "heavy" || a?.kind === "ult" || a?.clip === "Scythe_Heavy";
    trail.update(dt, hubAt, tipAt, on, a?.kind === "ult" ? 1.7 : big ? 1.45 : 1, big ? 0.2 : 0.14);
    // the scythe's glow: x1 empty, x1.5 at a full gauge with a slow pulse, x2.2 through a heavy or an ult's swing
    let want = 1 + 0.5 * (s.gauge / 100);
    if (s.gauge >= 100) want += 0.25 * Math.sin(clock * 5.2);
    if (on && big) want = 2.2;
    glowK += (want - glowK) * (1 - Math.exp(-(want > glowK ? 18 : 6) * dt));
    glows.forEach((u, i) => (u.value = glowBase[i] * glowK));
    // footsteps on the gait clips' own step marks
    const clip = playing ? acts.get(playing)! : null;
    const ct = clip ? clip.time : 0;
    if (!a && !s.airborne && playing && playing === stepClip && s.gait !== "idle") {
      const d = meta.clips[playing].duration;
      for (const e of meta.clips[playing].vfxTrigger) {
        if (e.kind !== "step") continue;
        const et = Math.min(e.t, 0.999) * d;
        const crossed = ct >= stepT ? stepT < et && et <= ct : et > stepT || et <= ct;
        if (crossed) sound("step", s.gait === "walk" ? 1.08 : 1, s.gait === "walk" ? 0.35 : 0.55);
      }
    }
    stepClip = playing;
    stepT = ct;
  }
  let stepClip: KaedeClip | null = null, stepT = 0;

  function reset() {
    s.gauge = 0;
    trail.clear();
    ghost.clear();
    combo = comboLeft = 0;
    halt();
  }

  return {
    s,
    tip,
    hilt,
    head,
    model: holder,
    target: o.target,
    meta: meta.clips,
    input,
    tick,
    visual,
    hurt,
    victory,
    halt,
    reset,
    cine,
    enter,
    /** start-up warm-up (main.ts): her body, outline, afterimage and trail are drawn once under the
     * loading screen, so their shaders and shadow variants never compile on the first swap to her */
    warm(on: boolean) { // cleanup-r2: warm
      holder.visible = on || shown;
      ghost.warm(on);
      trail.mesh.visible = on;
      if (on) model.updateMatrixWorld(true);
    },
    /** for tests and the studio: play one clip on its own */
    preview(clip: KaedeClip) {
      s.airborne = false;
      s.alt = s.vy = 0;
      s.gait = "idle";
      start("preview", clip, 1, 0, 0.05);
      acts.get(clip)!.time = 0;
    },
    settle,
    seek,
    scythe,
    get clip() {
      return s.act?.clip ?? playing;
    },
    get acting() {
      return !!s.act;
    },
    get uniforms() {
      return KAEDE_U;
    },
    /** tests: the trail's live columns and how many of her sounds are ready */
    get fx() {
      return { trail: trail.columns, sounds: snd.ready, played: { ...snd.count }, ghost: ghost.left, glow: glowK,
        run: acts.get("Run_Loop")!.timeScale };
    },
  };
}
export type KaedeRig = Awaited<ReturnType<typeof kaede>>;
