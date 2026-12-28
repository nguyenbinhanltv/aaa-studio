// Studio v2 L3a: Input, Textarea and Label, plus `field()`,
// which ties a label (for=), a hint and an error message to one control: the hint and the error are read out
// through aria-describedby, and an error sets aria-invalid.
// Studio v2 L6: the inspector's rows (below): numberField (slider, number box, unit, reset), colorField, numbersField,
// selectField, searchField, and pressed() for every toggle button (aria-pressed beside the old `.on`).
import { t } from "../lang";
import { langNow } from "../lang/setting";
import { h, uid, type Props } from "./dom";
import { slider } from "./slider";
import { select } from "./select";
import { button, offWhy } from "./button";
import { emptyState } from "./bits";
import { icon } from "./icons";
import { history } from "./history";

/** One line holds a name, a code or a path: no spelling marks under it, and no list of the browser's of what was typed before. */
export const input = (props: Props = {}) => h("input", { type: "text", spellcheck: "false", autocomplete: "off", ...props, class: "ui-input" + (props.class ? " " + props.class : "") });
/** Sentences: a browser checks them against the dictionaries it has, which marks nearly every word of a Vietnamese note red. */
export const textarea = (props: Props = {}) => h("textarea", { rows: 3, spellcheck: langNow() === "vi" ? "false" : undefined, ...props, class: "ui-input ui-textarea" + (props.class ? " " + props.class : "") });
export const label = (text: string, forId?: string) => h("label", { class: "ui-label", htmlFor: forId }, text);

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** A labelled control with an optional hint; error(msg) shows or clears a message and aria-invalid. The message is read out
 *  as it comes (the focus may stay in the box), and once: the same one given again is not written again. It is about what
 *  was entered: typing, or another choice, takes it away. */
export function field(o: { label: string; control: Control; hint?: string; error?: string }) {
  const c = o.control;
  if (!c.id) c.id = uid("field");
  const hint = o.hint ? h("p", { class: "ui-hint", id: uid("hint") }, o.hint) : null;
  const msg = h("p", { data: { hook: "field-error" }, class: "ui-error", id: uid("err"), role: "alert", hidden: true });
  const root = h("div", { class: "ui-field" }, label(o.label, c.id), c.closest(".ui-select") ?? c, hint, msg);
  const error = (text: string | null) => {
    msg.hidden = !text;
    if (msg.textContent !== (text ?? "")) msg.textContent = text ?? "";
    if (text) c.setAttribute("aria-invalid", "true");
    else c.removeAttribute("aria-invalid");
    c.setAttribute("aria-describedby", [hint?.id, text ? msg.id : null].filter(Boolean).join(" "));
    if (!c.getAttribute("aria-describedby")) c.removeAttribute("aria-describedby");
  };
  error(o.error ?? null);
  c.addEventListener("input", () => msg.hidden || error(null));
  return { root, control: c, hint, error };
}

// ---- Studio v2 L6: the inspector's controls ----------------------------------------------------------------------
// Every control has its name (label[for] or aria-labelledby) and a way by keyboard; a value written from the frame
// loop never goes through these (rule R2).

/** A toggle button's state: aria-pressed, and the old `.on` class the tests and the stylesheet still read. Writes
 *  only what changed, so an unchanged state adds no DOM mutation. */
export function pressed(b: HTMLElement, on: boolean) {
  b.classList.toggle("on", on);
  if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
}

/** The boxes that take a colour's code: they keep what is half typed as the number boxes do. */
const codes = new WeakSet<EventTarget>();
/** Boxes with a value half typed (neither entered nor left), and what each said before the first key. */
const drafts = new WeakMap<EventTarget, string>();
/** Boxes whose last value is a step of the history. */
const steps = new WeakSet<EventTarget>();
/** Ctrl+Z in this box is the Studio's: the value was entered and is a step. The box's own undo would only change what
 *  it says. */
export const undoesStep = (n: Element) => steps.has(n) && !drafts.has(n);
/** Called where a box has just set its value: whether that went into the history. */
const entered = (box: HTMLInputElement) => void (history.made ? steps.add(box) : steps.delete(box));
/** A box says a value set elsewhere. With the focus in it only when that value `moved`: chosen, to type over; a
 *  value half typed stays, and Esc gives back the new one. */
