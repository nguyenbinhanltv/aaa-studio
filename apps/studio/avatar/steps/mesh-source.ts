// Where the head and body meshes come from, chosen in step 2 · Ảnh (docs/planning/character-sources.md, round 3; the
// kit knows Tripo only):
//   - tripo   the agent makes them with Tripo (the kit's request, unchanged; costs Tripo credit);
//   - agent   the agent builds them from the 8 images with scripts;
//   - file    the user's own FBX files: one for the head, one for the body, then on to Kiểm mesh without the agent.
// The choice is saved with the character (PATCH …/early {meshSource}) and goes into the requests of steps 2 and 3. Kiểm
// mesh (./mesh.ts) reads it for its buttons: a file is changed or turned there, the other two are built again.
import { t } from "../../lang";
import { h } from "../../ui/dom";
import { button, offWhy, WRAP } from "../../ui/button";
import { commands } from "../../ui/commands";
import { pressed } from "../../ui/field";
import { history } from "../../ui/history";
import { offer } from "../../ui/palette";
import { computed, effect, signal } from "../../ui/store";
import { errorWords, fileBytes, type Early } from "../api";
import { changeScope } from "../scope";
import { MESH_SOURCES, type MeshSource } from "../steps";
import type { EarlyState, Workshop } from "./steps13";

const GROUP = t("Character workshop");
type Part = "head" | "body";
const PARTS: readonly Part[] = ["head", "body"];
const NAMES: Record<MeshSource, string> = { tripo: "Tripo", agent: t("The agent builds"), file: t("My FBX files") };
const SAYS: Record<MeshSource, string> = {
  tripo: t("The agent makes the meshes with Tripo. This costs Tripo credit."),
  agent: t("The agent builds the meshes from the 8 images with scripts, without Tripo. Slower, and the parts come out separate."),
  file: t("Use your own models: one FBX for the head with the hair, one for the body with the clothes, without bones."),
};
const PICK: Record<Part, string> = { head: t("Choose the head FBX"), body: t("Choose the body FBX") };
const CHANGE: Record<Part, string> = { head: t("Change the head FBX"), body: t("Change the body FBX") };

