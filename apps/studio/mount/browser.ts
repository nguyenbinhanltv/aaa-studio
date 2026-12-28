// The items in the browser: the tree with each item's picture, and the one-row picker; taken out of
// apps/studio/studio.ts (U4.2).
import { isModelItem } from "../characters/saved";
import type { ModelStats } from "../characters/model";
import { itemPictures } from "../characters/pictures";
import { itemPicker } from "../picker";
import type { ShellHost } from "../project/host";
import { shotOf } from "../stagekit/shots";
import { itemTree, type Row } from "../tree";
import { effect, type Read } from "../ui/store";
import { kindOf, workspace } from "../workspaces";
import type { Cast } from "./cast";
import type { Camera, Item, Replay, Shell } from "./parts";

export function itemBrowser(o: {
  sh: Pick<Shell, "ws" | "section">;
  host: Pick<ShellHost, "canvas" | "bosses">;
  cast: Pick<Cast, "items" | "item" | "find">;
  cam: Pick<Camera, "state" | "lent">;
  replay: Pick<Replay, "fixed">;
  /** The id of the item on stage. */
  onStage: Read<string>;
  /** Nhân vật shows. */
  inCharacter: Read<boolean>;
  /** The project's skill videos, rows of their own on this machine. */
  skills: { rows: Row[]; show(id: string): void };
  choose(it: Item): void;
  /** A rig overlay lies on the item; what the item draws; whether a clip plays. */
  rigged(): boolean;
  model(): ModelStats;
  moves(): boolean;
}) {
  const { sh, host, cast, cam } = o;
  const ITEMS = cast.items;
  // UX7: the item on stage as Nhân vật's grid shows it: the whole body, seen as the shot has it, with no rig overlay.
  const pictures = itemPictures({
    canvas: host.canvas,
    on: o.inCharacter,
    now() {
      // An agent looks from somewhere else for a picture; what the camera says of itself is the user's view all the same.
      if (cam.lent) return null;
      const c = cam.state(),
        full = shotOf("full");
      if (o.rigged() || o.replay.fixed || c.shot !== "full" || c.zoom !== 1 || c.near || c.flat || Math.abs(c.yaw - full.yaw) > 0.05 || Math.abs(c.pitch - full.pitch) > 0.05) return null;
      const m = o.model();
      // A model that has just loaded stands in its rest pose until its clip starts: the picture is taken again then.
      return m.meshes ? { id: cast.item.id, key: [cast.item.id, m.triangles, m.textures.length, o.moves() ? "moves" : "rests"].join("|") } : null;
    },
    show: (id, url) => tree.picture(id, url),
  });
  // Each row has a kind and a workspace lists only its own kinds (apps/studio/workspaces.ts). U2.3: a saved model is a
  // model of this machine's kind, in Nhân vật and Hoạt ảnh (a VRM or a GLB, told once its file is read).
  const itemKind = (id: string) => (isModelItem(id) ? "local" : kindOf(id, host.bosses.includes(id)));
  const tree = itemTree([...ITEMS, ...o.skills.rows], (id) => {
    if (id.startsWith("skill:")) return void o.skills.show(id.slice(6));
    const it = cast.find(id);
    return !!it && o.choose(it);
  }, (id) => itemKind(id), (id) => pictures.of(id));
  // UX7: the grid of pictures where the tree has the browser to itself (Nhân vật).
  effect(() => {
    const w = workspace(sh.ws());
    tree.only(w.items, w.browser.length === 1);
  });
  // Browser: the tree, then the workspace's own list; each workspace's contract names the parts it shows (Studio v3
  // W1). All of them stay in the DOM in every workspace.
  sh.section(tree.root, "tree");
  // Studio v3 W4: the one-row picker of the same items, where a workspace has it in place of the tree (Hoạt ảnh).
  const picker = sh.section(itemPicker({ rows: () => ITEMS, kind: (id) => itemKind(id), kinds: () => workspace(sh.ws()).items, now: o.onStage }), "picker");
  return { tree, picker, pictures, kind: itemKind };
}
