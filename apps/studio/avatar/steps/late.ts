// Xưởng nhân vật, steps 5-7 and Đã xong (round A6 of docs/planning/charakuru.md): Rig, Biểu cảm, Chạy thử and the
// finished character, put together. The VRM the agent made shows on the shared stage (vrm-view.ts, one view per step
// through stage.use); the tools of the step on view go in the Bước pane's slot, a line about the figure in the
// viewport's frame. The workspace calls lateSteps once and hands its signals over (state.ts LateContext).
//   __studio.avatar.late.state()   the tools' values
//   __studio.avatar.late.probe()   the figure on the stage in numbers (bones, morphs, clip), or null
import { t } from "../../lang";
import "./late.css";
import { h } from "../../ui/dom";
import { effect } from "../../ui/store";
import { errorWords } from "../api";
import type { Around } from "../last-job";
import { checkWarnings } from "./checks";
import { expressionTools, faceLine } from "./expressions";
import { fileFacts } from "./finish";
import type { Reference } from "./reference";
import { rigTools } from "./rig";
import { isLate, LATE, lateState, put, restJoints, type LateContext, type LatePlace } from "./state";
import { motionLine, motionTools } from "./testrun";
import { vrmStepView } from "./vrm-view";

export function lateSteps(c: LateContext, reference: Reference, last: Around) {
  const s = lateState();
  let view: ReturnType<typeof vrmStepView> | null = null;
  for (const p of LATE) {
    // The head is on view in Biểu cảm, the whole figure in the others; the VRM faces +Z. A picture lies over it only while
    // it stands as it was drawn, arms out.
    reference.model(p, {
      kind: () => (p === "expressions" ? "head" : "body"),
      solid: () => view?.solid() ?? null,
      sways: true,
      off: () =>
        p === "expressions"
          ? t("a picture of the head can only stand beside the whole figure")
          : !s.facts()
            ? t("there is no preview VRM yet")
            : p === "rig"
              ? s.stance() || Object.values(s.joints()).some(Boolean)
                ? t("a joint is turned: press Back to the first pose")
                : undefined
              : s.motion() === "pose"
                ? undefined
                : t("a motion plays: choose Stand still"),
    });
    c.stage.use(p, () => {
      const v = vrmStepView(p, s, c, last);
      view = v;
      const dispose = v.dispose;
      return {
        ...v,
        dispose: () => {
          if (view === v) view = null;
          dispose();
        },
      };
    });
  }

  // ---- the chosen character's detail: fetched again when it changes (a new VRM, a new step, finished)
  let key = "";
  let ask = 0;
  effect(() => {
    const ch = c.chosen(),
      on = c.shown() && isLate(c.view());
    const next = ch && on ? `${ch.id}|${ch.updatedAt}|${ch.step}|${ch.finished}|${ch.level}` : "";
    if (next === key) return;
    const was = key.split("|")[0];
    key = next;
    if (!ch || !on) return;
    if (ch.id !== was) {
      s.detail.set(null);
      s.face.set("");
      s.look.set("");
      s.joints.set(restJoints());
      s.stance.set("");
      s.gaze.set("front");
      s.motion.set("walk");
      s.playing.set(true);
    }
    const my = ++ask;
    c.api.getCharacter(ch.id).then(
      (d) => {
        if (my !== ask) return;
        s.detail.set(d);
        s.gazeScale.set(d.gazeScale ?? 1);
      },
      (e) => my === ask && c.toast(t("Could not load the character: {e}", { e: errorWords(e) })),
    );
  });

  // ---- the Bước pane: the tools of the step on view
  const rig = rigTools(s, c, () => view?.inspect());
  const face = expressionTools(s, c, last);
  const motion = motionTools(s, c);
  const file = fileFacts(s, c);
  const empty = h("p", { class: "avl-hint", data: { late: "no-vrm" } });
  const tools = h("div", { class: "avl-tools", data: { ui: "avatar-late" }, hidden: true }, checkWarnings(s, c), empty, rig, face, motion, file);
  c.slots.stepTools.append(tools);
  const parts: [HTMLElement, LatePlace[]][] = [
    [rig, ["rig"]],
    [face, ["expressions", "finished"]],
    [motion, ["review", "finished"]],
    [file, ["review", "finished"]],
  ];
  effect(() => {
    const v = c.view(),
      on = c.shown() && isLate(v) && !!c.chosen();
    if (tools.hidden === on) tools.hidden = !on;
    const has = !!s.facts();
    for (const [el, at] of parts) {
      const hide = !on || !has || !at.includes(v as LatePlace);
      if (el.hidden !== hide) el.hidden = hide;
    }
    const d = s.detail();
    put(empty, !on || has ? "" : d && !d.files.vrm ? t("This character has no preview VRM yet: ask the agent to do this step.") : t("Loading the preview VRM…"));
    if (empty.hidden !== (!on || has)) empty.hidden = !on || has;
  });

  // ---- the frame: one line about the figure
  const line = h("p", { class: "avl-frame-line", data: { late: "frame" }, "aria-live": "polite" });
  c.slots.frame.append(line);
  effect(() => {
    const v = c.view(),
      f = s.facts();
    const on = c.shown() && isLate(v) && !!c.chosen();
    if (line.hidden === on) line.hidden = !on;
    put(
      line,
      !on
        ? ""
        : !f
          ? s.detail() && !s.detail()!.files.vrm
            ? t("No preview VRM yet.")
            : t("Loading the preview VRM…")
          : v === "rig"
            ? t("{bones} standard bones, {springs} swaying bones. Drag the joints or press a pose in Step to try them.", { bones: f.bones, springs: f.springs })
            : v === "expressions"
              ? faceLine(s)
              : motionLine(s),
    );
  });

  return {
    state: () => ({
      vrm: s.detail.peek()?.files.vrm ?? null,
      facts: s.facts.peek(),
      bones: s.bones.peek(),
      springs: s.springs.peek(),
      joints: { ...s.joints.peek() },
      stance: s.stance.peek(),
      face: s.face.peek(),
      strength: s.strength.peek(),
      blink: s.blink.peek(),
      gaze: s.gaze.peek(),
      gazeScale: s.gazeScale.peek(),
      look: s.look.peek(),
      motion: s.motion.peek(),
      playing: s.playing.peek(),
      motions: s.motions.peek().map((m) => ({ id: m.id, name: m.name })),
    }),
    displaying: (id: string, at: string) => {
      const d = s.detail.peek();
      return d?.id === id && d.updatedAt === at && !!d.integrated && !!s.facts.peek() && !!view?.solid();
    },
    probe: () => (view as ReturnType<typeof vrmStepView> | null)?.probe() ?? null,
  };
}
