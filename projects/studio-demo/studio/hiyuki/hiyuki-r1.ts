// HIYUKI's R1 moves as the Studio loads it, in one chunk: the moves from content and the panel that drives them.
import { say } from "../../../../packages/project-api/words";
import { h } from "../../../../packages/project-api/elements";
import {studio} from "../services";
import type { R1Controls } from "../../content/characters/hiyuki-r1";
import "./panel.css";

export { r1Skills } from "../../content/characters/hiyuki-r1";

/** The R1 tools: camera, effects and, for Hỏa Luân, the choice of mix. Changing the camera reframes the shot first. */
export function r1Panel(): R1Controls {
  const view = h("select", { "aria-label": say("R1 camera", "Góc máy R1") },
    h("option", { value: "film" }, say("Cinematic", "Điện ảnh")), h("option", { value: "wide" }, say("Wide view", "Góc rộng")));
  const fx = h("input", { type: "checkbox", checked: true });
  const mix = h("select", { "aria-label": say("Hỏa Luân sounds", "Âm thanh Hỏa Luân") },
    h("option", { value: "B" }, say("B · Impact", "B · Va chạm")), h("option", { value: "A" }, say("A · Whirlwind", "A · Gió xoáy")));
  const panel = h("div", { class: "hyk-tools", data: { hook: "hiyuki-tools", r1: true } },
    h("div", {}, view, h("label", {}, fx, "VFX")));
  let listener: (control: "view" | "fx" | "mix") => void = () => {};
  fx.onchange = () => listener("fx");
  view.onchange = () => {
    void studio.commands.run("camera.shot", "full");
    listener("view");
  };
  mix.onchange = () => listener("mix");
  return {
    tools: { panel, revision: 0 }, view, fx, mix,
    showMix(on) {
      if (on) panel.append(mix);
      else mix.remove();
    },
    onChange(next) { listener = next; },
  };
}
