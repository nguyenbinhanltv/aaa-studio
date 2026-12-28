// The sound library's part for sounds on frames (docs/planning/studio-next.md, TL3): the picked sound goes on the clip that
// stands on the stage, at the frame shown, and one that lies there gets its frame and its loudness. The rows of the timeline
// show the same (apps/studio/mount/sounds.ts); what sounds them is player.ts.
import type { Sound } from "../../../packages/project-api/audio";
import { t } from "../lang";
import { nothingStays } from "../motions/last";
import { beginsAt, newId, startOf } from "../project/laid";
import { onlyLook } from "../project/shared";
import { beginsOn, comesWith } from "../project/starts";
import { fpsOf, type Clip } from "../timeline";
import { button, offWhy } from "../ui/button";
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { numberField } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { laidRow } from "../ui/laidrow";
import { every, type Read } from "../ui/store";
import { LOUDEST, PER_CLIP, placedSounds, tooMany, type SoundPlacement } from "./placed";
import { soundStart, soundStep } from "./steps";

/** The clip on the stage, for the sounds that go on it. */
export interface ClipHost {
  item(): string;
  /** The clip on the bar, null while there is none; the frame it is held on, 0 while it plays. */
  clip(): Clip | null;
  frame(): number;
  clips(): readonly Clip[];
  play(name: string): void;
  /** Back to where a sound was asked for: what the button of the message after it is placed says and does. */
  back(): { label: string; run(): void } | null;
  toast(text: string, more?: { action?: { label: string; run(): void } }): () => void;
}

