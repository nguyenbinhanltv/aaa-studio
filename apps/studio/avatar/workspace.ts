// Xưởng nhân vật (round A3, docs/planning/charakuru.md sections 3.3 and 4): the workspace `charakuru` on the Studio's
// own layout. Its regions:
//   browser    the project's characters (thumbnail, step, request state); Tạo mới, Nhân bản, Đổi tên, Xóa, Nhập .charakit
//   viewport   the strip of the seven steps and Đã xong at its top (a step already passed opens to look back, also while the
//              agent works; the steps ahead are closed), the step's frame at its foot, and the step's content
//              on the shared stage (apps/studio/avatar/stage.ts, the Studio's one renderer); with no character, the two
//              ways to begin (./start.ts)
//   inspector  Bước: the step on view, what to do there and its tools; at its foot, always on screen, the step's one
//              main button (Nhờ agent, or the user's own step forward) with the reason it is off, the agent's progress
//              while it works, and Làm lại từ bước này on a step already passed; Thông tin VRM: the VRM's information; Ghi chú is the Studio's
//   dock       Tiến trình: the request in progress, the steps the agent reports, a log; Hiệu năng is the Studio's
// Every action is an `avatar.*` command (palette row, key, data-cmd); edits on screen (Đặc điểm cần giữ, Thông tin VRM)
// go into the Studio's history (Ctrl+Z); the list and the request are asked for again every 2 s only while the
// workspace shows (every 5 s elsewhere, while a request waits for the agent, to say what it did), one read at a time
// (poll() of ui/store.ts, U4.9): leaving aborts the read in flight, a read past
// 10 s is given up, failures wait longer (up to 16 s); a running request is a task of ui/tasks.ts (its Dừng stops the
// agent's work). The request itself (the dialog, copy, the notices, stop, the time limit, the free request) is
// ./requests.ts (round A7).
// The steps' own tools (source picture, marks, meshes, gizmo, rig, faces, motions) are rounds A4-A6: they plug into
// `frame` (the viewport's foot), the Bước pane (`stepTools`) and the stage's `show(place)`. Steps 1-3 (A4) are
// ./steps/steps13.ts; they also gate the agent buttons of their step (askGate) and make the requests' input (askInput).
import { int, SaidError, when, t, tn } from "../lang";
import "./avatar.css";
import { h, keyed } from "../ui/dom";
import { keyText } from "../ui/keymap";
import { badge, progress } from "../ui/bits";
import { button, WRAP, TOOL, type ButtonVariant } from "../ui/button";
import { commands, type Command } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { field, input, textarea } from "../ui/field";
import { history } from "../ui/history";
import { icon, type IconName } from "../ui/icons";
import { offer } from "../ui/palette";
import { computed, effect, poll, signal, text, type Read } from "../ui/store";
import { startTask, type Task } from "../ui/tasks";
import { AvatarError, errorWords, isAbort, type AvatarApi, type Character, type Early, type Ended, type Info, type Request } from "./api";
import { endWords, kindOf, PLACES, placeIndex, placeName, RUNNING, sameNames, STAGE_WORDS, STALE_WORDS, stepOf, STEPS, workList, type KindId, type Place, type StepId } from "./steps";
import { characterWizard } from "./wizard";
import { lastJob } from "./last-job";
import { requestFlow } from "./requests";
import { changeScope } from "./scope";
import { road, startCards } from "./start";
import type { avatarStage } from "./stage";
import { PROPORTION_NOTE, proportionStep, type ReviewFrame } from "./steps/proportion";
import { steps13, type AskGate, type Workshop } from "./steps/steps13";
import { lateSteps } from "./steps/late";
import { referencePicture } from "./steps/reference";

const GROUP = t("Character workshop");
const POLL_MS = 2000;
/** Between two reads while another workspace shows and a request waits for the agent. */
const AWAY_MS = 5000;
/** The longest wait between reads after failures, and the time limit of one read. */
const POLL_MAX = 16000;
const POLL_LIMIT = 10000;
const LOG_KEEP = 40;
const NO_AUTHOR = t("To export a VRM, fill in Author in VRM details.");

const INFO_CHOICES = {
  avatar: [
    ["onlyAuthor", t("The author only")],
    ["onlySeparatelyLicensedPerson", t("People with permission")],
    ["everyone", t("Everyone")],
  ],
  commercial: [
    ["personalNonProfit", t("Personal, not for profit")],
    ["personalProfit", t("Personal, for profit")],
    ["corporation", t("Organisations")],
  ],
  modify: [
    ["prohibited", t("No changes allowed")],
    ["allowModification", t("Changes allowed")],
    ["allowModificationRedistribution", t("Changes and sharing them allowed")],
  ],
  credit: [
    ["required", t("Credit needed")],
    ["unnecessary", t("No credit needed")],
  ],
} as const;
const INFO_TEXT = [
  ["name", t("Name")],
  ["author", t("Author")],
  ["version", t("Version")],
  ["contact", t("Contact")],
] as const;
const INFO_SELECT = [
  ["avatar", t("Who may use the avatar")],
  ["commercial", t("Commercial use")],
  ["modify", t("Changes")],
  ["credit", t("Credit to the author")],
] as const;

