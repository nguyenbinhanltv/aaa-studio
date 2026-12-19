import { fightInput } from "./studio/arenas/legacy-game-arena/fight/input";
import { goldenGait,combo,eclipseCombo,takes,takeFor,mode as rinMode } from "./rin04/motion";
import { KIT, RECALL, ECLIPSE, DIAL } from "./rin04/kit";
import "./style.css";
import {expressionClock} from "./portrait"
import * as T from "three";
import { impactKit } from "./impact";
import { hud } from "./studio/arenas/legacy-game-arena/hud/hud";
import {team} from './team'
import {stringblade} from './stringblade'
import { type FightState, type Action, type Key, BUFFER, ARENA, FLOOR } from "./fightstate";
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
import { $, colors, notice } from "./core/dom";
import {
  dilate,
  playSlot,
  sound,
  unlock,
} from "./sound";

const V = T.Vector3,
  { sin, cos, exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
import { cameraRig, fightView } from "./core/camera-rig";
import { warmUp } from "./core/warm";
import { In, Mv } from "./studio/arenas/legacy-game-arena/fight/flags";
import { studioHost } from "./studio/arenas/legacy-game-arena/fight/studio-host";
import { frequencyRing } from "./parry";
import { disturb } from "./grove";
import { cutsceneDirector, heroLights } from "./cutscene";
import { bossHost, previews } from "./studio/arenas/legacy-game-arena/fight/fight";
import { letterbox } from "./studio/arenas/legacy-game-arena/hud/hud";
import { foxBoss, type BossKind } from "./foxboss";
import { warmAudio } from "./sound";
import { audioUi } from "./core/audio-ui";
import { studioControl } from "./studio/arenas/legacy-game-arena/fight/studio-ctl";
import { exposeQa, exposeTeamQa } from "./studio/arenas/legacy-game-arena/qa";
const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));
async function start() {
  // Studio v2 G6: every page is the Studio (/, and /studio as its alias) except the test hook ?qa, the bare fight
  // with its free keys. ?story=0 is accepted and ignored. Rin is on stage unless the page opened on one of
  // Qingxiao's own items (?item=qing, her weapons); choosing a Rin item then opens the page again with her
  // (plan D1; the list matches XIAO_ONLY in src/studio/studio.ts).
  const query = new URLSearchParams(location.search);
  const studioPage = !query.has("qa");
  const withRin = !["qing", "w:jian", "w:heaven"].includes(query.get("item") ?? "");
  // The top bar's #mute, the Audio Mix and "Giảm chớp", before any model loads.
  const audio = audioUi();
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
  // The Torii arena's own objects.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  const fx = effects(scene, hilt, tip);
  const vfx = havoc(scene);
  // Second boss for the debug panel's selector: Suhsin, the vermilion fox
  // (src/foxboss.ts). Without her assets the selector simply does nothing.
  const fox = await foxBoss(scene, enemy, vfx).catch((e) => {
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
    target = enemy.position;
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
  // The camera's springs, shake, angles and jolt() (src/core/camera-rig.ts); view() below drives them.
  const rig = cameraRig(),
    { kickX, kickY, fovKick, jolt } = rig;
  scene.add(telegraph);
  const warnLight = new T.PointLight(0xff1421, 0, 5);
  scene.add(warnLight);
  // (broken, flinch, vib, respawn, hp: moved to S, src/fightstate.ts)
  // (the key and motion variables: fields of In and Mv, fight/flags.ts)
  // Rin 004: a Rin04 move turns her to the target on an eased warp that ends halfway to the first hit
  // (Unreal Motion Warping: window from the start to the strike, rotation time multiplier 0.5), not by the
  // exponential chase, which swung her 96 deg in the first tick of an attack on a target behind her.
  function warpTime() {
    if (!KIT[takeFor(S.state)]) return 0;
    const hit = clipInfo[S.state].events.find((e) => e.name === "hit");
    return hit ? Math.min(10 / 60, Math.max(3 / 60, 0.5 * hit.t * S.duration)) : 0;
  }
  const gait=goldenGait(),
    // Ground direction of the current dodge (not always where she faces).
    dash = new V(0, 0, 1);
  // A sequence is dealing its own damage (the only kind that lands during one).
  // (scripted, riposte: moved to S, src/fightstate.ts)
  const focus = new V(),
    eye = new V();
  // The live third-person rig: what cutscenes start from and blend back to.
  const gameView = { eye, look: focus, fov: 52 };
  // No fight event opens a cutscene (Studio v2 G3): the four sequences are Studio items, and a
  // defeated construct simply respawns. The old switch that turned the cutscenes off is ignored (docs/testing.md).
  // The Studio's hold on the fight (plan D3) and the four hooks the fight's frame calls: fight/studio-ctl.ts.
  const { studioCtl, studioBefore, studioTick, studioHold, studioHide } = studioControl({ S, cut, pos, enemy, eye, focus, gameView });
  // The four boss sequences (Studio items s:intro, s:phase2, s:clash, s:victory) and what they leave behind.
  // (fight/fight.ts) The host the boss's four sequences play the fight through.
  const boss = bossHost({ S, camera, director, gameView, hero, pos, target, facing, tipNow, bladeDir, chestAt, puppet, slump, phantom, vfx, fx, telegraph, warnLight, jolt, stopFor, reset, aim, begin, hit: (...a) => hit(...a) });
  const party=team(scene,camera,hero,target,kit,vfx,jadeRig,
    (power,shred,heavy,freeze)=>{
      const life = S.life
      hit(power,shred,'',heavy,0,freeze)
      return S.life < life
    },
    (kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    seconds=>S.invincible=Math.max(S.invincible,seconds),!withRin)
  const squad=party.s
  // The HUD (hud/hud.ts): the ability row, the gauges and the party's cards; a skill button presses its key.
  const { draw, roster: showRoster } = hud(party, [withRin ? jadeRig.portrait(device, 0) : null, jadeRig.portrait(device, 1)], swap, (k) => press(k));
  function swap(index: number) {
    if (busy() || boss.won || cut.active || squad.active === index)
      return;
    const outgoing = party.members[squad.active];
    if (!party.handoff(index, S.state, S.duration ? S.elapsed / S.duration : 0)) return;
    // Rin04: Thực comes from hits (Rạng Đông gives 20 when it lands), not from the swap itself.
    outgoing.hp = S.hp;
    S.cd = party.members[index].cd;
    S.hp = party.members[index].hp;
    aim();
    hero.rotation.y = S.heading;
    Mv.spin = 0;
    S.locked = true;
    S.duration = S.combo = S.chain = S.counter = S.stop = 0;
    In.held = In.delayed = false;
    S.buffered = null;
    S.state = "Idle_Graceful";
    pos.y = 0;
    Mv.wasBusy = true;
    Mv.serial++;
    if (squad.intro) {
      S.slow = 0.35;
      S.slowAge = 0;
      dilate(0.35);
    }
    // Rin enters on Rạng Đông (the kit's swap-in).
    if (!index) begin("Swap_In", close("Swap_In", 1.55, 2.6));
  }
  $('toQing').onclick=()=>fill("qing")
  $('fillForte').onclick=()=>fill("forte")
  $('fly').onclick=()=>fill("fly")
  $('fillIntro').onclick=()=>fill("intro")
  $('fillEnergy').onclick=()=>fill("energy")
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
    rig.rest();
    S.aoe = In.bufferLeft = 0;
    S.buffered = null;
    pos.set(0, 0, 3.4);
    target.set(0, 0, -1.6);
    hero.rotation.y = S.heading = PI;
    Mv.spin = 0;
    enemy.rotation.y = 0;
    S.life = 100000;
    S.vib = 100;
    S.hp = 12000;
    S.charge =
      S.broken =
      S.respawn =
      S.flinch =
      S.attackTime =
      S.invincible =
      S.echoTime =
      S.counter =
      In.hold =
      S.slow =
      S.stop =
      S.pulse =
        0;
    S.parry = In.held = false;
    S.state = "Idle_Graceful";
    S.duration = S.combo = S.chain = 0;
    S.marks = S.eclipse = S.ults = 0;
    S.recall = null;
    S.dial = null;
    rinMode.eclipse = false;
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
  // True while a boss cutscene holds the controls.
  const busy = () => boss.capturing();
  // cutscene(name) and preview(kind) (fight/fight.ts): a sequence, or a move or stance by name.
  const { cutscene, preview } = previews({ S, withRin, boss, party, busy, aim, begin, close, ability: (k) => ability(k) });
  // Boss selector (Boss: Tacet Construct / Fox Incarnate); ?boss=fox starts on her.
  for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))
    el.onclick = () => {
      if (!fox) return;
      fox.select(el.dataset.boss as BossKind);
      reset();
    };
  if (fox && query.get("boss") === "fox") fox.select("fox");
  $("test").onclick = toggleTest;
  $("reset").onclick = () => {
    reset();
    notice("Reset");
  };
  $("theme").onclick = () => {
    cycle();
    colors();
  };
  colors();
  // At most 3 strong flashes a second (audio.allowFlash): a strong stage flash counts once, as it starts.
  let stageFlashOn = false;
  const stageScreen = { dim: 1, flash: [0, 0, 0] as [number, number, number], invert: 0, blur: 0, at: [0.5, 0.5] as [number, number] };
  const blurAtScreen = new V();
  $("panel").addEventListener("click", (e) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("button") && targetEl.closest("button")?.id !== "audioMuteBtn") {
      playSlot("sfx_ui_click_confirm", 1, 0.7);
    }
  });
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
    S.elapsed = Mv.cursor = 0;
    // Keep her where she is facing now; the new clip's own yaw starts from here.
    Mv.spin = twist(name, 0);
    S.landed = false;
    S.recall = null;
    Mv.moveScale = scale;
    Mv.serial++;
  }
  // Step-in distance for a melee move: close the gap, never overshoot the target.
  function close(name: Pose, stop: number, most: number) {
    const authored = reach(name),
      gap = distance() - stop;
    return !authored || gap > authored * most ? 1 : Math.max(0.08, gap / authored);
  }
  const camRight = new V(),
    camUp = new V();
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
  // hit, parried, defend: src/combat.ts.
  const { hit, parried, defend } = combat({ S, boss, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, telegraph, warnLight, warning, camera, phase, mode, distance, aim, squad, begin, hurt, reset, nextAttack, stopFor, b, vfx, across });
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
    if (busy() || boss.won) return;
    S.buffered = attempt(a) === "busy" ? a : null;
    In.bufferLeft = BUFFER;
  }
  function flush(real: number) {
    if (!S.buffered) return;
    // Hitstop does not eat into the window.
    if (S.stop <= 0) In.bufferLeft -= real;
    const r = In.bufferLeft <= 0 ? "no" : attempt(S.buffered, true);
    if (r !== "busy") S.buffered = null;
  }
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
    if (warning() && S.parry && S.attackTime >= 2.75 && distance() < 7)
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
    if (!busy() && !boss.won && !S.duration) begin("Jump");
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
  const { ability, melee, attempt } = skills({ S, warning, distance, aim, begin, close, fx, pos, facing, phantom, right, spectre, a, vfx, kit, b, forward, dash, move, nextAttack, imprint, party, squad, parried });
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
      if(Mv.wasBusy)gait.reset(S.heading);
      Mv.wasBusy = false;
      const g = gait.update(
        dt,
        move,
        In.keys.has("ShiftLeft") || In.keys.has("ShiftRight"),
        In.walking && !In.keys.has("ShiftLeft") && !In.keys.has("ShiftRight"),
      );
      S.state = g.state;
      Mv.speed = g.speed;
      Mv.gaitP = g.p;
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
        if (foot !== Mv.stride) {
          Mv.stride = foot;
          sound("step", Mv.speed > 6 ? 1.15 : 1, 0.38);
          if (Mv.speed > 6) fx.kick(pos, 0.06, move);
        }
      }
    } else {
      Mv.speed = 0;
      Mv.wasBusy = true;
        const moved = (travel(S.state, p) - travel(S.state, lastP)) * Mv.moveScale;
      // Move on the native curve. A dodge follows the input direction.
      if (dodges.has(S.state))
        pos.addScaledVector(
          dash,
          Math.hypot(
            moved,
            (drift(S.state, p) - drift(S.state, lastP)) * Mv.moveScale,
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
        token = Mv.serial;
      while (
        token === Mv.serial &&
        Mv.cursor < events.length &&
        events[Mv.cursor].t <= p
      )
        fire(events[Mv.cursor++]);
      if (p >= 1 && token === Mv.serial) {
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
      let base = hero.rotation.y - Mv.spin;
      if (!S.duration && Mv.spin) {
        base += Mv.spin;
        S.heading += Mv.spin;
        Mv.spin = 0;
      }
      const warp = S.duration ? warpTime() : 0;
      if (warp) {
        if (Mv.warpSerial !== Mv.serial) {
          Mv.warpSerial = Mv.serial;
          Mv.warpFrom = base;
        }
        const x = Math.min(1, S.elapsed / warp);
        base = Mv.warpFrom + turn(Mv.warpFrom, S.heading) * x * x * (3 - 2 * x);
      } else base += turn(base, S.heading) * (1 - exp(-(S.duration ? 46 : 18) * dt));
      Mv.spin = S.duration ? twist(S.state, Math.min(1, S.elapsed / S.duration)) : 0;
      hero.rotation.y = base + Mv.spin;
    }
    if (pos.length() > 12.25) pos.setLength(12.25);
    if (distance() < 0.96)
      pos.copy(
        tmp
          .subVectors(pos, target)
          .normalize()
          .multiplyScalar(0.96)
          .add(target),
      );
  }
  window.addEventListener("pointerdown", unlock, true);
  // The fight's keys and mouse (fight/input.ts): nothing listens until attach(), which the Phòng tập calls as it takes
  // the controls (and detach() as it gives them back); the ?qa test page keeps every key free from the start.
  const input = fightInput({ canvas, S, rig, cut, boss, party, move, busy, warning, press, toggleTest, reset, swap, jump });
  if (!studioPage) input.attach();
  // The camera's frame (src/core/camera-rig.ts) and the HUD's part of it: letterbox, cinematic HUD (hud/hud.ts).
  const view = fightView(rig, { camera, enemy, S, Mv, pos, target, forward, right, chestAt, focus, eye, gameView, party, boss, director, distance, studioHold, chrome: letterbox({ canvas, camera, cut, boss, S, busy }) });

  // ?rate=0.2 plays the whole game in slow motion, for inspecting animation.
  const rate = Number(new URLSearchParams(location.search).get("rate")) || 1;
  let last = performance.now(),
    frames = 0,
    acc = 0,
    samples = 0;
  view(0, 0, 0);
  function loop(now: number) {
    requestAnimationFrame(loop);
    let raw = (now - last) * 0.001 * rate * Mv.slowmo;
    // The frame-rate readout is in real frames, whatever the playback rate.
    const wall = (now - last) * 0.001;
    last = now;
    studioCtl.dt = Math.min(wall, 1/24);
    raw = studioBefore(raw); // studio-9
    input.frame(); // free-look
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
  function tick(raw: number) {
    const real = clamp(raw, 0, 1 / 24);
    studioTick(real); // studio-9
    S.stop = Math.max(0, S.stop - real);
    S.slow = Math.max(0, S.slow - real);
    S.pulse *= exp(-real * 5);
    rig.trauma = Math.max(0, rig.trauma - real * 1.5);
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
    Mv.heroDt = dt;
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
      .multiplyScalar(+In.keys.has("KeyW") - +In.keys.has("KeyS"))
      .addScaledVector(right, +In.keys.has("KeyD") - +In.keys.has("KeyA"))
      .normalize();
    if (busy() || boss.won) move.set(0, 0, 0);
    // Nothing reaches Rin while a sequence has the controls.
    if (busy()) S.invincible = Math.max(S.invincible, 0.25);
    if (In.held) {
      In.hold += real;
      // Rin04: holding the button is F too: Khai Thực when Thực is full, else Hồi Thực on the clusters.
      if (In.hold >= 0.32 && (squad.active===1?party.ready():(S.charge>=100||S.marks>0)&&S.eclipse<=0)) {
        press("F");
        In.held = false;
      }
    }
    // The "chain" preview (Studio, __qa): play the whole chain, each hit as soon as the last allows.
    if (In.autoChain && melee() === "ok") In.autoChain--;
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
    defend(busy() || boss.won ? 0 : wdt);
    const sprinting = In.keys.has("ShiftLeft") || In.keys.has("ShiftRight");
    party.tick(dt, real, move, busy(), sprinting, In.walking && !sprinting);
    if (squad.active === 1 && !busy()) {
      Mv.speed = party.speed;
      S.state = "Idle_Graceful";
      S.duration = 0;
      S.heading = hero.rotation.y;
      Mv.wasBusy = true;
      if (pos.length() > 12.25) pos.setLength(12.25);
      if (distance() < 1) pos.sub(target).setLength(1).add(target);
    } else step(dt);
    flush(real);
    // May start a sequence (and with it one of Rin's clips) this very frame.
    boss.update(real, base === 0);
    const p = S.duration ? S.elapsed / S.duration : 0;
    summon(wdt);
    const sample=party.sample(S.state,S.duration?p:Mv.gaitP,Mv.serial);
    animate(
      dt,
      sample.pose,
      sample.serial,
      sample.p,
      Mv.speed,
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
      hero: pos,
      capturing: busy(),
    });
    expression.advance(squad.active===1?dt:real,target,1.59,
      S.life>0&&!boss.won&&!busy(),!!(squad.active===1?squad.move:S.duration>0))
    party.visual(dt, real, S.echoTime, audio.reduceFlash);
    const activeTip=squad.active===1?jadeRig.tip:tip
    activeTip.getWorldPosition(tipNow);
    if (dt > 0) bladeDir.subVectors(tipNow, tipPrev).normalize();
    tipPrev.copy(tipNow);
    chest.getWorldPosition(chestAt);
    view(real, p, dt);
    party.lens(audio.reduceFlash)
    {
      // Rin04 stage: what the effects need from the fight, then the screen layer they ask for.
      const st = native.stage;
      st.ctx.foe.copy(target).setY(1.0);
      st.ctx.landed = S.landed;
      st.ctx.reduceFlash = audio.reduceFlash;
      st.ctx.base = hero.rotation.y - Mv.spin;
      st.ctx.staged = staged.has(S.state);
      native.present(camera);
      const sv = st.view,
        now = performance.now() / 1000;
      let fl = sv.flash * (audio.reduceFlash ? 0.5 : 1);
      const strong = fl > 0.35;
      if (strong && !stageFlashOn && !audio.allowFlash(now)) fl = 0.35;
      stageFlashOn = strong;
      stageScreen.dim = sv.dim;
      if (party.ultimate && !cut.active) {
        const t = party.action!.t
        const fold = smooth(t, 1.95, 2.076) * (1 - smooth(t, 2.076, 2.136))
        stageScreen.dim *= 1 - (audio.reduceFlash ? .26 : .74) * fold
      }
      stageScreen.flash = [fl * sv.flashC[0], fl * sv.flashC[1], fl * sv.flashC[2]];
      stageScreen.invert = sv.invert * (audio.reduceFlash ? 0.5 : 1);
      stageScreen.blur = sv.blur;
      if (sv.blurAt) {
        blurAtScreen.copy(sv.blurAt).project(camera);
        stageScreen.at = [blurAtScreen.x * 0.5 + 0.5, blurAtScreen.y * 0.5 + 0.5];
      }
    }
    $("hud").classList.toggle("billows",party.ultimate)
    // Close-ups get their own face and rim light, whatever the arena is doing.
    ;(squad.active===1?jadeRig.head:headBone).getWorldPosition(a);
    const frostLight = party.ultimate && !cut.active
    keyLight(frostLight ? .32 : cut.light, real, camera, a, frostLight ? '#71ceff' : cut.tint || theme.core);
    environment(
      wdt,
      cut.domain,
      cut.active ? camera.position.distanceTo(chestAt) : eye.distanceTo(focus),
      boss.eclipse,
    );
    fx.update(dt,camera,false);
    vfx.update(dt);
    kit.update(dt,squad.active===1?jadeRig.hilt:hilt,tipNow);
    vfx.distortion(camera, waves);
    if (!studioCtl.unseen) draw( // studio-9
      real,
      camera,
      enemy,
      S.locked,
      S.life,
      S.vib,
      S.hp,
      squad.active===1?Math.min(squad.heart,squad.cadence):S.eclipse>0?(S.eclipse/ECLIPSE.seconds)*100:S.charge,
      S.cd,
      S.broken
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
        rate: Mv.slowmo,
      });
    }
    // Impact frames count toward the flash limit; with "Giảm chớp" they last one frame.
    if (S.flash > 0 && !Mv.flashFrame) {
      if (!audio.allowFlash(performance.now() / 1000)) S.flash = 0;
      else if (audio.reduceFlash) S.flash = Math.min(S.flash, 1);
    }
    Mv.flashFrame = S.flash > 0;
    if (!studioCtl.unseen) render(S.pulse, cut.domain, S.flash, S.flashKind, cut.exposure, stageScreen);
    if (S.flash > 0) S.flash--;
  }
  // The Studio's host (fight/studio-host.ts): the kit's fills and the opponent, which the old panel and ?teamQA call too,
  // and mount(), which loads the shell and hands it the StudioHost.
  const { fill, opponent, mount: mountStudio } = studioHost({ scene, canvas, camera, withRin, S, studioCtl, rig, cut, pos, target, move, tipNow, hero, enemy, headBone, rewind, snap, jadeRig, party, fox, boss, fx, vfx, kit, gait, toriiStage, swap, reset, toggleTest, busy, cutscene, preview, begin, press, jump, tick });
  // The start-up warm-up (src/core/warm.ts): every clip, effect pool, HUD layer and arena mesh shown once under the
  // loading screen. It puts the Studio's fixed lights in the scene on the way and returns them.
  const studioLights = await warmUp({ studioPage, scene, camera, device, takes, animate, warm, puppet, hilt, telegraph, party, kit, tipNow, fox, vfx, fx, boss, environment, warmup, baking, render, view });
  last = performance.now();
  $("loading").remove();
  if (new URLSearchParams(location.search).has("qa")) {
    // Rig QA (tools/rig-qa.mjs): the audit steps the game itself, at any frame
    // rate, and reads the rig after every frame. Nothing here changes play.
    exposeQa({ scene, hero, camera, render, device, expression, jadeRig, fox, party, tick, preview, blend, fight: S, press }, tipNow);
    canvas.dataset.ready = "true";
    return;
  }
  if (query.has("teamQA")) exposeTeamQa({ device, party, swap, fox, fill, opponent });
  requestAnimationFrame(loop);
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded on every page but ?qa.
  if (studioPage) mountStudio(studioLights!);
}
start().catch((e) => {
  console.error(e);
  $("loading").textContent = "Unable to load arena. Check the console.";
});
