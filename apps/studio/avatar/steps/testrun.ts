// Xưởng nhân vật, step 7 · Chạy thử and the Đã xong preview (round A6): play the walk (the kit's sample VRMA in
// packages/avatar/assets), the idle sway, the rest pose or a VRMA the user adds (kept for every character, as in the
// kit), pause and go on. The VRM information to write and Hoàn tất are the workspace's (Thông tin VRM, the Bước pane).
//   avatar.motion       {id}     walk, idle, pose or a motion the user added
//   avatar.motionPlay   Shift+U  pause or go on
//   avatar.motionAdd    Shift+M  add a VRMA (a file picker, or the file as argument)
import { t } from "../../lang";
import { h, keyed } from "../../ui/dom";
import { button } from "../../ui/button";
import { commands } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { offer } from "../../ui/palette";
import { effect } from "../../ui/store";
import { errorWords, type Motion } from "../api";
import { GROUP, isLate, MOTIONS, put, section, when, type LateContext, type LateState } from "./state";

/** Is this a VRM animation: a binary glTF whose JSON names VRMC_vrm_animation (what the engine checks too)? */
async function isVrma(file: Blob) {
  try {
    const head = new DataView(await file.slice(0, 20).arrayBuffer());
    if (head.byteLength < 20 || head.getUint32(0, true) !== 0x46546c67 || head.getUint32(16, true) !== 0x4e4f534a) return false;
    const json = JSON.parse(new TextDecoder().decode(await file.slice(20, 20 + head.getUint32(12, true)).arrayBuffer()));
    return !!json?.extensions?.VRMC_vrm_animation;
  } catch {
    return false;
  }
}

export function motionTools(s: LateState, c: LateContext) {
  const on = when(s, c, ["review", "finished"]);
  /** Looking back while the agent works on the character: nothing here sends anything. */
  const lookOnly = () => c.locked() && c.reviewing();
  async function list() {
    try {
      s.motions.set(await c.api.listMotions());
    } catch {
      // The built-in motions still play; the user's come back on the next visit.
    }
  }
  let asked = false;
  effect(() => {
    if (!c.shown() || !isLate(c.view()) || asked) return;
    asked = true;
    void list();
  });

  const picker = h("input", { type: "file", accept: ".vrma", hidden: true, tabIndex: -1, "aria-hidden": "true" });
  picker.addEventListener("change", () => {
    const f = picker.files?.[0];
    picker.value = "";
    if (f) void add(f);
  });
  async function add(file?: Blob) {
    if (!file) return void picker.click();
    if (!(await isVrma(file))) return void c.toast(t("This file cannot be used as a motion: it needs a VRMA file (a VRM animation)."));
    try {
      const m = await c.api.addMotion(file, (file as File).name ?? "");
      await list();
      s.motion.set(m.id);
      s.playing.set(true);
      c.toast(t("Added the motion {name}", { name: m.name }));
      c.note(t("Add the motion {name}", { name: m.name }));
      return m.id;
    } catch (e) {
      c.toast(t("Could not add the motion: {e}", { e: errorWords(e) }));
    }
  }

  commands.add(
    {
      id: "avatar.motion",
      title: t("Choose a motion"),
      group: GROUP,
      ...on,
      run: (a) => {
        const id = typeof a === "string" ? a : (a as { id?: string } | undefined)?.id;
        if (!id || (!MOTIONS.some((m) => m[0] === id) && !s.motions.peek().some((m) => m.id === id))) return false;
        s.motion.set(id);
        s.playing.set(id !== "pose");
        return true;
      },
    },
    { id: "avatar.motionPlay", title: t("Play or pause the motion"), group: GROUP, keys: ["Shift+U"], ...when(s, c, ["review", "finished"], () => (s.motion.peek() === "pose" ? t("the character is standing still") : undefined)), run: () => (s.playing.set(!s.playing.peek()), s.playing.peek()) },
    { id: "avatar.motionAdd", title: t("Add a VRMA motion"), group: GROUP, keys: ["Shift+M"], ...when(s, c, ["review", "finished"], () => (lookOnly() ? t("the agent is working on this character") : undefined)), run: (f) => add(f instanceof Blob ? f : undefined) },
  );
  offer("avatar.motion", () => [...MOTIONS.map(([id, words]) => ({ label: words, args: id })), ...s.motions.peek().map((m) => ({ label: m.name, args: m.id }))]);

  const rows = h("div", { class: "avl-list", role: "group", "aria-label": t("Motion") });
  const row = (m: { id: string; name: string }) => button({ variant: "outline", size: "sm", cmd: "avatar.motion", args: m.id, attrs: { data: { motion: m.id } } }, m.name);
  effect(() => keyed(rows, [...MOTIONS.map(([id, name]) => ({ id, name })), ...s.motions().map((m: Motion) => ({ id: m.id, name: m.name }))], (m) => m.id, row));
  effect(() => {
    const now = s.motion();
    void s.motions();
    for (const b of rows.querySelectorAll<HTMLButtonElement>("button")) pressed(b, b.dataset.motion === now);
  });
  const play = button({ variant: "outline", size: "sm", cmd: "avatar.motionPlay", attrs: { title: t("Play or pause (Shift+U)") } });
  effect(() => {
    put(play, s.playing() ? t("Pause", "motion") : t("Play", "button"));
    play.disabled = s.motion() === "pose";
  });
  const addButton = button({ variant: "outline", size: "sm", cmd: "avatar.motionAdd", attrs: { title: t("Choose a VRMA file; an added motion works for every character (Shift+M)") } }, t("Add a motion"));
  effect(() => void (addButton.disabled = lookOnly()));
  return h("fieldset", { class: "avl-group", data: { late: "motion" } }, section("motion-list", t("Motion"), rows, h("div", { class: "avl-row" }, play, addButton), picker));
}

/** The frame's line for Chạy thử and Đã xong: the motion and whether it runs. */
export const motionLine = (s: LateState) => {
  const id = s.motion();
  const name = MOTIONS.find((m) => m[0] === id)?.[1] ?? s.motions().find((m) => m.id === id)?.name ?? id;
  return id === "pose" ? t("Motion: {name}", { name }) : s.playing() ? t("Motion: {name} · playing", { name }) : t("Motion: {name} · paused", { name });
};
