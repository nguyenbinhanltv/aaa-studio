import {projectTool} from "../project/storage"
// Studio v2 V5: the dock's "Hồ sơ" tab in the Kỹ năng VFX workspace. The VFX skill's 22-step workflow and its contracts
// (.agents/skills/aaa-combat-vfx) on screen, for one dossier under work/vfx-ref/<character>/<effect>/ at a time:
// the brief; the 22 steps 00 to 21 with the state log.md gives each and whether the files it leaves are there; the spec
// with the skill's own spec-check (scripts/spec-core.mjs, the same sentences as the command line) beside each field;
// the spec's layers as lanes (a bar from birth to end and the peak, with the beats, the marks, the accents and the hero
// frame); the budget against the draw calls the effect adds; stills of the source on stage at the accents and the hero
// frame, layers off (pose-<f>.png) and on (take-<f>.png), and four views round the hero frame (orbit-<n>.png).
// The tab reads and writes only under work/vfx-ref/, through tools/vite-studio-vfx.ts (dev and preview: the static
// build has no such server and says so). It shows the approvals, never makes one: there is no approve button and no
// route that writes log.md. Rule R2: nothing here runs per frame; the DOM changes only after a click, a key or a reply.
// Studio v2 V6: the skill's scripts as jobs at steps 01, 10, 18 and 19, and step 20's performance runs (dossier-jobs.ts).
import "./dossier.css";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { badge, emptyState } from "../ui/bits";
import { commands } from "../ui/commands";
import { input, textarea } from "../ui/field";
import { select } from "../ui/select";
import { tabs } from "../ui/tabs";
import { dataTable, int, measure } from "../ui/table";
import { check } from "../../../packages/vfx/spec.mjs";
import { effect, type Read } from "../ui/store";
import type { Cost } from "../perf";
import type { EffectSource } from "./source";
import { dossierJobs } from "./dossier-jobs";
import { projectKey } from "../project/storage";

type Spec = Record<string, unknown>;
type CamState = { shot: "full" | "portrait" | "back"; yaw: number; pitch: number; zoom: number };
interface StepRow {
  step: string;
  title: string;
  files: { name: string; optional: boolean; have: boolean }[];
  state: "approved" | "self" | "pending" | "stopped" | "none";
  line: string | null;
}
export interface Dossier {
  id: string;
  /** The folder as a job's command line names it (V6): "work/vfx-ref/<c>/<e>", absolute when the root is elsewhere. */
  dir: string;
  /** capture.json's characters and their moves. */
  capture: Record<string, string[]>;
  brief: string | null;
  specText: string | null;
  spec: Spec | null;
  specError: string | null;
  log: string | null;
  steps: StepRow[];
  stills: string[];
  files: string[];
}
interface Listed {
  id: string;
  brief: boolean;
  spec: boolean;
  log: boolean;
  approved: string[];
}
export interface DossierHost {
  /** The tab is on screen. */
  shown: Read<boolean>;
  /** The stage item ("hiyuki"): the first guess at the character's folder. */
  item(): string;
  /** The effect source the player has open (apps/studio/vfx/player.ts). */
  source(): EffectSource | null;
  player: {
    seek(frame: number): Promise<void>;
    programs(): number;
  };
  /** Stop the timeline where it is, so a seek holds. */
  hold(): void;
  /** Draw calls of the last frame (apps/studio/perf.ts live). */
  draws(): number;
  /** A record of the performance table (apps/studio/perf.ts begin()): closes once `done` has held for 0.4 s. */
  perf: { begin(label: string, done: () => boolean): Promise<Cost> };
  /** The canvas on screen: a room's while one is open. */
  canvas(): HTMLCanvasElement;
  camera: { state(): CamState; restore(s: CamState): void };
  toast(text: string, o?: { error?: boolean }): void;
}

const API = projectTool("vfx");
const FIELDS = ["id", "character", "clip", "route", "fps", "frames", "reference", "hero", "beats", "accents", "camera", "unit", "palette", "layers", "markers", "budget"];
const STATE: Record<StepRow["state"], string> = { approved: "Đã duyệt", self: "Tự duyệt", pending: "Chờ bạn duyệt", stopped: "Dừng", none: "Chưa" };
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const KEY = projectKey("dossier");
const frames = (n: number) => new Promise<void>((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go(); });
const isObj = (x: unknown): x is Spec => !!x && typeof x === "object" && !Array.isArray(x);
const nums = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is number => typeof v === "number" && Number.isFinite(v)) : []);
/** A name for the dossier folder from a source id: "game:tacet:parry" gives "parry", "spec:sample" gives "sample". */
const slug = (s: string) => s.split(":").pop()!.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "effect";

