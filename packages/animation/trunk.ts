// How deep an arm is in the trunk or the head, and the way out. From each bone of the back up to the next the trunk is an ellipse,
// as wide and as deep as the skin that bone moves: the motion check reads it the same way off a skeleton (arms.ts). The head with
// its hair is round in height too: a hand beside the head of one is in the head of another.
import * as T from "three";
import type { Body, Frame } from "./body";
import type { Human, Side } from "./human";

interface Slab {
  bone: Human;
  from: number;
  to: number;
  middle: T.Vector3;
  wide: number;
  thick: number;
  /** Half as high as the head. A piece of the trunk has no end of its own. */
  high: number;
}
const kept = new WeakMap<Body, Slab[]>();
function slabsOf(body: Body): Slab[] {
  const had = kept.get(body);
  if (had) return had;
  const bones = (["hips", "spine", "chest", "upperChest", "neck", "head"] as const).filter((bone) => body.at.has(bone)).filter((bone, _, all) => bone !== "head" || !all.includes("neck")),
    spots = new Map<Human, T.Vector3[]>(bones.map((bone) => [bone, []]));
  body.skin((main) => spots.has(main), ({ main, at }) => void spots.get(main)!.push(at));
  const heights = bones.map((bone) => body.at.get(bone)!.y),
    edge = 0.04 * (heights[heights.length - 1] - heights[0]),
    part = (list: number[], share: number) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)];
  const slabs = bones.slice(0, -1).flatMap((bone, i): Slab[] => {
    const [from, to] = [heights[i], heights[i + 1]],
      { x } = body.at.get(bone)!,
      skin = spots.get(bone)!.filter(({ y }) => y > from - edge && y < to + edge);
    if (skin.length < 20) return [];
    const [back, front] = [0.05, 0.95].map((share) => part(skin.map(({ z }) => z), share));
    return [{ bone, from, to, middle: new T.Vector3(x, 0, (back + front) / 2), wide: part(skin.map((p) => Math.abs(p.x - x)), 0.9), thick: (front - back) / 2, high: Infinity }];
  });
  const skull: T.Vector3[] = [],
    neck = body.at.get("head")!;
  body.skin((main) => main === "head", ({ at }) => void (at.y > neck.y && skull.push(at)));
  if (skull.length >= 20) {
    const [low, top] = [0.05, 0.98].map((share) => part(skull.map(({ y }) => y), share)),
      [back, front] = [0.05, 0.95].map((share) => part(skull.map(({ z }) => z), share));
    slabs.push({ bone: "head", from: low, to: Infinity, middle: new T.Vector3(neck.x, (low + top) / 2, (back + front) / 2), wide: part(skull.map((p) => Math.abs(p.x - neck.x)), 0.9), thick: (front - back) / 2, high: (top - low) / 2 });
  }
  kept.set(body, slabs);
  return slabs;
}

/** How far the hand has to go, and which way, so that palm, wrist and forearm come out of trunk and head. Null when they are not in it. */
export function wayOut(body: Body, { turn, at }: Frame, side: Side): T.Vector3 | null {
  const wrist = at.get(`${side}Hand`)!,
    finger = at.get(`${side}MiddleProximal`),
    // Half way along the forearm the hand has to go twice as far.
    feels = [{ p: wrist, far: 1 }, { p: wrist.clone().lerp(at.get(`${side}LowerArm`)!, 0.5), far: 2 }, ...(finger ? [{ p: wrist.clone().lerp(finger, 0.6), far: 1 }] : [])];
  let most = 0;
  const way = new T.Vector3();
  for (const { bone, from, to, middle, wide, thick, high } of slabsOf(body)) {
    const back = turn.get(bone)!.clone().invert(),
      rest = body.at.get(bone)!;
    for (const { p, far } of feels) {
      const q = p.clone().sub(at.get(bone)!).applyQuaternion(back).add(rest);
      if (q.y < from || q.y > to) continue;
      const [x, y, z] = [(q.x - middle.x) / wide, (q.y - middle.y) / high, (q.z - middle.z) / thick],
        r = Math.hypot(x, y, z),
        deep = (1 - r) * Math.min(wide, thick) * far;
      if (deep <= most) continue;
      most = deep;
      // Straight out of the ellipse. From its very middle an arm comes out before its own shoulder.
      way.set(x / wide, y / high, z / thick).addScaledVector(new T.Vector3(side === "left" ? 0.5 : -0.5, 0, 1), Math.max(0, 0.3 - r) / thick).normalize().applyQuaternion(turn.get(bone)!);
    }
  }
  return most > 0 ? way.multiplyScalar(most) : null;
}
