// The studio's reference (plan C1): a video from this computer (a capture of the original), beside the stage or laid over it,
// held on the same frame as the clip on the timeline: same ½ and ¼ speeds, same frame steps. Or a picture of a pose, which has
// no time: it shows as a video does, and nothing of the match with the clip is asked of it.
// The file is read in this browser (an object URL), and is never part of a build. Kept with a clip, it lies with the
// project on this computer (apps/api/references.ts), comes back with that clip and leaves with it.
// Over the stage it fills it, or (HU16) it stands on it like a card: two presses on it, the crown and the heel, say how
// tall its performer is and where they stand, and from then on it lies over the figure, and grows and moves with the camera.
// See docs/studio/guide.md.
import { t } from "./lang";
import "./lab.css";
import { bind, commands } from "./ui/commands";
import { h } from "./ui/dom";
import { numberField, pressed } from "./ui/field";
import { button, offWhy, TOOL } from "./ui/button";
import { emptyState } from "./ui/bits";
import { history } from "./ui/history";
import { icon } from "./ui/icons";
import { slider } from "./ui/slider";
import { switchControl } from "./ui/toggle";
import { lastShows, nothingKept } from "./motions/last";
import { isPicture, largest, PICTURE_SIDE, references, type Place, type Reference } from "./project/references";
import { projectErrorWords } from "./project/errors";
import { projectKey } from "./project/storage";
import { twoMarks } from "./refmarks";
import { toast } from "./toast";
import { workspace, type WorkspaceId } from "./workspaces";

export type RefMode = "side" | "over" | "off";
interface RefHost {
  /** The clip on the timeline: seconds in, none for loops and gait. */
  now(): { name: string; t?: number };
  /** Whose clip that is; null while nothing with a time of its own plays. */
  place(): Place | null;
  /** The timeline is held (paused or stepping). */
  stopped(): boolean;
  speed(): number;
  /** The frame rate of the clip on the timeline (Studio U0.3: the readout's clip frame is the transport's frame). */
  fps(): number;
  /** The canvas's box in window px (Studio v2 L9: the viewport cell, between the panels). */
  safe(): { left: number; top: number; right: number; bottom: number };
  /** Whose figure stands on the stage: marks lie over that one alone. */
  item(): string;
  /** The figure on the picture as last drawn, in window px: the ground under it, how far across its crown is, and how high
   *  it is there as it is posed now; or something else of `m` metres. Null where nothing stands whose height is known. */
  figure(m?: number): { m: number; x: number; y: number; px: number } | null;
  /** After each draw of the stage. */
  drawn(then: () => void): void;
}
/** What a file is matched with. */
interface Match {
  offset: number;
  fps: number;
  /** The performer's height in its own pixels, crown to heel; 0 when it was not measured. */
  tall: number;
  laid: Reference["laid"];
}
interface Saved {
  mode: RefMode;
  opacity: number;
  size: number;
  diff: boolean;
  /** Per file name: how it was matched; and over whom it lies, item by item. */
  files: Record<string, Pick<Match, "offset" | "fps"> & { tall?: number; over?: Record<string, Match["laid"]> }>;
}
/** A video or a picture of this page: a file, or the address of one that is kept, which is then known by its content. */
interface Video {
  src: Blob | string;
  label: string;
  file?: Pick<Reference, "hash" | "type">;
}
/** The pictures that can be kept, as the store has them. */
const PICTURES = ["image/png", "image/jpeg", "image/webp"];
const KEY = projectKey("refVideo");
/** How far a playing video may drift from the clip before it is put back, in frames. */
const DRIFT = 2;

function load(): Saved {
  const base: Saved = { mode: "side", opacity: 0.5, size: 0.34, diff: false, files: {} };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return base;
  }
}

