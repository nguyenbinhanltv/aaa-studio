import { t, tn } from "../lang"
import {projectTool} from "../project/storage"
// Studio v2 V6: the "Hồ sơ" tab's runs. The VFX skill's Node scripts (.agents/skills/aaa-combat-vfx/scripts) as jobs of
// the local Vite server (tools/vite-studio-vfx.ts, POST and GET /__studio/vfx/job), one button per step that has one:
//   01 "Quay bản sạch"          capture.mjs --pass clean, at the spec's accents and hero frame
//   10 "Đo"                     measure.mjs --target: the reference clip against the clean take (not on route R3)
//   18 "Kiểm sự kiện"           audit.mjs on the dossier's trace.json
//   19 "Quay bản có hiệu ứng"   capture.mjs --pass take; "So sánh": measure.mjs on the take, then compare.mjs (the split
//                               movie, the accent sheet and the table; on R3 the table and a strip of stills)
//   20 "Đo hiệu năng"           in the page, not a job: the performance table (apps/studio/perf.ts begin()) on the open
//                               source with its layers off, its core layers and all of them, a cold run and three repeats
//                               each, written to perf.md. U2.2: every pure or resim source (a HIYUKI take, the sample, a
//                               room's); one with no layers of its own is measured whole ("Đủ lớp" only); a live move
//                               is refused with its reason (apps/studio/vfx/sources.ts)
// The command lines are built here from the dossier's folder and its spec.json on disk; the server checks them again. A
// step whose inputs are missing shows its button with aria-disabled="true" and the reason beside it. capture and
// measure take the measuring lock on the server and never wait for it: a held lock comes back at once as a sentence.
// The results show in place: compare.md and perf.md as tables, accents.png and strip.png as pictures, clean.mp4,
// take.mp4 and compare.mp4 in <video muted>. Rule R2: the DOM changes after a click or a reply only; while a job runs
// the tab asks the server for its state every 400 ms, and stops asking when it ends.
import { h, uid } from "../ui/dom";
import { button } from "../ui/button";
import { commands } from "../ui/commands";
import { check } from "../../../packages/vfx/spec.mjs";
import type { Cost } from "../perf";
import type { EffectSource } from "./source";
import { refusal } from "./sources";
import type { Dossier, DossierHost } from "./dossier";

type Spec = Record<string, unknown>;
type Run = { tool: "capture" | "measure" | "compare" | "audit"; args: string[] };
type Plan = { runs: Run[] } | { why: string };
interface JobView {
  state: "idle" | "running" | "done" | "failed";
  tool?: string;
  args?: string[];
  code?: number | null;
  log?: string[];
}
export interface JobsContext {
  host: DossierHost;
  current(): Dossier | null;
  /** Read the open dossier again and redraw the tab. */
  reopen(): Promise<void>;
  say(text: string, error?: boolean): void;
  save(name: "perf.md", text: string): Promise<boolean>;
  setLayers(s: EffectSource, on: boolean | Map<string, boolean>): Promise<void>;
  /** The server answered with the page or nothing: the static build. */
  online(): boolean;
}

const API = projectTool("vfx");
const TOOL_TEXT: Record<Run["tool"], string> = { capture: t("Film", "verb"), measure: t("Measure"), compare: t("Compare"), audit: t("Check the events") };
const frames = (n: number) => new Promise<void>((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go(); });
const isObj = (x: unknown): x is Spec => !!x && typeof x === "object" && !Array.isArray(x);
const slug = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fileUrl = (id: string, name: string) => `${API}/file?path=${encodeURIComponent(id + "/" + name)}&t=${Date.now()}`;

