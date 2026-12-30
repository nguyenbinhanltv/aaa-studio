// Explicit opt-in, opening a fresh window. Do not navigate away from the current draft or grant permissions.
import { t } from "../lang";
import { asksTeam, localAuthoring, teamAvailable, teamEditing } from "../project/authoring";
import { projectLink } from "../project/links";
import { clearStats, collecting, motionFrame, motionStats } from "../project/motion-stats";
import { onlyLook } from "../project/shared";
import { button } from "../ui/button";
import type { Command } from "../ui/commands";
import { h } from "../ui/dom";
import { saveJson } from "../ui/download";

const cmd = "motion.options";
const act = (args: string, label: string) => button({ cmd, args, variant: "outline", size: "sm" }, label);
const row = (...kids: HTMLElement[]) => h("div", { class: "flex flex-wrap gap-1" }, kids);
const words = {
  motionSprings: t("Spring tools"), actorLook: t("Character material profiles"), correctives: t("Corrective shapes"),
  partStudy: t("Guide parts"), materialCompare: t("Compare WebGL2 and WebGPU"), motionStats: t("Local diagnostics"),
};
type Tool = keyof typeof words;
const tools = Object.keys(words) as Tool[];
const standard = ["motionSprings", "actorLook", "correctives"];
export function rollout(active: () => boolean) {
  const label = t("Animation tools and access");
  const original = new URLSearchParams(location.search);
  const local = localAuthoring();
  const off = h("option", { value: "0" }, t("Motion editing off"));
  const own = h("option", { value: "1" }, t("Private drafts"));
  const team = h("option", { value: "team" }, t("Team copies"));
  const mode = h("select", { class: "w-full rounded-md border border-edge bg-inset p-1 text-xs", "aria-label": t("Motion edit storage") }, off, own, team);
  const flags = new Map<Tool, HTMLInputElement>();
  const rows = tools.map(k => {
    const check = h("input", { type: "checkbox" });
    flags.set(k, check);
    return h("label", { class: "flex items-center gap-2 text-xs [&[hidden]]:hidden", hidden: !local && k !== "motionStats" }, check, words[k]);
  });
  const link = h("a", { class: "text-xs font-medium underline underline-offset-4", target: "_blank", rel: "noopener noreferrer" },
    t("Open these settings in a new tab"));
  const note = h("p", { class: "m-0 text-xs text-dim" });
  const report = h("p", { class: "m-0 text-xs text-dim", role: "status" });
  const data = h("div", { class: "grid gap-1 [&[hidden]]:hidden" }, report,
    row(act("read", t("Refresh statistics")), act("save", t("Save statistics")), act("clear", t("Clear statistics"))));
  const presets = row(act("standard", t("Standard tools")), act("study", t("Local studies")), act("off", t("Turn all off")));
  const root = h("details", { hidden: true, class: "min-w-0", data: { hook: "motion-options" } },
    h("summary", { class: "cursor-pointer text-xs text-dim" }, label),
    h("div", { class: "mt-2 grid gap-2" }, note, presets, mode, ...rows,
      h("p", { class: "m-0 text-xs text-dim" }, t("Save this project before switching. Private drafts stay on this computer. No automatic copy to a team.")),
      link, data));
  const allowed = () => active() && !onlyLook() && (local || teamAvailable() || asksTeam());
  let previous: boolean | undefined, sampling = false;
  function settings() {
    const available = teamAvailable();
    own.disabled = own.hidden = !local;
    team.disabled = team.hidden = !available;
    if (mode.value === "team" && !available || mode.value === "1" && !local) mode.value = "0";
    const q = new URLSearchParams();
    q.set("ws", "animation");
    for (const key of ["item", "clip", "arena", "avatars"]) {
      const value = new URLSearchParams(location.search).get(key);
      if (value) q.set(key, value);
    }
    q.set("motionEdit", mode.value);
    for (const [k, check] of flags) {
      check.disabled = (!local && k !== "motionStats") || (k === "materialCompare" && !flags.get("actorLook")!.checked) ||
        (k === "motionStats" && !local && mode.value !== "team") || (k === "motionSprings" && mode.value === "0");
      q.set(k, !check.disabled && check.checked ? "1" : "0");
    }
    link.href = projectLink(q);
    note.textContent = teamEditing() ? t("This tab edits team copies. Only invited editors can save.") :
      asksTeam() ? t("Team editing is unavailable for this project.") :
      local && original.get("motionEdit") !== "0" ? t("This tab uses private drafts.") : t("Motion editing is off in this tab.");
  }
  function preset(name: string) {
    const current = name === "current";
    mode.value = current && asksTeam() ? "team" : name === "off" || !local || current && original.get("motionEdit") === "0" ? "0" : "1";
    for (const [key, field] of flags) {
      const usual = standard.includes(key);
      field.checked = current ? (usual ? original.get(key) !== "0" : original.get(key) === "1") :
        name === "study" || name === "standard" && usual;
    }
    settings();
  }
  function summarize() {
    const stats = motionStats();
    if (!stats) return;
    report.textContent = t("{n} frames · p95 {ms} ms · {fail} save errors · {diff} export differences · {missing} unreadable", {
      n: stats.window, ms: stats.p95Ms ?? "—", fail: stats.draft.failed + stats.project.failed + stats.refused,
      diff: stats.drift, missing: stats.missing,
    });
  }
  root.addEventListener("change", settings);
  root.addEventListener("toggle", () => { if (root.open) { settings(); summarize(); } });
  function draw() {
    root.hidden = !allowed();
    sampling = !root.hidden && collecting();
    data.hidden = !sampling;
    if (root.hidden || teamAvailable() === previous) return;
    previous = teamAvailable();
    preset("current");
    if (!local) presets.replaceChildren(act("off", t("Turn all off")));
  }
  const command: Command = {
    id: cmd, title: label, group: t("Animation"), enabled: allowed,
    why: () => allowed() ? undefined : t("Open Animation on a local or permitted team project."),
    run(op) {
      if (!allowed()) return false;
      root.open = true;
      if (!op) { root.scrollIntoView({ block: "nearest" }); return true; }
      if (op === "off" || local && (op === "study" || op === "standard")) { preset(op); return true; }
      const stats = motionStats();
      if (!stats) return false;
      if (op === "clear") clearStats();
      else if (op === "save") saveJson("animation-statistics.json", stats, 2);
      else if (op !== "read") return false;
      summarize();
      return true;
    },
  };
  return { root, command, draw, each() { if (sampling) motionFrame(active()); } };
}
