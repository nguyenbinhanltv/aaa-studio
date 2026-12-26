// Round A4 (docs/planning/charakuru.md section 4): steps 1-3 of Xưởng nhân vật, Nguồn, Ảnh and Kiểm mesh, with the
// Charakuru kit 2.0.0's behaviour (charakuru/public/app/steps/early.mjs, early-3d.mjs; tests/fixtures/
// avatar-workflow.json) on the Studio's interface. This module holds what the three share, as the kit's early.mjs does:
//   - the open character's data of the early steps (GET …/early), asked for again when the character changes on the
//     server (its updatedAt moves) unless one of our own saves is on its way;
//   - the marks as the user has them, saved 400 ms after the last change (a newer edit wins over an older answer),
//     and the marked pictures for the agent, drawn 900 ms after a change, only for the images whose marks changed;
//   - flush(): the requests read what the steps saved, so pending saves go first;
//   - read-only while looking back at a step already passed, while the agent works on the character, or while the state
//     on view is the other one of its last job (../last-job.ts): `seen` and `seenMarks` are what is drawn.
// The steps themselves are ./source.ts, ./images.ts and ./mesh.ts; they plug into the workspace's frame (the viewport's
// foot, wide for the two picture steps), the Bước pane's step tools, the stage's builders and the agent buttons' gates.
import { t } from "../../lang";
import "./steps13.css";
import { h } from "../../ui/dom";
import { history } from "../../ui/history";
import { computed, effect, signal, type Read, type Signal } from "../../ui/store";
import { errorWords, type AvatarApi, type Character, type Early, type Request } from "../api";
import type { Around } from "../last-job";
import type { requestFlow } from "../requests";
import type { KindId, Place } from "../steps";
import type { avatarStage } from "../stage";
import { marksOf, overlayPng, IMAGE_KEYS, type ImageKey, type Marks } from "./marks";
import { sourceStep } from "./source";
import { imagesStep } from "./images";
import { meshSource } from "./mesh-source";
import { meshStep } from "./mesh";
import type { Reference } from "./reference";

/** Whether a kind can be asked now: no button of the step's row (hidden), refused with a reason (why), other words. */
export interface AskGate {
  hidden?: boolean;
  why?: string;
  label?: string;
}
/** What the workspace (apps/studio/avatar/workspace.ts) gives the steps. */
export interface Workshop {
  api: AvatarApi;
  shown: Read<boolean>;
  chosen: Read<Character | null>;
  place: Read<Place | null>;
  view: Read<Place | null>;
  locked: Read<boolean>;
  reviewing: Read<boolean>;
  request: Read<Request | null>;
  /** The viewport's frame and the Bước pane's slot. */
  frame: HTMLElement;
  stepTools: HTMLElement;
  stage: ReturnType<typeof avatarStage>;
  /** The approved picture beside the model (HU9), and the addresses of the eight pictures it shows. */
  reference: Reference;
  pictures: Signal<Early["images"] | null>;
  /** The state before the agent's last job, or after it. */
  last: Around;
  /** What a kind takes from the screen, beside what its button or an agent has `given`. */
  askInput: Partial<Record<KindId, (given?: Record<string, unknown>) => Record<string, unknown> | Promise<Record<string, unknown>>>>;
  askGate: Partial<Record<KindId, () => AskGate>>;
  /** The steps that have tools of their own (the frame drops its placeholder line). */
  withTools: Set<Place>;
  /** What to change when a kind makes something again, and the picture sent with it (../requests.ts). */
  again: ReturnType<typeof requestFlow>["again"];
  toast(text: string): void;
  note(line: string): void;
  refresh(): Promise<void>;
}

const MINE: readonly Place[] = ["source", "images", "candidates"];
const WAIT = { marks: 400, overlays: 900 };

