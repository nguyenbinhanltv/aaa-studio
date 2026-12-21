// Studio v3 N1: the shared stage (docs/roadmap.md 2.3). One module owns what every item of the main scene stands on:
// the cyclorama (./backdrop.ts), the floor and its grid (./floor.ts), the fixed lights' levels (./palette.ts, faded on
// the rig of packages/core/lights.ts by the arena book), the environment, no fog, the two modes Sáng and Tối, the preset
// shots (./shots.ts) and the turntable for props (./turntable.ts).
//
// It is arena 1 of the book (apps/studio/arenas/index.ts), under the id it had as Lưới trung tính, "neutral-grid", so old
// notes and links ("studio", "neutral-grid:dark") open it. The other two arenas are test backdrops of the Phòng tập.
//
// Environment: the stage lights with the probe the scene has when the stage is built (packages/renderer/world.ts bakes it once), and
// puts back whatever another arena set when it leaves. A neutral probe of its own would change how every character
// looks; that is a separate decision, not part of N1.
//
// A renderer of its own (the VRM workshop, the VFX library's reference room) has none of the main view's post chain:
// ./look.ts gives it the same stage with that chain drawn in (Studio v3 N3).
import * as T from "three";
import "./stage.css";
import type { Arena, Ground } from "../arenas";
import { backdrop } from "./backdrop";
import { floor } from "./floor";
import { turntable } from "./turntable";
import { BACKDROP, FLOOR, MODE_LABEL, STAGE_LIGHTS, TURNTABLE, type StageMode } from "./palette";

export type { StageMode } from "./palette";
export { ownStage } from "./look";

export interface StageKit extends Arena {
  readonly mode: StageMode;
  setMode(m: StageMode): void;
  /** Stand the floor (and the turntable) under this ground point; null: the middle of the stage. `sink` lowers the
   *  floor by that many metres (negative: raises it over a stand's own disc). */
  place(at: T.Vector3 | null, sink?: number): void;
  readonly turntable: ReturnType<typeof turntable>;
  /** For tests and the CSS check: the colours as the code has them. */
  readonly palette: { backdrop: typeof BACKDROP; floor: typeof FLOOR; turntable: typeof TURNTABLE };
  /** The cyclorama's textures, one per mode (a VFX room draws its own quad with them, N2). */
  readonly backdrops: Record<StageMode, T.Texture>;
  /** Take the stage out of its scene and free its geometries, materials and textures (a VFX room's stage, N2, goes
   *  with the room's renderer). */
  dispose(): void;
}

export function stageKit(scene: T.Scene): StageKit {
  const backgrounds = backdrop();
  const root = new T.Group();
  root.name = "arena:neutral-grid";
  const ground = floor();
  const table = turntable();
  root.add(ground.group, table.plinth);
  root.visible = false;
  scene.add(root);

  const probe = scene.environment;
  let mode: StageMode = "light";
  let on = false;
  let saved: { environment: T.Texture | null; fog: T.Scene["fog"] } | null = null;
  function setMode(m: StageMode) {
    mode = m;
    if (on) scene.background = backgrounds[m];
  }
  return {
    id: "neutral-grid",
    label: "Sân chung",
    key: "1",
    root,
    lights: { ...STAGE_LIGHTS },
    get ground(): Ground {
      return mode;
    },
    get mode() {
      return mode;
    },
    enter() {
      on = true;
      root.visible = true;
      saved = { environment: scene.environment, fog: scene.fog };
      scene.environment = probe;
      scene.fog = null;
      scene.background = backgrounds[mode];
    },
    leave() {
      on = false;
      root.visible = false;
      if (saved) {
        scene.environment = saved.environment;
        scene.fog = saved.fog;
        saved = null;
      }
    },
    setMode(m) {
      setMode(m);
    },
    place(at, sink = 0) {
      if (at) root.position.set(at.x, at.y - sink, at.z);
      else root.position.set(0, 0, 0);
      ground.centre(root.position.x, root.position.z);
    },
    turntable: table,
    palette: { backdrop: BACKDROP, floor: FLOOR, turntable: TURNTABLE },
    backdrops: backgrounds,
    dispose() {
      if (on && scene.background === backgrounds[mode]) scene.background = null;
      root.removeFromParent();
      root.traverse((o) => {
        const m = o as T.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as T.Material).dispose();
      });
      backgrounds.light.dispose();
      backgrounds.dark.dispose();
    },
  };
}

/** The mode's name on a button. */
export const modeLabel = (m: StageMode) => MODE_LABEL[m];
