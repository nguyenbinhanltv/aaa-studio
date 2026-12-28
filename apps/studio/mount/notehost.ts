// What Ghi chú writes down of where the Studio is, how it holds the picture while one is written, and going back to a
// note's place; taken out of apps/studio/studio.ts (U4.2).
import { openToAgents, takeStage } from "../agent/state";
import { t } from "../lang";
import { inMove, LAST } from "../motions/last";
import { gist, studioNotes, type Note } from "../notes";
import { named } from "../pick";
import type { ShellHost } from "../project/host";
import type { Tried } from "../shaderwords";
import type { StudioState } from "../state";
import { toast } from "../toast";
import { commands } from "../ui/commands";
import type { Versions } from "../versions/panel";
import type { Cast } from "./cast";
import type { Panes } from "./panes";
import type { lookUnder } from "./pickmenu";
import type { Camera, Item, Player, Stage, Timeline } from "./parts";

/** The parts of a state that a picture shows, as an agent is told that they could not come back. */
const GONE: Record<string, string> = { arena: "the ground", dummy: "the target dummy", src: "the effect", clip: "the clip", fx: "the move", shot: "the camera", cam: "the camera", held: "the held shader values", hide: "the parts that were hidden" };
/** What of a state is the place. How it plays, the settings and the panels are the user's as they are now. */
const PLACE = ["item", "ws", "arena", "dummy", "src", "room", "outcome", "cancelAt", "layers", "clip", "t", "fx", "step", "shot", "cam", "near", "flat"] as const;
/** Shader values held, as text to compare. */
const heldText = (v: StudioState["held"]) => JSON.stringify(Object.entries(v ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));
const partsText = (v: StudioState["hide"]) => JSON.stringify([...(v ?? [])].sort());

