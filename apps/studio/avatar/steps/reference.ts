// HU9 (docs/planning/humanoit.md): the approved picture beside the model, in Kiểm mesh, Rig, Biểu cảm, Chạy thử and Đã
// xong. Of the eight pictures of step 2 it shows the one of the side the user looks at: the head's four in Biểu cảm and
// for the head mesh, the body's four elsewhere. The figure stands beside it, not under it (../stage.ts, cover).
//   Shift+S (avatar.compare)   beside, or put away; it stays while the steps change. Ảnh answers the key itself: there
//                              it puts the source picture beside the open image, as before (steps/images.ts).
// "left" is the character's own left, as in the pictures' names: a model that faces +Z has it at +X, so it is seen from
// a camera a quarter turn round towards +X. The side is read from the camera of each picture drawn and costs two sums;
// the page is written only when the side changes. A picture is kept while it can come back, so a turn loads it once.
//   __studio.avatar.beside()   what is shown, plain values
import { t } from "../../lang";
import { button } from "../../ui/button";
import { commands } from "../../ui/commands";
import { h } from "../../ui/dom";
import { pressed } from "../../ui/field";
import { computed, effect, signal, type Read } from "../../ui/store";
import type { Character, Early } from "../api";
import type { avatarStage } from "../stage";
import type { Place } from "../steps";
import { IMAGE_NAMES, type ImageKey } from "./marks";

/** What a step shows on the spot: the head or the whole body, and how far it is turned (rad) from facing +Z. */
export interface Model {
  kind(): "head" | "body";
  turn?(): number;
}
/** A step that puts something else beside by the same key. */
export interface Own {
  why(): string | undefined;
  run(): boolean;
}
const SIDES = ["front", "left", "back", "right"] as const;
export type Side = (typeof SIDES)[number];

const QUARTER = Math.PI / 2;
/** How far past the middle between two sides the view goes before the picture changes: standing there it does not flicker. */
const HOLD = 0.07;
/** The angle in -π..π. */
const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** The side seen from `angle` (rad, from the model's front towards its own left), where `now` was seen before. */
export function sideAt(angle: number, now: Side): Side {
  if (Math.abs(wrap(angle - SIDES.indexOf(now) * QUARTER)) < QUARTER / 2 + HOLD) return now;
  return SIDES[((Math.round(angle / QUARTER) % 4) + 4) % 4];
}

export function referencePicture(o: {
  shown: Read<boolean>;
  chosen: Read<Character | null>;
  view: Read<Place | null>;
  pictures: Read<Early["images"] | null>;
  stage: ReturnType<typeof avatarStage>;
  viewport: HTMLElement;
}) {
  const models: Partial<Record<Place, Model>> = {},
    own: Partial<Record<Place, Own>> = {};
  const on = signal(false);
  const side = signal<Side>("front");
  /** The step on view shows a model that the pictures are of. */
  const model = computed(() => (o.shown() && o.chosen() ? (models[o.view()!] ?? null) : null));
  const some = computed(() => Object.values(o.pictures() ?? {}).some(Boolean));
  const shows = computed(() => on() && !!model() && some());
  const key = computed(() => (shows() ? (`${model()!.kind()}-${side()}` as ImageKey) : null));

  o.stage.before(() => {
    if (!shows.peek()) return;
    const next = sideAt(o.stage.facing() - (model.peek()!.turn?.() ?? 0), side.peek());
    if (next !== side.peek()) side.set(next);
  });

  // ---- the command and its button ----------------------------------------------------------------------------------
  const why = () => {
    const v = o.view.peek();
    if (!o.shown.peek()) return t("only in the Character workshop");
    if (!o.chosen.peek() || !v) return t("no character is chosen");
    if (own[v]) return own[v]!.why();
    if (!models[v]) return v === "proportion" ? t("this step has its own pictures beside the model") : t("there is no model in this step");
    return some.peek() ? undefined : t("this character has no approved pictures");
  };
  commands.add({
    id: "avatar.compare",
    title: t("Put the picture to compare with beside, or put it away"),
    group: t("Character workshop"),
    keys: ["Shift+S"],
    also: "approved reference source",
    enabled: () => !why(),
    why,
    run: () => own[o.view.peek()!]?.run() ?? (on.set(!on.peek()), on.peek()),
  });
  const toggle = button({ variant: "outline", size: "sm", cmd: "avatar.compare", attrs: { title: t("Put the approved picture beside the model (Shift+S)") } }, t("Approved picture"));
  effect(() => {
    const hide = !model() || !some();
    if (toggle.hidden !== hide) toggle.hidden = hide;
    pressed(toggle, on());
  });

  // ---- the picture ---------------------------------------------------------------------------------------------------
  const name = h("span");
  const figure = h("figure", { class: "av-beside", hidden: true, data: { hook: "avatar-beside" } }, h("figcaption", null, name));
  o.viewport.append(figure);
  o.stage.cover("right", figure);
  /** The pictures shown so far, by address: a side seen again needs no second read. */
  const kept = new Map<string, HTMLImageElement>();
  let now: HTMLImageElement | null = null;
  const picture = (k: ImageKey) => {
    const url = o.pictures()?.[k]?.url;
    if (!url) return null;
    let img = kept.get(url);
    if (!img) kept.set(url, (img = h("img", { src: url, alt: "", draggable: "false" })));
    return img;
  };
  const say = (s: string) => name.textContent !== s && (name.textContent = s);
  effect(() => {
    const k = key();
    if (figure.hidden === !!k) figure.hidden = !k;
    if (!k) {
      kept.clear();
      now?.remove();
      now = null;
      return;
    }
    const img = picture(k);
    if (img !== now) {
      now?.remove();
      if (img) figure.prepend(img);
      now = img;
    }
    say(img ? IMAGE_NAMES[k] : t("{name}: no picture", { name: IMAGE_NAMES[k] }));
  });

  return {
    /** What the step's model is, or what the step does with the key instead. */
    model: (p: Place, m: Model) => void (models[p] = m),
    own: (p: Place, x: Own) => void (own[p] = x),
    /** The button, for the head of the step's frame. */
    toggle,
    state: () => ({ on: on.peek(), key: key.peek(), side: side.peek(), shown: !figure.hidden }),
  };
}
export type Reference = ReturnType<typeof referencePicture>;
