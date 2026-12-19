// Rooms in the Studio (STUDIO_PLAN_V2.md section 8, loop V2). A room is not an item of the tree: it mounts over the
// stage area through a LabHost, draws with its own renderer (viewport.ts) and hands its effects to the player as
// sources. Until the docked shell (L4) has a [data-ui="viewport"] region, the room covers the stage area the Studio
// keeps free of panels, and rooms open only through window.__studio.vfx (open, close, rooms).
import type * as T from "three";
import type { EffectSource } from "./source";
import type { RoomView } from "./viewport";
import { bind, commands } from "../ui/commands";

// Studio v2 L1: a room's buttons are commands too. One id can name several buttons (eclipse's scenes): the argument is
// the button's label, and with none the id's only button runs. Nothing runs when no room is open.
const roomRuns = new Map<string, Map<string, () => void>>();
const roomRun = (cmd: string, label: unknown) => {
  const runs = roomRuns.get(cmd);
  (label === undefined && runs?.size === 1 ? [...runs.values()][0] : runs?.get(String(label)))?.();
};

/** What a room gets from the Studio while it is mounted. */
export interface LabCtx {
  /** The room's own controls go here (the inspector of the shell to come). */
  panel: HTMLElement;
  /** The room's renderer and camera. */
  view: RoomView;
  /** A button that runs a command; `id` becomes its data-cmd. */
  command(id: string, label: string, run: () => void, title?: string): HTMLButtonElement;
  /** The frame clock: the frame the player is on and whether it runs. */
  clock: { frame(): number; playing(): boolean };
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
  refresh(): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function labShell(host: ShellHost) {
  let open: { room: LabHost; view: RoomView; stage: HTMLElement | null; panel: HTMLElement; rate: number; unwatch: () => void; follow: number } | null = null;
  let busy: Promise<unknown> = Promise.resolve();

  /** The cell the room draws in: the shell's viewport region, or a box over the free stage area. */
  function cell() {
    const region = document.querySelector<HTMLElement>('[data-ui="viewport"]');
    if (region) return { cell: region, stage: null };
    const stage = el("div", "vx-stage");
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
    const panel = el("div", "chips vx-roompanel");
    panel.dataset.room = id;
    host.panel.append(panel);
    const rate = host.rate();
    host.rate(0);
    const progress = el("output", "vx-progress");
    progress.hidden = true;
    await room.mount(box, {
      panel,
      view,
      command(cmd, label, run, title) {
        const b = el("button", "", label);
        if (!roomRuns.has(cmd)) roomRuns.set(cmd, new Map());
        roomRuns.get(cmd)!.set(label, run);
        if (!commands.has(cmd)) commands.add({ id: cmd, title: title ?? label, group: "Phòng", enabled: () => roomRuns.has(cmd), run: (l) => roomRun(cmd, l) });
        bind(b, cmd, label);
        if (title) b.title = title;
        panel.append(b);
        return b;
      },
      clock: host.clock,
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
    o.view.dispose();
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
  };
}
