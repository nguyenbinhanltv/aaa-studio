// The character on the stage in somebody's hands: a set of moves (packages/animation/moveset.ts) that is played there and then, with a
// post to cut at. The keys, the mouse and the buttons are not known here: whoever has them says what is pressed.
import { carry, type Frame } from "../../../../packages/animation/body";
import { partsOf } from "../../../../packages/animation/chain";
import { FPS } from "../../../../packages/animation/clip";
import type { Press } from "../../../../packages/animation/moveset";
import { Player, swingsOf, type Goes, type Run } from "../../../../packages/animation/playset";
import { bladeOf, inHand, type Blade, type InHand } from "../../../../packages/animation/weapon";
import type { Clip } from "../../../../packages/project-api/scene";
import { hands } from "../../arenas/hands";
import type { vrmStand } from "../../vrm-stand";
import { movesOf, SETS } from "../given";
import { LAST } from "../last";
import { postOn } from "./post";

export interface Driven {
  readonly player: Player;
  /** So many swings went through the post. */
  readonly hits: number;
  press(p: Press): void;
  release(p: "guard"): void;
  /** Where the keys point (wayOf, playset.ts). It may be said in every picture. */
  go(goes: Goes): void;
  /** Called when the count has changed; returns the call that stops it. */
  on(fn: () => void): () => void;
  /** Puts the stand back as it was, once; what was played. */
  stop(): Run;
}

/** A moment is looked at in parts no longer than this, so that a slow page counts the same hits as a fast one. */
const PICTURE = 1 / FPS;
/** The clip of what is played keeps so many seconds. What is laid on a clip is over before that. */
const KEEPS = 60;

/** Where the point of the blade is when the first cut from the stance lands. */
function reachOf(player: Player, held: InHand) {
  const { set, body } = player,
    tries = new Player(set, body, (id) => player.motion(id));
  tries.press("attack");
  const [cut] = tries.step(PICTURE).began;
  tries.stepTo(cut.at + player.motion(cut.motion).hits![0] / FPS);
  return bladeOf(held, [carry(body, tries.frame())])[0].tip;
}
/** The swing that is on at that second, by a name that no other one has; none outside of a cut. */
function swingOf(player: Player, t: number): string | undefined {
  const { body, laid } = player,
    { motion, move, at, frame } = laid[laid.length - 1],
    now = frame + (t - at) * FPS,
    i = move === null ? -1 : swingsOf(body, player.motion(motion)).findIndex(([from, to]) => now >= from && now <= to);
  return i < 0 ? undefined : `${laid.length}.${i}`;
}

/** What a player has played so far as one clip, whose end nobody knows (Clip.open): the motions it laid, one after another. The clip is
 *  another one whenever something new is laid, and before a loop has come to the end of its last round. `blade`: the one that is seen. */
function growing(player: Player, t: () => number, blade: () => Clip["blade"]): () => Clip {
  const { set, laid } = player,
    open = [...new Set([...movesOf(set), ...[set.walk, set.run].flatMap(({ legs, arms }) => [legs, arms])])];
  let clip: Clip | null = null,
    knew = 0,
    until = 0;
  return () => {
    const now = t() * FPS;
    if (clip && laid.length === knew && now < until) return clip;
    const { motion, at, frame } = laid[laid.length - 1],
      { loop, frames } = player.motion(motion),
      long = frames.length - 1,
      began = Math.round(at * FPS) - frame,
      // Of a loop the round it is in and the next one.
      round = loop ? Math.floor(Math.max(0, now - began) / long) + 1 : 0,
      ends = began + long * (loop ? round + 1 : 1);
    [knew, until] = [laid.length, loop ? began + long * round : Infinity];
    clip = {
      name: LAST, dur: ends / FPS, fps: FPS, open, blade: blade(),
      parts: partsOf(laid, 0, ends, (id) => player.motion(id))
        .filter(({ to }) => to > now - KEEPS * FPS)
        .map((p) => ({ clip: p.motion, from: p.from / FPS, to: p.to / FPS, at: p.at / FPS })),
    };
    return clip;
  };
}

/** Takes the character of `stand` in hand with that set. It is made ready in steps, between which pictures are drawn; ended before the
 *  last one it leaves nothing behind. */
export function* driving(stand: ReturnType<typeof vrmStand>, set: string): Generator<undefined, Driven> {
  const of = SETS.find(({ id }) => id === set)?.moveset;
  if (!of) throw Error("no set of moves " + set);
  const player = yield* stand.handing(of),
    { body } = player,
    held = inHand(body, player.motion(of.stance).sword ?? "right"),
    reach = reachOf(player, held),
    // Nobody knows where the blade of a weapon of the character's own runs (../onbody.ts).
    clip = growing(player, () => t, () => (stand.sword() === "own" ? undefined : { node: "sword", hand: held.hand })),
    changed = new Set<() => void>(),
    bladeIn = (frame: Frame): Blade => bladeOf(held, [carry(body, frame)])[0];
  yield;
  let t = 0,
    hits = 0,
    frame = player.frame(),
    /** The swing that went through the post last: it does so once. */
    through: string | undefined;
  const { ground, give } = stand.drive(
      {
        step(seconds) {
          for (let left = seconds; left > 0; left -= PICTURE) {
            const part = Math.min(left, PICTURE),
              was = frame;
            player.stepTo((t += part));
            frame = player.frame();
            const swing = swingOf(player, t);
            if (swing && swing !== through) {
              const [from, to] = [bladeIn(was), bladeIn(frame)];
              if (post.cut(from, to)) {
                through = swing;
                hits++;
                post.hit(from, to);
                for (const fn of changed) fn();
              }
            }
            post.goes(part, frame.at.get("hips")!);
          }
          return frame;
        },
        clip,
        t: () => t,
        ended() {
          void hands.leave();
          stop();
        },
      },
      held,
    ),
    post = postOn(ground, body.k, reach);
  function stop() {
    give();
    post.drop();
    return player.run;
  }
  return {
    player,
    get hits() {
      return hits;
    },
    press: (p) => player.press(p),
    release: (p) => player.release(p),
    go: (goes) => player.go(goes),
    on(fn) {
      changed.add(fn);
      return () => void changed.delete(fn);
    },
    stop,
  };
}
