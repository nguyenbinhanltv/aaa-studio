// The measuring tools of what plays: Chuyển động, Shader and Số đo, each in its tab; taken out of apps/studio/studio.ts (U4.2).
import type { Object3D, Vector3 } from "three";
import { isGround, shareOf } from "../characters/model";
import { PARTS, partView, type Part } from "../closeup";
import { t } from "../lang";
import { studioMeasure } from "../measure";
import { clipTitle, studioMotion } from "../motion";
import type { ShellHost } from "../project/host";
import type { studioRefVideo } from "../refvideo";
import { studioShaderLab } from "../shaderlab";
import type { subjects } from "../subject";
import { commands } from "../ui/commands";
import { offer } from "../ui/palette";
import type { Read } from "../ui/store";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Panes } from "./panes";
import type { Camera, Player, Stage, Timeline } from "./parts";
import { surroundedByDark } from "../../../packages/project-api/environment";

/** The bar for what reads clips frame by frame (apps/studio/posed.ts): it stands still meanwhile, and holds a clip at a time. */
export const heldBar = (measured: Pick<ReturnType<typeof subjects>, "now">, bar: () => Timeline, hush: (on: boolean) => void) => ({
  still: () => bar().still,
  hold() {
    const tl = bar(),
      ran = !tl.stopped,
      here = () => `${tl.clip} ${tl.at().t?.toFixed(3)}`;
    tl.stop(true);
    // One that ran out stands on its last frame meanwhile, and runs out again.
    if (tl.current && measured.now().name !== tl.clip) tl.seek(tl.current.dur);
    const was = here();
    hush(true);
    // Another clip chosen meanwhile, or another frame of this one, stays as it was asked for.
    return () => {
      hush(false);
      if (ran && here() === was) tl.stop(false);
    };
  },
  go(clip: string, t: number) {
    const tl = bar();
    return tl.pick(clip) && (tl.seek(t), true);
  },
});

/** The parts of the scene that are the item on stage: a weapon's stand, a character's or a model's without the disc under
 *  it, the boss's group, else the fighter's. */
export function itemParts(cast: Pick<Cast, "own" | "weaponOf" | "localOn" | "isBoss" | "stand" | "local" | "floors">, host: Pick<ShellHost, "enemy" | "hero">): Object3D[] {
  const at = cast.weaponOf() ? cast.stand.holder : (cast.own()?.holder ?? (cast.localOn() ? cast.local.holder : cast.isBoss() ? host.enemy : host.hero));
  return cast.floors.has(at) ? at.children.filter((o) => !isGround(o)) : [at];
}

