// What the camera frames and what stands on the shared stage, taken out of apps/studio/studio.ts (U4.2): the item on
// stage, or the workshop's character or the Phòng tập's stand-in in its place; the floor under it; the target dummy.
import * as T from "three";
import { t } from "../lang";
import type { EnvironmentCapability } from "../../../packages/project-api/environment";
import { drawnSize, viewSize } from "../../../packages/core/view-size"; // Studio v2 L9: the canvas is the viewport cell
import { mode as control } from "../arenas/mode";
import type { avatarStage } from "../avatar/stage";
import { studioCamera, type Subject } from "../camera";
import type { ShellHost } from "../project/host";
import { studioStage } from "../stage";
import { floorFollow } from "../subject";
import { commands } from "../ui/commands";
import type { Cast } from "./cast";
import type { Player } from "./parts";
import type { PlacedEffects } from "./placed";

export function staging(o: {
  host: Pick<ShellHost, "scene" | "canvas" | "lights" | "pos" | "target" | "head" | "hero" | "enemy" | "solo" | "dummy" | "zooms">;
  cast: Pick<Cast, "item" | "isBoss" | "weaponOf" | "own" | "localOn" | "apart" | "stand" | "local" | "playable" | "lift" | "ground">;
  environment: EnvironmentCapability | undefined;
  /** Xưởng nhân vật's spot, the subject while its workspace shows. */
  workshop: { on(): boolean; spot: ReturnType<typeof avatarStage> };
  /** UX13: the Phòng tập shows its stand-in and the item is put away. */
  room(): boolean;
  /** Set up after this: the effect player and the effects placed on the item. */
  effects(): { vfx: Player | null; placed: PlacedEffects | null };
}) {
  const { host, cast, environment, workshop, room } = o;
  const { isBoss, weaponOf, own, localOn, apart, stand, local, playable } = cast;
  /** The target dummy stands in front of the subject. */
  let dummyOn = false,
    // The user's own choice; an entry that needs the target brings it out for itself.
    wanted = false;
  const headAt = new T.Vector3();
  const between = new T.Vector3();
  const stands = {
    /** The ground under the item itself, also with the target dummy beside it. */
    at() {
      if (workshop.on()) return workshop.spot.at;
      if (room()) return host.pos;
      if (weaponOf()) return stand.at;
      if (own()) return own()!.at;
      if (localOn()) return local.at;
      return isBoss() ? host.target : host.pos;
    },
    /** How tall a model in one piece is (m), as its file has it; 0 for any other item. */
    solid: () => (localOn() ? local.size.tall : 0),
  };
  const subject: Subject = {
    get foot() {
      return stands.at();
    },
    get at() {
      // With the target dummy out, the middle of the two.
      const two = dummyOn && !workshop.on() && !room() && !apart() && !isBoss();
      return two ? between.copy(host.pos).lerp(host.target, 0.5) : stands.at();
    },
    head() {
      if (workshop.on()) return workshop.spot.head();
      if (room()) return host.head().getWorldPosition(headAt).y;
      if (weaponOf()) return stand.at.y + stand.size.hilt;
      if (own()) return own()!.head() + 0.06;
      if (localOn()) return local.head();
      if (isBoss()) return host.target.y + 2;
      // The fighter's head anchor (the stand-in's is the middle of its head).
      return host.head().getWorldPosition(headAt).y;
    },
    box() {
      if (workshop.on()) return { low: workshop.spot.at.y, high: workshop.spot.at.y + workshop.spot.top(), wide: workshop.spot.size.wide };
      if (room()) return { low: 0, high: 1.8, wide: 1.2 };
      if (weaponOf()) return { low: stand.at.y + 0.2, high: stand.at.y + stand.size.tall, wide: stand.size.wide };
      const o = own();
      if (o) return { low: o.at.y, high: o.at.y + o.top(), wide: o.size.wide };
      if (localOn()) return { low: local.at.y, high: local.at.y + local.size.tall + 0.05, wide: local.size.wide };
      const [low, high, wide] = cast.item.box;
      // With the target dummy out, stand back to see both.
      return dummyOn && !isBoss() ? { low: low - 0.5, high: high + 0.9, wide: 4.4 } : { low, high, wide };
    },
    near: () => (isBoss() && !room() ? 2.6 : 0.95),
    elevation: () => (room() ? 0 : (own()?.elevation() ?? 0)),
    closeUp: () => (room() ? undefined : own()?.closeUp()),
    // Studio v3 N1: "Xoay" on a weapon turns its turntable, not the camera.
    turn: (dt) => !room() && !!weaponOf() && stage.book.kit.turntable.turn(dt),
    facing: () => {
      if (workshop.on()) return 0;
      if (room()) return host.hero.rotation.y;
      if (own()) return own()!.elevation() ? -0.35 : 0;
      if (apart()) return 0;
      if (isBoss()) return host.enemy.rotation.y;
      // With the dummy out, three-quarter on: it stands in front of her.
      return host.hero.rotation.y + (dummyOn ? 1.15 : 0);
    },
    front: () => {
      if (workshop.on()) return 0;
      if (room()) return host.hero.rotation.y;
      // A weapon as its turntable has turned it.
      if (weaponOf()) return stand.holder.rotation.y;
      if (apart()) return 0;
      return (isBoss() ? host.enemy : host.hero).rotation.y;
    },
  };
  /** Why the picture has perspective now, also when it is asked for without; "" when it need not. The points of an effect
   *  are as large as they are near, whatever the lens: from 24 times as far they would shrink. */
  function bent() {
    if (!host.zooms) return t("the stage of this project is always drawn with perspective");
    // The item behind the workshop, with its effects, is put away.
    if (workshop.on()) return "";
    const { vfx, placed } = o.effects(),
      src = vfx?.state()?.src;
    return (src && !src.startsWith("clip:")) || placed?.api.placed().some((p) => p.here) ? t("an effect plays, and it is drawn right only with perspective") : "";
  }
  // The subject fills the picture: the canvas, or while fixed steps run or hold the fixed 16:9 frame (apps/studio/replay.ts).
  const cam = studioCamera(host.canvas, subject, drawnSize, viewSize, bent),
    stage = studioStage(host.scene, host.lights, environment);
  // The same from the keyboard, with the focus on the picture (ui/shell.ts) or on nothing: turning, the camera goes the
  // arrow's way; moving, the picture does, as under the mouse, by a tenth of its height. Where the picture does not show (a
  // page over it, an effect's room, the fight) the keys pass on.
  for (const [id, title, key, run] of [
    ["left", t("Turn the view to the left"), "Ctrl+Shift+ArrowLeft", () => cam.step(-1, 0, 0)],
    ["right", t("Turn the view to the right"), "Ctrl+Shift+ArrowRight", () => cam.step(1, 0, 0)],
    ["up", t("Look more from above"), "Ctrl+Shift+ArrowUp", () => cam.step(0, 1, 0)],
    ["down", t("Look more from below"), "Ctrl+Shift+ArrowDown", () => cam.step(0, -1, 0)],
    ["closer", t("Move the view closer"), "Ctrl+ArrowUp", () => cam.step(0, 0, -1)],
    ["away", t("Move the view away"), "Ctrl+ArrowDown", () => cam.step(0, 0, 1)],
    ["move.left", t("Move the picture to the left"), "Alt+Shift+ArrowLeft", () => cam.pan(-0.1, 0)],
    ["move.right", t("Move the picture to the right"), "Alt+Shift+ArrowRight", () => cam.pan(0.1, 0)],
    ["move.up", t("Move the picture up"), "Alt+Shift+ArrowUp", () => cam.pan(0, -0.1)],
    ["move.down", t("Move the picture down"), "Alt+Shift+ArrowDown", () => cam.pan(0, 0.1)],
  ] as const)
    commands.add({
      id: "camera." + id,
      title,
      group: t("Camera"),
      keys: [key],
      scope: "viewport",
      repeat: true,
      enabled: () => !!document.getElementById("st-picture")?.checkVisibility(),
      why: () => t("the stage does not show here"),
      run,
    });
  // A screen reader meets the picture in the shell's cell, with its name and its keys.
  host.canvas.setAttribute("aria-hidden", "true");
  // U2.8: the stage floor under a stand whose clip travels (Tại chỗ off, or a recording of Chuyển động); clean() says
  // where it put the floor, each frame moves it after the root (apps/studio/subject.ts).
  const follow = floorFollow((at) => stage.book.kit.place(at, -0.004));
  let weaponShown = false;
  /** Show only what the item needs: nothing else stands in the background. */
  function clean() {
    if (control.captured && (room() || playable.has(cast.item.id))) {
      stage.spot(null, 0, null, stand.size.wide);
      follow.reset(null);
      return;
    }
    const bare = stage.mode === "studio",
      w = apart();
    // Round A3: Xưởng nhân vật stands on its own spot, high above the fighters as a weapon does in Sáng.
    if (workshop.on()) {
      workshop.spot.lift(bare ? 300 : 0);
      stage.spot(workshop.spot.at, -0.004, null, workshop.spot.size.wide);
      workshop.spot.ground(!stage.book.current.ownGround);
      follow.reset(null);
      return;
    }
    if (room()) {
      host.solo(bare);
      if (weaponShown) cam.cut();
      stage.spot(null, 0, null, 1.2);
      follow.reset(null);
      weaponShown = false;
      return;
    }
    host.solo((bare && !isBoss() && !dummyOn) || (bare && w));
    // High above the turntable, so nobody stands behind a weapon.
    const y = bare ? 300 : 0;
    // A weapon's stage is far from the fighters': cut, do not fly there.
    if (w !== weaponShown || (w && stand.at.y !== y)) cam.cut();
    if (w) cast.lift(y);
    // Studio v3 N1: the shared stage's floor goes with the subject: a weapon on the turntable, a VRM character or a
    // local model over the disc of its own (4 mm up, so the stage reads the same behind every item); the fighters at the
    // middle. The stage's floor is dark in both modes.
    const disc = !!own() || localOn();
    stage.spot(w ? subject.at : null, disc ? -0.004 : 0, weaponOf() ? stand.holder : null, stand.size.wide);
    // U2.8: from here the floor follows a stand's root while its clip travels.
    follow.reset(disc ? subject.at : null);
    cast.ground(!stage.book.current.ownGround);
    weaponShown = w;
  }
  const dummy = {
    get on() {
      return dummyOn;
    },
    /** The user's own choice. */
    get wanted() {
      return wanted;
    },
    set(on: boolean) {
      if (on === dummyOn) return;
      dummyOn = on;
      host.dummy(on);
      clean();
    },
    want(on: boolean) {
      wanted = on;
      dummy.set(on);
    },
    /** Another item came on stage: out again when the user wants it, never beside the boss. The caller cleans up. */
    follow() {
      dummyOn = wanted && !isBoss();
      if (!isBoss()) host.dummy(dummyOn);
    },
    /** The project put the target out itself (its probe move). */
    placed() {
      if (dummyOn) return;
      dummyOn = true;
      clean();
    },
  };
  return {
    cam,
    stage,
    subject,
    stands,
    /** Each frame, with the root where it stands (null: it does not travel): the floor follows it. */
    floor: follow.frame,
    clean,
    dummy,
  };
}
