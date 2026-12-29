import { CURVES, ENDS, firstTick, lastTick, tickAt } from "../../../packages/animation/edit";
import type { Human } from "../../../packages/animation/human";
import { intoPinSpace, limbOf, localOf, spin, xyz } from "../../../packages/animation/pins";
import { FPS } from "../../../packages/animation/text";
import { t } from "../lang";
import { h } from "../ui/dom";
import { input } from "../ui/field";
import { postureFields } from "./posture";
import { conflicts } from "./actions";
import { choice, cmd, heading, limbs, note, number, pair, row, send, triple } from "./fields";
import { isEnd, toDegrees, type Pose, type Tool } from "./pose";

const tools: [Tool, string][] = [
  ["pin", t("Pins")], ["pose", t("Pose")], ["mix", t("Mix")],
  ["fit", t("Fit pose")], ["check", t("Check")], ["cues", t("Cues")],
];
const curves = [t("Auto"), t("Linear"), t("Smooth"), t("Ease in"), t("Ease out"), t("Hold"), t("Overshoot")];
const maskOptions: [string, string][] = [
  ["all", t("All bones")], ["upper", t("Upper body")], ["lower", t("Legs")],
  ["arms", t("Arms")], ["hands", t("Hands")], ["bone", t("Selected bone")],
];

function pins(p: Pose, i: number) {
  const pin = p.selected(p.edit, i, true);
  const out: HTMLElement[] = [
    h("div", { class: "grid min-w-0 grid-cols-2 gap-1" }, ENDS.map((b) => cmd(limbs[b], "bone", { bone: b }, b === p.bone))),
    note(t("Drag a handle. Shift changes depth. The end frame is excluded.")),
  ];
  if (!pin) {
    out.push(pair(number(t("Length in frames"), p.length, (value) => ({ op: "option", id: "length", value })), cmd(t("Pin here"), "pin")));
  } else {
    const { id, bone, target, turn, space, pole } = pin;
    out.push(
      pair(number(t("First frame"), firstTick(pin.start), (v) => ({ op: "pinRange", id, range: [v, firstTick(pin.end)] })),
        number(t("First unlocked frame"), firstTick(pin.end), (v) => ({ op: "pinRange", id, range: [firstTick(pin.start), v] }))),
      ...(pin.outside ? [
        pair(number(t("Before pin · frames"), pin.outside[0] * FPS, (value) => ({ op: "pinBefore", id, value }), 0.01),
          number(t("After pin · frames"), pin.outside[1] * FPS, (value) => ({ op: "pinAfter", id, value }), 0.01)),
        note(t("The pin is fully on inside the range. Outside it, the stronger transition wins.")),
        cmd(t("Split pin"), "splitPin", { id }),
      ] : [pair(number(t("Ease · frames"), tickAt(pin.fade), (value) => ({ op: "pinRange", id, value })), cmd(t("Split pin"), "splitPin", { id }))]),
      choice(t("Space"), space, [["world", t("World")], ["hips", t("Hips")], ["prop", t("Prop")]], (value) => ({ op: "space", id, value })),
      triple(t("Target XYZ · m"), target, (point) => ({ op: "target", id, point })),
      row(cmd(t("Lock rotation"), "lock", { id }, !!turn), cmd(t("Pole"), "toggle", { value: "pole" }, p.pole)),
    );
    if (turn) out.push(triple(t("Rotation XYZ · °"), toDegrees(spin(turn)), (point) => ({ op: "orientation", id, point }), 1));
    if (p.pole) {
      const { frame, distance, prop } = p.pinBasis(pin, i);
      const joint = frame.at.get(limbOf(bone).bones[1])!;
      const towards = pole ?? intoPinSpace(p.body, frame, space, distance, prop).point(joint);
      out.push(triple(t("Bend toward XYZ · m"), towards, (point) => ({ op: "pole", id, point })), row(cmd(t("Automatic bend"), "pole", { id })));
    }
    out.push(row(cmd(t("Match FK"), "match", {}, undefined, !p.selected(p.edit, i)), cmd(t("Remove pin"), "removePin", { id })));
  }
  if (p.edit.pins.length) out.push(row(...p.edit.pins.map((a) =>
    cmd(t("{bone} · {a}–{b}", { bone: limbs[a.bone], a: firstTick(a.start), b: firstTick(a.end) - 1 }), "goPin", { id: a.id }, pin === a))));
  return out;
}

