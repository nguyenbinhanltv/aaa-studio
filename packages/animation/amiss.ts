// What the types of a text cannot say, and what would otherwise end in a body that is nowhere: why nobody can solve it.
import { frameOf } from "./keys";
import { SIDES } from "./human";
import { onItsFeet, type Arm, type Gait, type Key, type Leg, type Paces, type Pose, type Text } from "./text";

/** Null for a text that can be solved. */
export function amiss(text: Text): string | null {
  if ("sword" in text && text.sword !== undefined && !SIDES.includes(text.sword)) return "a sword is in the left hand or in the right one";
  if ("keys" in text) return ofKeys(text.keys);
  if ("stand" in text) return ofPaces(text);
  return "gait" in text ? ofGait(text.gait) : null;
}
function ofKeys(keys: readonly Key[]) {
  const at = keys.map(frameOf);
  if (at.length < 2) return "a motion by keys has two of them at least";
  if (at[0]) return "the first key is not at 0 s";
  const late = at.findIndex((frame, i) => i > 0 && frame <= at[i - 1]);
  return late < 0 ? null : `the key at ${keys[late].t} s is not a frame after the one before it`;
}
function ofGait({ frames, stance, run, back, aside }: Gait) {
  if (!(frames > 0) || frames % 2) return "the frames of a gait are an even number";
  if (!(stance > 0 && stance < 1) || (!run && stance < 0.5)) return "a foot stands for half of the cycle at least, or for less of it in a run";
  return back && aside ? "a gait goes backwards or sideways, not both" : null;
}
function ofPaces(text: Paces) {
  if (!plain(text.stand.pose)) return "steps begin and end in a stand with both feet flat (toe, yaw) and both arms hanging free (from the shoulder, with elbow, wrist and curl, and nothing else)";
  if ("turn" in text) return Math.abs(text.turn) > 0 && Math.abs(text.turn) <= 200 ? null : "a turn is one by up to 200 degrees";
  const gait = "start" in text ? text.start : text.stop;
  return gait.run || gait.back || gait.aside ? "a start and a stop are those of a walk straight on" : ofGait(gait);
}
/** Whether paces.ts reads all that this stand says. */
function plain(pose: Pose) {
  const hangs = ({ from, elbow, wrist, curl, rest, fingers, palm, shape, lift, behind }: Arm) => from === "shoulder" && elbow && wrist && curl !== undefined && !(rest || fingers || palm || shape || lift || behind),
    stands = ({ toe, yaw, pitch, tip, ankle }: Leg) => toe && yaw !== undefined && !(pitch || tip || ankle);
  return onItsFeet(pose) && hangs(pose.L) && hangs(pose.R) && stands(pose.l) && stands(pose.r);
}
