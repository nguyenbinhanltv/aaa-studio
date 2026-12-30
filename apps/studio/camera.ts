// Studio camera: framed shots of whoever is on the turntable (Toàn thân /
// Chân dung / Phía sau), drag to turn, wheel to zoom, the same from the keyboard (mount/staging.ts), optional auto-rotate.
// Studio v3 N1: the shots and the turning rate are the shared stage's (apps/studio/stagekit/shots.ts), and so are the
// exact sides. A shot is an angle and a framing; an exact side is an angle only, from the subject's own front.
// It writes the game's own camera rig (eye, look, fov) once a frame, after the
// game has worked out its view, so cutscenes and the rest of the engine stay
// as they are.
import * as T from "three";
import { isSide, SPIN, shotOf, TOP, type Shot, type Side } from "./stagekit/shots";
import type { CameraLens } from "../../packages/project-api";
import { signal } from "./ui/store";

export type { Shot } from "./stagekit/shots";

/** What the camera frames: a ground position, its extents and a facing. */
export interface Subject {
  /** Ground point under the subject; with the target dummy out, the middle of the two. */
  at: T.Vector3;
  /** Ground point under the item itself. */
  foot: T.Vector3;
  /** Where its head is (world y), for the portrait. */
  head(): number;
  /** Its lowest and highest point (world y) and its width (m), for the full shot. */
  box(): { low: number; high: number; wide: number };
  /** How far back the portrait stands (m). */
  near(): number;
  /** The way it faces for the three shots (radians about y, 0 = +z): beside its front where that shows more. */
  facing(): number;
  /** Where its own front is, for the exact sides. */
  front(): number;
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
  /** The picture is held at a point of the subject (moved by hand, close to a part, a place the motion check found): how far
   *  it is from the subject's ground point, and how many metres away the camera stands. Choosing a shot ends it. */
  near?: [x: number, y: number, z: number, away: number];
  /** Without perspective (HU22). */
  flat?: true;
}

/** The view is no longer its shot's: turned, moved or zoomed by hand, or by "Xoay". The camera's bar says so
 *  (apps/studio/mount/topbar.ts), and choosing the shot again brings it back. An exact side is one until it is turned. */
export const moved = signal(false);
/** The view without perspective (HU22): "on", "" while it is not asked for, else why the picture has perspective all the same. */
export const flatView = signal("");

const { sin, cos, exp, min, max } = Math;
/** Metres of height a 30° lens shows per metre of distance. */
const LENS = 0.536;
/** Without perspective the camera stands so many times as far away, and its lens draws so many times as large: what lies
 *  30 cm nearer than the middle of the picture is then 0.3 % larger, not 8. */
const FLAT = 24;
const UP = new T.Vector3(0, 1, 0);
/** `left`: the share of the way that is still to go. */
const ease = (from: number, to: number, left: number) => {
  // Finish the move at its target. Even the last few nanometres can change which side of a pixel an edge lands on.
  const rest = (from - to) * left;
  return Math.abs(rest) < 1e-8 ? to : to + rest;
};

/** `view`: the picture's size (packages/core/view-size.ts: the canvas's, or the fixed 16:9 frame while fixed steps run).
 *  `cell`: where it is shown whole, in the mouse's px.
 *  Studio v2 L9: the canvas is the viewport cell, so the subject is framed in the middle of the picture and the rig no
 *  longer slides sideways.
 *  `bent`: why the picture cannot be without perspective now; "" when it can. */
