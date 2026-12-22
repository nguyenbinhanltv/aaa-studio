// Studio v2 G7: the fight's key and motion variables, out of src/main.ts start() unchanged. They are fields of two
// objects, so every module reads the live value and none keeps a copy: `In`, what the player (or a preview standing in
// for the player) is asking, and `Mv`, how the fighter and the frame are moving. A page has one fight, so one of each.

import type { FighterAction, FighterData } from "../../../../../packages/project-api/practice";

export const In = {
  /** Codes of the keys held down, and "MouseLeft" and "MouseRight" while that button is down on the canvas. */
  keys: new Set<string>(),
  /** A pointer button is down on the canvas: the mouse turns the camera. */
  dragging: false,
  /** Seconds left in which the buffered press may still start (BUFFER, projects/studio-demo/runtime/combat/fightstate.ts). */
  bufferLeft: 0,
};

/** The keys the fight keeps for itself, whoever fights: walking, the lock-on, the opponent, the reset, the mute, the way
 *  out and free-look. A fighter's action map (FighterData.actions) may not name them (tests/fighter-contract.mjs). */
export const FIGHT_KEYS: readonly string[] = ["KeyW", "KeyA", "KeyS", "KeyD", "Tab", "KeyT", "KeyX", "KeyM", "Escape", "AltLeft", "AltRight"];

/** The action a key or button asks for in a fighter's map: `at` is its code, "Shift" for either Shift key. */
export function actionAt(actions: FighterData["actions"], at: string) {
  for (const name in actions) if (actions[name].keys.includes(at)) return name;
}
/** Is a key or button of the action down now? The frame asks this for FighterInput.held. */
export function isHeld(action: FighterAction | undefined) {
  if (action) for (const k of action.keys) if (In.keys.has(k) || (k === "Shift" && (In.keys.has("ShiftLeft") || In.keys.has("ShiftRight")))) return true;
  return false;
}

export const Mv = {
  /** Seconds the camera still frames the pair as under lock-on. Nothing sets it today; view() only counts it down. */
  follow: 0,
  /** How fast the fighter on stage goes (PracticeFighter.speed), for the camera's arm. */
  speed: 0,
  /** The fighter's own time step in the last tick. */
  heroDt: 0,
  /** The playback rate (the Studio's speed). */
  slowmo: 1,
  /** The last tick ended inside an impact flash: a flash counts toward the limit once, as it starts. */
  flashFrame: false,
};
