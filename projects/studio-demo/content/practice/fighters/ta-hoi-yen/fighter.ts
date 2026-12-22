// Tạ Hồi Yến's fighter module (Studio upgrade U4.6: one fighter contract). Her numbers, keys and sounds (health, the
// dummy's distance, the flinch, the dash's cooldown, i-frames and exit, the cuts' power, shred, hit-stop and sound, her
// run speed) are her data file, data.ts beside this; the opponent's hurt volume is the opponent's (tacet.data.ts).
import { say } from "../../../../../../packages/project-api/words";
import { MathUtils, Vector3, type Object3D } from "three";
import { BUFFER, type FightState } from "../../../../runtime/combat/fightstate";
import { yenTakes, yenTravel, type createYenMotion } from "../../../characters/ta-hoi-yen-motion";
import type { FighterInput, FighterMove, FighterSound, PracticeFighter } from "../../../../../../packages/project-api/practice";
import type { LentRig } from "../../../../../../packages/project-api/characters";
import { TACET } from "../../tacet.data";
import type { data as Data } from "./data";

type Motion = ReturnType<typeof createYenMotion>;
const take = (name: string) => yenTakes.find(c => c.name === name)!;
const idle = take("idle"), run = take("run"), dash = take("dash");
type Strike = (power: number, shred: number, heavy: boolean, stop: number, at: Vector3) => void;

