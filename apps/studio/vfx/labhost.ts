// Rooms in the Studio (docs/roadmap.md section 8, loop V2). A room is not an item of the tree: it mounts over the
// stage area through a LabHost, draws with its own renderer (viewport.ts) and hands its effects to the player as
// sources. Until the docked shell (L4) has a [data-ui="viewport"] region, the room covers the stage area the Studio
// keeps free of panels, and rooms open only through window.__studio.vfx (open, close, rooms).
//
// Studio v3 N2: a room stands on the shared stage (apps/studio/stagekit/, docs/roadmap.md 2.3). It builds no backdrop,
// floor or fog of its own and sets no background: it asks ctx.stage.dress() for the stage (the cyclorama, the floor
// disc and its grid), and the host takes the stage away with the room. Every room offers the stage's two modes, Sáng
// and Tối; rooms open in Tối, where glows read. The stage's parts are unlit, so a room's own lights light only its
// content. Since the audit (rows 11 and 18 of docs/research/studio-audit.md) every room draws the stage as the main
// view does, through stagekit's `look` (ownStage): the grade, the vignette and ACES of the main view's post chain, which
// a room's renderer does not have, so the backdrop and the floor read as in every workspace. For the comparison with the sealed labs (tests/vfx-rooms-frozen.mjs) a test turns `frozen` on: the room
// is then dressed in its lab's own backdrop (./frozen.ts) instead, so its content can be compared pixel for pixel.
import * as T from "three";
import { lookColour, ownStage, modeLabel, type StageMode } from "../stagekit";
import type { EffectSource, Outcome } from "./source";
import type { RoomView } from "./viewport";
import type { CastRoom, RoomInfo } from "../../../packages/project-api/effects";
import type { PadInfo } from "./paintpad";
import { commands } from "../ui/commands";
import { reported } from "../ui/errors";
import { button } from "../ui/button";
import { slider } from "../ui/slider";
import { select } from "../ui/select";
import { h } from "../ui/dom";

// Studio v2 L1: a room's buttons are commands too. One id can name several buttons (eclipse's scenes): the argument is
// the button's label, and with none the id's only button runs. Nothing runs when no room is open.
const roomRuns = new Map<string, Map<string, () => void>>();
// A room's toggles and sliders (V7) are commands with a value: the argument is the new state or number.
const roomValues = new Map<string, (value: unknown) => void>();
const roomRun = (cmd: string, label: unknown) => {
  const set = roomValues.get(cmd);
  if (set) return set(label);
  const runs = roomRuns.get(cmd);
  (label === undefined && runs?.size === 1 ? [...runs.values()][0] : runs?.get(String(label)))?.();
};
const roomCommand = (cmd: string, title: string) => {
  if (!commands.has(cmd)) commands.add({ id: cmd, title, group: "Phòng", enabled: () => roomRuns.has(cmd) || roomValues.has(cmd), run: (l) => roomRun(cmd, l) });
};

/** Save `data` as a file called `name` (a room's JSON or PNG export). */
export function download(name: string, data: Blob) {
  const a = h("a", { download: name, href: URL.createObjectURL(data) });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/** Put the room's scene in the frame its lab opened on (`pose`), then fix what three.js sorts transparent parts by.
 *  three.js computes a bounding sphere the first time an object is drawn and keeps it: an InstancedMesh's or a
 *  SkinnedMesh's own, or the geometry's (a trail whose vertices move every frame keeps the first frame's). Its centre
 *  orders the parts, so a room that first draws another frame than its lab draws them in another order (V7, Thiên
 *  Lôi: 92 pixels at the bolt's tip). Parts hidden on that frame are left to their first frame, as in the lab. */
export function settle(scene: T.Object3D, pose: () => void) {
  pose();
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    const own = o as T.Object3D & { boundingSphere?: T.Sphere | null; computeBoundingSphere?(): void; geometry?: T.BufferGeometry };
    if (own.boundingSphere === null) own.computeBoundingSphere?.();
    else if (own.boundingSphere === undefined && own.geometry?.isBufferGeometry && own.geometry.boundingSphere === null) own.geometry.computeBoundingSphere();
  });
}

