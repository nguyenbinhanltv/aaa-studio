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
import { localTool } from "../../project/authoring";
import { h } from "../../ui/dom";
import { button, offWhy, WRAP } from "../../ui/button";
import { saveJson } from "../../ui/download";
import { bind, commands, fire } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { offer } from "../../ui/palette";
import { slider } from "../../ui/slider";
import { checkbox } from "../../ui/toggle";
import { effect } from "../../ui/store";
import { stanceOf, STANCES } from "./stances";
import { GROUP, JOINTS, put, putValue, restJoints, section, when, type Joint, type LateContext, type LateState } from "./state";

type Inspect = () => ReturnType<ReturnType<typeof import("./vrm-view").vrmStepView>["inspect"]> | undefined;

export function rigTools(s: LateState, c: LateContext, inspect: Inspect) {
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
  const reason = {
    empty: t("No weights"), sum: t("Invalid weights"),
    joint: t("Unknown joint"), bind: t("Invalid bind"),
    across: t("Both sides"), area: t("Small area"), volume: t("Volume loss"),
  };
  const more = h("p", { class: "avl-hint", role: "status" });
  const rows = h("ol", { class: "m-0 grid gap-1 pl-4 text-xs leading-relaxed" });
  const toggle = button({ cmd: "avatar.rigInspect", size: "sm", variant: "outline" }, t("Inspect skin"));
  const again = button({ cmd: "avatar.rigInspect", args: "refresh", size: "sm", variant: "outline" }, t("Check this view"));
  const save = button({ cmd: "avatar.rigInspect", args: "save", size: "sm", variant: "outline" }, t("Save report"));
  const input = h("input", { type: "file", accept: ".json", hidden: true });
  const disable = button({ cmd: "avatar.corrective", args: "clear", size: "sm", variant: "outline" }, t("Stop correction"));
  const open = button({ cmd: "avatar.corrective", size: "sm", variant: "outline" }, t("Try correction"));
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (file) void fire("avatar.corrective", file);
  });
  commands.add(
    {
      id: "avatar.rigInspect", title: t("Inspect skin in this pose"), group: GROUP, ...on,
      async run(a) {
        if (a === "state") return structuredClone(s.skinReport.peek());
        if (a === "save") {
          const report = s.skinReport.peek();
          if (!report) return false;
          saveJson("skin.json", { version: 1, pose: s.stance.peek(), angles: s.joints.peek(), corrective: s.driving.peek(), ...report }, 2);
          return true;
        }
        const now = await inspect();
        if (!now) return false;
        now.refresh();
        s.inspectSkin.set(a === "refresh" || !s.inspectSkin.peek());
        return s.inspectSkin.peek();
      },
    },
    {
      id: "avatar.corrective", title: t("Try a corrective shape map"), group: GROUP,
      ...when(s, c, ["rig"], () => localTool("correctives") ? undefined : t("Local shape preview is off.")),
      async run(a) {
        if (a === undefined) { input.click(); return true; }
        const now = await inspect();
        if (!now) return false;
        if (a === "clear") return now.drive(null);
        if (a === "template") {
          saveJson("corrective.json", now.template(), 2);
          return true;
        }
        if (a instanceof File && a.size <= 65536) {
          try {
            const value = JSON.parse(await a.text());
            if (value && await inspect() === now && now.drive(value)) return true;
          } catch { /* An unreadable map leaves the preview as it was. */ }
        }
        c.toast(t("Use a version 1 map for this rig and unused shape keys. Baked channels cannot run twice."));
        return false;
      },
    },
  );
  const note = h("p", { class: "avl-hint" }, t("Study only. Orange points may be visible from the checked view. Blue points may be hidden. The loader can repair weights."));
  effect(() => {
    const on = s.inspectSkin(), info = s.skinReport();
    pressed(toggle, on);
    again.hidden = more.hidden = note.hidden = !on;
    save.hidden = rows.hidden = !on || !info;
    disable.hidden = !s.driving();
    open.hidden = s.driving();
    put(more, !info ? t("Checking…") :
      (info.limited ? t("Partial results") + " · " : "") +
      t("{n} vertices · {m} skins · {k} groups to review", { n: info.vertices, m: info.meshes, k: info.issues.length }));
    rows.replaceChildren(...(info?.issues.slice(0, 6) ?? []).map((r) => h("li", { class: "break-all" },
      reason[r.reason] + " · " + r.part + " / " + r.joint + " · " + t("{n} of {m} in view", { n: r.visible, m: r.total }))));
  });
  const review = section("rig-skin", t("Skin and corrective shapes"),
    h("div", { class: "avl-row " + WRAP }, toggle, again, save), more, note, rows, input,
    h("div", { class: "avl-row " + WRAP, hidden: !localTool("correctives") },
      button({ cmd: "avatar.corrective", args: "template", size: "sm", variant: "outline" }, t("Save map template")), open, disable));
  const root = h("fieldset", { class: "avl-group", data: { late: "rig" } }, section("rig-show", t("Show"), std.row, spr.row), section("rig-test", t("Try the joints"), ...sliders.map((x) => x.row)), section("rig-poses", t("Try a pose"), h("div", { class: "avl-faces", role: "group", "aria-label": t("Try a pose") }, ...poses), noFist, act), review);
  return root;
}
