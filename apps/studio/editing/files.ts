// Only explicit, local downloads. A saved edit is a recipe. Its sources and their licences remain necessary.
import { lastTick, validEdit, type MotionEdit } from "../../../packages/animation/edit";
import { stricter } from "../../../packages/animation/file";
import { FPS } from "../../../packages/animation/text";
import { SaidError, t } from "../lang";
import { editsOf } from "../project/edits";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { saveJson } from "../ui/download";
import { cmd, heading, note, row } from "./fields";
import type { Pose } from "./pose";

export function picker(accept: string) {
  const input = h("input", { type: "file", accept });
  return new Promise<File | undefined>((resolve) => {
    input.onchange = () => resolve(input.files?.[0]);
    input.oncancel = () => resolve(undefined);
    input.click();
  });
}

export function motionFiles(p: Pose) {
  const rows = editsOf(p.edit.item);
  const out = [
    heading(t("Working copy")),
    note(p.base.source.clip + " · " + p.edit.fps + " FPS → " + FPS + " FPS · " + (lastTick(p.edit) + 1) + " · " + p.edit.scope),
    note(t("A local JSON keeps the layers, timing and pins. It needs the source motions and rig.")),
    row(cmd(t("Save edit JSON"), "saveEdit"), cmd(t("Open edit JSON"), "openEdit")),
    heading(t("Baked motion")),
    note(t("VRMA saves humanoid motion. Keep the JSON for face keys, changing grips and editable constraints. Materials stay on the character.")),
    button({ size: "sm", variant: "outline", cmd: "clip.saveFile" }, t("Save VRMA")),
  ];
  if (rows.length) {
    out.push(heading(t("Bind another edit to this source")),
      note(t("Preview only. Targets stay in metres. Check the feet and hands before keeping a new copy.")));
    for (const a of rows) out.push(cmd(a.name, "bind", { id: a.id }));
  }
  return out;
}

/** Rebinding is deliberately a new draft on an explicitly chosen clip. Never overwrite the parent. */
export function bind(p: Pose, from: MotionEdit): MotionEdit {
  const source = p.base.source;
  const duration = (p.base.motion.frames.length - 1) / FPS;
  const next = structuredClone(from);
  if (Math.abs(from.duration - duration) > 1e-6) {
    const scale = duration / from.duration;
    const clock = from.clock.length ? next.clock : [{ time: 0, source: 0 }, { time: from.duration, source: from.duration }];
    next.clock = clock.map((k) => ({ ...k, source: k.source * scale }));
  }
  const scope = stricter(from.scope, p.base.notes.rights.scope);
  return { ...next, source, duration, item: p.edit.item, rig: p.base.rig, id: p.edit.id, fps: p.base.fps, scope };
}

export async function localFile(p: Pose, op: string, id?: string): Promise<MotionEdit | undefined> {
  const fail = () => new SaidError(t("Check the edit version, size, source and rig. To rebind, preview on the new source first."));
  if (op === "saveEdit") {
    saveJson(p.edit.id + ".motion.json", p.edit);
    return;
  }
  if (op === "bind") {
    const other = editsOf(p.edit.item).find((a) => a.id === id);
    if (!other) throw fail();
    return bind(p, other);
  }
  const file = await picker(".json");
  if (!file) return;
  if (file.size > 2_000_000) throw fail();
  const edit = JSON.parse(await file.text());
  if (!validEdit(edit) || edit.source.hash !== p.base.source.hash || edit.rig !== p.base.rig) throw fail();
  return bind(p, edit);
}
