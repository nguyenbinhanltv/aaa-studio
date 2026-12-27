/// <reference types="vite/client" />
// The character studio at /studio: the game's engine with a viewer's shell.
// Loaded on demand from apps/studio/boot.ts (studio-2), so the game itself carries
// none of it. Plan: work/studio/PLAN.md.
import { t } from "./lang";
import * as T from "three";
import "./styles/tokens.css";
import "./styles/base.css";
// The component kit's look (Studio v2 L3a), for the dialogs, messages and task bars the Studio now uses.
import "./ui/ui.css";
import "./styles/tailwind.css";
import "./studio.css";
// The parts' own styles, here so that their order in the page does not follow the order of the modules below.
import "./styles/dock.css";
import "./characters/characters.css";
import "./lab.css";
import "./skill-viewer.css";
import "./vfx/vfx.css";
import { characterBook } from "./characters/registry";
import { studioLook } from "./characters/vrm";
import { studioGuide } from "./guide";
import { roomOf } from "./notes";
import { showFaults, toast } from "./toast";
import { projectControls } from "./controls";
import { studioPerf } from "./perf";
import { perfHud } from "./perfhud";
import type { Now } from "./subject";
import { studioReplay } from "./replay";
import { studioCompare } from "./compare";
import { studioRefVideo } from "./refvideo";
import { avatarStage } from "./avatar/stage";
import { httpAvatarApi } from "./avatar/api";
import { mockAvatarApi } from "./avatar/mock";
import { activeProject } from "./project/storage";
import { skillRows, skillViewer } from "./skill-viewer";
import { agentKey, closeToAgents, takeStage } from "./agent/state";
import { mode as control } from "./arenas/mode";
import type { PracticeCtx } from "./arenas/practice";
import { bind, commands } from "./ui/commands";
import { studioApi } from "./api";
import { dragKey } from "./ui/gesture";
import { keymap } from "./ui/keymap";
import { GROUP_NAMES } from "./vfx/sources";

import { h } from "./ui/dom";
import { studioShell } from "./ui/shell";
import { themeCommands } from "./ui/theme-switch";
import { workspace, type WorkspaceId } from "./workspaces";
import { computed, signal } from "./ui/store";
import { taskPanel } from "./ui/progress";
import { viewSize } from "../../packages/core/view-size"; // Studio v2 L9: the canvas is the viewport cell

import type { ProjectSession } from "./project/lifecycle";
import { shellHost, type ShellHost } from "./project/host";
import { workspaceAccess } from "./project/capabilities";
import { renderHooks } from "./renderhooks";
// The parts mount() puts together (U4.2), each with its own state and a named list of what it takes from the others.
import { agentWindow } from "./mount/agent";
import { surroundedByDark } from "../../packages/project-api/environment";
import { askAgent } from "./mount/ask";
import { itemBrowser } from "./mount/browser";
import { stageCast } from "./mount/cast";
import { characterWorkspace } from "./mount/character";
import { stageChecks } from "./mount/checks";
import { clipBar, type ClipBar } from "./mount/clipbar";
import { pageCommands, shellCommands } from "./mount/commands";
import { moveCosts } from "./mount/costs";
import { stageCover } from "./mount/cover";
import { effectPlayer } from "./mount/effects";
import { emptyStage } from "./mount/emptystage";
import { filming } from "./mount/film";
import { sceneHandle, testHandle, uiHandle } from "./mount/handle";
import { labTools } from "./mount/lab";
import { libraryWorkspace, pointerHints, sfxWorkspace } from "./mount/library";
import { effectRows, placedEffects, type PlacedEffects } from "./mount/placed";
import { placedSounds, type PlacedSounds } from "./mount/sounds";
import { pageLoader } from "./mount/loading";
import { moveList } from "./mount/movelist";
import { moveRunner } from "./mount/moves";
import { noteHost } from "./mount/notehost";
import { lookUnder, pickMenu } from "./mount/pickmenu";
import { paletteRows } from "./mount/offers";
import { itemStage } from "./mount/onstage";
import { shellPanes } from "./mount/panes";
import type { Player, Skill, Timeline } from "./mount/parts";
import { playback } from "./mount/playback";
import { practiceRoom } from "./mount/room";
import { workspaceRouter } from "./mount/router";
import { effectRuns } from "./mount/runs";
import { stageModes } from "./mount/stagemode";
import { staging } from "./mount/staging";
import { startUp } from "./mount/startup";
import { stateHost } from "./mount/statehost";
import { targets } from "./mount/targets";
import { cameraBar, topBar } from "./mount/topbar";
import { undoScope } from "./mount/undo";
import { clipVersions } from "./mount/versions";
import { workshopWorkspace } from "./mount/workshop";

