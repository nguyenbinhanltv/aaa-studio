// The character studio at /studio: the game's engine with a viewer's shell.
// Loaded on demand from src/main.ts (studio-2), so the game itself carries
// none of it. Plan: work/studio/PLAN.md.
import * as T from "three";
import "./styles/tokens.css";
import "./styles/base.css";
// The component kit's look (Studio v2 L3a), for the dialogs, messages and task bars the Studio now uses.
import "./ui/ui.css";
import "./studio.css";
import { icon } from "./ui/icons";
import { studioCamera, type Shot, type Subject } from "./camera";
import { ARENAS, isStageKey, studioStage, type Backdrop } from "./stage";
import { modeLabel, type StageMode } from "./stagekit";
import { SHOTS, SPIN } from "./stagekit/shots";
import type { LightRig } from "../../packages/core/lights";
import { studioNotes, type Note } from "./notes";
import { timeline, type Clip } from "./timeline";
import { timelineLanes } from "./ui/lanes";
import { FX, type Fx } from "./fxlist";
import { grouped } from "./clips";
import { WEAPONS, weaponStand } from "./weapons";
import { AVATAR, avatarStand } from "./avatar";
import { KATANA_CLIP } from "../../projects/studio-demo/content/characters/hiyuki-katana";
import { characterOf } from "./characters/registry";
import { covers, needs, type Held, type ItemSet, type Left, type SlotId } from "../../projects/studio-demo/content/items";
import { localStand } from "./characters/local";
import { characterPanel } from "./characters/panel";
import { readModel } from "./characters/model";
import { lodPanel, materialPanel } from "./characters/materials";
import { XUELI, vrmStand } from "./xueli";
import { PROJECT_ITEM, projectCharacters } from "./characters/project";
import { TA_HOI_YEN } from "../../projects/studio-demo/content/characters/ta-hoi-yen";
import type { YenFighter } from "../../projects/studio-demo/content/practice/ta-hoi-yen";
import { studioGuide } from "./guide";
import { toast } from "./toast";
import { itemTree } from "./tree";
import { itemPicker } from "./picker";
import { langOf, vietnamese } from "./words";
import { studioPerf } from "./perf";
import { perfHud } from "./perfhud";
import { studioQa } from "./qa";
import { studioRig } from "./rig";
import { studioMotion } from "./motion";
import { studioInspect } from "./inspect";
import { withGameplay } from "./ticks";
import { studioShaderLab } from "./shaderlab";
import { SEED, studioReplay } from "./replay";
import { studioCompare } from "./compare";
import { studioRefVideo } from "./refvideo";
import { studioMeasure } from "./measure";
import { CHARAKURU, studioCharakuru } from "./charakuru";
import "./vrm/vrm.css";
import { avatarStage } from "./avatar/stage";
import { avatarWorkshop } from "./avatar/workspace";
import { httpAvatarApi } from "./avatar/api";
import { mockAvatarApi } from "./avatar/mock";
import { activeProject } from "./project/storage";
import { skillRows, skillViewer } from "./skill-viewer";
import { mode as control } from "./arenas/mode";
import type { PracticeCtx } from "./arenas/legacy-game-arena/fight/practice";
import { hudOnPage } from "./arenas/legacy-game-arena/hud/page";
import { OPPONENTS, isOpponent, practicePanel, type Opponent } from "./arenas/practice-panel";
import { byId } from "../../packages/core/dom";
import { theme } from "../../packages/renderer/theme";
import { bind, commands, type Command } from "./ui/commands";
import { studioApi } from "./api";
import { keymap } from "./ui/keymap";
import { studioVfx } from "./vfx/player";
import { skillLayers } from "./vfx/layers";
import { skillWorkshop } from "./vfx/skill";
import { casts } from "./vfx/casts";
import { roomBrowser } from "./vfx/browser";
import { ROOMS } from "./vfx/room-list";
import { unlock as unlockCastAudio } from "../../packages/audio/sound";
import { h } from "./ui/dom";
import { studioShell, type PanelId } from "./ui/shell";
import { WORKSPACES, kindOf, workspace, workspaceOf, type WorkspaceId } from "./workspaces";
import { button } from "./ui/button";
import { computed, effect, signal } from "./ui/store";
import { startTask, taskInfo, type Task } from "./ui/tasks";
import { lockWhileBusy, taskPanel } from "./ui/progress";
import { history } from "./ui/history";
import { pressed } from "./ui/field";
import { studioState, type StudioState } from "./state";
import { offer, palette } from "./ui/palette";
import { fixedFrame, viewSize } from "../../packages/core/view-size"; // Studio v2 L9: the canvas is the viewport cell
import { projectKey } from "./project/storage";

/** What src/main.ts hands the studio. */
export interface StudioHost {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  /** Studio v2 G9b: what the page loaded at start-up (projects/studio-demo/content/items.ts): Suhsin, if her files came. Studio v2
   *  G9c: what it has loaded so far, read each time (an item loaded in the page counts once it passed the warm gate). */
  readonly items: ItemSet;
  /** Studio v2 G9c: load an item's slot in the page through the warm gate; `progress` gets done of total (percent).
   *  Rejects if the files do not come. */
  load(id: SlotId, progress?: (done: number, total: number) => void): Promise<void>;
  /** Studio v2 G9d: give back an item's slot loaded in the page: what its load wrote down and what dispose() left of it
   *  (all zero when freed); null when the slot holds nothing loaded in the page. */
  release(id: SlotId): { id: SlotId; held: Held; left: Left } | null;
  /** The fighter's ground position. */
  pos: T.Vector3;
  /** The fighter's root: its rotation is her facing. */
  hero: T.Object3D;
  /** The fighter's head joint, for the portrait. */
  head(): T.Object3D;
  /** The Torii arena's own objects. */
  arena: T.Object3D[];
  /** The fixed lights (packages/core/lights.ts), made before the warm-up (`src/main.ts` studio-10) and faded, never added. */
  lights: LightRig;
  /** Stand the fighter clean: no effects, flight or Transcendence left from before. */
  settle(): void;
  /** The old inspector's clip demos ("idle", "combo1", ...). */
  preview(kind: string): void;
  /** Take over the game camera, and look in once a frame before the game moves (`each` returns the time to move it by).
   *  A null frame (the Phòng tập) gives the camera back to the fight; `each` keeps running. */
  view(frame: ((dt: number, eye: T.Vector3, look: T.Vector3, v: { fov: number }) => boolean | void) | null, each: (raw: number) => number): void;
  /** Fill a gauge of the fighter's kit, as the old panel's buttons did (Studio v2 G5). */
  fill(what: "forte" | "fly" | "energy"): void;
  /** Who stands opposite in the Phòng tập; null: the Studio's quiet stage. */
  opponent(kind: "dummy" | "tacet" | "fox" | null): void;
  fighter(next: YenFighter | null): void;
  /** Studio v2 A5: hit-stop on or off and the camera shake's gain (0 to 1); the fight reads both every frame. */
  tuning: { stop: boolean; shake: number };
  /** The fighter's weapon point and head, for tests. */
  tip(): number[];
  /** Studio v2 V4: the fighter's sword hilt, the anchor "Chuôi" of a placed reference effect. */
  hilt?(): number[];
  /** Where the fight's camera is and its lens, for tests. */
  lens(): number[];
  /** Hide the boss. */
  solo(on: boolean): void;
  /** Playback rate (0 stops time); without an argument, just read it. */
  rate(r?: number): number;
  /** What the fighter is playing: clip name, seconds in, length. */
  clip(): { name: string; t?: number; dur?: number };
  /** Every clip of the fighter. */
  clips(): Clip[];
  /** Start one of them from its first frame. */
  playClip(name: string): void;
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  /** Hold the fighter where it stands (no root motion). */
  inPlace(on: boolean): void;
  /** A game input, cooldown and charge refilled. */
  press(a: string): void;
  /** Stand the construct in front of the fighter as a target. */
  dummy(on: boolean): void;
  /** The fighter comes in on a full Concerto. */
  entrance(): void;
  /** Boss mode: show this boss alone (the fighter stands back), or end it. */
  boss(kind: "tacet" | "fox" | null): void;
  /** Start one attack of the boss's fight clock: parried (gold) or dodged (red). */
  attack(parry: boolean): void;
  /** The fight's attack clock: the telegraph runs 2.25 s .. 3.14 s. */
  clock: number;
  /** The boss's group (the construct, Suhsin's duel body inside it). */
  enemy: T.Object3D;
  /** Where the boss stands. */
  target: T.Vector3;
}

// Studio v2 A2: `local:<n>` is a model opened from this machine (apps/studio/characters/local.ts), alive until the page reloads.
// Which items need Suhsin is the table of projects/studio-demo/content/items.ts (Studio v2 G9b); the book of characters reads it too.
// Round A8: `avatar:<c_id>` is a character finished in Xưởng nhân vật, from the project's index (apps/studio/characters/project.ts).
type ItemId = "qing" | "hiyuki" | "xueli" | typeof TA_HOI_YEN.id | "suhsin" | "colossus" | "tacet" | `w:${string}` | `local:${string}` | `avatar:${string}`;
interface Item {
  id: ItemId;
  group: string;
  name: string;
  sub: string;
  /** Lowest and highest point and width (m) of the full shot; `low` and `high` are world heights. */
  box: [low: number, high: number, wide: number];
}
const ALL: Item[] = [
  { id: "qing", group: "Nhân vật", name: "Qingxiao", sub: "Kiếm khách", box: [0, 1.7, 1.4] },
  // A VRM avatar on a spot of her own (apps/studio/avatar.ts): not in the squad, with her own animation and katana clips.
  { id: AVATAR.id, group: "Nhân vật", name: AVATAR.name, sub: AVATAR.sub, box: [0, 1.62, 1.1] },
  // VRM characters share a spot; only the selected stand is visible.
  { id: XUELI.id, group: "Nhân vật", name: XUELI.name, sub: XUELI.sub, box: [0, 1.7, 1.2] },
  { id: TA_HOI_YEN.id, group: "Nhân vật", name: TA_HOI_YEN.name, sub: TA_HOI_YEN.sub, box: [0, 1.67, 1.45] },
  { id: "suhsin", group: "Boss", name: "Suhsin", sub: "Hồ ly", box: [0.2, 2.3, 2.7] },
  { id: "colossus", group: "Boss", name: "Suhsin khổng lồ", sub: "Hồ ly", box: [-1.5, 20, 14] },
  { id: "tacet", group: "Boss", name: "Tacet Construct", sub: "2 đòn", box: [0.2, 2.4, 2.2] },
];
for (const w of WEAPONS) ALL.push({ id: `w:${w.id}`, group: "Vũ khí", name: w.name, sub: w.sub, box: [0, 1, 0.5] });
const BOSSES: ItemId[] = ["suhsin", "colossus", "tacet"];
// Suhsin's studio handle (projects/studio-demo/content/practice/foxboss.ts, studio-6).
interface FoxStudio {
  /** Studio v2 G9c: her own state back to one start (clock, idle, springs, embers), as an entry begins. */
  rewind(): void;
  pose(clip: string | null, big?: boolean): void;
  readonly held: { clip: string; t: number; giant: boolean; run: boolean } | null;
  seek(t: number): void;
  run(on: boolean): void;
  next(name: string): void;
  clips(big: boolean): { name: string; dur: number; loop: boolean }[];
  head(big: boolean): T.Object3D;
}
const fox = () =>
  (window as unknown as { __fox?: { studio: FoxStudio; colossal: T.Object3D } }).__fox;
// The construct's two strikes, as clips of its fight clock.
const STRIKES: Clip[] = [
  // The warning from 0.25 s, the blow at 1.14 s.
  { name: "Strike_Parry", dur: 1.25, hits: [1.14], swings: [[0.25, 1.14]] },
  { name: "Strike_Dodge", dur: 1.25, hits: [1.14], swings: [[0.25, 1.14]] },
];

