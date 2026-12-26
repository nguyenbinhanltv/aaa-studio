// What Ghi chú writes down of where the Studio is, how it holds the picture while one is written, and going back to a
// note's place; taken out of apps/studio/studio.ts (U4.2).
import type { Camera as Eye } from "three";
import { t } from "../lang";
import { gist, studioNotes, type Note } from "../notes";
import { named, picker } from "../pick";
import type { ShellHost } from "../project/host";
import { renderHooks } from "../renderhooks";
import type { Tried } from "../shaderwords";
import type { StudioState } from "../state";
import { toast } from "../toast";
import { commands } from "../ui/commands";
import type { Versions } from "../versions/panel";
import type { Cast } from "./cast";
import { itemParts } from "./lab";
import type { Panes } from "./panes";
import type { Camera, Item, Player, Stage, Timeline } from "./parts";

export function noteHost(o: {
  host: Pick<ShellHost, "canvas" | "rate" | "scene" | "hero" | "enemy">;
  cast: Pick<Cast, "items" | "item"> & Parameters<typeof itemParts>[0];
  stage: Pick<Stage, "key">;
  cam: Pick<Camera, "state" | "restore">;
  panes: Panes;
  tl: Pick<Timeline, "at" | "clip" | "current" | "fps" | "speed" | "pick" | "seek">;
  vfx: Pick<Player, "canvas" | "state" | "restore" | "rate">;
  /** The names of the project's arenas. */
  arenas: Record<string, string> | undefined;
  /** The project's one palette, by name. */
  palette(): string | undefined;
  read(): StudioState;
  /** What is held in the Shader tab on the item's materials. */
  tried(): Tried[];
  restore(s: StudioState): Promise<unknown>;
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
    roomAt = 0,
    eye: Eye | null = null;
  // The camera of the last picture.
  renderHooks(host.scene).after("notes.eye", (_r, _scene, camera) => void (eye = camera));
  const notes = studioNotes(
    {
      arenas: o.arenas,
      get canvas() {
        return vfx.canvas() ?? host.canvas;
      },
      where() {
        const c = tl.at(),
          // The clip's own rate (Studio v2 L5): the frame is counted at it and saved beside it.
          fps = tl.clip === c.name ? tl.fps : 30,
          instead = o.instead(),
          tried = instead ? [] : o.tried();
        // The item is put away, its clip with it: the picture shows who stands there. Its id is the way back.
        const about = instead ? { itemName: t("Training room") + " · " + instead } : { itemName: cast.item.name + " · " + cast.item.sub, clip: c.name };
        if (instead) c.t = undefined;
        return {
          item: cast.item.id,
          ...about,
          // As the lists write it, without the length some names carry ("Iai katana (9.9 s)").
          clipName: !instead && tl.clip === c.name ? tl.current?.label?.replace(/\s*\([\d.,]+ s\)$/, "") : undefined,
          t: c.t !== undefined ? +c.t.toFixed(3) : undefined,
          frame: c.t !== undefined ? Math.round(c.t * fps) : undefined,
          fps: c.t !== undefined ? fps : undefined,
          speed: tl.speed ?? (frozenAt || host.rate()),
          backdrop: stage.key,
          palette: o.palette(),
          camera: cam.state(),
          vfx: vfx.state() ?? undefined,
          tried: tried.length ? tried : undefined,
          state: o.read(),
        };
      },
      under() {
        // Not in a room's own picture, nor where somebody stands in the item's place.
        if (!eye || vfx.canvas() || o.instead()) return;
        const { inside } = picker(itemParts(cast, host), eye.clone());
        return (ring) => inside(ring).map(named);
      },
      freeze(on) {
        if (on) {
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
      known: (id) => cast.items.some((i) => i.id === id),
      copyLink: (n: Note) => void o.copyLink(n.state ? held(n.state) : undefined),
      restore(n: Note) {
        const it = cast.items.find((i) => i.id === n.item);
        // A note about an item that was removed has no view to go back to.
        if (!it) return;
        // Picked in the list, the list stays open when the note's place is in another workspace.
        const listed = o.panes.shown("notes")();
        // Studio v2 L7: a note with the whole state goes back through it; one written before, the old way below.
        if (n.state)
          return o.restore(held(n.state)).then(() => {
            if (listed) commands.run("ui.show", "tab:notes");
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
  return notes;
}
