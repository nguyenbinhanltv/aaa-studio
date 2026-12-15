// finale: moved out of src/dualform.ts dualForm() on 2026-12-16 (cleanup stage 7) with
// work/cleanup/split-group.mjs. The code is as it was in dualform.ts, except that the shared state
// is read and written through `F` (FormState, src/formstate.ts). Everything else comes in once,
// through the context.
import * as T from "three";
import type { Host } from "./dualform";
import { clipInfo } from "./actors";
import { theme } from "./theme";
import { type formVfx } from "./formvfx";
import { type Beat } from "./cutscene";
import { type rinCine } from "./rinult";
import { INK, SKETCH_HOLD, INK_LONGER, type FormState } from "./formstate";

const { round } = Math;
const smooth = T.MathUtils.smoothstep;
const lerp = T.MathUtils.lerp;

/** What these functions use from dualform.ts dualForm(), handed over once. */
export type FormFinaleCtx = {
  F: FormState;
  host: Host;
  aim: () => void;
  storm: { level: number; want: number; after: number; };
  cine: ReturnType<typeof rinCine>;
  bone: (name: string) => T.Object3D<T.Object3DEventMap> | undefined;
  u1: T.Vector3;
  u2: T.Vector3;
  look: T.Vector3;
  chestAt: T.Vector3;
  eye: T.Vector3;
  fwd: T.Vector3;
  side: T.Vector3;
  shapes: ReturnType<typeof formVfx>;
  u3: T.Vector3;
  later: (left: number, run: () => void) => number;
  pos: T.Vector3;
  b: T.Vector3;
  a: T.Vector3;
  vfx: Host["vfx"];
  target: Host["target"];
  TEAR: 0.7;
  c: T.Vector3;
  beam: T.Mesh<T.PlaneGeometry, T.ShaderMaterial, T.Object3DEventMap>;
  at: (h: number, out?: T.Vector3) => T.Vector3;
  qa: { stretch: number; };
  sketch: (seconds?: number) => void;
  asc: () => boolean;
  aftermath: () => void;
  quat: T.Quaternion;
  camera: Host["camera"];
  aimed: T.Quaternion;
  skyLine: (width: number) => void;
  hud: HTMLElement | null;
};

