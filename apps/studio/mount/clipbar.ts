// The clip on the bar: Soi clip, the timeline with its transport, and the dock's lanes; taken out of
// apps/studio/studio.ts (U4.2).
import type * as T from "three";
import type { CharacterBook } from "../characters/registry";
import { studioInspect } from "../inspect";
import { t } from "../lang";
import type { studioMotion } from "../motion";
import { nothingStays } from "../motions/last";
import type { ShellHost } from "../project/host";
import { isPicture, references } from "../project/references";
import { onlyLook } from "../project/shared";
import type { subjects } from "../subject";
import { timeline } from "../timeline";
import { commands } from "../ui/commands";
import type { BarHost } from "../ui/bars";
import { button, offWhy } from "../ui/button";
import { icon } from "../ui/icons";
import { timelineLanes } from "../ui/lanes";
import { effect } from "../ui/store";
import type { Cast } from "./cast";
import type { MotionBench } from "./motions";
import type { Panes } from "./panes";
import type { Shell, Timeline } from "./parts";

export type ClipBar = ReturnType<typeof clipBar>;

export function clipBar(o: {
  sh: Pick<Shell, "ws" | "tabs">;
  panes: Panes;
  host: Pick<ShellHost, "scene" | "rate">;
  cast: Pick<Cast, "item" | "local" | "own" | "missing">;
  book: CharacterBook;
  playback: ReturnType<typeof subjects>;
  motion: ReturnType<typeof studioMotion>;
  bones(): T.Bone[];
  giveBack(): void;
  /** Where the clip list goes, and the transport. */
  list: HTMLElement;
  transport: HTMLElement;
  /** The effects placed on the clip (apps/studio/mount/placed.ts), in a project that declares the effect library. */
  effects?: BarHost;
  /** That library opens here. */
  library: boolean;
  /** The sounds placed on it (apps/studio/mount/sounds.ts), in a project with a sound library. */
  sounds?: BarHost;
  /** The motions of the character (apps/studio/mount/motions.ts). */
  motions: Pick<MotionBench, "add" | "card" | "menu" | "given" | "editLanes">;
}) {
  const { sh, host, cast, book, playback: measured, motion } = o;
  /** The item's file is read: what it has no clip or bone of now, it never has. */
  const whole = () => cast.own()?.ready ?? true;
  /** Its file did not come: neither its clips nor its bones will. */
  const lost = () => !!cast.missing();
  /** Why there is no clip to choose, once that is known. */
  const noClip = () => (measured.clips().length ? "" : lost() ? t("Its clips are in its file, which did not load.") : whole() ? t("This item has no clip.") : "");
  const insp = studioInspect(sh.tabs.inspector.pane("clip"), {
    scene: host.scene,
    tl: () => tl,
    item: () => cast.item.id,
    key: () => cast.item.id,
    entry: () => book.characterOf(cast.item.id) ?? cast.local.entry(cast.item.id),
    clips: () => measured.clips(),
    whole,
    lost,
    bones: () => o.bones(),
    rate: host.rate,
    giveBack: o.giveBack,
    now: () => measured.now(),
    motion,
    shown: o.panes.shown("clip"),
    book: book.characters,
    card: o.motions.card,
  });
  // U2.1: the subject answers the bar (apps/studio/subject.ts), the six-way branch on the item kind is gone.
  const tl: Timeline = timeline(
    {
      clips: () => measured.clips(),
      whole,
      lost,
      hidden: (name: string) => measured.hidden(name),
      reference(clip: string) {
        const has = references.of({ item: cast.item.id, clip });
        return has && (isPicture(has) ? "picture" : "video");
      },
      play: (name: string) => measured.play(name),
      now: () => measured.now(),
      seek: (t: number) => measured.seek(t),
      rate: (r?: number) => measured.rate(r),
      inPlace: (on: boolean) => measured.inPlace(on),
      motions: o.motions,
      other: () => (sh.ws.peek() === "sfx" && commands.has("sfx.toggle") ? () => void commands.run("sfx.toggle") : null),
    },
    o.list,
    o.transport,
  );
  // A clip got a reference, or lost its own: the list marks it.
  let marks = references.marks.peek();
  effect(() => {
    if (marks !== (marks = references.marks())) tl.refresh();
  });
  const add = (cmd: string, says: string) => {
    const b = button({ variant: "outline", size: "sm", cmd, attrs: { class: "w-auto" } }, icon("plus"), says);
    effect(() => offWhy(b, nothingStays()));
    return b;
  };
  const lanes = timelineLanes(sh.tabs.dock.pane("timeline"), {
    clip: () => tl.current ?? null,
    t: () => {
      const n = tl.at();
      return tl.clip === n.name ? n.t : undefined;
    },
    seek: (t) => tl.seek(t),
    shown: o.panes.shown("timeline"),
    editing: o.motions.editLanes,
    feet: () => insp.feet() ?? null,
    none: noClip,
    laid: [
      ...(o.effects ? [{ ...o.effects, add: o.library ? add("time.effect", t("Put an effect here")) : undefined }] : []),
      ...(o.sounds ? [{ ...o.sounds, add: onlyLook() ? undefined : add("time.sound", t("Put a sound here")) }] : []),
    ],
  });
  return { insp, tl, lanes };
}
