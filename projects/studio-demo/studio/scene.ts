import { say } from "../../../packages/project-api/words"
import {inkWashStage} from "./arena/ink"
import {legacyGameArena} from "./arena/environment"
import {FX} from "./effects/moves"
import {ROOMS,LAYERS,TUNE,wholeTake,sets,clips} from "./effects/catalog"
import {casts} from "./effects/casts"
import {unlock} from "../runtime/audio/sound"
// Entry for an opened Studio Demo. Its page (projects/studio-demo/index.html) brings only the frame-rate readout and the
// top bar's #mute (projects/studio-demo/studio/audio/audio-ui.ts); the Studio makes the canvas, the loading frame and the
// shell (apps/studio/boot.ts). It loads the stage (picture, cast, arena, effects) on the Studio's canvas, builds the
// stage's frame on it (fight/frame.ts), warms everything up under the loading screen, then starts the frame loop and
// hands the Studio its stage with what the project contributes (packages/project-api, docs/architecture/overview.md#project-api),
// or on ?qa keeps the page for the bare fight's test hook (services.standalone()). Each step below is reported to the
// Studio's loading screen, and a start-up error becomes its error screen.
// Studio v3 B2: the fight (fight/runtime.ts) is a chunk of its own, in an item slot (projects/studio-demo/content/items.ts):
// built here only when the page's set has it, else loaded in the page when the Studio needs it.

import { impactKit } from "../runtime/effects/impact";
import { renderer } from "../../../packages/renderer/render";
import { theme } from "../runtime/effects/theme";
import { fightScreen } from "../runtime/effects/screen";
import { hudControls, lookButtons } from "./arena/hud/controls";
import { actors } from "../content/practice/actors";
import { KEYS } from "../content/practice/keys";
import { STAND_IN } from "../content/practice/stand-in.data";
import { havoc } from "../content/vfx/havoc";
import { world } from "../runtime/world/world";
import { effects } from "../runtime/effects/fx";
import { combatAudio, warmAudio } from "../runtime/audio/sound";
import { audioUi } from "./audio/audio-ui";
import { stageFrame } from "./arena/fight/frame";
import type { Fight } from "./arena/fight/runtime";
import { itemSlot, startSet } from "../content/items";

