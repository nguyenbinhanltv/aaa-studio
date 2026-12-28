// A set of moves as plain data: which motion each move plays, which move may follow it, and between which times. It is JSON, so a
// project can keep one of its own. When a blow lands is said by the motion, and when the blade cuts is measured on the body
// (playset.ts), so no time stands here that stands somewhere else.
import { timesOf, type Motion } from "./clip";
import { isJson, type Json } from "./glb";
import { SIDES, type Side } from "./human";
import { FPS, type Text } from "./text";

/** What somebody asks of a character. `guard` lasts as long as its key is held. `hurt` and `win` come from the fight and not from a
 *  key, and break into whatever plays. */
export const PRESSES = ["attack", "heavy", "skill", "dodge", "guard", "hurt", "win"] as const;
export type Press = (typeof PRESSES)[number];

export interface Move {
  /** The motion it plays, by its id. One that is a loop lasts as long as its key is held. */
  motion: string;
  /** Seconds into it: from when it takes the next press, and from when it may be left. Without them only its end counts. What is left
   *  of a motion after that brings the character back to the stance, if nobody presses anything. */
  takes?: number;
  leaves?: number;
  /** The move that a press leads to out of this one, up to `closes`. Any other press, or a later one, does what it does out of the
   *  stance. */
  next?: Partial<Record<Press, string>>;
  closes?: number;
  /** Seconds over which it takes the place of what was there before. */
  fade?: number;
  /** What the direction does that a key gives as it begins: it turns the body, or only the way that the motion goes. */
  aims?: "body" | "way";
  /** It stays in its last frame. */
  stays?: true;
}
/** A way of going by one motion, with the arms and the trunk of another. `free`: the arm that swings as the legs' motion has it. */
export interface Carries {
  legs: string;
  arms: string;
  free?: Side;
}
export interface Moveset {
  id: string;
  name: { en: string; vi: string };
  stance: string;
  walk: Carries;
  run: Carries;
  /** By names that only the set itself uses. */
  moves: Record<string, Move>;
  /** What each press does out of the stance. One that is not here does nothing. */
  begins: Partial<Record<Press, string>>;
}

/** `form`: something is missing in the data or is something else. `motion`, `move`: it names one that is not there. `loop`: a motion
 *  goes on that has to end, or ends where it has to go on. `legs`: they do not go ahead. `times`: they lie in no order, after the end,
 *  or before the last blow. */
export interface RefusedSet {
  refused: "form" | "motion" | "move" | "loop" | "legs" | "times";
  /** Where in the data. */
  at: string;
}
class No extends Error {
  constructor(
    readonly refused: RefusedSet["refused"],
    readonly at: string,
  ) {
    super(`${refused}: ${at}`);
  }
}
/** What has to be known of a motion before it is solved. */
type Known = Pick<Motion, "loop" | "hits" | "speed"> & { frames: number };
export function knownOf(text: Text): Known {
  const { loop, hits, frames } = timesOf(text),
    gait = "gait" in text ? text.gait : null;
  // Whoever goes to the side does not go ahead.
  return { loop, hits, frames, speed: !gait || gait.aside ? 0 : gait.back ? -gait.speed : gait.speed };
}

/** More of them is no set that a person plays. */
const MOST = 60;
const need = (is: boolean, refused: RefusedSet["refused"], at: string) => {
  if (!is) throw new No(refused, at);
};
function words(x: unknown, at: string, most = 80): string {
  need(typeof x === "string" && !!x.trim() && x.length <= most, "form", at);
  return x as string;
}
function part(x: unknown, at: string): Json {
  need(isJson(x), "form", at);
  return x as Json;
}
const own = (of: Json, name: string) => (Object.hasOwn(of, name) ? of[name] : undefined);