export function formFinale(ctx: FormFinaleCtx) {
  const { F, host, aim, storm, cine, bone, u1, u2, look, chestAt, eye, fwd, side, shapes, u3, later, pos, b, a, vfx, target, TEAR, c, beam, at, qa, sketch, asc, aftermath, quat, camera, aimed, skyLine, hud } = ctx;
 // vfx-r53: the clip's hold (0.45); vfx-r44 (was 0.2) // vfx-r30: seconds the opened tear holds in colour before the ink frames
  function finale(real: number) {
    const f = F.fin!;
    f.t += real;
    const p = host.p(),
      playing = host.state() === "Skyrend" && !host.busy();
    aim();
    // vfx-r31: the sky follows the storm grade (accents).
    let weight = 1,
      fov = 32,
      roll = 0; // vfx-r43: the lens leans (radians)
    // D2: seconds into the clip; the cut (hit) lands at 1.68 of its 2.84.
    const tc = p * clipInfo.Skyrend.duration;
    // vfx-r30: storm from 0.05 s until colour comes back (aftermath).
    if (storm.after <= 0) storm.want = (playing && tc >= 0) || f.hit >= 0 ? 1 : 0; // vfx-r37 (was tc >= 0.05)
    cine.hold(f.hit < 0 ? 0.55 : 0.35, f.hit < 0 && tc < 1.3 ? 0.7 : 0); // vfx-r45: bloom up, soft edge on the close shots
    if (f.hit < 0 && tc < 0.32) { // vfx-r43 (was 0.4)
      // Opening: close on her lifted hand, a sigil of squares turning over the palm.
      const l = bone("LeftHand"),
        r = bone("RightHand");
      if (l && r) {
        l.getWorldPosition(u1);
        r.getWorldPosition(u2);
        look.copy(u1.y > u2.y ? u1 : u2);
      } else look.copy(chestAt).setY(chestAt.y + 0.5);
      eye
        .copy(look)
        .addScaledVector(fwd, 1.2)
        .addScaledVector(side, f.side * 0.6);
      eye.y = look.y - 0.2;
      fov = 30;
      if (f.beat < 1) {
        f.beat = 1;
        host.cue?.("skyrend-open");
        shapes.sigil("squares", u3.copy(look).setY(look.y + 0.12), 0.42, 0.5);
        storm.level = Math.max(storm.level, 0.9); // vfx-r37: the storm is in from the first frame
      }
    } else if (f.hit < 0 && tc < 1.12) { // vfx-r43 (was 1.0)
      // Beat one: a long lens on her, rising under the storm, blade to the sky;
      // her echo blades streak as light across the sky behind her.
      const u = smooth(tc, 0.32, 1.12);
      eye
        .copy(chestAt)
        .addScaledVector(fwd, 1.55 - u * 0.15) // vfx-r48: close and low on her, as the clip (r45 2.5 m)
        .addScaledVector(side, f.side * (0.95 + u * 0.25));
      eye.y = chestAt.y - 0.7 + u * 0.2;
      look.copy(chestAt).setY(chestAt.y + 0.5 + u * 0.25);
      fov = 42 + 3 * u;
      if (f.beat < 2) {
        f.beat = 2;
        host.cue?.("skyrend-sky");
        const k = f.side;
        for (let i = 0; i < 3; i++)
          later(i * 0.12, () => {
            u1.copy(pos)
              .addScaledVector(fwd, -3 - i)
              .addScaledVector(side, -7 * k)
              .setY(6 + i * 1.2);
            u2.copy(pos)
              .addScaledVector(fwd, -2 - i)
              .addScaledVector(side, 7 * k)
              .setY(4.6 + i);
            shapes.streak(u1, u2, 0.12, 0.42, 1.1);
            cine.sword(u1, u2, 0.5, 1 - i * 0.15); // vfx-r45: a light sword flies along each streak
          });
        // A wide halo arc standing behind her.
        u3.copy(chestAt).addScaledVector(fwd, -0.9).setY(chestAt.y + 0.5);
        shapes.glassArc(u3, b.copy(fwd).negate(), 3.4, 3, 0.6, Math.PI / 2, 1.2);
        // vfx-r50: lightning in the storm behind her, as the clip
        for (let i = 0; i < 2; i++) {
          u1.copy(pos)
            .addScaledVector(fwd, -9 - i * 3)
            .addScaledVector(side, (i ? -5 : 4) * k)
            .setY(8 + i * 2);
          cine.bolt(u1, 3.2 + i, 11 + i * 2, 0.75, i * 0.22);
        }
      }
      // Wind crossing the lens.
      if ((F.streak -= real) <= 0) {
        F.streak = 0.09;
        a.copy(eye).lerp(look, 0.3 + Math.random() * 0.3);
        a.y += Math.random() * 1.6 - 0.6;
        vfx.cut(
          a,
          b.copy(side).multiplyScalar(-f.side),
          2.2 + Math.random() * 2,
          0.025,
          0.26,
          theme.edge,
        );
      }
      // vfx-r42: a lance of light from her raised hand straight up through the storm; the lens follows it up.
      if (!f.lance && tc >= 0.8) { // vfx-r43 (was 0.72)
        f.lance = true;
        const l = bone("LeftHand"),
          r = bone("RightHand");
        if (l && r) {
          l.getWorldPosition(u1);
          r.getWorldPosition(u2);
          if (u2.y > u1.y) u1.copy(u2);
        } else u1.copy(chestAt).setY(chestAt.y + 0.8);
        u1.y += 0.3;
        u2.copy(u1).setY(u1.y + 42);
        shapes.streak(u1, u2, 0.18, 0.8, 1.7);
        shapes.glint(u1, 0.5, 0.25);
      }
      look.y += 1.1 * smooth(tc, 0.8, 1.08); // vfx-r48: less tilt this close (2)
    } else if (f.hit < 0 && tc < 1.3) { // vfx-r43 (was 1.36)
      // A quiet beat on her face, nothing new on screen.
      const head = bone("Head");
      if (head) head.getWorldPosition(look);
      else look.copy(chestAt).setY(chestAt.y + 0.45);
      eye
        .copy(look)
        .addScaledVector(fwd, 0.95 - 0.22 * smooth(tc, 1.12, 1.3)) // vfx-r42: a slow push in on her face (P3)
        .addScaledVector(side, f.side * 0.35);
      eye.y = look.y - 0.04;
      fov = 24;
      f.beat = 3;
      // vfx-r42: a cold glint across her eyes before the cut.
      if (!f.glint && tc >= 1.2) {
        f.glint = true;
        u1.copy(look).lerp(eye, 0.1);
        u1.y += 0.05;
        shapes.glint(u1, 0.13, 0.2);
      }
      // vfx-r42: a white wash that peaks as the cut to the wide shot comes (P3).
      // vfx-r43: no white wash here any more; the clip goes to black after her face.
    } else {
      // Beat two: wide and low, the whole cleave in frame. A hair-thin white
      // line runs across the sky, to open at the cut.
      eye
        .copy(pos)
        .lerp(target, 0.5)
        .addScaledVector(side, f.side * 8.4)
        .addScaledVector(fwd, -1.6);
      eye.y = 0.95;
      look.copy(target).lerp(pos, 0.3).setY(2.7);
      fov = 54 + 6 * smooth(tc, 1.42, 1.68); // vfx-r43 (was 60)
      // vfx-r43: a black beat after her face, then a white star at her, small under the sky, and the lens leans.
      if (f.hit < 0 && tc < 1.42) host.frame(10, 1);
      if (!f.star && f.hit < 0 && tc >= 1.42) {
        f.star = true;
        vfx.flare(u2.copy(chestAt), theme.light, 170);
        shapes.glint(u1.copy(chestAt), 3.6, 0.32);
        cine.burst(u3.copy(chestAt), 2.4, 0.45); // vfx-r49: rays (r44 a ring)
      }
      roll =
        0.17 * f.side * (f.hit < 0 ? smooth(tc, 1.42, 1.62) : 1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));
      // vfx-r38: at the cut the lens tilts up into the torn sky; it is back, behind the ink frames, before the line drawing.
      if (f.hit >= 0) {
        const up = smooth(f.hit, 0, 0.1) * (1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));
        look.y += 4.5 * up;
        eye.y -= 0.35 * up;
        fov += 8 * up;
        roll += 0.27 * f.side * up; // vfx-r43: leant right over at the cut
      }
      if (f.beat < 4 && f.hit < 0) {
        f.beat = 4;
        F.lineLeft = 0.6;
      }
      if (f.hit >= 0) {
        f.hit += real;
        // vfx-r30: the opened tear holds in colour for TEAR seconds first.
        // Beat three: four black-and-white frames, each held a few frames: a
        // field of shards, one white vertical line, diagonal speed lines, the
        // diagonal split. Then the arena as a line drawing, one beam to the enemy.
        // vfx-r44: a white lance runs up out of the tear at its end.
        if (f.hit - real < TEAR - 0.12 && f.hit >= TEAR - 0.12) {
          c.set(0, 1, 0).applyQuaternion(beam.quaternion);
          at(1.4, u1);
          shapes.streak(u1, u2.copy(u1).addScaledVector(c, 30), 0.35, 0.3, 2);
          shapes.glint(u1, 2.4, 0.25);
          cine.burst(u1, 3.0, 0.3); // vfx-r53: rays round the lance, as the clip goes white
        }
        if (f.hit >= TEAR) f.frames++; // vfx-r30
        let k = f.frames,
          i = 0;
        while (i < INK.length && k > INK[i][1] * qa.stretch) k -= INK[i++][1] * qa.stretch;
        if (f.frames === 0) {
          // vfx-r30: the tear, in colour.
        } else if (i < INK.length) {
          host.frame(INK[i][0], 1);
          if (k === 1) host.cue?.("skyrend-ink", i);
        } else if (!f.drawn) {
          f.drawn = f.hit;
          sketch(0.5);
          shapes.streak(chestAt, at(1.3, u1), 0.2, 0.48, 1.2);
        }
        // Beat four: colour comes back.
        else if (f.hit - f.drawn >= SKETCH_HOLD && F.riftLeft > 0 && asc()) aftermath(); // vfx-r53
        weight = 1 - smooth(f.hit - TEAR - INK_LONGER, 0.75, 1.3); // vfx-r48: later by the longer ink frames // vfx-r30: later by the tear's hold
      }
    }
    if (!playing && f.hit < 0) weight = 0;
    quat.copy(camera.quaternion);
    camera.position.lerp(eye, weight);
    camera.lookAt(look);
    aimed.copy(camera.quaternion);
    camera.quaternion.copy(quat).slerp(aimed, weight);
    if (f.hit < 0 && tc >= 0.32 && tc < 1.12) camera.rotateZ(-0.05 * f.side * weight);
    camera.rotateZ(roll * weight); // vfx-r43
    camera.fov = lerp(camera.fov, fov, weight);
    camera.updateProjectionMatrix();
    // D2: the sky line faces this frame's camera until the cut opens it.
    if (F.lineLeft > 0 && F.beamLeft <= 0) skyLine(0.05);
    if ((f.hit >= 0 && weight <= 0) || (!playing && f.hit < 0) || f.t > 6) {
      if (asc() && f.hit >= 0) aftermath();
      storm.want = 0; // vfx-r30: the sequence is over
      F.fin = null;
      F.move = null;
      if (!host.busy()) hud?.classList.remove("cinematic");
    }
  }

  return { finale };
}
