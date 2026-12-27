// What a motion must not do on a body (docs/planning/motion-library.md, "The gate every entry passes"). The test
// (gate/index.ts) and the Studio's page call the same functions. Each reads the clip as it plays: the player turns the
// bones, a VRM's second skeleton carries that over, and the skin goes with them. So a fault shows the same way whether it
// is in a text, in the solver or in a clip from elsewhere. The worst frame counts, and what cannot be read is a fault.
import * as T from "three";
import { armFaults, armReader, skinsOf, WIDE, type Arms } from "../arms";
import { placeOf, type Body, type Carried } from "../body";
import { FPS, type Motion } from "../clip";
import { clothesLine, handInside } from "../clothes";
import { backOf, overFloor } from "../floor";
import { SIDES, type Human, type Side } from "../human";
import type { Span } from "../keys";
import { outOf, outOfWall, under } from "../seat";
import { forearm, WRIST, wristOf } from "../solve";
import { deepest, hanging, putThing } from "../springs";
import type { Entry, Source } from "../text";
import { feels } from "../touch";

/** `worst` may be as much as the limit. For a clip from elsewhere (`other`) a foot may slide by 2 cm, and more is said. */
export const LIMITS = {
  /** A planted shoe slides, over one stance, or is over the floor while it should stand: millimetres. */
  planted: { limit: 2, other: 20, unit: "mm" },
  /** A sole goes under the floor it stands on at rest. */
  floor: { limit: 3, unit: "mm" },
  /** The end of a loop is not its beginning: a joint in millimetres, a bone in degrees. */
  loop: { limit: 0.01, unit: "mm, °" },
  /** Places with a hand folded back or an arm in the body, as the motion check finds them (arms.ts). */
  arms: { limit: 0, unit: "" },
  /** A hand that hangs free is inside leg, skirt or coat. */
  clothes: { limit: 1, unit: "cm" },
  /** One leg is in the other. */
  legs: { limit: 0, unit: "cm" },
  /** A hand that lies on something is over it or in it. */
  touch: { limit: 1, unit: "cm" },
  /** Whoever sits, kneels or leans is over seat, floor or wall or in it, or goes through one on the way. */
  seat: { limit: 1, unit: "cm" },
  /** A hand is turned further against its forearm than a wrist goes. */
  wrist: { limit: 0.5, unit: "°" },
  /** A hand stays behind the chest, in a stand. */
  behind: { limit: 0.1, unit: "s" },
  /** The step of a joint changes from one frame to the next, on a leg of the texts. */
  even: { limit: { stand: 1, walk: 3, gesture: 3, run: 6, jump: 13 }, unit: "cm" },
  /** Hair, cape or skirt hangs through floor or seat, once it has had a second to settle. */
  drape: { limit: 2, unit: "cm" },
  /** The picture on the card shows a body at rest: what is missing of the way a hand, a foot or the head has gone by then. */
  card: { limit: 0, unit: "cm" },
  /** What is missing of author and licence, and a picture it was written after. */
  source: { limit: 0, unit: "" },
} as const;
export type Rule = keyof typeof LIMITS;
/** Rules that come with a later round. The gate names them, so that nobody takes them for passed. */
export const LATER = { "the blade": "ML10" } as const;

