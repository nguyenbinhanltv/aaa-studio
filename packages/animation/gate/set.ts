// The gate of a set of moves as a program: its data, the machine that plays it, its chain and all its blends on the five bodies.
// tests/motion-set.mjs runs it in Node.
import * as T from "three";
import { postureAt } from "../blend";
import { carry, type Body, type Frame } from "../body";
import { bladeIn } from "../blade";
import type { Chain } from "../chain";
import { clipOf, clipping, motionOf, posedBy, type Motion } from "../clip";
import { runs } from "../curve";
import { fileOf, openMotion, type Notes } from "../file";
import { SIDES, type Side } from "../human";
import { knownOf, type Press } from "../moveset";
import { recordingOf } from "../recorded";
import { BASE } from "../shelf/base";
import { SWORDPLAY } from "../shelf/sword";
import { sourceOfBody } from "../source";
import { bladeOf, inHand, noteOf, putInHand, SWORD, type InHand } from "../weapon";
import { judgeBlade } from "./blade";
import { dressed } from "./index";
import { BODIES } from "./bodies";
import { judge, play, type About } from "./rules";

export { BODIES, clipping, dressed };
export { chainOf, chaining, inChain, partsOf, replaying } from "../chain";
export { figure } from "../figure";
export { movesetOf } from "../moveset";
export { KEPT, Player, warm, wayOf } from "../playset";
export { SWORD_SET } from "../shelf/sword-set";

const text = (id: string) => [...BASE, ...SWORDPLAY].find((entry) => entry.id === id)?.is;
export const known = (id: string) => {
  const is = text(id);
  return is && knownOf(is);
};
/** The motions of the library on a body, each solved once. */
export function library(body: Body) {
  const had = new Map<string, Motion>();
  return (id: string) => {
    if (!had.has(id)) had.set(id, motionOf(text(id)!, body));
    return had.get(id)!;
  };
}
/** What the Studio's list says of a chain before one is worked out (../shelf/sword-set.json, by tools/motion/chain.mjs): what is alike
 *  on every body. */
export const pinned = ({ motion, parts, leaves }: Chain, presses: readonly Press[]) => ({ presses, frames: motion.frames.length - 1, hits: motion.hits, parts, leaves });
const none = () => ({ left: [], right: [] });
/** Frames as a motion, with which foot is said to stand in which. */
export function madeOf(frames: Frame[], stood: readonly Record<Side, boolean>[]): Motion {
  const stands = (side: Side) => runs(stood, (on) => on[side]);
  return { frames, loop: false, speed: 0, stands: { left: stands("left"), right: stands("right") }, free: none(), rests: none(), sits: [], down: [], leans: [], sword: "right" };
}
export function verdicts(body: Body, motion: Motion, kind: About["kind"]) {
  const played = play(clipOf("tried", motion, body), body, motion),
    { loop, speed, stands, free, rests } = motion;
  return { body: judge(played, { kind, loop, speed, stands, free, rests, from: { author: "tests", licence: "none", source: "tests" } }), blade: judgeBlade(played, motion) };
}
/** How far the spot under the ball of a foot goes while the foot is said to stand, and how far it is off the floor: millimetres. */
export function slips(body: Body, motion: Motion) {
  let much = 0;
  const goes = motion.speed / 60;
  for (const side of SIDES)
    for (const [from, to] of motion.stands[side]) {
      const first = postureAt(body, motion, from).feet[side];
      for (let i = from; i <= to; i++) {
        const { x, z, high } = postureAt(body, motion, i).feet[side];
        much = Math.max(much, 1000 * Math.hypot(x - first.x, z + goes * (i - from) - first.z), 1000 * Math.abs(high));
      }
    }
  return much;
}
/** What is seen of the character while its clip is at that frame, with a sword on the bone of the hand. */
function shown<Seen>(body: Body, motion: Motion, at: number, held: InHand, look: (sword: T.Object3D) => Seen): Seen {
  const { rig } = body,
    mixer = new T.AnimationMixer(rig.root),
    action = mixer.clipAction(clipOf("shown", motion, body)).setLoop(T.LoopOnce, 1),
    sword = new T.Group();
  putInHand(sword, held);
  action.clampWhenFinished = true;
  action.play().time = at / 60;
  mixer.update(0);
  rig.follow?.();
  rig.root.updateWorldMatrix(true, true);
  const seen = look(sword);
  sword.removeFromParent();
  mixer.stopAllAction();
  mixer.uncacheRoot(rig.root);
  return seen;
}
/** How far the tip of a sword that hangs on the bone is from where the package says it is, and how far its grip is from the hand's
 *  joint, metres on a leg of the texts. */
