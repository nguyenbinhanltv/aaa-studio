import { showcase, autopilot, install, PREROLL, type Rig } from "./showcase";
import "./style.css";
import {expressionClock} from "./portrait"
import * as T from "three";
import { impactKit } from "./impact";
import {roster} from './roster'
import {team} from './team'
import {stringblade} from './stringblade'
import {kaede} from './kaede'
import { dualForm } from "./dualform";
import { rinClassic, type ClassicState, staged, classic, VIOLET } from "./rinclassic";
import { rinForms } from "./rinforms";
import { renderer } from "./render";
import {
  actors,
  clipInfo,
  timing,
  travel,
  drift,
  dodges,
  reach,
  type Pose,
  type ClipEvent,
} from "./actors";
import { havoc, SPARK, EMBER, INK, PETAL } from "./havoc";
import { world } from "./world";
import { effects } from "./fx";
import { theme, cycle } from "./theme";
import {
  bind,
  colors,
  cooldowns,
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
  sound,
  soundtrack,
  unlock,
  type Voice,
} from "./sound";

const V = T.Vector3,
  { sin, cos, exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
import { Spring, Recoil } from "./motion";
import { locomotion, RUN } from "./locomotion";
import { frequencyRing } from "./parry";
import { disturb } from "./grove";
import { cutsceneDirector, heroLights } from "./cutscene";
import { LIBERATION } from "./cinematics";
import { bossCutsceneDirector, type SceneName } from "./boss";
import { foxBoss, type BossKind } from "./foxboss";
import { warmAudio } from "./sound";
import { live as rinLive } from "./rinblend"; // rin C2
import { cutinLayer, type CutIn } from "./cutin"; // rin E
import { freeLook } from "./freelook"; // free-look
// Per clip: when the last hit lands (skills may cancel after it) and the
// windows in which the blade is cutting (the trail ribbon follows them).
const lastHit: Partial<Record<Pose, number>> = {},
  swings: Partial<Record<Pose, [number, number][]>> = {};
for (const [name, info] of Object.entries(clipInfo)) {
  const windows: [number, number][] = [];
  let open = -1;
  for (const e of info.events) {
    if (e.name === "hit") lastHit[name as Pose] = e.t;
    if (e.name === "swing") open = e.t;
    if (e.name === "swingEnd" && open >= 0) {
      windows.push([open, e.t]);
      open = -1;
    }
  }
  swings[name as Pose] = windows;
}
// rin C2: a buffered next stage of a light chain leaves the current stage at its
// last swingEnd, not at the clip's cancel point; anything else waits for cancel.
const CHAIN_STAGE = /^(Katana_)?Combo_\d$|^Sov_Combo_\d$/;
let viaBuffer = false;
function leave(s: Pose) {
  const cancel = clipInfo[s].cancel ?? 1,
    w = swings[s];
  return rinLive && viaBuffer && CHAIN_STAGE.test(s) && w && w.length
    ? Math.min(cancel, w[w.length - 1][1])
    : cancel;
}
// A combo's closing flourish plays out only if the player does nothing: another
// attack cancels it from the clip's own cancel point, movement from here on.
const flourish = new Set<Pose>(["Combo_1", "Combo_2", "Combo_3", "Combo_4"]),
  TAIL = 0.65;
// rin B1: the kit's own chain (Katana_Combo_n) scores and sounds as Combo_n.
for (let i = 1; i <= 4; i++) flourish.add(("Katana_Combo_" + i) as Pose);
const GOLD = "#ffc64a";
const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));
// Hitstop tiers (seconds of frozen game time).
const STOP_LIGHT = 0.05,
  STOP_HEAVY = 0.072;
// How long an early press is remembered before it is dropped.
const BUFFER = 0.18;
// Arena floor disc is r=14; parapets/pylons stand at r~13.7.
const ARENA = 12.8,
  FLOOR = 0.38;
