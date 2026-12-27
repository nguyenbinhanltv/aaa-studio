// The two rules for arms, read off the skeleton frame by frame. The motion check of the Studio and the gate of the Motion
// library (docs/planning/motion-library.md) call the same ones.
//   wrist    the hand lies back along its forearm: over 130° from it for 3 frames or more
//   inside   the hand or the forearm is in the torso: more than 1 cm under the skin for 2 frames or more
// Eight rules were tried on HIYUKI's 124 clips and judged by pictures (2026-12-25). Every place of these two that was
// looked at was a fault; fast twists, an elbow past straight and the rest gave hundreds where nothing was wrong. A new rule
// comes in the same way, with its pictures.
import * as T from "three";

/** One arm; `finger`: the middle finger's first bone, where there is one; `index`, `little`: those on either side of it. */
export interface Arm {
  upper: T.Object3D;
  lower: T.Object3D;
  hand: T.Object3D;
  finger?: T.Object3D;
  index?: T.Object3D;
  little?: T.Object3D;
}
/** What is read: the torso from the hips up to the neck, the left and the right arm, and the skins that hang on any of these;
 *  one of them, the body's, on all. */
export interface Arms {
  torso: T.Object3D[];
  sides: [Arm, Arm];
  skins: T.SkinnedMesh[];
}

export type What = "wrist" | "inside";
/** One place: an arm wrong from one frame to another. */
export interface Place {
  what: What;
  /** 0 the left arm, 1 the right. */
  side: 0 | 1;
  from: number;
  to: number;
  /** The frame where it is worst, and how much there: degrees (wrist) or cm (inside). */
  worst: number;
  much: number;
}
/** `most`: as bad as it gets, so that places of both rules stand in one order. */
export const RULES: Record<What, { over: number; least: number; most: number }> = {
  wrist: { over: 130, least: 3, most: 180 },
  inside: { over: 1, least: 2, most: 5 },
};
/** So many frames without the fault do not end a place. */
const GAP = 6;

/** What is kept of a frame: for each arm the fold of the wrist, how deep it is in the torso, the bend of the elbow. */
export const WIDE = 6;
export const AT: Record<What, number> = { wrist: 0, inside: 2 },
  BEND = 4;

// ---- One frame ------------------------------------------------------------------------------------------------------
const DEGREES = 180 / Math.PI;
/** Under so many points a skin says nothing of how wide the body is there. */
const FEW = 20;
/** The points of a skin at rest that each of `bones` moves most. */
function ledBy(m: T.SkinnedMesh, bones: readonly T.Object3D[]) {
  const { position, skinIndex, skinWeight } = m.geometry.attributes,
    out = new Map<T.Object3D, T.Vector3[]>(bones.map((b) => [b, []]));
  for (let i = 0; i < position.count; i++) {
    let j = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, j)) j = k;
    out.get(m.skeleton.bones[skinIndex.getComponent(i, j)])?.push(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(m.bindMatrix));
  }
  return out;
}

/** The skins for `Arms` of all there are, or null when none hangs on all of these bones. A finger only says where the palm is, and
 *  may have no skin of its own. */
export function skinsOf(skins: readonly T.SkinnedMesh[], torso: readonly T.Object3D[], sides: Arms["sides"]) {
  const has = (m: T.SkinnedMesh) => (b: T.Object3D) => m.skeleton.bones.includes(b as T.Bone),
    all = [...torso, ...sides.flatMap(({ upper, lower, hand }) => [upper, lower, hand])];
  return skins.some((m) => all.every(has(m))) ? skins.filter((m) => torso.some(has(m))) : null;
}
/** `read` takes both arms as the skeleton stands: WIDE numbers into `out` from `at`. `blind`: no skin says how wide the torso is,
 *  so no arm can be inside it. */
