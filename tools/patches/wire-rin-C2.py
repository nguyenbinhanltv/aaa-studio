# C2: Rin's runtime smoothness. The logic lives in src/rinblend.ts; this wires it
# into the shared files:
#   src/actors.ts      inertial blending at every clip change (chain stages 60-90 ms,
#                      a dodge out of an attack 0.12 s with the feet held two frames),
#                      the idle gesture, afterimages in the outline of the worn body
#   src/posture.ts     lean into turns at most 8 degrees with an 80 ms lag; the head
#                      leads a turn by up to 15 degrees
#   src/locomotion.ts  Walk_Start and Walk_Stop around the walk
#   src/secondary.ts   spring chains may be carried along a jump of the body (opt-in
#                      per chain) and take extra body capsules (opt-in per call)
#   src/rinforms.ts    Rin's chains use both; the bodies are exposed for the ghosts
#   src/dualform.ts    in the Sovereign form the run's stop plays Sov_Glide_Stop and
#                      the walk's start and stop glide
#   src/main.ts        a buffered next stage of a chain leaves the current one at
#                      its last swingEnd; afterimages get the worn bodies
# Everything is off in ?showcase=1; ?blend=classic keeps the weight cross-fade only.
# Needs tools/patches/wire-rin-B1.py (and before it A1/A2) to have run.
# Run from the project root:
#   python tools/patches/wire-rin-C2.py
# Each anchor must be found exactly once; a file that already has the change is
# left alone. To undo: copy the files back from work/kit/backup-rin-C2/ (see its
# MANIFEST.md) and delete src/rinblend.ts.
import io, sys


def patch(p, mark, swaps):
    s = io.open(p, newline="", encoding="utf-8").read()
    if mark in s:
        print("already wired:", p)
        return
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    for a, b in swaps:
        if s.count(a) != 1:
            sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
        s = s.replace(a, b)
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))
    print("wired:", p)


patch("src/actors.ts", "rin C2: inertial blending", [
("""import { posture } from "./posture";
""", """import { posture } from "./posture";
import { inertia, idleLife, bodyGhosts, inertial as rinInertial } from "./rinblend"; // rin C2
"""),
("""    if (!info.loop) next.action.setEffectiveTimeScale(0);
    fadeLen = current ? fadeTime(playing, name) : 0;
""", """    if (!info.loop) next.action.setEffectiveTimeScale(0);
    fadeLen = current ? fadeTime(playing, name) : 0;
    // rin C2: inertial blending plays only the new clip and carries the pose
    // difference over as an offset that dies away (src/rinblend.ts). A chain
    // stage hands over in 60-90 ms; a dodge out of an attack in 60 ms, its feet
    // held where they were for two frames.
    if (rinInertial && current) {
      const chained = CHAIN.test(name) && CHAIN.test(playing ?? ""),
        cut = dodges.has(name) && !!playing && attacks.has(playing);
      blendIn.start(
        cut
          ? 0.06
          : chained
            ? T.MathUtils.clamp(fadeLen, 0.06, 0.09)
            : T.MathUtils.clamp(fadeLen, 0.08, 0.2),
        cut ? 2 : 0,
      );
      fadeLen = 0;
    }
"""),
("""  function imprint(
    mode = 0,
    seconds = 0.42,
    tint?: T.ColorRepresentation,
    at: T.Vector3 = hero.position,
  ) {
    const a = ghosts[ghostAt++ % ghosts.length];
    a.g.position.copy(at);
    a.g.quaternion.copy(hero.quaternion);
    for (const [from, to] of a.pairs) {
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
    }
""", """  function imprint(
    mode = 0,
    seconds = 0.42,
    tint?: T.ColorRepresentation,
    at: T.Vector3 = hero.position,
  ) {
    // rin C2: with the new bodies on, the ghost is the body she wears.
    const a = worn
      ? worn.ghosts.take(worn.pick(), ghostShift.subVectors(at, hero.position))
      : ghosts[ghostAt++ % ghosts.length];
    if (!worn) {
      a.g.position.copy(at);
      a.g.quaternion.copy(hero.quaternion);
      for (const [from, to] of a.pairs) {
        to.position.copy(from.position);
        to.quaternion.copy(from.quaternion);
      }
    }
"""),
("""  function warm(on: boolean) {
    for (const a of ghosts) {""", """  // rin C2: afterimage pools for the worn bodies, set by reghost().
  let worn: { ghosts: ReturnType<typeof bodyGhosts>; pick: () => number } | null =
      null,
    fading = ghosts;
  const ghostShift = new V();
  function warm(on: boolean) {
    for (const a of fading) {"""),
("""    pose = posture(bone, hero, model);
""", """    pose = posture(bone, hero, model);
  // rin C2: inertial blending over every bone a clip turns, and the idle gesture.
  const turnedBones = new Set<string>();
  for (const c of rin.animations)
    for (const t of c.tracks)
      if (t.name.endsWith(".quaternion") && joints.has(t.name.slice(0, -11)))
        turnedBones.add(t.name.slice(0, -11));
  const blendIn = inertia(
      [...turnedBones].map((n) => bone(n)),
      bone("Hips"),
    ),
    life = idleLife(bone);
"""),
("""    for (const [b, q] of posed) b.quaternion.copy(q);
    mixer.update(dt);
    for (const [b, q] of posed) q.copy(b.quaternion);
""", """    for (const [b, q] of posed) b.quaternion.copy(q);
    life.restore(); // rin C2
    blendIn.restore();
    mixer.update(dt);
    blendIn.apply(dt);
    life.update(
      dt,
      (name === "Idle_Graceful" || name === "Sov_Idle") && speed < 0.05
        ? name === "Sov_Idle"
          ? "sov"
          : "base"
        : "",
    );
    for (const [b, q] of posed) q.copy(b.quaternion);
"""),
("""      ground: free * T.MathUtils.smoothstep(speed, 0.5, 3.5),
""", """      ground: free * T.MathUtils.smoothstep(speed, 0.5, 3.5),
      free, // rin C2
"""),
("""    for (const a of ghosts)
      if (a.life > 0) {""", """    for (const a of fading)
      if (a.life > 0) {"""),
("""    imprint,
    command,
    knock,""", """    imprint,
    /** rin C2: dodge afterimages take the outline of the body she wears. */
    reghost(bodies: T.Object3D[], pick: () => number) {
      worn = { ghosts: bodyGhosts(scene, spirit, bodies), pick };
      fading = ghosts.concat(worn.ghosts.all);
    },
    command,
    knock,"""),
("""const attacks = new Set<Pose>([""", """// rin C2: the stages of the light chains, which hand over to each other quickly.
const CHAIN = /^(Katana_)?Combo_\\d$|^Sov_Combo_\\d$/;
const attacks = new Set<Pose>(["""),
])

