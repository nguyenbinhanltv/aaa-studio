// A clip of whoever stands on the stage as a file of our own: read off the character frame by frame while it plays (../posed.ts),
// so it does not matter what plays it, and written free of its skeleton (packages/animation/file.ts). Another character is given
// that file (../mount/passing.ts).
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { bladeIn } from "../../../packages/animation/blade";
import { bodyOf } from "../../../packages/animation/body";
import { fileOf, type Notes } from "../../../packages/animation/file";
import { recordedFrom, tooLong } from "../../../packages/animation/recorded";
import type { Seen } from "../../../packages/animation/sample";
import { sourceOf, sourceOfBody, type Refused, type Source } from "../../../packages/animation/source";
import { FPS } from "../../../packages/animation/text";
import { rigOf } from "../../../packages/animation/vrm";
import { SaidError } from "../lang";
import { eachPose, framesOf, standing, type PosedHost } from "../posed";
import { fpsOf, type Clip } from "../timeline";
import type { Task } from "../ui/tasks";
import { refusal } from "./words";

export interface OnStage {
  /** What the character stands on, which no clip moves, and what stands there. */
  ground: T.Object3D;
  root: T.Object3D;
  vrm?: VRM | null;
  /** It stands upright: at rest, or as it opens. */
  upright(): void;
}
/** How often "In place" is looked at in a clip. */
const LOOKS = 12;
/** Metres of a way that is one. */
const WAY = 0.1;

const isRefused = (x: object): x is Refused => "refused" in x;

/** The skeleton of the character, read while it stands; it is put back as it stood. */
function skeletonOf(host: PosedHost, { vrm, ground, root, upright }: OnStage): Source | Refused {
  if (vrm) {
    const { humanoid } = vrm,
      was = humanoid.getNormalizedPose();
    try {
      humanoid.resetNormalizedPose();
      humanoid.update();
      return sourceOfBody(bodyOf(rigOf(vrm)));
    } catch {
      return { refused: "skeleton", missing: [] };
    } finally {
      humanoid.setNormalizedPose(was);
      humanoid.update();
    }
  }
  const back = standing(host, host.subject()!);
  try {
    upright();
    ground.updateMatrixWorld(true);
    return sourceOf(root);
  } finally {
    back();
  }
}

/** The file; null when it was stopped or another item came on stage. It throws words where the clip is none to give. */
export async function passing(host: PosedHost, on: OnStage, clip: Clip, notes: Pick<Notes, "rights" | "of">, task: () => Task): Promise<Uint8Array | null> {
  const source = skeletonOf(host, on);
  if (isRefused(source)) throw new SaidError(refusal(source));
  const frames = framesOf(clip),
    seconds = Math.max(1, frames - 1) / fpsOf(clip);
  if (tooLong(source, seconds)) throw new SaidError(refusal({ refused: "long", missing: [] }));

  const { ground } = on,
    subject = host.subject()!,
    blade = clip.blade && on.root.getObjectByName(clip.blade.node),
    seen: Seen[] = [],
    blades: T.Matrix4[] = [],
    /** The hips over the ground as they go, and as "In place" has them. */
    ways: { free: T.Vector3; held: T.Vector3 }[] = [],
    /** To the axes of the character as it stood in the first frame. */
    first = new T.Matrix4(),
    axes = new T.Matrix4(),
    hips = () => source.nodes.get("hips")!.getWorldPosition(new T.Vector3()).setY(0);
  const whole = await eachPose(host, [clip], task, (_, f) => {
    ground.updateMatrixWorld(true);
    const under = axes.copy(ground.matrixWorld).invert();
    if (!f) first.multiplyMatrices(under, source.root.matrixWorld).invert();
    const to = under.premultiply(first);
    seen.push(new Map([...source.nodes].map(([bone, node]) => [bone, to.clone().multiply(node.matrixWorld)])));
    if (blade) blades.push(to.clone().multiply(blade.matrixWorld));
    if (f % Math.ceil(frames / LOOKS)) return;
    const free = hips(),
      { t } = subject.now();
    subject.inPlace(true);
    subject.seek(t ?? 0);
    ground.updateMatrixWorld(true);
    ways.push({ free, held: hips() });
    subject.inPlace(false);
    subject.seek(t ?? 0);
  });
  if (!whole) return null;
  const recorded = recordedFrom(source, seen, seconds);
  if (isRefused(recorded)) throw new SaidError(refusal(recorded));

  const far = (which: "free" | "held") => Math.max(...ways.map((w) => w[which].distanceTo(ways[0][which]))),
    last = recorded.frames.length - 1,
    held = clip.blade && blade && { hand: clip.blade.hand, drawn: (clip.blade.drawn ?? [[0, clip.dur]]).map(([a, b]): [number, number] => [Math.min(Math.round(a * FPS), last), Math.min(Math.round(b * FPS), last)]) },
    drawn = held ? seen.map((_, i) => i).filter((i) => held.drawn.some(([a, b]) => ((x) => x >= a && x <= b)((i / fpsOf(clip)) * FPS))) : [];
  return fileOf(recorded, {
    ...notes,
    ...(far("free") > WAY && far("held") > far("free") / 2 && { inPlace: false }),
    ...(held && drawn.length && { sword: { ...held, ...bladeIn(source, held.hand, drawn.map((i) => seen[i]), drawn.map((i) => blades[i])) } }),
  });
}
