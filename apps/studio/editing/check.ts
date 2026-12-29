// Use the existing motion jury. Show unmeasurable checks separately and include the last sample even when Play wraps.
import type { End } from "../../../packages/animation/edit";
import type { Residual } from "../../../packages/animation/pins";
import { seams } from "../../../packages/animation/seams";
import { t } from "../lang";
import type { Judged } from "../motions/judged";
import { button } from "../ui/button";
import { cmd, heading, limbs, note, row } from "./fields";
import type { Pose } from "./pose";

export const measure = (r: Residual) => limbs[r.bone] + " · " + r.mm.toFixed(1) + " mm" +
  (r.degrees === null ? "" : " · " + r.degrees.toFixed(1) + "°") +
  (r.reach !== "within" ? " · " + t("Out of reach") : r.weight < 0.999 ? " · " + t("Fading") : "");

export function checks(pose: Pose, result: readonly Judged[] | undefined, reading: boolean, correct = true) {
  const out: HTMLElement[] = [button({ size: "sm", cmd: "edit.inspect", disabled: reading }, reading ? t("Checking…") : t("Check this copy"))];
  const current = pose.stand.editResult(), readings = current?.residuals ?? [];
  if (current) for (const { label, first, last, step, turn, speed, ankle } of seams(pose.edit, current.motion)) {
    out.push(heading(t("{label} · frames {a}–{b}", { label: label || t("Loop"), a: first, b: last })),
      note(t("Largest change per frame")),
      row(cmd(t("Hips · {n} mm", { n: step.value.toFixed(1) }), "seek", { frame: step.at, bone: "hips" }),
        cmd(t("Turn · {n}°", { n: turn.value.toFixed(1) }), "seek", { frame: turn.at, bone: "hips" })),
      row(cmd(t("Velocity · {n} m/s", { n: speed.value.toFixed(2) }), "seek", { frame: speed.at, bone: "hips" }),
        ankle ? cmd(t("Support · {n} mm", { n: ankle.value.toFixed(1) }), "seek", { frame: ankle.at }) :
          note(t("No shared support."))));
  }
  const worst = new Map<string, Residual>();
  for (const r of readings) {
    const last = worst.get(r.id);
    if (r.weight < 0.999) continue;
    if (!last || Math.max(last.mm, 4 * (last.degrees ?? 0)) < Math.max(r.mm, 4 * (r.degrees ?? 0))) worst.set(r.id, r);
  }
  out.push(heading(t("Pin error at full strength")));
  if (!worst.size) out.push(note(t("No fully locked samples.")));
  for (const r of worst.values()) {
    const failed = r.mm > 2 || (r.degrees ?? 0) > 0.5;
    out.push(note((failed ? t("Check") : t("Pass")) + " · " + measure(r)),
      row(cmd(t("Frame {n}", { n: r.frame }), "seek", { frame: r.frame, bone: r.bone }),
        correct && failed && r.id !== "support" && cmd(t("Try closer"), "correct", { frame: r.frame, bone: r.bone })));
  }
  if (!result) return out;
  out.push(heading(t("Motion checks")));
  if (!result.length) out.push(note(t("No issues found.")));
  for (const f of result) {
    const side = f.side;
    const foot = ["floor", "planted", "legs"].includes(f.rule);
    const bone: End | undefined = side ? `${side}${foot ? "Foot" : "Hand"}` : undefined;
    const text = [f.rule, bone && limbs[bone], f.unread || f.much === null ? t("Not measured") :
      f.much.toFixed(2) + " / " + f.limit + " " + f.unit].filter(Boolean).join(" · ");
    out.push(note(text));
    if (f.frame !== undefined) {
      const where = { frame: f.frame, bone };
      out.push(row(cmd(t("Frame {n}", { n: f.frame }), "seek", where),
        correct && !!bone && foot && cmd(t("Try a pin"), "correct", { ...where, value: f.rule })));
    }
  }
  return out;
}
