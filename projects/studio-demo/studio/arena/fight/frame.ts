// Studio v3 B2: the stage's frame, always loaded: what every Studio page runs whether or not the fight is in. Out of
// fight/runtime.ts (Studio v2 G8, out of src/main.ts start() before that) with its statements in their order: the shared
// state, the camera rig, the fighter (the stand-in, projects/studio-demo/content/practice/stand-in.ts), reset(), the camera's frame, the frame loop and tick(), and
// the Studio's host (fight/studio-host.ts). The fight itself (projects/studio-demo/content/practice/combat.ts, projects/studio-demo/content/practice/skills.ts, the HUD, the keys and mouse,
// the parry ring, the test hooks: fight/runtime.ts practiceRoom()) is a chunk of its own in an item slot
// (projects/studio-demo/content/items.ts): built at start-up when the page's set has it, else loaded in the page through the warm gate the
// first time the Studio needs it (the Phòng tập, a move, the construct). tick() calls it at the points its statements had,
// so the same frame owns movement and hit-stop for either practice fighter: Tạ Hồi Yến when she is on stage, else, since
// 2026-12-21, a stand-in with no moves until a new fighter is built (Qingxiao, the only one since R0, left the Studio demo).
import * as T from "three";
import type { actors } from "../../../content/practice/actors";
import { cameraRig, fightView } from "../camera-rig";
import type { audioUi } from "../../audio/audio-ui";
import type { LightRig } from "../../../../../packages/core/lights";
import { $, colors, notice } from "../../../runtime/hud/dom";
import type { ItemSlot } from "../../../content/items";
import { warmObject, warmUp } from "../warm";
import { type FightState, type Key, fightState } from "../../../runtime/combat/fightstate";
import type { effects } from "../../../runtime/effects/fx";
import type { havoc } from "../../../content/vfx/havoc";
import type { impactKit } from "../../../runtime/effects/impact";
import type { renderer } from "../../../../../packages/renderer/render";
import { playSlot, unlock } from "../../../runtime/audio/sound";
import { standIn } from "../../../content/practice/stand-in";
import type { world } from "../../../runtime/world/world";
import { previews } from "./fight";
import { In, Mv } from "./flags";
import type { Fight, FightCore } from "./runtime";
import { studioControl } from "./studio-ctl";
import { studioHost, type StageParts } from "./studio-host";

