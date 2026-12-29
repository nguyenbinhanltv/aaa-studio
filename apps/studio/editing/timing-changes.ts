// The timing report is read-only. Keep may copy a selected project cue. It never moves a note,
// a reference, or a game marker, and the report never loads a picture or a video.
import { tickAt, type MotionEdit } from "../../../packages/animation/edit";
import { FPS } from "../../../packages/animation/text";
import { t } from "../lang";
import { isPicture, references } from "../project/references";
import { beginsOn } from "../project/starts";
import { cancelsOf } from "../timeline";
import { cmd, heading, note, row } from "./fields";
import type { EditHost } from "./open";
import type { Pose } from "./pose";

const seconds = (time: number) => time.toFixed(3) + " s";
const perPage = 6;
interface Mark {
  clip: string;
  what: string;
  time?: number;
  at: number[];
}

export function timingChanges(p: Pose, host: EditHost, previous?: MotionEdit) {
  // Take this before the trial changes the timeline. The old layer id distinguishes repeated takes.
  const before = previous && p.compile(previous);
  const original = host.tl()?.current;
  const marks: Mark[] = [];
  let page = 0, shown = false;
  function destinations(clip: string, time: number) {
    const frame = tickAt(time);
    if (before && clip === previous?.id) {
      if (frame > before.end) return [];
      const was = before.sampleAt(frame);
      return p.program.occurrences(was.id, was.frame / FPS, 32, was.layer);
    }
    const current = host.tl()?.current;
    const starts = current?.parts?.length ? beginsOn(current, clip, frame, FPS).map((b) => b.frame) : [];
    return starts.length ? starts : p.program.occurrences(clip, time, 32);
  }
  function refresh() {
    marks.length = 0;
    page = 0;
    const { edit } = p, here = host.tl()?.list() ?? [];
    const ids = new Set([edit.source.clip, ...edit.layers.flatMap((l) => l.from?.clip ?? []), ...(previous ? [previous.id] : [])]);
    const notes = host.noteTimes(edit.item);
    for (const id of ids) {
      const c = original?.name === id ? original : here.find((v) => v.name === id);
      const clip = c?.label ?? id;
      const add = (what: string, time: number) => {
        if (Number.isFinite(time) && time >= 0) marks.push({ clip, what, time, at: destinations(id, time) });
      };
      for (const n of notes) if (n.clip === id) add(t("Note time"), n.time);
      const ref = references.of({ item: edit.item, clip: id });
      if (ref) {
        if (isPicture(ref)) add(t("Still reference"), 0);
        else add(t("Reference offset {at}", { at: seconds(ref.offset) }), Math.max(0, -ref.offset));
      }
      if (!c) continue;
      for (const at of c.hits ?? []) add(t("Hit marker"), at);
      for (const [from, to] of c.swings ?? []) {
        add(t("Swing starts"), from);
        add(t("Swing ends"), to);
      }
      for (const at of cancelsOf(c)) add(t("Cancel window"), at);
      for (const [at, length] of c.stops ?? []) add(t("Hit stop {at}", { at: seconds(length) }), at);
      for (const [at, name] of c.cues ?? []) add(name, at);
    }
    for (const id of new Set([...(previous?.pins ?? []), ...edit.pins].map((pin) => pin.id))) {
      const left = previous?.pins.find((pin) => pin.id === id), right = edit.pins.find((pin) => pin.id === id);
      const clip = (left ?? right)!.bone;
      for (const edge of ["start", "end"] as const) {
        const what = edge === "start" ? t("Pin starts") : t("Pin ends · exclusive");
        marks.push({ clip, what, time: left?.[edge], at: right ? [tickAt(right[edge])] : [] });
      }
    }
  }
  function fields() {
    if (!marks.length) return [];
    const out: HTMLElement[] = [cmd(t("Review timing · {n}", { n: marks.length }), "cueTimes", {}, shown)];
    if (!shown) return out;
    out.push(heading(t("Source → copy")),
      note(t("Notes, references and game markers stay on their sources. Times here show the matching frames only.")));
    for (const m of marks.slice(page * perPage, (page + 1) * perPage)) {
      out.push(note(m.clip + " · " + m.what + " · " + (m.time == null ? t("New") : seconds(m.time)) + " → " +
        (m.at.length ? m.at.map((i) => seconds(i / FPS)).join(", ") : t("Outside this cut"))));
      if (m.at.length) out.push(row(...m.at.map((i) => cmd("F" + i, "seek", { frame: i }, undefined, i > p.program.end))));
    }
    if (marks.length > perPage) out.push(row(
      cmd(t("Previous"), "cueTimes", { value: page - 1 }, undefined, page === 0),
      cmd(t("Next"), "cueTimes", { value: page + 1 }, undefined, (page + 1) * perPage >= marks.length)));
    return out;
  }
  return { refresh, fields, destinations,
    change(value: unknown) {
      if (value === undefined) shown = !shown;
      else if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value * perPage < marks.length) page = value;
      else return false;
      return true;
    },
  };
}
