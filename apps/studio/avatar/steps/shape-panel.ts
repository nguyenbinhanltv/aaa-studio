// The artist can compose a runtime map without editing JSON. The map is a separate download.
import type { Driver } from "../../../../packages/animation/corrective";
import { t } from "../../lang";
import { localTool } from "../../project/authoring";
import { button, WRAP } from "../../ui/button";
import { commands } from "../../ui/commands";
import { h } from "../../ui/dom";
import { saveJson } from "../../ui/download";
import { effect } from "../../ui/store";
import { workshopItem } from "../menu";
import type { Inspect } from "./rig";
import { when, type LateContext, type LateState } from "./state";

const cmd = "avatar.shapeMap";
const act = (args: string, label: string) => button({ cmd, args, variant: "outline", size: "sm" }, label);
const row = (...items: HTMLElement[]) => h("div", { class: "avl-row " + WRAP }, items);
const css = "w-full min-w-0 rounded-md border border-edge bg-inset p-1 text-sm text-fg";
const field = (title: string, input: HTMLElement) => h("label", { class: "grid min-w-0 gap-1 text-xs" }, title, input);

type Review = NonNullable<Awaited<ReturnType<Inspect>>>;
type Pair = NonNullable<ReturnType<Review["compare"]>>;
function draw(canvas: HTMLCanvasElement, pair: Pair) {
  const n = pair.report.size;
  canvas.height = n;
  canvas.width = n * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  pair.masks.forEach((mask, i) => {
    const pixels = ctx.createImageData(n, n);
    mask.forEach((v, j) => { if (v) pixels.data.fill(255, 4 * j, 4 * j + 4); });
    ctx.putImageData(pixels, i * n, 0);
  });
}
export function shapePanel(s: LateState, c: LateContext, inspect: Inspect) {
  const enabled = localTool("correctives");
  const gate = when(s, c, ["rig"], () => !enabled ? t("Local shape preview is off.") :
    c.locked.peek() || c.reviewing.peek() ? t("Return to the current rig first.") : undefined);
  const shape = h("select", { class: css }), bone = h("select", { class: css },
    ["left", "right"].flatMap(side => ["LowerLeg", "LowerArm", "UpperArm", "Shoulder"].map(j =>
      h("option", { value: side + j }, side + j))));
  const start = h("input", { class: css, type: "number", value: 40, min: 1, max: 178 });
  const full = h("input", { class: css, type: "number", value: 110, min: 2, max: 180 });
  const gain = h("input", { class: css, type: "number", value: 1, min: 0.01, max: 1, step: 0.01 });
  const info = h("p", { class: "avl-hint", role: "status" });
  const feedback = h("p", { class: "avl-hint", role: "status" });
  const metrics = h("p", { class: "avl-hint" });
  const labels = t("Before and after at the same pose");
  const pictures = h("canvas", { class: "w-full rounded-md bg-black", role: "img", "aria-label": labels });
  const result = h("div", { hidden: true }, h("p", { class: "avl-hint" }, labels), pictures, metrics,
    row(act("accept", t("Save as accepted")), act("revise", t("Save for revision"))));
  const list = h("ol", { class: "m-0 grid gap-1 break-all pl-4 text-xs" });
  const controls = h("div", { hidden: true, class: "grid gap-2 [&[hidden]]:hidden" },
    field(t("Unused shape key"), shape), field(t("Driving joint"), bone),
    h("div", { class: "grid grid-cols-3 gap-1" }, field(t("Start (°)"), start), field(t("Full (°)"), full), field(t("Gain"), gain)),
    row(act("add", t("Add rule")), act("pop", t("Undo last rule"))), list,
    row(act("apply", t("Apply map")), act("save", t("Save map"))));
  const compare = row(act("before", t("Before")), act("after", t("After")), act("compare", t("Compare this pose")));
  const root = h("details", { hidden: !enabled }, h("summary", { class: "cursor-pointer text-xs" }, t("Edit corrective rules")),
    h("div", { class: "mt-2 grid gap-2" }, row(act("open", t("Read rig and map"))), info, controls, compare, feedback, result));
  let host: Review | undefined, rules: Driver[] = [], available: { mesh: string; morph: string }[] = [];
  let record: object | undefined;
  function invalidate() {
    result.hidden = true;
    feedback.textContent = "";
    record = undefined;
  }
  function redraw() {
    invalidate();
    list.replaceChildren(...rules.map(d => h("li", null,
      d.bone + " → " + d.mesh + " / " + d.morph + " · " + d.start + "–" + d.full + "° × " + d.gain)));
  }
  effect(() => {
    s.facts(); c.view(); c.chosen(); c.shown();
    controls.hidden = true;
    host = undefined;
    rules = [];
    available = [];
    info.textContent = "";
    redraw();
  });
  effect(() => {
    compare.hidden = !s.driving();
    s.stance(); s.joints();
    invalidate();
  });
  commands.add({
    ...workshopItem(cmd), ...gate,
    async run(a) {
      const now = await inspect();
      if (!now || !gate.enabled()) return false;
      if (a === "open" || a == null) {
        const map = now.template();
        host = now;
        available = map.available;
        rules = now.current()?.targets ?? [];
        shape.replaceChildren(...available.map(({ mesh, morph }, i) => h("option", { value: i }, mesh + " / " + morph)));
        controls.hidden = !available.length;
        info.textContent = available.length ? t("One rule per shape. Stop the current correction before applying edits.") :
          t("Add an unused shape key in Blender, export a copy and reopen the rig.");
        redraw();
        return true;
      }
      if (a === "before" || a === "after") return now.before(a === "before");
      if (a === "compare") {
        invalidate();
        try {
          const camera = c.stage.camera();
          const pair = camera && now.compare(camera);
          if (!pair) throw Error("sample");
          draw(pictures, pair);
          const { before, after, overlap } = pair.report;
          const mm = (v: number | null) => v === null ? "—" : v.toFixed(3);
          metrics.textContent = t("Silhouette IoU {iou} · seam gap {a} → {b} mm · volume estimate {v} → {w} L", {
            iou: overlap.iou.toFixed(4), a: mm(before.maxSeamGapMm), b: mm(after.maxSeamGapMm),
            v: (1000 * Math.abs(before.signedVolumeM3)).toFixed(3), w: (1000 * Math.abs(after.signedVolumeM3)).toFixed(3),
          }) + " " + t("Affected meshes only. Open surfaces may distort volume.");
          record = { ...pair.report, pose: s.stance.peek(), angles: { ...s.joints.peek() } };
          result.hidden = false;
          return true;
        } catch {
          feedback.textContent = t("Keep the affected meshes in view and below 200,000 vertices.");
          return false;
        }
      }
      if (a === "accept" || a === "revise") {
        if (!record || !s.driving.peek()) return false;
        saveJson("corrective-review.json", { ...record, decision: a }, 2);
        return true;
      }
      if (host !== now || !available.length) return false;
      if (a === "add") {
        const target = available[shape.selectedIndex];
        if (!target || rules.length >= 32 || rules.some(d => d.mesh === target.mesh && d.morph === target.morph) ||
            [start, full, gain].some(e => !e.value || !e.checkValidity()) || full.valueAsNumber <= start.valueAsNumber) {
          feedback.textContent = t("Choose another key and set a valid angle range and gain.");
          return false;
        }
        rules.push({ ...target, bone: bone.value, start: start.valueAsNumber, full: full.valueAsNumber, gain: gain.valueAsNumber });
        redraw();
        return true;
      }
      if (a === "pop") { rules.pop(); redraw(); return true; }
      if (!rules.length) return false;
      const data = { version: 1, rig: now.wearer.revision(), mode: "runtime", targets: rules };
      if (a === "save") { saveJson("corrective.json", data, 2); return true; }
      if (a !== "apply") return false;
      if (now.drive(data)) return true;
      feedback.textContent = t("Stop the active map and check the joint and unused shape key.");
      return false;
    },
  });
  return root;
}
