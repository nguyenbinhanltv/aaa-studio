// window.__studio, for tests and tools: the members that read or move the stage, the panels by id, and the test handles;
// taken out of apps/studio/studio.ts (U4.2). mount() joins them with the parts' own (tests/contracts/studio-api.json,
// apps/studio/api.ts).
import { t } from "../lang";
import * as T from "three";
import type { StudioUi } from "../api";
import type { Shot, Subject } from "../camera";
import type { ShellHost } from "../project/host";
import type { RenderHooks } from "../renderhooks";
import type { Backdrop } from "../stage";
import type { subjects } from "../subject";
import { toast, type showFaults } from "../toast";
import { commands } from "../ui/commands";
import { effect, signal } from "../ui/store";
import { workspace } from "../workspaces";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Camera, Shell, Stage } from "./parts";
import type { targets } from "./targets";

/** What stands on stage, how it is framed and what plays. */
export function sceneHandle(o: {
  host: Pick<ShellHost, "items" | "lights" | "arena" | "lens" | "tip" | "pos">;
  cast: Pick<Cast, "item" | "apart" | "stand">;
  cam: Pick<Camera, "setShot" | "spin" | "seen" | "shot" | "state">;
  stage: Pick<Stage, "arena" | "key" | "mode" | "ids" | "book">;
  modes: { memory(): object };
  subject: Subject;
  playback: ReturnType<typeof subjects>;
  moves: Pick<Moves, "find" | "run" | "looped">;
  wantDummy(on: boolean): void;
  /** The fight loaded, when the item's moves run on it. */
  fight(): Promise<void>;
  setArena(key: string): boolean;
  sync(): void;
}) {
  const { host, cast, cam, stage, modes, subject, playback: measured, moves } = o;
  return {
    shot: (s: Shot) => (cam.setShot(s), o.sync()),
    backdrop: (b: Backdrop) => o.setArena(b),
    // Studio v2 A1: with an id (or an old name), switch; always the arena, its lights and the shader program count.
    arena: Object.assign(
      (id?: string) => {
        if (id !== undefined && !o.setArena(id)) throw new Error("no such arena: " + id);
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
      const f = moves.find(id);
      if (!f) return false;
      // Studio v3 B2: when the fight has to load first, a promise that settles once the move started.
      if (!cast.apart() && !host.items.fight) return o.fight().then(() => (void moves.run(f), true));
      void moves.run(f);
      return true;
    },
    dummy: o.wantDummy,
    spin: (on: boolean) => ((cam.spin = on), o.sync()),
    /** `turned`: how far its turntable has turned it (radians). */
    weapon: () => ({ visible: cast.stand.holder.visible, turned: cast.stand.holder.rotation.y, ...cast.stand.size }),
    // Studio v3 N1: the shared stage, for tests/studio-stagekit.mjs.
    stage: () => {
      const kit = stage.book.kit;
      let legacy = 0;
      for (const part of host.arena) if (!(part as T.Light).isLight && part.visible) legacy++;
      return {
        arena: stage.arena,
        mode: kit.mode,
        at: kit.root.position.toArray(),
        visible: kit.root.visible,
        turntable: kit.turntable.on && kit.turntable.plinth.visible,
        legacy,
        palette: kit.palette,
        memory: modes.memory(),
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
    now: () => measured.now(),
    looped: () => moves.looped?.id ?? null,
    lens: host.lens,
    tip: host.tip,
    view: () => ({
      eye: cam.seen.eye.toArray(),
      target: cam.seen.target.toArray(),
      at: subject.at.toArray(),
      box: subject.box(),
    }),
    state: () => ({
      item: cast.item.id,
      shot: cam.shot,
      backdrop: stage.mode,
      arena: stage.key,
      // A version 1 member (tests/contracts/studio-api.json): once a number for which fighter was out; since 2026-12-21 the
      // item on stage, as `item`.
      active: cast.item.id,
      cam: cam.state(),
      pos: [+host.pos.x.toFixed(3), +host.pos.z.toFixed(3)],
    }),
  };
}

/** Panels by id (apps/studio/mount/targets.ts). */
export function uiHandle(o: {
  sh: Pick<Shell, "ws" | "stage">;
  opens: Pick<ReturnType<typeof targets>, "panelOf" | "list">;
  /** The viewport cell, window px. */
  safe: { left: number; top: number; right: number; bottom: number };
}): StudioUi {
  return {
    kit: () => import("../ui/kit").then((m) => m.kit()), // L3a: the component kit page, its own chunk
    show: (id) => commands.run("ui.show", id).then(() => undefined),
    toggle: (id) => commands.run("ui.toggle", id).then(() => undefined),
    has: (id) => !!o.opens.panelOf(id),
    list: o.opens.list,
    /** Show the stage where the workspace has a page of its own over it (UX11), or that page. */
    stage: (on: boolean) => o.sh.stage(on),
    viewport: () => new DOMRect(o.safe.left, o.safe.top, o.safe.right - o.safe.left, o.safe.bottom - o.safe.top),
    workspace: () => workspace(o.sh.ws.peek()),
  };
}

/** The render hooks, and U1.1 and U1.3's handles of the error channel and the messages (docs/development/studio-hooks.md). */
export function testHandle(o: { hooks: Pick<RenderHooks, "intact" | "rows">; faults: ReturnType<typeof showFaults> }) {
  return {
    /** U4.1: the scene's render hooks in the order they run, with how many each id holds, and whether the scene's two
     *  callbacks are still the registry's. */
    renderHooks: () => ({ intact: o.hooks.intact(), rows: o.hooks.rows() }),
    /** Show a message as the Studio does (apps/studio/toast.ts); `action` is the label of a button that only closes it, or of two. */
    toast: (text: string, says: { error?: boolean; action?: string | [string, string]; ms?: number } = {}) => {
      const close = (label: string) => ({ label, run: () => {} });
      toast(text, { error: says.error, ms: says.ms, action: Array.isArray(says.action) ? [close(says.action[0]), close(says.action[1])] : says.action ? close(says.action) : undefined });
    },
    errors: {
      /** What the channel showed as messages (the last 20): where, the message, when. */
      list: () => o.faults.map((f) => ({ ...f })),
      /** The next run of command `id` throws before it starts: press its button (or key) to see the message. */
      failCommand: (id: string) => commands.fault(id),
      /** Two effects that run in the same frame, the first of which throws: resolves with whether the second ran. */
      failEffect: () =>
        new Promise<{ beside: boolean }>((done) => {
          const go = signal(false);
          let beside = false;
          const stops = [
            effect(() => {
              if (go()) throw new Error(t("A test error in an effect"));
            }),
            effect(() => void (go() && (beside = true))),
          ];
          go.set(true);
          requestAnimationFrame(() => requestAnimationFrame(() => (stops.forEach((s) => s()), done({ beside }))));
        }),
    },
  };
}
