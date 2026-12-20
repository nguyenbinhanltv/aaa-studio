// Studio camera: framed shots of whoever is on the turntable (Toàn thân /
// Chân dung / Phía sau), drag to turn, wheel to zoom, optional auto-rotate.
// Studio v3 N1: the shots and the turning rate are the shared stage's (src/studio/stagekit/shots.ts).
// It writes the game's own camera rig (eye, look, fov) once a frame, after the
// game has worked out its view, so cutscenes and the rest of the engine stay
// as they are.
import * as T from "three";
import { SPIN, shotOf, type Shot } from "./stagekit/shots";

export type { Shot } from "./stagekit/shots";

/** What the camera frames: a ground position, its extents and a facing. */
export interface Subject {
  /** Ground point under the subject. */
  at: T.Vector3;
  /** Where its head is (world y), for the portrait. */
  head(): number;
  /** Its lowest and highest point (world y) and its width (m), for the full shot. */
  box(): { low: number; high: number; wide: number };
  /** How far back the portrait stands (m). */
  near(): number;
  /** The way it faces (radians about y, 0 = +z). */
  facing(): number;
  /** Additional elevation of the full shot for wide ground effects. */
  elevation?(): number;
  closeUp?(): { point: T.Vector3; angle: number; fullDistance?: boolean; tilt?: number; distance32?: number } | undefined;
  /** "Xoay" on a prop: its turntable turns by `dt` instead of the camera circling; false when there is none. */
  turn?(dt: number): boolean;
}