import { hudPage, hudWarming, hudOnPage } from "./arena/hud/page";
import type {StudioServices} from "../../../packages/project-api"
import type {StageParts} from "./arena/fight/studio-host"
import {studio} from "./services"
import {ALL,BOSSES,STRIKES,CHARACTERS,EQUIPMENT,WEAPONS,vrms,fighters,opponents} from "./characters"
import {AVATAR,avatarStand} from "./avatar"
import {TA_HOI_YEN} from "../content/characters/ta-hoi-yen"
import {KATANA_CLIP} from "../content/characters/hiyuki-katana"
import {needs} from "../content/items"
export async function start(services: StudioServices) {
  const {boot} = services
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
  // The shared renderer on the Studio's canvas, with the fight's own screen pass (grade, flashes); the old panel's
  // Bloom and Độ nét buttons (?qa) set its look.
  const r = renderer({ canvas: services.canvas, screen: fightScreen() }),
    { scene, canvas, camera, device } = r;
  const paintLook = lookButtons(r.look);
  // Studio v3 B2: the fight's slot, made before the cast so scene.children keeps one order whenever it loads; bound by
  // the stage's frame (fight/frame.ts), which owns what it is built from.
  const fightSlot = itemSlot<Fight>(scene, "fight");
  // The two characters whose files are in no build: whoever has none of them on a hosted Studio does not get the item.
  const [noAvatar, noYen] = await Promise.all([services.lacks(AVATAR.url), services.lacks(TA_HOI_YEN)]);
  const there = (id: string) => !(noAvatar && id === AVATAR.id) && !(noYen && id === TA_HOI_YEN.id);
  boot.step("cast");
  const cast = await actors(scene),
    { hero } = cast;
  boot.step("stage");
  const preWorld = new Set(scene.children);
  const environment = await world(scene, device, hero.position);
  // The Torii arena's own objects.
  const toriiStage = scene.children.filter((o) => !preWorld.has(o));
  // What Studio Demo contributes to the Studio (packages/project-api): every capability, its practice room's stage
  // added by fight/studio-host.ts.
  const parts: StageParts = {
    contributions: {
      characters: {
        items: ALL.filter(i => there(i.id)), book: CHARACTERS.filter(c => there(c.id)),
        equipment: {entries: EQUIPMENT, models: WEAPONS},
        vrms: noYen ? [] : vrms(studio.pinnedModel),
        showcase: noAvatar ? undefined : {...AVATAR, clip: KATANA_CLIP, stand: avatarStand, complete: name => name.startsWith("Hiyuki_") || name === "ue_katana_iai"},
      },
      effects: {
        moves: FX, rooms: ROOMS, casts, unlockAudio: unlock,
        // The fight's one palette (projects/studio-demo/runtime/effects/theme.ts), named in notes and links.
        palette: () => theme.name,
        layers: {list: LAYERS, tune: TUNE},
        // HIYUKI's katana takes, listed in the Kỹ năng VFX when she is on stage.
        takes: noAvatar ? [] : [{item: AVATAR.id, name: AVATAR.name, complete: wholeTake}],
        videos: {sets, clips, chapter: say("Eclipse · part by part", "Eclipse · từng phần"), folder: "/assets/studio-skills/"},
        async castRoom(id) {
          if (id === "huyet-hoa") return (await import("./effects/rose")).huyetHoaRoom()
          if (!casts.some(c => c.id === id)) return undefined
          const {castRoom} = await import("./effects/cast")
          return castRoom(casts.find(c => c.id === id)!)
        },
      },
      audio: {
        hush: (on) => combatAudio.hush(on),
        listen: () => combatAudio.listen(),
        async sounds() {
          return (await import("./audio/sounds")).soundLibrary()
        },
      },
      environment: {
        arenas: (scene, objects) => ({backdrops: [inkWashStage(scene)], environment: legacyGameArena(scene, objects)}),
        objects: toriiStage,
        names: {"ink-wash-stage": say("ink wash stage", "sân thủy mặc"), arena: say("old arena", "đấu trường cũ")},
      },
      // The old panel's settings and the fight's buttons, as the Studio's own controls (arena/hud/controls.ts).
      ...(studioPage ? {controls: hudControls(r.look, paintLook)} : {}),
    },
    practice: {
      fighters: fighters(), opponents, keys: KEYS,
      // The stand-in (projects/studio-demo/content/practice/stand-in.ts) until a new fighter is built; Tạ Hồi Yến fights
      // as herself when she is on stage.
      standIn: {name: STAND_IN.name, sub: STAND_IN.sub ?? ""},
      needed: item => needs(item).fight,
      boss: {ids: BOSSES, clips: STRIKES},
      hud: hudOnPage,
      capture(on) {
        const input = fightSlot.value?.input
        if (on) input?.attach()
        else input?.detach()
      },
    },
  }
  const fx = effects(scene, cast.hilt, cast.tip);
  const vfx = havoc(scene);
  const kit = await impactKit(scene, r.distortion, camera);
  // The stage's frame (fight/frame.ts): the stand-in fighter, the camera, the loop and the Studio's host. The fight
  // (fight/runtime.ts), which the Phòng tập and every move run on, joins it now when the page's set has it.
  const room = stageFrame({ studioPage, audio, baking, r, cast, environment, fx, vfx, slots: { fight: fightSlot }, kit });
  if (set.fight) await fightSlot.start();
  // The start-up warm-up (projects/studio-demo/studio/arena/warm.ts) under the loading screen; it returns the Studio's fixed lights. Studio v3
  // B3: on a Studio page the HUD's damage labels are in the page for it, and only they (hud/page.ts).
  boot.step("warm");
  if (studioPage) hudWarming(true);
  const studioLights = await room.warm();
  if (studioPage) hudWarming(false);
  if (query.has("qa")) {
    services.standalone();
    room.exposeQa();
    canvas.dataset.ready = "true";
    return;
  }
  boot.step("studio");
  room.start();
  canvas.dataset.ready = "true";
  // studio-2: the studio shell, loaded on every page but ?qa; the loading screen stays until it is in the page.
  if (studioPage) boot.handOver(() => room.mount(studioLights, parts));
  else services.standalone();
}
