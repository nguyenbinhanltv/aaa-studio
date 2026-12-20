// Studio v2 G8: the fight that runs every Studio move and the Phòng tập, out of src/main.ts start() with its statements
// in their order. practiceRoom() takes the stage src/boot.ts loaded and builds the fight on it: the shared state, the
// cutscene director, the camera rig, the boss's host, the party and the HUD, reset() and the test mode, the fight's
// helpers and src/combat.ts, Rin's moves (fight/rin.ts), the keys and mouse (fight/input.ts), the camera's frame, the
// frame loop and tick(), and the Studio's host (fight/studio-host.ts). It returns the PracticeRoom boot uses.
import * as T from "three";
import type { actors, Pose } from "../../../../actors";
import { combat } from "../../../../combat";
import { cameraRig, fightView } from "../../../../core/camera-rig";
import type { audioUi } from "../../../../core/audio-ui";
import { $, colors, notice } from "../../../../core/dom";
import type { ItemSlot } from "../../../../core/items";
import { warmObject, warmUp } from "../../../../core/warm";
import { cutsceneDirector, heroLights } from "../../../../cutscene";
import { type FightState, type Action, type Key, BUFFER, ARENA, FLOOR, fightState } from "../../../../fightstate";
import type { foxBoss, BossKind } from "../../../../foxboss";
import type { effects } from "../../../../fx";
import type { havoc } from "../../../../havoc";
import type { impactKit } from "../../../../impact";
import { frequencyRing } from "../../../../parry";
import type { expressionClock } from "../../../../portrait";
import type { renderer } from "../../../../render";
import { KIT, ECLIPSE, DIAL } from "../../../../rin04/kit";
import { takes, mode as rinMode } from "../../../../rin04/motion";
import { dilate, playSlot, unlock } from "../../../../sound";
import type { stringblade } from "../../../../stringblade";
import { team } from "../../../../team";
import { theme, cycle } from "../../../../theme";
import type { world } from "../../../../world";
import { exposeQa, exposeTeamQa } from "../qa";
import { hud, letterbox } from "../hud/hud";
import { aimHelpers, bossHost, previews } from "./fight";
import { In, Mv } from "./flags";
import { fightInput } from "./input";
import { rinMoves, staged } from "./rin";
import { studioControl } from "./studio-ctl";
import { studioHost } from "./studio-host";