/** The part of the window no panel covers (px). */
export interface Safe {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const { sin, cos, exp, min, max } = Math;
/** Metres of height a 30° lens shows per metre of distance. */
const LENS = 0.536;
const ease = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * exp(-rate * dt);

export function studioCamera(canvas: HTMLCanvasElement, subject: Subject, safe: () => Safe) {
  let shot: Shot = "full",
    // Orbit around the subject, relative to the way it faces.
    yaw = 0.35,
    pitch = 0.06,
    zoom = 1,
    spin = false,
    // Eased values the frame is drawn with.
    cy = yaw,
    cp = pitch,
    cd = 3.6,
    ch = 0.95,
    // How far the safe area's middle is from the window's (fractions of its height).
    cx = 0,
    cv = 0,
    ready = false,
    dragging: { x: number; y: number; id: number } | null = null;
  const look = new T.Vector3(),
    slide = new T.Vector3(),
    seen = { eye: new T.Vector3(), target: new T.Vector3() };

  /** Distance and look height of the current shot, before zoom: the subject fills the safe area. */
  function framing() {
    const s = safe(),
      H = innerHeight,
      tall = max(0.3, (s.bottom - s.top) / H),
      wide = max(0.3, (s.right - s.left) / H),
      x = ((s.left + s.right) / 2 - innerWidth / 2) / H,
      y = ((s.top + s.bottom) / 2 - H / 2) / H,
      head = subject.head();
    if (shot === "portrait") return { d: subject.near(), h: head - 0.02, x, y };
    const b = subject.box(),
      // A fighter who hovers stays in the frame.
      high = max(b.high, head + 0.14);
    return {
      fit: max(1 / tall, 1.45 / wide),
      d: max(((high - b.low) * 1.14) / tall, (b.wide * 1.05) / wide) / LENS,
      h: (high + b.low) / 2,
      x,
      y,
    };
  }

  function setShot(next: Shot) {
    shot = next;
    zoom = 1;
    ({ yaw, pitch } = shotOf(next));
  }

  // The studio owns the mouse on the canvas: stop the game's own handlers
  // (attack on click, orbit on drag, zoom on wheel) from seeing it.
  const own = (e: Event) => e.target === canvas;
  const down = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (e.button !== 0 && e.button !== 2) return;
    dragging = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (!dragging || dragging.id !== e.pointerId) return;
    yaw -= (e.clientX - dragging.x) * 0.008;
    pitch = min(1.25, max(-0.35, pitch + (e.clientY - dragging.y) * 0.005));
    dragging.x = e.clientX;
    dragging.y = e.clientY;
  };
  const up = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (dragging?.id === e.pointerId) dragging = null;
  };
  const wheel = (e: WheelEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    e.preventDefault();
    zoom = min(4, max(0.3, zoom * exp(e.deltaY * 0.0012)));
  };
  const menu = (e: Event) => own(e) && e.preventDefault();
  // Studio v2 G5: the Phòng tập hands the canvas to the fight (detach) and takes it back (attach).
  let attached = false;
  function attach() {
    if (attached) return;
    attached = true;
    addEventListener("pointerdown", down, true);
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", up, true);
    addEventListener("pointercancel", up, true);
    addEventListener("wheel", wheel, { capture: true, passive: false });
    addEventListener("contextmenu", menu, true);
  }
  function detach() {
    if (!attached) return;
    attached = false;
    dragging = null;
    removeEventListener("pointerdown", down, true);
    removeEventListener("pointermove", move, true);
    removeEventListener("pointerup", up, true);
    removeEventListener("pointercancel", up, true);
    removeEventListener("wheel", wheel, true);
    removeEventListener("contextmenu", menu, true);
  }
  attach();

  return {
    get shot() {
      return shot;
    },
    get spin() {
      return spin;
    },
    set spin(on: boolean) {
      spin = on;
    },
    setShot,
    /** The last frame's camera, for tests. */
    seen,
    /** Cut to the next view instead of easing to it. */
    cut() {
      ready = false;
    },
    /** For notes: the view as numbers. */
    state() {
      return { shot, yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3), zoom: +zoom.toFixed(3) };
    },
    restore(s: { shot: Shot; yaw: number; pitch: number; zoom: number }) {
      shot = s.shot;
      yaw = s.yaw;
      pitch = s.pitch;
      zoom = s.zoom;
    },
    /** Called by the game once a frame with its camera rig. */
    frame(dt: number, eye: T.Vector3, target: T.Vector3, view: { fov: number }): boolean {
      if (spin && !dragging && !subject.turn?.(dt)) yaw += dt * SPIN.rate;
      const f = framing(),
        cutting = !ready,
        rate = ready ? 9 : 1e3;
      ready = true;
      cy = ease(cy, yaw, rate, dt);
      cp = ease(cp, min(1.25, pitch + (shot === "full" ? subject.elevation?.() ?? 0 : 0)), rate, dt);
      cd = ease(cd, f.d * zoom, rate, dt);
      ch = ease(ch, f.h, rate, dt);
      cx = ease(cx, f.x, rate, dt);
      cv = ease(cv, f.y, rate, dt);
      // Use the authored cut only on the full shot. The eased orbit continues behind it.
      const cut = shot === "full" ? subject.closeUp?.() : undefined;
      const a = subject.facing() + cy + (cut?.angle ?? 0);
      // Preserve the 32° camera track inside the free part of the 30° Studio viewport.
      const distance = cut?.distance32 !== undefined
        ? cut.distance32 * (2 * Math.tan(16 * Math.PI / 180) / LENS) * (f.fit ?? 1) * zoom
        : cut && !cut.fullDistance ? 1.94 * zoom : cd;
      const tilt = cut ? Math.min(1.32, pitch + (cut.tilt ?? 0)) : cp;
      if (cut) look.copy(cut.point);
      else look.set(subject.at.x, ch, subject.at.z);
      target.copy(look);
      eye.set(
        look.x + sin(a) * cos(tilt) * distance,
        look.y + sin(tilt) * distance,
        look.z + cos(a) * cos(tilt) * distance,
      );
      // Slide the whole rig, so the subject lands in the middle of the safe area.
      const m = distance * LENS;
      slide.set(-cos(a) * cx * m - sin(a) * sin(tilt) * cv * m, cos(tilt) * cv * m, sin(a) * cx * m - cos(a) * sin(tilt) * cv * m);
      eye.add(slide);
      target.add(slide);
      seen.eye.copy(eye);
      seen.target.copy(target);
      view.fov = 30;
      // Studio v2 L7: a cut, for the fight to take the lens at once too (fight/studio-ctl.ts).
      return cutting;
    },
    attach,
    detach,
    dispose: detach,
  };
}