export function armReader({ torso, sides, skins }: Arms) {
  const hands = sides.flatMap((s) => (s.finger ? [s.hand, s.finger] : [s.hand]));
  // The skin the hands are part of is the body; a coat over it would make the torso wider than it is, and speaks only where the
  // body was taken away under it.
  const all = [...torso, ...sides.flatMap(({ upper, lower, hand }) => [upper, lower, hand])],
    led = skins
      .map((m) => ({ m, by: ledBy(m, [...torso, ...hands]) }))
      .sort((a, b) => hands.reduce((n, h) => n + b.by.get(h)!.length - a.by.get(h)!.length, 0));
  const { skeleton } = led.find(({ m }) => all.every((b) => m.skeleton.bones.includes(b as T.Bone)))!.m,
    /** A bone's place at rest. */
    rest = (b: T.Object3D) => skeleton.boneInverses[skeleton.bones.indexOf(b as T.Bone)].clone().invert(),
    restAt = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(rest(b));

  // The torso at rest: from each of its bones up to the next an ellipse as wide and as deep as the skin that bone moves.
  // Which axis is up and which goes from arm to arm is read off the bones, since files differ in it.
  const axis = (v: T.Vector3) => [0, 1, 2].reduce((most, i) => (Math.abs(v.getComponent(i)) > Math.abs(v.getComponent(most)) ? i : most), 0),
    spine = restAt(torso.at(-1)!).sub(restAt(torso[0])),
    up = axis(spine),
    across = axis(restAt(sides[0].upper).sub(restAt(sides[1].upper)).setComponent(up, 0)),
    deep = 3 - up - across,
    edge = Math.abs(spine.getComponent(up)) * 0.04;
  const part = (list: number[], share: number) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)];
  /** What a skin says of a bone. Each may count from a rest of its own. */
  const said = ({ m, by }: (typeof led)[number], bone: T.Object3D) => {
    if (m.skeleton === skeleton) return by.get(bone)!;
    const over = rest(bone).multiply(m.skeleton.boneInverses[m.skeleton.bones.indexOf(bone as T.Bone)] ?? new T.Matrix4());
    return by.get(bone)!.map((p) => p.clone().applyMatrix4(over));
  };
  const read = torso.slice(0, -1).map((bone, i) => {
    const own = restAt(bone),
      [from, to] = [own.getComponent(up), restAt(torso[i + 1]).getComponent(up)].sort((a, b) => a - b),
      skin = led.map((l) => said(l, bone).filter((p) => p.getComponent(up) > from - edge && p.getComponent(up) < to + edge)).find((p) => p.length > FEW),
      slab = { bone, rest: rest(bone), now: new T.Matrix4(), from, to, x: own.getComponent(across) };
    if (!skin) return { ...slab, wide: 0, z: 0, thick: 0 };
    const back = part(skin.map((p) => p.getComponent(deep)), 0.05),
      front = part(skin.map((p) => p.getComponent(deep)), 0.95);
    return { ...slab, wide: part(skin.map((p) => Math.abs(p.getComponent(across) - slab.x)), 0.9), z: (back + front) / 2, thick: (front - back) / 2 };
  });
  // A part that no skin speaks of is as wide as the nearest one that has some.
  const known = read.filter(({ wide }) => wide),
    slabs = known.length
      ? read.map((s, i) => {
          if (s.wide) return s;
          const { wide, z, thick } = known.reduce((a, b) => (Math.abs(read.indexOf(b) - i) < Math.abs(read.indexOf(a) - i) ? b : a));
          return { ...s, wide, z, thick };
        })
      : [];
  const q = new T.Vector3();
  /** How deep a point is in the torso, cm; 0 outside. */
  function depth(p: T.Vector3) {
    let most = 0;
    for (const s of slabs) {
      q.copy(p).applyMatrix4(s.now);
      const y = q.getComponent(up);
      if (y < s.from || y > s.to) continue;
      const r = Math.hypot((q.getComponent(across) - s.x) / s.wide, (q.getComponent(deep) - s.z) / s.thick);
      // Measured in the space of the skin at rest: `size` is a metre of the stage there.
      const size = s.now.getMaxScaleOnAxis();
      if (r < 1) most = Math.max(most, ((1 - r) * Math.min(s.wide, s.thick)) / size);
    }
    return most * 100;
  }
  const arms = sides.map((a) => ({
    ...a,
    // Where the forearm points at rest, carried by the hand: a straight wrist keeps the two together.
    along: restAt(a.hand).sub(restAt(a.lower)).transformDirection(rest(a.hand).invert()),
  }));
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    palm = new T.Vector3(),
    fore = new T.Vector3();
  const take = (out: Float32Array, at: number) => {
    torso[0].updateWorldMatrix(true, true);
    for (const s of slabs) s.now.copy(s.bone.matrixWorld).invert().premultiply(s.rest);
    arms.forEach((a, side) => {
      shoulder.setFromMatrixPosition(a.upper.matrixWorld);
      elbow.setFromMatrixPosition(a.lower.matrixWorld);
      wrist.setFromMatrixPosition(a.hand.matrixWorld);
      fore.subVectors(wrist, elbow);
      out[at + AT.wrist + side] = fore.angleTo(q.copy(a.along).transformDirection(a.hand.matrixWorld)) * DEGREES;
      out[at + BEND + side] = fore.angleTo(q.subVectors(elbow, shoulder)) * DEGREES;
      // The hand is felt at the wrist and in the palm, the forearm half way along it.
      palm.copy(wrist);
      if (a.finger) palm.lerp(q.setFromMatrixPosition(a.finger.matrixWorld), 0.6);
      out[at + AT.inside + side] = Math.max(depth(palm), depth(wrist), depth(elbow.lerp(wrist, 0.5)));
    });
  };
  return { read: take, blind: !slabs.length };
}

// ---- The places -----------------------------------------------------------------------------------------------------
/** Where the arms of a clip are wrong, from what was read of its frames. */
export const armFaults = (data: Float32Array): Place[] =>
  (["wrist", "inside"] as const).flatMap((what) =>
    ([0, 1] as const).flatMap((side) => {
      const { over, least } = RULES[what],
        found: (Place & { frames: number })[] = [];
      for (let f = 0; f < data.length / WIDE; f++) {
        const much = data[f * WIDE + AT[what] + side],
          last = found.at(-1);
        if (much <= over) continue;
        if (last && f - last.to <= GAP) {
          last.to = f;
          last.frames++;
          if (much > last.much) (last.much = much), (last.worst = f);
        } else found.push({ what, side, from: f, to: f, worst: f, much, frames: 1 });
      }
      return found.filter((p) => p.frames >= least).map(({ frames, ...p }) => p);
    }),
  );
