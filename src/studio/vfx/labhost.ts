// Rooms in the Studio (STUDIO_PLAN_V2.md section 8, loop V2). A room is not an item of the tree: it mounts over the
// stage area through a LabHost, draws with its own renderer (viewport.ts) and hands its effects to the player as
// sources. Until the docked shell (L4) has a [data-ui="viewport"] region, the room covers the stage area the Studio
// keeps free of panels, and rooms open only through window.__studio.vfx (open, close, rooms).
import type * as T from "three";
import type { EffectSource, Outcome } from "./source";
import type { RoomView } from "./viewport";
import type { PadInfo } from "./paintpad";
import { commands } from "../ui/commands";
import { button } from "../ui/button";
import { slider } from "../ui/slider";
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
  /** The stage area left free by the panels. */
  safe(): { left: number; top: number; right: number; bottom: number };
  /** Where the room's controls go. */
  panel: HTMLElement;
  /** The game's playback rate: 0 while a room is open, back after. */
  rate(r?: number): number;
  toast(text: string): void;
  /** Sample the room's frames in the Lab's cost meter (src/studio/perf.ts); returns the undo. */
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
}

export function labShell(host: ShellHost) {
  let open: { room: LabHost; view: RoomView; stage: HTMLElement | null; panel: HTMLElement; rate: number; unwatch: () => void; follow: number } | null = null;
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

  async function openRoom(id: string, state?: unknown) {
    await closeRoom();
    const [{ room: factory }, { roomViewport }] = await Promise.all([import("./rooms"), import("./viewport")]);
    const make = await factory(id);
    const { cell: box, stage } = cell();
    if (stage) place(stage);
    let view: RoomView;
    try {
      view = roomViewport(box);
    } catch (e) {
      stage?.remove();
      host.toast(String((e as Error).message));
      throw e;
    }
    const room = make();
    const panel = h("div", { class: "chips vx-roompanel" });
    panel.dataset.room = id;
    host.panel.append(panel);
    const rate = host.rate();
    host.rate(0);
    const progress = h("output", { class: "vx-progress" });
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
    });
    const unwatch = host.watch(view.meter);
    // The free stage area moves with the panels: follow it.
    const follow = () => {
      if (!open || open.room !== room) return;
      if (stage) place(stage);
      open.follow = requestAnimationFrame(follow);
    };
    open = { room, view, stage, panel, rate, unwatch, follow: 0 };
    follow();
    for (const s of room.sources()) host.add(s);
    const first = room.sources()[0];
    if (first && host.current() !== first) await host.activate(first);
    return room;
  }
  async function closeRoom() {
    const o = open;
    if (!o) return;
    open = null;
    cancelAnimationFrame(o.follow);
    for (const s of o.room.sources()) host.remove(s);
    o.unwatch();
    o.room.unmount();
    roomRuns.clear();
    roomValues.clear();
    left = { room: o.room.id, ...o.view.dispose() };
    o.stage?.remove();
    o.panel.remove();
    host.rate(o.rate);
  }
  // One open or close at a time.
  const queued = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A) => {
    const run = busy.then(() => f(...a));
    busy = run.catch(() => {});
    return run;
  };
  return {
    open: queued(openRoom),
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
  };
}
