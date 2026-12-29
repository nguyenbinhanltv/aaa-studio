// HU9 (docs/planning/humanoit.md): the approved picture beside the model, or over it, in Kiểm mesh, Rig, Biểu cảm, Chạy thử
// and Đã xong. Of the eight pictures of step 2 it shows the one of the side the user looks at: the head's four in Biểu cảm
// and for the head mesh, the body's four elsewhere. The figure stands beside it, not under it (../stage.ts, cover).
//   Shift+S (avatar.compare)   beside, or put away; it stays while the steps change. Ảnh answers the key itself: there
//                              it puts the source picture beside the open image, as before (steps/images.ts).
//   avatar.over                over the model: the same frame shows the model drawn flat, exactly from that side
//                              (flat-view.ts), and the picture lies on it. Only on a model that stands as in the picture:
//                              not while a joint is turned or a motion plays; the picture stands beside meanwhile, and says
//                              why. A picture taken of the stage has no flat model: it would show it without the drawing.
//   avatar.overMix {0..1}      from the picture to the model
// The picture is placed by its character's first and last row. The body's pictures have no head (.agents/skills/
// character-images/references/part-contract.md): on a whole figure they go from the top of the neck to the soles, and a
// picture of the head stands beside it only, as nothing says where its chin is. It is a drawing, so no score is shown:
// what does not fit may be the picture.
// "left" is the character's own left, as in the pictures' names: a model that faces +Z has it at +X, so it is seen from
// a camera a quarter turn round towards +X. The side is read from the camera of each picture drawn and costs two sums;
// the page is written only when the side changes. A picture is kept while it can come back, so a turn loads it once.
//   __studio.avatar.beside()   what is shown, plain values
import { t } from "../../lang";
import * as T from "three";
import { pictureSharp } from "../../../../packages/renderer/covered";
import { renderHooks } from "../../renderhooks";
import { button, offWhy } from "../../ui/button";
import { part } from "../../ui/chunks";
import { onTheme } from "../../ui/theme";
import { commands } from "../../ui/commands";
import { h } from "../../ui/dom";
import { pressed } from "../../ui/field";
import { offer } from "../../ui/palette";
import { slider } from "../../ui/slider";
import { computed, effect, signal, type Read } from "../../ui/store";
import { tokenColour } from "../../ui/token-colour";
import type { Character, Early } from "../api";
import type { avatarStage } from "../stage";
import type { Place } from "../steps";
import { characterIn, drawFlat, reachOf, shareOf, type Share } from "./flat-view";
import { IMAGE_KEYS, IMAGE_NAMES, VIEW_NAMES, type ImageKey } from "./marks";

type Assembly = () => { pictures: Record<string, { url: string }>; solid: Model["solid"] };
const measurements = part(() => import("./measure"));

/** What a step shows on the spot. */
export interface Model {
  /** The pictures it is compared with: the head's or the body's. */
  kind(): "head" | "body";
  /** How far it is turned (rad) from facing +Z. */
  turn?(): number;
  /** What a picture can lie over: the model, and the bone its head hangs on when it is a whole figure. Null while it is read. */
  solid(): { root: T.Object3D; head?: T.Object3D | null } | null;
  /** Why the picture can only stand beside it now. */
  off(): string | undefined;
  /** It moves by itself and has parts that sway: it comes to rest a little after it is told to stand still. */
  sways?: boolean;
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

/** Room around the model in the frame: the shares of its height and its width that the frame shows. */
const TALL = 1.12,
  WIDE = 1.06;
/** How far off the flat camera stands (m), and how much it sees before and behind the model. */
const AWAY = 10,
  DEEP = 0.5;
/** A figure that sways is measured again when it stands as told, a frame or two later, and when its hair hangs down (ms). */
const LATER = [50, 1500];
const pct = (v: number) => `${+(v * 100).toFixed(3)}%`;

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
  /** Over the model is what the user wants; it is so while the model stands as in the picture. */
  const wish = signal(false);
  const over = computed(() => shows() && wish() && !model()!.off());
  /** 0 the picture alone, 1 the model alone. */
  const mix = signal(0.5);

