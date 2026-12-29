// Review cue candidates in a silent draft. Keep copies onto the new clip only.
import { type MotionEdit, tickAt } from "../../../packages/animation/edit";
import { FPS } from "../../../packages/animation/text";
import { sourceAt } from "../../../packages/animation/timing";
import type { Sound } from "../../../packages/project-api/audio";
import { SaidError, t } from "../lang";
import { beginsAt, startOf } from "../project/laid";
import { beginsOn } from "../project/starts";
import { placedSounds } from "../sfx/placed";
import { placed } from "../vfx/placed";
import type { Action } from "./actions";
import { suggestions, type BeatKind, type Suggestion } from "./beats";
import { choice, cmd, heading, note, row } from "./fields";
import type { Cue } from "./keep";
import type { EditHost } from "./open";
import type { Pose } from "./pose";

type Offer = { cue?: Cue; frame: number; text: string };
const labels = { trail: t("Ink or blade trail"), burst: t("Impact burst"),
  whoosh: t("Whoosh"), strike: t("Strike sound"), step: t("Footstep") };
const reason = { hit: t("Hit marker"), swing: t("Swing interval"), speed: t("Blade speed"),
  brake: t("Blade slows"), contact: t("Foot contact") };
const certainty = { high: t("High confidence"), medium: t("Medium confidence"), low: t("Low confidence") };
const byKey = { whoosh: /swing|whoosh|swoosh|swish|slash|blade.*air/i, step: /foot|step|stride|shoe/i, strike: /strike|clang|impact|hit/i };
const effects = { trail: ["weapon-smear", "spatial-smear", "comic-ink-arcs"], burst: ["energy-burst", "comic-ink-arcs", "shockwave", "ice-shatter"] };
const seconds = (f: number) => (f / FPS).toFixed(3) + " s";
const assetOf = (cue: Cue) => "sound" in cue ? cue.sound : cue.effect;
const identity = (cue: Cue) => JSON.stringify(["sound" in cue ? "s" : "v", assetOf(cue), cue.frame, "sound" in cue ? cue.variant ?? 0 : cue.anchor]);

