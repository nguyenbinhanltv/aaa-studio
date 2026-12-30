import type { MotionEdit } from "../../../packages/animation/edit";
import { eventFragment, nekoPins, spineEvents } from "../../../packages/animation/interchange";
import { animatedCopy, modelTakes } from "../../../packages/animation/model-animation";
import { FPS } from "../../../packages/animation/text";
import { zipMember } from "../../../packages/avatar/archive.mjs";
import { fileBytes } from "../avatar/api";
import { SaidError, t } from "../lang";
import { observe } from "../project/motion-stats";
import { newId } from "../project/laid";
import { saveFile, saveJson } from "../ui/download";
import type { Action } from "./actions";
import { clearance } from "./clearance";
import type { EditHost } from "./open";
import { choice, cmd, heading, note, number, row } from "./fields";
import { picker } from "./files";
import type { Pose } from "./pose";

export function exchange(p: Pose, valid: () => boolean, still: () => boolean, host: EditHost, refresh: () => void) {
  const review = clearance(p, host, still, refresh);
  let takes: string[] | undefined, file: Uint8Array | undefined, choiceId = -1, scale = 1;
  let report = "", loading = false, bake = false;
  let events: ReturnType<typeof spineEvents> = [];
  const fail = () => new SaidError(t("This file or rig is incompatible. Use the original rig or a baked motion."));
  function fields() {
    const out: HTMLElement[] = [];
    if (!p.edit.item.startsWith("figure")) {
      out.push(heading(t("Animated model copy")),
        note(t("Keep this GLB private. Source geometry, skins, textures and VRM data stay in the file. Only compatible morph keys are baked. Grips need the JSON.")));
      if (!takes) out.push(cmd(t("Inspect source model"), "exchangeModel", {}, undefined, loading));
      else {
        if (takes.length) out.push(choice(t("Destination"), String(choiceId), [["-1", t("Add clip")],
          ...takes.map((title, i): [string, string] => [String(i), t("Replace {clip}", { clip: (i + 1) + " · " + title })])],
          (value) => ({ op: "exchangeTake", value })));
        const springs = p.stand.secondary();
        if (springs) {
          const supports = springs.available && (takes.length === 0 || takes.length === 1 && choiceId === 0);
          out.push(note(t("{n} spring joints · 60 Hz · {k} added capsules", { n: springs.joints, k: springs.capsules })),
            cmd(t("Try body clearance"), "exchangeGuards", {}, springs.guarded, loading));
          if (supports) {
            out.push(choice(t("Spring export"), bake ? "bake" : "live", [
              ["live", t("Runtime · original settings")],
              ["bake", t("Bake · single VRM 1.0 take")],
            ], (value) => ({ op: "exchangeBake", value })));
          } else out.push(note(t("Keep simulation for files with other takes or unmapped joints.")));
          if (springs.guarded) out.push(note(t("Check added capsules at this frame. Only baking includes these changes.")),
            ...springs.contacts.slice(0, 5).map((c) => note(c.name + " · " + c.chain + " · " + c.mm + " mm")), ...review.fields());
        }
        out.push(cmd(t("Save animated GLB"), "exchangeGLB", {}, undefined, loading));
      }
    }
    out.push(heading(t("Timing exchange")),
      note(t("Open .nekoanim or project.json v1 for active clip pins only. Match axes and units first. Use a baked clip for animation tracks.")),
      number(t("Metres per unit"), scale, (value) => ({ op: "exchangeScale", value }), 0.01),
      row(cmd(t("Try Neko pins"), "exchangePins"), cmd(t("Read Spine 4.1 events"), "exchangeRead")),
      note(t("Spine exchange uses event times only. It requires matching event names in your project.")),
      cmd(t("Save event timeline"), "exchangeEvents"));
    if (report) out.push(note(report));
    for (const e of events.slice(0, 80)) out.push(cmd(e.action + " · " + e.name + " · " + e.time.toFixed(3) + " s", "seek",
      { frame: e.frame }, undefined, e.frame > p.program.end));
    return out;
  }

  async function act({ op, value }: Action): Promise<MotionEdit | undefined> {
    if (op === "exchangeStop") { review.clear(); return; }
    if (loading || !valid()) return;
    const edit = p.edit;
    const same = () => valid() && p.edit === edit && p.stand.editCurrent(edit);
    const check = () => { if (!same()) throw fail(); };
    loading = true;
    const exported = op === "exchangeGLB" && file ? observe("export") : undefined;
    try {
      if (op === "exchangeModel") {
        const source = await p.stand.source();
        check();
        const bytes = typeof source === "string" ? source && await fileBytes(source) : source;
        check();
        if (!bytes) throw fail();
        const data = new Uint8Array(bytes);
        takes = modelTakes(data);
        file = data;
        report = t("{n} existing clips", { n: takes.length });
      } else if (op === "exchangeTake" && takes && (value === "-1" || takes[Number(value)])) {
        choiceId = Number(value);
        bake = false;
      } else if (op === "exchangeGuards" && p.stand.secondary()) {
        review.clear();
        p.stand.clearBody(!p.stand.secondary()!.guarded);
      } else if (op === "exchangeScan") {
        await review.run(same);
      } else if (op === "exchangeReport") {
        review.save();
      } else if (op === "exchangeBake" && takes && p.stand.secondary()?.available &&
          (takes.length === 0 || takes.length === 1 && choiceId === 0)) {
        bake = value === "bake";
      }
      else if (op === "exchangeGLB" && file) {
        const motion = p.stand.editResult()?.motion;
        if (!motion || p.loose) throw fail();
        check();
        const secondary = bake ? await p.stand.bakeSprings(motion.frames.length, same) : undefined;
        if (bake && !secondary) throw fail();
        check();
        const out = animatedCopy(file, motion, { secondary, measureTracks: !!exported, name: edit.name, scope: "private", inPlace: still(),
          expressions: [...p.program.expressions], weight: (name, time) => p.program.valueAt(name, time, 0),
          ...(choiceId >= 0 && { replace: choiceId }) }, p.body);
        check();
        report = t("{n} samples · {b} bones · skipped {f}",
          { n: out.samples, b: out.bones, f: out.skipped.join(", ") || "0" });
        saveFile(edit.id + ".glb", new Blob([out.bytes], { type: "model/gltf-binary" }));
        exported?.(true, { skipped: out.skipped.length, parity: out.parity });
      } else if (op === "exchangeEvents") {
        const motion = p.stand.editResult()?.motion;
        if (!motion) throw fail();
        const events = [
          ...(motion.hits ?? []).map((i) => ({ name: "hit", time: i / FPS })),
          ...(["left", "right"] as const).flatMap((s) => motion.stands[s].map(([i]) => ({ name: s + "Foot", time: i / FPS }))),
        ];
        saveJson(edit.id + ".events.json", eventFragment(edit.name, events));
      } else if (op === "exchangeScale" && Number(value) > 0 && Number(value) <= 10000) scale = Number(value);
      else if (op === "exchangePins" || op === "exchangeRead") {
        const file = await picker(op === "exchangePins" ? ".nekoanim,.json" : ".json");
        if (!file) return;
        const packed = op === "exchangePins" && /\.nekoanim$/i.test(file.name);
        if (!packed && file.size > 4_000_000) throw fail();
        const bytes = packed ? await zipMember(file, "project.json", 4_000_000) : await file.arrayBuffer();
        const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        check();
        if (op === "exchangePins") {
          const offered = nekoPins(data, edit, scale, newId);
          report = t("{n} pins · {fps} FPS · {t} tracks skipped",
            { n: offered.pins, fps: offered.fps, t: offered.tracks });
          return offered.next;
        }
        events = spineEvents(data);
        report = t("{n} events · first 80 shown", { n: events.length });
      } else throw fail();
    } catch { exported?.(false); throw fail(); }
    finally { loading = false; }
  }
  return { fields, act };
}
