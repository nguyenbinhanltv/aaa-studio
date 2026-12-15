// Studio camera: framed shots of whoever is on the turntable (Toàn thân /
// Chân dung / Phía sau), drag to turn, wheel to zoom, optional auto-rotate.
// It writes the game's own camera rig (eye, look, fov) once a frame, after the
// game has worked out its view, so cutscenes and the rest of the engine stay
// as they are.
import * as T from "three";

export type Shot = "full" | "portrait" | "back";

/** What the camera frames: a ground position, a height and a facing. */
export interface Subject {
  /** Ground point under the subject. */
  at: T.Vector3;
  /** Where its head is (world y), for the portrait. */
  head(): number;
  /** Its height (m), for the full shot. */
  tall(): number;
  /** The way it faces (radians about y, 0 = +z). */
  facing(): number;
}

const { sin, cos, exp, min, max } = Math;
const ease = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * exp(-rate * dt);

export function studioCamera(canvas: HTMLCanvasElement, subject: Subject) {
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
    ready = false,
    dragging: { x: number; y: number; id: number } | null = null;
  const look = new T.Vector3();

  /** Distance and look height of the current shot, before zoom. */
  function framing() {
    // The head sets the frame, so a fighter who hovers stays in it.
    const head = subject.head(),
      tall = Math.max(subject.tall(), head + 0.14);
    if (shot === "portrait") return { d: 0.95, h: head - 0.02 };
    // A 30° lens shows 0.54 m of height per metre of distance.
    return { d: (tall * 1.2) / 0.536, h: tall * 0.52 };
  }

  function setShot(next: Shot) {
    shot = next;
    zoom = 1;
    yaw = next === "back" ? Math.PI + 0.3 : next === "portrait" ? 0.28 : 0.35;
    pitch = next === "portrait" ? 0.02 : next === "back" ? 0.14 : 0.06;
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
  addEventListener("pointerdown", down, true);
  addEventListener("pointermove", move, true);
  addEventListener("pointerup", up, true);
  addEventListener("pointercancel", up, true);
  addEventListener("wheel", wheel, { capture: true, passive: false });
  addEventListener("contextmenu", menu, true);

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
    frame(dt: number, eye: T.Vector3, target: T.Vector3, view: { fov: number }) {
      if (spin && !dragging) yaw += dt * 0.45;
      const f = framing(),
        rate = ready ? 9 : 1e3;
      ready = true;
      cy = ease(cy, yaw, rate, dt);
      cp = ease(cp, pitch, rate, dt);
      cd = ease(cd, f.d * zoom, rate, dt);
      ch = ease(ch, f.h, rate, dt);
      const a = subject.facing() + cy;
      look.set(subject.at.x, ch, subject.at.z);
      target.copy(look);
      eye.set(
        look.x + sin(a) * cos(cp) * cd,
        look.y + sin(cp) * cd,
        look.z + cos(a) * cos(cp) * cd,
      );
      view.fov = 30;
    },
    dispose() {
      removeEventListener("pointerdown", down, true);
      removeEventListener("pointermove", move, true);
      removeEventListener("pointerup", up, true);
      removeEventListener("pointercancel", up, true);
      removeEventListener("wheel", wheel, true);
      removeEventListener("contextmenu", menu, true);
    },
  };
}