export function meshSource(w: Workshop, E: EarlyState) {
  const here = computed(() => E.on() && (w.view() === "images" || w.view() === "candidates"));
  const source = computed<MeshSource>(() => E.data()?.meshSource ?? "tripo");
  const files = computed(() => (E.data()?.candidates ?? {}) as Partial<Record<Part, { url: string; name?: string; orientation?: number[] | null } | null>>);
  const both = computed(() => PARTS.every((p) => files()[p]));
  const busy = signal(false);
  /** The part whose file is on its way: a large one takes seconds, and its row says so. */
  const reading = signal<Part | null>(null);
  const why = () => (!here() ? t("only in the Images and Meshes steps") : E.ro() ? (w.locked() ? t("the agent is working on this character") : t("this is a past step")) : busy() ? t("a file is being saved") : undefined);
  /** Why a button of these is off. The one pressed stays on while its save runs, or the keyboard would lose its place. */
  const off = (b: HTMLButtonElement) => (busy() && b === document.activeElement ? undefined : why());
  const fileWhy = () => why() ?? (source() !== "file" ? t("only when the meshes come from your own files") : undefined);

  /** One save on the character on view, after the one before it (Ctrl+Z may come while a file is being saved). */
  let last: Promise<unknown> = Promise.resolve();
  function save(change: (id: string) => Promise<Early>, failed: (words: string) => string): Promise<boolean> {
    const id = E.id();
    if (!id) return Promise.resolve(false);
    const mine = last.then(() => send(id, change, failed));
    last = mine;
    return mine;
  }
  /** What waits goes first; the answer is the step's new data. */
  async function send(id: string, change: (id: string) => Promise<Early>, failed: (words: string) => string) {
    busy.set(true);
    try {
      await E.flush();
      const d = await change(id);
      if (E.id() === id) E.adopt(d, true);
      void w.refresh();
      return true;
    } catch (e) {
      const said = failed(errorWords(e));
      w.toast(said);
      w.note(said);
      return false;
    } finally {
      busy.set(false);
    }
  }
  /** One of the user's files as it is now, read back from the character, to give it again later. */
  async function copyOf(part: Part) {
    const { url, name, orientation } = files.peek()[part]!;
    return { part, name, turns: (orientation?.[2] ?? 0) / 90, file: new Blob([await fileBytes(url)]) };
  }
  type Copy = Awaited<ReturnType<typeof copyOf>>;
  async function giveAgain(id: string, f: Copy) {
    let d = await w.api.putModel(id, f.part, f.file, f.name);
    for (let i = 0; i < f.turns; i++) d = await w.api.patchEarly(id, { turn: f.part });
    return d;
  }
  /** The user's files as they were when another source took their place (it starts without them): they come back with
   *  their choice, by its button or Ctrl+Z, while this page is open. */
  const kept = new Map<string, Copy[]>();
  async function choice(id: string, next: MeshSource) {
    if (source.peek() === "file") kept.set(id, await Promise.all(PARTS.filter((p) => files.peek()[p]).map(copyOf)));
    let d = await w.api.patchEarly(id, { meshSource: next });
    if (next === "file") for (const f of kept.get(id) ?? []) d = await giveAgain(id, f);
    return d;
  }
  const setSource = (next: MeshSource) => save((id) => choice(id, next), (e) => t("Could not change where the meshes come from: {e}", { e }));
  async function choose(next: MeshSource) {
    const old = source.peek(),
      scope = changeScope(w, "images");
    if (next === old || !(await setSource(next))) return false;
    const put = (v: MeshSource) => () => setSource(v);
    history.push({ label: t("Where the meshes come from"), scope, undo: put(old), redo: put(next) });
    return next;
  }

  // ---- the user's files ----
  /** Which file a mesh of a character has, by the order they were given in: a turn is of the file it turned, and only
   *  that. */
  const given = new Map<string, number>();
  let gave = 0;
  const has = (key: string, ...ids: (number | undefined)[]) => () => (source.peek() === "file" && ids.includes(given.get(key)) ? undefined : t("a mesh file changed since"));
  /** The part turned last, by a press or by Ctrl+Z, or whose file Ctrl+Z changed: Meshes shows it from the front (./mesh.ts). */
  const turned = signal<{ part: Part } | null>(null);
  /** `times` quarter turns of a file, one save each: the server turns it one way only. */
  async function quarters(part: Part, times: number) {
    turned.set({ part });
    reading.set(part);
    const turnOne = (id: string) => w.api.patchEarly(id, { turn: part });
    const ok = await save(
      async (id) => {
        for (let i = 1; i < times; i++) await turnOne(id);
        return turnOne(id);
      },
      (e) => t("Could not turn the mesh: {e}", { e }),
    );
    reading.set(null);
    return ok;
  }
  async function turn(part: Part) {
    const key = E.id() + part,
      scope = changeScope(w, w.place.peek(), has(key, given.get(key)));
    if (!(await quarters(part, 1))) return false;
    history.push({ label: part === "head" ? t("Turn the head") : t("Turn the body"), scope, undo: () => quarters(part, 3), redo: () => quarters(part, 1) });
    return true;
  }
  let asked: Part = "head";
  const picker = h("input", { type: "file", accept: ".fbx", hidden: true, tabIndex: -1, "aria-hidden": "true" });
  picker.addEventListener("change", () => {
    const f = picker.files?.[0];
    picker.value = "";
    if (f) void upload(asked, f);
  });
  /** Another file for a mesh, saved; the one it had is copied first (`was`), for Ctrl+Z. */
  async function replace(part: Part, id: number | undefined, give: (id: string) => Promise<Early>) {
    const key = E.id() + part;
    let was: Copy | undefined;
    reading.set(part);
    const ok = await save(
      async (id) => {
        // One that cannot be read any more has no way back, but must not keep the new one out.
        if (E.id() === id && files.peek()[part]) was = await copyOf(part).catch(() => undefined);
        return give(id);
      },
      (e) => (part === "head" ? t("Could not use this file for the head: {e}", { e }) : t("Could not use this file for the body: {e}", { e })),
    );
    reading.set(null);
    if (ok) id === undefined ? given.delete(key) : given.set(key, id), history.moved();
    return { ok, was };
  }
  async function upload(part: Part, file: Blob) {
    const name = (file as File).name ?? "",
      key = E.id() + part,
      before = given.get(key),
      now = ++gave,
      scope = changeScope(w, w.place.peek(), has(key, before, now));
    const { ok, was } = await replace(part, now, (id) => w.api.putModel(id, part, file, name));
    if (!ok) return false;
    if (was) {
      // The one of the two files the character does not have now.
      let other = was;
      const swap = (to: number | undefined) => async () => {
        const r = await replace(part, to, (id) => giveAgain(id, other));
        if (r.ok) turned.set({ part });
        if (r.ok && r.was) other = r.was;
        return r.ok;
      };
      history.push({ label: CHANGE[part], scope, undo: swap(before), redo: swap(now) });
    }
    w.note(part === "head" ? t("The head mesh is now the file {name}.", { name }) : t("The body mesh is now the file {name}.", { name }));
    return true;
  }

  commands.add(
    {
      id: "avatar.meshSource",
      title: t("Choose where the meshes come from"),
      group: GROUP,
      enabled: () => !why() && w.view() === "images",
      why: () => why() ?? (w.view() !== "images" ? t("only in the Images step") : undefined),
      run: (s) => (MESH_SOURCES.includes(s as MeshSource) ? choose(s as MeshSource) : false),
    },
    {
      id: "avatar.meshFile",
      title: t("Choose or change a mesh file"),
      group: GROUP,
      enabled: () => !fileWhy(),
      why: fileWhy,
      // The part, or {part, file} (a test) to send a file without the file picker.
      run: (a) => {
        const { part, file } = (typeof a === "string" ? { part: a } : (a ?? {})) as { part?: string; file?: unknown };
        if (part !== "head" && part !== "body") return false;
        if (file instanceof Blob) return upload(part, file);
        asked = part;
        return void picker.click();
      },
    },
    {
      id: "avatar.meshTurn",
      title: t("Turn a mesh file a quarter round"),
      group: GROUP,
      enabled: () => !fileWhy() && both(),
      why: () => fileWhy() ?? (!both() ? t("both the head and body meshes are needed") : undefined),
      run: (part) => (part === "head" || part === "body" ? turn(part) : false),
    },
    {
      id: "avatar.toMeshes",
      title: t("Go on to Meshes"),
      group: GROUP,
      keys: ["Shift+Y"],
      enabled: () => !fileWhy() && both() && w.view() === "images",
      why: () => fileWhy() ?? (!both() ? t("both the head and body files are needed") : t("only in the Images step")),
      run: () => save((id) => w.api.useModels(id), (e) => t("Could not go on to Meshes: {e}", { e })),
    },
  );
  offer("avatar.meshSource", () => MESH_SOURCES.map((s) => ({ args: s, label: NAMES[s] })));
  offer("avatar.meshFile", () => PARTS.map((p) => ({ args: p, label: PICK[p] })));
  offer("avatar.meshTurn", () => [
    { args: "head", label: t("Turn the head") },
    { args: "body", label: t("Turn the body") },
  ]);

  // ---- the Bước pane at Ảnh: the choice, what it means, the two files ----
  const title = t("Where the meshes come from");
  const choices = MESH_SOURCES.map((s) => button({ variant: "outline", size: "sm", cmd: "avatar.meshSource", args: s, attrs: { data: { source: s }, title: SAYS[s] } }, NAMES[s]));
  const says = h("p", { class: "av-muted", "aria-live": "polite", data: { hook: "mesh-source" } });
  const rows = PARTS.map((p) => {
    const name = h("dd", { data: { meshFile: p }, class: "truncate", "aria-live": "polite" });
    const pick = button({ variant: "outline", size: "sm", cmd: "avatar.meshFile", args: p, attrs: { data: { pick: p } } }, PICK[p]);
    return { p, name, pick };
  });
  const own = h("div", { class: "flex flex-col gap-2" }, h("dl", { class: "av-kv" }, rows.map(({ p, name }) => [h("dt", null, p === "head" ? t("Head") : t("Body")), name])), h("div", { class: "av-actions " + WRAP }, rows.map((r) => r.pick)));
  const pane = h("section", { class: "av-s13-pane av-sec mb-3", data: { pane: "mesh-source" }, "aria-label": title }, h("h4", null, title), h("div", { class: "av-actions " + WRAP, role: "group", "aria-label": title }, choices), says, own, picker);
  w.stepTools.append(pane);
  effect(() => {
    const s = source(),
      f = files(),
      now = reading();
    pane.hidden = !here() || w.view() !== "images" || !E.data();
    for (const b of choices) {
      pressed(b, b.dataset.source === s);
      offWhy(b, off(b));
    }
    if (says.textContent !== SAYS[s]) says.textContent = SAYS[s];
    own.hidden = s !== "file";
    for (const { p, name, pick } of rows) {
      const has = f[p],
        said = p === now ? t("Reading the file…") : has ? has.name || t("Received") : t("Not chosen yet"),
        words = has ? CHANGE[p] : PICK[p];
      if (name.textContent !== said) name.textContent = name.title = said;
      if (pick.textContent !== words) pick.textContent = words;
      offWhy(pick, off(pick));
    }
  });
  return { source, both, off, reading, turned, CHANGE };
}
export type MeshSourceState = ReturnType<typeof meshSource>;
