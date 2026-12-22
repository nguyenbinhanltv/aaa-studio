/// <reference types="vite/client" />
// The character studio at /studio: the game's engine with a viewer's shell.
// Loaded on demand from src/main.ts (studio-2), so the game itself carries
// none of it. Plan: work/studio/PLAN.md.
import * as T from "three";
import "./styles/tokens.css";
import "./styles/base.css";
// The component kit's look (Studio v2 L3a), for the dialogs, messages and task bars the Studio now uses.
import "./ui/ui.css";
import "./styles/tailwind.css";
import "./studio.css";
import { icon } from "./ui/icons";
import { studioCamera, type Shot, type Subject } from "./camera";
import { isStageKey, studioStage, type Backdrop } from "./stage";
import { modeLabel, type StageMode } from "./stagekit";
import { SHOTS, SPIN, shotOf } from "./stagekit/shots";
import { studioNotes, type Note } from "./notes";
import { timeline } from "./timeline";
import { timelineLanes } from "./ui/lanes";
import type { Fx, FxHost } from "../../packages/project-api/effects";
import { weaponStand } from "./weapons";
import { characterBook } from "./characters/registry";
import { localStand } from "./characters/local";
import { characterPanel } from "./characters/panel";
import { readModel } from "./characters/model";
import { itemPictures } from "./characters/pictures";
import { lodPanel, materialPanel } from "./characters/materials";
import { PROJECT_ITEM, projectCharacters } from "./characters/project";
import { isModelItem, savedModels } from "./characters/saved";
import { studioLook } from "./characters/vrm";
import { connect, modelBytes, resumeProject, watchDocument, type Model } from "./project/session";
import { projectErrorWords } from "./project/errors";
import { followProject } from "./project/follow";
import { resources } from "./project/installed";
import { vrmStand } from "./vrm-stand";
import { studioGuide } from "./guide";
import { showFaults, toast } from "./toast";
import { itemTree } from "./tree";
import { itemPicker } from "./picker";
import { langOf } from "./words";
import { projectControls } from "./controls";
import { studioPerf } from "./perf";
import { perfHud } from "./perfhud";
import { studioQa } from "./qa";
import { studioRig } from "./rig";
import { studioMotion } from "./motion";
import { floorFollow, subjects, type Now, type SubjectKind } from "./subject";
import { studioInspect } from "./inspect";
import { studioShaderLab } from "./shaderlab";
import { SEED, studioReplay } from "./replay";
import { studioCompare } from "./compare";
import { studioRefVideo } from "./refvideo";
import { studioMeasure } from "./measure";
import { avatarStage } from "./avatar/stage";
import { avatarWorkshop } from "./avatar/workspace";
import { httpAvatarApi } from "./avatar/api";
import { mockAvatarApi } from "./avatar/mock";
import { activeProject } from "./project/storage";
import { skillRows, skillViewer } from "./skill-viewer";
import { mode as control } from "./arenas/mode";
import type { PracticeCtx } from "./arenas/practice";
import { isOpponent, practicePanel, type Opponent } from "./arenas/practice-panel";
import { bind, commands, fire, type Command } from "./ui/commands";
import { select } from "./ui/select";
import { report } from "./ui/errors";
import { studioApi } from "./api";
import { keymap, keyText } from "./ui/keymap";
import { studioVfx } from "./vfx/player";
import { skillLayers } from "./vfx/layers";
import { skillWorkshop } from "./vfx/skill";
import { baselineSteps, effectSources, GROUP_NAMES, stepsOf } from "./vfx/sources";

import { h } from "./ui/dom";
import { studioShell, type PanelId } from "./ui/shell";
import { onTheme, THEME_NAMES, themeShown } from "./ui/theme";
import { themeCommands } from "./ui/theme-switch";
import { WORKSPACES, kindOf, workspace, workspaceOf, type WorkspaceId } from "./workspaces";
import { button, TOOL } from "./ui/button";
import { emptyState } from "./ui/bits";
import { computed, effect, every, signal } from "./ui/store";
import { lazyPart } from "./ui/lazy";
import { startTask, taskInfo, type Task } from "./ui/tasks";
import { lockWhileBusy, taskBadge, taskPanel } from "./ui/progress";
import { history } from "./ui/history";
import { pressed } from "./ui/field";
import { fixedArena, studioState, type StudioState } from "./state";
import { offer, palette } from "./ui/palette";
import { finder } from "./finder";
import { fixedFrame, viewSize } from "../../packages/core/view-size"; // Studio v2 L9: the canvas is the viewport cell
import { projectKey } from "./project/storage";
import { markOpened } from "./project/opened";

import type { SceneItem as Item } from "../../packages/project-api/scene";
import type { ProjectSession } from "./project/lifecycle";
import { emptyStand, shellHost, type ShellHost } from "./project/host";
import { workspaceAccess } from "./project/capabilities";
import { projectLink } from "./project/links";
import { renderHooks } from "./renderhooks";
export type StudioHost = ShellHost;
type ItemId = string;
type SlotId = "fight";

/** The shell, on the session's stage (apps/studio/boot.ts). What it offers follows the project's contributions
 *  (docs/architecture/overview.md#project-api): without practice no Phòng tập, fighter or boss; without effects no moves
 *  or rooms; without audio no Thư viện SFX; without characters one row for the stage. */