export type StudioHost = ShellHost;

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
  const book = characterBook(characters);
  const root = document.documentElement;
  root.classList.add("studio-shell");
  // U1.1: errors after start-up show as messages (apps/studio/toast.ts, apps/studio/ui/errors.ts).
  const faults = showFaults();
  // Xưởng nhân vật's data is the project's routes (round A2; the default since A7); `?avatars=mock` uses the in-browser
  // mock the tests drive.
  const avatarData = new URLSearchParams(location.search).get("avatars") === "mock" ? mockAvatarApi() : { api: httpAvatarApi(activeProject()), agent: null };
  // The rows of the tree, the item on stage and the stands items show on (apps/studio/mount/cast.ts).
  const cast = stageCast({
    session,
    host,
    choose: (it) => choose(it),
    rows: { add: (it) => tree.add(it), remove: (id) => tree.remove(id) },
    live: () => avatarData.agent === null,
  });
  // Round A3: Xưởng nhân vật's spot on the shared stage; while its workspace shows it is the subject the camera frames and
  // the item is put away (apps/studio/mount/workshop.ts).
  const workshopSpot = avatarStage(host.scene, { look: studioLook });
  const inWorkshop = () => workshop.on();
  // Studio v2 L9: the canvas's box in window px, which is the shell's viewport cell (written by the shell below); the
  // reference video and the rooms are placed in it, and __studio.ui.viewport() gives it (Studio v3 F2 took the old name away).
  const safe = { left: 0, top: 0, right: viewSize().width, bottom: viewSize().height };
  const setWorkspace = (id: WorkspaceId) => router.setWorkspace(id);
  // The camera, the shared stage, what the camera frames and what stands on the stage (apps/studio/mount/staging.ts).
  const { cam, stage, subject, stands, floor, dummy, clean } = staging({ host, cast, environment, workshop: { on: inWorkshop, spot: workshopSpot }, room: () => room.on(), bent });
  /** The points of an effect are as large as they are near, whatever the lens: from 24 times as far they would shrink. */
  function bent() {
    if (!host.zooms) return t("the stage of this project is always drawn with perspective");
    // The item behind the workshop, with its effects, is put away.
    if (inWorkshop()) return "";
    const src = vfx?.state()?.src;
    return (src && !src.startsWith("clip:")) || placed?.api.placed().some((p) => p.here) ? t("an effect plays, and it is drawn right only with perspective") : "";
  }
  // The item's moves, on the game's clock (apps/studio/mount/moves.ts).
  const moves = moveRunner({
    moves: effects?.moves ?? {},
    host,
    cast,
    dummy,
    now: () => nowOf(),
    tl: () => tl,
    vfx: () => vfx,
    skill: () => skill,
    room: () => room.on(),
    // Studio v3 F1: a move asked for in Xưởng nhân vật plays in Nhân vật, as choosing an item does.
    toStage: () => inWorkshop() && setWorkspace("character"),
    fight: () => fightFirst(),
    measure: (label, over, again) => perf.begin(label, over, again),
    draw: () => rows.draw(),
    cut: () => cam.cut(),
  });
  const floorAt = new T.Vector3();
  // Set up below, once the shell exists.
  let tl: Timeline | null = null;
  // Studio v2 L5: the dock's lanes of the clip's marks (apps/studio/ui/lanes.ts).
  let lanes: ClipBar["lanes"] | null = null;
  // Studio v2 A3: the animation viewer's inspector (apps/studio/inspect.ts), set up with the timeline.
  let insp: ClipBar["insp"] | null = null;
  let ref: ReturnType<typeof studioRefVideo> | null = null;
  // The effect player (Studio v2 V1, apps/studio/vfx/player.ts): set up with the VFX drawer, ticked from the first frame.
  let vfx: Player | null = null;
  // Studio v2 A4: the Kỹ năng tab (apps/studio/vfx/skill.ts), set up with the player.
  let skill: Skill | null = null;
  // The effects placed on the project's characters (apps/studio/mount/placed.ts), of a project that uses the library.
  let placed: PlacedEffects | null = null;
  // The sounds laid on their clips (apps/studio/mount/sounds.ts), in a project with a sound library.
  let laidSounds: PlacedSounds | null = null;
  let markKey = "";
  let shownSpeed = 1;
  // Fixed steps for the replay check (apps/studio/replay.ts): set up before the shell, used from the first frame.
  const replay = studioReplay(() => vfx?.canvas() ?? host.canvas);
  // Whether the stage is drawn at all (apps/studio/mount/cover.ts): asked once a frame, when the shell knows what shows.
  const cover = stageCover({ sh: { get mainNow() { return sh.mainNow; } }, vfx: () => vfx, stage, cast, perf: () => perf });
  function each(raw: number) {
    raw = replay.step(raw);
    // Studio v2 A4: the speed curve of the move playing (apps/studio/vfx/skill.ts). A film has the clip at its own speed.
    if (!replay.filming) raw = skill?.each(raw, replay.fixed) ?? raw;
    vfx?.tick(raw, replay.fixed);
    placed?.tick(raw);
    sh.playing(!!vfx?.onRow() || (sh.ws.peek() === "arena" && !room.on()), !!vfx?.arriving(), sh.ws.peek() === "library" && measured.clips().length > 0);
    cover.tick();
    // The fight loop has already applied Mv.slowmo. The Hiyuki stand
    // expects wall seconds plus a rate for animation and audio. Fixed
    // replay supplies its own unscaled step.
    const avatarRate = host.rate();
    const wall = !replay.fixed && avatarRate > 0 ? raw / avatarRate : raw;
    cast.tick(raw, wall, avatarRate);
    laidSounds?.tick();
    // Xưởng nhân vật (round A6): the VRM of steps 5-7 runs on wall time; the workshop sets the fight's rate to 0.
    workshopSpot.tick();
    floor(!room.on() && measured.travels() ? measured.root(floorAt) : null);
    insp?.tick(replay.fixed ? raw : undefined);
    // An item put away in the Phòng tập keeps its clip, its move and its place until it is back.
    if (!room.on() || control.captured) tl?.frame();
    lanes?.frame();
    ref?.frame();
    if (tl && tl.speed !== shownSpeed) {
      // The rows' ½ and ¼ follow the bar's.
      shownSpeed = tl.speed;
      rows.draw();
    }
    // Timeline ticks follow the clip and the notes.
    const key = (tl?.clip ?? "") + "|" + (notes?.rev ?? 0);
    if (key !== markKey) {
      markKey = key;
      marks();
      tree.counts((id) => (notes?.notes ?? []).filter((n) => !roomOf(n) && n.item === id && n.status !== "done").length);
    }
    // What a move still has to do waits while its clip is filmed.
    if (!replay.filming) moves.frame(Math.min(raw, 1 / 24));
    return raw;
  }
  const frame: PracticeCtx["frame"] = (dt, eye, look, v) => cam.frame(replay.camera(dt), eye, look, v);
  host.view(frame, each);

  // ---- Guide and keys -------------------------------------------------------
  const skills = import.meta.env.DEV && effects?.videos ? skillViewer((r) => (cam.giveBack(), host.rate(r)), effects.videos) : null;
  const guide = studioGuide(() => ({ label: workspace(sh.ws.peek()).label, room: sh.ws.peek() === "arena", captured: control.captured, fight: room.fightKeys() }));
  // The guide's button, the Studio's own, in the top bar's corner beside what the project's page brings there.
  const helpButton =
    (document.getElementById("help") as HTMLButtonElement | null) ??
    (document.querySelector<HTMLElement>("body > aside") ?? document.body.appendChild(h("aside"))).appendChild(h("button", { id: "help", type: "button" }, "?"));
  helpButton.title = t("Studio guide (?)");
  helpButton.setAttribute("aria-label", t("Studio guide"));
  bind(helpButton, "guide.toggle");

  // ---- Shell ----------------------------------------------------------------
  // Studio v2 L4: the docked grid (apps/studio/ui/shell.ts). Which workspace shows which tab is its contract
  // (apps/studio/workspaces.ts, Studio v3 W1); Hiệu năng is in every dock, Số đo and Tham khảo where a clip or a move is studied.
  const sh = studioShell({
    inspector: [
      { id: "book" },
      { id: "rig" },
      { id: "shader" },
      { id: "skill" }, // Studio v2 A4: a move's layers, seed, speed curve and presets (apps/studio/vfx/skill.ts)
      { id: "effect" }, // Studio v2 V4: the picked reference card
      { id: "sound" }, // Studio v3 W5: the sound picked in the Thư viện SFX (apps/studio/sfx/panel.ts)
      // Studio v2 A5: hit-stop, shake, pictures, the QA bundle (apps/studio/qa.ts); the Phòng tập's first tab (Studio v3 W7).
      { id: "checks" },
      { id: "clip" },
      { id: "reference" },
      { id: "notes" },
    ],
    dock: [
      { id: "timeline" },
      { id: "performance" },
      { id: "motion" },
      { id: "versions" }, // CP3: a clip as it was and as it is (apps/studio/versions/panel.ts)
      { id: "compare" },
      { id: "measure" },
      { id: "dossier" },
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

  const panes = shellPanes(sh);
  // The subject on stage, as the rig and the comparison read it.
  const onStage = signal("");
  // The items: the tree with its pictures and the one-row picker (apps/studio/mount/browser.ts).
  const inCharacter = computed(() => sh.ws() === "character");
  const browser = itemBrowser({
    sh, host, cast, cam, replay, onStage, inCharacter,
    skills: { rows: skillRows(effects?.videos), show: (id) => skills?.show(id) },
    choose: (it) => choose(it),
    rigged: () => rig.added() > 0 || parts.count.peek() > 0,
    model: () => character.model(),
    moves: () => !!nowOf().name,
  });
  const { tree } = browser;
  emptyStage({ sh, cast, onStage }); // U4.8: where a project with nothing on its stage begins
  // Round A3: the Xưởng nhân vật workspace; its part of the browser is put in the column below, in the parts' order.
  const workshop = workshopWorkspace({ sh, host, cast, spot: workshopSpot, data: avatarData, stage: { clean, cut: () => cam.cut(), rest: moves.drop }, cam, sync: () => sync(), choose: (it) => choose(it), setWorkspace, picture: () => qa.frame() });
  undoScope({ sh, project: session.project.id, cast, workshop: workshop.api }); // U4.4 (apps/studio/mount/undo.ts)
  // The camera's bar on the picture (apps/studio/mount/topbar.ts).
  const camera = cameraBar();
  // U2.2: bumped when the item's effect sources change after it is on stage (HIYUKI's takes come once her file is in).
  const sourcesRev = signal(0);
  const anim = sh.section(panes.part("clips"), "clips");
  const fx = sh.section(panes.part("moves"), "moves");
  // Thư viện VFX (apps/studio/mount/library.ts).
  const hints = pointerHints();
  const library = libraryWorkspace({ sh, session, reference: access.has("library"), hints, vfx: () => vfx, tl: () => tl, item: () => cast.item.id, setWorkspace });
  // Xưởng nhân vật (round A3): the project's characters.
  sh.section(workshop.section, "charakuru");
  const sfxPart = sfxWorkspace({ sh, sounds, own: session.own, tl: () => tl, clips: () => measured.clips(), item: () => cast.item.id, setWorkspace }); // Thư viện SFX (apps/studio/mount/library.ts)
  // The move head and the rows of the item's moves (apps/studio/mount/movelist.ts).
  const rows = moveList({ pane: fx, moves, cast, dummy, tl: () => tl, again: () => runs.again(), replay: (id) => runs.replay(id), videos: !!skills });
  // "Cảnh" and "Âm thanh" are floating layers: the first hangs from the camera's bar on the picture, the second from the top bar.
  const scene = panes.part("scene");
  // The stage's mode in every workspace and the Phòng tập's test backdrops (apps/studio/mount/stagemode.ts).
  const modes = stageModes({ stage, ws: () => sh.ws.peek(), clean, sync: () => sync() });
  const { setArena, stageFor, allowedKey } = modes;
  scene.append(modes.modeRow);
  // The project's scene controls (Studio Demo: Bloom, Độ nét, Giảm chớp), the buttons in a row of chips.
  scene.append(...ctl.place("scene", { chips: true }));
  // Đấu sĩ, đối thủ, HUD and the way in (apps/studio/mount/room.ts).
  const room = practiceRoom({
    session, sh, cast, host, dummy, onStage,
    stage: { clean, cut: () => cam.cut(), workshop: inWorkshop },
    panel: { picture: (id) => browser.pictures.of(id), backdrop: modes.backdrop, fight: ctl.place("practice") },
    open: { choose: (it) => choose(it), workspace: setWorkspace, why: () => access.why("arena"), needFight: (under) => needFight(under) },
    run: () => ({ cam, tl: tl!, frame, each, now: nowOf, looped: () => moves.looped?.id ?? null, loop: moves.resume, sync, snapshot: read, restore: (s) => stateApi.restore(s) }),
  });
  const audio = panes.part("audio");
  audio.append(...ctl.place("audio"));
  const notePane = sh.tabs.inspector.pane("notes");
  // A video of the original beside the stage or over it, on the clip's frame (plan C1).
  const refPane = sh.tabs.inspector.pane("reference");
  // Long jobs of the Lab (Studio v2 L3b): a bar each, n of N, with "Dừng" (apps/studio/ui/progress.ts), over the dock's tabs.
  sh.tabs.dock.list.after(taskPanel());
  const perf = studioPerf(host.scene, panes.lab("performance"), panes.shown("performance"), cover.rests);
  // Nhân vật: the rig, what the item draws, its book (apps/studio/mount/character.ts).
  const character = characterWorkspace({ sh, panes, host, cast, subject, onStage, inCharacter, book, rows: tree, choose: (it) => choose(it), shot: () => cam.shot, hasMoves: access.has("vfx") });
  const { rig, parts } = character;
  // An agent may have the camera and the look for a picture (apps/studio/mount/agent.ts): the user's again at once.
  const giveBack = () => (cam.giveBack(), rig.giveBack());
  // U2.1: the subject of the timeline and the measuring tools (apps/studio/mount/playback.ts, apps/studio/subject.ts).
  const measured = playback({ host, cast, unloop: moves.unloop, clocks: [() => insp, () => vfx], bones: () => rig.bones(), skins: () => rig.skins() });
  const nowOf = (): Now => measured.now();
  if (session.caps.audio)
    laidSounds = placedSounds({
      audio: session.caps.audio,
      item: () => cast.item.id,
      now: nowOf,
      rate: () => measured.rate(),
      fps: () => tl?.fps ?? 30,
      on: () => sh.ws.peek() !== "arena" && sh.mainNow.peek() === null && !replay.fixed,
      toast,
      own: session.own,
    });
  // The measuring tools of a clip or a move (apps/studio/mount/lab.ts).
  // Silent for as long as anybody asks for it.
  let quiet = 0;
  const hush = (on: boolean) => session.caps.audio?.hush?.((quiet += on ? 1 : -1) > 0);
  const { motion, shader, measure } = labTools({ panes, host, cast, stage, cam, stands, playback: measured, moves, shell, tl: () => tl, vfx: () => vfx, ref: () => ref, setArena, inCharacter, hush });
  // Undo, redo, notes, the way into the fight, the Cảnh and Âm lượng layers, the status bar (apps/studio/mount/topbar.ts).
  const { tbar, noteButton } = topBar({ sh, camera, scene, audio, hints, practice: !!practice });
  // Hoạt ảnh: the clip inspector, the timeline and its lanes (apps/studio/mount/clipbar.ts).
  ({ insp, tl, lanes } = clipBar({ sh, panes, host, cast, book, playback: measured, motion, giveBack, bones: () => rig.bones(), list: anim, transport: tbar, effects: effectRows(() => placed), library: access.has("library"), sounds: laidSounds?.rows }));
  // CP3: a clip as it was and as it is (apps/studio/mount/versions.ts).
  const kept = clipVersions({ panes, hush, host, cast, cam, playback: measured, skins: () => rig.skins(), paint: rig.paint, bar: { insp, tl }, noted: () => notes.refresh() });
  document.body.append(shell);
  sh.layout();
  themeCommands();
  // Studio v2 L1: the one key table (apps/studio/ui/keymap.ts). M presses the speaker button.
  // Outside the Phòng tập the fight's keys (E Q F R Shift, WASD, T I X B 4 V Tab, 1 2) do nothing (G5).
  keymap({ lists: ".st-tree, .st-clips, .st-fxlist, .sfx-list, .av-list, .st-notes", dialog: () => guide.shown || notes.writing, modal: () => !!skills?.open, says: (why) => void toast(why), first: (e) => dragKey(e) || agentKey(e) || !!ref?.key(e), shell });
  // The commands every page has (apps/studio/mount/commands.ts): sound, undo, the guide, Esc, the fight's keys, R.
  session.own(commands.add(...pageCommands({ sh, guide, notes: () => notes, tree, moves, tl, room: room.keys })));
  ref = studioRefVideo(refPane, shell, {
    now: () => nowOf(),
    place: () => (nowOf().name ? { item: cast.item.id, clip: nowOf().name } : null),
    item: () => cast.item.id,
    stopped: () => tl?.stopped ?? true,
    speed: () => tl?.speed ?? 1,
    fps: () => tl?.fps ?? 30,
    safe: () => safe,
    // An effect's room has a picture and a camera of its own.
    figure: (m) => (vfx?.canvas() ? null : measure.figure(m)),
    drawn: (then) => void hooks.after("reference.lay", then),
  });

  // Hiệu năng's buttons: every move of the item measured in turn (apps/studio/mount/costs.ts).
  const costs = moveCosts({ perf, moves, onStage });
  // Runs in fixed steps for the tools: sources, replays, baselines, seeds, the speed curve (apps/studio/mount/runs.ts).
  const runs = effectRuns({ host, cast, moves, replay, now: nowOf, tl: () => tl, vfx: () => vfx, skill: () => skill, fight: () => fightFirst(), cut: () => cam.cut() });
  const compare = studioCompare(panes.lab("compare"), panes.shown("compare"), computed(() => `${onStage()}#${sourcesRev()}`), replay, {
    entries: () => runs.sources.entries().map((e) => ({ id: e.id, name: e.name, group: GROUP_NAMES[e.group] })),
    item: () => cast.item.id,
    now: () => vfx?.api.active()?.id.replace(/^game:[^:]+:/, ""),
    run: (id) => void runs.sources.run(id),
    ready: (id) => runs.sources.ready(id),
    twice: (id, t) => runs.check(id, 45, t),
    plan: (id) => runs.sources.plan(id),
    state: () => read(),
    heldAt: (id) => runs.sources.heldAt(id),
  });
  const measureItem = character.cost(perf, costs.records());

  // The effect player, the Kỹ năng tab and Hồ sơ (apps/studio/mount/effects.ts), then the grid of Thư viện VFX.
  const player = effectPlayer({
    session, reference: access.has("library"), sh, host, cast, cam, subject, panes, moves, runs, rows, replay, perf, shader, onStage, sourcesRev,
    pane: fx,
    rooms: library.rooms,
    now: nowOf,
    playback: measured,
    dummy,
    tl: () => tl,
    bones: () => rig.bones(),
    fight: () => fightFirst(),
    placedEffects,
    setWorkspace,
  });
  vfx = player.vfx;
  skill = player.skill;
  placed = player.placed;
  const libraryPart = library.start(vfx, placed);
  player.dossier();

  // Loading an item or the fight in the page, behind a cover over the viewport (apps/studio/mount/loading.ts).
  const { loaded, bring, needFight, fightFirst } = pageLoader({ host, box: () => sh.box(), waits: () => [tree.root, browser.picker, anim, tbar, rows.list], apart: () => cast.apart() });
  // Putting an item on stage and what the shell says of it (apps/studio/mount/onstage.ts).
  const { choose, pick, sync, marks } = itemStage({
    sh, host, cast, cam, camera, tree, modes, room, moves, rows, dummy, tl, onStage, sourcesRev,
    inWorkshop,
    clean,
    vfx: () => vfx,
    skill: () => skill,
    lanes: () => lanes,
    notes: () => notes,
    unrig: () => (parts.all(), rig.reset()),
    page: { loaded, bring, needFight, fightFirst },
    setWorkspace,
  });

  // What lies under a point of the picture: not in a room's own, nor where somebody stands in the item's place (the Training room, the Character workshop).
  const under = lookUnder({ host, cast, elsewhere: () => !!vfx.canvas() || !!room.instead() || inWorkshop() });
  pickMenu({ canvas: host.canvas, under, cam, rig, parts, picture: document.getElementById("st-picture")! });
  // Ghi chú, written on where the Studio is and going back there (apps/studio/mount/notehost.ts).
  const notes = noteHost({
    host, cast, stage, cam, panes, tl, vfx, sync, setArena, allowedKey,
    look: under,
    unlend: () => rig.giveBack(),
    read: () => read(),
    here: () => here(),
    tried: () => shader.tried(),
    copyLink: (s) => copyLink(s),
    instead: () => room.instead(),
    arenas: environment?.names,
    palette: () => effects?.palette?.(),
    choose: (it) => choose(it),
    restore: (state, stop) => stateApi.restore(state, stop),
    versions: kept,
    pane: notePane,
    button: noteButton,
  });
  void kept.ready.then(() => notes.refresh());

  // Which workspace shows, and the way back out of the fight (apps/studio/mount/router.ts).
  const router = workspaceRouter({ sh, access, stage, modes, room, vfx: () => vfx, clean, ownStand: () => cast.playable.has(cast.item.id) });
  // ---- Commands (Studio v2 L1) -------------------------------------------------
  // Every button of the shell runs one of these (data-cmd); the timeline, notes and Lab tools add their own.
  // The project's controls bring their own commands (apps/studio/controls.ts); #mute is the project page's speaker.
  // What ui.show, ui.toggle, a link's tabs and __studio.ui open, by id (apps/studio/mount/targets.ts).
  const opens = targets({ sh, setWorkspace, has: (id) => access.has(id), rows: { shader, rig }, onPress: cam.onPress });
  const speakerButton = document.getElementById("mute");
  if (speakerButton) speakerButton.dataset.cmd = "audio.mute";
  session.own(commands.add(
    ...shellCommands({ sh, access, cam, sync, opens, setWorkspace }),
    ...rows.commands,
    ...library.commands,
    { id: "skill.show", title: t("My skills (when run on this machine)"), group: "VFX", enabled: () => !!skills, run: (id) => skills?.show(id as string | undefined) },
    ...modes.commands,
    ...room.commands,
    // The project's controls (Studio Demo: fight.reset, scene.quality, scene.bloom, scene.reduceFlash,
    // audio.mixMute), with their undo steps.
    ...ctl.commands,
  ));

  // ---- State round trips and the command palette (Studio v2 L7) -----------------------------------------------------
  // apps/studio/state.ts, on what the Studio reads and applies (apps/studio/mount/statehost.ts).
  const { read, here, stateApi, copyLink } = stateHost({
    sh, cam, stage, tl, vfx, skill, shader, replay, rig, parts, ctl, cast, dummy,
    palette: () => effects?.palette?.() ?? "",
    loaded,
    bring,
    captured: () => control.captured,
    moves: {
      find: moves.find,
      async start(f, late) {
        moves.once();
        await fightFirst(); // Studio v3 B2
        return !late() && (void moves.run(f), true);
      },
      wantDummy: rows.wantDummy,
    },
    go: { workspace: setWorkspace, choose: (it) => choose(it), pick: (it) => pick(it), arena: setArena, allowedKey, tab: opens.panelTab, row: opens.row, rowNow: opens.rowNow, sync },
  });
  // Ctrl+K: the rows of the commands that take an argument, and what it finds by name (apps/studio/mount/offers.ts).
  const commandPalette = paletteRows({
    session, sh, host, cast, moves,
    opens,
    opponents: room.opponents,
    rooms: library.rooms,
    sources: () => vfx!.api.sources("clip"),
    settings: () => [...shader.settings(), ...rig.settings()],
    pick: (it) => pick(it),
    async open(ws) {
      setWorkspace(ws);
      if (ws === "sfx") await sfxPart.open();
      if (ws === "library") await libraryPart.open();
    },
  });
  session.own(commands.add({ id: "link.copy", title: t("Copy a link to this exact place, to share it"), group: t("Navigation"), run: () => copyLink() }));

  // The address applied and the first item on stage (apps/studio/mount/startup.ts).
  const { ready, showSaved } = startUp({
    session, sh, host, cast, cam, stage, state: stateApi, read, choose, pick,
    stageFor,
    toWs: router.toWs,
    setWorkspace,
    enterFight: () => room.api.enter(),
    skill: (id) => skills?.show(id),
  });
  void ready.then(cover.begin, cover.begin);
  // For tests and tools: version 1 as before but `safe` (tests/contracts/studio-api.json), plus versions 2 and 3 (apps/studio/api.ts).
  Object.assign(window, {
    __studio: studioApi({
      // Studio v2 G9b: a promise, and the page never reloads. Studio v2 G9c: it resolves once the item is on stage,
      // after loading it in the page if it must; it rejects (with the link to a page that has it) if that cannot be done.
      choose: (id: string) => pick(cast.find(id)),
      ready,
      loaded,
      // Round 5: the open project's id, and the timeline by its full name.
      project: session.project.id,
      timeline: tl,
      ...sceneHandle({ host, cast, cam, stage, modes, subject, playback: measured, moves, wantDummy: rows.wantDummy, fight: () => fightFirst(), setArena, sync }),
      notes,
      tl,
      perf: { item: measureItem, live: perf.live, costs: () => perf.costs, all: costs.all, busy: () => perf.busy },
      rig,
      // Studio v2 A2: the book of characters (apps/studio/characters/).
      // Round A8: .project, the characters finished in Xưởng nhân vật (refresh, pick, list, probe).
      // U2.3: .show(model) puts a saved model on stage (Tài nguyên's Xem 3D, ?model=), false for one the project pins;
      // .saved, the saved models' items (list, probe).
      characters: Object.assign(character.chars, { project: cast.made, saved: cast.saved, show: showSaved }),
      motion,
      versions: kept,
      // Studio v2 A3: clips at their own rate, bone and foot-lock markers, quick attach (apps/studio/inspect.ts).
      inspect: insp.api,
      shader,
      // Studio v2 L7: grab(), the picture in the 16:9 frame at 320x180, for the link and baseline checks.
      replay: { check: runs.check, fixed: () => replay.fixed, grab: () => replay.grab(), shot: runs.shot },
      vfx: Object.assign(vfx.api, placed?.api),
      // The sounds laid on the clips (apps/studio/mount/sounds.ts).
      sounds: laidSounds && { settled: laidSounds.settled },
      compare,
      ref,
      measure,
      // Round A3: Xưởng nhân vật (apps/studio/avatar/workspace.ts).
      avatar: workshop.api,
      practice: room.api,
    }, uiHandle({ sh, opens, safe }), {
      snapshot: () => read(),
      restore: (s) => stateApi.restore(s),
      link: (s) => stateApi.link(s),
      palette: commandPalette,
    }),
  });

  // ---- Studio v2 A5: the Perf HUD and the testing tools (apps/studio/perfhud.ts, apps/studio/qa.ts) --------------------
  const hud = perfHud(perf, sh.status, cover.rests);
  const qa = stageChecks({ sh, host, cast, cam, tl, vfx, skill, moves, replay, perf, practice, dummy, giveBack, now: nowOf, read, restore: (s) => stateApi.restore(s), fight: () => fightFirst(), beside: rows.head });
  // The clip on the bar as an MP4 (apps/studio/mount/film.ts).
  const { command: filmClip, film } = filming({ sh, host, cast, cam, tl, vfx, moves, replay, playback: measured, hush, listen: session.caps.audio?.listen, settled: () => Promise.all([placed?.api.settled(), laidSounds?.settled()]).then(() => {}, () => {}), button: camera.filmButton, look: rig.label, hidden: () => parts.count.peek() });
  session.own(commands.add(filmClip));
  // What an agent can do here once the user lets it use this window (apps/studio/mount/agent.ts).
  const agent = agentWindow({
    project: session.project.id,
    sh, tl, cast, cam, moves, placed, perf, motion, sync, giveBack,
    figure: measured, versions: kept,
    look: rig,
    hidden: () => parts.count.peek(),
    note: notes.place,
    state: { snapshot: () => read(), restore: (s, stop) => stateApi.restore(s, stop), link: (s) => stateApi.link(s) },
    frame: () => qa.frame(true),
    film,
    dark: () => surroundedByDark(host.scene),
    workshop: inWorkshop,
    instead: () => room.instead(),
    hush,
    writing: () => notes.writing,
    playing: () => control.captured,
  });
  session.own(commands.add(...agent.commands));
  // The way to one: a text to paste, with the place in it (apps/studio/mount/ask.ts).
  session.own(commands.add(...askAgent({ project: session.project.id, library: access.has("library"), rooms: library.rooms, cast, tl, moves, vfx, notes, read: () => read() })));
  session.own(() => void closeToAgents());
  session.own(control.on((fights) => fights && takeStage()));
  // Its Hit-stop and Rung stand in the move head: off for an item that fights nothing.
  rows.chips();
  Object.assign((window as unknown as { __studio: { perf: object } }).__studio.perf, { memory: perf.memory, hud: hud.state });
  Object.assign((window as unknown as { __studio: object }).__studio, { qa, agent: agent.call });
  Object.assign((window as unknown as { __studio: object }).__studio, testHandle({ hooks, faults }));

  // ---- Studio v2 A4: the Kỹ năng tab's test handle (apps/studio/vfx/skill.ts) ----------------------------------------
  if (skill) Object.assign((window as unknown as { __studio: object }).__studio, { skill: { ...skill.api, runs: runs.seeds, measure: runs.ramp } });
}