/** Where a character stands on the strip. */
const placeOf = (c: Character): Place => (c.finished ? "finished" : c.step);
/** The request state in a few words, for a row and the dock. */
const jobWords = (c: Character) => (c.job ? (c.job.stale ? STALE_WORDS : STAGE_WORDS[c.job.stage]) : "");
/** A name as the eye reads it: two characters with the same one cannot be told apart in the list. */
const plain = (name: string) => name.trim().normalize("NFC").toLocaleLowerCase("vi");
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
  toast(text: string, o?: { error?: boolean; action?: { label: string; run(): void } }): void;
  /** The top bar's name and line under it. */
  title(name: string, sub: string): void;
  /** The step on the stage, or null: no character, or the workspace is not on screen. */
  onStep(p: Place | null): void;
  /** Round A7: the next drawn frame of the stage (the free request's picture). */
  picture?(): Promise<HTMLCanvasElement>;
  reviewPicture?(): Promise<HTMLCanvasElement>;
  frameReview?(frame: ReviewFrame): void;
  openVersion?: import("./wizard/types").OpenVersion;
}) {
  const api = o.api;
  const list = signal<Character[]>([]);
  const chosenId = signal<string | null>(null);
  /** The step on view: the character's own, or one already passed opened to review. */
  const viewing = signal<Place | null>(null);
  const request = signal<Request | null>(null);
  const loaded = signal(false);
  const failure = signal<string | null>(null);
  const log = signal<{ n: number; at: string; text: string }[]>([]);
  const info = signal<Info | null>(null);
  const features = signal("");
  /** The eight pictures of step 2, for the one beside the model (HU9); null until they are read. */
  const pictures = signal<Early["images"] | null>(null);

  const chosen = computed(() => list().find((c) => c.id === chosenId()) ?? null);
  const place = computed(() => (chosen() ? placeOf(chosen()!) : null));
  /** The step on view, or the character's own. */
  const view = computed(() => viewing() ?? place());
  const running = computed(() => !!request() && RUNNING.includes(request()!.stage));
  /** The agent has a request to take or to end: worth a look also from another workspace. */
  const awaited = computed(() => running() || request()?.stage === "copied");
  /** The chosen character is locked: the agent works on it. */
  const locked = computed(() => running() && request()!.characterId === chosenId());
  const reviewing = computed(() => !!view() && !!place() && view() !== place());
  const standing = { shown: o.shown, chosen, place, view, locked };
  // Ctrl+Z takes back what was changed at the step on view (./scope.ts): the top bar's undo reads it again.
  effect(() => {
    void place(), view(), locked(), chosen()?.kept?.id;
    history.moved();
  });
  /** Thông tin VRM names an author: Xuất VRM needs one (U0.5). */
  const hasAuthor = computed(() => !!info()?.author?.trim());

  /** Two lines may say the same at the same second: each has its number. */
  let lines = 0;
  const note = (line: string) => log.set([{ n: ++lines, at: when(new Date(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }), text: line }, ...log.peek()].slice(0, LOG_KEEP));
  const nameOf = (id: string) => list.peek().find((c) => c.id === id)?.name ?? id;
  const namesakes = (id: string, name: string) => list.peek().filter((c) => c.id !== id && plain(c.name) === plain(name));
  /** What tells a character from the others of its name (an import, or a name given outside this page, may take one in
   *  use): when it was last changed, or its id where that is the same too; "" for a name of its own. */
  function apart(c: Character) {
    const others = namesakes(c.id, c.name);
    if (!others.length) return "";
    const at = (x: Character) => t("changed {at}", { at: when(x.updatedAt, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) });
    return others.some((x) => at(x) === at(c)) ? c.id : at(c);
  }
  /** What is wrong with a new name for `c`, said under the box it is typed in. */
  const wrongName = (c: Character, v: string) => (!v ? t("It needs a name.") : v !== c.name && namesakes(c.id, v).length ? t("There is already a character named “{name}”. Give this one another name.", { name: v }) : null);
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
  /** The ended jobs of the rows read so far: each is said once. */
  const said = new Set<string>();
  /** The request of the character this page deletes: no row says how that one ended. */
  let gone: Pick<Ended, "id" | "end" | "discarded"> | null = null;
  /** Say how each job ended since the last read (`list` still holds it), the oldest first: several can end while the page
   *  does not read, its tab hidden. */
  function sayEnds(last: Request | null, now: Request | null, items: Character[]) {
    const ends: { id: string; at: string; words: string; characterId: string }[] = [];
    for (const c of items) {
      // A row that is new here (the page just opened, a character is back from the bin) brings what ended before.
      const known = list.peek().some((x) => x.id === c.id);
      for (const e of c.ended ?? []) {
        if (known && !said.has(e.id)) {
          ends.push({ id: e.id, at: e.at, words: endWords(e, e.kind, c.name), characterId: c.id });
          // What came back as it was is still to be changed.
          if (e.end === "finished" && !e.same?.length) flow.carriedOut(e.kind, e.id);
        }
        said.add(e.id);
      }
    }
    ends.sort((a, b) => a.at.localeCompare(b.at));
    if (last && last.id !== now?.id && !said.has(last.id)) {
      said.add(last.id);
      ends.unshift({ id: last.id, at: "", words: endWords(gone?.id === last.id ? gone : undefined, last.kind, nameOf(last.characterId)), characterId: last.characterId });
    }
    for (const { id, words, characterId } of ends) {
      note(words);
      // In the workshop the step says it, but not to who ended the job there or looks back at another step.
      if (!o.shown.peek()) tell(words, characterId);
      else if (flow.endedHere(id) || (viewing.peek() && characterId === chosenId.peek())) o.toast(words);
    }
  }
  /** One read of the list and the request; false when it failed (the poll then waits longer). Single-flight: the poll
   *  never starts one while another runs, so answers apply in the order they were asked. */
  async function read(signal: AbortSignal): Promise<boolean> {
    try {
      let [items, now] = await Promise.all([api.listCharacters({ signal }), api.currentRequest({ signal })]);
      // How a request that is gone ended stands in its character's row. The two reads can straddle the end: once more then.
      const last = request.peek(),
        rowOf = (id?: string) => items.find((c) => c.id === id);
      if (last && last.id !== now?.id && rowOf(last.characterId) && !rowOf(last.characterId)!.ended?.some((e) => e.id === last.id)) items = await api.listCharacters({ signal });
      if (signal.aborted) return true;
      failure.set(null);
      sayEnds(last, now, items);
      // A project has one live request. The two reads can straddle a heartbeat or a timeout.
      // Use the same snapshot for the browser rows, the lock and the request controls.
      list.set(items.map((c) => ({ ...c, job: now?.characterId === c.id ? now : null })));
      // The log follows the request's stage and step.
      const key = now ? `${now.id}|${now.stage}|${now.index}|${now.stale ? 1 : 0}` : "";
      if (key !== lastStage) {
        const before = request.peek();
        if (now && (!before || before.id !== now.id)) note(t("Copied the request: {title} ({characterId})", { title: kindOf(now.kind).title, characterId: nameOf(now.characterId) }));
        if (now && now.stage !== before?.stage && now.stage !== "copied") note(now.stage === "failed" ? t("Error: {error}", { error: now.error?.message ?? "" }) : STAGE_WORDS[now.stage]);
        if (now?.stage === "failed" && before?.stage !== "failed") tell(t("The agent stopped: {title} ({characterId}). {error}", { title: kindOf(now.kind).title, characterId: nameOf(now.characterId), error: now.error?.message ?? "" }), now.characterId, true);
        if (now?.stale && !before?.stale) {
          const words = `${STALE_WORDS}: ${kindOf(now.kind).title} (${nameOf(now.characterId)})`;
          note(words);
          tell(words, now.characterId, true);
        }
        if (now && now.index >= 0 && now.index !== before?.index && now.steps[now.index]) note(t("Step {index}/{n}: {now}{x}", { index: now.index + 1, n: now.steps.length, now: workList(now)[now.index], x: now.line ? " · " + now.line : "" }));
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
  /** What the agent did, said where the workshop does not show; there the step says it. */
  function tell(words: string, id: string, error = false) {
    if (o.shown.peek()) return;
    o.toast(words, { error, action: { label: t("Open the workshop"), run: () => void commands.run("ui.show", "ws:charakuru").then(() => commands.run("avatar.pick", id)) } });
  }
  poll(computed(() => !o.shown() && awaited()), read, { ms: AWAY_MS, max: POLL_MAX, timeout: POLL_LIMIT, reason: () => new AvatarError("timeout") });
  const polling = poll(o.shown, read, { ms: POLL_MS, max: POLL_MAX, timeout: POLL_LIMIT, reason: () => new AvatarError("timeout") });
  /** Read again now (after a change): resolves after a read that began after the call. */
  const refresh = () => polling.now();
  /** The chosen character's detail and early data; choosing another aborts the reads of the last one. */
  let detail: AbortController | null = null;
  /** The chosen character's updatedAt when its pictures were read here; null when they could not be. */
  let picturesOf: string | null = null;
  const readPictures = (e: Early | null, at: string | null) => {
    picturesOf = e && at;
    if (e) pictures.set(e.images);
  };
  async function loadDetail(id: string) {
    detail?.abort();
    const at = chosen.peek()?.updatedAt ?? null;
    const c = (detail = new AbortController());
    const { signal } = c;
    const [d, e] = await Promise.all([api.getCharacter(id, { signal }).catch(() => null), api.getEarly(id, { signal }).catch(() => null)]);
    if (signal.aborted || chosenId.peek() !== id) return;
    if (detail === c) detail = null;
    info.set(d?.info ?? null);
    features.set(e?.features ?? "");
    readPictures(e, at);
  }
  // The pictures are read again when the character changed, also from another window, or when they could not be read. In
  // steps 1 to 3 the early data brings them (steps/steps13.ts).
  let again: AbortController | null = null;
  effect(() => {
    const c = chosen(),
      v = view();
    if (!o.shown() || !c || !v || ["source", "images", "candidates"].includes(v) || detail || again || picturesOf === c.updatedAt) return;
    const mine = (again = new AbortController());
    void api
      .getEarly(c.id, { signal: mine.signal })
      .catch(() => null)
      .then((e) => {
        if (again === mine) again = null;
        if (!mine.signal.aborted && chosenId.peek() === c.id) readPictures(e, c.updatedAt);
      });
  });
  function choose(id: string | null) {
    if (chosenId.peek() === id) return;
    chosenId.set(id);
    // U4.4: the history's scope here is the chosen character: the top bar's undo reads it again.
    history.moved();
    viewing.set(null);
    info.set(null);
    features.set("");
    pictures.set(null);
    picturesOf = null;
    again?.abort();
    again = null;
    if (id) void loadDetail(id);
    else detail?.abort();
  }

  // ---- the stage and the top bar ----------------------------------------------------------------------------------
  effect(() => {
    const p = o.shown() ? view() : null;
    o.stage.show(p);
    o.onStep(p);
  });
  effect(() => {
    if (!o.shown()) return;
    const c = chosen();
    o.title(c?.name ?? t("No character chosen"), c ? (reviewing() ? t("{view} (looking back)", { view: placeName(view()!) }) : placeName(view()!)) : GROUP);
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
  const why = () => (!o.shown.peek() ? t("only in the Character workshop") : !chosen() ? t("no character is chosen") : locked() ? t("the agent is working on this character") : undefined);

  /** One at a time: a second press before the first one is in the list would give it the same name. */
  let making: Promise<unknown> = Promise.resolve();
  const create = () => (making = making.then(makeOne, makeOne));
  async function makeOne() {
    // The Studio names it (the project's store would name it in its own language, English).
    const used = new Set(list.peek().map((c) => c.name));
    let n = 1;
    while (used.has(t("New character {n}", { n }))) n++;
    const c = await attempt(t("Could not make the character"), () => api.createCharacter(t("New character {n}", { n })));
    if (!c) return;
    note(t("Made {name}", { name: c.name }));
    await refresh();
    choose(c.id);
    return c.id;
  }
  /** The name of a copy, given here for the same reason; free in the list, and no longer than a name may be. */
  function copyName(of: string) {
    const name = of.slice(0, 180);
    let made = t("{name} (copy)", { name });
    for (let n = 2; namesakes("", made).length; n++) made = t("{name} (copy {n})", { name, n });
    return made;
  }
  /** A copy of a character as it stands before a job of the agent, named with its step and the time: in the list, while
   *  the character itself stays the one chosen. */
  async function keepCopy(id: string) {
    const c = list.peek().find((x) => x.id === id)!,
      said = t("{name}, before the job: {step}, {at}", { name: c.name.slice(0, 120), step: stepOf(placeOf(c)).label, at: when(new Date(), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) });
    let name = said;
    for (let n = 2; namesakes("", name).length; n++) name = `${said} (${n})`;
    await early.flush();
    const copy = await api.duplicateCharacter(id, name);
    note(t("Copied {name} as {name2}", { name: c.name, name2: copy.name }));
    await refresh();
  }
  async function duplicate() {
    const c = chosen();
    if (!c) return;
    const copy = await attempt(t("Could not make the copy"), () => api.duplicateCharacter(c.id, copyName(c.name)));
    if (!copy) return;
    note(t("Copied {name} as {name2}", { name: c.name, name2: copy.name }));
    await refresh();
    choose(copy.id);
    return copy.id;
  }
  async function rename(name?: string) {
    const c = chosen();
    if (!c) return;
    if (typeof name !== "string") name = await ask(t("Rename the character"), t("New name"), c.name, (v) => wrongName(c, v));
    if (name === undefined || name.trim() === c.name) return;
    const done = await attempt(t("Could not rename it"), () => api.renameCharacter(c.id, name!));
    if (!done) return;
    note(t("Renamed {name} to {name2}", { name: c.name, name2: done.name }));
    await refresh();
    void loadDetail(c.id);
    return done.name;
  }
  async function remove(sure = false) {
    const c = chosen();
    if (!c) return;
    if (!sure && !(await confirmDialog(t("Delete {name}?", { name: c.name }), keyText(t("The character goes to the project's bin. Ctrl+Z brings it back while this page is open.")), t("Delete"), "destructive"))) return;
    if (!(await trash(c))) return;
    // By the workspace: another character is chosen by now, or none.
    const entry = history.push({ label: t("Delete {name}", { name: c.name }), by: "workspace", undo: () => bringBack(c), redo: () => trash(c) });
    o.toast(t("Deleted {name}", { name: c.name }), { action: { label: t("Undo"), run: () => history.take(entry) } });
    return true;
  }
  async function trash(c: Character) {
    // The server deletes no character an agent works on: its request was not begun, or it had failed.
    const r = request.peek();
    if (r?.characterId === c.id) gone = { id: r.id, end: r.stage === "failed" ? "failed" : "withdrawn", discarded: !!r.input.wizard };
    const done = await attempt(t("Could not delete it"), () => api.deleteCharacter(c.id));
    if (!done) return false;
    note(t("Deleted {name}", { name: c.name }));
    await refresh();
    return true;
  }
  /** Take a deleted character out of the project's bin and choose it, as it was before. */
  async function bringBack(c: Character) {
    const back = await attempt(t("Could not bring {name} back", { name: c.name }), () => api.restoreCharacter(c.id));
    if (!back) return false;
    note(t("Brought {name} back", { name: c.name }));
    await refresh();
    choose(c.id);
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
    const c = await attempt(t("Could not import it"), () => api.importKit(file));
    if (!c) return;
    note(t("Imported {name}", { name: c.name }));
    await refresh();
    choose(c.id);
    return c.id;
  }
  /** A file dropped anywhere on the workshop, not only on the drop zone: the browser would open it in the Studio's place.
   *  A picture is the source picture, of a new character when there is none yet; an FBX is a mesh of the user's own
   *  (steps/mesh-source.ts), a .charakit another character; of anything else it says what this step takes. */
  async function take(files: File[], at: Element) {
    const f = files[0],
      meshes = files.filter((x) => /\.fbx$/i.test(x.name));
    if (meshes.length) return void takeMeshes(meshes, at);
    if (/\.charakit$/i.test(f.name)) return void importKit(f);
    if (!f.type.startsWith("image/")) return void o.toast(notTaken(f.name));
    if (!list.peek().length && !(await create())) return;
    const off = offNow("avatar.sourcePick");
    if (off) o.toast(t("The picture was not taken: {off}.", { off }));
    else await commands.run("avatar.sourcePick", f);
  }
  /** What to drop instead: the user has a model in another format, or a file the workshop has no use for. */
  function notTaken(name: string) {
    const model = /\.(obj|glb|gltf|vrm|blend|stl|dae|ply|usdz?|3ds|3mf|max|ma|mb)$/i.test(name);
    if (!offNow("avatar.meshFile")) return t("{name} was not taken: this step takes your meshes as binary FBX files, or a .charakit file.", { name });
    if (!list.peek().length || !offNow("avatar.sourcePick"))
      return model
        ? t("{name} was not taken: this step takes a picture (PNG, JPEG or WebP) or a .charakit file. Meshes of your own come in the next step, Images, as binary FBX files.", { name })
        : t("{name} was not taken: this step takes a picture (PNG, JPEG or WebP) or a .charakit file.", { name });
    if (model && !offNow("avatar.meshSource")) return t("{name} was not taken: to use meshes of your own, choose “My FBX files” in Step, then drop them as binary FBX files.", { name });
    return t("{name} was not taken: at this step only a .charakit file can be dropped, and it comes in as a new character.", { name });
  }
  /** Head or body: the row or the button the file fell on, else what the user says. A second file is the other one. */
  async function takeMeshes([f, second]: File[], at: Element) {
    const off = offNow("avatar.meshFile");
    if (off) return void o.toast(t("The FBX file was not taken: {off}.", { off }));
    const on = at.closest<HTMLElement>("[data-mesh-file], [data-pick]")?.dataset;
    const part =
      on?.meshFile ??
      on?.pick ??
      (await choice(t("Is {name} the head or the body?", { name: f.name }), second ? t("{name} is then the other one.", { name: second.name }) : t("The head comes with the hair, the body with the clothes."), [
        [t("Head"), "head"],
        [t("Body"), "body"],
      ]));
    if (!part) return;
    await commands.run("avatar.meshFile", { part, file: f });
    if (second) await commands.run("avatar.meshFile", { part: part === "head" ? "body" : "head", file: second });
  }
  const offNow = (id: string) => commands.all().find((c) => c.id === id)?.why?.();
  const holdsFile = (e: DragEvent) => o.shown.peek() && !e.defaultPrevented && !!e.dataTransfer?.types.includes("Files");
  document.addEventListener("dragover", (e) => holdsFile(e) && e.preventDefault());
  document.addEventListener("drop", (e) => {
    if (!holdsFile(e)) return;
    e.preventDefault();
    const files = [...e.dataTransfer!.files];
    // Beside an open dialog the page is off.
    if (files.length && e.target instanceof Element && e.target.closest("#studio")) void take(files, e.target);
  });
  /** View a step: the character's own or one already passed. While the agent works too: what changes the character is off by
   *  itself (`locked`, and the server refuses it). */
  function goStep(p: unknown) {
    const now = place.peek();
    if (!now || typeof p !== "string" || !PLACES.includes(p as Place)) return false;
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
    // What is asked for, and the picture sent with it, is of the character as it is.
    last.now();
    await early.ready();
    const gate = askGate[kind]?.();
    if (gate?.why) return void o.toast(t("Not asked yet: {why}.", { why: gate.why }));
    const input = await wizard.prepare(c.id, kind, { ...(await inputFor(kind, a.input)), ...a.input });
    if (input && c.id === chosenId.peek()) return flow.ask(c.id, kind, input);
  }
  /** What a kind takes from the screen: the regenerated part, what to change, the free request's words. A button that names
   *  the part itself leaves the rest to the screen. */
  const askInput: Workshop["askInput"] = {};
  const inputFor = async (kind: KindId, given?: Record<string, unknown>) => (await askInput[kind]?.(given)) ?? {};
  /** Whether a kind can be asked now (a step's own rule, e.g. the images need the source picture). */
  const askGate: Partial<Record<KindId, () => AskGate>> = {};
  /** The steps with tools of their own: their frame has no placeholder line. */
  const withTools = new Set<Place>();

  // Round A7: the request's dialog, notices, stop, take back, close past the time limit and the free request.
  const flow = requestFlow({ api, shown: o.shown, request, chosen, place, nameOf, toast: o.toast, note, refresh, ask: (t, d, yes) => confirmDialog(t, d, yes), keepCopy, picture: o.picture && seen });
  /** The view as the user sees it: with the picture that stands beside the model, and once the figure of now is there. */
  async function seen() {
    // What this very press changes on the stage (Before goes back to Now) is done in the next frame; a hidden tab has none.
    await new Promise<void>((r) => (requestAnimationFrame(() => r()), setTimeout(r, 200)));
    for (let n = 0; o.stage.info().loading || early.loading(); n++) {
      if (n === 100) throw new SaidError(t("The model is not read yet"));
      await new Promise((r) => setTimeout(r, 100));
    }
    return reference.paintInto(await o.picture!());
  }
  askInput.free = () => flow.freeInput();
  askGate.free = () => ({ why: flow.freeWhy() });

  // HU10: the state from before the agent's last job, beside the one now, and the way back to it.
  const last = lastJob({
    api,
    standing,
    ask: (title, description, yes) => confirmDialog(title, description, yes),
    attempt,
    flush: async () => (await early.ready(), await early.flush()),
    async changed(id) {
      await refresh();
      const kept = list.peek().find((c) => c.id === id)?.kept;
      if (kept) flow.moved(kept.kind, kept.id, kept.side === "before");
      if (chosenId.peek() !== id) return;
      viewing.set(null);
      await loadDetail(id);
    },
    toast: o.toast,
    note,
  });

  async function remake(args?: unknown) {
    const c = chosen(),
      from = view.peek();
    const a = (args ?? {}) as { from?: StepId; copy?: boolean };
    const to = (a.from ?? from) as Place | null;
    if (!c || !to || to === "finished" || placeIndex(to) >= placeIndex(placeOf(c))) return;
    const revision = wizard.revision();
    let copy = a.copy;
    if (copy === undefined) {
      copy = await choice(t("Go back to {to}?", { to: placeName(to) }), t("The work after this step is gone from the character and cannot be brought back. Go back on a copy leaves this character as it is."), [
        [t("Go back"), false, "destructive"],
        [t("Go back on a copy"), true],
      ]);
      if (copy === undefined) return;
    }
    const done = await attempt(t("Could not go back"), () => api.remake(c.id, to as StepId, copy!, copy ? copyName(c.name) : undefined, revision));
    if (!done) return;
    note(copy ? t("Went back to {to} on the copy {name}", { to: placeName(to), name: done.name }) : t("Went back to {to}", { to: placeName(to) }));
    await refresh();
    choose(done.id);
    viewing.set(null);
    return done.id;
  }
  async function review() {
    const c = chosen();
    if (!c) return;
    last.now();
    if (await attempt(t("Could not go on to Test run"), () => api.advanceToReview(c.id))) {
      note(t("{ended}: on to {place}", { ended: c.name, place: placeName("review") }));
      await refresh();
      return true;
    }
  }
  /** Hoàn tất (Shift+F): asked first, unless `sure` (U0.5): it moves the character to Đã xong and keeps a new version. */
  async function finish(sure = false) {
    const c = chosen();
    if (!c) return;
    const revision = wizard.revision();
    if (revision) {
      const reason = wizard.gate("finish");
      if (reason) return o.toast(reason);
      await infoSaves;
    }
    last.now();
    const message = revision ? t("The project will use the reviewed VRM. An identical version is reused. This is the last step.")
      : t("The character moves to Finished and the project keeps one more copy of it. Exporting a VRM needs Author in VRM details; to change it later, go back to a past step.");
    if ((!sure || revision) && !(await confirmDialog(t("Finish {name}?", { name: c.name }), message, t("Finish")))) return;
    if (await attempt(t("Could not finish it"), () => api.finishCharacter(c.id, revision))) {
      note(t("{name}: finished", { name: c.name }));
      await refresh();
      return true;
    }
  }
  function exportFile(kind: "vrm" | "charakit") {
    const c = chosen();
    if (!c) return;
    last.now();
    // U0.5: a VRM names its author; the server would write an empty one (avatar.exportVrm is off until then).
    if (kind === "vrm" && !hasAuthor.peek()) return void o.toast(NO_AUTHOR);
    if (api.kind === "mock") return void o.toast(t("The sample copy exports no files: it needs the project's server."));
    const a = h("a", { href: kind === "vrm" ? api.exportVrmUrl(c.id) : api.exportKitUrl(c.id), download: "" });
    a.click();
  }

  // ---- on-screen edits, undone with Ctrl+Z -----------------------------------------------------------------------
  /** Whether it is saved. */
  async function saveFeatures(next: string, record = true) {
    const c = chosen();
    if (!c || locked.peek()) return false;
    const before = features.peek();
    if (next === before) return true;
    features.set(next);
    const id = c.id;
    // U4.4: the step belongs where the edit began, not where the page is when the save answers.
    const scope = changeScope(standing, "source");
    const ok = await attempt(t("Could not save the features"), () => api.patchEarly(id, { features: next }));
    if (!ok) {
      features.set(before);
      return false;
    }
    if (record)
      history.push({
        label: t("Features to keep"),
        scope,
        undo: () => chosenId.peek() === id && saveFeatures(before, false),
        redo: () => chosenId.peek() === id && saveFeatures(next, false),
      });
    return true;
  }
  /** The VRM details on their way: one save at a time, in the order of the changes. The store takes a change only on what it
   *  read last, so two at once refused the second. */
  let infoSaves: Promise<unknown> = Promise.resolve();
  async function saveInfo(key: keyof Info, value: string, record = true) {
    const c = chosen(),
      now = info.peek();
    if (!c || !now || locked.peek()) return false;
    if (now[key] === value) return true;
    const before = now[key];
    const id = c.id;
    const scope = changeScope(standing, null);
    info.set({ ...now, [key]: value } as Info);
    const done = await attempt(t("Could not save the VRM details"), () => {
      const save = infoSaves.then(() => api.patchInfo(id, { [key]: value }));
      infoSaves = save.catch(() => {});
      return save;
    });
    // Only this field: another one may have been changed, or another character opened, while this was being saved.
    const at = info.peek();
    if (at && chosenId.peek() === id && at[key] === value) info.set({ ...at, [key]: done ? done.info[key] : before });
    if (!done) return false;
    if (key === "name") void refresh();
    if (record)
      history.push({
        label: t("VRM details: {find}", { find: INFO_TEXT.concat(INFO_SELECT as never).find(([k]) => k === key)![1] }),
        scope,
        undo: () => chosenId.peek() === id && saveInfo(key, before, false),
        redo: () => chosenId.peek() === id && saveInfo(key, value, false),
      });
    return true;
  }

  // ---- dialogs ----------------------------------------------------------------------------------------------------
  /** `wrong` says what is wrong with a value, under the field: the dialog then stays open for another one. */
  function ask(title: string, label: string, value: string, wrong: (v: string) => string | null) {
    return new Promise<string | undefined>((done) => {
      let out: string | undefined;
      const box = input({ value, maxLength: 200 });
      const f = field({ label, control: box });
      const ok = () => {
        const words = wrong(box.value.trim());
        f.error(words);
        if (words) return void (box.focus(), box.select());
        out = box.value;
        d.close();
      };
      box.addEventListener("input", () => f.error(null));
      box.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
      const d = dialog({ title, body: f.root, footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), button({ onClick: ok }, t("Save"))], onClose: () => done(out) });
      d.open();
      box.select();
    });
  }
  function confirmDialog(title: string, description: string, yes: string, look?: ButtonVariant) {
    return choice(title, description, [[yes, true, look]]).then((v) => v === true);
  }
  /** Each answer says its own look: red for what takes something away. */
  function choice<T>(title: string, description: string, options: [words: string, value: T, look?: ButtonVariant][]) {
    return new Promise<T | undefined>((done) => {
      let out: T | undefined;
      const d = dialog({
        title,
        description,
        kind: "alert",
        footer: [
          button({ variant: "outline", onClick: () => d.close(), attrs: { data: { cancel: "" } } }, t("Cancel")),
          ...options.map(([words, v, look]) => button({ variant: look, onClick: () => ((out = v), d.close()) }, words)),
        ],
        onClose: () => done(out),
      });
      d.open();
    });
  }

  // ---- commands ---------------------------------------------------------------------------------------------------
  const whyLook = () => (!o.shown.peek() ? t("only in the Character workshop") : t("no character is chosen"));
  const live = (extra: () => boolean = () => true) => () => inWs() && extra();
  const list_: Command[] = [
    { id: "avatar.pick", title: t("Choose a character"), group: GROUP, enabled: live(), why, run: (id) => (typeof id === "string" && list.peek().some((c) => c.id === id) ? (choose(id), true) : false) },
    { id: "avatar.create", title: t("Make a new character"), group: GROUP, keys: ["Shift+N"], enabled: live(), why, run: () => create() },
    { id: "avatar.duplicate", title: t("Copy the character"), group: GROUP, keys: ["Shift+D"], enabled: live(() => !!chosen()), why, run: () => duplicate() },
    { id: "avatar.rename", title: t("Rename the character"), group: GROUP, keys: ["F2"], enabled: live(writable), why, run: (name) => rename(typeof name === "string" ? name : undefined) },
    { id: "avatar.delete", title: t("Delete the character"), group: GROUP, keys: ["Shift+Delete"], enabled: live(writable), why, run: (sure) => remove(sure === true) },
    { id: "avatar.import", title: t("Import a .charakit file"), group: GROUP, keys: ["Shift+I"], enabled: live(), why, run: (file) => importKit(file instanceof Blob ? file : undefined) },
    { id: "avatar.step", title: t("See a step"), group: GROUP, enabled: live(() => !!chosen()), why: whyLook, run: (p) => goStep(p) },
    { id: "avatar.stepPrev", title: t("See the previous step"), group: GROUP, keys: ["Shift+ArrowLeft"], enabled: live(() => !!chosen()), why: whyLook, run: () => stepBy(-1) },
    { id: "avatar.stepNext", title: t("See the next step (up to the step now)"), group: GROUP, keys: ["Shift+ArrowRight"], enabled: live(() => !!chosen()), why: whyLook, run: () => stepBy(1) },
    {
      id: "avatar.ask",
      title: t("Ask the agent to do this step"),
      group: GROUP,
      keys: ["Shift+A"],
      enabled: live(() => !!chosen() && !running() && !reviewing() && stepOf(place()!).kinds.length > 0),
      why: () => why() ?? (running() ? t("the agent is on another job") : reviewing() ? t("this is a past step") : chosen() && !stepOf(place()!).kinds.length ? t("this step needs no agent") : undefined),
      run: (args) => askAgent(args),
    },
    {
      id: "avatar.remake",
      title: t("Go back to the step on show"),
      group: GROUP,
      keys: ["Shift+R"],
      enabled: live(() => writable() && reviewing() && view() !== "finished"),
      why: () => why() ?? t("open a past step to go back to it"),
      run: (args) => remake(args),
    },
    {
      id: "avatar.review",
      title: t("Go on to Test run", "command"),
      group: GROUP,
      keys: ["Shift+C"],
      enabled: live(() => writable() && place() === "expressions" && !reviewing()),
      why: () => why() ?? t("only from the Expressions step"),
      run: () => review(),
    },
    { id: "avatar.finish", title: t("Finish the character"), group: GROUP, keys: ["Shift+F"], enabled: live(() => writable() && (place() === "review" || place() === "finished" && wizard.pendingVersion()) && !reviewing() && !wizard.gate("finish")), why: () => why() ?? wizard.gate("finish") ?? t("only in the Test run step"), run: (sure) => finish(sure === true) },
    {
      id: "avatar.exportVrm",
      title: t("Export VRM"),
      group: GROUP,
      keys: ["Shift+E"],
      enabled: live(() => place() === "finished" && hasAuthor()),
      why: () => why() ?? (place() !== "finished" ? t("only when the character is finished") : !info() ? t("VRM details are loading") : t("Author in VRM details is needed")),
      run: () => exportFile("vrm"),
    },
    { id: "avatar.exportKit", title: t("Export a .charakit file"), group: GROUP, keys: ["Shift+K"], enabled: live(() => !!chosen()), why, run: () => exportFile("charakit") },
  ];
  commands.add(...list_);
  offer("avatar.pick", () => list.peek().map((c) => ({ label: [c.name, placeName(placeOf(c)), apart(c)].filter(Boolean).join(" · "), args: c.id })));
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
  text(count, () => (loaded() ? tn("{n} character", "{n} characters", list().length) : t("Loading…")));
  const tools = h(
    "div",
    { data: { hook: "avatar-tools" }, class: "av-tools", role: "toolbar", "aria-label": t("Add a character") },
    button({ variant: "secondary", size: "sm", cmd: "avatar.create", attrs: { title: t("Make a new character (Shift+N)") } }, icon("plus"), t("New")),
    button({ variant: "outline", size: "sm", cmd: "avatar.import", attrs: { title: t("Import a .charakit file (Shift+I)") } }, t("Import .charakit")),
  );
  // What is done to the chosen character, beside the count.
  const act = (cmd: string, name: IconName, label: string, key: string) => button({ variant: "bare", cmd, label, attrs: { class: TOOL, title: t("{label} the chosen character ({key})", { label, key }) } }, icon(name));
  const chosenTools = h(
    "div",
    { data: { hook: "avatar-tools" }, class: "av-tools", role: "toolbar", "aria-label": t("Chosen character") },
    act("avatar.duplicate", "copy", t("Copy", "character"), "Shift+D"),
    act("avatar.rename", "pencil", t("Rename"), "F2"),
    act("avatar.delete", "trash", t("Delete"), "Shift+Delete"),
  );
  const toolButtons = [tools, chosenTools].flatMap((t) => [...t.querySelectorAll<HTMLButtonElement>("button")]);
  const rows = h("div", { class: "av-list", role: "group", "aria-label": t("The project's characters") });
  const broken = h("p", { class: "av-empty", role: "alert", hidden: true });
  o.browser.replaceChildren(tools, h("div", { class: "av-head" }, count, chosenTools), broken, rows, picker);

  const row = (c: Character) => {
    const thumb = h("span", { data: { hook: "avatar-thumb" }, class: "av-thumb", "aria-hidden": "true" });
    const name = h("span", { data: { hook: "avatar-name" }, class: "av-name" });
    const step = h("span", { data: { hook: "avatar-step" }, class: "av-step" });
    const twin = h("span", { data: { hook: "avatar-twin" }, class: "av-step" });
    const state = h("span", { data: { hook: "avatar-state" }, class: "av-state" });
    const b = button({ variant: "bare", cmd: "avatar.pick", args: c.id, attrs: { class: "av-row", data: { avatar: c.id } } }, thumb, h("span", { class: "av-text" }, name, step, twin, state));
    (b as HTMLButtonElement & { _parts?: unknown })._parts = { thumb, name, step, twin, state };
    fill(b, c);
    return b;
  };
  function fill(b: HTMLButtonElement, c: Character) {
    const p = (b as HTMLButtonElement & { _parts: { thumb: HTMLElement; name: HTMLElement; step: HTMLElement; twin: HTMLElement; state: HTMLElement } })._parts;
    if (p.name.textContent !== c.name) p.name.textContent = c.name;
    const s = placeName(placeOf(c));
    if (p.step.textContent !== s) p.step.textContent = s;
    put(p.twin, apart(c));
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
    put(broken, f ? t("Could not load the list: {f}", { f }) : "");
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
            "group inline-flex h-8 flex-none cursor-pointer items-center gap-1.5 rounded-pill border-0 bg-transparent px-1.5 font-sans text-sm whitespace-nowrap text-fg hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:bg-transparent disabled:text-off aria-pressed:bg-tint aria-pressed:text-accent",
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
      // Where the eight words do not fit (fit(), below), or beside the lock's words, only the step on view keeps its word
      // on screen; the others keep it as their name.
      h("span", { data: { hook: "avatar-step-label" }, class: "av-label in-data-[tight]:group-aria-[pressed=false]:sr-only in-data-[locked]:group-aria-[pressed=false]:sr-only" }, s.label),
    );
    stepButtons.set(s.id, b);
    strip.append(h("li", null, b));
  }
  const lockNote = h("span", { class: "flex-none pr-2 text-xs whitespace-nowrap text-dim", hidden: true }, t("The agent is working: look, nothing can be changed"));
  const nav = h(
    "nav",
    { class: "av-steps pointer-events-none absolute inset-x-2 top-2 flex justify-center", "aria-label": t("The character's steps"), hidden: true, data: { ui: "avatar-steps" } },
    h("div", { class: "pointer-events-auto flex max-w-full items-center gap-2 rounded-pill border border-line bg-panel p-1 shadow-float" }, strip, lockNote),
  );
  /** The words show only where all eight entries fit: measured, since a language's words are longer than another's. */
  function fit() {
    if (!nav.clientWidth) return;
    nav.removeAttribute("data-tight");
    nav.toggleAttribute("data-tight", strip.scrollWidth > strip.clientWidth + 1);
  }
  new ResizeObserver(fit).observe(nav);
  const comparing = signal<"head" | "body" | null>(null);
  const frameTitle = h("strong", { class: "av-frame-title" });
  const frameHead = h("div", { class: "flex items-center justify-between gap-3" }, frameTitle);
  // Said when it changes: Shift+Z and a past step change the stage, and nothing else tells a screen reader.
  const frameNote = h("p", { data: { hook: "avatar-frame-note" }, class: "av-frame-note", "aria-live": "polite" });
  const frame = h("section", { class: "av-frame", "aria-label": t("The step's frame"), hidden: true, data: { ui: "avatar-frame" } }, frameHead, last.states, frameNote);
  const start = startCards();
  o.viewport.append(nav, frame, start);
  // What lies above the frame at any height of it (avatar.css): its words take one line or two.
  new ResizeObserver(() => o.viewport.style.setProperty("--av-frame-high", `${frame.offsetHeight}px`)).observe(frame);
  o.stage.cover("top", nav);
  o.stage.cover("foot", frame);
  effect(() => {
    const on = o.shown(),
      none = loaded() && !list().length;
    nav.hidden = !on || !chosen();
    // Messages come up below the steps, not over them (.st-toasts).
    document.documentElement.style.setProperty("--st-stage-top", nav.hidden ? "0px" : "50px");
    // What the step is and asks for is in Bước; the frame holds the step's own tools and what is on the stage. Before
    // the first read it says that the list is on its way; when that read fails, the browser says why.
    frame.hidden = !on || none || !!comparing() || (!chosen() && !!failure());
    // The card pressed goes away: the keyboard goes on from the character it made, not from the top of the page.
    const left = on && !none && start.contains(document.activeElement);
    start.hidden = !on || !none;
    // Its row is made by another effect of this frame, before or after this one.
    if (left) queueMicrotask(() => rows.querySelector("button")?.focus());
  });
  effect(() => {
    const now = place(),
      v = view(),
      lock = locked();
    lockNote.hidden = !lock;
    nav.toggleAttribute("data-locked", lock);
    for (const [p, b] of stepButtons) {
      const at = now ? placeIndex(p) : -1;
      const passed = !!now && at < placeIndex(now),
        current = p === now,
        ahead = !now || at > placeIndex(now);
      b.dataset.state = current ? "current" : passed ? "done" : "ahead";
      b.disabled = ahead;
      const title = ahead ? t("A step to come") : current ? t("The step now") : t("A past step: click to look back");
      if (b.title !== title) b.title = title;
      if (current) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      const on = String(p === v);
      if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
    }
    fit();
  });
  effect(() => {
    const v = view();
    if (!chosen() || !v) {
      put(frameTitle, t("Loading the character…"));
      put(frameNote, "");
      return;
    }
    put(frameTitle, placeName(v));
    const other = last.look();
    put(frameNote, other ? (other.side === "after" ? t("As it was before the agent's last job. Look only.") : t("As the agent's last job left it. Look only.")) : reviewing() ? t("You are looking back at a past step.") : locked() ? t("The agent is working on this character.") : v === "proportion" ? PROPORTION_NOTE : withTools.has(v) || o.stage.has(v) ? "" : t("This step's tools are still being made; the stage shows a placeholder."));
  });

  // ---- inspector: Bước --------------------------------------------------------------------------------------------
  const stepHead = h("h3", { class: "av-pane-title" });
  const stepState = h("span", { class: "flex-none rounded-pill bg-inset px-2 py-0.5 text-xs text-dim data-[state=current]:bg-tint data-[state=current]:text-accent" });
  const stepDoes = h("p");
  const stepDone = h("p", { class: "av-muted" });
  const stepSame = h("p", { class: "m-0 rounded-md bg-inset px-3 py-2 text-sm", data: { hook: "avatar-same" } });
  const featuresBox = textarea({ rows: 4, maxLength: 2000, class: "av-features", data: { field: "features" } });
  const featuresField = field({ label: t("Features to keep"), control: featuresBox, hint: t("{n} characters at most.", { n: int(2000) }) });
  let featuresSaved: Promise<boolean> = Promise.resolve(true);
  featuresBox.addEventListener("change", () => { featuresSaved = saveFeatures(featuresBox.value); });
  effect(() => {
    const v = features();
    if (document.activeElement !== featuresBox && featuresBox.value !== v) featuresBox.value = v;
  });
  // Inputs some kinds take, filled here until A5-A7 bring their own controls (the part to regenerate is step 3's, A4).
  const redo = flow.again("expressions-redo", { label: t("What to change in the expressions"), placeholder: t("For example: smile more clearly") });
  askInput["expressions-redo"] = redo.input;
  const agentButtons = h("div", { class: "av-actions " + WRAP, role: "group", "aria-label": t("Ask the agent") });
  const flowButtons = h("div", { class: "flex gap-2 [&>*]:min-w-0 [&>*]:flex-1 " + WRAP, role: "group", "aria-label": t("Change step") });
  // It undoes the steps after: never the main button of a page one only looks back on.
  const remakeButton = button({ variant: "outline", cmd: "avatar.remake" }, t("Go back to this step"));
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
    h("div", { data: { hook: "avatar-pane" }, class: "av-pane" }, head, stepSame, last.line, stepDoes, stepDone, roadmap, stepTools, featuresField.root, redo.root, flow.freePanel, freeAsk, doing),
  );
  // Round A4: steps 1-3 (Nguồn, Ảnh, Kiểm mesh).
  const reference = referencePicture({ shown: o.shown, chosen, view, pictures, stage: o.stage, viewport: o.viewport });
  frameHead.append(reference.buttons);
  const early = steps13({ api, reference, pictures, last, shown: o.shown, chosen, place, view, locked, reviewing, request, frame, stepTools, stage: o.stage, askInput, askGate, withTools, again: flow.again, toast: o.toast, note, refresh });
  effect(() => {
    const v = view(),
      now = place(),
      c = chosen(),
      lock = locked(),
      busy = running();
    if (!c || !v || !now) {
      for (const el of [stepHead, stepState, stepSame, stepDoes, stepDone]) put(el, "");
    } else {
      const s = stepOf(v);
      put(stepHead, placeName(v));
      put(stepState, v !== now ? t("Looking back") : lock ? t("The agent is working") : t("The step now"));
      stepState.dataset.state = v === now ? "current" : "review";
      // What the last job had to make again and left as it was, at the step it led to, until the next job.
      const e = c.job ? undefined : c.ended?.[0];
      put(stepSame, e?.same?.length && v === now && v === (e.to ?? kindOf(e.kind).to ?? kindOf(e.kind).from) ? t("The agent's last job is done, but this came back as it was before: {names}.", { names: sameNames(e.same) }) : "");
      put(stepDoes, s.does);
      put(stepDone, s.n && s.done ? t("To go on: {done}", { done: s.done }) : "");
    }
    const here = !!c && v === now;
    // The kit asks for the features once there is a source picture.
    featuresField.root.hidden = !c || v !== "source" || !early.hasSource();
    featuresBox.disabled = lock || !here;
    put(featuresField.hint!, featuresBox.disabled ? t("{n} characters at most.", { n: int(2000) }) : keyText(t("{n} characters at most. Saved when you leave the field; Ctrl+Z to undo.", { n: int(2000) })));
    redo.root.hidden = !here || now !== "expressions";
    flow.freePanel.hidden = !here || now !== "finished";
    // One main button a step: the user's own step forward where there is one, else the first request that can be made.
    const flows: [string, string, string][] = here && now === "expressions" ? [["avatar.review", t("Go on to Test run"), "Shift+C"]] : here && now === "images" && early.ownMeshes() ? [["avatar.toMeshes", t("Go on to Meshes"), "Shift+Y"]] : here && now === "review" ? [["avatar.finish", t("Finish"), "Shift+F"]] : here && now === "finished" ? [["avatar.exportVrm", t("Export VRM"), "Shift+E"], ["avatar.exportKit", t("Export .charakit"), "Shift+K"]] : [];
    const kinds = here ? stepOf(now!).kinds.filter((k) => !askGate[k]?.().hidden) : [];
    const main = flows.length ? null : kinds[0];
    keyed(agentButtons, kinds, (k) => k + (k === main), (k) => button({ variant: k === main ? "default" : "outline", cmd: "avatar.ask", args: k, attrs: { data: { ask: k }, title: kindOf(k).makes } }, t("Ask the agent: {title}", { title: kindOf(k).title })));
    for (const b of agentButtons.querySelectorAll<HTMLButtonElement>("button")) {
      const k = b.dataset.ask as KindId,
        g = { ...askGate[k]?.(), why: askGate[k]?.().why || wizard.gate(k) };
      b.disabled = busy || !!g?.why;
      const words = g?.label ?? t("Ask the agent: {title}", { title: kindOf(k).title }),
        title = g?.why ? t("{makes} Not possible yet: {why}.", { makes: kindOf(k).makes, why: g.why }) : kindOf(k).makes;
      if (b.textContent !== words) b.textContent = words;
      if (b.title !== title) b.title = title;
    }
    keyed(flowButtons, flows, (f) => f[0], ([cmd, words, key]) => button({ variant: cmd === "avatar.exportKit" ? "outline" : "default", cmd, attrs: { title: `${words} (${key})` } }, words));
    // Off while locked; Xuất VRM also while Thông tin VRM names no author, with the reason as the title (U0.5).
    const author = hasAuthor();
    for (const b of flowButtons.querySelectorAll<HTMLButtonElement>("button")) {
      const [, words, key] = flows.find((f) => f[0] === b.dataset.cmd)!;
      const noAuthor = b.dataset.cmd === "avatar.exportVrm" && !author;
      const own = b.dataset.cmd === "avatar.toMeshes" && early.ownMeshes();
      const noFiles = !!own && !own.ready;
      const title = noAuthor && !lock ? t("{words}: fill in Author in VRM details first", { words }) : noFiles ? t("{words}: choose the head and body files first", { words }) : `${words} (${key})`;
      const wait = b.dataset.cmd === "avatar.finish" ? wizard.gate("finish") : b.dataset.cmd === "avatar.review" ? wizard.gate("review") : own ? wizard.gate("toMeshes") : "";
      b.disabled = lock || noAuthor || noFiles || !!wait;
      if (b.title !== (wait || title)) b.title = wait || title;
    }
    remakeButton.hidden = !c || v === now || v === "finished";
    remakeButton.disabled = lock;
    const back = lock ? t("The agent is working: wait for it, or stop the job") : t("Go back to the step on show (Shift+R)");
    if (remakeButton.title !== back) remakeButton.title = back;
    // The note speaks for the first request on offer; while the agent works here, its progress is there instead.
    const first = kinds[0],
      off = first && (askGate[first]?.().why || wizard.gate(first)),
      wait = here && (now === "review" ? wizard.gate("finish") : now === "expressions" ? wizard.gate("review") : now === "images" && early.ownMeshes() ? wizard.gate("toMeshes") : "");

    put(doNote, wait || (lock ? "" : !remakeButton.hidden ? t("The work after this step goes for good. It can also be done on a copy.") : !first ? "" : busy ? t("The agent is working on {characterId}: one job at a time.", { characterId: nameOf(request()!.characterId) }) : off ? t("Not possible yet: {off}.", { off }) : kindOf(first).makes));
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
    for (const el of [stepSame, stepDoes, stepDone]) el.hidden = !el.textContent;
    // What cannot be done while the agent works here gives its place to the progress.
    agentButtons.hidden = lock || !agentButtons.childElementCount;
    flowButtons.hidden = lock || !flowButtons.childElementCount;
  });

  // ---- inspector: Thông tin VRM -----------------------------------------------------------------------------------
  const infoNote = h("p", { class: "av-muted" });
  const infoBoxes = new Map<keyof Info, HTMLInputElement | HTMLSelectElement>();
  const infoFields: HTMLElement[] = [];
  let nameError: (words: string | null) => void = () => {};
  for (const [key, words] of INFO_TEXT) {
    const box = input({ maxLength: key === "name" ? 200 : 2000, data: { info: key } });
    const f = field({ label: words, control: box });
    if (key === "name") nameError = f.error;
    box.addEventListener("change", () => {
      const c = chosen();
      const wrong = key === "name" && c && wrongName(c, box.value.trim());
      f.error(wrong || null);
      if (!wrong) void saveInfo(key, box.value);
    });
    infoBoxes.set(key, box);
    infoFields.push(f.root);
  }
  for (const [key, words] of INFO_SELECT) {
    const sel = h("select", { class: "ui-select-el", data: { info: key } }, INFO_CHOICES[key].map(([v, w]) => h("option", { value: v }, w)));
    sel.addEventListener("change", () => void saveInfo(key, sel.value));
    infoBoxes.set(key, sel);
    infoFields.push(field({ label: words, control: sel }).root);
  }
  o.panes.info.replaceChildren(h("div", { data: { hook: "avatar-pane" }, class: "av-pane" }, h("h3", { class: "av-pane-title" }, t("VRM details")), infoNote, ...infoFields));
  effect(() => {
    const i = info(),
      lock = locked();
    put(infoNote, !chosen() ? t("Choose a character to fill in its VRM details.") : !i ? t("Loading the details…") : lock ? t("The agent is working on this character: locked for now.") : keyText(t("Written into the VRM on export. Saved when you leave the field; Ctrl+Z to undo.")));
    if (!i) nameError(null);
    for (const [k, box] of infoBoxes) {
      const v = i ? String(i[k]) : "";
      // A name that was refused stays, with the reason under it, to be corrected.
      if (document.activeElement !== box && box.value !== v && !box.hasAttribute("aria-invalid")) box.value = v;
      box.disabled = !i || lock;
    }
  });

  // ---- dock: Tiến trình --------------------------------------------------------------------------------------------
  const reqTitle = h("strong");
  const reqStage = h("span", { class: "av-muted", data: { hook: "request-stage" } });
  const reqBar = progress(t("The agent's progress"), 100);
  const reqSteps = h("ol", { data: { hook: "request-steps" }, class: "av-worklist" });
  const reqLine = h("p", { data: { hook: "request-line" }, class: "av-muted av-line" });
  const reqNotice = flow.notice(false);
  const none = h("p", { class: "av-muted" }, t("The agent has no job."));
  const current = h("div", { data: { hook: "request-now" }, class: "av-current", hidden: true }, h("div", { data: { hook: "request-head" }, class: "av-current-head" }, reqTitle, reqStage), reqBar.root, reqSteps, reqLine, reqNotice);
  const logList = h("ol", { class: "av-log", "aria-label": t("Log") });
  const noLog = h("p", { class: "av-muted", data: { hook: "log-none" } }, t("Nothing yet. What you and the agent do here is listed until the page reloads."));
  o.panes.progress.replaceChildren(
    h("div", { class: "av-progress" }, h("section", { class: "av-col", "aria-label": t("The agent's job") }, h("h3", { class: "av-pane-title" }, t("Job now")), none, current), h("section", { class: "av-col", "aria-label": t("Log") }, h("h3", { class: "av-pane-title" }, t("Log")), noLog, logList)),
  );
  effect(() => {
    const r = request();
    none.hidden = !!r;
    current.hidden = !r;
    if (!r) return;
    const said = `${kindOf(r.kind).title} · ${nameOf(r.characterId)}`;
    if (reqTitle.textContent !== said) reqTitle.textContent = said;
    const stage = r.stale ? STALE_WORDS : STAGE_WORDS[r.stage];
    if (reqStage.textContent !== stage) reqStage.textContent = stage;
    reqBar.set(Math.round(r.progress * 100));
    keyed(reqSteps, workList(r).map((s, i) => ({ s, i })), (x) => r.id + ":" + x.i, (x) => h("li", { data: { i: x.i } }, h("span", { class: "av-mark", "aria-hidden": "true" }), h("span", null, x.s)), (li, x) => {
      const state = x.i < r.index ? "done" : x.i === r.index ? "now" : "todo";
      if (li.dataset.state !== state) {
        li.dataset.state = state;
        li.querySelector(".av-mark")!.textContent = state === "done" ? "✓" : state === "now" ? "▸" : "·";
        li.setAttribute("aria-label", `${x.s}: ${state === "done" ? t("done") : state === "now" ? t("working") : t("not started")}`);
      }
    });
    if (reqLine.textContent !== r.line) reqLine.textContent = r.line;
  });
  effect(() => {
    noLog.hidden = log().length > 0;
    keyed(logList, log(), (l) => String(l.n), (l) => h("li", null, h("time", null, l.at), " ", l.text));
  });
  // Round A5: step 4 Tỉ lệ.
  const proportion = proportionStep({ api, chosen, place, view, locked, comparing, frameReview: o.frameReview, shown: o.shown, stage: o.stage, viewport: o.viewport, tools: stepTools, frame, toast: o.toast, note });
  reference.assembly(proportion.measurement);

  // Steps 5-7 and Đã xong (round A6): the VRM on the stage and its tools.
  // The gaze is not set on a figure that is only looked at.
  const past = computed(() => reviewing() || !!last.look());
  const late = lateSteps({ api, shown: o.shown, chosen, view, place, locked, reviewing: past, info, stage: o.stage, slots: { frame, stepTools }, toast: o.toast, note }, reference, last);

  const wizard = characterWizard({
    api, chosenId, updatedAt: computed(() => chosen()?.updatedAt ?? null), place, view, request, shown: o.shown, viewport: o.viewport, pane: o.panes.step, nav, frame, start,
    create, remake: from => remake({ from }), ask: confirmDialog, toast: o.toast, refresh, goStep, now: last.now, notice: flow.notice(true),
    picture: o.reviewPicture && (() => proportion.capture(o.reviewPicture!)), openVersion: o.openVersion,
    displaying: (id, at, final) => !last.look.peek() && !o.stage.info().loading && (final
      ? (view.peek() === "review" || view.peek() === "finished") && late.displaying(id, at)
      : view.peek() === "proportion" && proportion.displaying(id, at)),
    flush: async () => { await early.ready(); await early.flush(); await featuresSaved; await infoSaves; await proportion.settled(); },
  });

  effect(() => comparing.set(wizard.comparing()));

  // ---- __studio.avatar ---------------------------------------------------------------------------------------------
  return {
    get shown() {
      return o.shown.peek();
    },
    api,
    wizard,
    refresh,
    /** Choose a character on the list; false for one that is not there. */
    choose: (id: string) => list.peek().some((c) => c.id === id) && (choose(id), true),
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
    /** Where what the step shows lies on the page. */
    figure: () => o.stage.figure(),
    /** Where the steps' tools go (A4-A6). */
    slots: { frame, stepTools },
    /** Step 4 Tỉ lệ: its state, gizmo handles and parts on the page. */
    proportion,
    /** Steps 1-3 (A4): the early data on view, the open image, the marks, the meshes; flush() sends what waits. */
    early: { state: early.state, flush: early.flush },
    /** Steps 5-7 and Đã xong: the tools' values and the figure in numbers. */
    late,
    /** The approved picture beside the model: whether it is on, the picture, and the side it is of. */
    beside: reference.state,
    /** The agent's last job: whether it can be taken back, and which state is on view. */
    lastJob: last.state,
    /** Round A7: the free request's inputs (kind of change, words, picture). */
    free: flow.freeState,
  };
}
