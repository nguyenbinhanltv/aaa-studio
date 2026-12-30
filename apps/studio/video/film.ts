// "Record video": the window that takes a film of the clip on the bar, or of several (record.ts). Three views in one place: what to take,
// with how large the file will be; the film being taken, with Stop; and the film to look at and to save. The page loads this
// with the first film.
import { bare } from "../../api/clip-name";
import { num, SaidError, t, tn } from "../lang";
import { clipTitle } from "../motion";
import { trial } from "../motions/trying";
import type { Timeline } from "../mount/parts";
import { fpsOf, type Clip } from "../timeline";
import { button, offWhy } from "../ui/button";
import { commands } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { field, input } from "../ui/field";
import { lockWhileBusy, taskBar } from "../ui/progress";
import { select } from "../ui/select";
import { effect } from "../ui/store";
import { busy, busyWhy, startTask, type Task } from "../ui/tasks";
import { checkbox } from "../ui/toggle";
import { canHear, RATE } from "./codec";
import { measure, record, SIZES, stepsOf, TOLD_FROM, type Film, type FilmHost, type Ground, type Quality, type SizeId } from "./record";
import { framesOf, lastFrame, type Take } from "./takes";

/** Chosen last, for the next film of this page. */
const chosen: Omit<Film, "takes"> = { size: "1920x1080", quality: "full", ground: "stage", sound: true };
/** Once round the character in one of these (seconds). */
const TURNS = [4, 6, 8, 12];
/** The stage tells one size at a time, also when a window closes and the next one opens at once. */
let sized: Promise<void> = Promise.resolve();

const slug = (s: string) => bare(s).replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "") || "clip";
const megabytes = (bytes: number) => num(bytes / 1e6, { maximumFractionDigits: 1 });
const seconds = (frames: number) => num(frames / RATE, { maximumFractionDigits: 1 });

