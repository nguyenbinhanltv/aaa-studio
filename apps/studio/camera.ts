// Studio camera: framed shots of whoever is on the turntable (Toàn thân /
// Chân dung / Phía sau), drag to turn, wheel to zoom, the same from the keyboard (mount/staging.ts), optional auto-rotate.
// Studio v3 N1: the shots and the turning rate are the shared stage's (apps/studio/stagekit/shots.ts).
// It writes the game's own camera rig (eye, look, fov) once a frame, after the
// game has worked out its view, so cutscenes and the rest of the engine stay
// as they are.
import * as T from "three";
import { SPIN, shotOf, type Shot } from "./stagekit/shots";
import { signal } from "./ui/store";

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

/** A size in CSS px. */
interface Size {
  width: number;
  height: number;
}

/** The view as numbers, for a note or a link. */
export interface View {
  shot: Shot;
  yaw: number;
  pitch: number;
  zoom: number;
  /** The picture is held close to a point of the subject (a place the motion check found): how far it is from the subject's
   *  ground point, and how many metres away the camera stands. Choosing a shot ends it. */
  near?: [x: number, y: number, z: number, away: number];
}

/** The view is no longer its shot's: turned or zoomed by hand, or by "Xoay". The camera's bar says so
 *  (apps/studio/mount/topbar.ts), and choosing the shot again brings it back. */
export const moved = signal(false);

const { sin, cos, exp, min, max } = Math;
/** Metres of height a 30° lens shows per metre of distance. */
const LENS = 0.536;
const ease = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * exp(-rate * dt);

/** `view`: the picture's size (packages/core/view-size.ts: the canvas's, or the fixed 16:9 frame while fixed steps run).
 *  Studio v2 L9: the canvas is the viewport cell, so the subject is framed in the middle of the picture and the rig no
 *  longer slides sideways. */
