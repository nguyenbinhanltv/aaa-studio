import {inkWashStage} from "./arena/ink"
import {legacyGameArena} from "./arena/environment"
import {FX} from "./effects/moves"
import {ROOMS,SHOCK,POOL,BASE,sets,clips} from "./effects/catalog"
import {casts} from "./effects/casts"
import {unlock,combatAudio} from "../runtime/audio/sound"
import {loadBank} from "../runtime/audio/recordings"
// Entry for an opened Studio Demo. The initial shell lives in projects/studio-demo/index.html and the
// top bar's #mute (projects/studio-demo/studio/audio/audio-ui.ts). It loads the stage (picture, cast, arena, effects), builds the stage's frame on
// it (fight/frame.ts), warms everything up under the loading screen, then starts the frame loop and mounts the Studio,
// or on ?qa hands the bare fight to the test hook. Studio v3 B1: the loading screen is the Studio's frame in index.html,
// run by apps/studio/boot-screen.ts; each step below is reported to it, and a start-up error becomes its error screen.
// Studio v3 B2: the fight (fight/runtime.ts) is a chunk of its own, in an item slot (projects/studio-demo/content/items.ts):
// built here only when the page's set has it, else loaded in the page when the Studio needs it.

import { impactKit } from "../runtime/effects/impact";
import { renderer } from "../../../packages/renderer/render";
import { actors } from "../content/practice/actors";
import { havoc } from "../content/vfx/havoc";
import { world } from "../runtime/world/world";
import { effects } from "../runtime/effects/fx";
import { warmAudio } from "../runtime/audio/sound";
import { audioUi } from "./audio/audio-ui";
import { stageFrame } from "./arena/fight/frame";
import type { Fight } from "./arena/fight/runtime";
import { itemSlot, startSet } from "../content/items";

import { hudPage, hudWarming, hudOnPage } from "./arena/hud/page";
import type {StudioServices} from "../../../packages/project-api"
import {installScene} from "../../../packages/project-api/scene"
import {studio} from "./services"
import {ALL,BOSSES,STRIKES,CHARACTERS,EQUIPMENT,WEAPONS,fighters,opponents} from "./characters"
import {AVATAR,avatarStand} from "./avatar"
import {KATANA_CLIP} from "../content/characters/hiyuki-katana"
import {needs,covers} from "../content/items"
export async function start(boot: StudioServices["boot"]) {
  // Studio v2 G6: every page is the Studio (/, and /studio as its alias) except the test hook ?qa, the bare fight
  // with its free keys. ?story=0 is accepted and ignored. Studio v2 G9b and Studio v3 B2: the fight loads at start-up only
  // when the item the page opens on needs it (projects/studio-demo/content/items.ts); the default selection defers the fight. Studio v2 G9c:
  // otherwise it loads in the page when the Studio asks for it, into a slot made here.
  const query = new URLSearchParams(location.search);
  const studioPage = !query.has("qa");
  const { set } = startSet(query);
  // Every start-up model downloads at once (cleanup-load; the actors, the arena and the effects await them in order).
  // Studio v3 B3: from here, no longer from index.html.
  const models = ["dummy.glb", "env/sanctuary.glb", "vfx/vfx_meshes.glb"];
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
  // Studio v3 B2: the fight's slot, made before the cast so scene.children keeps one order whenever it loads; bound by
  // the stage's frame (fight/frame.ts), which owns what it is built from.
  const fightSlot = itemSlot<Fight>(scene, "fight");
  installScene({
    fx: FX, casts, unlockAudio: unlock,
    arenas(scene, objects) {
      return { backdrops:[inkWashStage(scene)], environment:legacyGameArena(scene,objects) }
    },
    async sounds() {
      const lib=await import("./audio/catalogue")
      const {usesOf}=await import("./audio/uses")
      return {...lib,usesOf,loadBank,combatAudio,cueOwner:"HIYUKI",cueGroup:"Kiếm Iai"}
    },
    arenaNames:{"ink-wash-stage":"sân thủy mặc",arena:"đấu trường cũ"},
    rooms:ROOMS,layers:{SHOCK,POOL,BASE},
    videos:{sets,clips,chapter:"Eclipse · từng phần",folder:"/assets/studio-skills/"},
    async castRoom(id){
      if(id==="huyet-hoa")return (await import("./effects/rose")).huyetHoaRoom()
      if(!casts.some(c=>c.id===id))return undefined
      const {castRoom}=await import("./effects/cast")
      return castRoom(casts.find(c=>c.id===id)!)
    },
    items:ALL, bosses:BOSSES, strikes:STRIKES, characters:CHARACTERS, equipment:EQUIPMENT, weapons:WEAPONS,
    fighters:fighters(studio.pinnedModel), avatar:{...AVATAR, complete:name=>name.startsWith("Hiyuki_") || name==="ue_katana_iai"}, avatarStand, showcaseClip:KATANA_CLIP, opponents, needs, covers,
    hudOnPage, capture(on) {
      const input=fightSlot.value?.input
      if (on) input?.attach()
      else input?.detach()
    }
  })
  boot.step("cast");
  const cast = await actors(scene),
    { hero } = cast;
  boot.step("stage");
  const preWorld = new Set(scene.children);
  const environment = await world(scene, device, hero.position);
  // The Torii arena's own objects.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  const fx = effects(scene, cast.hilt, cast.tip);
  const vfx = havoc(scene);
  const kit = await impactKit(scene, r.distortion, camera);
  // The stage's frame (fight/frame.ts): the stand-in fighter, the camera, the loop and the Studio's host. The fight
  // (fight/runtime.ts), which the Phòng tập and every move run on, joins it now when the page's set has it.
  const room = stageFrame({ studioPage, audio, baking, r, cast, environment, toriiStage, fx, vfx, slots: { fight: fightSlot }, kit });
  if (set.fight) await fightSlot.start();
  // The start-up warm-up (projects/studio-demo/studio/arena/warm.ts) under the loading screen; it returns the Studio's fixed lights. Studio v3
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
  boot.step("studio");
  room.start();
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded on every page but ?qa; the loading screen stays until it is in the page.
  if (studioPage) boot.handOver(() => room.mount(studioLights));
  else boot.done();
}
