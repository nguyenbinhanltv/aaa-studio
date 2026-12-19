// Studio v2 G8: the fight's keyboard and mouse, out of src/main.ts with the handlers unchanged. Nothing listens until
// attach(): the Phòng tập (fight/practice.ts) attaches as it takes the controls and detaches as it gives them back, and
// the bare test page ?qa attaches once at start. So outside captured control the page has no listener of the fight's
// keys or mouse at all, where G5 had listeners that returned early (the check on src/studio/arenas/mode.ts is gone).
// Free-look (src/freelook.ts) is made on attach and disposed on detach for the same reason.
import { freeLook, type FreeLook } from "../../../../freelook";
import type { cameraRig } from "../../../../core/camera-rig";
import { $, notice } from "../../../../core/dom";
import type { Action, FightState, Key } from "../../../../fightstate";
import type { team } from "../../../../team";
import { unlock } from "../../../../sound";
import { In } from "./flags";
import * as T from "three";

const clamp = T.MathUtils.clamp;

export interface InputCtx {
  canvas: HTMLCanvasElement;
  S: FightState;
  rig: ReturnType<typeof cameraRig>;
  /** The cutscene director's live output: a locked shot ignores the mouse. */
  cut: { readonly locked: boolean };
  boss: { readonly won: boolean; skip(): void };
  party: ReturnType<typeof team>;
  /** The frame's move input (Qingxiao's Space reads it). */
  move: T.Vector3;
  busy(): boolean;
  warning(): boolean;
  press(a: Action): void;
  toggleTest(): void;
  reset(): void;
  swap(index: number): void;
  jump(): void;
}

export interface FightInput {
  attach(): void;
  detach(): void;
  /** Once a frame: free-look lets the pointer go while a sequence holds the controls. */
  frame(): void;
}

export function fightInput(c: InputCtx): FightInput {
  const { canvas, S, rig, cut, boss, party, move, busy, warning, press, toggleTest, reset, swap, jump } = c;
  const squad = party.s;
  let look: FreeLook | null = null;
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Tab") e.preventDefault();
    unlock();
    In.keys.add(e.code);
    if (e.repeat) return;
    if (busy()) {
      if (e.code === "Space" || e.code === "Escape") {
        e.preventDefault();
        boss.skip();
      }
      return;
    }
    if (e.code === "Tab") S.locked = !S.locked;
    if (e.code === "KeyV") {
      In.walking = !In.walking;
      notice(In.walking ? "Walk" : "Run");
    }
    if (e.key === "Shift") press("Shift");
    if (["KeyE", "KeyQ", "KeyF", "KeyR"].includes(e.code))
      press(e.code.slice(-1) as Key);
    // Practice attacks and reset. The cutscenes are Studio items (G3).
    if (e.code === "KeyT") toggleTest();
    if (e.code === "KeyX") reset();
    if(e.code==='Digit1')swap(0)
    if (e.code === "Digit2" && !e.shiftKey) swap(1);
    if(e.code==='Space'&&squad.active===1&&!busy()&&!boss.won){e.preventDefault();party.input('Space',false,move,false,S.locked)}
    if(e.code==="Space"&&squad.active===0){e.preventDefault();jump()}
    if (e.code === "KeyC") $("theme").click();
    if (e.code === "KeyM") $("mute").click();
  };
  const onKeyUp = (e: KeyboardEvent) => In.keys.delete(e.code);
  const onBlur = () => {
    In.keys.clear();
    In.dragging = In.held = false;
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
    if (e.button === 2) press("Shift");
    if (e.button === 0) {
      In.held = true;
      In.hold = 0;
      In.delayed = (squad.active===1?party.ready():S.charge===100) && !warning();
      if (!In.delayed) press("attack");
    }
  };
  const onUp = (e: PointerEvent) => {
    In.dragging = false;
    if (e.button === 0) {
      if (In.held && In.delayed && In.hold < 0.32) press("attack");
      In.held = false;
    }
  };
  const onMove = (e: PointerEvent) => {
    if (look!.active) return; // free-look
    if ((!In.dragging && !e.altKey) || S.locked || cut.locked) return;
    rig.yaw -= e.movementX * 0.005;
    rig.pitch = clamp(rig.pitch + e.movementY * 0.004, -0.04, 0.96);
  };
  function attach() {
    if (look) return;
    In.keys.clear();
    In.dragging = In.held = false;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    canvas.oncontextmenu = onMenu;
    // free-look: Alt locks the pointer; the mouse then turns the camera.
    look = freeLook({
      canvas,
      blocked: () => busy() || boss.won,
      look(dx, dy) {
        if (S.locked || cut.locked) return;
        rig.yaw -= dx * 0.005;
        rig.pitch = clamp(rig.pitch + dy * 0.004, -0.04, 0.96);
      },
      notice,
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
    In.dragging = In.held = false;
  }
  return (current = {
    attach,
    detach,
    frame() {
      look?.frame();
    },
  });
}

let current: FightInput | null = null;
/** The Phòng tập takes the controls: the fight's keys and mouse start listening. */
export const attach = () => current?.attach();
/** The Phòng tập gives the controls back: every listener of the fight's keys and mouse is removed. */
export const detach = () => current?.detach();
