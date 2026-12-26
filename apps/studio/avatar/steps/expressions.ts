// Xưởng nhân vật, step 6 · Biểu cảm (round A6): look at the expressions the agent put on the VRM, at a strength, with
// the automatic blink and the mouth shapes read in turn; turn the eyes and set how far they turn (the gaze range,
// 0.5-2.5, saved with the character and written into the exported VRM's lookAt). The note for a redo is the
// workspace's "Cần sửa gì ở biểu cảm" box under these tools. Đã xong shows the grid of expressions too: the one the
// preview wears.
//   avatar.face          {name}  the expression on view ("" none); in Đã xong the preview's
//   avatar.faceStrength  {0..1}  its strength
//   avatar.faceSay       Shift+V  read the mouth shapes A I U E O in turn
//   avatar.faceBlink     Shift+Q  the automatic blink on or off
//   avatar.gaze          {dir}    the eyes: front, up, down, left, right
//   avatar.gazeRange     {0.5..2.5}  how far the eyes turn; saved, undone with Ctrl+Z
import { t } from "../../lang";
import { h, keyed } from "../../ui/dom";
import { keyText } from "../../ui/keymap";
import { button } from "../../ui/button";
import { bind, commands } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { dragging } from "../../ui/gesture";
import { history } from "../../ui/history";
import { offer } from "../../ui/palette";
import { slider } from "../../ui/slider";
import { effect } from "../../ui/store";
import { switchControl } from "../../ui/toggle";
import { errorWords } from "../api";
import type { Around } from "../last-job";
import { changeScope } from "../scope";
import { BLINKS, faceOrder, faceWords, GAZE, GAZE_RANGE, GAZE_WORDS, GROUP, put, putValue, section, VOWELS, when, type Gaze, type LateContext, type LateState } from "./state";

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function expressionTools(s: LateState, c: LateContext, last: Around) {
  const names = () => s.facts.peek()?.expressions ?? [];
  const faced = () => (names().length ? undefined : t("this VRM has no expressions yet"));
  const anyFace = when(s, c, ["expressions", "finished"], faced);
  const here = when(s, c, ["expressions"], faced);
  const writable = when(s, c, ["expressions"], () =>
    c.locked.peek() ? t("the agent is working on this character") : last.look.peek() ? t("this is not how the character is now") : c.reviewing.peek() ? t("this is a past step") : !s.facts.peek()!.gaze ? t("this VRM does not turn its eyes with bones") : undefined,
  );
  const target = () => (c.view.peek() === "finished" ? s.look : s.face);

  // ---- the gaze range: on screen at once, saved a moment after the last change, one undo entry per drag
  let timer = 0,
    sending = 0;
  let saving: Promise<boolean> = Promise.resolve(true);
  /** Who waits for the save on its way: every change since the last one goes with it. */
  let waiting: ((saved: boolean) => void)[] = [];
  function range(v: number, record = true): Promise<boolean> {
    const ch = c.chosen.peek();
    if (!ch || !Number.isFinite(v)) return Promise.resolve(false);
    const next = Math.round(Math.max(GAZE_RANGE.min, Math.min(GAZE_RANGE.max, v)) * 20) / 20;
    const before = s.gazeScale.peek();
    if (next === before) return saving;
    s.gazeScale.set(next);
    const id = ch.id;
    if (record)
      history.push({
        label: t("Eye turn"),
        mergeKey: "avatar.gazeRange:" + id,
        scope: changeScope(c, "expressions"),
        undo: () => c.chosen.peek()?.id === id && range(before, false),
        redo: () => c.chosen.peek()?.id === id && range(next, false),
      });
    window.clearTimeout(timer);
    saving = new Promise((done) => {
      waiting.push(done);
      const save = async () => {
        // Still in the hand: a drag that is given up saves nothing.
        if (dragging()) return void (timer = window.setTimeout(save, 300));
        const all = waiting;
        waiting = [];
        const answer = (saved: boolean) => all.forEach((d) => d(saved));
        // Back to what is saved already.
        const kept = s.detail.peek();
        if (!sending && kept?.id === id && (kept.gazeScale ?? 1) === next) return answer(true);
        sending++;
        try {
          // The value of this change: the slider may show another character's by now, or the saved one read again.
          const r = await c.api.patchGaze(id, next);
          const d = s.detail.peek();
          if (d?.id === id) d.gazeScale = r.gazeScale;
          answer(true);
        } catch (e) {
          c.toast(t("Could not save the eye turn: {e}", { e: errorWords(e) }));
          if (c.chosen.peek()?.id === id) s.gazeScale.set(s.detail.peek()?.gazeScale ?? 1);
          answer(false);
        }
        sending--;
      };
      timer = window.setTimeout(save, 300);
    });
    return saving;
  }
  const num = (a: unknown) => (typeof a === "number" ? a : typeof a === "string" ? Number(a) : (a as { value?: number } | undefined)?.value ?? NaN);

  commands.add(
    {
      id: "avatar.face",
      title: t("See an expression"),
      group: GROUP,
      ...anyFace,
      run: (a) => {
        const name = typeof a === "string" ? a : (a as { name?: string } | undefined)?.name;
        if (name === undefined || (name && !names().includes(name))) return false;
        target().set(name);
        if (c.view.peek() === "expressions") s.strength.set(1);
        return true;
      },
    },
    { id: "avatar.faceStrength", title: t("Strength of the expression"), group: GROUP, ...here, run: (a) => (Number.isFinite(num(a)) ? (s.strength.set(Math.max(0, Math.min(1, num(a)))), true) : false) },
    { id: "avatar.faceSay", title: t("Say the mouth shapes in turn"), group: GROUP, keys: ["Shift+V"], ...when(s, c, ["expressions"], () => (VOWELS.some((v) => names().includes(v)) ? undefined : t("this VRM has no mouth shapes yet"))), run: () => (s.say.set(s.say.peek() + 1), true) },
    { id: "avatar.faceBlink", title: t("Blink by itself: on or off"), group: GROUP, keys: ["Shift+Q"], ...when(s, c, ["expressions"], () => (names().includes("blink") ? undefined : t("this VRM has no closed-eyes expression yet"))), run: (a) => (s.blink.set(typeof a === "boolean" ? a : !s.blink.peek()), s.blink.peek()) },
    { id: "avatar.gaze", title: t("Gaze"), group: GROUP, ...when(s, c, ["expressions"], () => (s.facts.peek()!.gaze ? undefined : t("this VRM does not turn its eyes with bones"))), run: (a) => (typeof a === "string" && a in GAZE ? (s.gaze.set(a as Gaze), true) : false) },
    { id: "avatar.gazeRange", title: t("Eye turn"), group: GROUP, ...writable, run: (a) => range(num(a)) },
  );
  offer("avatar.face", () => ["", ...faceOrder(names())].map((n) => ({ label: faceWords(n), args: n })));
  offer("avatar.faceStrength", () => [0.25, 0.5, 1].map((v) => ({ label: pct(v), args: v })));
  offer("avatar.gaze", () => (Object.keys(GAZE) as Gaze[]).map((g) => ({ label: GAZE_WORDS[g], args: g })));
  offer("avatar.gazeRange", () => [0.5, 1, 1.5, 2, 2.5].map((v) => ({ label: `${pct(v)} (${Math.round((s.facts.peek()?.outer ?? 0) * v)}°)`, args: v })));

  // ---- Biểu cảm: the grid (no mouth shapes: they have their row), "Không biểu cảm" first
  const grid = h("div", { class: "avl-faces", role: "group", "aria-label": t("Expressions") });
  const faceButton = (n: string) => button({ variant: "outline", size: "sm", cmd: "avatar.face", args: n, attrs: { data: { face: n }, title: faceWords(n) } }, faceWords(n));
  effect(() => {
    const list = s.facts()?.expressions ?? [];
    keyed(grid, ["", ...faceOrder(list).filter((n) => !VOWELS.includes(n))], (n) => n || "-", faceButton);
  });
  effect(() => {
    const now = c.view() === "finished" ? s.look() : s.face();
    for (const b of grid.querySelectorAll<HTMLButtonElement>("button")) pressed(b, (b.dataset.face ?? "") === now);
  });

  // ---- Độ mạnh
  const strengthOut = h("output", { class: "avl-out" });
  const strength = slider({ label: t("Strength", "expression"), min: 0, max: 100, step: 1, value: 100, attrs: { data: { cmd: "avatar.faceStrength" } }, onInput: (v) => void commands.run("avatar.faceStrength", v / 100) });
  effect(() => {
    const v = Math.round(s.strength() * 100);
    if (strength.value() !== v) strength.set(v);
    putValue(strength.root, strengthOut, `${v}%`);
  });

  // ---- Khẩu hình
  const vowels = h("div", { class: "avl-letters", role: "group", "aria-label": t("Mouth shapes") });
  effect(() => keyed(vowels, VOWELS.filter((v) => (s.facts()?.expressions ?? []).includes(v)), (v) => v, faceButton));
  effect(() => {
    const now = s.face();
    for (const b of vowels.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.face === now);
  });
  const say = button({ variant: "outline", size: "sm", cmd: "avatar.faceSay", attrs: { title: t("Say A I U E O in turn (Shift+V)") } }, t("Say in turn"));

  // ---- Chớp mắt
  const blinkSwitch = switchControl({ label: t("Blink by itself") });
  bind(blinkSwitch.root, "avatar.faceBlink");
  effect(() => blinkSwitch.set(s.blink()));

  // ---- Hướng nhìn and Độ xoay mắt
  const dirs = h(
    "div",
    { class: "avl-row", role: "group", "aria-label": t("Gaze") },
    (Object.keys(GAZE) as Gaze[]).map((g) => button({ variant: "outline", size: "sm", cmd: "avatar.gaze", args: g, attrs: { data: { gaze: g } } }, GAZE_WORDS[g])),
  );
  effect(() => {
    const now = s.gaze();
    for (const b of dirs.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.gaze === now);
  });
  const rangeOut = h("output", { class: "avl-out" });
  const rangeSlider = slider({ label: t("Eye turn"), min: 50, max: 250, step: 5, value: 100, attrs: { data: { cmd: "avatar.gazeRange" } }, onInput: (v) => void commands.run("avatar.gazeRange", v / 100), onChange: () => history.seal() });
  const rangeHint = h("p", { class: "avl-hint" });
  effect(() => {
    const k = s.gazeScale(),
      f = s.facts();
    const v = Math.round(k * 100);
    if (rangeSlider.value() !== v) rangeSlider.set(v);
    putValue(rangeSlider.root, rangeOut, f?.gaze ? `${Math.round(f.outer * k)}°` : "");
    // Ctrl+Z takes it back only where it can be changed (../scope.ts).
    const off = !!(c.locked() || c.reviewing());
    put(rangeHint, f && !f.gaze ? t("This VRM does not turn its eyes with bones.") : off ? t("Written into the VRM on export.") : keyText(t("Written into the VRM on export. Ctrl+Z to undo.")));
    rangeSlider.root.disabled = off;
  });

  const only = [
    section("face-strength", t("Strength", "expression"), h("div", { class: "avl-slider avl-slider-alone" }, strength.root, strengthOut)),
    section("face-mouth", t("Mouth shapes"), vowels, say),
    section("face-blink", t("Blink"), h("label", { class: "avl-check" }, blinkSwitch.root, h("span", null, t("Blink by itself")))),
    section("face-gaze", t("Gaze"), dirs, h("label", { class: "avl-slider" }, h("span", null, t("Eye turn")), rangeSlider.root, rangeOut), rangeHint),
  ];
  effect(() => {
    const full = c.view() === "expressions";
    for (const el of only) if (el.hidden === full) el.hidden = !full;
  });
  const none = h("p", { class: "avl-hint" }, t("This VRM has no expressions yet."));
  effect(() => {
    const f = s.facts();
    none.hidden = !f || f.expressions.length > 0;
  });
  return h("fieldset", { class: "avl-group", data: { late: "face" } }, section("face-list", t("Expressions"), none, grid), ...only);
}

/** The frame's line for Biểu cảm: the expression and its strength. */
export const faceLine = (s: LateState) => {
  const n = s.face();
  return n ? t("Expression: {n} · {pct}", { n: faceWords(n), pct: pct(BLINKS.includes(n) ? 1 : s.strength()) }) : t("Expression: none");
};