/** The sealed labs with a backdrop of their own outside the effect library (./frozen.ts). */
export type LabId = "arts" | "bloom" | "brush" | "koi" | "moon" | "tempest" | "trinity";
/** What ctx.stage.dress() put in a scene. The host takes it away when the room closes. */
export interface Dressing {
  /** Show or hide the floor and its grid (Huyết Hoa's "Lưới sàn" layer). */
  floor(on: boolean): void;
  /** Lục thức's lab tinted its background with the spell's colour; the shared stage keeps its own. */
  tint(color: T.ColorRepresentation, amount: number): void;
  /** Tam Ấn's lab let its background be picked; only its frozen backdrop takes it (the test's own colour). */
  background?(color: string): void;
  /** Hold one mode whatever the room's "Sân" says (a reference effect drawn in ink for paper); null follows it again. */
  hold?(m: StageMode | null): void;
  dispose(): void;
}
/** How a scene of the open room is dressed (labShell().stages()). */
export interface StageInfo {
  kind: "look" | "plain" | "lab";
  mode: StageMode | null;
  floor: boolean;
  root: boolean;
  /** "plain": the background colour (sRGB hex). */
  colour?: string;
}
/** The shared stage, as a room asks for it. */
export interface RoomStage {
  /** The comparison with the sealed labs is on: dress() gives the lab's own backdrop. */
  readonly frozen: boolean;
  /** Dress `scene`: the stage's backdrop, and its floor with the grid at `ground` (m, the room's ground; 0 by default),
   *  drawn with the main view's grade, vignette and ACES (stagekit's ownStage, Studio v3 N3), so it reads as in the
   *  main scene in a room drawn without them. `floorless` (a shader sample whose passes draw its whole scene again with
   *  their own materials) gets no floor and no quad: the backdrop's colour at the middle of the frame as a plain
   *  background. `lab` names the sealed lab whose backdrop the comparison draws instead; a room calls this where its
   *  lab built that backdrop, so the comparison makes its objects in the lab's order (three.js breaks ties in its draw
   *  order by the order objects were made). `solid: false`: the floor hides nothing under the ground (a reference
   *  drawn over a grid of lines, whose effects reach below it). */
  dress(scene: T.Scene, o?: { ground?: number; floorless?: boolean; lab?: LabId; solid?: boolean }): Dressing;
}

/** What a room gets from the Studio while it is mounted. */
export interface LabCtx {
  /** The room's own controls go here (the inspector of the shell to come). */
  panel: HTMLElement;
  /** The room's renderer and camera. */
  view: RoomView;
  /** A button that runs a command; `id` becomes its data-cmd. */
  command(id: string, label: string, run: () => void, title?: string): HTMLButtonElement;
  /** A button with two states. The command's argument is the new state; with none it flips. */
  toggle(id: string, label: string, on: boolean, set: (on: boolean) => void, title?: string): { root: HTMLButtonElement; set(on: boolean): void };
  /** A slider in a row with its name and value. The command's argument is the new value. */
  slider(id: string, label: string, range: { min: number; max: number; step?: number; value: number }, set: (value: number) => void, title?: string): { root: HTMLElement; set(value: number): void };
  /** A list to pick one value from (V8), in a row with its name. The command's argument is the value. */
  choice(id: string, label: string, options: { value: string; label: string }[], value: string, set: (value: string) => void, title?: string): { root: HTMLElement; set(value: string): void };
  /** A colour (#rrggbb) in a row with its name. The command's argument is the colour. */
  color(id: string, label: string, value: string, set: (value: string) => void, title?: string): { root: HTMLElement; set(value: string): void };
  /** A line of text (a search), in a row with its name. The command's argument is the text. */
  text(id: string, label: string, value: string, set: (value: string) => void, title?: string): { root: HTMLElement; set(value: string): void };
  /** A button that opens a file (a preset, a graph): `read` gets it. The command opens the file chooser. */
  file(id: string, label: string, accept: string, read: (file: File) => void, title?: string): HTMLButtonElement;
  /** The frame clock: the frame the player is on and whether it runs. */
  clock: { frame(): number; playing(): boolean };
  /** Hold the playing source on a frame, as the timeline's own scrub bar does. */
  seek(frame: number): void;
  /** Switch the playing source's outcome, or one of its layers, as the player's own controls do. */
  outcome(o: Outcome): void;
  layer(id: string, on: boolean): void;
  toast(text: string): void;
  /** A progress line; null clears it. */
  progress(text: string | null): void;
  /** The room changed its sources' layers or names: draw the player's controls again. */
  refresh(): void;
  /** The room replaces a source by another (the reference shelf, one effect at a time) and plays it. */
  swap(old: EffectSource | null, next: EffectSource): Promise<void>;
  /** The state to open in (a note's), or undefined. */
  initial: unknown;
  /** The shared stage the room stands on (N2). */
  stage: RoomStage;
}
export interface LabHost {
  readonly id: string;
  readonly title: string;
  mount(el: HTMLElement, ctx: LabCtx): Promise<void>;
  unmount(): void;
  sources(): EffectSource[];
  state?(): unknown;
  /** The room's paint pad (paintpad.ts), for the tests: what is on it now. */
  pad?(): PadInfo | null;
}

