// Studio v2 A4: the Kỹ năng tab of the Kỹ năng VFX workshop (docs/studio/guide.md). A game move is an
// effect source (V1) with layers (layers.ts); here are its layers and the shake's gain, the fields of the shader the
// project tunes and its held uniform (its effects capability's ShaderTune; no section without one), the seed of the
// fixed steps, the speed curve and the presets (preset.ts).
// The speed curve: points [t, rate] joined by straight lines over the move's length, applied in the each(raw) the
// Studio hands the fight (studio.ts): in real time the frame's time is multiplied by the rate; in fixed steps the curve
// is turned into whole 1/60 s steps (preset.ts stepper), so two runs take the same steps and give the same pictures.
// Nothing here is written from the frame loop: the fields change when a hand, an undo or a preset changes them.
// U2.2: the source is any source on the bar (a move, a take, the sample), its length in fixed steps; the curve runs over
// it when it starts (studio.ts). U2.5: the Lớp section (move layers and the shake) shows only for the fight's items and
// the tuned shader's section (studio-demo: Kiếm, with the sword rig's uProgress) only once that shader is in the scene.
import { t } from "../lang";
import { toast } from "../toast";
import { button, TOOL } from "../ui/button";
import { commands } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { field, input, numberField, numbersField, pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { refill } from "../ui/refill";
import { takeNames } from "./browser";
import { FLAT, POINTS, RATE, SCHEMA, flat, keep, own, rampFault, rampSteps, rateAt, stepper, stored, validate, type Ramp, type SkillPreset } from "./preset";
import type { skillLayers } from "./layers";
import { onTheme } from "../ui/theme";
import { tokenColour } from "../ui/token-colour";

const STEP = 1 / 60;
const copyRamp = (r: Ramp): Ramp => r.map(([t, v]) => [t, v]);
/** "0:1 0.4:0.25 0.6:1 1:1" */
const rampText = (r: Ramp) => r.map(([t, v]) => `${+t.toFixed(4)}:${+v.toFixed(4)}`).join(" ");
function parseRamp(text: string): Ramp | string {
  const parts = text.trim().split(/[\s,;]+/).filter(Boolean);
  const r: Ramp = [];
  for (const p of parts) {
    const [a, b] = p.split(":").map((x) => parseFloat(x));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return t("\"{p}\" is not written t:rate", { p });
    r.push([a, b]);
  }
  return rampFault(r) ?? r;
}

export interface SkillHost {
  layers: ReturnType<typeof skillLayers>;
  /** The fixed steps' seed (apps/studio/replay.ts). */
  replay: { seed: number };
  shader: { heldValues(): Record<string, number | number[] | string>; replaceHeld(v: Record<string, number | number[] | string>): boolean };
  /** The effect source on the bar: its id, name and length in fixed 1/60 s steps; null when none. */
  source(): { id: string; name: string; frames: number } | null;
  /** U2.5: the move layers and the camera shake act on the item on stage (the fight's items; true when not given). */
  gameLayers?(): boolean;
  /** The player's layer rows changed. */
  changed(): void;
  toast(text: string): void;
  pane: HTMLElement;
}

const NOTE = "m-0 text-xs text-dim";
/** Named speed curves: [name, its points (none: flat), what it does]. */
const SHAPES: readonly [string, Ramp | undefined, string][] = [
  [t("Even"), undefined, t("Normal speed through the whole move")],
  [t("Slow middle"), [[0, 1], [0.35, 1], [0.45, 0.3], [0.6, 0.3], [0.7, 1], [1, 1]], t("Slows down in the middle of the move, where the hit usually is")],
  [t("Speeding up"), [[0, 0.5], [1, 1.5]], t("Starts slow, ends fast")],
  [t("Slowing down"), [[0, 1.5], [1, 0.5]], t("Starts fast, ends slow")],
];

export function skillWorkshop(host: SkillHost) {
  const L = host.layers;
  let ramp: Ramp = copyRamp(FLAT);
  /** The source a preset named, until a move plays. */
  let named = "";
  // ---- The speed curve on the move playing ---------------------------------------------------------------------------
  let run: { steps: number; dur: number; g: number; s: ReturnType<typeof stepper>; frames: number } | null = null;
  /** The frames the last curve took, from the move's start to its end. */
  let lastFrames = 0;
  /** A move started: the curve runs over its `steps` (its source's frames). */
  function start(steps: number) {
    run = flat(ramp) || steps <= 0 ? null : { steps, dur: steps * STEP, g: 0, s: stepper(ramp, steps), frames: 0 };
    // A fight's move comes on the bar right after this (mount/moves.ts runFx): the tab names it then.
    queueMicrotask(() => presetsOf !== (host.source()?.id ?? "") && sync());
  }
  /** The time the game moves by this frame under the curve (after replay.step). */
  function each(raw: number, fixed: boolean) {
    if (!run || raw <= 0) return raw;
    run.frames++;
    let dt: number;
    if (fixed) {
      dt = run.s.next() * STEP;
      if (run.s.over) end();
    } else {
      dt = raw * rateAt(ramp, run.g / run.dur);
      run.g += dt;
      if (run.g >= run.dur) end();
    }
    return dt;
  }
  function end() {
    lastFrames = run?.frames ?? 0;
    run = null;
  }

  // ---- The preset of now ---------------------------------------------------------------------------------------------
  function current(): SkillPreset {
    const b = L.blade();
    const p: SkillPreset = { schema: SCHEMA, version: 1, source: host.source()?.id ?? named, seed: host.replay.seed, ramp: copyRamp(ramp), layers: L.state() };
    // "blade" is the preset's name for the tuned shader's values since version 1.
    if (b && L.tune) p.blade = Object.fromEntries(L.tune.fields.map((f) => [f.key, b[f.key]]));
    const u = L.held();
    if (Object.keys(u).length) p.uniforms = u;
    return p;
  }
  /** Put a preset on, with no history. */
  function put(p: SkillPreset) {
    named = p.source;
    host.replay.seed = p.seed;
    ramp = copyRamp(p.ramp);
    host.shader.replaceHeld(p.uniforms ?? {});
    L.apply(p.layers);
    if (p.blade) L.setBlade(p.blade);
    sync();
    host.changed();
  }
  /** Put a preset on as one entry of the history. */
  function apply(p: SkillPreset, label: string) {
    const was = current();
    put(p);
    history.push({ label, undo: () => put(was), redo: () => put(p) });
  }
  /** A preset's text (a file's): applied when it is one, else the reason, and nothing changes. */
  function open(text: string): { ok: boolean; reason?: string } {
    let v: unknown;
    try {
      v = JSON.parse(text);
    } catch {
      return { ok: false, reason: t("the file is not JSON") };
    }
    const r = validate(v);
    if (!r.ok) return r;
    apply(r.preset, t("Open a preset from a file"));
    return { ok: true };
  }
  /** One change of the workshop as an entry of the history: `set` takes the value to put, `get` reads it now. */
  function change<V>(label: string, get: () => V, set: (v: V) => void, now: V, mergeKey?: string) {
    const was = get();
    set(now);
    history.push({ label, mergeKey, undo: () => (set(was), sync()), redo: () => (set(now), sync()) });
  }

  // ---- The tab ----------------------------------------------------------------------------------------------------------
  const group = t("Skill VFX");
  // UX10: what a move is tuned by first is on top (its layers, the speed curve, the presets); the seed, the points as text,
  // the tuned shader and the JSON file fold under "Nâng cao".
  const pane = host.pane;
  pane.dataset.hook = "skill-pane";
  pane.classList.add("sk-pane", "flex", "flex-col", "gap-4", "*:flex-none");
  const sourceText = document.createTextNode(t("No move chosen"));
  const head = h("p", { data: { hook: "skill-source" }, class: "sk-source m-0 text-sm" }, h("span", { class: "text-dim" }, t("Source: ")), h("strong", null, sourceText));
  // Layers.
  const boxes = new Map<string, HTMLInputElement>();
  const layerRows = h("div", { class: "sk-layers grid grid-cols-2 gap-x-3 gap-y-1", role: "group", "aria-label": t("Layers") });
  for (const l of L.layers().filter((x) => !x.id.startsWith("shader:"))) {
    const box = h("input", { type: "checkbox", checked: l.on, data: { cmd: "skill.layer", layer: l.id } });
    box.addEventListener("change", () => void commands.run("skill.layer", { id: l.id, on: box.checked }));
    boxes.set(l.id, box);
    layerRows.append(h("label", { class: "sk-layer flex min-h-6 min-w-0 cursor-pointer items-center gap-2 text-sm", title: l.hint ?? "", data: { layer: l.id } }, box, " " + l.name));
  }
  const gainField = numberField({
    label: t("Shake factor"),
    min: 0,
    max: 1,
    step: 0.05,
    value: L.gain,
    attrs: { data: { skill: "gain" } },
    reset: { label: t("Back to 1"), cmd: "skill.gain", args: 1, changed: () => L.gain !== 1 },
    onInput: (v) => change(t("Shake factor"), () => L.gain, (x) => L.setGain(x), v, "skill.gain"),
    onCommit: history.seal,
  });
  // The tuned shader (the project's ShaderTune): one field per declared uniform, and its held uniform's slider.
  const tune = L.tune;
  type Rgb = [number, number, number];
  const tuneNow = (key: string, rgb: boolean): number | Rgb => L.blade()?.[key] ?? (rgb ? [0, 0, 0] : 0);
  const tuneFields = (tune?.fields ?? []).map((f) => {
    const label = `${tune!.title} · ${f.key}`;
    if (f.kind === "rgb") {
      const x = numbersField({
        label: f.label,
        value: tuneNow(f.key, true) as Rgb,
        onInput: (v) => change(label, () => tuneNow(f.key, true), (y) => L.setBlade({ [f.key]: y }), v.slice(0, 3) as Rgb),
      });
      return { key: f.key, root: x.root, boxes: x.boxes, set: (v: number | Rgb) => x.set(v as Rgb) };
    }
    const x = numberField({
      label: f.label,
      min: f.min,
      max: f.max,
      step: f.step,
      value: tuneNow(f.key, false) as number,
      clamp: false,
      attrs: { data: { skill: f.key } },
      onInput: (v) => change(label, () => tuneNow(f.key, false), (y) => L.setBlade({ [f.key]: y }), v, "skill." + f.key),
      onCommit: history.seal,
    });
    return { key: f.key, root: x.root, boxes: [x.number], set: (v: number | Rgb) => x.set(v as number) };
  });
  const holdField = tune?.hold
    ? numberField({
        label: tune.hold.label,
        min: 0,
        max: 1,
        step: 0.005,
        value: 0,
        attrs: { data: { skill: "hold" } },
        reset: { label: tune.hold.reset, cmd: "skill.hold", args: null, changed: () => L.holding() !== null },
        onInput: (v) => L.hold(v),
        onCommit: history.seal,
      })
    : null;
  const bladeNote = h("p", { class: NOTE, hidden: true }, tune?.none ?? "");
  // Seed.
  const seedBox = input({ type: "number", min: "0", max: "4294967295", step: "1", inputmode: "numeric", data: { skill: "seed" } });
  const seedField = field({ label: "Seed", control: seedBox, hint: t("Math.random during fixed-step runs (compare runs, back to frame N, marks).") });
  const commitSeed = () => {
    const v = Number(seedBox.value);
    if (!Number.isInteger(v) || v < 0 || v > 0xffffffff) return seedField.error(t("The seed is a whole number from 0 to 4294967295."));
    seedField.error(null);
    // Enter in a box nobody has typed in, and leaving it after Enter, change nothing: no step in the history.
    if (v !== host.replay.seed) void commands.run("skill.seed", v);
  };
  seedBox.addEventListener("change", commitSeed);
  seedBox.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commitSeed()));
  // The speed curve: a small plot, and its points as text.
  const W = 240,
    H = 96;
  const plot = h("canvas", { class: "sk-ramp static inset-auto block h-24 w-60 max-w-full cursor-crosshair touch-none rounded-lg border border-solid border-line bg-ground", width: W * 2, height: H * 2, tabIndex: -1, "aria-hidden": "true", title: t("Drag a point; click an empty place to add one (8 at most); double-click a middle point to remove it") });
  const rampBox = input({ data: { skill: "ramp" } });
  const rampField = field({ label: t("Speed curve (t:rate)"), control: rampBox, hint: t("{min} to {max} points, t from 0 to 1, rate from {min2} to {max2}.", { min: POINTS.min, max: POINTS.max, min2: RATE.min, max2: RATE.max }) });
  const steps = h("output", { class: "sk-steps text-xs text-dim tabular-nums", data: { skill: "steps" } });
  const commitRamp = () => {
    const r = parseRamp(rampBox.value);
    if (typeof r === "string") return rampField.error(r);
    rampField.error(null);
    if (rampText(r) !== rampText(ramp)) void commands.run("skill.ramp", r);
  };
  rampBox.addEventListener("change", commitRamp);
  rampBox.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), commitRamp()));
  // Presets.
  const files = h("input", { type: "file", accept: ".json,application/json", hidden: true, data: { skill: "file" } });
  files.addEventListener("change", async () => {
    const f = files.files?.[0];
    files.value = "";
    if (!f) return;
    const r = open(await f.text());
    host.toast(r.ok ? t("Opened the preset {name}", { name: f.name }) : t("Could not open {name}: {reason}", { name: f.name, reason: r.reason ?? "" }));
    lastOpen = r;
  });
  let lastOpen: { ok: boolean; reason?: string } | null = null;
  const presetList = h("div", { class: "sk-presets flex flex-col gap-3" });
  /** The source on the bar, and how many takes had a name, when the presets were drawn. */
  let presetsOf = "",
    presetsNamed = 0;
  /** The names of the sources that have been on the bar: the fight's moves are not in the takes' list. */
  const names = new Map<string, string>();
  /** A source's name; one not seen in this page yet goes by the last part of its id. */
  const nameOf = (id: string) => takeNames.get(id) ?? names.get(id) ?? id.slice(id.lastIndexOf(":") + 1).replace(/_/g, " ");
  const add = (id: string, text: string, title: string, args?: unknown) => button({ variant: "outline", size: "sm", cmd: id, args, attrs: { title } }, text);
  const section = (title: string, ...kids: (Node | null)[]) => h("section", { data: { hook: "skill-section" }, class: "sk-section flex flex-col gap-2" }, h("h3", { class: "m-0 text-xs font-semibold text-dim" }, title), ...kids);
  const CHIPS = "flex flex-wrap gap-2 [&>button]:w-auto";
  const layerSection = section(t("Layers"), layerRows, L.shakes ? gainField.root : null),
    tuneSection = tune ? section(tune.title, bladeNote, ...tuneFields.map((x) => x.root), holdField?.root ?? null) : null,
    fightNote = h("p", { data: { hook: "skill-fight-note" }, class: "sk-none " + NOTE, hidden: true }, t("Layers and camera shake belong to the fight's moves; this item has none. The seed and the speed curve apply to the open source."));
  // The curves asked for most, one click each; the plot and the points change them from there.
  const shapes = SHAPES.map(([name, points, title]) => ({ points, b: button({ variant: "outline", size: "sm", cmd: points ? "skill.ramp" : "skill.rampReset", args: points, attrs: { title } }, name) }));
  const advanced = h("summary", null, t("Advanced"));
  pane.append(
    head,
    fightNote,
    layerSection,
    section(t("Speed curve"), h("div", { class: CHIPS, role: "group", "aria-label": t("Shape of the speed curve") }, shapes.map((x) => x.b)), plot, steps),
    section("Preset", h("div", { class: CHIPS }, add("skill.savePreset", t("Save a preset"), t("Save the layers, seed, speed curve and values in this browser"))), presetList),
    h(
      "details",
      { data: { fold: "advanced" } },
      advanced,
      h(
        "div",
        { class: "flex flex-col gap-4 pt-2" },
        // A box alone: its label is the heading, which said the same over it.
        rampField.root,
        ...(tuneSection ? [tuneSection] : []),
        seedField.root,
        section(t("JSON file"), h("div", { class: CHIPS }, add("skill.download", t("Save a file"), t("Save the current preset as a JSON file")), add("skill.open", t("Open a file"), t("Open a preset from a JSON file (version 1)"))), files),
      ),
    ),
  );

  // ---- The plot -----------------------------------------------------------------------------------------------------
  const LOG = Math.log(RATE.max / RATE.min);
  const toY = (rate: number) => H - 8 - ((H - 16) * Math.log(rate / RATE.min)) / LOG;
  const toRate = (y: number) => Math.min(RATE.max, Math.max(RATE.min, RATE.min * Math.exp(((H - 8 - y) / (H - 16)) * LOG)));
  const toX = (t: number) => 8 + t * (W - 16);
  const toT = (x: number) => Math.min(1, Math.max(0, (x - 8) / (W - 16)));
  function paint() {
    const g = plot.getContext("2d");
    if (!g) return;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = tokenColour("--border");
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(8, toY(1));
    g.lineTo(W - 8, toY(1));
    g.stroke();
    g.strokeStyle = tokenColour("--primary");
    g.lineWidth = 2;
    g.beginPath();
    ramp.forEach(([t, r], i) => (i ? g.lineTo(toX(t), toY(r)) : g.moveTo(toX(t), toY(r))));
    g.stroke();
    g.fillStyle = tokenColour("--foreground");
    for (const [t, r] of ramp) {
      g.beginPath();
      g.arc(toX(t), toY(r), 3.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  onTheme(paint);
  const nearest = (x: number, y: number) => {
    let best = -1,
      d = 64;
    ramp.forEach(([t, r], i) => {
      const e = (toX(t) - x) ** 2 + (toY(r) - y) ** 2;
      if (e < d) (d = e), (best = i);
    });
    return best;
  };
  const local = (e: PointerEvent | MouseEvent) => {
    const b = plot.getBoundingClientRect();
    return [((e.clientX - b.left) * W) / b.width, ((e.clientY - b.top) * H) / b.height];
  };
  let drag: { i: number; was: Ramp } | null = null;
  plot.addEventListener("pointerdown", (e) => {
    const [x, y] = local(e);
    let i = nearest(x, y);
    const was = copyRamp(ramp);
    if (i < 0) {
      if (ramp.length >= POINTS.max) return;
      const t = toT(x);
      if (t <= 0 || t >= 1) return;
      i = ramp.findIndex(([u]) => u > t);
      ramp.splice(i, 0, [t, toRate(y)]);
    }
    drag = { i, was };
    plot.setPointerCapture(e.pointerId);
    drawRamp();
  });
  plot.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const [x, y] = local(e),
      i = drag.i;
    const t = i === 0 ? 0 : i === ramp.length - 1 ? 1 : Math.min(ramp[i + 1][0] - 0.01, Math.max(ramp[i - 1][0] + 0.01, toT(x)));
    ramp[i] = [+t.toFixed(4), +toRate(y).toFixed(4)];
    drawRamp();
  });
  const letGo = () => {
    if (!drag) return;
    const was = drag.was,
      now = copyRamp(ramp);
    drag = null;
    if (rampText(was) !== rampText(now)) history.push({ label: t("Speed curve"), undo: () => setRamp(was), redo: () => setRamp(now) });
  };
  plot.addEventListener("pointerup", letGo);
  plot.addEventListener("pointercancel", letGo);
  plot.addEventListener("dblclick", (e) => {
    const [x, y] = local(e),
      i = nearest(x, y);
    if (i <= 0 || i >= ramp.length - 1 || ramp.length <= POINTS.min) return;
    const was = copyRamp(ramp);
    ramp.splice(i, 1);
    const now = copyRamp(ramp);
    drawRamp();
    history.push({ label: t("Remove a speed point"), undo: () => setRamp(was), redo: () => setRamp(now) });
  });
  function setRamp(r: Ramp) {
    ramp = copyRamp(r);
    drawRamp();
  }
  function drawRamp() {
    paint();
    if (document.activeElement !== rampBox) rampBox.value = rampText(ramp);
    const s = host.source();
    const text = s ? t("{name}: {rampSteps} frames for {frames} steps", { name: s.name, rampSteps: rampSteps(ramp, s.frames), frames: s.frames }) : t("{rampSteps} frames for 96 steps", { rampSteps: rampSteps(ramp, 96) });
    if (steps.value !== text) steps.value = text;
    const at = rampText(ramp);
    for (const x of shapes) pressed(x.b, x.points ? rampText(x.points) === at : flat(ramp));
  }

  /** The fields show the values now (after an undo, a preset, another item). Writes only values, no nodes. */
  function sync() {
    const b = L.blade(),
      fight = host.gameLayers?.() ?? true;
    if (layerSection.hidden === fight) layerSection.hidden = !fight;
    if (fightNote.hidden !== fight) fightNote.hidden = fight;
    if (tuneSection && tuneSection.hidden === !!b) tuneSection.hidden = !b;
    bladeNote.hidden = !!b;
    if (holdField) holdField.number.disabled = !b;
    for (const x of tuneFields) {
      for (const box of x.boxes) box.disabled = !b;
      if (b) x.set(b[x.key]);
    }
    const held = L.holding();
    holdField?.set(held ?? (b && tune?.hold ? (b[tune.hold.uniform] as number) : 0));
    for (const l of L.layers()) {
      const box = boxes.get(l.id);
      if (box && box.checked !== l.on) box.checked = l.on;
    }
    gainField.set(L.gain);
    if (document.activeElement !== seedBox) seedBox.value = String(host.replay.seed);
    const s = host.source(),
      name = s ? s.name : named ? nameOf(named) : t("No move chosen");
    if (s) names.set(s.id, s.name);
    if (sourceText.data !== name) sourceText.data = name;
    if (presetsOf !== (s?.id ?? "") || presetsNamed !== takeNames.size) drawPresets();
    drawRamp();
  }
  /** The presets under the move each was saved on, this move's first: another move's layers and curve are not this one's. */
  function drawPresets() {
    presetsOf = host.source()?.id ?? "";
    presetsNamed = takeNames.size;
    const groups = new Map<string, HTMLElement[]>([[t("Of this move"), []]]);
    for (const { name, old, preset } of stored("")) {
      const of = old ? t("From the Shader tab") : !preset.source ? t("Saved with no move chosen") : preset.source === presetsOf ? t("Of this move") : t("Of the move {name}", { name: nameOf(preset.source) });
      if (!groups.has(of)) groups.set(of, []);
      const chips = groups.get(of)!;
      chips.push(add("skill.preset", name, t("Apply this preset"), name));
      if (!old) chips.push(button({ variant: "bare", cmd: "skill.removePreset", args: name, label: t("Delete the preset {name}", { name }), attrs: { class: TOOL, title: t("Delete the preset {name}", { name }) } }, icon("trash")));
    }
    const shown = [...groups].filter(([, chips]) => chips.length);
    refill(presetList, shown.map(([of, chips]) => h("div", { data: { hook: "skill-presets" }, class: "flex flex-col gap-1", role: "group", "aria-label": of }, h("p", { class: NOTE }, of), h("div", { class: "chips" }, chips))), advanced);
  }
  /** Save as a preset. One of that name (any move's) is replaced, and the history can put it back. */
  function save(name: string) {
    const p = current(),
      was = own(name),
      put = (v: SkillPreset) => (keep(name, v), drawPresets());
    put(p);
    return { p, entry: was ? history.push({ label: t("Replace the preset {name}", { name }), undo: () => put(was), redo: () => put(p) }) : null };
  }
  /** Save from the page: told, and with "Hoàn tác" when it replaced a preset (as the Shader tab does). */
  function saveAs(name: string) {
    const { p, entry } = save(name);
    if (entry) toast(t("Replaced the preset \"{name}\"", { name }), { action: { label: t("Undo"), run: () => history.take(entry) } });
    else toast(t("Saved the preset \"{name}\"", { name }));
    return p;
  }
  function askName() {
    // The next name nobody has: counting the presets offered one in use after a delete.
    let free = 1;
    while (own(t("skill {n}", { n: free }))) free++;
    const box = input({ value: t("skill {n}", { n: free }) });
    const f = field({ label: t("Preset name"), control: box, hint: tune ? t("Save the layers, seed, speed curve, {title} and held uniforms under this name.", { title: tune.title.toLowerCase() }) : t("Save the layers, seed, speed curve and held uniforms under this name.") });
    const ok = () => {
      const n = box.value.trim();
      if (!n) return f.error(t("It needs a name."));
      d.close();
      saveAs(n);
    };
    box.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
    const d = dialog({ title: t("Save a skill preset"), name: "skill-preset", body: f.root, footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), button({ onClick: ok }, t("Save"))] });
    d.open();
    box.select();
  }
  function download() {
    const p = current();
    const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" })), download: `skill-${(p.source || "preset").replace(/[^a-z0-9_-]+/gi, "-")}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return p;
  }
  function setLayer(id: string, on: boolean) {
    const ok = L.set(id, on);
    sync();
    host.changed();
    return ok;
  }

  commands.add(
    { id: "skill.layer", title: t("Turn a layer of the move on or off"), group, run: (a) => setLayer((a as { id: string }).id, !!(a as { on: boolean }).on) },
    { id: "skill.gain", title: t("The move's camera shake factor"), group, run: (v) => (change(t("Shake factor"), () => L.gain, (x) => L.setGain(x), Number(v ?? 1)), sync()) },
    { id: "skill.hold", title: tune?.hold?.title ?? t("Hold the uniform of the shader being edited (null: give it back to the game)"), group, run: (v) => (L.hold(typeof v === "number" ? v : null), sync()) },
    { id: "skill.seed", title: t("Set the seed of the fixed-step runs"), group, run: (v) => Number.isInteger(v) && (change("Seed", () => host.replay.seed, (x) => (host.replay.seed = x), Number(v) >>> 0), sync(), true) },
    {
      id: "skill.ramp",
      title: t("Set the move's speed curve"),
      group,
      run(r) {
        if (rampFault(r)) return false;
        change(t("Speed curve"), () => copyRamp(ramp), setRamp, copyRamp(r as Ramp));
        return true;
      },
    },
    { id: "skill.rampReset", title: t("Flat speed curve (rate 1)"), group, run: () => !flat(ramp) && (change(t("Flat speed curve"), () => copyRamp(ramp), setRamp, copyRamp(FLAT)), true) },
    {
      id: "skill.savePreset",
      title: t("Save a skill preset"),
      group,
      // A name saves at once (scripts, tests); without one a dialog asks for it.
      run(name) {
        if (typeof name === "string") return name ? saveAs(name) : false;
        askName();
      },
    },
    {
      id: "skill.preset",
      title: t("Apply a skill preset"),
      group,
      run(name) {
        const s = stored(current().source).find((x) => x.name === name);
        if (!s) return false;
        apply(s.preset, t("Apply the preset {name}", { name: s.name }));
        return true;
      },
    },
    {
      id: "skill.removePreset",
      title: t("Delete a skill preset"),
      group,
      // At once, with "Hoàn tác" in the message, as in the Shader tab.
      run(name) {
        const p = stored("").find((x) => x.name === name && !x.old)?.preset;
        if (!p) return false;
        const n = String(name);
        keep(n, null);
        drawPresets();
        const e = history.push({ label: t("Delete the preset {n}", { n }), undo: () => (keep(n, p), drawPresets()), redo: () => (keep(n, null), drawPresets()) });
        toast(t("Deleted the preset \"{name}\"", { name: n }), { action: { label: t("Undo"), run: () => history.take(e) } });
        return true;
      },
    },
    { id: "skill.download", title: t("Save the skill preset as a JSON file"), group, run: download },
    { id: "skill.open", title: t("Open a skill preset from a JSON file"), group, run: () => files.click() },
  );
  history.watch(() => sync());
  sync();
  drawPresets();

  return {
    start,
    each,
    sync,
    /** Studio v2 A5's QA bundle carries the preset of now; a bundle read back puts it on. */
    current,
    open,
    /** For the tests (__studio.skill). */
    api: {
      current,
      open,
      /** What the file field did last: the reason a file was refused. */
      lastOpen: () => lastOpen,
      ramp: () => copyRamp(ramp),
      setRamp: (r: Ramp) => commands.run("skill.ramp", r),
      rampSteps,
      layers: () => L.layers(),
      setLayer: (id: string, on: boolean) => commands.run("skill.layer", { id, on }),
      blade: () => L.blade(),
      hold: (p: number | null) => commands.run("skill.hold", p),
      progressKey: () => L.progressKey(),
      seed: (n?: number) => (n === undefined ? host.replay.seed : commands.run("skill.seed", n)),
      names: () => L.names(),
      /** The curve on the move playing: whether it runs, its steps done of all, and the frames the last one took. */
      running: () => (run ? { steps: run.steps, done: run.s.done, frames: run.frames } : null),
      lastFrames: () => lastFrames,
      save: (name: string) => save(name).p,
      presets: () => stored(current().source).map((s) => s.name),
      remove: (name: string) => commands.run("skill.removePreset", name),
      apply: (name: string) => commands.run("skill.preset", name),
    },
  };
}
