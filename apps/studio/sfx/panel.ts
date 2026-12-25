import { loadOther, otherWords, t } from "../lang"
import type { Sound, AudioVoiceHandle } from "../../../packages/project-api/audio"
// Studio v3 W5: the Thư viện SFX workspace, loaded when the workspace first opens (its own chunk; apps/studio/mount/library.ts
// imports it then), over the project's sound library (its audio capability, packages/project-api/audio.ts). Three parts:
//   main     UX12: the picked sound in the main region: Nghe, Nghe như trong trận, Dừng, its takes, a large waveform with
//            the playing position, the spectrum and the numbers (apps/studio/sfx/measure.ts, an OfflineAudioContext)
//   browser  every sound of the library's catalogue, searched (accents optional) and grouped by source or by who
//            plays it; the arrows move between rows (the keymap's lists)
//   inspector "Âm đang chọn": the moves that call it and the samples it mixes in, or, for a sample, the sounds using
//            it; its parameters as the code sets them (read only)
// Listening goes through the project's own output (library.output.play), so the top bar's #mute silences it; the panel
// says so instead of playing. Nothing is saved: editing a sound's parameters is a later step (docs/roadmap.md 1.2).
// A cue of a move is the project's own: its frame on its clip is shown here. A sound laid on a frame of a clip is the user's
// (./onclip.ts), and stands on the timeline too.
// Commands: sfx.pick (id), sfx.variant (n), sfx.play, sfx.perform, sfx.stop, sfx.toggle (Space), sfx.auto, sfx.measure (id or { id, variant }; gives the numbers).
import "./sfx.css";
import { h, keyed } from "../ui/dom";
import { badge, emptyState } from "../ui/bits";
import { icon } from "../ui/icons";
import { button } from "../ui/button";
import { commands } from "../ui/commands";
import { finds, written, type Written } from "../ui/find";
import { noMatch, searchField, selectField } from "../ui/field";
import { effect, signal, type Read } from "../ui/store";
import { measure as measureMeters } from "../ui/table";
import { measure, type Measurement } from "./measure";
import { onClips, type ClipHost } from "./onclip";
import { takeOf } from "./takes";
import { onTheme } from "../ui/theme";
import { tokenColour } from "../ui/token-colour";

import { soundLevels } from "./levels";
import type { SoundLibrary } from "../../../packages/project-api/audio"

type GroupBy = "source" | "who";
const NO_USE = t("No move plays it");

/** `library`: the project's sound library (its audio capability), loaded by the caller; `listed`: the browser, which holds
 *  the list, is on screen. */
