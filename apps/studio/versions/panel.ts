// The Versions tab of Animation (docs/planning/studio-next.md, CP3): a clip kept as it was, and what is different now, on the
// character itself, on one clock and one camera. A version is kept with "Keep this version", by itself when a note is written
// on the clip (so an agent's answer to the note has a before), or read from a file with a clip for the same bones.
// The clip as it is now is read again whenever another clip or another model comes under the open tab: a version is
// compared with what plays, never with what was read earlier.
import * as T from "three";
import type { AttachReport, ClipRef } from "../inspect";
import { int, t, tn, when } from "../lang";
import { nothingKept } from "../motions/last";
import { newId } from "../project/laid";
import { eachPose, framesOf, type PosedHost } from "../posed";
import { fpsOf, type Clip } from "../timeline";
import { toast } from "../toast";
import { emptyState } from "../ui/bits";
import { button, offWhy } from "../ui/button";
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed, selectField } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { lockWhileBusy } from "../ui/progress";
import { effect, every, type Read } from "../ui/store";
import { dataTable, measure as unit } from "../ui/table";
import { busy, job, startTask, type Task } from "../ui/tasks";
import { modelOf, readingOf, sizeOf, studioGhost, twinOf, type View } from "./ghost";
import { differences, fill, motionOf, pack, unpack, type Kind, type Motion, type Part } from "./pose";
import { KEEP, versions, type Version } from "./store";

export interface VersionsHost extends PosedHost {
  scene: T.Scene;
  skins(): T.SkinnedMesh[];
  /** What a mesh is drawn with now: its own material, or a material mode's. */
  paint(m: T.Mesh): T.Mesh["material"];
  /** The bones that swing by themselves, by name: a VRM's hair and cloth. */
  loose(): string[];
  /** The clip on the bar, and that it is not one of the item's own. */
  clip(): Clip | null;
  borrowed(): boolean;
  /** Seconds into it, also held; undefined while it has none. */
  time(): number | undefined;
  go(clip: string, t: number): boolean;
  /** The clips of a file, and one of them for the bones on stage: its tracks, or why not. */
  open(file: File): Promise<ClipRef[]>;
  fit(clip: ClipRef): { report: AttachReport; clip?: T.AnimationClip };
  /** The picture takes in two of the character, so far apart in metres (0: one). */
  beside(apart: number): void;
  /** Another note has a version, or one has none any more. */
  noted(): void;
  /** The tab is on screen. */
  shown: Read<boolean>;
}
interface Row {
  id: string;
  label: string;
  motion: Motion;
  /** null for one of a file. */
  kept: Version | null;
  parts: Part[];
}

const KIND: Record<Kind, string> = { turn: t("Turned", "of a bone"), place: t("Moved", "of a bone"), size: t("Size"), shape: t("Face") };
const muchOf = (p: Part) => (p.kind === "turn" ? `${Math.round(p.much)}°` : p.kind === "place" ? unit(p.much, 1, "cm") : unit(p.much * 100, 0, "%"));
const SAID = 12;

