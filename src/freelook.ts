// Free-look: Alt captures the mouse (Pointer Lock) and the camera turns with
// it, no button needed. Alt again, or Esc, gives the cursor back.
//
// The mode is a wish the player makes; the lock is what the browser grants.
// While the game needs the cursor (pause card, boss cutscene, victory card) the
// lock is let go but the wish is kept, and the next left click on the canvas
// takes it back (the browser only grants a lock inside a user gesture, so it
// cannot come back by itself). Alt or Esc while locked end the wish.
//
// Combat keeps working while locked: the canvas still gets every button press,
// and the host turns the camera through `look`, so lock-on, cutscene holds and
// the pause card keep their say over it.

/** One event's motion is cut to this many pixels: the browser sometimes sends a
 * single huge jump when the lock starts or the window regains focus. */
const SPIKE = 150;

export interface FreeLookHost {
  canvas: HTMLCanvasElement;
  /** True while the cursor must be free: a menu, a boss cutscene, the victory card. */
  blocked(): boolean;
  /** Turn the camera by this mouse motion, in pixels (already cut to ±150). */
  look(dx: number, dy: number): void;
  /** A short line for the player when the mode changes. */
  notice?(text: string): void;
}

export interface FreeLook {
  /** The browser holds the mouse for the canvas right now. */
  readonly active: boolean;
  /** The player asked for free-look (it may be paused by a menu or cutscene). */
  readonly wanted: boolean;
  /** Call once a frame: lets the lock go while `blocked()`. */
  frame(): void;
  /** Call first in the canvas's pointerdown. True when this click took the
   * lock back, so it should not also count as an attack. */
  claim(e: PointerEvent): boolean;
  dispose(): void;
}

// Some keyboards, remote desktops and synthetic input send only `key`.
const isAlt = (e: KeyboardEvent) =>
  e.code === "AltLeft" || e.code === "AltRight" || e.key === "Alt";
const cut = (v: number) => (v > SPIKE ? SPIKE : v < -SPIKE ? -SPIKE : v);

export function freeLook(host: FreeLookHost): FreeLook {
  const { canvas } = host;
  let wanted = false,
    // Set while the game itself lets the lock go, so the release keeps the wish.
    yielding = false;
  const active = () => document.pointerLockElement === canvas;

  function lock() {
    if (active()) return;
    try {
      // Newer browsers return a promise that rejects (for example in the short
      // wait Chrome imposes right after Esc); older ones return nothing.
      const r = canvas.requestPointerLock() as unknown;
      if (r instanceof Promise) r.catch(() => {});
    } catch {
      // Not allowed here (no user gesture, document hidden): the next click retries.
    }
  }

  function release(keepWish: boolean) {
    if (!active()) return;
    yielding = keepWish;
    document.exitPointerLock();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    // Esc while locked only ends free-look. The browser exits the lock itself;
    // where the key still reaches the page it must not also open the pause card.
    if (e.code === "Escape" && active()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      wanted = false;
      release(false);
      return;
    }
    if (!isAlt(e)) return;
    // Alt alone would move focus to the browser's menu bar on Windows.
    e.preventDefault();
    if (e.repeat) return;
    if (active()) {
      wanted = false;
      release(false);
    } else if (!host.blocked()) {
      wanted = true;
      lock();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (isAlt(e)) e.preventDefault();
  };

  const onChange = () => {
    const on = active();
    canvas.style.cursor = on ? "none" : "";
    document.body.classList.toggle("free-look", on);
    if (on) {
      wanted = true;
      host.notice?.("Free look · Alt to release");
    } else if (!yielding) {
      // Esc, Alt, or the browser took it (tab switch): the player is done.
      if (wanted) host.notice?.("Cursor released");
      wanted = false;
    }
    yielding = false;
  };
  const onError = () => {
    yielding = false;
  };

  const onMove = (e: MouseEvent) => {
    if (!active()) return;
    host.look(cut(e.movementX), cut(e.movementY));
  };

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  document.addEventListener("pointerlockchange", onChange);
  document.addEventListener("pointerlockerror", onError);
  document.addEventListener("mousemove", onMove);

  return {
    get active() {
      return active();
    },
    get wanted() {
      return wanted;
    },
    frame() {
      if (host.blocked()) release(true);
    },
    claim(e) {
      if (active() || !wanted || e.button !== 0 || host.blocked()) return false;
      lock();
      return true;
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("pointerlockerror", onError);
      document.removeEventListener("mousemove", onMove);
      release(false);
      canvas.style.cursor = "";
      document.body.classList.remove("free-look");
    },
  };
}