export function labTools(o: {
  panes: Panes;
  host: Pick<ShellHost, "scene" | "canvas" | "enemy" | "hero">;
  cast: Pick<Cast, "item" | "own" | "weaponOf" | "localOn" | "isBoss" | "stand" | "local" | "floors">;
  stage: Pick<Stage, "mode" | "key" | "arena">;
  cam: Pick<Camera, "close">;
  /** The item itself, also with the target dummy beside it: the ground under it, and how tall it is without a skin. */
  stands: { at(): Vector3; solid(): number };
  playback: ReturnType<typeof subjects>;
  moves: Moves;
  shell: HTMLElement;
  /** Set up after these: the bar, the effect player and the reference video. */
  tl(): Timeline | null;
  vfx(): Player | null;
  ref(): ReturnType<typeof studioRefVideo> | null;
  setArena(key: string): boolean;
  /** Nhân vật shows. */
  inCharacter: Read<boolean>;
  /** The project makes no sound as long as anybody asks for that. */
  hush(on: boolean): void;
}) {
  const { host, cast, stage, playback: measured, moves } = o;
  const motion = studioMotion(host.scene, o.panes.lab("motion"), {
    root: (out) => measured.root(out),
    feet: () => measured.feet(),
    taken: () => measured.taken(),
    now: () => measured.now(),
    effect: () => !!o.vfx()?.now(),
    clips: () => measured.clips(),
    clip: () => o.tl()?.current ?? null,
    shown: o.panes.shown("motion"),
    item: () => cast.item.id,
    borrowed: () => measured.borrowed(),
    arms: () => measured.arms(),
    subject: () => measured.current(),
    lender: () => measured,
    ...heldBar(measured, () => o.tl()!, o.hush),
    near: (v) => o.cam.close(v),
  });
  // "Close to" in the camera's list and Ctrl+K: an arm, a hand or the feet of the item on stage as it stands now. The Phòng tập and
  // the workshop show someone else, and the item's bones wait behind the scene.
  const away = () => ["arena", "charakuru"].includes(o.shell.dataset.ws ?? "") || !document.getElementById("st-picture")?.checkVisibility(),
    partOf = (id: Part) => (away() ? null : partView(id, measured)),
    parts = () => PARTS.filter((p) => partOf(p.id));
  offer("camera.closeTo", () => parts().map((p) => ({ args: p.id, label: p.label })));
  commands.add({
    id: "camera.closeTo",
    title: t("Close to"),
    group: t("Camera"),
    enabled: () => parts().length > 0,
    why: () => (away() ? t("the stage does not show here") : t("this item has no arms, hands or feet that are known by name")),
    run(id) {
      const at = partOf(id as Part);
      // From the side the user looks from.
      if (at) o.cam.close({ point: at.point, far: at.far });
      return !!at;
    },
  });
  const shader = studioShaderLab(host.scene, o.panes.lab("shader"), {
    shown: o.panes.shown("shader"),
    actor: () => {
      const stand = cast.own();
      if (!stand || !("lookVersion" in stand) || !stand.vrm) return null;
      const revision = stand.lookVersion();
      return revision ? { id: cast.item.id, vrm: stand.vrm, revision } : null;
    },
    // Held: the bar is stopped, or "back to frame N" has the fight.
    held: () => !!o.tl()?.clip && (o.tl()!.stopped || o.vfx()?.api.held() !== null),
    playing: () => !!o.tl()?.clip,
    item: () => itemParts(cast, host),
    ofItem: o.inCharacter,
    drawn: shareOf,
    open: () => void commands.run("ui.show", "tab:shader"),
    where: () => `${cast.item.id}|${o.tl()?.clip}|${measured.now().t?.toFixed(3)}|${o.vfx()?.api.held() ?? ""}`,
  });
  // Ruler in character heights, a measuring line, coverage and lifetime against the reference video (plan C2).
  const title = (name: string) => name && clipTitle(measured.hidden(name) ?? { name });
  const measure = studioMeasure(host.scene, host.canvas, o.panes.lab("measure"), o.shell, {
    ...o.stands,
    key: () => cast.item.id,
    now: () => measured.now(),
    title,
    chosen: () => moves.last?.name ?? title(o.tl()?.clip ?? ""),
    none: () => (moves.last || measured.clips().length ? "" : t("This item has no clip to measure")),
    shown: o.panes.shown("measure"),
    again() {
      if (moves.last) {
        moves.once();
        moves.fresh(moves.last);
        return true;
      }
      const tl = o.tl();
      return !!tl?.clip && tl.pick(tl.clip);
    },
    ref: () => o.ref()?.info() ?? null,
    setRefTall: (px) => o.ref()?.setTall(px),
    // Studio v3 N1: the shared stage's Tối mode is the dark backdrop the coverage needs (the old arena still counts).
    // A move with effects brings a dark sky of its own, whatever the stage is in.
    dark: () => stage.mode === "arena" || stage.key === "neutral-grid:dark" || surroundedByDark(host.scene),
    goDark: () => (stage.arena === "neutral-grid" ? commands.run("arena.ground", "dark") : o.setArena("neutral-grid:dark")),
  });
  return { motion, shader, measure };
}
