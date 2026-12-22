// The fixture fighter's module (data.ts says what it is for): a jab, a surge that dashes in and strikes, a guard while
// its key is held. It reads nothing of the fight but the contract.
import { Vector3, type Object3D } from "three";
import type { FighterInput, FighterMove, FighterSound, PracticeFighter } from "../../../../../../packages/project-api/practice";
import type { LentRig } from "../../../../../../packages/project-api/characters";
import type { data as Data } from "./data";

/** The part of the fight's state it uses. */
interface Clock {
  cd: Record<string, number>;
  invincible: number;
}
type Strike = (power: number, shred: number, heavy: boolean, stop: number, at: Vector3) => void;

export function fighter({ hero, target, rig, data }: { hero: Object3D; target: Vector3; rig: LentRig; data: typeof Data }): PracticeFighter<Clock> {
  let doing = "stand",
    asked = "",
    flinch = 0,
    speed = 0,
    damage = 0,
    total = 0;
  const surge = data.actions.surge;
  function land(name: keyof typeof data.moves, strike: Strike) {
    const move: FighterMove = data.moves[name];
    doing = name;
    damage = move.power;
    total += move.power;
    strike(move.power, move.shred, !!move.heavy, move.stop, target);
  }
  return {
    id: data.id,
    name: data.name,
    data,
    reset() {
      doing = "stand";
      asked = "";
      flinch = speed = damage = total = 0;
    },
    hurt() {
      flinch = data.flinch;
    },
    press(action) {
      if (flinch) return "no";
      asked = action;
      return "ok";
    },
    tick(dt: number, { move, held }: FighterInput, S: Clock, strike: Strike, sound: (what: FighterSound | undefined) => void) {
      flinch = Math.max(0, flinch - dt);
      doing = held("guard") ? "guard" : "stand";
      speed = held("guard") ? 0 : move.length() * data.speeds.run;
      hero.position.addScaledVector(move, speed * dt);
      if (asked === "attack") {
        sound(data.moves.jab.sound);
        land("jab", strike);
      } else if (asked === "surge" && !S.cd.surge) {
        S.cd.surge = surge.cooldown;
        S.invincible = surge.invincible;
        sound(surge.sound);
        hero.position.lerp(target, 0.5);
        land("surge", strike);
      }
      asked = "";
    },
    release: rig.give,
    tip: hero,
    base: hero,
    head: hero,
    get speed() {
      return speed;
    },
    get label() {
      return doing;
    },
    get damage() {
      return damage;
    },
    get total() {
      return total;
    },
    now: () => ({ name: doing }),
  };
}