export function studioRefVideo(pane: HTMLElement, shell: HTMLElement, host: RefHost) {
  const saved = load();
  const keep = () => localStorage.setItem(KEY, JSON.stringify(saved));
  // ---- The video or the picture on the stage, under the panels ----
  const video = h("video", { class: "st-ref", "aria-label": t("Reference video"), data: { hook: "ref-video" } });
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.hidden = true;
  const image = h("img", { class: "st-ref", alt: t("Reference picture"), hidden: true, data: { hook: "ref-picture" } });
  // Beside the game's canvas, not in #studio: a blend sees only what lies in its own stacking context, so Hiệu số had nothing
  // to be blended with there.
  shell.before(video, image);
  /** The one of the two that has the file. */
  let shows: HTMLVideoElement | HTMLImageElement = video;
  const still = () => shows === image;
  /** The file's own size, in pixels. */
  const size = () => (still() ? { width: image.naturalWidth, height: image.naturalHeight } : { width: video.videoWidth, height: video.videoHeight });

  // ---- The drawer ----
  const file = h("input");
  file.type = "file";
  file.accept = ["video/*", ...PICTURES].join();
  file.hidden = true;
  file.dataset.act = "ref-file";
  // Taken off, the file's own name still brings back how it was matched.
  const removeB = button({ variant: "ghost", size: "sm", cmd: "ref.close" }, t("Remove"));
  const ways = t("Choose a video or a picture on this machine, drop one on the stage, or paste a picture. It opens in this browser only: it is not uploaded anywhere");
  const openB = button({ variant: "outline", size: "sm", cmd: "ref.open", attrs: { title: ways } }, t("Open another…"));
  const name = h("span", { class: "min-w-0 basis-full truncate text-sm font-semibold text-fg" });
  const top = h("div", { class: "flex flex-wrap items-center gap-2 [&>button]:w-auto" }, name, openB, removeB);
  // UX9: until a file is in, the panel is one sentence and one button; its settings come with the file.
  const said = h("span");
  const firstB = button({ cmd: "ref.open", attrs: { title: ways } }, t("Open a video or a picture…"));
  const empty = emptyState({ icon: icon("video"), say: said, actions: [firstB] });

  const modes = h("div", { class: "chips" });
  for (const [m, text, what] of [
    ["side", t("Beside"), t("Show it in a frame at the corner of the stage")],
    ["over", t("Over"), t("Lay it over the whole stage; set its opacity to compare size and coverage")],
    ["off", t("Hide"), t("Hide it. A video still follows the clip")],
  ] as [RefMode, string, string][]) {
    modes.append(button({ variant: "bare", cmd: "ref.mode", args: m, attrs: { data: { refMode: m }, title: what } }, text));
  }
  const diffB = button({ variant: "bare", cmd: "ref.diff", attrs: { data: { act: "ref-diff" }, title: t("Where the two pictures agree it is dark, where they differ it lights up (only with Over)") } }, t("Difference"));
  modes.append(diffB);
  // Over the stage: the whole of it, or over the figure alone.
  const fillB = button({ variant: "bare", cmd: "ref.fill", attrs: { title: t("Over the whole stage, as it was taken") } }, t("Fill the stage")),
    fitB = button({ variant: "bare", cmd: "ref.fit", attrs: { title: t("Hold a moment where both have the same pose, then press the crown and the heel: it then stands over the figure in its size, and goes with the camera") } }, t("Fit to the figure"));
  const lies = h("div", { class: "chips", data: { hook: "ref-lies" } }, fillB, fitB);

  // Kept with the clip: a switch, and what that means in one line under it.
  const line = (word: string, cmd: string, data: { hook: string }) => {
    const s = switchControl({ label: word, attrs: { data } }),
      why = h("p", { class: "st-soon mt-0.5 mb-0" });
    // The command turns it; the switch then shows what is so.
    bind(s.root, cmd);
    const root = h("div", { class: "mt-3" }, h("div", { class: "flex items-center justify-between gap-3 text-sm text-fg" }, h("span", { "aria-hidden": "true" }, word), s.root), why);
    return { root, why, button: s.root, set: s.set };
  };
  const keepL = line(t("Keep with this clip"), "ref.keep", { hook: "ref-keep" }),
    agentL = line(t("Agents may see it"), "ref.agents", { hook: "ref-agents" });
  // After a picture an agent writes the pose, once it may see it.
  const askB = button({ variant: "outline", size: "sm", cmd: "agent.ask", attrs: { class: "mt-3 w-auto" } }, t("Ask an agent to write this pose"));
  const keepBox = h("div", { hidden: !references.can(), data: { hook: "ref-kept" } }, keepL.root, agentL.root, askB);

  /** Typed keys stay with a field of the drawer, short of the fight's own listener. */
  const quiet = (e: Event) => e.stopPropagation();
  const row = (label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, show: (v: number) => string) => {
    const out = h("output", null, show(get()));
    const s = slider({
      label,
      look: "native",
      min,
      max,
      step,
      value: get(),
      say: show,
      onInput: (v) => {
        set(v);
        out.textContent = show(v);
        keep();
        draw();
      },
    });
    s.root.addEventListener("keydown", quiet);
    return h("div", { class: "lab-row lab-body" }, h("label", null, label), s.root, out);
  };
  const opacityRow = row(t("Opacity (Over)"), 0.1, 1, 0.05, () => saved.opacity, (v) => (saved.opacity = v), (v) => Math.round(v * 100) + "%");
  const sizeRow = row(t("Frame size (Beside)"), 0.2, 0.8, 0.02, () => saved.size, (v) => (saved.size = v), (v) => Math.round(v * 100) + "%");

  // Following the clip, or free to find the frame the move starts on.
  let follow = true;
  let fps = 30,
    offset = 0,
    tall = 0,
    laid: Match["laid"];
  const followB = button({ variant: "bare", cmd: "ref.follow", attrs: { data: { act: "ref-follow" }, title: t("The video runs on the clip's frame. Turn it off to scrub the video yourself and find where the move starts, then press Match") } }, t("Follow the clip"));
  const matchB = button({ variant: "bare", cmd: "ref.match", attrs: { data: { act: "ref-match" }, title: t("The video frame shown now goes with the clip frame shown now (sets the offset)") } }, t("Match this frame"));
  const minus = button({ variant: "bare", cmd: "ref.nudge", args: -1, attrs: { title: t("Video 1 frame earlier than the clip") } }, "−1f"),
    plus = button({ variant: "bare", cmd: "ref.nudge", args: 1, attrs: { title: t("Video 1 frame later than the clip") } }, "+1f");
  const sync = h("div", { class: "chips" }, followB, matchB, minus, plus);

  // Free mode: the video's own scrub and frame steps.
  const own = h("div", { class: "flex items-center gap-1 [&>button]:w-auto" }),
    back = button({ variant: "bare", cmd: "ref.step", args: -1, label: t("Video back 1 frame"), attrs: { class: TOOL, title: t("Video back 1 frame") } }, icon("stepBack")),
    seekBar = slider({ label: t("Scrub the video"), look: "native", seeks: true, min: 0, max: 1, step: 0.001, onInput: (v) => (free(), seekVideo(v)) }),
    scrub = seekBar.root,
    fwd = button({ variant: "bare", cmd: "ref.step", args: 1, label: t("Video forward 1 frame"), attrs: { class: TOOL, title: t("Video forward 1 frame") } }, icon("stepForward"));
  scrub.addEventListener("keydown", quiet);
  // Studio v2 L1: the drawer's buttons as commands.
  const group = t("Reference");
  const KEEP = t("Keep the reference video or picture with this clip"),
    REMOVE = t("Remove the reference video or picture");
  // Nothing to set before a file is in (Ctrl+K lists these commands anywhere).
  const some = { enabled: () => loaded, why: () => t("no reference video or picture yet") },
    timed = { enabled: () => loaded && !still(), why: () => (loaded ? t("a picture has no time") : some.why()) };
  commands.add(
    { id: "ref.open", title: t("Open a reference video or picture"), group, run: (files) => (Array.isArray(files) ? void bring(files as File[]) : file.click()) },
    { id: "ref.close", title: REMOVE, group, ...some, run: () => remove() },
    ...(references.can()
      ? [
          { id: "ref.keep", title: KEEP, group, enabled: () => loaded && !keeping && !!spot() && !nothingKept(), why: () => (!loaded ? some.why() : keeping ? t("it is being kept") : (nothingKept() ?? t("no clip is on the time bar"))), run: () => (mine ? void give({ item: mine.item, clip: mine.clip }, undefined, KEEP) : keepIt()) },
          {
            id: "ref.agents",
            title: t("Agents may see the reference video or picture"),
            group,
            enabled: () => !!mine,
            why: () => t("only one that is kept with a clip"),
            run() {
              const now = mine && references.of(mine);
              if (mine && now) references.allow(mine, !now.agents);
            },
          },
        ]
      : []),
    {
      id: "ref.mode",
      title: t("Reference beside the stage, over it or hidden"),
      group,
      ...some,
      run(m) {
        if (m !== "side" && m !== "over" && m !== "off") return;
        saved.mode = m;
        keep();
        draw();
      },
    },
    {
      id: "ref.diff",
      title: t("Difference (with Over)"),
      group,
      ...some,
      run() {
        saved.diff = !saved.diff;
        keep();
        draw();
      },
    },
    {
      id: "ref.fit",
      title: t("Fit the reference to the figure, by its crown and heel"),
      group,
      enabled: () => loaded && here,
      why: () => (loaded ? t("it does not show here") : some.why()),
      run() {
        if (marks.on()) return marks.leave();
        if (!host.figure()) return unknown();
        came = saved.mode;
        saved.mode = "over";
        keep();
        marks.start();
      },
    },
    {
      id: "ref.fill",
      title: t("Let the reference fill the stage"),
      group,
      ...some,
      run() {
        marks.stop();
        saved.mode = "over";
        keep();
        if (laid) change({ laid: undefined }, t("Fill the stage"));
        else draw();
      },
    },
    { id: "ref.follow", title: t("The video follows the clip"), group, ...timed, run: () => setFollow(!follow) },
    { id: "ref.match", title: t("Match the video frame with the clip frame"), group, enabled: () => timed.enabled() && clipT() !== undefined, why: () => (timed.enabled() ? t("no clip is on the time bar") : timed.why()), run: () => match() },
    { id: "ref.nudge", title: t("Shift the video by 1 frame"), group, ...timed, run: (by) => nudge(Number(by) < 0 ? -1 : 1) },
    { id: "ref.step", title: t("Video back or forward 1 frame"), group, ...timed, run: (by) => stepVideo(Number(by) < 0 ? -1 : 1) },
  );
  const ownOut = h("output", { class: "w-10 flex-none text-right text-xs text-dim tabular-nums" });
  // Studio U0.3 (rule "No per-frame DOM writes"): frame() runs every frame, so each readout is one fixed text node,
  // written only when its text changes; a held video writes nothing.
  const ownText = ownOut.appendChild(document.createTextNode(""));
  scrub.classList.add("min-w-0", "flex-1");
  own.append(back, scrub, fwd, ownOut);

  const rate = numberField({
    label: t("Video FPS"),
    min: 1,
    max: 240,
    step: 1,
    value: fps,
    hook: "ref-fps",
    attrs: { title: t("Frames per second of the video (usually 30 or 60)") },
    onInput: (v) => change({ fps: Math.round(v) }, t("Video FPS"), "ref.fps"),
    onCommit: history.seal,
  });
  rate.root.addEventListener("keydown", quiet);

  const readout = h("p", { class: "st-soon", data: { hook: "ref-readout" } });
  const readText = readout.appendChild(document.createTextNode(""));
  const put = (t: Text, s: string) => {
    if (t.data !== s) t.data = s;
  };
  const heading = (text: string) => h("h3", { class: "mt-4 mb-1 text-sm font-semibold text-fg" }, text);
  const timing = h("div", null, heading(t("Match with the clip")), sync, own, rate.root);
  const settings = h("div", { hidden: true }, top, keepBox, heading(t("View", "how")), modes, lies, opacityRow, sizeRow, timing);
  pane.append(file, empty, settings, readout);

  // ---- State ----
  let url = "",
    fileName = "",
    loaded = false,
    failed = false,
    shown = -1;
  /** The file in use, which comes back when the next one cannot be read. */
  let kept: Video | null = null;
  /** The clip's own, when the file in use is that one; and the one that is not shown: it could not be opened, or the user
   *  opened another file in its place. */
  let mine: Reference | null = null,
    passed: Reference | undefined;
  /** Opened here and kept with no clip: it shows with every clip that has none of its own. */
  let loose: Video | null = null,
    keeping = false;
  /** Whose figure is on the stage. */
  let standing = host.item(),
    last = false;
  const spot = () => host.place();
  const at = (a: Place, b: Place | null) => a.item === b?.item && a.clip === b.clip;
  /** How it is matched, as it is kept: what was not measured is left out. */
  const matched = () => ({ offset, fps, ...(tall && { tall }), ...(laid && { laid }) });
  /** What a file is matched with, in this browser; its marks belong to the figure they were made over. */
  function note(name: string, item: string, v: Partial<Match>) {
    const was = saved.files[name] ?? { offset, fps },
      { laid: lies, ...rest } = v;
    saved.files[name] = { ...was, ...rest, ...("laid" in v && { over: { ...was.over, [item]: lies } }) };
    keep();
  }
  function remember() {
    if (!fileName) return;
    note(fileName, standing, { offset, fps, tall: tall || undefined, laid });
    const now = mine && references.of(mine);
    if (now) mine = references.set(now, { ...now, tall: undefined, laid: undefined, ...matched() }, true) ?? null;
  }
  /** A clip has another file, other settings of it, or none: a step of the history. */
  function give(place: Place, to: Omit<Reference, "agents"> | undefined, label: string) {
    const was = references.of(place);
    const put = (r: typeof to) => void references.set(place, r);
    put(to);
    return history.push({ label, by: "workspace", undo: () => put(was), redo: () => put(to) });
  }
  async function keepIt() {
    const place = spot(),
      it = kept;
    if (!place || !it || keeping) return;
    if (!it.file) {
      const file = it.src as Blob,
        most = largest(still());
      if (file.size > most) return void toast(t("{name} is larger than {n} MB, which is the most that is kept.", { name: it.label, n: most / 1e6 }), { error: true });
      if (still() && Math.max(...Object.values(size())) > PICTURE_SIDE) return void toast(t("{name} is wider or higher than {n} pixels, which is the most that is kept.", { name: it.label, n: PICTURE_SIDE }), { error: true });
      keeping = true;
      draw();
      try {
        it.file = await references.upload(file);
      } catch (e) {
        return void toast(t("{name} was not kept. {why}", { name: it.label, why: projectErrorWords(e) }), { error: true });
      } finally {
        keeping = false;
        draw();
      }
    }
    // Another one was opened meanwhile: that one is in hand now.
    if (kept !== it) return;
    give({ ...place }, { ...place, ...it.file, name: it.label.slice(0, 200), ...matched() }, KEEP);
  }
  const unknown = () => void toast(t("The Studio does not know how tall this is. Fit to the figure works with a character, and with a model you added."), { error: true });
  /** Off the stage, and off the clip that has it. */
  function remove() {
    const was = mine;
    loose = null;
    passed = undefined;
    close();
    if (!was) return;
    const step = give({ item: was.item, clip: was.clip }, undefined, REMOVE);
    toast(t("{name} is no longer with this clip.", { name: was.name }), { action: { label: t("Undo"), run: () => void history.take(step) } });
  }
  /** The clip in hand has a video of its own, or none: its own comes, and the one of the clip before goes. */
  function turn() {
    const place = spot(),
      ref = place ? references.of(place) : undefined;
    if (ref !== passed) passed = undefined;
    if (ref) {
      if (ref === mine || ref === passed) return;
      const { hash, type } = ref;
      if (kept?.file?.hash !== hash) {
        // What comes back when this one cannot be read.
        kept = loose;
        return void open(references.url(ref), ref.name, ref);
      }
      kept.file = { hash, type };
      // The very file is on the stage: only how it is matched may differ.
      if (loose === kept) loose = null;
      mine = ref;
      ({ offset, fps, tall = 0, laid } = ref);
      shown = -1;
      return draw();
    }
    if (!mine) return;
    // No longer kept with this clip, and still in use.
    if (at(mine, place)) {
      loose = kept;
      mine = null;
      draw();
    } else if (loose) void open(loose.src, loose.label, undefined, loose.file);
    else close();
  }
  function setFollow(on: boolean) {
    follow = on;
    if (!on) video.pause();
    draw();
  }
  /** Opened by the user, in place of the clip's own, which stays kept until the new one is. */
  function take(src: Blob, label: string) {
    const place = spot();
    passed = place ? references.of(place) : undefined;
    return open(src, label);
  }
  /** Files chosen here, dropped on the stage or pasted. */
  async function bring([f, ...more]: File[]) {
    if (!f) return;
    if (f.type.startsWith("image/") && !PICTURES.includes(f.type)) return void toast(t("{file} was not opened: a picture has to be a PNG, JPEG or WebP.", { file: f.name }), { error: true });
    if (more.length) toast(t("Only {file} was opened: a clip has one reference at a time.", { file: f.name }));
    // Asked for somewhere else: go where it shows, and where what went wrong is said.
    if (!pane.checkVisibility()) await commands.run("ui.show", "tab:reference");
    // The clip's own may not be known yet: it would come in place of this one a moment later.
    await references.load();
    await take(f, f.name);
  }
  file.onchange = () => {
    void bring([...(file.files ?? [])]);
    file.value = "";
  };
  /** Nothing is loaded, or on its way. */
  function clear() {
    video.onloadeddata = video.onerror = image.onload = image.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    image.removeAttribute("src");
  }
  /** `ref`: it is the clip's own. */
  function open(src: Blob | string, label: string, ref?: Reference, file: Video["file"] = ref) {
    if (url) URL.revokeObjectURL(url);
    url = typeof src === "string" ? "" : URL.createObjectURL(src);
    const next = (file ? isPicture(file) : typeof src !== "string" && src.type.startsWith("image/")) ? image : video;
    if (next !== shows) {
      clear();
      shows.hidden = true;
      shows = next;
      box = "";
    }
    fileName = label;
    mine = ref ?? null;
    const own = saved.files[label],
      was = ref ?? own;
    offset = was?.offset ?? 0;
    fps = was?.fps ?? 30;
    tall = was?.tall ?? 0;
    laid = ref ? ref.laid : own?.over?.[standing];
    loaded = failed = false;
    // The new file stands at its first frame, whatever the one before showed.
    shown = -1;
    draw();
    return new Promise<boolean>((ok) => {
      const come = () => {
        loaded = true;
        kept = { src, label, file: file && { hash: file.hash, type: file.type } };
        if (!ref) loose = kept;
        if (!still()) seekBar.range(0, video.duration || 0);
        draw();
        ok(true);
      };
      const fail = () => {
        loaded = false;
        mine = null;
        if (ref) passed = ref;
        // The clip's own is what comes back.
        else if (kept?.file && kept.file.hash === passed?.hash) passed = undefined;
        if (kept && kept.src !== src) {
          toast(t("Could not open {fileName}. {label} stays.", { fileName: label, label: kept.label }), { error: true });
          return void open(kept.src, kept.label, undefined, kept.file).then(() => ok(false));
        }
        kept = null;
        failed = true;
        draw();
        ok(false);
      };
      if (next === image) [image.onload, image.onerror] = [come, fail];
      else [video.onloadeddata, video.onerror] = [come, fail];
      next.src = url || (src as string);
      if (next === video) video.load();
    });
  }
  function close() {
    clear();
    if (url) URL.revokeObjectURL(url);
    url = fileName = "";
    loaded = failed = false;
    kept = mine = null;
    draw();
  }
  /** The frame a time falls in; a seek goes to its middle, so the decoder never shows the one before. */
  const frameAt = (t: number) => Math.floor(t * fps + 1e-4);
  function seekVideo(t: number) {
    if (!timed.enabled()) return;
    const n = Math.min(Math.max(0, frameAt(t)), Math.max(0, Math.ceil(video.duration * fps) - 1));
    if (n === shown && video.paused) return;
    shown = n;
    video.currentTime = (n + 0.5) / fps;
  }
  /** The hand is on the video: it leaves the clip, which would put it back on the next drawn frame. */
  function free() {
    if (follow) setFollow(false);
  }
  function stepVideo(by: number) {
    if (!timed.enabled()) return;
    free();
    video.pause();
    seekVideo((frameAt(video.currentTime) + by + 0.5) / fps);
    draw();
  }
  function clipT() {
    const n = host.now();
    return n.t;
  }
  function match() {
    const t = clipT();
    if (!timed.enabled() || t === undefined) return;
    shift(frameAt(video.currentTime) / fps - t, matchB.textContent!);
    setFollow(true);
  }
  const nudge = (by: number) => void (still() || shift(offset + by / fps, (by < 0 ? minus : plus).title));
  /** A new offset, in whole frames of the video, so the same clip frame always gives the same video frame. */
  const shift = (to: number, label: string) => change({ offset: Math.round(to * fps) / fps }, label);
  /** How it is matched, a step of the history, for this file only. */
  function change(now: Partial<Match>, label: string, mergeKey?: string) {
    const is: Match = { offset, fps, tall, laid },
      keys = Object.keys(now) as (keyof Match)[],
      was = Object.fromEntries(keys.map((k) => [k, is[k]])) as Partial<Match>,
      of = fileName,
      over = standing,
      own = mine && { item: mine.item, clip: mine.clip };
    const put = (v: Partial<Match>) => {
      // The one in hand is that one: kept with the clip it was kept with then, or with no clip as it was.
      const here = of === fileName && (own ? (mine ? at(mine, own) : !references.of(own)) : !mine);
      if (!here || ("laid" in v && over !== standing)) {
        const kept = "tall" in v ? { ...v, tall: v.tall || undefined } : v;
        note(of, over, kept);
        const there = own && references.of(own);
        if (there) references.set(there, { ...there, ...kept });
        if (!here) return;
      }
      const { laid: lies, ...rest } = v;
      ({ offset, fps, tall } = { offset, fps, tall, ...rest });
      if ("laid" in v && over === standing) laid = lies;
      shown = -1;
      remember();
      draw();
    };
    put(now);
    if (keys.some((k) => now[k] !== was[k])) history.push({ label, mergeKey, by: "workspace", undo: () => put(was), redo: () => put(now) });
  }

  // ---- Laid over the figure (HU16) ----
  /** How tall the figure was (m) as the crown was marked: crown goes to crown, whatever the clip does afterwards. */
  let high = 0;
  /** The view the marks were asked for from: it comes back when they are given up. */
  let came: RefMode = "over";
  const marks = twoMarks(shell, {
    size,
    /** It fills the stage as `object-fit: contain` has it. */
    box() {
      const s = host.safe(),
        own = size(),
        k = Math.min((s.right - s.left) / own.width, (s.bottom - s.top) / own.height),
        width = own.width * k,
        height = own.height * k;
      return { left: (s.left + s.right - width) / 2, top: (s.top + s.bottom - height) / 2, width, height };
    },
    crowned: () => (high = host.figure()?.m ?? 0),
    left() {
      saved.mode = came;
      keep();
      draw();
    },
    /** It stands under the crown: whoever stands upright has it over the middle of the feet, whichever heel was pressed. */
    done(crown, heel) {
      if (!high) return unknown();
      const r = (v: number, parts = 10) => Math.round(v * parts) / parts;
      change({ tall: r(heel.y - crown.y), laid: { x: r(crown.x), y: r(heel.y), m: r(high, 1000) } }, t("Fit to the figure"));
    },
    // The clip has the video again.
    turned: () => ((shown = -1), draw()),
  });
  /** Where the figure is that it lies over; null while it fills the stage or stands beside it. */
  const under = () => (saved.mode === "over" && laid && tall && !marks.on() ? host.figure(laid.m) : null);
  // With the camera of that very draw, or it would trail behind the figure as the view turns.
  host.drawn(() => loaded && here && under() && place());

  /** The box last written: Cạnh places it every frame, so the style is touched only when the box moves. */
  let box = "";
  function place() {
    const s = host.safe(),
      f = under(),
      own = size();
    let b: { left: number; top: number; width: number; height: number },
      cut = "";
    if (f && laid) {
      const k = f.px / tall;
      b = { left: f.x - laid.x * k, top: f.y - laid.y * k, width: own.width * k, height: own.height * k };
      // What of it lies outside the stage is not seen, however close the camera is, nor past the stage's round corners.
      cut = `inset(${[s.top - b.top, b.left + b.width - s.right, b.top + b.height - s.bottom, s.left - b.left].map((v) => Math.max(0, v).toFixed(2) + "px").join(" ")} round 16px 16px 0 0)`;
    } else if (saved.mode === "over") {
      // Over the picture: the canvas's box (Studio v2 L9).
      b = { left: s.left, top: s.top, width: s.right - s.left, height: s.bottom - s.top };
    } else {
      // As wide as asked for, unless a tall one then goes past the foot of the stage.
      const w = Math.max(80, (s.right - s.left) * saved.size),
        tallest = Math.max(80, s.bottom - s.top - 16),
        h = own.width ? (w * own.height) / own.width : (w * 9) / 16,
        k = Math.min(1, tallest / h);
      b = { left: s.left, top: s.top + 8, width: w * k, height: h * k };
    }
    const [left, top, width, height] = [b.left, b.top, b.width, b.height].map((v) => v.toFixed(2) + "px"),
      key = [left, top, width, height, cut].join(" ");
    if (key === box) return;
    box = key;
    Object.assign(shows.style, { left, top, width, height, clipPath: cut });
  }
  function draw() {
    if (marks.on() && (!loaded || !here || saved.mode !== "over")) return marks.stop();
    name.textContent = name.title = fileName;
    removeB.title = mine ? t("Take it off the stage and off this clip") : t("Take it off the stage. How it was matched is kept by its file name");
    keepL.set(!!mine);
    keepL.why.textContent = keeping ? t("Keeping it…") : t("It then lies with the project on this computer, comes back with this clip, and never goes online.");
    offWhy(keepL.button as HTMLButtonElement, !mine && (keeping ? t("it is being kept") : !spot() ? t("Choose a clip first") : nothingKept()));
    agentL.root.hidden = !mine;
    agentL.set(!!mine?.agents);
    agentL.why.textContent = still()
      ? t("Off: an agent is told that there is a picture, and does not see it. On: the picture goes to the company that runs the agent’s model.")
      : t("Off: an agent is told that there is a video, and gets no picture of it. On: its pictures go to the company that runs the agent’s model.");
    askB.hidden = !still();
    offWhy(askB, mine ? !mine.agents && t("let agents see the picture first") : t("only one that is kept with a clip"));
    if (mine) bind(askB, "agent.ask", { write: { picture: references.idOf(mine) } });
    said.textContent = failed ? t("Could not open {fileName}. Choose another file.", { fileName }) : fileName ? t("Opening {fileName}…", { fileName }) : t("Open the original video or a picture of the pose to compare it with the clip.");
    // The part that goes hands the keyboard's place to the one that comes.
    const had = (loaded ? empty : settings).contains(document.activeElement);
    empty.hidden = loaded;
    settings.hidden = readout.hidden = !loaded;
    timing.hidden = still();
    if (had) (loaded ? openB : firstB).focus();
    // A difference is dark where the two agree only when it is whole.
    const diff = saved.mode === "over" && saved.diff;
    opacityRow.hidden = saved.mode !== "over" || diff;
    sizeRow.hidden = saved.mode !== "side";
    // Studio v2 L6: toggles say so with aria-pressed, beside the old class.
    for (const b of modes.querySelectorAll<HTMLElement>("[data-ref-mode]")) pressed(b, b.dataset.refMode === saved.mode);
    pressed(diffB, saved.diff);
    lies.hidden = saved.mode !== "over";
    pressed(fillB, !laid && !marks.on());
    pressed(fitB, !!laid || marks.on());
    diffB.disabled = saved.mode !== "over";
    followB.classList.toggle("on", follow);
    followB.setAttribute("aria-pressed", String(follow));
    offWhy(matchB, noClip && t("Choose a clip first: there is no clip frame to match with"));
    for (const b of [minus, plus, back, fwd, followB]) b.disabled = !loaded;
    scrub.disabled = !loaded;
    rate.set(fps);
    shows.hidden = !loaded || !here || saved.mode === "off";
    shows.classList.toggle("over", saved.mode === "over");
    shows.style.opacity = saved.mode === "over" && !diff && !marks.on() ? String(saved.opacity) : "1";
    shows.style.mixBlendMode = diff && !marks.on() ? "difference" : "normal";
    place();
    say();
  }
  function say() {
    if (still()) {
      const { width, height } = size();
      return put(readText, !loaded ? "" : tall ? t("Picture {w} × {h} px · 1 H = {tall} px", { w: width, h: height, tall: Math.round(tall) }) : t("Picture {w} × {h} px", { w: width, h: height }));
    }
    put(ownText, loaded ? String(frameAt(video.currentTime)) : "");
    // Held, the video's slider says the frame, not a bare number of seconds; playing, it is told nothing.
    const held = loaded && video.paused ? `frame ${frameAt(video.currentTime)}/${Math.round(video.duration * fps)}` : "";
    if (held !== (scrub.getAttribute("aria-valuetext") ?? "")) held ? scrub.setAttribute("aria-valuetext", held) : scrub.removeAttribute("aria-valuetext");
    if (!loaded) {
      put(readText, "");
      return;
    }
    const at = clipT(),
      v = frameAt(video.currentTime),
      lead = Math.round(offset * fps);
    put(
      readText,
      [
        `Video ${video.currentTime.toFixed(2)} s · frame ${v}/${Math.round(video.duration * fps)}`,
        ...(at === undefined ? [] : [t("clip frame {n}", { n: Math.round(at * host.fps()) })]),
        t("offset {x}f", { x: lead >= 0 ? "+" + lead : lead }),
        ...(tall ? [`1 H = ${Math.round(tall)} px`] : []),
        ...(follow ? [] : [t("scrubbed by hand")]),
      ].join(" · "),
    );
  }

  /** The workspace on show has this tab (Hoạt ảnh, Kỹ năng VFX). In another one nothing could hide it or take it off, so it
   *  waits there, off the picture. */
  let here = false,
    ws = "",
    noClip = false;
  /** Each frame, from the studio's loop: hold the video on the clip's frame, or let it play at the clip's speed. */
  function frame() {
    if (shell.dataset.ws !== ws) {
      ws = shell.dataset.ws ?? "";
      here = !!ws && workspace(ws as WorkspaceId).inspector.includes("reference");
      if (here) void references.load();
      draw();
    }
    const item = host.item();
    if (item !== standing) {
      standing = item;
      marks.stop();
      // The same file over somebody else: as it was laid over them, or not yet.
      if (loaded && !mine) {
        laid = saved.files[fileName]?.over?.[item];
        draw();
      }
    }
    if (last !== lastShows.peek()) {
      last = !last;
      draw();
    }
    if (here) turn();
    if (!loaded) return;
    if (!here) {
      if (!video.paused) video.pause();
      return;
    }
    if (!under()) place();
    // The frame to be marked stays, whatever the clip does.
    if (marks.on()) {
      if (!video.paused) video.pause();
      marks.place();
      return say();
    }
    const t = clipT();
    if (noClip !== (t === undefined)) {
      noClip = !noClip;
      draw();
    }
    if (still()) return say();
    if (!follow) {
      scrub.value = String(video.currentTime);
      say();
      return;
    }
    if (t === undefined) {
      if (!video.paused) video.pause();
      say();
      return;
    }
    const want = offset + t,
      end = video.duration - 0.5 / fps;
    if (host.stopped() || want < 0 || want > end) {
      if (!video.paused) video.pause();
      seekVideo(Math.min(Math.max(want, 0), end));
    } else {
      const r = host.speed();
      if (video.playbackRate !== r) video.playbackRate = r;
      if (Math.abs(video.currentTime - want) > DRIFT / fps) {
        shown = -1;
        video.currentTime = want;
      }
      if (video.paused) void video.play().catch(() => {});
      shown = -1;
    }
    scrub.value = String(video.currentTime);
    say();
  }
  draw();

  return {
    frame,
    /** For tests: open a file from a URL (the drawer's button takes one of this computer). */
    async open(src: string, label = src.split("/").pop() ?? src) {
      const blob = await (await fetch(src)).blob();
      return take(blob, label);
    },
    /** The clip's own has come, if it has one, and a video stands on the clip's frame. */
    async settled() {
      await references.load();
      for (const end = performance.now() + 15000; performance.now() < end; await new Promise((r) => setTimeout(r, 30))) {
        frame();
        if (loaded ? still() || (!video.seeking && video.readyState > 1) : !fileName || failed) return;
      }
    },
    /** For tests: what was said of what is kept has reached the store. */
    saved: () => references.settled(),
    mode(m: RefMode) {
      saved.mode = m;
      keep();
      draw();
    },
    follow: setFollow,
    match,
    nudge,
    step: stepVideo,
    /** Asked before the commands: true when the marks on it took the key. */
    key: marks.key,
    /** What the measuring tools need (apps/studio/measure.ts): the size of the file and where it is on screen; and the video,
     *  while it follows the clip. */
    info() {
      if (!loaded) return null;
      const r = shows.getBoundingClientRect();
      return { video: still() ? null : video, size: size(), follow, offset, tall, shown: !shows.hidden, rect: { left: r.left, top: r.top, width: r.width, height: r.height } };
    },
    /** The character's height in the file's own pixels, kept with the file. */
    setTall(px: number) {
      tall = Math.max(0, Math.round(px));
      remember();
      draw();
    },
    setFps(n: number) {
      fps = n;
      remember();
      draw();
    },
    /** Plain numbers for tests. */
    state: () => ({
      loaded,
      picture: still(),
      name: fileName,
      kept: !!mine,
      agents: !!mine?.agents,
      mode: saved.mode,
      follow,
      fps,
      offsetFrames: Math.round(offset * fps),
      videoT: video.currentTime,
      videoFrame: loaded && !still() ? frameAt(video.currentTime) : null,
      paused: video.paused,
      rate: video.playbackRate,
      seeking: video.seeking,
      clipT: clipT() ?? null,
      tall,
      laid: laid ?? null,
      marking: marks.on(),
    }),
    /** The video's current picture, for tests that read the frame code, and what shows a picture. */
    video,
    image,
  };
}
