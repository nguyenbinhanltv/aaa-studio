// The studio's shader lab: the uniforms of every shader material in the scene, live. A value set here is held over
// the game's own writes (applied before each draw by render hook shader.hold, after the game has updated the frame), so an effect's
// `uProgress` can be scrubbed by hand. Presets of held values are kept in this browser (localStorage) and as JSON.
// See docs/studio/guide.md. Material keys (U2.4) come from apps/studio/shaderkeys.ts: the scene path and name, stable
// through visibility and reloads; presets and links saved with the older keys are still found.
// UX10: the tab scans by itself each time the picture is held (the bar stopped, or "back to frame N"): choose a move,
// stop it, drag. The settings most effects share come first (progress, colours, strength), the rest folds under
// "Thông số khác"; scanning by hand and the JSON file are under "Nâng cao".
// Studio v2 L6: each uniform is a row of apps/studio/ui/field.ts (a number: slider, number box and reset; a colour well;
// a vector: two to four number boxes), and every change goes through the history (apps/studio/ui/history.ts): a hold,
// "Trả hết", applying and deleting a preset. Letting a uniform go writes back the value it had when it was first held,
// so an undo gives back the game's value even for a uniform the game never writes again.
// HU13: the tab stands in Nhân vật too, for the materials of the item there, without a clip: a VRM's, a project's own and
// plain ones. What is known of a setting (its words, its ends, its unit) is in apps/studio/shaderwords.ts. The rows stay the
// same while their values change, so a drag is never cut off. A colour brighter than white is held as its three parts, with
// its strength beside it: the well could only cut it off.
// HU21: a filter over every material of the list at once, and "Held only"; each material with a row that matches is a fold. A
// setting is a place one can name, "<material key>|<uniform>" (row()), and settings() lists them for Ctrl+K.
import { t } from "./lang";
import * as T from "three";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h, uid } from "./ui/dom";
import { saveJson } from "./ui/download";
import { button, offWhy, TOOL } from "./ui/button";
import { dialog } from "./ui/dialog";
import { colorField, field, input, numberField, numbersField, pressed, selectField } from "./ui/field";
import { history } from "./ui/history";
import { toast } from "./toast";
import { int } from "./ui/table";
import { icon } from "./ui/icons";
import { refill } from "./ui/refill";
import { rowFilter, rowWords } from "./ui/rowfilter";
import { effect, every, type Read } from "./ui/store";
import { projectKey } from "./project/storage";
import { profiles, type Actor } from "./characters/profiles";
import { findEntry, isShader, placeOf, scanMaterials, slotsOf, titleOf, type MaterialEntry } from "./shaderkeys";
import { meshesOf, triedColours } from "./characters/model";
import { atStrength, GROUPS, idle, inFile, strength, wordsOf, type Parts, type Tried } from "./shaderwords";

const STORE = projectKey("shaderPresets");
export interface UniformView {
  name: string;
  kind: "number" | "color" | "vector";
  value: number | string | number[];
}
type Value = number | string | number[];
type Held = Map<string, Value>;
type Preset = Record<string, Record<string, Value>>;
/** Every held value and the value each uniform had before it was held. */
type Snap = { held: Map<T.Material, Held>; orig: Map<T.Material, Held> };

const kindOf = (v: unknown): UniformView["kind"] | null =>
  typeof v === "number" ? "number" : (v as T.Color)?.isColor ? "color" : (v as T.Vector2)?.isVector2 || (v as T.Vector3)?.isVector3 || (v as T.Vector4)?.isVector4 ? "vector" : null;

const partsOf = (c: T.Color): Parts => [c.r, c.g, c.b];
const copy = (m: Map<T.Material, Held>) => new Map([...m].map(([k, v]) => [k, new Map([...v].map(([n, x]) => [n, Array.isArray(x) ? x.slice() : x]))]));
const same = (a: Value | null, b: Value | null) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b);

/** Which settings come first: an effect's life, its colours, then what it shows most (strength, size, speed). */
const FIRST = [/progress/i, /color|colour|tint/i, /strength|intens|opacity|alpha|gain|glow|bright|power/i, /speed|scale|width|size|radius/i];
const rank = (u: UniformView) => {
  if (/progress/i.test(u.name)) return 0;
  if (u.kind === "color") return 1;
  const at = FIRST.findIndex((r) => r.test(u.name));
  return at < 0 ? FIRST.length : at;
};

export interface ShaderHost {
  actor?(): Actor | null;
  /** The tab shows. */
  shown: Read<boolean>;
  /** The picture is held on a frame. */
  held(): boolean;
  /** Something plays on the bar, so the picture can be held. */
  playing(): boolean;
  /** What is held: the item, its clip and the frame. */
  where(): string;
  /** The item on stage, the parts of the scene it is. */
  item(): readonly T.Object3D[];
  /** The tab stands in Nhân vật: it is about the item's own materials, whatever plays. */
  ofItem: Read<boolean>;
  /** How much of its file's colours the Studio shows of a material: 1 for all. */
  drawn(m: T.Material): number;
  /** Show the tab. */
  open(): void;
}