# Feet pinned through the first frames of a clip change (src/rinblend.ts feetPin).
patch("src/actors.ts", "rin C2: feet pinned", [
("""import { inertia, idleLife, bodyGhosts, inertial as rinInertial } from "./rinblend"; // rin C2
""", """import { inertia, idleLife, bodyGhosts, feetPin, inertial as rinInertial } from "./rinblend"; // rin C2
"""),
("""        cut ? 2 : 0,
      );
      fadeLen = 0;
    }
""", """        cut ? 2 : 0,
      );
      fadeLen = 0;
      // rin C2: feet pinned: a dodge out of an attack keeps them two frames; a
      // change into or between gaits keeps the ones on the ground two frames
      // and lets go over two more.
      if (cut) pin.start(2, 0, hero.position.y, false);
      else if (gaits.has(name) || name === "Idle_Graceful" || name === "Run_Stop" || name === "Run_Stop_L" || name === "Walk_Stop")
        pin.start(2, 2, hero.position.y, true);
    }
"""),
("""    life = idleLife(bone);
""", """    life = idleLife(bone),
    pin = feetPin(bone); // rin C2: feet pinned
"""),
("""      timing[name].footLocks,
      hero.position.y + 0.052,
      angular,
    );
""", """      timing[name].footLocks,
      hero.position.y + 0.052,
      angular,
    );
    pin.update(dt); // rin C2
"""),
])

patch("src/posture.ts", "rin C2", [
("""import { Spring } from "./motion";
""", """import { Spring } from "./motion";
import { live } from "./rinblend"; // rin C2
// rin C2: the lean into a turn tops out at 8 degrees and trails it by ~80 ms
// (a critically damped spring at 25/s); before C2, 0.2 rad at 14/s.
const LEAN = live ? 0.1396 : 0.2,
  LAG = live ? 25 : 14;
"""),
("""  lookWeight: number;
};""", """  lookWeight: number;
  /** rin C2: 1 while she moves freely (any gait); the head leads her turns. */
  free?: number;
};"""),
("""    lookW = new Spring();""", """    lookW = new Spring(),
    headLead = new Spring(); // rin C2"""),
("""        clamp(o.turnRate * 0.021, -0.2, 0.2) * o.ground,
        14,
        dt,""", """        clamp(o.turnRate * 0.021, -LEAN, LEAN) * o.ground,
        LAG,
        dt,"""),
("""    twist(head, forward, -lean * 0.6);
""", """    twist(head, forward, -lean * 0.6);
    // rin C2: the head leads the turn, up to 15 degrees.
    if (live)
      twist(
        head,
        up,
        headLead.to(clamp(o.turnRate * 0.09, -0.26, 0.26) * (o.free ?? 0), 18, dt),
      );
"""),
])

