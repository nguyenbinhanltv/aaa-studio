// The VFX library's "Adjust" (docs/planning/vfx-library.md, V3): an Eteru effect's colours, size, density, turbulence,
// speed and variation (tweaks.ts), in the inspector while the effect is on the stage or in the scene. Each change shows at
// once, goes into the history, and can be taken back one by one, all together, or copied as the engine reads it.
import { t } from "../lang";
import type { VendorEntry } from "./adapters/vendor";
import { COLOURS, isTweaked, keepTweak, NUMBERS, original, tweakOf, type Tweak, type TweakKey } from "./tweaks";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { colorField, numberField } from "../ui/field";
import { commands } from "../ui/commands";
import { history } from "../ui/history";
import { onKept } from "../project/storage";

type NumberKey = Exclude<TweakKey, "colors">;

export function tweakPanel(o: {
  /** The heading's look, from the panel around it. */
  head: string;
  group: string;
  /** The effect plays with these settings from now on. */
  play(e: VendorEntry, tweak: Tweak): void;
  /** The change is made: the slider was let go, the colour chosen, an undo. */
  settled(e: VendorEntry): void;
  toast(text: string): void;
}) {
  let entry: VendorEntry | null = null,
    paint = () => {};
  const rows = h("div"),
    acts = h(
      "div",
      { class: "flex flex-wrap gap-2" },
      button({ variant: "outline", size: "sm", cmd: "lib.tweak.reset", attrs: { class: "w-auto" } }, t("Back to the original")),
      button({ variant: "ghost", size: "sm", cmd: "lib.tweak.copy", attrs: { class: "w-auto" } }, t("Copy the changes")),
    ),
    root = h("div", { class: "vx-tweaks flex flex-col gap-2", role: "group", "aria-label": t("Adjust the effect"), data: { hook: "tweaks" } }, h("h4", { class: o.head }, t("Adjust")), rows, acts);

  function put(e: VendorEntry, tweak: Tweak) {
    o.play(e, keepTweak(e, tweak));
    if (e === entry) paint();
  }
  /** Change `key` (one colour of the three with `at`); without a value it is the original's again. */
  function change(e: VendorEntry, key: TweakKey, value?: number | string, at = 0) {
    const was = tweakOf(e.id);
    let next: Tweak;
    if (key === "colors") {
      const colors = [...(was.colors ?? e.colors!)];
      colors[at] = String(value ?? e.colors![at]);
      next = { ...was, colors };
    } else next = { ...was, [key]: value ?? original(e, key) };
    put(e, next);
    const now = tweakOf(e.id),
      label = key === "colors" ? COLOURS[at] : NUMBERS[key].label;
    const back = (to: Tweak) => () => (put(e, to), o.settled(e));
    history.push({ label, by: "workspace", mergeKey: `lib.tweak:${e.id}:${key}:${at}`, undo: back(was), redo: back(now) });
  }
  const done = (e: VendorEntry) => {
    history.seal();
    o.settled(e);
  };
  /** The controls of one effect, less those that change nothing in it. */
  function build(e: VendorEntry) {
    const now = tweakOf(e.id),
      works = (key: string) => !e.fixed?.includes(key),
      // What is kept is what differs from the original (keepTweak).
      reset = (key: TweakKey, at?: number) => ({
        label: t("Back to the original"),
        cmd: "lib.tweak",
        args: { key, at },
        changed: () => {
          const tw = tweakOf(e.id);
          return key === "colors" ? !!tw.colors && tw.colors[at!] !== e.colors![at!] : tw[key] !== undefined;
        },
        to: () => (key === "colors" ? e.colors![at!] : original(e, key) * (NUMBERS[key].per ?? 1)),
      });
    const wells = COLOURS.map((label, at) => ({ label, at }))
      .filter(({ at }) => works("colors." + at))
      .map(({ label, at }) => ({
        at,
        ...colorField({ label, value: (now.colors ?? e.colors!)[at], reset: reset("colors", at), onInput: (hex) => change(e, "colors", hex, at), onCommit: () => done(e) }),
      }));
    const numbers = (Object.keys(NUMBERS) as NumberKey[]).filter(works).map((key) => {
      const { label, min, max, step, unit, per = 1 } = NUMBERS[key],
        shown = (tw: Tweak) => (tw[key] ?? original(e, key)) * per;
      const f = numberField({ label, min, max, step, unit, value: shown(now), reset: reset(key), hook: "tweak", onInput: (v) => change(e, key, v / per), onCommit: () => done(e) });
      f.root.dataset.setting = key;
      return { root: f.root, set: (tw: Tweak) => f.set(shown(tw)) };
    });
    rows.replaceChildren(...wells.map((w) => w.root), ...numbers.map((n) => n.root));
    paint = () => {
      const tw = tweakOf(e.id);
      for (const w of wells) w.set((tw.colors ?? e.colors!)[w.at]);
      for (const n of numbers) n.set(tw);
      acts.hidden = !isTweaked(e.id);
    };
    paint();
  }
  const changed = () => !!entry && isTweaked(entry.id);
  // An agent, another window or a project that was opened may have changed them. Not while a slider is held: they are its own.
  onKept((name) => {
    if (name !== "effectTweaks" || !entry) return;
    o.play(entry, tweakOf(entry.id));
    paint();
    o.settled(entry);
  });
  commands.add(
    {
      id: "lib.tweak",
      title: t("Change a setting of the effect on the stage"),
      group: o.group,
      enabled: () => !!entry,
      run: (a) => {
        const { key, value, at } = a as { key: TweakKey; value?: number | string; at?: number };
        if (!entry) return;
        history.seal();
        change(entry, key, value, at);
        done(entry);
      },
    },
    {
      id: "lib.tweak.reset",
      title: t("Take back every change to the effect"),
      group: o.group,
      enabled: changed,
      run: () => {
        const e = entry!,
          was = tweakOf(e.id),
          go = (to: Tweak) => () => (put(e, to), o.settled(e));
        go({})();
        history.push({ label: t("Back to the original"), by: "workspace", undo: go(was), redo: go({}) });
      },
    },
    {
      id: "lib.tweak.copy",
      title: t("Copy the changes to the effect"),
      group: o.group,
      enabled: changed,
      run: async () => {
        const text = JSON.stringify({ preset: entry!.preset, ...tweakOf(entry!.id) });
        try {
          await navigator.clipboard.writeText(text);
          o.toast(t("Copied: the preset's number and what you changed."));
        } catch {
          o.toast(t("The browser did not allow copying. What you changed: {text}", { text }));
        }
        return text;
      },
    },
  );
  return {
    root,
    /** Show the controls of `e`; null when none is on the stage or in the scene. */
    show(e: VendorEntry | null) {
      if (e === entry) return paint();
      entry = e;
      if (e) build(e);
      else paint = () => {};
    },
  };
}