export function studioShaderLab(scene: T.Scene, pane: HTMLElement, host: ShaderHost) {
  let entries: MaterialEntry[] = [];
  let held = new Map<T.Material, Held>(),
    orig = new Map<T.Material, Held>();
  /** U2.4: the key each material had at its last scan, so a held one that left the scene is still named. */
  const named = new WeakMap<T.Material, string>();
  /** Materials whose dispose() ran: the history's undo and redo of older holds skip them; a new hold, preset or state
   *  takes one up again (three makes a disposed material anew when it is drawn again). */
  const dead = new WeakSet<T.Material>(),
    watched = new WeakSet<T.Material>();
  /** The "<key>|<uniform>" a preset or a state asked for last that found no material or uniform. */
  let missed: string[] = [];
  /** The copies that draw a material's outline, as of the last scan: each value goes to them too. */
  const outlines = new WeakMap<T.Material, T.Material[]>();
  const style = profiles(scene, () => host.actor?.() ?? null, host.item);
  /** The picture shows the look without what is held (shader.before). */
  let plain = false;

  /** Every shader material under the scene and the item's plain ones, each with its stable key (apps/studio/shaderkeys.ts). */
  function scan(hidden = true) {
    entries = scanMaterials(scene, hidden, host.item());
    for (const e of entries) named.set(e.material, e.key), outlines.set(e.material, e.outlines);
    draw();
    return entries.map((e) => ({ key: e.key, legacy: e.legacy, objects: e.objects, visible: e.visible, uniforms: uniforms(e.key) }));
  }
  /** A stable key, a uuid or a key saved before U2.4 (shaderkeys.ts findEntry). */
  const find = (key: string) => findEntry(entries, key)?.material;
  /** The key a held material is saved under: its key on this scan, else the one it had when last seen. */
  function keyFor(m: T.Material, current: Map<T.Material, string>) {
    const k = current.get(m);
    if (k) return k;
    const was = named.get(m);
    // A material back in the scene under the same key (an item made again) is the one that key names now.
    return was && ![...current.values()].includes(was) ? was : undefined;
  }
  const currentKeys = () => new Map(entries.map((e) => [e.material, e.key]));
  /** Whether a material is drawn now by what its key names. All an agent is told of: the rest may be of a model that stood there
   *  before, which the user keeps to themself, and one that two models share goes by the name of the first. */
  function showing() {
    const path = (key: string) => key.replace(/#\d+$/, ""),
      now = new Map(scanMaterials(scene, false, host.item()).map((e) => [e.material, path(e.key)]));
    return (m: T.Material | undefined, key: string) => !!m && now.get(m) === path(key);
  }
  /** U2.4 (audit Shader L2): a disposed material leaves the held maps, the list and the links at once. */
  function gone(ev: { target: unknown }) {
    const m = ev.target as T.Material;
    dead.add(m);
    m.removeEventListener("dispose", gone);
    held.delete(m);
    orig.delete(m);
    if (!entries.some((e) => e.material === m)) return;
    entries = entries.filter((e) => e.material !== m);
    draw();
  }
  /** A uniform's value as the lab shows it: a number, "#rrggbb", the parts of a colour brighter than white or a vector's numbers. */
  const read = (v: unknown): Value | null => {
    const kind = kindOf(v);
    if (kind === "color") return strength(partsOf(v as T.Color)) > 1 ? (v as T.Color).toArray() : "#" + (v as T.Color).getHexString();
    return kind === "number" ? (v as number) : kind === "vector" ? (v as T.Vector4).toArray() : null;
  };
  /** What a value was before it was held: a colour as its parts, which its code would round. */
  const exact = (v: unknown): Value | null => (kindOf(v) === "color" ? (v as T.Color).toArray() : read(v));
  const write = (m: T.Material, name: string, v: Value | undefined) => {
    if (v === undefined) return;
    for (const of of [m, ...(outlines.get(m) ?? [])]) {
      const u = slotsOf(of)[name];
      if (!u) continue;
      if (typeof v === "number" && typeof u.value === "number") u.value = v;
      else if (typeof v === "string" && (u.value as T.Color)?.isColor) (u.value as T.Color).set(v);
      else if (Array.isArray(v) && kindOf(u.value)) (u.value as T.Vector4).fromArray?.(v);
    }
  };
  /** The cards of Vật liệu know what a colour was before it is tried. */
  function tell(m: T.Material, name: string) {
    const at = slotsOf(m)[name]?.value,
      was = orig.get(m)?.get(name);
    if (kindOf(at) === "color" && was !== undefined) triedColours.set(at as T.Color, Array.isArray(was) ? new T.Color().fromArray(was) : new T.Color(was as string));
  }
  /** The value `name` had before it was held. */
  function giveBack(m: T.Material, name: string) {
    write(m, name, orig.get(m)?.get(name));
    triedColours.delete(slotsOf(m)[name]?.value as T.Color);
  }
  function uniforms(key: string): UniformView[] {
    const m = find(key);
    if (!m) return [];
    return Object.entries(slotsOf(m)).flatMap(([name, u]) => {
      const kind = kindOf(u.value);
      if (!kind) return [];
      return [{ name, kind, value: read(u.value)! }];
    });
  }
  /** A hold asked for now (not an undo) takes up a disposed material again. */
  function revive(m: T.Material) {
    if (dead.delete(m)) watched.delete(m);
  }
  /** Hold or let go of one uniform, with no history: the history's own undo and redo come here. */
  function set(m: T.Material, name: string, value: Value | null) {
    if (dead.has(m)) return;
    before(false);
    let h = held.get(m);
    if (value === null) {
      if (h?.has(name)) {
        h.delete(name);
        giveBack(m, name);
        orig.get(m)?.delete(name);
      }
      if (h && !h.size) held.delete(m);
    } else {
      if (!h) held.set(m, (h = new Map()));
      if (!watched.has(m)) watched.add(m), m.addEventListener("dispose", gone);
      let o = orig.get(m);
      if (!o) orig.set(m, (o = new Map()));
      if (!o.has(name)) o.set(name, exact(slotsOf(m)[name]?.value) ?? value);
      tell(m, name);
      h.set(name, Array.isArray(value) ? value.slice() : value);
    }
    apply();
    drawTools();
  }
  /** Hold a number, colour or vector uniform at `value`; null gives it back to the game. One entry of the history per
   *  uniform while a slider is dragged (merged until the gesture ends). */
  function hold(key: string, name: string, value: Value | null) {
    const m = find(key);
    if (!m || !(name in slotsOf(m))) return false;
    const before = held.get(m)?.get(name) ?? null;
    if (same(before, value)) return true;
    const was = Array.isArray(before) ? before.slice() : before,
      now = Array.isArray(value) ? value.slice() : value;
    revive(m);
    set(m, name, now);
    history.push({
      label: `Uniform ${name}`,
      mergeKey: `shader:${key}:${name}`,
      undo: () => (set(m, name, was), redraw(m)),
      redo: () => (set(m, name, now), redraw(m)),
    });
    return true;
  }
  /** What letting a held uniform go gives back: its value from before it was held. */
  function givenBack(key: string, name: string) {
    const m = find(key),
      v = m && orig.get(m)?.get(name);
    // A colour is told by its code where that says it.
    return Array.isArray(v) && kindOf(slotsOf(m!)[name]?.value) === "color" && strength(v as unknown as Parts) <= 1 ? "#" + new T.Color(...(v as [number, number, number])).getHexString() : v;
  }
  function apply() {
    if (!plain) for (const [m, h] of held) for (const [name, v] of h) write(m, name, v);
  }
  /** The look without what is held, or with it again. What the game writes itself it goes on writing. */
  function before(on: boolean) {
    if (on === plain || (on && !held.size)) return;
    plain = on;
    if (on) for (const [m, h] of held) for (const name of h.keys()) write(m, name, orig.get(m)?.get(name));
    else apply();
    pressed(look, on);
  }
  const snap = (): Snap => ({ held: copy(held), orig: copy(orig) });
  /** Back to a snapshot: what it does not hold gets the value it had before it was held. */
  function restore(s: Snap) {
    before(false);
    for (const [m, h] of held) for (const name of h.keys()) if (!s.held.get(m)?.has(name)) giveBack(m, name);
    held = copy(s.held);
    orig = copy(s.orig);
    for (const m of [...orig.keys()]) if (dead.has(m)) held.delete(m), orig.delete(m);
    for (const [m, h] of held) for (const name of h.keys()) tell(m, name);
    apply();
    draw();
  }
  /** After an undo or redo: the rows show the material's values again, if it is the one on the list. */
  const redraw = (m: T.Material) => (filter.on() || find(pick.value) === m) && drawUniforms();
  renderHooks(scene).before("shader.hold", () => {
    if (held.size) apply();
    style.apply(plain);
  });
  function value(key: string, name: string) {
    return uniforms(key).find((u) => u.name === name)?.value ?? null;
  }
  // ---- Presets ----------------------------------------------------------------
  const store = (): Record<string, Preset> => {
    try {
      return JSON.parse(localStorage.getItem(STORE) ?? "{}");
    } catch {
      return {};
    }
  };
  /** Save the held values as a preset. One of that name is replaced, and the history can put it back. */
  function save(name: string) {
    const p: Preset = {},
      current = currentKeys();
    for (const [m, h] of held) {
      const key = keyFor(m, current);
      if (key) p[key] = Object.fromEntries(h);
    }
    const was = store()[name],
      put = (v: Preset) => keep({ ...store(), [name]: v });
    put(p);
    return { p, entry: was ? history.push({ label: t("Replace the preset {name}", { name }), undo: () => put(was), redo: () => put(p) }) : null };
  }
  /** Save from the page: told, and with "Hoàn tác" when it replaced a preset. */
  function saveAs(name: string) {
    const { p, entry } = save(name);
    if (entry) toast(t("Replaced the preset \"{name}\"", { name }), { action: { label: t("Undo"), run: () => history.take(entry) } });
    else toast(t("Saved the preset \"{name}\"", { name }));
    return p;
  }
  /** Apply a preset: one entry of the history for all its values. */
  function load(name: string) {
    const p = store()[name];
    if (!p) return 0;
    if (!entries.length) scan();
    const was = snap();
    let n = 0;
    const miss: string[] = [];
    for (const [key, us] of Object.entries(p))
      for (const [u, v] of Object.entries(us)) {
        const m = find(key);
        if (m && u in slotsOf(m)) revive(m), set(m, u, v), n++;
        else miss.push(`${key}|${u}`);
      }
    const now = snap();
    if (n) history.push({ label: t("Apply the preset {name}", { name }), undo: () => restore(was), redo: () => restore(now) });
    report(miss);
    // U2.4: a preset that found only part of its materials says which (before, it held what it found and said nothing).
    if (miss.length) toast(n ? t("Preset \"{name}\": {n} values applied, {n2} not found in the scene ({miss})", { name, n, n2: miss.length, miss: short(miss) }) : t("Preset \"{name}\": {n} not found in the scene ({miss})", { name, n: miss.length, miss: short(miss) }));
    draw();
    return n;
  }
  /** Up to three "<key>|<uniform>", then how many more. */
  const short = (keys: string[]) => (keys.length > 3 ? t("{keys} and {n} more", { keys: keys.slice(0, 3).join(", "), n: keys.length - 3 }) : keys.join(", "));
  /** Keeps what the last preset or state missed, and shows it under the list (nothing when all were found). */
  function report(miss: string[]) {
    missed = miss;
    const text = miss.length ? t("Not found in the scene: {miss}. Scan again while the effect shows, then apply it again.", { miss: short(miss) }) : "";
    if (note.textContent !== text) note.textContent = text;
    note.hidden = !miss.length;
  }
  const keep = (all: Record<string, Preset>) => (localStorage.setItem(STORE, JSON.stringify(all)), draw());
  /** Delete a preset; the history can put it back. */
  function drop(name: string) {
    const p = store()[name];
    if (!p) return null;
    const all = store();
    delete all[name];
    keep(all);
    return history.push({
      label: t("Delete the preset {name}", { name }),
      undo: () => keep({ ...store(), [name]: p }),
      redo: () => {
        const all = store();
        delete all[name];
        keep(all);
      },
    });
  }
  /** "Trả hết": every uniform back to the game, as one entry of the history. */
  function releaseAll() {
    report([]);
    if (!held.size) return null;
    const was = snap(),
      none: Snap = { held: new Map(), orig: new Map() };
    restore(none);
    return history.push({ label: t("Release every uniform"), undo: () => restore(was), redo: () => restore(none) });
  }

  // ---- Drawer ----------------------------------------------------------------
  const line = document.createTextNode("");
  const stop = button({ size: "sm", cmd: "play.toggle", attrs: { title: t("Hold the picture on this frame (Space)") } }, icon("pause"), t("Hold the picture"));
  const state = h("div", { class: "flex flex-wrap items-center justify-between gap-2 text-xs text-dim [&>button]:w-auto" }, h("span", { class: "min-w-0 flex-1", "aria-live": "polite" }, line), stop);
  const pickField = selectField({ label: t("Material"), class: "ui-numfield lab-body", options: [], onChange: () => ((picked = pick.value), drawUniforms()) });
  const pick = pickField.select;
  pick.dataset.hook = "shader-material";
  /** The key the user picked in the list; one the tab opened on by itself gives way to the next move's. */
  let picked = "";
  const filter = rowFilter({
    id: "shader",
    hook: "shader-find",
    none: { hook: "shader-none" },
    group: "Shader",
    label: t("Find a setting"),
    title: t("Find a setting of the materials"),
    placeholder: t("Find a setting…"),
    held: () => !!held.size,
    why: t("Drag a value first: nothing is held yet"),
    open: () => host.open(),
    rows: () => [...found.querySelectorAll<HTMLElement>("[data-row]")].filter((r) => r.checkVisibility()),
    onChange: () => (entries.length || scan(), drawUniforms()),
  });
  /** What the filter finds: a fold for each material with a row that matches. */
  const found = h("div", { hidden: true, data: { hook: "shader-found" } }),
    tooMany = h("p", { class: "m-0 pt-2 text-xs text-dim", role: "status", hidden: true }),
    /** The materials whose fold the user closed since the words changed. */
    shut = { words: "", keys: new Set<string>() };
  const list = h("div");
  const others = h("div"),
    othersName = document.createTextNode(""),
    othersFold = h("details", { hidden: true, data: { fold: "uniforms" } }, h("summary", null, othersName), others);
  const tools = h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" });
  const presets = h("div", { class: "chips" });
  const more = h("div", { class: "flex flex-wrap gap-2 pt-1 [&>button]:w-auto" });
  const note = h("p", { class: "m-0 text-xs text-danger", role: "status", "data-shader": "missed", hidden: true });
  const foot = h("p", { class: "m-0 pt-2 text-xs text-dim" }, t("A value dragged here is held over the one the game writes each frame; ↺ gives it back to the game."));
  const advanced = h("summary", null, t("Advanced"));
  const body = h("div", { class: "flex flex-col gap-3 *:flex-none" }, state, filter.root, pickField.root, style.root, list, othersFold, found, filter.none, tooMany, note, tools, presets, h("details", { data: { fold: "advanced" } }, advanced, more, foot));
  pane.append(body);
  // Studio v2 L1: every button runs a command.
  const make = (id: string, text: string, title: string, args?: unknown) => button({ variant: "outline", size: "sm", cmd: id, args, attrs: { title } }, text);
  const add = (parent: HTMLElement, id: string, text: string, title: string) => {
    const b = make(id, text, title);
    parent.append(b);
    return b;
  };
  const group = "Shader";
  commands.add(
    {
      id: "shader.scan",
      title: t("Scan the shader materials"),
      group,
      // It says what it found: the list is most often as it was. An agent gets what this gives back.
      run() {
        const found = scan(),
          on = found.filter((e) => e.visible).length,
          shows = showing();
        toast(t("Scanned. Shader materials showing: {on}, hidden: {off}.", { on: int(on), off: int(found.length - on) }));
        return found.filter((e) => shows(find(e.key), e.key));
      },
    },
    {
      id: "shader.releaseAll",
      title: t("Give every uniform back to the game"),
      group,
      // At once, with "Hoàn tác" for 8 s in the message (plan section 6).
      run() {
        const e = releaseAll();
        if (e) toast(t("Every uniform is back with the game"), { action: { label: t("Undo"), run: () => history.take(e) } });
        return !!e;
      },
    },
    {
      id: "shader.before",
      title: t("Show the look before"),
      group,
      enabled: () => !!held.size,
      why: () => t("Drag a value first: nothing is held yet"),
      // The button holds it while it is pressed; from the palette it is a switch.
      run: (on) => before(typeof on === "boolean" ? on : !plain),
    },
    {
      id: "shader.savePreset",
      title: t("Save a preset"),
      group,
      // With nothing held the preset would be empty, and would empty one of the same name.
      enabled: () => !!held.size,
      why: () => t("Hold a value first: the preset saves the values held now"),
      // A name saves at once (scripts, tests); without one a dialog asks for it (Studio v2 L3b, in place of the browser's prompt box).
      run(name) {
        if (typeof name === "string") return name && saveAs(name);
        askName();
      },
    },
    {
      id: "shader.removePreset",
      title: t("Delete a preset"),
      group,
      // At once, with "Hoàn tác" for 8 s in the message (plan section 6: deletes that can be taken back ask nothing).
      run(name) {
        const e = drop(String(name));
        if (!e) return false;
        toast(t("Deleted the preset \"{name}\"", { name: String(name) }), { action: { label: t("Undo"), run: () => history.take(e) } });
        return true;
      },
    },
    {
      id: "shader.download",
      title: t("Download every preset as JSON"),
      group,
      run: () => saveJson("studio-shader-presets.json", store(), 1),
    },
    { id: "shader.preset", title: t("Apply a preset"), group, run: (name) => load(String(name)) },
    {
      id: "shader.release",
      title: t("Give one uniform back to the game"),
      group,
      run(a) {
        const { key, name } = a as { key: string; name: string };
        hold(key, name, null);
        drawUniforms();
      },
    },
  );
  const press = (on: boolean) => () => void commands.run("shader.before", on);
  const look = button(
    {
      variant: "outline",
      size: "sm",
      // The click at the end of a press lets go, as the press has already.
      cmd: "shader.before",
      args: false,
      attrs: {
        title: t("While it is pressed the picture shows the look without the values held"),
        data: { shader: "before" },
        on: {
          pointerdown: (e: PointerEvent) => e.button === 0 && press(true)(),
          pointerup: press(false),
          pointerleave: press(false),
          pointercancel: press(false),
          blur: press(false),
          keydown: (e: KeyboardEvent) => (e.key === " " || e.key === "Enter") && !e.repeat && press(true)(),
          keyup: press(false),
        },
      },
    },
    t("Before", "look"),
  );
  tools.append(look);
  const heldTools = [
    look,
    add(tools, "shader.savePreset", t("Save a preset"), t("Save the values held now as a preset")),
    add(tools, "shader.releaseAll", t("Release all"), t("Give every held uniform back to the game")),
  ];
  add(more, "shader.scan", t("Scan again"), t("Look again for every shader material in the scene, hidden effects included"));
  add(more, "shader.download", t("Download JSON"), t("Save every preset as a JSON file"));
  /** The two buttons for held values work once something is held. */
  const drawTools = () => {
    for (const b of heldTools) offWhy(b, !held.size && t("Drag a value first: nothing is held yet"));
    filter.tools();
  };
  // The scan follows the picture: once it has stood still for a moment, on a frame not scanned yet.
  let seen = "",
    scanned = "";
  function follow() {
    if (host.ofItem.peek()) return followItem();
    const on = host.held(),
      at = host.where();
    const say = on ? t("Showing the shaders of this frame.") : host.playing() ? t("The picture is running: hold it in the middle of the move to edit the shaders of that frame.") : t("Choose a move, then hold the picture to edit its shaders.");
    if (line.data !== say) line.data = say;
    const hide = on || !host.playing();
    if (stop.hidden !== hide) stop.hidden = hide;
    if (on && at === seen && at !== scanned) {
      scanned = at;
      scan();
    }
    seen = at;
  }
  /** In Nhân vật the item is what counts, whatever plays. */
  function followItem() {
    // Two items may share their place and have as many parts: each mesh counts by itself.
    const at = `item ${meshesOf(host.item()).map((o) => o.id).join()}`;
    if (line.data !== ITEM) line.data = ITEM;
    if (!stop.hidden) stop.hidden = true;
    if (at !== scanned) {
      scanned = at;
      scan();
    }
    seen = "";
  }
  const ITEM = t("Values tried here are held on the stage. The model's file stays as it is.");
  every(host.shown, follow, 150);
  // Into Nhân vật or out of it: the item is looked through at once, so the list never says for a moment that it has nothing.
  effect(() => {
    if (host.ofItem() && host.shown.peek()) followItem();
    if (entries.length) draw();
  });

  function draw() {
    const was = pick.value;
    // The whole key is the option's tooltip.
    const ofItem = host.ofItem.peek(),
      sorted = entries.filter((e) => !ofItem || e.ofItem).sort((a, b) => placeOf(a) - placeOf(b));
    const option = (e: MaterialEntry) => h("option", { value: e.key, title: e.key }, e.objects > 1 ? `${titleOf(e)} (${e.objects})` : titleOf(e));
    const part = (label: string, on: boolean) => {
      const list = sorted.filter((e) => e.visible === on);
      return list.length ? [h("optgroup", { label }, list.map(option))] : [];
    };
    const none = ofItem ? t("This item has no material to try") : t("Hold the picture first");
    pick.replaceChildren(...(sorted.length ? [...part(t("Showing"), true), ...part(t("Hidden", "effect"), false)] : [h("option", { value: "" }, none)]));
    pick.disabled = !sorted.length;
    // The one the user picked, or holds a value of, stays while it shows, or while nothing shows (another item on stage hides it).
    const kept = sorted.find((e) => e.key === was);
    if (kept && (was === picked || held.has(kept.material)) && (kept.visible || !sorted.some((e) => e.visible))) pick.value = was;
    else {
      // Open on the first one an effect's life can be scrubbed on, among those that show (Studio v3 W6: a pooled
      // material of a fighter not on stage is not the item's own); else the first that shows.
      const scrub = (on: boolean) => sorted.find((e) => e.visible === on && "uProgress" in e.slots);
      const first = scrub(true) ?? sorted.find((e) => e.visible) ?? scrub(false);
      if (first) pick.value = first.key;
    }
    drawUniforms();
    // Deleting is a button of its own, seen and reached by Tab (no right click, no confirm box).
    const chips = (name: string) => [
      make("shader.preset", name, t("Apply this preset"), name),
      button({ variant: "bare", cmd: "shader.removePreset", args: name, label: t("Delete the preset {name}", { name }), attrs: { class: TOOL, title: t("Delete the preset {name}", { name }) } }, icon("trash")),
    ];
    refill(presets, Object.keys(store()).flatMap(chips), advanced);
  }
  /** "Lưu preset": the name in a dialog, with the next free "preset N" filled in. */
  function askName() {
    const all = store();
    let n = 1;
    while (`preset ${n}` in all) n++;
    const name = input({ value: `preset ${n}` });
    const f = field({ label: t("Preset name"), control: name, hint: t("Save the held values of every shader under this name.") });
    const ok = () => {
      const n = name.value.trim();
      if (!n) return f.error(t("It needs a name."));
      d.close();
      saveAs(n);
    };
    name.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
    const d = dialog({ title: t("Save a preset"), name: "shader-preset", body: f.root, footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), button({ onClick: ok }, t("Save"))] });
    d.open();
    name.select();
  }
  /** The rows on view, by their place (rowId): each stays the same row while its value changes. */
  let rows = new Map<string, { kind: string; root: HTMLElement; set(v: Value): void }>(),
    /** What the rows are of: the material chosen, or what the filter finds. */
    rowsOf = "";
  const rowId = (e: MaterialEntry, name: string) => `${e.key}|${name}`;
  /** Every setting of a material as its row shows it, those that do nothing on it left out. */
  function settingsOf(e: MaterialEntry) {
    const m = e.material,
      h0 = held.get(m),
      o0 = orig.get(m);
    return Object.entries(slotsOf(m)).flatMap(([name, slot]) => {
      const kind = kindOf(slot.value);
      if (!kind || idle(m, name, e.outlines.length)) return [];
      const value = h0?.get(name) ?? read(slot.value)!,
        was = o0?.get(name);
      // One that is or was brighter than white has its strength beside it for as long as it is held.
      const bright = kind === "color" && (Array.isArray(value) || (Array.isArray(was) && strength(was as unknown as Parts) > 1));
      return [{ name, kind: bright ? ("bright" as const) : kind, value, known: wordsOf(m, name), at: rank({ name, kind, value }) }];
    });
  }
  type Setting = ReturnType<typeof settingsOf>[number];
  /** The row of one setting. */
  function rowOf(e: MaterialEntry, u: Setting): { root: HTMLElement; set(v: Value): void } {
    const { key, material: m } = e,
      o0 = orig.get(m);
    const reset = (name: string, times = 1) => ({
      label: t("Give this uniform back to the game"),
      cmd: "shader.release",
      args: { key, name },
      changed: () => !!held.get(m)?.has(name),
      to: () => {
        const v = givenBack(key, name);
        return typeof v === "number" ? v * times : v;
      },
    });
    const w = u.known?.words,
      label = w?.label ?? u.name,
      shared = { label, title: u.name, class: "ui-numfield lab-field" };
    if (u.kind === "bright") return brightRow(shared, u.value, reset(u.name), (v) => hold(key, u.name, v));
    if (u.kind === "color") {
      const f = colorField({ ...shared, value: String(u.value), reset: reset(u.name), onInput: (x) => hold(key, u.name, x), onCommit: history.seal });
      return { root: f.root, set: (v) => f.set(String(v)) };
    }
    if (u.kind === "vector") {
      const f = numbersField({ ...shared, value: u.value as number[], reset: reset(u.name), onInput: (x) => (hold(key, u.name, x), history.seal()) });
      return { root: f.root, set: (v) => f.set(v as number[]) };
    }
    // uProgress is the shared 0..1 life of an effect; other numbers get room either side of where they were before they
    // were held.
    const times = w?.times ?? 1,
      n = Number(o0?.get(u.name) ?? u.value),
      top = /progress/i.test(u.name) ? 1 : Math.max(1, Math.abs(n) * 2);
    const f = numberField({
      ...shared,
      min: w?.min ?? (/progress/i.test(u.name) || n >= 0 ? 0 : -top),
      max: w?.max ?? top,
      step: w?.step ?? top / 200,
      unit: w?.unit,
      value: Number(u.value) * times,
      // A typed number is kept as typed, past the slider's ends too.
      clamp: false,
      reset: reset(u.name, times),
      onInput: (x) => hold(key, u.name, x / times),
      onCommit: history.seal,
    });
    return { root: f.root, set: (v) => f.set(Number(v) * times) };
  }
  /** Those of the list, in its order: of the item alone where the tab is about it. */
  const listed = () => entries.filter((e) => !host.ofItem.peek() || e.ofItem).sort((a, b) => +b.visible - +a.visible || placeOf(a) - placeOf(b));
  const inOrder = (all: Setting[]) => {
    const at = (u: Setting) => (u.known ? GROUPS.indexOf(u.known.words.group as (typeof GROUPS)[number]) * 100 + u.known.at : 1000 + u.at);
    return all.sort((a, b) => at(a) - at(b));
  };
  /** So many rows the filter shows: a common word in a scene of a hundred materials finds more than anyone reads. */
  const MOST = 120;
  /** The settings on view: those of the material chosen, or those the filter finds, with their materials. */
  function wanted(): { of: string; all: { e: MaterialEntry; u: Setting }[]; left: number } {
    if (!filter.on()) {
      const e = findEntry(entries, pick.value);
      return { of: e ? "one " + e.material.uuid : "", all: e ? settingsOf(e).map((u) => ({ e, u })) : [], left: 0 };
    }
    const all = listed().flatMap((e) =>
      inOrder(settingsOf(e).filter((u) => filter.passes(rowWords(u.known?.words.label, u.known?.words.group, u.name, titleOf(e)), !!held.get(e.material)?.has(u.name)))).map((u) => ({ e, u })),
    );
    return { of: "found " + [...new Set(all.map(({ e }) => e.material.uuid))].join(), all: all.slice(0, MOST), left: Math.max(0, all.length - MOST) };
  }
  function drawUniforms() {
    drawTools();
    const { of, all, left } = wanted(),
      finding = filter.on();
    style.selectEntry(finding ? undefined : findEntry(entries, pick.value));
    if (finding !== !found.hidden) {
      found.hidden = !finding;
      pickField.root.hidden = list.hidden = finding;
    }
    tooMany.hidden = !left;
    if (left) tooMany.textContent = t("{n} more match. Type another word to find fewer.", { n: int(left) });
    if (of === rowsOf && all.length === rows.size && all.every(({ e, u }) => rows.get(rowId(e, u.name))?.kind === u.kind)) {
      for (const { e, u } of all) rows.get(rowId(e, u.name))!.set(u.value);
      filter.left(rows.size);
      return;
    }
    // The hand may be on a row that is made anew, or on one that goes: then on what stands there.
    const at = document.activeElement?.closest<HTMLElement>("[data-row]"),
      on = at && body.contains(at) ? at.dataset.row! : "";
    rowsOf = of;
    rows = new Map();
    for (const box of [list, others, found]) box.replaceChildren();
    othersFold.hidden = true;
    const put = (e: MaterialEntry, u: Setting, where: HTMLElement) => {
      const row = rowOf(e, u);
      Object.assign(row.root.dataset, { uniform: u.name, row: "shader:" + rowId(e, u.name) });
      rows.set(rowId(e, u.name), { kind: u.kind, ...row });
      where.append(row.root);
    };
    if (finding) {
      if (shut.words !== filter.box.value) (shut.words = filter.box.value), shut.keys.clear();
      for (const e of new Set(all.map(({ e }) => e))) {
        const box = h("div");
        for (const x of all) if (x.e === e) put(e, x.u, box);
        const fold = h("details", { open: !shut.keys.has(e.key), data: { fold: "found", material: e.key } }, h("summary", { title: e.key }, e.visible ? titleOf(e) : t("{name} (hidden)", { name: titleOf(e) })), box);
        fold.addEventListener("toggle", () => (fold.open ? shut.keys.delete(e.key) : shut.keys.add(e.key)));
        found.append(fold);
      }
    } else if (all.length) drawOne(all, put);
    filter.left(rows.size);
    if (!on) return;
    const next = rows.get(on.slice("shader:".length))?.root;
    if (next) next.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
    else if (finding) filter.box.focus();
  }
  /** The rows of one material. What is known by its words comes first, in its groups; else the settings most effects share. */
  function drawOne(all: { e: MaterialEntry; u: Setting }[], put: (e: MaterialEntry, u: Setting, where: HTMLElement) => void) {
    const { e } = all[0],
      us = all.map(({ u }) => u);
    for (const group of GROUPS) {
      const own = us.filter((u) => u.known?.words.group === group).sort((a, b) => a.known!.at - b.known!.at);
      if (!own.length) continue;
      const name = h("p", { class: "m-0 pt-2 pb-1 text-xs text-dim", id: uid("lbl") }, group),
        box = h("div", { role: "group", "aria-labelledby": name.id }, name);
      for (const u of own) put(e, u, box);
      list.append(box);
    }
    const known = us.some((u) => u.known),
      rest = us.filter((u) => !u.known).sort((a, b) => a.at - b.at);
    // With none of the common ones, the rest is all there is: it shows open, in the list itself.
    const some = known || rest.some((u) => u.at < FIRST.length);
    for (const u of rest) put(e, u, some && (known || u.at === FIRST.length) ? others : list);
    othersFold.hidden = !others.childElementCount;
    othersName.data = t("Other settings ({childElementCount})", { childElementCount: others.childElementCount });
  }
  /** The row of one setting, by "<material key>|<uniform>": its material is the one chosen then, and nothing is filtered. Null
   *  when it is not there. */
  function row(id: string): HTMLElement | null {
    const at = id.lastIndexOf("|"),
      key = id.slice(0, at);
    let e = findEntry(entries, key);
    if (!e) scan(), (e = findEntry(entries, key));
    if (!e || !listed().includes(e)) return null;
    filter.clear();
    if (pick.value !== e.key || picked !== e.key) {
      picked = pick.value = e.key;
      drawUniforms();
    }
    return rows.get(rowId(e, id.slice(at + 1)))?.root ?? null;
  }
  /** The settings one can go to now, for Ctrl+K: of the item's materials, or in the scene of those that show. Read anew, and
   *  nothing on the page is drawn for it. */
  const settings = () =>
    scanMaterials(scene, false, host.item())
      .filter((e) => !host.ofItem.peek() || e.ofItem)
      .sort((a, b) => placeOf(a) - placeOf(b))
      .flatMap((e) => inOrder(settingsOf(e)).map((u) => ({ id: "shader:" + rowId(e, u.name), name: u.known?.words.label ?? u.name, code: u.name, group: u.known?.words.group, of: titleOf(e) })));
  /** A colour brighter than white: its hue in the well, how bright it is beside it. The three parts stay exact. */
  function brightRow(o: { label: string; title: string; class: string }, value: Value, reset: { label: string; cmd: string; args: unknown; changed(): boolean }, put: (v: number[]) => void) {
    let hue: Parts, much: number;
    const take = (v: Value) => {
      const c = Array.isArray(v) ? (v as unknown as Parts) : partsOf(new T.Color(v as string));
      // At no strength the hue it had stays.
      if (hue && atStrength(c, much).every((x, i) => Math.abs(x - hue[i] * much) < 1e-9) && strength(c) === much) return;
      much = strength(c);
      if (much || !hue) hue = atStrength(c, 1);
    };
    const code = () => "#" + new T.Color(...hue).getHexString(),
      send = () => put(hue.map((x) => x * much));
    take(value);
    const well = colorField({ ...o, class: "ui-numfield lab-field", value: code(), reset: { ...reset }, onInput: (x) => ((hue = partsOf(new T.Color(x))), send(), force.set(much)), onCommit: history.seal });
    const force = numberField({ label: t("Intensity"), class: "ui-numfield lab-field", min: 0, max: Math.max(10, Math.ceil(much!)), step: 0.05, value: much!, clamp: false, onInput: (x) => ((much = x), send(), well.set(code())), onCommit: history.seal });
    return {
      root: h("div", { role: "group", "aria-label": o.label }, well.root, force.root),
      set(v: Value) {
        take(v);
        well.set(code());
        force.set(much);
      },
    };
  }

  // Before the first scan too: the picker says why it is empty, the buttons for held values are off, the presets show.
  draw();
  return {
    scan,
    row,
    settings,
    uniforms,
    hold,
    givenBack,
    value,
    save: (name: string) => save(name).p,
    load,
    remove: (name: string) => void drop(name),
    release: () => void releaseAll(),
    presets: () => Object.keys(store()),
    held: () => held.size,
    /** U2.4: the "<key>|<uniform>" the last preset, link or skill preset asked for and found no material for. */
    missed: () => missed.slice(),
    /** U2.4: the material a key names (a stable key, a uuid or an old key), for scripts and tests. */
    material: (key: string) => find(key) ?? null,
    /** Studio v2 L7: every held value as "<material key>|<uniform>", for the Studio's state (apps/studio/state.ts).
     *  U2.4: keyed by the stable key, a held material out of the scene by the key it had when last seen. `here`: only
     *  those of what shows now. */
    heldValues(here = false) {
      const out: Record<string, Value> = {},
        current = currentKeys(),
        shows = here && held.size ? showing() : () => true;
      for (const [m, h] of held) {
        const key = keyFor(m, current);
        if (key && shows(m, key)) for (const [name, v] of h) out[`${key}|${name}`] = Array.isArray(v) ? v.slice() : v;
      }
      return out;
    },
    /** HU13: the values held on the item's materials, as its file would hold them; for a note. None while the picture shows the
     *  look before. The item is looked through now: the list may be of the one before it. */
    tried(): Tried[] {
      if (!held.size || plain) return [];
      const now = new Map(scanMaterials(scene, true, host.item()).map((e) => [e.material, e]));
      return [...held].flatMap(([m, h]) => {
        const e = now.get(m);
        return e?.ofItem ? [...h].flatMap(([name, v]) => (idle(m, name, e.outlines.length) ? [] : (inFile(m, name, v, host.drawn(m)) ?? []))) : [];
      });
    },
    /** Hold these values (a state's), with no history; false when one of them found no material or uniform (named by
     *  missed()). A key saved before U2.4 is found through the old key (shaderkeys.ts). */
    holdValues(values: Record<string, Value>) {
      if (!entries.length) scan();
      const miss: string[] = [];
      for (const [k, v] of Object.entries(values)) {
        const at = k.lastIndexOf("|"),
          m = find(k.slice(0, at)),
          name = k.slice(at + 1);
        if (m && name in slotsOf(m)) revive(m), set(m, name, v);
        else miss.push(k);
      }
      report(miss);
      draw();
      return !miss.length;
    },
    /** Studio v2 A4: the key of the first material `pick` takes, scanning the scene first when it has not been. */
    keyOf(pick: (m: T.ShaderMaterial) => boolean) {
      if (!entries.length) scan();
      return entries.find((e) => isShader(e.material) && pick(e.material))?.key ?? null;
    },
    /** Studio v2 A4: hold exactly these values, with no history: every other uniform goes back to the game (a skill
     *  preset applied, or its undo). False when one of them found no material or uniform. */
    replaceHeld(values: Record<string, Value>) {
      restore({ held: new Map(), orig: new Map() });
      return this.holdValues(values);
    },
  };
}
