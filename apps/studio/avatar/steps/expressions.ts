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
import { h, keyed } from "../../ui/dom";
import { keyText } from "../../ui/keymap";
import { button } from "../../ui/button";
import { bind, commands } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { history } from "../../ui/history";
import { offer } from "../../ui/palette";
import { slider } from "../../ui/slider";
import { effect } from "../../ui/store";
import { switchControl } from "../../ui/toggle";
import { errorWords } from "../api";
import { BLINKS, faceOrder, faceWords, GAZE, GAZE_RANGE, GAZE_WORDS, GROUP, put, section, VOWELS, when, type Gaze, type LateContext, type LateState } from "./state";

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function expressionTools(s: LateState, c: LateContext) {
  const names = () => s.facts.peek()?.expressions ?? [];
  const faced = () => (names().length ? undefined : "VRM này chưa có biểu cảm");
  const anyFace = when(s, c, ["expressions", "finished"], faced);
  const here = when(s, c, ["expressions"], faced);
  const writable = when(s, c, ["expressions"], () =>
    c.locked.peek() ? "agent đang làm nhân vật này" : c.reviewing.peek() ? "đang xem lại bước đã qua" : !s.facts.peek()!.gaze ? "VRM này không xoay mắt bằng xương" : undefined,
  );
  const target = () => (c.view.peek() === "finished" ? s.look : s.face);

  // ---- the gaze range: on screen at once, saved a moment after the last change, one undo entry per drag
  let timer = 0;
  let saving: Promise<boolean> = Promise.resolve(true);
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
        label: "Độ xoay mắt",
        mergeKey: "avatar.gazeRange:" + id,
        undo: () => void (c.chosen.peek()?.id === id && range(before, false)),
        redo: () => void (c.chosen.peek()?.id === id && range(next, false)),
      });
    window.clearTimeout(timer);
    saving = new Promise((done) => {
      timer = window.setTimeout(async () => {
        try {
          const r = await c.api.patchGaze(id, s.gazeScale.peek());
          const d = s.detail.peek();
          if (d?.id === id) d.gazeScale = r.gazeScale;
          done(true);
        } catch (e) {
          c.toast("Không lưu được độ xoay mắt: " + errorWords(e));
          if (c.chosen.peek()?.id === id) s.gazeScale.set(s.detail.peek()?.gazeScale ?? 1);
          done(false);
        }
      }, 300);
    });
    return saving;
  }
  const num = (a: unknown) => (typeof a === "number" ? a : typeof a === "string" ? Number(a) : (a as { value?: number } | undefined)?.value ?? NaN);

  commands.add(
    {
      id: "avatar.face",
      title: "Xem biểu cảm",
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
    { id: "avatar.faceStrength", title: "Độ mạnh biểu cảm", group: GROUP, ...here, run: (a) => (Number.isFinite(num(a)) ? (s.strength.set(Math.max(0, Math.min(1, num(a)))), true) : false) },
    { id: "avatar.faceSay", title: "Đọc lần lượt khẩu hình", group: GROUP, keys: ["Shift+V"], ...when(s, c, ["expressions"], () => (VOWELS.some((v) => names().includes(v)) ? undefined : "VRM này chưa có khẩu hình")), run: () => (s.say.set(s.say.peek() + 1), true) },
    { id: "avatar.faceBlink", title: "Tự chớp mắt: bật hoặc tắt", group: GROUP, keys: ["Shift+Q"], ...when(s, c, ["expressions"], () => (names().includes("blink") ? undefined : "VRM này chưa có biểu cảm nhắm mắt")), run: (a) => (s.blink.set(typeof a === "boolean" ? a : !s.blink.peek()), s.blink.peek()) },
    { id: "avatar.gaze", title: "Hướng nhìn", group: GROUP, ...when(s, c, ["expressions"], () => (s.facts.peek()!.gaze ? undefined : "VRM này không xoay mắt bằng xương")), run: (a) => (typeof a === "string" && a in GAZE ? (s.gaze.set(a as Gaze), true) : false) },
    { id: "avatar.gazeRange", title: "Độ xoay mắt", group: GROUP, ...writable, run: (a) => range(num(a)) },
  );
  offer("avatar.face", () => ["", ...faceOrder(names())].map((n) => ({ label: faceWords(n), args: n })));
  offer("avatar.faceStrength", () => [0.25, 0.5, 1].map((v) => ({ label: pct(v), args: v })));
  offer("avatar.gaze", () => (Object.keys(GAZE) as Gaze[]).map((g) => ({ label: GAZE_WORDS[g], args: g })));
  offer("avatar.gazeRange", () => [0.5, 1, 1.5, 2, 2.5].map((v) => ({ label: `${pct(v)} (${Math.round((s.facts.peek()?.outer ?? 0) * v)}°)`, args: v })));

  // ---- Biểu cảm: the grid (no mouth shapes: they have their row), "Không biểu cảm" first
  const grid = h("div", { class: "avl-faces", role: "group", "aria-label": "Biểu cảm" });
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
  const strength = slider({ label: "Độ mạnh", min: 0, max: 100, step: 1, value: 100, attrs: { data: { cmd: "avatar.faceStrength" } }, onInput: (v) => void commands.run("avatar.faceStrength", v / 100) });
  effect(() => {
    const v = Math.round(s.strength() * 100);
    if (strength.value() !== v) strength.set(v);
    put(strengthOut, `${v}%`);
  });

  // ---- Khẩu hình
  const vowels = h("div", { class: "avl-row", role: "group", "aria-label": "Khẩu hình" });
  effect(() => keyed(vowels, VOWELS.filter((v) => (s.facts()?.expressions ?? []).includes(v)), (v) => v, faceButton));
  effect(() => {
    const now = s.face();
    for (const b of vowels.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.face === now);
  });
  const say = button({ variant: "outline", size: "sm", cmd: "avatar.faceSay", attrs: { title: "Đọc lần lượt A I U E O (Shift+V)" } }, "Đọc lần lượt");

  // ---- Chớp mắt
  const blinkSwitch = switchControl({ label: "Tự chớp mắt" });
  bind(blinkSwitch.root, "avatar.faceBlink");
  effect(() => blinkSwitch.set(s.blink()));

  // ---- Hướng nhìn and Độ xoay mắt
  const dirs = h(
    "div",
    { class: "avl-row", role: "group", "aria-label": "Hướng nhìn" },
    (Object.keys(GAZE) as Gaze[]).map((g) => button({ variant: "outline", size: "sm", cmd: "avatar.gaze", args: g, attrs: { data: { gaze: g } } }, GAZE_WORDS[g])),
  );
  effect(() => {
    const now = s.gaze();
    for (const b of dirs.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.gaze === now);
  });
  const rangeOut = h("output", { class: "avl-out" });
  const rangeSlider = slider({ label: "Độ xoay mắt", min: 50, max: 250, step: 5, value: 100, attrs: { data: { cmd: "avatar.gazeRange" } }, onInput: (v) => void commands.run("avatar.gazeRange", v / 100), onChange: () => history.seal() });
  const rangeHint = h("p", { class: "avl-hint" });
  effect(() => {
    const k = s.gazeScale(),
      f = s.facts();
    const v = Math.round(k * 100);
    if (rangeSlider.value() !== v) rangeSlider.set(v);
    put(rangeOut, f?.gaze ? `${Math.round(f.outer * k)}°` : "");
    put(rangeHint, f && !f.gaze ? "VRM này không xoay mắt bằng xương." : keyText("Ghi vào VRM khi xuất. Ctrl+Z để hoàn tác."));
  });
  effect(() => {
    rangeSlider.root.disabled = !!(c.locked() || c.reviewing());
  });

  const only = [
    section("face-strength", "Độ mạnh", h("label", { class: "avl-slider" }, h("span", null, "Độ mạnh"), strength.root, strengthOut)),
    section("face-mouth", "Khẩu hình", vowels, say),
    section("face-blink", "Chớp mắt", h("label", { class: "avl-check" }, blinkSwitch.root, h("span", null, "Tự chớp mắt"))),
    section("face-gaze", "Hướng nhìn", dirs, h("label", { class: "avl-slider" }, h("span", null, "Độ xoay mắt"), rangeSlider.root, rangeOut), rangeHint),
  ];
  effect(() => {
    const full = c.view() === "expressions";
    for (const el of only) if (el.hidden === full) el.hidden = !full;
  });
  const none = h("p", { class: "avl-hint" }, "VRM này chưa có biểu cảm.");
  effect(() => {
    const f = s.facts();
    none.hidden = !f || f.expressions.length > 0;
  });
  return h("fieldset", { class: "avl-group", data: { late: "face" } }, section("face-list", "Biểu cảm", none, grid), ...only);
}

/** The frame's line for Biểu cảm: the expression and its strength. */
export const faceLine = (s: LateState) => {
  const n = s.face();
  return n ? `Biểu cảm: ${faceWords(n)} · ${pct(BLINKS.includes(n) ? 1 : s.strength())}` : "Biểu cảm: không";
};