function layers(p: Pose) {
  const layer = p.edit.layers[p.layer];
  if (!layer) return [cmd(t("New layer"), "newLayer")];
  const mask = layer.mask.length === 1 ? "bone" : layer.mask.length ? "custom" : "all";
  const out: HTMLElement[] = [
    choice(t("Layer"), String(p.layer), p.edit.layers.map((l, i) => [String(i), (i + 1) + " · " + l.name]), (value) => ({ op: "layerSelect", value })),
    row(cmd(t("New layer"), "newLayer"), cmd(t("Move up"), "order", { value: -1 }, undefined, p.layer === 0), cmd(t("Move down"), "order", { value: 1 }, undefined, p.layer + 1 === p.edit.layers.length)),
    row(cmd(t("Mute"), "layer", { layer: { muted: !layer.muted } }, layer.muted), cmd(t("Solo"), "layer", { layer: { solo: !layer.solo } }, layer.solo), cmd(t("Remove layer"), "removeLayer")),
    choice(t("Blend"), layer.mode, [["replace", t("Override")], ["add", t("Additive")]], (value) => ({ op: "layer", layer: { mode: value === "add" ? "add" : "replace" } })),
    choice(t("Mask"), mask, [...maskOptions, ...(mask === "custom" ? [["custom", t("{n} bones", { n: layer.mask.length })] as [string, string]] : [])], (value) => ({ op: "mask", value })),
    number(t("Weight · %"), Math.round(layer.weight * 100), (v) => ({ op: "layer", layer: { weight: v / 100 } })),
    pair(number(t("Fade in · frames"), tickAt(layer.fade), (v) => ({ op: "layer", layer: { fade: v / FPS } })),
      number(t("Fade out · frames"), tickAt(layer.fadeOut ?? layer.fade), (v) => ({ op: "layer", layer: { fadeOut: v / FPS } }))),
    pair(number(t("Layer in"), tickAt(layer.start), (v) => ({ op: "layer", layer: { start: v / FPS } })),
      number(t("Layer out"), tickAt(layer.end), (v) => ({ op: "layer", layer: { end: v / FPS } }))),
  ];
  if (layer.from) out.push(
    choice(t("Root motion"), layer.root ?? "stay",
      [["stay", t("Base clip")], ["align", t("Align at join")], ["travel", t("From this layer")]],
      (value) => ({ op: "layer", layer: { root: value as "stay" | "align" | "travel" } })),
    pair(number(t("Source start"), tickAt(layer.offset ?? 0), (v) => ({ op: "layer", layer: { offset: v / FPS } })),
      number(t("Speed"), layer.rate ?? 1, (rate) => ({ op: "layer", layer: { rate } }), 0.1)));
  if (conflicts(p.edit)) out.push(note(t("Masks overlap. Layers are applied from first to last.")));
  return out;
}

function poseFields(p: Pose, i: number) {
  const f = p.frame(i), bone = p.bone;
  const out: HTMLElement[] = [
    choice(t("Selected joint"), bone, [...p.body.at.keys()], (value) => ({ op: "bone", bone: value as Human })),
    row(cmd(t("Auto key"), "toggle", { value: "auto" }, p.auto), cmd(t("World"), "toggle", { value: "world" }, p.world),
      isEnd(bone) && cmd(t("Match IK"), "pin")),
    triple(t("Rotation XYZ · °"), toDegrees(p.world ? f.turn.get(bone)! : localOf(p.body, f, bone)), (point) => ({ op: "rotate", point }), 1),
  ];
  if (bone === "hips") out.push(triple(t("Hips XYZ · m"), xyz(f.at.get("hips")!), (point) => ({ op: "translate", point })));
  if (p.loose) out.push(note(t("Unkeyed pose. Set a key before moving the playhead.")));
  out.push(
    row(cmd(t("Key bone"), "key"), cmd(t("Key pose"), "pose"), cmd(t("Rest pose"), "rest")),
    choice(t("Curve"), p.curve, CURVES.map((v, i) => [v, curves[i]]), (value) => ({ op: "curve", value })),
    row(cmd(t("Mirror pose"), "mirror"), cmd(t("Copy hand across"), "mirrorHand")),
    heading(t("Key selection")),
    pair(number(t("From frame"), p.range(i).from, (v) => ({ op: "select", range: [v, p.range(i).to], value: p.range(i).all })),
      number(t("Through frame"), p.range(i).to, (v) => ({ op: "select", range: [p.range(i).from, v], value: p.range(i).all }))),
    row(cmd(t("All bones"), "select", { range: [p.range(i).from, p.range(i).to], value: !p.range(i).all }, p.range(i).all), cmd(t("Clear selection"), "clear")),
    row(cmd(t("Copy"), "copy"), cmd(t("Paste"), "paste", {}, undefined, !p.copied.length), cmd(t("Duplicate"), "duplicate", { value: p.range(i).to - p.range(i).from + 1 }), cmd(t("Delete"), "delete")),
    heading(t("Hand and face")),
    choice(t("Finger"), p.finger, ["Thumb", "Index", "Middle", "Ring", "Little", ["all", t("All fingers")]], (value) => ({ op: "option", id: "finger", value })),
    number(t("Curl · °"), 0, (value) => ({ op: "curl", value })),
  );
  const map = p.stand.vrm?.expressionManager?.expressionMap ?? {};
  const faces = Object.keys(map).filter((s) => map[s].binds.length);
  if (faces.length) {
    p.face ||= faces[0];
    out.push(choice(t("Expression"), p.face, faces, (value) => ({ op: "option", id: "face", value })),
      number(t("Expression weight · %"), p.program.valueAt(p.face, p.time(i), 0) * 100, (v) => ({ op: "expression", value: v / 100 })));
  }
  out.push(...postureFields(p));
  return out;
}