export function onClips(o: ClipHost & { shown: Read<boolean>; own(cleanup: () => void): void; byId: ReadonlyMap<string, Sound>; /** The sound on the page, and its take. */ picked(): { sound: Sound; variant: number } | null; /** Show a take of it; nothing on a clip is changed. */ show(variant: number): void }) {
  /** The placed sound the controls are for, one of the sound on the page. */
  let chosen: string | null = null;
  const all = placedSounds.all;
  const now = () => (chosen ? all().get(chosen) : undefined);
  const gone = () => !now();
  const nameOf = (p: SoundPlacement) => o.byId.get(p.sound)?.label ?? p.sound;
  const clipNamed = (name: string) => o.clips().find((c) => c.name === name);
  const clipWords = (name: string) => clipNamed(name)?.label ?? name;
  /** The take of the page that is the one on the clip; a library may have fewer now. */
  const shownTake = (p: SoundPlacement | undefined) => (p ? Math.min(p.variant ?? 0, (o.byId.get(p.sound)?.variants ?? 1) - 1) : 0);
  const frameOf = (p: SoundPlacement) => startOf(p, fpsOf(clipNamed(p.clip) ?? null));
  const why = () => onlyLook() ?? (o.clip() ? nothingStays() : t("choose a clip first"));

  // ---- Under the sound: put it there, and what the one that lies there has ----
  const put = button({ variant: "secondary", cmd: "sfx.place", attrs: { class: "w-auto max-w-full" } }, icon("plus"), h("span", { class: "truncate" }));
  const out = button({ variant: "outline", cmd: "sfx.unplace", attrs: { class: "w-auto" } }, icon("trash"), t("Take it off the clip"));
  const startAt = h("div", { class: "min-w-72 flex-1" });
  /** The bar tells how long its clip is. */
  let start: { last: number; field: ReturnType<typeof numberField> } | null = null;
  const loud = numberField({ label: t("Loudness here"), hook: "sfx-loud", min: 0, max: LOUDEST * 100, step: 5, unit: "%", value: 100, attrs: { title: t("How loud this one is on its clip; the project's level of the sound holds as well") }, onInput: (v) => void commands.run("sfx.loud", v), onCommit: () => history.seal(), gone });
  const which = h("h3", { class: "m-0 text-sm font-semibold text-fg" });
  const controls = h(
    "div",
    { class: "flex flex-col gap-2", role: "group" },
    h("div", { class: "flex flex-wrap items-center justify-between gap-3" }, which, out),
    h("div", { class: "flex flex-wrap gap-x-6 gap-y-2" }, startAt, h("div", { class: "min-w-72 flex-1" }, loud.root)),
  );
  const root = h("div", { data: { hook: "sfx-onclip" }, class: "flex flex-col gap-3" }, h("div", null, put), controls);
  // ---- In the inspector: every one on the item that stands on the stage ----
  const list = h("div", { data: { hook: "sfx-placed" }, class: "flex flex-col gap-1", role: "group", "aria-label": t("Sounds on the clips of this character") });

  let drawn = "";
  /** Draw again what is another. */
  function draw() {
    const c = o.clip(),
      p = now(),
      mine = [...all()].filter(([, p]) => p.item === o.item()),
      last = p && clipNamed(p.clip),
      key = JSON.stringify([c?.name, o.frame(), why(), chosen, p, mine, o.picked()?.sound.id]);
    if (key === drawn) return;
    drawn = key;
    put.lastElementChild!.textContent = c ? t("Put on frame {n} of {clip}", { n: o.frame(), clip: clipWords(c.name) }) : t("Put on a clip");
    offWhy(put, why());
    controls.hidden = !p;
    if (p) {
      which.textContent = t("On {clip}", { clip: clipWords(p.clip) });
      controls.setAttribute("aria-label", which.textContent);
      const end = last ? Math.max(1, Math.round(last.dur * fpsOf(last)) - 1) : Math.max(60, frameOf(p));
      if (start?.last !== end) {
        start = { last: end, field: numberField({ label: t("Starts at frame"), hook: "sfx-frame", min: 0, max: end, step: 1, value: frameOf(p), onInput: (frame) => void commands.run("sfx.start", frame), onCommit: () => history.seal(), gone }) };
        startAt.replaceChildren(start.field.root);
      }
      start.field.set(frameOf(p));
      loud.set(Math.round(p.level * 100));
      offWhy(out, onlyLook());
    }
    const held = list.contains(document.activeElement);
    list.hidden = !mine.length;
    list.replaceChildren(
      h("h3", null, t("On the clips of this character")),
      ...mine.map(([id, p]) => {
        const label = nameOf(p),
          where = t("{clip}, frame {n}", { clip: clipWords(p.clip), n: frameOf(p) });
        // One on a cut is there while a chain with the cut plays.
        const away = !c || !beginsOn(c, p.clip, startOf(p, fpsOf(c)), fpsOf(c)).length;
        return laidRow({ id, label, title: `${label}: ${where}`, at: !c || comesWith(c, p.clip) ? where : t("frame {n}", { n: frameOf(p) }), away, chosen: id === chosen, cmd: "sfx.placed", out: "sfx.unplace", outSays: t("Take {label} off the clip", { label }) });
      }),
    );
    if (held) (list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? list.querySelector("button") ?? put).focus();
  }

  /** The message about the last one placed: gone with it (taken out, undone). */
  let told: { id: string; close(): void } | null = null;
  o.own(
    placedSounds.on(() => {
      if (told && !all().has(told.id)) told.close(), (told = null);
      if (chosen && !all().has(chosen)) chosen = null;
      draw();
    }),
  );
  o.own(every(o.shown, draw, 200));

  function place() {
    const it = o.picked(),
      clip = o.clip();
    if (!it || !clip || why()) return null;
    const { sound, variant } = it,
      item = o.item(),
      frame = o.frame(),
      // Twice on one frame it would only be louder: the one that lies there is meant.
      twin = [...all()].find(([, p]) => p.item === item && p.clip === clip.name && p.sound === sound.id && (p.variant ?? 0) === variant && frameOf(p) === frame)?.[0];
    if (!twin && tooMany({ item, clip: clip.name })) {
      o.toast(t("At most {n} sounds lie on one clip. Take one out first.", { n: PER_CLIP }));
      return null;
    }
    chosen = twin ?? newId();
    if (!twin) soundStep(chosen, { sound: sound.id, ...(variant && { variant }), item, clip: clip.name, ...beginsAt(item, frame), level: 1 }, { label: t("{label} put on the clip", { label: sound.label }) });
    draw();
    told?.close();
    told = {
      id: chosen,
      close: o.toast(t("{label} is on frame {n} of {clip}. Save the project to keep it.", { label: sound.label, n: frame, clip: clipWords(clip.name) }), {
        action: o.back() ?? { label: t("Open Project"), run: () => void commands.run("project.edit") },
      }),
    };
    return chosen;
  }
  const g = t("SFX library"),
    has = () => !!now() && !onlyLook(),
    change = (more: Partial<SoundPlacement>, label: string, mergeKey: string) => soundStep(chosen!, { ...now()!, ...more }, { label, mergeKey });
  commands.add(
    { id: "sfx.place", title: t("Put the chosen sound on the clip, at the frame shown"), group: g, enabled: () => !!o.picked() && !why(), why: () => (o.picked() ? why() : t("no sound is chosen")), run: place },
    {
      id: "sfx.placed", title: t("Choose a sound on a clip"), group: g, enabled: () => all().size > 0,
      async run(id) {
        const p = all().get(String(id));
        if (!p) return;
        if (p.item === o.item() && p.clip !== o.clip()?.name && clipNamed(p.clip)) o.play(p.clip);
        if (o.byId.has(p.sound)) await commands.run("sfx.pick", p.sound);
        chosen = String(id);
        // Only shown: sfx.variant would write it into a placed sound.
        if (o.picked()?.sound.id === p.sound) o.show(shownTake(p));
        draw();
      },
    },
    { id: "sfx.start", title: t("The frame the chosen sound begins at on its clip"), group: g, enabled: has, run: (n) => change(beginsAt(now()!.item, Math.max(0, Math.round(Number(n)))), t("When the sound plays"), soundStart(chosen!)) },
    { id: "sfx.loud", title: t("How loud the chosen sound is on its clip"), group: g, enabled: has, run: (v) => change({ level: Math.min(LOUDEST, Math.max(0, Number(v) / 100)) }, t("Loudness here"), "sfx.loud:" + chosen) },
    {
      id: "sfx.unplace", title: t("Take a sound off its clip"), group: g, enabled: () => all().size > 0 && !onlyLook(),
      run(id) {
        const at = typeof id === "string" ? id : chosen,
          p = at && all().get(at);
        if (p) soundStep(at, null, { label: t("{label} taken off the clip", { label: nameOf(p) }) });
      },
    },
  );
  return {
    root,
    list,
    draw,
    /** Another sound is on the page: the controls are for one of its own, on the clip that stands there. The take to show. */
    picked(sound: string) {
      if (now()?.sound !== sound) chosen = [...all()].find(([, p]) => p.sound === sound && p.item === o.item() && p.clip === o.clip()?.name)?.[0] ?? null;
      draw();
      return shownTake(now());
    },
    /** Another take of the sound is on the page: the one on the clip has it from now on. */
    variant(n: number) {
      const p = now();
      if (!p || (p.variant ?? 0) === n || !has()) return draw();
      const { variant: _, ...rest } = p;
      soundStep(chosen!, { ...rest, ...(n && { variant: n }) }, { label: t("The sound's take"), mergeKey: "sfx.take:" + chosen });
      history.seal();
    },
  };
}