function tell(box: HTMLInputElement, text: string, moved: boolean) {
  const here = document.activeElement === box;
  if (here && !moved) return;
  if (here && drafts.has(box)) return void drafts.set(box, text);
  box.value = text;
  if (here) box.select();
}

/** A number as a box says it. */
const shown = (v: number, digits: number) => (+v.toFixed(digits)).toString();
/** The digits of a value just entered, for each box. */
const ENTERED = 6;
/** The box says what is set, short or as entered: Enter there must not set the short number over the exact one. */
const unchanged = (box: HTMLInputElement, v: number, digits: number) => box.value === shown(v, digits) || box.value === shown(v, ENTERED);

/** Decimals that show a step: 0.01 shows 2, 0.005 shows 3, 1 shows 0. */
const decimals = (step: number) => Math.min(4, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)));

/** The button that gives a row's value back (to the game, to its default): a command, as every Studio button. `changed`
 *  says whether there is something to give back: with nothing the button is off, so a list shows which rows were set. */
interface Reset {
  label: string;
  cmd: string;
  args?: unknown;
  changed(): boolean;
  /** The value it goes back to, where that is known: the button says it. */
  to?(): number | string | readonly number[] | undefined;
}
/** The button of `reset` for the row named `name`, and what sees to it after each value; off, it hands the keyboard's place
 *  to `home`. `say` writes a value as the row does. */
function giveBack<V>(name: string, reset: Reset | undefined, home: () => HTMLElement, say: (v: V) => string) {
  if (!reset) return { button: null, see() {} };
  const b = button({ variant: "bare", cmd: reset.cmd, args: reset.args, label: `${name}: ${reset.label}`, attrs: { class: "ui-reset", title: reset.label } }, icon("rotateCcw"));
  const see = () => {
    const had = b === document.activeElement,
      off = !reset.changed(),
      to = off ? undefined : reset.to?.(),
      words = to === undefined ? reset.label : t("{what}: {value}", { what: reset.label, value: say(to as V) });
    offWhy(b, off && t("Not changed: there is nothing to give back"), words);
    if (b.getAttribute("aria-label") !== `${name}: ${words}`) b.setAttribute("aria-label", `${name}: ${words}`);
    if (had && b.disabled) home().focus();
  };
  see();
  return { button: b, see };
}

interface NumberFieldOptions {
  label: string;
  /** What the name's tooltip says; its words when not given. */
  title?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** "s", "°", "%": shown after the box, read with its name and with the slider's value. */
  unit?: string;
  /** Keep a typed value inside min..max (default); off, the slider shows the nearest end and the value is kept. */
  clamp?: boolean;
  reset?: Reset;
  /** Class of the row (default "ui-numfield") and its data-hook; attributes of the slider (data-*). */
  class?: string;
  hook?: string;
  attrs?: Props;
  /** Each value set by hand: every input event of the slider, a committed number. */
  onInput(v: number): void;
  /** The gesture ended: the slider let go, Enter or leaving the box. */
  onCommit?(): void;
  /** The drag of the slider was given up, and no step of the history took it back: without it onInput gets the first value. */
  onCancel?(): void;
  /** What it sets is not there (any more): slider()'s `gone`. */
  gone?(): boolean;
}

/** A slider with a number box beside it, its unit and a reset button, all under one label. Typing a number and Enter
 *  (or leaving the box) sets it exactly, not rounded to the slider's step; the arrows in the box go by that step, with Shift
 *  by ten. */
