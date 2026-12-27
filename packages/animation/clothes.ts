// Free hands beside what a character wears. A hand that hangs or swings has its place written from the shoulder, and on a wide
// coat that place lies in the cloth. So one number belongs to each body: how far its arms hang out. It is measured on the
// skin once, when the body is read.
import * as T from "three";
import { carry, HIGH, placeOf, type Body, type Carried } from "./body";
import { gaitOf } from "./gait";
import { SIDES, type Side } from "./human";
import { BASE } from "./shelf/base";
import { solve } from "./solve";

/** The outer line has its farthest spot in each of 60 ways round the hips. */
const WAYS = 60,
  TURN = Math.PI * 2;
interface Line {
  hips: T.Vector3;
  /** By height: the corners of the line, sorted by their way round. */
  at: Map<number, { way: number; far: number }[]>;
}
/** The outer line of legs, skirt and coat as the body stands there. */
export function clothesLine(body: Body, carried: Carried): Line {
  const hips = body.at.get("hips")!.clone().applyMatrix4(carried.get("hips")!),
    rows = new Map<number, ({ way: number; far: number } | undefined)[]>(),
    p = new T.Vector3();
  for (const spot of body.clothes) {
    placeOf(spot, carried, p).sub(hips);
    const row = Math.round(p.y / (HIGH * body.k)),
      // Straight behind is the beginning of the round, never its end.
      way = (Math.atan2(p.x, p.z) + Math.PI) % TURN,
      far = Math.hypot(p.x, p.z),
      i = Math.floor((way / TURN) * WAYS),
      corners = rows.get(row) ?? new Array(WAYS).fill(undefined);
    if (far > (corners[i]?.far ?? 0)) corners[i] = { way, far };
    rows.set(row, corners);
  }
  return { hips, at: new Map([...rows].map(([row, corners]) => [row, corners.filter((c) => c !== undefined)])) };
}
/** How deep a hand is inside that line, metres; less than nothing outside, and null where there is no line at its height. */
export function handInside(body: Body, carried: Carried, line: Line, side: Side): number | null {
  const p = new T.Vector3();
  let most: number | null = null;
  for (const spot of body.hands[side]) {
    placeOf(spot, carried, p).sub(line.hips);
    const corners = line.at.get(Math.round(p.y / (HIGH * body.k)));
    if (!corners || corners.length < 3) continue;
    const way = Math.atan2(p.x, p.z) + Math.PI,
      next = corners.findIndex((c) => c.way > way),
      a = corners.at(next < 0 ? -1 : next - 1)!,
      b = corners[next < 0 ? 0 : next],
      wide = (b.way - a.way + TURN) % TURN,
      on = (way - a.way + TURN) % TURN;
    // Straight from corner to corner. Where nothing lies on more than half of the way round, there is no line.
    const far = wide < Math.PI ? (a.far * b.far * Math.sin(wide)) / (a.far * Math.sin(on) + b.far * Math.sin(wide - on)) : 0;
    most = Math.max(most ?? -Infinity, far - Math.hypot(p.x, p.z));
  }
  return most;
}

/** At most so far, metres on a leg of the texts: an arm further out carries something. */
const MOST = 0.22;
/** How far the arms have to hang out for this body's clothes: the first centimetre with which both hands are clear in every
 *  way of standing and going. A walk is looked at in 16 moments, a run in more: there a lifted robe passes the hand within a
 *  few frames. */
export function roomOf(body: Body) {
  const was = body.room;
  body.room = 0;
  for (const { is } of BASE) {
    // What goes by key poses comes from standing and goes back to it.
    if ("keys" in is) continue;
    const pose = "pose" in is ? () => is.pose : gaitOf(is.gait, body),
      moments = "pose" in is ? 1 : is.gait.run ? is.gait.frames / 2 : 16;
    for (let i = 0; i < moments; i++) {
      const at = pose(i / moments);
      let carried = carry(body, solve(at, body));
      const line = clothesLine(body, carried),
        free = SIDES.filter((side) => (side === "left" ? at.L : at.R).from === "shoulder"),
        deep = () => Math.max(-1, ...free.map((side) => handInside(body, carried, line, side) ?? -1));
      while (deep() > 0 && body.room < MOST * body.k) {
        body.room += 0.01;
        carried = carry(body, solve(at, body));
      }
    }
  }
  const room = body.room;
  body.room = was;
  return room;
}