/** The part of the Studio the rooms need. */
export interface ShellHost {
  /** The project's rooms and the ones it supplies itself (its effects capability). */
  rooms: readonly RoomInfo[];
  castRoom?(id: string): Promise<CastRoom | undefined>;
  /** The project declares the reference library ("vfx-library"): every room of it opens, listed or not (rooms.ts). */
  library?: boolean;
  /** The stage area left free by the panels. */
  safe(): { left: number; top: number; right: number; bottom: number };
  /** Where the room's controls go. */
  panel: HTMLElement;
  /** The game's playback rate: 0 while a room is open, back after. */
  rate(r?: number): number;
  /** A short message; `error` for a room that could not open or close cleanly, with **Thử lại** for one that could
   *  not open (apps/studio/toast.ts). */
  toast(text: string, o?: { error?: boolean; action?: { label: string; run(): void } }): void;
  /** Sample the room's frames in the Lab's cost meter (apps/studio/perf.ts); returns the undo. */
  watch(scene: T.Scene): () => void;
  add(s: EffectSource): void;
  remove(s: EffectSource): void;
  activate(s: EffectSource): Promise<void>;
  /** The source playing now. */
  current(): EffectSource | null;
  clock: LabCtx["clock"];
  seek(frame: number): void;
  outcome(o: Outcome): void;
  layer(id: string, on: boolean): void;
  refresh(): void;
  /** The room `id` is about to close; `canvas` still holds its last frame (UX11). */
  leaving?(id: string, canvas: HTMLCanvasElement): void;
  /** A room has opened, or closed (null). */
  changed?(id: string | null): void;
}