export function cueReview(p: Pose, host: EditHost, previous: MotionEdit | undefined, valid: () => boolean) {
  let revision: MotionEdit | undefined, sounds: Sound[] = [], allowed = new Map<string, string>();
  const assets = new Map<BeatKind, string>(), picked = new Set<number>();
  let report: Suggestion[] = [], offers: Offer[] = [], absolute = false, busy = false, page = 0;
  const size = 8;
  const stale = () => new SaidError(t("Review the cues for this revision first."));
  const menu = (kind: BeatKind): [string, string][] => {
    if (kind === "trail" || kind === "burst") return effects[kind].flatMap((id) => allowed.has(id) ? [[id, allowed.get(id)!]] : []);
    return sounds.map((s) => [s.id, s.label]);
  };
  const placedHere = () => [...placed.all().values(), ...placedSounds.all().values()].filter((c) => c.item === p.edit.item && c.clip);
  let checked = "";
  function refresh() {
    const { edit, program } = p, known = new Set<string>();
    const plays = host.tl()?.current;
    picked.clear();
    offers = [];
    page = 0;
    const add = (entry: Offer) => {
      if (entry.cue) {
        const key = identity(entry.cue);
        if (known.has(key)) return;
        known.add(key);
      }
      if (offers.length < 192) offers.push(entry);
    };
    const place = (frame: number) => ({ item: edit.item, clip: edit.id, ...beginsAt(edit.item, frame) });
    const existing = placedHere();
    checked = JSON.stringify(existing);
    const origins = new Set([edit.source.clip, ...edit.layers.flatMap((l) => l.from ? [l.from.clip] : [])]);
    for (const cue of existing) {
      const clip = cue.clip!, copy = previous?.id === clip;
      if (!copy && !origins.has(clip) && !plays?.parts?.some((part) => part.clip === clip)) continue;
      const rate = copy ? FPS : p.inputs.get(clip)?.fps ?? FPS;
      const t0 = startOf(cue, rate) / rate, original = tickAt(t0);
      const starts = plays?.parts?.length ? beginsOn(plays, clip, original, FPS).map((b) => b.frame) : [];
      const phase = copy ? program.occurrences(previous!.source.clip, sourceAt(previous!.clock, t0), 32) : program.occurrences(clip, t0, 32);
      const at = (absolute ? [original] : starts.length ? starts : phase).filter((i) => i >= 0 && i < program.end);
      const text = assetOf(cue) + " · " + t0.toFixed(3) + " s → ";
      if (!at.length) add({ frame: -1, text: text + t("Outside this cut") });
      for (const frame of at) add({ text: text + seconds(frame), frame, cue: { ...cue, ...place(frame) } });
    }
    for (const s of report) {
      const { frame, kind } = s, id = assets.get(kind);
      let cue: Cue | undefined;
      if (id && (kind === "burst" || kind === "trail")) {
        const follow = id === "weapon-smear" || id === "spatial-smear";
        cue = { ...place(frame), effect: id, scale: 1, offset: [0, 0, 0], anchor: follow ? "clip" : s.socket === "pos" ? "pos" : "tip" };
      } else if (id) cue = { ...place(frame), sound: id, level: 1 };
      const text = [labels[kind], reason[s.reason], s.socket, certainty[s.confidence]].join(" · ");
      add({ text, cue, frame });
    }
  }
  async function scan() {
    if (busy) return false;
    const edit = p.edit, result = p.stand.editResult(), clip = host.tl()?.current;
    if (!result || !clip || p.loose) return false;
    busy = true;
    try {
      const [audio, library] = await Promise.all([
        host.audio?.sounds().then((s) => s.catalogue()).catch(() => []),
        host.effects ? import("virtual:vfx-vendor").catch(() => undefined) : undefined,
      ]);
      if (!valid() || edit !== p.edit || p.tool !== "cues") return false;
      sounds = (audio ?? []).filter((s) => !s.sample && !s.cue && s.id.length <= 200);
      allowed = new Map(library?.catalog.filter((e) => library.sceneOk.ok.includes(e.id)).map((e) => [e.id, e.name]));
      report = suggestions(p.body, result.motion, clip, result.prop);
      assets.clear();
      for (const kind of new Set(report.map((s) => s.kind))) {
        const id = kind === "trail" || kind === "burst" ? menu(kind)[0]?.[0] :
          sounds.find((s) => byKey[kind].test(s.key))?.id;
        if (id) assets.set(kind, id);
      }
      revision = edit;
      refresh();
      return true;
    } finally { busy = false; }
  }
  async function act({ op, id, value }: Action) {
    if (op === "cueScan") return scan();
    if (busy || revision !== p.edit || !valid()) return false;
    const i = Number(value);
    if (op === "cueAsset" && typeof value === "string" && id && Object.hasOwn(labels, id)) {
      const kind = id as BeatKind;
      if (value && !menu(kind).some(([v]) => v === value)) return false;
      assets.set(kind, value);
      refresh();
    } else if (op === "cueAnchor") { absolute = !absolute; refresh(); }
    else if (op === "cuePage" && Number.isInteger(i) && i >= 0 && i * size < offers.length) page = i;
    else if (op === "cuePick" && offers[i]?.cue) {
      if (picked.has(i)) picked.delete(i);
      else picked.add(i);
    } else if (op === "cueAll") {
      picked.clear();
      if (value) offers.forEach((e, n) => { if (e.cue) picked.add(n); });
    } else return false;
    return true;
  }
  const count = () => t("{n} cues selected", { n: picked.size });
  function fields() {
    const out: HTMLElement[] = [cmd(t("Find cues"), "cueScan", {}, undefined, busy || !!p.loose),
      note(t("Silent preview. Keep adds the selected cues to this copy. Changing settings clears the selection."))];
    if (revision !== p.edit) {
      if (picked.size) out.push(note(t("The motion changed. Find cues again or clear the selection.")), cmd(t("Clear selection"), "cueClear"));
      return out;
    }
    for (const kind of new Set(report.map((s) => s.kind))) {
      const options = menu(kind);
      if (options.length) out.push(choice(labels[kind], assets.get(kind) ?? "", [["", t("Off")], ...options],
        (value) => ({ op: "cueAsset", id: kind, value })));
      else out.push(note(labels[kind] + " · " + t("No compatible asset in this library.")));
    }
    out.push(cmd(t("Copy cues at absolute times"), "cueAnchor", {}, absolute),
      note(t("Otherwise cues follow the cut. Locked originals stay on the source.")),
      heading(count()), row(cmd(t("Select all"), "cueAll", { value: true }), cmd(t("Clear selection"), "cueAll", { value: false })));
    if (!offers.length) out.push(note(t("No contacts, swings or existing cues here.")));
    for (const [j, entry] of offers.slice(page * size, (page + 1) * size).entries()) {
      const i = page * size + j;
      out.push(note(entry.text));
      if (entry.frame >= 0) out.push(row(cmd("F" + entry.frame + " · " + seconds(entry.frame), "seek", { frame: entry.frame }),
        !!entry.cue && cmd(t("Include"), "cuePick", { value: i }, picked.has(i))));
    }
    if (offers.length > size) out.push(row(cmd(t("Previous"), "cuePage", { value: page - 1 }, undefined, !page),
      cmd(t("Next"), "cuePage", { value: page + 1 }, undefined, (page + 1) * size >= offers.length)));
    return out;
  }
  function chosen() {
    if (picked.size && (revision !== p.edit || checked !== JSON.stringify(placedHere()))) throw stale();
    return [...picked].map((i) => offers[i].cue!);
  }
  return { fields, chosen, label: () => picked.size ? count() : "",
    act: (a: Action) => a.op === "cueClear" ? (picked.clear(), true) : act(a) };
}
