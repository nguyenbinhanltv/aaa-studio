// Studio v2 G8: the fight's scripted side, out of src/main.ts: preview(), which the Studio and ?qa use to start a move or
// a stance by name, and the screen-space helpers of a hit. The boss's four sequences that played the fight through a
// host here went with the cutscenes on 2026-12-20 (R0).
import * as T from "three";
import type { FightState } from "../../../../../packages/runtime/fightstate";
import { SPARK, INK, type havoc } from "../../../../../projects/studio-demo/content/vfx/havoc";
import type { StandIn } from "../../../../../projects/studio-demo/content/practice/stand-in";
import { theme } from "../../../../../packages/renderer/theme";

const V = T.Vector3;

/** preview(kind) starts the Echo ("echo"); any other name ("idle", ...) goes to the fighter's previewClip(), which on the
 *  stand-in (projects/studio-demo/content/practice/stand-in.ts) does nothing: it has no clips. */
export function previews(c: {
  S: FightState;
  party: StandIn;
  /** The party's Echo (projects/studio-demo/content/practice/skills.ts). */
  echo(): unknown;
}) {
  const { S, party, echo } = c;
  function preview(kind: string) {
    if (kind !== "echo") return void party.previewClip(kind);
    S.cd.Q = 0;
    echo();
  }
  return { preview };
}

/** The screen-space helpers projects/studio-demo/content/practice/combat.ts uses: where a world direction points on screen, and the sparks and
 *  ink a hit throws along the blade. */
export function aimHelpers(c: {
  camera: T.Camera;
  vfx: ReturnType<typeof havoc>;
  /** Scratch, and what the hit reads: the blade's travel, her facing, the point of impact. */
  a: T.Vector3;
  bladeDir: T.Vector3;
  facing: T.Vector3;
  impact: T.Vector3;
}) {
  const { camera, vfx, a, bladeDir, facing, impact } = c;
  const camRight = new V(),
    camUp = new V();
  // Screen-space direction of a world vector as seen by the current camera.
  function screen(dir: T.Vector3, out: { x: number; y: number }) {
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    out.x = dir.dot(camRight);
    out.y = dir.dot(camUp);
    return out;
  }
  // Directional sparks and ink thrown along the blade's travel at `impact`.
  function spray(n: number, heavy = false) {
    a.copy(bladeDir);
    if (a.lengthSq() < 0.01) a.copy(facing);
    vfx.emit(SPARK, n, impact, {
      dir: a,
      cone: 0.5,
      speed: heavy ? [6, 19] : [5, 14],
    });
    vfx.emit(INK, Math.ceil(n / 4), impact, { dir: a, cone: 0.8 });
    vfx.flare(impact, theme.core, heavy ? 46 : 22);
  }
  return { screen, spray };
}