const V = T.Vector3,
  { exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;

type Cast = Awaited<ReturnType<typeof actors>>;
/** Studio v2 G9c: what Rin's load inside the page made: her model and effects, her five afterimages, her swap double. */
export type RinLoaded = Awaited<ReturnType<Cast["bringRin"]>> & { double: T.Object3D };
/** What src/boot.ts loads before the fight: the page's switches, the picture, the cast, the arena and the effects. */
export interface Stage {
  query: URLSearchParams;
  /** Every page but ?qa: the Studio mounts after the warm-up. */
  studioPage: boolean;
  /** Rin's model and effects were loaded at start-up (plan D1); else she may load in the page (Studio v2 G9c). */
  withRin: boolean;
  audio: ReturnType<typeof audioUi>;
  baking: Promise<unknown>;
  r: ReturnType<typeof renderer>;
  cast: Awaited<ReturnType<typeof actors>>;
  expression: ReturnType<typeof expressionClock>;
  jadeRig: Awaited<ReturnType<typeof stringblade>>;
  environment: Awaited<ReturnType<typeof world>>;
  /** The Torii arena's own objects. */
  toriiStage: T.Object3D[];
  fx: ReturnType<typeof effects>;
  vfx: ReturnType<typeof havoc>;
  /** Studio v2 G9c: the item slots (src/core/items.ts). Suhsin is in hers when the page's set had her, or once the Studio
   *  loaded her in the page: everything here reads her through it, never a value kept from start-up. */
  slots: { fox: ItemSlot<Awaited<ReturnType<typeof foxBoss>>>; rin: ItemSlot<RinLoaded> };
  kit: Awaited<ReturnType<typeof impactKit>>;
}

type Lights = Awaited<ReturnType<typeof warmUp>>;
/** The fight as src/boot.ts drives it. */
export interface PracticeRoom {
  /** Show every clip, effect pool, HUD layer and arena mesh once under the loading screen; the Studio's fixed lights. */
  warm(): Promise<Lights>;
  /** ?qa: window.__qa, the bare fight stepped by the test itself. */
  exposeQa(): void;
  /** ?teamQA: window.__qingQA. */
  exposeTeamQa(): void;
  /** Start the browser's frame loop. */
  start(): void;
  /** Load the Studio's shell and hand it the host (every page but ?qa). */
  mount(lights: Lights): void;
}

export async function practiceRoom(st: Stage): Promise<PracticeRoom> {
  const { query, studioPage, withRin, audio, baking, r, cast, expression, jadeRig, environment, toriiStage, fx, vfx, slots, kit } = st;
  /** Suhsin, if she is loaded (start-up or in the page). */
  const foxNow = () => slots.fox.value;
  /** Rin is on stage: loaded at start-up, or in the page once her slot passed the warm gate (Studio v2 G9c). */
  let rinOn = withRin;
  const { camera, scene, canvas, render, quality, warmup, waves, device } = r;
  const { hero, enemy, animate, rewind, snap, imprint, knock, hurt, phantom, spectre, warm, puppet, slump, hilt, tip, chest, head: headBone, stride: runPhase, blend } = cast;
  // Shared state of the fight (src/fightstate.ts): the modules split out of start() read and write it.
  const S: FightState = fightState();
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
  const { telegraph, phase, mode } = frequencyRing();
  let recovery = 1;
  // The camera's springs, shake, angles and jolt() (src/core/camera-rig.ts); view() below drives them.
  const rig = cameraRig(),
    { kickX, kickY, fovKick, jolt } = rig;
  scene.add(telegraph);
  const warnLight = new T.PointLight(0xff1421, 0, 5);
  scene.add(warnLight);
  const focus = new V(),
    eye = new V();
  // The live third-person rig: what cutscenes start from and blend back to.
  const gameView = { eye, look: focus, fov: 52 };
  // No fight event opens a cutscene (Studio v2 G3): the four sequences are Studio items, and a
  // defeated construct simply respawns. The old switch that turned the cutscenes off is ignored (docs/testing.md).
  // The Studio's hold on the fight (plan D3) and the four hooks the fight's frame calls: fight/studio-ctl.ts.
  const { studioCtl, studioBefore, studioTick, studioHold, studioHide } = studioControl({ S, cut, pos, enemy, eye, focus, gameView, lens: rig.zoom });
  // The four boss sequences (Studio items s:intro, s:phase2, s:clash, s:victory) play the fight through this host (fight/fight.ts).
  const boss = bossHost({ S, camera, director, gameView, hero, pos, target, facing, tipNow, bladeDir, chestAt, puppet, slump, phantom, vfx, fx, telegraph, warnLight, jolt, stopFor, reset, aim, begin: (n, s) => begin(n, s), hit: (...a) => hit(...a) });
  // Rin's and Qingxiao's swings pan with the blade's sideways travel on screen and pitch with the tip's speed.
  let tipSpeed = 0
  const side = new V()
  function bladeSound() {
    const lateral = bladeDir.dot(side.setFromMatrixColumn(camera.matrixWorld, 0))
    return {
      direction: Math.abs(lateral) < .12 ? 0 : Math.sign(lateral),
      speed: tipSpeed < .5 ? 1 : tipSpeed < 5 ? .94 : tipSpeed > 12 ? 1.09 : 1,
    }
  }
  const party=team(scene,camera,hero,target,kit,vfx,jadeRig,
    (power,shred,heavy,freeze)=>{
      const life = S.life
      hit(power,shred,'',heavy,0,freeze)
      return S.life < life
    },
    (kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    seconds=>S.invincible=Math.max(S.invincible,seconds),!withRin,bladeSound)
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
  const { cutscene, preview } = previews({ S, get withRin() { return rinOn; }, boss, party, busy, aim, begin: (n, s) => begin(n, s), close: (n, s, m) => close(n, s, m), ability: (k) => ability(k) });
  // Boss selector (Boss: Tacet Construct / Fox Incarnate); ?boss=fox starts the bare fight (?qa) on her. On a Studio
  // page it only brings her in (src/core/items.ts): the Studio picks the boss itself, and starts on the construct.
  for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))
    el.onclick = () => {
      const fox = foxNow();
      if (!fox) return;
      fox.select(el.dataset.boss as BossKind);
      reset();
    };
  if (!studioPage && query.get("boss") === "fox") foxNow()?.select("fox");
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
  // Where a hit lands on screen, its sparks, a screen-plane direction (fight/fight.ts).
  const { screen, spray, across } = aimHelpers({ camera, vfx, a, bladeDir, facing, impact });
  const push = { x: 0, y: 0 };
  const warning = () => S.test && !S.broken && S.life > 0 && S.attackTime > 2.25;
  // hit, parried, defend: src/combat.ts.
  const { hit, parried, defend } = combat({ S, boss, party, impact, target, fx, spray, kit, bladeDir, screen, tmp, pos, push, jolt, knock, telegraph, warnLight, warning, camera, phase, mode, distance, aim, squad, begin: (n, s) => begin(n, s), hurt, reset, nextAttack, stopFor, b, vfx, across });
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
  // Rin's moves (fight/rin.ts): begin, close, the clip events, the jump, the Echo, free movement, src/skills.ts.
  const { gait, begin, close, jump, summon, step, ability, melee, attempt } = rinMoves({ S, hero, phantom, spectre, imprint, runPhase, pos, target, facing, move, right, forward, a, b, tmp, fx, vfx, kit, party, boss, jolt, busy, warning, distance, aim, nextAttack, parried, stopFor, hit, bladeSound });
  window.addEventListener("pointerdown", unlock, true);
  // The fight's keys and mouse (fight/input.ts): nothing listens until attach(), which the Phòng tập calls as it takes
  // the controls (and detach() as it gives them back); the ?qa test page keeps every key free from the start.
  const input = fightInput({ canvas, S, rig, cut, boss, party, move, busy, warning, press, toggleTest, reset, swap, jump });
  if (!studioPage) input.attach();
  // The camera's frame (src/core/camera-rig.ts) and the HUD's part of it: letterbox, cinematic HUD (hud/hud.ts).
  const view = fightView(rig, { camera, enemy, S, Mv, pos, target, forward, right, chestAt, focus, eye, gameView, party, boss, director, distance, studioHold, shake: () => studioCtl.shake, chrome: letterbox({ canvas, camera, cut, boss, S, busy }) });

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
    // Studio v2 G9c: an item loading in the page stalls a few frames; that second is not counted, or the resolution
    // would drop for it and climb back over the next six seconds, reallocating every render target each step.
    if (slots.fox.loading || slots.rin.loading) frames = acc = 0;
    else if (acc >= 1) {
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
    // Studio v2 A5: with hit-stop off (studioCtl.stop), whatever a hit asked for ends before this frame moves.
    S.stop = studioCtl.stop ? Math.max(0, S.stop - real) : 0;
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
    foxNow()?.update({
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
    if (dt > 0) {
      bladeDir.subVectors(tipNow, tipPrev);
      const speed = bladeDir.length() / dt;
      tipSpeed = speed > 65 ? 0 : tipSpeed + (speed - tipSpeed) * (1 - Math.exp(-36 * dt));
      bladeDir.normalize();
    }
    tipPrev.copy(tipNow);
    chest.getWorldPosition(chestAt);
    view(real, p, dt);
    party.lens(audio.reduceFlash)
    {
      // Rin04 stage: what the effects need from the fight, then the screen layer they ask for.
      const native = cast.native,
        st = native.stage;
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
        rinTake: squad.active===0 ? cast.native.take : undefined,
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
  const { fill, opponent, mount: mountStudio } = studioHost({ scene, canvas, camera, get withRin() { return rinOn; }, S, studioCtl, rig, cut, pos, target, move, tipNow, hero, enemy, headBone, rewind, snap, jadeRig, party, slots, boss, fx, vfx, kit, gait, toriiStage, swap, reset, toggleTest, busy, cutscene, preview, begin, press, jump, tick });
  // Studio v2 G9c: on a page that opened without Rin, she loads in the page into her slot (src/core/items.ts): her model
  // and effects take the stand-in's place in the hero's group (src/actors.ts bringRin), her afterimages and swap double
  // are made again in the slot, and the warm gate shows all of it to the GPU before she counts as on stage.
  if (!withRin)
    slots.rin.bind(
      async (group, progress) => {
        const got = await cast.bringRin(group, progress);
        return { ...got, double: jadeRig.adoptRin(got.native.scene, got.native.animations, group) };
      },
      async (got, progress) => {
        // As the start-up warm-up (src/core/warm.ts warmUp): each of her takes touched once so the mixer has bound its
        // tracks, then her idle.
        Object.keys(takes).forEach((name, i) => animate(0.2, name as Pose, -2 - i, 0.5, 0, 0, false));
        for (let i = 0; i < 24; i++) animate(0.02, "Idle_Graceful", -1, 0, 0, 0, false);
        const model = got.native.scene,
          shown = model.visible;
        await warmObject([model, got.native.effects, slots.rin.group], {
          device,
          scene,
          camera,
          target: r.target,
          // Her model and afterimages (and the construct's echo) drawn once, as the start-up warm-up shows them.
          show(on) {
            model.visible = on || shown;
            warm(on);
          },
          render: () => render(0, 0),
          progress,
        });
        party.join();
        rinOn = true;
      },
    );
  return {
    async warm() {
      // The start-up warm-up (src/core/warm.ts): every clip, effect pool, HUD layer and arena mesh shown once under the
      // loading screen. It puts the Studio's fixed lights in the scene on the way and returns them.
      const studioLights = await warmUp({ studioPage, scene, camera, device, takes, animate, warm, puppet, hilt, telegraph, party, kit, tipNow, fox: foxNow(), vfx, fx, boss, environment, warmup, baking, render, view });
      last = performance.now();
      return studioLights;
    },
    exposeQa() {
      // Rig QA (tools/rig-qa.mjs): the audit steps the game itself, at any frame
      // rate, and reads the rig after every frame. Nothing here changes play.
      exposeQa({ scene, hero, camera, render, device, expression, jadeRig, fox: foxNow(), party, tick, preview, blend, fight: S, press }, tipNow);
    },
    exposeTeamQa: () => exposeTeamQa({ device, party, swap, get fox() { return foxNow(); }, fill, opponent }),
    start: () => requestAnimationFrame(loop),
    // studio-2: the studio shell, loaded on every page but ?qa.
    mount: (lights) => mountStudio(lights!),
  };
}