type Action = "attack" | Key;
type Result = "ok" | "busy" | "no";
async function start() {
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
    accent, // rin D2
  } = renderer();

  const {
    hero,model,fabricGroup,blade,clips,
    tone: heroTone,
    enemy,
    animate,
    imprint,
    command,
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
    layers,
    stride: runPhase,
    blend,
    reghost,
  } = await actors(scene);
  const expression=expressionClock()
  const jadeRig=await stringblade(scene,hero,model,blade,fabricGroup,clips,expression)
  // Rin's two bodies ride the rig above. ?rin=classic and the showcase capture keep the old one.
  const skins =
    /[?&](rin=classic|showcase)\b/.test(location.search)
      ? null
      : await rinForms({ hero, model, blade, fabric: fabricGroup, tone: heroTone, expression });
  // rin C2: dodge afterimages in the outline of the body she wears.
  if (skins && rinLive) reghost(skins.bodies, () => (skins.mix >= 0.5 ? 1 : 0));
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
      slow = 0.55;
      slowAge = 0;
      dilate(0.5);
      sound("slow");
    },
  }).catch((e) => {
    console.warn("Fox boss unavailable", e);
    return null;
  });
  const kit = await impactKit(scene, distortion, camera);
  // Shared state of the fight that Rin's classic kit (src/rinclassic.ts) also reads and writes.
  const S: ClassicState = {
    state: "Idle_Graceful",
    parry: false,
    attackTime: 0,
    charge: 0,
    shatterIn: 0,
    duration: 0,
    life: 100000,
    flash: 0,
    flashKind: 0,
    aoe: 0,
    pulse: 0,
    phasing: false,
    riser: null,
    pullAcc: 0,
    echoTime: 0,
    mistAcc: 0,
  };
  // (shatterIn: moved to S, the shared state of src/rinclassic.ts)
  const stopFor = (name: string, index = 0) =>
    timing[name].strikes[index].hitstopMs / 1000;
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
    c = new V(),
    from = new V(),
    tipNow = new V(),
    tipPrev = new V(),
    bladeDir = new V(),
    chestAt = new V();
  let cd = { Shift: 0, E: 0, Q: 0, F: 0, R: 0 };
  const { telegraph, phase, mode } = frequencyRing();
  let recovery = 1,
    slowAge = 1,
    heading = Math.PI;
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
  let buffered: Action | null = null,
    bufferLeft = 0;
  scene.add(telegraph);
  const warnLight = new T.PointLight(0xff1421, 0, 5);
  scene.add(warnLight);
  let hp = 12000,
    vib = 100,
    broken = 0,
    flinch = 0,
    respawn = 0;
  let yaw = 0.435,
    pitch = 0.102,
    locked = false,
    slow = 0,
    stop = 0;
  let test = false,
    invincible = 0,
    counter = 0,
    hold = 0,
    held = false;
  let serial = 0,
    cursor = 0,
    moveScale = 1,
    follow = 0,
    shades = 0,
    stride = 0,
    // Free movement: phase of the gait's current clip, and whether a move has
    // had the controls since the gait last ran (and at what speed she leaves it).
    gaitP = 0,
    wasBusy = false,
    // V toggles an unhurried walk.
    walking = false,
    carry = 0;
  const orbit = new Spring(3.05),
    gait = locomotion(),
    // Ground direction of the current dodge (not always where she faces).
    dash = new V(0, 0, 1);
  // Anim Inspector: close orbit camera, slow motion, scripted movement.
  let inspecting = false,
    orbitAt = 3.05,
    slowmo = 1,
    dodgeTurn = 0,
    demo: null | { kind: string; t: number; yaw: number } = null,
    forced: Pose | null = null,
    autoChain = 0;
  let elapsed = 0,
    beat = 0,
    combo = 0,
    chain = 0,
    empowered = false;
  let delayed = false,
    dragging = false,
    speed = 0,
    paused = false;
  // A sequence is dealing its own damage (the only kind that lands during one).
  let scripted = false,
    // The open counter came from a parry (not a dodge).
    riposte = false;
  const focus = new V(),
    eye = new V();
  // The live third-person rig: what cutscenes start from and blend back to.
  const gameView = { eye, look: focus, fov: 52 };
  // ?story=0 turns the fight's automatic cutscenes off (tests, capture tools):
  // no intro on start or reset, no phase two, and the construct simply respawns.
  // rin E: the video overlay for Rin's sequences, made once the fight is set up.
  let cutin: CutIn | null = null;
  const query = new URLSearchParams(location.search),
    // studio-2: the studio page opens on a quiet stage, not the boss intro.
    story =
      query.get("story") !== "0" &&
      !(/^\/studio(\/|$)/.test(location.pathname) && !query.has("story")),
    // ?hp=0.52&vib=15 starts every fight with the construct at that health
    // (0..1) and vibration (0..100), to reach a trigger without grinding.
    startLife = 100000 * clamp(Number(query.get("hp")) || 1, 0.001, 1),
    startVib = clamp(Number(query.get("vib")) || 100, 1, 100);
  // studio-1: /studio (or ?studio) is the character studio, where the dev panel
  // and the dev keys live. The test hooks (?qa, ?formQA, ?teamQA) keep them too.
  const studio = /^\/studio(\/|$)/.test(location.pathname) || query.has("studio"),
    devTools = studio || ["qa", "formQA", "teamQA"].some((k) => query.has(k));
  document.documentElement.classList.toggle("studio", studio);
  document.documentElement.classList.toggle("dev-tools", devTools);
  // studio-2: the studio shell (src/studio/) may drive the camera and hide the boss.
  let studioView:
      | ((dt: number, eye: T.Vector3, look: T.Vector3, view: { fov: number }) => void)
      | null = null,
    studioSolo = false;
  // studio-4: hold the fighter where a clip started (no root motion).
  let studioStill = false;
  // studio-5: the construct stands in as a target that never falls.
  let studioDummy = false;
  // studio-6: boss mode. The fighter stands back; the attack clock waits.
  let studioBoss = false;
  const studioSpot = new V();
  const studioAnchor = new V();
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
          heading = yaw;
          facing.set(sin(yaw), 0, cos(yaw));
        }
        hero.rotation.y = heading;
        begin(name as Pose);
        if (squad.active === 2) kaedeRig.cine(name);
        buffered = null;
      },
      stance() {
        aim();
        hero.rotation.y = heading;
        S.duration = combo = chain = S.echoTime = slow = 0;
        S.state = "Idle_Graceful";
        S.phasing = held = false;
        buffered = null;
        phantom.visible = false;
        S.riser?.stop();
        S.riser = null;
      },
      finishClip() {
        if (!S.duration) return;
        pos.addScaledVector(
          facing,
          (travel(S.state, 1) - travel(S.state, elapsed / S.duration)) * moveScale,
        );
        if (S.state === "Victory_Sheathe") elapsed = S.duration;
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
      flinch: (v) => (flinch = Math.max(flinch, v)),
      strike(power) {
        scripted = true;
        hit(power, 0, "heavy", true, 0, stopFor("Clash_Finisher"));
        scripted = false;
      },
      defeat: () => (S.life = 0),
      calm() {
        S.attackTime = 0;
        telegraph.visible = false;
        warnLight.intensity = 0;
      },
      life: () => S.life / 100000,
      stagger(seconds) {
        broken = Math.max(broken, seconds);
        vib = S.attackTime = 0;
      },
      recover() {
        broken = 0;
        vib = 100;
      },
      notice,
    },
    story,
  );
  // Showcase capture (?showcase=1): the auto-pilot's hands on the fight.
  const rig: Rig = {
    press: (action) => press(action),
    keys,
    hero: pos,
    boss: target,
    busy: () => busy(),
    face() {
      aim();
      hero.rotation.y = heading;
    },
    get state() {
      return S.state;
    },
    get p() {
      return S.duration ? elapsed / S.duration : 0;
    },
    get duration() {
      return S.duration;
    },
    get serial() {
      return serial;
    },
    get counter() {
      return counter;
    },
    get phase() {
      return boss.phase;
    },
    get cut() {
      return cut.active;
    },
    get attackTime() {
      return S.attackTime;
    },
    set attackTime(v) {
      S.attackTime = v;
    },
    get parry() {
      return S.parry;
    },
    set parry(v) {
      S.parry = v;
    },
    get life() {
      return S.life;
    },
    set life(v) {
      S.life = v;
    },
    get hp() {
      return hp;
    },
    set hp(v) {
      hp = v;
    },
    get charge() {
      return S.charge;
    },
    set charge(v) {
      S.charge = v;
    },
    get locked() {
      return locked;
    },
    set locked(v) {
      locked = v;
    },
    get test() {
      return test;
    },
    set test(v) {
      test = v;
    },
  };
  let pilot: ReturnType<typeof autopilot> | null = null;
  const party=team(scene,camera,hero,target,kit,vfx,jadeRig,
    (power,shred,heavy,freeze)=>hit(power,shred,'',heavy,0,freeze),
    (kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    seconds=>invincible=Math.max(invincible,seconds))
  const squad=party.s
  // Kaede (squad index 2): her body and controls (src/kaede.ts), given the same hooks as Qingxiao's team.
  const kaedeRig=await kaede({scene,hero,target,device,kit,vfx,
    deal:(power,shred,heavy,freeze)=>hit(power,shred,'',heavy,0,freeze),
    impact:(kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    protect:seconds=>invincible=Math.max(invincible,seconds)})
  // cleanup-r1: kaede slot always playable (the milestone-08 `kaedeReady` flag was always true).
  const trailOff = location.search.includes("trail=0"); // cleanup-r1: read once, not every frame
  const showRoster=roster(party,[jadeRig.portrait(device,0),jadeRig.portrait(device,1),'/assets/kaede/portrait.webp'],swap,()=>form.s.left>0)
  // Rin's dual-form kit (src/dualform.ts). ?kit=classic and the showcase keep
  // the moveset it replaces.
  if (skins && query.has("formQA")) Object.assign(window, { __skins: skins });
  const form = dualForm({
    scene,
    camera,
    hero,
    hilt,
    tip,
    chest,
    target,
    canvas,
    vfx,
    kit,
    fx,
    // formvfx2: glass refraction
    distortion,
    // rin D2: screen accents, and her sequences through the cutscene director.
    accent,
    play: (sequence, on, end) =>
      director.play(sequence, pos, target, gameView, {
        mirror: facing.x * pos.z - facing.z * pos.x > 0,
        lift: height,
        on,
        end,
      }),
    cue: (name, index) => cutin?.cue(name, index), // rin E
    enabled: !showcase && query.get("kit") !== "classic",
    wear: skins ? (amount) => skins.wear(amount) : undefined,
    qa: query.has("formQA"),
    active: () => squad.active === 0,
    busy: () => paused || busy() || boss.won,
    state: () => S.state,
    p: () => (S.duration ? elapsed / S.duration : 0),
    free: (skill) =>
      skill
        ? !committed()
        : !S.duration || elapsed / S.duration >= leave(S.state), // rin C2
    begin(name, mode = 0) {
      aim();
      if (mode === 1) {
        const d = distance(),
          through = d < 9.5;
        begin(name, through ? (d + 2.2) / 6 : 1.2);
        S.phasing = through;
      } else begin(name, mode ? 0.02 : close(name, 1.7, 2.6));
      combo = chain = counter = 0;
    },
    idle() {
      S.duration = 0;
      S.state = "Idle_Graceful";
    },
    hit: (power, shred, heavy, hold) => hit(power, shred, "", heavy, 0, hold),
    erode,
    hp: (v) => (v === undefined ? hp : (hp = v)),
    cd: () => cd,
    protect: (seconds) => (invincible = Math.max(invincible, seconds)),
    frame(kind, frames) {
      S.flash = frames;
      S.flashKind = kind;
    },
    shake: (weight) => jolt(weight, 0, -1),
    freeze: (seconds) => (stop = Math.max(stop, seconds)),
    pulse: (v) => (S.pulse = Math.max(S.pulse, v)),
    chain(stage) {
      combo = stage;
      chain = 1.3;
    },
    drain: () => (S.charge = 0),
    press,
  });
  function swap(index:number){
    if(paused||busy()||boss.won||cut.active||(story&&!S.life)||squad.active===index)return
    // cleanup-r1: dead guard removed (kaedeReady was always true)
    const outgoing=party.members[squad.active]
    if(!party.handoff(index,S.state,S.duration?elapsed/S.duration:0,{manifestLeft:form.s.left,scars:form.s.scars}))return
    if(index===2)kaedeRig.enter(squad.intro>0)
    outgoing.hp=hp;cd=party.members[index].cd;hp=party.members[index].hp
    aim();hero.rotation.y=heading;locked=true
    S.duration=combo=chain=counter=stop=0
    S.phasing=held=delayed=false;buffered=null;S.state='Idle_Graceful'
    wasBusy=true;carry=0;serial++
    if(squad.intro){slow=.35;slowAge=0;dilate(.35)}
    if(!index)begin('Dodge_Counter',.12)
  }
  function debugQ(run:()=>void){
    if(paused||busy()||boss.won||cut.active)return
    if(squad.active!==1){squad.swap=0;swap(1)}
    if(squad.active===1)run()
  }
  $('toQing').onclick=()=>debugQ(()=>{})
  $('fillForte').onclick=()=>debugQ(()=>{if(!squad.trans)squad.heart=squad.cadence=100})
  $('fly').onclick=()=>debugQ(()=>{squad.qi=100;party.takeoff()})
  $('fillIntro').onclick=()=>{party.members[squad.active].concerto=100}
  $('fillEnergy').onclick=()=>debugQ(()=>{squad.energy=125;cd.R=0})
  function reset() {
    party.reset();cd=party.members[0].cd;kaedeRig.reset()
    form.reset();
    director.stop();
    boss.reset();
    locked = false;
    fx.clear();
    vfx.clear();
    kit.clear();
    S.shatterIn = 0;
    S.flash = 0;
    recovery = 1;
    slowAge = 1;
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
    buffered = null;
    S.riser?.stop();
    S.riser = null;
    pos.set(0, 0, 3.4);
    target.set(0, 0, -1.6);
    hero.rotation.y = heading = PI;
    enemy.rotation.y = 0;
    S.life = startLife;
    vib = startVib;
    hp = 12000;
    S.charge =
      broken =
      respawn =
      flinch =
      S.attackTime =
      invincible =
      S.echoTime =
      counter =
      hold =
      slow =
      stop =
      S.pulse =
        0;
    S.parry = held = S.phasing = false;
    S.state = "Idle_Graceful";
    S.duration = combo = chain = 0;
    yaw = 0.435;
    pitch = 0.102;
    phantom.visible = false;
    for (const k of Object.keys(cd) as Key[]) cd[k] = 0;
  }
  reset();
  function toggleTest() {
    test = !test;
    S.attackTime = 0;
    S.parry = false;
    $("test").classList.toggle("on", test);
    notice(test ? "Dodge the red flash" : "Free training");
  }
  function help() {
    paused = !paused;
    $("controls").hidden = !paused;
    // The pause card lives in the HUD: bring the HUD back if a cutscene hid it.
    $("hud").classList.toggle("paused", paused);
    held = dragging = false;
    keys.clear();
  }
  // True while a boss cutscene holds the controls.
  const busy = () => boss.capturing();
  function cutscene(name: SceneName) {
    cutin?.stop(); // rin E
    if (!paused) boss.play(name);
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
      if (!fox || paused) return;
      fox.select(el.dataset.boss as BossKind);
      restart();
    };
  if (fox && query.get("boss") === "fox") fox.select("fox");
  // Fox debug: straight to the colossal set-piece (at half health) or to the
  // lockdown duel and its nine-tailed spirit climax, with attacks on.
  for (const el of document.querySelectorAll<HTMLElement>("[data-fox]"))
    el.onclick = () => {
      if (!fox || paused) return;
      if (fox.selected !== "fox") fox.select("fox");
      reset();
      if (el.dataset.fox === "torii") return;
      if (!test) toggleTest();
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
    if (paused || busy() || boss.won) return;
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
      cd[key as Key] = 0;
      if (key === "F") S.charge = 100;
      if (S.state === "Ultimate_Liberation") return;
      S.duration = 0;
      ability(key as Key);
    } else if (kind === "idle") {
      S.duration = combo = chain = 0;
      S.state = "Idle_Graceful";
    } else if (kind === "chain") {
      S.duration = combo = chain = 0;
      autoChain = 4;
    } else if (kind.startsWith("combo")) {
      aim();
      const name = form.chainClip(Number(kind.slice(-1))); // rin B1
      counter = 0;
      begin(name, close(name, 1.55, 2.6));
      combo = Number(kind.slice(-1)) % 4;
      chain = S.duration + 0.68;
    } else if (kind === "dodge") {
      forced = (
        ["Dodge_Forward", "Dodge_Back", "Dodge_Left", "Dodge_Right"] as Pose[]
      )[dodgeTurn++ % 4];
      cd.Shift = 0;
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
    heading = Math.atan2(facing.x, facing.z);
  }
  // scale stretches or shrinks the clip's baked root travel to fit the gap.
  function begin(name: Pose, scale = 1) {
    if (S.state !== name) kit.particles.clear(true);
    S.state = name;
    S.duration = clipInfo[name].duration;
    elapsed = cursor = 0;
    moveScale = scale;
    S.phasing = false;
    from.copy(pos);
    serial++;
  }
  // Step-in distance for a melee move: close the gap, never overshoot the target.
  function close(name: Pose, stop: number, most: number) {
    const authored = reach(name),
      gap = distance() - stop;
    return gap > authored * most ? 1 : Math.max(0.08, gap / authored);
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
  // swing: -1/1 = blade travel direction on screen, 0 = none (slams, waves).
  function hit(
    power: number,
    shred: number,
    type = "",
    heavy = false,
    swing = 0,
    hold?: number,
  ) {
    if (!S.life) return;
    // Hits still in flight when a sequence takes over do not land.
    if (boss.capturing() && !scripted) return;
    // The fox's colossal set-piece: only a parried blow reaches her.
    if (fox?.immune && type !== "parry") return;
    const crit = !type && Math.random() < 0.24;
    if(!scripted){power*=party.multiplier;party.reward()}
    let n = Math.round(power * (crit ? 1.63 : 1) * (broken ? 1.42 : 1));
    if (pilot?.execute) n = Math.max(n, S.life);
    S.life = Math.max(Math.min(S.life, pilot?.floor ?? 0), S.life - n);
    flinch = 1;
    if (!broken) {
      vib = Math.max(0, vib - shred * (pilot?.shred ?? 1));
      if (!vib) {
        broken = 3.6;
        S.attackTime = 0;
        notice("Vibration break");
        playSlot("sfx_stagger_break", 1, 1.0);
        heavy = true;
        boss.broke();
      }
    }
    impact.copy(target);
    impact.y = 1.24;
    fx.burst(
      impact,
      heavy ? 34 : 12,
      type === "parry" ? "#ffd257" : theme.core,
    );
    if (type !== "parry") spray(heavy ? 44 : 20, heavy);
    fx.number(impact, n, crit ? "crit" : type);
    const parried = type === "parry",
      weight = parried ? 0.85 : heavy ? 0.52 : crit ? 0.36 : 0.26;
    stop = Math.max(stop, hold ?? (heavy ? STOP_HEAVY : STOP_LIGHT));
    if (!parried) {
      kit.star(impact, heavy ? 2.95 : 1.63);
      kit.particles.emit(
        impact,
        heavy ? 3.8 : 2.28,
        heavy ? 0.53 : 0.35,
        heavy ? 256 : 116,
        false,
        bladeDir,
      );
    }
    screen(tmp.subVectors(target, pos).normalize(), push);
    jolt(weight, push.x * 0.6 + swing, heavy ? -0.9 : -0.3);
    knock(
      weight,
      swing || Math.random() - 0.5,
      parried ? "#ffd257" : crit ? theme.light : theme.edge,
    );
    if (heavy) playSlot("sfx_hit_heavy", 1, 0.96);
    else playSlot("sfx_hit_light", crit ? 0.94 : 1.04, 0.92);
    if (crit) playSlot("sfx_hit_crit_spark", 1, 0.76);
    if (!S.life) {
      // In the story the defeat sequence takes it from here.
      if (!story) respawn = 2;
      notice("Target defeated");
      fx.ring(target, 5, 0.7);
    }
    // The fox stages her own phase two (src/foxboss.ts); only her defeat
    // goes to the story's sequences.
    if (fox?.selected !== "fox" || !S.life) boss.damaged();
  }
  // Damage over time (Rin's Gale Scar): no hitstop, no shake, and it never
  // finishes the target or lands during a sequence.
  function erode(n: number) {
    if (S.life <= 1 || busy() || fox?.immune) return 0;
    n = Math.min(Math.round(n * (broken ? 1.42 : 1)), S.life - 1);
    S.life -= n;
    flinch = Math.max(flinch, 0.3);
    impact.copy(target).y = 1.55;
    fx.number(impact, n, "dot");
    if (fox?.selected !== "fox") boss.damaged();
    return n;
  }
  const warning = () => test && !broken && S.life > 0 && S.attackTime > 2.25;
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
  function melee(buffered = false): Result {
    if (paused) return "no";
    // Parry stays a literal timing test: only a live press (never a buffered one) counts.
    if (
      !buffered &&
      ((warning() && S.parry && S.attackTime >= 2.75 && distance() < 7) ||
        !!fox?.window()) &&
      S.state !== "Ultimate_Liberation" &&
      S.state !== "Hit_React"
    ) {
      aim();
      begin("Parry_Deflect");
      strike();
      return "ok";
    }
    if (S.duration) {
      const cancel = clipInfo[S.state].cancel,
        lunge = dodges.has(S.state) && counter > 0 && elapsed > 0.025,
        recovering = cancel !== undefined && elapsed / S.duration >= leave(S.state); // rin C2
      if (!lunge && !recovering) return "busy";
    }
    aim();
    empowered = counter > 0;
    if (empowered) {
      // Dodge Counter: a low piercing lunge straight through the gap.
      notice(riposte ? "Riposte" : "Dodge counter");
      counter = combo = 0;
      begin("Dodge_Counter", close("Dodge_Counter", 1.7, 1.9));
      chain = S.duration + 0.68;
      fx.kick(pos, 0.9, facing);
      S.pulse = Math.max(S.pulse, 0.45);
      sound("lunge");
      return "ok";
    }
    if (!chain) combo = 0;
    const name = form.chainClip(combo + 1); // rin B1
    begin(name, close(name, 1.55, 2.6));
    combo = (combo + 1) % 4;
    chain = S.duration + 0.68;
    return "ok";
  }
  // Skills cancel a move once its last hit is out (or after a short commitment).
  function committed() {
    if (!S.duration) return false;
    // rin A2: the put-away flourishes give way to anything from their first frame.
    if (S.state === "Katana_Flourish" || S.state === "Sov_Flourish") return false;
    const gate =
      S.state === "Skill_Forte"
        ? (clipInfo[S.state].cancel ?? 1)
        : lastHit[S.state] !== undefined
          ? lastHit[S.state]! + 0.02
          : 0.23;
    return elapsed / S.duration < gate;
  }
  function ability(k: Key): Result {
    if (paused) return "no";
    // The finisher prompt takes F or E, whatever they would otherwise do.
    if ((k === "F" || k === "E") && boss.finisher()) return "ok";
    if (S.state === "Ultimate_Liberation") return "busy";
    if (cd[k]) return cd[k] <= BUFFER ? "busy" : "no";
    if (k === "Q") {
      // Echo: a one-handed command layered over the current move.
      command();
      phantom.visible = true;
      S.echoTime = 0.94;
      phantom.position.copy(pos).addScaledVector(right, 1.12);
      spectre.tint.value.set(theme.core);
      spectre.edge.value.set(VIOLET);
      sound("warn");
      a.copy(phantom.position);
      vfx.rune(a, 1.35, 1, VIOLET, -0.9);
      kit.vortex(a, 1.32, 4.3, 0.71, VIOLET);
      a.y = 1.3;
      vfx.rune(a, 1, 1.05, theme.edge, 1.6, b.copy(forward));
      vfx.emit(EMBER, 26, a, { radius: 0.7, color: VIOLET, alt: theme.edge });
      vfx.emit(INK, 10, a, { speed: [1, 3], color: VIOLET });
      vfx.flare(a, VIOLET, 30);
    } else if (k === "Shift") {
      if (S.state === "Skill_Forte" && elapsed / S.duration < 0.57) return "busy";
      const perfect =
        (warning() && S.attackTime > 2.78 && distance() < 7) || !!fox?.window();
      // Locked on she keeps her guard toward the construct and slips along the
      // input (a backstep without one); otherwise she turns and dashes.
      let kind: Pose = "Dodge_Forward";
      if (forced || (locked && S.life > 0)) {
        aim();
        // Her left, with +z forward and +y up.
        a.set(facing.z, 0, -facing.x);
        if (forced) {
          kind = forced;
          dash
            .copy(kind === "Dodge_Left" || kind === "Dodge_Right" ? a : facing)
            .multiplyScalar(
              kind === "Dodge_Back" || kind === "Dodge_Right" ? -1 : 1,
            );
          forced = null;
        } else if (move.lengthSq()) {
          dash.copy(move);
          const along = dash.dot(facing),
            across = dash.dot(a);
          kind =
            Math.abs(along) >= Math.abs(across)
              ? along >= 0
                ? "Dodge_Forward"
                : "Dodge_Back"
              : across > 0
                ? "Dodge_Left"
                : "Dodge_Right";
        } else {
          dash.copy(facing).negate();
          kind = "Dodge_Back";
        }
      } else {
        facing.copy(move.lengthSq() ? move : forward);
        heading = Math.atan2(facing.x, facing.z);
        dash.copy(facing);
      }
      begin(kind);
      kit.shock(pos, 2.3, 0.35, perfect ? VIOLET : theme.core);
      kit.wake(pos, dash, perfect ? VIOLET : theme.core);
      if (perfect) {
        slow = 0.66;
        slowAge = 0;
        counter = 1.6;
        riposte = false;
        S.charge = Math.min(100, S.charge + 35);
        invincible = 0.93;
        playSlot("sfx_perfect_dodge_slowmo", 1, 0.98);
        dilate(0.62);
        notice("Perfect dodge");
        nextAttack();
        // Time-dilation ripple, then a crystal hologram of the dodge pose itself.
        a.copy(pos).y = 1;
        vfx.sphere(a, 0.6, 7.5, 0.8, VIOLET, 0);
        kit.dome(pos, 7.5, 0.86, VIOLET);
        vfx.shock(a, 0.7);
        vfx.emit(EMBER, 22, a, { radius: 0.8, color: VIOLET, alt: "#9ad8ff" });
        vfx.after(0.05, () => imprint(1, 1.05, VIOLET));
        S.pulse = Math.max(S.pulse, 0.8);
      } else {
        invincible = 0.26;
        playSlot("sfx_dodge_whoosh", 1.06, 0.88);
        vfx.after(0.03, () => imprint(0, 0.3));
      }
      fx.kick(pos, perfect ? 0.8 : 0.5, dash);
    } else {
      if (committed()) return "busy";
      if (k === "F" && S.charge < 100) {
        notice("Charge Forte");
        return "no";
      }
      aim();
      if (k === "E") {
        // Iai dash: through the target when it is in reach, else a plain rush.
        const d = distance(),
          through = d < 9.5;
        begin("Skill_Resonance", through ? (d + 2.2) / 6 : 1.2);
        S.phasing = through;
        shades = 0;
        combo = 2;
        chain = 1.4;
      }
      if (k === "F") {
        S.charge = 0;
        party.manifest()
        begin("Skill_Forte", close("Skill_Forte", 1.4, 1.8));
        playSlot("sfx_rin_manifest_transform", 1, 1.0);
      }
      if (k === "R") {
        begin("Ultimate_Liberation");
        S.riser?.stop();
        S.riser = sound("rise");
        invincible = 3.1;
        S.pulse = 0.52;
        S.pullAcc = 0;
        // Mirror the cut-in so its wide shots orbit on the arena-centre side.
        director.play(LIBERATION, pos, target, gameView, {
          mirror: facing.x * pos.z - facing.z * pos.x > 0,
          lift: height,
        });
      }
    }
    cd[k] = cooldowns[k];
    return "ok";
  }
  // Input buffer: a press that lands while the current move is still committed
  // is held for BUFFER seconds and fires on the first frame it becomes legal.
  function attempt(a: Action, fromBuffer = false): Result {
    if(squad.active===2&&a!=='Q'){
      if((a==='F'||a==='E')&&boss.finisher())return 'ok'
      return kaedeRig.input(a,move,locked)
    }
    if(squad.active===1&&a!=='Q'){
      if((a==='F'||a==='E')&&boss.finisher())return 'ok'
      if(a==='attack'&&!fromBuffer&&warning()&&S.parry&&S.attackTime>=2.75&&distance()<7){parried();party.parry();return 'ok'}
      const perfect=a==='Shift'&&warning()&&S.attackTime>2.78&&distance()<7
      const result=party.input(a,counter>0,move,perfect,locked)
      if(result==='ok'){
        if(perfect){counter=1.6;slow=.66;slowAge=0;nextAttack();playSlot('sfx_perfect_dodge_slowmo',1,.98);dilate(.52);notice('Perfect dodge');kit.dome(pos,5,.64)}
        if(a==='attack')counter=0
        if(a==='R'){stop=.092;S.flashKind=0;S.pulse=.55}
      }
      return result
    }
    // The finisher prompt takes F or E before any moveset does.
    const own = boss.prompt > 0 ? null : form.input(a);
    if (own) return own;
    const result = a === "attack" ? melee(fromBuffer) : ability(a);
    if (result === "ok") form.did(a);
    return result;
  }
  function press(a: Action) {
    if (paused || busy() || boss.won) return;
    buffered = attempt(a) === "busy" ? a : null;
    bufferLeft = BUFFER;
  }
  function flush(real: number) {
    if (!buffered) return;
    // Hitstop does not eat into the window.
    if (stop <= 0) bufferLeft -= real;
    viaBuffer = buffered === "attack"; // rin C2
    const r = bufferLeft <= 0 ? "no" : attempt(buffered, true);
    viaBuffer = false;
    if (r !== "busy") buffered = null;
  }
  bind((k) => press(k));
  function nextAttack() {
    S.attackTime = 0;
    S.parry = !S.parry;
  }
  function defend(dt: number) {
    if (!test || broken || !S.life || party.ultimate|| S.state === "Ultimate_Liberation") {
      telegraph.visible = false;
      warnLight.intensity = 0;
      return;
    }
    S.attackTime += dt;
    telegraph.visible = !!warning();
    if (warning()) {
      const t = clamp((S.attackTime - 2.25) / 0.89, 0, 1);
      if (dt > 0 && S.attackTime - dt <= 2.25) {
        playSlot(S.parry ? "sfx_boss_telegraph_parry" : "sfx_boss_telegraph_dodge", 1, 0.92);
      }
      telegraph.position.copy(target);
      telegraph.position.y = 1.39;
      telegraph.quaternion.copy(camera.quaternion);
      phase.value = t;
      mode.value = S.parry ? 1 : 0;
      warnLight.position.copy(telegraph.position);
      warnLight.position.z += 1.1;
      warnLight.color.set(S.parry ? 0xffbb33 : 0xff0828).multiplyScalar(3);
      warnLight.intensity = 6 + 4 * sin(t * 25);
      if (S.attackTime >= 3.14) {
        fx.ring(target, 8.7, 0.47, S.parry ? "#ffbb33" : "#ff1421");
        if (!invincible && distance() < 7) {
          hp = Math.max(0, hp - 1320);
          aim();
          if (squad.active === 1) party.hurt(false);
          else if (squad.active === 2) kaedeRig.hurt();
          else begin("Hit_React");
          buffered = null;
          stop = Math.max(stop, STOP_LIGHT);
          screen(tmp.subVectors(pos, target).normalize(), push);
          jolt(0.62, push.x, push.y - 0.4);
          hurt("#ff2236");
          playSlot("sfx_player_hurt", 0.96, 1.0);
          impact.copy(pos);
          impact.y = 1;
          fx.burst(impact, 28, "#ff1218");
          if (!hp) {
            reset();
            notice("Recovered");
          }
        }
        nextAttack();
      }
    } else warnLight.intensity = 0;
  }
  // Damage to Rin from the fox's arena hazards (src/foxboss.ts): monoliths,
  // erupting pillars, the void, the cataclysm wave. Same reaction as a strike.
  function struck(amount: number, from: T.Vector3, heavy = false) {
    if (invincible > 0 || !test || busy() || boss.won) return false;
    hp = Math.max(0, hp - amount);
    // A moment's grace so overlapping hazards do not stack on one stumble.
    invincible = 0.4;
    tmp.subVectors(from, pos).setY(0);
    if (tmp.lengthSq() > 1e-4) {
      facing.copy(tmp.normalize());
      heading = Math.atan2(facing.x, facing.z);
    }
    if (squad.active === 1) party.hurt(heavy);
    else if (squad.active === 2) kaedeRig.hurt();
    else begin("Hit_React");
    buffered = null;
    stop = Math.max(stop, heavy ? STOP_HEAVY : STOP_LIGHT);
    screen(tmp.subVectors(pos, from).setY(0).normalize(), push);
    jolt(heavy ? 0.8 : 0.55, push.x, push.y - 0.4);
    hurt("#ff2236");
    playSlot("sfx_player_hurt", heavy ? 0.86 : 1.0, heavy ? 1.08 : 0.92);
    impact.copy(pos);
    impact.y = 1;
    fx.burst(impact, heavy ? 40 : 28, "#ff1218");
    if (!hp) {
      reset();
      notice("Recovered");
    }
    return true;
  }
  function parried() {
    nextAttack();
    S.charge = Math.min(100, S.charge + 46);
    counter = 1.24;
    riposte = true;
    invincible = 0.48;
    hit(5120, 68, "parry", true, 0, stopFor("Parry_Deflect"));
    S.flash = 2;
    S.flashKind = 0;
    S.pulse = 1;
    notice("Parry");
    playSlot("sfx_parry_clang", 1, 1.04);
    // Clash point between the blades: a four-point star, twin acoustic rings
    // and molten sparks thrown back past Rin.
    impact.lerp(tmp.copy(pos).setY(1.3), 0.35);
    kit.star(impact, 4.3, GOLD);
    kit.shock(impact, 5.3, 0.42, GOLD);
    kit.particles.emit(impact, 4.3, 0.69, 674, false, b.set(0, 1, 0), GOLD);
    vfx.cut(impact, across(0), 3.8, 0.17, 0.32, "#fff1c4");
    vfx.cut(impact, across(PI / 2), 2.7, 0.14, 0.32, "#fff1c4");
    vfx.cut(impact, across(PI / 4), 1.3, 0.07, 0.26, GOLD);
    vfx.cut(impact, across(-PI / 4), 1.3, 0.07, 0.26, GOLD);
    fx.ring(impact, 3, 0.4, "#ffb332", PI / 2);
    const at = impact.clone();
    vfx.after(0.07, () => fx.ring(at, 4.4, 0.5, "#ffd148", PI / 2));
    fx.ring(target, 5, 0.5, "#ffcf42");
    b.subVectors(pos, target).setY(0).normalize().setY(0.55);
    vfx.emit(SPARK, 80, impact, {
      dir: b,
      cone: 0.6,
      speed: [6, 19],
      life: [0.3, 0.8],
      gravity: 22,
      color: "#ffa028",
      alt: "#fff3c0",
    });
    vfx.flare(impact, GOLD, 70);
    vfx.shock(impact, 0.9, 0.4);
  }
  // Clip events fire while she is being moved, before this frame's pose
  // exists: the blade is still where the last frame drew it. Anything that is
  // spawned on the blade waits here until the pose has been made.
  const onBlade: (() => void)[] = [];
  // Rin's classic kit (?kit=classic and the dual-form kit's shared moves): src/rinclassic.ts.
  const { strike, shatterBurst, flurry, cleave, fire, channel, summon } = rinClassic({ S, form, warning, distance, fox, parried, hit, impact, target, vfx, across, a, pos, facing, kit, tmp, fx, stopFor, b, height, jolt, hero, c, onBlade, tipNow, chestAt, bladeDir, phantom, right, spectre });
  function step(dt: number) {
    const moving = move.lengthSq() > 0;
    // Movement breaks a combo's closing flourish once the strike is spent.
    if (
      S.duration &&
      moving &&
      ((flourish.has(S.state) && elapsed / S.duration >= TAIL) ||
        // rin A2: and the put-away flourishes from their first frame.
        S.state === "Katana_Flourish" ||
        S.state === "Sov_Flourish")
    ) {
      S.duration = 0;
      S.state = "Idle_Graceful";
    }
    const p = S.duration ? elapsed / S.duration : 0;
    const lastP = S.duration ? Math.max(0, (elapsed - dt) / S.duration) : 0;
    if (!S.duration) {
      // Free movement (see locomotion.ts): start, loop, stop and pivot clips,
      // each moving her by its own root curve or a damped ground speed.
      if (wasBusy) gait.reset(heading, moving ? carry : 0);
      wasBusy = false;
      const g = gait.update(
        dt,
        move,
        keys.has("ShiftLeft") ||
          keys.has("ShiftRight") ||
          demo?.kind === "sprint" ||
          !!fox?.chasing,
        runPhase(),
        walking && !keys.has("ShiftLeft") && !keys.has("ShiftRight"),
      );
      S.state = g.state;
      speed = g.speed;
      gaitP = g.p;
      heading = g.heading;
      pos.add(g.step);
      // The pivot turns her on its own curve.
      if (g.snap) hero.rotation.y = heading;
      for (const e of g.events)
        if (e.name === "skid")
          fx.kick(pos, 0.42, a.set(sin(heading), 0, cos(heading)));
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
      // She comes out of a dodge already running.
      carry = dodges.has(S.state) ? RUN : 0;
      const moved = (travel(S.state, p) - travel(S.state, lastP)) * moveScale;
      // Root motion from the clip. Melee steps stop at arm's length; the iai
      // dash is the one move allowed to pass through the target. A dodge
      // travels along its own line, whichever way she is facing.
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
          moved > 0 && !S.phasing && !staged.has(S.state)
            ? Math.max(0, Math.min(distance() - 1.14, moved))
            : moved,
        );
      if (S.state === "Skill_Resonance") {
        // Three silhouettes left along the dash line.
        const total = reach(S.state) * moveScale,
          done = (travel(S.state, p) / reach(S.state)) * 3;
        for (; shades < 3 && done >= shades + 0.4; shades++) {
          imprint(
            3,
            0.36 + shades * 0.08,
            theme.core,
            a.copy(from).addScaledVector(facing, ((shades + 0.4) / 3) * total),
          );
          kit.dome(a, 1.58, 0.32);
        }
        if (p > 0.36 && S.phasing) {
          S.phasing = false;
          // She has crossed to the far side: bring the camera round with her.
          if (tmp.subVectors(target, pos).dot(facing) < 0) follow = 0.7;
        }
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
        // She stays sheathed under the victory card.
        // rin A2: after a chain's last cut, the put-away flourish if nothing waits.
        const putAway =
          S.state === "Victory_Sheathe" ? null : form.after(S.state, !!buffered);
        if (S.state === "Victory_Sheathe") elapsed = S.duration;
        else if (putAway) {
          S.state = putAway;
          S.duration = clipInfo[putAway].duration;
          elapsed = cursor = 0;
          moveScale = 1;
          S.phasing = false;
          from.copy(pos);
          serial++;
        } else {
          S.duration = 0;
          S.state = "Idle_Graceful";
          S.phasing = false;
        }
      }
    }
    hero.rotation.y +=
      turn(hero.rotation.y, heading) * (1 - exp(-(S.duration ? 46 : 18) * dt));
    if (!fox?.chasing && pos.length() > 12.25) pos.setLength(12.25);
    if (!S.phasing && distance() < 0.96)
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
    if (paused) return;
    if (e.code === "Tab") locked = !locked;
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
    if(e.code==='Space'&&squad.active===2&&!paused&&!busy()&&!boss.won){e.preventDefault();kaedeRig.input('Space',move,locked)}
    if(e.code==='Space'&&squad.active===1&&!paused&&!busy()&&!boss.won){e.preventDefault();party.input('Space',false,move,false,locked)}
    if (e.code === "Space" && squad.active === 0 && form.on) {
      e.preventDefault();
      form.input("Space");
    }
    if (e.code === "Digit3") {
      if (!e.shiftKey) swap(2);
      else if (devTools) cutscene("clash"); // studio-1 (Shift: the 3 key is Kaede's)
    }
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
    blocked: () => paused || busy() || boss.won,
    look(dx, dy) {
      if (locked || paused || cut.locked) return;
      yaw -= dx * 0.005;
      pitch = clamp(pitch + dy * 0.004, -0.04, 0.96);
    },
    notice,
  });
  canvas.onpointerdown = (e) => {
    if (paused) return;
    if (look.claim(e)) return; // free-look
    if (e.button === 1) {
      e.preventDefault();
      locked = !locked;
      return;
    }
    dragging = true;
    if (!look.active) canvas.setPointerCapture(e.pointerId); // free-look
    if (e.button === 2) press("Shift");
    if (e.button === 0) {
      held = true;
      hold = 0;
      delayed = (squad.active===1?party.ready():squad.active===2?false:S.charge===100) && !warning();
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
    if ((!dragging && !e.altKey) || locked || paused || cut.locked) return;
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
    if (locked || follow > 0) {
      // In portrait the camera sits more behind her, a little higher: the
      // construct stands above Rin in the frame instead of beside her.
      const angle =
        Math.atan2(pos.x - target.x, pos.z - target.z) +
        (tall() ? 0.16 : 0.34) +
        (tall() ? 0.3 : 0.53) * (1 - smooth(distance(), 1.2, 4.8));
      yaw += turn(yaw, angle);
      if (locked) pitch = tall() ? 0.33 : (pilot?.pitch ?? 0.25);
    }
    // The chase runs toward -z: keep the camera behind her.
    if (fox?.chasing && !locked) yaw += turn(yaw, 0) * (1 - exp(-dt * 3));
    const az = azimuth.to(yaw, locked ? 15 : follow > 0 ? 9 : 39, dt),
      el = elevation.to(pitch, locked ? 12 : 39, dt);
    forward.set(-sin(az), 0, -cos(az));
    right.set(cos(az), 0, -sin(az));
    const d = distance(),
      lockW = frame.to(locked ? 1 : 0, 7, dt);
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
    const dash =
      S.state === "Skill_Resonance"
        ? smooth(p, 0.12, 0.2) * (1 - smooth(p, 0.34, 0.62))
        : S.state === "Dodge_Counter"
          ? 0.75 * smooth(p, 0.06, 0.14) * (1 - smooth(p, 0.3, 0.6))
          : 0;
    const fp = punch.to(dash, 30, dt);
    arm = boom.to(
      (4.25 + speed * 0.095 + (locked ? 0.65 : 0) + spread) *
        (tall() ? 1 : (pilot?.boom ?? 1)) +
        pb -
        fp * 0.45,
      13,
      dt,
    );
    focus
      .set(
        followX.to(pos.x + (target.x - pos.x) * bias, 37, dt),
        1.32 + pb * 0.08 + squad.alt*.61 + (fox?.lift ?? 0),
        followZ.to(pos.z + (target.z - pos.z) * bias, 37, dt),
      )
      .addScaledVector(right, shoulder.to(locked ? 0.55 : 1.01, 14, dt));
    eye.copy(focus).addScaledVector(forward, -arm * cos(el));
    eye.y += arm * sin(el) + pb * 0.45;
    eye.y = Math.max(eye.y, FLOOR);
    gameView.fov = 52 + fp * 9 + pb * 2.5 + 4 * party.dash; // cam-dash: lens kick on Xiao's dashes (VFX item 25)
    if (inspecting) {
      // Anim Inspector: a close camera on Rin herself. Drag to orbit, wheel
      // to move in (down to a portrait of her face); left alone it circles her.
      if (!dragging && !locked && !move.lengthSq() && orbitAt > 1.2)
        yaw += dt * 0.16;
      const near = orbit.to(orbitAt, 12, dt);
      focus.set(
        followX.to(pos.x, 37, dt),
        0.98 + 0.5 * height() + 0.56 * (1 - smooth(near, 0.9, 2.4)),
        followZ.to(pos.z, 37, dt),
      );
      eye.copy(focus).addScaledVector(forward, -near * cos(el));
      eye.y = Math.max(focus.y + near * sin(el), FLOOR);
      gameView.fov = 40;
    }
    if (studioStill && !cut.active) pos.set(studioAnchor.x, pos.y, studioAnchor.z); // studio-4
    if (studioDummy && S.life < 50000) S.life = 100000; // studio-5
    if (studioBoss && !cut.active) {
      // studio-6
      if (S.attackTime < 1.9) S.attackTime = 0;
      S.life = Math.max(S.life, 50000);
      invincible = Math.max(invincible, 0.5);
      pos.set(studioSpot.x, pos.y, studioSpot.z);
    }
    if (studioView && !cut.active) studioView(dt, eye, focus, gameView); // studio-2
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
    const raw = (now - last) * 0.001 * rate * slowmo;
    // The frame-rate readout is in real frames, whatever the playback rate.
    const wall = (now - last) * 0.001;
    last = now;
    cutin?.frame(paused, rate * slowmo); // rin E
    look.frame(); // free-look
    if (paused) return;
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
  // calls it in play; the capture script calls it in showcase mode.
  let heroDt = 0;
  function tick(raw: number) {
    const real = clamp(raw, 0, 1 / 24);
    pilot?.update(real);
    stop = Math.max(0, stop - real);
    // Delay the second cut on the presentation clock, including impact hold.
    if (S.shatterIn > 0 && (S.shatterIn -= real) <= 0 && !boss.capturing())
      shatterBurst();
    slow = Math.max(0, slow - real);
    S.pulse *= exp(-real * 5);
    trauma = Math.max(0, trauma - real * 1.5);
    S.aoe *= exp(-real * 1.6);
    kickX.step(real);
    kickY.step(real);
    fovKick.step(real);
    if (stop > 0) recovery = 0;
    else recovery = Math.min(1, recovery + real / 0.045);
    slowAge += real;
    const base =
      stop > 0
        ? 0
        : real *
          (0.35 + 0.65 * smooth(recovery, 0, 1)) *
          (1 - 0.71 * smooth(slowAge, 0, 0.043) * smooth(slow, 0, 0.165));
    // Two clocks: Rin's own, and the world's (construct, summons, arena), which
    // a cutscene can slow to a crawl while her choreography plays at full speed.
    const dt = base * cut.hero,
      wdt = base * cut.world * (party.timeFreeze ? 0.04 : 1);
    heroDt = dt;
    for (const k in cd) cd[k as Key] = Math.max(0, cd[k as Key] - dt);
    invincible = Math.max(0, invincible - dt);
    chain = Math.max(0, chain - dt);
    counter = Math.max(0, counter - dt);
    flinch *= exp(-wdt * 9);
    if (broken > 0) {
      broken -= wdt;
      if (broken <= 0) {
        broken = 0;
        vib = 100;
      }
    }
    if (respawn > 0) {
      respawn -= wdt;
      if (respawn <= 0) {
        S.life = 100000;
        vib = 100;
        broken = 0;
      }
    }
    // Defeated, it stays on screen only while the victory sequence dissolves it.
    enemy.visible = S.life > 0 || (boss.current() === "victory" && !boss.won);
    if (studioSolo) enemy.visible = false; // studio-2
    enemy.rotation.y = Math.atan2(pos.x - target.x, pos.z - target.z);
    move
      .copy(forward)
      .multiplyScalar(+keys.has("KeyW") - +keys.has("KeyS"))
      .addScaledVector(right, +keys.has("KeyD") - +keys.has("KeyA"))
      .normalize();
    if (pilot?.drive) move.copy(pilot.drive);
    // The fox's chase intermission runs her up the bridge (src/foxchase.ts).
    if (fox?.drive) move.copy(fox.drive);
    if (demo) script(dt);
    if (busy() || boss.won) move.set(0, 0, 0);
    // Nothing reaches Rin while a sequence has the controls.
    if (busy()) invincible = Math.max(invincible, 0.25);
    if (held) {
      hold += real;
      if (hold >= 0.32 && (squad.active===1?party.ready():squad.active!==2&&(form.on||S.charge>=100))) {
        press("F");
        held = false;
      }
    }
    // Inspector: play the whole chain, each hit as soon as the last allows.
    if (autoChain && melee() === "ok") autoChain--;
    if (!boss.hold) elapsed += dt;
    // Phase two quickens the construct's attack pattern.
    // The fox's colossal set-piece holds the clock; her lockdown speeds it up.
    defend(
      busy() || boss.won || fox?.holding
        ? 0
        : wdt * boss.tempo * (fox?.tempo ?? 1) * form.tempo,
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
      heading = hero.rotation.y;
      wasBusy = true;
      if (!fox?.chasing && pos.length() > 12.25) pos.setLength(12.25);
      if (distance() < 1) pos.sub(target).setLength(1).add(target);
    } else if (squad.active === 2 && !busy()) {
      kaedeRig.tick(dt, move, sprinting, walking && !sprinting);
      speed = 0;
      S.state = "Idle_Graceful";
      S.duration = 0;
      heading = hero.rotation.y;
      wasBusy = true;
      if (!fox?.chasing && pos.length() > 12.25) pos.setLength(12.25);
      if (distance() < 1) pos.sub(target).setLength(1).add(target);
    } else {
      if (squad.active === 2) kaedeRig.halt();
      step(dt);
    }
    form.tick(dt, real);
    flush(real);
    // May start a sequence (and with it one of Rin's clips) this very frame.
    boss.update(real, base === 0);
    const p = S.duration ? elapsed / S.duration : 0;
    summon(wdt);
    // Locked on, her head and shoulders favour the construct.
    layers.look.copy(target).setY(1.62);
    layers.lookWeight =
      locked && S.life > 0 && !busy() && !boss.won && !staged.has(S.state) ? 1 : 0;
    const sample=form.dress(party.sample(S.state,S.duration?p:gaitP,serial))
    animate(
      dt,
      sample.pose,
      sample.serial,
      sample.p,
      speed,
      flinch,
      // A performed construct takes its pose from the control rig alone.
      !!broken && !boss.performing,
      wdt,
    );
    // The fox boss (when selected) performs the same fight clock as the construct.
    fox?.update({
      dt: wdt,
      attackTime: S.attackTime,
      warning: !!warning(),
      parry: S.parry,
      broken: broken > 0,
      life: S.life / 100000,
      flinch,
      phase: boss.phase,
      hero: pos,
      capturing: busy(),
      invincible: invincible > 0,
      airborne: dodges.has(S.state) && S.duration > 0,
      body: hero,
    });
    const giant=fox?.stage==="colossal"
    expression.advance(real,giant?fox!.colossal.position:target,giant?18:1.59,
      S.life>0&&!boss.won&&!busy(),!!(squad.active===1?squad.move:squad.active===2?kaedeRig.acting:S.duration>0))
    party.visual(dt, real);
    kaedeRig.visual(dt, squad.active === 2, party.members[2].cd);
    const activeTip=squad.active===1?jadeRig.tip:squad.active===2?kaedeRig.tip:tip
    activeTip.getWorldPosition(tipNow);
    if (dt > 0) bladeDir.subVectors(tipNow, tipPrev).normalize();
    tipPrev.copy(tipNow);
    chest.getWorldPosition(chestAt);
    for (const spawn of onBlade) spawn();
    onBlade.length = 0;
    // Forte charged: shard wings hover at her back until the gauge is spent.
    vfx.wings(
      squad.active===0&&S.charge >= 100 ? (S.duration ? 0.6 : 1) : 0,
      chestAt,
      hero.quaternion,
    );
    channel(dt, p);
    view(real, p, dt);
    party.lens()
    form.view(real);
    skins?.update(real);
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
    ;(squad.active===1?jadeRig.head:squad.active===2?kaedeRig.head:headBone).getWorldPosition(a);
    keyLight(cut.light, real, camera, a, cut.tint || theme.core);
    environment(
      wdt,
      cut.domain,
      cut.active ? camera.position.distanceTo(chestAt) : eye.distanceTo(focus),
      Math.max(boss.eclipse, fox?.eclipse ?? 0),
      foxStage==="chase",fox?.chase.cool ?? 0,foxStage==="colossal"||foxStage==="lockdown",
    );
    fx.update(
      dt,
      camera,
      squad.active === 0 &&
        !trailOff && // cleanup-r1: trail query
        !!swings[S.state]?.some(([t0, t1]) => p >= t0 && p <= t1),
    );
    vfx.update(dt);
    kit.update(dt,squad.active===1?jadeRig.hilt:squad.active===2?kaedeRig.hilt:hilt,tipNow);
    vfx.distortion(camera, waves);
    draw(
      real,
      camera,
      enemy,
      locked,
      S.life,
      vib,
      hp,
      squad.active===1?Math.min(squad.heart,squad.cadence):squad.active===2?kaedeRig.s.gauge:S.charge,
      cd,
      boss.prompt > 0
        ? "F · FINISHER"
        : broken
          ? "BREAK"
          : warning()
            ? S.parry
              ? "PARRY"
              : "DODGE"
            : "",
      squad.active===1?{energy:squad.energy,ready:party.ready(),context:squad.flight||party.ascendant}:undefined,
      squad.active===2?kaedeRig.s.gauge:undefined,
    );
    party.members[squad.active].hp=hp
    showRoster()
    if (query.has("teamQA")) {
      canvas.dataset.team = JSON.stringify({
        ...squad,
        life: S.life,
        cd,
        roster: party.members,
        ascendant: party.ascendant,
        smearing: party.smearing,
        rate: slowmo,
      });
    }
    render(S.pulse, cut.domain, S.flash, S.flashKind, cut.exposure);
    if (S.flash > 0) S.flash--;
  }
  // Touch every clip once so the mixer has bound all tracks before play starts.
  (Object.keys(swings) as Pose[]).forEach((name, i) => {
    if (name !== ("Skill_Echo" as Pose))
      animate(0.2, name, -2 - i, 0.5, 0, 0, false);
  });
  command();
  for (let i = 0; i < 24; i++)
    animate(0.02, "Idle_Graceful", -1, 0, 0, 0, false);
  telegraph.visible = true;
  party.warm(true)
  kaedeRig.warm(true) // cleanup-r2: Kaede's shaders compile under the loading screen too
  form.warm(true);
  skins?.warm(true);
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
  kaedeRig.warm(false) // cleanup-r2
  form.warm(false);
  skins?.warm(false);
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
  if (showcase) {
    // Mid-fight, a couple of seconds in, camera settled: then hand over.
    pilot = autopilot(rig);
    for (let i = 0; i < PREROLL * showcase.fps; i++) tick(1 / showcase.fps);
    install(tick, pilot);
    canvas.dataset.ready = "true";
    return;
  }
  if (new URLSearchParams(location.search).has("qa")) {
    // Rig QA (tools/rig-qa.mjs): the audit steps the game itself, at any frame
    // rate, and reads the rig after every frame. Nothing here changes play.
    (window as unknown as { __qa: unknown }).__qa = {
      scene,
      hero,
      camera,render,device,expression,skins,jadeRig,fox,
      tick,
      preview,
      blend,
      clips: clipInfo,
      frame: () => ({
        state: S.state,
        p: S.duration ? elapsed / S.duration : gaitP,
        serial,
        dt: heroDt,
        stop,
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
      kaede: kaedeRig, // milestone 08: work/kaede08/tests/kaede.mjs
      swap,
      audio: combatAudio,
      audioSlots: ALL_COMBAT_AUDIO_SLOTS,
      fox,
      form,
      setRate: (r: number) => {
        slowmo = r;
      },
      getRate: () => slowmo,
    };
  }
  // rin E: the overlay layer (none in the showcase or the rig QA, both above).
  cutin = cutinLayer(canvas, query);
  if (query.has("formQA"))
    (window as unknown as { __cutin: unknown }).__cutin = cutin;
  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded only on /studio.
  if (/^\/studio(\/|$)/.test(location.pathname))
    void import("./studio/studio")
      .then((m) =>
        m.mount({
          scene,
          canvas,
          pos,
          hero,
          head: () => (squad.active === 1 ? jadeRig.head : squad.active === 2 ? kaedeRig.head : headBone),
          arena: toriiStage,
          active: () => squad.active,
          form: () => form.s.form,
          pick(index: number, sovereign: boolean) {
            if (squad.active !== index) {
              squad.swap = 0;
              swap(index);
            }
            locked = false;
            if (index === 0) {
              // Hold the form for as long as the studio shows it.
              form.s.form = sovereign ? 1 : 0;
              form.s.left = sovereign ? 1e6 : 0;
            }
          },
          preview,
          view(frame) {
            studioView = frame;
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
              : { name: S.state, t: S.duration ? elapsed : undefined, dur: S.duration || undefined };
          },
          clips: () =>
            squad.active === 1
              ? Object.entries(party.meta).map(([name, m]) => ({ name, dur: m.duration }))
              : (Object.keys(clipInfo) as Pose[]).map((name) => ({ name, dur: clipInfo[name].duration })),
          playClip(name: string) {
            if (squad.active === 1) party.previewClip(name as Parameters<typeof party.previewClip>[0]);
            else begin(name as Pose);
            studioAnchor.copy(pos);
          },
          seek(t: number) {
            if (squad.active === 0) elapsed = t;
            else if (party.action) party.action.t = t;
          },
          inPlace(on: boolean) {
            studioStill = on;
            studioAnchor.copy(pos);
          },
          // studio-5: the player's own inputs, ready to use.
          press(a: string) {
            if (a in cd) cd[a as Key] = 0;
            if (a === "F" && squad.active === 0) S.charge = 100;
            press(a as Action);
          },
          // studio-6: bosses.
          boss(kind: "tacet" | "fox" | null) {
            studioBoss = !!kind;
            studioDummy = false;
            if (kind) {
              if (fox && fox.selected !== kind) fox.select(kind);
              studioSolo = false;
              if (!test) toggleTest();
              S.attackTime = 0;
              S.life = 100000;
              broken = 0;
              // Twelve metres in front of it: out of the shot, out of reach.
              const d = tmp.subVectors(pos, target).setY(0);
              if (d.lengthSq() < 0.01) d.set(0, 0, 1);
              studioSpot.copy(target).addScaledVector(d.normalize(), 12);
            } else if (test) toggleTest();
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
            studioDummy = on;
            studioSolo = !on;
            if (on) {
              const r = hero.rotation.y;
              target.set(pos.x + Math.sin(r) * 2.6, 0, pos.z + Math.cos(r) * 2.6);
              S.life = 100000;
            }
          },
          solo(on: boolean) {
            studioSolo = on;
          },
          notice,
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
