// HIYUKI's combat kit as the Studio loads it, in one chunk the first time she is chosen: the kit from content and the
// panel that drives it. The kit only reads the controls; the Studio commands stay here.
import { h } from "../../../../packages/project-api/elements";
import {studio} from "../services";
import { gate, kit } from "../../content/effects/hiyuki-combat/kit.mjs";
import { MANUAL } from "../../content/characters/hiyuki-combat/score";
import type { CombatPanel } from "../../content/characters/hiyuki-combat";
import "./panel.css";

export { combat } from "../../content/characters/hiyuki-combat";

/** HIYUKI's combat tools under the clip list. */
export const combatPanel: CombatPanel = (refresh, queue) => {
  const select = (label: string, options: Record<string, string>) =>
    h("select", { "aria-label": label }, Object.entries(options).map(([value, text]) => h("option", { value }, text)));
  const mode = select("Bia tập", { none: "Không bia", hit: "Trong tầm", guard: "Đỡ kiếm", miss: "Ngoài tầm" });
  const view = select("Góc toàn thân", {
    three: "Góc ¾", film: "Điện ảnh", front: "Chính diện", side: "Ngang phải",
    left: "Ngang trái", back: "Sau vai", high: "Trên cao", hands: "Cận tay",
  });
  const fx = h("input", { type: "checkbox", checked: true });
  const inspect = h("input", { type: "checkbox" });
  const link = h("button", { type: "button", title: "Bắt đầu từ thế thủ" }, "Tự nối đòn");
  const status = h("output", {});
  const branches = h("div", { class: "hyk-branches" });
  const root = h("div", { data: { hook: "hiyuki-tools" }, class: "hyk-tools" },
    h("div", {}, mode, view),
    h("div", {}, h("label", {}, fx, "Vệt kiếm"), h("label", {}, inspect, "Điểm khớp")),
    h("div", {}, status, link), branches,
  );
  link.onclick = () => void studio.commands.run("clip.play", MANUAL);
  mode.onchange = () => refresh(true);
  view.onchange = () => {
    void studio.commands.run("camera.shot", "full");
    refresh(false);
  };
  fx.onchange = inspect.onchange = () => refresh(false);
  let previous = "";
  function show(id: string, manual: boolean, text: string) {
    if (status.textContent !== text) status.textContent = text;
    const key = manual ? id + mode.value : "-";
    if (previous === key) return;
    previous = key;
    branches.replaceChildren();
    link.textContent = manual ? "Về thế thủ" : "Tự nối đòn";
    if (!manual) return;
    for (const [to, m] of Object.entries(kit)) {
      const at = gate(id, to, mode.value !== "miss");
      if (at === null) continue;
      const button = h("button", { type: "button", data: { to }, title: m.label },
        to + (at ? " · " + (at - 6) + "–" + (at + 3) : " · " + m.label));
      button.onclick = () => queue(to);
      branches.append(button);
    }
  }
  return { tools: { panel: root, revision: 0 }, view, mode, fx, inspect, show };
};
