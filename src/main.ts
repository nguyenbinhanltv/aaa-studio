import { freeLook } from './freelook';
import { goldenGait,combo,eclipseCombo,contactPhase,takes,takeFor,mode as rinMode } from "./rin04/motion";
import { KIT, RECALL, ECLIPSE, DIAL } from "./rin04/kit";
import "./style.css";
import {expressionClock} from "./portrait"
import * as T from "three";
import { impactKit } from "./impact";
import {roster} from './roster'
import {team} from './team'
import {stringblade} from './stringblade'
import { type FightState, type Action, BUFFER } from "./fightstate";
const staged = new Set<Pose>(["Intro_Draw","Phase2_Brace","Clash_Finisher","Victory_Sheathe"]);
import { skills } from "./skills";
import { combat } from "./combat";
import { renderer } from "./render";
import {
  actors,
  clipInfo,
  travel,
  twist,
  drift,
  dodges,
  reach,
  type Pose,
  type ClipEvent,
} from "./actors";
import { havoc, SPARK, EMBER, INK } from "./havoc";
import { world } from "./world";
import { effects } from "./fx";
import { theme, cycle } from "./theme";
import {
  bind,
  colors,
  draw,
  notice,
  speaker,
  $,
  type Key,
} from "./ui";
import {
  ALL_COMBAT_AUDIO_SLOTS,
  combatAudio,
  dilate,
  mute,
  muted,
  playSlot,
  quiet,
  sound,
  soundtrack,
  unlock,
} from "./sound";

const V = T.Vector3,
  { sin, cos, exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
import { Spring, Recoil } from "./motion";
import { frequencyRing } from "./parry";
import { disturb } from "./grove";
import { cutsceneDirector, heroLights } from "./cutscene";
import { bossCutsceneDirector, type SceneName } from "./boss";
import { foxBoss, type BossKind } from "./foxboss";
import { warmAudio } from "./sound";
const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));
// Arena floor disc is r=14; parapets/pylons stand at r~13.7.
const ARENA = 12.8,
  FLOOR = 0.38;