patch("src/locomotion.ts", "rin C2", [
("""import { Spring } from "./motion";
""", """import { Spring } from "./motion";
import { live } from "./rinblend"; // rin C2
"""),
("""type Mode = "idle" | "start" | "run" | "stop" | "pivot" | "walk";""",
 """// rin C2: "wstart" and "wstop" play Walk_Start and Walk_Stop around the walk.
type Mode = "idle" | "start" | "run" | "stop" | "pivot" | "walk" | "wstart" | "wstop";"""),
("""      if (walk && moving && mode !== "walk" && mode !== "pivot") {
        mode = "walk";
        walkT = 0;
        speed.reset(Math.min(speed.x, WALK));
      }
      if (mode === "walk" && !moving) mode = "idle";
      else if (mode === "walk" && !walk) mode = "run";
""", """      if (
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
"""),
("""        case "stop":
          p = play(dt, dir);""", """        case "wstart":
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
          p = play(dt, dir);"""),
])

patch("src/secondary.ts", "rin C2", [
("""  maxTurn?: number;
};""", """  maxTurn?: number;
  /** rin C2: when the body moves further than this in one frame (dash, teleport, form change),
   * the chain is carried along with it instead of dragged after it. */
  carry?: number;
};"""),
("""export function boneSpringChains(bone: Bone, specs: BoneChainSpec[]) {""",
 """export function boneSpringChains(
  bone: Bone,
  specs: BoneChainSpec[],
  /** rin C2: more body capsules [from bone, to bone, radius] for this rig. */
  extra: readonly (readonly [string, string, number])[] = [],
) {"""),
("""  const bodies = capsuleDefs.map(([a, b, r]) => ({""", """  const bodies = [...capsuleDefs, ...extra].map(([a, b, r]) => ({"""),
("""  const hips = new V();
  const neck = new V();""", """  const hips = new V();
  const lastHips = new V(Infinity, 0, 0),
    jump = new V(); // rin C2
  const neck = new V();"""),
("""      bone("Hips").getWorldPosition(hips);
      bone("Neck").getWorldPosition(neck);""", """      bone("Hips").getWorldPosition(hips);
      // rin C2: a jump of the whole body is not a gust: carry those chains along.
      if (lastHips.x !== Infinity) {
        jump.subVectors(hips, lastHips);
        for (const c of chains) {
          const far = c.spec.carry;
          if (far && jump.lengthSq() > far * far)
            for (const l of c.links)
              if (l.ready) {
                l.tip.add(jump);
                l.prev.add(jump);
              }
        }
      }
      lastHips.copy(hips);
      bone("Neck").getWorldPosition(neck);"""),
])

patch("src/rinforms.ts", "rin C2", [
("""import { boneSpringChains, type BoneChainSpec } from "./secondary";
""", """import { boneSpringChains, type BoneChainSpec } from "./secondary";
import { live } from "./rinblend"; // rin C2
// rin C2: the Sovereign cape hangs past the pauldron: one capsule over each
// shoulder keeps it outside. Off in the showcase (which wears the old body anyway).
const PAULDRON = [
  ["LeftShoulder", "LeftArm", 0.075],
  ["RightShoulder", "RightArm", 0.075],
] as const;
"""),
("""      ? boneSpringChains((name) => joint(name).bone, specs)""",
 """      ? boneSpringChains(
          (name) => joint(name).bone,
          specs,
          live && key === "sovereign" ? PAULDRON : [],
        )"""),
("""          steady:true, maxTurn:12,""", """          steady:true, maxTurn:12, carry: live ? 1.5 : undefined, // rin C2"""),
("""          steady:true, maxTurn:14,""", """          steady:true, maxTurn:14, carry: live ? 1.5 : undefined, // rin C2"""),
("""    root,
    /** Rig QA""", """    root,
    /** rin C2: the two bodies, for afterimages in her current outline. */
    bodies: [base.scene, sov.scene],
    /** Rig QA"""),
])