export function numberField(o: NumberFieldOptions) {
  const clamp = o.clamp ?? true;
  const digits = decimals(o.step);
  const inside = (v: number) => (clamp ? Math.min(o.max, Math.max(o.min, v)) : v);
  let now = o.value;
  const show = (v: number) => shown(v, digits);
  const say = (v: number) => show(v) + (o.unit ? (o.unit === "%" ? "" : " ") + o.unit : "");
  const sl = slider({
    label: o.label,
    look: "native",
    min: o.min,
    max: o.max,
    step: o.step,
    value: o.value,
    // The number of the box, which the slider only comes near.
    say: o.unit ? () => say(now) : undefined,
    attrs: o.attrs,
    exact: () => now,
    gone: o.gone,
    onInput: (v) => {
      now = v;
      box.value = show(v);
      o.onInput(v);
      reset.see();
    },
    onChange: () => o.onCommit?.(),
    onBack: (first, undone) => {
      if (!undone) (o.onCancel ?? o.onInput)(first);
      now = first;
      box.value = show(first);
      reset.see();
    },
  });
  const id = uid("num");
  sl.root.id = id;
  const name = h("label", { class: "ui-label", htmlFor: id, id: uid("lbl"), title: o.title ?? o.label }, o.label);
  const unit = o.unit ? h("span", { class: "ui-unit", "aria-hidden": "true" }, o.unit) : null;
  const box = h("input", {
    type: "number",
    class: "ui-input ui-number",
    step: "any",
    value: show(o.value),
    "aria-label": t("{label}: number{x}", { label: o.label, x: o.unit ? " (" + o.unit + ")" : "" }),
    inputmode: "decimal",
  });
  if (clamp) {
    box.min = String(o.min);
    box.max = String(o.max);
  }
  const commit = () => {
    const v = parseFloat(box.value.replace(",", "."));
    if (!Number.isFinite(v)) {
      box.value = show(now);
      return;
    }
    const same = unchanged(box, now, digits),
      x = same ? now : inside(v),
      moved = x !== now;
    if (!same) box.value = shown(x, ENTERED);
    if (moved) {
      now = x;
      sl.set(x);
      o.onInput(x);
      reset.see();
    }
    o.onCommit?.();
    if (moved) entered(box);
  };
  box.addEventListener("keydown", (e) => {
    const by = { Enter: 0, ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (by === undefined || (by && (e.ctrlKey || e.altKey || e.metaKey))) return;
    e.preventDefault();
    if (!by) return commit();
    const typed = unchanged(box, now, digits) ? now : parseFloat(box.value);
    box.value = shown(inside((Number.isFinite(typed) ? typed : now) + by * o.step * (e.shiftKey ? 10 : 1)), ENTERED);
    box.dispatchEvent(new Event("change", { bubbles: true }));
  });
  box.addEventListener("change", commit);
  const reset = giveBack(o.label, o.reset, () => sl.root, say);
  const root = h("div", { class: o.class ?? "ui-numfield", data: { hook: o.hook } }, name, sl.root, box, unit, reset.button);
  return {
    root,
    slider: sl.root,
    number: box,
    value: () => now,
    /** Show a value set elsewhere (an undo, the game's own value): no event, nothing recorded. */
    set(v: number) {
      const moved = v !== now;
      now = v;
      sl.set(v);
      tell(box, show(v), moved);
      reset.see();
    },
  };
}

/** What a number box says is what is set, for every number box of the page (the kit's and a room's own) and every box of a
 *  colour's code, but for a value half typed; leaving the box sets that, as Enter does. The wheel never changes it, and a decimal comma is a point.
 *  Returns what Esc calls: it puts back what the box said before the first key, chosen, to type again, and sets nothing
 *  (false when nothing is half typed). */
export function numberDrafts() {
  const isNumber = (n: EventTarget | null): n is HTMLInputElement => n instanceof HTMLInputElement && n.type === "number";
  const keeps = (n: EventTarget | null): n is HTMLInputElement => isNumber(n) || (!!n && codes.has(n));
  const own = (e: Event) => /^history/.test((e as InputEvent).inputType); // the box's own Ctrl+Z and Ctrl+Y
  const enter = (n: HTMLInputElement) => n.dispatchEvent(new Event("change", { bubbles: true }));
  addEventListener("beforeinput", (e) => keeps(e.target) && !own(e) && !drafts.has(e.target) && drafts.set(e.target, e.target.value), true);
  // 0,5 as Vietnamese writes it: a browser in English dropped the comma, and 05 was set, or the most the box takes. A comma
  // with a dot, or a second one, groups thousands: those the browser drops as before.
  addEventListener(
    "beforeinput",
    (e) => {
      const { data, target } = e;
      if (!isNumber(target) || !data || !e.cancelable || !/^[^.,]*,[^.,]*$/.test(data)) return;
      e.preventDefault();
      document.execCommand("insertText", false, data.replace(",", "."));
    },
    true,
  );
  // Undone back to what is set: nothing is half typed any more. Undone past it: that number is set.
  addEventListener("input", (e) => {
    const n = e.target;
    if (!keeps(n) || !own(e)) return;
    if (!drafts.has(n)) enter(n);
    else if (n.value === drafts.get(n)) drafts.delete(n);
  });
  // Set (Enter, the box's own arrows): the next key starts from there. After Enter the number is chosen, to type over; it
  // also parts what is typed next from it, which the box's own undo could otherwise take back in one go.
  const set = ({ target: n }: Event) => n && drafts.delete(n);
  addEventListener("keydown", (e) => e.key === "Enter" && keeps(e.target) && (set(e), e.target.select()), true);
  addEventListener("change", set, true);
  // The browser says no change when the number is the one the box had as the focus came, though Enter set another since.
  addEventListener("focusout", ({ target: n }) => keeps(n) && n !== document.activeElement && drafts.has(n) && enter(n), true);
  // The wheel over a box that has the focus turned its number, and the panel stood still. A box that takes no writing lets the
  // wheel by to the panel: so it is for that one event, and the focus and a value half typed stay.
  addEventListener(
    "wheel",
    ({ target: n }) => {
      if (!isNumber(n) || n !== document.activeElement || n.readOnly) return;
      n.readOnly = true;
      setTimeout(() => (n.readOnly = false));
    },
    { capture: true, passive: true },
  );
  return () => {
    const n = document.activeElement,
      was = n && drafts.get(n);
    if (!keeps(n) || was == null) return false;
    drafts.delete(n);
    n.value = was;
    n.select();
    return true;
  };
}

/** The code of a colour as a well writes it, from one typed or pasted: #ff8800, FF8800, #f80. */
function colourOf(text: string) {
  const code = /^#?([\da-f]{6}|[\da-f]{3})$/i.exec(text.trim())?.[1].toLowerCase();
  return code && "#" + (code.length === 3 ? code.replace(/./g, "$&$&") : code);
}

/** A colour well under its label with its code beside it, to read, type or paste; `onInput` on every pick and on a code
 *  entered (Enter, or leaving the box), `onCommit` once the picker closes or the code is in. What is no code gives way to the
 *  colour that is set. */
export function colorField(o: { label: string; title?: string; value: string; class?: string; reset?: Reset; onInput(hex: string): void; onCommit?(): void }) {
  const well = h("input", { type: "color", class: "ui-color", id: uid("color"), value: o.value, on: { input: () => ((code.value = well.value), o.onInput(well.value), reset.see()), change: () => o.onCommit?.() } });
  const name = h("label", { class: "ui-label", htmlFor: well.id, title: o.title ?? o.label }, o.label);
  const code = input({ class: "ui-code", value: well.value, "aria-label": t("{label}: colour code", { label: o.label }) });
  codes.add(code);
  const commit = () => {
    const to = colourOf(code.value);
    code.value = to ?? well.value;
    if (!to || to === well.value) return;
    well.value = to;
    o.onInput(to);
    reset.see();
    o.onCommit?.();
    entered(code);
  };
  code.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commit()));
  code.addEventListener("change", commit);
  const reset = giveBack(o.label, o.reset, () => well, String);
  return {
    root: h("div", { class: o.class ?? "ui-numfield" }, name, well, code, reset.button),
    well,
    set(v: string) {
      const was = well.value;
      well.value = v;
      tell(code, well.value, well.value !== was);
      reset.see();
    },
  };
}