export function studioCamera(canvas: HTMLCanvasElement, subject: Subject, view: () => Size, cell: () => Size, bent: () => string = () => "") {
  let shot: Shot = "full",
    // The shot is an exact side: it counts from the subject's own front, and nothing of what a clip adds to the view.
    exact = false,
    // Orbit around the subject, relative to the way it faces.
    yaw = 0.35,
    pitch = 0.06,
    zoom = 1,
    near: View["near"],
    flat = false,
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
    // The user's view while an agent has the camera, unless they see the same, and the end of that (lend()).
    lent: { view?: View; spin: boolean; /** Without perspective or with it, for the one who has it. */ flat?: boolean; end(stays?: boolean): void } | null = null,
    /** `still`: where the right button went down, for as long as the hand has not moved from there. */
    dragging: { x: number; y: number; id: number; moves: boolean; still?: { x: number; y: number } } | null = null;
  /** Who is told of a press on the picture, and of one of the right button that did not turn the view. */
  const pressing: (() => void)[] = [],
    picking: ((x: number, y: number) => void)[] = [];
  const look = new T.Vector3(),
    // `times`: how many times as far away it stood, for a picture without perspective.
    seen = { eye: new T.Vector3(), target: new T.Vector3(), round: 0, tilt: 0, times: 1 };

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
    if (shot === "portrait") return { d: subject.near(), h: subject.head() - 0.02 };
    return whole();
  }
  function whole() {
    const v = view(),
      tall = 1,
      wide = max(0.3, v.width / max(1, v.height)),
      b = subject.box(),
      // A fighter who hovers stays in the frame.
      high = max(b.high, subject.head() + 0.14);
    return {
      fit: max(1 / tall, 1.45 / wide),
      d: max(((high - b.low) * 1.14) / tall, (b.wide * 1.05) / wide) / LENS,
      h: (high + b.low) / 2,
    };
  }

  /** Where 0 is for the view's angle. */
  const zero = () => (exact ? subject.front() : subject.facing());
  /** The camera a clip brings, and how far it lifts the Studio's: on the whole body only. */
  const authored = () => (shot === "full" && !near ? subject.closeUp?.() : undefined);
  const lift = () => (shot === "full" && !near ? (subject.elevation?.() ?? 0) : 0);
  /** How high the picture is seen from: a clip adds to the view up to a height of its own. */
  const tiltOf = (cut: ReturnType<typeof authored>) => (cut ? min(max(1.32, pitch), pitch + (cut.tilt ?? 0)) : min(max(1.25, pitch), pitch + lift()));
  /** How far a clip's camera stands; undefined: as far as the shot. */
  function farOf(cut: NonNullable<ReturnType<typeof authored>>, fit = 1) {
    // Preserve the 32° camera track inside the free part of the 30° Studio viewport.
    if (cut.distance32 !== undefined) return cut.distance32 * (2 * Math.tan(16 * Math.PI / 180) / LENS) * fit * zoom;
    return cut.fullDistance ? undefined : 1.94 * zoom;
  }

  /** From now on the view is `next`, turned by `y` and `p`. An exact side counts from a front of its own, so the way there
   *  and away starts at what the picture shows, and goes the shorter way round. */
  function face(next: Shot, y: number, p: number) {
    const was = cy + zero(),
      either = exact || isSide(next);
    shot = next;
    exact = isSide(next);
    yaw = y;
    pitch = p;
    if (!either) return;
    const off = was - zero() - y;
    cy = y + Math.atan2(sin(off), cos(off));
  }
  /** What a clip adds to the view becomes the view's own, and the picture goes on from it. */
  function absorb() {
    const cut = authored();
    pitch = tiltOf(cut);
    if (!cut) return;
    yaw += cut.angle;
    cy += cut.angle;
    cp = pitch;
    cd = farOf(cut, framing().fit) ?? cd;
    cx = cut.point.x - subject.at.x;
    ch = cut.point.y;
    cz = cut.point.z - subject.at.z;
  }
  /** The picture stays at the point it is about and as far from it, whatever the subject does next. */
  function hold() {
    if (near) return;
    const { d, h, fit } = framing(),
      cut = authored(),
      away = cut && farOf(cut, fit),
      { x, y, z } = subject.at,
      here: View["near"] = cut ? [cut.point.x - x, cut.point.y - y, cut.point.z - z, away ? away / zoom : d] : [0, h - y, 0, d];
    absorb();
    near = here;
  }
  function setShot(next: Shot) {
    giveBack();
    const to = shotOf(next);
    if (isSide(next)) absorb();
    face(next, to.yaw, to.pitch);
    zoom = 1;
    near = undefined;
    moved.set(false);
  }
  /** An exact side of what the picture shows: as close as it was, and about the same point; from the portrait, the head. */
  function side(next: Side) {
    giveBack();
    const to = shotOf(next);
    if (shot === "portrait") hold();
    else absorb();
    face(next, to.yaw, to.pitch);
    // Held until the user turns it.
    spin = false;
    tell();
  }
  /** All of the subject, from the side the picture shows: no longer close to a point, and with nothing a clip adds. */
  function all() {
    giveBack();
    const adds = subject.closeUp?.() || subject.elevation?.();
    if (shot === "full" || shot === "portrait") {
      absorb();
      if (adds) {
        const turn = zero() + yaw - subject.front();
        face("front", Math.atan2(sin(turn), cos(turn)), pitch);
      } else shot = "full";
    }
    zoom = 1;
    near = undefined;
    tell();
  }
  /** Turned, zoomed or put back: is it still the shot? A note or a link keeps three decimals of the view. */
  function tell() {
    if (lent?.view) return;
    const to = shotOf(shot),
      turned = max(Math.abs(yaw - to.yaw), Math.abs(pitch - to.pitch));
    moved.set(exact ? turned > 1e-3 : !!near || max(turned, Math.abs(zoom - 1)) > 1e-3);
  }

  /** Look from there, inside the limits; the picture eases to it. */
  function aim(y: number, p: number, z: number) {
    yaw = y;
    pitch = min(TOP, max(-0.35, p));
    zoom = min(4, max(0.3, z));
    tell();
  }

  /** Move the picture by shares of its height, to the right and down, as if held as deep as the point it is about.
   *  `hand`: it stays under the mouse, else it eases there. */
  function pan(right: number, down: number, hand = false) {
    if (!right && !down) return;
    giveBack();
    hold();
    const [x, y, z, away] = near!,
      // As the picture is drawn, on its way too.
      [turn, tilt, far] = ready ? [cy, cp, cd] : [yaw, pitch, away * zoom],
      a = zero() + turn,
      by = [-cos(a) * right - sin(a) * sin(tilt) * down, cos(tilt) * down, sin(a) * right - cos(a) * sin(tilt) * down].map((v) => v * LENS * far);
    near = [x + by[0], y + by[1], z + by[2], away];
    if (hand) (cx += by[0]), (ch += by[1]), (cz += by[2]);
    tell();
  }

  /** Hold the picture close to a point of the stage, `far` metres away: cut there, `round` from +z and `up`; or, without
   *  these, go there from the side it is seen from. In a picture narrower than tall as far as shows as much across. */
  function close(to: { point: T.Vector3; round?: number; up?: number; far: number }) {
    giveBack();
    closeTo(to);
  }
  /** The same for whoever has the camera, lent or not. */
  function closeTo({ point, round, up, far }: Parameters<typeof close>[0]) {
    const r3 = (x: number) => +x.toFixed(3);
    if (round === undefined) absorb();
    far *= narrow();
    near = [r3(point.x - subject.at.x), r3(point.y - subject.at.y), r3(point.z - subject.at.z), r3(far)];
    if (round === undefined || up === undefined) return aim(yaw, pitch, 1);
    // The short way round, for the shot chosen after it.
    const turn = round - zero();
    aim(Math.atan2(sin(turn), cos(turn)), up, 1);
    ready = false;
  }

  const narrow = () => max(1, view().height / view().width);

  // ---- What an agent's pictures ask of it (HU6, agent/act.ts) ----
  /** The view as numbers. */
  const state = (): View => ({ shot, yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3), zoom: +zoom.toFixed(3), ...(near && { near }), ...(flat && { flat }) });
  /** The camera as it stands, also on its way, to be put back by what this gives. */
  function keep() {
    const was = { shot, exact, yaw, pitch, zoom, near, flat, spin, cy, cp, cd, ch, cx, cz, ca, ready },
      by = moved.peek();
    return () => {
      ({ shot, exact, yaw, pitch, zoom, near, flat, spin, cy, cp, cd, ch, cx, cz, ca, ready } = was);
      moved.set(by);
    };
  }
  /** The same for a moment: until it is put back it does not turn by itself, and the mouse leaves it alone. A view asked for
   *  meanwhile puts it back first; `ended` hears of it either way. Nobody may notice where it stands: a note, a link and a
   *  save have the user's view, unless this is `here`, about the place they see too; what this gives can leave the camera
   *  there then. */
  function lend(ended?: () => void, here = false) {
    giveBack();
    const back = keep(),
      loan: NonNullable<typeof lent> = (lent = {
        view: here ? undefined : state(),
        spin,
        end(stays = false) {
          lent = null;
          if (stays) spin = loan.spin;
          else back();
          ended?.();
        },
      });
    spin = false;
    return (stays = false) => {
      if (lent === loan) loan.end(stays);
    };
  }
  /** Lent or not, the camera is the user's from here on. */
  function giveBack() {
    lent?.end();
  }
  /** Cut to `turn` round from the subject's own front, `up` high (radians): all of it, its head, or a point `far` metres away.
   *  Nothing a clip adds to the view. */
  function around(turn: number, about?: "head" | { point: T.Vector3; far: number }, up = 0) {
    zoom = 1;
    near = undefined;
    if (about === "head") (shot = "portrait"), hold();
    else if (about) {
      const { x, y, z } = about.point.clone().sub(subject.at);
      near = [x, y, z, about.far * narrow()];
    }
    face("front", Math.atan2(sin(turn), cos(turn)), up);
    ready = false;
    tell();
  }
  /** Cut to where `spot` was read: the eye and what it looks at, in metres from the item's ground point, turned with it. */
  function stand(spot: readonly number[]) {
    const target = new T.Vector3().fromArray(spot, 3),
      { x, y, z } = new T.Vector3().fromArray(spot).sub(target),
      level = Math.hypot(x, z);
    spin = false;
    if (lent) lent.spin = false;
    around(Math.atan2(x, z), { point: target.applyAxisAngle(UP, subject.front()).add(subject.foot), far: Math.hypot(level, y) / narrow() }, Math.atan2(y, level));
  }

  // The studio owns the mouse on the canvas: stop the game's own handlers
  // (attack on click, orbit on drag, zoom on wheel) from seeing it.
  const own = (e: Event) => e.target === canvas;
  const down = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (e.button > 2) return;
    for (const fn of pressing) fn();
    // On a Mac the left one with Ctrl is the right one.
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey && /mac/i.test(navigator.platform));
    dragging = { x: e.clientX, y: e.clientY, id: e.pointerId, moves: e.button === 1 || (e.button === 0 && e.shiftKey), still: right ? { x: e.clientX, y: e.clientY } : undefined };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (!dragging || dragging.id !== e.pointerId) return;
    // The hand trembles as it presses.
    if (dragging.still && Math.hypot(e.clientX - dragging.still.x, e.clientY - dragging.still.y) <= 4) return;
    dragging.still = undefined;
    const dx = e.clientX - dragging.x,
      dy = e.clientY - dragging.y;
    // While it is lent only the hand is followed, which goes on from the user's view afterwards.
    if (!lent && dragging.moves) {
      const { width, height } = cell(),
        drawn = view(),
        tall = max(1, min(height, (width * drawn.height) / drawn.width));
      pan(dx / tall, dy / tall, true);
    } else if (!lent) aim(yaw - dx * 0.008, pitch + dy * 0.005, zoom);
    dragging.x = e.clientX;
    dragging.y = e.clientY;
  };
  const up = (e: PointerEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    if (dragging?.id !== e.pointerId) return;
    const picks = dragging.still && e.type === "pointerup";
    dragging = null;
    if (picks) for (const fn of picking) fn(e.clientX, e.clientY);
  };
  const wheel = (e: WheelEvent) => {
    if (!own(e)) return;
    e.stopPropagation();
    e.preventDefault();
    if (!lent) aim(yaw, pitch, zoom * exp(e.deltaY * 0.0012));
  };
  const menu = (e: Event) => own(e) && e.preventDefault();
  // The middle button moves the picture: no scrolling by itself, which Windows starts with it.
  const press = (e: MouseEvent) => own(e) && e.button === 1 && e.preventDefault();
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
    addEventListener("mousedown", press, true);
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
    removeEventListener("mousedown", press, true);
  }
  attach();

  return {
    get shot() {
      return lent?.view?.shot ?? shot;
    },
    get spin() {
      return lent?.spin ?? spin;
    },
    set spin(on: boolean) {
      giveBack();
      spin = on;
    },
    /** Without perspective: what the user asked for; the setter is theirs, too. */
    get flat() {
      return lent?.view ? !!lent.view.flat : flat;
    },
    set flat(on: boolean) {
      giveBack();
      flat = on;
    },
    /** The same for whoever has the camera lent, until it is given back; of the user's view it changes nothing. */
    flatten(on: boolean) {
      if (lent) lent.flat = on;
    },
    /** Why the picture has perspective all the same; "" when it need not. */
    bent,
    setShot,
    side,
    all,
    /** Another item: an exact side stays, any other view goes back to its shot; one turned from an exact side has none. */
    again() {
      giveBack();
      setShot(exact && moved.peek() ? "full" : shot);
    },
    /** Someone else stands there now, and no item was chosen: a place on who stood there is none on them, so all of them
     *  shows, from the same side. False: no place was held. */
    release() {
      giveBack();
      const held = !!near;
      if (held) all();
      return held;
    },
    close,
    closeTo,
    beside(metres: number) {
      apart = metres;
    },
    pan,
    /** One press of a key (mount/staging.ts): 15° round, 10° up or down, or a fifth closer or away. */
    step(round: number, up: number, away: number) {
      giveBack();
      aim(yaw + (round * Math.PI) / 12, pitch + (up * Math.PI) / 18, zoom * 1.2 ** away);
    },
    /** The last frame's camera, for tests. */
    seen,
    /** Held at a place, and clearly nearer than where all of the subject shows. */
    get part() {
      return !!near && near[3] * zoom < 0.7 * whole().d;
    },
    /** Cut to the next view instead of easing to it. */
    cut() {
      ready = false;
    },
    /** For notes: the view as numbers. */
    state: () => lent?.view ?? state(),
    keep,
    lend,
    /** An agent has it now. */
    get lent() {
      return !!lent;
    },
    giveBack,
    around,
    stand,
    /** How far away the camera stood in the last picture (m), as with perspective. */
    get away() {
      return seen.eye.distanceTo(seen.target) / seen.times;
    },
    /** Six numbers for stand(), to a hundredth of a millimetre, and as with perspective; how far round from the subject's own
     *  front the last picture was taken, 0 to 360 degrees. */
    get spot() {
      return [seen.eye.clone().sub(seen.target).divideScalar(seen.times).add(seen.target), seen.target].flatMap((p) => p.clone().sub(subject.foot).applyAxisAngle(UP, -subject.front()).toArray().map((v) => +v.toFixed(5)));
    },
    get degrees() {
      const { x, z } = seen.eye.clone().sub(seen.target);
      return (((Math.atan2(x, z) - subject.front()) * 180) / Math.PI + 720) % 360;
    },
    restore(s: View) {
      giveBack();
      face(s.shot, s.yaw, min(TOP, s.pitch));
      near = s.near;
      zoom = s.zoom;
      flat = !!s.flat;
      tell();
    },
    /** Called by the game once a frame with its camera rig. */
    frame(dt: number, eye: T.Vector3, target: T.Vector3, view: CameraLens): boolean {
      if (spin && !dragging) {
        // A prop turns under a still camera: its own front goes away from the exact side.
        const by = !subject.turn?.(dt) ? dt * SPIN.rate : exact ? -dt * SPIN.rate : 0;
        yaw += by;
        if (by < 0) cy += by;
        if (by) tell();
      }
      const f = framing(),
        cutting = !ready,
        // A cut is there at once, also with the short frames of a fast screen, where it lacked a thousandth of the way and more.
        left = exp(cutting ? -1e3 * max(dt, 1 / 60) : -9 * dt);
      ready = true;
      cy = ease(cy, yaw, left);
      // Use the authored cut only on the full shot. The eased orbit continues behind it.
      const cut = authored();
      const rise = tiltOf(undefined);
      cp = ease(cp, rise, left);
      cd = ease(cd, f.d * zoom, left);
      ch = ease(ch, f.h, left);
      cx = ease(cx, near?.[0] ?? 0, left);
      cz = ease(cz, near?.[2] ?? 0, left);
      ca = ease(ca, apart / 2, left);
      const a = zero() + cy + (cut?.angle ?? 0);
      const distance = (cut && farOf(cut, f.fit)) ?? cd;
      const tilt = cut ? tiltOf(cut) : cp;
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
      // One camera for both, so that outlines, shadows and films go on as they are. It cuts as near as 4 m before what it is
      // about, or as it would with perspective, and shows 60 m behind it.
      const asked = lent?.flat ?? flat,
        why = asked ? bent() : "",
        times = asked && !why ? FLAT : 1,
        away = eye.distanceTo(target);
      flatView.set(why || (asked ? "on" : ""));
      eye.sub(target).multiplyScalar(times).add(target);
      view.zoom = times;
      view.near = times > 1 ? max(0.1, times * away - max(away, 4)) : undefined;
      view.far = times > 1 ? times * away + 60 : undefined;
      seen.times = times;
      seen.eye.copy(eye);
      seen.target.copy(target);
      // Where it goes, also while it is on its way: how far round from the front, and how high.
      seen.round = yaw + (cut?.angle ?? 0);
      seen.tilt = cut ? tilt : rise;
      view.fov = 30;
      // Studio v2 L7: a cut, for the fight to take the lens at once too (fight/studio-ctl.ts).
      return cutting;
    },
    /** `fn` runs with each press on the picture. */
    onPress: (fn: () => void) => void pressing.push(fn),
    /** `fn` runs when the right button goes down and up on one spot, given in the page's px. */
    onPick: (fn: (x: number, y: number) => void) => void picking.push(fn),
    attach,
    detach,
    dispose: detach,
  };
}
