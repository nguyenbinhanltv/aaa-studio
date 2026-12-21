// Entry for an opened Studio Demo. The initial shell lives in projects/studio-demo/index.html and the
// top bar's #mute (packages/core/audio-ui.ts). It loads the stage (picture, cast, arena, effects), builds the stage's frame on
// it (fight/frame.ts), warms everything up under the loading screen, then starts the frame loop and mounts the Studio,
// or on ?qa hands the bare fight to the test hook. Studio v3 B1: the loading screen is the Studio's frame in index.html,
// run by apps/studio/boot-screen.ts; each step below is reported to it, and a start-up error becomes its error screen.
// Studio v3 B2: the fight (fight/runtime.ts) and Suhsin (projects/studio-demo/content/practice/foxboss.ts) are chunks of their own, each in an item slot
// (projects/studio-demo/content/items.ts): built here only when the page's set has them, else loaded in the page when the Studio needs them.
import "./style.css";
import { expressionClock } from "../../packages/renderer/portrait";
import { impactKit } from "../../packages/vfx/impact";
import { stringblade } from "../../projects/studio-demo/content/vfx/stringblade";
import { renderer } from "../../packages/renderer/render";
import { actors } from "../../projects/studio-demo/content/practice/actors";
import { havoc } from "../../projects/studio-demo/content/vfx/havoc";
import { world } from "../../packages/renderer/world";
import { effects } from "../../packages/vfx/fx";
import { warmAudio } from "../../packages/audio/sound";
import type { foxBoss } from "../../projects/studio-demo/content/practice/foxboss";
import { audioUi } from "../../packages/core/audio-ui";
import { stageFrame } from "./arenas/legacy-game-arena/fight/frame";
import type { Fight } from "./arenas/legacy-game-arena/fight/runtime";
import { itemSlot, startSet } from "../../projects/studio-demo/content/items";
import { warmObject } from "../../packages/core/warm";
import { bootScreen } from "./boot-screen";
import { hudPage, hudWarming } from "./arenas/legacy-game-arena/hud/page";
type Boot = ReturnType<typeof bootScreen>;
async function start(boot: Boot) {
  // Studio v2 G6: every page is the Studio (/, and /studio as its alias) except the test hook ?qa, the bare fight
  // with its free keys. ?story=0 is accepted and ignored. Studio v2 G9b: Suhsin loads only when the item the page opens
  // on needs her (projects/studio-demo/content/items.ts); without ?item she does, as before. Studio v2 G9c: otherwise she loads in the page
  // when the Studio asks for her, into a slot made here. Studio v3 B2: the fight the same way (projects/studio-demo/content/items.ts).
  const query = new URLSearchParams(location.search);
  const studioPage = !query.has("qa");
  const { set } = startSet(query);
  // Every start-up model downloads at once (cleanup-load; the actors, the arena and the effects await them in order),
  // Suhsin's two when the page's set has her. Studio v3 B3: from here, no longer from index.html.
  const models = ["dummy.glb", "qingxiao/qingxiao.glb", "env/sanctuary.glb", "vfx/vfx_meshes.glb"];
  if (set.fox) models.push("boss_fox/boss_fox.glb", "boss_fox/boss_fox_colossal.glb");
  for (const f of models)
    document.head.append(Object.assign(document.createElement("link"), { rel: "preload", href: "/assets/" + f, as: "fetch", crossOrigin: "anonymous" }));
  // Studio v3 B3: the fight's HUD and the old panel, built in code before anything wires them; in the page now only on
  // ?qa (the Studio shows the HUD in the Phòng tập).
  hudPage(!studioPage);
  // The top bar's #mute, the Audio Mix and "Giảm chớp", before any model loads.
  const audio = audioUi();
  const baking = warmAudio();
  const r = renderer(),
    { scene, canvas, camera, device } = r;
  // Studio v2 G9c: Suhsin's slot, made before the cast so scene.children keeps one order whenever she loads. Her duel
  // form joins the construct's group (it shares its place, facing and visibility), her colossal form the slot.
  const foxSlot = itemSlot<Awaited<ReturnType<typeof foxBoss>>>(scene, "fox");
  foxSlot.bind(
    (group, progress) =>
      import("../../projects/studio-demo/content/practice/foxboss")
        .then(({ foxBoss }) => foxBoss(scene, cast.enemy, vfx, undefined, { group, progress }))
        .catch((e) => {
          console.warn("Fox boss unavailable", e);
          return null;
        }),
    (fox, progress) => {
      const { enemy } = cast,
        seen = enemy.visible;
      return warmObject([fox.root, fox.colossal], {
        device,
        scene,
        camera,
        target: r.target,
        // As the start-up warm-up shows her: both forms, half dissolved; the construct's group shown for the frame.
        show(on) {
          enemy.visible = on || seen;
          fox.warm(on);
        },
        render: () => r.render(0, 0),
        progress,
      });
    },
  );
  // Studio v3 B2: the fight's slot, bound by the stage's frame (fight/frame.ts), which owns what it is built from.
  const fightSlot = itemSlot<Fight>(scene, "fight");
  boot.step("cast");
  const cast = await actors(scene),
    { hero } = cast;
  const expression = expressionClock();
  const jadeRig = await stringblade(scene, hero, expression);
  boot.step("stage");
  const preWorld = new Set(scene.children);
  const environment = await world(scene, device, hero.position);
  // The Torii arena's own objects.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  const fx = effects(scene, cast.hilt, cast.tip);
  const vfx = havoc(scene);
  // Second boss for the debug panel's selector: Suhsin, the vermilion fox (projects/studio-demo/content/practice/foxboss.ts), when the page's item set has
  // her; else she loads in the page when the Studio asks (fight/studio-host.ts). Without her the selector does nothing.
  if (set.fox) await foxSlot.start();
  const kit = await impactKit(scene, r.distortion, camera);
  // The stage's frame (fight/frame.ts): Qingxiao, the camera, the loop and the Studio's host. The fight (fight/runtime.ts),
  // which the Phòng tập and every move run on, joins it now when the page's set has it.
  const room = stageFrame({ query, studioPage, audio, baking, r, cast, expression, jadeRig, environment, toriiStage, fx, vfx, slots: { fox: foxSlot, fight: fightSlot }, kit });
  if (set.fight) await fightSlot.start();
  // The start-up warm-up (packages/core/warm.ts) under the loading screen; it returns the Studio's fixed lights. Studio v3
  // B3: on a Studio page the HUD's damage labels are in the page for it, and only they (hud/page.ts).
  boot.step("warm");
  if (studioPage) hudWarming(true);
  const studioLights = await room.warm();
  if (studioPage) hudWarming(false);
  if (query.has("qa")) {
    boot.done();
    room.exposeQa();
    canvas.dataset.ready = "true";
    return;
  }
  if (query.has("teamQA")) room.exposeTeamQa();
  boot.step("studio");
  room.start();
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded on every page but ?qa; the loading screen stays until it is in the page.
  if (studioPage) boot.handOver(() => room.mount(studioLights));
  else boot.done();
}
const boot = bootScreen();
start(boot).catch((e) => {
  console.error(e);
  boot.fail(e);
});
