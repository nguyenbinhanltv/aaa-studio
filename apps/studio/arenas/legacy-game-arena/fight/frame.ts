// Studio v3 B2: the stage's frame, always loaded: what every Studio page runs whether or not the fight is in. Out of
// fight/runtime.ts (Studio v2 G8, out of src/main.ts start() before that) with its statements in their order: the shared
// state, the camera rig, the party (Qingxiao, projects/studio-demo/content/practice/team.ts), reset(), the camera's frame, the frame loop and tick(), and
// the Studio's host (fight/studio-host.ts). The fight itself (projects/studio-demo/content/practice/combat.ts, projects/studio-demo/content/practice/skills.ts, the HUD, the keys and mouse,
// the parry ring, the test hooks: fight/runtime.ts practiceRoom()) is a chunk of its own in an item slot
// (projects/studio-demo/content/items.ts): built at start-up when the page's set has it, else loaded in the page through the warm gate the
// first time the Studio needs it (the Phòng tập, a move, a boss). tick() calls it at the points its statements had,
// so the same frame owns movement and hit-stop for either practice fighter.
import * as T from "three";
import type { actors } from "../../../../../projects/studio-demo/content/practice/actors";
import { cameraRig, fightView } from "../../../../../packages/core/camera-rig";
import type { audioUi } from "../../../../../packages/core/audio-ui";
import { $, colors, notice } from "../../../../../packages/core/dom";
import { heroLights } from "../../../../../packages/core/hero-lights";
import type { ItemSlot } from "../../../../../projects/studio-demo/content/items";
import { warmObject, warmUp } from "../../../../../packages/core/warm";
import { type FightState, type Key, fightState } from "../../../../../packages/runtime/fightstate";
import type { foxBoss, BossKind } from "../../../../../projects/studio-demo/content/practice/foxboss";
import type { effects } from "../../../../../packages/vfx/fx";
import type { havoc } from "../../../../../projects/studio-demo/content/vfx/havoc";
import type { impactKit } from "../../../../../packages/vfx/impact";
import type { expressionClock } from "../../../../../packages/renderer/portrait";
import type { renderer } from "../../../../../packages/renderer/render";
import { dilate, playSlot, unlock } from "../../../../../packages/audio/sound";
import type { stringblade } from "../../../../../projects/studio-demo/content/vfx/stringblade";
import { team } from "../../../../../projects/studio-demo/content/practice/team";
import { theme } from "../../../../../packages/renderer/theme";
import type { world } from "../../../../../packages/renderer/world";
import { previews } from "./fight";
import { In, Mv } from "./flags";
import type { Fight, FightCore } from "./runtime";
import { studioControl } from "./studio-ctl";
import { studioHost } from "./studio-host";