export function sfxLibrary(o: { browser: HTMLElement; listed: Read<boolean>; inspector: HTMLElement; main: HTMLElement; library: SoundLibrary; clips: ClipHost; shown: Read<boolean>; own(cleanup: () => void): void }) {
  const { output, catalogue, samplesOf, render, SOURCES, usesOf, performs, perform } = o.library;
  const sounds = catalogue();
  const byId = new Map(sounds.map((s) => [s.id, s]));
  const hasSamples = sounds.some((s) => s.sample);
  const query = signal("");
  const groupBy = signal<GroupBy>("source");
  const picked = signal<Sound | null>(null);
  const variant = signal(0);
  const muted = signal(output.isMuted);
  output.subscribe((m) => muted.set(m.muted));

  /** What a sound is, and what a search looks through: that and the moves that play it; in both languages, as the VFX
   *  library has it. An English page has the Vietnamese words once the search box is used. */
  const called = new Map<string, Written>(),
    haystack = new Map<string, Written>(),
    known = signal(0);
  const index = () => {
    // "Kiếm Iai · Gió của nhát chém" is two names: each has its own other one.
    const both = (words: string[]) => words.flatMap((w) => [w, ...w.split(" · ").map(otherWords)]).join(" ");
    for (const s of sounds) {
      const own = both([s.label, s.key, s.group, SOURCES[s.source]]);
      called.set(s.id, written(own));
      haystack.set(s.id, written(own + " " + both(usesOf(s.key).flatMap((u) => [u.who, u.move]))));
    }
    known.set(known.peek() + 1);
  };
  index();
  const whoOf = (s: Sound) => {
    if (s.cue) return [s.cue.owner + " · " + s.cue.group];
    if (s.sample) return [t("{SOURCES} (source of other sounds)", { SOURCES: SOURCES[s.source] })];
    const who = [...new Set(usesOf(s.key).map((u) => u.who))];
    return who.length ? who : [NO_USE];
  };

  // ---- browser ----
  const count = h("span", { class: "sfx-count", "aria-live": "polite" });
  const search = searchField({ label: t("Find a sound"), placeholder: t("Name, slot or move…"), hook: "sfx-search", class: "ui-input sfx-search", onInput: (t) => query.set(t), results: () => [...list.querySelectorAll<HTMLElement>(".sfx-row")] });
  const groupSelect = selectField({
    label: t("Group by"),
    hook: "sfx-groupby", class: "sfx-groupby",
    value: "source",
    options: [
      { value: "source", label: t("Source", "step") },
      { value: "who", label: t("Who uses it") },
    ],
    onChange: (v) => groupBy.set(v as GroupBy),
  });
  const list = h("div", { class: "sfx-list", role: "region", "aria-label": t("Sounds") });
  const none = noMatch({ hook: "sfx-none", cmd: "sfx.clearFind", class: "sfx-empty", say: (text) => t("No sound matches “{text}”.", { text }) });
  o.browser.replaceChildren(search, groupSelect.root, count, none.root, list);
  const mark = (id: string | undefined) => {
    for (const b of list.querySelectorAll<HTMLElement>(".sfx-row")) b.setAttribute("aria-pressed", String(b.dataset.sfx === id));
  };

  const row = (s: Sound) =>
    button(
      { variant: "bare", cmd: "sfx.pick", args: s.id, attrs: { class: "sfx-row", data: { sfx: s.id, source: s.source }, title: `${s.label} · ${s.short ?? s.key}` } },
      h("span", { class: "sfx-row-label" }, s.label),
      ...(s.variants > 1 ? [h("span", { class: "sfx-row-n", title: t("{variants} variants", { variants: s.variants }) }, "×" + s.variants)] : []),
    );
  type Group = { key: string; title: string; items: Sound[] };
  search.addEventListener("focus", () => void loadOther().then((came) => came && index()), { once: true });
  effect(() => {
    known();
    const wanted = finds(query());
    // A sound that is what was typed comes before one a move of that name plays: "chém" gives the cuts, then the dodge's
    // whoosh a slash mixes in. Enter takes the first.
    const other = (s: Sound) => +!wanted(called.get(s.id)!);
    const shown = sounds.filter((s) => wanted(haystack.get(s.id)!)).sort((a, b) => other(a) - other(b));
    const groups = new Map<string, Group>();
    const put = (key: string, title: string, s: Sound) => {
      const g = groups.get(key) ?? { key, title, items: [] };
      g.items.push(s);
      groups.set(key, g);
    };
    for (const s of shown) {
      if (groupBy() === "source") put(s.source + "|" + s.group, `${SOURCES[s.source]} · ${s.group}`, s);
      else for (const w of whoOf(s)) put("who|" + w, w, s);
    }
    const ordered = [...groups.values()];
    if (groupBy() === "who") ordered.sort((a, b) => +(a.title === NO_USE) - +(b.title === NO_USE));
    count.textContent = shown.length === sounds.length ? t("{n} sounds", { n: sounds.length }) : t("{n} / {n2} sounds", { n: shown.length, n2: sounds.length });
    // keyed() runs `fill` on a group it keeps; a new group is filled as it is made.
    const fill = (el: HTMLElement, g: Group) => {
      // The count stands in the column of the rows' "×2", whatever the length of the title; a title that breaks keeps its
      // "·" at the end of the first line.
      el.querySelector("h3")!.replaceChildren(h("span", { class: "text-balance" }, g.title.replaceAll(" · ", "\u00a0· ")), " ", h("small", { class: "flex-none text-xs font-normal tabular-nums" }, String(g.items.length)));
      keyed(el.querySelector(".sfx-group-rows")!, g.items, (s) => s.id, row);
    };
    keyed(
      list,
      ordered,
      (g) => g.key,
      (g) => {
        const el = h("section", { class: "sfx-group", data: { group: g.key } }, h("h3", { data: { hook: "sfx-group" }, class: "sfx-group-title flex items-baseline justify-between gap-2 pr-1.5" }), h("div", { class: "sfx-group-rows" }));
        fill(el, g);
        return el;
      },
      fill,
    );
    none.show(query().trim(), ordered.length);
    mark(picked.peek()?.id);
  });
  effect(() => mark(picked()?.id));

  // ---- inspector ----
  const key = h("code", { class: "sfx-key" });
  const params = h("dl", { class: "sfx-params" });
  const usesBox = h("div", { data: { hook: "sfx-uses" }, class: "sfx-uses" });
  const body = h("div", { data: { hook: "sfx-facts" }, class: "sfx-inspector", hidden: true }, usesBox, h("h3", null, t("Parameters (view only)")), params, h("h3", null, t("Name in the code")), key);
  const empty = emptyState({ compact: true, class: "sfx-empty", say: t("Choose a sound to see the moves that use it and its parameters.") });
  const placed = onClips({ ...o.clips, shown: o.shown, own: o.own, byId, picked: () => ((sound) => sound && { sound, variant: variant.peek() })(picked.peek()), show: (v) => showTake(v) });
  o.inspector.replaceChildren(empty, body, h("div", { class: "sfx-inspector" }, placed.list));

  let take: ReturnType<typeof selectField> | null = null;
  let reverse: Map<string, string[]> | null = null;
  /** Which sounds mix in each sample; worked out once, the first time a sample is picked. */
  const usersOfSample = (id: string) => {
    if (!reverse) {
      reverse = new Map();
      for (const s of sounds) {
        if (s.sample) continue;
        for (let v = 0; v < s.variants; v++)
          for (const r of samplesOf(s.key, v)) {
            const l = reverse.get(r) ?? [];
            if (!l.includes(s.id)) l.push(s.id);
            reverse.set(r, l);
          }
      }
    }
    return reverse.get(id) ?? [];
  };
  const pickButton = (id: string) => {
    const s = byId.get(id);
    return s ? button({ variant: "bare", cmd: "sfx.pick", args: id, attrs: { data: { hook: "sfx-link" }, class: "sfx-link" } }, s.label) : null;
  };

  function showPicked(s: Sound) {
    empty.hidden = true;
    body.hidden = false;
    start.hidden = true;
    stage.hidden = false;
    title.textContent = s.label;
    meta.replaceChildren(badge(SOURCES[s.source], "secondary"), badge(s.group, "outline"));
    key.textContent = s.key;
    asPlayed.hidden = !performs?.(s);
    levels.show(s.sample ? null : s.key);
    takes.replaceChildren();
    take = null;
    if (s.variants > 1)
      takes.append(
        (take = selectField({
          label: t("Variant"),
          value: String(variant.peek()),
          options: Array.from({ length: s.variants }, (_, i) => ({ value: String(i), label: `${i + 1} / ${s.variants}` })),
          onChange: (v) => void commands.run("sfx.variant", Number(v)),
        })).root,
      );
    params.replaceChildren(...s.params.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)]));
    const uses = usesOf(s.key);
    const parts: Node[] = [];
    if (s.sample) {
      parts.push(h("h3", null, t("Sounds that use this sample")));
      const users = usersOfSample(s.id);
      parts.push(users.length ? h("div", { class: "sfx-links" }, users.map(pickButton)) : h("p", { data: { hook: "sfx-note" }, class: "sfx-note" }, t("No sound mixes this sample yet.")));
    } else {
      parts.push(h("h3", null, t("Moves that use this sound")));
      if (s.cue) parts.push(h("ul", null, h("li", null, h("strong", null, s.cue.owner), " · " + t("{group}, frame {frame}", { group: s.cue.group, frame: s.cue.frame }))));
      else if (uses.length) parts.push(h("ul", null, uses.map((u) => h("li", null, h("strong", null, u.who), " · ", u.move, " ", h("code", { class: "sfx-file" }, u.file)))));
      else parts.push(h("p", { data: { hook: "sfx-note" }, class: "sfx-note" }, t("No move plays it in the Studio.")));
      if (hasSamples) {
        const used = [...new Set(Array.from({ length: s.variants }, (_, v) => samplesOf(s.key, v)).flat())];
        parts.push(h("h3", null, t("Foley samples mixed in")));
        parts.push(used.length ? h("div", { class: "sfx-links" }, used.map(pickButton)) : h("p", { data: { hook: "sfx-note" }, class: "sfx-note" }, t("No foley mixed in: synthesised sound only.")));
      }
    }
    usesBox.replaceChildren(...parts);
  }

  // ---- main: the picked sound ----
  const title = h("h2", { data: { hook: "sfx-title" }, class: "sfx-title m-0 truncate text-xl font-semibold text-fg" });
  const meta = h("div", { class: "sfx-meta" });
  const takes = h("div", { class: "sfx-takes" });
  const asPlayed = button({ cmd: "sfx.perform", variant: "secondary", attrs: { title: t("Play through the fight's mixer: reverb, pitch spread and the project's Play level") } }, t("Listen as in the fight"));
  const actions = h(
    "div",
    { class: "sfx-actions flex flex-wrap items-center gap-2" },
    button({ cmd: "sfx.play", variant: "default", attrs: { title: t("Listen to the original sample (Space)") } }, icon("play"), t("Listen")),
    asPlayed,
    button({ cmd: "sfx.stop", variant: "outline" }, t("Stop")),
    takes,
  );
  const auto = button({ cmd: "sfx.auto", variant: "outline", size: "sm", attrs: { "aria-pressed": "false", title: t("Choosing a sound plays it") } }, t("Play when chosen"));
  const muteNote = h("p", { data: { hook: "sfx-note" }, class: "sfx-note", role: "status" });
  effect(() => (muteNote.textContent = muted() ? t("Sound is off: Listen plays nothing. Turn it on with the M key or the speaker button in the top bar.") : ""));
  /** Why the picked sound has no waveform, over the plots, with Try again. */
  const trouble = h("div", { data: { hook: "sfx-fail" }, class: "flex empty:hidden flex-wrap items-center gap-3 text-sm text-fg", role: "alert" });
  const measured = h("p", { data: { hook: "sfx-measured" }, class: "sfx-dock-title m-0 text-xs text-dim" });
  const wave = h("canvas", { data: { hook: "sfx-canvas" }, class: "sfx-canvas", "aria-label": t("Waveform"), role: "img" });
  const spec = h("canvas", { data: { hook: "sfx-canvas" }, class: "sfx-canvas", "aria-label": t("Spectrum"), role: "img" });
  const head = h("i", { data: { hook: "sfx-playhead" }, class: "sfx-playhead", hidden: true, "aria-hidden": "true" });
  const facts = h("dl", { class: "sfx-facts m-0 grid grid-cols-2 gap-3 @min-[560px]:grid-cols-4" });
  const numbers = h("table", { data: { hook: "sfx-numbers" }, class: "sfx-numbers" });
  const plot = (name: string, ...kids: Node[]) => h("figure", { class: "m-0 flex min-h-0 flex-col gap-1" }, h("figcaption", { class: "text-xs text-dim" }, name), h("div", { class: "sfx-plot" }, ...kids));
  const levels = soundLevels(o.own, (key) => sounds.find((s) => !s.sample && s.key === key)?.label ?? key);
  const stage = h(
    "div",
    { data: { hook: "sfx-stage" }, class: "sfx-stage flex min-h-full flex-col gap-4 p-5", hidden: true },
    h("div", { class: "flex flex-wrap items-start justify-between gap-3" }, h("div", { class: "flex min-w-0 flex-col gap-2" }, title, meta), auto),
    actions,
    muteNote,
    trouble,
    h("div", { data: { hook: "sfx-plots" }, class: "sfx-plots" }, plot(t("Waveform"), wave, head), plot(t("Spectrum, 20 Hz to 20 kHz"), spec)),
    levels.root,
    placed.root,
    facts,
    h("details", { data: { fold: "numbers" } }, h("summary", null, t("All measurements")), numbers),
    measured,
  );
  // Under 1280 px the list is folded away, and nothing on this page led to it.
  const openList = button({ variant: "outline", cmd: "ui.show", args: "panel:browser" }, t("Open the list"));
  const start = h("div", { class: "grid h-full place-items-center p-6" }, emptyState({ icon: icon("audioLines"), class: "sfx-empty", hook: "sfx-start", say: t("Choose a sound in the list. Arrows move between sounds, Enter chooses, Space plays."), actions: [openList] }));
  effect(() => {
    const listed = o.listed();
    if (listed && document.activeElement === openList) search.focus();
    openList.hidden = listed;
  });
  o.main.replaceChildren(h("div", { class: "sfx-main @container h-full overflow-auto font-sans" }, start, stage));
  let last: Measurement | null = null;
  function sized(c: HTMLCanvasElement) {
    const r = c.getBoundingClientRect(),
      k = devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * k)),
      hh = Math.max(1, Math.round(r.height * k));
    if (c.width !== w || c.height !== hh) Object.assign(c, { width: w, height: hh });
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, w, hh);
    return { g, w, h: hh, k };
  }
  function draw() {
    if (!last || !o.main.isConnected || !wave.offsetParent) return;
    const m = last;
    {
      const { g, w, h: H } = sized(wave);
      g.fillStyle = tokenColour("--st-highlight");
      const n = m.wave.max.length;
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w,
          top = H / 2 - m.wave.max[i] * (H / 2),
          bottom = H / 2 - m.wave.min[i] * (H / 2);
        g.fillRect(x, top, Math.max(1, w / n), Math.max(1, bottom - top));
      }
      g.fillStyle = tokenColour("--border");
      g.fillRect(0, H / 2, w, 1);
    }
    {
      const { g, w, h: H, k } = sized(spec);
      const n = m.spectrum.length;
      g.fillStyle = tokenColour("--st-highlight");
      for (let i = 0; i < n; i++) {
        // A strip over the bars holds the frequencies.
        const v = Math.max(0, 1 + m.spectrum[i] / 60) * (H - 18 * k);
        g.fillRect((i / n) * w, H - v, Math.max(1, w / n - 1), v);
      }
      g.fillStyle = tokenColour("--muted-foreground");
      g.font = `${12 * k}px system-ui, sans-serif`;
      for (const [hz, label] of [
        [100, "100 Hz"],
        [1000, "1 kHz"],
        [10000, "10 kHz"],
      ] as const)
        g.fillText(label, (Math.log(hz / 20) / Math.log(1000)) * w + 2 * k, 13 * k);
    }
  }
  new ResizeObserver(draw).observe(o.main);
  new ResizeObserver(draw).observe(wave);
  onTheme(draw);
  const dbText = (x: number, unit: string) => (Number.isFinite(x) ? measureMeters(x, 1, unit) : t("silent"));
  function showNumbers(s: Sound, v: number, m: Measurement) {
    last = m;
    measured.textContent = t("Measured: {label}{x} · {sampleRate} Hz. Measured in memory, not through the speakers.", { label: s.label, x: s.variants > 1 ? t(", variant {v}", { v: v + 1 }) : "", sampleRate: m.sampleRate });
    const rows: [string, string, string][] = [
      [t("Length", "time"), measureMeters(m.seconds, 3, "s"), "seconds"],
      [t("Peak"), dbText(m.peakDb, "dBFS"), "peakDb"],
      ["RMS", dbText(m.rmsDb, "dBFS"), "rmsDb"],
      [t("Loudest 100 ms"), dbText(m.loudest100Db, "dBFS"), "loudest100Db"],
      [t("Integrated loudness"), dbText(m.lufs, "LUFS"), "lufs"],
      [t("Highest momentary loudness"), dbText(m.momentaryMax, "LUFS"), "momentaryMax"],
      [t("Crest factor"), dbText(m.crestDb, "dB"), "crestDb"],
      [t("Left/right correlation"), m.correlation.toFixed(3), "correlation"],
      [t("Spectral centroid"), measureMeters(m.centroidHz, 0, "Hz"), "centroidHz"],
      [t("Strongest frequency"), measureMeters(m.dominantHz, 0, "Hz"), "dominantHz"],
      [t("85% of the energy below"), measureMeters(m.rolloffHz, 0, "Hz"), "rolloffHz"],
    ];
    const tile = (name: string, key: string) => h("div", { class: "flex flex-col gap-0.5 rounded-xl bg-inset p-3" }, h("dt", { class: "text-xs text-dim" }, name), h("dd", { class: "m-0 text-md font-semibold text-fg tabular-nums" }, rows.find((r) => r[2] === key)![1]));
    facts.replaceChildren(tile(t("Length", "time"), "seconds"), tile(t("Peak"), "peakDb"), tile(t("Loudness"), "lufs"), tile(t("Spectral centroid"), "centroidHz"));
    numbers.replaceChildren(h("tbody", null, rows.map(([k, val, key]) => h("tr", { data: { m: key } }, h("th", { scope: "row" }, k), h("td", null, val)))));
    draw();
  }

  // ---- doing ----
  let voice: AudioVoiceHandle | null = null;
  /** When the sound that plays is over, by performance.now(): a voice does not say. */
  let ends = 0;
  const sounding = () => !!voice && performance.now() < ends;
  let measuring = 0;
  /** The line over the waveform while the take plays; `seconds` is how long it lasts. */
  let run = 0;
  function follow(seconds: number) {
    const id = ++run,
      from = performance.now();
    head.hidden = false;
    const step = () => {
      const at = (performance.now() - from) / 1000 / seconds;
      if (id !== run) return;
      if (at >= 1 || !voice) return void (head.hidden = true);
      head.style.left = at * 100 + "%";
      requestAnimationFrame(step);
    };
    step();
  }
  function stop() {
    voice?.stop(0.02);
    voice = null;
    run++;
    head.hidden = true;
  }
  const AUTO = "vesper_studio_sfx_auto_v1";
  let autoOn = false;
  try {
    autoOn = localStorage.getItem(AUTO) === "1";
  } catch {
    // No storage: off.
  }
  auto.setAttribute("aria-pressed", String(autoOn));
  async function measureNow(s: Sound, v: number) {
    const token = ++measuring;
    measured.textContent = t("Measuring: {label}…", { label: s.label });
    const m = await measure(await render(s, v));
    if (token === measuring) showNumbers(s, v, m);
    return m;
  }
  /** Measure the sound on the page; when that fails, say why and leave nothing of the sound before it. */
  /** The sound on the page with this take of it. */
  function showTake(v: number) {
    variant.set(v);
    // Also "Try again" comes here, for a sound with one take, which has no list of them.
    if (take) take.select.value = String(v);
    measureOrTell(picked.peek()!, v);
  }
  function measureOrTell(s: Sound, v: number) {
    // Try again goes with the message; its focus moves to Listen.
    if (trouble.contains(document.activeElement)) actions.querySelector("button")!.focus();
    trouble.replaceChildren();
    measureNow(s, v).catch((e) => {
      if (s !== picked.peek() || v !== variant.peek()) return;
      last = null;
      for (const c of [wave, spec]) sized(c);
      for (const old of [measured, facts, numbers]) old.replaceChildren();
      trouble.replaceChildren(
        h("p", { class: "m-0" }, t("Could not measure: {error}", { error: (e as Error).message })),
        button({ variant: "outline", size: "sm", cmd: "sfx.variant", args: v, attrs: { class: "w-auto" } }, t("Try again")),
      );
    });
  }
  const sourceOf = (args: unknown) => {
    const a = (typeof args === "object" && args ? args : { id: args }) as { id?: unknown; variant?: unknown };
    const s = typeof a.id === "string" ? byId.get(a.id) : picked.peek();
    if (!s) throw new Error("no such sound: " + String(a.id));
    const v = typeof a.variant === "number" ? a.variant : s === picked.peek() ? variant.peek() : 0;
    if (!(v >= 0 && v < s.variants)) throw new Error(`${s.id} has ${s.variants} takes, not ${v + 1}`);
    return { s, v };
  };
  const has = () => !!picked.peek();
  /** The sound whose row has the focus. */
  const rowInFocus = () => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(".sfx-row")?.dataset.sfx ?? null;
  commands.add(
    { id: "sfx.clearFind", title: t("Clear the sound search"), group: t("SFX library"), enabled: () => !!query.peek(), run: () => (query.set((search.value = "")), search.focus()) },
    {
      id: "sfx.pick",
      title: t("Choose a sound in the SFX library"),
      group: t("SFX library"),
      run(id) {
        const s = byId.get(String(id));
        if (!s) throw new Error("no such sound: " + String(id));
        // Chosen elsewhere while the words in the box leave it out: they were for another sound.
        if (query.peek() && !finds(query.peek())(haystack.get(s.id)!)) query.set((search.value = ""));
        picked.set(s);
        variant.set(placed.picked(s.id));
        showPicked(s);
        measureOrTell(s, variant.peek());
        // The list is drawn again in the next frame when the words went.
        requestAnimationFrame(() => list.querySelector<HTMLElement>(`[data-sfx="${CSS.escape(s.id)}"]`)?.scrollIntoView({ block: "nearest" }));
        stop();
        if (autoOn && !output.isMuted) void commands.run("sfx.play");
      },
    },
    {
      id: "sfx.variant",
      title: t("Choose the sound's variant"),
      group: t("SFX library"),
      enabled: has,
      why: () => t("no sound is chosen"),
      run(n) {
        const s = picked.peek()!;
        const v = Number(n);
        if (!(v >= 0 && v < s.variants)) return;
        showTake(v);
        placed.variant(v);
      },
    },
    {
      id: "sfx.play",
      title: t("Listen to the chosen sound"),
      group: t("SFX library"),
      enabled: has,
      why: () => t("no sound is chosen"),
      async run() {
        const { s, v } = sourceOf(undefined);
        output.unlock();
        if (output.isMuted) return false;
        const b = await takeOf(o.library, s, v);
        stop();
        voice = output.play(b, s.gain ?? 1);
        ends = performance.now() + b.duration * 1000;
        // The waveform shows the take picked: another one may have been chosen while this one rendered.
        if (s === picked.peek() && v === variant.peek()) follow(b.duration);
        return true;
      },
    },
    {
      id: "sfx.stop",
      title: t("Stop the sound being played"),
      group: t("SFX library"),
      run: stop,
    },
    {
      id: "sfx.perform",
      title: t("Listen to the chosen sound as in the fight"),
      group: t("SFX library"),
      enabled: () => has() && !!performs?.(picked.peek()!),
      why: () => (has() ? t("the fight does not play this sound directly") : t("no sound is chosen")),
      async run() {
        const s = picked.peek()!;
        output.unlock();
        if (output.isMuted) return false;
        stop();
        const v = await perform!(s);
        // Another sound was chosen while the fight's sounds were made.
        if (s !== picked.peek()) {
          v?.stop(0);
          return false;
        }
        voice = v;
        // The fight draws the take and its pitch: as long as the one measured, and a little more. No line runs over the
        // waveform, which may be of another take.
        ends = performance.now() + (last?.seconds ?? 1) * 1100;
        return !!v;
      },
    },
    {
      id: "sfx.toggle",
      title: t("Play or stop the chosen sound"),
      group: t("SFX library"),
      keys: ["Space"],
      // On the stage Space is play.toggle, which runs this one here (apps/studio/timeline.ts `other`).
      scope: "list",
      enabled: () => o.shown() && (has() || !!rowInFocus()),
      why: () => t("no sound is chosen"),
      async run() {
        const id = rowInFocus();
        if (id && id !== picked.peek()?.id) {
          await commands.run("sfx.pick", id);
          if (!autoOn) await commands.run("sfx.play");
        } else await commands.run(sounding() ? "sfx.stop" : "sfx.play");
      },
    },
    {
      id: "sfx.auto",
      title: t("Play a sound when it is chosen"),
      group: t("SFX library"),
      run(on) {
        autoOn = typeof on === "boolean" ? on : !autoOn;
        auto.setAttribute("aria-pressed", String(autoOn));
        try {
          localStorage.setItem(AUTO, autoOn ? "1" : "0");
        } catch {
          // The choice lasts the visit.
        }
        return autoOn;
      },
    },
    {
      id: "sfx.measure",
      title: t("Measure the sound's waveform, spectrum and loudness"),
      group: t("SFX library"),
      enabled: () => has(),
      why: () => t("no sound is chosen"),
      run(args) {
        const { s, v } = sourceOf(args);
        return measureNow(s, v);
      },
    },
  );
}