/** A markdown table (compare.md, perf.md) as a table element; null when the text has none. */
function mdTable(text: string, label: string) {
  const rows = text
    .split(/\r?\n/)
    .filter((l) => /^\s*\|/.test(l))
    .map((l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
  if (rows.length < 2 || !rows[1].every((c) => /^:?-+:?$/.test(c))) return null;
  const right = rows[1].map((c) => c.endsWith(":"));
  const cell = (tag: "th" | "td", c: string, i: number) => h(tag, { class: right[i] ? "ui-num" : undefined, scope: tag === "th" ? "col" : undefined }, c);
  return h(
    "table",
    { class: "ui-table vx-dz-md", data: { hook: "dossier-table", rows: rows.length - 2 } },
    h("caption", { class: "ui-sr-only" }, label),
    h("thead", null, h("tr", null, rows[0].map((c, i) => cell("th", c, i)))),
    h("tbody", null, rows.slice(2).map((r) => h("tr", null, r.map((c, i) => cell("td", c, i))))),
  );
}

export function dossierJobs(ctx: JobsContext) {
  const { host } = ctx;
  let job: JobView = { state: "idle" };
  /** A chain of runs started from this tab is going on. */
  let chain = false;
  let polling = false;
  /** The last run of each step started here: its outcome in one sentence and its log. */
  const last = new Map<string, { ok: boolean; text: string; log: string[] }>();
  /** The core layers chosen for step 20, by source id. */
  const core = new Map<string, Set<string>>();

  // ---- Layout --------------------------------------------------------------------------------------------------
  const jobLine = h("p", { class: "vx-dz-jobline", role: "status", data: { state: "idle" } });
  const log = h("pre", { class: "vx-dz-log", "aria-label": t("The job's log"), hidden: true });
  const rows = new Map<string, { root: HTMLElement; buttons: Map<string, HTMLButtonElement>; why: HTMLElement; out: HTMLElement }>();
  const row = (step: string, title: string, ...actions: { key: string; text: string; title: string }[]) => {
    const why = h("span", { class: "vx-dz-why", id: uid("dz-why") });
    const buttons = new Map<string, HTMLButtonElement>();
    for (const a of actions)
      buttons.set(a.key, button({ variant: "secondary", size: "sm", cmd: a.key === "20" ? "dossier.perf" : "dossier.job", args: a.key === "20" ? undefined : a.key, attrs: { title: a.title, data: { job: a.key } } }, a.text));
    const out = h("div", { class: "vx-dz-out" });
    const root = h("div", { class: "vx-dz-job", data: { hook: "dossier-job", step } }, h("div", { class: "vx-dz-row chips" }, h("span", { data: { hook: "dossier-step" }, class: "vx-dz-step" }, step), h("strong", null, title), ...buttons.values(), why), out);
    rows.set(step, { root, buttons, why, out });
    return root;
  };
  const coreBox = h("div", { class: "vx-dz-core chips", role: "group", "aria-label": t("Core layers for step 20") });
  const section = h(
    "section",
    { class: "vx-dz-part", data: { part: "jobs" } },
    h("h4", null, t("Run the skill's scripts")),
    h("p", { class: "vx-dz-note" }, t("The VFX skill's Node scripts run on this machine's Vite server, one job at a time. Filming and measuring hold the lock work/.perf-lock; when it is taken the server answers at once and does not wait. The command is built from the dossier's folder and the saved spec.json.")),
    row("01", t("Clean pass"), { key: "01", text: t("Film the clean pass"), title: t("capture.mjs --pass clean: the move runs in the game with its effects off, at the spec's accent and hero frames") }),
    row("10", t("Timing"), { key: "10", text: t("Measure"), title: t("measure.mjs --target: the target clip (spec.reference.file) against the clean pass, by the spec's layers") }),
    row("18", t("Outcome"), { key: "18", text: t("Check the events"), title: t("audit.mjs on the dossier's trace.json") }),
    row(
      "19",
      t("Compare"),
      { key: "19-take", text: t("Film the pass with effects"), title: t("capture.mjs --pass take: the same distance and camera as step 01") },
      { key: "19", text: t("Compare"), title: t("measure.mjs on take.mp4, then compare.mjs: a joined film, the sheet of accent frames and the table of errors (R3: the table and the strip of stills)") },
    ),
    row("20", t("Performance"), { key: "20", text: t("Measure performance"), title: t("The performance table on the open source: every layer off, the core layers, every layer; each mode one cold run and three repeats; writes perf.md") }),
    jobLine,
    log,
  );
  rows.get("20")!.root.insertBefore(coreBox, rows.get("20")!.out);

  // ---- Plans -----------------------------------------------------------------------------------------------------
  /** capture.json's character and move for the dossier: the folder names them ("<character>/<move>", or a prefix of the character). */
  function who(d: Dossier): { character: string; move: string } | { why: string } {
    const [c, e] = d.id.split("/");
    const keys = Object.keys(d.capture ?? {});
    const character = keys.includes(c) ? c : c.length >= 3 ? keys.find((k) => k.startsWith(c)) : undefined;
    if (!character)
      return { why: t("\"{c}\" is not in the skill's assets/capture.json (it has {keys}): capture.mjs cannot film this character.", { c, keys: keys.join(", ") || t("no character") }) };
    const moves = d.capture[character];
    const move = moves.find((m) => m === e || slug(m) === e);
    if (!move) return { why: t("The move \"{e}\" is not in {character}'s capture.json (it has {moves}): name the effect's folder after the move.", { e, character, moves: moves.join(", ") }) };
    return { character, move };
  }
  /** The spec on disk, if it passes spec-check. */
  function specOk(d: Dossier): { spec: Spec } | { why: string } {
    if (!d.files.includes("spec.json")) return { why: t("The dossier has no spec.json yet (step 10).") };
    if (!isObj(d.spec)) return { why: t("spec.json on disk cannot be read.") };
    const errors = check(d.spec).errors;
    if (errors.length) return { why: t("spec.json has not passed spec-check ({n} errors): fix it and press Save the spec first.", { n: errors.length }) };
    return { spec: d.spec };
  }
  /** The accents and the hero frame of the spec on disk, for capture's --frames. */
  function stillFrames(d: Dossier) {
    const s = isObj(d.spec) ? d.spec : {};
    const list = [...(Array.isArray(s.accents) ? s.accents : []), s.hero].filter((f): f is number => typeof f === "number" && Number.isFinite(f) && f >= 0).map(Math.round);
    return [...new Set(list)].sort((a, b) => a - b);
  }
  function plan(key: string): Plan {
    const d = ctx.current();
    if (!d) return { why: t("Choose a dossier first.") };
    if (!ctx.online()) return { why: t("Works only when the Studio runs on this machine (vite dev or preview).") };
    const at = (n: string) => `${d.dir}/${n}`;
    const have = (n: string) => d.files.includes(n);
    if (key === "01" || key === "19-take") {
      const w = who(d);
      if ("why" in w) return w;
      const f = stillFrames(d);
      return { runs: [{ tool: "capture", args: ["--character", w.character, "--move", w.move, "--out", d.dir, "--pass", key === "01" ? "clean" : "take", ...(f.length ? ["--frames", f.join(",")] : [])] }] };
    }
    if (key === "18") return have("trace.json") ? { runs: [{ tool: "audit", args: [at("trace.json")] }] } : { why: t("There is no trace.json in the dossier's folder: write the move's events there first (step 18).") };
    const ok = specOk(d);
    if ("why" in ok) return ok;
    const s = ok.spec;
    const ref = isObj(s.reference) && typeof s.reference.file === "string" ? s.reference.file : null;
    const r3 = s.route === "R3";
    if (key === "10") {
      if (r3) return { why: t("Route R3 has no target clip: step 10 does not run --target.") };
      if (!ref || !have(ref)) return { why: t("{ref} (spec.reference.file) is not in the dossier's folder.", { ref: ref ?? t("the target clip") }) };
      if (!have("clean.mp4")) return { why: t("There is no clean.mp4: film the clean pass in step 01 first.") };
      return { runs: [{ tool: "measure", args: ["--spec", at("spec.json"), "--clean", at("clean.mp4"), "--take", at(ref), "--out", at("target-measure.json"), "--target"] }] };
    }
    // 19: the take measured (again, when the clean take is there), then the comparison.
    if (!have("take.mp4")) return { why: t("There is no take.mp4: Film the pass with effects first.") };
    if (!have("clean.mp4") && !have("take-measure.json")) return { why: t("There is no clean.mp4 to measure the pass with effects against: film the clean pass in step 01 first.") };
    const runs: Run[] = [];
    if (have("clean.mp4")) runs.push({ tool: "measure", args: ["--spec", at("spec.json"), "--clean", at("clean.mp4"), "--take", at("take.mp4"), "--out", at("take-measure.json")] });
    if (r3) {
      runs.push({ tool: "compare", args: ["--spec", at("spec.json"), "--measure", at("take-measure.json"), "--out", d.dir] });
      // The strip: old (or the clean poses) over take, at the accents both have.
      const before = (Array.isArray(s.accents) ? s.accents : []).some((f) => have(`old-${f}.png`)) ? "old" : "pose";
      const cols = (Array.isArray(s.accents) ? s.accents : []).filter((f) => have(`${before}-${f}.png`) && have(`take-${f}.png`));
      if (cols.length) runs.push({ tool: "compare", args: ["--strip", `${before},take`, "--dir", d.dir, "--frames", cols.join(",")] });
      return { runs };
    }
    if (!ref || !have(ref)) return { why: t("{ref} (spec.reference.file) is not in the dossier's folder.", { ref: ref ?? t("the target clip") }) };
    runs.push({ tool: "compare", args: ["--spec", at("spec.json"), "--ref", at(ref), "--take", at("take.mp4"), "--out", d.dir, "--measure", at("take-measure.json")] });
    return { runs };
  }
  function perfPlan(): { s: EffectSource } | { why: string } {
    const d = ctx.current();
    if (!d) return { why: t("Choose a dossier first.") };
    const s = host.source();
    if (!s) return { why: t("No source is open: choose the effect's source in Skill VFX.") };
    const no = refusal("perf", s.scrub);
    if (no) return { why: no };
    if (job.state === "running") return { why: t("A job is running on this machine: measure when it is idle.") };
    return { s };
  }

  // ---- Server ----------------------------------------------------------------------------------------------------
  async function ask(init?: RequestInit): Promise<{ status: number; data: JobView & { error?: string; lock?: string; job?: JobView } }> {
    const r = await fetch(API + "/job", init);
    if (!(r.headers.get("content-type") ?? "").includes("application/json")) throw new Error("offline");
    return { status: r.status, data: await r.json() };
  }
  /** Ask for the job's state every 400 ms while it runs. */
  async function poll() {
    if (polling) return job;
    polling = true;
    try {
      for (;;) {
        job = (await ask()).data;
        drawJob();
        if (job.state !== "running") return job;
        await new Promise((r) => setTimeout(r, 400));
      }
    } finally {
      polling = false;
    }
  }
  /** One job: started, then followed to its end. A refusal (400, 409) comes back at once. */
  async function runOne(r: Run): Promise<{ ok: boolean; text: string; status: number; lock?: string; log: string[] }> {
    const res = await ask({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
    if (res.status === 409 && res.data.error === "locked")
      return { ok: false, status: 409, lock: res.data.lock, log: [], text: t("The measuring lock is taken ({lock}): {TOOL_TEXT} did not run. Try again when the machine is idle.", { lock: res.data.lock || "work/.perf-lock", TOOL_TEXT: TOOL_TEXT[r.tool] }) };
    if (res.status === 409) return { ok: false, status: 409, log: [], text: t("The job {tool} is running: one job at a time.", { tool: res.data.job?.tool ?? "" }) };
    if (res.status !== 200) return { ok: false, status: res.status, log: [], text: t("The server refused {tool}: {error}", { tool: r.tool, error: res.data.error ?? res.status }) };
    job = res.data;
    drawJob();
    const end = await poll();
    const lines = end.log ?? [];
    return { ok: end.state === "done", status: 200, log: lines, text: end.state === "done" ? t("{tool} is done.", { tool: r.tool }) : t("{tool} failed (code {code}): {at}", { tool: r.tool, code: end.code ?? "?", at: lines.at(-1) ?? "" }) };
  }
  async function runStep(key: string) {
    const p = plan(key);
    if ("why" in p) {
      ctx.say(p.why, true);
      return { ok: false, why: p.why };
    }
    if (chain || job.state === "running") {
      ctx.say(t("A job is running: one job at a time."), true);
      return { ok: false, status: 409 };
    }
    chain = true;
    const id = ctx.current()!.id;
    let r: Awaited<ReturnType<typeof runOne>> = { ok: true, text: "", status: 200, log: [] };
    const step = key === "19-take" ? "19" : key;
    try {
      drawButtons();
      for (const run of p.runs) {
        ctx.say(`${TOOL_TEXT[run.tool]}: node ${run.tool}.mjs ${run.args.join(" ")}`);
        r = await runOne(run).catch((e: Error) => ({ ok: false, status: 0, log: [], text: t("The server could not be called: {error}", { error: e.message }) }));
        if (!r.ok) break;
      }
      // audit's exit 1 is a trace with errors, not a failed script: its report is in the log.
      const report = p.runs[0].tool === "audit" ? auditReport(r.log) : null;
      const text = report ? report.text : r.ok ? t("Done: {tools}.", { tools: p.runs.map((x) => x.tool).join(", ") }) : r.text;
      last.set(step, { ok: r.ok || !!report, text, log: r.log });
      ctx.say(text, !(r.ok || report?.clean));
    } finally {
      chain = false;
    }
    if (ctx.current()?.id === id) await ctx.reopen();
    else drawButtons();
    return { ok: r.ok, status: r.status, lock: r.lock, text: last.get(step)?.text };
  }
  /** audit.mjs prints its report as JSON: casts, delays and errors. */
  function auditReport(lines: string[]) {
    const at = lines.findIndex((l) => l.trim() === "{");
    if (at < 0) return null;
    try {
      const r = JSON.parse(lines.slice(at).join("\n")) as { casts: number; delaysMs: number[]; errors: { cast?: string; msg: string }[] };
      return {
        clean: !r.errors.length,
        text: [
          tn("{n} cast", "{n} casts", r.casts),
          ...(r.delaysMs.length ? [t("impact delay {delaysMs} ms", { delaysMs: r.delaysMs.join(", ") })] : []),
          r.errors.length ? tn("{n} error: {list}", "{n} errors: {list}", r.errors.length, { list: r.errors.map((e) => `${e.cast ?? ""} ${e.msg}`.trim()).join("; ") }) : t("no errors"),
        ].join(" · ") + ".",
      };
    } catch {
      return null;
    }
  }

  // ---- Step 20 ---------------------------------------------------------------------------------------------------
  function coreOf(s: EffectSource) {
    let set = core.get(s.id);
    if (!set) {
      // The first layer, until the user picks: which layers are the core is the effect's own call.
      set = new Set(s.layers().slice(0, 1).map((l) => l.id));
      core.set(s.id, set);
    }
    return set;
  }
  let coreFor: string | null = null;
  function drawCore() {
    const s = host.source();
    const id = s && s.scrub !== "live" ? s.id : null;
    if (id === coreFor) return;
    coreFor = id;
    if (!s || !id) return void coreBox.replaceChildren();
    if (!s.layers().length) return void coreBox.replaceChildren(h("span", { class: "vx-dz-key" }, t("This source has no layers of its own: step 20 measures the every-layer mode only.")));
    const set = coreOf(s);
    coreBox.replaceChildren(
      h("span", { class: "vx-dz-key" }, t("Core layers:")),
      ...s.layers().map((l) => button({ variant: "outline", size: "sm", cmd: "dossier.core", args: l.id, attrs: { "aria-pressed": String(set.has(l.id)), data: { layer: l.id }, title: t("Count this layer in step 20's core mode") } }, l.name)),
    );
  }
  function device() {
    const c = host.canvas();
    const g = c.getContext("webgl2") as WebGL2RenderingContext | null;
    const ext = g?.getExtension("WEBGL_debug_renderer_info");
    const gpu = g ? String(ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : t("could not be read");
    const browser = /(Chrome|Firefox|Edg|Safari)\/[\d.]+/.exec(navigator.userAgent)?.[0] ?? navigator.userAgent;
    return { gpu, browser, width: c.width, height: c.height, dpr: devicePixelRatio };
  }
  /** Play the source frame by frame from 0, one frame per display frame, as one record of the performance table. */
  async function play(s: EffectSource, label: string): Promise<Cost> {
    await host.player.seek(0);
    await frames(2);
    let over = false;
    const record = host.perf.begin(label, () => over);
    for (let f = 0; f < s.frames; f++) {
      await host.player.seek(f);
      await frames(1);
    }
    over = true;
    // The record closes on the frames the table samples; with none (no frame drawn) it would never close.
    return Promise.race([record, new Promise<never>((_, no) => setTimeout(() => no(new Error(t("The performance table received no frame in 20 seconds."))), 20000))]);
  }
  async function runPerf() {
    const p = perfPlan();
    if ("why" in p) {
      ctx.say(p.why, true);
      return null;
    }
    const s = p.s,
      d = ctx.current()!;
    const all = s.layers(),
      set = coreOf(s);
    const was = new Map(all.map((l) => [l.id, l.on]));
    const full = { key: "full", label: t("Every layer"), on: new Map(all.map((l) => [l.id, true])) };
    // U2.2: a source with no layers of its own (a take) has one mode, the whole effect.
    const modes = all.length
      ? [
          { key: "off", label: t("Every layer off"), on: new Map(all.map((l) => [l.id, false])) },
          { key: "core", label: t("Core layers ({all})", { all: all.filter((l) => set.has(l.id)).map((l) => l.name).join(", ") || t("none", "layers") }), on: new Map(all.map((l) => [l.id, set.has(l.id)])) },
          full,
        ]
      : [full];
    const rows: { mode: string; label: string; run: string; c: Cost }[] = [];
    chain = true;
    drawButtons();
    host.hold();
    try {
      for (const m of modes) {
        await ctx.setLayers(s, m.on);
        for (let n = 0; n < 4; n++) {
          const run = n ? `repeat ${n}` : "cold", // as perf.md has it
            said = n ? t("repeat {n}", { n }) : t("cold");
          ctx.say(t("Measuring performance: {label}, {said}…", { label: m.label, said }));
          rows.push({ mode: m.key, label: m.label, run, c: await play(s, t("{name} · Dossier {key} · {said}", { name: s.name, key: m.key, said })) });
        }
      }
    } finally {
      await ctx.setLayers(s, was);
      chain = false;
    }
    const dev = device();
    const budget = isObj(d.spec) && isObj(d.spec.budget) && typeof d.spec.budget.drawCalls === "number" ? d.spec.budget.drawCalls : null;
    const steady = (k: string) => rows.filter((r) => r.mode === k && r.run !== "cold");
    const maxCalls = (k: string) => Math.max(0, ...steady(k).map((r) => r.c.calls.max));
    const added = all.length ? maxCalls("full") - maxCalls("off") : 0;
    const programs = rows.reduce((n, r) => n + r.c.programs, 0);
    const text = [
      `# Performance · ${d.id}`,
      "",
      `Step 20, measured by the Studio's Dossier tab on ${new Date().toISOString().slice(0, 10)}: the source \`${s.id}\` (${s.name}), ${s.frames} frames at ${s.fps} fps, played frame by frame on the Studio's stage (one clip frame per display frame) and recorded by the Studio's performance table. Each mode has one cold run, the first after its layers are set, and three repeats. Frame times are the intervals between displayed frames, the 0.4 s after the last frame included.`,
      "",
      `- **Device:** ${dev.gpu} · ${dev.browser}`,
      `- **Resolution:** ${dev.width} × ${dev.height} drawing buffer, DPR ${dev.dpr}`,
      all.length
        ? `- **Budget:** ${budget === null ? "spec.budget.drawCalls not set" : `spec.budget.drawCalls ${budget}`} · measured ${added} draw calls added (most in a frame, full against off, repeats)${budget !== null ? (added <= budget ? ", within" : `, over by ${added - budget}`) : ""}`
        : `- **Budget:** ${budget === null ? "spec.budget.drawCalls not set" : `spec.budget.drawCalls ${budget}`} · the source has no layers of its own, so nothing is set against "off": ${maxCalls("full")} draw calls in the whole frame (most in a frame, repeats)`,
      `- **Programs linked after warm():** ${programs} in ${rows.length} runs`,
      "",
      "| Mode | Run | Frames | Median ms | p95 ms | Worst ms | Over 17 ms | Draw calls (most) | Draw calls (mean) | Programs |",
      "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
      ...rows.map((r) => `| ${r.label} | ${r.run} | ${r.c.frames} | ${r.c.ms?.p50 ?? "–"} | ${r.c.ms?.p95 ?? "–"} | ${r.c.ms?.max ?? "–"} | ${r.c.ms ? r.c.slow : "–"} | ${r.c.calls.max} | ${r.c.calls.mean} | ${r.c.programs} |`),
      "",
      "Not tested here: overlapping casts, recovery after a cancel, GPU time (no timer query), instances and target memory, and the target hardware. The Studio tab shares the machine with whatever else runs: take these numbers when it is idle, and the game's own numbers from the game.",
      "",
    ].join("\n");
    await ctx.save("perf.md", text);
    last.set("20", { ok: true, text: t("{n} runs; {added} draw calls added; {programs} programs after warm().", { n: rows.length, added, programs }), log: [] });
    ctx.say(t("Measured {n} runs and wrote perf.md: {added} draw calls added, {programs} programs after warm().", { n: rows.length, added, programs }));
    drawButtons();
    return { runs: rows.map((r) => ({ mode: r.mode, run: r.run, frames: r.c.frames, p50: r.c.ms?.p50, p95: r.c.ms?.p95, max: r.c.ms?.max, calls: r.c.calls.max, programs: r.c.programs })), added, programs, device: dev };
  }

  // ---- Drawing ---------------------------------------------------------------------------------------------------
  function drawJob() {
    jobLine.dataset.state = job.state;
    jobLine.textContent =
      job.state === "idle"
        ? ""
        : job.state === "running"
          ? t("Running job: {tool} {args}", { tool: job.tool ?? "", args: (job.args ?? []).join(" ") })
          : job.state === "done"
            ? t("Last job: {tool}, done.", { tool: job.tool ?? "" })
            : t("Last job: {tool}, failed, code {code}.", { tool: job.tool ?? "", code: job.code ?? "?" });
    const text = (job.log ?? []).join("\n");
    log.hidden = !text;
    if (log.textContent !== text) log.textContent = text;
    drawButtons();
  }
  function drawButtons() {
    const busy = chain || job.state === "running";
    for (const [step, r] of rows) {
      let why = "";
      for (const [key, b] of r.buttons) {
        const p = key === "20" ? perfPlan() : plan(key);
        const reason = "why" in p ? p.why : "";
        if (reason && !why) why = reason;
        b.setAttribute("aria-disabled", String(!!reason || busy));
        if (reason) b.setAttribute("aria-describedby", r.why.id);
        else b.removeAttribute("aria-describedby");
        b.dataset.why = reason || "";
      }
      // A step with two buttons says why only when neither can run.
      if (step === "19" && [...r.buttons.keys()].some((k) => !("why" in plan(k)))) why = "";
      if (r.why.textContent !== why) r.why.textContent = why;
    }
  }
  const video = (id: string, name: string) => {
    const v = h("video", { class: "vx-dz-video", src: fileUrl(id, name), controls: true, preload: "metadata", muted: true, playsinline: true, data: { file: name } });
    v.muted = true;
    return h("figure", { class: "vx-dz-media" }, v, h("figcaption", null, name));
  };
  const picture = (id: string, name: string) => h("figure", { class: "vx-dz-media", data: { file: name } }, h("img", { src: fileUrl(id, name), alt: name }), h("figcaption", null, name));
  const lastLine = (step: string) => {
    const l = last.get(step);
    return l ? h("p", { class: "vx-dz-result", data: { hook: "dossier-result", ok: l.ok } }, l.text) : null;
  };
  /** compare.md, perf.md or a measure JSON from the dossier, as a table: fetched after the dossier is drawn. */
  async function table(out: HTMLElement, id: string, name: string, label: string) {
    const r = await fetch(fileUrl(id, name));
    if (!r.ok || ctx.current()?.id !== id) return;
    const text = await r.text();
    let drawn: HTMLTableElement | null;
    if (name.endsWith(".json")) {
      // measure.mjs: { layer: { birth, peak, end, sizeH, coverage, shared } }
      const m = JSON.parse(text) as Record<string, { missing?: boolean; birth?: number; peak?: number; end?: number; sizeH?: (number | null)[]; coverage?: number; shared?: boolean }>;
      drawn = mdTable(
        [
          t("| Layer | Birth | Peak | End | Length (H) | Coverage |"),
          "| --- | ---: | ---: | ---: | ---: | ---: |",
          ...Object.entries(m).map(([k, v]) => (v.missing ? t("| {k} | could not be measured | | | | |", { k }) : `| ${v.shared ? t("{k} (shares its window)", { k }) : k} | ${v.birth} | ${v.peak} | ${v.end} | ${v.sizeH?.[0] ?? ""} | ${v.coverage} |`)),
        ].join("\n"),
        label,
      );
    } else drawn = mdTable(text, label);
    const box = h("div", { class: "vx-dz-table", data: { file: name } }, h("p", { class: "vx-dz-key" }, name), drawn ?? h("pre", { class: "vx-dz-log" }, text));
    out.querySelector(`.vx-dz-table[data-file="${name}"]`)?.remove();
    out.append(box);
  }
  /** The results of each step from the dossier's files: called whenever the dossier is drawn. */
  function draw() {
    const d = ctx.current();
    drawCore();
    drawButtons();
    for (const r of rows.values()) r.out.replaceChildren();
    if (!d) return;
    const have = (n: string) => d.files.includes(n);
    const o = (s: string) => rows.get(s)!.out;
    o("01").append(...[lastLine("01"), ...["clean.mp4", "design-clean.mp4"].filter(have).map((n) => video(d.id, n))].filter((x): x is HTMLElement => !!x));
    const kept = ["camera.json", "capture.json", "baseline.md"].filter(have);
    if (kept.length) o("01").append(h("p", { class: "vx-dz-note" }, t("Has: {kept}", { kept: kept.join(", ") })));
    const l10 = lastLine("10");
    if (l10) o("10").append(l10);
    if (have("target-measure.json")) void table(o("10"), d.id, "target-measure.json", t("The target clip's numbers by layer"));
    const l18 = lastLine("18");
    if (l18) o("18").append(l18);
    o("19").append(
      ...[lastLine("19"), ...["take.mp4", "design-take.mp4", "compare.mp4"].filter(have).map((n) => video(d.id, n)), ...["accents.png", "strip.png"].filter(have).map((n) => picture(d.id, n))].filter((x): x is HTMLElement => !!x),
    );
    if (have("compare.md")) void table(o("19"), d.id, "compare.md", t("Errors by layer"));
    else if (have("take-measure.json")) void table(o("19"), d.id, "take-measure.json", t("The numbers of the pass with effects by layer"));
    const l20 = lastLine("20");
    if (l20) o("20").append(l20);
    if (have("perf.md")) void table(o("20"), d.id, "perf.md", t("Performance of the three layer modes"));
  }

  const group = t("VFX dossier");
  commands.add(
    { id: "dossier.job", title: t("Run the skill's script for a step of the dossier (01, 10, 18, 19)"), group, enabled: () => !!ctx.current(), run: (key) => runStep(String(key ?? "")) },
    { id: "dossier.perf", title: t("Measure the performance of the three layer modes on the open source (step 20)"), group, enabled: () => !!ctx.current() && !chain, run: () => runPerf() },
    {
      id: "dossier.core",
      title: t("Count a layer in step 20's core layers"),
      group,
      run: (id) => {
        const s = host.source();
        if (!s) return;
        const set = coreOf(s),
          k = String(id);
        if (set.has(k)) set.delete(k);
        else set.add(k);
        coreBox.querySelector(`[data-layer="${CSS.escape(k)}"]`)?.setAttribute("aria-pressed", String(set.has(k)));
      },
    },
  );

  return {
    root: section,
    draw,
    /** The source on stage changed. */
    source: () => (drawCore(), drawButtons()),
    /** The tab opened or read the server again: a job may be running from before. */
    async sync() {
      try {
        job = (await ask()).data;
      } catch {
        job = { state: "idle" };
      }
      drawJob();
      if (job.state === "running" && !chain) void poll();
    },
  };
}