export function studioVersions(pane: HTMLElement, host: VersionsHost) {
  const ghost = studioGhost(host.scene, host.paint);
  let view: View = "over",
    effectsHidden = true,
    rows: Row[] = [],
    chosen: Row | null = null,
    now: { of: string; motion: Motion } | null = null,
    /** What the tab shows: item, clip and model; "" to look again. And what its rows are of. */
    stands = "",
    of = "",
    off: string | undefined,
    /** The one to choose when they are read again: it came back with Undo. */
    want = "",
    /** The clips of the file opened last. */
    file: { name: string; clips: ClipRef[] } | null = null,
    noted = new Map<string, string>();
  const notes = () => versions.noted().then((all) => void (noted = all), () => {}),
    ready = notes();

  const model = () => modelOf(host.skins());
  const place = () => {
    const c = host.clip(),
      m = model();
    return c && m ? `${host.item()}|${c.name}|${c.dur}|${m.uuid}` : "";
  };
  const why = () => {
    const c = host.clip();
    return !c
      ? t("Choose a clip first")
      : !model()
        ? t("This item has no skeleton")
        : host.borrowed()
          ? t("Choose one of the item's own clips first")
          : // It grows as it is played, and would begin again.
            c.open
            ? t("This clip has no end, so there is nothing to compare")
            : nothingKept();
  };

  // ---- Reading ----------------------------------------------------------------------------------------------------------
  /** The clip on the bar as it is now; null when it was stopped or another item came. */
  async function read(): Promise<Motion | null> {
    const at = place();
    if (now?.of === at) return now.motion;
    const c = host.clip()!,
      into = motionOf(readingOf(model()!), fpsOf(c), framesOf(c));
    let task: Task | undefined;
    try {
      if (!(await eachPose(host, [c], () => (task ??= startTask(t("Read the clip"), 1, "exclusive", false)), (_, f) => into.take(f)))) return null;
    } finally {
      task?.end();
    }
    if (place() !== at) return null;
    now = { of: at, motion: into.motion };
    return into.motion;
  }
  const loose = (v?: Version | null) => new Set([...host.loose(), ...(v?.loose ?? [])]);
  const labelOf = (v: Version) => when(v.at, { dateStyle: "medium", timeStyle: "short" });
  const other = (r: Pick<Row, "parts" | "motion">, is: Motion) => r.parts.length > 0 || later(r.motion, is) !== 0;
  /** Frames of the clip now that it was shorter by. */
  const later = (was: Motion, is: Motion) => is.frames - 1 - Math.round(((was.frames - 1) / was.fps) * is.fps);
  async function rowOf(v: Version, is: Motion): Promise<Row> {
    const motion = await unpack(v.motion);
    return { id: v.id, label: labelOf(v), motion, kept: v, parts: differences(is, motion, loose(v)) };
  }

  /** The tab under the clip that is there now: its versions, and the newest that is not as the clip is now. */
  async function follow() {
    const at = place();
    if (at === stands || busy.peek()) return;
    // Asked again under the same clip, the one of a file and the one chosen stay.
    const same = !!at && at === of;
    stands = of = at;
    if (!same) (rows = []), choose(null);
    if (!at || why()) return draw();
    const [item, clip] = [host.item(), host.clip()!.name],
      list = await versions.of(item, clip).catch(() => []),
      is = list.length && stands === at ? await read() : null;
    // Stopped, or something else came meanwhile: asked again.
    if (list.length && !is) {
      if (stands === at && place() !== at) stands = "";
      return draw();
    }
    const made: Row[] = [];
    for (const v of list) made.push(await rowOf(v, is!));
    if (stands !== at) return;
    rows = [...rows.filter((r) => !r.kept), ...made];
    const first = want || chosen?.id;
    want = "";
    choose(rows.find((r) => r.id === first) ?? rows.find((r) => other(r, is!)) ?? rows[0] ?? null);
    draw();
  }

  /** Keep the clip as it is. `note`: the one just written on it. The same as the newest: that one stands for it. */
  async function keep(note?: string) {
    now = null;
    const c = host.clip()!,
      item = host.item(),
      at = place(),
      is = await read();
    if (!is) return null;
    const list = await versions.of(item, c.name),
      last = list[0] && (await rowOf(list[0], is));
    const same = !!last && !other(last, is),
      v: Version = same ? { ...list[0], notes: [...list[0].notes, ...(note ? [note] : [])] } : { id: newId(), item, clip: c.name, at: Date.now(), notes: note ? [note] : [], loose: host.loose(), motion: await pack(is) };
    if (!same || note) await versions.put(v);
    if (!same) for (const old of list.slice(KEEP - 1)) await versions.drop(old.id);
    await notes();
    host.noted();
    if (place() === at) (stands = ""), await follow();
    return { id: v.id, same };
  }

  // ---- One of a file ------------------------------------------------------------------------------------------------------
  /** The clip of a file on the bones of the model, frame by frame on a second body: the one on stage is not touched. */
  function ofFile(ref: ClipRef, is: Motion): Motion | string {
    const { report, clip } = host.fit(ref);
    if (!report.ok || !clip) return t("{name} is for other bones: {reason}", { name: ref.name, reason: report.reason });
    const twin = twinOf(model()!),
      told = clip.tracks.map((k) => T.PropertyBinding.parseTrackName(k.name)),
      moved = new Set(told.map((k) => k.nodeName)),
      { nodes } = readingOf(model()!),
      twins = new Map(twin.pairs),
      own = new Map([...nodes].filter(([name]) => moved.has(name)).map(([name, o]) => [name, twins.get(o)!])),
      fps = ref.fps ?? 30,
      frames = Math.round((clip.duration - 1e-3) * fps) + 1,
      into = motionOf({ nodes: own, faces: [...own.values()].filter((o): o is T.Mesh => !!(o as T.Mesh).morphTargetInfluences?.length) }, fps, frames),
      mixer = new T.AnimationMixer(twin.top);
    mixer.clipAction(clip).setLoop(T.LoopRepeat, Infinity).play();
    for (let f = 0; f < frames; f++) {
      mixer.setTime(Math.min(f / fps, clip.duration - 1e-4));
      into.take(f);
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(twin.top);
    twin.free();
    fill(into.motion, is, new Set(told.map((k) => `${k.nodeName}.${k.propertyName}`)));
    return into.motion;
  }
  async function against(ref: ClipRef) {
    const was = place(),
      is = await read();
    if (!is || place() !== was) return false;
    const motion = ofFile(ref, is);
    rows = rows.filter((r) => r.kept);
    if (typeof motion === "string") {
      choose(rows[0] ?? null);
      draw(motion);
      return false;
    }
    const row: Row = { id: "file", label: `${file!.name} · ${ref.name}`, motion, kept: null, parts: differences(is, motion, loose()) };
    rows.unshift(row);
    choose(row);
    draw();
    return true;
  }
  async function open(f: File) {
    try {
      file = { name: f.name, clips: await host.open(f) };
    } catch (e) {
      return toast(t("Could not read the clip: {error}", { error: (e as Error).message }), { error: true });
    }
    const name = host.clip()?.name,
      own = file.clips.find((c) => c.name === name) ?? file.clips[0];
    pick.select.replaceChildren(...file.clips.map((c) => h("option", { value: c.id }, c.name)));
    if (!own) return draw(t("{name} has no clip.", { name: f.name }));
    pick.select.value = own.id;
    await against(own);
  }

  // ---- The tab ------------------------------------------------------------------------------------------------------------
  const chooser = h("input", { type: "file", accept: ".glb,model/gltf-binary", hidden: true, data: { hook: "versions-file" }, "aria-label": t("Choose a .glb file with a clip of this character") });
  chooser.addEventListener("change", () => {
    const f = chooser.files?.[0];
    chooser.value = "";
    if (f) void open(f);
  });
  const VIEWS: [View, string, string][] = [
    ["over", t("Over it"), t("Where it was before shows through in one colour, only where it is different")],
    ["beside", t("Side by side"), t("As it was on the left, as it is now on the right")],
    ["off", t("Off"), t("Only the clip as it is now")],
  ];
  const keepB = button({ variant: "default", size: "sm", cmd: "version.keep", attrs: { title: t("Keep how this clip moves now, to compare with after a change") } }, t("Keep this version")),
    fileB = button({ variant: "outline", size: "sm", cmd: "version.file", attrs: { title: t("Compare with a clip in a .glb file on this computer: nothing is changed") } }, icon("folder"), t("Compare with a file…")),
    views = VIEWS.map(([v, says, title]) => button({ variant: "outline", size: "sm", cmd: "version.view", args: v, attrs: { title, "aria-pressed": "false", data: { view: v } } }, says)),
    look = h("div", { class: "flex gap-1", role: "group", "aria-label": t("The other version") }, views),
    effects = button({ variant: "outline", size: "sm", cmd: "version.effects", attrs: { title: t("Effects cover both bodies: without them the motion is seen"), "aria-pressed": "true" } }, t("Hide the effects")),
    pick = selectField({ label: t("Clip in the file"), class: "ui-numfield [&>.ui-label]:flex-none", hook: "versions-clip", options: [], onChange: (id) => void against(file!.clips.find((c) => c.id === id)!) }),
    list = h("div", { class: "flex w-72 max-w-full flex-none flex-col gap-0.5", role: "group", "aria-label": t("Kept versions of this clip"), data: { hook: "versions-list" } }),
    sum = h("p", { class: "m-0 text-sm font-semibold text-fg", role: "status", data: { hook: "versions-sum" } }),
    more = h("p", { class: "m-0 text-xs text-dim empty:hidden" }),
    empty = emptyState({ compact: true, say: t("Keep this clip as it is before it is changed. Afterwards this tab shows on the character itself what is different.") });
  lockWhileBusy(keepB);
  lockWhileBusy(fileB);
  const table = dataTable<Part>({
    id: "versions",
    class: "[&_tbody_:is(td,th)]:align-middle [&_tbody_tr]:relative",
    label: t("What is different"),
    empty: t("Nothing is different."),
    columns: [
      {
        id: "part",
        label: t("Part"),
        value: (p) => p.name,
        cell: (p) =>
          button(
            { variant: "bare", cmd: "version.go", args: chosen!.parts.indexOf(p), attrs: { class: "ui-mark-go text-left after:absolute after:inset-0", title: t("Hold the clip at frame {n}, where this differs most", { n: int(p.worst) }) } },
            h("span", { translate: "no", lang: "en" }, p.name),
          ),
      },
      { id: "kind", label: t("What"), value: (p) => KIND[p.kind] },
      { id: "much", label: t("How much"), title: t("At the frame where it differs most"), num: true, value: (p) => chosen!.parts.length - chosen!.parts.indexOf(p), cell: muchOf },
      { id: "from", label: t("Frames"), title: t("From the first to the last frame"), num: true, value: (p) => p.from, cell: (p) => `${int(p.from)}–${int(p.to)}` },
      { id: "worst", label: t("Most at"), title: t("The frame where it differs most"), num: true, value: (p) => p.worst, cell: (p) => int(p.worst) },
    ],
  });
  const result = h("div", { class: "flex min-w-72 flex-1 flex-col gap-2" }, sum, more, table.root),
    body = h("div", { class: "flex flex-wrap items-start gap-x-6 gap-y-3" }, list, result);
  pane.append(
    h("div", { class: "flex flex-col gap-3", data: { ui: "versions" } }, h("div", { class: "flex flex-wrap items-center gap-2 [&_button]:w-auto" }, keepB, fileB, chooser, look, effects), pick.root, body, empty),
  );
  const ROW =
    "flex min-h-8 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg border-0 bg-transparent px-2 text-left font-sans text-sm text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:bg-tint aria-pressed:text-accent";

  /** `trouble`: what is wrong with the file, in place of the sum. */
  function draw(trouble = "") {
    const is = now?.of === stands ? now.motion : null;
    off = why();
    offWhy(keepB, off);
    offWhy(fileB, off);
    pick.root.hidden = !file || file.clips.length < 2 || !!off;
    empty.hidden = rows.length > 0 || !!trouble;
    body.hidden = !empty.hidden;
    look.hidden = effects.hidden = !chosen;
    for (const b of views) pressed(b, b.dataset.view === view);
    pressed(effects, effectsHidden);
    const held = list.contains(document.activeElement);
    list.replaceChildren(
      ...rows.map((r) =>
        h(
          "div",
          { class: "flex items-center gap-1", data: { version: r.id } },
          button(
            { variant: "bare", cmd: "version.show", args: r.id, attrs: { class: ROW, "aria-pressed": String(r === chosen), title: r.kept?.notes.length ? t("{when}, kept with a note", { when: r.label }) : r.label } },
            h("span", { class: "min-w-0 flex-1 truncate" }, r.label),
            h("small", { class: "flex-none text-xs text-dim" }, is && other(r, is) ? t("Different") : t("As now")),
          ),
          r.kept && button({ variant: "ghost", size: "icon", cmd: "version.drop", args: r.id, label: t("Delete the version of {when}", { when: r.label }), attrs: { class: "size-7 flex-none" } }, icon("trash")),
        ),
      ),
    );
    if (held) (list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? keepB).focus();
    const parts = chosen?.parts ?? [],
      by = chosen && is ? later(chosen.motion, is) : 0,
      top = parts[0];
    sum.textContent =
      trouble ||
      (!chosen
        ? ""
        : top
          ? tn("1 part is different", "{n} parts are different, most of all {name}: {much} at frame {f}", parts.length, { name: top.name, much: muchOf(top), f: int(top.worst) })
          : by
            ? t("The same motion, but another length")
            : t("The clip is as it was"));
    more.textContent = !chosen
      ? ""
      : [
          by > 0 ? tn("It is 1 frame longer now.", "It is {n} frames longer now.", by) : by < 0 ? tn("It is 1 frame shorter now.", "It is {n} frames shorter now.", -by) : "",
          parts.length > SAID ? t("The {n} that differ most are listed.", { n: SAID }) : "",
          host.loose().length ? t("Hair and cloth that swing by themselves are left out.") : "",
        ]
          .filter(Boolean)
          .join(" ");
    table.root.hidden = !parts.length;
    table.set(parts.slice(0, SAID));
  }
  function choose(r: Row | null) {
    chosen = r;
    const c = host.clip();
    if (r && c) {
      const name = c.name;
      ghost.show(model()!, now!.motion, r.motion, r.parts, () => (host.clip()?.name === name ? host.time() : undefined));
    } else ghost.clear();
    dress();
  }
  /** The picture for the view, while the tab is on screen. */
  function dress() {
    const as = chosen && host.shown.peek() ? view : "off",
      apart = as === "beside" ? 0.8 * sizeOf(host.skins()) : 0;
    ghost.look(as, apart, effectsHidden);
    host.beside(apart);
  }
  effect(() => {
    host.shown();
    dress();
  });
  every(
    host.shown,
    () => {
      void follow();
      if (why() !== off) draw();
    },
    200,
  );

  // ---- Commands -----------------------------------------------------------------------------------------------------------
  const group = t("Versions"),
    // The clip may just have been changed for another, whose versions are not read yet.
    here = () => place() === stands,
    has = () => !!chosen && here(),
    none = () => t("keep a version first");
  commands.add(
    job({
      id: "version.keep",
      title: t("Keep this version of the clip"),
      group,
      enabled: () => !why(),
      why,
      async run() {
        const got = await keep();
        if (got) toast(got.same ? t("The clip is as in the newest version: that one stands for it.") : t("This version is kept. Change the clip, then look here again."));
        return got?.id ?? null;
      },
    }),
    job({ id: "version.file", title: t("Compare the clip with one in a file"), group, enabled: () => !why(), why, run: () => chooser.click() }),
    { id: "version.show", title: t("Choose the version to compare with"), group, enabled: () => rows.length > 0 && here(), why: none, run: (id) => (choose(rows.find((r) => r.id === id) ?? chosen), draw()) },
    { id: "version.view", title: t("See the other version over the clip, beside it, or not"), group, enabled: has, why: none, run: (v) => VIEWS.some(([x]) => x === v) && ((view = v as View), dress(), draw()) },
    { id: "version.effects", title: t("Hide the effects while versions are compared"), group, enabled: has, why: none, run: (on) => ((effectsHidden = typeof on === "boolean" ? on : !effectsHidden), dress(), draw()) },
    {
      id: "version.go",
      title: t("Go to the frame where a part differs most"),
      group,
      enabled: () => !!chosen?.parts.length && here(),
      why: none,
      run(i) {
        const p = chosen!.parts[Number(i)],
          c = host.clip();
        return !!p && !!c && host.go(c.name, p.worst / fpsOf(c));
      },
    },
    {
      id: "version.note",
      title: t("Go to a note, with the clip as it was over the clip as it is now"),
      group,
      enabled: () => noted.size > 0,
      why: () => t("no note was written on a clip yet"),
      async run(note) {
        await commands.run("notes.go", note);
        await commands.run("ui.show", "dock:versions");
        stands = "";
        await follow();
        const r = rows.find((r) => r.id === noted.get(String(note)));
        if (r) choose(r), draw();
        return !!r;
      },
    },
    {
      id: "version.drop",
      title: t("Delete a kept version"),
      group,
      enabled: () => rows.some((r) => r.kept),
      why: none,
      async run(id) {
        const v = rows.find((r) => r.id === id)?.kept;
        if (!v) return;
        const again = async () => {
            stands = "";
            await notes();
            host.noted();
          },
          go = () => versions.drop(v.id).then(again),
          back = () => versions.put(v).then(() => ((want = v.id), again()));
        await go();
        const step = history.push({ label: t("Delete the version of {when}", { when: labelOf(v) }), undo: () => void back(), redo: () => void go() });
        toast(t("The version of {when} is deleted", { when: labelOf(v) }), { action: { label: t("Undo"), run: () => history.take(step) } });
        await follow();
      },
    },
  );
  draw();

  return {
    /** A note was written: its clip is kept as it is, for a before when the note is answered. */
    async note(id: string, clip: string) {
      if (host.clip()?.name !== clip || why() || busy.peek()) return;
      await keep(id).catch((e) => console.warn("a version for the note:", e));
    },
    /** The version kept with a note, if there is one. */
    of: (note: string) => noted.get(note),
    /** What was kept before this page is read. */
    ready,
    /** What is on the stage beside the clip; `bare`: the effects are hidden meanwhile. The rest is for tests. */
    get shown() {
      return { view, bare: effectsHidden, chosen: chosen && { id: chosen.id, parts: chosen.parts }, rows: rows.map((r) => r.id), ghost: ghost.shown };
    },
  };
}
export type Versions = ReturnType<typeof studioVersions>;