function mix(p: Pose, i: number) {
  const clips = p.stand.clips().filter((c) => c.written && !c.written.dead && !c.parts && !c.name.startsWith("edit-") && c.name !== "last-run");
  p.take ||= clips.find((c) => c.name !== p.base.source.clip)?.name ?? p.base.source.clip;
  const out: HTMLElement[] = [
    choice(t("Source"), p.take, clips.map((c) => [c.name, c.label ?? c.name]), (value) => ({ op: "option", id: "take", value })),
    choice(t("Mask"), p.mask, maskOptions, (value) => ({ op: "option", id: "mask", value })),
    number(t("Transition · frames"), p.blend, (value) => ({ op: "option", id: "blend", value })),
    row(cmd(t("Mix here"), "take"), cmd(t("Join at end"), "join")),
    ...layers(p),
    heading(t("Timing")),
    pair(number(t("From frame"), p.start, (value) => ({ op: "option", id: "start", value })),
      number(t("Through frame"), Math.min(p.end, lastTick(p.edit)), (value) => ({ op: "option", id: "end", value }))),
    pair(number(t("Speed"), p.rate, (value) => ({ op: "option", id: "rate", value }), 0.1),
      number(t("Hold · frames"), p.length, (value) => ({ op: "option", id: "length", value }))),
    row(cmd(t("Set speed"), "speed"), cmd(t("Ramp"), "ramp"), cmd(t("Hold here"), "hold", { value: p.length })),
    row(cmd(t("Trim"), "trim"), cmd(t("Split here"), "split"), cmd(t("Reset timing"), "resetTime")),
    note(t("Timing changes this copy only. Combat events stay with their moves.")),
  ];
  for (const [j, key] of p.edit.clock.entries())
    out.push(number(t("Frame {n} · source seconds", { n: tickAt(key.time) }), key.source, (value) => ({ op: "knot", frame: j, value }), 1 / FPS));
  const g = p.edit.grips.filter((k) => k.time <= p.time(i)).at(-1);
  out.push(heading(t("Sword grip")),
    row(cmd(limbs.leftHand, "grip", { value: "left" }, g?.hand === "left"), cmd(limbs.rightHand, "grip", { value: "right" }, g?.hand === "right"),
      cmd(t("Hide"), "grip", { value: "away" }, g?.hand === "away"), cmd(t("Remove key"), "grip", { value: "remove" }, undefined, !g || tickAt(g.time) !== tickAt(p.time(i)))));
  if (g?.catchPin && p.edit.pins.some((pin) => pin.id === g.catchPin))
    out.push(row(cmd(t("Pins") + " · " + t("Frame {n}", { n: tickAt(g.time) }), "goPin", { id: g.catchPin })));
  if (g && g.hand !== "away") {
    out.push(triple(t("Socket rotation · °"), g.turn ? toDegrees(spin(g.turn)) : [0, 0, 0], (point) => ({ op: "socket", value: "turn", point }), 1),
      triple(t("Second grip XYZ · m"), g.support ?? [0, 0, -0.08], (point) => ({ op: "socket", point })),
      row(cmd(t("Two hands"), "socket", g.support ? {} : { point: [0, 0, -0.08] }, !!g.support)));
  }
  return out;
}

export function inspector(pose: Pose, frame: number, other: () => HTMLElement[]) {
  const name = input({ value: pose.edit.name, maxLength: 120, "aria-label": t("Name of the copy"), class: "w-full min-w-0 text-xs" });
  name.addEventListener("change", () => send({ op: "name", value: name.value }));
  const page = pose.tool === "pin" ? pins(pose, frame) : pose.tool === "pose" ? poseFields(pose, frame) : pose.tool === "mix" ? mix(pose, frame) : other();
  return [
    h("div", { class: "grid min-w-0 grid-cols-[1fr_auto] items-center gap-1" }, name, cmd(t("File"), "tool", { value: "file" }, pose.tool === "file")),
    h("div", { class: "grid min-w-0 grid-cols-3 gap-1" }, tools.map(([value, label]) => cmd(label, "tool", { value }, value === pose.tool))),
    ...page,
    row(cmd(t("Original"), "toggle", { value: "ghost" }, pose.ghost), cmd(t("Trail"), "toggle", { value: "trail" }, pose.trail)),
  ];
}