/** Reads a set that may come from anywhere. What it does not know is left out. */
export function movesetOf(data: unknown, motion: (id: string) => Known | undefined): Moveset | RefusedSet {
  try {
    return read(part(data, "set"), motion);
  } catch (e) {
    if (e instanceof No) return { refused: e.refused, at: e.at };
    throw e;
  }
}
function read(data: Json, motion: (id: string) => Known | undefined): Moveset {
  const known = (id: unknown, at: string, loop?: boolean): { id: string; is: Known } => {
      const name = words(id, at),
        is = motion(name);
      if (!is) throw new No("motion", at);
      need(loop === undefined || is.loop === loop, "loop", at);
      return { id: name, is };
    },
    carries = (x: unknown, at: string): Carries => {
      const { legs, arms, free } = part(x, at),
        goes = known(legs, `${at}.legs`, true);
      need(goes.is.speed > 0, "legs", `${at}.legs`);
      need(free === undefined || SIDES.includes(free as Side), "form", `${at}.free`);
      return { legs: goes.id, arms: known(arms, `${at}.arms`).id, ...(free !== undefined && { free: free as Side }) };
    },
    all = part(data.moves, "moves"),
    names = Object.keys(all);
  need(names.length > 0 && names.length <= MOST, "form", "moves");
  /** Which move each press leads to. */
  const leads = (x: unknown, at: string): Partial<Record<Press, string>> => {
    const by = part(x, at),
      odd = Object.keys(by).find((name) => !PRESSES.includes(name as Press));
    need(odd === undefined, "form", `${at}.${odd}`);
    return Object.fromEntries(
      PRESSES.filter((press) => own(by, press) !== undefined).map((press) => {
        const to = words(by[press], `${at}.${press}`);
        need(names.includes(to), "move", `${at}.${press}`);
        return [press, to];
      }),
    );
  };
  const move = (name: string): Move => {
    const at = `moves.${name}`,
      { motion: plays, takes, leaves, closes, next, fade, aims, stays } = part(all[name], at),
      { id, is } = known(plays, `${at}.motion`),
      long = is.frames / FPS,
      time = (x: unknown, what: string, most: number) => {
        need(x === undefined || (typeof x === "number" && Number.isFinite(x)), "form", `${at}.${what}`);
        need(x === undefined || ((x as number) >= 0 && (x as number) <= most + 1e-6), "times", `${at}.${what}`);
        return x as number | undefined;
      },
      [from, until, last] = [time(takes, "takes", long), time(leaves, "leaves", long), time(closes, "closes", long)];
    need((from ?? 0) <= (until ?? long), "times", `${at}.takes`);
    need((until ?? long) <= (last ?? long), "times", `${at}.closes`);
    // Whoever could leave before the blow would press and not strike. It is counted in whole frames, as it is played.
    need(is.loop || until === undefined || Math.round(until * FPS) >= Math.max(0, ...(is.hits ?? [])), "times", `${at}.leaves`);
    need(aims === undefined || aims === "body" || aims === "way", "form", `${at}.aims`);
    need(stays === undefined || stays === true, "form", `${at}.stays`);
    need(!(stays && is.loop), "loop", `${at}.stays`);
    return {
      motion: id,
      ...(from !== undefined && { takes: from }), ...(until !== undefined && { leaves: until }), ...(last !== undefined && { closes: last }),
      ...(next !== undefined && { next: leads(next, `${at}.next`) }),
      ...(fade !== undefined && { fade: time(fade, "fade", 1)! }),
      ...(aims !== undefined && { aims: aims as Move["aims"] }), ...(stays === true && { stays }),
    };
  };
  const { en, vi } = part(data.name, "name"),
    moves = Object.fromEntries(names.map((name) => [words(name, "moves", 40), move(name)])),
    begins = leads(data.begins, "begins");
  // A loop never ends by itself, so only a key that is held may begin one.
  for (const [at, by] of [["begins", begins], ...names.map((name) => [`moves.${name}.next`, moves[name].next ?? {}])] as [string, Partial<Record<Press, string>>][])
    for (const press of PRESSES) {
      const to = by[press];
      if (to !== undefined) need(motion(moves[to].motion)!.loop === (press === "guard"), "loop", `${at}.${press}`);
    }
  return {
    id: words(data.id, "id"), name: { en: words(en, "name.en"), vi: words(vi, "name.vi") },
    stance: known(data.stance, "stance", true).id, walk: carries(data.walk, "walk"), run: carries(data.run, "run"), moves, begins,
  };
}