const V = T.Vector3,
  { exp, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;

/** What apps/studio/boot.ts loads before the frame: the page's switches, the picture, the cast, the arena and the effects. */
export interface Stage {
  query: URLSearchParams;
  /** Every page but ?qa: the Studio mounts after the warm-up. */
  studioPage: boolean;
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
  /** Studio v2 G9c: Suhsin's item slot (projects/studio-demo/content/items.ts). She is in it when the page's set had her, or once the Studio
   *  loaded her in the page: everything here reads her through it, never a value kept from start-up. Studio v3 B2: the
   *  fight's slot, the same way; the frame binds it (it owns what the fight is built from). */
  slots: { fox: ItemSlot<Awaited<ReturnType<typeof foxBoss>>>; fight: ItemSlot<Fight> };
  kit: Awaited<ReturnType<typeof impactKit>>;
}

type Lights = Awaited<ReturnType<typeof warmUp>>;
/** The frame as apps/studio/boot.ts drives it. */
export interface StageFrame {
  /** Show every clip, effect pool, HUD layer and arena mesh once under the loading screen; the Studio's fixed lights. */
  warm(): Promise<Lights>;
  /** ?qa: window.__qa, the bare fight stepped by the test itself (the fight is in on that page). */
  exposeQa(): void;
  /** ?teamQA: window.__qingQA (the fight is in on that page). */
  exposeTeamQa(): void;
  /** Start the browser's frame loop. */
  start(): void;
  /** Load the Studio's shell and hand it the host (every page but ?qa). */
  mount(lights: Lights): void;
}

export function stageFrame(st: Stage): StageFrame {
  const { query, studioPage, audio, baking, r, cast, expression, jadeRig, environment, toriiStage, fx, vfx, slots, kit } = st;
  /** Suhsin, if she is loaded (start-up or in the page). */
  const foxNow = () => slots.fox.value;
  /** Studio v3 B2: the fight, if it is loaded (start-up or in the page). */
  const fightNow = () => slots.fight.value;
  const { camera, scene, canvas, render, quality, warmup, waves, device } = r;
  // Studio v2 G9d: how Suhsin loaded in the page is given back when the Studio moves to an item that does not need her
  // (projects/studio-demo/content/items.ts dispose()): her two forms, her two mixers, and the construct back on stage first.
  slots.fox.owns({ device, roots: (fox) => [fox.root, fox.colossal], mixers: (fox) => fox.mixers, drop: (fox) => fox.release() });
  const { hero, enemy, animate, rewind, phantom, warm, hilt } = cast;
  // Shared state of the fight (packages/runtime/fightstate.ts): the modules split out of start() read and write it.
  const S: FightState = fightState();
  // The close-up light rig: Qingxiao's ultimate turns it on.
  const keyLight = heroLights(scene);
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
  // The camera's springs, shake, angles and jolt() (packages/core/camera-rig.ts); view() below drives them.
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
  // Qingxiao's swings pan with the blade's sideways travel on screen and pitch with the tip's speed.
  let tipSpeed = 0
  const side = new V()
  function bladeSound() {
    const lateral = bladeDir.dot(side.setFromMatrixColumn(camera.matrixWorld, 0))
    return {
      direction: Math.abs(lateral) < .12 ? 0 : Math.sign(lateral),
      speed: tipSpeed < .5 ? 1 : tipSpeed < 5 ? .94 : tipSpeed > 12 ? 1.09 : 1,
    }
  }
  // Her strikes land through the fight (projects/studio-demo/content/practice/combat.ts); without it loaded they touch nothing.
  const party=team(scene,camera,hero,target,kit,jadeRig,
    (power,shred,heavy,freeze)=>{
      const life = S.life
      fightNow()?.hit(power,shred,'',heavy,0,freeze)
      return S.life < life
    },
    (kind=0)=>{S.flash=2;S.flashKind=kind;S.pulse=1;jolt(.82,.4,-1)},
    seconds=>S.invincible=Math.max(S.invincible,seconds),bladeSound)
  const squad=party.s
  /** A press of the player's: the fight's input gate (projects/studio-demo/content/practice/skills.ts), nothing until the fight is in. */
  const press = (k: Parameters<Fight["press"]>[0]) => fightNow()?.press(k);
  // Her full-Concerto entrance (projects/studio-demo/content/practice/team.ts entrance()), from a clean state.
  function enter() {
    if (!party.entrance()) return;
    aim();
    hero.rotation.y = S.heading;
    S.locked = true;
    S.counter = S.stop = 0;
    In.held = In.delayed = false;
    S.buffered = null;
    pos.y = 0;
    S.slow = 0.35;
    S.slowAge = 0;
    dilate(0.35);
  }
  $('fillForte').onclick=()=>fill("forte")
  $('fly').onclick=()=>fill("fly")
  $('fillEnergy').onclick=()=>fill("energy")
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
    if (studioCtl.yen) {
      jadeRig.warm(false);
      studioCtl.yen.reset();
      if (studioCtl.dummy) target.set(0, 0, pos.z - studioCtl.yen.dummyGap);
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
    notice(S.test ? "Dodge the red flash" : "Free training");
  }
  // preview(kind) (fight/fight.ts): one of her moves or stances by name, or the Echo (the fight's).
  const { preview } = previews({ S, party, echo: () => fightNow()?.echo() });
  // Boss selector (Boss: Tacet Construct / Fox Incarnate). On a Studio page it only brings her in (projects/studio-demo/content/items.ts):
  // the Studio picks the boss itself, and starts on the construct.
  for (const el of $("bossPick").querySelectorAll<HTMLElement>("[data-boss]"))
    el.onclick = () => {
      const fox = foxNow();
      if (!fox) return;
      fox.select(el.dataset.boss as BossKind);
      reset();
    };
  // The construct fights back only through the fight: the button brings it in first.
  $("test").onclick = () => void slots.fight.load().then(toggleTest, (e) => console.warn("fight unavailable", e));
  $("reset").onclick = () => {
    reset();
    notice("Reset");
  };
  // Studio v3 W7: "Bảng màu" (#theme, C) went: since R0 Qingxiao keeps her own palette (packages/renderer/theme.ts attune).
  colors();
  // The screen layer the renderer applies: her ultimate dims the picture for a moment.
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
  // The camera's frame (packages/core/camera-rig.ts) and the HUD's part of it (the fight's, hud/hud.ts).
  const view = fightView(rig, { camera, S, Mv, pos, target, forward, right, focus, eye, gameView, party, distance, studioHold, shake: () => studioCtl.shake, chrome: () => fightNow()?.chrome() });

  // ?rate=0.2 plays the whole game in slow motion, for inspecting animation.
  const rate = Number(new URLSearchParams(location.search).get("rate")) || 1;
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
    if (slots.fox.loading || slots.fight.loading) frames = acc = 0;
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
    const yen = studioCtl.yen;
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
    // Two clocks: hers, and the world's (construct, summons, arena), which her ultimate slows to a crawl.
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
    if (In.held && !yen) {
      In.hold += real;
      // Holding the button is F too, once her gauges are full.
      if (In.hold >= 0.32 && party.ready()) {
        press("F");
        In.held = false;
      }
    }
    fight?.defend(wdt);
    const sprinting = In.keys.has("ShiftLeft") || In.keys.has("ShiftRight");
    if (yen) {
      yen.tick(dt, move, In.held, S, (power, shred, heavy, stop, point) => {
        yen.tip.getWorldPosition(bladeDir).sub(tipPrev).normalize();
        fight?.hit(power, shred, "", heavy, 0, stop, false, point);
      }, cue => {
        if (cue === "dash") playSlot("sfx_dodge_whoosh", 1.06, .84);
        else playSlot("sfx_qing_aero_slash", cue === "heavy" ? .92 : 1.16, .72, bladeSound());
      });
    } else party.tick(dt, real, move, false, sprinting, In.walking && !sprinting);
    Mv.speed = yen ? yen.speed : party.speed;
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
    });
    if (!yen) {
      expression.advance(dt,target,1.59,S.life>0,!!squad.move)
      party.visual(dt, real, S.echoTime, audio.reduceFlash);
    }
    (yen?.tip ?? jadeRig.tip).getWorldPosition(tipNow);
    if (dt > 0) {
      bladeDir.subVectors(tipNow, tipPrev);
      const speed = bladeDir.length() / dt;
      tipSpeed = speed > 65 ? 0 : tipSpeed + (speed - tipSpeed) * (1 - Math.exp(-36 * dt));
      bladeDir.normalize();
    }
    tipPrev.copy(tipNow);
    view(real);
    if (!yen) party.lens(audio.reduceFlash)
    stageScreen.dim = 1;
    if (party.ultimate) {
      const t = party.action!.t
      const fold = smooth(t, 1.95, 2.076) * (1 - smooth(t, 2.076, 2.136))
      stageScreen.dim *= 1 - (audio.reduceFlash ? .26 : .74) * fold
    }
    fight?.billows(party.ultimate);
    // Close-ups get their own face and rim light, whatever the arena is doing.
    jadeRig.head.getWorldPosition(a);
    const frostLight = party.ultimate
    keyLight(frostLight ? .32 : 0, real, camera, a, frostLight ? '#71ceff' : theme.core);
    environment(wdt, 0, eye.distanceTo(focus));
    fx.update(dt,camera,false);
    vfx.update(dt);
    kit.update(dt,yen?.base ?? jadeRig.hilt,tipNow);
    vfx.distortion(camera, waves);
    if (!studioCtl.unseen) fight?.draw(real); // studio-9
    fight?.roster();
    if (query.has("teamQA")) {
      canvas.dataset.team = JSON.stringify({
        ...squad,
        ...(yen && { fighter: "ta-hoi-yen", clip: yen.now().name, time: yen.now().t, damage: yen.damage, total: yen.total, hp: S.hp, stop: S.stop }),
        life: S.life,
        cd: S.cd,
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
    if (!studioCtl.unseen) render(S.pulse, 0, S.flash, S.flashKind, 1, stageScreen);
    if (S.flash > 0) S.flash--;
  }
  // The Studio's host (fight/studio-host.ts): the kit's fills and the opponent, which the old panel and ?teamQA call too,
  // and mount(), which loads the shell and hands it the StudioHost.
  const { fill, opponent, mount: mountStudio } = studioHost({ scene, canvas, camera, S, studioCtl, rig, pos, target, move, tipNow, hero, enemy, rewind, jadeRig, party, slots, fx, vfx, kit, toriiStage, toggleTest, reset, enter, preview, press });

  // Studio v3 B2: the fight's slot. Its code is a chunk of its own (fight/runtime.ts); built from what the frame has, its
  // parry ring in the slot's group, and shown to the GPU before it counts as loaded (packages/core/warm.ts warmObject, under
  // the Studio's cover), so the first strike links no program. The fight is never given back: once in, it stays.
  const core: FightCore = { query, studioPage, r, cast, party, S, rig, jolt, studioCtl, fx, vfx, kit, warnLight, pos, target, right, forward, move, facing, tmp, impact, a, b, tipNow, bladeDir, distance, aim, reset, toggleTest, warning, expression, jadeRig, fox: foxNow, tick, preview, fill, opponent };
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
      }),
  );
  return {
    async warm() {
      // The start-up warm-up (packages/core/warm.ts): every clip, effect pool, HUD layer and arena mesh shown once under the
      // loading screen. It puts the Studio's fixed lights in the scene on the way and returns them.
      const studioLights = await warmUp({ studioPage, scene, camera, device, animate, warm, hilt, fight: fightNow(), party, kit, tipNow, fox: foxNow(), vfx, fx, environment, warmup, baking, render, view });
      last = performance.now();
      return studioLights;
    },
    exposeQa: () => fightNow()?.exposeQa(),
    exposeTeamQa: () => fightNow()?.exposeTeamQa(),
    start: () => requestAnimationFrame(loop),
    // studio-2: the studio shell, loaded on every page but ?qa.
    mount: (lights) => mountStudio(lights!),
  };
}
