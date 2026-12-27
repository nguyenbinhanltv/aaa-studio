// The types of the parts mount() (apps/studio/studio.ts) puts together, for the modules of this folder. Types only: a
// module here names what it needs of another part with Pick<>, and gets it as an argument, never by an import of it.
import type { SceneItem } from "../../../packages/project-api/scene";
import type { studioCamera } from "../camera";
import type { projectControls } from "../controls";
import type { studioReplay } from "../replay";
import type { studioParts } from "../characters/hidden";
import type { studioRig } from "../rig";
import type { studioShaderLab } from "../shaderlab";
import type { studioStage } from "../stage";
import type { timeline } from "../timeline";
import type { studioShell } from "../ui/shell";
import type { skillWorkshop } from "../vfx/skill";
import type { studioVfx } from "../vfx/player";

export type Item = SceneItem;
export type Shell = ReturnType<typeof studioShell>;
export type Camera = ReturnType<typeof studioCamera>;
export type Stage = ReturnType<typeof studioStage>;
export type Controls = ReturnType<typeof projectControls>;
export type Replay = ReturnType<typeof studioReplay>;
export type Rig = ReturnType<typeof studioRig>;
export type HiddenParts = ReturnType<typeof studioParts>;
export type Shader = ReturnType<typeof studioShaderLab>;
export type Timeline = ReturnType<typeof timeline>;
export type Player = ReturnType<typeof studioVfx>;
export type Skill = ReturnType<typeof skillWorkshop>;