patch("src/dualform.ts", "rin C2", [
("""  Run_Stop: "Sov_Idle",
  Run_Stop_L: "Sov_Idle",
""", """  // rin C2: the glide eases out over its own stop clip (the gown swings on).
  Run_Stop: live ? "Sov_Glide_Stop" : "Sov_Idle",
  Run_Stop_L: live ? "Sov_Glide_Stop" : "Sov_Idle",
  Walk_Start: "Sov_Glide",
  Walk_Stop: live ? "Sov_Glide_Stop" : "Sov_Idle",
"""),
])

# The import lands in its own step, so a file wired before it existed gets it too.
patch("src/dualform.ts", "import { live } from \"./rinblend\"", [
("""import { type Pose, clipInfo } from "./actors";
""", """import { type Pose, clipInfo } from "./actors";
import { live } from "./rinblend"; // rin C2
"""),
])

# The user chose about 0.1 s for a dodge out of an attack, with the hand under 45
# degrees a frame (at 60 ms it turned 72). Measured: 0.1 s gives 48.6, 0.12 s gives
# 39.4, so 0.12 s. The feet are still held two frames.
patch("src/actors.ts", "rin C2: dodge out of an attack blends in 0.12 s", [
("""    // stage hands over in 60-90 ms; a dodge out of an attack in 60 ms, its feet
    // held where they were for two frames.
""", """    // stage hands over in 60-90 ms; a dodge out of an attack in 0.12 s, its feet
    // held where they were for two frames (rin C2: dodge out of an attack blends in 0.12 s).
"""),
("""        cut
          ? 0.06
          : chained""", """        cut
          ? 0.12
          : chained"""),
])

# Hair close to critically damped: after a hard stop it swings forward once,
# arrives within a few frames and settles without ringing (C2 task 5).
patch("src/rinforms.ts", "rin C2: hair settles", [
("""          stiffness: d.group==="HairBack"?164:208,""",
 """          stiffness: live ? (d.group==="HairBack"?196:228) : d.group==="HairBack"?164:208, // rin C2: hair settles"""),
("""          drag: d.group==="HairBack"?10.2:12,""",
 """          // rin C2: hair settles: about 0.9 of critical damping (2 * sqrt(stiffness)).
          drag: live ? (d.group==="HairBack"?25:27) : d.group==="HairBack"?10.2:12,"""),
])

patch("src/main.ts", "rin C2", [
("""import { warmAudio } from "./sound";
""", """import { warmAudio } from "./sound";
import { live as rinLive } from "./rinblend"; // rin C2
"""),
("""  swings[name as Pose] = windows;
}
""", """  swings[name as Pose] = windows;
}
// rin C2: a buffered next stage of a light chain leaves the current stage at its
// last swingEnd, not at the clip's cancel point; anything else waits for cancel.
const CHAIN_STAGE = /^(Katana_)?Combo_\\d$|^Sov_Combo_\\d$/;
let viaBuffer = false;
function leave(s: Pose) {
  const cancel = clipInfo[s].cancel ?? 1,
    w = swings[s];
  return rinLive && viaBuffer && CHAIN_STAGE.test(s) && w && w.length
    ? Math.min(cancel, w[w.length - 1][1])
    : cancel;
}
"""),
("""        recovering = cancel !== undefined && elapsed / duration >= cancel;""",
 """        recovering = cancel !== undefined && elapsed / duration >= leave(state); // rin C2"""),
("""        : !duration || elapsed / duration >= (clipInfo[state].cancel ?? 1),""",
 """        : !duration || elapsed / duration >= leave(state), // rin C2"""),
("""    if (bufferLeft <= 0 || attempt(buffered, true) !== "busy") buffered = null;""",
 """    viaBuffer = buffered === "attack"; // rin C2
    const r = bufferLeft <= 0 ? "no" : attempt(buffered, true);
    viaBuffer = false;
    if (r !== "busy") buffered = null;"""),
("""    blend,
  } = await actors(scene);""", """    blend,
    reghost,
  } = await actors(scene);"""),
("""      : await rinForms({ hero, model, blade, fabric: fabricGroup, tone: heroTone, expression });
""", """      : await rinForms({ hero, model, blade, fabric: fabricGroup, tone: heroTone, expression });
  // rin C2: dodge afterimages in the outline of the body she wears.
  if (skins && rinLive) reghost(skins.bodies, () => (skins.mix >= 0.5 ? 1 : 0));
"""),
])
