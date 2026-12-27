// How a shoe stands on the floor and leaves it. A planted foot slides on the skin when only its joint is held: the shoe
// around it turns over its heel, its ball and its tip. Here the shoe is what its skin says, a set of spots of which the foot
// carries some, the toes others and both together the rest. Whatever spot is lowest stands on the floor and stays there,
// and the ankle goes where that leaves it.
import type { Body } from "./body";
import { toesOf } from "./body";
import type { Side } from "./human";

const RAD = Math.PI / 180;

/** In the measures of the texts, seen from the ankle. */
interface Spot {
  x: number;
  y: number;
  z: number;
  /** How much of it the toes carry. */
  toes: number;
}
export interface Shoe {
  spots: Spot[];
  /** Where the toes turn. */
  ball: { x: number; y: number; z: number };
  /** The ankle over the floor as the shoe stands at rest. */
  ankle: number;
  /** How much further than in a flat shoe the foot stands on its ball at rest, degrees: 0, or some 20 on high heels. */
  heeled: number;
}

export function shoeOf(body: Body, side: Side): Shoe {
  const ankle = body.at.get(`${side}Foot`)!,
    seen = (p: { x: number; y: number; z: number }) => ({ x: (p.x - ankle.x) / body.k, y: (p.y - ankle.y) / body.k, z: (p.z - ankle.z) / body.k }),
    ball = seen(body.ball[side]);
  const jointed = body.at.has(`${side}Toes`);
  // A body whose feet nobody can read stands on the floor by its toe joint.
  const spots = body.soles[side].length ? body.soles[side].map((s) => ({ ...seen(s.at), toes: jointed ? toesOf(s) : 0 })) : [{ ...ball, toes: 0 }];
  const slope = Math.atan2(-ball.y, ball.z) / RAD;
  return { spots, ball, ankle: -Math.min(...spots.map((s) => s.y)), heeled: Math.max(0, slope - 34) };
}

/** Where a spot is from the ankle when the foot is pitched by `foot` and the toes by `toes` degrees, + heel up. */
export function spotAt({ ball }: Shoe, spot: Spot, foot: number, toes: number) {
  const fc = Math.cos(foot * RAD),
    fs = Math.sin(foot * RAD),
    tc = Math.cos(toes * RAD),
    ts = Math.sin(toes * RAD),
    y = spot.y - ball.y,
    z = spot.z - ball.z,
    own = 1 - spot.toes;
  return {
    y: own * (spot.y * fc - spot.z * fs) + spot.toes * (ball.y * fc - ball.z * fs + y * tc - z * ts),
    z: own * (spot.y * fs + spot.z * fc) + spot.toes * (ball.y * fs + ball.z * fc + y * ts + z * tc),
  };
}
/** The spot the shoe stands on, pitched so. */
export function standsOn(shoe: Shoe, foot: number, toes: number) {
  let spot = shoe.spots[0],
    y = Infinity;
  for (const s of shoe.spots) {
    const h = spotAt(shoe, s, foot, toes).y;
    if (h < y) (y = h), (spot = s);
  }
  return { spot, y };
}

/** The toes of a planted foot lie flat until the shoe has bent by 28 degrees, then more and more of the turn goes over the
 *  tip. With the toes up they are one with the foot. A shoe on a high heel is bent from the start and has less left. */
export function toesOver(shoe: Shoe, foot: number) {
  if (foot <= 0) return foot;
  const free = Math.max(8, 28 - shoe.heeled),
    more = 14;
  return foot <= free ? 0 : foot - free - more * Math.tanh((foot - free) / more);
}

const STEP = 0.25;
/** The way of the ankle while the shoe rolls on the floor without slipping, for every pitch between `from` and `to`: how
 *  high it is, and how far it has gone forward from where it stands flat. */
export function rollOf(shoe: Shoe, from: number, to: number) {
  const height = (deg: number) => -standsOn(shoe, deg, toesOver(shoe, deg)).y;
  const go = (end: number) => {
    const way = [{ y: height(0), z: 0 }],
      by = Math.sign(end) * STEP;
    for (let i = 1; i <= Math.ceil(Math.abs(end) / STEP) + 1; i++) {
      const was = (i - 1) * by,
        now = i * by,
        half = was + by / 2,
        { spot } = standsOn(shoe, half, toesOver(shoe, half));
      const slip = spotAt(shoe, spot, now, toesOver(shoe, now)).z - spotAt(shoe, spot, was, toesOver(shoe, was)).z;
      way.push({ y: height(now), z: way[i - 1].z - slip });
    }
    return way;
  };
  const up = go(Math.max(0, to)),
    down = go(Math.min(0, from));
  return (deg: number) => {
    const way = deg < 0 ? down : up,
      at = Math.min(Math.abs(deg) / STEP, way.length - 1),
      i = Math.min(Math.floor(at), way.length - 2),
      f = at - i;
    return { y: way[i].y + (way[i + 1].y - way[i].y) * f, z: way[i].z + (way[i + 1].z - way[i].z) * f };
  };
}
