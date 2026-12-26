// Xưởng nhân vật, step 5 · Rig (round A6): look at the bones the rig request made and move the joints to check the
// weights; shake the figure to see the swaying parts follow (the kit's rig screen). Nothing here is saved: it is how
// the user checks the agent's work before asking for the expressions.
//   avatar.rigBones    Shift+B  show or hide the standard bones
//   avatar.rigSprings           show or hide the swaying bones
//   avatar.rigJoint    {joint, value}  one joint of the test (Nâng hạ tay, Khuỷu tay, Đầu gối, Vặn người, Nghiêng đầu)
//   avatar.rigStance   {stance}  one of the eight test poses (./stances.ts), until a slider moves or the step is left
//   avatar.rigReset    Shift+T  back to the rest pose
//   avatar.rigShake    Shift+J  shake the figure once
import { t } from "../../lang";
import { h } from "../../ui/dom";
import { button, offWhy, WRAP } from "../../ui/button";
import { bind, commands } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { offer } from "../../ui/palette";
import { slider } from "../../ui/slider";
import { checkbox } from "../../ui/toggle";
import { effect } from "../../ui/store";
import { stanceOf, STANCES } from "./stances";
import { GROUP, JOINTS, put, putValue, restJoints, section, when, type Joint, type LateContext, type LateState } from "./state";

export function rigTools(s: LateState, c: LateContext) {
  const on = when(s, c, ["rig"]);
  const joint = (a: unknown) => {
    const o = (a ?? {}) as { joint?: Joint; value?: number };
    const j = JOINTS.find((x) => x[0] === o.joint);
    if (!j || typeof o.value !== "number" || !Number.isFinite(o.value)) return false;
    s.stance.set("");
    s.joints.set({ ...s.joints.peek(), [j[0]]: Math.max(j[2], Math.min(j[3], Math.round(o.value))) });
    return true;
  };
  const reset = () => (s.stance.set(""), s.joints.set(restJoints()), true);
  /** Why a pose cannot be tried on this figure. */
  const cannot = (id: string) => (id === "fist" && s.facts() && !s.facts()!.fingers ? t("this VRM has no bones for the fingers") : undefined);
  const stance = (a: unknown) => {
    const one = stanceOf(typeof a === "string" ? a : (a as { stance?: string } | undefined)?.stance);
    if (!one || cannot(one[0])) return false;
    s.joints.set(restJoints());
    s.stance.set(one[0]);
    return true;
  };
  // A pose ends with the step, and on a figure that cannot take it (the one before a job, or a new one).
  effect(() => {
    const away = c.view() !== "rig",
      now = s.stance();
    if (now && (away || cannot(now))) s.stance.set("");
  });
  commands.add(
    { id: "avatar.rigBones", title: t("Show or hide the standard bones"), group: GROUP, keys: ["Shift+B"], ...on, run: () => (s.bones.set(!s.bones.peek()), s.bones.peek()) },
    { id: "avatar.rigSprings", title: t("Show or hide the swaying bones"), group: GROUP, ...on, run: () => (s.springs.set(!s.springs.peek()), s.springs.peek()) },
    { id: "avatar.rigJoint", title: t("Try the joints"), group: GROUP, ...on, run: joint },
    { id: "avatar.rigStance", title: t("Try a pose"), group: GROUP, ...on, run: stance },
    { id: "avatar.rigReset", title: t("Back to the first pose"), group: GROUP, keys: ["Shift+T"], ...on, run: reset },
    { id: "avatar.rigShake", title: t("Shake the swaying parts"), group: GROUP, keys: ["Shift+J"], ...on, run: () => (s.shake.set(s.shake.peek() + 1), true) },
  );
  offer("avatar.rigJoint", () => JOINTS.flatMap(([joint, label, lo, hi]) => [...new Set([lo, Math.round((lo + hi) / 2), hi])].map((value) => ({ label: `${label}: ${value}°`, args: { joint, value } }))));

  offer("avatar.rigStance", () => STANCES.filter(([id]) => !cannot(id)).map(([args, label]) => ({ label, args })));

  // ---- Hiện: the two kinds of bones, with their counts and the colour they are drawn in
  const show = (cmd: string, words: string) => {
    const box = checkbox({ label: words, checked: true });
    bind(box.root, cmd);
    const n = h("span", { class: "avl-count" });
    const row = h("label", { class: "avl-check" }, box.root, h("span", null, words), n);
    return { row, box, n };
  };
  const std = show("avatar.rigBones", t("Standard bones"));
  const spr = show("avatar.rigSprings", t("Swaying bones"));
  effect(() => std.box.set(s.bones()));
  effect(() => spr.box.set(s.springs()));
  effect(() => {
    const f = s.facts();
    put(std.n, f ? String(f.bones) : "");
    put(spr.n, f ? String(f.springs) : "");
  });

  // ---- Thử khớp: a slider each, then reset and shake
  const sliders = JOINTS.map(([key, label, lo, hi]) => {
    const out = h("output", { class: "avl-out" }, "0°");
    const sl = slider({ label, min: lo, max: hi, step: 1, value: 0, attrs: { data: { cmd: "avatar.rigJoint", joint: key } }, onInput: (v) => void commands.run("avatar.rigJoint", { joint: key, value: v }) });
    return { key, sl, out, row: h("label", { class: "avl-slider" }, h("span", null, label), sl.root, out) };
  });
  effect(() => {
    const t = s.joints();
    for (const x of sliders) {
      if (x.sl.value() !== t[x.key]) x.sl.set(t[x.key]);
      putValue(x.sl.root, x.out, `${t[x.key]}°`);
    }
  });
  // ---- Thử tư thế: the eight poses
  /** Why one of them is off: a button that is off shows no title. */
  const noFist = h("p", { class: "avl-hint", data: { late: "no-fist" } });
  const poses = STANCES.map(([id, label]) => button({ variant: "outline", size: "sm", cmd: "avatar.rigStance", args: id, attrs: { data: { stance: id }, title: label } }, label));
  effect(() => {
    const now = s.stance();
    for (const b of poses) pressed(b, b.dataset.stance === now), offWhy(b, cannot(b.dataset.stance!));
    const why = cannot("fist");
    noFist.hidden = !why;
    put(noFist, why ? t("Fists: {why}", { why }) : "");
  });
  const act = h(
    "div",
    { class: "avl-row " + WRAP },
    button({ variant: "outline", size: "sm", cmd: "avatar.rigReset", attrs: { title: t("Back to the first pose (Shift+T)") } }, t("Back to the first pose")),
    button({ variant: "outline", size: "sm", cmd: "avatar.rigShake", attrs: { title: t("Shake the swaying parts (Shift+J)") } }, t("Shake the swaying parts")),
  );
  const root = h("fieldset", { class: "avl-group", data: { late: "rig" } }, section("rig-show", t("Show"), std.row, spr.row), section("rig-test", t("Try the joints"), ...sliders.map((x) => x.row)), section("rig-poses", t("Try a pose"), h("div", { class: "avl-faces", role: "group", "aria-label": t("Try a pose") }, ...poses), noFist, act));
  return root;
}
