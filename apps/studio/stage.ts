// Studio stage: a thin layer over the book of arenas (apps/studio/arenas/index.ts, Studio v2 A1). The old names still work:
// "studio" opens the shared stage (Studio v3 N1, apps/studio/stagekit/; Lưới trung tính before) in its Sáng mode, "arena"
// opens Đấu trường cũ, so old notes (backdrop: "studio") and __studio.backdrop() need no change. A note now keeps the
// arena: "studio", "arena", "neutral-grid:dark" (the stage in its Tối mode) or "ink-wash-stage". Lights are the fixed
// rig's (packages/core/lights.ts), made before the game's warm-up and only faded here.
import type * as T from "three";
import type { LightRig } from "../../packages/core/lights";
import type { EnvironmentCapability } from "../../packages/project-api/environment";
import { arenaBook, type ArenaId } from "./arenas";

export type Backdrop = "studio" | "arena";
/** A key of the shared stage, in either mode: what every workspace but the Phòng tập may show. */
export const isStageKey = (key: string) => key === "studio" || key === "neutral-grid" || key === "neutral-grid:light" || key === "neutral-grid:dark";

export function studioStage(scene: T.Scene, rig: LightRig, env: EnvironmentCapability | undefined) {
  const book = arenaBook(scene, rig, env);
  const ids = book.list.map(a=>a.id)
  // The project's own environment ("arena" in old notes and links), when it has one.
  const environment = book.environment?.id
  const mode = (): Backdrop => (book.current.id === environment ? "arena" : "studio");
  function apply() {
    const html = document.documentElement.classList;
    html.toggle("studio-backdrop", mode() === "studio");
    html.toggle("studio-dark", book.current.id === "neutral-grid" && book.groundOf === "dark");
  }
  /** An old name, an arena id, or a note's key; false when it is none of them. */
  function set(to: string) {
    const [id, ground] = to === "studio" ? ["neutral-grid", "light"] : to === "arena" ? [environment ?? ""] : to.split(":");
    if (!ids.includes(id as ArenaId) || (ground && ground !== "light" && ground !== "dark")) return false;
    if (ground) book.ground(ground as "light" | "dark");
    book.set(id as ArenaId);
    apply();
    return true;
  }
  return {
    book, ids,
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
      return id === environment ? "arena" : id === "neutral-grid" ? (book.groundOf === "light" ? "studio" : "neutral-grid:dark") : id;
    },
    set,
    ground(g: "light" | "dark") {
      book.ground(g);
      apply();
    },
    /** Studio v3 N1: the floor under the subject. `at` is a spot of its own (a weapon on the turntable, a VRM character
     *  or a local model on their disc, `sink` metres under the spot: negative is over their disc); null: the fighters' middle of the stage. The ink-wash stage
     *  hides its floor under a spot. */
    spot(at: T.Vector3 | null, sink = 0, prop: T.Object3D | null = null, wide = 0.5) {
      book.floor(!at);
      book.kit.place(at, sink);
      book.kit.turntable.carry(prop, wide);
    },
  };
}