export function hung(body: Body, motion: Motion, at: number) {
  const holds = inHand(body, "right"),
    seen = shown(body, motion, at, holds, (sword) => sword.localToWorld(new T.Vector3(0, 0, -SWORD.tip)).applyMatrix4(body.space)),
    says = bladeOf(holds, [carry(body, motion.frames[at])])[0].tip,
    grip = new T.Vector3().applyMatrix4(holds.rest).distanceTo(body.at.get("rightHand")!) / body.k;
  return { off: seen.distanceTo(says), grip };
}
type Note = NonNullable<Notes["sword"]>;
const angle = (a: T.Quaternion, b: T.Quaternion) => a.angleTo(b) * T.MathUtils.RAD2DEG;
/** The grey sword in that hand as a file says it: how far it lies from itself once the file was read again, how far what the file says
 *  is from what is read off the character as it plays with the sword on its bone, and how far a sword noted on another body (`from`)
 *  lies from this body's own: millimetres and degrees at their worst. `says`: whose hand it is, and in which frames it is drawn. */
export function noted(body: Body, motion: Motion, hand: Side, from?: Note) {
  const other = hand === "left" ? "right" : "left",
    held = inHand(body, hand),
    last = motion.frames.length - 1,
    note = noteOf(body, held, last),
    file = openMotion(fileOf(recordingOf(motion, body), { rights: { scope: "redistributable", author: "", source: "", licence: "" }, sword: note }));
  if ("refused" in file) throw Error(`the file with the sword is refused: ${file.refused}`);
  const read = file.notes.sword!,
    // The file says which hand it is, whatever is asked for.
    back = inHand(body, other, read),
    source = sourceOfBody(body),
    at = Math.round(last / 3),
    seen = shown(body, motion, at, held, (sword) => bladeIn(source, hand, [new Map([...source.nodes].map(([bone, node]) => [bone, inRoot(body, node)]))], [inRoot(body, sword)])),
    ways = [held, back, inHand(body, other, from ?? note)].map(({ rest }) => {
      const place = new T.Vector3(),
        turn = new T.Quaternion();
      rest.decompose(place, turn, new T.Vector3());
      return { place, turn };
    }),
    apart = (a: (typeof ways)[number], b: (typeof ways)[number]) => ({ mm: 1000 * a.place.distanceTo(b.place), deg: angle(a.turn, b.turn) }),
    of = ({ at, turn }: Pick<Note, "at" | "turn">) => ({ place: new T.Vector3(...at), turn: new T.Quaternion(...turn) }),
    offs = [apart(ways[0], ways[1]), apart(ways[0], ways[2]), apart(of(read), of({ at: seen.at as Note["at"], turn: seen.turn }))];
  return {
    note,
    mm: Math.max(...offs.map(({ mm }) => mm)),
    deg: Math.max(...offs.map(({ deg }) => deg)),
    says: `${back.hand}, ${back.node === held.node ? "on its bone" : "on another bone"}, ${[0, last, last + 1].map((frame) => back.drawn(frame))}`,
  };
}
const inRoot = ({ rig }: Body, node: T.Object3D) => rig.root.matrixWorld.clone().invert().multiply(node.matrixWorld);
/** One frame put on the bones by itself, against the clip at that moment: how far a turn or the place of the hips is off at worst. */
export function posed(body: Body, motion: Motion, at: number) {
  const nodes = [...body.rig.bones.values()],
    read = () => nodes.map(({ quaternion, position }) => ({ quaternion: quaternion.clone(), position: position.clone() })),
    put = (all: ReturnType<typeof read>) => all.forEach(({ quaternion, position }, i) => (nodes[i].quaternion.copy(quaternion), nodes[i].position.copy(position))),
    clip = shown(body, motion, at, inHand(body, "right"), read),
    rest = read();
  posedBy(body)(motion.frames[at]);
  const own = read();
  put(rest);
  const moved = own.reduce((most, { quaternion }, i) => Math.max(most, angle(quaternion, rest[i].quaternion)), 0),
    off = Math.max(...own.map(({ quaternion: a, position }, i) => {
      const { quaternion: b, position: place } = clip[i],
        sign = Math.sign(a.dot(b));
      return Math.max(Math.abs(a.x - sign * b.x), Math.abs(a.y - sign * b.y), Math.abs(a.z - sign * b.z), Math.abs(a.w - sign * b.w), position.distanceTo(place));
    }));
  return { off, moved };
}
