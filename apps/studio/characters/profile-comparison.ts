import type * as T from "three";
import { t } from "../lang";
import type { Look } from "../project/actor-look";
import { localTool } from "../project/authoring";
import { part } from "../ui/chunks";
import { h } from "../ui/dom";
import { saveFile, saveJson } from "../ui/download";

const load = part(() => import("./profile-sample"));
type Comparison = NonNullable<Awaited<ReturnType<typeof import("./profile-sample").compareProfile>>>;
type Action = (label: string, args: string) => HTMLButtonElement;

export function profileComparison(button: Action) {
  const enabled = localTool("materialCompare");
  const status = h("p", { role: "status", class: "m-0 text-xs text-dim" });
  const picture = h("div", { class: "grid gap-1" });
  const example = button(t("Neutral sphere"), "compareSphere");
  const actual = button(t("First mesh"), "compareMesh");
  const stop = button(t("Close comparison"), "compareClose");
  const files = h("div", { class: "flex flex-wrap gap-1 [&[hidden]]:hidden", hidden: true },
    button(t("Save comparison PNG"), "compareImage"), button(t("Save comparison data"), "compareData"));
  const root = h("details", { hidden: !enabled, data: { hook: "profile-compare" } },
    h("summary", { class: "cursor-pointer text-xs" }, t("Compare WebGL2 and WebGPU")),
    h("div", { class: "mt-1 grid gap-2" },
      h("p", { class: "m-0 text-xs text-dim" }, t("Neutral colour, same camera. Compares surface shading only. Textures, outlines and animation are excluded.")),
      h("div", { class: "flex flex-wrap gap-1" }, example, actual, stop), picture, status, files));
  let generation = 0, result: Comparison | undefined;
  function clear() {
    generation++;
    result = undefined;
    example.disabled = actual.disabled = false;
    stop.hidden = files.hidden = true;
    status.textContent = "";
    picture.replaceChildren();
  }
  clear();
  async function run(op: string, p: Look, owner: T.Object3D, material: T.Material) {
    if (!enabled) return false;
    if (op === "compareClose") { clear(); return true; }
    if (op === "compareData" && result) { saveJson("material.json", result.report, 2); return true; }
    if (op === "compareImage" && result) {
      const image = result;
      image.sheet.toBlob(blob => { if (blob && result === image) saveFile("material.png", blob); });
      return true;
    }
    if (op !== "compareSphere" && op !== "compareMesh") return false;
    clear();
    const ticket = generation, active = () => ticket === generation && root.isConnected;
    stop.hidden = false;
    example.disabled = actual.disabled = true;
    status.textContent = t("Drawing four views locally…");
    try {
      const kit = await load();
      if (!active()) return false;
      const pair = await kit.compareProfile({ ...p }, active, op === "compareMesh" ? { root: owner, material } : undefined);
      if (!active()) return false;
      if (!pair) throw Error("surface");
      result = pair;
      const { backend, views, glMs, gpuMs } = pair.report;
      pair.sheet.className = "w-full rounded-md bg-inset";
      pair.sheet.setAttribute("role", "img");
      pair.sheet.setAttribute("aria-label", t("WebGL2 above, WebGPU below · 0°, 45°, 90°, 180°"));
      const labels = views.map(({ yaw, delta }) => {
        const values = delta && delta.mean !== null ? "IoU " + delta.iou?.toFixed(3) + " · ΔRGB " + delta.mean.toFixed(2) : "—";
        return h("span", { class: "text-xs tabular-nums" }, yaw + "° · " + values);
      });
      picture.replaceChildren(pair.sheet, ...labels);
      const elapsed = "WebGL2 " + glMs.toFixed(1) + " ms" + (backend === "webgpu" && gpuMs !== null ? " · WebGPU " + gpuMs.toFixed(1) + " ms" : "");
      status.textContent = (backend === "webgpu" ? t("WebGL2 above, WebGPU below · 0°, 45°, 90°, 180°") :
        t("Only WebGL2 is shown. The WebGPU device was unavailable or the shader failed.")) +
        " · " + t("Total including startup and readback") + " · " + elapsed;
      files.hidden = false;
      return true;
    } catch {
      if (active()) status.textContent = t("Cannot compare this primitive. Try the neutral sphere or check WebGL2.");
      return false;
    } finally {
      if (active()) example.disabled = actual.disabled = false;
    }
  }
  return { root, run, clear };
}