export function filmWindow(o: FilmHost & { item(): string; look(): string; hidden(): number; tl: Pick<Timeline, "list"> }) {
  const clip = o.tl.current;
  if (!clip) return;
  // The editor's clip exists only until Back, Keep or a workspace change.
  // A film of several clips uses the saved list, which never includes the draft.
  const edit = trial.peek()?.row.edit;
  const draft = edit?.id === clip.name ? edit : null;
  const fps = fpsOf(clip),
    last = lastFrame(clip),
    held = o.tl.stopped ? Math.round((o.tl.at().t ?? 0) * fps) : 0;
  let task: Task | null = null,
    taken: { url: string; name: string } | null = null,
    sizing = new AbortController(),
    telling: Task | null = null;
  /** This browser can make the sound. */
  let able = true;
  /** No other job has the stage. The film may be asked for while the stage tells the size: it begins right after. */
  const free = () => !busy() || busy() === telling;

  // ---- What to take -------------------------------------------------------------------------------------------------
  const range = select({
    options: [
      { value: "whole", label: t("The whole clip") },
      { value: "part", label: t("From one frame to another") },
      { value: "several", label: t("Several clips, one after another") },
    ],
    onChange: draw,
  });
  const box = (value: number) => input({ type: "number", class: "tabular-nums", min: "0", max: String(last), step: "1", value: String(value), on: { change: draw } });
  // From the frame the stage is held on, when the clip goes on after it.
  const from = box(held < last ? held : 0),
    to = box(last);
  const part = h("div", { class: "grid grid-cols-2 gap-4" }, field({ label: t("From frame"), control: from }).root, field({ label: t("To frame"), control: to }).root);
  const several = clipBoxes(o.tl.list(), clip.name, draw);
  const camera = select({
    options: [{ value: "", label: t("As on the stage") }, ...TURNS.map((n) => ({ value: String(n), label: t("Once round in {n} s", { n }) }))],
    value: String(chosen.turn ?? ""),
    onChange: (v) => ((chosen.turn = Number(v) || undefined), draw()),
  });
  const ground = select({
    options: [
      { value: "stage", label: t("As on the stage") },
      { value: "black", label: t("Black") },
      { value: "green", label: t("Green, to cut the figure out") },
    ],
    value: chosen.ground,
    onChange: (v) => ((chosen.ground = v as Ground), draw()),
  });
  const size = select({
    options: Object.entries(SIZES).map(([value, { width, height }]) => ({ value, label: height > width ? t("{width} × {height}, upright", { width, height }) : `${width} × ${height}` })),
    value: chosen.size,
    onChange: (v) => ((chosen.size = v as SizeId), draw()),
  });
  const quality = select({
    options: [
      { value: "full", label: t("Full") },
      { value: "phone", label: t("For a phone: a smaller file") },
    ],
    value: chosen.quality,
    onChange: (v) => ((chosen.quality = v as Quality), draw()),
  });
  const sound = o.listen && checkbox({ checked: chosen.sound, attrs: { data: { hook: "film-sound" } }, onChange: (on) => ((chosen.sound = on), draw()) });
  if (sound)
    void canHear().then((can) => {
      if (can) return;
      offWhy(sound.root, t("This browser cannot make the sound of a film. Chrome and Edge on Windows and macOS can."));
      sound.set((able = false));
      draw();
    });
  const about = h("p", { class: "m-0 text-sm text-dim tabular-nums", role: "status", data: { hook: "film-estimate" } });
  // The film is what the stage shows, also while that is not the model's own look.
  const look = o.look(),
    hidden = o.hidden();
  const form = h(
    "div",
    { class: "grid gap-4 [&_.ui-select]:w-full [&_.ui-select]:max-w-full [&_select]:w-full [&_select]:max-w-full" },
    field({ label: t("Range"), control: range.select }).root,
    part,
    several.root,
    h("div", { class: "grid grid-cols-2 gap-4" }, field({ label: t("Camera"), control: camera.select }).root, field({ label: t("Background"), control: ground.select }).root),
    h("div", { class: "grid grid-cols-2 gap-4" }, field({ label: t("Size"), control: size.select }).root, field({ label: t("Quality"), control: quality.select }).root),
    sound &&
      h(
        "div",
        { class: "grid gap-1" },
        h("label", { class: "flex min-h-7 w-fit cursor-pointer items-center gap-2 text-sm font-semibold" }, sound.root, t("With the clip's sound")),
        h("p", { class: "m-0 text-sm text-dim" }, t("The clip plays once at its own speed for it, and nothing comes from the speakers.")),
      ),
    look && h("p", { class: "m-0 text-sm", data: { hook: "film-mode" } }, t("The film shows the model as it stands now: {mode}. For its own materials, turn that button on the picture off first.", { mode: look })),
    hidden > 0 &&
      h("p", { class: "m-0 text-sm", data: { hook: "film-hidden" } }, tn("{n} part of the model is hidden, and the film does not show it. For the whole model, press Show all on the picture first.", "{n} parts of the model are hidden, and the film does not show them. For the whole model, press Show all on the picture first.", hidden)),
    about,
  );
  const film = (takes: Take[]): Film => ({ takes, ...chosen, sound: !!sound && able && chosen.sound });
  /** What is chosen; of a part the frames, each in the clip and the last one after the first. */
  function asked(): Take[] {
    if (range.select.value === "several") return several.chosen().map((c) => ({ clip: c, from: 0, to: lastFrame(c) }));
    if (range.select.value === "whole") return [{ clip: clip!, from: 0, to: last }];
    const frame = (box: HTMLInputElement, least: number, most: number, otherwise: number) => {
      const v = Math.round(box.value === "" ? otherwise : Number(box.value));
      return Math.max(least, Math.min(most, v));
    };
    const a = frame(from, 0, Math.max(0, last - 1), 0);
    return [{ clip: clip!, from: a, to: frame(to, Math.min(last, a + 1), last, last) }];
  }
  const expired = () => draft && range.select.value !== "several" && trial()?.row.edit !== draft;
  const reason = () => expired() ? t("This draft has closed. Close this window and choose a clip again.") : undefined;
  function draw() {
    part.hidden = range.select.value !== "part";
    if (several.root.hidden !== (range.select.value !== "several")) {
      several.root.hidden = !several.root.hidden;
      several.root.querySelector('[aria-checked="true"]:last-of-type')?.scrollIntoView({ block: "nearest" });
    }
    const takes = asked(),
      wanted = film(takes),
      n = takes.length && framesOf(wanted);
    if (!part.hidden) (from.value = String(takes[0].from)), (to.value = String(takes[0].to));
    const s = seconds(n);
    const why = reason() ?? (!n && t("Choose at least one clip"));
    about.textContent = why || t("{s} s", { s });
    offWhy(start, why);
    // The stage tells the size, about a second after the choice: a job of its own, so that nothing else takes the stage. Only
    // the last choice counts, one after another, and after a job that began elsewhere, an agent's.
    sizing.abort();
    const { signal } = (sizing = new AbortController());
    if (why) return;
    sized = sized.then(async () => {
      while (!signal.aborted && busy.peek() && busy.peek() !== task) await new Promise(requestAnimationFrame);
      if (signal.aborted) return;
      const mine = (telling = startTask(t("Measure the film's size"), Math.min(n, TOLD_FROM)));
      signal.addEventListener("abort", mine.cancel);
      const bytes = await measure(o, wanted, mine).catch((e) => console.warn("film size:", e));
      mine.end();
      if (bytes && !signal.aborted) about.textContent = t("{s} s, about {mb} MB", { s, mb: megabytes(bytes) });
    });
  }

  // ---- The film being taken, and the film ----------------------------------------------------------------------------
  const taking = h("div", { class: "grid gap-4", hidden: true }),
    video = h("video", { class: "mx-auto block h-auto max-h-[60vh] w-auto max-w-full rounded-lg", controls: true, playsinline: true, loop: true, "aria-label": t("The film") }),
    facts = h("p", { class: "m-0 text-sm text-dim tabular-nums", role: "status", data: { hook: "film-facts" } }),
    seen = h("div", { class: "grid gap-3", hidden: true }, video, facts);
  video.muted = true;

  const cancel = button({ variant: "outline", onClick: () => d.close() }, t("Cancel")),
    start = button({ cmd: "video.record" }, t("Record")),
    again = button({ variant: "outline", cmd: "video.open" }, t("Record again")),
    save = button({ cmd: "video.save" }, t("Save"));
  const d = dialog({
    title: t("Record video"),
    name: "film",
    description: `${o.item()} · ${clipTitle(clip)}`,
    body: [form, taking, seen],
    footer: [cancel, start, again, save],
    // While it is taken the first Esc or X stops it, as Stop does. A press beside the window neither stops nor drops a film.
    canClose: (beside) => (beside ? !task && !taken : !task || (task.cancel(), false)),
    onClose() {
      sizing.abort();
      forget();
      unwatch();
      locks();
      off();
      open = null;
    },
  });
  /** Which of the three shows, and the control the keyboard goes on from. */
  function show(view: "form" | "taking" | "seen") {
    form.hidden = cancel.hidden = start.hidden = view !== "form";
    taking.hidden = view !== "taking";
    seen.hidden = again.hidden = save.hidden = view !== "seen";
    // The film is there to be looked at: as large as the window lets it.
    d.content.classList.toggle("max-w-4xl", view === "seen");
    (view === "form" ? start : view === "seen" ? save : taking.querySelector("button"))?.focus();
  }
  /** The film goes, and the memory it took with it. */
  function forget() {
    if (taken) URL.revokeObjectURL(taken.url);
    taken = null;
    video.removeAttribute("src");
    video.load();
  }
  async function take() {
    const takes = asked(),
      wanted = film(takes),
      n = framesOf(wanted);
    if (!n) return null;
    task = startTask(t("Record video"), stepsOf(wanted));
    taking.replaceChildren(
      taskBar(task),
      h(
        "p",
        { class: "m-0 text-sm text-dim" },
        wanted.sound
          ? t("First the clip plays at its own speed for the sound, which you do not hear. Then the stage goes through the film frame by frame. Keep this page in front.")
          : t("The stage goes through the film frame by frame. Keep this page in front."),
      ),
    );
    show("taking");
    let made: Awaited<ReturnType<typeof record>> = null;
    try {
      await sized;
      if (!expired() && !task.signal.aborted) made = await record(o, wanted, task);
    } catch (e) {
      // In its own words it says nothing to a person; the console has them.
      if (e instanceof SaidError) throw e;
      console.error("film:", e);
      throw new SaidError(t("The film could not be made. Try a smaller size, or once more."));
    } finally {
      task.end();
      task = null;
      if (!made) show("form");
    }
    if (!made) return null;
    taken = { url: URL.createObjectURL(made.file), name: `${slug(o.item())}-${takes.length > 1 ? "clips" : slug(takes[0].clip.name)}.mp4` };
    video.src = taken.url;
    const { width, height } = SIZES[chosen.size];
    Object.assign(video, { width, height });
    facts.textContent = t("{s} s, {mb} MB, {width} × {height}", { s: seconds(n), mb: megabytes(made.file.size), width, height }) + (wanted.sound && !made.sounds ? ". " + t("Nothing sounds in it.") : "");
    show("seen");
    void video.play().catch(() => {});
    return { frames: n, bytes: made.file.size, sound: made.sounds };
  }
  const locks = lockWhileBusy(start, undefined, () => telling);
  const group = t("Testing");
  const off = commands.add(
    { id: "video.record", title: t("Record video"), group, enabled: () => !taken && !task && free() && !expired(), why: () => reason() ?? busyWhy(), run: take },
    { id: "video.save", title: t("Save the film just taken"), group, enabled: () => !!taken, why: () => t("no film was taken yet"), run: () => h("a", { href: taken!.url, download: taken!.name }).click() },
  );
  const unwatch = effect(() => {
    if (!expired()) return;
    task?.cancel();
    draw();
  });
  open = () => {
    forget();
    show("form");
  };
  show("form");
  d.open();
  draw();
}

