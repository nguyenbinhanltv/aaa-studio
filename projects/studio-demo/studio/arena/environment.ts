// Studio v2 A1, arena 3: Đấu trường cũ, the game's own Torii stage (projects/studio-demo/runtime/world/world.ts, built before the Studio loads: StudioHost
// `arena`). Leaving it hides its objects and puts back what each showed on return; its lights stay, the game drives them.
// The scene files themselves move into this folder only in G10.
import { say } from "../../../../packages/project-api/words";
import * as T from "three";
import type { Arena } from "../../../../packages/project-api/environment";

export function legacyGameArena(scene: T.Scene, objects: T.Object3D[]): Arena {
  const root = new T.Group();
  root.name = "arena:legacy-game-arena";
  const shown = new Map<T.Object3D, boolean>();
  // The game's own background (none today): back on return.
  let saved: T.Scene["background"] = scene.background;
  let on = true;
  return {
    id: "legacy-game-arena",
    label: say("Old arena", "Đấu trường cũ"),
    key: "3",
    root,
    lights: { fill: 0 },
    ground: "fixed",
    enter() {
      if (on) return;
      on = true;
      for (const [o, v] of shown) o.visible = v;
      shown.clear();
      scene.background = saved;
    },
    leave() {
      if (!on) return;
      on = false;
      for (const o of objects) {
        if (o instanceof T.Light) continue;
        shown.set(o, o.visible);
        o.visible = false;
      }
      saved = scene.background;
    },
  };
}
