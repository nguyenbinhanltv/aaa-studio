// Studio stage: a thin layer over the book of arenas (src/studio/arenas/index.ts, Studio v2 A1). The old names still work:
// "studio" opens Lưới trung tính on its light ground, "arena" opens Đấu trường cũ, so old notes (backdrop: "studio")
// and __studio.backdrop() need no change. A note now keeps the arena: "studio", "arena", "neutral-grid:dark" or
// "ink-wash-stage". Lights are the fixed rig's (src/core/lights.ts), made before the game's warm-up and only faded here.
import type * as T from "three";
import type { LightRig } from "../core/lights";
import { arenaBook, type ArenaId } from "./arenas";

export type Backdrop = "studio" | "arena";
export const ARENAS: ArenaId[] = ["neutral-grid", "ink-wash-stage", "legacy-game-arena"];

export function studioStage(scene: T.Scene, arena: T.Object3D[], rig: LightRig) {
  const book = arenaBook(scene, arena, rig);
  const mode = (): Backdrop => (book.current.id === "legacy-game-arena" ? "arena" : "studio");
  function apply() {
    const html = document.documentElement.classList;
    html.toggle("studio-backdrop", mode() === "studio");
    html.toggle("studio-dark", book.current.id === "neutral-grid" && book.groundOf === "dark");
  }
  /** An old name, an arena id, or a note's key; false when it is none of them. */
  function set(to: string) {
    const [id, ground] = to === "studio" ? ["neutral-grid", "light"] : to === "arena" ? ["legacy-game-arena"] : to.split(":");
    if (!ARENAS.includes(id as ArenaId) || (ground && ground !== "light" && ground !== "dark")) return false;
    if (ground) book.ground(ground as "light" | "dark");
    book.set(id as ArenaId);
    apply();
    return true;
  }
  return {
    book,
    /** The old name: Đấu trường cũ is "arena", the other two are "studio". */
    get mode() {
      return mode();
    },
    get arena() {
      return book.current.id;
    },
    /** What a note keeps (see the top of this file). */
    get key() {
      const id = book.current.id;
      return id === "legacy-game-arena" ? "arena" : id === "neutral-grid" ? (book.groundOf === "light" ? "studio" : "neutral-grid:dark") : id;
    },
    set,
    ground(g: "light" | "dark") {
      book.ground(g);
      apply();
    },
    /** The turntable's floor; a weapon hangs away from it. */
    floor: book.floor,
  };
}
