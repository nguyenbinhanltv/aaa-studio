// A reusable pose is a one-key edit. It can travel as JSON or stay on the character with the other working copies.
// Reusing it keeps references for the rights check without playing or sampling any of those clips again.
import { inRange, lastTick, newLayer, tickAt, validEdit, type MotionEdit, type Origin } from "../../../packages/animation/edit";
import { stricter } from "../../../packages/animation/file";
import { xyz } from "../../../packages/animation/pins";
import { FPS } from "../../../packages/animation/text";
import { sourceAt } from "../../../packages/animation/timing";
import { SaidError, t } from "../lang";
import { editsOf } from "../project/edits";
import { newId } from "../project/laid";
import { saveJson } from "../ui/download";
import type { Action } from "./actions";
import { cmd, heading, note, number, row } from "./fields";
import { picker } from "./files";
import { setKeys, type Pose } from "./pose";

function single(edit: MotionEdit) {
  const l = edit.layers[0];
  return edit.layers.length === 1 && !edit.grips.length && !edit.pins.length &&
    edit.clock.length === 2 && edit.clock[0].source === edit.clock[1].source && l.mode === "replace" &&
    !l.from && !l.mask.length && !l.muted && l.weight === 1 && l.start === 0 && l.keys.length &&
    l.keys.every((k) => k.time === 0) && l.face.every((k) => k.time === 0);
}
const wrong = () => new SaidError(t("Choose a saved pose for this rig. Its original clips must still be available."));

function include(edit: MotionEdit, more: MotionEdit) {
  edit.scope = stricter(edit.scope, more.scope);
  const credits = new Map<string, Origin>([[edit.source.clip, edit.source]]);
  for (const from of [...edit.poseSources ?? [], more.source, ...more.poseSources ?? [], ...more.layers.flatMap((l) => l.from ?? [])]) {
    if (credits.has(from.clip) && credits.get(from.clip)!.hash !== from.hash) throw wrong();
    credits.set(from.clip, from);
  }
  credits.delete(edit.source.clip);
  if (credits.size) edit.poseSources = [...credits.values()];
}

function still(p: Pose, i: number, rest: boolean): MotionEdit {
  const frame = rest ? 0 : sourceAt(p.edit.clock, p.time(i));
  const end = (p.count - 1) / FPS;
  const layer = newLayer(newId(), t("Pose"), p.count / FPS);
  const edit: MotionEdit = { ...p.edit, layers: [layer], pins: [], grips: [],
    clock: [{ time: 0, source: frame }, { time: end, source: frame }] };
  if (!rest) include(edit, p.edit);
  const keys = p.poseKeys(edit, i, [...p.body.at.keys()]);
  for (const k of keys) {
    k.time = 0;
    if (rest) {
      k.turn = [0, 0, 0, 1];
      if (k.move) k.move = xyz(p.body.at.get("hips")!);
    }
  }
  layer.keys = keys;
  const m = p.stand.vrm?.expressionManager;
  for (const expression of p.program.expressions) {
    const value = rest ? 0 : m?.getValue(expression) ?? p.program.valueAt(expression, p.time(i), 0);
    layer.face.push({ time: 0, expression, curve: p.curve, value });
  }
  if (!validEdit(edit)) throw wrong();
  return edit;
}

function insert(p: Pose, i: number, from: MotionEdit) {
  if (p.edit.rig !== from.rig || !single(from)) throw wrong();
  const edit = structuredClone(p.edit), layer = p.layerOf(edit);
  const time = p.time(i), target = from.layers[0];
  if (layer.muted || layer.mode !== "replace" || layer.mask.length || !inRange(layer, time) || target.keys.some((k) => !p.body.at.has(k.bone)))
    throw new SaidError(t("Choose an active override layer for all bones."));
  include(edit, from);
  setKeys(layer, target.keys.map((k) => ({ ...k, time, curve: p.curve })), true);
  const face = new Set(target.face.map((k) => k.expression));
  layer.face = layer.face.filter((k) => tickAt(k.time) !== tickAt(time) || !face.has(k.expression));
  layer.face.push(...target.face.map((k) => ({ ...k, time, curve: p.curve })));
  return edit;
}

export function postureFields(p: Pose) {
  const matching = editsOf(p.edit.item).filter((e) => single(e) && e.rig === p.edit.rig);
  return [
    heading(t("Reusable poses")),
    row(cmd(t("Save pose JSON"), "stillSave"), cmd(t("Insert pose JSON"), "stillOpen")),
    ...(matching.length ? [note(t("Insert a saved pose on this frame. This replaces keys at the playhead.")),
      row(...matching.map((a) => cmd(a.name, "stillInsert", { id: a.id })))] : []),
    heading(t("Start a clip")),
    number(t("Frames in new clip"), p.count, (value) => ({ op: "option", id: "count", value })),
    row(cmd(t("From this pose"), "stillPose"), cmd(t("From rest"), "stillRest")),
    note(t("Starts over in this draft. Undo to go back. Keep a single pose to reuse it on this character.")),
  ];
}

export async function posture(p: Pose, i: number, a: Action) {
  if (a.op === "stillSave") {
    saveJson(p.edit.id + "-" + i + ".pose.json", still(p, i, false), 2);
    return;
  }
  if (a.op === "stillPose" || a.op === "stillRest") return still(p, i, a.op === "stillRest");
  if (a.op === "stillInsert") {
    const from = editsOf(p.edit.item).find((e) => e.id === a.id);
    if (!from) throw wrong();
    return insert(p, i, from);
  }
  if (a.op !== "stillOpen") throw wrong();
  const file = await picker(".json");
  if (!file) return;
  if (file.size > 128 * 1024) throw wrong();
  const parsed = JSON.parse(await file.text());
  if (!validEdit(parsed) || lastTick(parsed) < 1) throw wrong();
  return insert(p, i, parsed);
}
