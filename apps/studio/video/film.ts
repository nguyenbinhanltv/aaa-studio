// "Record video": the window that takes a film of the clip on the bar (record.ts). Three views in one place: what to take,
// with how large the file will be; the film being taken, with Stop; and the film to look at and to save. The page loads this
// with the first film.
import { bare } from "../../api/clip-name";
import { num, SaidError, t } from "../lang";
import { clipTitle } from "../motion";
import type { Timeline } from "../mount/parts";
import { fpsOf } from "../timeline";
import { button } from "../ui/button";
import { commands } from "../ui/commands";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { field, input } from "../ui/field";
import { lockWhileBusy, taskBar } from "../ui/progress";
import { select } from "../ui/select";
import { busy, busyWhy, startTask, type Task } from "../ui/tasks";
import { RATE } from "./codec";
import { framesOf, lastFrame, measure, record, SIZES, TOLD_FROM, type FilmHost, type Quality, type SizeId } from "./record";

/** Chosen last, for the next film of this page. */
const chosen = { size: "1920x1080" as SizeId, quality: "full" as Quality };
/** The stage tells one size at a time, also when a window closes and the next one opens at once. */
let sized: Promise<void> = Promise.resolve();

const slug = (s: string) => bare(s).replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "") || "clip";
const megabytes = (bytes: number) => num(bytes / 1e6, { maximumFractionDigits: 1 });
const seconds = (frames: number) => num(frames / RATE, { maximumFractionDigits: 1 });

export function filmWindow(o: FilmHost & { item(): string; tl: Pick<Timeline, "stopped"> }) {
  const clip = o.tl.current;
  if (!clip) return;
  const fps = fpsOf(clip),
    last = lastFrame(clip),
    held = o.tl.stopped ? Math.round((o.tl.at().t ?? 0) * fps) : 0,
    name = `${slug(o.item())}-${slug(clip.name)}.mp4`;
  let task: Task | null = null,
    film: { url: string } | null = null,
    sizing = new AbortController(),
    telling: Task | null = null;
  /** No other job has the stage. The film may be asked for while the stage tells the size: it begins right after. */
  const free = () => !busy() || busy() === telling;

  // ---- What to take -------------------------------------------------------------------------------------------------
  const range = select({
    options: [
      { value: "whole", label: t("The whole clip") },
      { value: "part", label: t("From one frame to another") },
    ],
    onChange: draw,
  });
  const box = (value: number) => input({ type: "number", class: "tabular-nums", min: "0", max: String(last), step: "1", value: String(value), on: { change: draw } });
  // From the frame the stage is held on, when the clip goes on after it.
  const from = box(held < last ? held : 0),
    to = box(last);
  const part = h("div", { class: "grid grid-cols-2 gap-4" }, field({ label: t("From frame"), control: from }).root, field({ label: t("To frame"), control: to }).root);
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
  const about = h("p", { class: "m-0 text-sm text-dim tabular-nums", role: "status", data: { hook: "film-estimate" } });
  const form = h(
    "div",
    { class: "grid gap-4 [&_.ui-select]:w-full [&_.ui-select]:max-w-full [&_select]:w-full [&_select]:max-w-full" },
    field({ label: t("Range"), control: range.select }).root,
    part,
    h("div", { class: "grid grid-cols-2 gap-4" }, field({ label: t("Size"), control: size.select }).root, field({ label: t("Quality"), control: quality.select }).root),
    about,
  );
  /** The frames chosen, each in the clip and the last one after the first. */
  function asked() {
    if (range.select.value === "whole") return [0, last] as const;
    const frame = (box: HTMLInputElement, least: number, most: number, otherwise: number) => {
      const v = Math.round(box.value === "" ? otherwise : Number(box.value));
      return Math.max(least, Math.min(most, v));
    };
    const a = frame(from, 0, Math.max(0, last - 1), 0);
    return [a, frame(to, Math.min(last, a + 1), last, last)] as const;
  }
  function draw() {
    part.hidden = range.select.value === "whole";
    const [a, b] = asked(),
      n = framesOf(clip!, a, b);
    if (!part.hidden) (from.value = String(a)), (to.value = String(b));
    const s = seconds(n);
    about.textContent = t("{s} s", { s });
    // The stage tells the size, about a second after the choice: a job of its own, so that nothing else takes the stage. Only
    // the last choice counts, one after another, and after a job that began elsewhere, an agent's.
    sizing.abort();
    const { signal } = (sizing = new AbortController());
    sized = sized.then(async () => {
      while (!signal.aborted && busy.peek() && busy.peek() !== task) await new Promise(requestAnimationFrame);
      if (signal.aborted) return;
      const mine = (telling = startTask(t("Measure the film's size"), Math.min(n, TOLD_FROM)));
      signal.addEventListener("abort", mine.cancel);
      const bytes = await measure(o, clip!, { from: a, to: b, ...chosen }, mine).catch((e) => console.warn("film size:", e));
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
    canClose: (beside) => (beside ? !task && !film : !task || (task.cancel(), false)),
    onClose() {
      sizing.abort();
      forget();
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
    if (film) URL.revokeObjectURL(film.url);
    film = null;
    video.removeAttribute("src");
    video.load();
  }
  async function take() {
    const [a, b] = asked(),
      n = framesOf(clip!, a, b);
    task = startTask(t("Record video"), n);
    taking.replaceChildren(taskBar(task), h("p", { class: "m-0 text-sm text-dim" }, t("The stage goes through the clip frame by frame. Keep this page in front.")));
    show("taking");
    let made: Blob | null = null;
    try {
      await sized;
      made = await record(o, clip!, { from: a, to: b, ...chosen }, task);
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
    film = { url: URL.createObjectURL(made) };
    video.src = film.url;
    const { width, height } = SIZES[chosen.size];
    Object.assign(video, { width, height });
    facts.textContent = t("{s} s, {mb} MB, {width} × {height}", { s: seconds(n), mb: megabytes(made.size), width, height });
    show("seen");
    void video.play().catch(() => {});
    return { frames: n, bytes: made.size };
  }
  const locks = lockWhileBusy(start, undefined, () => telling);
  const group = t("Testing");
  const off = commands.add(
    { id: "video.record", title: t("Record video"), group, enabled: () => !film && !task && free(), why: () => busyWhy(), run: take },
    { id: "video.save", title: t("Save the film just taken"), group, enabled: () => !!film, why: () => t("no film was taken yet"), run: () => h("a", { href: film!.url, download: name }).click() },
  );
  open = () => {
    forget();
    show("form");
  };
  show("form");
  d.open();
  draw();
}

/** The window that is open: back to what to take. */
let open: (() => void) | null = null;
export const openFilm: typeof filmWindow = (o) => (open ? open() : filmWindow(o));