/** The shared state of steps 1-3 for the character on view. */
export function earlyState(w: Workshop) {
  const data = signal<Early | null>(null);
  const marks = signal<Marks>({ seq: 0, items: [] });
  const failed = signal<string | null>(null);
  let forId: string | null = null,
    stamp: string | null = null,
    loading: Promise<void> | null = null;
  const pend = { marks: false };
  let version = 0,
    timer = 0;
  /** Who waits for the save on its way: every change since the last one goes with it. */
  const waiting: ((saved: boolean) => void)[] = [];
  /** The marks before the undo or redo that waits to be saved: refused, its step stays, and so do they. */
  let before: Marks | null = null;
  const on = computed(() => w.shown() && !!w.view() && MINE.includes(w.view()!));
  /** Nothing may be changed: looking back, or the agent works on the character. */
  const ro = computed(() => w.reviewing() || w.locked() || !!w.last.look());
  const whyRo = () => (w.locked() ? t("the agent is working on this character") : w.last.look() ? t("this is not how the character is now") : t("this is a past step"));
  const seen = computed(() => w.last.look()?.early ?? data());
  const seenMarks = computed(() => (w.last.look() ? marksOf(w.last.look()!.early.marks) : marks()));

  function adopt(d: Early, force = false) {
    data.set(d);
    if (w.chosen.peek()?.id === d.id) w.pictures.set(d.images);
    stamp = d.updatedAt;
    if (!pend.marks || force) marks.set(marksOf(d.marks));
  }
  async function load(id: string) {
    loading = (async () => {
      try {
        const d = await w.api.getEarly(id);
        if (forId !== id) return;
        failed.set(null);
        adopt(d);
      } catch (e) {
        if (forId === id) failed.set(errorWords(e));
      } finally {
        loading = null;
      }
    })();
    await loading;
  }
  // Fetch when another character opens or this one changed on the server.
  function follow(c: { id: string }) {
    if (c.id !== forId) {
      // Marks and notes that wait are saved now, on the character they were made on.
      if (pend.marks && forId) void send(forId, version);
      forId = c.id;
      stamp = null;
      pend.marks = false;
      clearTimeout(timer);
      data.set(null);
      marks.set({ seq: 0, items: [] });
      failed.set(null);
    }
  }
  effect(() => {
    const c = w.chosen();
    if (!on() || !c) return;
    follow(c);
    if (loading || (stamp && stamp === c.updatedAt) || pend.marks) return;
    void load(c.id);
  });
  /** The data of the character on view, read (a request asked right after picking waits for it). */
  async function ready() {
    const c = w.chosen.peek();
    if (!on.peek() || !c) return;
    follow(c);
    if (loading) await loading;
    else if (!data.peek()) await load(c.id);
  }

  function answer(all: typeof waiting, saved: boolean) {
    for (const done of all) done(saved);
  }
  async function send(id: string, v: number) {
    const all = waiting.splice(0),
      back = before;
    before = null;
    try {
      const d = await w.api.patchEarly(id, { marks: marks.peek() });
      answer(all, true);
      if (forId !== id) return;
      if (version === v) pend.marks = false;
      data.set(d);
      stamp = d.updatedAt;
    } catch (e) {
      if (forId === id && version === v) {
        pend.marks = false;
        if (back) marks.set(back), overlays();
      }
      answer(all, false);
      w.toast(t("Could not save the marks: {e}", { e: errorWords(e) }));
      w.note(t("Could not save the marks: {e}", { e: errorWords(e) }));
      void w.refresh();
    }
  }
  /** Set the marks (an edit on screen): saved a short wait after the last change, the agent's pictures redrawn.
   *  Answers whether they were saved. */
  function setMarks(next: Marks): Promise<boolean> {
    const id = forId;
    if (!id) return Promise.resolve(false);
    before = history.replaying ? (before ?? marks.peek()) : null;
    marks.set(next);
    pend.marks = true;
    const v = ++version;
    clearTimeout(timer);
    timer = window.setTimeout(() => void send(id, v), WAIT.marks);
    overlays();
    return new Promise((done) => waiting.push(done));
  }
  /** The requests read what the steps saved: send what waits first. */
  async function flush() {
    if (pend.marks && forId) {
      clearTimeout(timer);
      await send(forId, version);
    }
    clearTimeout(overlayTimer);
    drawing = drawing.then(() => draw(forId));
    await drawing;
  }

  // ---- the marked pictures for the agent -------------------------------------------------------------------------
  const sent = new Map<string, string>();
  let overlayTimer = 0,
    drawing: Promise<void> = Promise.resolve();
  const imageUrl = (k: ImageKey) => data.peek()?.images?.[k]?.url ?? "";
  function overlays() {
    clearTimeout(overlayTimer);
    const id = forId;
    overlayTimer = window.setTimeout(() => (drawing = draw(id)), WAIT.overlays);
  }
  async function draw(id: string | null) {
    if (!id) return;
    const all = marks.peek().items;
    for (const k of IMAGE_KEYS) {
      if (forId !== id) return;
      const on = all.map((m, i) => ({ mark: m, num: i + 1 })).filter((x) => x.mark.key === k && x.mark.type !== "whole");
      const sig = JSON.stringify([imageUrl(k), on.map((x) => [x.mark.id, x.mark.points, x.mark.color, x.num])]);
      const key = id + k;
      if (sent.get(key) === sig) continue;
      try {
        if (!on.length) {
          if (sent.has(key)) await w.api.putOverlay(id, k, new Blob([]));
          sent.set(key, sig);
          continue;
        }
        if (!imageUrl(k)) continue;
        await w.api.putOverlay(id, k, await overlayPng(imageUrl(k), on));
        sent.set(key, sig);
      } catch (e) {
        w.note(t("Could not send the marked image ({k}): {e}", { k, e: errorWords(e) }));
      }
    }
  }

  return { data, marks, seen, seenMarks, failed, ro, whyRo, on, setMarks, flush, adopt, ready, reload: () => (forId ? load(forId) : Promise.resolve()), id: () => forId };
}
export type EarlyState = ReturnType<typeof earlyState>;