/** A Select (apps/studio/ui/select.ts) with a visible label beside it, on one row. */
export function selectField(o: { label: string; class?: string; hook?: string } & Parameters<typeof select>[0]) {
  const s = select({ size: "sm", ...o, label: undefined });
  s.select.id = uid("sel");
  return { root: h("div", { class: o.class ?? "ui-numfield", data: { hook: o.hook } }, label(o.label, s.select.id), s.root), select: s.select };
}

/** What stands in a list's place when its search finds nothing: the words that found nothing, and the button that clears
 *  them (`cmd`), beside it one more that does something with them (`more`). `show` takes the words in the box and how many rows are left;
 *  with no words it says `empty`, or nothing. */
export function noMatch(o: { cmd: string; say(text: string): string; empty?: string; hook: string; class?: string; more?: HTMLButtonElement }) {
  const say = document.createTextNode(""),
    clear = button({ variant: "outline", size: "sm", cmd: o.cmd }, t("Clear the search")),
    root = emptyState({ compact: true, hidden: true, hook: o.hook, class: o.class, say, actions: o.more ? [clear, o.more] : [clear] });
  root.setAttribute("role", "status");
  return {
    root,
    show(words: string, left: number) {
      const said = left ? "" : words ? o.say(words) : (o.empty ?? "");
      root.hidden = !said;
      clear.hidden = !words;
      if (o.more) o.more.hidden = !words;
      if (said && said !== say.data) say.data = said;
    },
  };
}