export interface Verdict {
  rule: Rule;
  /** How bad it gets, less than nothing with room to spare. Null: it could not be read. */
  worst: number | null;
  limit: number;
  ok: boolean;
  /** The frame where it is worst, and the side. */
  at?: number;
  side?: Side;
}
/** What the rules have to know of a motion and cannot see. */
export interface About {
  kind: "stand" | "walk" | "run" | "gesture" | "jump";
  /** It begins again where it ends. */
  loop: boolean;
  /** Metres a second it travels. */
  speed: number;
  /** When each foot stands, for a motion that says so. */
  stands?: Motion["stands"];
  /** When each hand hangs free and when it lies on something, for a motion that says so; when it sits, and on what. */
  free: Motion["free"];
  rests?: Motion["rests"];
  sits?: Motion["sits"];
  seat?: Motion["seat"];
  down?: Motion["down"];
  leans?: Motion["leans"];
  wall?: Motion["wall"];
  /** The hands that belong behind the back. */
  behind?: readonly Side[];
  /** Not written for the library but taken from a file or another character. */
  elsewhere?: true;
  from: Source;
}
export function aboutOf({ is, from }: Pick<Entry, "is" | "from">, { frames: _, ...says }: Omit<Motion, "frames"> & { frames?: unknown }): About {
  const all = { ...says, from };
  if ("gait" in is) return { ...all, kind: is.gait.run ? "run" : "walk" };
  const poses = "pose" in is ? [is.pose] : is.keys.map(({ pose }) => pose),
    flies = poses.some(({ l, r }, i) => l.ankle && r.ankle && i > 0);
  return { ...all, kind: "pose" in is ? "stand" : flies ? "jump" : "gesture", behind: SIDES.filter((s) => poses.some(({ L, R }) => (s === "left" ? L : R).behind)) };
}

// ---- The clip as it plays ---------------------------------------------------------------------------------------------
export interface Played {
  body: Body;
  /** What carries the skin in every frame, and at the end of the clip. */
  carried: Carried[];
  /** What the motion check reads of the arms; null when the skeleton or the skin does not say. */
  arms: Float32Array | null;
  /** How deep hair, cape and skirt hang in floor or seat at worst, metres, and when. Null where nothing swings by itself. */
  drape: { deep: number; at: number } | null;
  /** The first frame where a bone has no place, because a number in the clip is none. */
  lost?: number;
}
/** Frames that hair and capes have to settle before they are looked at, and how many lie between two looks. */
const SETTLES = 60,
  LOOKS = 6;
/** Plays a clip on the character, frame by frame, and puts the bones back as they were. `of`: the motion it is a
 *  clip of. Seat and wall stand there all the time. */
export const play = (clip: T.AnimationClip, body: Body, of: Of = {}): Played => all(playing(clip, body, of));
type Of = Partial<Pick<Motion, "loop" | "seat" | "wall">>;
/** The same with a rest after every `most` frames, for a page that has a picture to draw. The bones stand then as they stood
 *  before, and hair and cape hang so. */
