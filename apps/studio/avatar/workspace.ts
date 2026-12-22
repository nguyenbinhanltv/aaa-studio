// Xưởng nhân vật (round A3, docs/planning/charakuru.md sections 3.3 and 4): the workspace `charakuru` on the Studio's
// own layout. Its regions:
//   browser    the project's characters (thumbnail, step, request state); Tạo mới, Nhân bản, Đổi tên, Xóa, Nhập .charakit
//   viewport   the strip of the seven steps and Đã xong at its top (a step already passed opens to review, the steps
//              ahead are closed, all of them while the agent works), the step's frame at its foot, and the step's content
//              on the shared stage (apps/studio/avatar/stage.ts, the Studio's one renderer); with no character, the two
//              ways to begin (./start.ts)
//   inspector  Bước: the step on view, what to do there and its tools; at its foot, always on screen, the step's one
//              main button (Nhờ agent, or the user's own step forward) with the reason it is off, the agent's progress
//              while it works, and Làm lại từ bước này on a step already passed; Thông tin VRM: the VRM's information; Ghi chú is the Studio's
//   dock       Tiến trình: the request in progress, the steps the agent reports, a log; Hiệu năng is the Studio's
// Every action is an `avatar.*` command (palette row, key, data-cmd); edits on screen (Đặc điểm cần giữ, Thông tin VRM)
// go into the Studio's history (Ctrl+Z); the list and the request are asked for again every 2 s only while the
// workspace shows, one read at a time (poll() of ui/store.ts, U4.9): leaving aborts the read in flight, a read past
// 10 s is given up, failures wait longer (up to 16 s); a running request is a task of ui/tasks.ts (its Dừng stops the
// agent's work). The request itself (the dialog, copy, the notices, stop, the time limit, the free request) is
// ./requests.ts (round A7).
// The steps' own tools (source picture, marks, meshes, gizmo, rig, faces, motions) are rounds A4-A6: they plug into
// `frame` (the viewport's foot), the Bước pane (`stepTools`) and the stage's `show(place)`. Steps 1-3 (A4) are
// ./steps/steps13.ts; they also gate the agent buttons of their step (askGate) and make the requests' input (askInput).
import { when } from "../lang";
import "./avatar.css";
import { h, keyed } from "../ui/dom";
import { keyText } from "../ui/keymap";
import { badge, progress } from "../ui/bits";
import { button, TOOL } from "../ui/button";
import { commands, type Command } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { field, input, textarea } from "../ui/field";
import { history } from "../ui/history";
import { icon, type IconName } from "../ui/icons";
import { offer } from "../ui/palette";
import { computed, effect, poll, signal, text, type Read } from "../ui/store";
import { startTask, type Task } from "../ui/tasks";
import { AvatarError, errorWords, isAbort, type AvatarApi, type Character, type Info, type Request } from "./api";
import { ENDED_WORDS, kindOf, PLACES, placeIndex, placeName, RUNNING, STAGE_WORDS, STALE_WORDS, stepOf, STEPS, workList, type KindId, type Place, type StepId } from "./steps";
import { requestFlow } from "./requests";
import { road, startCards } from "./start";
import type { avatarStage } from "./stage";
import { PROPORTION_NOTE, proportionStep } from "./steps/proportion";
import { steps13, type AskGate } from "./steps/steps13";
import { lateSteps } from "./steps/late";

const GROUP = "Xưởng nhân vật";
const POLL_MS = 2000;
/** The longest wait between reads after failures, and the time limit of one read. */
const POLL_MAX = 16000;
const POLL_LIMIT = 10000;
const LOG_KEEP = 40;
const NO_AUTHOR = "Xuất VRM cần Tác giả ở Thông tin VRM.";

const INFO_CHOICES = {
  avatar: [
    ["onlyAuthor", "Chỉ tác giả"],
    ["onlySeparatelyLicensedPerson", "Người được cấp phép riêng"],
    ["everyone", "Mọi người"],
  ],
  commercial: [
    ["personalNonProfit", "Cá nhân, phi lợi nhuận"],
    ["personalProfit", "Cá nhân, có lợi nhuận"],
    ["corporation", "Tổ chức"],
  ],
  modify: [
    ["prohibited", "Không cho sửa"],
    ["allowModification", "Cho sửa"],
    ["allowModificationRedistribution", "Cho sửa và phát hành lại"],
  ],
  credit: [
    ["required", "Cần ghi tên"],
    ["unnecessary", "Không cần ghi tên"],
  ],
} as const;
const INFO_TEXT = [
  ["name", "Tên"],
  ["author", "Tác giả"],
  ["version", "Phiên bản"],
  ["contact", "Liên hệ"],
] as const;
const INFO_SELECT = [
  ["avatar", "Ai được dùng avatar"],
  ["commercial", "Dùng thương mại"],
  ["modify", "Sửa đổi"],
  ["credit", "Ghi tên tác giả"],
] as const;

/** Where a character stands on the strip. */
const placeOf = (c: Character): Place => (c.finished ? "finished" : c.step);
/** The request state in a few words, for a row and the dock. */
const jobWords = (c: Character) => (c.job ? (c.job.stale ? STALE_WORDS : STAGE_WORDS[c.job.stage]) : "");
/** Write the text only when it changed, so an idle workspace writes nothing to the page. */
const put = (el: HTMLElement, s: string) => {
  if (el.textContent !== s) el.textContent = s;
};

