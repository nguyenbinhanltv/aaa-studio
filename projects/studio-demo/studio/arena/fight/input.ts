// Studio v2 G8: the fight's keyboard and mouse, out of src/main.ts with the handlers unchanged. Nothing listens until
// attach(): the Phòng tập (fight/practice.ts) attaches as it takes the controls and detaches as it gives them back, and
// the bare test page ?qa attaches once at start. So outside captured control the page has no listener of the fight's
// keys or mouse at all, where G5 had listeners that returned early (the check on apps/studio/arenas/mode.ts is gone).
// Free-look (packages/renderer/freelook.ts) is made on attach and disposed on detach for the same reason.
// Studio upgrade U4.6: the fight knows only its own keys (FIGHT_KEYS); every other key and button is looked up in the
// action map of the fighter on stage (FighterData.actions) and pressed by the action's name.
import { freeLook, type FreeLook } from "../../../../../packages/renderer/freelook";
import { say } from "../../../../../packages/project-api/words";
import type { cameraRig } from "../camera-rig";
import { $, notice } from "../../../runtime/hud/dom";
import type { FightState } from "../../../runtime/combat/fightstate";
import type { PracticeFighter } from "../../../../../packages/project-api/practice";
import { unlock } from "../../../runtime/audio/sound";
import { actionAt, FIGHT_KEYS, In } from "./flags";
import * as T from "three";

const clamp = T.MathUtils.clamp;
/** The mouse buttons an action map may name; the middle one is the lock-on's. */
const BUTTONS: Readonly<Record<number, string>> = { 0: "MouseLeft", 2: "MouseRight" };

export interface InputCtx {
  canvas: HTMLCanvasElement;
  S: FightState;
  rig: ReturnType<typeof cameraRig>;
  /** The fighter on stage, whose action map says what a key does. */
  fighter(): PracticeFighter<FightState>;
  /** An action of that fighter, by name (fight/runtime.ts press()). */
  press(action: string): void;
  /** T on the bare test page; null in the Studio, where T is its own command (practice.swap, the opponent picked). */
  toggleTest: (() => void) | null;
  reset(): void;
}

export interface FightInput {
  attach(): void;
  detach(): void;
  /** Once a frame: free-look's own frame. */
  frame(): void;
}

export function fightInput(c: InputCtx): FightInput {
  const { canvas, S, rig, fighter, press, toggleTest, reset } = c;
  let look: FreeLook | null = null;
  function ask(at: string) {
    const action = actionAt(fighter().data.actions, at);
    if (action) press(action);
  }
  /** What the fight's own keys do as they go down; the others of FIGHT_KEYS are read elsewhere (walking each frame, Esc
   *  by the Studio, Alt by free-look). */
  const own: Readonly<Record<string, () => void>> = {
    Tab: () => void (S.locked = !S.locked),
    KeyT: () => toggleTest?.(),
    KeyX: reset,
    KeyM: () => $("mute").click(),
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Tab") e.preventDefault();
    unlock();
    In.keys.add(e.code);
    if (e.repeat) return;
    // Space never scrolls the page under the fight, whoever fights.
    if (e.code === "Space") e.preventDefault();
    if (FIGHT_KEYS.includes(e.code)) own[e.code]?.();
    else ask(e.key === "Shift" ? "Shift" : e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => In.keys.delete(e.code);
  const onBlur = () => {
    In.keys.clear();
    In.dragging = false;
  };
  const onMenu = (e: MouseEvent) => e.preventDefault();
  const onDown = (e: PointerEvent) => {
    if (look!.claim(e)) return; // free-look
    if (e.button === 1) {
      e.preventDefault();
      S.locked = !S.locked;
      return;
    }
    In.dragging = true;
    if (!look!.active) canvas.setPointerCapture(e.pointerId); // free-look
    const at = BUTTONS[e.button];
    if (!at) return;
    In.keys.add(at);
    ask(at);
  };
  // The browser says "up" once, when the last button is: whichever it was, none is down.
  const onUp = () => {
    In.dragging = false;
    for (const b in BUTTONS) In.keys.delete(BUTTONS[b]);
  };
  const onMove = (e: PointerEvent) => {
    if (look!.active) return; // free-look
    if ((!In.dragging && !e.altKey) || S.locked) return;
    rig.yaw -= e.movementX * 0.005;
    rig.pitch = clamp(rig.pitch + e.movementY * 0.004, -0.04, 0.96);
  };
  function attach() {
    if (look) return;
    In.keys.clear();
    In.dragging = false;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    canvas.oncontextmenu = onMenu;
    // free-look: Alt locks the pointer; the mouse then turns the camera.
    look = freeLook({
      canvas,
      blocked: () => false,
      look(dx, dy) {
        if (S.locked) return;
        rig.yaw -= dx * 0.005;
        rig.pitch = clamp(rig.pitch + dy * 0.004, -0.04, 0.96);
      },
      notice: () => notice(look!.active ? say("Free look · Alt to release", "Nhìn tự do · bấm Alt để thả chuột") : say("Cursor released", "Đã thả chuột")),
    });
    canvas.onpointerdown = onDown;
    canvas.onpointerup = onUp;
    canvas.onpointermove = onMove;
  }
  function detach() {
    if (!look) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    canvas.oncontextmenu = canvas.onpointerdown = canvas.onpointerup = canvas.onpointermove = null;
    look.dispose();
    look = null;
    In.keys.clear();
    In.dragging = false;
  }
  return ({
    attach,
    detach,
    frame() {
      look?.frame();
    },
  });
}