export function studioCamera(canvas: HTMLCanvasElement, subject: Subject, view: () => Size) {
  let shot: Shot = "full",
    // Orbit around the subject, relative to the way it faces.
    yaw = 0.35,
    pitch = 0.06,
    zoom = 1,
    near: View["near"],
    spin = false,
    // Eased values the frame is drawn with.
    cy = yaw,
    cp = pitch,
    cd = 3.6,
    ch = 0.95,
    cx = 0,
    cz = 0,
    // Room for a second body `apart` metres to the left of the subject as the picture shows it (Versions, side by side).
    apart = 0,
    ca = 0,
    ready = false,
    dragging: { x: number; y: number; id: number } | null = null;
  const look = new T.Vector3(),
    seen = { eye: new T.Vector3(), target: new T.Vector3(), round: 0, tilt: 0 };

  /** Distance and look height of the current shot, before zoom: the subject fills the picture. */
  function framing() {
    const f = alone();
    if (!apart) return f;
    const v = view(),
      // What is seen of each.
      each = near || shot === "portrait" ? 0.6 : max(subject.box().wide, 0.6);
    return { ...f, d: max(f.d, ((each + apart) * 1.05 * v.height) / max(1, v.width) / LENS) };
  }
  function alone(): { fit?: number; d: number; h: number } {
    if (near) return { d: near[3], h: subject.at.y + near[1] };
    const v = view(),
      tall = 1,
      wide = max(0.3, v.width / max(1, v.height)),
      head = subject.head();
    if (shot === "portrait") return { d: subject.near(), h: head - 0.02 };
    const b = subject.box(),
      // A fighter who hovers stays in the frame.
      high = max(b.high, head + 0.14);
    return {
      fit: max(1 / tall, 1.45 / wide),
      d: max(((high - b.low) * 1.14) / tall, (b.wide * 1.05) / wide) / LENS,
      h: (high + b.low) / 2,
    };
  }

  function setShot(next: Shot) {
    shot = next;
    zoom = 1;
    near = undefined;
    ({ yaw, pitch } = shotOf(next));
    moved.set(false);
  }
  /** Turned, zoomed or put back: is it still the shot? A note or a link keeps three decimals of the view. */
  function tell() {
    const to = shotOf(shot);
    moved.set(!!near || max(Math.abs(yaw - to.yaw), Math.abs(pitch - to.pitch), Math.abs(zoom - 1)) > 1e-3);
  }

  /** Look from there, inside the limits; the picture eases to it. */
  function aim(y: number, p: number, z: number) {
    yaw = y;
    pitch = min(1.25, max(-0.35, p));
    zoom = min(4, max(0.3, z));
    tell();
  }

  /** Hold the picture close to a point of the stage: the camera cuts there, `far` metres away, `round` from +z and `up`. */
  function close({ point, round, up, far }: { point: T.Vector3; round: number; up: number; far: number }) {
    const r3 = (x: number) => +x.toFixed(3);
    near = [r3(point.x - subject.at.x), r3(point.y - subject.at.y), r3(point.z - subject.at.z), r3(far)];
    // The short way round, for the shot chosen after it.
    const turn = round - subject.facing();
    aim(Math.atan2(sin(turn), cos(turn)), up, 1);
    ready = false;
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
    aim(yaw - (e.clientX - dragging.x) * 0.008, pitch + (e.clientY - dragging.y) * 0.005, zoom);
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
    aim(yaw, pitch, zoom * exp(e.deltaY * 0.0012));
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
    close,
    beside(metres: number) {
      apart = metres;
    },
    /** One press of a key (mount/staging.ts): 15° round, 10° up or down, or a fifth closer or away. */
    step(round: number, up: number, away: number) {
      aim(yaw + (round * Math.PI) / 12, pitch + (up * Math.PI) / 18, zoom * 1.2 ** away);
    },
    /** The last frame's camera, for tests. */
    seen,
    /** Cut to the next view instead of easing to it. */
    cut() {
      ready = false;
    },
    /** For notes: the view as numbers. */
    state(): View {
      return { shot, yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3), zoom: +zoom.toFixed(3), ...(near && { near }) };
    },
    restore(s: View) {
      shot = s.shot;
      near = s.near;
      yaw = s.yaw;
      pitch = s.pitch;
      zoom = s.zoom;
      tell();
    },
    /** Called by the game once a frame with its camera rig. */
    frame(dt: number, eye: T.Vector3, target: T.Vector3, view: { fov: number }): boolean {
      if (spin && !dragging && !subject.turn?.(dt)) {
        yaw += dt * SPIN.rate;
        tell();
      }
      const f = framing(),
        cutting = !ready,
        rate = ready ? 9 : 1e3;
      ready = true;
      cy = ease(cy, yaw, rate, dt);
      const rise = min(1.25, pitch + (shot === "full" && !near ? subject.elevation?.() ?? 0 : 0));
      cp = ease(cp, rise, rate, dt);
      cd = ease(cd, f.d * zoom, rate, dt);
      ch = ease(ch, f.h, rate, dt);
      cx = ease(cx, near?.[0] ?? 0, rate, dt);
      cz = ease(cz, near?.[2] ?? 0, rate, dt);
      ca = ease(ca, apart / 2, rate, dt);
      // Use the authored cut only on the full shot. The eased orbit continues behind it.
      const cut = shot === "full" && !near ? subject.closeUp?.() : undefined;
      const a = subject.facing() + cy + (cut?.angle ?? 0);
      // Preserve the 32° camera track inside the free part of the 30° Studio viewport.
      const distance = cut?.distance32 !== undefined
        ? cut.distance32 * (2 * Math.tan(16 * Math.PI / 180) / LENS) * (f.fit ?? 1) * zoom
        : cut && !cut.fullDistance ? 1.94 * zoom : cd;
      const tilt = cut ? Math.min(1.32, pitch + (cut.tilt ?? 0)) : cp;
      if (cut) look.copy(cut.point);
      else look.set(subject.at.x + cx, ch, subject.at.z + cz);
      // The middle between the two.
      look.x -= cos(a) * ca;
      look.z += sin(a) * ca;
      target.copy(look);
      eye.set(
        look.x + sin(a) * cos(tilt) * distance,
        look.y + sin(tilt) * distance,
        look.z + cos(a) * cos(tilt) * distance,
      );
      seen.eye.copy(eye);
      seen.target.copy(target);
      // Where it goes, also while it is on its way: how far round from the front, and how high.
      seen.round = yaw + (cut?.angle ?? 0);
      seen.tilt = cut ? tilt : rise;
      view.fov = 30;
      // Studio v2 L7: a cut, for the fight to take the lens at once too (fight/studio-ctl.ts).
      return cutting;
    },
    attach,
    detach,
    dispose: detach,
  };
}