// One owner of the action clock. A queued click commits one more stroke.
// Holding through a cut connects to the next, never to a second full combo.
/** Her fighter on the fighter's root `hero` (her lent body is already under it), facing `target`. */
export function fighter({ hero, target, rig, data }: { hero: Object3D; target: Vector3; rig: LentRig; data: typeof Data }): PracticeFighter<FightState> {
  const motion = rig.player as Motion, release = rig.give;
  // Her cuts in combo order, from her move table.
  const attacks: FighterMove[] = Object.values(data.moves);
  const cuts = Object.keys(data.moves).map(take), last = cuts.length - 1;
  const dodge = data.actions.dash, body = TACET.body;
  const { sword, head } = motion;
  const base = sword.getObjectByName("Socket_Weapon_Base")!;
  const tip = sword.getObjectByName("Socket_Weapon_Tip")!;
  const edge = new Vector3(), point = new Vector3(), delta = new Vector3();
  const heading = new Vector3(), pos = hero.position;
  let clip = idle, time = 0, fade = 0, index = -1;
  let queued = false, evade = 0, stun = 0, damage = 0, total = 0;
  let dashYaw = 0, step = 0, runAge = 0;

  function change(next: typeof idle, blend: number) {
    if (blend) motion.capture();
    clip = next;
    index = cuts.indexOf(next);
    time = 0;
    runAge = 0;
    fade = blend;
    queued = false;
    if (index >= 0) damage = 0;
  }
  function reset() {
    change(idle, 0);
    evade = stun = total = damage = step = 0;
    motion.pose("idle", 0);
  }
  function hurt() {
    change(idle, .13);
    evade = step = 0;
    stun = data.flinch;
  }
  function press(action: string) {
    if (stun) return;
    if (action === "dash" && clip !== dash) {
      evade = BUFFER;
      queued = false;
    }
    if (action === "attack" && (index !== last || time >= clip.cancel!)) queued = true;
  }

  function turn(yaw: number, dt: number, rate: number) {
    const d = yaw - hero.rotation.y;
    hero.rotation.y += MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -rate * dt, rate * dt);
  }
  function face(dt: number) {
    turn(Math.atan2(target.x - pos.x, target.z - pos.z), dt, 19);
  }
  function canExit() {
    return clip.loop || (clip === dash ? time >= dodge.exit : time >= clip.cancel!);
  }
  // Intersect the posed blade with the opponent's upright hurt volume.
  // Sample exactly on the marker, even if a long frame straddled it.
  function contact(S: FightState, strike: Strike) {
    damage = 0;
    if (S.life <= 0) return;
    motion.pose(clip.name, clip.hits[0]);
    base.getWorldPosition(point);
    tip.getWorldPosition(edge).sub(point);
    delta.subVectors(target, point);
    const u = (delta.x * edge.x + delta.z * edge.z) / Math.max(1e-8, edge.x ** 2 + edge.z ** 2);
    point.addScaledVector(edge, MathUtils.clamp(u, 0, 1));
    delta.subVectors(point, target);
    if (delta.y < body.low || delta.y > body.high || delta.x ** 2 + delta.z ** 2 > body.radius ** 2) return;
    const before = S.life, hit = attacks[index];
    strike(hit.power, hit.shred, !!hit.heavy, hit.stop, point);
    damage = before - S.life;
    total += damage;
  }

  function tick(dt: number, { move, held }: FighterInput, S: FightState, strike: Strike,
                sound: (what: FighterSound | undefined) => void) {
    if (dt <= 0) return;
    const moving = move.lengthSq() > .001, chain = held("attack");
    stun = Math.max(0, stun - dt);
    if (evade && canExit() && !S.cd.dash) {
      dashYaw = moving ? Math.atan2(move.x, move.z) : hero.rotation.y;
      change(dash, .08);
      sound(dodge.sound);
      evade = 0;
      S.cd.dash = dodge.cooldown;
      S.invincible = dodge.invincible;
    } else if (queued && canExit() && (clip.loop || clip === dash || index === last)) {
      change(cuts[0], clip === run ? .12 : .08);
      total = 0;
    } else if (clip.loop && !stun && moving !== (clip === run)) {
      change(moving ? run : idle, .14);
    }
    evade = Math.max(0, evade - dt);
    const previous = time;
    time += dt;
    if (clip === run) {
      turn(Math.atan2(move.x, move.z), dt, 14);
      const yaw = hero.rotation.y;
      // Ramp travel and cadence together. A reversal turns before accelerating.
      heading.set(Math.sin(yaw), 0, Math.cos(yaw));
      runAge += dt;
      step = MathUtils.smoothstep(runAge, 0, .12) * Math.max(0, heading.dot(move));
      time = previous + dt * step;
      pos.addScaledVector(heading, yenTravel("run", dt * step));
    } else if (clip === dash) {
      turn(dashYaw, dt, 25);
      heading.set(Math.sin(dashYaw), 0, Math.cos(dashYaw));
      pos.addScaledVector(heading, yenTravel("dash", time) - yenTravel("dash", previous));
    } else if (index >= 0) {
      face(dt);
      const swing = clip.swings[0][0];
      if (previous < swing && time >= swing) sound(attacks[index].sound);
      if (previous < clip.hits[0] && time >= clip.hits[0]) {
        contact(S, strike);
        if (S.stop > 0) time = clip.hits[0];
      }
    } else if (S.locked) face(dt);

    if (clip.loop) {
      time %= clip.dur;
    } else if (time >= clip.dur || (moving && canExit() && !queued && (!chain || index === last))) {
      const rest = Math.max(0, time - clip.dur);
      if (index >= 0 && index < last && (queued || chain)) {
        // These cuts share the exact boundary pose, including cloth.
        change(cuts[index + 1], 0);
      } else {
        change(moving ? run : idle, moving ? .14 : .16);
      }
      time = rest;
    }
    const age = clip === run ? runAge : time;
    motion.pose(clip.name, time, fade ? MathUtils.smoothstep(age, 0, fade) : 1);
    if (age >= fade) fade = 0;
  }

  return {
    id: data.id, name: data.name, data,
    reset, hurt, press, tick, release, tip, base, head,
    get speed() { return clip === run ? data.speeds.run * step : 0; },
    get label() { return stun ? say("Hit", "Trúng đòn") : clip.label; },
    get damage() { return index >= 0 ? damage : 0; },
    get total() { return total; },
    now: () => ({ name: clip.name, t: time, dur: clip.dur }),
  };
}