export function* playing(clip: T.AnimationClip, body: Body, { loop = true, seat, wall }: Of = {}, most = Infinity): Generator<undefined, Played> {
  const { rig, space, inverse, loose } = body,
    { root, springs } = rig,
    nodes = [...(rig.skin ?? rig.bones)].filter(([bone]) => inverse.has(bone)),
    // The last one is the end of the clip, also of one that does not last whole frames.
    frames = Math.max(1, Math.ceil(clip.duration * FPS - 1e-3)),
    arms = armsOf(body),
    reader = arms && armReader(arms),
    read = reader?.blind ? undefined : reader?.read,
    data = new Float32Array((frames + 1) * WIDE),
    toBody = new T.Matrix4(),
    carried: Carried[] = [],
    drape = { deep: -Infinity, at: 0 },
    things = [...(seat ? [(p: T.Vector3) => outOf(seat, p)] : []), ...(wall === undefined ? [] : [(p: T.Vector3) => outOfWall(wall, p)])],
    first = loose.length ? -SETTLES : 0;
  /** Hangs hair and cape as they hung in the clip when it rested. */
  let goOn = () => springs?.reset();
  for (let i = first; i <= frames; ) {
    if (i > first) yield;
    const mixer = new T.AnimationMixer(root),
      action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1),
      back = loose.length ? hanging(springs!, root) : undefined,
      away = loose.length ? things.map((outside) => putThing(springs!, root, space, outside)) : [],
      until = Math.min(frames, i + most - 1);
    action.play();
    for (const from = i; i <= until; i++) {
      // Before the first frame of a loop comes its last one, and before any other motion its first pose stands.
      action.time = i < 0 ? (loop ? ((i % frames) + frames) / FPS : 0) : Math.min(i / FPS, clip.duration);
      mixer.update(0);
      rig.follow?.();
      root.updateWorldMatrix(true, true);
      if (loose.length) {
        if (i === from) goOn();
        springs!.update(1 / FPS);
      }
      if (i < 0) continue;
      toBody.copy(root.matrixWorld).invert().premultiply(space);
      read?.(data, i * WIDE);
      carried.push(new Map(nodes.map(([bone, node]) => [bone, toBody.clone().multiply(node.matrixWorld).multiply(inverse.get(bone)!)])));
      if (loose.length && i % LOOKS === 0) {
        const deep = deepest(loose, root, space, things);
        if (deep > drape.deep) Object.assign(drape, { deep, at: i });
      }
    }
    if (loose.length) goOn = hanging(springs!, root);
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    rig.follow?.();
    for (const take of away) take();
    back?.();
    root.updateWorldMatrix(true, true);
  }
  const lost = carried.findIndex((frame) => [...frame.values()].some(({ elements }) => !elements.every(Number.isFinite)));
  return { body, carried, arms: read ? data : null, drape: loose.length ? drape : null, lost: lost < 0 ? undefined : lost };
}
/** All of it without a rest. */
function all<R>(work: Generator<undefined, R>): R {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
function armsOf({ rig }: Body): Arms | null {
  const nodes = rig.skin ?? rig.bones,
    // The last one only says where the torso ends.
    torso = (["hips", "spine", "chest", "upperChest", nodes.has("neck") ? "neck" : "head"] as const).flatMap((bone) => nodes.get(bone) ?? []),
    side = (s: Side) => ({ upper: nodes.get(`${s}UpperArm`)!, lower: nodes.get(`${s}LowerArm`)!, hand: nodes.get(`${s}Hand`)!, finger: nodes.get(`${s}MiddleProximal`) }),
    sides: Arms["sides"] = [side("left"), side("right")],
    all: T.SkinnedMesh[] = [];
  rig.root.traverse((o) => {
    const mesh = o as T.SkinnedMesh;
    if (mesh.isSkinnedMesh && mesh.visible) all.push(mesh);
  });
  const skins = skinsOf(all, torso, sides);
  return skins && { torso, sides, skins };
}

// ---- The rules ----------------------------------------------------------------------------------------------------------
interface Worst {
  worst: number | null;
  at?: number;
  side?: Side;
}
/** Keeps the worst of what it is told. */
function most() {
  const now: Worst = { worst: null };
  return {
    now,
    add(worst: number, at: number, side?: Side) {
      if (now.worst === null || worst > now.worst) Object.assign(now, { worst, at, side });
    },
  };
}
/** So near the floor a spot of a sole lies on it, metres. */
const NEAR = 0.003;

/** What becomes of a joint. */
const jointAt = ({ body, carried }: Played, frame: number, bone: Human) => body.at.get(bone)!.clone().applyMatrix4(carried[frame].get(bone)!);
const floorOf = ({ soles }: Body) => Math.min(...SIDES.flatMap((s) => soles[s].map(({ at }) => at.y)));

const within = (spans: readonly Span[] | undefined, i: number) => !!spans?.some(([from, to]) => i >= from && i <= to);

/** A foot that rolls or turns has one spot that lies still. It slides when no spot on the floor keeps its place. Read over
 *  two rounds of a loop, since a stance may go on over its end. And where a foot is said to stand, it has to be down. */
function planted({ body, carried }: Played, { speed, stands, loop }: About): Worst {
  const found = most(),
    floor = floorOf(body),
    n = carried.length - 1,
    p = new T.Vector3();
  for (const side of SIDES) {
    const spots = body.soles[side];
    let sum = 0,
      lifted = false,
      was: { x: number; z: number; low: boolean }[] = [];
    if (!spots.length) return { worst: null, side };
    for (const [from, to] of stands?.[side] ?? []) for (let i = from; i <= to; i++) found.add((Math.min(...spots.map((spot) => placeOf(spot, carried[loop ? i % n : i], p).y)) - floor) * 1000, i % n, side);
    for (let i = 0; i <= (loop ? 2 : 1) * n && (i <= n || lifted); i++) {
      const now = spots.map((spot) => {
        placeOf(spot, carried[loop ? i % n : i], p);
        return { x: p.x, z: p.z + (speed * i) / FPS, low: p.y < floor + NEAR };
      });
      const lies = now.some((s) => s.low);
      if (!lies) lifted = true;
      if (!lies || !was.some((s) => s.low)) sum = 0;
      else {
        const both = now.some((s, j) => s.low && was[j].low);
        sum += Math.min(...now.map((s, j) => ((both ? s.low && was[j].low : s.low || was[j].low) ? Math.hypot(s.x - was[j].x, s.z - was[j].z) : Infinity)));
      }
      found.add(sum * 1000, i % n, side);
      was = now;
    }
  }
  return found.now;
}
function floor({ body, carried }: Played): Worst {
  const found = most(),
    level = floorOf(body),
    p = new T.Vector3();
  for (const side of SIDES) {
    if (!body.soles[side].length) return { worst: null, side };
    for (const [i, frame] of carried.entries()) for (const spot of body.soles[side]) found.add((level - placeOf(spot, frame, p).y) * 1000, i, side);
  }
  return found.now;
}
function loop(played: Played): Worst {
  const { body, carried } = played,
    found = most(),
    turn = (frame: number, bone: Human) => new T.Quaternion().setFromRotationMatrix(carried[frame].get(bone)!);
  for (const bone of body.at.keys()) {
    found.add(jointAt(played, 0, bone).distanceTo(jointAt(played, carried.length - 1, bone)) * 1000, 0);
    // angleTo() loses the small angles that matter here.
    const between = turn(0, bone).invert().multiply(turn(carried.length - 1, bone));
    found.add(2 * Math.asin(Math.min(1, Math.hypot(between.x, between.y, between.z))) * T.MathUtils.RAD2DEG, 0);
  }
  return found.now;
}
function arms({ arms }: Played): Worst {
  if (!arms) return { worst: null };
  const places = armFaults(arms);
  return places.length ? { worst: places.length, at: places[0].worst, side: SIDES[places[0].side] } : { worst: 0 };
}
function clothes({ body, carried }: Played, { free }: About): Worst {
  const found = most();
  if (!body.clothes.length || SIDES.some((side) => free[side].length && !body.hands[side].length)) return { worst: null };
  // Nothing worn is near a hand that is up.
  found.add(-20, 0);
  for (const [i, frame] of carried.entries()) {
    const hands = SIDES.filter((side) => within(free[side], i)),
      line = hands.length ? clothesLine(body, frame) : null;
    for (const side of hands) found.add((handInside(body, frame, line!, side) ?? -1) * 100, i, side);
  }
  return found.now;
}
/** A hand that should lie on something is over it or in it. */
function touch({ body, carried }: Played, { rests }: About): Worst {
  const found = most();
  found.add(0, 0);
  for (const side of SIDES)
    for (const { span: [from, to], on } of rests?.[side] ?? [])
      // Forty moments are enough of a pose that is held.
      for (let i = from; i <= to; i = i < to ? Math.min(to, i + Math.max(3, Math.ceil((to - from) / 40))) : i + 1) {
        const is = feels(body, carried[i], side, on);
        if (!is) return { worst: null, at: i, side };
        found.add(Math.max(is.over, is.deep) * 100, i, side);
      }
  return found.now;
}
/** Seat and wall stand where they are needed in the end, and nobody goes through them before; nor through the floor. */
function seat({ body, carried }: Played, { sits, seat, down, leans, wall }: About): Worst {
  const found = most(),
    level = floorOf(body);
  found.add(0, 0);
  if ((sits?.length && !seat) || (leans?.length && wall === undefined)) return { worst: null };
  /** On it while it should be, and never in it. */
  const lies = (over: number | null, on: boolean, i: number) => {
    if (over === null) return false;
    found.add((on ? Math.abs(over) : -over) * 100, i);
    return true;
  };
  const last = carried.length - 1,
    held = [sits, down, leans].every((spans) => !spans?.length || (spans[0][0] === 0 && spans[0][1] === last));
  // Forty moments are enough of a pose that is held.
  for (let i = 0; i <= last; i = i < last && held ? Math.min(last, i + Math.max(1, Math.ceil(last / 40))) : i + 1) {
    const frame = carried[i],
      over = (level: number, place: number | null) => (place === null ? null : place - level);
    if (seat && !lies(over(seat.top, under(body, frame)), within(sits, i), i)) return { worst: null };
    if (down?.length && !lies(over(level, overFloor(body, frame)), within(down, i), i)) return { worst: null };
    if (wall !== undefined && !(lies(over(wall, backOf(body, frame)), within(leans, i), i) && lies(over(wall, backOf(body, frame, true)), false, i))) return { worst: null };
  }
  return found.now;
}
/** Shins and feet: how far one is in the other. */
function legs(played: Played): Worst {
  const { body, carried } = played,
    found = most(),
    parts = (i: number, side: Side) => {
      const knee = jointAt(played, i, `${side}LowerLeg`),
        ankle = jointAt(played, i, `${side}Foot`),
        ball = body.ball[side].clone().applyMatrix4(carried[i].get(`${side}Foot`)!);
      return [
        { from: knee.lerp(ankle, 0.1), to: ankle, thick: body.thick.shin },
        { from: ankle, to: ball, thick: body.thick.shoe },
      ];
    };
  for (const i of carried.keys()) for (const a of parts(i, "left")) for (const b of parts(i, "right")) found.add((a.thick + b.thick - apart(a, b)) * 100, i);
  return found.now;
}
/** The shortest way between two straight pieces. */
function apart(a: { from: T.Vector3; to: T.Vector3 }, b: { from: T.Vector3; to: T.Vector3 }) {
  const A = a.to.clone().sub(a.from),
    B = b.to.clone().sub(b.from),
    between = a.from.clone().sub(b.from),
    aa = A.lengthSq(),
    bb = B.lengthSq(),
    ab = A.dot(B),
    f = B.dot(between),
    c = A.dot(between),
    whole = aa * bb - ab * ab,
    clamp = (x: number) => Math.max(0, Math.min(1, x));
  let s = whole > 1e-12 ? clamp((ab * f - c * bb) / whole) : 0,
    t = (ab * s + f) / bb;
  if (t < 0 || t > 1) (t = clamp(t)), (s = clamp((ab * t - c) / aa));
  return a.from.clone().addScaledVector(A, s).distanceTo(b.from.clone().addScaledVector(B, t));
}
/** Where the arm bends says how the forearm lies; the hand is read against that. */
function wrist(played: Played): Worst {
  const { body, carried } = played,
    found = most(),
    turn = (frame: number, bone: Human) => {
      const q = new T.Quaternion().setFromRotationMatrix(carried[frame].get(bone)!);
      return q.multiply(body.tpose.get(bone)!.clone().invert());
    };
  for (const i of carried.keys())
    for (const side of SIDES) {
      const [shoulder, elbow, hand] = (["UpperArm", "LowerArm", "Hand"] as const).map((limb) => jointAt(played, i, `${side}${limb}`)),
        up = elbow.clone().sub(shoulder),
        low = hand.clone().sub(elbow),
        // A straight arm has no side where it is open but the one its upper arm is turned to.
        open = up.angleTo(low) > 0.06 ? low.clone().normalize().sub(up.clone().normalize()) : new T.Vector3(0, 0, 1).applyQuaternion(turn(i, `${side}UpperArm`)),
        toFore = forearm(side, low, up, open).invert(),
        { roll, bend } = wristOf(toFore.clone().multiply(turn(i, `${side}Hand`)), side),
        own = wristOf(toFore.multiply(turn(i, `${side}LowerArm`)), side).roll;
      found.add(Math.max(Math.abs(roll) - WRIST.roll, Math.abs(own) - WRIST.roll, Math.hypot(...bend) - WRIST.bend, Math.abs(bend[1]) - WRIST.side), i, side);
    }
  return found.now;
}
function behind(played: Played, { kind, behind = [] }: About): Worst {
  const { body, carried } = played,
    found = most(),
    chest: Human = body.at.has("chest") ? "chest" : "spine";
  found.add(0, 0);
  // In a walk, a run or a jump the arms swing there.
  if (kind === "stand" || kind === "gesture")
    for (const side of SIDES.filter((s) => !behind.includes(s))) {
      let held = 0;
      for (const [i, frame] of carried.entries()) {
        const back = jointAt(played, i, `${side}Hand`).applyMatrix4(frame.get(chest)!.clone().invert()).sub(body.at.get(chest)!).z < -0.08 * body.k;
        found.add((held = back ? held + 1 : 0) / FPS, i, side);
      }
    }
  return found.now;
}
/** Nothing jerks: knees, feet and head are read as well as the hands. Head, hand and foot turn about their own joint, so of them
 *  a spot beside it is read too. */
function even(played: Played, { loop }: About): Worst {
  const { body, carried } = played,
    found = most(),
    n = carried.length - 1,
    beside = (bone: Human) => {
      const rest = body.at.get(bone)!;
      if (/Foot$/.test(bone)) return [rest, body.ball[bone.startsWith("left") ? "left" : "right"]];
      if (bone === "head") return [rest, new T.Vector3(0, 0.07, 0.07).multiplyScalar(body.k).add(rest)];
      if (!/Hand$/.test(bone)) return [rest];
      const out = new T.Vector3(bone === "leftHand" ? 0.09 : -0.09, -0.04, 0).applyQuaternion(body.tpose.get(bone)!.clone().invert());
      return [rest, out.multiplyScalar(body.k).add(rest)];
    },
    bones: Human[] = ["head", ...SIDES.flatMap((s) => (["LowerArm", "Hand", "LowerLeg", "Foot"] as const).map((limb) => `${s}${limb}` as const))];
  for (const [bone, at] of bones.flatMap((bone) => beside(bone).map((at) => [bone, at] as const))) {
    const way = Array.from({ length: n + +!loop }, (_, i) => at.clone().applyMatrix4(carried[i].get(bone)!));
    for (let i = loop ? 0 : 1; i < n; i++) found.add((way[(i + 1) % way.length].clone().add(way.at(i - 1)!).addScaledVector(way[i], -2).length() / played.body.k) * 100, i, bone.startsWith("left") ? "left" : "right");
  }
  return found.now;
}
/** Nothing worn or grown is near the floor on most bodies, and on many nothing swings. */
const drape = ({ drape }: Played): Worst => (drape ? { worst: Math.max(-20, drape.deep * 100), at: drape.at } : { worst: -20 });
const source = ({ from }: About): Worst => ({ worst: +!from.author + +!from.licence + +!!from.seen });

/** The moment a card shows. */
export const cardAt = (frames: number, loop: boolean) => (loop ? 0 : Math.round(frames / 2));
function card({ body, carried }: Played, { loop }: About): Worst {
  const at = cardAt(carried.length - 1, loop),
    went = (["leftHand", "rightHand", "leftFoot", "rightFoot", "head"] as const).map((bone) => {
      const rests = body.at.get(bone)!;
      return rests.clone().applyMatrix4(carried[at].get(bone)!).distanceTo(rests);
    });
  return { worst: 10 - 100 * Math.max(...went), at };
}
/** Every rule there is, on a clip as it plays on a body. */
export const judge = (played: Played, about: About): Verdict[] => [...judging(played, about)];
/** The same, one rule after another. */
export function* judging(played: Played, about: About): Generator<Verdict> {
  const rules: Record<Rule, (played: Played, about: About) => Worst> = { planted, floor, loop, arms, clothes, legs, touch, seat, wrist, behind, even, drape, card, source: (_, about) => source(about) };
  for (const rule of Object.keys(LIMITS) as Rule[])
    // Nobody can say how a body stands that has no place, and a comparison with such a number says neither yes nor no.
    if (rule !== "loop" || about.loop) yield verdict(rule, about, played.lost === undefined || rule === "source" ? rules[rule](played, about) : { worst: null, at: played.lost });
}
function verdict(rule: Rule, about: About, found: Worst): Verdict {
  const { limit } = rule === "planted" && about.elsewhere ? { limit: LIMITS.planted.other } : rule === "even" ? { limit: LIMITS.even.limit[about.kind] } : (LIMITS[rule] as { limit: number }),
    { worst } = found;
  return { rule, limit, ok: worst !== null && worst <= limit, ...found };
}