async function start() {
  // Rin is on stage where the dev tools are: the Studio (/studio, ?studio) and the test hooks (?qa, ?teamQA).
  // The game itself is Qingxiao's alone, and never downloads Rin's model or effects.
  // The Studio opened on one of Qingxiao's own items (?item=qing, her weapons) leaves Rin out too; choosing
  // a Rin item opens the page again with her (plan D1; the list matches XIAO_ONLY in src/studio/studio.ts).
  const devPage =
    /^\/studio(\/|$)/.test(location.pathname) ||
    ["studio", "qa", "teamQA"].some((k) => new URLSearchParams(location.search).has(k));
  const withRin =
    devPage &&
    !(/^\/studio(\/|$)/.test(location.pathname) && ["qing", "w:jian", "w:heaven"].includes(new URLSearchParams(location.search).get("item") ?? ""));
  const baking = warmAudio();
  const {
    distortion,
    camera,
    scene,
    canvas,
    render,
    quality,
    warmup,
    waves,
    device,
  } = renderer();

  const {
    hero,model,fabricGroup,blade,clips,native,
    enemy,
    animate,
    rewind,
    snap,
    imprint,
    knock,
    hurt,
    phantom,
    spectre,
    warm,
    height,
    puppet,
    slump,
    hilt,
    tip,
    chest,
    head: headBone,
    stride: runPhase,
    blend,
  } = await actors(scene, withRin);
  const expression=expressionClock()
  const jadeRig=await stringblade(scene,hero,model,blade,fabricGroup,clips,expression)
  const preWorld = new Set(scene.children);
  const environment = await world(scene, device, hero.position);
  // The Torii arena's own objects: the fox's phase two hides them in its void.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  const fx = effects(scene, hilt, tip);
  const vfx = havoc(scene);
  // Second boss for the debug panel's selector: Suhsin, the vermilion fox
  // (src/foxboss.ts). Without her assets the selector simply does nothing.
  // Her phase-two set-piece reaches back into the fight through this host.
  const fox = await foxBoss(scene, enemy, vfx, {
    stage: toriiStage,
    hurt: (amount, from, heavy) => struck(amount, from, heavy),
    impact(frames, crimson) {
      S.flash = frames;
      S.flashKind = crimson ? 1 : 0;
    },
    jolt: (weight) => jolt(weight, 0, -1),
    notice,
    arm(p) {
      S.attackTime = 0;
      S.parry = p;
    },
    slow() {
      S.slow = 0.55;
      S.slowAge = 0;
      dilate(0.5);
      sound("slow");
    },
  }).catch((e) => {
    console.warn("Fox boss unavailable", e);
    return null;
  });
  const kit = await impactKit(scene, distortion, camera);
  // Shared state of the fight (src/fightstate.ts): the modules split out of start() read and write it.
  const S: FightState = {
    state: "Idle_Graceful",
    parry: false,
    attackTime: 0,
    charge: 0,
    duration: 0,
    life: 100000,
    flash: 0,
    flashKind: 0,
    aoe: 0,
    pulse: 0,
    echoTime: 0,
    mistAcc: 0,
    scripted: false,
    broken: 0,
    flinch: 0,
    vib: 100,
    stop: 0,
    respawn: 0,
    test: false,
    invincible: 0,
    hp: 12000,
    buffered: null,
    heading: Math.PI,
    counter: 0,
    // The open counter came from a parry (not a dodge).
    riposte: false,
    paused: false,
    elapsed: 0,
    spill: 0,
    empowered: false,
    combo: 0,
    chain: 0,
    cd: { Shift: 0, E: 0, Q: 0, F: 0, R: 0 },
    forced: null,
    locked: false,
    slow: 0,
    slowAge: 1,
    marks: 0,
    eclipse: 0,
    ults: 0,
    landed: false,
    recall: null,
    dial: null,
  };
  const stopFor = (name: string) => name === "Clash_Finisher" ? 0.14 : 0.07;
  // Cutscenes: the director owns the camera, letterbox, time scales and lighting
  // domain while one plays; `cut` is its live output.
  const director = cutsceneDirector({ floor: FLOOR, radius: ARENA }),
    cut = director.out,
    keyLight = heroLights(scene);
  await director.load("/assets/cinematics.glb");
  const pos = hero.position,
    target = enemy.position,
    keys = new Set<string>();
  const right = new V(),
    forward = new V(),
    move = new V(),
    facing = new V(),
    tmp = new V(),
    impact = new V(),
    a = new V(),
    b = new V(),
    tipNow = new V(),
    tipPrev = new V(),
    bladeDir = new V(),
    chestAt = new V();
  // (cd: moved to S, src/fightstate.ts)
  const { telegraph, phase, mode } = frequencyRing();
  let recovery = 1;
  const azimuth = new Spring(0.435),
    elevation = new Spring(0.102),
    boom = new Spring(4.25),
    zoom = new Spring(52),
    followX = new Spring(),
    followZ = new Spring(3.4),
    shoulder = new Spring(1.01),
    frame = new Spring(0),
    pull = new Spring(0),
    punch = new Spring(0);
  // Camera trauma: kickX/kickY are a directional spring (screen space), trauma adds jitter.
  const kickX = new Recoil(820, 21),
    kickY = new Recoil(820, 21),
    fovKick = new Recoil(300, 17);
  let trauma = 0;
  let bufferLeft = 0;
  scene.add(telegraph);
  const warnLight = new T.PointLight(0xff1421, 0, 5);
  scene.add(warnLight);
  // (broken, flinch, vib, respawn, hp: moved to S, src/fightstate.ts)
  let yaw = 0.435,
    pitch = 0.102;
  let hold = 0,
    held = false;
  // Yaw the current clip adds on top of her heading (Rin04 clips that turn on the spot).
  let spin = 0;
  // Rin 004: a Rin04 move turns her to the target on an eased warp that ends halfway to the first hit
  // (Unreal Motion Warping: window from the start to the strike, rotation time multiplier 0.5), not by the
  // exponential chase, which swung her 96 deg in the first tick of an attack on a target behind her.
  let warpSerial = -1,
    warpFrom = 0;
  function warpTime() {
    if (!KIT[takeFor(S.state)]) return 0;
    const hit = clipInfo[S.state].events.find((e) => e.name === "hit");
    return hit ? Math.min(10 / 60, Math.max(3 / 60, 0.5 * hit.t * S.duration)) : 0;
  }
  let flashFrame = false;
  let serial = 0,
    cursor = 0,
    moveScale = 1,
    follow = 0,
    stride = 0,
    // Free movement: phase of the gait's current clip, and whether a move has
    // had the controls since the gait last ran (and at what speed she leaves it).
    gaitP = 0,
    wasBusy = false,
    // V toggles an unhurried walk.
    walking=false;
  const orbit = new Spring(3.05),
    gait=goldenGait(),
    // Ground direction of the current dodge (not always where she faces).
    dash = new V(0, 0, 1);
  // Anim Inspector: close orbit camera, slow motion, scripted movement.
  let inspecting = false,
    orbitAt = 3.05,
    slowmo = 1,
    dodgeTurn = 0,
    demo: null | { kind: string; t: number; yaw: number } = null,
    autoChain = 0;
  let delayed = false,
    dragging = false,
    speed = 0;
  // A sequence is dealing its own damage (the only kind that lands during one).
  // (scripted, riposte: moved to S, src/fightstate.ts)
  const focus = new V(),
    eye = new V();
  // The live third-person rig: what cutscenes start from and blend back to.
  const gameView = { eye, look: focus, fov: 52 };
  // ?story=0 turns the fight's automatic cutscenes off (tests, capture tools):
  // no intro on start or reset, no phase two, and the construct simply respawns.
  const query = new URLSearchParams(location.search),
    // studio-2: the studio page opens on a quiet stage, not the boss intro.
    story =
      withRin &&
      query.get("story") !== "0" &&
      !(/^\/studio(\/|$)/.test(location.pathname) && !query.has("story")),
    // ?hp=0.52&vib=15 starts every fight with the construct at that health
    // (0..1) and vibration (0..100), to reach a trigger without grinding.
    startLife = 100000 * clamp(Number(query.get("hp")) || 1, 0.001, 1),
    startVib = clamp(Number(query.get("vib")) || 100, 1, 100);
  // studio-1: /studio (or ?studio) is the character studio, where the dev panel
  // and the dev keys live. The test hooks (?qa, ?teamQA) keep them too.
  const studioPage = /^\/studio(\/|$)/.test(location.pathname),
    studio = studioPage || query.has("studio"),
    devTools = devPage;
  document.documentElement.classList.toggle("studio", studio);
  document.documentElement.classList.toggle("solo", !withRin);
  document.documentElement.classList.toggle("dev-tools", devTools);
  // The Studio's hold on the fight (plan D3): everything src/studio/ sets through StudioHost (built at studio-2
  // below) lives in this one object, and the fight reads it only through the four studio hooks after it.
  const studioCtl = {
    /** studio-2: the studio shell drives the camera, once a frame after the game's. */
    view: null as ((dt: number, eye: T.Vector3, look: T.Vector3, view: { fov: number }) => void) | null,
    /** studio-2: the boss is hidden. */
    solo: false,
    /** studio-9: once a frame, before the game moves: may shorten the frame's time. */
    each: null as ((raw: number) => number) | null,
    /** studio-9: the cutscene on the studio's stage, and how far into it. */
    scene: "",
    sceneAt: 0,
    /** studio-4: hold the fighter where a clip started (no root motion), at `anchor`. */
    still: false,
    anchor: new V(),
    /** studio-5: the construct stands in as a target that never falls. */
    dummy: false,
    /** studio-6: boss mode. The fighter stands back at `spot`; the attack clock waits. `home`: where the boss stood before it was a target. */
    boss: false,
    spot: new V(),
    home: new V(),
    /** The last frame's wall time, for the studio camera while the game's clock is held. */
    dt: 0,
  };
  // studio-9: a run ahead that is neither drawn nor heard.
  let unseen = false;
  /** studio-9: before the game moves; returns the time to move by. */
  const studioBefore = (raw: number) => (studioCtl.each ? studioCtl.each(raw) : raw);
  /** studio-9: the studio's cutscene clock follows the fight's. */
  const studioTick = (real: number) => {
    if (studioCtl.scene) studioCtl.sceneAt += real;
  };
  /** studio-4, -5, -6, -2: after the fight's own camera and moves: hold the fighter, keep the target up, boss mode, then the studio camera. */
  function studioHold(dt: number) {
    const c = studioCtl;
    if (c.still && !cut.active && !c.scene) pos.set(c.anchor.x, pos.y, c.anchor.z);
    if (c.dummy && S.life < 50000) S.life = 100000;
    if (c.boss && !cut.active) {
      if (S.attackTime < 1.9) S.attackTime = 0;
      S.life = Math.max(S.life, 50000);
      S.invincible = Math.max(S.invincible, 0.5);
      pos.set(c.spot.x, pos.y, c.spot.z);
    }
    if (c.view && !cut.active && !c.scene) c.view(dt || c.dt, eye, focus, gameView);
  }
  /** studio-2: the boss hidden, after the fight decides whether it shows. */
  const studioHide = () => {
    if (studioCtl.solo) enemy.visible = false;
  };
  // The boss fight's sequences and story state: phase, finisher prompt, victory.
  const boss = bossCutsceneDirector(
    {
      camera,
      director,
      view: gameView,
      hero: pos,
      boss: target,
      puppet,
      slump,
      vfx,
      fx,
      tip: tipNow,
      bladeDir,
      chest: chestAt,
      reset,
      clip(name, yaw) {
        if (yaw === undefined) aim();
        else {
          S.heading = yaw;
          facing.set(sin(yaw), 0, cos(yaw));
        }
        begin(name as Pose);
        hero.rotation.y = S.heading + spin;
        S.buffered = null;
      },
      stance() {
        aim();
        hero.rotation.y = S.heading;
        spin = 0;
        S.duration = S.combo = S.chain = S.echoTime = S.slow = 0;
        S.state = "Idle_Graceful";
        held = false;
        S.buffered = null;
        phantom.visible = false;
      },
      finishClip() {
        if (!S.duration) return;
        pos.addScaledVector(
          facing,
          (travel(S.state, 1) - travel(S.state, S.elapsed / S.duration)) * moveScale,
        );
        if (S.state === "Victory_Sheathe") S.elapsed = S.duration;
        else {
          S.duration = 0;
          S.state = "Idle_Graceful";
        }
      },
      impact(frames, crimson) {
        S.flash = frames;
        S.flashKind = crimson ? 1 : 0;
      },
      jolt,
      pulse: (v) => (S.pulse = Math.max(S.pulse, v)),
      flinch: (v) => (S.flinch = Math.max(S.flinch, v)),
      strike(power) {
        S.scripted = true;
        hit(power, 0, "heavy", true, 0, stopFor("Clash_Finisher"));
        S.scripted = false;
      },
      defeat: () => (S.life = 0),
      calm() {
        S.attackTime = 0;
        telegraph.visible = false;
        warnLight.intensity = 0;
      },
      life: () => S.life / 100000,
      stagger(seconds) {
        S.broken = Math.max(S.broken, seconds);
        S.vib = S.attackTime = 0;
      },
      recover() {
        S.broken = 0;
        S.vib = 100;
      },
      notice,
    },
    story,
  );
  const party=team(scene,camera,hero,target,kit,vfx,jadeRig,
    (power,shred,heavy,freeze)=>{
      const life = S.life
      hit(power,shred,'',heavy,0,freeze)
      return S.life < life
    },
    (kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    seconds=>S.invincible=Math.max(S.invincible,seconds),!withRin)
  const squad=party.s
  const showRoster=roster(party,[withRin?jadeRig.portrait(device,0):null,jadeRig.portrait(device,1)],swap)
  function swap(index: number) {
    if (S.paused || busy() || boss.won || cut.active || (story && !S.life) || squad.active === index)
      return;
    const outgoing = party.members[squad.active];
    if (!party.handoff(index, S.state, S.duration ? S.elapsed / S.duration : 0)) return;
    // Rin04: Thực comes from hits (Rạng Đông gives 20 when it lands), not from the swap itself.
    outgoing.hp = S.hp;
    S.cd = party.members[index].cd;
    S.hp = party.members[index].hp;
    aim();
    hero.rotation.y = S.heading;
    spin = 0;
    S.locked = true;
    S.duration = S.combo = S.chain = S.counter = S.stop = 0;
    held = delayed = false;
    S.buffered = null;
    S.state = "Idle_Graceful";
    pos.y = 0;
    wasBusy = true;
    serial++;
    if (squad.intro) {
      S.slow = 0.35;
      S.slowAge = 0;
      dilate(0.35);
    }
    // Rin enters on Rạng Đông (the kit's swap-in).
    if (!index) begin("Swap_In", close("Swap_In", 1.55, 2.6));
  }
  function debugQ(run:()=>void){
    if(S.paused||busy()||boss.won||cut.active)return
    if(squad.active!==1){squad.swap=0;swap(1)}
    if(squad.active===1)run()
  }
  $('toQing').onclick=()=>debugQ(()=>{})
  $('fillForte').onclick=()=>debugQ(()=>{if(!squad.trans)squad.heart=squad.cadence=100})
  $('fly').onclick=()=>debugQ(()=>{squad.qi=100;party.takeoff()})
  $('fillIntro').onclick=()=>{party.members[squad.active].concerto=100}
  $('fillEnergy').onclick=()=>debugQ(()=>{squad.energy=125;S.cd.R=0})
  function reset() {
    party.reset();S.cd=party.members[squad.active].cd
    director.stop();
    boss.reset();
    S.locked = false;
    fx.clear();
    vfx.clear();
    kit.clear();
    S.flash = 0;
    recovery = 1;
    S.slowAge = 1;
    azimuth.reset(0.435);
    elevation.reset(0.102);
    boom.reset(4.25);
    zoom.reset(52);
    followX.reset(0);
    followZ.reset(3.4);
    shoulder.reset(1.01);
    frame.reset(0);
    pull.reset(0);
    punch.reset(0);
    kickX.reset();
    kickY.reset();
    fovKick.reset();
    trauma = S.aoe = bufferLeft = 0;
    S.buffered = null;
    pos.set(0, 0, 3.4);
    target.set(0, 0, -1.6);
    hero.rotation.y = S.heading = PI;
    spin = 0;
    enemy.rotation.y = 0;
    S.life = startLife;
    S.vib = startVib;
    S.hp = 12000;
    S.charge =
      S.broken =
      S.respawn =
      S.flinch =
      S.attackTime =
      S.invincible =
      S.echoTime =
      S.counter =
      hold =
      S.slow =
      S.stop =
      S.pulse =
        0;
    S.parry = held = false;
    S.state = "Idle_Graceful";
    S.duration = S.combo = S.chain = 0;
    S.marks = S.eclipse = S.ults = 0;
    S.recall = null;
    S.dial = null;
    rinMode.eclipse = false;
    yaw = 0.435;
    pitch = 0.102;
    phantom.visible = false;
    for (const k of Object.keys(S.cd) as Key[]) S.cd[k] = 0;
  }
  reset();
  function toggleTest() {
    S.test = !S.test;
    S.attackTime = 0;
    S.parry = false;
    $("test").classList.toggle("on", S.test);
    notice(S.test ? "Dodge the red flash" : "Free training");
  }
  function help() {
    // The studio shell has its own guide and never pauses the game (src/studio/guide.ts).
    if (studioPage) return;
    S.paused = !S.paused;
    $("controls").hidden = !S.paused;
    // The pause card lives in the HUD: bring the HUD back if a cutscene hid it.
    $("hud").classList.toggle("paused", S.paused);
    held = dragging = false;
    keys.clear();
  }
  // True while a boss cutscene holds the controls.
  const busy = () => boss.capturing();
  function cutscene(name: SceneName) {
    if (withRin && !S.paused) boss.play(name); // the sequences are Rin's: without her the fight has none
  }
  // Reset / Rematch: back to the start of the fight, through the intro.
  function restart() {
    if (story) cutscene("intro");
    else reset();
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-scene]"))
    el.onclick = () => cutscene(el.dataset.scene as SceneName);
  // Boss selector (Boss: Tacet Construct / Fox Incarnate); ?boss=fox starts on her.
  for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))
    el.onclick = () => {
      if (!fox || S.paused) return;
      fox.select(el.dataset.boss as BossKind);
      restart();
    };
  if (fox && query.get("boss") === "fox") fox.select("fox");
  // Fox debug: straight to the colossal set-piece (at half health) or to the
  // lockdown duel and its nine-tailed spirit climax, with attacks on.
  for (const el of document.querySelectorAll<HTMLElement>("[data-fox]"))
    el.onclick = () => {
      if (!fox || S.paused) return;
      if (fox.selected !== "fox") fox.select("fox");
      reset();
      if (el.dataset.fox === "torii") return;
      if (!S.test) toggleTest();
      const islands=el.dataset.fox==="islands";
      const kind = (islands?"chase":el.dataset.fox) as "chase" | "colossal" | "duel";
      S.life = 100000 * (kind === "duel" ? 0.34 : 0.5);
      fox.debug(kind, S.life / 100000, { hero: pos, body: hero });
      if(islands)fox.chase.inspectIslands(pos);
    };
  // ---- Anim Inspector ---------------------------------------------------------
  // Review Rin's animation in the live game: a close orbit camera, slow motion
  // and one-click previews of her clips and of scripted movement.
  function inspect(on = !inspecting) {
    inspecting = on;
    $("inspect").classList.toggle("on", on);
  }
  // Scripted movement, in the frame she was facing when it began.
  function script(dt: number) {
    const d = demo!;
    d.t += dt;
    const t = d.t;
    let angle: number | null = null;
    if (d.kind === "run") angle = t < 1.5 ? 0 : null;
    else if (d.kind === "sprint") angle = t < 2.1 ? 0 : null;
    else if (d.kind === "pivot") angle = t < 1.1 ? 0 : t < 2.3 ? PI : null;
    // Figure of eight: one circle to the left, one to the right.
    else if (d.kind === "eight")
      angle = t < 6 ? 2.09 * (t < 3 ? t : 6 - t) : null;
    if (angle === null) move.set(0, 0, 0);
    else move.set(sin(d.yaw + angle), 0, cos(d.yaw + angle));
    const end = { run: 2.4, sprint: 3.1, pivot: 3.2, eight: 6.9 }[d.kind];
    if (t > (end ?? 0)) demo = null;
  }
  function preview(kind: string) {
    if (S.paused || busy() || boss.won) return;
    demo = null;
    autoChain = 0;
    if (kind === "face") {
      // Portrait: bring the camera round to her face, or back out again.
      inspect(true);
      if (orbitAt < 1.2) orbitAt = 3.05;
      else {
        orbitAt = 0.82;
        yaw = hero.rotation.y + 0.32;
        pitch = 0.03;
      }
      return;
    }
    if (squad.active === 1 && kind !== "face") {
      const qMap: Record<string, Parameters<typeof party.previewClip>[0]> = {
        idle: "Idle_Graceful",
        combo1: "Stringblade_1",
        combo2: "Stringblade_2",
        combo3: "Stringblade_3",
        combo4: "Stringblade_4",
        dodge: "Dodge_Ground",
        counter: "Dodge_Counter",
        parry: "Parry_Deflect",
        resonance: "Severing_Note_Judgement",
        forte: "Heavy_Stringblade",
        liberation: "Billows_Beneath_Heaven",
      };
      if (qMap[kind]) {
        party.previewClip(qMap[kind]);
        return;
      }
      if (kind === "run" || kind === "sprint" || kind === "pivot" || kind === "eight") {
        demo = { kind, t: 0, yaw: hero.rotation.y };
        return;
      }
    }
    const key = { resonance: "E", echo: "Q", forte: "F", liberation: "R" }[
      kind
    ];
    if (key) {
      S.cd[key as Key] = 0;
      if (key === "F") S.charge = 100;
      if (S.state === "Ultimate_Liberation") return;
      S.duration = 0;
      ability(key as Key);
    } else if (kind === "idle") {
      S.duration = S.combo = S.chain = 0;
      S.state = "Idle_Graceful";
    } else if (kind === "chain") {
      S.duration = S.combo = S.chain = 0;
      autoChain=combo.length;
    } else if (kind.startsWith("combo")) {
      aim();
      const name=combo[(Number(kind.slice(-1))-1)%combo.length];
      S.counter = 0;
      begin(name, close(name, 1.55, 2.6));
      S.combo = Number(kind.slice(-1)) % combo.length;
      S.chain = S.duration + 0.68;
    } else if (kind === "dodge") {
      S.forced = (
        ["Dodge_Forward", "Dodge_Back", "Dodge_Left", "Dodge_Right"] as Pose[]
      )[dodgeTurn++ % 4];
      S.cd.Shift = 0;
      S.duration = 0;
      ability("Shift");
    } else if (kind === "counter" || kind === "parry") {
      aim();
      const name: Pose = kind === "parry" ? "Parry_Deflect" : "Dodge_Counter";
      begin(name, kind === "parry" ? 1 : close(name, 1.7, 1.9));
    } else {
      S.duration = 0;
      S.state = "Idle_Graceful";
      demo = { kind, t: 0, yaw: hero.rotation.y };
    }
  }
  $("inspect").onclick = () => inspect();
  for (const el of document.querySelectorAll<HTMLElement>("[data-rate]"))
    el.onclick = () => {
      slowmo = Number(el.dataset.rate);
      for (const other of document.querySelectorAll("[data-rate]"))
        other.classList.toggle("on", other === el);
    };
  for (const el of document.querySelectorAll<HTMLElement>("[data-clip]"))
    el.onclick = () => preview(el.dataset.clip!);
  $("rematch").onclick = restart;
  $("test").onclick = toggleTest;
  $("reset").onclick = () => {
    restart();
    notice("Reset");
  };
  $("theme").onclick = () => {
    cycle();
    colors();
  };
  colors();
  $("mute").onclick = () => {
    mute();
    speaker(muted);
  };
  // Display: "Giảm chớp" halves the white area and screen flashes (saved per origin).
  const DISPLAY_KEY = "vesper_display_v1";
  const display = { reduceFlash: false };
  try {
    Object.assign(display, JSON.parse(localStorage.getItem(DISPLAY_KEY) ?? "{}"));
  } catch {}
  const reduceBox = document.getElementById("reduceFlash") as HTMLInputElement | null;
  if (reduceBox) {
    reduceBox.checked = display.reduceFlash;
    reduceBox.onchange = () => {
      display.reduceFlash = reduceBox.checked;
      localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
    };
  }
  // At most 3 strong flashes a second, whatever asks for them (impact frames or the Rin04 stage).
  const flashTimes: number[] = [];
  let stageFlashOn = false;
  function allowFlash(now: number) {
    while (flashTimes.length && now - flashTimes[0] > 1) flashTimes.shift();
    if (flashTimes.length >= 3) return false;
    flashTimes.push(now);
    return true;
  }
  const stageScreen = { dim: 1, flash: [0, 0, 0] as [number, number, number], invert: 0, blur: 0, at: [0.5, 0.5] as [number, number] };
  const blurAtScreen = new V();
  // Audio Mix HUD sliders + dirty-checked status badge (persisted via localStorage).
  const volMaster = $("volMaster") as HTMLInputElement;
  const volBgm = $("volBgm") as HTMLInputElement;
  const volSfx = $("volSfx") as HTMLInputElement;
  const volMasterVal = $("volMasterVal");
  const volBgmVal = $("volBgmVal");
  const volSfxVal = $("volSfxVal");
  const audioMuteBtn = $("audioMuteBtn");
  const audioMeta = $("audioMeta");
  let lastAudioSummary = "";
  let lastAudioMuted = !muted;
  combatAudio.subscribe((st, info) => {
    const mPct = Math.round(st.master * 100);
    const bPct = Math.round(st.bgm * 100);
    const sPct = Math.round(st.sfx * 100);
    if (volMaster.value !== String(mPct)) volMaster.value = String(mPct);
    if (volBgm.value !== String(bPct)) volBgm.value = String(bPct);
    if (volSfx.value !== String(sPct)) volSfx.value = String(sPct);
    const mTxt = mPct + "%";
    const bTxt = bPct + "%";
    const sTxt = sPct + "%";
    if (volMasterVal.textContent !== mTxt) volMasterVal.textContent = mTxt;
    if (volBgmVal.textContent !== bTxt) volBgmVal.textContent = bTxt;
    if (volSfxVal.textContent !== sTxt) volSfxVal.textContent = sTxt;
    if (lastAudioMuted !== st.muted) {
      lastAudioMuted = st.muted;
      speaker(st.muted);
      audioMuteBtn.textContent = st.muted ? "Unmute Audio" : "Mute Audio";
    }
    const bgmTag = info.activeBgm === "none" ? "idle" : info.activeBgm.replace("bgm_", "");
    const summary = `${info.mode}${info.localFileCount ? ` (${info.localFileCount} files)` : ""} · ${info.slotCount} slots · ${bgmTag}`;
    if (summary !== lastAudioSummary) {
      lastAudioSummary = summary;
      audioMeta.textContent = summary;
    }
  });
  volMaster.oninput = () => {
    unlock();
    combatAudio.setVolume("master", Number(volMaster.value) / 100);
  };
  volBgm.oninput = () => {
    unlock();
    combatAudio.setVolume("bgm", Number(volBgm.value) / 100);
  };
  volSfx.oninput = () => {
    unlock();
    combatAudio.setVolume("sfx", Number(volSfx.value) / 100);
  };
  audioMuteBtn.onclick = () => {
    mute();
    if (!muted) playSlot("sfx_ui_click_confirm", 1.04, 0.72);
  };
  $("panel").addEventListener("click", (e) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("button") && targetEl.closest("button")?.id !== "audioMuteBtn") {
      playSlot("sfx_ui_click_confirm", 1, 0.7);
    }
  });
  $("controls").querySelector("button")!.onclick = $("help").onclick = help;
  function distance() {
    return pos.distanceTo(target);
  }
  function aim() {
    facing.subVectors(target, pos).normalize();
    if (!facing.lengthSq()) facing.copy(forward);
    S.heading = Math.atan2(facing.x, facing.z);
  }
  // scale stretches or shrinks the clip's baked root travel to fit the gap.
  function begin(name: Pose, scale = 1) {
    if (S.state !== name) kit.particles.clear(true);
    if(S.state==="Jump")pos.y=0;
    S.state = name;
    S.duration = clipInfo[name].duration;
    S.elapsed = cursor = 0;
    // Keep her where she is facing now; the new clip's own yaw starts from here.
    spin = twist(name, 0);
    S.landed = false;
    S.recall = null;
    moveScale = scale;
    serial++;
  }
  // Step-in distance for a melee move: close the gap, never overshoot the target.
  function close(name: Pose, stop: number, most: number) {
    const authored = reach(name),
      gap = distance() - stop;
    return !authored || gap > authored * most ? 1 : Math.max(0.08, gap / authored);
  }
  const camRight = new V(),
    camUp = new V();
  // Add camera trauma. (sx, sy) is the screen-space push direction; weight 0..1.
  function jolt(weight: number, sx = 0, sy = -1) {
    trauma = Math.min(1, trauma + weight * 0.75);
    const l = Math.hypot(sx, sy) || 1;
    kickX.kick((sx / l) * weight * 5);
    kickY.kick((sy / l) * weight * 5);
    fovKick.kick(weight * 160);
  }
  // Screen-space direction of a world vector as seen by the current camera.
  function screen(dir: T.Vector3, out: { x: number; y: number }) {
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    out.x = dir.dot(camRight);
    out.y = dir.dot(camUp);
    return out;
  }
  const push = { x: 0, y: 0 };
  const warning = () => S.test && !S.broken && S.life > 0 && S.attackTime > 2.25;
  // hit, parried, struck, defend: src/combat.ts.
  const { hit, parried, struck, defend } = combat({ S, boss, fox, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, story, telegraph, warnLight, warning, camera, phase, mode, distance, aim, squad, begin, hurt, reset, nextAttack, busy, facing, stopFor, b, vfx, across });
  // Directional sparks and ink thrown along the blade's travel at `impact`.
  function spray(n: number, heavy = false) {
    a.copy(bladeDir);
    if (a.lengthSq() < 0.01) a.copy(facing);
    vfx.emit(SPARK, n, impact, {
      dir: a,
      cone: 0.5,
      speed: heavy ? [6, 19] : [5, 14],
    });
    vfx.emit(INK, Math.ceil(n / 4), impact, { dir: a, cone: 0.8 });
    vfx.flare(impact, theme.core, heavy ? 46 : 22);
  }
  // A screen-plane direction: `turn` radians from the camera's right.
  function across(turn: number, out = a) {
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    return out
      .copy(camRight)
      .multiplyScalar(cos(turn))
      .addScaledVector(camUp, sin(turn));
  }
  function press(a: Action) {
    if (S.paused || busy() || boss.won) return;
    S.buffered = attempt(a) === "busy" ? a : null;
    bufferLeft = BUFFER;
  }
  function flush(real: number) {
    if (!S.buffered) return;
    // Hitstop does not eat into the window.
    if (S.stop <= 0) bufferLeft -= real;
    const r = bufferLeft <= 0 ? "no" : attempt(S.buffered, true);
    if (r !== "busy") S.buffered = null;
  }
  bind((k) => press(k));
  function nextAttack() {
    S.attackTime = 0;
    S.parry = !S.parry;
  }
  // Contact, VFX and the Studio cursor share the take's 60 Hz clock.
  function fire(event: ClipEvent) {
    if (event.name === "swing") {
      // Rin 034: the short ult voices its eclipse, not a sword: rush into the drop on the contact. Rin 040: Clash_Finisher
      // reuses the take inside the clash cutscene, which has its own sounds, so it plays none of these.
      if (takeFor(S.state) === "Held_Burst") {
        if (S.state !== "Ultimate_Short") return;
        const drop = event.t > 0.44;
        playSlot(drop ? "sfx_eclipse_drop" : "sfx_eclipse_rush", drop ? 1 : 0.9, drop ? 1 : 0.8);
        return;
      }
      // Rin04: heavy swing for the heavy hit-stop tier, a darker pitch inside Toàn Thực.
      const km = KIT[takeFor(S.state)],
        heavy = km ? km.stop >= 0.075 : S.state === "Ultimate_Liberation";
      playSlot(heavy ? "sfx_rin_slash_heavy" : "sfx_rin_slash_light", (heavy ? 0.97 : 1.04) * (S.eclipse > 0 ? 0.9 : 1), 1);
      return;
    }
    if (event.name !== "hit" || staged.has(S.state) || squad.active !== 0) return;
    // Rin04: one hit per authored contact, numbers from the kit (src/rin04/kit.ts).
    const kitMove = KIT[takeFor(S.state)];
    const move: [number, number, number, number] | undefined = kitMove && event.i !== undefined
      ? [...(kitMove.hits[event.i] ?? kitMove.hits[kitMove.hits.length - 1]), kitMove.range, kitMove.stops?.[event.i] ?? kitMove.stop]
      : damage[S.state];
    if (!move) return;
    if ((warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) || fox?.window())
      return parried();
    let [amount, guard, range, hold] = move;
    if (distance() > range) return;
    const last = kitMove && event.i === kitMove.hits.length - 1;
    // Huyết Nhật used during Toàn Thực: +3000 on the last hit, then the state ends.
    if (last && kitMove.clip === "R" || last && takeFor(S.state) === "Held_Burst") {
      if (S.eclipse > 0) { amount += ECLIPSE.ultBonus; S.eclipse = 0; rinMode.eclipse = false; }
    }
    if (!amount) return;
    const before = S.life;
    // Rin 024: a heavy-stop move's last contact (A5, B4, C, J, E) froze 80 ms on the light hit sound; it now sounds heavy
    // too, so the freeze and the sound agree (sound only: numbers, sparks and shake stay on the guard rule).
    hit(amount, guard, guard >= 18 ? "heavy" : "", guard >= 18, 0, hold, !!kitMove && last && hold >= 0.075);
    if (S.life < before && kitMove && !S.landed) {
      S.landed = true;
      // Toàn Thực neither leaves clusters nor fills Thực.
      if (S.eclipse <= 0) {
        S.charge = Math.min(100, S.charge + kitMove.gain);
        S.marks = Math.min(8, S.marks + kitMove.mark);
      }
    } else if (S.life < before && !kitMove && S.state !== "Skill_Forte" && S.state !== "Ultimate_Liberation") {
      S.charge = Math.min(100, S.charge + (S.state === "Skill_Resonance" ? 40 : 24));
    }
  }
  // Hồi Thực: each cluster comes back on its own frame (24, 27, 30 ...), the pull ends at 52.
  function recallTick() {
    const r = S.recall;
    if (!r || takeFor(S.state) !== "F" || squad.active !== 0) return;
    const f = S.elapsed * 60;
    while (r.done < r.n && f >= RECALL.first + RECALL.every * r.done) {
      r.done++;
      playSlot("sfx_hit_crit_spark", 1.25 + 0.04 * r.done, 0.45);
      if (distance() < KIT.F.range) {
        hit(RECALL.power, 2, "", false, 0, 0.02);
        S.charge = Math.min(100, S.charge + RECALL.gain);
      }
    }
    if (!r.finished && f >= RECALL.last) {
      r.finished = true;
      if (distance() < KIT.F.range) hit(RECALL.finish[0], RECALL.finish[1], "", false, 0, 0.045);
    }
  }
  const damage: Partial<Record<Pose, [damage: number, guard: number, range: number, hitStop: number]>> = {
    Combo_1: [940, 10, 2.5, 0.045],
    Combo_2: [1090, 12, 2.7, 0.05],
    Combo_3: [2180, 20, 3.2, 0.075],
    Dodge_Counter: [3550, 22, 3.5, 0.08],
    Skill_Resonance: [4200, 30, 4, 0.085],
    Skill_Forte: [3050, 23, 3.5, 0.08],
    Ultimate_Liberation: [15000, 60, 12, 0.14],
  };
  function jump() {
    if (!S.paused && !busy() && !boss.won && !S.duration) begin("Jump");
  }
  const VIOLET="#7a3cff";
  // Echo belongs to the whole party, including Qingxiao.
  function summon(dt: number) {
    if (S.echoTime <= 0) return;
    const old = S.echoTime;
    S.echoTime -= dt;
    const t = 1 - S.echoTime / 0.94;
    phantom.position.lerp(
      tmp.copy(target).addScaledVector(right, 1.2),
      1 - exp(-dt * 7),
    );
    phantom.position.y = 0.18 + Math.sin(Math.min(1, t / 0.57) * PI) * 2.3;
    phantom.rotation.x = -0.66 + t * 1.4;
    phantom.rotation.y = hero.rotation.y;
    phantom.scale.setScalar(1.18);
    spectre.fade.value = Math.min(1, S.echoTime * 3.2);
    // Dark-violet mist streams off the Discord as it arcs over: 120 wisps a
    // second whatever the frame rate.
    S.mistAcc += dt * 60;
    for (; S.mistAcc >= 1; S.mistAcc--) {
      a.copy(phantom.position).y += 0.9;
      vfx.emit(INK, 2, a, {
        radius: 0.7,
        speed: [0.2, 1.2],
        gravity: -0.6,
        life: [0.35, 0.75],
        size: [0.07, 0.16],
        color: VIOLET,
      });
      vfx.emit(EMBER, 1, a, { radius: 0.8, color: VIOLET, life: [0.4, 0.9] });
    }
    const contact = 0.94 - .54;
    if (old > contact && S.echoTime <= contact) {
      tmp.copy(phantom.position);
      tmp.y = 0;
      const at = tmp.clone();
      // The slam: concentric rings, fissures racing outward, lingering embers.
      kit.dome(at, 5.2, 0.68, VIOLET);
      kit.slam(at, 3.6, VIOLET);
      kit.smoke(at, 2.4);
      vfx.fissure(tmp, 3.8, 2.3, VIOLET);
      const base = Math.random() * 6;
      for (let i = 0; i < 3; i++)
        vfx.split(
          tmp,
          a.set(sin(base + i * 2.1), 0, cos(base + i * 2.1)),
          5.5,
          1.5,
          1.9,
          VIOLET,
        );
      vfx.emit(EMBER, 48, tmp, {
        radius: 2.4,
        up: 0.6,
        speed: [0.1, 0.7],
        life: [1.4, 2.9],
        color: VIOLET,
        alt: theme.edge,
      });
      a.copy(tmp).y = 0.3;
      vfx.emit(SPARK, 30, a, {
        dir: b.set(0, 1, 0),
        cone: 0.9,
        color: VIOLET,
      });
      vfx.shatter(a, 9, VIOLET, 5);
      vfx.shock(a, 1);
      vfx.flare(a.setY(1), VIOLET, 70);
      disturb(tmp, 11);
      fx.kick(tmp, 1.5);
      S.aoe = Math.max(S.aoe, 0.7);
      if (tmp.distanceTo(target) < 5) {
        hit(3560, 32, "heavy", true, 0, stopFor("Skill_Echo"));
      } else jolt(0.3, 0, -1);
    }
    if (S.echoTime <= 0) {
      phantom.visible = false;
      spectre.fade.value = 0;
    }
  }
  const { ability, melee, attempt } = skills({ S, warning, distance, fox, aim, begin, close, fx, pos, facing, boss, phantom, right, spectre, a, vfx, kit, b, forward, dash, move, nextAttack, imprint, party, squad, parried });
  function step(dt: number) {
    const moving = move.lengthSq() > 0;
    S.spill = 0;
    if(S.duration&&moving&&combo.includes(S.state)&&S.elapsed/S.duration >= (clipInfo[S.state].cancel??1)){
      S.duration = 0;
      S.state = "Idle_Graceful";
    }
    const p = S.duration ? S.elapsed / S.duration : 0;
    const lastP = S.duration ? Math.max(0, (S.elapsed - dt) / S.duration) : 0;
    if (!S.duration) {
      if(wasBusy)gait.reset(S.heading);
      wasBusy = false;
      const g = gait.update(
        dt,
        move,
        keys.has("ShiftLeft") ||
          keys.has("ShiftRight") ||
          demo?.kind === "sprint" ||
          !!fox?.chasing,
        walking && !keys.has("ShiftLeft") && !keys.has("ShiftRight"),
      );
      S.state = g.state;
      speed = g.speed;
      gaitP = g.p;
      S.heading = g.heading;
      pos.add(g.step);
      // The pivot turns her on its own curve.
      if (g.snap) hero.rotation.y = S.heading;
      for (const e of g.events)
        if (e.name === "skid")
          fx.kick(pos, 0.42, a.set(sin(S.heading), 0, cos(S.heading)));
        else if (e.name === "tread") sound("step", 0.9, 0.2);
        else fire(e);
      if (S.state === "Run_Loop") {
        // Footfalls scuff the paving as each foot strikes.
        const foot = Math.floor(runPhase() * 2);
        if (foot !== stride) {
          stride = foot;
          sound("step", speed > 6 ? 1.15 : 1, 0.38);
          if (speed > 6) fx.kick(pos, 0.06, move);
        }
      }
    } else {
      speed = 0;
      wasBusy = true;
        const moved = (travel(S.state, p) - travel(S.state, lastP)) * moveScale;
      // Move on the native curve. A dodge follows the input direction.
      if (dodges.has(S.state))
        pos.addScaledVector(
          dash,
          Math.hypot(
            moved,
            (drift(S.state, p) - drift(S.state, lastP)) * moveScale,
          ),
        );
      else if (moved)
        pos.addScaledVector(
          facing,
          moved > 0 && !staged.has(S.state)
            ? Math.max(0, Math.min(distance() - 1.14, moved))
            : moved,
        );
      // Rin04's jump (JU) carries its height in the hips: the root stays on the floor.
      recallTick();
      {
        // Kit windows: Nguyệt Hoàn (E) frames 14-40 turn a blow aside, Khai Thực (K) is untouchable 6-60.
        const take = takeFor(S.state),
          f = S.elapsed * 60;
        if ((take === "E" && f >= 14 && f <= 40) || (take === "K" && f >= 6 && f <= 60))
          S.invincible = Math.max(S.invincible, 2 / 60);
      }
      const events = clipInfo[S.state].events,
        token = serial;
      while (
        token === serial &&
        cursor < events.length &&
        events[cursor].t <= p
      )
        fire(events[cursor++]);
      if (p >= 1 && token === serial) {
        if(S.state==="Victory_Sheathe") S.elapsed=S.duration;
        else {
          S.spill = combo.includes(S.state) || eclipseCombo.includes(S.state) ? S.elapsed - S.duration : 0;
          S.duration = 0;
          S.state = "Idle_Graceful";
        }
      }
    }
    {
      // Her heading is smoothed; the clip's own yaw (spin) rides on top of it. When a
      // clip ends turned, she keeps that facing.
      let base = hero.rotation.y - spin;
      if (!S.duration && spin) {
        base += spin;
        S.heading += spin;
        spin = 0;
      }
      const warp = S.duration ? warpTime() : 0;
      if (warp) {
        if (warpSerial !== serial) {
          warpSerial = serial;
          warpFrom = base;
        }
        const x = Math.min(1, S.elapsed / warp);
        base = warpFrom + turn(warpFrom, S.heading) * x * x * (3 - 2 * x);
      } else base += turn(base, S.heading) * (1 - exp(-(S.duration ? 46 : 18) * dt));
      spin = S.duration ? twist(S.state, Math.min(1, S.elapsed / S.duration)) : 0;
      hero.rotation.y = base + spin;
    }
    if (!fox?.chasing && pos.length() > 12.25) pos.setLength(12.25);
    if (distance() < 0.96)
      pos.copy(
        tmp
          .subVectors(pos, target)
          .normalize()
          .multiplyScalar(0.96)
          .add(target),
      );
  }
  window.addEventListener("keydown", (e) => {
    if (e.code === "Tab") e.preventDefault();
    unlock();
    keys.add(e.code);
    if (e.repeat) return;
    if (busy()) {
      if (e.code === "Space" || e.code === "Escape") {
        e.preventDefault();
        boss.skip();
      }
      return;
    }
    if (boss.won) {
      if (["Enter", "Space", "KeyX"].includes(e.code)) {
        e.preventDefault();
        restart();
      }
      return;
    }
    if (e.code === "KeyH" || e.code === "Escape") {
      help();
      return;
    }
    if (S.paused) return;
    if (e.code === "Tab") S.locked = !S.locked;
    if (e.code === "KeyV") {
      walking = !walking;
      notice(walking ? "Walk" : "Run");
    }
    if (e.key === "Shift") press("Shift");
    if (["KeyE", "KeyQ", "KeyF", "KeyR"].includes(e.code))
      press(e.code.slice(-1) as Key);
    // studio-1: practice attacks, inspector, reset and cutscenes are dev keys.
    if (devTools && e.code === "KeyT") toggleTest();
    if (devTools && e.code === "KeyI") inspect();
    if (devTools && e.code === "KeyX") restart();
    if (devTools && e.code === "KeyB") cutscene("intro");
    if(e.code==='Digit1')swap(0)
    if (e.code === "Digit2") {
      if (!e.shiftKey) swap(1);
      else if (devTools) cutscene("phase2");
    }
    if(e.code==='Space'&&squad.active===1&&!S.paused&&!busy()&&!boss.won){e.preventDefault();party.input('Space',false,move,false,S.locked)}
    if(e.code==="Space"&&squad.active===0){e.preventDefault();jump()}
    if (devTools && e.code === "Digit3" && e.shiftKey) cutscene("clash");
    if (devTools && e.code === "Digit4") cutscene("victory");
    if (devTools && e.code === "KeyC") $("theme").click();
    if (e.code === "KeyM") $("mute").click();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    dragging = held = false;
  });
  window.addEventListener("pointerdown", unlock, true);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!inspecting) return;
      e.preventDefault();
      orbitAt = clamp(orbitAt * exp(e.deltaY * 0.0012), 0.75, 4.6);
    },
    { passive: false },
  );
  // free-look: Alt locks the pointer; the mouse then turns the camera.
  const look = freeLook({
    canvas,
    blocked: () => studioPage || S.paused || busy() || boss.won,
    look(dx, dy) {
      if (S.locked || S.paused || cut.locked) return;
      yaw -= dx * 0.005;
      pitch = clamp(pitch + dy * 0.004, -0.04, 0.96);
    },
    notice,
  });
  canvas.onpointerdown = (e) => {
    if (S.paused) return;
    if (look.claim(e)) return; // free-look
    if (e.button === 1) {
      e.preventDefault();
      S.locked = !S.locked;
      return;
    }
    dragging = true;
    if (!look.active) canvas.setPointerCapture(e.pointerId); // free-look
    if (e.button === 2) press("Shift");
    if (e.button === 0) {
      held = true;
      hold = 0;
      delayed = (squad.active===1?party.ready():S.charge===100) && !warning();
      if (!delayed) press("attack");
    }
  };
  canvas.onpointerup = (e) => {
    dragging = false;
    if (e.button === 0) {
      if (held && delayed && hold < 0.32) press("attack");
      held = false;
    }
  };
  canvas.onpointermove = (e) => {
    if (look.active) return; // free-look
    if ((!dragging && !e.altKey) || S.locked || S.paused || cut.locked) return;
    yaw -= e.movementX * 0.005;
    pitch = clamp(pitch + e.movementY * 0.004, -0.04, 0.96);
  };
  let arm = 4.25,
    barsShown = "",
    skipShown = false,
    sceneShown = "",
    hudHidden = false,
    revealLeft = 0,
    // Seconds of real (frame) time since start: camera shake runs on it.
    clock = 0;
  // Portrait frames (9:16 capture) open the lens so the pair still fits across.
  const tall = () => camera.aspect < 1;
  // dt is real time (the rig's springs); heroDt drives hero-clock cutscenes.
  function view(dt: number, p: number, heroDt: number) {
    follow -= dt;
    clock += dt;
    // Under the victory card the camera drifts slowly round her.
    if (boss.won) yaw += dt * 0.09;
    if (S.locked || follow > 0) {
      // In portrait the camera sits more behind her, a little higher: the
      // construct stands above Rin in the frame instead of beside her.
      const angle =
        Math.atan2(pos.x - target.x, pos.z - target.z) +
        (tall() ? 0.16 : 0.34) +
        (tall() ? 0.3 : 0.53) * (1 - smooth(distance(), 1.2, 4.8));
      yaw += turn(yaw, angle);
      if (S.locked) pitch = tall() ? 0.33 : 0.25;
    }
    // The chase runs toward -z: keep the camera behind her.
    if (fox?.chasing && !S.locked) yaw += turn(yaw, 0) * (1 - exp(-dt * 3));
    const az = azimuth.to(yaw, S.locked ? 15 : follow > 0 ? 9 : 39, dt),
      el = elevation.to(pitch, S.locked ? 12 : 39, dt);
    forward.set(-sin(az), 0, -cos(az));
    right.set(cos(az), 0, -sin(az));
    const d = distance(),
      lockW = frame.to(S.locked ? 1 : 0, 7, dt);
    // Lock-on framing: slide the focus toward the construct and widen the arm with
    // spacing so Rin holds the left third and the target the right third.
    const bias = lockW * 0.34 * smooth(d, 1.2, 3.5),
      spread = lockW * clamp(d - 2.6, 0, 6) * 0.42;
    // Pull back for area attacks so the whole wave reads.
    const pb = pull.to(
      (S.echoTime > 0 ? 1.3 : 0) +
        (S.state === "Skill_Forte" ? 1.6 : party.ultimate?1.5:squad.alt*.39) +
        S.aoe * 1.8,
      4.5,
      dt,
    );
    // Forward FOV punch while the Resonance Skill / counter lunge closes distance.
    const contact=contactPhase(S.state)
    const dash = (S.state==="Skill_Resonance" || S.state==="Dodge_Counter")
      ? smooth(p,contact*.23,contact*.7)*(1-smooth(p,contact,contact+.18)) : 0;
    const fp = punch.to(dash, 30, dt);
    arm = boom.to(
      (4.25 + speed * 0.095 + (S.locked ? 0.65 : 0) + spread) +
        pb -
        fp * 0.45,
      13,
      dt,
    );
    focus
      .set(
        followX.to(pos.x + (target.x - pos.x) * bias, 37, dt),
        (squad.active === 0 ? chestAt.y + .06 : 1.32) + pb * 0.08 + squad.alt*.61 + (fox?.lift ?? 0),
        followZ.to(pos.z + (target.z - pos.z) * bias, 37, dt),
      )
      .addScaledVector(right, shoulder.to(S.locked ? 0.55 : 1.01, 14, dt));
    eye.copy(focus).addScaledVector(forward, -arm * cos(el));
    eye.y += arm * sin(el) + pb * 0.45;
    eye.y = Math.max(eye.y, FLOOR);
    gameView.fov = 52 + fp * 9 + pb * 2.5 + 4 * party.dash; // cam-dash: lens kick on Xiao's dashes (VFX item 25)
    if (inspecting) {
      // Anim Inspector: a close camera on Rin herself. Drag to orbit, wheel
      // to move in (down to a portrait of her face); left alone it circles her.
      if (!dragging && !S.locked && !move.lengthSq() && orbitAt > 1.2)
        yaw += dt * 0.16;
      const near = orbit.to(orbitAt, 12, dt);
      focus.set(
        followX.to(pos.x, 37, dt),
        squad.active===0 ? T.MathUtils.lerp(headBone.getWorldPosition(tmp).y+.075, pos.y+.93+.5*height(),smooth(near,.9,2.4)) : 0.98 + 0.5 * height() + 0.56 * (1 - smooth(near, 0.9, 2.4)),
        followZ.to(pos.z, 37, dt),
      );
      eye.copy(focus).addScaledVector(forward, -near * cos(el));
      eye.y = Math.max(focus.y + near * sin(el), FLOOR);
      gameView.fov = 40;
    }
    studioHold(dt); // studio-4, -5, -6, -2
    if (cut.active) director.update(heroDt, dt, gameView);
    const bars = cut.bars;
    const hidden = bars > 0.23 || busy() || boss.won;
    if (cut.skippable !== skipShown)
      $("bars").classList.toggle("skippable", (skipShown = cut.skippable));
    // For tests and tools: which sequence is playing, and the fight's phase.
    const tag = boss.current() + "/" + boss.phase + (boss.won ? "/won" : "");
    if (tag !== sceneShown) {
      sceneShown = tag;
      canvas.dataset.scene = boss.current();
      canvas.dataset.phase = String(boss.phase);
      canvas.dataset.won = String(boss.won);
    }
    if (hidden !== hudHidden) {
      hudHidden = hidden;
      $("hud").classList.toggle("cinematic", hidden);
      // Fade the HUD back in, then drop the class so nothing stays animated.
      $("hud").classList.toggle("reveal", !hidden);
      revealLeft = hidden ? 0 : 0.4;
    } else if (revealLeft > 0 && (revealLeft -= dt) <= 0)
      $("hud").classList.remove("reveal");
    $("hud").classList.toggle("defeated", S.life <= 0);
    // 2.39:1 letterbox: each bar takes half of what the frame has to lose.
    const barsCss =
      (
        bars *
        (tall() ? 7 : Math.max(4, (1 - innerWidth / innerHeight / 2.39) * 50))
      ).toFixed(2) + "vh";
    if (barsCss !== barsShown)
      $("bars").style.setProperty("--bars", (barsShown = barsCss));
    if (cut.active) {
      camera.position.copy(cut.eye);
      camera.quaternion.copy(cut.quat);
      trauma = Math.max(trauma, cut.shake);
      if (cut.solo) enemy.visible = false;
    } else {
      camera.position.copy(eye);
      camera.lookAt(focus);
    }
    // Trauma shake in camera space: a directional spring kick (pushes along the hit)
    // plus trauma-squared jitter and roll. Driven by real time, so it plays through hitstop.
    const now = clock,
      tr = trauma * trauma;
    camera.translateX(
      kickX.x + tr * 0.15 * (sin(now * 47.3) + 0.6 * sin(now * 83.1 + 1.7)),
    );
    camera.translateY(
      kickY.x +
        tr * 0.11 * (sin(now * 53.7 + 0.4) + 0.6 * sin(now * 91.3 + 2.9)),
    );
    camera.rotateZ(tr * 0.045 * sin(now * 39.1 + 0.8) - kickX.x * 0.45);
    if (camera.position.y < FLOOR) camera.position.y = FLOOR;
    if (cut.active && cut.weight > 0.001) {
      // Cuts change lens instantly; the gameplay zoom spring picks up from there.
      zoom.reset(cut.fov);
      camera.fov = cut.fov + fovKick.x;
    } else
      camera.fov = zoom.to(
        // The fox's colossal set-piece opens the lens to keep her in frame.
        gameView.fov + fovKick.x + (fox?.lens ?? 0),
        36,
        dt,
      );
    // The lenses are authored for a wide frame. A portrait one keeps the
    // horizontal field a 4:5 frame would have and gains the rest in height.
    if (tall())
      camera.fov =
        (360 / PI) *
        Math.atan(
          Math.tan((camera.fov * PI) / 360) *
            Math.min(1.5, 0.84 / camera.aspect),
        );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ?rate=0.2 plays the whole game in slow motion, for inspecting animation.
  const rate = Number(new URLSearchParams(location.search).get("rate")) || 1;
  let last = performance.now(),
    frames = 0,
    acc = 0,
    samples = 0;
  view(0, 0, 0);
  function loop(now: number) {
    requestAnimationFrame(loop);
    let raw = (now - last) * 0.001 * rate * slowmo;
    // The frame-rate readout is in real frames, whatever the playback rate.
    const wall = (now - last) * 0.001;
    last = now;
    studioCtl.dt = Math.min(wall, 1/24);
    raw = studioBefore(raw); // studio-9
    look.frame(); // free-look
    if (S.paused) return;
    frames++;
    acc += wall;
    if (acc >= 1) {
      const fps = Math.round(frames / acc);
      $("fps").textContent = String(fps);
      if (++samples % 3 === 0) quality(fps);
      frames = acc = 0;
    }
    tick(raw);
  }
  // Advance everything by `raw` seconds and render. The browser's frame clock
  // calls it in play; the test hooks (?qa) step it themselves.
  let heroDt = 0;
  function tick(raw: number) {
    const real = clamp(raw, 0, 1 / 24);
    studioTick(real); // studio-9
    S.stop = Math.max(0, S.stop - real);
    S.slow = Math.max(0, S.slow - real);
    S.pulse *= exp(-real * 5);
    trauma = Math.max(0, trauma - real * 1.5);
    S.aoe *= exp(-real * 1.6);
    kickX.step(real);
    kickY.step(real);
    fovKick.step(real);
    if (S.stop > 0) recovery = 0;
    else recovery = Math.min(1, recovery + real / 0.045);
    S.slowAge += real;
    const base =
      S.stop > 0
        ? 0
        : real *
          (0.35 + 0.65 * smooth(recovery, 0, 1)) *
          (1 - 0.71 * smooth(S.slowAge, 0, 0.043) * smooth(S.slow, 0, 0.165));
    // Two clocks: Rin's own, and the world's (construct, summons, arena), which
    // a cutscene can slow to a crawl while her choreography plays at full speed.
    const dt = base * cut.hero,
      wdt = base * cut.world * (party.timeFreeze ? 0.04 : 1);
    heroDt = dt;
    for (const k in S.cd) S.cd[k as Key] = Math.max(0, S.cd[k as Key] - dt);
    S.invincible = Math.max(0, S.invincible - dt);
    S.chain = Math.max(0, S.chain - dt);
    S.counter = Math.max(0, S.counter - dt);
    S.flinch *= exp(-wdt * 9);
    if (S.broken > 0) {
      S.broken -= wdt;
      if (S.broken <= 0) {
        S.broken = 0;
        S.vib = 100;
      }
    }
    if (S.respawn > 0) {
      S.respawn -= wdt;
      if (S.respawn <= 0) {
        S.life = 100000;
        S.vib = 100;
        S.broken = 0;
      }
    }
    // Defeated, it stays on screen only while the victory sequence dissolves it.
    enemy.visible = S.life > 0 || (boss.current() === "victory" && !boss.won);
    studioHide(); // studio-2
    enemy.rotation.y = Math.atan2(pos.x - target.x, pos.z - target.z);
    move
      .copy(forward)
      .multiplyScalar(+keys.has("KeyW") - +keys.has("KeyS"))
      .addScaledVector(right, +keys.has("KeyD") - +keys.has("KeyA"))
      .normalize();
    // The fox's chase intermission runs her up the bridge (src/foxchase.ts).
    if (fox?.drive) move.copy(fox.drive);
    if (demo) script(dt);
    if (busy() || boss.won) move.set(0, 0, 0);
    // Nothing reaches Rin while a sequence has the controls.
    if (busy()) S.invincible = Math.max(S.invincible, 0.25);
    if (held) {
      hold += real;
      // Rin04: holding the button is F too: Khai Thực when Thực is full, else Hồi Thực on the clusters.
      if (hold >= 0.32 && (squad.active===1?party.ready():(S.charge>=100||S.marks>0)&&S.eclipse<=0)) {
        press("F");
        held = false;
      }
    }
    // Inspector: play the whole chain, each hit as soon as the last allows.
    if (autoChain && melee() === "ok") autoChain--;
    if (!boss.hold) S.elapsed += dt;
    // Toàn Thực runs out after 12 s.
    if (S.eclipse > 0 && (S.eclipse -= dt) <= 0) {
      S.eclipse = 0;
      playSlot("sfx_eclipse_rush", 0.72, 0.5);
      notice("Toàn Thực ends");
    }
    rinMode.eclipse = S.eclipse > 0;
    // Nhật Quỹ's columns fire on their own, one by one, wherever she goes.
    if (S.dial && !boss.hold) {
      S.dial.t -= dt;
      while (S.dial && S.dial.t <= 0) {
        if (distance() < KIT.N.range) hit(Math.round(DIAL.power * S.dial.mul), DIAL.guard, "", false, 0, 0.02);
        playSlot("sfx_eclipse_drop", 1.35, 0.3);
        if (--S.dial.left <= 0) S.dial = null;
        else S.dial.t += S.dial.every;
      }
    }
    // Phase two quickens the construct's attack pattern.
    // The fox's colossal set-piece holds the clock; her lockdown speeds it up.
    defend(
      busy() || boss.won || fox?.holding
        ? 0
        : wdt * boss.tempo * (fox?.tempo ?? 1),
    );
    const sprinting =
      keys.has("ShiftLeft") ||
      keys.has("ShiftRight") ||
      demo?.kind === "sprint" ||
      !!fox?.chasing;
    party.tick(dt, real, move, busy(), sprinting, walking && !sprinting);
    if (squad.active === 1 && !busy()) {
      speed = party.speed;
      S.state = "Idle_Graceful";
      S.duration = 0;
      S.heading = hero.rotation.y;
      wasBusy = true;
      if (!fox?.chasing && pos.length() > 12.25) pos.setLength(12.25);
      if (distance() < 1) pos.sub(target).setLength(1).add(target);
    } else step(dt);
    flush(real);
    // May start a sequence (and with it one of Rin's clips) this very frame.
    boss.update(real, base === 0);
    const p = S.duration ? S.elapsed / S.duration : 0;
    summon(wdt);
    const sample=party.sample(S.state,S.duration?p:gaitP,serial);
    animate(
      dt,
      sample.pose,
      sample.serial,
      sample.p,
      speed,
      S.flinch,
      // A performed construct takes its pose from the control rig alone.
      !!S.broken && !boss.performing,
      wdt,
    );
    // The fox boss (when selected) performs the same fight clock as the construct.
    fox?.update({
      dt: wdt,
      attackTime: S.attackTime,
      warning: !!warning(),
      parry: S.parry,
      broken: S.broken > 0,
      life: S.life / 100000,
      flinch: S.flinch,
      phase: boss.phase,
      hero: pos,
      capturing: busy(),
      invincible: S.invincible > 0,
      airborne: dodges.has(S.state) && S.duration > 0,
      body: hero,
    });
    const giant=fox?.stage==="colossal"
    expression.advance(squad.active===1?dt:real,giant?fox!.colossal.position:target,giant?18:1.59,
      S.life>0&&!boss.won&&!busy(),!!(squad.active===1?squad.move:S.duration>0))
    party.visual(dt, real, S.echoTime, display.reduceFlash);
    const activeTip=squad.active===1?jadeRig.tip:tip
    activeTip.getWorldPosition(tipNow);
    if (dt > 0) bladeDir.subVectors(tipNow, tipPrev).normalize();
    tipPrev.copy(tipNow);
    chest.getWorldPosition(chestAt);
    view(real, p, dt);
    party.lens(display.reduceFlash)
    {
      // Rin04 stage: what the effects need from the fight, then the screen layer they ask for.
      const st = native.stage;
      st.ctx.foe.copy(target).setY(1.0);
      st.ctx.landed = S.landed;
      st.ctx.reduceFlash = display.reduceFlash;
      st.ctx.base = hero.rotation.y - spin;
      st.ctx.staged = staged.has(S.state);
      native.present(camera);
      const sv = st.view,
        now = performance.now() / 1000;
      let fl = sv.flash * (display.reduceFlash ? 0.5 : 1);
      const strong = fl > 0.35;
      if (strong && !stageFlashOn && !allowFlash(now)) fl = 0.35;
      stageFlashOn = strong;
      stageScreen.dim = sv.dim;
      if (party.ultimate && !cut.active) {
        const t = party.action!.t
        const fold = smooth(t, 1.95, 2.076) * (1 - smooth(t, 2.076, 2.136))
        stageScreen.dim *= 1 - (display.reduceFlash ? .26 : .74) * fold
      }
      stageScreen.flash = [fl * sv.flashC[0], fl * sv.flashC[1], fl * sv.flashC[2]];
      stageScreen.invert = sv.invert * (display.reduceFlash ? 0.5 : 1);
      stageScreen.blur = sv.blur;
      if (sv.blurAt) {
        blurAtScreen.copy(sv.blurAt).project(camera);
        stageScreen.at = [blurAtScreen.x * 0.5 + 0.5, blurAtScreen.y * 0.5 + 0.5];
      }
    }
    $("hud").classList.toggle("billows",party.ultimate)
    const foxStage = fox?.selected === "fox" ? fox.stage : "off";
    const bgmStage =
      boss.won || boss.current() === "victory"
        ? 3
        : fox?.selected === "fox"
          ? foxStage === "colossal" || foxStage === "lockdown"
            ? 2
            : foxStage === "chase"
              ? 1
              : 0
          : boss.current() === "phase2"
            ? 1
            : boss.phase === 2
              ? 2
              : 0;
    soundtrack(bgmStage);
    // Close-ups get their own face and rim light, whatever the arena is doing.
    ;(squad.active===1?jadeRig.head:headBone).getWorldPosition(a);
    const frostLight = party.ultimate && !cut.active
    keyLight(frostLight ? .32 : cut.light, real, camera, a, frostLight ? '#71ceff' : cut.tint || theme.core);
    environment(
      wdt,
      cut.domain,
      cut.active ? camera.position.distanceTo(chestAt) : eye.distanceTo(focus),
      Math.max(boss.eclipse, fox?.eclipse ?? 0),
      foxStage==="chase",fox?.chase.cool ?? 0,foxStage==="colossal"||foxStage==="lockdown",
    );
    fx.update(dt,camera,false);
    vfx.update(dt);
    kit.update(dt,squad.active===1?jadeRig.hilt:hilt,tipNow);
    vfx.distortion(camera, waves);
    if (!unseen) draw( // studio-9
      real,
      camera,
      enemy,
      S.locked,
      S.life,
      S.vib,
      S.hp,
      squad.active===1?Math.min(squad.heart,squad.cadence):S.eclipse>0?(S.eclipse/ECLIPSE.seconds)*100:S.charge,
      S.cd,
      boss.prompt > 0
        ? "F · FINISHER"
        : S.broken
          ? "BREAK"
          : warning()
            ? S.parry
              ? "PARRY"
              : "DODGE"
            : squad.active===0&&S.eclipse>0
              ? "TOÀN THỰC " + Math.ceil(S.eclipse) + "s"
              : squad.active===0&&S.marks>0
                ? "CỤM ×" + S.marks
                : "",
      squad.active===1?{energy:squad.energy,ready:party.ready(),context:squad.flight||party.ascendant}:undefined,
    );
    party.members[squad.active].hp=S.hp
    showRoster()
    if (query.has("teamQA")) {
      canvas.dataset.team = JSON.stringify({
        ...squad,
        rinTake: squad.active===0 ? native.take : undefined,
        life: S.life,
        cd: S.cd,
        roster: party.members,
        ascendant: party.ascendant,
        smearing: party.smearing,
        rate: slowmo,
      });
    }
    // Impact frames count toward the flash limit; with "Giảm chớp" they last one frame.
    if (S.flash > 0 && !flashFrame) {
      if (!allowFlash(performance.now() / 1000)) S.flash = 0;
      else if (display.reduceFlash) S.flash = Math.min(S.flash, 1);
    }
    flashFrame = S.flash > 0;
    if (!unseen) render(S.pulse, cut.domain, S.flash, S.flashKind, cut.exposure, stageScreen);
    if (S.flash > 0) S.flash--;
  }
  // Touch every clip once so the mixer has bound all tracks before play starts.
    Object.keys(takes).forEach((name,i)=>animate(.2,name as Pose,-2-i,.5,0,0,false));
  for (let i = 0; i < 24; i++)
    animate(0.02, "Idle_Graceful", -1, 0, 0, 0, false);
  telegraph.visible = true;
  // studio-10: the studio's fill light (src/studio/stage.ts) is in the scene before the warm-up, at 0 until its backdrop
  // shows: the light count is part of every lit program, so a light added later recompiles them on first use there.
  const studioFill = studioPage ? new T.DirectionalLight(0xf4f6ff, 0) : null;
  if (studioFill) {
    studioFill.position.set(2, 3.5, 6);
    scene.add(studioFill, studioFill.target);
  }
  party.warm(true)
  kit.warm(true, hilt, tipNow);
  warm(true);
  fox?.warm(true);
  vfx.warm(true);
  fx.warm(true);
  environment(0, 0, 4.25);
  fx.update(0.04, camera, true);
  await document.fonts.load("italic bold 28px Georgia", "1234567890");
  await Promise.all([warmup(), baking]);
  // Run the HUD's cutscene fade once under the (slightly see-through) loading
  // screen, so the compositor has drawn the HUD layer at partial opacity before play.
  const settle = async (n: number) => {
    for (let i = 0; i < n; i++)
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
  };
  $("hud").classList.add("cinematic");
  // The cutscene overlays (title card, victory card, skip hint) get the same
  // treatment, and the construct is drawn once half dissolved under the phase-two
  // sky, so nothing about the four sequences is new to the GPU when they play.
  boss.warm(true);
  $("bars").classList.add("skippable");
  $("bars").style.setProperty("--bars", "6vh");
  puppet.dissolve = 0.5;
  puppet.cracks = puppet.weight = 1;
  animate(0, "Idle_Graceful", -1, 0, 0, 0, false);
  environment(0, 0.3, 4.25, 0.6);
  render(0, 0.3);
  await settle(3);
  $("hud").classList.replace("cinematic", "reveal");
  await settle(3);
  $("hud").classList.remove("reveal");
  boss.warm(false);
  $("bars").classList.remove("skippable");
  $("bars").style.setProperty("--bars", "0vh");
  boss.reset();
  environment(0, 0, 4.25, 0);
  fx.update(0.04, camera, true);
  // Look around once from the middle and from a crane height, so every mesh and
  // texture in the arena is on the GPU before play: cutscene cameras show parts
  // of it the gameplay camera never faced during loading.
  camera.fov = 80;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 8; i++) {
    const high = i > 5,
      turn = (i * PI) / 3;
    camera.position.set(
      high ? (i - 6.5) * 16 : 0,
      high ? 9 : 2.2,
      high ? 11 : 0,
    );
    camera.lookAt(high ? 0 : sin(turn) * 9, 1.5, high ? 0 : cos(turn) * 9);
    camera.updateMatrixWorld();
    render(0, 0);
  }
  view(0, 0, 0);
  render(1, 1, 1, 1);
  render(1, 1, 1);
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  telegraph.visible = false;
  party.warm(false)
  kit.warm(false, hilt, tipNow);
  warm(false);
  fox?.warm(false);
  vfx.warm(false);
  fx.warm(false);
  render(0, 0);
  // compileAsync waits for programs, but the eight landscape renders above
  // may still be queued. Wait without blocking the browser or the game clock.
  const gl=device.getContext() as WebGL2RenderingContext;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence){
    gl.flush();
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED) await settle(1);
    gl.deleteSync(fence);
  }
  last = performance.now();
  $("loading").remove();
  if (new URLSearchParams(location.search).has("qa")) {
    // Rig QA (tools/rig-qa.mjs): the audit steps the game itself, at any frame
    // rate, and reads the rig after every frame. Nothing here changes play.
    (window as unknown as { __qa: unknown }).__qa = {
      scene,
      hero,
      camera,render,device,expression,jadeRig,fox,party,
      tick,
      preview,
      blend,
      clips: clipInfo,
      fight: S,
      press,
      frame: () => ({
        state: S.state,
        p: S.duration ? S.elapsed / S.duration : gaitP,
        serial,
        dt: heroDt,
        stop: S.stop,
        speed,
        tip: tipNow,
      }),
    };
    canvas.dataset.ready = "true";
    return;
  }
  if (query.has("teamQA")) {
    (window as unknown as { __qingQA: unknown }).__qingQA = {
      device,
      party,
      swap,
      audio: combatAudio,
      audioSlots: ALL_COMBAT_AUDIO_SLOTS,
      fox,
      setRate: (r: number) => {
        slowmo = r;
      },
      getRate: () => slowmo,
    };
  }
  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // studio-8: a full-Concerto entrance needs someone to swap from: out for two
  // frames, unseen, and back in. Anything else asked of the stage ends it first.
  let entrant = -1;
  function enterNow() {
    if (entrant < 0) return;
    const to = entrant;
    entrant = -1;
    party.settle();
    party.members[squad.active].concerto = 100;
    squad.swap = 0;
    swap(to);
    S.locked = false;
    hero.visible = true;
  }
  // studio-9: the cutscenes on the studio's stage. Each starts from the fight's opening state, so it looks the same every time.
  function sceneStart(name: string) {
    enterNow();
    if (fox && fox.selected !== "tacet") fox.select("tacet");
    reset();
    if (S.test) toggleTest();
    studioCtl.boss = studioCtl.dummy = studioCtl.solo = false;
    studioCtl.scene = name;
    studioCtl.sceneAt = 0;
    cutscene(name as SceneName);
  }
  // Back or forward to `t`: backward means from the start again, with the same steps a 60 Hz screen takes.
  function sceneSeek(name: string, t: number) {
    const was = quiet.on;
    unseen = quiet.on = true;
    try {
      if (studioCtl.scene !== name || t < studioCtl.sceneAt - 1e-4) sceneStart(name);
      for (let i = 0; i < 900 && studioCtl.sceneAt < t - 1e-4; i++) {
        const dt = Math.min(1 / 60, t - studioCtl.sceneAt);
        tick(dt);
      }
    } finally {
      unseen = false;
      quiet.on = was;
    }
  }
  // studio-2: the studio shell, loaded only on /studio.
  if (studioPage)
    void import("./studio/studio")
      .then((m) =>
        m.mount({
          scene,
          canvas,
          rin: withRin,
          pos,
          hero,
          head: () => (squad.active === 1 ? jadeRig.head : headBone),
          arena: toriiStage,
          fill: studioFill!,
          active: () => squad.active,
          pick(index:number){
            enterNow();
            if (squad.active !== index) {
              // A move still playing ends first: Qingxiao's R refuses the handoff, and the list must show who is on stage.
              preview("idle");
              party.members[squad.active].concerto = 0;
              squad.swap = 0;
              swap(index);
            }
            S.locked = false;
          },
          // studio-7: the fighter stands there clean: no swap's burst, no form or flight left from the last move.
          settle() {
            enterNow();
            party.settle();
            fx.clear();
            vfx.clear();
            kit.clear();
            // Rin's Toàn Thực, clusters and dial outlast the move that opened them (12 s): an entry starts without them.
            S.eclipse = S.marks = 0;
            S.recall = null;
            S.dial = null;
            rinMode.eclipse = false;
            // Her first R of a fight is the long Huyết Nhật, every later one the short take (src/skills.ts): the R entry
            // played the long one only once a page. Each entry is a fight's first; "R2" asks for a later cast.
            S.ults = 0;
            // As a fight starts: the construct's stagger gauge full, Thực empty, no string under way. Each hit fills the one
            // and drains the other, so a few counters in, the construct broke and slumped in the middle of the move.
            S.vib = 100;
            S.broken = S.charge = S.combo = S.chain = 0;
            S.riposte = false;
            // Full health for the construct every move hits: at half its phase-two cutscene would take over the stage.
            S.life = 100000;
            // Home, as a new fight starts: clips with travel (the motion lab plays them all, Qingxiao's flight among them)
            // leave the fighter elsewhere, even below the floor.
            pos.set(0, 0, 3.4);
            hero.rotation.y = S.heading = PI;
            studioCtl.anchor.copy(pos);
            // The camera's shake from the last hit ends, and its jitter starts at the same phase: it is a sine of `clock`,
            // the time since the page opened, so a replay run would otherwise shake at a different phase each time.
            kickX.reset();
            kickY.reset();
            fovKick.reset();
            trauma = clock = 0;
            // Her idle from its first frame, and the construct at rest: a move she makes standing (Echo Slam) starts from the
            // same pose each run, and one that hits the construct (Ephemeral) finds it hovering the same.
            gait.reset(S.heading);
            S.flinch = 0;
            rewind();
          },
          preview,
          view(frame, each) {
            studioCtl.view = frame;
            studioCtl.each = each;
          },
          tip: () => {
            (squad.active === 1 ? jadeRig.head : headBone).getWorldPosition(tmp);
            return [...tipNow.toArray(), ...tmp.toArray()];
          },
          // studio-9: cutscenes.
          movie: {
            start: sceneStart,
            seek: sceneSeek,
            at: () => (studioCtl.scene ? studioCtl.sceneAt : undefined),
            lens: () => [...camera.position.toArray(), camera.fov],
            end() {
              if (!studioCtl.scene) return;
              studioCtl.scene = "";
              reset();
            },
          },
          // studio-3: notes stop time and record the clip.
          rate(r?: number) {
            if (r !== undefined) slowmo = r;
            return slowmo;
          },
          clip() {
            // studio-4: Qingxiao's own action clock, when she is acting.
            const q = squad.active === 1 ? party.action : null;
            return squad.active === 1
              ? q
                ? { name: String(q.clip), t: q.t, dur: q.duration }
                : { name: String(party.s.clip) }
              : { name: S.state, t: S.duration ? S.elapsed : undefined, dur: S.duration || undefined };
          },
          clips: () =>
            squad.active
              ? Object.entries(party.meta).map(([name, m]) => ({
                  name,
                  dur: m.duration,
                  hits: m.hitboxWindow.map((h) => h.start * m.duration),
                  swings: m.smearWindow.map(([a, b]) => [a * m.duration, b * m.duration] as [number, number]),
                  // Gameplay ticks (src/studio/ticks.ts): the cancel gate src/team.ts uses, and each hit's stop.
                  cancel: m.cancel !== undefined || m.hitboxWindow.length ? (m.cancel ?? 0.64) * m.duration : undefined,
                  stops: m.hitboxWindow.map((h) => [h.start * m.duration, h.hitstopMs / 1000] as [number, number]),
                  // Effect cues (rune, volley, beam, impact): the R's phases on the studio timeline (src/studio/ticks.ts).
                  cues: m.vfxTrigger.map((v) => [v.t * m.duration, v.kind] as [number, string]),
                }))
              : (Object.keys(takes) as Pose[]).map((name) => {
                  const { duration: dur, events } = clipInfo[name],
                    at = (kind: string) => events.filter((e) => e.name === kind).map((e) => e.t * dur),
                    ends = at("swingEnd"),
                    starts = at("swing");
                  // A second swing can begin before the first one's end is marked.
                  return { name, dur, hits: at("hit"), swings: starts.map((a, i) => [a, Math.min(starts[i + 1] ?? dur, ends.find((b) => b > a) ?? dur)] as [number, number]) };
                }),
          playClip(name: string) {
            if (squad.active === 1) party.previewClip(name as Parameters<typeof party.previewClip>[0]);
            else begin(name as Pose);
            studioCtl.anchor.copy(pos);
          },
          seek(t: number) {
            // As that frame alone: with time stopped, a blend from the clip before would never end.
            if (squad.active === 0) {
              S.elapsed = t;
              snap();
            } else if (party.action) {
              party.action.t = t;
              party.snap();
            }
          },
          inPlace(on: boolean) {
            studioCtl.still = on;
            studioCtl.anchor.copy(pos);
          },
          // studio-5: the player's own inputs, ready to use.
          press(a: string) {
            if (a in S.cd) S.cd[a as Key] = 0;
            if (a === "F" && squad.active === 0) S.charge = 100;
            // Space as the keyboard has it: Rin jumps; Qingxiao jumps, or plunges from flight (Plunge, plan B2).
            if(a==="Space")return void (squad.active===0?jump():!S.paused&&!busy()&&!boss.won&&party.input('Space',false,move,false,S.locked));
            // studio-7: the attack that answers a perfect dodge.
            if (a === "counter") {
              S.counter = 1.6;
              a = "attack";
            }
            // Rin's R as cast again in a fight: the short Huyết Nhật.
            if (a === "R2") {
              S.cd.R = 0;
              S.ults = 1;
              a = "R";
            }
            press(a as Action);
          },
          // studio-8: the active fighter comes in on a full Concerto.
          entrance() {
            enterNow();
            const to = squad.active;
            party.members[to].concerto = 0;
            squad.swap = 0;
            swap(to ? 0 : 1);
            if (squad.active === to) return;
            entrant = to;
            hero.visible = false;
            party.settle();
            requestAnimationFrame(() => requestAnimationFrame(enterNow));
          },
          // studio-6: bosses.
          boss(kind: "tacet" | "fox" | null) {
            studioCtl.boss = !!kind;
            if (studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = false;
            if (kind) {
              if (fox && fox.selected !== kind) fox.select(kind);
              studioCtl.solo = false;
              if (!S.test) toggleTest();
              S.attackTime = 0;
              S.life = 100000;
              S.broken = 0;
              // Twelve metres in front of it: out of the shot, out of reach.
              const d = tmp.subVectors(pos, target).setY(0);
              if (d.lengthSq() < 0.01) d.set(0, 0, 1);
              studioCtl.spot.copy(target).addScaledVector(d.normalize(), 12);
            } else {
              // A fighter's moves land on the construct, as when the studio opened, not on the last boss looked at:
              // Suhsin left selected kept floating and shedding embers into every later entry.
              if (fox && fox.selected !== "tacet") fox.select("tacet");
              if (S.test) toggleTest();
            }
          },
          attack(parryIt: boolean) {
            S.parry = parryIt;
            S.attackTime = 2.0;
          },
          get clock() {
            return S.attackTime;
          },
          set clock(t: number) {
            S.attackTime = t;
          },
          enemy,
          target,
          dummy(on: boolean) {
            // Off again: back to where the boss stood.
            if (on && !studioCtl.dummy) studioCtl.home.copy(target);
            else if (!on && studioCtl.dummy) target.copy(studioCtl.home);
            studioCtl.dummy = on;
            studioCtl.solo = !on;
            if (on) {
              const r = hero.rotation.y;
              target.set(pos.x + Math.sin(r) * 2.6, 0, pos.z + Math.cos(r) * 2.6);
              S.life = 100000;
            }
          },
          solo(on: boolean) {
            studioCtl.solo = on;
          },
          busy,
          // studio-7: the victory scene ends the fight, which holds every control until a rematch.
          rematch() {
            if (!boss.won) return;
            boss.reset();
            S.life = 100000;
          },
        }),
      )
      .catch((e) => console.error("Studio failed to load", e));
  // The fight opens on the boss intro (?intro forces it with the story off).
  if (story || new URLSearchParams(location.search).has("intro"))
    cutscene("intro");
}
start().catch((e) => {
  console.error(e);
  $("loading").textContent = "Unable to load arena. Check the console.";
});
