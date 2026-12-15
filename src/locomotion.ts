import * as T from "three";
import { clipInfo, travel, type ClipEvent, type Pose } from "./actors";
import { Spring } from "./motion";
import { live } from "./rinblend"; // rin C2

// Rin's free movement, between moves. It decides which locomotion clip she is
// in, how far through it, and how far the ground travels under her this frame:
//
//   idle ──press──▶ start ──▶ run ◀──▶ (sprint: same loop, blended by speed)
//     ▲                        │ └─ reverse ─▶ pivot ─▶ run
//     └────────── stop ◀─release
//
// Start, stop and pivot move her by their baked root curves, so the feet that
// the clip plants stay where they landed; the loop moves her at a critically
// damped speed that the animation layer turns into stride rate and run/sprint mix.
export const RUN = 4.6,
  SPRINT = 7.9;
/** Ground speed of the walk: the Walk clip's own, so its feet do not slide. */
export const WALK = clipInfo.Walk.speed ?? 1.15;
const turn = (a: number, b: number) =>
  Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ease = (x: number) => T.MathUtils.smootherstep(x, 0, 1);
// rin C2: "wstart" and "wstop" play Walk_Start and Walk_Stop around the walk.
type Mode = "idle" | "start" | "run" | "stop" | "pivot" | "walk" | "wstart" | "wstop";