const V = T.Vector3,
  { exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;

/** What projects/studio-demo/studio/scene.ts loads before the frame: the page's switches, the picture, the cast, the arena and the effects. */
export interface Stage {
  /** Every page but ?qa: the Studio mounts after the warm-up. */
  studioPage: boolean;
  audio: ReturnType<typeof audioUi>;
  baking: Promise<unknown>;
  r: ReturnType<typeof renderer>;
  cast: Awaited<ReturnType<typeof actors>>;
  environment: Awaited<ReturnType<typeof world>>;
  fx: ReturnType<typeof effects>;
  vfx: ReturnType<typeof havoc>;
  /** Studio v3 B2: the fight's item slot (projects/studio-demo/content/items.ts). It is in it when the page's set had it,
   *  or once the Studio loaded it in the page: everything here reads it through the slot, never a value kept from
   *  start-up. The frame binds it (it owns what the fight is built from). */
  slots: { fight: ItemSlot<Fight> };
  kit: Awaited<ReturnType<typeof impactKit>>;
}

type Lights = Awaited<ReturnType<typeof warmUp>>;
/** The frame as projects/studio-demo/studio/scene.ts drives it. */
export interface StageFrame {
  /** Show every clip, effect pool, HUD layer and arena mesh once under the loading screen; the Studio's fixed lights. */
  warm(): Promise<Lights>;
  /** ?qa: window.__qa, the bare fight stepped by the test itself (the fight is in on that page). */
  exposeQa(): void;
  /** Start the browser's frame loop. */
  start(): void;
  /** Load the Studio's shell and hand it the stage (every page but ?qa). */
  mount(lights: Lights, parts: StageParts): void;
}

export function stageFrame(st: Stage): StageFrame {
  const { studioPage, audio, baking, r, cast, environment, fx, vfx, slots, kit } = st;
  /** Studio v3 B2: the fight, if it is loaded (start-up or in the page). */
  const fightNow = () => slots.fight.value;
  const { camera, scene, canvas, render, quality, warmup, waves, device } = r;
  const { hero, enemy, animate, rewind, phantom, warm, hilt } = cast;
  // Shared state of the fight (projects/studio-demo/runtime/combat/fightstate.ts): the modules split out of start() read and write it.
  const S: FightState = fightState();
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
    bladeDir = new V();
  let recovery = 1;
  // The camera's springs, shake, angles and jolt() (projects/studio-demo/studio/arena/camera-rig.ts); view() below drives them.
  const rig = cameraRig(),
    { kickX, kickY, fovKick, jolt } = rig;
  // The construct's warning light. Studio v3 B2: made here, with the stage, though only the fight lights it: a light
  // added later would recompile every lit program (docs/architecture.md, performance rules).
  const warnLight = new T.PointLight(0xff1421, 0, 5);
  scene.add(warnLight);
  const focus = new V(),
    eye = new V();
  // The live third-person rig.
  const gameView = { eye, look: focus, fov: 52 };
  // The Studio's hold on the fight (plan D3) and the three hooks the fight's frame calls: fight/studio-ctl.ts.
  const { studioCtl, studioBefore, studioHold, studioHide } = studioControl({ S, pos, enemy, eye, focus, gameView, lens: rig.zoom });
  // The fighter: a stand-in with no moves until a new fighter is built (projects/studio-demo/content/practice/stand-in.ts).
  // Its head and right-hand anchors stand where the old fighter's head and sword were read.
  const party = standIn(hero);
  const { head, hilt: handHilt, tip: handTip } = party.rig;
  // Tạ Hồi Yến's cuts pan with the blade's sideways travel on screen and pitch with the tip's speed.
  let tipSpeed = 0;
  const side = new V();
  function bladeSound() {
    const lateral = bladeDir.dot(side.setFromMatrixColumn(camera.matrixWorld, 0));
    return {
      direction: Math.abs(lateral) < 0.12 ? 0 : Math.sign(lateral),
      speed: tipSpeed < 0.5 ? 1 : tipSpeed < 5 ? 0.94 : tipSpeed > 12 ? 1.09 : 1,
    };
  }
  /** A press of the player's: the fight's input gate (projects/studio-demo/content/practice/skills.ts), nothing until the fight is in. */
  const press = (k: Parameters<Fight["press"]>[0]) => fightNow()?.press(k);
  function reset() {
    party.reset();S.cd=party.cd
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
    enemy.rotation.y = 0;
    S.life = 100000;
    S.vib = 100;
    S.hp = 12000;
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
    // The mannequin steps out of sight while Tạ Hồi Yến stands in the hero group (studio-host fighter()).
    party.show(!studioCtl.activeFighter);
    if (studioCtl.activeFighter) {
      studioCtl.activeFighter.reset();
      if (studioCtl.dummy) target.set(0, 0, pos.z - studioCtl.activeFighter.dummyGap);
    }
    phantom.visible = false;
    for (const k of Object.keys(S.cd) as Key[]) S.cd[k] = 0;
  }
  reset();
  function toggleTest() {
    S.test = !S.test;
    S.attackTime = 0;
    S.parry = false;
    $("test").classList.toggle("on", S.test);
    $("test").setAttribute("aria-pressed", String(S.test));
    // Whether the opponent fights back, for tests (the old panel's button is not in the Studio's page).
    $("hud").dataset.boss = S.test ? "fights" : "still";
    notice(S.test ? "Đỏ thì né, vàng thì đỡ" : "Tập tự do");
  }
  // preview(kind) (fight/fight.ts): the Echo (the fight's); the stand-in has no moves to preview.
  const { preview } = previews({ S, party, echo: () => fightNow()?.echo() });
  // The construct fights back only through the fight: the button brings it in first.
  $("test").onclick = () => void slots.fight.load().then(toggleTest, (e) => console.warn("fight unavailable", e));
  $("reset").onclick = () => {
    reset();
    notice("Đã đặt lại trận đấu");
  };
  // Studio v3 W7: "Bảng màu" (#theme, C) went: the fight keeps one palette (projects/studio-demo/runtime/effects/theme.ts).
  colors();
  // The screen layer the renderer applies (no fighter's move dims it now).
  const stageScreen = { dim: 1, flash: [0, 0, 0] as [number, number, number], invert: 0, blur: 0, at: [0.5, 0.5] as [number, number] };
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
  const warning = () => S.test && !S.broken && S.life > 0 && S.attackTime > 2.25;
  window.addEventListener("pointerdown", unlock, true);
  // The camera's frame (projects/studio-demo/studio/arena/camera-rig.ts) and the HUD's part of it (the fight's, hud/hud.ts).
  const view = fightView(rig, { camera, S, Mv, pos, target, forward, right, focus, eye, gameView, distance, studioHold, shake: () => studioCtl.shake, chrome: () => fightNow()?.chrome() });

  // ?rate=0.2 plays the whole game in slow motion, for inspecting animation.
  const rate = Number(new URLSearchParams(location.search).get("rate")) || 1;
  const teamQA = new URLSearchParams(location.search).has("teamQA");
  let last = performance.now(),
    frames = 0,
    acc = 0,
    samples = 0;
  view(0);
  function loop(now: number) {
    requestAnimationFrame(loop);
    let raw = (now - last) * 0.001 * rate * Mv.slowmo;
    // The frame-rate readout is in real frames, whatever the playback rate.
    const wall = (now - last) * 0.001;
    last = now;
    studioCtl.dt = Math.min(wall, 1/24);
    raw = studioBefore(raw); // studio-9
    fightNow()?.input.frame(); // free-look
    frames++;
    acc += wall;
    // Studio v2 G9c: an item loading in the page stalls a few frames; that second is not counted, or the resolution
    // would drop for it and climb back over the next six seconds, reallocating every render target each step.
    if (slots.fight.loading) frames = acc = 0;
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
    const fight = fightNow();
    const activeFighter = studioCtl.activeFighter;
    const real = clamp(raw, 0, 1 / 24);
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
    // Two clocks: the fighter's, and the world's (construct, summons, arena), which a time-freezing move would slow.
    const dt = base,
      wdt = base * (party.timeFreeze ? 0.04 : 1);
    Mv.heroDt = dt;
    for (const k in S.cd) S.cd[k as Key] = Math.max(0, S.cd[k as Key] - dt);
    S.invincible = Math.max(0, S.invincible - dt);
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
    // Defeated, it is off stage until it respawns.
    enemy.visible = S.life > 0;
    studioHide(); // studio-2
    enemy.rotation.y = Math.atan2(pos.x - target.x, pos.z - target.z);
    move
      .copy(forward)
      .multiplyScalar(+In.keys.has("KeyW") - +In.keys.has("KeyS"))
      .addScaledVector(right, +In.keys.has("KeyD") - +In.keys.has("KeyA"))
      .normalize();
    if (In.held && !activeFighter) {
      In.hold += real;
      // Holding the button is F too, once the fighter's gauges are full (the stand-in's never are).
      if (In.hold >= 0.32 && party.ready()) {
        press("F");
        In.held = false;
      }
    }
    fight?.defend(wdt);
    const sprinting = In.keys.has("ShiftLeft") || In.keys.has("ShiftRight");
    if (activeFighter) {
      activeFighter.tick(dt, move, In.held, S, (power, shred, heavy, stop, point) => {
        activeFighter.tip.getWorldPosition(bladeDir).sub(tipPrev).normalize();
        fight?.hit(power, shred, "", heavy, 0, stop, false, point);
      }, cue => {
        if (cue === "dash") playSlot("sfx_dodge_whoosh", 1.06, .84);
        else playSlot("sfx_dodge_whoosh", cue === "heavy" ? .98 : 1.28, .72, bladeSound());
      });
    } else party.tick(dt, real, move, false, sprinting);
    Mv.speed = activeFighter ? activeFighter.speed : party.speed;
    S.heading = hero.rotation.y;
    if (pos.length() > 12.25) pos.setLength(12.25);
    if (distance() < 1) pos.sub(target).setLength(1).add(target);
    fight?.flush(real);
    fight?.summon(wdt);
    animate(
      dt,
      S.flinch,
      !!S.broken,
      wdt,
    );
    party.visual(dt);
    (activeFighter?.tip ?? handTip).getWorldPosition(tipNow);
    if (dt > 0) {
      bladeDir.subVectors(tipNow, tipPrev);
      const speed = bladeDir.length() / dt;
      tipSpeed = speed > 65 ? 0 : tipSpeed + (speed - tipSpeed) * (1 - Math.exp(-36 * dt));
      bladeDir.normalize();
    }
    tipPrev.copy(tipNow);
    view(real);
    environment(wdt, 0, eye.distanceTo(focus));
    fx.update(dt,camera,false);
    vfx.update(dt);
    kit.update(dt,activeFighter?.base ?? handHilt,tipNow);
    vfx.distortion(camera, waves);
    if (!studioCtl.unseen) fight?.draw(real); // studio-9
    fight?.roster();
    // ?teamQA: Tạ Hồi Yến's fight as JSON on the canvas, for tests/practice.mjs (the stand-in has nothing to report).
    if (teamQA && activeFighter) {
      const now = activeFighter.now();
      canvas.dataset.team = JSON.stringify({ fighter: activeFighter.id, clip: now.name, time: now.t, damage: activeFighter.damage, total: activeFighter.total, hp: S.hp, stop: S.stop, life: S.life, cd: S.cd, rate: Mv.slowmo });
    }
    // Impact frames count toward the flash limit; with "Giảm chớp" they last one frame.
    if (S.flash > 0 && !Mv.flashFrame) {
      if (!audio.allowFlash(performance.now() / 1000)) S.flash = 0;
      else if (audio.reduceFlash) S.flash = Math.min(S.flash, 1);
    }
    Mv.flashFrame = S.flash > 0;
    if (!studioCtl.unseen) render(S.pulse, 0, S.flash, S.flashKind, 1, stageScreen);
    if (S.flash > 0) S.flash--;
  }
  // The Studio's host (fight/studio-host.ts): mount(), which loads the shell and hands it the StudioHost.
  const { mount: mountStudio } = studioHost({ scene, canvas, camera, S, studioCtl, rig, pos, target, tipNow, hero, enemy, rewind, head, handHilt, party, slots, fx, vfx, kit, toggleTest, reset, preview, press });

  // The Studio's fixed lights, once the start-up warm-up made them (none on ?qa).
  let fixed: LightRig | null = null;
  // Studio v3 B2: the fight's slot. Its code is a chunk of its own (fight/runtime.ts); built from what the frame has, its
  // parry ring in the slot's group, and shown to the GPU before it counts as loaded (projects/studio-demo/studio/arena/warm.ts warmObject, under
  // the Studio's cover), so the first strike links no program. The fight is never given back: once in, it stays.
  const core: FightCore = { studioPage, r, cast, party, S, rig, jolt, studioCtl, fx, vfx, kit, warnLight, pos, target, right, forward, move, facing, tmp, impact, a, b, tipNow, bladeDir, distance, aim, reset, toggleTest, warning, tick, preview };
  slots.fight.bind(
    async (group, progress) => {
      const m = await import("./runtime");
      progress(1);
      return m.practiceRoom(core, group);
    },
    (fight, progress) =>
      warmObject([fight.telegraph], {
        device,
        scene,
        camera,
        target: r.target,
        show: (on) => fight.warm(on),
        render: () => r.render(0, 0),
        progress,
        // A light the item on stage brought (HIYUKI's katana light) leaves with it when the construct comes: the gate
        // builds the fight's programs with it and without it.
        without: fixed?.strays(),
      }),
  );
  return {
    async warm() {
      // The start-up warm-up (projects/studio-demo/studio/arena/warm.ts): every clip, effect pool, HUD layer and arena mesh shown once under the
      // loading screen. It puts the Studio's fixed lights in the scene on the way and returns them.
      const studioLights = await warmUp({ studioPage, scene, camera, device, animate, warm, hilt, fight: fightNow(), party, kit, tipNow, vfx, fx, environment, warmup, baking, render, view });
      fixed = studioLights;
      last = performance.now();
      return studioLights;
    },
    exposeQa: () => fightNow()?.exposeQa(),
    start: () => requestAnimationFrame(loop),
    // studio-2: the studio shell, loaded on every page but ?qa.
    mount: (lights, parts) => mountStudio(lights!, parts),
  };
}
