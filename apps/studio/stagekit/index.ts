// Studio v3 N1: the shared stage (docs/roadmap.md 2.3). One module owns what every item of the main scene stands on:
// the cyclorama (./backdrop.ts), the floor and its grid (./floor.ts), the fixed lights' levels (./palette.ts, faded on
// the rig of packages/core/lights.ts by the arena book), the environment, no fog, the two modes Sáng and Tối, the preset
// shots (./shots.ts) and the turntable for props (./turntable.ts).
//
// It is arena 1 of the book (apps/studio/arenas/index.ts), under the id it had as Lưới trung tính, "neutral-grid", so old
// notes and links ("studio", "neutral-grid:dark") open it. The other two arenas are test backdrops of the Phòng tập.
//
// Environment: the stage lights with the probe the scene has when the stage is built (Studio Demo's runtime/world/world.ts bakes it once), and
// puts back whatever another arena set when it leaves. A neutral probe of its own would change how every character
// looks; that is a separate decision, not part of N1.
//
// A renderer of its own (every VFX room) has none of the main view's post chain: ./look.ts gives it
// the same stage with that chain drawn in (Studio v3 N3).
import { t } from "../lang";
import * as T from "three";
import type { Arena, Ground } from "../arenas";
import { backdrop } from "./backdrop";
import { floor } from "./floor";
import { turntable } from "./turntable";
import { BACKDROP, FLOOR, MODE_LABEL, STAGE_LIGHTS, TURNTABLE, type StageMode } from "./palette";

export type { StageMode } from "./palette";
export { lookColour, ownStage } from "./look";

export interface StageKit extends Arena {
  readonly mode: StageMode;
  setMode(m: StageMode): void;
  /** Stand the floor (and the turntable) under this ground point; null: the middle of the stage. `sink` lowers the
   *  floor by that many metres (negative: raises it over a stand's own disc). */
  place(at: T.Vector3 | null, sink?: number): void;
  /** The lines on the floor: off for a picture on a plain ground. */
  lines(on: boolean): void;
  readonly turntable: ReturnType<typeof turntable>;
  /** For tests and the CSS check: the colours as the code has them. */
  readonly palette: { backdrop: typeof BACKDROP; floor: typeof FLOOR; turntable: typeof TURNTABLE };
}

export function stageKit(scene: T.Scene): StageKit {
  const backgrounds = backdrop();
  const root = new T.Group();
  root.name = "arena:neutral-grid";
  const ground = floor(backgrounds, scene);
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
    ground.setMode(m);
    table.setMode(m);
    if (on) scene.background = backgrounds[m];
  }
  return {
    id: "neutral-grid",
    label: t("Shared stage"),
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
    lines: ground.lines,
    turntable: table,
    palette: { backdrop: BACKDROP, floor: FLOOR, turntable: TURNTABLE },
  };
}

/** The mode's name on a button. */
export const modeLabel = (m: StageMode) => MODE_LABEL[m];