export function locomotion() {
  const speed = new Spring(),
    dir = new T.Vector3(0, 0, 1),
    old = new T.Vector3(),
    step = new T.Vector3(),
    events: ClipEvent[] = [];
  let walkT = 0,
    mode: Mode = "idle",
    clip: Pose = "Idle_Graceful",
    t = 0,
    scale = 1,
    heading = 0,
    yaw0 = 0,
    sweep = 0,
    cursor = 0;
  const out = {
    state: "Idle_Graceful" as Pose,
    /** Phase of a one-shot clip; for the run loop, the phase it enters at. */
    p: 0,
    speed: 0,
    heading: 0,
    /** The pivot turns her itself: apply `heading` without easing. */
    snap: false,
    step,
    events,
  };
  function enter(next: Mode, name: Pose, k = 1) {
    mode = next;
    clip = name;
    t = cursor = 0;
    scale = k;
  }
  // Advance the current one-shot and move her by its root curve. A faster
  // entry plays the clip faster: the feet and the ground speed up together.
  // (Stretching the distance instead slides the planted foot by the difference.)
  function play(dt: number, along: T.Vector3) {
    const info = clipInfo[clip],
      before = travel(clip, t / info.duration);
    t += dt * scale;
    const p = Math.min(1, t / info.duration);
    step.addScaledVector(along, travel(clip, p) - before);
    for (; cursor < info.events.length && info.events[cursor].t <= p; cursor++)
      events.push(info.events[cursor]);
    return p;
  }
  return {
    /** Forget the gait (a move took over). `carry` keeps her running out of it. */
    reset(yaw: number, carry = 0) {
      heading = yaw;
      dir.set(Math.sin(yaw), 0, Math.cos(yaw));
      speed.reset(carry);
      mode = carry > 0 ? "run" : "idle";
      clip = carry > 0 ? "Run_Loop" : "Idle_Graceful";
    },
    /**
     * @param move unit input direction on the ground, or zero
     * @param phase the run cycle's phase (0 = left foot strikes, 0.5 = right)
     */
    update(
      dt: number,
      move: T.Vector3,
      sprint: boolean,
      phase: number,
      walk = false,
    ) {
      const moving = move.lengthSq() > 0,
        want = moving ? Math.atan2(move.x, move.z) : heading;
      step.set(0, 0, 0);
      events.length = 0;
      out.snap = false;
      let p = 0;
      // The walk is entered from rest or from a run, and left for either.
      if (
        walk &&
        moving &&
        mode !== "walk" &&
        mode !== "pivot" &&
        mode !== "wstart"
      ) {
        // rin C2: from rest she takes a first step; out of a run, or caught
        // while stopping, she simply walks on.
        if (live && mode === "idle") enter("wstart", "Walk_Start");
        else {
          mode = "walk";
          walkT = 0;
          speed.reset(Math.min(speed.x, WALK));
        }
      }
      if (mode === "wstart" && !moving) mode = "idle";
      else if (mode === "wstart" && !walk) enter("start", "Run_Start", RUN / 4.011);
      if (mode === "walk" && !moving) {
        if (live) enter("wstop", "Walk_Stop");
        else mode = "idle";
      } else if (mode === "walk" && !walk) mode = "run";
      if (mode === "wstop" && moving && !walk)
        enter("start", "Run_Start", RUN / 4.011);
      if (mode === "idle" && moving) enter("start", "Run_Start", RUN / 4.011);
      if (mode === "stop" && moving) {
        // Caught early she simply keeps running; later she pushes off again.
        if (t / clipInfo[clip].duration < 0.3) {
          mode = "run";
          speed.reset(Math.max(2.5, speed.x));
        } else enter("start", "Run_Start", RUN / 4.011);
      }
      if (mode === "start" && !moving) {
        // Barely under way: settle back. Otherwise brake off the right foot,
        // which is the one this clip lands on.
        if (t / clipInfo[clip].duration < 0.55) mode = "idle";
        else enter("stop", "Run_Stop", 0.8);
      }
      if (mode === "run") {
        if (!moving) {
          // Brake on whichever foot is about to carry her weight.
          enter(
            "stop",
            phase >= 0.2 && phase < 0.7 ? "Run_Stop" : "Run_Stop_L",
            T.MathUtils.clamp(speed.x / RUN, 0.7, 1.45),
          );
        } else if (Math.abs(turn(heading, want)) > 2.3 && speed.x > 3.3) {
          enter(
            "pivot",
            "Turn_Pivot_180",
            T.MathUtils.clamp(speed.x / RUN, 1, 1.4),
          );
          yaw0 = heading;
          sweep = turn(heading, want);
          // A dead reversal turns over the planted (left) foot.
          if (Math.abs(sweep) > 3.1) sweep = Math.PI;
          old.copy(dir);
        }
      }
      switch (mode) {
        case "idle":
          speed.reset(0);
          clip = "Idle_Graceful";
          break;
        case "start":
          heading = want;
          dir.copy(move);
          p = play(dt, dir);
          speed.reset(RUN * ease(p));
          if (p >= 1) {
            mode = "run";
            speed.reset(RUN);
          }
          break;
        case "run":
          heading = want;
          dir.copy(move);
          speed.to(sprint ? SPRINT : RUN, 7.5, dt);
          step.addScaledVector(dir, speed.x * dt);
          clip = "Run_Loop";
          // Where the loop joins on from Run_Start and Turn_Pivot_180.
          p = 0.5;
          break;
        case "walk": {
          heading = want;
          dir.copy(move);
          speed.to(WALK, 9, dt);
          step.addScaledVector(dir, speed.x * dt);
          clip = "Walk";
          // The loop runs on its own clock; this one keeps step with it.
          const period = clipInfo.Walk.duration,
            before = (walkT / period) % 1;
          walkT += dt;
          p = (walkT / period) % 1;
          if (p < before || (before < 0.5 && p >= 0.5))
            events.push({ name: "tread", t: p });
          break;
        }
        case "wstart":
          // rin C2: no root curve in the clip: she gathers walking pace.
          heading = want;
          dir.copy(move);
          p = play(dt, dir);
          speed.reset(WALK * ease(p));
          step.addScaledVector(dir, speed.x * dt);
          if (p >= 1) {
            mode = "walk";
            walkT = 0;
            speed.reset(WALK);
          }
          break;
        case "wstop":
          p = play(dt, dir);
          speed.reset(WALK * (1 - ease(p)));
          if (p >= 1) {
            mode = "idle";
            speed.reset(0);
          }
          break;
        case "stop":
          p = play(dt, dir);
          speed.reset(RUN * scale * (1 - ease(Math.min(1, p * 1.6))));
          if (p >= 1) {
            mode = "idle";
            speed.reset(0);
          }
          break;
        case "pivot": {
          // Momentum carries her along the old line while she turns over the
          // planted foot, then she drives off down the new one.
          if (moving && Math.abs(turn(yaw0 + sweep, want)) < 1)
            sweep += turn(yaw0 + sweep, want);
          dir.set(Math.sin(yaw0 + sweep), 0, Math.cos(yaw0 + sweep));
          p = play(dt, t / clipInfo[clip].duration < 0.45 ? old : dir);
          heading = yaw0 + sweep * T.MathUtils.smootherstep(p, 0.06, 0.82);
          speed.reset(RUN * (0.45 + 0.55 * Math.abs(2 * p - 1)));
          out.snap = true;
          if (p >= 1) {
            mode = "run";
            heading = yaw0 + sweep;
            speed.reset(RUN);
          }
          break;
        }
      }
      out.state = clip;
      out.p = p;
      out.speed = speed.x;
      out.heading = heading;
      return out;
    },
  };
}
