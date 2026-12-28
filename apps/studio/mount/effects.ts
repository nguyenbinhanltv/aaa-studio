// Kỹ năng VFX in the shell: the effect player with its two hosts (apps/studio/vfx/player.ts, U4.3), a move's layers, the
// Kỹ năng tab and Hồ sơ; taken out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import * as T from "three";
import type { Subject } from "../camera";
import type { EffectsCapability } from "../../../packages/project-api/effects";
import type { studioPerf } from "../perf";
import type { ShellHost } from "../project/host";
import type { ProjectSession } from "../project/lifecycle";
import type { Now } from "../subject";
import { toast } from "../toast";
import { part } from "../ui/chunks";
import { lazyPart } from "../ui/lazy";
import { computed, effect, type Read } from "../ui/store";
import { skillLayers } from "../vfx/layers";
import type { Clip } from "../timeline";
import type { PlaceHost } from "../vfx/place";
import { studioVfx } from "../vfx/player";
import { skillWorkshop } from "../vfx/skill";
import { stepsOf } from "../vfx/sources";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { moveList } from "./movelist";
import type { playback } from "./playback";
import type { Moves } from "./moves";
import type { Panes } from "./panes";
import type { placedEffects } from "./placed";
import type { Camera, Replay, Shader, Shell, Skill, Timeline } from "./parts";
import type { effectRuns } from "./runs";

const dossierChunk = part(() => import("../vfx/dossier"));