export function noteHost(o: {
  host: Pick<ShellHost, "canvas" | "rate">;
  cast: Pick<Cast, "find" | "item">;
  /** What lies under a point of the picture. */
  look: ReturnType<typeof lookUnder>;
  stage: Pick<Stage, "key">;
  cam: Pick<Camera, "state" | "restore" | "giveBack">;
  /** The model in the user's own material mode again, after an agent's picture in another. */
  unlend(): void;
  panes: Panes;
  tl: Pick<Timeline, "at" | "clip" | "current" | "fps" | "speed" | "pick" | "seek">;
  vfx: Pick<Player, "canvas" | "state" | "restore" | "rate">;
  /** The names of the project's arenas. */
  arenas: Record<string, string> | undefined;
  /** The project's one palette, by name. */
  palette(): string | undefined;
  read(): StudioState;
  /** The same with the setting the user is at. */
  here(): StudioState;
  /** What is held in the Shader tab on the item's materials. */
  tried(): Tried[];
  restore(s: Partial<StudioState>, stop?: AbortSignal): Promise<{ skipped: string[]; late: boolean }>;
  copyLink(s?: StudioState): Promise<unknown>;
  choose(it: Item): void;
  setArena(key: string): boolean;
  allowedKey(key: string): string;
  /** Who stands on the stage in place of the item, in the Phòng tập ("" for nobody). */
  instead(): string;
  sync(): void;
  versions: Pick<Versions, "note" | "of">;
  pane: HTMLElement;
  /** The count of open notes shows on it. */
  button: HTMLElement;
}) {
  const { host, cast, stage, cam, tl, vfx } = o;
  /** A note is about one frame, also one written while the clip played: going there, or its link, holds that frame. */
  const held = (s: StudioState): StudioState => (s.t === undefined ? s : { ...s, run: undefined });
  let frozenAt = 1,
    roomAt = 0;
  const notes = studioNotes(
    {
      arenas: o.arenas,
      get canvas() {
        return vfx.canvas() ?? host.canvas;
      },
      where() {
        const at = tl.at(),
          // Of the last run, which is gone with the page, the move that is seen.
          last = at.name === LAST && tl.current ? inMove(tl.current, at.t ?? 0) : undefined,
          c = last ? { name: last.clip, t: last.t } : at,
          // The clip's own rate (Studio v2 L5): the frame is counted at it and saved beside it.
          fps = tl.clip === at.name ? tl.fps : 30,
          instead = o.instead(),
          tried = instead ? [] : o.tried();
        // The item is put away, its clip with it: the picture shows who stands there. Its id is the way back.
        const about = instead ? { itemName: t("Training room") + " · " + instead } : { itemName: cast.item.name + " · " + cast.item.sub, clip: c.name };
        if (instead) (c as { t?: number }).t = undefined;
        return {
          item: cast.item.id,
          ...about,
          // As the lists write it, without the length some names carry ("Iai katana (9.9 s)").
          clipName: !instead && tl.clip === at.name ? (last ?? { name: tl.current?.label }).name?.replace(/\s*\([\d.,]+ s\)$/, "") : undefined,
          t: c.t !== undefined ? +c.t.toFixed(3) : undefined,
          frame: c.t !== undefined ? Math.round(c.t * fps) : undefined,
          fps: c.t !== undefined ? fps : undefined,
          speed: tl.speed ?? (frozenAt || host.rate()),
          backdrop: stage.key,
          palette: o.palette(),
          camera: cam.state(),
          vfx: vfx.state() ?? undefined,
          tried: tried.length ? tried : undefined,
          state: o.here(),
        };
      },
      under() {
        const there = o.look();
        return there ? (ring) => there.inside(ring).map(named) : undefined;
      },
      freeze(on) {
        if (on) {
          // The note is about the user's view and moment, not about those of an agent's picture.
          takeStage();
          cam.giveBack();
          o.unlend();
          frozenAt = host.rate();
          host.rate(0);
          roomAt = vfx.rate() ?? 0;
          vfx.rate(0);
        } else {
          host.rate(frozenAt);
          vfx.rate(roomAt);
          frozenAt = 0;
        }
      },
      saved: (n) => void (n.t !== undefined && n.clip && o.versions.note(n.id, n.clip)),
      before: (n) => !!o.versions.of(n.id),
      known: (id) => !!cast.find(id),
      copyLink: (n: Note) => void o.copyLink(n.state ? held(n.state) : undefined),
      restore(n: Note) {
        const it = cast.find(n.item);
        // A note about an item that was removed has no view to go back to.
        if (!it) return;
        // Picked in the list, the list stays open when the note's place is in another workspace.
        const listed = o.panes.shown("notes")();
        // Studio v2 L7: a note with the whole state goes back through it; one written before, the old way below.
        if (n.state)
          return o.restore(held(n.state)).then(() => {
            // But for a note about a setting: that is in a tab of the same panel.
            if (listed && !n.state!.row) commands.run("ui.show", "tab:notes");
            toast(t("Went to the note “{n}”", { n: gist(n) }));
          });
        if (it !== cast.item) o.choose(it);
        if (n.backdrop) o.setArena(o.allowedKey(n.backdrop));
        if (n.camera) cam.restore(n.camera as ReturnType<typeof cam.state>);
        if (n.clip && n.clip !== "Idle_Graceful" && (n.clip !== "Idle" || n.t !== undefined) && tl.pick(n.clip) && n.t !== undefined) tl.seek(n.t);
        // A note written on an effect source (a room's, Studio v2 V2) goes back to it, and its room.
        if (n.vfx) void vfx.restore(n.vfx);
        o.sync();
        toast(t("Went to the note “{n}”", { n: gist(n) }));
      },
    },
    o.pane,
    // The count of open notes shows on the top bar's button.
    () => o.button,
    // U1.5: while its tab shows, the list is read again.
    o.panes.shown("notes"),
  );
  frozenAt = 0;
  /** What a note has of a state; one from before it kept the whole of it, or an agent's, has the item and the frame. */
  function stateOf(n: Note): Partial<StudioState> {
    if (n.state) return held(n.state);
    const c = n.camera as ReturnType<typeof cam.state> | undefined,
      t = n.t ?? (n.frame === undefined ? undefined : n.frame / (n.fps ?? 30));
    return { item: n.item, ws: n.clip ? "animation" : "character", ...(n.backdrop && { arena: n.backdrop }), ...(n.clip && { clip: n.clip, t: t ?? 0 }), shot: c?.shot ?? "full", ...(c && { cam: [c.yaw, c.pitch, c.zoom], near: c.near, flat: c.flat }) };
  }
  return Object.assign(notes, {
    /** A note for an agent (apps/studio/agent/act.ts), read again first, and its place without a word to the user. */
    async place(id: string) {
      await notes.reload();
      const n = notes.notes.find((x) => x.id === id);
      if (!n) return;
      const s = stateOf(n);
      return {
        item: n.item, itemName: n.itemName, clip: s.clip, t: s.clip ? s.t : undefined, frame: n.frame, ws: s.ws, room: !!s.room,
        // One from before the whole state was kept says nothing of it.
        look: n.state && { mode: s.mode ?? "base", bone: s.bone },
        async show(stop?: AbortSignal) {
          const place: Partial<StudioState> = Object.fromEntries(PLACE.flatMap((k) => (s[k] === undefined ? [] : [[k, s[k]]]))),
            // Values held are the user's work, which only a browser of the agent's own may change.
            theirs = openToAgents.peek(),
            { skipped, late } = await o.restore(theirs ? place : { ...place, held: s.held, ...(n.state && { hide: s.hide ?? [] }) }, stop),
            gone = skipped.flatMap((part) => GONE[part] ?? []).map((what) => (what === GONE.clip ? `${what} "${n.clip}"` : what));
          if (theirs && n.state && heldText(s.held) !== heldText(o.read().held)) gone.push(`${GONE.held} (this window keeps its own; "hidden" shows the note's)`);
          if (theirs && n.state && partsText(s.hide) !== partsText(o.read().hide)) gone.push(`${GONE.hide} (this window keeps its own; "hidden" shows the note's)`);
          return { gone, late };
        },
      };
    },
  });
}