/** The clips of the list to choose from, under their groups; a group's box takes all of it. `first` is chosen. */
function clipBoxes(list: Clip[], first: string, changed: () => void) {
  const picked = new Set([first]),
    rows = [] as (() => void)[];
  const row = (words: string, length: number, own: Clip[], strong = false) => {
    const box = checkbox({
      onChange(on) {
        for (const c of own) on ? picked.add(c.name) : picked.delete(c.name);
        for (const r of rows) r();
        changed();
      },
    });
    rows.push(() => {
      const n = own.filter((c) => picked.has(c.name)).length;
      box.set(n === own.length ? true : n > 0 && "mixed");
    });
    return h("label", { class: `flex min-h-7 cursor-pointer items-center gap-2 text-sm ${strong ? "font-semibold" : "pl-6"}` }, box.root, h("span", { class: "min-w-0 flex-1" }, words), h("span", { class: "text-dim tabular-nums" }, t("{s} s", { s: num(length, { maximumFractionDigits: 1 }) })));
  };
  const groups = new Map<string, Clip[]>();
  for (const c of list) groups.set(c.group ?? "", [...(groups.get(c.group ?? "") ?? []), c]);
  const root = h(
    "div",
    { class: "max-h-56 overflow-y-auto rounded-lg border border-line px-3 py-1", role: "group", "aria-label": t("Clips in the film"), data: { hook: "film-clips" }, hidden: true },
    [...groups].flatMap(([group, own]) => [...(group ? [row(group, own.reduce((s, c) => s + c.dur, 0), own, true)] : []), ...own.map((c) => row(clipTitle(c), c.dur, [c]))]),
  );
  for (const r of rows) r();
  return { root, chosen: () => list.filter((c) => picked.has(c.name)) };
}

/** The window that is open: back to what to take. */
let open: (() => void) | null = null;
export const openFilm: typeof filmWindow = (o) => (open ? open() : filmWindow(o));