export function mount(session: ProjectSession) {
  const host = shellHost(session);
  // U4.1: every hook on the scene's draws goes through its registry, in the declared order (apps/studio/renderhooks.ts);
  // the registry leaves with the session and gives the scene its callbacks back.
  const hooks = renderHooks(host.scene);
  session.own(() => hooks.dispose());
  const { characters, practice, effects, environment, audio: sounds } = session.caps;
  // The project's own settings and buttons (its controls capability, apps/studio/controls.ts): elements built here,
  // commands with the project's ids, read again whenever the project says they changed.
  const ctl = projectControls(session.caps.controls);
  session.own(ctl.watch());
  const access = workspaceAccess(session);
  const FX: Record<string, Fx[]> = effects?.moves ?? {};
  const BOSSES = host.bosses;
  const STRIKES = host.boss?.clips ?? [];
  const AVATAR = characters?.showcase;
  const showcaseClip = AVATAR?.clip ?? "";
  const WEAPONS = characters?.equipment?.models ?? [];
  const book = characterBook(characters);
  const characterOf = book.characterOf;
  const OPPONENTS = practice?.opponents ?? [];
  const casts = effects?.casts ?? [];
  const ROOMS = effects?.rooms ?? [];
  const hudOnPage = (on: boolean) => practice?.hud?.(on);
  const root = document.documentElement;
  root.classList.add("studio-shell");
  // U1.1: errors after start-up show as messages (apps/studio/toast.ts, apps/studio/ui/errors.ts).
  const faults = showFaults();
  // The tree's rows: the project's, or one row for its stage when it lists none.
  const ITEMS: Item[] = [...(characters?.items ?? [])];
  if (!ITEMS.length) ITEMS.push({ id: "stage", group: "Sân", name: session.project.name, sub: "Sân trống", box: [0, 1.7, 2.4] });
  const headAt = new T.Vector3();
  let item = ITEMS[0];
  const between = new T.Vector3();
  const isBoss = (it = item) => BOSSES.includes(it.id);
  const weaponOf = (it = item) => (it.id.startsWith("w:") ? WEAPONS.find((w) => "w:" + w.id === it.id) : undefined);
  const stand = weaponStand(host.scene, host.lights.light("stand")!, WEAPONS);
  const avatar = AVATAR ? AVATAR.stand(host.scene, host.lights.light("stand")!) : emptyStand();
  // The project's VRM characters, each on a stand of its own; one that fights in the Phòng tập carries its fighter.
  const fighterOf = new Map((practice?.fighters ?? []).map((f) => [f.id, f]));
  const playable = new Map((characters?.vrms ?? []).map((entry) => [entry.id, { entry, fighter: fighterOf.get(entry.id), stand: vrmStand(host.scene, host.lights.light("stand")!, entry) }]));
  const vrmStands = [...playable.values()].map(f=>f.stand)
  const authored = new Set(vrmStands)
  /** The clip a VRM character stands in: its rig's idle or the clip it opens on (the project's names), else "idle". */
  const restClip = (id: string) => {
    const e = playable.get(id)?.entry;
    return e?.rig?.idle ?? e?.first ?? "idle";
  };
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
      if (item.id === id) choose(ITEMS[0]);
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
  const avatarOn = (it = item) => !!AVATAR && it.id === AVATAR.id;
  // Studio v2 A2: models opened from this machine, on a spot of their own.
  const local = localStand(host.scene, host.lights.light("stand")!);
  // U2.3: the models saved through Tài nguyên, items `model:<id>` (apps/studio/characters/saved.ts): a VRM on a stand of
  // its own, a GLB on the local models' spot with its clips. They come with the project's document (watched below).
  const savedItem = (id: string, name: string, sub: string): Item => ({ id: id as ItemId, group: "Model của dự án", name, sub, box: [0, 1.8, 1.2] });
  const saved = savedModels({
    bytes: (id) => modelBytes(id).then((b) => b.buffer as ArrayBuffer),
    stand(c) {
      const s = vrmStand(host.scene, host.lights.light("stand")!, c);
      vrmStands.push(s);
      floors.add(s.holder);
      return s;
    },
    open: (file, id) => local.open(file, id),
    drop: (id) => void local.drop(id),
    added({ id, name, sub }) {
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) {
        Object.assign(ITEMS[at], { name, sub });
        tree.remove(id);
      } else ITEMS.push(savedItem(id, name, sub));
      tree.add(ITEMS.find((i) => i.id === id)!);
    },
    removed(id) {
      if (item.id === id) choose(ITEMS[0]);
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) ITEMS.splice(at, 1);
      tree.remove(id);
    },
    changed(id) {
      if (item.id === id) queueMicrotask(() => item.id === id && choose(item));
    },
    toast,
  });
  /** The project's document read (once) and the saved models' items brought up to date with the latest one. */
  const documentNow = () =>
    connect().then(
      () => synced,
      () => {},
    );
  /** The saved models' items, the pinned ones left out (a character of the project, found by its SHA-256). */
  async function syncSaved(doc: { state: { models: Model[] }; modelHashes?: Record<string, string> }) {
    const { pins } = await resources();
    saved.sync(doc.state.models.filter((m) => !(doc.modelHashes?.[m.id] && pins[doc.modelHashes[m.id]])));
  }
  const localOn = (it = item) => it.id.startsWith("local:") || saved.glb(it.id);
  // Round A3: Xưởng nhân vật's spot on the shared stage (apps/studio/avatar/stage.ts); while its workspace shows, it is
  // the subject the camera frames and the item is put away (the effect after the shell).
  // U2.7: the VRM of steps 5-7 takes the look the VRM stands give it (apps/studio/characters/vrm.ts).
  const workshopSpot = avatarStage(host.scene, { look: studioLook });
  let inWorkshop = false;
  // UX13: in the Phòng tập with no fighter of the project's on stage the stand-in is the subject: the item is put away
  // (dressRoom(), after clean()), so the stage shows who will fight.
  let inRoom = false;
  /** The stand-in picked while a fighter of the project's is the item (command practice.standIn). */
  const standIn = signal(false);
  /** The target dummy stands in front of the subject (setDummy()). Up here: the Rig tab may ask where the subject is while the Studio still starts. */
  let dummyOn = false;
  const own = (it = item) => avatarOn(it) ? avatar : (playable.get(it.id)?.stand ?? made.stand(it.id) ?? saved.stand(it.id) ?? null);
  /** An item with a spot of its own, away from the fighters: a weapon on its stand a VRM character or a local model. */
  const apart = (it = item) => !!weaponOf(it) || !!own(it) || localOn(it);
  const fxOf = (it = item): Fx[] => FX[it.id] ?? [];
  const subject: Subject = {
    get at() {
      if (inWorkshop) return workshopSpot.at;
      if (inRoom) return host.pos;
      if (weaponOf()) return stand.at;
      if (own()) return own()!.at;
      if (localOn()) return local.at;
      // With the target dummy out, the middle of the two.
      return isBoss() ? host.target : dummyOn ? between.copy(host.pos).lerp(host.target, 0.5) : host.pos;
    },
    head() {
      if (inWorkshop) return workshopSpot.head();
      if (inRoom) return host.head().getWorldPosition(headAt).y;
      if (weaponOf()) return stand.at.y + stand.size.hilt;
      if (own()) return own()!.head() + 0.06;
      if (localOn()) return local.head();
      if (isBoss()) return host.target.y + 2;
      // The fighter's head anchor (the stand-in's is the middle of its head).
      return host.head().getWorldPosition(headAt).y;
    },
    box() {
      if (inWorkshop) return { low: workshopSpot.at.y, high: workshopSpot.at.y + workshopSpot.top(), wide: workshopSpot.size.wide };
      if (inRoom) return { low: 0, high: 1.8, wide: 1.2 };
      if (weaponOf()) return { low: stand.at.y + 0.2, high: stand.at.y + stand.size.tall, wide: stand.size.wide };
      const o = own();
      if (o) return { low: o.at.y, high: o.at.y + o.top(), wide: o.size.wide };
      if (localOn()) return { low: local.at.y, high: local.at.y + local.size.tall + 0.05, wide: local.size.wide };
      const [low, high, wide] = item.box;
      // With the target dummy out, stand back to see both.
      return dummyOn && !isBoss() ? { low: low - 0.5, high: high + 0.9, wide: 4.4 } : { low, high, wide };
    },
    near: () => (isBoss() && !inRoom ? 2.6 : 0.95),
    elevation: () => (inRoom ? 0 : (own()?.elevation() ?? 0)),
    closeUp: () => (inRoom ? undefined : own()?.closeUp()),
    // Studio v3 N1: "Xoay" on a weapon turns its turntable, not the camera.
    turn: (dt) => !inRoom && !!weaponOf() && stage.book.kit.turntable.turn(dt),
    facing: () => {
      if (inWorkshop) return 0;
      if (inRoom) return host.hero.rotation.y;
      if (own()) return own()!.elevation() ? -0.35 : 0;
      if (apart()) return 0;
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
    stage = studioStage(host.scene, host.lights, environment);
  // U2.8: the stage floor under a stand whose clip travels (Tại chỗ off, or a recording of Chuyển động); clean() says
  // where it put the floor, each frame moves it after the root (apps/studio/subject.ts).
  const floorAt = new T.Vector3();
  const follow = floorFollow((at) => stage.book.kit.place(at, -0.004));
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
    sh.playing(!!vfx?.onRow() || (sh.ws.peek() === "arena" && !inRoom));
    // The fight loop has already applied Mv.slowmo. The Hiyuki stand
    // expects wall seconds plus a rate for animation and audio. Fixed
    // replay supplies its own unscaled step.
    const avatarRate = host.rate();
    const wall = !replay.fixed && avatarRate > 0 ? raw / avatarRate : raw;
    avatar.tick(wall, avatarRate);
    // Tạ Hồi Yến's sword clips run on wall time like HIYUKI; the characters finished in Xưởng nhân vật take the
    // fight's step.
    for (const stand of vrmStands) stand.tick(authored.has(stand) ? wall : raw, avatarRate);
    // U2.6: the clip of a GLB on the local models' spot, on the fight's step like the characters above.
    local.tick(raw, avatarRate);
    // Xưởng nhân vật (round A6): the VRM of steps 5-7 runs on wall time; the workshop sets the fight's rate to 0.
    workshopSpot.tick();
    follow.frame(!inRoom && measured.travels() ? measured.root(floorAt) : null);
    insp?.tick();
    // An item put away in the Phòng tập keeps its clip, its move and its place until it is back.
    if (!inRoom || control.captured) tl?.frame();
    lanes?.frame();
    ref?.frame();
    if (tl && tl.speed !== shownSpeed) {
      // The rows' ½ and ¼ follow the bar's.
      shownSpeed = tl.speed;
      drawFx();
    }
    // Timeline ticks follow the clip and the notes.
    const key = (tl?.clip ?? "") + "|" + (notes?.rev ?? 0);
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
  const skills = import.meta.env.DEV && effects?.videos ? skillViewer(host.rate, effects.videos) : null;
  const guide = studioGuide(() => ({ label: workspace(sh.ws.peek()).label, fight: sh.ws.peek() === "arena" }));
  // The guide's button, the Studio's own, in the top bar's corner beside what the project's page brings there.
  const helpButton =
    (document.getElementById("help") as HTMLButtonElement | null) ??
    (document.querySelector<HTMLElement>("body > aside") ?? document.body.appendChild(h("aside"))).appendChild(h("button", { id: "help", type: "button" }, "?"));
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
      { id: "Soi clip" },
      { id: "Tham khảo" },
      { id: "Ghi chú" },
    ],
    dock: [
      { id: "Dòng thời gian" },
      { id: "Hiệu năng" },
      { id: "Chuyển động" },
      { id: "So sánh" },
      { id: "Số đo" },
      { id: "Hồ sơ" },
    ],
    project: session.project.name,
    offers: access.has,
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

  // UX7: the item on stage as Nhân vật's grid shows it: the whole body, seen as the shot has it, with no rig overlay.
  const inCharacter = computed(() => sh.ws() === "character");
  const pictures = itemPictures({
    canvas: host.canvas,
    on: inCharacter,
    now() {
      const c = cam.state(),
        full = shotOf("full");
      if (rig.added() || replay.fixed || c.shot !== "full" || c.zoom !== 1 || Math.abs(c.yaw - full.yaw) > 0.05 || Math.abs(c.pitch - full.pitch) > 0.05) return null;
      const m = modelNow();
      // A model that has just loaded stands in its rest pose until its clip starts: the picture is taken again then.
      return m.meshes ? { id: item.id, key: [item.id, m.triangles, m.textures.length, nowOf().name ? "moves" : "rests"].join("|") } : null;
    },
    show: (id, url) => tree.picture(id, url),
  });
  // Each row has a kind and a workspace lists only its own kinds (apps/studio/workspaces.ts). U2.3: a saved model is a
  // model of this machine's kind, in Nhân vật and Hoạt ảnh (a VRM or a GLB, told once its file is read).
  const itemKind = (id: string) => (isModelItem(id) ? "local" : kindOf(id, BOSSES.includes(id as ItemId)));
  const tree = itemTree([...ITEMS, ...skillRows(effects?.videos)], (id) => {
    if (id.startsWith("skill:")) return skills?.show(id.slice(6));
    choose(ITEMS.find((i) => i.id === id)!);
  }, (id) => itemKind(id), (id) => pictures.of(id));
  // UX7: the grid of pictures where the tree has the browser to itself (Nhân vật).
  effect(() => {
    const w = workspace(sh.ws());
    tree.only(w.items, w.browser.length === 1);
  });
  // Round A3: the Xưởng nhân vật workspace (id `charakuru`, apps/studio/avatar/). Its regions are the shell's (the
  // browser part `charakuru`, the inspector's Bước and Thông tin VRM, the dock's Tiến trình) and its 3D is a spot of the
  // shared stage drawn by this renderer: entering the workspace puts the item away, rests the stage and frames the
  // spot; leaving it brings the item back (choose). Its data is the project's routes (round A2; the default since A7);
  // `?avatars=mock` uses the in-browser mock the tests drive.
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
      // The workshop says it at every poll: write only a change.
      if (titleName.textContent !== name) titleName.textContent = name;
      if (titleSub.textContent !== sub) titleSub.textContent = sub;
    },
    // Round A7: the picture of the view a free request carries (the next drawn frame, apps/studio/qa.ts).
    picture: () => qa.frame(),
  });
  // U4.4 scoped undo (apps/studio/ui/history.ts): an entry belongs to the project, the workspace and the item on stage,
  // or in Xưởng nhân vật the character chosen there. A notice names another place by its workspace, or within this
  // workspace by its item or character.
  const itemName = (s: { ws: string; item: string }) =>
    (s.ws === "charakuru" ? workshop.state().characters.find((c) => c.id === s.item)?.name : ITEMS.find((i) => i.id === s.item)?.name) ?? "mục khác";
  history.scope(
    () => {
      const ws = sh.ws.peek();
      return { project: session.project.id, ws, item: ws === "charakuru" ? (workshop.chosenId() ?? "") : item.id };
    },
    (s, here) => (s.project !== here.project ? "dự án " + s.project : s.ws !== here.ws ? (workspaceOf(s.ws) ? workspace(workspaceOf(s.ws)!).label : s.ws) : itemName(s)),
  );
  effect(() => (sh.ws(), history.moved()));
  /** __studio.avatar: the workspace, plus the mock's agent for the tests. */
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
      // U2.7: the stand key lights the workshop's VRM as it lights the stands of Nhân vật (one look).
      host.lights.light("stand")!.intensity = 2.2;
      clean();
      workshopRate = host.rate();
      host.rate(0);
      cam.cut();
    } else {
      // Any way out of the workspace (the Phòng tập's toWs too): the item comes back.
      host.rate(workshopRate);
      queueMicrotask(() => choose(item));
      // The workshop's spot is far from the fighters': cut back, do not fly (as clean() does for a weapon's).
      cam.cut();
    }
  });

  // Studio v3 N1: the shared stage's preset shots (apps/studio/stagekit/shots.ts), one select (camera.shot) whose options
  // carry [data-shot]. UX5: they lie on the picture they move, at its foot, with Xoay and Cảnh; the transport row is the clip's.
  const shots = select({ size: "sm", label: "Góc máy", look: "min-w-0 rounded-pill pr-7 pl-3", yields: true, options: SHOTS.map((s) => ({ value: s.id, label: s.label })), onChange: (s) => void fire("camera.shot", s) });
  const shotSelect = shots.select;
  shotSelect.dataset.act = "shot";
  shotSelect.title = "Góc máy";
  for (const o of shotSelect.options) o.dataset.shot = o.value;
  const spin = button({ variant: "bare", cmd: "camera.spin", label: SPIN.label, attrs: { class: TOOL, data: { act: "spin" }, title: SPIN.title } }, icon("rotateCw"));
  const sceneButton = button({ variant: "bare", cmd: "ui.toggle", args: "panel:scene", label: "Cảnh", attrs: { class: TOOL, title: "Cảnh: sân chung Sáng hoặc Tối, Bloom, Độ nét, Giảm chớp" } }, icon("image"));
  const camera = h(
    "div",
    {
      class: "sh-camera pointer-events-auto absolute right-2 bottom-2 flex items-center gap-1 rounded-pill border border-solid border-line bg-panel p-1 shadow-float",
      role: "group",
      "aria-label": "Góc máy và cảnh",
      data: { ui: "camera" },
    },
    shots.root,
    spin,
    sceneButton,
  );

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
  // U2.2: bumped when the item's effect sources change after it is on stage (HIYUKI's takes come once her file is in).
  const sourcesRev = signal(0);
  // Browser: the tree, then the workspace's own list; each workspace's contract names the parts it shows (Studio v3
  // W1). All of them stay in the DOM in every workspace.
  sh.section(tree.root, "tree");
  // Studio v3 W4: the one-row picker of the same items, where a workspace has it in place of the tree (Hoạt ảnh).
  const picker = sh.section(itemPicker({ rows: () => ITEMS, kind: (id) => itemKind(id), kinds: () => workspace(sh.ws()).items, now: onStage }), "picker");
  const anim = sh.section(paneOf("Hoạt ảnh"), "clips");
  const fx = sh.section(paneOf("VFX"), "moves");
  const hints = h("div", { class: "st-hints [.pf-open_&]:hidden" });
  for (const [pic, word] of [["moveHorizontal", "Kéo để xoay"], ["zoomIn", "Cuộn để zoom"]] as const) {
    const s = h("span", null, word);
    s.prepend(icon(pic));
    hints.append(s);
  }

  // Studio v3 W6, UX11: the Thư viện VFX: its groups here, the grid of effects and rooms in the main region.
  const libGroups = sh.section(h("section", { class: "sh-panel", data: { pane: "Thư viện VFX" } }), "rooms");
  const libBack = button({ variant: "secondary", size: "sm", cmd: "lib.grid", attrs: { class: "sh-back pointer-events-auto absolute top-3 left-3 z-2 shadow-float", title: "Đóng hiệu ứng đang xem và về lưới" } }, icon("grid"), "Về lưới");
  sh.over(libBack);
  effect(() => {
    libBack.hidden = sh.ws() !== "library" || sh.mainNow() !== null;
    // The pointer turns and zooms the picture only while the picture shows.
    hints.hidden = sh.mainNow() !== null;
  });
  // Xưởng nhân vật (round A3): the project's characters.
  sh.section(avatarSection, "charakuru");
  // Studio v3 W5: the Thư viện SFX (apps/studio/sfx/panel.ts), its own chunk, loaded the first time its workspace opens;
  // U1.2: with Thử lại when it does not load (apps/studio/ui/lazy.ts).
  const sfxPane = sh.section(h("section", { class: "sh-panel", data: { pane: "Thư viện SFX" } }), "sfx");
  const sfxMain = sh.main("sfx", "Âm đang chọn");
  const sfxPart = lazyPart({
    pane: sfxPane,
    shown: computed(() => sh.ws() === "sfx"),
    what: "thư viện âm",
    cmd: "sfx.load",
    group: "Thư viện SFX",
    // The project's library (its audio capability) comes with the panel's chunk.
    load: () =>
      (sounds ? Promise.all([import("./sfx/panel"), sounds.sounds()]) : Promise.reject(new Error("dự án không có âm thanh"))).then(([m, library]) =>
        m.sfxLibrary({ browser: sfxPane, inspector: sh.tabs.inspector.pane("Âm đang chọn"), main: sfxMain, library, shown: () => sh.ws.peek() === "sfx", own: session.own }),
      ),
  });
  const fxHead = h("div", { class: "chips st-fxhead" }),
    fxList = h("div", { class: "st-fxlist my-2 flex flex-col gap-2" }),
    again = button({ variant: "bare", cmd: "fx.again", attrs: { data: { act: "again" } } }, icon("replay"), "Phát lại"),
    target = button({ variant: "bare", cmd: "fx.dummy", attrs: { data: { act: "dummy" }, title: "Đặt hình nộm trước mặt (không đánh trả, không gục)" } }, icon("target"), "Hình nộm");
  fxHead.append(again, target);
  if (skills) fxHead.prepend(button({ variant: "bare", cmd: "skill.show" }, "Skill của tôi"));
  fx.append(fxHead,fxList);
  // "Cảnh" and "Âm thanh" are floating layers: the first hangs from the camera's bar on the picture, the second from the top bar.
  const scene = paneOf("Cảnh");
  // Studio v2 A1: the three arenas (apps/studio/arenas/), keys 1 2 3. Their commands: arena.neutral, arena.ink, arena.legacy.
  // Studio v3 N1: a test backdrop is the Phòng tập's; everywhere the shared stage's two modes, Sáng and Tối (command
  // arena.ground), remembered per workspace. Studio v3 W7: the arena row is in the Phòng tập's browser (below).
  const arenaCommand = (id: string) => "arena." + id.split("-")[0];
  const backdrop = h("div", { class: "chips st-backdrop", role: "group", "aria-label": "Phông thử của Phòng tập" });
  for (const a of stage.book.list) {
    backdrop.append(button({ variant: "bare", cmd: arenaCommand(a.id), attrs: { data: { arena: a.id }, title: `${a.label} (phím ${a.key})` } }, a.label, h("kbd", { class: "ml-1.5 inline-block px-1 align-[1px] font-mono text-xs text-dim [.on>&]:text-current" }, a.key)));
  }
  const stageMode = h("div", { class: "chips st-stagemode", role: "group", "aria-label": "Sân chung" });
  const modeButtons = new Map<StageMode, HTMLButtonElement>();
  for (const m of ["light", "dark"] as const) {
    const b = button({ variant: "bare", cmd: "arena.ground", args: m, attrs: { data: { ground: m }, title: `Sân chung: ${modeLabel(m)}` } }, modeLabel(m));
    modeButtons.set(m, b);
    stageMode.append(b);
  }
  // UX14: the stage takes the interface's theme (off by default).
  const FOLLOW = projectKey("stageTheme");
  const follows = signal((() => {
    try {
      return localStorage.getItem(FOLLOW) === "1";
    } catch {
      return false;
    }
  })());
  const followButton = button({ variant: "bare", cmd: "arena.follow", attrs: { title: "Phông theo giao diện: Sáng khi giao diện sáng, Tối khi giao diện tối" } }, "Theo giao diện");
  stageMode.append(followButton);
  scene.append(stageMode);
  // The project's scene controls (Studio Demo: Bloom, Độ nét, Giảm chớp), the buttons in a row of chips.
  scene.append(...ctl.place("scene", { chips: true }));
  // ---- Studio v3 W7: the Phòng tập's browser (apps/studio/arenas/practice-panel.ts) ----------------------------------
  // The Cảnh layer is the stage's only (Sáng / Tối and the project's scene controls): the project's practice controls
  // (Studio Demo: Cho boss đánh, Đặt lại trận đấu), the way in, the opponent and the arena row are the Phòng tập's.
  /** The opponent the fight faces when the Phòng tập takes the controls (command practice.opponent). */
  const ROOM_KEY = projectKey("practice");
  const roomKept: { hud?: unknown; opponent?: unknown } = (() => {
    try {
      return JSON.parse(localStorage.getItem(ROOM_KEY) ?? "{}") ?? {};
    } catch {
      return {};
    }
  })();
  const against = signal<Opponent>(isOpponent(OPPONENTS, roomKept.opponent) ? roomKept.opponent : (practice?.opponent ?? OPPONENTS[0]?.[0] ?? ""));
  /** "HUD trận đấu": the fight's HUD in the page while the Phòng tập shows (command practice.hud). */
  const hudShown = signal(roomKept.hud !== false);
  /** The opponent and the HUD switch are kept in this browser per project. */
  const keepRoom = () => {
    try {
      localStorage.setItem(ROOM_KEY, JSON.stringify({ hud: hudShown.peek(), opponent: against.peek() }));
    } catch {
      // A browser that keeps nothing: they hold for this page.
    }
  };
  const roomFighter = computed(() => (!standIn() && fighterOf.has(onStage()) ? onStage() : ""));
  sh.section(
    practicePanel({
      // The stand-in (projects/studio-demo/content/practice/stand-in.ts) until a new fighter is built; Tạ Hồi Yến fights
      // as herself when she is on stage.
      standIn: practice?.standIn ?? { name: "Đấu thủ tạm", sub: "Chưa có chiêu" },
      fighters: practice?.fighters ?? [],
      opponents: OPPONENTS,
      fighter: roomFighter,
      opponent: against,
      hud: hudShown,
      picture: (id) => pictures.of(id),
      shown: computed(() => sh.ws() === "arena"),
      backdrop,
      fight: ctl.place("practice"),
    }).root,
    "practice",
  );
  const audio = paneOf("Âm lượng");
  audio.append(...ctl.place("audio"));
  // The fight's HUD is in the page only in the Phòng tập, and there only with "HUD trận đấu" on (W7).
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
    entry: () => characterOf(item.id) ?? local.entry(item.id),
  });
  // ---- Studio v3 W2: what the item on stage draws, for the Sổ nhân vật, Vật liệu and LOD tabs (apps/studio/characters/) --
  // The model of each kind of item: a weapon's stand, a VRM character's or a local model's spot (without its floor disc),
  // the boss group (the construct), else the fighter's root.
  const floors = new Set<T.Object3D>([avatar.holder, ...vrmStands.map((s) => s.holder), local.holder]);
  const modelRoots = () => {
    const currentStand = own();
    return weaponOf() ? [stand.holder] : currentStand ? [currentStand.holder] : localOn() ? [local.holder] : isBoss() ? [host.enemy] : [host.hero];
  };
  const isDisc = (o: T.Object3D) => !!o.parent && floors.has(o.parent) && (o as T.Mesh).geometry?.type === "CircleGeometry";
  const modelNow = () => readModel(modelRoots(), isDisc);
  // UX7: Khung xương and Wireframe on the picture in Nhân vật, while the item there has a skeleton; in another workspace
  // too when one was left on, so there is always a way to turn it off.
  sh.viewport.append(rig.bar);
  const rigBar = () => {
    const off = !(inCharacter.peek() || rig.on()) || !modelNow().bones;
    if (rig.bar.hidden !== off) rig.bar.hidden = off;
  };
  effect(() => {
    inCharacter();
    onStage();
    rigBar();
  });
  every(inCharacter, rigBar);
  materialPanel(sh.tabs.inspector.pane("Vật liệu"), { stage: onStage, shown: shownSection("Vật liệu"), model: modelNow });
  lodPanel(sh.tabs.dock.pane("LOD"), { stage: onStage, shown: shownSection("LOD"), model: modelNow });
  // Studio v2 A2: the book of characters, the asset table and the models opened from this machine.
  const bookRev = signal(0);
  effect(() => {
    made.rev();
    saved.rev();
    bookRev.set(bookRev.peek() + 1);
  });
  const chars = characterPanel(sh.tabs.inspector.pane("Sổ nhân vật"), {
    item: () => item.id,
    shown: shownSection("Sổ nhân vật"),
    stage: onStage,
    stand: local,
    model: modelNow,
    rig: () => rig.info(),
    // U2.3: the saved models are in the book too, beside the characters finished in Xưởng nhân vật.
    project: { ...made, rev: bookRev, entries: () => [...made.entries(), ...saved.entries()] },
    book,
    opened(m) {
      const it: Item = { id: m.entry.id as ItemId, group: "Model từ máy", name: m.entry.name, sub: "Trên máy này", box: [0, 1.8, 1.2] };
      ITEMS.push(it);
      tree.add(it);
      choose(it);
    },
    dropping(id) {
      if (item.id === id) choose(ITEMS[0]);
      ITEMS.splice(ITEMS.findIndex((i) => i.id === id), 1);
      tree.remove(id);
    },
  });
  // ---- U2.1: the subject of the timeline and the measuring tools (apps/studio/subject.ts) ------------------------
  // One kind per item kind, first match wins: a prop on its spot (a weapon, a local model), a VRM stand (HIYUKI, Tạ Hồi
  // Yến, avatar:*), the boss, the fighter. An attached clip (Soi clip) and an effect's own clip borrow the bar in front.
  const IDLE: Now = { name: "" };
  /** A clip picked on the bar ends the move playing again and again. */
  const unloop = () => {
    if (!looped) return;
    looped = null;
    drawFx();
  };
  // U2.6: a model from this machine or a saved GLB plays its own clips on the editor's mixer (characters/mixer.ts);
  // its root moves with a clip's root motion while "Tại chỗ" is off, and the floor follows it.
  const modelKind: SubjectKind = {
    kind: "model",
    on: () => localOn(),
    root: (out) => local.root(out),
    travels: true,
    clips: () => local.clips(),
    now: () => local.now(),
    play: (name) => local.play(name),
    seek: (t) => local.seek(t),
    inPlace: (on) => local.inPlace(on),
    settle: () => local.settle(),
  };
  const propKind: SubjectKind = {
    kind: "prop",
    on: () => !!weaponOf(),
    root: (out) => out.copy(stand.at),
    travels: false,
    clips: () => [],
    now: () => IDLE,
    play() {},
    seek() {},
    inPlace() {},
    settle() {},
  };
  const standKind: SubjectKind = {
    kind: "stand",
    on: () => !!own(),
    root: (out) => out.copy(own()!.at),
    travels: true,
    clips: () => own()!.clips(),
    now: () => own()!.now(),
    play: (name) => void own()!.play(name),
    seek: (t) => own()!.seek(t),
    inPlace(on) {
      avatar.inPlace(on);
      for (const s of vrmStands) s.inPlace(on);
    },
    // Each play starts a stand's clip from its first frame; Tạ Hồi Yến's sword player goes back to her stance.
    settle() {
      const o = own();
      if (o && "rest" in o) o.rest();
    },
  };
  const bossKind: SubjectKind = {
    kind: "boss",
    on: () => isBoss(),
    root: (out) => out.copy(host.target),
    travels: false,
    clips: () => STRIKES,
    // The boss's attack clock is the practice capability's (PracticeBoss): its project keeps the timing.
    now: () => host.boss!.now(),
    play(name) {
      unloop();
      host.boss!.play(name);
    },
    seek: (t) => host.boss!.seek(t),
    inPlace() {},
    settle() {},
  };
  const fighterKind: SubjectKind = {
    kind: "fighter",
    on: () => true,
    root: (out) => out.copy(host.pos),
    // The fighters stand in the middle of the stage, which keeps its floor.
    travels: false,
    clips: () => insp?.rated(item.id, host.clips()) ?? host.clips(),
    now: () => host.clip(),
    play(name) {
      unloop();
      host.playClip(name);
    },
    seek: (t) => host.seek(t),
    inPlace(on) {
      if (!isBoss()) host.inPlace(on);
    },
    settle() {
      host.stance();
      host.settle();
    },
  };
  const measured = subjects({ kinds: [modelKind, propKind, standKind, bossKind, fighterKind], clocks: [() => insp, () => vfx], rate: host.rate, bones: () => rig.bones() });
  const nowOf = (): Now => measured.now();
  const motion = studioMotion(host.scene, labSection("Chuyển động"), {
    root: (out) => measured.root(out),
    feet: () => measured.feet(),
    now: nowOf,
    play: (name) => !!tl?.pick(name),
    inPlace: (on) => measured.inPlace(on),
    still: () => tl?.still ?? true,
    clips: () => measured.clips(),
    settle: () => measured.settle(),
  });
  const shader = studioShaderLab(host.scene, labSection("Shader"), {
    shown: shownSection("Shader"),
    // Held: the bar is stopped, or "back to frame N" has the fight.
    held: () => !!tl?.clip && (tl.stopped || vfx?.api.held() !== null),
    playing: () => !!tl?.clip,
    where: () => `${item.id}|${tl?.clip}|${nowOf().t?.toFixed(3)}|${vfx?.api.held() ?? ""}`,
  });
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

  const noteButton = button({ variant: "secondary", cmd: "notes.open", attrs: { class: "st-notebtn ml-2", title: "Ghi chú tại khung hình này (N)" } }, icon("pencil"), "Ghi chú");
  // Studio v2 L6: undo and redo (apps/studio/ui/history.ts), Ctrl+Z and Ctrl+Shift+Z; off while there is nothing to take back.
  const undoButton = button({ variant: "ghost", size: "icon", cmd: "history.undo", label: "Hoàn tác", attrs: { title: keyText("Hoàn tác (Ctrl+Z)") } }, icon("undo"));
  const redoButton = button({ variant: "ghost", size: "icon", cmd: "history.redo", label: "Làm lại", attrs: { title: keyText("Làm lại (Ctrl+Shift+Z)") } }, icon("redo"));
  // U4.4: both read the scope now; off while it has nothing, the title naming where the other steps wait.
  /** "2 bước ở Xưởng nhân vật": the steps of other places a press of Ctrl+Z leaves where they are. */
  const elsewhere = (n: { skipped: number; places: string[] }) => `${n.skipped} bước ở ${n.places.slice(0, 2).join(", ")}${n.places.length > 2 ? "…" : ""}`;
  const historyButtons = () => {
    const u = history.next("undo"),
      r = history.next("redo");
    undoButton.disabled = !u.label;
    redoButton.disabled = !r.label;
    const put = (b: HTMLButtonElement, t: string) => b.title !== t && (b.title = t);
    put(undoButton, u.label ? `Hoàn tác: ${u.label} ${keyText("(Ctrl+Z)")}` : u.skipped ? `Ở đây không còn gì để hoàn tác (${elsewhere(u)})` : "Không còn gì để hoàn tác");
    put(redoButton, r.label ? `Làm lại: ${r.label} ${keyText("(Ctrl+Shift+Z)")}` : r.skipped ? `Ở đây không còn gì để làm lại (${elsewhere(r)})` : "Không còn gì để làm lại");
  };
  history.watch(historyButtons);
  historyButtons();
  // U1.4: a running task shows in the top bar while the bottom panel (its bar and Dừng) is closed.
  sh.lead.append(taskBadge(sh.seen("dock")));
  sh.tools.prepend(undoButton, redoButton);
  sh.tools.append(noteButton);
  const tbar = h("div", { class: "st-timeline flex min-w-0 flex-1 items-center gap-1" });
  sh.transport.append(tbar);
  sh.viewport.append(camera);
  // The Phòng tập's own way in: in the viewport of its workspace (plan section 6, the table's last row), for a project
  // with a practice capability only.
  // UX13: one Vào trận at a time: this one stands in for the browser's while the browser is folded away.
  if (practice) {
    const way = button({ variant: "bare", cmd: "practice.enter", attrs: { class: "sh-capture", title: "Bàn phím, chuột và camera cho trận đấu; Esc để trả lại" } }, icon("gamepad"), "Vào trận");
    sh.viewport.append(way);
    effect(() => void (way.hidden = sh.seen("browser")()));
  }
  sh.popover({ id: "scene", label: "Cảnh", anchor: sceneButton, side: "above", align: "end" }, scene);
  const audioButton = button({ variant: "ghost", size: "icon", cmd: "ui.toggle", args: "panel:audio", label: "Bảng âm lượng", attrs: { title: "Bảng âm lượng" } }, icon("sliders"));
  // Beside #mute, in the corner the page brought (index.html); the layer itself opens under the bar.
  const speaker = sh.corner?.querySelector("#mute");
  if (speaker) speaker.after(audioButton);
  else noteButton.before(audioButton);
  sh.popover({ id: "audio", label: "Âm lượng", anchor: audioButton, after: speaker ? sh.corner! : undefined, side: "below", align: "end" }, audio);
  sh.status.append(hints, h("div", { class: "sh-keys" }, h("span", null, "F6 sang vùng kế"), h("span", null, keyText("Ctrl+\\ ẩn hoặc hiện các bảng"))));
  insp = studioInspect(sh.tabs.inspector.pane("Soi clip"), {
    scene: host.scene,
    tl: () => tl!,
    item: () => item.id,
    key: () => item.id,
    entry: () => characterOf(item.id) ?? local.entry(item.id),
    clips: () => tl?.list() ?? [],
    bones: () => rig.bones(),
    rate: host.rate,
    now: nowOf,
    motion,
    shown: shownSection("Soi clip"),
    book: book.characters,
  });
  // U2.1: the subject answers the bar (apps/studio/subject.ts), the six-way branch on the item kind is gone.
  tl = timeline(
    {
      clips: () => measured.clips(),
      hidden: (name: string) => measured.hidden(name),
      play: (name: string) => measured.play(name),
      now: nowOf,
      seek: (t: number) => measured.seek(t),
      rate: (r?: number) => measured.rate(r),
      inPlace: (on: boolean) => measured.inPlace(on),
      other: () => (sh.ws.peek() === "sfx" && commands.has("sfx.toggle") ? () => void commands.run("sfx.toggle") : null),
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
  themeCommands();
  // Studio v2 L1: the one key table (apps/studio/ui/keymap.ts). M presses the speaker button, as src/main.ts did.
  // Outside the Phòng tập the fight's keys (E Q F R Shift, WASD, T I X B 4 V Tab, 1 2) reach src/main.ts, which drops them (G5).
  keymap({ lists: ".st-tree, .st-clips, .st-fxlist, .sfx-list, .av-list, .st-notes", dialog: () => guide.shown || notes.writing, modal: () => !!skills?.open, shell });
  const press = (id: string) => document.getElementById(id)?.click();
  /** Ctrl+Z or Ctrl+Shift+Z in the scope now (U4.4), with the message: what was taken back, and the newer steps of
   *  other places it left; with nothing here, where the steps are. */
  function step(way: "undo" | "redo") {
    const n = history.next(way),
      verb = way === "undo" ? "hoàn tác" : "làm lại";
    if (!n.label) {
      if (n.skipped) toast(`Ở đây không còn gì để ${verb}: ${elsewhere(n)}`);
      return false;
    }
    const ok = way === "undo" ? history.undo() : history.redo();
    if (ok) toast(`Đã ${verb}: ${n.label}` + (n.skipped ? ` · giữ nguyên ${elsewhere(n)}` : ""));
    return ok;
  }
  session.own(commands.add(
    { id: "audio.mute", title: "Tắt hoặc bật tiếng", group: "Âm thanh", keys: ["M"], scope: ["global", "captured"], dialog: true, run: () => press("mute") },
    // Studio v2 L6: undo and redo outside text fields (a text field keeps its own Ctrl+Z).
    // U4.4: they take the newest step of this workspace and item; steps made elsewhere stay, and the message says so.
    {
      id: "history.undo",
      title: "Hoàn tác",
      group: "Sửa",
      keys: ["Ctrl+Z"],
      untouched: true,
      enabled: () => history.next("undo").label !== null || history.next("undo").skipped > 0,
      why: () => "chưa có gì để hoàn tác",
      run: () => step("undo"),
    },
    {
      id: "history.redo",
      title: "Làm lại",
      group: "Sửa",
      keys: ["Ctrl+Shift+Z", "Ctrl+Y"],
      untouched: true,
      enabled: () => history.next("redo").label !== null || history.next("redo").skipped > 0,
      why: () => "chưa có gì để làm lại",
      run: () => step("redo"),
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
        // Studio v2 L4: Esc closes floating layers only ("Cảnh", "Âm thanh", the browser where it floats); panels stay.
        else if (sh.closeFloating()) return;
        // Nothing floating: the focus goes back to the stage.
        else (document.activeElement as HTMLElement | null)?.blur?.();
      },
    },
    // The Phòng tập (G5): every key is the fight's but Esc (and M, C).
    // T in the fight: the next opponent (Studio Demo: stands still, or fights back). The card and the key are one choice.
    { id: "practice.swap", title: "Đổi đối thủ trong trận", group: "Phòng tập", keys: ["T"], scope: "captured", enabled: () => control.captured && OPPONENTS.length > 1, run: () => void fire("practice.opponent", OPPONENTS[(OPPONENTS.findIndex(([id]) => id === against.peek()) + 1) % OPPONENTS.length][0]) },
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
  ));
  ref = studioRefVideo(refPane, shell, {
    now: () => nowOf(),
    stopped: () => tl?.stopped ?? true,
    speed: () => tl?.speed ?? 1,
    fps: () => tl?.fps ?? 30,
    safe: () => safe,
  });

  // ---- VFX ------------------------------------------------------------------
  let lastFx: Fx | null = null,
    // U2.2: the scrubbable source that started last (the player's began).
    begun = "",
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
    ran = 0,
    rest = 0;
  const drop = () => {
    queue = [];
    looped = null;
  };
  function perform(raw: number) {
    if (!raw) return;
    for (const q of queue) q.left -= raw;
    const due = queue.filter((q) => q.left <= 0);
    queue = queue.filter((q) => q.left > 0);
    for (const q of due) q.run();
    if (!looped || looped !== lastFx || inRoom) return;
    // Again once the move is over and a short rest has passed.
    ran += raw;
    const idle = !queue.length && (isBoss() ? !host.boss!.busy() : nowOf().t === undefined);
    rest = idle ? rest + raw : 0;
    if (ran > (looped.lasts ?? 1.6) && rest > 0.6) runFx(looped);
  }
  // What an entry may do (packages/project-api/effects.ts FxHost): start one of the item's clips.
  const fxHost: FxHost = {
    play(clip: string) {
      // Through the timeline, so its bar follows the clip.
      const keep = looped;
      tl?.pick(clip);
      looped = keep;
    },
  };
  function runFx(f: Fx): Promise<unknown> {
    // Studio v3 F1: the stage rests in Xưởng nhân vật, so a move asked for there (R, the palette) never ended and its
    // measure ran into the 15 s cap: back to the stage in Nhân vật first, as choosing an item does.
    if (inWorkshop) setWorkspace("character");
    // Studio v3 B2: on a page without the fight, it loads first (behind the cover) and the move plays then.
    if (!apart() && !host.items.fight) return fightFirst().then(() => (host.items.fight ? runFx(f) : undefined));
    if (vfx?.api.room()) void vfx.api.close();
    const again = looped === f;
    drop();
    if (again) looped = f;
    lastFx = f;
    skill?.start(Math.round((f.lasts ?? 1.6) * 60)); // Studio v2 A4: the speed curve runs over the move's source frames
    ran = rest = 0;
    // Every entry starts from the same stance, whatever was played before it.
    if (!isBoss() && !weaponOf()) {
      host.stance();
      host.settle();
      setDummy(wanted || !!f.target);
    }
    // The move plays on its own: no clip held or looped over it.
    tl?.reset();
    for (const [at, run] of f.steps)
      if (at) queue.push({ left: at, run: () => run(fxHost) });
      else run(fxHost);
    // The drawer's live source after the strike started: the timeline's play() of the strike's clip drops the active source.
    vfx?.ran(f);
    root.dataset.studioFx = f.id;
    drawFx();
    // Measured until the move is over: nothing queued, no clip of its own.
    return perf.begin(`${item.name} · ${f.name}`, () => !queue.length && (isBoss() ? !host.boss!.busy() : nowOf().t === undefined));
  }
  /** Every entry of the item in turn, each measured to its end; a task (n of N, "Dừng" stops after the move playing). */
  async function measureAll() {
    const list = fxOf();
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
  }, true);
  measureButton.prepend(icon("play"));
  lockWhileBusy(measureButton);
  // UX7: no move, nothing to measure; Nhân vật plays none and shows the item's own cost instead (below).
  effect(() => {
    onStage();
    measureButton.disabled = !fxOf().length;
  });
  /** A run for the replay check and the baselines: the camera cuts to its framing, so no run inherits the last one's. */
  function fresh(f: Fx) {
    void runFx(f);
    cam.cut();
  }
  // ---- U2.2: the tools key on the source kind (apps/studio/vfx/sources.ts) ---------------------------------------------
  // So sánh, the speed curve, the seed's runs and Phát lại take every entry of the item: its game moves (live) and every
  // pure or resim source the player knows (HIYUKI's takes, the frame-contract sample, an open room's sources).
  /** The source a tool asked to run: its speed curve starts with it wherever it runs (a pick of the user's starts the
   *  curve only in Kỹ năng VFX, so a take played in Hoạt ảnh keeps its own speed). */
  let curveFor: string | null = null;
  const sources = effectSources({
    moves: () => fxOf(),
    sources: () => vfx?.api.sources("all").filter((s) => s.scrub !== "live") ?? [],
    runMove(id) {
      const f = fxOf().find((x) => x.id === id);
      looped = null;
      if (f) fresh(f);
    },
    runSource(id) {
      drop();
      curveFor = id;
      // A take goes through the timeline (its clip from frame 0), an own-clock source starts at frame 0: both at once,
      // unless a room has to close first.
      void vfx?.api.pick(id);
      cam.cut();
    },
    // Studio v3 B2: a move needs the fight; a source is warmed and put on the bar once, so a run starts on its first frame.
    ready: (e) => (e.kind === "live" ? fightFirst() : vfx && vfx.api.active()?.id !== e.id ? vfx.api.pick(e.id) : Promise.resolve()),
    scoutMove: (id) => movePlan(id),
    heldMove: (id) => (lastFx?.id === id ? replay.heldAt : null),
    stopped() {
      const a = vfx?.api.active(),
        n = nowOf();
      return a && a.scrub !== "live" && tl?.stopped && n.t !== undefined ? { id: a.id, t: n.t } : null;
    },
  });
  /** Phát lại: the scrubbable source on the bar, else the move played last (U2.2). */
  function againId(): string | null {
    const a = vfx?.api.active();
    if (a && a.scrub !== "live") return a.id;
    return lastFx && fxOf().includes(lastFx) ? lastFx.id : null;
  }
  /** Play one entry twice in fixed steps and compare the pictures `frames` steps in; `t` (the Compare button's task)
   *  counts the two runs and can stop between them. */
  async function replayCheck(id: string, frames = 45, t?: Task) {
    looped = null;
    if (!(await sources.ready(id))) return null;
    const one = () => replay.capture(() => sources.run(id), frames);
    const a = await one();
    t?.step();
    if (t?.signal.aborted) return null;
    await new Promise((r) => setTimeout(r, 1500));
    const b = await one();
    t?.step();
    return { id, frames, runs: replay.compare(a.frame, b.frame), still: [a.still, b.still] };
  }
  const compare = studioCompare(labSection("So sánh"), shownSection("So sánh"), computed(() => `${onStage()}#${sourcesRev()}`), replay, {
    entries: () => sources.entries().map((e) => ({ id: e.id, name: e.name, group: GROUP_NAMES[e.group] })),
    item: () => item.id,
    now: () => vfx?.api.active()?.id.replace(/^game:[^:]+:/, ""),
    run: (id) => void sources.run(id),
    ready: (id) => sources.ready(id),
    twice: (id, t) => replayCheck(id, 45, t),
    plan: (id) => sources.plan(id),
    state: () => read(),
    heldAt: (id) => sources.heldAt(id),
  });
  const clearCosts = perf.button("perf.clear", "Xóa", "Xóa bảng số đo", () => perf.clear());
  const saveCosts = perf.button("perf.save", "Tải JSON", "Lưu bảng số đo thành file JSON", () => perf.save());
  perf.onRecords(clearCosts, saveCosts);
  const measureItem = perf.itemCost({
    on: inCharacter,
    now() {
      const m = modelNow();
      const roots = modelRoots().flatMap((r) => (floors.has(r) ? r.children.filter((o) => !isDisc(o)) : [r]));
      // A Rig mode draws in the body's place: the cost is the item's own, so it waits until the mode is off.
      return m.meshes && !rig.added() ? { key: [item.id, m.triangles, m.textures.length].join("|"), name: item.name, roots, bytes: m.textureBytes } : null;
    },
    hide: [measureButton, clearCosts, saveCosts],
  });
  // The rows are built when the item's moves change; a move starting, a speed or a loop only writes what changed.
  let fxKey: string | null = null;
  const fxTools: (() => void)[] = [];
  function drawFx() {
    const fxs = fxOf(),
      key = fxs.length || !avatarOn(item) ? [item.id, ...fxs.map((f) => f.id)].join("|") : "";
    if (key !== fxKey) {
      fxKey = key;
      fxTools.length = 0;
      fxList.replaceChildren(...fxs.map(fxRow));
      if (!fxs.length && !avatarOn(item)) fxList.append(emptyState({ compact: true, say: "Mục này không có chiêu riêng." }));
    }
    for (const f of fxTools) f();
    headChips();
  }
  const MINI =
    "st-mini inline-flex size-7 min-h-7 flex-none cursor-pointer items-center justify-center rounded-pill border border-solid border-transparent bg-transparent p-0 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:text-accent [&>svg]:size-3.5";
  function fxRow(f: Fx) {
    const row = h(
      "div",
      { class: "st-fxrow flex items-center gap-0.5 rounded-xl border border-solid border-line bg-inset pr-1.5 data-[on=true]:border-accent data-[on=true]:bg-tint" },
      button(
        { variant: "bare", cmd: "fx.play", args: f.id, attrs: { class: "st-fx flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-0 rounded-xl border-0 bg-transparent px-3 py-2 text-left font-sans text-sm font-semibold text-fg focus-visible:outline-2 focus-visible:outline-focus", data: { fx: f.id } } },
        h("span", { lang: langOf(f.name) }, f.name),
        h("em", { class: "text-xs font-normal text-dim not-italic" }, f.how),
      ),
    );
    /** A small button of the row: its state and its words follow `on()`. */
    const mini = (cmd: string, args: unknown, data: Record<string, string | number>, face: Node | string, on: () => boolean, say: (on: boolean) => string) => {
      const b = button({ variant: "bare", cmd, args, attrs: { class: MINI, data } }, face);
      let was: boolean | null = null;
      fxTools.push(() => {
        const now = on();
        if (now === was) return;
        was = now;
        b.setAttribute("aria-pressed", String(now));
        b.title = say(now);
        b.setAttribute("aria-label", `${f.name}: ${b.title}`);
      });
      row.append(b);
    };
    fxTools.push(() => row.dataset.on !== String(lastFx?.id === f.id) && (row.dataset.on = String(lastFx?.id === f.id)));
    if (!weaponOf()) {
      for (const [r, text, what] of [[0.5, "½", "một nửa"], [0.25, "¼", "một phần tư"]] as const)
        mini("fx.slow", { id: f.id, rate: r }, { slow: r }, text, () => lastFx?.id === f.id && tl?.speed === r, (on) => (on ? "Về tốc độ thường" : `Phát chậm ${what}`));
      mini("fx.loop", f.id, { loop: f.id }, icon("repeat"), () => looped?.id === f.id, (on) => (on ? "Thôi lặp" : "Lặp liên tục"));
    }
    return row;
  }
  /** The move head: Phát lại follows the entry seen last; U2.5: Hình nộm, Hit-stop and Rung act on the fight, so they show
   *  only for its items (the boss has no Hình nộm), never for a VRM character, a weapon or a local model. */
  function headChips() {
    again.disabled = !againId();
    const fight = !apart();
    pressed(target, dummyOn);
    target.disabled = isBoss() || !fight;
    // Written only when it changes: drawFx runs each time a move starts.
    if (target.hidden !== target.disabled) target.hidden = target.disabled;
    for (const b of fxHead.querySelectorAll<HTMLElement>('[data-cmd="arena.hitstop"], [data-cmd="arena.shake"]')) if (b.hidden === fight) b.hidden = !fight;
  }

  // ---- Studio v2 A4: the layers of a move (apps/studio/vfx/layers.ts) ------------------------------------------------
  const moveLayers = skillLayers({
    scene: host.scene,
    shader,
    // The shake's gain is A5's field (studioCtl.shake), written as it is.
    shake: { get: () => host.tuning.shake, set: (v) => void (host.tuning.shake = v) },
    set: effects?.layers,
  });

  // ---- Effect sources (Studio v2 V1) -------------------------------------------
  // U4.3: two hosts of at most ten members (tests/studio-vfx-hosts.mjs): the player's, then the test rooms'.
  vfx = studioVfx(
    {
      // Where a scene source stands, and what a placed reference effect follows (Studio v2 V4).
      stage: {
        scene: host.scene,
        device: () => perf.device,
        at: () => subject.at,
        tip: host.tip,
        hilt: host.hilt,
        bones: () => rig.bones(),
        now: () => ((n) => (n.t === undefined ? null : { t: n.t }))(nowOf()),
      },
      item: () => item.id,
      moves: {
        list: () => fxOf(),
        run: (f) => {
          looped = null;
          fresh(f);
        },
        hold: (f, n) => fightFirst().then(() => replay.holdAt(() => ((looped = null), fresh(f)), n)),
        layers: moveLayers.layers,
        setLayer: (id, on) => (moveLayers.set(id, on), skill?.sync()),
      },
      clips: {
        // Clips whose effects run on the clip's time: those with hit-stops or effect cues.
        list: () => avatarOn(item) ? avatar.clips().filter(c => c.name === showcaseClip || c.fps === 60 && !!c.hits)
          : isBoss() || apart() ? [] : host.clips().filter((c) => !!c.cues?.length || !!c.stops?.length),
        playClip: name => avatarOn(item) ? avatar.play(name) : host.playClip(name),
        seek: t => avatarOn(item) ? avatar.seek(t) : host.seek(t),
      },
      takes: effects?.takes,
      replay,
      timeline: () => tl,
      cost: (r) => perf.cost(r),
      shown: computed(() => sh.ws() === "vfx"),
      // U2.2: the speed curve runs over a scrubbable source as over a move; the Kỹ năng tab and Phát lại name it.
      began(s) {
        if (curveFor === s.id || sh.ws.peek() === "vfx") skill?.start(stepsOf(s));
        if (curveFor === s.id) curveFor = null;
        if (s.id === begun) return;
        begun = s.id;
        skill?.sync();
        headChips();
      },
    },
    {
      viewport: sh.viewport,
      rooms: ROOMS,
      castRoom: effects?.castRoom ? (id) => effects.castRoom!(id) : undefined,
      library: session.declares("vfx-library"),
      rate: host.rate,
      toast,
      watch: (s) => perf.watch(s),
      toRoom() {
        if (sh.ws.peek() !== "library") setWorkspace("library");
        sh.playing(true);
      },
    },
  );
  // U2.5: the move head first, then the source head and the takes, then the moves.
  fx.insertBefore(vfx.root, fxList);
  sh.transport.append(vfx.holdChip);
  {
    // Studio v2 A4: the Kỹ năng tab: the move's layers, the blade, the seed, the speed curve and the presets.
    const v = vfx;
    skill = skillWorkshop({
      layers: moveLayers,
      replay,
      shader,
      // U2.2: any source on the bar, its length in fixed steps (a move's frames are steps already).
      source() {
        const a = v.api.active();
        return a ? { id: a.id, name: a.name, frames: stepsOf(a) } : null;
      },
      // U2.5: the move layers, the shake and the blade belong to the fight's items.
      gameLayers: () => !apart(),
      changed: () => v.layersChanged(),
      toast,
      pane: sh.tabs.inspector.pane("Kỹ năng"),
    });
    const ks = shownSection("Kỹ năng");
    effect(() => {
      onStage();
      sourcesRev();
      if (ks()) skill?.sync();
    });
  }
  // The reference cards are the optional VFX library's: only for a project that declares it; its own rooms show without.
  const libraryPart = vfx.library({
    main: sh.main("library", "Thư viện"),
    browser: libGroups,
    inspector: sh.tabs.inspector.pane("Hiệu ứng"),
    shown: computed(() => sh.ws() === "library"),
    casts,
    reference: session.declares("vfx-library"),
    stage: () => sh.stage(true),
  });
  // Studio v2 V5: the dock's "Hồ sơ" tab (apps/studio/vfx/dossier.ts), its own chunk, loaded the first time it shows;
  // U1.2: with Thử lại when it does not load (apps/studio/ui/lazy.ts).
  const dossierShown = shownSection("Hồ sơ");
  {
    const v = vfx;
    lazyPart({
      pane: sh.tabs.dock.pane("Hồ sơ"),
      shown: dossierShown,
      what: "Hồ sơ",
      cmd: "dossier.load",
      group: "Hồ sơ VFX",
      load: () => import("./vfx/dossier").then((m) => m.dossier(sh.tabs.dock.pane("Hồ sơ"), {
        shown: dossierShown, item: () => item.id, source: () => v.active, player: v.api, hold: () => tl?.stop(true), draws: () => perf.live(1).calls, perf,
        canvas: () => v.canvas() ?? host.canvas, camera: { state: () => cam.state(), restore: (s) => (cam.restore(s), cam.cut()) }, toast,
      })),
    });
  }

  // ---- State ----------------------------------------------------------------
  function sync() {
    // In Xưởng nhân vật the bar names the character being made (apps/studio/avatar/workspace.ts).
    if (!inWorkshop) {
      titleName.textContent = item.name;
      titleSub.textContent = item.sub;
    }
    document.title = `Vesper Studio · ${item.name}`; // Studio v3 B1: index.html's title until an item is open
    tree.select(item.id);
    if (shotSelect.value !== cam.shot) shotSelect.value = cam.shot;
    pressed(spin, cam.spin);
    for (const b of backdrop.querySelectorAll<HTMLElement>("[data-arena]")) pressed(b, b.dataset.arena === stage.arena);
    stageMode.hidden = stage.arena !== "neutral-grid";
    for (const [m, b] of modeButtons) pressed(b, !follows() && stage.book.groundOf === m);
    pressed(followButton, follows());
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
    if (control.captured && (inRoom || playable.has(item.id))) {
      stage.spot(null, 0, null, stand.size.wide);
      follow.reset(null);
      return;
    }
    const bare = stage.mode === "studio",
      w = apart();
    // Round A3: Xưởng nhân vật stands on its own spot, high above the fighters as a weapon does in Sáng.
    if (inWorkshop) {
      workshopSpot.lift(bare ? 300 : 0);
      stage.spot(workshopSpot.at, -0.004, null, workshopSpot.size.wide);
      workshopSpot.ground(!stage.book.current.ownGround);
      follow.reset(null);
      return;
    }
    if (inRoom) {
      host.solo(bare);
      if (weaponShown) cam.cut();
      stage.spot(null, 0, null, 1.2);
      follow.reset(null);
      weaponShown = false;
      return;
    }
    host.solo((bare && !isBoss() && !dummyOn) || (bare && w));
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
    // U2.8: from here the floor follows a stand's root while its clip travels.
    follow.reset(disc ? subject.at : null);
    const darkFloor = !stage.book.current.ownGround;
    avatar.ground(darkFloor);
    for (const stand of vrmStands) stand.ground(darkFloor);
    local.ground(darkFloor);
    weaponShown = w;
  }
  /** UX13: who stands on stage in the Phòng tập: the project's fighter that is the item, else the stand-in, with the item
   *  put away until the workspace or the fighter changes. Asked at once on a change of either, since entering the fight
   *  can end in the same task. */
  function dressRoom() {
    const on = !!practice && sh.ws.peek() === "arena" && !(fighterOf.has(item.id) && !standIn.peek());
    if (on) {
      stand.show(null);
      avatar.show(false);
      for (const s of vrmStands) s.show(false);
      local.show(null);
      // With the controls the fight's, who stands opposite is the fight's.
      if (!control.captured) {
        if (isBoss()) host.boss?.show(null);
        if (dummyOn) host.dummy(false);
      }
    }
    if (on === inRoom) return;
    inRoom = on;
    if (!on && !inWorkshop) {
      stand.show(weaponOf() ?? null);
      avatar.show(avatarOn());
      for (const s of vrmStands) s.show(own() === s);
      local.show(localOn() ? item.id : null);
      if (isBoss()) host.boss?.show(item.id);
      else if (dummyOn) host.dummy(true);
    }
    clean();
    cam.cut();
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
    if (now !== was) history.push({ label: `Sân ${stage.book.current.label}`, by: "workspace", undo: () => setArena(was), redo: () => setArena(now) });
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
  const knownKey = (k: string) => k === "studio" || k === "arena" || stage.ids.includes(k.split(":")[0]);
  /** UX14, "Theo giao diện" (command arena.follow): the shared stage has the mode of the interface's theme in every
   *  workspace; what each workspace had is kept for when it is off again. Kept in this browser per project. */
  const themeStage = () => (themeShown() === "light" ? "studio" : "neutral-grid:dark");
  function setFollows(on: boolean) {
    follows.set(on);
    try {
      if (on) localStorage.setItem(FOLLOW, "1");
      else localStorage.removeItem(FOLLOW);
    } catch {
      // A page without storage forgets on reload.
    }
  }
  onTheme(() => {
    if (!follows.peek() || stage.arena !== "neutral-grid") return;
    stage.set(themeStage());
    sync();
  });
  /** The key a workspace opens on. */
  function stageFor(ws: WorkspaceId) {
    const k = stageMemory[ws];
    if (follows.peek() && !(ws === "arena" && k && knownKey(k) && !isStageKey(k))) return themeStage();
    if (k && (ws === "arena" ? knownKey(k) : isStageKey(k))) return k;
    return fixedArena(ws);
  }
  /** What `to` may be here: anything in the Phòng tập, else the stage (in the mode `to` asks, if any). */
  const allowedKey = (to: string) => (sh.ws.peek() === "arena" || isStageKey(to) ? to : stageFor(sh.ws.peek()));
  /** Keep what this workspace shows. */
  function remember() {
    if (follows.peek() && isStageKey(stage.key)) {
      // The Phòng tập is off its test backdrop; elsewhere the mode is the theme's, not the workspace's.
      if (sh.ws.peek() === "arena") delete stageMemory.arena;
      else return;
    } else stageMemory[sh.ws.peek()] = stage.key;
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
    dressRoom();
    // Capture can finish in the same task. Mount the requested HUD before returning control.
    hudOnPage(id === "arena" && hudShown.peek());
    const k = stageFor(id);
    if (stage.key !== k) setArena(k);
  }
  /** Outside the Phòng tập an item stands on the shared stage (choose() cleans up after). */
  function sharedStage() {
    if (sh.ws.peek() !== "arena" && stage.arena !== "neutral-grid") stage.set(stageFor(sh.ws.peek()));
  }
  // ---- end of N1's block ------------------------------------------------------------------------------------------------
  // ---- Studio v2 G9b and G9c: the page's item set (projects/studio-demo/content/items.ts), and loading an item in the page ----------------
  // The page loaded the fight only if the item it opened on needed it (G9b). Choosing an item outside that set
  // loads what it needs in the page (G9c): behind a cover over the viewport ("Đang nạp <tên>… n%"), into the slot made at
  // start-up, through the warm gate (projects/studio-demo/studio/arena/warm.ts warmObject); the item row, the timeline and the effect list wait
  // until it is done. Nothing here navigates. If the load fails the item is refused as in G9b, with a message whose
  // button opens the page on it.
  /** This page can show the item now: what it needs is loaded (a local model needs nothing). */
  const loaded = (id: string) => !host.needsFight(id) || host.items.fight;
  function refuse(it: Item, url = projectLink({ item: it.id }), why = "chưa nạp ở trang này") {
    toast(`${it.name}${it.group === "Nhân vật" ? "" : " · " + it.sub} ${why}`, { action: { label: "Mở trang có mục này", run: () => location.assign(url) } });
    return new Error(`item ${it.id} is not loaded on this page; open ${url}`);
  }
  /** What the item needs that the page has not loaded. */
  const missing = (id: string): SlotId[] => (host.needsFight(id) && !host.items.fight ? ["fight"] : []);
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
  // Studio v3 B2: the fight (projects/studio-demo/studio/arena/fight/runtime.ts) is a slot too. A page opened on an item
  // that does not need it (/?item=hiyuki) has not loaded it: the Phòng tập, a fighter's move and a boss load it first,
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
    if (playable.get(item.id)?.stand.ready && !control.captured) {
      if ((ws === "animation" || ws === "arena") && !tl?.clip) tl?.pick(restClip(item.id));
      if (ws === "character" && tl?.clip) {
        playable.get(item.id)?.stand.rest();
        tl.reset();
      }
    }
    if (ws === "arena") void needFight().catch(() => {});
    else if (ws === "vfx") void fightFirst();
  });
  /** choose() for callers that wait: resolves once the item is on stage, loading it in the page first if it must. */
  function pick(it: Item | undefined, openIai = false): Promise<void> {
    if (!it) return Promise.reject(new Error("no such item"));
    // U2.3: a saved model's file is fetched and read the first time it is chosen (a failure was told already).
    if (saved.has(it.id) && !saved.ready(it.id))
      return saved.prepare(it.id).then((ok) => {
        if (!ok) throw new Error(`model ${it.id} did not open`);
        choose(it, openIai);
      });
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
  // ---- end of G9b, G9c and G9d's block ---------------------------------------------------------------------------------

  function choose(it: Item, openIai = false) {
    if (vfx?.api.room()) void vfx.api.close();
    // Studio v2 G9c: an item the page has not loaded yet loads in the page first; the page never reloads.
    if (!loaded(it.id) || (saved.has(it.id) && !saved.ready(it.id))) return void pick(it, openIai).catch(() => {});
    // Studio v3 W3: an item asked for in Xưởng nhân vật is looked at in Nhân vật; the workshop closes on the way.
    if (sh.ws.peek() === "charakuru") setWorkspace("character");
    if (it.id !== item.id) standIn.set(false);
    // A move still being played out belongs to the item before, and so does the speed curve running over it.
    drop();
    skill?.start(0);
    rig.reset();
    const wasBoss = isBoss();
    sharedStage();
    const w = weaponOf(it);
    stand.show(w ?? null);
    avatar.show(avatarOn(it));
    for (const stand of vrmStands) stand.show(own(it) === stand);
    local.show(localOn(it) ? it.id : null);
    cam.setShot(cam.shot);
    item = it;
    history.moved();
    dressRoom();
    if (isBoss(it)) {
      host.boss?.show(it.id);
      clean();
    } else {
      if (wasBoss) host.boss?.show(null);
      if (w || own(it) || localOn(it)) {
        // The weapon (or a VRM character, or a local model) has the shot to itself; the fighter waits at home.
        host.stance();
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
            if (!ok && playable.has(it.id)) return toast("Không tải được "+it.name+". Trong Dự án, nhập đúng "+playable.get(it.id)!.entry.file+", lưu rồi mở lại.");
            if (!ok && (made.has(it.id) || saved.has(it.id))) return toast(`Không tải được VRM của ${it.name}: ${o.error}`, { error: true });
            if (!ok) return toast(`Chưa có file ${AVATAR?.url ?? it.name}: dựng lại theo docs/production/assets.md`);
            if (o === avatar) {
              vfx?.clipsReady();
              sourcesRev.set(sourcesRev.peek() + 1);
            }
            // A test room opened while the file loaded: its source keeps the timeline, no clip starts under it.
            if (vfx?.api.room()) return;
            tl?.reset();
            if (openIai && o === avatar && tl?.pick(showcaseClip)) tl.seek(0);
            else if (!playable.has(it.id) || sh.ws() === "animation" || sh.ws() === "arena") tl?.pick(restClip(it.id));
          });
        return;
      }
      clean();
      host.stance();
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
      arenas: environment?.names,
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
          palette: effects?.palette?.(),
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
        // Picked in the list, the list stays open when the note's place is in another workspace.
        const listed = shownSection("Ghi chú")();
        // Studio v2 L7: a note with the whole state goes back through it; one written before, the old way below.
        if (n.state)
          return void stateApi.restore(n.state).then(() => {
            if (listed) commands.run("ui.show", "tab:Ghi chú");
            toast("Về chỗ ghi chú " + n.id);
          });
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
    // U1.5: the list is read again only while its tab shows.
    shownSection("Ghi chú"),
  );
  frozenAt = 0;

  // ---- Phòng tập (Studio v2 G5) -------------------------------------------------
  // Its code loads on the first enter, never before.
  let practiceRun: Promise<{ enter(): Promise<void>; leave(): Promise<void>; face(kind: Opponent): void }> | null = null;
  const practiceLoad = () =>
    (practiceRun ??= import("./arenas/practice").then((m) =>
      m.practice({
        stage: session.stage!,
        practice: practice!,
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
            looped = lastFx = f;
            // Put away in the Phòng tập, it goes on once the item is back.
            if (inRoom) drawFx();
            else runFx(f);
          } else drawFx();
        },
        sync,
        snapshot: () => read(),
        restore: (s) => stateApi.restore(s),
        against: () => against.peek(),
        // The item on stage fights as itself when the project has a fighter of the same id: its stand lends the
        // loaded character (apps/studio/vrm-stand.ts lend()) and the project's builder makes the fighter of it.
        async prepareFighter() {
          const fighter = playable.get(item.id)
          if (!fighter?.fighter || standIn.peek()) return undefined
          const {entry,stand,fighter: duel} = fighter
          const [ok,build] = await Promise.all([stand.load(),duel.build()])
          if (!ok) {
            toast("Trong Dự án, nhập đúng "+entry.file+", lưu rồi mở lại "+entry.name+".")
            return null
          }
          return () => {
            let made: ReturnType<typeof build> | undefined
            made = build(stand.lend(() => made?.now() ?? { name: "" }))
            return made
          }
        },
      }),
    ));
  // Its workspace opens with it; leaving goes back to the one before.
  let wsBack: WorkspaceId | null = null;
  control.on((on) => {
    if (on) {
      wsBack = sh.ws.peek();
      toWs("arena");
      if (playable.has(item.id)) clean();
    } else if (wsBack) toWs(wsBack);
    sh.capture(on);
  });
  function setWorkspace(id: WorkspaceId) {
    // A workspace the project cannot use (apps/studio/project/capabilities.ts) stays closed, with the reason.
    if (!access.has(id)) return void toast(access.why(id) ?? "Không mở được workspace này");
    // A room is the Thư viện VFX's (Studio v3 W6): it closes when another workspace opens.
    if (id !== "library" && vfx?.api.room()) void vfx.api.close();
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
      if (!practice) return Promise.reject(new Error("project " + session.project.id + " has no practice capability"));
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
  // The project's controls bring their own commands (apps/studio/controls.ts); #mute is the project page's speaker.
  const fxById = (id: unknown) => fxOf().find((f) => f.id === id);
  // What __studio.ui and the commands ui.show and ui.toggle open (plan section 6): "ws:<id>", "tab:<inspector tab>",
  // "dock:<dock tab>", "panel:<browser | inspector | dock | scene | audio | layout>". A bare name finds any. The old drawers'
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
    // UX11: the cards' old dock tab, for links and notes: they are the workspace's page now.
    if (m[1] === "dock" && name === "Thư viện") return { kind: "ws", id: "library" };
    if (m[1] === "dock" && name === "Đo âm") return { kind: "ws", id: "sfx" };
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
  const speakerButton = document.getElementById("mute");
  if (speakerButton) speakerButton.dataset.cmd = "audio.mute";
  session.own(commands.add(
    { id: "camera.shot", title: "Góc máy", group: "Camera", run: (s) => (cam.setShot(s as Shot), sync()) },
    { id: "camera.spin", title: "Tự quay vòng", group: "Camera", run: () => ((cam.spin = !cam.spin), sync()) },
    { id: "project.edit", title: "Dự án · Tài nguyên", group: "Điều hướng", run: async () => (await import("./project/panel")).openProject(true) },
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
    ...WORKSPACES.map((w, i): Command => ({ id: "ws." + w.id, title: "Workspace " + w.label, group: "Điều hướng", keys: [`Alt+${i + 1}`], scope: ["global", "text"], enabled: () => access.has(w.id), why: () => access.why(w.id), run: () => setWorkspace(w.id) })),
    { id: "panel.toggle", title: "Hiện hoặc ẩn bảng Danh mục, Thuộc tính hoặc Công cụ đo", group: "Điều hướng", run: (id) => (id === "browser" || id === "inspector" || id === "dock") && (sh.seen(id).peek() ? sh.open(id, false) : openPanel(id)) },
    { id: "panels.toggle", title: "Ẩn hoặc hiện mọi bảng", group: "Điều hướng", keys: ["Ctrl+\\"], scope: ["global", "text"], run: () => sh.bare() },
    { id: "rail.labels", title: "Hiện hoặc ẩn chữ ở thanh bên", group: "Điều hướng", run: () => sh.labels() },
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
        if (now !== was) history.push({ label: `Tốc độ ${now}x`, by: "workspace", undo: () => tl?.setSpeed(was), redo: () => tl?.setSpeed(now) });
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
    {
      id: "fx.again",
      title: "Phát lại chiêu hoặc nguồn vừa xem",
      group: "VFX",
      enabled: () => !!againId(),
      why: () => "chưa phát chiêu hay nguồn nào của mục này",
      run() {
        const id = againId(),
          f = fxOf().find((x) => x.id === id);
        if (f) return void runFx(f);
        return !!id && sources.run(id);
      },
    },
    {
      id: "fx.dummy",
      title: "Đặt hoặc cất hình nộm",
      group: "VFX",
      enabled: () => !isBoss() && !apart(),
      why: () => "chỉ đặt được trước đấu thủ của trận đấu",
      run() {
        // U4.4: undone to the state before, not pressed again.
        const set = (on: boolean) => {
          wanted = on;
          setDummy(on);
          drawFx();
        };
        const was = dummyOn;
        set(!was);
        history.push({ label: dummyOn ? "Đặt hình nộm" : "Cất hình nộm", by: "workspace", undo: () => set(was), redo: () => set(!was) });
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
        effects?.unlockAudio?.();
        setWorkspace("library");
        await vfx?.api.open(c.id);
        if (sh.ws.peek() !== "library") await vfx?.api.close();
      },
    })),
    {
      id: "lib.grid", title: "Về lưới hiệu ứng", group: "Thư viện VFX",
      enabled: () => sh.ws.peek() === "library", why: () => "chỉ dùng trong Thư viện VFX",
      async run() {
        await vfx?.stop();
        sh.stage(false);
      },
    },
    { id: "vfx.cast.close", title: "Đóng phòng VFX", group: "VFX", run: () => vfx?.api.close() },
    { id: "vfx.vendor", title: "98 hiệu ứng tham khảo của 00GameDevs trong khung phòng", group: "VFX", enabled: () => session.declares("vfx-library"), why: () => "dự án không dùng thư viện VFX tham khảo", run: () => vfx?.api.open("vendor") },
    { id: "skill.show", title: "Skill của tôi (bản chạy trên máy)", group: "VFX", enabled: () => !!skills, run: (id) => skills?.show(id as string | undefined) },
    // Studio U0.7: the old name goes through the same rule as a note or a link, so "arena" (Đấu trường cũ) is only taken
    // in the Phòng tập; elsewhere it gives the workspace's stage.
    { id: "scene.backdrop", title: "Nền studio hoặc đấu trường (tên cũ của sân)", group: "Cảnh", run: (b) => (b === "studio" || b === "arena") && pickArena(allowedKey(b)) },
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
        const followed = follows.peek();
        const set = (to: typeof now, on = false) => (setFollows(on), stage.ground(to), remember(), sync());
        set(now);
        if (now !== was || followed) history.push({ label: "Sân " + modeLabel(now), by: "workspace", undo: () => set(was, followed), redo: () => set(now) });
      },
    },
    {
      id: "arena.follow",
      title: "Phông theo giao diện (sáng hoặc tối)",
      group: "Sân",
      run(on) {
        const now = typeof on === "boolean" ? on : !follows.peek();
        const set = (to: boolean) => {
          if (to) remember();
          setFollows(to);
          const k = stageFor(sh.ws.peek());
          if (stage.arena === "neutral-grid" && stage.key !== k && isStageKey(k)) stage.set(k);
          sync();
        };
        if (now === follows.peek()) return;
        set(now);
        history.push({ label: now ? "Phông theo giao diện" : "Phông giữ riêng", by: "workspace", undo: () => set(!now), redo: () => set(now) });
      },
    },
    { id: "practice.enter", title: "Vào trận (điều khiển trực tiếp)", group: "Phòng tập", enabled: () => !!practice, why: () => access.why("arena"), run: () => practiceApi.enter() },
    // Studio v3 W7: the opponent is kept from the Phòng tập's browser to the fight; with the controls the fight's, it
    // faces the fight at once (the captured bar's chips run this too). Choosing it loads nothing.
    {
      id: "practice.opponent",
      title: "Chọn đối thủ trong Phòng tập",
      group: "Phòng tập",
      run(kind) {
        if (!isOpponent(OPPONENTS, kind)) return;
        against.set(kind);
        keepRoom();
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
        keepRoom();
      },
    },
    ...(practice?.fighters ?? []).map(f=>({id:f.command,title:"Đưa "+f.name+" lên sân",group:"Phòng tập",run:()=>{standIn.set(false);choose(ITEMS.find(i=>i.id===f.id)!)}})),
    { id: "practice.standIn", title: "Đưa đấu thủ tạm lên sân", group: "Phòng tập", enabled: () => !!practice, why: () => access.why("arena"), run: () => (standIn.set(true), sh.ws.peek() === "arena" ? dressRoom() : setWorkspace("arena")) },
    // The project's controls (Studio Demo: fight.reset, scene.quality, scene.bloom, scene.reduceFlash,
    // audio.mixMute), with their undo steps.
    ...ctl.commands,
  ));

  // ---- State round trips and the command palette (Studio v2 L7) -----------------------------------------------------
  // apps/studio/state.ts: what the Studio is (read) and how each part of a state is applied, in its order. The URL, the
  // notes, the baselines and the Phòng tập all go through it.
  // The link fields bloom and q, from the project's controls that carry them; their defaults without one.
  const qualityOf = () => String(ctl.read("q") ?? "auto");
  const bloomOn = () => ctl.read("bloom") !== false;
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
      pal: effects?.palette?.() ?? "",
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
  /** The parts of a state, in the words of the guide's link table, for the message naming what a restore skipped. */
  const PART_NAMES: Record<string, string> = {
    ws: "workspace", item: "mục", arena: "sân", pal: "bảng màu", bloom: "Bloom", q: "Độ nét", dummy: "Hình nộm",
    src: "nguồn hiệu ứng", clip: "clip", speed: "tốc độ", loop: "Lặp", still: "Tại chỗ", fx: "chiêu", shot: "góc máy",
    cam: "máy quay", tab: "tab Thuộc tính", dock: "tab bảng dưới", held: "giá trị shader đang giữ", seed: "seed",
  };
  const stateApi = studioState({
    read,
    follow: () => !control.captured,
    // U1.1: a link, a note or __studio.restore() that could not be applied whole says which parts it left out; a part
    // that threw makes it an error message with "Chép chi tiết".
    skipped(parts, errors) {
      // U2.4: the held uniforms name the "<material key>|<uniform>" that found nothing (apps/studio/shaderlab.ts).
      const missed = shader.missed();
      const name = (p: string) => (p === "held" && missed.length ? `${PART_NAMES.held} (${missed.slice(0, 3).join(", ")}${missed.length > 3 ? ` và ${missed.length - 3} nữa` : ""})` : PART_NAMES[p] ?? p);
      const text = "Không khôi phục được " + parts.map(name).join(", ");
      if (errors.length) report(text, errors[0]);
      else toast(text + ".");
    },
    apply: {
      ws(s) {
        const w = workspaceOf(s.ws);
        return !!w && (setWorkspace(w), true);
      },
      async item(s) {
        // U2.3: a saved model's item comes with the project's document.
        if (s.item && isModelItem(s.item) && !ITEMS.some((i) => i.id === s.item)) await documentNow();
        const it = ITEMS.find((i) => i.id === s.item);
        if (!it) return false;
        if (saved.has(it.id)) {
          if (it !== item || !saved.ready(it.id)) await pick(it).catch(() => {});
          if (!saved.ready(it.id)) return false;
          const o = own(it);
          return o ? await o.load() : true;
        }
        // An item the page has not loaded (Studio v2 G9c): it loads in the page first. If it cannot, the rest of the
        // state is skipped and the message's button opens the whole state on a page that has it; the page itself stays.
        if (!loaded(it.id))
          try {
            await bring(it, stateApi.link({ ...read(), ...s } as StudioState));
          } catch {
            return "reload";
          }
        // U1.6: a state of Xưởng nhân vật (`ws` comes after `item`) changes the item behind the workshop without leaving
        // it; the item comes on stage on the way out, as any item put away there does.
        if (it !== item && sh.ws.peek() === "charakuru" && workspaceOf(s.ws ?? "") === "charakuru") {
          item = it;
          sync();
          return true;
        }
        if (it !== item) choose(it);
        const o = own(it);
        return o ? await o.load() : true;
      },
      arena: (s) => setArena(allowedKey(s.arena!)),
      // Studio v3 W7: the project keeps one palette (its effects capability names it); an old link's name changes nothing.
      pal: () => true,
      bloom: (s) => ctl.write("bloom", !!s.bloom, true),
      q: (s) => ctl.write("q", s.q ?? "auto", "auto"),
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
    const book = () => (isBoss() || apart() ? [] : host.clips());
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
        const over = !queue.length && (isBoss() ? !host.boss!.busy() : c.t === undefined);
        quiet = over ? quiet + 1 : 0;
        if (!over) end = n;
        return n < 8 || quiet < 6;
      },
    );
    return baselineSteps(end, marks);
  }
  // Ctrl+K (apps/studio/ui/palette.ts): every command; those that take an argument list their choices here.
  const commandPalette = palette();
  const choicesOf = (list: readonly (readonly [unknown, string])[]) => () => list.map(([args, label]) => ({ args, label }));
  offer("camera.shot", choicesOf(SHOTS.map((s) => [s.id, s.label] as const)));
  offer("theme.set", choicesOf(Object.entries(THEME_NAMES)));
  offer("ws.show", choicesOf(WORKSPACES.map((w) => [w.id, w.label] as const)));
  // Studio v3 F2: the two commands the keyboard could not reach from Ctrl+K, choosing an item and stopping a long job
  // ("Đo tất cả"), with a row per choice.
  offer("item.choose", () => ITEMS.map((i) => ({ args: i.id, label: i.sub ? `${i.name} (${i.sub})` : i.name })));
  offer("task.cancel", () => taskInfo().map((t) => ({ args: t.id, label: t.label })));
  const uiChoices = () => [
    ...WORKSPACES.map((w) => ({ args: "ws:" + w.id, label: "Workspace " + w.label })),
    ...(["inspector", "dock"] as const).flatMap((p) => [...sh.tabs[p].list.querySelectorAll<HTMLElement>("[data-ui]")].map((t) => ({ args: t.dataset.ui!, label: `Tab ${t.dataset.ui!.slice(p === "inspector" ? 4 : 5)}` }))),
    { args: "panel:scene", label: "Lớp Cảnh" },
    { args: "panel:audio", label: "Bảng âm lượng" },
    { args: "panel:layout", label: "Lớp Bố cục bảng" },
  ];
  offer("ui.show", uiChoices);
  offer("ui.toggle", uiChoices);
  offer("panel.toggle", choicesOf([["browser", "Danh mục"], ["inspector", "Thuộc tính"], ["dock", "Bảng dưới"]]));
  const moves = () => fxOf();
  offer("fx.play", () => moves().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.loop", () => moves().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.slow", () => moves().flatMap((f) => [0.5, 0.25].map((rate) => ({ args: { id: f.id, rate }, label: `${f.name} ${rate === 0.5 ? "½" : "¼"}` }))));
  offer("scene.backdrop", () => [{ args: "studio", label: "Sân chung" }, ...(sh.ws.peek() === "arena" ? [{ args: "arena", label: "Đấu trường cũ" }] : [])]);
  offer("practice.opponent", () => OPPONENTS.map(([args, label]) => ({ args, label })));
  offer("practice.hud", choicesOf([[true, "HUD trận đấu: hiện"], [false, "HUD trận đấu: ẩn"]]));
  offer("play.speed", choicesOf([[1, "1x"], [0.5, "½"], [0.25, "¼"]]));
  offer("clip.play", () => (weaponOf() ? [] : localOn() ? local.clips() : own() ? own()!.clips() : isBoss() ? STRIKES : host.clips()).map((c) => ({ args: c.name, label: c.name })));
  finder({
    // The avatar's moves with their effects, as the Kỹ năng VFX's list has them.
    sources: () => (avatarOn(item) && AVATAR ? vfx!.api.sources("clip") : []).map((s) => ({ id: s.id, name: s.name, of: AVATAR!.name })),
    moves: () => ITEMS.flatMap((i) => fxOf(i).map((f) => ({ id: f.id, name: f.name, item: i.id, of: i.name }))),
    clips: () => (weaponOf() || isBoss() ? [] : localOn() ? local.clips() : own() ? own()!.clips() : host.clips()),
    rooms: ROOMS.filter((r) => r.ready).map((r) => ({ id: r.id, name: r.title })),
    // A project without the audio capability or the VFX library lists none of them.
    sounds: async () => (sounds ? (await sounds.sounds()).catalogue().map((s) => ({ id: s.id, name: s.label, of: s.group })) : []),
    effects: async () => (session.declares("vfx-library") ? (await import("./vfx/library")).list().map((e) => ({ id: e.id, name: e.label, of: e.group })) : []),
    async item(id) {
      if (item.id !== id) await pick(ITEMS.find((i) => i.id === id));
    },
    async open(ws) {
      setWorkspace(ws);
      if (ws === "sfx") await sfxPart.open();
      if (ws === "library") await libraryPart.open();
    },
  });
  session.own(commands.add({ id: "link.copy", title: "Sao chép liên kết tới đúng chỗ này", group: "Điều hướng", run: () => copyLink() }));

  // The studio opens on the shared stage (Studio v3 N1), in the mode its workspace had, with the first item.
  stage.set(stageFor(sh.ws.peek()));
  host.solo(true);
  // Studio v2 L7: the address is read through apps/studio/state.ts; what the page shows before it is applied is the
  // default a link leaves out. The address bar follows the Studio once it is applied, and then drops the one-time
  // flags (U1.6), so they are read from the address as it was opened.
  const opened = new URLSearchParams(location.search);
  const asked = stateApi.address(sh.ws.peek()),
    first = asked.item ?? null;
  const openIai = import.meta.env.DEV && !!AVATAR && first === AVATAR.id && opened.has("iai");
  if (openIai) toWs("animation");
  // Round A8: the project's characters are read each time Nhân vật or Hoạt ảnh opens (a character finished a moment ago
  // in Xưởng nhân vật is there); one asked for by the address is put on stage when the list comes.
  if (first?.startsWith(PROJECT_ITEM) && !ITEMS.some((i) => i.id === first)) wantedItem = first;
  effect(() => {
    const ws = sh.ws();
    if (ws === "character" || ws === "animation") void made.refresh();
  });
  // U2.3: the saved models follow the project's document: each one the Studio accepts (read once the address is
  // applied, saved, reset or replaced in Tài nguyên) brings their items up to date.
  let synced: Promise<void> = Promise.resolve();
  session.own(watchDocument((doc) => void (synced = syncSaved(doc).catch((e) => console.warn("saved models", e)))));
  const opening = ITEMS.find((i) => i.id === first) ?? ITEMS[0];
  // Studio v2 A1: the other arenas (the old one with the construct it shows), their backgrounds and every weapon of the
  // stand compiled now, hidden, so no switch links a program; again once HIYUKI, when the page opens on her, has loaded
  // with her katana light.
  const initialAvatar = avatarOn(opening) ? avatar.load() : undefined;
  void stage.book.warm([stand.warm()], { settled: initialAvatar, cast: [host.enemy] });
  choose(opening, openIai);
  const defaults = read();
  const applied = stateApi.restore(openIai ? { ...asked, clip: undefined, t: undefined } : asked).then(() => stateApi.start(defaults));
  if (practice && opened.has("practice")) {
    toWs("arena");
    void applied.then(() => practiceApi.enter());
  }
  else if (first?.startsWith("skill:")) skills?.show(first.slice(6));
  // Studio v2 G9b: __studio.ready, the first item on stage and the address applied; what the page loaded.
  const ready = Promise.all([applied, initialAvatar]).then(async () => {
    markOpened(activeProject());
    const resumed = await resumeProject().catch((e) => void toast(`Chưa nạp được dữ liệu của dự án. ${projectErrorWords(e)}`, { action: { label: "Mở Dự án", run: () => void commands.run("project.edit") } }));
    // U4.5: from now on another view is unsaved work, and what another window saves is told at once.
    followProject({
      place: {
        read,
        name(view) {
          const s = view as Partial<StudioState>,
            w = s.ws && workspaceOf(s.ws);
          return [ITEMS.find((i) => i.id === s.item)?.name ?? s.item, w && workspace(w).label].filter(Boolean).join(" · ");
        },
        turning: () => cam.spin,
      },
      restore: (view) => stateApi.restore(view as Partial<StudioState>),
      own: session.own,
      toast,
      ...resumed,
    });
    if (opened.has("manage")) await (await import("./project/panel")).openProject(true).catch((e) => report("Dự án", e));
  }).then(() => ({ item: item.id, set: { ...host.items } }));
  /** U2.3: Tài nguyên's Xem 3D and ?model=: the saved model on stage, in Nhân vật unless Hoạt ảnh shows. False for a
   *  model the project pins (it opens as its character) or one not in the document. */
  async function showSaved(model: Model) {
    await documentNow();
    const id = saved.itemOf(model);
    if (!id) return false;
    const ws = sh.ws.peek();
    if (ws !== "character" && ws !== "animation") setWorkspace("character");
    await pick(ITEMS.find((i) => i.id === id));
    return true;
  }
  // For tests and tools: version 1 as before but `safe` (tests/contracts/studio-api.json), plus versions 2 and 3 (apps/studio/api.ts).
  Object.assign(window, {
    __studio: studioApi({
      // Studio v2 G9b: a promise, and the page never reloads. Studio v2 G9c: it resolves once the item is on stage,
      // after loading it in the page if it must; it rejects (with the link to a page that has it) if that cannot be done.
      choose: (id: ItemId) => pick(ITEMS.find((i) => i.id === id)),
      ready,
      loaded,
      // Round 5: the open project's id, and the timeline by the name the local editor gives it (apps/studio/editor.ts).
      project: session.project.id,
      timeline: tl,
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
            ids: stage.ids,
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
      // U2.1: the subject the timeline and the measuring tools take (apps/studio/subject.ts); U2.8: where the floor stands.
      subject: () => {
        const root = measured.root(new T.Vector3());
        return {
          kind: measured.kind(),
          root: root.toArray(),
          travels: measured.travels(),
          clips: measured.clips().length,
          feet: measured.feet()?.map((s) => s.map((b) => b.name)) ?? null,
          floor: stage.book.kit.root.position.toArray(),
        };
      },
      notes,
      tl,
      now: nowOf,
      looped: () => looped?.id ?? null,
      perf: { item: measureItem, live: perf.live, costs: () => perf.costs, all: measureAll, busy: () => perf.busy },
      rig,
      // Studio v2 A2: the book of characters (apps/studio/characters/).
      // Round A8: .project, the characters finished in Xưởng nhân vật (refresh, pick, list, probe).
      // U2.3: .show(model) puts a saved model on stage (Tài nguyên's Xem 3D, ?model=), false for one the project pins;
      // .saved, the saved models' items (list, probe).
      characters: Object.assign(chars, { project: made, saved, show: showSaved }),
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
      // Round A3: Xưởng nhân vật (apps/studio/avatar/workspace.ts).
      avatar: avatarApi,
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
        // A version 1 member (tests/contracts/studio-api.json): once a number for which fighter was out; since 2026-12-21 the
        // item on stage, as `item`.
        active: item.id,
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
      /** Show the stage where the workspace has a page of its own over it (UX11), or that page. */
      stage: (on: boolean) => sh.stage(on),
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
      // The project's own probe move (practice.probe): its stance, its target, its attack.
      const probe = practice?.probe?.();
      if (probe?.target && !dummyOn) {
        dummyOn = true;
        clean();
      }
      tl?.reset();
      cam.cut();
    }),
    eye: () => cam.seen.eye.toArray(),
    stops: (clip) => host.clips().find((c) => c.name === clip)?.stops ?? [],
    pane: sh.tabs.inspector.pane("Kiểm thử"),
    beside: fxHead,
    // Studio v2 A4: the bundle carries the Kỹ năng tab's preset of now and puts it back on.
    presets: () => (skill ? [skill.current()] : []),
    loadPresets: (p) => void skill?.open(JSON.stringify(p[0])),
  });
  // Its Hit-stop and Rung stand in the move head: off for an item that fights nothing.
  headChips();
  Object.assign((window as unknown as { __studio: { perf: object } }).__studio.perf, { memory: perf.memory, hud: hud.state });
  Object.assign((window as unknown as { __studio: object }).__studio, { qa });
  // ---- U1.1 and U1.3: the error channel's and the messages' test handles (docs/development/studio-hooks.md) -----------
  Object.assign((window as unknown as { __studio: object }).__studio, {
    /** U4.1: the scene's render hooks in the order they run, with how many each id holds, and whether the scene's two
     *  callbacks are still the registry's. */
    renderHooks: () => ({ intact: hooks.intact(), rows: hooks.rows() }),
    /** Show a message as the Studio does (apps/studio/toast.ts); `action` is the label of a button that only closes it. */
    toast: (text: string, o: { error?: boolean; action?: string; ms?: number } = {}) =>
      void toast(text, { error: o.error, ms: o.ms, action: o.action ? { label: o.action, run: () => {} } : undefined }),
    errors: {
      /** What the channel showed as messages (the last 20): where, the message, when. */
      list: () => faults.map((f) => ({ ...f })),
      /** The next run of command `id` throws before it starts: press its button (or key) to see the message. */
      failCommand: (id: string) => commands.fault(id),
      /** Two effects that run in the same frame, the first of which throws: resolves with whether the second ran. */
      failEffect: () =>
        new Promise<{ beside: boolean }>((done) => {
          const go = signal(false);
          let beside = false;
          const stops = [
            effect(() => {
              if (go()) throw new Error("Lỗi thử trong một effect");
            }),
            effect(() => void (go() && (beside = true))),
          ];
          go.set(true);
          requestAnimationFrame(() => requestAnimationFrame(() => (stops.forEach((s) => s()), done({ beside }))));
        }),
    },
  });


  // ---- Studio v2 A4: the Kỹ năng tab's test handle (apps/studio/vfx/skill.ts) ----------------------------------------
  /** A move played twice in fixed steps, one seed a run, and the pictures `frames` steps in compared. */
  async function seedRuns(id: string, frames: number, seeds: [number, number]) {
    looped = null;
    // U2.2: a move or any scrubbable source (apps/studio/vfx/sources.ts).
    if (!(await sources.ready(id))) return null;
    const was = replay.seed,
      out: Awaited<ReturnType<typeof replay.capture>>[] = [];
    try {
      for (const n of seeds) {
        replay.seed = n;
        out.push(await replay.capture(() => sources.run(id), frames));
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
    // U2.2: a move (its steps from `lasts`) or any scrubbable source (its length in steps).
    const e = sources.find(id);
    if (!e || !skill) return null;
    looped = null;
    const steps = e.steps,
      expected = skill.api.rampSteps(skill.api.ramp(), steps);
    await sources.ready(id);
    await replay.holdAt(() => sources.run(id), expected + 20);
    const frames = skill.api.lastFrames();
    replay.release();
    return { id, steps, expected, frames };
  }
  if (skill) Object.assign((window as unknown as { __studio: object }).__studio, { skill: { ...skill.api, runs: seedRuns, measure: rampRun } });
}
