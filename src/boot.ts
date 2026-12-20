// The page's entry (Studio v2 G8; src/main.ts until then). It paints nothing of its own: the shell is index.html and the
// top bar's #mute (src/core/audio-ui.ts). It loads the stage (picture, cast, arena, effects), builds the fight on it
// (fight/runtime.ts), warms everything up under the loading screen, then starts the frame loop and mounts the Studio,
// or on ?qa hands the bare fight to the test hook.
import "./style.css";
import { expressionClock } from "./portrait";
import { impactKit } from "./impact";
import { stringblade } from "./stringblade";
import { renderer } from "./render";
import { actors } from "./actors";
import { havoc } from "./havoc";
import { world } from "./world";
import { effects } from "./fx";
import { $ } from "./core/dom";
import { warmAudio } from "./sound";
import { foxBoss } from "./foxboss";
import { audioUi } from "./core/audio-ui";
import { practiceRoom } from "./studio/arenas/legacy-game-arena/fight/runtime";
import { startSet } from "./core/items";
async function start() {
  // Studio v2 G6: every page is the Studio (/, and /studio as its alias) except the test hook ?qa, the bare fight
  // with its free keys. ?story=0 is accepted and ignored. Studio v2 G9b: Rin and Suhsin load only when the item the
  // page opens on needs them (src/core/items.ts); without ?item both do, as before.
  const query = new URLSearchParams(location.search);
  const studioPage = !query.has("qa");
  const { set } = startSet(query);
  const withRin = set.rin;
  // Suhsin's files start downloading now, with the models index.html preloads, when the page's set has her.
  if (set.fox)
    for (const f of ["boss_fox.glb", "boss_fox_colossal.glb"])
      document.head.append(Object.assign(document.createElement("link"), { rel: "preload", href: "/assets/boss_fox/" + f, as: "fetch", crossOrigin: "anonymous" }));
  // The top bar's #mute, the Audio Mix and "Giảm chớp", before any model loads.
  const audio = audioUi();
  const baking = warmAudio();
  const r = renderer(),
    { scene, canvas, camera, device } = r;
  const cast = await actors(scene, withRin),
    { hero } = cast;
  const expression = expressionClock();
  const jadeRig = await stringblade(scene, hero, cast.model, cast.blade, cast.fabricGroup, cast.clips, expression);
  const preWorld = new Set(scene.children);
  const environment = await world(scene, device, hero.position);
  // The Torii arena's own objects.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  const fx = effects(scene, cast.hilt, cast.tip);
  const vfx = havoc(scene);
  // Second boss for the debug panel's selector: Suhsin, the vermilion fox
  // (src/foxboss.ts), when the page's item set has her. Without her the selector simply does nothing.
  const fox = set.fox
    ? await foxBoss(scene, cast.enemy, vfx).catch((e) => {
        console.warn("Fox boss unavailable", e);
        return null;
      })
    : null;
  const kit = await impactKit(scene, r.distortion, camera);
  // The fight (fight/runtime.ts): every Studio move and the Phòng tập run on it.
  const room = await practiceRoom({ query, studioPage, withRin, audio, baking, r, cast, expression, jadeRig, environment, toriiStage, fx, vfx, fox, kit });
  // The start-up warm-up (src/core/warm.ts) under the loading screen; it returns the Studio's fixed lights.
  const studioLights = await room.warm();
  $("loading").remove();
  if (query.has("qa")) {
    room.exposeQa();
    canvas.dataset.ready = "true";
    return;
  }
  if (query.has("teamQA")) room.exposeTeamQa();
  room.start();
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded on every page but ?qa.
  if (studioPage) room.mount(studioLights);
}
start().catch((e) => {
  console.error(e);
  $("loading").textContent = "Unable to load arena. Check the console.";
});