/** A search box: type=search, named; Enter takes the first match, ArrowDown goes to it, Esc is the Studio's (it clears
 *  and leaves). */
export function searchField(o: { label: string; placeholder?: string; class?: string; hook?: string; onInput(text: string): void; /** What the words find, in the list's order. */ results?(): HTMLElement[] }) {
  const box = h("input", { type: "search", class: o.class ?? "ui-input", placeholder: o.placeholder ?? o.label, "aria-label": o.label, autocomplete: "off", spellcheck: "false", data: { hook: o.hook } });
  box.addEventListener("input", () => o.onInput(box.value));
  box.addEventListener("keydown", (e) => {
    // Enter with words typed takes the first that shows; ArrowDown goes to it, or with no words to the one chosen now.
    if ((e.key !== "Enter" && e.key !== "ArrowDown") || !o.results || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const found = o.results().filter((r) => r.checkVisibility()),
      words = !!box.value.trim();
    if (e.key === "Enter") return void (words && found[0]?.click());
    const to = (!words && found.find((r) => r.matches('[aria-current="true"], [aria-pressed="true"], [aria-selected="true"]'))) || found[0];
    // A grid holds the focus itself and marks the picture it is on.
    (to?.closest<HTMLElement>('[role="listbox"][tabindex="0"]') ?? to)?.focus();
  });
  return box;
}

/** Two to four number boxes under one label (a vector: x y z w); each is named "<label> x". A value is set on Enter
 *  or on leaving its box, and `onInput` gets the whole vector. */
export function numbersField(o: { label: string; value: number[]; class?: string; reset?: Reset; onInput(v: number[]): void }) {
  const AXES = ["x", "y", "z", "w"];
  let now = o.value.slice();
  const name = h("span", { class: "ui-label", id: uid("lbl"), title: o.label }, o.label);
  const boxes = now.map((v, i) => {
    const box = h("input", { type: "number", class: "ui-input ui-number", step: "any", value: shown(v, 4), inputmode: "decimal", "aria-label": `${o.label} ${AXES[i]}` });
    const commit = () => {
      const x = parseFloat(box.value.replace(",", "."));
      if (!Number.isFinite(x)) return void (box.value = shown(now[i], 4));
      if (unchanged(box, now[i], 4)) return;
      box.value = shown(x, ENTERED);
      if (x === now[i]) return;
      now = now.slice();
      now[i] = x;
      o.onInput(now.slice());
      reset.see();
      entered(box);
    };
    box.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commit()));
    box.addEventListener("change", commit);
    return box;
  });
  const reset = giveBack(o.label, o.reset, () => boxes[0], (v: readonly number[]) => v.map((x) => shown(x, 4)).join(" "));
  const group = h("div", { class: "ui-numbers", role: "group", "aria-labelledby": name.id }, boxes);
  return {
    root: h("div", { class: o.class ?? "ui-numfield" }, name, group, reset.button),
    boxes,
    set(v: number[]) {
      const was = now;
      now = v.slice();
      boxes.forEach((b, i) => tell(b, shown(v[i] ?? 0, 4), v[i] !== was[i]));
      reset.see();
    },
  };
}