/** The stage's mode in the rooms, kept for the next room and the next visit. */
const MODE_KEY = "vesper_room_stage_v1";
let roomMode: StageMode = (() => {
  try {
    return localStorage.getItem(MODE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
})();

/** Why something failed, in words for a toast. */
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What opening a room has done so far: each part is filled in as it is made, so a throw at any step undoes exactly
 *  what was done (U0.4, docs/research/studio-features.md, Rooms L1-L2). */
interface Opened {
  id: string;
  room: LabHost | null;
  view: RoomView | null;
  stage: HTMLElement | null;
  panel: HTMLElement | null;
  /** The game's rate before the room set it to 0; null until it did. */
  rate: number | null;
  unwatch: (() => void) | null;
  follow: number;
  dressings: Set<Dressing>;
  infos: Map<Dressing, () => StageInfo>;
  /** The room's sources were handed to the player. */
  added: boolean;
}

export function labShell(host: ShellHost) {
  /** The room that is open, set only once it has opened completely. */
  let open: (Opened & { room: LabHost; view: RoomView; panel: HTMLElement }) | null = null;
  /** The comparison with the sealed labs (tests only): rooms opened while it is on wear their lab's backdrop. */
  let frozen = false;
  let busy: Promise<unknown> = Promise.resolve();
  // What the last room's renderer still held after the room and the viewport's passes were disposed (a leak check).
  let left: { room: string; geometries: number; textures: number } | null = null;

  /** The cell the room draws in: the shell's viewport region, or a box over the free stage area. */
  function cell() {
    const region = document.querySelector<HTMLElement>('[data-ui="viewport"]');
    if (region) return { cell: region, stage: null };
    const stage = h("div", { class: "vx-stage" });
    stage.dataset.room = "";
    document.body.insertBefore(stage, document.getElementById("studio"));
    return { cell: stage, stage };
  }
  function place(stage: HTMLElement) {
    const s = host.safe();
    const box = `${Math.round(s.left)}|${Math.round(s.top)}|${Math.round(s.right)}|${Math.round(s.bottom)}`;
    if (stage.dataset.box === box) return;
    stage.dataset.box = box;
    Object.assign(stage.style, { left: s.left + "px", top: s.top + "px", width: Math.max(1, s.right - s.left) + "px", height: Math.max(1, s.bottom - s.top) + "px" });
  }

  /** Open a room. A throw at any step (a chunk that does not load, the viewport, the room's mount, its first source)
   *  undoes everything done so far, leaves no room open, toasts the reason and throws it on. */
  async function openRoom(id: string, state?: unknown) {
    await closeRoom();
    const t: Opened = { id, room: null, view: null, stage: null, panel: null, rate: null, unwatch: null, follow: 0, dressings: new Set(), infos: new Map(), added: false };
    try {
      const done = await mountRoom(t, state);
      host.changed?.(id);
      return done;
    } catch (e) {
      if (open === t) open = null;
      // The reason to show is this throw; what undoing a half-mounted room may throw is left out.
      teardown(t);
      // U1.2: the message offers the same open again (a chunk or a file that did not load may load now). The command
      // that asked for the room rejects with the same error, already shown (apps/studio/ui/errors.ts).
      host.toast(`Không mở được phòng ${t.room ? t.room.title : `"${id}"`}: ${reason(e)}`, { error: true, action: { label: "Thử lại", run: () => void openQueued(id, state).catch(() => {}) } });
      throw reported(e);
    }
  }
  async function mountRoom(t: Opened, state: unknown) {
    const id = t.id;
    const [{ room: factory }, { roomViewport }] = await Promise.all([import("./rooms"), import("./viewport")]);
    const make = await factory(id, host.rooms, host.castRoom, host.library);
    const { cell: box, stage } = cell();
    t.stage = stage;
    if (stage) place(stage);
    const view = (t.view = roomViewport(box));
    const room = (t.room = make());
    const lab = frozen ? await import("./frozen") : null;
    const dressings = t.dressings;
    /** What each dressing is, for __studio.vfx.roomStage(). */
    const infos = t.infos;
    /** Each stage dressed, by the mode it follows. */
    const kits = new Set<(m: StageMode) => void>();
    const stageOf: RoomStage = {
      frozen: !!lab,
      dress(scene, o = {}) {
        let d: Dressing;
        let kind: StageInfo["kind"];
        if (lab) {
          d = lab.labBackdrop(o.lab, scene);
          kind = "lab";
        } else if (o.floorless) {
          // No quad and no floor in a scene drawn again by the sample's own passes: the look's colour, cleared.
          kind = "plain";
          scene.fog = null;
          let held: StageMode | null = null;
          const follow = (m: StageMode) => void (scene.background = lookColour(held ?? m));
          follow(roomMode);
          kits.add(follow);
          d = {
            floor() {},
            tint() {},
            hold(m) {
              held = m;
              follow(roomMode);
            },
            dispose() {
              if (kits.delete(follow)) scene.background = null;
            },
          };
          infos.set(d, () => ({ kind, mode: held ?? roomMode, floor: false, root: false, colour: "#" + lookColour(held ?? roomMode).getHexString() }));
        } else {
          kind = "look";
          const own = ownStage(scene);
          own.ground(o.ground ?? 0);
          own.solid(o.solid !== false);
          scene.fog = null;
          let held: StageMode | null = null;
          const follow = (m: StageMode) => own.setMode(held ?? m);
          follow(roomMode);
          kits.add(follow);
          d = {
            floor: (on) => own.floor(on),
            tint() {},
            hold(m) {
              held = m;
              follow(roomMode);
            },
            dispose() {
              if (kits.delete(follow)) own.dispose();
            },
          };
          infos.set(d, () => ({ kind, mode: own.mode, floor: own.root.children.some((c) => c.name === "stage:floor" && c.visible), root: own.root.parent === scene }));
        }
        if (!infos.has(d)) infos.set(d, () => ({ kind, mode: null, floor: false, root: false }));
        const own = d.dispose;
        d.dispose = () => {
          if (!dressings.delete(d)) return;
          infos.delete(d);
          own();
        };
        dressings.add(d);
        return d;
      },
    };
    const panel = h("div", { data: { hook: "room-panel" }, class: "chips vx-roompanel" });
    panel.dataset.room = id;
    host.panel.append(panel);
    t.panel = panel;
    t.rate = host.rate();
    host.rate(0);
    const progress = h("output", { data: { hook: "progress" }, class: "vx-progress" });
    progress.hidden = true;
    await room.mount(box, {
      panel,
      view,
      command(cmd, label, run, title) {
        if (!roomRuns.has(cmd)) roomRuns.set(cmd, new Map());
        roomRuns.get(cmd)!.set(label, run);
        roomCommand(cmd, title ?? label);
        const b = button({ variant: "bare", cmd, args: label, attrs: { title } }, label);
        panel.append(b);
        return b;
      },
      toggle(cmd, label, on, set, title) {
        const b = button({ variant: "bare", cmd, attrs: { title } }, label);
        const paint = (to: boolean) => {
          on = to;
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", String(on));
        };
        roomValues.set(cmd, (to) => {
          paint(typeof to === "boolean" ? to : !on);
          set(on);
        });
        roomCommand(cmd, title ?? label);
        paint(on);
        panel.append(b);
        return { root: b, set: paint };
      },
      slider(cmd, label, range, set, title) {
        const out = h("output");
        const s = slider({ label, look: "native", ...range, attrs: { data: { cmd } }, onInput: (to) => void commands.run(cmd, to) });
        const paint = () => (out.textContent = String(s.value()));
        roomValues.set(cmd, (to) => {
          if (!Number.isFinite(Number(to))) return;
          s.set(Number(to));
          paint();
          set(s.value());
        });
        roomCommand(cmd, title ?? label);
        paint();
        const row = h("label", { class: "vx-row", title }, h("span", null, label), s.root, out);
        panel.append(row);
        return {
          root: row,
          set(to) {
            s.set(to);
            paint();
          },
        };
      },
      choice(cmd, label, options, value, set, title) {
        const s = select({ options, value, size: "sm", label, onChange: (to) => void commands.run(cmd, to) });
        s.select.dataset.cmd = cmd;
        roomValues.set(cmd, (to) => {
          if (!options.some((o) => o.value === String(to))) return;
          s.select.value = String(to);
          set(s.select.value);
        });
        roomCommand(cmd, title ?? label);
        const row = h("label", { class: "vx-row", title }, h("span", null, label), s.root);
        panel.append(row);
        return { root: row, set: (to) => (s.select.value = to) };
      },
      color(cmd, label, value, set, title) {
        const input = h("input", { type: "color", value, class: "vx-color", title, data: { cmd }, "aria-label": label, on: { input: () => void commands.run(cmd, input.value) } });
        roomValues.set(cmd, (to) => {
          if (typeof to !== "string" || !/^#[0-9a-f]{6}$/i.test(to)) return;
          input.value = to.toLowerCase();
          set(input.value);
        });
        roomCommand(cmd, title ?? label);
        const row = h("label", { class: "vx-row", title }, h("span", null, label), input);
        panel.append(row);
        return { root: row, set: (to) => (input.value = to) };
      },
      text(cmd, label, value, set, title) {
        const input = h("input", { type: "search", value, class: "vx-text", title, data: { cmd }, "aria-label": label, on: { input: () => void commands.run(cmd, input.value) } });
        roomValues.set(cmd, (to) => {
          if (typeof to !== "string") return;
          input.value = to;
          set(to);
        });
        roomCommand(cmd, title ?? label);
        const row = h("label", { class: "vx-row", title }, h("span", null, label), input);
        panel.append(row);
        return { root: row, set: (to) => (input.value = to) };
      },
      file(cmd, label, accept, read, title) {
        const input = h("input", { type: "file", accept, hidden: true, data: { cmd } });
        input.onchange = () => {
          const f = input.files?.[0];
          input.value = "";
          if (f) read(f);
        };
        if (!roomRuns.has(cmd)) roomRuns.set(cmd, new Map());
        roomRuns.get(cmd)!.set(label, () => input.click());
        roomCommand(cmd, title ?? label);
        const b = button({ variant: "bare", cmd, args: label, attrs: { title } }, label);
        panel.append(b, input);
        return b;
      },
      clock: host.clock,
      seek: host.seek,
      outcome: host.outcome,
      layer: host.layer,
      toast: host.toast,
      progress(text) {
        if (!progress.isConnected) panel.append(progress);
        progress.hidden = text === null;
        progress.textContent = text ?? "";
      },
      refresh: host.refresh,
      async swap(old, next) {
        if (old) host.remove(old);
        host.add(next);
        await host.activate(next);
      },
      initial: state,
      stage: stageOf,
    });
    // The stage's two modes, for every room on the stage (not in the comparison, where the lab's backdrop is drawn).
    if (!lab) {
      const modes: StageMode[] = ["dark", "light"];
      const set = (m: string) => {
        roomMode = m === "light" ? "light" : "dark";
        try {
          localStorage.setItem(MODE_KEY, roomMode);
        } catch {
          /* private mode: the choice lasts the visit */
        }
        for (const follow of kits) follow(roomMode);
        view.draw();
      };
      roomValues.set("room.stage", (to) => {
        if (!modes.includes(to as StageMode)) return;
        choice.select.value = String(to);
        set(String(to));
      });
      roomCommand("room.stage", "Sân chung: Sáng hay Tối");
      const choice = select({ options: modes.map((m) => ({ value: m, label: modeLabel(m) })), value: roomMode, size: "sm", label: "Sân", onChange: (to) => void commands.run("room.stage", to) });
      choice.select.dataset.cmd = "room.stage";
      const row = h("label", { class: "vx-row", title: "Sân chung: Sáng hay Tối" }, h("span", null, "Sân"), choice.root);
      panel.prepend(row);
    }
    t.unwatch = host.watch(view.meter);
    const opened = (open = Object.assign(t, { room, view, panel }));
    // The free stage area moves with the panels: follow it.
    const follow = () => {
      if (open !== opened) return;
      if (stage) place(stage);
      opened.follow = requestAnimationFrame(follow);
    };
    follow();
    opened.added = true;
    for (const s of room.sources()) host.add(s);
    const first = room.sources()[0];
    if (first && host.current() !== first) await host.activate(first);
    return room;
  }
  /** Undo what opening a room did, each part on its own: a part that throws keeps neither the others nor the game's
   *  rate from being put back. Returns the first throw, or null. */
  function teardown(o: Opened) {
    let first: unknown = null;
    const step = (f: () => void) => {
      try {
        f();
      } catch (e) {
        first ??= e;
      }
    };
    cancelAnimationFrame(o.follow);
    if (o.room && o.added) step(() => o.room!.sources().forEach((s) => step(() => host.remove(s))));
    if (o.unwatch) step(o.unwatch);
    if (o.room) step(() => o.room!.unmount());
    for (const d of [...o.dressings]) step(() => d.dispose());
    roomRuns.clear();
    roomValues.clear();
    if (o.view) step(() => void (left = { room: o.id, ...o.view!.dispose() }));
    o.stage?.remove();
    o.panel?.remove();
    if (o.rate !== null) step(() => host.rate(o.rate!));
    return first;
  }
  /** Close the open room. It always comes off and the game's rate always comes back; a part that failed is toasted. */
  async function closeRoom() {
    const o = open;
    if (!o) return;
    // UX11: the room's last picture, for its card (its canvas keeps the frame); never the sealed labs' of the tests.
    const canvas = frozen ? null : o.view.canvas;
    if (canvas) host.leaving?.(o.id, canvas);
    open = null;
    const e = teardown(o);
    host.changed?.(null);
    if (e === null) return;
    console.error(e);
    host.toast(`Phòng ${o.room.title} đóng chưa sạch: ${reason(e)}`, { error: true });
  }
  // One open or close at a time.
  const queued = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A) => {
    const run = busy.then(() => f(...a));
    busy = run.catch(() => {});
    return run;
  };
  const openQueued = queued(openRoom);
  return {
    open: openQueued,
    close: queued(closeRoom),
    get room() {
      return open?.room ?? null;
    },
    /** The canvas showing now, when a room is open. */
    canvas: () => open?.view.canvas ?? null,
    /** The room's renderer, for its program count and pixel probes. */
    gl: () => open?.view.gl ?? null,
    /** The room closed last, with the geometries and textures its renderer still held: 0 and 0 when it cleaned up. */
    left: () => left,
    /** What is on the open room's paint pad, if it has one. */
    pad: () => open?.room.pad?.() ?? null,
    /** The comparison with the sealed labs (tests): rooms opened from now on wear their lab's backdrop, or the stage. */
    frozen(on: boolean) {
      frozen = on;
    },
    /** The frozen Tam Ấn backdrop's colour (its lab's "Nền"), then a new frame. */
    labBackground(color: string) {
      for (const d of open?.dressings ?? []) d.background?.(color);
      open?.view.draw();
    },
    /** The stage's mode in the rooms. */
    mode: () => roomMode,
    /** The open room's stages: how each scene it dressed is dressed ("look": the shared stage drawn through stagekit's
     *  look; "plain": its colour as a background, given as `colour`; "lab": the comparison's lab backdrop), the mode each
     *  shows, whether its floor shows and its stage is in the scene. Null with no room open. */
    stages: () => (open ? [...open.infos.values()].map((f) => f()) : null),
  };
}