export function effectPlayer(o: {
  session: Pick<ProjectSession, "caps" | "declares" | "own">;
  /** The reference effects open here (apps/studio/project/capabilities.ts). */
  reference: boolean;
  sh: Pick<Shell, "ws" | "tabs" | "transport" | "viewport" | "playing">;
  host: Pick<ShellHost, "scene" | "canvas" | "tuning" | "tip" | "hilt" | "clips" | "playClip" | "seek" | "rate" | "pos" | "target">;
  cast: Pick<Cast, "item" | "isBoss" | "apart" | "avatarOn" | "avatar" | "showcase" | "own" | "localOn">;
  cam: Pick<Camera, "state" | "restore" | "cut" | "giveBack">;
  subject: Subject;
  panes: Panes;
  moves: Moves;
  runs: Pick<ReturnType<typeof effectRuns>, "began">;
  rows: Pick<ReturnType<typeof moveList>, "list" | "chips">;
  replay: Replay;
  perf: ReturnType<typeof studioPerf>;
  shader: Shader;
  /** The id of the item on stage, and a count that rises when its effect sources change. */
  onStage: Read<string>;
  sourcesRev: Read<number>;
  /** The browser's part "moves": the player's list goes between the move head and the rows. */
  pane: HTMLElement;
  rooms: NonNullable<EffectsCapability["rooms"]>;
  now(): Now;
  /** What plays on the subject (apps/studio/mount/playback.ts). */
  playback: Pick<ReturnType<typeof playback>, "clips" | "hidden" | "open" | "borrowed" | "seek" | "says">;
  /** The dummy stands in front of the subject. */
  dummy: { readonly on: boolean };
  tl(): Timeline | null;
  bones(): T.Bone[];
  /** The fight loaded, when the item's moves run on it. */
  fight(): Promise<void>;
  /** The effects placed on the project's characters (apps/studio/mount/placed.ts). */
  placedEffects: typeof placedEffects;
  setWorkspace(id: WorkspaceId): void;
}) {
  const { session, sh, host, cast, cam, subject, panes, moves, runs, rows, replay, perf, shader } = o;
  const { effects } = session.caps;
  const { isBoss, apart, avatarOn, avatar, showcase } = cast;
  const showcaseClip = showcase?.clip ?? "";
  // ---- Studio v2 A4: the layers of a move (apps/studio/vfx/layers.ts) ------------------------------------------------
  const moveLayers = skillLayers({
    scene: host.scene,
    shader,
    // The shake's gain is A5's field (studioCtl.shake), written as it is.
    shake: { get: () => host.tuning.shake, set: (v) => void (host.tuning.shake = v) },
    set: effects?.layers,
  });

  /** What a volley thrown from where the subject stood at `from` is thrown at: the dummy's chest, else a point five metres in
   *  front. A character on a stand of its own looks along z, the boss at the fighter, the fighter at the target. */
  function aimed(at: T.Vector3) {
    const boss = isBoss();
    if (!boss && (cast.own() || cast.localOn())) return new T.Vector3(at.x, at.y + 1, at.z + 5);
    const [from, to] = boss ? [host.target, host.pos] : [host.pos, host.target],
      way = new T.Vector3().subVectors(to, from).setY(0);
    if (!boss && !o.dummy.on) way.setLength(5);
    return way.add(from).setY(from.y + 1);
  }

  /** The clip on the bar, while it plays and is one of the subject's own, also one that is only tried; while the user plays a set, what
   *  comes of that. Asked for in each picture, and to find out goes through the whole list: only when the bar has another, and
   *  never for a borrowed one. */
  let ours: { clip: Clip; item: unknown } | null = null;
  function barClip(): Clip | null {
    const open = o.playback.open(),
      clip = o.tl()?.current,
      { item } = cast;
    if (open) return open;
    if (!clip || clip.name !== o.now().name) return null;
    if (ours?.clip === clip && ours.item === item) return clip;
    const its = !o.playback.borrowed() && (o.playback.clips().some((x) => x.name === clip.name) || !!o.playback.hidden(clip.name));
    ours = its ? { clip, item } : null;
    return its ? clip : null;
  }
  /** Where a scene source stands, and what a placed reference effect follows (Studio v2 V4). */
  const place: PlaceHost = {
    scene: host.scene,
    device: () => perf.device,
    at: () => subject.at,
    tip: host.tip,
    hilt: host.hilt,
    bones: () => o.bones(),
    now: () => ((n) => (n.t === undefined ? null : { t: n.t, name: n.name, still: o.tl()?.still }))(o.now()),
    // V7: an effect that follows a move of the subject's own reads it ahead (apps/studio/vfx/follow.ts).
    clip: barClip,
    seek: o.playback.seek,
    target: aimed,
  };
  // The practice arena is the game's own: what a character does there it does with the game's effects. Whoever only looks at
  // the project sees them too, where the library itself does not open.
  const placed = o.placedEffects({ stage: place, item: () => cast.item.id, on: () => sh.ws.peek() !== "arena", fps: () => o.playback.open()?.fps ?? o.tl()?.fps ?? 30, clipSays: o.playback.says, cost: (r) => perf.cost(r), toast, own: session.own });

  // U2.2: the scrubbable source that started last (the player's began).
  let begun = "";
  // ---- Effect sources (Studio v2 V1) -------------------------------------------
  // U4.3: two hosts of at most ten members (tests/studio-vfx-hosts.mjs): the player's, then the test rooms'.
  const vfx = studioVfx(
    {
      stage: place,
      item: () => cast.item.id,
      moves: {
        list: () => moves.of(),
        run: (f) => {
          moves.once();
          moves.fresh(f);
        },
        hold: (f, n) => o.fight().then(() => replay.holdAt(() => (moves.once(), moves.fresh(f)), n)),
        layers: moveLayers.layers,
        setLayer: (id, on) => (moveLayers.set(id, on), skill.sync()),
      },
      clips: {
        // Clips whose effects run on the clip's time: those with hit-stops or effect cues.
        list: () => avatarOn() ? avatar.clips().filter(c => c.name === showcaseClip || c.fps === 60 && !!c.hits)
          : isBoss() || apart() ? [] : host.clips().filter((c) => !!c.cues?.length || !!c.stops?.length),
        playClip: name => avatarOn() ? avatar.play(name) : host.playClip(name),
        seek: t => avatarOn() ? avatar.seek(t) : host.seek(t),
      },
      takes: effects?.takes,
      replay,
      timeline: () => o.tl(),
      cost: (r) => perf.cost(r),
      shown: computed(() => sh.ws() === "vfx"),
      // U2.2: the speed curve runs over a scrubbable source as over a move; the Kỹ năng tab and Phát lại name it.
      began(s) {
        runs.began(s, sh.ws.peek() === "vfx");
        if (s.id === begun) return;
        begun = s.id;
        skill.sync();
        rows.chips();
      },
    },
    {
      viewport: sh.viewport,
      rooms: o.rooms,
      castRoom: effects?.castRoom ? (id) => effects.castRoom!(id) : undefined,
      library: o.reference,
      // As the user has it: a room puts it back when it closes, and an agent's picture may hold it just now.
      rate: (r) => (cam.giveBack(), host.rate(r)),
      toast,
      watch: (s) => perf.watch(s),
      toRoom() {
        if (sh.ws.peek() !== "library") o.setWorkspace("library");
        sh.playing(true, vfx.arriving());
      },
    },
  );
  // U2.5: the move head first, then the source head and the takes, then the moves.
  o.pane.insertBefore(vfx.root, rows.list);
  sh.transport.append(vfx.holdChip);
  // Studio v2 A4: the Kỹ năng tab: the move's layers, the blade, the seed, the speed curve and the presets.
  const skill: Skill = skillWorkshop({
    layers: moveLayers,
    replay,
    shader,
    // U2.2: any source on the bar, its length in fixed steps (a move's frames are steps already).
    source() {
      const a = vfx.api.active();
      return a ? { id: a.id, name: a.name, frames: stepsOf(a) } : null;
    },
    // U2.5: the move layers, the shake and the blade belong to the fight's items.
    gameLayers: () => !apart(),
    changed: () => vfx.layersChanged(),
    toast,
    pane: sh.tabs.inspector.pane("skill"),
  });
  const ks = panes.shown("skill");
  effect(() => {
    o.onStage();
    o.sourcesRev();
    if (ks()) skill.sync();
  });
  /** Hồ sơ, after the library's page is in. */
  function dossier() {
    // Studio v2 V5: the dock's "Hồ sơ" tab (apps/studio/vfx/dossier.ts), its own chunk, loaded the first time it shows;
    // U1.2: with Thử lại when it does not load (apps/studio/ui/lazy.ts).
    const dossierShown = panes.shown("dossier");
    lazyPart({
      pane: sh.tabs.dock.pane("dossier"),
      shown: dossierShown,
      what: t("Dossier"),
      cmd: "dossier.load",
      group: t("VFX dossier"),
      load: () => dossierChunk().then((m) => m.dossier(sh.tabs.dock.pane("dossier"), {
        shown: dossierShown, item: () => cast.item.id, source: () => vfx.active, player: vfx.api, hold: () => o.tl()?.stop(true), draws: () => perf.live(1).calls, perf,
        canvas: () => vfx.canvas() ?? host.canvas, camera: { state: () => cam.state(), restore: (s) => (cam.restore(s), cam.cut()) }, toast,
      })),
    });
  }
  return { vfx, skill, dossier, placed };
}