/** Which field of the spec a sentence of spec-check is about: a top-level key, "layers:<i>", or "" (the spec). */
function fieldsOf(errors: string[], layers: unknown[]) {
  const names = layers.map((l, i) => (isObj(l) && typeof l.name === "string" && l.name.trim() ? l.name : String(i)));
  let from = 0;
  return errors.map((e) => {
    if (e.startsWith("layer ")) {
      for (let i = from; i < names.length; i++)
        if (e.startsWith(`layer ${names[i]}:`)) {
          from = i;
          return "layers:" + i;
        }
      return "layers";
    }
    if (/^beats? /.test(e)) return "beats";
    if (/^marker /.test(e)) return "markers";
    if (/^layers /.test(e)) return "layers";
    const m = /^([a-zA-Z]+)[.: ]/.exec(e);
    return m && FIELDS.includes(m[1]) ? m[1] : "";
  });
}

export function dossier(pane: HTMLElement, host: DossierHost) {
  let list: Listed[] = [],
    current: Dossier | null = null,
    online = true,
    gray = false,
    busy = false;
  /** The draw calls the open source adds with its layers on, against off, at the spec's hero frame. */
  let cost: { src: string; frame: number; off: number; on: number; programs: number } | null = null;
  // The spec editor: one text per top-level field, one per layer.
  let texts: { key: string; area: HTMLTextAreaElement; out: HTMLElement }[] = [],
    layerTexts: { area: HTMLTextAreaElement; out: HTMLElement }[] = [];

  // ---- Layout --------------------------------------------------------------------------------------------------
  const picker = select({ options: [], label: "Hồ sơ", size: "sm", onChange: (id) => void commands.run("dossier.open", id) });
  const status = h("p", { data: { hook: "dossier-status" }, class: "vx-dz-status", role: "status" });
  const head = h(
    "div",
    { class: "vx-dz-head chips" },
    picker.root,
    button({ variant: "outline", size: "sm", cmd: "dossier.refresh", attrs: { title: "Đọc lại work/vfx-ref/" } }, "Làm mới"),
    badge("Chỉ trên máy này", "outline"),
  );
  const note = h("p", { class: "vx-dz-note" }, "Tab này đọc và ghi dưới work/vfx-ref/. Trạng thái duyệt đọc từ log.md của từng hồ sơ, chỉ có trên máy này (work/ không nằm trong git); duyệt vẫn qua trò chuyện, tab không duyệt thay.");
  // The source on stage, and making a dossier from it (origin game or spec only).
  const srcName = h("span", { class: "vx-dz-src" });
  const character = input({ "aria-label": "Thư mục nhân vật", placeholder: "nhân vật", class: "vx-dz-name" });
  const effectName = input({ "aria-label": "Tên hiệu ứng", placeholder: "hiệu ứng", class: "vx-dz-name" });
  const createB = button({ variant: "secondary", size: "sm", cmd: "dossier.create", attrs: { title: "Tạo work/vfx-ref/<nhân vật>/<hiệu ứng>/brief.md từ mẫu brief của skill, điền sẵn từ nguồn đang mở" } }, "Tạo hồ sơ từ hiệu ứng này");
  const make = h("div", { class: "vx-dz-make chips" }, character, h("span", null, "/"), effectName, createB);
  const source = h("section", { class: "vx-dz-part", data: { part: "source" } }, h("h4", null, "Nguồn đang mở"), srcName, make);
  const empty = emptyState({ compact: true, hook: "dossier-empty", class: "vx-dz-empty", say: "Chưa có hồ sơ." });

  const briefArea = textarea({ rows: 10, data: { hook: "dossier-brief" }, class: "vx-dz-text", "aria-label": "brief.md", spellcheck: false });
  const brief = h("section", { class: "vx-dz-part", data: { part: "brief" } }, h("h4", null, "Brief (bước 00)"), briefArea, h("div", { class: "vx-dz-row chips" }, button({ variant: "outline", size: "sm", cmd: "dossier.saveBrief", attrs: { title: "Ghi brief.md; bản trước giữ thành brief.r<n>.md" } }, "Lưu brief")));

  const stepTable = dataTable<StepRow>({
    id: "dossier-steps",
    label: "22 bước của quy trình VFX",
    empty: "Không đọc được bảng bước của skill.",
    columns: [
      { id: "step", label: "Bước", value: (s) => s.step, cell: (s) => h("span", { class: "vx-dz-step", data: { hook: "dossier-step", step: s.step, state: s.state } }, s.step) },
      { id: "title", label: "Việc", value: (s) => s.title },
      { id: "state", label: "Duyệt", title: "Đọc từ log.md; thiếu log.md là chưa duyệt gì", value: (s) => STATE[s.state], cell: (s) => h("span", { class: "vx-dz-state", data: { state: s.state } }, STATE[s.state]) },
      {
        id: "files",
        label: "File",
        title: "File bước này để lại, có trong thư mục hay chưa",
        value: (s) => s.files.filter((f) => f.have).length,
        cell: (s) => {
          const need = s.files.filter((f) => !f.optional);
          return `${need.filter((f) => f.have).length}/${need.length}` + (s.files.length ? " · " + s.files.map((f) => `${f.name} ${f.have ? "✓" : "–"}`).join(", ") : "");
        },
      },
    ],
    title: (s) => s.line ?? "Không có dòng nào trong log.md",
  });
  const steps = h("section", { class: "vx-dz-part", data: { part: "steps" } }, h("h4", null, "Các bước 00–21"), stepTable.root);

  const fieldsBox = h("div", { class: "vx-dz-fields" });
  const specSum = h("p", { data: { hook: "dossier-spec" }, class: "vx-dz-sum", role: "status" });
  // The sentences about the spec as a whole.
  const generalOut = h("ul", { class: "vx-dz-check", data: { hook: "dossier-check", field: "" }, "aria-live": "polite" });
  const spec = h(
    "section",
    { class: "vx-dz-part", data: { part: "spec" } },
    h("h4", null, "Spec (bước 10)"),
    specSum,
    generalOut,
    fieldsBox,
    h(
      "div",
      { class: "vx-dz-row chips" },
      button({ variant: "outline", size: "sm", cmd: "dossier.layerAdd", attrs: { title: "Thêm một lớp chép từ lớp cuối" } }, "Thêm lớp"),
      button({ variant: "outline", size: "sm", cmd: "dossier.saveSpec", attrs: { title: "Ghi spec.json; bản trước giữ thành spec.r<n>.json" } }, "Lưu spec"),
    ),
  );

  const lanesHead = h("p", { class: "ui-lanes-head" });
  const ruler = h("div", { data: { hook: "ruler" }, class: "ui-ruler", "aria-hidden": "true" });
  const laneRows = h("div", { class: "vx-dz-lanes-rows" });
  const hero = h("div", { class: "ui-playhead vx-dz-hero", "aria-hidden": "true" });
  const lanesGrid = h("div", { class: "ui-lanes" }, h("div", { data: { hook: "lane-ruler" }, class: "ui-lane ui-lane-ruler" }, h("span", { data: { hook: "lane-label" }, class: "ui-lane-label" }, "Frame"), ruler), laneRows, h("div", { class: "ui-lanes-over" }, hero));
  const lanes = h("section", { class: "vx-dz-part", data: { part: "lanes" } }, h("h4", null, "Làn các lớp"), lanesHead, lanesGrid);

  const budgetLine = h("p", { class: "vx-dz-budget", data: { hook: "dossier-budget", state: "none" } });
  const budget = h(
    "section",
    { class: "vx-dz-part", data: { part: "budget" } },
    h("h4", null, "Ngân sách"),
    budgetLine,
    h("div", { class: "vx-dz-row chips" }, button({ variant: "outline", size: "sm", cmd: "dossier.measure", attrs: { title: "Ở khung chính: tắt hết lớp của nguồn đang mở rồi bật lại, đếm lệnh vẽ chênh lệch" } }, "Đo lệnh vẽ")),
  );

  const grayB = button({ variant: "outline", size: "sm", cmd: "dossier.gray", attrs: { title: "Xem khung hình đen trắng (chỉ để xem; ảnh tĩnh vẫn giữ màu)", "aria-pressed": "false" } }, "Xem xám");
  const thumbs = h("div", { class: "vx-dz-thumbs" });
  const stills = h(
    "section",
    { class: "vx-dz-part", data: { part: "stills" } },
    h("h4", null, "Ảnh tĩnh"),
    h(
      "div",
      { class: "vx-dz-row chips" },
      button({ variant: "secondary", size: "sm", cmd: "dossier.stills", attrs: { title: "Ở mỗi khung nhấn và khung chính: tắt lớp (pose-<f>.png), bật lớp (take-<f>.png); bốn góc quanh khung chính (orbit-<n>.png)" } }, "Chụp ảnh tĩnh"),
      grayB,
      // Bloom and Giảm chớp are the project's own controls (its controls capability): shown only when it registered them.
      ...(commands.has("scene.bloom") ? [button({ variant: "outline", size: "sm", cmd: "scene.bloom", attrs: { title: "Bật hoặc tắt Bloom của cảnh" } }, "Bloom")] : []),
      ...(commands.has("scene.reduceFlash") ? [button({ variant: "outline", size: "sm", cmd: "scene.reduceFlash", attrs: { title: "Giảm chớp" } }, "Giảm chớp")] : []),
    ),
    thumbs,
  );
  const jobs = dossierJobs({
    host,
    current: () => current,
    reopen: () => (current ? open(current.id) : Promise.resolve()),
    say: (text, error) => say(text, error),
    save: (name, text) => save(name, text),
    setLayers: (s, on) => setLayers(s, on),
    online: () => online,
  });
  // UX10: one part at a time, in the order the work goes; the spec has its lanes and its budget beside it.
  const part = (...parts: HTMLElement[]) => h("div", { class: "flex flex-col gap-4 pt-3" }, parts);
  const parts = tabs({
    label: "Các phần của hồ sơ",
    items: [
      { id: "brief", label: "Brief", panel: part(brief) },
      { id: "steps", label: "Các bước", panel: part(steps) },
      { id: "run", label: "Chạy", panel: part(jobs.root) },
      { id: "spec", label: "Spec", panel: part(spec, lanes, budget) },
      { id: "stills", label: "Ảnh tĩnh", panel: part(stills) },
    ].map((x) => ({ ...x, cmd: "dossier.part", args: x.id })),
  });
  const body = h("div", { class: "vx-dz-body" }, parts.root);
  const root = h("div", { class: "vx-dossier", data: { ui: "tab:dossier", state: "loading" } }, head, note, status, source, empty, body);
  pane.append(root);

  // ---- Server ----------------------------------------------------------------------------------------------------
  async function ask<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T }> {
    const r = await fetch(API + path, init);
    const type = r.headers.get("content-type") ?? "";
    // The static build has no such route: its server answers with the page or nothing.
    if (!type.includes("application/json")) throw new Error("offline");
    return { status: r.status, data: (await r.json()) as T };
  }
  const say = (text: string, error = false) => {
    status.textContent = text;
    status.dataset.error = String(error);
  };

  async function refresh() {
    try {
      const r = await ask<{ effects: Listed[] }>("/effects");
      list = r.data.effects;
      online = true;
    } catch {
      online = false;
      list = [];
    }
    const want = current?.id ?? localStorage.getItem(KEY) ?? "";
    picker.select.replaceChildren(
      h("option", { value: "" }, list.length ? "Chọn hồ sơ…" : "Chưa có hồ sơ"),
      ...list.map((d) => h("option", { value: d.id }, `${d.id}${d.approved.length ? ` · ${d.approved.length} bước đã duyệt` : d.log ? "" : " · chưa có log.md"}`)),
    );
    if (!online) {
      root.dataset.state = "offline";
      say("Hồ sơ chỉ có khi Studio chạy trên máy này (vite dev hoặc preview): bản build tĩnh không có điểm cuối ghi file.");
      current = null;
      return draw();
    }
    say("");
    await jobs.sync();
    if (list.some((d) => d.id === want)) await open(want);
    else {
      current = null;
      draw();
    }
  }
  async function open(id: string) {
    if (!id) {
      current = null;
      localStorage.removeItem(KEY);
      return draw();
    }
    const r = await ask<Dossier>("/effect?id=" + encodeURIComponent(id));
    if (r.status !== 200) {
      say(`Không mở được ${id}: chưa có hồ sơ.`, true);
      current = null;
      return draw();
    }
    current = r.data;
    localStorage.setItem(KEY, id);
    draw();
  }

  // ---- Drawing ---------------------------------------------------------------------------------------------------
  // The source row follows the player when the tab shows and when the pointer comes into it (never per frame).
  let shownSrc: string | null | undefined;
  function drawSource() {
    const s = host.source();
    const can = !!s && (s.origin === "game" || s.origin === "spec");
    if ((s?.id ?? null) === shownSrc && make.hidden === (!can || !online)) return;
    shownSrc = s?.id ?? null;
    jobs.source();
    srcName.textContent = s ? `${s.name} · ${s.id} · ${s.frames} khung ở ${s.fps} fps` : "Chưa mở nguồn nào: chọn một chiêu hay một nguồn ở khu Kỹ năng VFX.";
    make.hidden = !can || !online;
    if (s && can) {
      if (!character.value) character.value = host.item().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      effectName.value = slug(s.id);
    }
  }
  function draw() {
    root.dataset.state = !online ? "offline" : current ? "ready" : "empty";
    picker.select.value = current?.id ?? "";
    drawSource();
    empty.hidden = !online || !!current;
    body.hidden = !current;
    jobs.draw();
    if (!current) return;
    briefArea.value = current.brief ?? "";
    briefArea.placeholder = current.brief === null ? "Hồ sơ chưa có brief.md." : "";
    stepTable.set(current.steps);
    buildSpec(current.spec ?? (current.specText === null ? null : {}), current.specError);
    drawThumbs();
  }
  function drawThumbs() {
    thumbs.replaceChildren(
      ...(current?.stills ?? []).map((n) =>
        h("figure", { class: "vx-dz-thumb", data: { hook: "dossier-still", still: n } }, h("img", { src: `${API}/file?path=${encodeURIComponent(current!.id + "/" + n)}&t=${Date.now()}`, alt: n, loading: "lazy" }), h("figcaption", null, n)),
      ),
    );
  }

  /** The editor's rows for `s`: one per top-level field in the sample's order (then any other key), one per layer. */
  function buildSpec(s: Spec | null, parseError: string | null) {
    fieldsBox.replaceChildren();
    texts = [];
    layerTexts = [];
    const none = !s;
    s ??= {};
    const keys = [...FIELDS, ...Object.keys(s).filter((k) => !FIELDS.includes(k))];
    const row = (label: string, value: unknown, key: string) => {
      const area = textarea({ rows: 1, class: "vx-dz-json", spellcheck: false, "aria-label": label, data: { field: key } });
      area.value = value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : JSON.stringify(value);
      area.rows = Math.min(6, Math.max(1, Math.ceil(area.value.length / 70)));
      area.addEventListener("input", () => validate());
      const out = h("ul", { class: "vx-dz-check", data: { hook: "dossier-check", field: key }, "aria-live": "polite" });
      return { el: h("div", { class: "vx-dz-field", data: { field: key } }, h("label", { class: "vx-dz-key" }, label), area, out), area, out };
    };
    for (const k of keys) {
      if (k === "layers") {
        const head = row("layers", undefined, "layers");
        head.area.hidden = true;
        texts.push({ key: "layers", area: head.area, out: head.out });
        fieldsBox.append(head.el);
        (Array.isArray(s.layers) ? s.layers : []).forEach((l, i) => addLayerRow(l, i));
        continue;
      }
      const r = row(k, s[k], k);
      texts.push({ key: k, area: r.area, out: r.out });
      fieldsBox.append(r.el);
    }
    if (!none) return void validate(parseError);
    generalOut.replaceChildren();
    specSum.textContent = "Hồ sơ chưa có spec.json (bước 10). Viết các ô rồi Lưu spec để tạo file.";
    specSum.dataset.state = "none";
    lanes.hidden = true;
    budgetLine.textContent = "Chưa có spec: chưa có ngân sách.";
    function addLayerRow(l: unknown, i: number) {
      const name = isObj(l) && typeof l.name === "string" ? l.name : String(i);
      const r = row(`layers[${i}] · ${name}`, l, "layers:" + i);
      r.el.querySelector(".vx-dz-key")!.append(button({ variant: "ghost", size: "sm", cmd: "dossier.layerDel", args: i, attrs: { title: "Bỏ lớp này khỏi spec (chưa ghi cho tới khi Lưu spec)" } }, "Bỏ"));
      layerTexts.push({ area: r.area, out: r.out });
      fieldsBox.append(r.el);
    }
  }
  /** The spec as the editor holds it now, or the rows that do not parse. */
  function assemble(): { spec: Spec; bad: Map<HTMLElement, string> } {
    const out: Spec = {},
      bad = new Map<HTMLElement, string>();
    for (const t of texts) {
      if (t.key === "layers") continue;
      const v = t.area.value.trim();
      if (!v) continue;
      try {
        out[t.key] = JSON.parse(v);
      } catch (e) {
        bad.set(t.out, "JSON không đọc được: " + (e as Error).message);
      }
    }
    const layers: unknown[] = [];
    for (const l of layerTexts)
      try {
        layers.push(JSON.parse(l.area.value));
      } catch (e) {
        bad.set(l.out, "JSON không đọc được: " + (e as Error).message);
      }
    // Keep the field order of the file: layers after palette.
    const ordered: Spec = {};
    for (const k of Object.keys(out)) {
      if (k === "markers" && !("layers" in ordered)) ordered.layers = layers;
      ordered[k] = out[k];
    }
    if (!("layers" in ordered)) ordered.layers = layers;
    return { spec: ordered, bad };
  }
  /** spec-check on the editor's spec: each sentence beside its field, word for word as the command line prints it. */
  function validate(parseError: string | null = null) {
    const { spec: s, bad } = assemble();
    const all = [generalOut, ...texts.map((t) => t.out), ...layerTexts.map((l) => l.out)];
    for (const o of all) o.replaceChildren();
    const put = (out: HTMLElement | undefined, text: string) => out?.append(h("li", { class: "vx-dz-error" }, text));
    if (parseError) put(generalOut, "spec.json trên đĩa không đọc được: " + parseError);
    if (bad.size) {
      for (const [out, text] of bad) put(out, text);
      specSum.textContent = `spec-check chưa chạy: ${bad.size} ô không đọc được.`;
      specSum.dataset.state = "bad";
      drawLanes(s);
      return null;
    }
    const report = check(s);
    const where = fieldsOf(report.errors, Array.isArray(s.layers) ? s.layers : []);
    report.errors.forEach((e, i) => {
      const f = where[i];
      put(f.startsWith("layers:") ? layerTexts[Number(f.slice(7))]?.out : (texts.find((t) => t.key === f)?.out ?? generalOut), e);
    });
    specSum.textContent = report.errors.length ? `spec-check: ${report.errors.length} lỗi, ${report.layers} lớp.` : `spec-check: không lỗi, ${report.layers} lớp.`;
    specSum.dataset.state = report.errors.length ? "bad" : "ok";
    drawLanes(s);
    drawBudget(s);
    return report;
  }

  /** The spec's layers on the clip's frames: a lane per layer, then the beats, the marks and the accents. */
  function drawLanes(s: Spec) {
    laneRows.replaceChildren();
    ruler.replaceChildren();
    const total = typeof s.frames === "number" && s.frames > 0 ? s.frames : 0,
      fps = typeof s.fps === "number" && s.fps > 0 ? s.fps : 60;
    const layers = Array.isArray(s.layers) ? s.layers : [];
    lanes.hidden = !total;
    if (!total) return;
    const at = (f: number) => Math.max(0, Math.min(1, f / total));
    const mark = (kind: string, f: number, label: string, end?: number, text = "") =>
      button(
        {
          variant: "bare",
          cmd: "dossier.seek",
          args: f,
          label,
          attrs: { class: "ui-lane-mark", title: label, data: { hook: "lane-mark", kind }, style: `--at: ${at(f)}` + (end !== undefined ? `; --long: ${at(end) - at(f)}` : "") },
        },
        text,
      );
    const lane = (label: string, data: Record<string, string>, ...marks: HTMLElement[]) =>
      h("div", { class: "ui-lane", role: "group", "aria-label": label, data: { hook: "lane", ...data } }, h("span", { data: { hook: "lane-label" }, class: "ui-lane-label", title: label }, label), h("div", { data: { hook: "lane-track" }, class: "ui-lane-track" }, marks));
    const step = STEPS.find((n) => total / n <= 8) ?? STEPS[STEPS.length - 1];
    for (let n = 0; n <= total; n += step) ruler.append(h("span", { data: { hook: "ruler-tick" }, class: "ui-tick", style: `--at: ${n / total}` }, h("b", null, "f" + n), h("small", null, measure(n / fps, 2, "s"))));
    layers.forEach((l, i) => {
      const o = isObj(l) ? l : {};
      const name = typeof o.name === "string" && o.name ? o.name : `lớp ${i}`;
      const [b, p, e] = [o.birth, o.peak, o.end].map((x) => (typeof x === "number" && Number.isFinite(x) ? x : null));
      const marks: HTMLElement[] = [];
      if (b !== null && e !== null) marks.push(mark("swing", b, `${name}: sinh f${b}, hết f${e}`, Math.max(b, e)));
      if (p !== null) marks.push(mark("hit", p, `${name}: đỉnh f${p}`));
      laneRows.append(lane(name, { layer: name }, ...marks));
    });
    const beats = (Array.isArray(s.beats) ? s.beats : []).filter(isObj);
    laneRows.append(lane("Nhịp", { meta: "beats" }, ...beats.filter((b) => typeof b.from === "number" && typeof b.to === "number").map((b) => mark("beat", b.from as number, `${String(b.name)} f${b.from}–f${b.to}`, b.to as number, String(b.name)))));
    const markers = (Array.isArray(s.markers) ? s.markers : []).filter(isObj);
    laneRows.append(lane("Mốc", { meta: "markers" }, ...markers.filter((m) => typeof m.frame === "number").map((m) => mark("note", m.frame as number, `${String(m.kind)} f${m.frame}`))));
    laneRows.append(lane("Khung nhấn", { meta: "accents" }, ...nums(s.accents).map((f) => mark("cut", f, `khung nhấn f${f}`))));
    const heroF = typeof s.hero === "number" ? s.hero : null;
    hero.hidden = heroF === null;
    if (heroF !== null) hero.style.setProperty("--at", String(at(heroF)));
    lanesHead.textContent = `${layers.length} lớp · ${int(total)} khung ở ${fps} fps${heroF !== null ? ` · khung chính f${heroF}` : ""}`;
  }

  function drawBudget(s: Spec) {
    const b = isObj(s.budget) ? s.budget : {};
    const limit = typeof b.drawCalls === "number" ? b.drawCalls : null;
    const src = host.source();
    const mine = cost && src && cost.src === src.id ? cost : null;
    const delta = mine ? mine.on - mine.off : null;
    const parts = [
      limit !== null ? `spec.budget.drawCalls ${int(limit)} lệnh vẽ` : "spec chưa có budget.drawCalls",
      delta !== null ? `đo được ${int(delta)} (lớp bật ${int(mine!.on)} − tắt ${int(mine!.off)}, khung ${mine!.frame}, ${src!.name})` : "chưa đo trên nguồn đang mở",
      typeof b.instances === "number" ? `instances ${int(b.instances)}` : "",
      typeof b.peakCoverage === "number" ? `phủ ở khung chính ≤ ${b.peakCoverage}` : "",
    ].filter(Boolean);
    budgetLine.textContent = parts.join(" · ");
    budgetLine.dataset.state = limit === null || delta === null ? "none" : delta <= limit ? "ok" : "over";
    if (limit !== null && delta !== null && delta > limit) budgetLine.append(" ", badge(`vượt ${delta - limit}`, "destructive"));
  }

  // ---- Actions ---------------------------------------------------------------------------------------------------
  /** The frame to work at: the spec's hero frame when it fits the source, else the middle of the source. */
  const heroOf = (s: EffectSource) => {
    const sp = current ? assemble().spec : {};
    const f = typeof sp.hero === "number" ? sp.hero : Math.floor(s.frames / 2);
    return Math.max(0, Math.min(s.frames - 1, Math.round(f)));
  };
  const layerState = (s: EffectSource) => new Map(s.layers().map((l) => [l.id, l.on]));
  async function setLayers(s: EffectSource, on: boolean | Map<string, boolean>) {
    for (const l of s.layers()) await commands.run("vfx.layer", { id: l.id, on: typeof on === "boolean" ? on : (on.get(l.id) ?? true) });
  }
  /** Draw calls with the layers on, against off, at the hero frame. */
  async function measureCost() {
    const s = host.source();
    if (!s || s.scrub === "live" || !s.layers().length) {
      host.toast(s ? "Nguồn này chạy bằng trận đấu hoặc không có lớp: không đo được lệnh vẽ." : "Chưa mở nguồn nào.", { error: true });
      return null;
    }
    const was = layerState(s),
      f = heroOf(s);
    host.hold();
    await host.player.seek(f);
    await setLayers(s, false);
    await frames(4);
    const off = host.draws();
    await setLayers(s, true);
    await frames(4);
    const on = host.draws();
    await setLayers(s, was);
    cost = { src: s.id, frame: f, off, on, programs: host.player.programs() };
    if (current) drawBudget(assemble().spec);
    else budgetLine.textContent = `đo được ${on - off} lệnh vẽ`;
    return on - off;
  }

  async function save(name: "brief.md" | "spec.json" | "perf.md", text: string) {
    if (!current) return false;
    const r = await ask<{ kept: string | null; same?: boolean; error?: string }>(`/file?path=${encodeURIComponent(current.id + "/" + name)}`, { method: "PUT", headers: { "Content-Type": name === "spec.json" ? "application/json" : "text/markdown" }, body: text });
    if (r.status !== 200) {
      say(`Không ghi được ${name}: ${r.data.error ?? r.status}`, true);
      return false;
    }
    say(r.data.same ? `${name} không đổi.` : `Đã ghi ${name}${r.data.kept ? `; bản trước giữ thành ${r.data.kept}` : ""}.`);
    await open(current.id);
    return true;
  }

  async function create() {
    const s = host.source();
    if (!s || (s.origin !== "game" && s.origin !== "spec")) return false;
    const from = {
      id: s.id,
      name: s.name,
      origin: s.origin,
      clip: s.id.startsWith("game:") ? s.id.split(":").pop() : s.id,
      fps: s.fps,
      frames: s.frames,
      markers: s.markers,
      anchor: s.stage === "scene" ? (s.root ? "the subject's position on the stage (the Studio puts a scene source there)" : "the fighter, placed by the game") : "the room's own stage",
      cost: cost?.src === s.id ? { drawCalls: cost.on - cost.off, programs: cost.programs } : undefined,
    };
    const r = await ask<{ id?: string; error?: string }>("/effect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ character: character.value.trim(), effect: effectName.value.trim(), from }) });
    if (r.status === 409) say(`Đã có hồ sơ ${r.data.id}: không ghi đè.`, true);
    else if (r.status !== 201) say(`Không tạo được hồ sơ: ${r.data.error ?? r.status}`, true);
    else {
      say(`Đã tạo ${r.data.id}/brief.md.`);
      current = { id: r.data.id! } as Dossier;
      await refresh();
    }
    return r.status;
  }

  /** PNG of the canvas on screen now, at its own size. */
  async function png() {
    await frames(2);
    const c = host.canvas(),
      copy = document.createElement("canvas");
    copy.width = c.width;
    copy.height = c.height;
    copy.getContext("2d")!.drawImage(c, 0, 0);
    return new Promise<Blob>((done, fail) => copy.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));
  }
  async function put(name: string, blob: Blob) {
    const r = await fetch(`${API}/file?path=${encodeURIComponent(current!.id + "/" + name)}`, { method: "POST", headers: { "Content-Type": "image/png", "X-Studio": "1" }, body: blob });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
  }
  /** Stills at the accents and the hero frame, layers off and on, then four views round the hero frame. */
  async function takeStills() {
    const s = host.source();
    if (!current || !s || s.scrub === "live") {
      host.toast(!current ? "Chọn một hồ sơ trước." : "Mở một nguồn tua được (không phải chiêu chạy bằng trận đấu) trước khi chụp.", { error: true });
      return [];
    }
    const sp = assemble().spec;
    const want = [...nums(sp.accents), heroOf(s)].map((f) => Math.max(0, Math.min(s.frames - 1, Math.round(f))));
    const list = [...new Set(want)].sort((a, b) => a - b);
    const was = layerState(s),
      cam = host.camera.state(),
      written: string[] = [];
    host.hold();
    try {
      for (const f of list) {
        say(`Chụp khung ${f}…`);
        await host.player.seek(f);
        await setLayers(s, false);
        await put(`pose-${f}.png`, await png());
        await setLayers(s, true);
        await put(`take-${f}.png`, await png());
        written.push(`pose-${f}.png`, `take-${f}.png`);
      }
      await host.player.seek(heroOf(s));
      await setLayers(s, was);
      for (let n = 0; n < 4; n++) {
        host.camera.restore({ ...cam, yaw: cam.yaw + (n * Math.PI) / 2 });
        await frames(3);
        await put(`orbit-${n}.png`, await png());
        written.push(`orbit-${n}.png`);
      }
    } finally {
      host.camera.restore(cam);
      await setLayers(s, was);
    }
    say(`Đã ghi ${written.length} ảnh tĩnh vào ${current.id}/.`);
    await open(current.id);
    return written;
  }

  const once = async <T>(run: () => Promise<T>) => {
    if (busy) return undefined;
    busy = true;
    try {
      return await run();
    } catch (e) {
      say(String((e as Error).message ?? e), true);
      return undefined;
    } finally {
      busy = false;
    }
  };
  const group = "Hồ sơ VFX";
  commands.add(
    { id: "dossier.refresh", title: "Đọc lại các hồ sơ dưới work/vfx-ref/", group, run: () => once(refresh) },
    { id: "dossier.part", title: "Xem một phần của hồ sơ", group, enabled: () => !!current, why: () => "chưa mở hồ sơ nào", run: (id) => parts.select(String(id ?? "brief")) },
    { id: "dossier.open", title: "Mở một hồ sơ", group, run: (id) => once(() => (say(""), open(String(id ?? "")))) },
    { id: "dossier.create", title: "Tạo hồ sơ từ hiệu ứng đang mở", group, enabled: () => online, run: () => once(create) },
    { id: "dossier.saveBrief", title: "Lưu brief.md", group, enabled: () => !!current, run: () => once(() => save("brief.md", briefArea.value)) },
    {
      id: "dossier.saveSpec",
      title: "Lưu spec.json",
      group,
      enabled: () => !!current,
      run: () =>
        once(async () => {
          const { spec: s, bad } = assemble();
          if (bad.size) return say("Còn ô JSON không đọc được: chưa ghi.", true), false;
          return save("spec.json", JSON.stringify(s, null, 2) + "\n");
        }),
    },
    {
      id: "dossier.layerAdd",
      title: "Thêm một lớp vào spec",
      group,
      enabled: () => !!current,
      run: () => {
        const s = assemble().spec;
        const layers = Array.isArray(s.layers) ? s.layers : [];
        const last = isObj(layers[layers.length - 1]) ? (layers[layers.length - 1] as Spec) : {};
        buildSpec({ ...s, layers: [...layers, { ...last, name: `${typeof last.name === "string" ? last.name : "layer"}-${layers.length + 1}` }] }, null);
      },
    },
    {
      id: "dossier.layerDel",
      title: "Bỏ một lớp khỏi spec",
      group,
      enabled: () => !!current,
      run: (i) => {
        const s = assemble().spec;
        buildSpec({ ...s, layers: (Array.isArray(s.layers) ? s.layers : []).filter((_, k) => k !== Number(i)) }, null);
      },
    },
    { id: "dossier.seek", title: "Tới khung này trên nguồn đang mở", group, run: (f) => { const s = host.source(); if (s && s.scrub !== "live") { host.hold(); return host.player.seek(Number(f)); } } },
    { id: "dossier.measure", title: "Đo lệnh vẽ của hiệu ứng ở khung chính", group, run: () => once(measureCost) },
    { id: "dossier.stills", title: "Chụp ảnh tĩnh ở khung nhấn, khung chính và bốn góc quanh nó", group, enabled: () => !!current, run: () => once(takeStills) },
    {
      id: "dossier.gray",
      title: "Xem khung hình đen trắng",
      group,
      run: () => {
        gray = !gray;
        document.documentElement.toggleAttribute("data-vx-gray", gray);
        grayB.setAttribute("aria-pressed", String(gray));
      },
    },
  );
  root.addEventListener("pointerenter", drawSource);
  effect(() => {
    if (host.shown()) drawSource();
  });
  void refresh();

  return {
    root,
    /** The source on stage changed: the "make a dossier" row follows it. */
    source: drawSource,
    /** For the tests: the spec-check sentences on screen, by field. */
    checks: () => [...root.querySelectorAll<HTMLElement>(".vx-dz-check")].flatMap((u) => [...u.children].map((li) => ({ field: u.dataset.field!, text: li.textContent! }))),
    get current() {
      return current?.id ?? null;
    },
    get cost() {
      return cost;
    },
  };
}