/** Steps 1-3 into the workspace. Returns what __studio.avatar.early shows. */
export function steps13(w: Workshop) {
  const E = earlyState(w);
  const box = h("div", { class: "av-s13", data: { ui: "avatar-sheet" } });
  w.frame.append(box);
  for (const p of MINE) w.withTools.add(p);
  // The two picture steps take the whole viewport under the strip; the mesh check stays at the foot.
  effect(() => {
    const wide = E.on() && (w.view() === "source" || w.view() === "images");
    if (wide !== ("wide" in w.frame.dataset)) wide ? (w.frame.dataset.wide = "") : delete w.frame.dataset.wide;
  });
  // The requests read what the steps saved (the server makes their input): what waits to be saved goes first.
  for (const k of ["images", "image-fix", "models", "materials"] as const) w.askInput[k] = async () => (await E.flush(), {});
  const source = sourceStep(w, E, box);
  const from = meshSource(w, E);
  const images = imagesStep(w, E, box, from);
  const mesh = meshStep(w, E, box, from);
  return {
    /** The early data on view, plain values (for tests and agents). */
    state: () => {
      const d = E.data.peek();
      return {
        id: E.id(),
        loaded: !!d,
        error: E.failed.peek(),
        readOnly: E.ro.peek(),
        source: d?.source ? { width: d.source.width, height: d.source.height } : null,
        images: IMAGE_KEYS.filter((k) => d?.images?.[k]),
        marks: E.marks.peek().items.map((m, i) => ({ n: i + 1, id: m.id, key: m.key, type: m.type, note: m.note, points: m.points.length })),
        candidates: d?.candidates ? Object.keys(d.candidates) : [],
        meshSource: from.source.peek(),
        ...source.state(),
        ...images.state(),
        ...mesh.state(),
      };
    },
    flush: E.flush,
    /** The mesh on view is still being read. */
    loading: mesh.loading,
    /** Resolves once the data of the character on view is read. */
    ready: E.ready,
    /** The user's own mesh files take the place of the agent in Ảnh: the way on, and whether both are there. */
    ownMeshes: () => from.source() === "file" && { ready: from.both() },
    /** There is a source picture (Đặc điểm cần giữ shows then, as in the kit). */
    hasSource: source.hasSource,
  };
}