export function avatarWorkshop(o: {
  api: AvatarApi;
  /** The browser's section (part `charakuru`), the inspector's and the dock's panes. */
  browser: HTMLElement;
  panes: { step: HTMLElement; info: HTMLElement; progress: HTMLElement };
  viewport: HTMLElement;
  /** The workspace is on screen. */
  shown: Read<boolean>;
  stage: ReturnType<typeof avatarStage>;
  toast(text: string): void;
  /** The top bar's name and line under it. */
  title(name: string, sub: string): void;
  /** Round A7: the next drawn frame of the stage (the free request's picture). */
  picture?(): Promise<HTMLCanvasElement>;
}) {
  const api = o.api;
  const list = signal<Character[]>([]);
  const chosenId = signal<string | null>(null);
  /** The step on view: the character's own, or one already passed opened to review. */
  const viewing = signal<Place | null>(null);
  const request = signal<Request | null>(null);
  const loaded = signal(false);
  const failure = signal<string | null>(null);
  const log = signal<{ at: string; text: string }[]>([]);
  const info = signal<Info | null>(null);
  const features = signal("");

  const chosen = computed(() => list().find((c) => c.id === chosenId()) ?? null);
  const place = computed(() => (chosen() ? placeOf(chosen()!) : null));
  /** The step on view, or the character's own. */
  const view = computed(() => viewing() ?? place());
  const running = computed(() => !!request() && RUNNING.includes(request()!.stage));
  /** The chosen character is locked: the agent works on it. */
  const locked = computed(() => running() && request()!.characterId === chosenId());
  const reviewing = computed(() => !!view() && !!place() && view() !== place());
  /** Thông tin VRM names an author: Xuất VRM needs one (U0.5). */
  const hasAuthor = computed(() => !!info()?.author?.trim());

  const note = (line: string) => log.set([{ at: when(new Date(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }), text: line }, ...log.peek()].slice(0, LOG_KEEP));
  const nameOf = (id: string) => list.peek().find((c) => c.id === id)?.name ?? id;
  async function attempt<T>(what: string, fn: () => Promise<T>): Promise<T | undefined> {
    try {
      return await fn();
    } catch (e) {
      const words = errorWords(e);
      o.toast(`${what}: ${words}`);
      note(`${what}: ${words}`);
      return undefined;
    }
  }

  // ---- data -----------------------------------------------------------------------------------------------------
  let lastStage = "";
  /** One read of the list and the request; false when it failed (the poll then waits longer). Single-flight: the poll
   *  never starts one while another runs, so answers apply in the order they were asked. */
  async function read(signal: AbortSignal): Promise<boolean> {
    try {
      const [items, now] = await Promise.all([api.listCharacters({ signal }), api.currentRequest({ signal })]);
      if (signal.aborted) return true;
      failure.set(null);
      // A project has one live request. The two reads can straddle a heartbeat or a timeout.
      // Use the same snapshot for the browser rows, the lock and the request controls.
      list.set(items.map((c) => ({ ...c, job: now?.characterId === c.id ? now : null })));
      // The log follows the request's stage and step.
      const key = now ? `${now.id}|${now.stage}|${now.index}|${now.stale ? 1 : 0}` : "";
      if (key !== lastStage) {
        const before = request.peek();
        if (now && (!before || before.id !== now.id)) note(`Đã chép lời nhờ: ${kindOf(now.kind).title} (${nameOf(now.characterId)})`);
        if (now && now.stage !== before?.stage && now.stage !== "copied") note(now.stage === "failed" ? `Lỗi: ${now.error?.message ?? ""}` : STAGE_WORDS[now.stage]);
        if (now?.stale && !before?.stale) note(`${STALE_WORDS}: ${kindOf(now.kind).title} (${nameOf(now.characterId)})`);
        if (now && now.index >= 0 && now.index !== before?.index && now.steps[now.index]) note(`Bước ${now.index + 1}/${now.steps.length}: ${workList(now)[now.index]}${now.line ? " · " + now.line : ""}`);
        if (!now && before) {
          const c = items.find((x) => x.id === before.characterId);
          note(c && before.to && c.step === before.to && RUNNING.includes(before.stage) ? `${ENDED_WORDS.done}: sang ${placeName(placeOf(c))}` : ENDED_WORDS.cancelled);
        }
        lastStage = key;
      }
      request.set(now);
      if (!items.some((c) => c.id === chosenId.peek())) choose(items[0]?.id ?? null);
      loaded.set(true);
      return true;
    } catch (e) {
      // Leaving the workspace aborts the read: nothing went wrong.
      if (isAbort(e)) return true;
      failure.set(errorWords(e));
      return false;
    }
  }
  const polling = poll(o.shown, read, { ms: POLL_MS, max: POLL_MAX, timeout: POLL_LIMIT, reason: () => new AvatarError("timeout") });
  /** Read again now (after a change): resolves after a read that began after the call. */
  const refresh = () => polling.now();
  /** The chosen character's detail and early data; choosing another aborts the reads of the last one. */
  let detail: AbortController | null = null;
  async function loadDetail(id: string) {
    detail?.abort();
    const c = (detail = new AbortController());
    const { signal } = c;
    const [d, e] = await Promise.all([api.getCharacter(id, { signal }).catch(() => null), api.getEarly(id, { signal }).catch(() => null)]);
    if (signal.aborted || chosenId.peek() !== id) return;
    if (detail === c) detail = null;
    info.set(d?.info ?? null);
    features.set(e?.features ?? "");
  }
  function choose(id: string | null) {
    if (chosenId.peek() === id) return;
    chosenId.set(id);
    // U4.4: the history's scope here is the chosen character: the top bar's undo reads it again.
    history.moved();
    viewing.set(null);
    info.set(null);
    features.set("");
    if (id) void loadDetail(id);
    else detail?.abort();
  }

  // ---- the stage and the top bar ----------------------------------------------------------------------------------
  effect(() => {
    o.stage.show(o.shown() ? view() : null);
  });
  effect(() => {
    if (!o.shown()) return;
    const c = chosen();
    o.title(c?.name ?? "Chưa chọn nhân vật", c ? placeName(view()!) + (reviewing() ? " (xem lại)" : "") : GROUP);
  });

  // ---- the agent's work as a task (ui/tasks.ts) -------------------------------------------------------------------
  let task: Task | null = null;
  let taskFor = "";
  effect(() => {
    const r = request();
    const on = !!r && RUNNING.includes(r.stage);
    if (on && taskFor !== r!.id) {
      task?.end();
      taskFor = r!.id;
      // U1.4: a background task: it shows its bar and Dừng but locks no job of the stage (Đo tất cả, Quét tất cả, So sánh).
      const t = startTask(`Agent: ${kindOf(r!.kind).title}`, Math.max(1, r!.steps.length), "background");
      // The task's Dừng is the Studio's: it stops at once (avatar.stop asks first).
      t.signal.addEventListener("abort", () => void flow.stop(true, r!.id));
      task = t;
    }
    if (on && task) task.step(Math.max(0, r!.index + 1) - task.done.peek());
    if (!on && task) {
      task.end();
      task = null;
      taskFor = "";
    }
  });

  // ---- actions ----------------------------------------------------------------------------------------------------
  const writable = () => !!chosen() && !locked();
  const inWs = () => o.shown.peek();
  const why = () => (!o.shown.peek() ? "chỉ dùng trong Xưởng nhân vật" : !chosen() ? "chưa chọn nhân vật" : locked() ? "agent đang làm nhân vật này" : undefined);

  async function create() {
    // The Studio names it (the project's store would name it in its own language, English).
    const used = new Set(list.peek().map((c) => c.name));
    let n = 1;
    while (used.has(`Nhân vật mới ${n}`)) n++;
    const c = await attempt("Không tạo được nhân vật", () => api.createCharacter(`Nhân vật mới ${n}`));
    if (!c) return;
    note(`Đã tạo ${c.name}`);
    await refresh();
    choose(c.id);
    return c.id;
  }
  async function duplicate() {
    const c = chosen();
    if (!c) return;
    const copy = await attempt("Không nhân bản được", () => api.duplicateCharacter(c.id));
    if (!copy) return;
    note(`Đã nhân bản ${c.name} thành ${copy.name}`);
    await refresh();
    choose(copy.id);
    return copy.id;
  }
  async function rename(name?: string) {
    const c = chosen();
    if (!c) return;
    if (typeof name !== "string") name = await ask("Đổi tên nhân vật", "Tên mới", c.name);
    if (name === undefined || name.trim() === c.name) return;
    const done = await attempt("Không đổi được tên", () => api.renameCharacter(c.id, name!));
    if (!done) return;
    note(`Đã đổi tên ${c.name} thành ${done.name}`);
    await refresh();
    void loadDetail(c.id);
    return done.name;
  }
  async function remove(sure = false) {
    const c = chosen();
    if (!c) return;
    if (!sure && !(await confirmDialog(`Xóa ${c.name}?`, "Nhân vật được chuyển vào thùng rác của dự án.", "Xóa"))) return;
    const done = await attempt("Không xóa được", () => api.deleteCharacter(c.id));
    if (!done) return;
    note(`Đã xóa ${c.name}`);
    await refresh();
    return true;
  }
  const picker = h("input", { type: "file", accept: ".charakit", hidden: true, tabIndex: -1, "aria-hidden": "true" });
  picker.addEventListener("change", () => {
    const f = picker.files?.[0];
    picker.value = "";
    if (f) void importKit(f);
  });
  async function importKit(file?: Blob) {
    if (!file) {
      picker.click();
      return;
    }
    const c = await attempt("Không nhập được", () => api.importKit(file));
    if (!c) return;
    note(`Đã nhập ${c.name}`);
    await refresh();
    choose(c.id);
    return c.id;
  }
  /** View a step: the character's own or one already passed; none while the agent works. */
  function goStep(p: unknown) {
    const now = place.peek();
    if (!now || locked.peek() || typeof p !== "string" || !PLACES.includes(p as Place)) return false;
    if (placeIndex(p as Place) > placeIndex(now)) return false;
    viewing.set(p === now ? null : (p as Place));
    return true;
  }
  const stepBy = (by: 1 | -1) => {
    const v = view.peek(),
      now = place.peek();
    if (!v || !now) return false;
    const to = PLACES[placeIndex(v) + by];
    return !!to && goStep(to);
  };

  // A request: its draft first (the text with its id, nothing kept), then the user copies it and it becomes the
  // request (stage copied); the agent's begin locks the character. The dialog is ./requests.ts (round A7).
  async function askAgent(args?: unknown) {
    const c = chosen();
    if (!c || running.peek()) return;
    const a = (typeof args === "string" ? { kind: args } : (args ?? {})) as { kind?: KindId; input?: Record<string, unknown> };
    const p = placeOf(c);
    const kind = a.kind ?? stepOf(p).kinds.find((k) => !askGate[k]?.().hidden);
    if (!kind || kindOf(kind).from !== p || view.peek() !== p) return;
    await early.ready();
    const gate = askGate[kind]?.();
    if (gate?.why) return void o.toast(`Chưa nhờ được: ${gate.why}.`);
    return flow.ask(c.id, kind, a.input ?? (await inputFor(kind)));
  }
  /** What a kind takes from the screen: the regenerated part, the note for the faces, the free request's words. */
  const askInput: Partial<Record<KindId, () => Record<string, unknown> | Promise<Record<string, unknown>>>> = {};
  const inputFor = async (kind: KindId) => (await askInput[kind]?.()) ?? {};
  /** Whether a kind can be asked now (a step's own rule, e.g. the images need the source picture). */
  const askGate: Partial<Record<KindId, () => AskGate>> = {};
  /** The steps with tools of their own: their frame has no placeholder line. */
  const withTools = new Set<Place>();

  // Round A7: the request's dialog, notices, stop, take back, close past the time limit and the free request.
  const flow = requestFlow({ api, shown: o.shown, request, chosen, place, nameOf, toast: o.toast, note, refresh, ask: (t, d, yes) => confirmDialog(t, d, yes), picture: o.picture });
  askInput.free = () => flow.freeInput();
  askGate.free = () => ({ why: flow.freeWhy() });

  async function remake(args?: unknown) {
    const c = chosen(),
      from = view.peek();
    const a = (args ?? {}) as { from?: StepId; copy?: boolean };
    const to = (a.from ?? from) as Place | null;
    if (!c || !to || to === "finished" || placeIndex(to) >= placeIndex(placeOf(c))) return;
    let copy = a.copy;
    if (copy === undefined) {
      copy = await choice(`Làm lại từ ${placeName(to)}?`, "Các việc sau bước này được hoàn tác, mới nhất trước. Bản trước được giữ để khôi phục.", [
        ["Làm lại", false],
        ["Làm lại trên bản sao", true],
      ]);
      if (copy === undefined) return;
    }
    const done = await attempt("Không làm lại được", () => api.remake(c.id, to as StepId, copy!));
    if (!done) return;
    note(`Làm lại từ ${placeName(to)}${copy ? " trên bản sao " + done.name : ""}`);
    await refresh();
    choose(done.id);
    viewing.set(null);
    return done.id;
  }
  async function review() {
    const c = chosen();
    if (!c) return;
    if (await attempt("Chưa sang được Chạy thử", () => api.advanceToReview(c.id))) {
      note(`${c.name}: sang ${placeName("review")}`);
      await refresh();
      return true;
    }
  }
  /** Hoàn tất (Shift+F): asked first, unless `sure` (U0.5): it moves the character to Đã xong and keeps a new version. */
  async function finish(sure = false) {
    const c = chosen();
    if (!c) return;
    if (!sure && !(await confirmDialog(`Hoàn tất ${c.name}?`, "Nhân vật sang Đã xong và dự án giữ thêm một bản của nó. Xuất VRM cần Tác giả ở Thông tin VRM; muốn sửa tiếp thì làm lại từ một bước đã qua.", "Hoàn tất"))) return;
    if (await attempt("Chưa hoàn tất được", () => api.finishCharacter(c.id))) {
      note(`${c.name}: đã xong`);
      await refresh();
      return true;
    }
  }
  function exportFile(kind: "vrm" | "charakit") {
    const c = chosen();
    if (!c) return;
    // U0.5: a VRM names its author; the server would write an empty one (avatar.exportVrm is off until then).
    if (kind === "vrm" && !hasAuthor.peek()) return void o.toast(NO_AUTHOR);
    if (api.kind === "mock") return void o.toast("Bản giả lập không xuất tệp: cần server của dự án.");
    const a = h("a", { href: kind === "vrm" ? api.exportVrmUrl(c.id) : api.exportKitUrl(c.id), download: "" });
    a.click();
  }

  // ---- on-screen edits, undone with Ctrl+Z -----------------------------------------------------------------------
  async function saveFeatures(next: string, record = true) {
    const c = chosen();
    if (!c || locked.peek()) return;
    const before = features.peek();
    if (next === before) return;
    features.set(next);
    const id = c.id;
    // U4.4: the step belongs where the edit began, not where the page is when the save answers.
    const scope = history.here();
    const ok = await attempt("Không lưu được đặc điểm", () => api.patchEarly(id, { features: next }));
    if (!ok) return void features.set(before);
    if (record)
      history.push({
        label: "Đặc điểm cần giữ",
        scope,
        undo: () => chosenId.peek() === id && void saveFeatures(before, false),
        redo: () => chosenId.peek() === id && void saveFeatures(next, false),
      });
  }
  async function saveInfo(key: keyof Info, value: string, record = true) {
    const c = chosen(),
      now = info.peek();
    if (!c || !now || locked.peek() || now[key] === value) return;
    const before = now[key];
    const id = c.id;
    const scope = history.here();
    info.set({ ...now, [key]: value } as Info);
    const done = await attempt("Không lưu được thông tin VRM", () => api.patchInfo(id, { [key]: value }));
    if (!done) return void info.set(now);
    info.set(done.info);
    if (key === "name") void refresh();
    if (record)
      history.push({
        label: "Thông tin VRM: " + INFO_TEXT.concat(INFO_SELECT as never).find(([k]) => k === key)![1],
        scope,
        undo: () => chosenId.peek() === id && void saveInfo(key, before, false),
        redo: () => chosenId.peek() === id && void saveInfo(key, value, false),
      });
  }

  // ---- dialogs ----------------------------------------------------------------------------------------------------
  function ask(title: string, label: string, value: string) {
    return new Promise<string | undefined>((done) => {
      let out: string | undefined;
      const box = input({ value, maxLength: 200, spellcheck: "false" });
      const f = field({ label, control: box });
      const ok = () => {
        out = box.value;
        d.close();
      };
      box.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
      const d = dialog({ title, body: f.root, footer: [button({ variant: "outline", onClick: () => d.close() }, "Hủy"), button({ onClick: ok }, "Lưu")], onClose: () => done(out) });
      d.open();
      box.select();
    });
  }
  function confirmDialog(title: string, description: string, yes: string) {
    return choice(title, description, [[yes, true]]).then((v) => v === true);
  }
  function choice<T>(title: string, description: string, options: [string, T][]) {
    return new Promise<T | undefined>((done) => {
      let out: T | undefined;
      const d = dialog({
        title,
        description,
        kind: "alert",
        footer: [
          button({ variant: "outline", onClick: () => d.close(), attrs: { data: { cancel: "" } } }, "Hủy"),
          ...options.map(([words, v], i) =>
            button({ variant: i === options.length - 1 && options.length === 1 && v === true && /Xóa/.test(words) ? "destructive" : "default", onClick: () => ((out = v), d.close()) }, words),
          ),
        ],
        onClose: () => done(out),
      });
      d.open();
    });
  }

  // ---- commands ---------------------------------------------------------------------------------------------------
  const live = (extra: () => boolean = () => true) => () => inWs() && extra();
  const list_: Command[] = [
    { id: "avatar.pick", title: "Chọn nhân vật", group: GROUP, enabled: live(), why, run: (id) => (typeof id === "string" && list.peek().some((c) => c.id === id) ? (choose(id), true) : false) },
    { id: "avatar.create", title: "Tạo nhân vật mới", group: GROUP, keys: ["Shift+N"], enabled: live(), why, run: () => create() },
    { id: "avatar.duplicate", title: "Nhân bản nhân vật", group: GROUP, keys: ["Shift+D"], enabled: live(() => !!chosen()), why, run: () => duplicate() },
    { id: "avatar.rename", title: "Đổi tên nhân vật", group: GROUP, keys: ["F2"], enabled: live(writable), why, run: (name) => rename(typeof name === "string" ? name : undefined) },
    { id: "avatar.delete", title: "Xóa nhân vật", group: GROUP, keys: ["Shift+Delete"], enabled: live(writable), why, run: (sure) => remove(sure === true) },
    { id: "avatar.import", title: "Nhập tệp .charakit", group: GROUP, keys: ["Shift+I"], enabled: live(), why, run: (file) => importKit(file instanceof Blob ? file : undefined) },
    { id: "avatar.step", title: "Xem bước", group: GROUP, enabled: live(() => !!chosen() && !locked()), why, run: (p) => goStep(p) },
    { id: "avatar.stepPrev", title: "Xem bước trước", group: GROUP, keys: ["Shift+ArrowLeft"], enabled: live(() => !!chosen() && !locked()), why, run: () => stepBy(-1) },
    { id: "avatar.stepNext", title: "Xem bước sau (tới bước hiện tại)", group: GROUP, keys: ["Shift+ArrowRight"], enabled: live(() => !!chosen() && !locked()), why, run: () => stepBy(1) },
    {
      id: "avatar.ask",
      title: "Nhờ agent làm bước này",
      group: GROUP,
      keys: ["Shift+A"],
      enabled: live(() => !!chosen() && !running() && !reviewing() && stepOf(place()!).kinds.length > 0),
      why: () => why() ?? (running() ? "agent đang làm một việc khác" : reviewing() ? "đang xem lại bước đã qua" : chosen() && !stepOf(place()!).kinds.length ? "bước này không nhờ agent" : undefined),
      run: (args) => askAgent(args),
    },
    {
      id: "avatar.remake",
      title: "Làm lại từ bước đang xem",
      group: GROUP,
      keys: ["Shift+R"],
      enabled: live(() => writable() && reviewing() && view() !== "finished"),
      why: () => why() ?? "mở một bước đã qua để làm lại từ đó",
      run: (args) => remake(args),
    },
    {
      id: "avatar.review",
      title: "Sang bước Chạy thử",
      group: GROUP,
      keys: ["Shift+C"],
      enabled: live(() => writable() && place() === "expressions" && !reviewing()),
      why: () => why() ?? "chỉ từ bước Biểu cảm",
      run: () => review(),
    },
    { id: "avatar.finish", title: "Hoàn tất nhân vật", group: GROUP, keys: ["Shift+F"], enabled: live(() => writable() && place() === "review" && !reviewing()), why: () => why() ?? "chỉ ở bước Chạy thử", run: (sure) => finish(sure === true) },
    {
      id: "avatar.exportVrm",
      title: "Xuất VRM",
      group: GROUP,
      keys: ["Shift+E"],
      enabled: live(() => place() === "finished" && hasAuthor()),
      why: () => why() ?? (place() !== "finished" ? "chỉ khi nhân vật đã xong" : !info() ? "đang tải Thông tin VRM" : "cần Tác giả ở Thông tin VRM"),
      run: () => exportFile("vrm"),
    },
    { id: "avatar.exportKit", title: "Xuất tệp .charakit", group: GROUP, keys: ["Shift+K"], enabled: live(() => !!chosen()), why, run: () => exportFile("charakit") },
  ];
  commands.add(...list_);
  offer("avatar.pick", () => list.peek().map((c) => ({ label: `${c.name} · ${placeName(placeOf(c))}`, args: c.id })));
  offer("avatar.step", () => {
    const now = place.peek();
    return now ? PLACES.filter((p) => placeIndex(p) <= placeIndex(now)).map((p) => ({ label: placeName(p), args: p })) : [];
  });
  offer("avatar.ask", () => {
    const now = place.peek();
    return now ? stepOf(now).kinds.map((k) => ({ label: kindOf(k).title, args: k })) : [];
  });

  // ---- browser ----------------------------------------------------------------------------------------------------
  const count = h("span", { class: "av-count", "aria-live": "polite" });
  text(count, () => (loaded() ? `${list().length} nhân vật` : "Đang tải…"));
  const tools = h(
    "div",
    { data: { hook: "avatar-tools" }, class: "av-tools", role: "toolbar", "aria-label": "Thêm nhân vật" },
    button({ variant: "secondary", size: "sm", cmd: "avatar.create", attrs: { title: "Tạo nhân vật mới (Shift+N)" } }, icon("plus"), "Tạo mới"),
    button({ variant: "outline", size: "sm", cmd: "avatar.import", attrs: { title: "Nhập tệp .charakit (Shift+I)" } }, "Nhập .charakit"),
  );
  // What is done to the chosen character, beside the count.
  const act = (cmd: string, name: IconName, label: string, key: string) => button({ variant: "bare", cmd, label, attrs: { class: TOOL, title: `${label} nhân vật đang chọn (${key})` } }, icon(name));
  const chosenTools = h(
    "div",
    { data: { hook: "avatar-tools" }, class: "av-tools", role: "toolbar", "aria-label": "Nhân vật đang chọn" },
    act("avatar.duplicate", "copy", "Nhân bản", "Shift+D"),
    act("avatar.rename", "pencil", "Đổi tên", "F2"),
    act("avatar.delete", "trash", "Xóa", "Shift+Delete"),
  );
  const toolButtons = [tools, chosenTools].flatMap((t) => [...t.querySelectorAll<HTMLButtonElement>("button")]);
  const rows = h("div", { class: "av-list", role: "group", "aria-label": "Nhân vật của dự án" });
  const broken = h("p", { class: "av-empty", role: "alert", hidden: true });
  o.browser.replaceChildren(tools, h("div", { class: "av-head" }, count, chosenTools), broken, rows, picker);

  const row = (c: Character) => {
    const thumb = h("span", { data: { hook: "avatar-thumb" }, class: "av-thumb", "aria-hidden": "true" });
    const name = h("span", { data: { hook: "avatar-name" }, class: "av-name" });
    const step = h("span", { data: { hook: "avatar-step" }, class: "av-step" });
    const state = h("span", { data: { hook: "avatar-state" }, class: "av-state" });
    const b = button({ variant: "bare", cmd: "avatar.pick", args: c.id, attrs: { class: "av-row", data: { avatar: c.id } } }, thumb, h("span", { class: "av-text" }, name, step, state));
    (b as HTMLButtonElement & { _parts?: unknown })._parts = { thumb, name, step, state };
    fill(b, c);
    return b;
  };
  function fill(b: HTMLButtonElement, c: Character) {
    const p = (b as HTMLButtonElement & { _parts: { thumb: HTMLElement; name: HTMLElement; step: HTMLElement; state: HTMLElement } })._parts;
    if (p.name.textContent !== c.name) p.name.textContent = c.name;
    const s = placeName(placeOf(c));
    if (p.step.textContent !== s) p.step.textContent = s;
    const j = jobWords(c);
    if (p.state.textContent !== j) {
      p.state.replaceChildren(...(j ? [badge(j, c.job?.stage === "failed" ? "destructive" : "secondary")] : []));
    }
    b.dataset.step = placeOf(c);
    if (c.job) b.dataset.job = c.job.stage;
    else delete b.dataset.job;
    const url = c.thumb.url;
    if (p.thumb.dataset.url === undefined || p.thumb.dataset.url !== (url ?? "")) {
      p.thumb.dataset.url = url ?? "";
      p.thumb.replaceChildren(url ? h("img", { src: url, alt: "", loading: "lazy" }) : icon("user"));
    }
  }
  effect(() => {
    const items = list();
    keyed(rows, items, (c) => c.id, row, fill);
    // With none, the viewport's cards are the way in (./start.ts).
    tools.hidden = chosenTools.hidden = loaded() && !items.length;
  });
  effect(() => {
    const id = chosenId();
    for (const b of rows.querySelectorAll<HTMLElement>(".av-row")) {
      const on = String(b.dataset.avatar === id);
      if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    }
  });
  effect(() => {
    const f = failure();
    broken.hidden = !f;
    put(broken, f ? `Không tải được danh sách: ${f}` : "");
  });
  effect(() => {
    // Buttons say whether they can run now (their command's enabled), with the reason as their title.
    void chosen(), locked(), o.shown();
    for (const b of toolButtons) {
      const c = commands.list().find((x) => x.id === b.dataset.cmd);
      b.disabled = !c?.enabled;
    }
  });

  // ---- viewport: the strip and the frame -------------------------------------------------------------------------
  const strip = h("ol", { class: "av-strip m-0 flex list-none gap-1 overflow-x-auto p-0" });
  const stepButtons = new Map<Place, HTMLButtonElement>();
  for (const s of STEPS) {
    // The number of a step ahead, the filled number of the character's own, a tick on one already done.
    const number = h("span", { class: "group-data-[state=done]:hidden" }, s.n ? String(s.n) : icon("check"));
    const tick = h("span", { class: "hidden group-data-[state=done]:grid" }, icon("check"));
    const b = button(
      {
        variant: "bare",
        cmd: "avatar.step",
        args: s.id,
        attrs: {
          class:
            "group inline-flex h-8 flex-none cursor-pointer items-center gap-2 rounded-pill border-0 bg-transparent px-2 font-sans text-sm whitespace-nowrap text-fg hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:bg-transparent disabled:text-off aria-pressed:bg-tint aria-pressed:text-accent",
          data: { step: s.id },
        },
      },
      h(
        "span",
        {
          class:
            "grid size-5 flex-none place-items-center rounded-pill border border-edge text-xs group-data-[state=ahead]:border-line group-data-[state=current]:border-transparent group-data-[state=current]:bg-fill group-data-[state=current]:font-semibold group-data-[state=current]:text-fill-text group-data-[state=done]:border-transparent group-data-[state=done]:bg-tint group-data-[state=done]:text-accent [&_svg]:size-3",
          "aria-hidden": "true",
        },
        number,
        tick,
      ),
      // In a narrow viewport, or beside the lock's words, only the step on view keeps its word on screen; the others
      // keep it as their name.
      h("span", { data: { hook: "avatar-step-label" }, class: "av-label @max-[672px]:group-aria-[pressed=false]:sr-only in-data-[locked]:group-aria-[pressed=false]:sr-only" }, s.label),
    );
    stepButtons.set(s.id, b);
    strip.append(h("li", null, b));
  }
  const lockNote = h("span", { class: "flex-none pr-2 text-xs whitespace-nowrap text-dim", hidden: true }, "Agent đang làm: các bước tạm khóa");
  const nav = h(
    "nav",
    { class: "av-steps pointer-events-none absolute inset-x-2 top-2 @container flex justify-center", "aria-label": "Các bước của nhân vật", hidden: true, data: { ui: "avatar-steps" } },
    h("div", { class: "pointer-events-auto flex max-w-full items-center gap-2 rounded-pill border border-line bg-panel p-1 shadow-float" }, strip, lockNote),
  );
  const frameTitle = h("strong", { class: "av-frame-title" });
  const frameNote = h("p", { data: { hook: "avatar-frame-note" }, class: "av-frame-note" });
  const frame = h("section", { class: "av-frame", "aria-label": "Khung của bước", hidden: true, data: { ui: "avatar-frame" } }, frameTitle, frameNote);
  const start = startCards();
  o.viewport.append(nav, frame, start);
  effect(() => {
    const on = o.shown(),
      none = loaded() && !list().length;
    nav.hidden = !on || !chosen();
    // What the step is and asks for is in Bước; the frame holds the step's own tools and what is on the stage. Before
    // the first read it says that the list is on its way; when that read fails, the browser says why.
    frame.hidden = !on || none || (!chosen() && !!failure());
    start.hidden = !on || !none;
  });
  effect(() => {
    const now = place(),
      v = view(),
      lock = locked();
    lockNote.hidden = !lock;
    nav.toggleAttribute("data-locked", lock);
    // While locked every step button is off: the strip itself takes the focus so a keyboard can still scroll it
    // (axe scrollable-region-focusable; the lock note narrows it).
    if (lock) strip.tabIndex = 0;
    else strip.removeAttribute("tabindex");
    for (const [p, b] of stepButtons) {
      const at = now ? placeIndex(p) : -1;
      const passed = !!now && at < placeIndex(now),
        current = p === now,
        ahead = !now || at > placeIndex(now);
      b.dataset.state = current ? "current" : passed ? "done" : "ahead";
      b.disabled = lock || ahead;
      const title = ahead ? "Bước chưa tới" : lock ? "Agent đang làm: chờ xong hoặc dừng việc" : current ? "Bước hiện tại" : "Bước đã qua: bấm để xem lại";
      if (b.title !== title) b.title = title;
      if (current) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      const on = String(p === v);
      if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    }
  });
  effect(() => {
    const v = view();
    if (!chosen() || !v) {
      put(frameTitle, "Đang tải nhân vật…");
      put(frameNote, "");
      return;
    }
    put(frameTitle, placeName(v));
    put(frameNote, locked() ? "Agent đang làm nhân vật này." : reviewing() ? "Đang xem lại bước đã qua." : v === "proportion" ? PROPORTION_NOTE : withTools.has(v) || o.stage.has(v) ? "" : "Công cụ của bước này đang được làm; trên sân là hình giữ chỗ.");
  });

  // ---- inspector: Bước --------------------------------------------------------------------------------------------
  const stepHead = h("h3", { class: "av-pane-title" });
  const stepState = h("span", { class: "flex-none rounded-pill bg-inset px-2 py-0.5 text-xs text-dim data-[state=current]:bg-tint data-[state=current]:text-accent" });
  const stepDoes = h("p");
  const stepDone = h("p", { class: "av-muted" });
  const featuresBox = textarea({ rows: 4, maxLength: 2000, class: "av-features", data: { field: "features" } });
  const featuresField = field({ label: "Đặc điểm cần giữ", control: featuresBox, hint: keyText("Tối đa 2.000 ký tự. Lưu khi rời ô; Ctrl+Z để hoàn tác.") });
  featuresBox.addEventListener("change", () => void saveFeatures(featuresBox.value));
  effect(() => {
    const v = features();
    if (document.activeElement !== featuresBox && featuresBox.value !== v) featuresBox.value = v;
  });
  // Inputs some kinds take, filled here until A5-A7 bring their own controls (the part to regenerate is step 3's, A4).
  const redoBox = textarea({ rows: 3, maxLength: 4000 });
  const redoField = field({ label: "Cần sửa gì ở biểu cảm", control: redoBox });
  askInput["expressions-redo"] = () => ({ note: redoBox.value.trim() });
  const agentButtons = h("div", { class: "av-actions", role: "group", "aria-label": "Nhờ agent" });
  const flowButtons = h("div", { class: "flex gap-2 [&>*]:min-w-0 [&>*]:flex-1", role: "group", "aria-label": "Chuyển bước" });
  const remakeButton = button({ cmd: "avatar.remake", attrs: { title: "Làm lại từ bước đang xem (Shift+R)" } }, "Làm lại từ bước này");
  // Why the step's main button is off, or what it brings: words on screen, not only the button's title.
  const doNote = h("p", { class: "m-0 text-xs text-dim", "aria-live": "polite", data: { why: "step-action" } });
  const roadmap = road();
  const stepNotice = flow.notice(true);
  const stepTools = h("div", { class: "av-tools-slot", data: { slot: "step-tools" } });
  // The step's action stays at the foot of the pane, however long the step's tools are.
  const freeAsk = h("div", { class: "flex flex-col gap-2", hidden: true });
  const ownAsk = h("div", { class: "flex flex-col gap-2" });
  const head = h("div", { class: "flex items-center justify-between gap-3" }, stepHead, stepState);
  const doing = h("div", { class: "av-doing sticky -bottom-3 z-1 -mb-3 flex flex-col gap-2 border-0 border-t border-solid border-line bg-panel pt-3 pb-3", hidden: true, data: { ui: "avatar-action" } }, stepNotice, flowButtons, ownAsk, remakeButton);
  o.panes.step.replaceChildren(
    h("div", { data: { hook: "avatar-pane" }, class: "av-pane" }, head, stepDoes, stepDone, roadmap, stepTools, featuresField.root, redoField.root, flow.freePanel, freeAsk, doing),
  );
  // Round A4: steps 1-3 (Nguồn, Ảnh, Kiểm mesh).
  const early = steps13({ api, shown: o.shown, chosen, place, view, locked, reviewing, request, frame, stepTools, stage: o.stage, askInput, askGate, withTools, toast: o.toast, note, refresh });
  effect(() => {
    const v = view(),
      now = place(),
      c = chosen(),
      lock = locked(),
      busy = running();
    if (!c || !v || !now) {
      for (const el of [stepHead, stepState, stepDoes, stepDone]) put(el, "");
    } else {
      const s = stepOf(v);
      put(stepHead, placeName(v));
      put(stepState, lock ? "Agent đang làm" : v === now ? "Bước hiện tại" : "Xem lại");
      stepState.dataset.state = lock || v === now ? "current" : "review";
      put(stepDoes, s.does);
      put(stepDone, s.n ? "Đi tiếp khi: " + s.done : "");
    }
    const here = !!c && v === now;
    // The kit asks for the features once there is a source picture.
    featuresField.root.hidden = !c || v !== "source" || !early.hasSource();
    featuresBox.disabled = lock || !here;
    redoField.root.hidden = !here || now !== "expressions";
    flow.freePanel.hidden = !here || now !== "finished";
    // One main button a step: the user's own step forward where there is one, else the first request that can be made.
    const flows: [string, string, string][] = here && now === "expressions" ? [["avatar.review", "Sang Chạy thử", "Shift+C"]] : here && now === "review" ? [["avatar.finish", "Hoàn tất", "Shift+F"]] : here && now === "finished" ? [["avatar.exportVrm", "Xuất VRM", "Shift+E"], ["avatar.exportKit", "Xuất .charakit", "Shift+K"]] : [];
    const kinds = here ? stepOf(now!).kinds.filter((k) => !askGate[k]?.().hidden) : [];
    const main = flows.length ? null : kinds[0];
    keyed(agentButtons, kinds, (k) => k + (k === main), (k) => button({ variant: k === main ? "default" : "outline", cmd: "avatar.ask", args: k, attrs: { data: { ask: k }, title: kindOf(k).makes } }, "Nhờ agent: " + kindOf(k).title));
    for (const b of agentButtons.querySelectorAll<HTMLButtonElement>("button")) {
      const k = b.dataset.ask as KindId,
        g = askGate[k]?.();
      b.disabled = busy || !!g?.why;
      const words = g?.label ?? "Nhờ agent: " + kindOf(k).title,
        title = g?.why ? `${kindOf(k).makes} Chưa nhờ được: ${g.why}.` : kindOf(k).makes;
      if (b.textContent !== words) b.textContent = words;
      if (b.title !== title) b.title = title;
    }
    keyed(flowButtons, flows, (f) => f[0], ([cmd, words, key]) => button({ variant: cmd === "avatar.exportKit" ? "outline" : "default", cmd, attrs: { title: `${words} (${key})` } }, words));
    // Off while locked; Xuất VRM also while Thông tin VRM names no author, with the reason as the title (U0.5).
    const author = hasAuthor();
    for (const b of flowButtons.querySelectorAll<HTMLButtonElement>("button")) {
      const [, words, key] = flows.find((f) => f[0] === b.dataset.cmd)!;
      const noAuthor = b.dataset.cmd === "avatar.exportVrm" && !author;
      const title = noAuthor && !lock ? `${words}: cần Tác giả ở Thông tin VRM` : `${words} (${key})`;
      b.disabled = lock || noAuthor;
      if (b.title !== title) b.title = title;
    }
    remakeButton.hidden = !c || v === now || v === "finished";
    remakeButton.disabled = lock;
    // The note speaks for the first request on offer; while the agent works here, its progress is there instead.
    const first = kinds[0],
      off = first && askGate[first]?.().why;
    put(doNote, lock ? "" : !remakeButton.hidden ? "Các việc sau bước này được hoàn tác. Bản trước được giữ." : !first ? "" : busy ? `Agent đang làm ${nameOf(request()!.characterId)}: mỗi lúc một việc.` : off ? `Chưa nhờ được: ${off}.` : kindOf(first).makes);
    doNote.hidden = !doNote.textContent;
    // On Đã xong the request belongs to the free request's own fields above; the foot keeps the two exports.
    const free = here && now === "finished",
      home = free ? freeAsk : ownAsk;
    if (agentButtons.parentElement !== home) home.append(agentButtons, doNote);
    freeAsk.hidden = !free;
    // With no character the pane shows the whole road instead.
    roadmap.hidden = !!c || !loaded();
    doing.hidden = !c;
    head.hidden = !c;
    for (const el of [stepDoes, stepDone]) el.hidden = !el.textContent;
    // What cannot be done while the agent works here gives its place to the progress.
    agentButtons.hidden = lock || !agentButtons.childElementCount;
    flowButtons.hidden = lock || !flowButtons.childElementCount;
  });

  // ---- inspector: Thông tin VRM -----------------------------------------------------------------------------------
  const infoNote = h("p", { class: "av-muted" });
  const infoBoxes = new Map<keyof Info, HTMLInputElement | HTMLSelectElement>();
  const infoFields: HTMLElement[] = [];
  for (const [key, words] of INFO_TEXT) {
    const box = input({ maxLength: key === "name" ? 200 : 2000, spellcheck: "false", data: { info: key } });
    box.addEventListener("change", () => void saveInfo(key, box.value));
    infoBoxes.set(key, box);
    infoFields.push(field({ label: words, control: box }).root);
  }
  for (const [key, words] of INFO_SELECT) {
    const sel = h("select", { class: "ui-select-el", data: { info: key } }, INFO_CHOICES[key].map(([v, w]) => h("option", { value: v }, w)));
    sel.addEventListener("change", () => void saveInfo(key, sel.value));
    infoBoxes.set(key, sel);
    infoFields.push(field({ label: words, control: sel }).root);
  }
  o.panes.info.replaceChildren(h("div", { data: { hook: "avatar-pane" }, class: "av-pane" }, h("h3", { class: "av-pane-title" }, "Thông tin VRM"), infoNote, ...infoFields));
  effect(() => {
    const i = info(),
      lock = locked();
    put(infoNote, !chosen() ? "Chọn một nhân vật để điền thông tin VRM." : !i ? "Đang tải thông tin…" : lock ? "Agent đang làm nhân vật này: tạm khóa." : keyText("Ghi vào VRM khi xuất. Lưu khi rời ô; Ctrl+Z để hoàn tác."));
    for (const [k, box] of infoBoxes) {
      const v = i ? String(i[k]) : "";
      if (document.activeElement !== box && box.value !== v) box.value = v;
      box.disabled = !i || lock;
    }
  });

  // ---- dock: Tiến trình --------------------------------------------------------------------------------------------
  const reqTitle = h("strong");
  const reqStage = h("span", { class: "av-muted", data: { hook: "request-stage" } });
  const reqBar = progress("Tiến độ của agent", 100);
  const reqSteps = h("ol", { data: { hook: "request-steps" }, class: "av-worklist" });
  const reqLine = h("p", { data: { hook: "request-line" }, class: "av-muted av-line" });
  const reqNotice = flow.notice(false);
  const none = h("p", { class: "av-muted" }, "Không có việc nào đang nhờ agent.");
  const current = h("div", { data: { hook: "request-now" }, class: "av-current", hidden: true }, h("div", { data: { hook: "request-head" }, class: "av-current-head" }, reqTitle, reqStage), reqBar.root, reqSteps, reqLine, reqNotice);
  const logList = h("ol", { class: "av-log", "aria-label": "Nhật ký" });
  o.panes.progress.replaceChildren(
    h("div", { class: "av-progress" }, h("section", { class: "av-col", "aria-label": "Việc đang nhờ agent" }, h("h3", { class: "av-pane-title" }, "Việc đang nhờ"), none, current), h("section", { class: "av-col", "aria-label": "Nhật ký" }, h("h3", { class: "av-pane-title" }, "Nhật ký"), logList)),
  );
  effect(() => {
    const r = request();
    none.hidden = !!r;
    current.hidden = !r;
    if (!r) return;
    const t = `${kindOf(r.kind).title} · ${nameOf(r.characterId)}`;
    if (reqTitle.textContent !== t) reqTitle.textContent = t;
    const stage = r.stale ? STALE_WORDS : STAGE_WORDS[r.stage];
    if (reqStage.textContent !== stage) reqStage.textContent = stage;
    reqBar.set(Math.round(r.progress * 100));
    keyed(reqSteps, workList(r).map((s, i) => ({ s, i })), (x) => String(x.i), (x) => h("li", { data: { i: x.i } }, h("span", { class: "av-mark", "aria-hidden": "true" }), h("span", null, x.s)), (li, x) => {
      const state = x.i < r.index ? "done" : x.i === r.index ? "now" : "todo";
      if (li.dataset.state !== state) {
        li.dataset.state = state;
        li.querySelector(".av-mark")!.textContent = state === "done" ? "✓" : state === "now" ? "▸" : "·";
        li.setAttribute("aria-label", `${x.s}: ${state === "done" ? "xong" : state === "now" ? "đang làm" : "chưa làm"}`);
      }
    });
    if (reqLine.textContent !== r.line) reqLine.textContent = r.line;
  });
  effect(() => keyed(logList, log(), (l) => l.at + l.text, (l) => h("li", null, h("time", null, l.at), " ", l.text)));
  // Round A5: step 4 Tỉ lệ.
  const proportion = proportionStep({ api, chosen, place, view, locked, shown: o.shown, stage: o.stage, viewport: o.viewport, tools: stepTools, frame, toast: o.toast, note });

  // Steps 5-7 and Đã xong (round A6): the VRM on the stage and its tools.
  const late = lateSteps({ api, shown: o.shown, chosen, view, place, locked, reviewing, info, stage: o.stage, slots: { frame, stepTools }, toast: o.toast, note });

  // ---- __studio.avatar ---------------------------------------------------------------------------------------------
  return {
    get shown() {
      return o.shown.peek();
    },
    api,
    refresh,
    /** The id of the character chosen (U4.4: the item of the history's scope in this workspace). */
    chosenId: () => chosenId.peek(),
    /** What the workspace shows, plain values (for tests and agents). */
    state: () => ({
      api: api.kind,
      loaded: loaded.peek(),
      characters: list.peek().map((c) => ({ id: c.id, name: c.name, place: placeOf(c), job: c.job?.stage ?? null })),
      chosen: chosenId.peek(),
      place: place.peek(),
      viewing: view.peek(),
      locked: locked.peek(),
      request: request.peek() && { id: request.peek()!.id, kind: request.peek()!.kind, stage: request.peek()!.stage, characterId: request.peek()!.characterId, index: request.peek()!.index, stale: !!request.peek()!.stale },
      log: log.peek().map((l) => l.text),
    }),
    /** The step on the shared stage: what it shows and what it holds on the GPU. */
    stage: () => o.stage.info(),
    /** Where the steps' tools go (A4-A6). */
    slots: { frame, stepTools },
    /** Step 4 Tỉ lệ: its state, gizmo handles and parts on the page. */
    proportion,
    /** Steps 1-3 (A4): the early data on view, the open image, the marks, the meshes; flush() sends what waits. */
    early: { state: early.state, flush: early.flush },
    /** Steps 5-7 and Đã xong: the tools' values and the figure in numbers. */
    late,
    /** Round A7: the free request's inputs (kind of change, words, picture). */
    free: flow.freeState,
  };
}
