import type { PartStudy } from "../../../../packages/avatar/guide-study.mjs";
import { t } from "../../lang";
import { localTool } from "../../project/authoring";
import { button, WRAP } from "../../ui/button";
import { part } from "../../ui/chunks";
import { commands, fire } from "../../ui/commands";
import { h } from "../../ui/dom";
import { saveFile, saveJson } from "../../ui/download";
import { effect } from "../../ui/store";
import { workshopItem } from "../menu";
import { guideFields } from "./guide-fields";
import { archive, blankTrial, choose, fitting, median, recipes, silhouettes, type Recipe } from "./guide-study";
import type { Wearer } from "./part-attachment";
import type { Inspect } from "./rig";
import { section, when, type LateContext, type LateState } from "./state";

const attach = part(() => import("./part-attachment"));
const cmd = "avatar.partGuide";
const act = (args: string, label: string) => button({ cmd, args, variant: "outline", size: "sm" }, label);
const row = (...items: HTMLElement[]) => h("div", { class: "avl-row " + WRAP }, items);
const hint = () => h("p", { class: "avl-hint", role: "status" });
const select = (name: string) => h("select", { class: "min-w-0 rounded-md border border-edge bg-inset p-1 text-xs", "aria-label": name });

export function guidePanel(s: LateState, c: LateContext, inspect: Inspect) {
  const allowed = localTool("partStudy");
  const gate = when(s, c, ["rig"], () => !allowed ? t("Local part preview is off.") :
    c.locked.peek() || c.reviewing.peek() ? t("Return to the current rig first.") : undefined);
  if (!allowed) {
    commands.add({ ...workshopItem(cmd), ...gate, run: () => false });
    return h("div", { hidden: true });
  }
  const form = guideFields(), status = hint(), cost = hint(), report = hint();
  const open = h("input", { hidden: true, type: "file", accept: ".json" });
  const levels = select(t("Detail level")), kept = select(t("Saved guides"));
  for (const i of [0, 1, 2]) levels.add(h("option", { value: i }, "LOD " + i));
  const pictures = h("canvas", { class: "w-full rounded-md bg-black", role: "img", "aria-label": t("Eight silhouettes") });
  const show = act("show", t("Try on rig")), remove = act("hide", t("Take off"));
  const keep = act("keep", t("Keep guide")), reject = act("reject", t("Discard guide"));
  const download = act("glb", t("Save GLB")), cancel = act("cancel", t("Cancel build"));
  const output = h("div", { class: "grid gap-2 [&[hidden]]:hidden", hidden: true },
    row(levels, show, remove), pictures, report, row(keep, reject),
    row(act("json", t("Save guide")), download, act("zip", t("Save review ZIP"))));
  const manual = act("manual", t("Time manual work")), automatic = act("guide", t("Time guide work")), stop = act("stop", t("Stop timer"));
  const root = section("part-guide", t("Build a part from a guide"),
    h("details", {}, h("summary", { class: "cursor-pointer text-xs" }, t("Local study · original VRM stays intact")),
      h("div", { class: "mt-2 grid gap-2" },
        row(act("import", t("Open guide")), act("list", t("Saved guides")), kept, open),
        form.root, row(act("make", t("Build three levels")), cancel), status, output,
        h("p", { class: "avl-hint" }, t("Time the same part, including repairs. Keep and discard affect this browser only.")),
        row(manual, automatic, stop, act("resetTime", t("Clear times"))), cost)));
  let run = 0, worker: Worker | undefined, owner: Wearer | undefined, built: PartStudy | undefined;
  let pending: ((done: boolean) => void) | undefined;
  let trial = blankTrial(), clock: { mode: "manual" | "guide"; start: number } | undefined;
  const id = () => c.chosen.peek()?.id ?? "";
  const lod = () => Number(levels.value);
  function times() {
    manual.hidden = automatic.hidden = !!clock;
    stop.hidden = !clock;
    const showTime = (samples: number[]) => {
      const ms = median(samples);
      return ms === null ? "—" : (ms / 1000).toFixed(1) + " s × " + samples.length;
    };
    cost.textContent = clock ? (clock.mode === "manual" ? t("Timing manual work…") : t("Timing guide work…")) :
      t("Median per part · manual {manual} · guide {guide}", {
        manual: showTime(trial.times.manual), guide: showTime(trial.times.guide),
      });
  }
  function clear(leave = false) {
    run++;
    worker?.terminate();
    worker = undefined;
    pending?.(false);
    pending = undefined;
    owner?.wear();
    owner = undefined;
    if (!leave) fitting("", "");
    output.hidden = cancel.hidden = true;
    built = undefined;
    trial.decision = "pending";
    status.textContent = "";
  }
  function paint(model: PartStudy) {
    const level = lod(), { report: info, file } = model.levels[level];
    show.disabled = download.disabled = keep.disabled = !file;
    silhouettes(pictures, model, level);
    const reason = { area: t("Small area"), winding: t("Face orientation"), normal: t("Normals"),
      seam: t("Seam"), skin: t("Weights"), uv: "UV", crossings: t("Self-intersections"), body: t("Body intersections") };
    const faults = Object.entries(info.faults).filter(([, n]) => n).map(([k, n]) => reason[k as keyof typeof reason] + " × " + n);
    report.textContent = [
      info.rating === "repair" ? t("Edit the guide and rebuild.") : info.rating === "review" ? t("Review silhouette changes.") : t("Candidate for review"),
      info.checkedBody ? t("Capsules only") : t("Body clipping is unchecked."),
      t("{n} triangles · {calls} draw calls", { n: info.triangles, calls: info.drawCalls }),
      (info.geometryBytes / 1024).toFixed(1) + " KiB · IoU ≥ " + Math.min(...info.iou).toFixed(3),
      model.elapsedMs + " ms", ...faults,
    ].join(" · ");
    output.hidden = false;
  }
  function list(w: Wearer) {
    const rows = recipes(id(), w.revision());
    kept.replaceChildren(h("option", { value: "" }, t("Saved guides") + " (" + rows.length + ")"),
      ...rows.map(r => h("option", { value: r.source }, r.guide.kind + " · " + r.source.slice(0, 8))));
    kept.hidden = false;
    return rows;
  }
  async function fit(model: PartStudy, host: Wearer, ticket: number) {
    const level = lod();
    if (!model.levels[level].file) return false;
    const module = await attach();
    if (ticket !== run) return false;
    const part = await module.wearPart(host, model, level);
    if (ticket !== run || owner !== host || !gate.enabled()) { part.dispose(); return false; }
    host.wear(part);
    fitting(id(), host.revision(), model, level);
    status.textContent = t("Visible on this rig and in Review for the same VRM.");
    return true;
  }
  async function generate(input: unknown, w: Wearer, ticket: number, imported: boolean, prior?: Recipe) {
    const job = worker = new Worker(new URL("./guide-worker.ts", import.meta.url), { type: "module" });
    cancel.hidden = false;
    status.textContent = t("Building local geometry…");
    return new Promise<boolean>((resolve) => {
      pending = resolve;
      const finish = (model?: PartStudy) => {
        job.terminate();
        if (run !== ticket) return resolve(false);
        pending = worker = undefined;
        cancel.hidden = true;
        if (!model || !gate.enabled() || (prior && model.source !== prior.source)) {
          status.textContent = t("Check the guide, point spacing, even side count and joint positions.");
          return resolve(false);
        }
        owner = w;
        built = model;
        levels.value = String(prior?.lod ?? 0);
        if (prior) trial = { decision: "keep", times: prior.times };
        if (imported) form.load(model.guide);
        paint(model);
        times();
        status.textContent = t("Review each level before keeping the guide.");
        resolve(true);
      };
      job.onmessage = ({ data }) => finish(data?.result);
      job.onerror = job.onmessageerror = () => finish();
      job.postMessage(input);
    });
  }

  commands.add({
    ...workshopItem(cmd), ...gate,
    async run(value) {
      const op = value ?? "make";
      if (op === "cancel") { clear(); return true; }
      if (op === "import") { open.click(); return true; }
      if (op === "state") return built && { source: built.source, levels: built.levels.map(l => l.report), lod: lod(), ...structuredClone(trial) };
      if (op === "manual" || op === "guide") {
        if (clock) return false;
        clock = { mode: op, start: performance.now() };
        times();
        return true;
      }
      if (op === "stop" || op === "resetTime") {
        if (op === "resetTime") trial.times = blankTrial().times;
        else if (clock) {
          const group = trial.times[clock.mode];
          group.push(Math.round(performance.now() - clock.start));
          if (group.length > 24) group.shift();
        }
        clock = undefined;
        times();
        return true;
      }
      if (op === "make" || op === "load" || op instanceof File) {
        const fromShelf = kept.value;
        clear();
        const ticket = run;
        try {
          const host = (await inspect())?.wearer;
          if (!host || !gate.enabled() || ticket !== run) return false;
          const saved = op === "load" ? recipes(id(), host.revision()).find(r => r.source === fromShelf) : undefined;
          if (op === "load" && !saved) return false;
          let input: unknown;
          if (op instanceof File) {
            if (op.size > 65536) throw Error("size");
            const json = JSON.parse(await op.text());
            input = json?.guide ?? json;
          } else if (saved) input = saved.guide;
          else {
            const lib = await attach();
            if (ticket !== run) return false;
            input = form.read((bone, scale) => lib.capsules(host.vrm, bone, scale));
          }
          if (ticket !== run || !gate.enabled()) return false;
          if (op !== "make") { clock = undefined; trial = blankTrial(); times(); }
          return await generate(input, host, ticket, op !== "make", saved);
        } catch {
          if (ticket === run) { clear(); status.textContent = t("Check the JSON, dimensions and anchor joint."); }
          return false;
        }
      }
      let ticket = run;
      try {
        if (op === "list") {
          const w = (await inspect())?.wearer;
          if (!w || ticket !== run) return false;
          return list(w).length;
        }
        const m = built, w = owner;
        if (!m || !w) return false;
        if (op === "hide" || op === "level" || op === "show") {
          ticket = ++run;
          fitting("", "");
          w.wear();
          status.textContent = "";
          paint(m);
          return op !== "show" || await fit(m, w, ticket);
        }
        const file = m.levels[lod()].file;
        if (op === "json") saveJson("guide.json", m.guide, 2);
        else if (op === "glb" && file) saveFile(m.guide.kind + "-lod" + lod() + ".glb", new Blob([file], { type: "model/gltf-binary" }));
        else if (op === "zip") return await archive(m, lod(), w.revision(), structuredClone(trial), () => ticket === run);
        else if (op === "keep" || op === "reject") {
          if (op === "keep" && !file) return false;
          if (clock) { c.toast(t("Stop the timer before deciding.")); return false; }
          const recipe: Recipe = { ...trial, decision: op, id: id(), rig: w.revision(), guide: m.guide, source: m.source, lod: lod() };
          if (!choose(recipe)) { status.textContent = t("Guide shelf full. Discard a saved guide first."); return false; }
          trial.decision = op;
          if (op === "reject") { run++; w.wear(); fitting("", ""); }
          list(w);
          status.textContent = op === "keep" ? t("Guide kept on this device.") : t("Guide removed from this device.");
        } else return false;
        return true;
      } catch {
        if (ticket === run) status.textContent = t("Could not open the part, storage or download.");
        return false;
      }
    },
  });
  open.addEventListener("change", () => {
    const file = open.files?.[0];
    open.value = "";
    if (file) void fire(cmd, file);
  });
  levels.addEventListener("change", () => void fire(cmd, "level"));
  kept.addEventListener("change", () => { if (kept.value) void fire(cmd, "load"); });
  form.root.addEventListener("input", () => clear());
  effect(() => {
    const place = c.view(), shown = c.shown(), who = c.chosen()?.id, facts = s.facts();
    const blocked = c.locked() || c.reviewing();
    root.hidden = blocked || !facts || !shown || !who || place !== "rig";
    clear(place === "review" && shown && !blocked);
    kept.hidden = true;
    kept.replaceChildren();
    trial = blankTrial();
    clock = undefined;
    times();
  });
  return root;
}
