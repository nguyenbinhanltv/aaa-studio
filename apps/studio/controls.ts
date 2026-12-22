// The project's controls (packages/project-api/controls.ts, docs/architecture/overview.md#project-api) as the Studio's
// own elements and commands. Each control gets an element built here in the place it names (the Cảnh layer, the Phòng
// tập's browser, the Âm thanh layer) and, unless it is a slider, a command with the project's id and title. A switch or
// a choice with an undo name leaves an undo step; the link fields `bloom` and `q` (apps/studio/state.ts) read and set
// the control that carries them. The Studio never looks into the project's page: it reads the control's get() again
// whenever the project says something changed (watch). Without the capability there is no element and no command, and
// the link fields keep their defaults.
import type { ChoiceControl, Control, ControlPlace, ControlsCapability, ToggleControl } from "../../packages/project-api";
import type { Command } from "./ui/commands";
import { fire } from "./ui/commands";
import { button } from "./ui/button";
import { h } from "./ui/dom";
import { numberField, pressed } from "./ui/field";
import { history } from "./ui/history";

type Link = "bloom" | "q";
const isButton = (c: Control) => c.kind === "action" || c.kind === "choice" || (c.kind === "toggle" && c.look !== "check");

export function projectControls(cap: ControlsCapability | undefined) {
  const list = cap?.list ?? [];
  const paints: (() => void)[] = [];
  const paint = () => {
    for (const p of paints) p();
  };
  const text = (c: ToggleControl, on: boolean) => (typeof c.label === "function" ? c.label(on) : c.label);
  const choiceText = (c: ChoiceControl) => c.options.find((o) => o.value === c.get())?.label ?? c.get();
  const put = (el: HTMLElement, t: string) => {
    if (el.textContent !== t) el.textContent = t;
  };

  function element(c: Control): HTMLElement {
    if (c.kind === "action") {
      const b = button(
        { variant: "outline", size: "sm", cmd: c.command.id, attrs: { id: c.id, title: c.hint } },
        c.label,
        ...(c.key ? [h("kbd", null, c.key)] : []),
      );
      const on = c.pressed;
      if (on) paints.push(() => pressed(b, on()));
      return b;
    }
    if (c.kind === "toggle" && c.look === "check") {
      const box = h("input", { type: "checkbox", id: c.id, data: { cmd: c.command.id } });
      box.onchange = () => void fire(c.command.id, box.checked);
      paints.push(() => {
        if (box.checked !== c.get()) box.checked = c.get();
      });
      return h("label", { data: { hook: "control-check" }, class: "st-ctl-check flex min-h-6 items-center gap-1.5 text-xs text-fg", title: c.hint }, box, text(c, true));
    }
    if (c.kind === "toggle") {
      const b = button({ ...(c.look === "button" ? { variant: "secondary", size: "sm" } : { variant: "bare" }), cmd: c.command.id, attrs: { id: c.id, title: c.hint } }, text(c, c.get()));
      paints.push(() => {
        const on = c.get();
        put(b, text(c, on));
        if (c.look === "switch") pressed(b, on);
      });
      return b;
    }
    if (c.kind === "choice") {
      const b = button({ variant: "bare", cmd: c.command.id, attrs: { id: c.id, title: c.hint } }, choiceText(c));
      paints.push(() => put(b, choiceText(c)));
      return b;
    }
    // UX12: the kit's slider with a number to type.
    const level = numberField({ label: c.label, min: c.min, max: c.max, step: c.step ?? 1, unit: c.unit, value: c.get(), hook: "control-range", class: "ui-numfield st-ctl-range [&>.ui-label]:basis-[72px]", attrs: { title: c.hint, data: { ctl: c.id } }, onInput: (v) => (c.set(v), paint()) });
    paints.push(() => {
      const v = c.get();
      if (v !== level.value()) level.set(v);
    });
    return level.root;
  }

  /** A place's elements: buttons side by side in rows of chips, a checkbox or a slider a row each, under the place's
   *  heading (a fold) when the project gives one, with its status line last. */
  function place(where: ControlPlace, o: { chips?: boolean } = {}): HTMLElement[] {
    const out: HTMLElement[] = [];
    let row: HTMLElement | null = null;
    for (const c of list) {
      if (c.place !== where) continue;
      const el = element(c);
      if (o.chips && isButton(c)) {
        if (!row) out.push((row = h("div", { class: "chips" })));
        row.append(el);
      } else {
        row = null;
        out.push(el);
      }
    }
    const status = cap?.status?.[where];
    if (status) {
      const line = h("div", { class: "st-ctl-status truncate pt-0.5 pb-1 text-xs text-dim" });
      paints.push(() => put(line, status()));
      out.push(line);
    }
    const heading = cap?.heading?.[where];
    paint();
    return heading && out.length ? [h("details", { class: "st-ctl-group" }, h("summary", null, heading), ...out)] : out;
  }

  const step = (c: { undo?: string }, undo: () => void, redo: () => void) => {
    // U4.4: a project setting is the workspace's whatever the item; it is set back to its value, not pressed again.
    if (c.undo) history.push({ label: c.undo, by: "workspace", undo: () => (undo(), paint()), redo: () => (redo(), paint()) });
  };
  /** The controls' commands: run(true/false) sets a switch, run(value) a choice; with no argument they step. */
  const commands: Command[] = list.flatMap((c): Command[] => {
    if (c.kind === "range") return [];
    const base = { id: c.command.id, title: c.command.title, group: c.command.group };
    if (c.kind === "action")
      return [{ ...base, run: () => (c.run(), paint(), undefined) }];
    if (c.kind === "toggle")
      return [
        {
          ...base,
          run(on) {
            const was = c.get(),
              now = typeof on === "boolean" ? on : !was;
            if (now !== was) {
              c.set(now);
              step(c, () => c.set(was), () => c.set(now));
            }
            paint();
            return c.get();
          },
        },
      ];
    return [
      {
        ...base,
        run(value) {
          const was = c.get(),
            at = c.options.findIndex((o) => o.value === was),
            now = typeof value === "string" && c.options.some((o) => o.value === value) ? value : c.options[(at + 1) % c.options.length].value;
          if (now !== was) {
            c.set(now);
            step(c, () => c.set(was), () => c.set(now));
          }
          paint();
          return c.get();
        },
      },
    ];
  });

  const linked = (link: Link) => list.find((c): c is ToggleControl | ChoiceControl => (c.kind === "toggle" || c.kind === "choice") && c.link === link);
  return {
    place,
    commands,
    /** The value a link field carries; undefined when no control carries it. */
    read(link: Link): boolean | string | undefined {
      return linked(link)?.get();
    },
    /** Set a link field's control without an undo step; true when it holds the value after (or, with no control, when
     *  the value is the field's default, `fallback`). */
    write(link: Link, value: boolean | string, fallback: boolean | string) {
      const c = linked(link);
      if (!c) return value === fallback;
      if (c.get() !== value) (c.set as (v: boolean | string) => void)(value);
      paint();
      return c.get() === value;
    },
    /** Start reading the controls again when the project says they changed; returns the way to stop. */
    watch: () => cap?.watch(paint),
  };
}