export function mount(host: StudioHost) {
  const root = document.documentElement;
  root.classList.add("studio-shell");
  const ITEMS=ALL;
  const headAt = new T.Vector3();
  let item = ITEMS[0];
  const giantAt = new T.Vector3(),
    between = new T.Vector3();
  const isBoss = (it = item) => BOSSES.includes(it.id);
  const weaponOf = (it = item) => (it.id.startsWith("w:") ? WEAPONS.find((w) => "w:" + w.id === it.id) : undefined);
  const stand = weaponStand(host.scene, host.lights.light("stand")!);
  const avatar = avatarStand(host.scene, host.lights.light("stand")!);
  const xueli = vrmStand(host.scene, host.lights.light("stand")!, XUELI);
  const hoiYen = vrmStand(host.scene, host.lights.light("stand")!, TA_HOI_YEN);
  const vrmStands = [xueli, hoiYen];
  // Round A8: the characters finished in Xưởng nhân vật, each on a VRM stand of its own once it has a version, and an
  // item of the list beside ALL (read when Nhân vật or Hoạt ảnh opens; the project's routes only, never the mock).
  const projectItem = (id: string, name: string): Item => ({ id: id as ItemId, group: "Nhân vật", name, sub: "VRM · Xưởng nhân vật", box: [0, 1.7, 1.2] });
  const made = projectCharacters({
    project: activeProject(),
    // The workshop is on the project's routes (the default since round A7), not on the in-browser mock with its simulated
    // agent (`?avatars=mock`).
    live: () => avatarData.agent === null,
    stand(c) {
      const s = vrmStand(host.scene, host.lights.light("stand")!, c);
      vrmStands.push(s);
      floors.add(s.holder);
      return s;
    },
    added({ id, name }) {
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) {
        ITEMS[at].name = name;
        tree.remove(id);
      } else ITEMS.push(projectItem(id, name));
      tree.add(ITEMS.find((i) => i.id === id)!);
      if (wantedItem === id) {
        wantedItem = null;
        choose(ITEMS.find((i) => i.id === id)!);
      }
    },
    removed(id) {
      if (item.id === id) choose(ITEMS.find((i) => i.id === "qing")!);
      ITEMS.splice(ITEMS.findIndex((i) => i.id === id), 1);
      tree.remove(id);
    },
    swapped(id) {
      if (item.id === id) choose(item);
    },
    toast,
  });
  /** A project item the address asked for before the list came. */
  let wantedItem: string | null = null;
  const avatarOn = (it = item) => it.id === AVATAR.id;
  // Studio v2 A2: models opened from this machine, on a spot of their own.
  const local = localStand(host.scene, host.lights.light("stand")!);
  const localOn = (it = item) => it.id.startsWith("local:");
  // Round A3: Xưởng nhân vật's spot on the shared stage (apps/studio/avatar/stage.ts); while its workspace shows, it is
  // the subject the camera frames and the item is put away (the effect after the shell).
  const workshopSpot = avatarStage(host.scene);
  let inWorkshop = false;
  const own = (it = item) => avatarOn(it) ? avatar : it.id === XUELI.id ? xueli : it.id === TA_HOI_YEN.id ? hoiYen : (made.stand(it.id) ?? null);
  /** An item with a spot of its own, away from the fighters: a weapon on its stand a VRM character or a local model. */
  const apart = (it = item) => !!weaponOf(it) || !!own(it) || localOn(it);
  const fxOf = (it = item): Fx[] => {
    const w = weaponOf(it);
    if (w?.hand) {
      const [to, fx, label] = w.hand;
      if (!ITEMS.some((i) => i.id === to)) return [];
      return [{ id: "hand", name: label, how: "Chuyển sang nhân vật", steps: [[0, () => handOff(to as ItemId, fx)]] }];
    }
    return ((FX as Record<string, Fx[]>)[it.id] ?? []);
  };
  const subject: Subject = {
    get at() {
      if (inWorkshop) return workshopSpot.at;
      if (weaponOf()) return stand.at;
      if (own()) return own()!.at;
      if (localOn()) return local.at;
      if (item.id === "colossus") return fox()?.colossal.getWorldPosition(giantAt) ?? host.target;
      // With the target dummy out, the middle of the two.
      return isBoss() ? host.target : dummyOn ? between.copy(host.pos).lerp(host.target, 0.5) : host.pos;
    },
    head() {
      if (inWorkshop) return workshopSpot.head();
      if (weaponOf()) return stand.at.y + stand.size.hilt;
      if (own()) return own()!.head() + 0.06;
      if (localOn()) return local.head();
      if (item.id === "tacet") return host.target.y + 2;
      if (isBoss()) {
        const h = fox()?.studio.head(item.id === "colossus");
        if (h) return h.getWorldPosition(headAt).y + (item.id === "colossus" ? 1.5 : 0.1);
      }
      host.head().getWorldPosition(headAt);
      // Qingxiao's head joint sits low in her skull.
      return headAt.y + 0.13;
    },
    box() {
      if (inWorkshop) return { low: workshopSpot.at.y, high: workshopSpot.at.y + workshopSpot.top(), wide: workshopSpot.size.wide };
      if (weaponOf()) return { low: stand.at.y + 0.2, high: stand.at.y + stand.size.tall, wide: stand.size.wide };
      const o = own();
      if (o) return { low: o.at.y, high: o.at.y + o.top(), wide: o.size.wide };
      if (localOn()) return { low: local.at.y, high: local.at.y + local.size.tall + 0.05, wide: local.size.wide };
      const [low, high, wide] = item.box;
      // With the target dummy out, stand back to see both.
      return dummyOn && !isBoss() ? { low: low - 0.5, high: high + 0.9, wide: 4.4 } : { low, high, wide };
    },
    // The giant's face is twelve times the size of a fighter's.
    near: () => (item.id === "colossus" ? 11 : item.id === "tacet" ? 2.6 : isBoss() ? 1.3 : 0.95),
    elevation: () => own()?.elevation() ?? 0,
    closeUp: () => own()?.closeUp(),
    // Studio v3 N1: "Xoay" on a weapon turns its turntable, not the camera.
    turn: (dt) => !!weaponOf() && stage.book.kit.turntable.turn(dt),
    facing: () => {
      if (inWorkshop) return 0;
      if (own()) return own()!.elevation() ? -0.35 : 0;
      if (apart()) return 0;
      if (item.id === "colossus") return fox()?.colossal.rotation.y ?? 0;
      if (isBoss()) return host.enemy.rotation.y;
      // With the dummy out, three-quarter on: it stands in front of her.
      return host.hero.rotation.y + (dummyOn ? 1.15 : 0);
    },
  };
  // Studio v2 L9: the canvas's box in window px, which is the shell's viewport cell (written by the shell below); the
  // reference video and the rooms are placed in it, and __studio.ui.viewport() gives it (Studio v3 F2 took the old name away).
  const safe = { left: 0, top: 0, right: viewSize().width, bottom: viewSize().height };
  // The subject fills the picture: the canvas, or while fixed steps run or hold the fixed 16:9 frame (apps/studio/replay.ts).
  const cam = studioCamera(host.canvas, subject, () => fixedFrame() ?? viewSize()),
    stage = studioStage(host.scene, host.arena, host.lights);
  // Set up below, once the shell exists.
  let tl: ReturnType<typeof timeline> | null = null;
  // Studio v2 L5: the dock's lanes of the clip's marks (apps/studio/ui/lanes.ts).
  let lanes: ReturnType<typeof timelineLanes> | null = null;
  // Studio v2 A3: the animation viewer's inspector (apps/studio/inspect.ts), set up with the timeline.
  let insp: ReturnType<typeof studioInspect> | null = null;
  let ref: ReturnType<typeof studioRefVideo> | null = null;
  // The effect player (Studio v2 V1, apps/studio/vfx/player.ts): set up with the VFX drawer, ticked from the first frame.
  let vfx: ReturnType<typeof studioVfx> | null = null;
  // Studio v2 A4: the Kỹ năng tab (apps/studio/vfx/skill.ts), set up with the player.
  let skill: ReturnType<typeof skillWorkshop> | null = null;
  let markKey = "";
  let shownSpeed = 1;
  // Fixed steps for the replay check (apps/studio/replay.ts): set up before the shell, used from the first frame.
  const replay = studioReplay(() => vfx?.canvas() ?? host.canvas);
  function each(raw: number) {
    raw = replay.step(raw);
    // Studio v2 A4: the speed curve of the move playing (apps/studio/vfx/skill.ts).
    raw = skill?.each(raw, replay.fixed) ?? raw;
    vfx?.tick(raw, replay.fixed);
    // The fight loop has already applied Mv.slowmo. The Hiyuki stand
    // expects wall seconds plus a rate for animation and audio. Fixed
    // replay supplies its own unscaled step.
    const avatarRate = host.rate();
    const wall = !replay.fixed && avatarRate > 0 ? raw / avatarRate : raw;
    avatar.tick(wall, avatarRate);
    // Tạ Hồi Yến's sword clips run on wall time like HIYUKI; Tuyết Ly and the characters finished in Xưởng nhân vật
    // take the fight's step.
    for (const stand of vrmStands) stand.tick(stand === hoiYen ? wall : raw, avatarRate);
    // Xưởng nhân vật (round A6): the VRM of steps 5-7 runs on wall time; the workshop sets the fight's rate to 0.
    workshopSpot.tick();
    insp?.tick();
    tl?.frame();
    lanes?.frame();
    ref?.frame();
    if (tl && tl.speed !== shownSpeed) {
      // The rows' ½ and ¼ follow the bar's.
      shownSpeed = tl.speed;
      drawFx();
    }
    // Timeline ticks follow the clip and the notes.
    const key = (tl?.clip ?? "") + "|" + (notes?.notes ?? []).map((n) => n.id + n.status).join();
    if (key !== markKey) {
      markKey = key;
      marks();
      tree.counts((id) => (notes?.notes ?? []).filter((n) => n.item === id && n.status !== "done").length);
    }
    perform(Math.min(raw, 1 / 24));
    return raw;
  }
  const frame: PracticeCtx["frame"] = (dt, eye, look, v) => cam.frame(replay.camera(dt), eye, look, v);
  host.view(frame, each);

  // ---- Guide and keys -------------------------------------------------------
  const skills = import.meta.env.DEV ? skillViewer(host.rate) : null;
  const guide = studioGuide();
  const helpButton = document.getElementById("help") as HTMLButtonElement;
  helpButton.title = "Hướng dẫn studio (?)";
  helpButton.setAttribute("aria-label", "Hướng dẫn studio");
  bind(helpButton, "guide.toggle");

  // ---- Shell ----------------------------------------------------------------
  // Studio v2 L4: the docked grid (apps/studio/ui/shell.ts). Which workspace shows which tab is its contract
  // (apps/studio/workspaces.ts, Studio v3 W1); Hiệu năng is in every dock, Số đo and Tham khảo where a clip or a move is studied.
  const sh = studioShell({
    inspector: [
      { id: "Sổ nhân vật" },
      { id: "Rig" },
      { id: "Shader" },
      { id: "Kỹ năng" }, // Studio v2 A4: a move's layers, seed, speed curve and presets (apps/studio/vfx/skill.ts)
      { id: "Hiệu ứng" }, // Studio v2 V4: the picked reference card
      { id: "Âm đang chọn" }, // Studio v3 W5: the sound picked in the Thư viện SFX (apps/studio/sfx/panel.ts)
      // Studio v2 A5: hit-stop, shake, pictures, the QA bundle (apps/studio/qa.ts); the Phòng tập's first tab (Studio v3 W7).
      { id: "Kiểm thử" },
      { id: "Ghi chú" },
      { id: "Tham khảo" },
      { id: "Soi clip" },
    ],
    dock: [
      { id: "Thư viện" }, // Studio v2 V4: the 98 reference cards, under the stage
      { id: "Đo âm" }, // Studio v3 W5: waveform, spectrum and loudness of the sound picked in the Thư viện SFX
      { id: "Dòng thời gian" },
      { id: "Hiệu năng" },
      { id: "Chuyển động" },
      { id: "So sánh" },
      { id: "Số đo" },
      { id: "Hồ sơ" },
    ],
    tabCmd: "ui.show",
    wsCmd: "ws.show",
    panelCmd: "panel.toggle",
    viewport(r) {
      safe.left = r.left;
      safe.top = r.top;
      safe.right = r.right;
      safe.bottom = r.bottom;
    },
  });
  const shell = sh.root;
  const { name: titleName, sub: titleSub } = sh.title;

  // Each row has a kind and a workspace lists only its own kinds (apps/studio/workspaces.ts).
  const tree = itemTree([...ITEMS, ...skillRows], (id) => {
    if (id.startsWith("skill:")) return skills?.show(id.slice(6));
    choose(ITEMS.find((i) => i.id === id)!);
  }, (id) => kindOf(id, BOSSES.includes(id as ItemId)));
  effect(() => tree.only(workspace(sh.ws()).items));
  // Round A3: the Xưởng nhân vật workspace (id `charakuru`, apps/studio/avatar/). Its regions are the shell's (the
  // browser part `charakuru`, the inspector's Bước and Thông tin VRM, the dock's Tiến trình) and its 3D is a spot of the
  // shared stage drawn by this renderer: entering the workspace puts the item away, rests the stage and frames the
  // spot; leaving it brings the item back (choose). Its data is the project's routes (round A2; the default since A7);
  // `?avatars=mock` uses the in-browser mock the tests drive. The old workshop (apps/studio/vrm/, the kit's copied look, dev server only)
  // still opens over the viewport with the command vrm.legacy until A9 removes it; leaving the workspace closes it.
  const tool = studioCharakuru({
    rate: host.rate,
    canvas: host.canvas,
    left: () => sh.box().left,
    leave(to?: string) {
      choose(ITEMS.find((i) => i.id === to) ?? item);
      // Back on the stage: the item is looked at where items are.
      if (sh.ws.peek() === "charakuru") setWorkspace("character");
    },
  });
  function openLegacy() {
    if (!CHARAKURU) return;
    setWorkspace("charakuru");
    tool.show();
  }
  const avatarData = new URLSearchParams(location.search).get("avatars") === "mock" ? mockAvatarApi() : { api: httpAvatarApi(activeProject()), agent: null };
  const workshopShown = computed(() => sh.ws() === "charakuru");
  // Its part of the browser; put in the browser's column below, in the parts' order.
  const avatarSection = h("section", { class: "sh-panel av-browser", data: { pane: "Xưởng nhân vật" } });
  const workshop = avatarWorkshop({
    api: avatarData.api,
    browser: avatarSection,
    panes: { step: sh.tabs.inspector.pane("Bước"), info: sh.tabs.inspector.pane("Thông tin VRM"), progress: sh.tabs.dock.pane("Tiến trình") },
    viewport: sh.viewport,
    shown: workshopShown,
    stage: workshopSpot,
    toast,
    title(name, sub) {
      titleName.textContent = name;
      titleSub.textContent = sub;
    },
    // Round A7: the picture of the view a free request carries (the next drawn frame, apps/studio/qa.ts).
    picture: () => qa.frame(),
  });
  /** __studio.avatar (and, for one round, __studio.charakuru): the workspace, plus the mock's agent for the tests. */
  const avatarApi = Object.assign(workshop, {
    agent: avatarData.agent,
    show: () => setWorkspace("charakuru"),
    hide: () => sh.ws.peek() === "charakuru" && setWorkspace("character"),
  });
  let workshopRate = 1;
  effect(() => {
    const on = workshopShown();
    if (on === inWorkshop) return;
    inWorkshop = on;
    if (on) {
      drop();
      stand.show(null);
      avatar.show(false);
      for (const s of vrmStands) s.show(false);
      local.show(null);
      clean();
      workshopRate = host.rate();
      host.rate(0);
      cam.cut();
    } else {
      // Any way out of the workspace (the Phòng tập's toWs too): the old workshop closes, the item comes back.
      tool.hide();
      host.rate(workshopRate);
      queueMicrotask(() => choose(item));
      // The workshop's spot is far from the fighters': cut back, do not fly (as clean() does for a weapon's).
      cam.cut();
    }
  });

  const hints = h("div", { class: "st-hints" });
  for (const [pic, word] of [["moveHorizontal", "Kéo để xoay"], ["zoomIn", "Cuộn để zoom"]] as const) {
    const s = h("span", null, word);
    s.prepend(icon(pic));
    hints.append(s);
  }

  const bar = h("div", { class: "st-bar" });
  // Each with a short name for a narrow transport row (styles/shell.css picks one by the row's width).
  // Studio v3 N1: the shared stage's preset shots (apps/studio/stagekit/shots.ts).
  const shotButtons = new Map<Shot, HTMLButtonElement>();
  for (const { id: s, label, short } of SHOTS) {
    // No aria-label: the name is the words that show (the long or the short one), the title the full name (Studio v3 F2,
    // axe label-content-name-mismatch: "Mặt" is not in "Chân dung").
    const b = button({ variant: "bare", cmd: "camera.shot", args: s, attrs: { data: { shot: s }, title: label } }, h("span", { class: "st-long" }, label), h("span", { class: "st-short" }, short));
    shotButtons.set(s, b);
    bar.append(b);
  }
  const spin = button({ variant: "bare", cmd: "camera.spin", label: SPIN.label, attrs: { data: { act: "spin" }, title: SPIN.title } }, icon("rotateCw"), h("span", { class: "st-word" }, SPIN.label));
  bar.append(spin);

  // What the regions hold. The old panel's sections move in whole, so their ids
  // and the handlers src/main.ts gave them keep working.
  const paneOf = (name: string, more = "") => h("section", { class: "sh-panel" + more, data: { pane: name } });
  // What is on screen, for the Lab tools' store effects (Studio v2 L3b): a tool shows while its panel is open and its
  // tab is the one selected there.
  const shownSection = (name: string) => {
    const where = sh.tabs.inspector.has(name) ? "inspector" : "dock";
    return computed(() => sh.seen(where)() && sh.tabs[where].now() === name);
  };
  // The subject on stage, as the rig and the comparison read it.
  const onStage = signal("");
  // Studio v3 B3: the old panel is built in code and out of the page (arenas/legacy-game-arena/hud/page.ts): byId().
  const move = (p: HTMLElement, ids: string[]) => {
    for (const id of ids) {
      const n = byId(id);
      if (n) p.append(n);
    }
  };
  vietnamese();
  // Browser: the tree, then the workspace's own list; each workspace's contract names the parts it shows (Studio v3
  // W1). All of them stay in the DOM in every workspace.
  sh.section(tree.root, "tree");
  // Studio v3 W4: the one-row picker of the same items, where a workspace has it in place of the tree (Hoạt ảnh).
  const picker = sh.section(itemPicker({ rows: () => ITEMS, kind: (id) => kindOf(id, BOSSES.includes(id as ItemId)), kinds: () => workspace(sh.ws()).items, now: onStage }), "picker");
  const anim = sh.section(paneOf("Hoạt ảnh"), "clips");
  const fx = sh.section(paneOf("VFX"), "moves");
  // Studio v3 W6: the rooms (the Twin Casts among them) and their panel are the Thư viện VFX's only.
  const libSlot = h("div", { class: "vx-libslot" });
  sh.section(roomBrowser(libSlot), "rooms");
  // Xưởng nhân vật (round A3): the project's characters.
  sh.section(avatarSection, "charakuru");
  // Studio v3 W5: the Thư viện SFX (apps/studio/sfx/panel.ts), its own chunk, loaded the first time its workspace opens.
  const sfxPane = sh.section(h("section", { class: "sh-panel", data: { pane: "Thư viện SFX" } }, h("p", null, "Đang mở thư viện âm…")), "sfx");
  let sfxLoad: Promise<void> | undefined;
  effect(() => {
    if (sh.ws() !== "sfx" || sfxLoad) return;
    sfxLoad = import("./sfx/panel").then(
      (m) => m.sfxLibrary({ browser: sfxPane, inspector: sh.tabs.inspector.pane("Âm đang chọn"), dock: sh.tabs.dock.pane("Đo âm") }),
      (e) => void sfxPane.replaceChildren(h("p", null, "Không mở được thư viện âm: " + (e as Error).message)),
    );
  });
  const fxHead = h("div", { class: "chips st-fxhead" }),
    fxList = h("div", { class: "st-fxlist" }),
    again = button({ variant: "bare", cmd: "fx.again", attrs: { data: { act: "again" } } }, icon("replay"), "Phát lại"),
    target = button({ variant: "bare", cmd: "fx.dummy", attrs: { data: { act: "dummy" }, title: "Đặt Tacet Construct trước mặt làm hình nộm (không đánh trả, không gục)" } }, icon("target"), "Hình nộm");
  fxHead.append(again, target);
  if (skills) fxHead.prepend(button({ variant: "bare", cmd: "skill.show" }, "Skill của tôi"));
  fx.append(fxHead,fxList);
  // "Cảnh" and "Âm thanh" are floating layers: the first hangs from the transport row, the second from the top bar.
  const scene = paneOf("Cảnh");
  // Studio v2 A1: the three arenas (apps/studio/arenas/), keys 1 2 3. Their commands: arena.neutral, arena.ink, arena.legacy.
  // Studio v3 N1: a test backdrop is the Phòng tập's; everywhere the shared stage's two modes, Sáng and Tối (command
  // arena.ground), remembered per workspace. Studio v3 W7: the arena row is in the Phòng tập's browser (below).
  const arenaCommand = (id: string) => "arena." + id.split("-")[0];
  const backdrop = h("div", { class: "chips st-backdrop", role: "group", "aria-label": "Phông thử của Phòng tập" });
  for (const a of stage.book.list) {
    backdrop.append(button({ variant: "bare", cmd: arenaCommand(a.id), attrs: { data: { arena: a.id }, title: `${a.label} (phím ${a.key})` } }, a.label, h("kbd", null, a.key)));
  }
  const stageMode = h("div", { class: "chips st-stagemode", role: "group", "aria-label": "Sân chung" });
  const modeButtons = new Map<StageMode, HTMLButtonElement>();
  for (const m of ["light", "dark"] as const) {
    const b = button({ variant: "bare", cmd: "arena.ground", args: m, attrs: { data: { ground: m }, title: `Sân chung: ${modeLabel(m)}` } }, modeLabel(m));
    modeButtons.set(m, b);
    stageMode.append(b);
  }
  scene.append(stageMode);
  const look = h("div", { class: "chips" });
  move(look, ["mapBloom", "mapQuality"]);
  scene.append(look);
  // Studio v2 L1: "Giảm chớp" (#reduceFlash) is the Studio's too: its row, without the old panel's fold.
  const flashRow = byId("reduceFlash")?.parentElement;
  if (flashRow) scene.append(flashRow);
  // ---- Studio v3 W7: the Phòng tập's browser (apps/studio/arenas/practice-panel.ts) ----------------------------------
  // The Cảnh layer is the stage's only (Sáng / Tối, Bloom, Độ nét, Giảm chớp): the fight's buttons (Cho boss đánh, Đặt
  // lại trận đấu; fight/frame.ts wires them), the way in, the opponent and the arena row are the Phòng tập's. The old
  // boss chips (#bossPick) and Suhsin's empty render row (#foxDebug) stay with the old panel (?qa); "Bảng màu" (#theme)
  // is gone: since R0 Qingxiao keeps her own palette whatever it picked (packages/renderer/theme.ts attune).
  const fightButtons = h("div");
  move(fightButtons, ["test", "reset"]);
  /** The opponent the fight faces when the Phòng tập takes the controls (command practice.opponent). */
  const against = signal<Opponent>("dummy");
  /** "HUD trận đấu": the fight's HUD in the page while the Phòng tập shows (command practice.hud), kept in this browser per project. */
  const HUD_KEY = projectKey("practice");
  const hudShown = signal(((): boolean => {
    try {
      return JSON.parse(localStorage.getItem(HUD_KEY) ?? "{}").hud !== false;
    } catch {
      return true;
    }
  })());
  const fighterItem = ITEMS.find((i) => i.id === "qing")!;
  sh.section(
    practicePanel({
      fighter: fighterItem,
      yen: TA_HOI_YEN,
      onStage,
      opponent: against,
      hud: hudShown,
      shown: computed(() => sh.ws() === "arena"),
      fox: () => host.items.fox,
      backdrop,
      fight: [...fightButtons.children] as HTMLElement[],
    }).root,
    "practice",
  );
  const audio = paneOf("Âm thanh");
  move(audio, ["audioMix"]);
  // Studio v3 B3: what the Studio did not take of the old panel (Qingxiao's kit, an empty Display fold, the old boss
  // chips) goes; the fight's HUD is in the page only in the Phòng tập, and there only with "HUD trận đấu" on (W7).
  byId("panel")?.remove();
  effect(() => hudOnPage(sh.ws() === "arena" && hudShown()));
  const notePane = sh.tabs.inspector.pane("Ghi chú");
  // A video of the original beside the stage or over it, on the clip's frame (plan C1).
  const refPane = sh.tabs.inspector.pane("Tham khảo");
  // The measuring tools (docs/roadmap.md): a tab each, in the dock or (Rig, Shader) in the inspector.
  const labSection = (name: string) => (sh.tabs.inspector.has(name) ? sh.tabs.inspector : sh.tabs.dock).pane(name).appendChild(h("div", { class: "lab-section" }));
  // Long jobs of the Lab (Studio v2 L3b): a bar each, n of N, with "Dừng" (apps/studio/ui/progress.ts), over the dock's tabs.
  sh.tabs.dock.list.after(taskPanel());
  const perf = studioPerf(host.scene, labSection("Hiệu năng"), shownSection("Hiệu năng"));
  const rig = studioRig(host.scene, labSection("Rig"), () => subject.at, () => item.id, shownSection("Rig"), onStage, {
    canvas: host.canvas,
    facing: () => subject.facing(),
    entry: () => characterOf(item.id) ?? local.list().find((m) => m.entry.id === item.id)?.entry,
  });
  // ---- Studio v3 W2: what the item on stage draws, for the Sổ nhân vật, Vật liệu and LOD tabs (apps/studio/characters/) --
  // The model of each kind of item: a weapon's stand, a VRM character's or a local model's spot (without its floor disc),
  // the giant, the boss group (the construct or Suhsin's duel body, whichever shows), else Qingxiao's root.
  const floors = new Set<T.Object3D>([avatar.holder, ...vrmStands.map((s) => s.holder), local.holder]);
  const modelNow = () => {
    const giant = item.id === "colossus" ? fox()?.colossal : undefined;
    const currentStand = own();
    const roots = weaponOf() ? [stand.holder] : currentStand ? [currentStand.holder] : localOn() ? [local.holder] : giant ? [giant] : isBoss() ? [host.enemy] : [host.hero];
    return readModel(roots, (o) => !!o.parent && floors.has(o.parent) && (o as T.Mesh).geometry?.type === "CircleGeometry");
  };
  materialPanel(sh.tabs.inspector.pane("Vật liệu"), { stage: onStage, shown: shownSection("Vật liệu"), model: modelNow });
  lodPanel(sh.tabs.dock.pane("LOD"), { stage: onStage, shown: shownSection("LOD"), model: modelNow });
  // Studio v2 A2: the book of characters, the asset table and the models opened from this machine.
  const chars = characterPanel(sh.tabs.inspector.pane("Sổ nhân vật"), {
    item: () => item.id,
    shown: shownSection("Sổ nhân vật"),
    stage: onStage,
    stand: local,
    model: modelNow,
    rig: () => rig.info(),
    project: made,
    opened(m) {
      const it: Item = { id: m.entry.id as ItemId, group: "Model từ máy", name: m.entry.name, sub: "Trên máy này", box: [0, 1.8, 1.2] };
      ITEMS.push(it);
      tree.add(it);
      choose(it);
    },
    dropping(id) {
      if (item.id === id) choose(ITEMS.find((i) => i.id === "qing")!);
      ITEMS.splice(ITEMS.findIndex((i) => i.id === id), 1);
      tree.remove(id);
    },
  });
  const motion = studioMotion(host.scene, labSection("Chuyển động"), {
    pos: host.pos,
    now: () => nowOf(),
    play: (name) => !!tl?.pick(name),
    inPlace: host.inPlace,
    still: () => tl?.still ?? true,
    // The fighters only: a boss's clips run on its own clock.
    clips: () => (isBoss() || apart() ? [] : host.clips()),
    bones: () => rig.bones(),
    settle() {
      host.preview("idle");
      host.settle();
    },
  });
  const shader = studioShaderLab(host.scene, labSection("Shader"));
  // Ruler in character heights, a measuring line, coverage and lifetime against the reference video (plan C2).
  const measure = studioMeasure(host.scene, host.canvas, labSection("Số đo"), shell, {
    at: () => subject.at,
    key: () => item.id,
    now: () => nowOf(),
    again() {
      if (lastFx) {
        looped = null;
        fresh(lastFx);
        return true;
      }
      return !!tl?.clip && tl.pick(tl.clip);
    },
    ref: () => ref?.info() ?? null,
    setRefTall: (px) => ref?.setTall(px),
    // Studio v3 N1: the shared stage's Tối mode is the dark backdrop the coverage needs (the old arena still counts).
    dark: () => stage.mode === "arena" || stage.key === "neutral-grid:dark",
    goDark: () => (stage.arena === "neutral-grid" ? commands.run("arena.ground", "dark") : setArena("neutral-grid:dark")),
  });
  for (const n of audio.querySelectorAll("details")) n.open = true;

  const noteButton = button({ variant: "bare", cmd: "notes.open", attrs: { class: "st-notebtn", title: "Ghi chú tại khung hình này (N)" } }, icon("pencil"), "Ghi chú");
  // Studio v2 L6: undo and redo (apps/studio/ui/history.ts), Ctrl+Z and Ctrl+Shift+Z; off while there is nothing to take back.
  const undoButton = button({ variant: "bare", cmd: "history.undo", label: "Hoàn tác", attrs: { title: "Hoàn tác (Ctrl+Z)" } }, icon("undo"));
  const redoButton = button({ variant: "bare", cmd: "history.redo", label: "Làm lại", attrs: { title: "Làm lại (Ctrl+Shift+Z)" } }, icon("redo"));
  const historyButtons = () => {
    const { undo, redo } = history.list();
    undoButton.disabled = !undo.length;
    redoButton.disabled = !redo.length;
    undoButton.title = undo.length ? `Hoàn tác: ${undo.at(-1)} (Ctrl+Z)` : "Không còn gì để hoàn tác";
    redoButton.title = redo.length ? `Làm lại: ${redo.at(-1)} (Ctrl+Shift+Z)` : "Không còn gì để làm lại";
  };
  history.watch(historyButtons);
  historyButtons();
  sh.tools.append(undoButton, redoButton, noteButton);
  const tbar = h("div", { class: "st-timeline" });
  // One row: the camera's shots, then the clip's timeline; "Cảnh" hangs from its end.
  tbar.append(bar);
  const sceneButton = button({ variant: "bare", cmd: "ui.toggle", args: "panel:scene", label: "Cảnh", attrs: { class: "sh-tool", title: "Cảnh: sân chung Sáng hoặc Tối, Bloom, Độ nét, Giảm chớp" } }, icon("image"), h("span", { class: "st-word" }, "Cảnh"));
  sh.transport.append(tbar, sceneButton);
  // The Phòng tập's own way in: in the viewport of its workspace (plan section 6, the table's last row).
  sh.viewport.append(button({ variant: "bare", cmd: "practice.enter", attrs: { class: "sh-capture", title: "Bàn phím, chuột và camera cho trận đấu; Esc để trả lại" } }, icon("gamepad"), "Điều khiển trực tiếp"));
  sh.popover({ id: "scene", label: "Cảnh", anchor: sceneButton, side: "above", align: "end" }, scene);
  const audioButton = button({ variant: "bare", cmd: "ui.toggle", args: "panel:audio", label: "Bảng âm lượng", attrs: { class: "sh-tool", title: "Bảng âm lượng" } }, icon("sliders"));
  // Beside #mute, in the corner the page brought (index.html); the layer itself opens under the bar.
  const speaker = sh.corner?.querySelector("#mute");
  if (speaker) speaker.after(audioButton);
  else sh.tools.append(audioButton);
  sh.popover({ id: "audio", label: "Âm thanh", anchor: audioButton, after: speaker ? sh.corner! : undefined, side: "below", align: "end" }, audio);
  sh.status.append(hints, h("div", { class: "sh-keys" }, h("span", null, "F6 sang vùng kế"), h("span", null, "Ctrl+\\ ẩn hoặc hiện các bảng")));
  shell.append(tool.root);
  // The construct's strike playing, for the timeline.
  let strike = "";
  const nowOf = (): { name: string; t?: number; dur?: number } => {
    const a = insp?.now();
    if (a) return a;
    const v = vfx?.now();
    if (v) return v;
    if (weaponOf() || localOn()) return { name: "" };
    if (own()) return own()!.now();
    if (item.id === "tacet") {
      const c = host.clock;
      return c >= 2 ? { name: strike, t: c - 2, dur: 1.25 } : { name: strike || "Idle" };
    }
    if (isBoss()) {
      const h = fox()?.studio.held;
      if (!h) return { name: "Fox_Idle_Float" };
      const c = fox()!.studio.clips(h.giant).find((x) => x.name === h.clip);
      const dur = c?.dur ?? 1;
      return { name: h.clip, t: c?.loop ? h.t % dur : Math.min(h.t, dur), dur };
    }
    return host.clip();
  };
  insp = studioInspect(sh.tabs.inspector.pane("Soi clip"), {
    scene: host.scene,
    tl: () => tl!,
    item: () => item.id,
    key: () => item.id,
    entry: () => characterOf(item.id) ?? local.list().find((m) => m.entry.id === item.id)?.entry,
    clips: () => tl?.list() ?? [],
    bones: () => rig.bones(),
    rate: host.rate,
    now: nowOf,
    motion,
    shown: shownSection("Soi clip"),
  });
  tl = timeline(
    {
      clips: () => {
        if (weaponOf() || localOn()) return [];
        if (own()) return own()!.clips();
        if (item.id === "tacet") return STRIKES;
        if (isBoss()) return insp!.rated(item.id, fox()?.studio.clips(item.id === "colossus") ?? []);
        return grouped(item.id, insp!.rated(item.id, withGameplay(item.id, host.clips())));
      },
      hidden: (name: string) =>
        insp?.clip(name) ??
        vfx?.clip(name) ??
        (own() ? own()!.clips().find((c) => c.name === name) : isBoss() || weaponOf() || localOn() ? undefined : withGameplay(item.id, host.clips()).find((c) => c.name === name)),
      play: (name: string) => {
        if (insp?.play(name)) return;
        if (vfx?.play(name)) return;
        if (weaponOf() || localOn()) return;
        if (own()) {
          own()!.play(name);
          return;
        }
        if (looped) {
          looped = null;
          drawFx();
        }
        if (item.id === "tacet") {
          strike = name;
          host.attack(name === "Strike_Parry");
        } else if (isBoss()) fox()?.studio.pose(name, item.id === "colossus");
        else host.playClip(name);
      },
      now: nowOf,
      seek: (t: number) => {
        if (insp?.seekTime(t)) return;
        if (vfx?.seekTime(t)) return;
        if (weaponOf() || localOn()) return;
        if (own()) return own()!.seek(t);
        if (item.id === "tacet") host.clock = 2 + Math.min(t, 1.13);
        else if (isBoss()) fox()?.studio.seek(t);
        else host.seek(t);
      },
      rate: (r?: number) => insp?.rate(r) ?? vfx?.rate(r) ?? host.rate(r),
      inPlace: (on: boolean) => {
        avatar.inPlace(on);
        for (const stand of vrmStands) stand.inPlace(on);
        if (!isBoss()) host.inPlace(on);
      },
    },
    anim,
    tbar,
  );
  lanes = timelineLanes(sh.tabs.dock.pane("Dòng thời gian"), {
    clip: () => tl?.current ?? null,
    t: () => {
      const n = nowOf();
      return tl?.clip === n.name ? n.t : undefined;
    },
    seek: (t) => tl?.seek(t),
    shown: shownSection("Dòng thời gian"),
    feet: () => insp?.feet() ?? null,
  });
  document.body.append(shell);
  sh.layout();
  // Studio v2 L1: the one key table (apps/studio/ui/keymap.ts). M presses the speaker button, as src/main.ts did.
  // Outside the Phòng tập the fight's keys (E Q F R Shift, WASD, T I X B 4 V Tab, 1 2) reach src/main.ts, which drops them (G5).
  keymap({ lists: ".st-tree, .st-clips, .st-fxlist, .sfx-list, .av-list", dialog: () => guide.shown || notes.writing, modal: () => !!skills?.open, shell });
  const press = (id: string) => document.getElementById(id)?.click();
  commands.add(
    { id: "audio.mute", title: "Tắt hoặc bật tiếng", group: "Âm thanh", keys: ["M"], scope: ["global", "captured"], dialog: true, run: () => press("mute") },
    // Studio v2 L6: undo and redo outside text fields (a text field keeps its own Ctrl+Z).
    {
      id: "history.undo",
      title: "Hoàn tác",
      group: "Sửa",
      keys: ["Ctrl+Z"],
      enabled: () => history.list().undo.length > 0,
      why: () => "chưa có gì để hoàn tác",
      run() {
        const label = history.list().undo.at(-1);
        const ok = history.undo();
        if (ok) toast(`Đã hoàn tác: ${label}`);
        return ok;
      },
    },
    {
      id: "history.redo",
      title: "Làm lại",
      group: "Sửa",
      keys: ["Ctrl+Shift+Z", "Ctrl+Y"],
      enabled: () => history.list().redo.length > 0,
      why: () => "chưa có gì để làm lại",
      run() {
        const label = history.list().redo.at(-1);
        const ok = history.redo();
        if (ok) toast(`Đã làm lại: ${label}`);
        return ok;
      },
    },
    { id: "guide.toggle", title: "Mở hoặc đóng hướng dẫn", group: "Trợ giúp", keys: ["?", "H"], dialog: true, enabled: () => !notes.writing, run: () => guide.toggle() },
    {
      id: "ui.escape",
      title: "Đóng hướng dẫn, ghi chú hoặc lớp nổi đang mở",
      group: "Điều hướng",
      keys: ["Escape"],
      scope: ["global", "text"],
      dialog: true,
      run() {
        if (notes.writing) notes.close();
        else if (guide.shown) guide.close();
        else if (tree.clear()) return;
        else if (tool.shown) {
          if (!tool.escape()) choose(item);
        }
        // Studio v2 L4: Esc closes floating layers only ("Cảnh", "Âm thanh", the browser where it floats); panels stay.
        else if (sh.closeFloating()) return;
        // Nothing floating: the focus goes back to the stage.
        else (document.activeElement as HTMLElement | null)?.blur?.();
      },
    },
    // The Phòng tập (G5): every key is the fight's but Esc (and M, C).
    { id: "practice.leave", title: "Thoát điều khiển", group: "Phòng tập", keys: ["Escape"], scope: "captured", enabled: () => control.captured, run: () => practiceApi.leave() },
    {
      id: "play.replay",
      title: "Phát lại clip hoặc chiêu đang chọn",
      group: "Phát",
      keys: ["R"],
      run() {
        if (tl?.clip) tl.pick(tl.clip);
        else if (lastFx && fxOf().includes(lastFx)) runFx(lastFx);
      },
    },
  );
  ref = studioRefVideo(refPane, shell, {
    now: () => nowOf(),
    stopped: () => tl?.stopped ?? true,
    speed: () => tl?.speed ?? 1,
    safe: () => safe,
  });

  // ---- VFX ------------------------------------------------------------------
  let lastFx: Fx | null = null,
    dummyOn = false,
    // The user's own choice; an entry that needs the target brings it out for itself.
    wanted = false,
    // The entry that plays again and again.
    looped: Fx | null = null;
  function setDummy(on: boolean) {
    if (on === dummyOn) return;
    dummyOn = on;
    host.dummy(on);
    clean();
  }
  // What an entry still has to do, on the game's clock: pausing or slowing it holds these too.
  let queue: { left: number; run: () => void }[] = [],
    strikes: ((raw: number) => boolean) | null = null,
    ran = 0,
    rest = 0;
  const drop = () => {
    queue = [];
    strikes = null;
    looped = null;
  };
  function perform(raw: number) {
    if (!raw) return;
    for (const q of queue) q.left -= raw;
    const due = queue.filter((q) => q.left <= 0);
    queue = queue.filter((q) => q.left > 0);
    for (const q of due) q.run();
    if (strikes && !strikes(raw)) strikes = null;
    if (!looped || looped !== lastFx) return;
    // Again once the move is over and a short rest has passed.
    ran += raw;
    const idle = !queue.length && !strikes && (isBoss() ? host.clock < 1.9 : nowOf().t === undefined);
    rest = idle ? rest + raw : 0;
    if (ran > (looped.lasts ?? 1.6) && rest > 0.6) runFx(looped);
  }
  const fxHost = {
    press: host.press,
    // On the strikes' own clock, not the wall's: hitstop, slow motion or a
    // stalled frame would otherwise lose the last one.
    string(n: number) {
      let last = nowOf().name,
        struck = 0,
        wait = 0,
        knock = 0,
        spent = 0;
      strikes = (raw) => {
        const c = nowOf();
        knock -= raw;
        if (c.t !== undefined && c.name !== last) {
          last = c.name;
          struck++;
          wait = 0.34;
        }
        if (struck >= n || (spent += raw) > 10) return false;
        if (!struck ? knock <= 0 : (c.t ?? 9) >= wait) {
          host.press("attack");
          knock = 0.19;
          wait = (c.t ?? 0) + 0.1;
        }
        return true;
      };
    },
    preview: host.preview,
    entrance: host.entrance,
    foxAttack(name: string, parry: boolean) {
      fox()?.studio.pose(null);
      fox()?.studio.next(name);
      host.attack(parry);
    },
    strike(parry: boolean) {
      // Through the timeline, so its bar follows the strike.
      const keep = looped;
      tl?.pick(parry ? "Strike_Parry" : "Strike_Dodge");
      looped = keep;
    },
    fill: host.fill,
  };
  function runFx(f: Fx): Promise<unknown> {
    // Studio v3 F1: the stage rests in Xưởng nhân vật (and behind the old workshop), so a move asked for there (R, the
    // palette) never ended and its measure ran into the 15 s cap: back to the stage in Nhân vật first, as choosing an
    // item does.
    if (inWorkshop || tool.shown) setWorkspace("character");
    // Studio v3 B2: on a page without the fight, it loads first (behind the cover) and the move plays then.
    if (!apart() && !host.items.fight) return fightFirst().then(() => (host.items.fight ? runFx(f) : undefined));
    if (vfx?.api.room()) void vfx.api.close();
    const again = looped === f;
    drop();
    if (again) looped = f;
    lastFx = f;
    vfx?.ran(f);
    skill?.start(Math.round((f.lasts ?? 1.6) * 60)); // Studio v2 A4: the speed curve runs over the move's source frames
    ran = rest = 0;
    // Every entry starts from the same stance, whatever was played before it.
    if (!isBoss() && !weaponOf()) {
      host.preview("idle");
      host.settle();
      setDummy(wanted || !!f.target);
    }
    // The move plays on its own: no clip held or looped over it. Studio v2 G9c: Suhsin starts each entry from one state,
    // as a fighter does through settle() above, so a replay run is the same twice and on any page.
    if (isBoss()) fox()?.studio.rewind();
    if (isBoss()) fox()?.studio.pose(item.id === "colossus" ? "Colossal_Cradle_Orb" : null, true);
    tl?.reset();
    for (const [at, run] of f.steps)
      if (at) queue.push({ left: at, run: () => run(fxHost) });
      else run(fxHost);
    root.dataset.studioFx = f.id;
    drawFx();
    // Measured until the move is over: nothing queued, no clip of its own.
    return perf.begin(`${item.name} · ${f.name}`, () => !queue.length && !strikes && (isBoss() ? host.clock < 1.9 : nowOf().t === undefined));
  }
  /** Every entry of the item in turn, each measured to its end; a task (n of N, "Dừng" stops after the move playing). */
  async function measureAll() {
    const list = fxOf().filter((f) => f.id !== "hand");
    looped = null;
    const t = startTask("Đo tất cả", list.length);
    try {
      for (const f of list) {
        if (t.signal.aborted) break;
        await runFx(f);
        t.step();
        if (!t.signal.aborted) await new Promise((r) => setTimeout(r, 250));
      }
    } finally {
      t.end();
    }
    return perf.costs.slice(0, t.done.peek()).reverse();
  }
  let measuring = false;
  const measureButton = perf.button("perf.measureAll", "Đo tất cả", "Phát lần lượt mọi chiêu của mục này và đo từng chiêu", () => {
    if (measuring) return;
    measuring = true;
    void measureAll().finally(() => (measuring = false));
  });
  measureButton.prepend(icon("play"));
  lockWhileBusy(measureButton);
  /** A run for the replay check and the baselines: the camera cuts to its framing, so no run inherits the last one's. */
  function fresh(f: Fx) {
    void runFx(f);
    cam.cut();
  }
  /** Play one entry twice in fixed steps and compare the pictures `frames` steps in; `t` (the Compare button's task)
   *  counts the two runs and can stop between them. */
  async function replayCheck(id: string, frames = 45, t?: Task) {
    const f = fxOf().find((x) => x.id === id);
    if (!f) return null;
    looped = null;
    await fightFirst(); // Studio v3 B2
    const one = () => replay.capture(() => fresh(f), frames);
    const a = await one();
    t?.step();
    if (t?.signal.aborted) return null;
    await new Promise((r) => setTimeout(r, 1500));
    const b = await one();
    t?.step();
    return { id, frames, runs: replay.compare(a.frame, b.frame), still: [a.still, b.still] };
  }
  const compare = studioCompare(labSection("So sánh"), shownSection("So sánh"), onStage, replay, {
    entries: () => fxOf().filter((f) => f.id !== "hand").map((f) => ({ id: f.id, name: f.name })),
    item: () => item.id,
    run: (id) => {
      const f = fxOf().find((x) => x.id === id);
      looped = null;
      if (f) fresh(f);
    },
    twice: (id, t) => replayCheck(id, 45, t),
    plan: (id) => movePlan(id),
    state: () => read(),
    heldAt: (id) => (lastFx?.id === id ? replay.heldAt : null),
  });
  perf.button("perf.clear", "Xóa", "Xóa bảng số đo", () => perf.clear());
  perf.button("perf.save", "Tải JSON", "Lưu bảng số đo thành file JSON", () => perf.save());
  function drawFx() {
    fxList.replaceChildren();
    for (const f of fxOf()) {
      const row = h("div", { class: "st-fxrow" }, button({ variant: "bare", cmd: "fx.play", args: f.id, attrs: { class: "st-fx", data: { fx: f.id } } }, h("span", { lang: langOf(f.name) }, f.name), h("em", null, f.how)));
      row.classList.toggle("on", lastFx === f);
      if (!weaponOf()) {
        for (const [r, text, what] of [[0.5, "½", "một nửa"], [0.25, "¼", "một phần tư"]] as const) {
          const on = lastFx === f && tl?.speed === r,
            title = on ? "Về tốc độ thường" : `Phát chậm ${what}`;
          row.append(button({ variant: "bare", cmd: "fx.slow", args: { id: f.id, rate: r }, label: `${f.name}: ${title}`, attrs: { class: "st-mini", data: { slow: r }, title, "aria-pressed": String(on) } }, text));
        }
        const title = looped === f ? "Thôi lặp" : "Lặp liên tục";
        row.append(button({ variant: "bare", cmd: "fx.loop", args: f.id, label: `${f.name}: ${title}`, attrs: { class: "st-mini", data: { loop: f.id }, title, "aria-pressed": String(looped === f) } }, icon("repeat")));
      }
      fxList.append(row);
    }
    if (!fxList.children.length && !avatarOn(item))
      fxList.append(h("p", { class: "st-soon" }, "Mục này không có chiêu riêng."));
    again.disabled = !lastFx || !fxOf().includes(lastFx);
    pressed(target, dummyOn);
    target.disabled = isBoss() || apart();
  }

  // ---- Studio v2 A4: the layers of a move (apps/studio/vfx/layers.ts) ------------------------------------------------
  const moveLayers = skillLayers({
    scene: host.scene,
    shader,
    // The shake's gain is A5's field (studioCtl.shake), written as it is.
    shake: { get: () => host.tuning.shake, set: (v) => void (host.tuning.shake = v) },
  });

  // ---- Effect sources (Studio v2 V1) -------------------------------------------
  vfx = studioVfx({
    scene: host.scene,
    item: () => item.id,
    fx: () => fxOf(),
    // Clips whose effects run on the clip's time: those with hit-stops or effect cues.
    clips: () => avatarOn(item) ? avatar.clips().filter(c => c.name === KATANA_CLIP || c.fps === 60 && !!c.hits)
      : isBoss() || apart() ? [] : withGameplay(item.id, host.clips()).filter((c) => !!c.cues?.length || !!c.stops?.length),
    run: (f) => {
      looped = null;
      fresh(f);
    },
    hold: (f, n) => fightFirst().then(() => replay.holdAt(() => ((looped = null), fresh(f)), n)),
    holding: () => replay.remaining,
    release: () => replay.release(),
    playClip: name => avatarOn(item) ? avatar.play(name) : host.playClip(name),
    seekClip: t => avatarOn(item) ? avatar.seek(t) : host.seek(t),
    at: () => subject.at,
    timeline: () => tl,
    device: () => perf.device,
    grab: () => replay.grab(),
    compare: replay.compare,
    toast,
    rate: host.rate,
    safe: () => safe,
    watch: (s) => perf.watch(s),
    // Studio v2 V4: anchors and the cost meter for the reference cards.
    tip: host.tip,
    hilt: host.hilt,
    bones: () => rig.bones(),
    now: () => ((n) => (n.t === undefined ? null : { t: n.t }))(nowOf()),
    cost: (r) => perf.cost(r),
    layers: moveLayers.layers,
    setLayer: (id, on) => (moveLayers.set(id, on), skill?.sync()),
    toRoom: () => sh.ws.peek() !== "library" && setWorkspace("library"),
  });
  fx.prepend(vfx.root);
  libSlot.append(vfx.libraryPart);
  {
    // Studio v2 A4: the Kỹ năng tab: the move's layers, the blade, the seed, the speed curve and the presets.
    const v = vfx;
    skill = skillWorkshop({
      layers: moveLayers,
      replay,
      shader,
      source() {
        const a = v.api.active();
        return a && a.origin === "game" ? { id: a.id, name: a.name, frames: a.frames } : null;
      },
      changed: () => v.layersChanged(),
      toast,
      pane: sh.tabs.inspector.pane("Kỹ năng"),
    });
    const ks = shownSection("Kỹ năng");
    effect(() => void (ks() && skill?.sync()));
  }
  vfx.library(sh.tabs.dock.pane("Thư viện"), sh.tabs.inspector.pane("Hiệu ứng"), shownSection("Thư viện"));
  // Studio v2 V5: the dock's "Hồ sơ" tab (apps/studio/vfx/dossier.ts), its own chunk, loaded the first time it shows.
  const dossierShown = shownSection("Hồ sơ");
  const stopDossier = effect(() => {
    if (!dossierShown() || !vfx) return;
    queueMicrotask(() => stopDossier());
    const v = vfx;
    void import("./vfx/dossier").then((m) => m.dossier(sh.tabs.dock.pane("Hồ sơ"), {
      shown: dossierShown, item: () => item.id, source: () => v.active, player: v.api, hold: () => tl?.stop(true), draws: () => perf.live(1).calls, perf,
      canvas: () => v.canvas() ?? host.canvas, camera: { state: () => cam.state(), restore: (s) => (cam.restore(s), cam.cut()) }, toast,
    }));
  });

  // ---- State ----------------------------------------------------------------
  function sync() {
    // In Xưởng nhân vật the bar names the character being made (apps/studio/avatar/workspace.ts).
    if (!inWorkshop) {
      titleName.textContent = item.name;
      titleSub.textContent = item.sub;
    }
    document.title = `Vesper Studio · ${item.name}`; // Studio v3 B1: index.html's title until an item is open
    tree.select(item.id);
    for (const [s, b] of shotButtons) pressed(b, s === cam.shot);
    pressed(spin, cam.spin);
    for (const b of backdrop.querySelectorAll<HTMLElement>("[data-arena]")) pressed(b, b.dataset.arena === stage.arena);
    stageMode.hidden = stage.arena !== "neutral-grid";
    for (const [m, b] of modeButtons) pressed(b, stage.book.groundOf === m);
    root.dataset.studioItem = item.id;
    onStage.set(item.id);
    root.dataset.studioShot = cam.shot;
    notes?.refresh();
    marks();
  }
  // Ticks on the timeline where this clip has notes.
  function marks() {
    const c = tl?.clip;
    const times = (notes?.notes ?? []).filter((n) => n.item === item.id && n.clip === c && n.t !== undefined && n.status !== "done").map((n) => n.t!);
    tl?.markers(times);
    lanes?.refresh(times);
  }
  let weaponShown = false;
  /** Show only what the item needs: nothing else stands in the background. */
  function clean() {
    if (control.captured && item.id === TA_HOI_YEN.id) {
      stage.spot(null, 0, null, stand.size.wide);
      return;
    }
    const bare = stage.mode === "studio",
      w = apart();
    // Round A3: Xưởng nhân vật stands on its own spot, high above the fighters as a weapon does in Sáng.
    if (inWorkshop) {
      workshopSpot.lift(bare ? 300 : 0);
      stage.spot(workshopSpot.at, -0.004, null, workshopSpot.size.wide);
      workshopSpot.ground(stage.arena !== "ink-wash-stage");
      return;
    }
    // The colossal stands far back: the duel body would block it.
    host.solo(item.id === "colossus" || (bare && !isBoss() && !dummyOn) || (bare && w));
    // High above the turntable, so nobody stands behind a weapon.
    const y = bare ? 300 : 0;
    // A weapon's stage is far from the fighters': cut, do not fly there.
    if (w !== weaponShown || (w && stand.at.y !== y)) cam.cut();
    if (w) stand.lift(y);
    if (w) avatar.lift(y);
    if (w) for (const stand of vrmStands) stand.lift(y);
    if (w) local.lift(y);
    // Studio v3 N1: the shared stage's floor goes with the subject: a weapon on the turntable, a VRM character or a
    // local model over the disc of its own (4 mm up, so the stage reads the same behind every item); the fighters at the
    // middle. The stage's floor is dark in both modes.
    const disc = !!own() || localOn();
    stage.spot(w ? subject.at : null, disc ? -0.004 : 0, weaponOf() ? stand.holder : null, stand.size.wide);
    const darkFloor = stage.arena !== "ink-wash-stage";
    avatar.ground(darkFloor);
    for (const stand of vrmStands) stand.ground(darkFloor);
    local.ground(darkFloor);
    weaponShown = w;
  }
  /** An arena by its id, its old name ("studio", "arena") or a note's key (apps/studio/stage.ts); false if unknown. */
  function setArena(to: string) {
    if (!stage.set(to)) return false;
    clean();
    sync();
    return true;
  }
  /** The same, by hand (a button, a key, a command): the history takes it back to the arena before (Studio v2 L6). */
  function pickArena(to: string) {
    const was = stage.key;
    if (!setArena(to)) return false;
    const now = stage.key;
    if (now !== was) history.push({ label: `Sân ${stage.book.current.label}`, undo: () => setArena(was), redo: () => setArena(now) });
    remember();
    return true;
  }
  // ---- Studio v3 N1: the shared stage in every workspace (apps/studio/stagekit/) ---------------------------------------
  // Every item opens on the shared stage, in the mode its workspace last had (Sáng, or Tối for the VFX library at first).
  // Only the Phòng tập picks another backdrop (Sân thủy mặc, Đấu trường cũ); leaving it brings the stage back.
  const STAGE_MEMORY = projectKey("stage");
  const stageMemory: Partial<Record<WorkspaceId, string>> = (() => {
    try {
      return JSON.parse(localStorage.getItem(STAGE_MEMORY) ?? "{}") ?? {};
    } catch {
      return {};
    }
  })();
  const knownKey = (k: string) => k === "studio" || k === "arena" || ARENAS.includes(k.split(":")[0] as (typeof ARENAS)[number]);
  /** The key a workspace opens on. */
  function stageFor(ws: WorkspaceId) {
    const k = stageMemory[ws];
    if (k && (ws === "arena" ? knownKey(k) : isStageKey(k))) return k;
    return ws === "library" ? "neutral-grid:dark" : "studio";
  }
  /** What `to` may be here: anything in the Phòng tập, else the stage (in the mode `to` asks, if any). */
  const allowedKey = (to: string) => (sh.ws.peek() === "arena" || isStageKey(to) ? to : stageFor(sh.ws.peek()));
  /** Keep what this workspace shows. */
  function remember() {
    stageMemory[sh.ws.peek()] = stage.key;
    try {
      localStorage.setItem(STAGE_MEMORY, JSON.stringify(stageMemory));
    } catch {
      // A page without storage forgets on reload.
    }
  }
  /** Another workspace, and its stage. */
  function toWs(id: WorkspaceId) {
    if (id !== sh.ws.peek()) remember();
    sh.setWs(id);
    const k = stageFor(id);
    if (stage.key !== k) setArena(k);
  }
  /** Outside the Phòng tập an item stands on the shared stage (choose() cleans up after). */
  function sharedStage() {
    if (sh.ws.peek() !== "arena" && stage.arena !== "neutral-grid") stage.set(stageFor(sh.ws.peek()));
  }
  // ---- end of N1's block ------------------------------------------------------------------------------------------------
  function handOff(to: ItemId, fx: string) {
    choose(ITEMS.find((i) => i.id === to)!);
    setTimeout(() => {
      const f = fxOf().find((x) => x.id === fx);
      if (f) runFx(f);
    }, 600);
  }
  // ---- Studio v2 G9b and G9c: the page's item set (projects/studio-demo/content/items.ts), and loading an item in the page ----------------
  // The page loaded Suhsin only if the item it opened on needed her (G9b). Choosing an item outside that set
  // loads what it needs in the page (G9c): behind a cover over the viewport ("Đang nạp <tên>… n%"), into the slot made at
  // start-up, through the warm gate (packages/core/warm.ts warmObject); the item row, the timeline and the effect list wait
  // until it is done. Nothing here navigates. If the load fails the item is refused as in G9b, with a message whose
  // button opens the page on it.
  /** This page can show the item now: what it needs is loaded (a local model needs nothing). */
  const loaded = (id: string) => covers(host.items, id);
  function refuse(it: Item, url = `${location.origin}${location.pathname}?item=${encodeURIComponent(it.id)}`, why = "chưa nạp ở trang này") {
    toast(`${it.name}${it.group === "Nhân vật" ? "" : " · " + it.sub} ${why}`, { action: { label: "Mở trang có mục này", run: () => location.assign(url) } });
    return new Error(`item ${it.id} is not loaded on this page; open ${url}`);
  }
  /** What the item needs that the page has not loaded. */
  const missing = (id: string): SlotId[] => (["fight", "fox"] as const).filter((k) => needs(id)[k] && !host.items[k]);
  const cover = h("div", { class: "st-loadcover", role: "status", "aria-live": "polite", hidden: true });
  // Its display is written with `hidden` (an inline display would show it through the hidden attribute).
  const showCover = (on: boolean) => {
    cover.hidden = !on;
    cover.style.display = on ? "grid" : "none";
  };
  Object.assign(cover.style, {
    position: "fixed",
    zIndex: "40",
    display: "none",
    placeItems: "center",
    background: "var(--background)",
    color: "var(--foreground)",
    font: "500 14px/1.4 var(--st-font, system-ui)",
    pointerEvents: "auto",
    // Not quite opaque, as the loading screen (apps/studio/boot-screen.ts): what is under it is still composited, so
    // Chrome rasters a layer that shows up behind it (the fight's HUD) before the cover goes, not in the frame after.
    opacity: "0.996",
  });
  document.body.append(cover);
  /** The rows, the timeline and the effect list: inert (no click, no focus, no key) while an item loads. */
  const waits = () => [tree.root, picker, anim, tbar, fxList];
  let bringing: Promise<void> | null = null;
  /** Load the slots `want()` names (asked again when this load's turn comes) behind the cover, `label` on it, then run
   *  `under` while the cover is still up. One load at a time: a second waits. */
  function loadSlots(want: () => SlotId[], label: string, under?: () => Promise<void>): Promise<void> {
    const run = async () => {
      const left = want();
      if (!left.length) return;
      const box = sh.box();
      Object.assign(cover.style, { left: box.left + "px", top: box.top + "px", width: box.right - box.left + "px", height: box.bottom - box.top + "px" });
      cover.textContent = `Đang nạp ${label}… 0%`;
      showCover(true);
      for (const el of waits()) el.inert = true, el.setAttribute("aria-busy", "true");
      try {
        for (const [i, id] of left.entries())
          await host.load(id, (done, total) => {
            cover.textContent = `Đang nạp ${label}… ${Math.round(((i + done / total) / left.length) * 100)}%`;
          });
        await under?.();
      } finally {
        showCover(false);
        for (const el of waits()) el.inert = false, el.removeAttribute("aria-busy");
      }
    };
    const job = (bringing ?? Promise.resolve()).then(run);
    const settled: Promise<void> = job.catch(() => {}).finally(() => {
      if (bringing === settled) bringing = null;
    });
    bringing = settled;
    return job;
  }
  /** Load what `it` needs in the page; resolves once it passed the warm gate. */
  function bring(it: Item, url?: string): Promise<void> {
    if (!missing(it.id).length) return Promise.resolve();
    return loadSlots(() => missing(it.id), it.name).catch((e) => {
      console.warn("in-page load", it.id, e);
      throw refuse(it, url, "không nạp được ở trang này");
    });
  }
  // Studio v3 B2: the fight (apps/studio/arenas/legacy-game-arena/fight/runtime.ts) is a slot too. A page opened on an item
  // that does not need it (/?item=qing) has not loaded it: the Phòng tập, a fighter's move and a boss load it first,
  // behind the same cover ("Đang nạp trận đấu… n%"), through its warm gate. Once in, it stays.
  /** Load the fight in the page if it is not in; `under` runs while the cover is still up (only when it had to load). */
  function needFight(under?: () => Promise<void>): Promise<void> {
    if (host.items.fight) return Promise.resolve();
    return loadSlots(() => (host.items.fight ? [] : ["fight"]), "trận đấu", under).catch((e) => {
      console.warn("in-page load", "fight", e);
      toast("Không nạp được trận đấu ở trang này", { action: { label: "Tải lại trang", run: () => location.reload() } });
      throw e;
    });
  }
  /** Before a move of the item on stage: a fighter's moves run on the fight; a weapon, a VRM character or a local
   *  model's do not. Never rejects (a failed load said so already). */
  const fightFirst = (): Promise<void> => (apart() || host.items.fight ? Promise.resolve() : needFight().catch(() => {}));
  // The Phòng tập and the Kỹ năng VFX play moves: opening either workspace brings the fight in.
  effect(() => {
    const ws = sh.ws();
    if (item.id === TA_HOI_YEN.id && hoiYen.ready && !control.captured) {
      if ((ws === "animation" || ws === "arena") && !tl?.clip) tl?.pick("idle");
      if (ws === "character" && tl?.clip) {
        hoiYen.rest();
        tl.reset();
      }
    }
    if (ws === "arena") void needFight().catch(() => {});
    else if (ws === "vfx") void fightFirst();
  });
  /** choose() for callers that wait: resolves once the item is on stage, loading it in the page first if it must. */
  function pick(it: Item | undefined, openIai = false): Promise<void> {
    if (!it) return Promise.reject(new Error("no such item"));
    if (loaded(it.id)) {
      choose(it, openIai);
      return Promise.resolve();
    }
    return bring(it).then(() => choose(it, openIai));
  }
  /** For the tests: one fixed-step run of an entry of the item on stage, its picture `frames` steps in (the 16:9 frame at
   *  320x180, RGBA in base64) and the held frame's own change, so two pages can be compared with replay.ts's measure. */
  async function replayShot(id: string, frames = 45) {
    const f = fxOf().find((x) => x.id === id);
    if (!f) return null;
    looped = null;
    await fightFirst(); // Studio v3 B2
    const { frame, still } = await replay.capture(() => fresh(f), frames);
    let bin = "";
    for (let i = 0; i < frame.data.length; i += 0x8000) bin += String.fromCharCode(...frame.data.subarray(i, i + 0x8000));
    return { width: frame.width, height: frame.height, data: btoa(bin), still };
  }
  // Studio v2 G9d: moving to an item that does not need what the page loaded in the page gives it back (its geometries,
  // textures, materials and their programs freed, projects/studio-demo/content/items.ts dispose()); choosing it again loads it again through
  // the warm gate, its files from the HTTP cache. What the page loaded at start-up stays, as do Xiao and the core.
  /** The last give-back, for the tests (__studio.released()). */
  let released: ReturnType<StudioHost["release"]> = null;
  function giveBack(it: Item) {
    for (const k of ["fox"] as const) if (!needs(it.id)[k]) released = host.release(k) ?? released;
  }
  // ---- end of G9b, G9c and G9d's block ---------------------------------------------------------------------------------

  function choose(it: Item, openIai = false) {
    if (vfx?.api.room()) void vfx.api.close();
    // Studio v2 G9c: an item the page has not loaded yet loads in the page first; the page never reloads.
    if (!loaded(it.id)) return void pick(it, openIai).catch(() => {});
    // Studio v3 W3: an item asked for in Xưởng nhân vật is looked at in Nhân vật; the workshop closes on the way.
    if (sh.ws.peek() === "charakuru") setWorkspace("character");
    // A move still being played out belongs to the item before.
    drop();
    rig.reset();
    giveBack(it);
    const wasBoss = isBoss();
    sharedStage();
    const w = weaponOf(it);
    stand.show(w ?? null);
    avatar.show(avatarOn(it));
    for (const stand of vrmStands) stand.show(own(it) === stand);
    local.show(localOn(it) ? it.id : null);
    cam.setShot(cam.shot);
    item = it;
    strike = "";
    if (isBoss(it)) {
      host.boss(it.id === "tacet" ? "tacet" : "fox");
      fox()?.studio.pose(it.id === "colossus" ? "Colossal_Cradle_Orb" : null, true);
      clean();
    } else {
      if (wasBoss) {
        fox()?.studio.pose(null);
        host.boss(null);
      }
      if (w || own(it) || localOn(it)) {
        // The weapon (or a VRM character, or a local model) has the shot to itself; the fighter waits at home.
        host.preview("idle");
        clean();
        lastFx = null;
        tl?.reset();
        drawFx();
        sync();
        // Her file loads the first time she is chosen: list her clips once it is in.
        const o = own(it);
        if (o)
          void o.load().then((ok) => {
            if (own() !== o || control.captured) return;
            if (!ok && o === hoiYen) return toast(`Không tải được Tạ Hồi Yến. Trong Dự án, nhập đúng ${TA_HOI_YEN.file}, lưu rồi mở lại.`);
            if (!ok && made.has(it.id)) return toast(`Không tải được VRM của ${it.name}: ${o.error}`, { error: true });
            if (!ok) return toast(`Chưa có file ${o === xueli ? XUELI.url : AVATAR.url}: dựng lại theo docs/production/assets.md`);
            if (o === avatar) vfx?.clipsReady();
            tl?.reset();
            if (openIai && o === avatar && tl?.pick(KATANA_CLIP)) tl.seek(0);
            else if (o !== hoiYen || sh.ws() === "animation" || sh.ws() === "arena") tl?.pick("idle");
          });
        return;
      }
      clean();
      host.preview("idle");
      host.settle();
    }
    tl?.reset();
    lastFx = null;
    dummyOn = wanted && !isBoss();
    if (!isBoss()) host.dummy(dummyOn);
    clean();
    drawFx();
    cam.setShot(cam.shot === "back" ? "back" : cam.shot);
    sync();
  }
  // ---- Notes ----------------------------------------------------------------
  let frozenAt = 1,
    roomAt = 0;
  const notes = studioNotes(
    {
      get canvas() {
        return vfx?.canvas() ?? host.canvas;
      },
      where() {
        const c = nowOf(),
          // The clip's own rate (Studio v2 L5): the frame is counted at it and saved beside it.
          fps = tl?.clip === c.name ? tl.fps : 30;
        return {
          item: item.id,
          itemName: item.name + " · " + item.sub,
          clip: c.name,
          t: c.t !== undefined ? +c.t.toFixed(3) : undefined,
          frame: c.t !== undefined ? Math.round(c.t * fps) : undefined,
          fps: c.t !== undefined ? fps : undefined,
          speed: tl?.speed ?? (frozenAt || host.rate()),
          backdrop: stage.key,
          palette: theme.name,
          camera: cam.state(),
          vfx: vfx?.state() ?? undefined,
          state: read(),
        };
      },
      freeze(on) {
        if (on) {
          frozenAt = host.rate();
          host.rate(0);
          roomAt = vfx?.rate() ?? 0;
          vfx?.rate(0);
        } else {
          host.rate(frozenAt);
          vfx?.rate(roomAt);
          frozenAt = 0;
        }
      },
      known: (id) => ITEMS.some((i) => i.id === id),
      copyLink: (n: Note) => void copyLink(n.state ?? undefined),
      restore(n: Note) {
        const it = ITEMS.find((i) => i.id === n.item);
        // A note about an item that was removed has no view to go back to.
        if (!it) return;
        // Studio v2 L7: a note with the whole state goes back through it; one written before, the old way below.
        if (n.state) return void stateApi.restore(n.state).then(() => toast("Về chỗ ghi chú " + n.id));
        if (it !== item) choose(it);
        if (n.backdrop) setArena(allowedKey(n.backdrop));
        if (n.camera) cam.restore(n.camera as ReturnType<typeof cam.state>);
        if (n.clip && n.clip !== "Idle_Graceful" && (n.clip !== "Idle" || n.t !== undefined) && tl?.pick(n.clip) && n.t !== undefined) tl.seek(n.t);
        // A note written on an effect source (a room's, Studio v2 V2) goes back to it, and its room.
        if (n.vfx) void vfx?.restore(n.vfx);
        sync();
        toast("Về chỗ ghi chú " + n.id);
      },
    },
    notePane,
    // The count of open notes shows on the top bar's button.
    () => noteButton,
  );
  frozenAt = 0;

  // ---- Phòng tập (Studio v2 G5) -------------------------------------------------
  // Its code loads on the first enter, never before.
  let practiceRun: Promise<{ enter(): Promise<void>; leave(): Promise<void>; face(kind: Opponent): void }> | null = null;
  const practiceLoad = () =>
    (practiceRun ??= import("./arenas/legacy-game-arena/fight/practice").then((m) =>
      m.practice({
        host,
        // Its bar takes the transport row while it has the controls.
        shell: sh.transport,
        cam,
        tl: tl!,
        frame,
        each,
        now: nowOf,
        item: () => item.id,
        choose: (id) => choose(ITEMS.find((i) => i.id === id)!),
        looped: () => looped?.id ?? null,
        loop(id) {
          const f = id ? fxOf().find((x) => x.id === id) : undefined;
          drop();
          if (f) {
            looped = f;
            runFx(f);
          } else drawFx();
        },
        sync,
        snapshot: () => read(),
        restore: (s) => stateApi.restore(s),
        against: () => against.peek(),
        async prepareYen() {
          const [ok, { yenFighter }] = await Promise.all([
            hoiYen.load(), import("../../projects/studio-demo/content/practice/ta-hoi-yen"),
          ]);
          if (!ok) {
            toast(`Trong Dự án, nhập đúng ${TA_HOI_YEN.file}, lưu rồi mở lại Tạ Hồi Yến.`);
            return null;
          }
          return () => hoiYen.enterFight(host.hero, host.target, yenFighter);
        },
      }),
    ));
  // Its workspace opens with it; leaving goes back to the one before.
  let wsBack: WorkspaceId | null = null;
  control.on((on) => {
    if (on) {
      wsBack = sh.ws.peek();
      toWs("arena");
      if (item.id === TA_HOI_YEN.id) clean();
    } else if (wsBack) toWs(wsBack);
    sh.capture(on);
  });
  function setWorkspace(id: WorkspaceId) {
    // A room is the Thư viện VFX's (Studio v3 W6): it closes when another workspace opens.
    if (id !== "library" && vfx?.api.room()) void vfx.api.close();
    // The VRM workshop belongs to its workspace (Studio v3 W1).
    if (id !== "charakuru" && tool.shown) tool.hide();
    // Another workspace while the fight has the controls: give them back, then go there.
    if (control.captured && id !== "arena") {
      wsBack = id;
      void practiceApi.leave();
    } else toWs(id);
  }
  const practiceApi = {
    // Studio v3 B2: the fight loads first if the page has not; then the Phòng tập opens while the cover is still up, so
    // what it shows (the HUD) is composited behind the cover before it goes.
    enter: () => {
      let entered = false;
      const go = () => practiceLoad().then((p) => ((entered = true), p.enter()));
      return needFight(() => go().then(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))).then(() => (entered ? undefined : go()));
    },
    leave: () => (control.captured ? practiceLoad().then((p) => p.leave()) : Promise.resolve()),
    on: control.on,
    get captured() {
      return control.captured;
    },
  };

  // ---- Commands (Studio v2 L1) -------------------------------------------------
  // Every button of the shell runs one of these (data-cmd); the timeline, notes and Lab tools add their own.
  // The game's own controls moved in by id keep src/main.ts's handlers: their commands press them.
  const fxById = (id: unknown) => fxOf().find((f) => f.id === id);
  // What __studio.ui and the commands ui.show and ui.toggle open (plan section 6): "ws:<id>", "tab:<inspector tab>",
  // "dock:<dock tab>", "panel:<browser | inspector | dock | scene | audio>". A bare name finds any. The old drawers'
  // ids ("tab:Hoạt ảnh", "tab:VFX", "tab:Cảnh", "tab:Âm thanh", "tab:Lab", "dock:Rig", "dock:Shader") went in Studio v3
  // F2 (v2 L8); a bare "VFX" or "Hoạt ảnh" is still its workspace.
  type Target = { kind: "ws"; id: WorkspaceId } | { kind: "tab"; panel: "inspector" | "dock"; id: string } | { kind: "panel"; id: PanelId } | { kind: "pop"; id: string };
  function panelOf(id: string): Target | null {
    const m = /^(ws|tab|dock|panel):(.+)$/.exec(id);
    if (!m) {
      for (const kind of ["tab", "dock", "panel", "ws"]) {
        const t = panelOf(`${kind}:${id}`);
        if (t) return t;
      }
      const w = WORKSPACES.find((x) => x.label === id);
      return w ? { kind: "ws", id: w.id } : null;
    }
    const name = m[2];
    if (m[1] === "ws") {
      const w = workspaceOf(name);
      return w ? { kind: "ws", id: w } : null;
    }
    if (m[1] === "tab") return sh.tabs.inspector.has(name) ? { kind: "tab", panel: "inspector", id: name } : null;
    if (m[1] === "dock") return sh.tabs.dock.has(name) ? { kind: "tab", panel: "dock", id: name } : null;
    if (name === "browser" || name === "inspector" || name === "dock") return { kind: "panel", id: name };
    return sh.pop(name) ? { kind: "pop", id: name } : null;
  }
  const need = (id: unknown) => {
    const t = panelOf(String(id));
    if (!t) throw new Error("no such panel: " + id);
    return t;
  };
  const isShown = (t: Target) =>
    t.kind === "ws"
      ? sh.ws.peek() === t.id
      : t.kind === "tab"
        ? sh.seen(t.panel).peek() && sh.tabs[t.panel].value() === t.id
        : t.kind === "panel"
          ? sh.seen(t.id).peek()
          : sh.pop(t.id)!.shown;
  /** Open a docked panel; in a window too small for it (the viewport keeps 560 x 360) say so. */
  function openPanel(p: PanelId) {
    sh.open(p, true);
    if (!sh.seen(p).peek()) toast("Cửa sổ quá nhỏ để mở bảng này: viewport cần ít nhất 560 x 360.");
  }
  function showTarget(t: Target) {
    if (t.kind === "ws") setWorkspace(t.id);
    else if (t.kind === "tab") {
      // A tab another workspace has: go to the first one that shows it.
      const where = sh.tabs[t.panel].where(t.id);
      if (where.length && !where.includes(sh.ws.peek())) setWorkspace(where[0]);
      sh.tabs[t.panel].select(t.id);
      openPanel(t.panel);
    } else if (t.kind === "panel") openPanel(t.id);
    else sh.pop(t.id)!.set(true);
  }
  function hideTarget(t: Target) {
    if (t.kind === "ws") return;
    else if (t.kind === "tab") sh.open(t.panel, false);
    else if (t.kind === "panel") sh.open(t.id, false);
    else sh.pop(t.id)!.set(false);
  }
  const game: [id: string, cmd: string][] = [
    ["test", "fight.test"],
    ["reset", "fight.reset"],
    ["mapQuality", "scene.quality"],
    ["mapBloom", "scene.bloom"],
    ["audioMuteBtn", "audio.mixMute"],
    ["reduceFlash", "scene.reduceFlash"],
    ["mute", "audio.mute"],
  ];
  for (const [id, cmd] of game) {
    const n = document.getElementById(id);
    if (n) n.dataset.cmd = cmd;
  }
  commands.add(
    { id: "camera.shot", title: "Góc máy", group: "Camera", run: (s) => (cam.setShot(s as Shot), sync()) },
    { id: "camera.spin", title: "Tự quay vòng", group: "Camera", run: () => ((cam.spin = !cam.spin), sync()) },
    { id: "project.edit", title: "Dự án · Studio Demo", group: "Điều hướng", run: async () => (await import("./project/panel")).openProject(true) },
    { id: "ui.show", title: "Mở workspace, tab, bảng hoặc lớp nổi", group: "Điều hướng", run: (id) => showTarget(need(id)) },
    {
      id: "ui.toggle",
      title: "Mở, hoặc đóng khi đang mở",
      group: "Điều hướng",
      run(id) {
        const t = need(id);
        if (isShown(t)) hideTarget(t);
        else showTarget(t);
      },
    },
    // Studio v2 L4: workspaces (Alt+1 .. Alt+7 since Studio v3 W1), the panels, and F6 between the regions.
    {
      id: "ws.show",
      title: "Mở workspace theo id",
      group: "Điều hướng",
      run(id) {
        const w = workspaceOf(id);
        if (!w) throw new Error("no such workspace: " + id);
        setWorkspace(w);
      },
    },
    // Round A3: the old workshop (apps/studio/vrm/), on the dev server only, until A9 removes it.
    { id: "vrm.legacy", title: "Mở xưởng VRM cũ (chỉ trên máy dev)", group: "Điều hướng", enabled: () => !!CHARAKURU, why: () => "chỉ chạy trên máy dev (npm run dev)", run: () => openLegacy() },
    ...WORKSPACES.map((w, i): Command => ({ id: "ws." + w.id, title: "Workspace " + w.label, group: "Điều hướng", keys: [`Alt+${i + 1}`], scope: ["global", "text"], run: () => setWorkspace(w.id) })),
    { id: "panel.toggle", title: "Hiện hoặc ẩn bảng Danh mục, Thuộc tính hoặc Công cụ đo", group: "Điều hướng", run: (id) => (id === "browser" || id === "inspector" || id === "dock") && (sh.seen(id).peek() ? sh.open(id, false) : openPanel(id)) },
    { id: "panels.toggle", title: "Ẩn hoặc hiện mọi bảng", group: "Điều hướng", keys: ["Ctrl+\\"], scope: ["global", "text"], run: () => sh.bare() },
    { id: "region.next", title: "Sang vùng kế", group: "Điều hướng", keys: ["F6"], scope: ["global", "text"], run: () => sh.focusRegion(1) },
    { id: "region.prev", title: "Về vùng trước", group: "Điều hướng", keys: ["Shift+F6"], scope: ["global", "text"], run: () => sh.focusRegion(-1) },
    {
      id: "fx.play",
      title: "Phát chiêu",
      group: "VFX",
      run(id) {
        const f = fxById(id);
        if (!f) return false;
        looped = null;
        runFx(f);
        return true;
      },
    },
    {
      id: "fx.slow",
      title: "Phát chậm chiêu (½, ¼), bấm lần nữa để về 1x",
      group: "VFX",
      enabled: () => !weaponOf() && fxOf().length > 0,
      why: () => "mục này chưa có chiêu để phát chậm",
      run(a) {
        if (!a || typeof a !== "object" || !("id" in a) || !("rate" in a)) return false;
        const { id, rate } = a, f = fxById(id);
        if (!f || !tl || (rate !== .5 && rate !== .25)) return false;
        const was = tl.speed,
          now = lastFx === f && tl.speed === rate ? 1 : rate;
        tl.setSpeed(now);
        if (now !== was) history.push({ label: `Tốc độ ${now}x`, undo: () => tl?.setSpeed(was), redo: () => tl?.setSpeed(now) });
        runFx(f);
      },
    },
    {
      id: "fx.loop",
      title: "Lặp chiêu liên tục, hoặc thôi lặp",
      group: "VFX",
      enabled: () => !weaponOf(),
      run(id) {
        const f = fxById(id);
        if (!f) return;
        const on = looped !== f;
        looped = on ? f : null;
        if (on) runFx(f);
        else drawFx();
      },
    },
    { id: "fx.again", title: "Phát lại chiêu vừa xem", group: "VFX", enabled: () => !!lastFx && fxOf().includes(lastFx), why: () => "chưa phát chiêu nào của mục này", run: () => lastFx && runFx(lastFx) },
    {
      id: "fx.dummy",
      title: "Đặt hoặc cất hình nộm",
      group: "VFX",
      enabled: () => !isBoss() && !apart(),
      why: () => "chỉ đặt được trước nhân vật",
      run() {
        const flip = () => {
          wanted = !dummyOn;
          setDummy(wanted);
          drawFx();
        };
        flip();
        history.push({ label: dummyOn ? "Đặt hình nộm" : "Cất hình nộm", undo: flip, redo: flip });
      },
    },
    {
      id: "vfx.room.open", title: "Mở phòng thử", group: "VFX",
      async run(id) {
        if (typeof id !== "string" || !ROOMS.some(r => r.id === id && r.ready)) return;
        setWorkspace("library");
        await vfx?.api.open(id);
        if (sh.ws.peek() !== "library") await vfx?.api.close();
      },
    },
    ...casts.map((c): Command => ({
      id: "vfx.cast." + c.id, title: c.title, group: "VFX",
      async run() {
        unlockCastAudio();
        setWorkspace("library");
        await vfx?.api.open(c.id);
        if (sh.ws.peek() !== "library") await vfx?.api.close();
      },
    })),
    { id: "vfx.cast.close", title: "Đóng phòng VFX", group: "VFX", run: () => vfx?.api.close() },
    { id: "vfx.vendor", title: "98 hiệu ứng tham khảo của 00GameDevs trong khung phòng", group: "VFX", run: () => vfx?.api.open("vendor") },
    { id: "skill.show", title: "Skill của tôi (bản chạy trên máy)", group: "VFX", enabled: () => !!skills, run: (id) => skills?.show(id as string | undefined) },
    { id: "scene.backdrop", title: "Nền studio hoặc đấu trường (tên cũ của sân)", group: "Cảnh", run: (b) => (b === "studio" || b === "arena") && pickArena(b) },
    // Studio v3 N1: a test backdrop is the Phòng tập's; elsewhere every item stands on the shared stage.
    ...stage.book.list.map((a) => ({ id: arenaCommand(a.id), title: "Sân " + a.label, group: "Sân", keys: [a.key], enabled: () => sh.ws.peek() === "arena", why: () => "phông thử chỉ chọn trong Phòng tập", run: () => pickArena(a.id) })),
    {
      id: "arena.ground",
      title: "Sân chung: Sáng hoặc Tối",
      group: "Sân",
      enabled: () => stage.arena === "neutral-grid",
      why: () => "chỉ sân chung có hai chế độ",
      run(g) {
        const was = stage.book.groundOf,
          now = g === "light" || g === "dark" ? g : was === "dark" ? "light" : "dark";
        const set = (to: typeof now) => (stage.ground(to), remember(), sync());
        set(now);
        if (now !== was) history.push({ label: "Sân " + modeLabel(now), undo: () => set(was), redo: () => set(now) });
      },
    },
    { id: "practice.enter", title: "Vào Phòng tập (điều khiển trực tiếp)", group: "Phòng tập", run: () => practiceApi.enter() },
    // Studio v3 W7: the opponent is kept from the Phòng tập's browser to the fight; with the controls the fight's, it
    // faces the fight at once (the captured bar's chips run this too). Choosing it loads nothing.
    {
      id: "practice.opponent",
      title: "Chọn đối thủ trong Phòng tập",
      group: "Phòng tập",
      run(kind) {
        if (!isOpponent(kind)) return;
        against.set(kind);
        if (control.captured) return practiceLoad().then((p) => p.face(kind));
      },
    },
    {
      id: "practice.hud",
      title: "Hiện hoặc ẩn HUD trận đấu trong Phòng tập",
      group: "Phòng tập",
      run(on) {
        const now = typeof on === "boolean" ? on : !hudShown.peek();
        hudShown.set(now);
        try {
          localStorage.setItem(HUD_KEY, JSON.stringify({ hud: now }));
        } catch {
          // A browser that keeps nothing: the switch holds for this page.
        }
      },
    },
    { id: "practice.fighter", title: "Đưa Qingxiao lên sân", group: "Phòng tập", run: () => choose(fighterItem) },
    { id: "practice.hoiYen", title: "Đưa Tạ Hồi Yến lên sân", group: "Phòng tập", run: () => choose(ITEMS.find(i => i.id === TA_HOI_YEN.id)!) },
    { id: "fight.test", title: "Cho boss đánh", group: "Phòng tập", run: () => press("test") },
    { id: "fight.reset", title: "Đặt lại trận đấu", group: "Phòng tập", run: () => press("reset") },
    // Độ nét goes round three settings: two more presses take one back. Bloom is undone by pressing it again.
    {
      id: "scene.quality",
      title: "Đổi độ phân giải khung hình",
      group: "Cảnh",
      run() {
        press("mapQuality");
        history.push({ label: "Độ nét", undo: () => (press("mapQuality"), press("mapQuality")), redo: () => press("mapQuality") });
      },
    },
    {
      id: "scene.bloom",
      title: "Bật hoặc tắt Bloom",
      group: "Cảnh",
      run() {
        press("mapBloom");
        history.push({ label: "Bloom", undo: () => press("mapBloom"), redo: () => press("mapBloom") });
      },
    },
    {
      id: "scene.reduceFlash",
      title: "Giảm chớp",
      group: "Cảnh",
      run(on) {
        const box = document.getElementById("reduceFlash") as HTMLInputElement | null;
        if (box && (typeof on !== "boolean" || on !== box.checked)) box.click();
        return box?.checked;
      },
    },
    { id: "audio.mixMute", title: "Tắt hoặc bật tiếng (bảng âm lượng)", group: "Âm thanh", run: () => press("audioMuteBtn") },
  );

  // ---- State round trips and the command palette (Studio v2 L7) -----------------------------------------------------
  // apps/studio/state.ts: what the Studio is (read) and how each part of a state is applied, in its order. The URL, the
  // notes, the baselines and the Phòng tập all go through it.
  const qualityOf = () => {
    const t = document.getElementById("mapQuality")?.textContent ?? "";
    return /75/.test(t) ? "75" : /đầy đủ|Full/.test(t) ? "full" : "auto";
  };
  const bloomOn = () => document.getElementById("mapBloom")?.getAttribute("aria-pressed") !== "false";
  function read(): StudioState {
    const v = vfx?.state() ?? null,
      mine = `game:${item.id}:`,
      move = v?.src.startsWith(mine) ? v.src.slice(mine.length) : null,
      n = nowOf(),
      c = cam.state(),
      clip = !move && tl?.clip ? tl.clip : undefined;
    const s: StudioState = {
      v: 2,
      ws: sh.ws.peek(),
      item: item.id,
      arena: stage.key,
      speed: tl?.speed ?? 1,
      loop: tl?.loop ?? true,
      still: tl?.still ?? false,
      shot: cam.shot,
      cam: [c.yaw, c.pitch, c.zoom],
      // Studio v3 W7: no palette to pick any more (Bảng màu went); the field stays for links and QA bundles.
      pal: theme.name,
      bloom: bloomOn(),
      q: qualityOf(),
      dummy: dummyOn,
    };
    if (clip) {
      s.clip = clip;
      if (n.name === clip && n.t !== undefined) {
        s.t = +n.t.toFixed(4);
        s.fps = tl!.fps;
        if (!tl!.stopped) s.run = true;
      }
    }
    if (move) {
      s.fx = move;
      if (replay.heldAt !== null) s.step = replay.heldAt;
    } else if (v && !/^(clip|game):/.test(v.src)) {
      // A source of its own (a spec, a library room's, a reference): its frame is the clip's `t` above.
      s.src = v.src;
      if (v.outcome !== "hit") s.outcome = v.outcome;
      if (v.cancelAt) s.cancelAt = v.cancelAt;
      if (v.off.length) s.layers = v.off;
    }
    if (v?.room) s.room = { id: v.room.id, state: v.room.state ?? undefined };
    if (sh.seen("inspector").peek()) s.tab = sh.tabs.inspector.value();
    if (sh.seen("dock").peek()) s.dock = sh.tabs.dock.value();
    const held = shader.heldValues();
    if (Object.keys(held).length) s.held = held;
    // Studio v2 A4: the fixed steps' seed, when it is not the default.
    if (replay.seed !== SEED) s.seed = replay.seed;
    return s;
  }
  const panelTab = (where: "inspector" | "dock", id: string | undefined) => {
    if (!id || !sh.tabs[where].has(id)) return false;
    showTarget({ kind: "tab", panel: where, id });
    return true;
  };
  const stateApi = studioState({
    read,
    follow: () => !control.captured,
    apply: {
      ws(s) {
        const w = workspaceOf(s.ws);
        return !!w && (setWorkspace(w), true);
      },
      async item(s) {
        const it = ITEMS.find((i) => i.id === s.item);
        if (!it) return false;
        // An item the page has not loaded (Studio v2 G9c): it loads in the page first. If it cannot, the rest of the
        // state is skipped and the message's button opens the whole state on a page that has it; the page itself stays.
        if (!loaded(it.id))
          try {
            await bring(it, stateApi.link({ ...read(), ...s } as StudioState));
          } catch {
            return "reload";
          }
        if (it !== item) choose(it);
        const o = own(it);
        return o ? await o.load() : true;
      },
      arena: (s) => setArena(allowedKey(s.arena!)),
      // Studio v3 W7: Qingxiao keeps her own palette (packages/renderer/theme.ts attune); an old link's name changes nothing.
      pal: () => true,
      bloom: (s) => (bloomOn() !== s.bloom && press("mapBloom"), bloomOn() === s.bloom),
      q(s) {
        for (let i = 0; i < 3 && qualityOf() !== s.q; i++) press("mapQuality");
        return qualityOf() === s.q;
      },
      dummy(s) {
        if (isBoss() || apart()) return !s.dummy;
        wanted = !!s.dummy;
        setDummy(wanted);
        drawFx();
        return true;
      },
      async src(s) {
        if (!vfx) return false;
        if (!s.src) return s.room ? vfx.api.open(s.room.id, s.room.state) : true;
        return vfx.restore({ src: s.src, frame: null, outcome: s.outcome ?? "hit", cancelAt: s.cancelAt ?? 0, off: s.layers ?? [], room: s.room ? { id: s.room.id, state: s.room.state ?? null } : null });
      },
      clip(s) {
        if (!s.clip || !tl?.pick(s.clip)) return false;
        if (s.t !== undefined) {
          tl.seek(s.t);
          if (s.run) tl.stop(false);
        }
        return true;
      },
      speed: (s) => !!tl && [1, 0.5, 0.25].includes(s.speed!) && (tl.setSpeed(s.speed!), true),
      loop: (s) => !!tl && (tl.setLoop(!!s.loop), true),
      still: (s) => !!tl && (tl.setStill(!!s.still), true),
      async fx(s) {
        const f = fxById(s.fx);
        if (!f) return false;
        looped = null;
        await fightFirst(); // Studio v3 B2
        runFx(f);
        if (s.step === undefined || !vfx) return true;
        // "Back to frame N" of the move's source: plays it again in fixed steps and holds there (apps/studio/vfx).
        await vfx.api.seek(s.step);
        return replay.heldAt === s.step;
      },
      shot: (s) => (cam.setShot(s.shot!), sync(), true),
      cam(s) {
        const [yaw, pitch, zoom] = s.cam!;
        cam.restore({ shot: cam.shot, yaw, pitch, zoom });
        cam.cut();
        return true;
      },
      tab: (s) => panelTab("inspector", s.tab),
      dock: (s) => panelTab("dock", s.dock),
      held: (s) => shader.holdValues(s.held!),
      // Studio v2 A4: the seed of the fixed steps (apps/studio/replay.ts), as the Kỹ năng tab sets it.
      seed: (s) => Number.isInteger(s.seed) && s.seed! >= 0 && ((replay.seed = s.seed!), skill?.sync(), true),
    },
  });
  /** The address of a state (now by default) to the clipboard; said in a message either way. */
  async function copyLink(s?: StudioState) {
    const url = stateApi.link(s);
    try {
      await navigator.clipboard.writeText(url);
      toast("Đã sao chép liên kết");
    } catch {
      toast("Liên kết: " + url);
    }
    return url;
  }
  /** A move's own steps for a baseline (apps/studio/compare.ts): it is scouted once in fixed steps, to its end; its
   *  clips' hits and marks are steps, and so are steps spaced evenly to the end (4 to 8, one about each half second). */
  async function movePlan(id: string) {
    const f = fxById(id);
    if (!f) return [];
    looped = null;
    await fightFirst(); // Studio v3 B2
    const book = () => (isBoss() || apart() ? [] : withGameplay(item.id, host.clips()));
    const marks: number[] = [];
    let clip = "",
      end = 0,
      quiet = 0;
    await replay.scout(
      () => fresh(f),
      (n) => {
        const c = nowOf();
        if (c.t !== undefined && c.name !== clip) {
          clip = c.name;
          const at = n - Math.round(c.t * 60),
            info = book().find((x) => x.name === c.name);
          for (const s of [...(info?.hits ?? []), ...(info?.phases ?? []).map((p) => p[0])]) marks.push(at + Math.round(s * 60));
        }
        const over = !queue.length && !strikes && (isBoss() ? host.clock < 1.9 : c.t === undefined);
        quiet = over ? quiet + 1 : 0;
        if (!over) end = n;
        return n < 8 || quiet < 6;
      },
    );
    end = Math.max(end, 15);
    const steps: number[] = [],
      near = (s: number) => steps.some((x) => Math.abs(x - s) < 4);
    for (const m of marks.sort((a, b) => a - b)) if (m >= 1 && m <= end && !near(m)) steps.push(m);
    const even = Math.min(8, Math.max(4, Math.ceil(end / 30)));
    for (let k = 1; k <= even; k++) {
      const s = Math.round((end * k) / even);
      if (!near(s)) steps.push(s);
    }
    return steps.sort((a, b) => a - b).slice(0, 14);
  }
  // Ctrl+K (apps/studio/ui/palette.ts): every command; those that take an argument list their choices here.
  const commandPalette = palette({ toast });
  const choicesOf = (list: readonly (readonly [unknown, string])[]) => () => list.map(([args, label]) => ({ args, label }));
  offer("camera.shot", choicesOf(SHOTS.map((s) => [s.id, s.label] as const)));
  offer("ws.show", choicesOf(WORKSPACES.map((w) => [w.id, w.label] as const)));
  // Studio v3 F2: the two commands the keyboard could not reach from Ctrl+K, choosing an item and stopping a long job
  // ("Đo tất cả"), with a row per choice.
  offer("item.choose", () => ITEMS.map((i) => ({ args: i.id, label: i.sub ? `${i.name} (${i.sub})` : i.name })));
  offer("task.cancel", () => taskInfo().map((t) => ({ args: t.id, label: t.label })));
  const uiChoices = () => [
    ...WORKSPACES.map((w) => ({ args: "ws:" + w.id, label: "Workspace " + w.label })),
    ...(["inspector", "dock"] as const).flatMap((p) => [...sh.tabs[p].list.querySelectorAll<HTMLElement>("[data-ui]")].map((t) => ({ args: t.dataset.ui!, label: `Tab ${t.dataset.ui!.slice(p === "inspector" ? 4 : 5)}` }))),
    { args: "panel:scene", label: "Lớp Cảnh" },
    { args: "panel:audio", label: "Lớp Âm thanh" },
  ];
  offer("ui.show", uiChoices);
  offer("ui.toggle", uiChoices);
  offer("panel.toggle", choicesOf([["browser", "Danh mục"], ["inspector", "Thuộc tính"], ["dock", "Bảng dưới"]]));
  const moves = () => fxOf().filter((f) => f.id !== "hand");
  offer("fx.play", () => moves().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.loop", () => moves().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.slow", () => moves().flatMap((f) => [0.5, 0.25].map((rate) => ({ args: { id: f.id, rate }, label: `${f.name} ${rate === 0.5 ? "½" : "¼"}` }))));
  offer("scene.backdrop", choicesOf([["studio", "Sân chung"], ["arena", "Đấu trường cũ"]]));
  offer("practice.opponent", () => OPPONENTS.filter(([k]) => k !== "fox" || host.items.fox).map(([args, label]) => ({ args, label })));
  offer("practice.hud", choicesOf([[true, "HUD trận đấu: hiện"], [false, "HUD trận đấu: ẩn"]]));
  offer("play.speed", choicesOf([[1, "1x"], [0.5, "½"], [0.25, "¼"]]));
  offer("clip.play", () => (weaponOf() || localOn() ? [] : own() ? own()!.clips() : item.id === "tacet" ? STRIKES : isBoss() ? (fox()?.studio.clips(item.id === "colossus") ?? []) : withGameplay(item.id, host.clips())).map((c) => ({ args: c.name, label: c.name })));
  commands.add({ id: "link.copy", title: "Sao chép liên kết tới đúng chỗ này", group: "Điều hướng", run: () => copyLink() });
  sh.tools.prepend(
    button({ variant: "bare", cmd: "palette.open", label: "Bảng lệnh", attrs: { title: "Bảng lệnh (Ctrl+K)" } }, icon("command")),
    button({ variant: "bare", cmd: "link.copy", label: "Sao chép liên kết", attrs: { title: "Sao chép liên kết tới đúng chỗ này: mục, clip, frame, sân, camera" } }, icon("link")),
  );

  // The studio opens on the shared stage (Studio v3 N1), in the mode its workspace had, with Qingxiao.
  stage.set(stageFor(sh.ws.peek()));
  // Studio v2 A1: the other arenas and every weapon of the stand compiled now, hidden, so no switch links a program.
  void stage.book.warm([stand.warm()]);
  host.solo(true);
  // Studio v2 L7: the address is read through apps/studio/state.ts; what the page shows before it is applied is the
  // default a link leaves out. The address bar follows the Studio once it is applied.
  const asked = stateApi.parse(),
    first = asked.item ?? null;
  const openIai = import.meta.env.DEV && first === AVATAR.id && new URLSearchParams(location.search).has("iai");
  if (openIai) toWs("animation");
  // Round A8: the project's characters are read each time Nhân vật or Hoạt ảnh opens (a character finished a moment ago
  // in Xưởng nhân vật is there); one asked for by the address is put on stage when the list comes.
  if (first?.startsWith(PROJECT_ITEM) && !ITEMS.some((i) => i.id === first)) wantedItem = first;
  effect(() => {
    const ws = sh.ws();
    if (ws === "character" || ws === "animation") void made.refresh();
  });
  choose(ITEMS.find((i) => i.id === first) ?? ITEMS[0], openIai);
  const defaults = read();
  const applied = stateApi.restore(openIai ? { ...asked, clip: undefined, t: undefined } : asked).then(() => stateApi.start(defaults));
  if (new URLSearchParams(location.search).has("practice")) {
    toWs("arena");
    void applied.then(() => practiceApi.enter());
  }
  else if (first?.startsWith("skill:")) skills?.show(first.slice(6));
  // Studio v2 G9b: __studio.ready, the first item on stage and the address applied; what the page loaded.
  const ready = applied.then(() => ({ item: item.id, set: { ...host.items } }));
  // For tests and tools: version 1 as before but `safe` (tests/contracts/studio-api.json), plus versions 2 and 3 (apps/studio/api.ts).
  Object.assign(window, {
    __studio: studioApi({
      // Studio v2 G9b: a promise, and the page never reloads. Studio v2 G9c: it resolves once the item is on stage,
      // after loading it in the page if it must; it rejects (with the link to a page that has it) if that cannot be done.
      choose: (id: ItemId) => pick(ITEMS.find((i) => i.id === id)),
      ready,
      loaded,
      released: () => released,
      shot: (s: Shot) => (cam.setShot(s), sync()),
      backdrop: (b: Backdrop) => setArena(b),
      // Studio v2 A1: with an id (or an old name), switch; always the arena, its lights and the shader program count.
      arena: Object.assign(
        (id?: string) => {
          if (id !== undefined && !setArena(id)) throw new Error("no such arena: " + id);
          return {
            id: stage.arena,
            key: stage.key,
            ground: stage.book.current.ground,
            ids: ARENAS,
            warm: stage.book.warmed,
            lights: host.lights.types(),
            levels: host.lights.levels(),
            programs: stage.book.programs(),
          };
        },
        { draws: () => stage.book.draws() },
      ),
      fx: (id: string) => {
        const f = fxOf().find((x) => x.id === id);
        if (!f) return false;
        // Studio v3 B2: when the fight has to load first, a promise that settles once the move started.
        if (!apart() && !host.items.fight) return fightFirst().then(() => (void runFx(f), true));
        void runFx(f);
        return true;
      },
      dummy: (on: boolean) => {
        wanted = on;
        setDummy(on);
        drawFx();
      },
      spin: (on: boolean) => ((cam.spin = on), sync()),
      weapon: () => ({ visible: stand.holder.visible, ...stand.size }),
      // Studio v3 N1: the shared stage, for tests/studio-stagekit.mjs.
      stage: () => {
        const kit = stage.book.kit;
        let legacy = 0;
        for (const o of host.arena) if (!(o as T.Light).isLight && o.visible) legacy++;
        return {
          arena: stage.arena,
          mode: kit.mode,
          at: kit.root.position.toArray(),
          visible: kit.root.visible,
          turntable: kit.turntable.on && kit.turntable.plinth.visible,
          legacy,
          palette: kit.palette,
          memory: { ...stageMemory },
        };
      },
      notes,
      tl,
      now: nowOf,
      looped: () => looped?.id ?? null,
      perf: { live: perf.live, costs: () => perf.costs, all: measureAll, busy: () => perf.busy },
      rig,
      // Studio v2 A2: the book of characters (apps/studio/characters/).
      // Round A8: .project, the characters finished in Xưởng nhân vật (refresh, pick, list, probe).
      characters: Object.assign(chars, { project: made }),
      motion,
      // Studio v2 A3: clips at their own rate, bone and foot-lock markers, quick attach (apps/studio/inspect.ts).
      inspect: insp.api,
      shader,
      // Studio v2 L7: grab(), the picture in the 16:9 frame at 320x180, for the link and baseline checks.
      replay: { check: replayCheck, fixed: () => replay.fixed, grab: () => replay.grab(), shot: replayShot },
      vfx: vfx.api,
      compare,
      ref,
      measure,
      // Round A3: Xưởng nhân vật (apps/studio/avatar/workspace.ts). `charakuru` is its old name, kept as an alias for one
      // round (removed in the round after A3); `vrm` is the old workshop of apps/studio/vrm/ until A9 removes it.
      avatar: avatarApi,
      charakuru: avatarApi,
      vrm: tool,
      practice: practiceApi,
      lens: host.lens,
      tip: host.tip,
      view: () => ({
        eye: cam.seen.eye.toArray(),
        target: cam.seen.target.toArray(),
        at: subject.at.toArray(),
        box: subject.box(),
      }),
      state: () => ({
        item: item.id,
        shot: cam.shot,
        backdrop: stage.mode,
        arena: stage.key,
        active: 1, // a version 1 member (tests/contracts/studio-api.json): who was out, 0 Rin or 1 Qingxiao; R0 left only Qingxiao
        cam: cam.state(),
        pos: [+host.pos.x.toFixed(3), +host.pos.z.toFixed(3)],
      }),
    }, {
      kit: () => import("./ui/kit").then((m) => m.kit()), // L3a: the component kit page, its own chunk
      show: (id) => commands.run("ui.show", id).then(() => undefined),
      toggle: (id) => commands.run("ui.toggle", id).then(() => undefined),
      has: (id) => !!panelOf(id),
      // Studio v3 F2: every workspace and every tab the shell has, in the rail's and the tab rows' order.
      list: () => [
        ...WORKSPACES.map((w) => "ws:" + w.id),
        ...sh.tabs.inspector.ids().map((n) => "tab:" + n),
        ...sh.tabs.dock.ids().map((n) => "dock:" + n),
        ...["browser", "inspector", "dock", "scene", "audio"].map((n) => "panel:" + n),
      ],
      viewport: () => new DOMRect(safe.left, safe.top, safe.right - safe.left, safe.bottom - safe.top),
      workspace: () => workspace(sh.ws.peek()),
    }, {
      snapshot: () => read(),
      restore: (s) => stateApi.restore(s),
      link: (s) => stateApi.link(s),
      palette: commandPalette,
    }),
  });

  // ---- Studio v2 A5: the Perf HUD and the testing tools (apps/studio/perfhud.ts, apps/studio/qa.ts) --------------------
  const hud = perfHud(perf, sh.status);
  const qa = studioQa({
    host,
    perf,
    replay,
    canvas: () => vfx?.canvas() ?? host.canvas,
    item: () => item.id,
    now: nowOf,
    fps: () => (tl && tl.clip === nowOf().name ? tl.fps : 30),
    snapshot: () => read(),
    restore: (s) => stateApi.restore(s),
    start: () => {
      looped = null;
      if (lastFx && fxOf().includes(lastFx)) fresh(lastFx);
      else if (tl?.clip) tl.pick(tl.clip);
    },
    attack: () => void fightFirst().then(() => {
      looped = null;
      host.preview("idle");
      host.settle();
      setDummy(true);
      tl?.reset();
      cam.cut();
      host.press("attack");
    }),
    eye: () => cam.seen.eye.toArray(),
    stops: (clip) => withGameplay(item.id, host.clips()).find((c) => c.name === clip)?.stops ?? [],
    pane: sh.tabs.inspector.pane("Kiểm thử"),
    beside: fxHead,
    // Studio v2 A4: the bundle carries the Kỹ năng tab's preset of now and puts it back on.
    presets: () => (skill ? [skill.current()] : []),
    loadPresets: (p) => void skill?.open(JSON.stringify(p[0])),
  });
  Object.assign((window as unknown as { __studio: { perf: object } }).__studio.perf, { memory: perf.memory, hud: hud.state });
  Object.assign((window as unknown as { __studio: object }).__studio, { qa });
  void import("./project/session").then(m => m.resumeProject()).catch(() => toast("Chưa nạp được dữ liệu trên máy. Mở Dự án để thử lại."));

  // ---- Studio v2 A4: the Kỹ năng tab's test handle (apps/studio/vfx/skill.ts) ----------------------------------------
  /** A move played twice in fixed steps, one seed a run, and the pictures `frames` steps in compared. */
  async function seedRuns(id: string, frames: number, seeds: [number, number]) {
    const f = fxOf().find((x) => x.id === id);
    if (!f) return null;
    looped = null;
    await fightFirst(); // Studio v3 B2
    const was = replay.seed,
      out: Awaited<ReturnType<typeof replay.capture>>[] = [];
    try {
      for (const n of seeds) {
        replay.seed = n;
        out.push(await replay.capture(() => fresh(f), frames));
        await new Promise((r) => setTimeout(r, 1500));
      }
    } finally {
      replay.seed = was;
    }
    return { id, frames, seeds, runs: replay.compare(out[0].frame, out[1].frame), still: out.map((o) => o.still) };
  }
  /** A move in fixed steps under the speed curve, held well past its end: the frames the curve took and the count
   *  worked out before (rampSteps), for its `steps` (the source's frames). */
  async function rampRun(id: string) {
    const f = fxOf().find((x) => x.id === id);
    if (!f || !skill) return null;
    looped = null;
    const steps = Math.round((f.lasts ?? 1.6) * 60),
      expected = skill.api.rampSteps(skill.api.ramp(), steps);
    await fightFirst(); // Studio v3 B2
    await replay.holdAt(() => fresh(f), expected + 20);
    const frames = skill.api.lastFrames();
    replay.release();
    return { id, steps, expected, frames };
  }
  if (skill) Object.assign((window as unknown as { __studio: object }).__studio, { skill: { ...skill.api, runs: seedRuns, measure: rampRun } });
}
