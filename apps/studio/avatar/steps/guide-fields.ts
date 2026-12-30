import type { Capsule, Guide } from "../../../../packages/avatar/guide-study.mjs";
import { t } from "../../lang";
import { h } from "../../ui/dom";

const fieldClass = "min-w-0 w-full rounded-md border border-edge bg-inset px-2 py-1 text-sm text-fg";
const label = (name: string, child: HTMLElement) => h("label", { class: "grid min-w-0 gap-1 text-xs" }, name, child);
const grid = (...kids: HTMLElement[]) => h("div", { class: "grid grid-cols-2 gap-2" }, kids);
const number = (value: number, min: number, max: number, step: number | string = "any") =>
  h("input", { class: fieldClass, type: "number", value, min, max, step, required: true });

export function guideFields() {
  const kind = h("select", { class: fieldClass },
    h("option", { value: "hair" }, t("Hair lock")), h("option", { value: "cloth" }, t("Cloth strip")),
    h("option", { value: "accessory" }, t("Rigid accessory")));
  const anchor = h("select", { class: fieldClass },
    ["head", "neck", "chest", "spine", "hips", "leftHand", "rightHand", "leftShoulder", "rightShoulder"].map(v =>
      h("option", { value: v }, v)));
  const points = h("textarea", { class: fieldClass, rows: 3, maxlength: 4096, spellcheck: "false",
    value: "[[0,0.08,-0.12], [0,-0.04,-0.16], [0,-0.23,-0.17]]" });
  const axis = h("input", { class: fieldClass, value: "[1,0,0]", maxlength: 100 });
  const width = number(0.043, 0.002, 2), thickness = number(0.012, 0.001, 2);
  const segments = number(48, 8, 192, 1), sides = number(12, 4, 32, 2), seed = number(0, 0, 2147483647, 1);
  const twist = number(0, -270, 270), taper = number(0.92, 0, 0.98);
  const joints = number(5, 2, 12, 1);
  const knots = h("input", { class: fieldClass, placeholder: "[0,0.25,0.5,0.75,1]", maxlength: 512 });
  const spring = h("input", { type: "checkbox", checked: true });
  const stiffness = number(1, 0, 4), gravity = number(0.12, 0, 2), drag = number(0.45, 0, 1);
  const rig = h("fieldset", { class: "grid min-w-0 gap-2 [&[hidden]]:hidden" },
    label(t("Joints"), joints), label(t("Joint positions from 0 to 1, blank for even spacing"), knots),
    h("label", { class: "flex items-center gap-2 text-xs" }, spring, t("Spring chain")),
    grid(label(t("Stiffness"), stiffness), label(t("Gravity"), gravity), label(t("Drag"), drag)));
  const testBody = h("input", { type: "checkbox" }), radius = number(1, 0.25, 2);
  const body = h("p", { class: "avl-hint" });
  let obstacles: Capsule[] = [];
  const paint = () => {
    rig.hidden = rig.disabled = kind.value === "accessory";
    stiffness.disabled = gravity.disabled = drag.disabled = !spring.checked;
    radius.disabled = !testBody.checked;
    body.textContent = testBody.checked ? t("Approximate the body in the current pose.") :
      obstacles.length ? t("Use the guide’s body capsules.") : t("Body clipping is unchecked.");
  };
  kind.addEventListener("change", () => {
    anchor.value = kind.value === "hair" ? "head" : kind.value === "cloth" ? "hips" : "rightHand";
    taper.value = kind.value === "hair" ? "0.92" : "0";
    knots.value = "";
    obstacles = [];
    if (joints.valueAsNumber < 2) joints.value = "5";
    paint();
  });
  anchor.addEventListener("change", () => { obstacles = []; paint(); });
  testBody.addEventListener("change", paint);
  spring.addEventListener("change", paint);
  paint();
  const root = h("div", { class: "grid min-w-0 gap-2" },
    grid(label(t("Part type"), kind), label(t("Anchor joint"), anchor)),
    label(t("Guide points in metres relative to the anchor"), points),
    grid(label(t("Width (m)"), width), label(t("Thickness (m)"), thickness)),
    h("details", {}, h("summary", { class: "cursor-pointer text-xs" }, t("Topology and weights")),
      h("div", { class: "mt-2 grid gap-2" }, grid(label(t("Segments"), segments), label(t("Sides"), sides),
        label(t("Taper"), taper), label(t("Twist (°)"), twist), label(t("Seed"), seed), label(t("Width axis"), axis)),
      h("p", { class: "avl-hint" }, t("Changing segments, sides or LOD changes vertex indices.")), rig)),
    h("label", { class: "flex items-center gap-2 text-xs" }, testBody, t("Fit body capsules")),
    label(t("Capsule radius multiplier"), radius), body);

  function read(fit: (bone: string, scale: number) => Capsule[]) {
    const rigid = kind.value === "accessory";
    const auto = testBody.checked;
    if (auto && !radius.checkValidity()) throw Error("radius");
    const blocked = auto ? fit(anchor.value, radius.valueAsNumber) : obstacles;
    if (auto && !blocked.length) throw Error("capsules");
    const bounce = !rigid && spring.checked;
    return {
      version: 1, kind: kind.value, anchor: anchor.value, points: JSON.parse(points.value),
      axis: JSON.parse(axis.value), width: width.valueAsNumber, thickness: thickness.valueAsNumber,
      segments: segments.valueAsNumber, sides: sides.valueAsNumber, seed: seed.valueAsNumber,
      twist: twist.valueAsNumber, taper: taper.valueAsNumber, joints: rigid ? 1 : joints.valueAsNumber,
      ...(!rigid && knots.value.trim() && { knots: JSON.parse(knots.value) }),
      spring: bounce, obstacles: blocked,
      ...(bounce && { dynamics: { stiffness: stiffness.valueAsNumber, drag: drag.valueAsNumber, gravity: gravity.valueAsNumber } }),
    };
  }
  function load(g: Guide) {
    kind.value = g.kind;
    anchor.value = g.anchor;
    points.value = JSON.stringify(g.points);
    axis.value = JSON.stringify(g.axis);
    width.valueAsNumber = g.width;
    thickness.valueAsNumber = g.thickness;
    segments.valueAsNumber = g.segments;
    sides.valueAsNumber = g.sides;
    seed.valueAsNumber = g.seed;
    twist.valueAsNumber = g.twist;
    taper.valueAsNumber = g.taper;
    joints.valueAsNumber = g.joints;
    knots.value = g.knots ? JSON.stringify(g.knots) : "";
    spring.checked = g.spring;
    stiffness.valueAsNumber = g.dynamics?.stiffness ?? 1;
    gravity.valueAsNumber = g.dynamics?.gravity ?? 0.12;
    drag.valueAsNumber = g.dynamics?.drag ?? 0.45;
    testBody.checked = false;
    obstacles = g.obstacles;
    paint();
  }
  return { root, read, load };
}