  // ---- the command and its button ----------------------------------------------------------------------------------
  const why = () => {
    const v = o.view.peek();
    if (!o.shown.peek()) return t("only in the Character workshop");
    if (!o.chosen.peek() || !v) return t("no character is chosen");
    if (own[v]) return own[v]!.why();
    if (!models[v]) return v === "proportion" ? t("this step has its own pictures beside the model") : t("there is no model in this step");
    if (!o.pictures.peek()) return t("the approved pictures are not read yet");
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
    // Put away, it stands beside again the next time.
    run: () => own[o.view.peek()!]?.run() ?? (on.set(!on.peek()), on.peek() || wish.set(false), on.peek()),
  });
  const whyOver = () => (own[o.view.peek()!] ? t("there is no model in this step") : (why() ?? model.peek()!.off()));
  commands.add(
    {
      id: "avatar.over",
      title: t("Lay the approved picture over the model, or beside it"),
      group: t("Character workshop"),
      also: "compare reference overlay",
      enabled: () => !whyOver(),
      why: whyOver,
      run: () => (wish.set(!over.peek()), on.set(true), wish.peek()),
    },
    {
      id: "avatar.overMix",
      title: t("From the approved picture to the model"),
      group: t("Character workshop"),
      enabled: () => over.peek(),
      why: () => whyOver() ?? (over.peek() ? undefined : t("the picture does not lie over the model")),
      run: (v) => typeof v === "number" && v >= 0 && v <= 1 && (mix.set(v), true),
    },
  );
  offer("avatar.overMix", () => [
    { label: t("The picture"), args: 0 },
    { label: "50%", args: 0.5 },
    { label: t("The model"), args: 1 },
  ]);
  const assembly = signal<Assembly | null>(null);
  let sheet: ReturnType<typeof import("./measure").measurePictures> | undefined;
  let opening = 0;
  const available = computed(() => {
    const step = o.view();
    if (!o.shown() || !o.chosen() || !step) return false;
    if (step === "proportion") return Object.keys(assembly()?.().pictures ?? {}).length > 0;
    return (step === "images" || !!model()) && some();
  });
  const measure = button({ variant: "outline", size: "sm", cmd: "avatar.measure" }, t("Measure"));
  effect(() => {
    measure.hidden = !available();
    o.chosen()?.updatedAt;
    o.view();
    o.pictures();
    opening++;
    sheet?.close();
  });
  onTheme(() => sheet?.draw());
  commands.add({
    id: "avatar.measure", title: t("Landmarks and silhouette"), group: t("Character workshop"),
    enabled: () => available.peek(),
    why: () => available.peek() ? undefined : t("this character has no approved pictures"),
    run: async (args) => {
      if (sheet) return args && typeof args === "object" ? sheet.act(args) : sheet.ready;
      if (args && typeof args === "object" && "op" in args) return false;
      const token = ++opening;
      const { measurePictures } = await measurements();
      const character = o.chosen.peek();
      if (token !== opening || !character || !available.peek()) return false;
      const joined = o.view.peek() === "proportion" && assembly.peek()?.();
      const target: Model | undefined = joined
        ? { kind: () => "body", solid: joined.solid, off: () => undefined }
        : model.peek() ?? undefined;
      const views = joined ? Object.entries(joined.pictures).flatMap(([view, { url }]) =>
        ["front", "side", "back"].includes(view) && url ? [{
          key: "three-" + view, name: view === "side" ? t("Right side") : VIEW_NAMES[view], url, view, match: true,
        }] : []) : IMAGE_KEYS.flatMap((key) => {
          const url = o.pictures.peek()?.[key]?.url;
          const [kind, view] = key.split("-");
          return url ? [{ key, name: IMAGE_NAMES[key], url, view, match: kind === target?.kind() }] : [];
        });
      if (!views.length) return false;
      const rank = (v: (typeof views)[number]) => Number(v.match) * 2 + Number(v.view === side.peek());
      sheet = measurePictures(character.id, views.sort((a, b) => rank(b) - rank(a)), target, () => { sheet = undefined; });
      return sheet.ready;
    },
  });
  const toggle = button({ variant: "outline", size: "sm", cmd: "avatar.compare", attrs: { title: t("Put the approved picture beside the model (Shift+S)") } }, t("Approved picture"));
  const overButton = button({ variant: "outline", size: "sm", cmd: "avatar.over", attrs: { title: t("Lay the picture over the model, drawn flat from the same side") } }, t("Over the model"));
  effect(() => {
    const read = o.pictures(),
      hide = !model() || (!!read && !some());
    if (toggle.hidden !== hide) toggle.hidden = hide;
    if (!hide) offWhy(toggle, read ? undefined : t("the approved pictures are not read yet"));
    pressed(toggle, on());
    if (overButton.hidden === shows()) overButton.hidden = !shows();
    pressed(overButton, over());
    if (shows()) offWhy(overButton, model()!.off());
  });

  // ---- the picture ---------------------------------------------------------------------------------------------------
  const name = h("span");
  const box = h("div", { class: "av-beside-box" });
  const blend = slider({
    label: t("From the approved picture to the model"),
    value: 50,
    say: (v) => t("{n}% model", { n: v }),
    attrs: { data: { cmd: "avatar.overMix" } },
    onInput: (v) => void commands.run("avatar.overMix", v / 100),
  });
  const mixer = h("div", { class: "av-over-mix", hidden: true, data: { hook: "avatar-over-mix" } }, h("span", null, t("The picture")), blend.root, h("span", null, t("The model")));
  /** Why it stands beside and cannot lie over the model, in the slider's place: a button that is off shows no title. */
  const reason = h("p", { class: "av-over-mix", hidden: true, data: { hook: "avatar-over-why" } });
  const figure = h("figure", { class: "av-beside", hidden: true, data: { hook: "avatar-beside" } }, box, h("figcaption", null, name), mixer, reason);
  o.viewport.append(figure);
  o.stage.cover("right", figure);
  /** The pictures shown so far, by address, each with the part of it its character takes: a side seen again needs no
   *  second read. */
  const kept = new Map<string, { img: HTMLImageElement; part: ReturnType<typeof characterIn> | null }>();
  let held: HTMLImageElement | null = null;
  const picture = (k: ImageKey) => {
    const url = o.pictures()?.[k]?.url;
    if (!url) return null;
    let one = kept.get(url);
    if (!one) kept.set(url, (one = { img: h("img", { src: url, alt: "", draggable: "false" }), part: null }));
    return one;
  };
  const say = (s: string) => name.textContent !== s && (name.textContent = s);
  effect(() => {
    const k = key();
    if (figure.hidden === !!k) figure.hidden = !k;
    if (!k) {
      kept.clear();
      held?.remove();
      held = null;
      return;
    }
    const one = picture(k),
      img = one?.img ?? null;
    if (one) place(one, over());
    if (img !== held) {
      held?.remove();
      if (img) box.append(img);
      held = img;
    }
    say(img ? IMAGE_NAMES[k] : t("{name}: no picture", { name: IMAGE_NAMES[k] }));
  });

  // ---- over the model ------------------------------------------------------------------------------------------------
  /** How far the model reaches: measured when a picture is laid over it, as it may have moved since the last time, and once
   *  more at each time of `later`. */
  let reach: (NonNullable<ReturnType<typeof reachOf>> & { root: T.Object3D; later: number[] }) | null = null;
  effect(() => {
    const is = over(),
      off = shows() ? model()!.off() : undefined;
    if (reason.hidden === !!off) reason.hidden = !off;
    if (off) {
      const words = t("Over the model: {why}", { why: off });
      if (reason.textContent !== words) reason.textContent = words;
    }
    if (mixer.hidden === is) mixer.hidden = !is;
    if (!is) reach = null;
    if (is) figure.dataset.over = "";
    else delete figure.dataset.over;
  });
  effect(() => {
    const v = mix();
    box.style.setProperty("--av-picture", String(+(1 - v).toFixed(2)));
    const n = Math.round(v * 100);
    if (blend.value() !== n) blend.set(n);
  });
  /** The frame as a share of the canvas and its shape, read when a size changes. */
  let size: { at: Share; aspect: number } | null = null;
  let canvas: HTMLCanvasElement | null = null;
  const watch = new ResizeObserver(() => void (size = null));
  watch.observe(box);
  watch.observe(o.viewport);
  /** The metres the frame shows from its foot to its top: as many from every side, so a turn changes no scale. */
  const metres = () => {
    const s = reach!.all.getSize(new T.Vector3());
    return Math.max(s.y * TALL, (Math.max(s.x, s.z) * WIDE) / size!.aspect);
  };
  /** Lays a picture on the model: its character's first and last row on the model's top and foot, middle on middle. */
  function place(one: { img: HTMLImageElement; part: ReturnType<typeof characterIn> | null }, is = over.peek()) {
    const s = one.img.style;
    if (!is) return void one.img.removeAttribute("style");
    if (!one.part && one.img.complete && one.img.naturalWidth) one.part = characterIn(one.img);
    if (!one.part) one.img.onload = () => place(one);
    // Not yet known where: not shown somewhere else meanwhile.
    s.visibility = one.part && reach && size ? "" : "hidden";
    if (!one.part || !reach || !size) return;
    const { all, body } = reach,
      p = one.part,
      tall = metres(),
      wide = tall * size.aspect,
      high = (body.max.y - body.min.y) / (p.bottom - p.top),
      broad = (high * one.img.naturalWidth) / one.img.naturalHeight,
      // To the right in the frame: her own left from the front, her back from her left, and so on round.
      off = body.getCenter(new T.Vector3()).sub(all.getCenter(new T.Vector3())),
      right = { front: off.x, left: -off.z, back: -off.x, right: off.z }[side.peek()];
    s.left = pct(0.5 + (right - (broad * (p.left + p.right)) / 2) / wide);
    s.top = pct(0.5 + ((all.min.y + all.max.y) / 2 - body.max.y - high * p.top) / tall);
    s.width = pct(broad / wide);
    s.height = pct(high / tall);
  }
  o.stage.before((renderer) => {
    if (!shows.peek()) return;
    if (!canvas) watch.observe((canvas = renderer.domElement));
    const m = model.peek()!,
      turn = m.turn?.() ?? 0,
      next = sideAt(o.stage.facing() - turn, side.peek());
    if (next !== side.peek()) side.set(next);
    const what = over.peek() ? m.solid() : null;
    if (!what) return void (reach = null);
    const now = performance.now(),
      last = reach?.root === what.root ? reach : null,
      stale = !last || now >= last.later[0];
    if (!stale && size) return;
    if (stale) {
      const r = reachOf(what.root, o.stage.at, turn, what.head);
      reach = r && { ...r, root: what.root, later: last ? last.later.slice(1) : m.sways ? LATER.map((ms) => now + ms) : [] };
    }
    if (!size) {
      const at = shareOf(box, canvas.getBoundingClientRect());
      size = box.clientHeight ? { at, aspect: box.clientWidth / box.clientHeight } : null;
    }
    for (const one of kept.values()) if (one.img === held) place(one);
  });
  const flat = new T.OrthographicCamera();
  const { scene } = o.stage,
    hooks = renderHooks(scene);
  hooks.after("reference.over", (renderer) => {
    if (!over.peek() || !reach || !size || pictureSharp()) return;
    const turn = model.peek()!.turn?.() ?? 0,
      angle = turn + SIDES.indexOf(side.peek()) * QUARTER,
      deep = reach.all.getSize(new T.Vector3()).length() / 2 + DEEP,
      middle = reach.all.getCenter(new T.Vector3()).applyAxisAngle(flat.up, turn).add(o.stage.at),
      shadows = renderer.shadowMap.autoUpdate,
      matrices = scene.matrixWorldAutoUpdate;
    // The same scene under the same lights, so that nothing is compiled for it; its matrices and shadows are the ones of
    // the picture just drawn.
    renderer.shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false;
    try {
      hooks.quiet(() =>
        drawFlat(renderer, (into) =>
          into(size!.at, scene, (aspect) => {
            const tall = metres();
            Object.assign(flat, { left: (-tall * aspect) / 2, right: (tall * aspect) / 2, top: tall / 2, bottom: -tall / 2, near: AWAY - deep, far: AWAY + deep });
            flat.position.set(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(AWAY).add(middle);
            flat.lookAt(middle);
            flat.updateProjectionMatrix();
            flat.updateMatrixWorld();
            return flat;
          }),
        ),
      );
    } finally {
      renderer.shadowMap.autoUpdate = shadows;
      scene.matrixWorldAutoUpdate = matrices;
    }
  });

  /** A picture taken of the stage, with what stands beside the model in its place: the page shows it over the canvas. What
   *  lies over the model stands beside it here, as such a picture has no flat model. */
  async function paintInto(frame: HTMLCanvasElement) {
    const img = held;
    if (!img || !canvas) return frame;
    const s = shareOf(box, canvas.getBoundingClientRect());
    // A side seen for the first time may still be on its way.
    await img.decode().catch(() => {});
    if (!img.naturalWidth) return frame;
    const g = frame.getContext("2d")!,
      [x, y, wide, high] = [s.x * frame.width, s.y * frame.height, s.w * frame.width, s.h * frame.height],
      fit = Math.min(wide / img.naturalWidth, high / img.naturalHeight),
      [w, tall] = [img.naturalWidth * fit, img.naturalHeight * fit];
    g.fillStyle = tokenColour("--st-surface-0");
    g.fillRect(x, y, wide, high);
    g.drawImage(img, x + (wide - w) / 2, y + (high - tall) / 2, w, tall);
    return frame;
  }

  return {
    paintInto,
    /** What the step's model is, or what the step does with the key instead. */
    model: (p: Place, m: Model) => void (models[p] = m),
    own: (p: Place, x: Own) => void (own[p] = x),
    assembly: (read: Assembly) => assembly.set(read),
    /** The buttons, for the head of the step's frame. */
    buttons: h("div", { class: "flex flex-wrap justify-end gap-2" }, overButton, toggle, measure),
    state: () => ({ on: on.peek(), key: key.peek(), side: side.peek(), shown: !figure.hidden, over: over.peek(), mix: mix.peek() }),
  };
}
export type Reference = ReturnType<typeof referencePicture>;
