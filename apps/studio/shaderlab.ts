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
import { t } from "./lang";
import * as T from "three";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { saveJson } from "./ui/download";
import { button, offWhy, TOOL } from "./ui/button";
import { dialog } from "./ui/dialog";
import { colorField, field, input, numberField, numbersField, selectField } from "./ui/field";
import { history } from "./ui/history";
import { toast } from "./toast";
import { int } from "./ui/table";
import { icon } from "./ui/icons";
import { refill } from "./ui/refill";
import { every, type Read } from "./ui/store";
import { projectKey } from "./project/storage";
import { findEntry, placeOf, scanMaterials, titleOf, type MaterialEntry } from "./shaderkeys";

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
type Snap = { held: Map<T.ShaderMaterial, Held>; orig: Map<T.ShaderMaterial, Held> };

const kindOf = (v: unknown): UniformView["kind"] | null =>
  typeof v === "number" ? "number" : (v as T.Color)?.isColor ? "color" : (v as T.Vector2)?.isVector2 || (v as T.Vector3)?.isVector3 || (v as T.Vector4)?.isVector4 ? "vector" : null;

const copy = (m: Map<T.ShaderMaterial, Held>) => new Map([...m].map(([k, v]) => [k, new Map([...v].map(([n, x]) => [n, Array.isArray(x) ? x.slice() : x]))]));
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
  /** The tab shows. */
  shown: Read<boolean>;
  /** The picture is held on a frame. */
  held(): boolean;
  /** Something plays on the bar, so the picture can be held. */
  playing(): boolean;
  /** What is held: the item, its clip and the frame. */
  where(): string;
}

export function studioShaderLab(scene: T.Scene, pane: HTMLElement, host: ShaderHost) {
  let entries: MaterialEntry[] = [];
  let held = new Map<T.ShaderMaterial, Held>(),
    orig = new Map<T.ShaderMaterial, Held>();
  /** U2.4: the key each material had at its last scan, so a held one that left the scene is still named. */
  const named = new WeakMap<T.ShaderMaterial, string>();
  /** Materials whose dispose() ran: the history's undo and redo of older holds skip them; a new hold, preset or state
   *  takes one up again (three makes a disposed material anew when it is drawn again). */
  const dead = new WeakSet<T.ShaderMaterial>(),
    watched = new WeakSet<T.ShaderMaterial>();
  /** The "<key>|<uniform>" a preset or a state asked for last that found no material or uniform. */
  let missed: string[] = [];

  /** Every shader material under the scene, in scene order, each with its stable key (apps/studio/shaderkeys.ts). */
  function scan(hidden = true) {
    entries = scanMaterials(scene, hidden);
    for (const e of entries) named.set(e.material, e.key);
    draw();
    return entries.map((e) => ({ key: e.key, legacy: e.legacy, objects: e.objects, visible: e.visible, uniforms: uniforms(e.key) }));
  }
  /** A stable key, a uuid or a key saved before U2.4 (shaderkeys.ts findEntry). */
  const find = (key: string) => findEntry(entries, key)?.material;
  /** The key a held material is saved under: its key on this scan, else the one it had when last seen. */
  function keyFor(m: T.ShaderMaterial, current: Map<T.ShaderMaterial, string>) {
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
      now = new Map(scanMaterials(scene, false).map((e) => [e.material, path(e.key)]));
    return (m: T.ShaderMaterial | undefined, key: string) => !!m && now.get(m) === path(key);
  }
  /** U2.4 (audit Shader L2): a disposed material leaves the held maps, the list and the links at once. */
  function gone(ev: { target: unknown }) {
    const m = ev.target as T.ShaderMaterial;
    dead.add(m);
    m.removeEventListener("dispose", gone);
    held.delete(m);
    orig.delete(m);
    if (!entries.some((e) => e.material === m)) return;
    entries = entries.filter((e) => e.material !== m);
    draw();
  }
  /** A uniform's value as the lab shows it: a number, "#rrggbb" or the vector's numbers. */
  const read = (v: unknown): Value | null => {
    const kind = kindOf(v);
    return kind === "number" ? (v as number) : kind === "color" ? "#" + (v as T.Color).getHexString() : kind === "vector" ? (v as T.Vector4).toArray() : null;
  };
  const write = (u: T.IUniform | undefined, v: Value | undefined) => {
    if (!u || v === undefined) return;
    if (typeof v === "number" && typeof u.value === "number") u.value = v;
    else if (typeof v === "string" && (u.value as T.Color)?.isColor) (u.value as T.Color).set(v);
    else if (Array.isArray(v) && kindOf(u.value) === "vector") (u.value as T.Vector4).fromArray(v);
  };
  function uniforms(key: string): UniformView[] {
    const m = find(key);
    if (!m) return [];
    return Object.entries(m.uniforms).flatMap(([name, u]) => {
      const kind = kindOf(u.value);
      if (!kind) return [];
      return [{ name, kind, value: read(u.value)! }];
    });
  }
  /** A hold asked for now (not an undo) takes up a disposed material again. */
  function revive(m: T.ShaderMaterial) {
    if (dead.delete(m)) watched.delete(m);
  }
  /** Hold or let go of one uniform, with no history: the history's own undo and redo come here. */
  function set(m: T.ShaderMaterial, name: string, value: Value | null) {
    if (dead.has(m)) return;
    let h = held.get(m);
    if (value === null) {
      if (h?.has(name)) {
        h.delete(name);
        write(m.uniforms[name], orig.get(m)?.get(name));
        orig.get(m)?.delete(name);
      }
      if (h && !h.size) held.delete(m);
    } else {
      if (!h) held.set(m, (h = new Map()));
      if (!watched.has(m)) watched.add(m), m.addEventListener("dispose", gone);
      let o = orig.get(m);
      if (!o) orig.set(m, (o = new Map()));
      if (!o.has(name)) o.set(name, read(m.uniforms[name]?.value) ?? value);
      h.set(name, Array.isArray(value) ? value.slice() : value);
    }
    apply();
    drawTools();
  }
  /** Hold a number, colour or vector uniform at `value`; null gives it back to the game. One entry of the history per
   *  uniform while a slider is dragged (merged until the gesture ends). */
  function hold(key: string, name: string, value: Value | null) {
    const m = find(key);
    if (!m || !(name in m.uniforms)) return false;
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
    const m = find(key);
    return m && orig.get(m)?.get(name);
  }
  function apply() {
    for (const [m, h] of held) for (const [name, v] of h) write(m.uniforms[name], v);
  }
  const snap = (): Snap => ({ held: copy(held), orig: copy(orig) });
  /** Back to a snapshot: what it does not hold gets the value it had before it was held. */
  function restore(s: Snap) {
    for (const [m, h] of held) for (const name of h.keys()) if (!s.held.get(m)?.has(name)) write(m.uniforms[name], orig.get(m)?.get(name));
    held = copy(s.held);
    orig = copy(s.orig);
    for (const m of [...orig.keys()]) if (dead.has(m)) held.delete(m), orig.delete(m);
    apply();
    draw();
  }
  /** After an undo or redo: the rows show the material's values again, if it is the one on the list. */
  const redraw = (m: T.ShaderMaterial) => find(pick.value) === m && drawUniforms();
  renderHooks(scene).before("shader.hold", () => {
    if (held.size) apply();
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
        if (m && u in m.uniforms) revive(m), set(m, u, v), n++;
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
  /** The key the user picked in the list; one the tab opened on by itself gives way to the next move's. */
  let picked = "";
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
  const body = h("div", { class: "flex flex-col gap-3 *:flex-none" }, state, pickField.root, list, othersFold, note, tools, presets, h("details", { data: { fold: "advanced" } }, advanced, more, foot));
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
  const heldTools = [
    add(tools, "shader.savePreset", t("Save a preset"), t("Save the values held now as a preset")),
    add(tools, "shader.releaseAll", t("Release all"), t("Give every held uniform back to the game")),
  ];
  add(more, "shader.scan", t("Scan again"), t("Look again for every shader material in the scene, hidden effects included"));
  add(more, "shader.download", t("Download JSON"), t("Save every preset as a JSON file"));
  /** The two buttons for held values work once something is held. */
  const drawTools = () => {
    for (const b of heldTools) offWhy(b, !held.size && t("Drag a value first: nothing is held yet"));
  };
  // The scan follows the picture: once it has stood still for a moment, on a frame not scanned yet.
  let seen = "",
    scanned = "";
  function follow() {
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
  every(host.shown, follow, 150);

  function draw() {
    const was = pick.value;
    // The whole key is the option's tooltip.
    const sorted = entries.slice().sort((a, b) => placeOf(a) - placeOf(b));
    const option = (e: MaterialEntry) => h("option", { value: e.key, title: e.key }, e.objects > 1 ? `${titleOf(e)} (${e.objects})` : titleOf(e));
    const part = (label: string, on: boolean) => {
      const list = sorted.filter((e) => e.visible === on);
      return list.length ? [h("optgroup", { label }, list.map(option))] : [];
    };
    pick.replaceChildren(...(entries.length ? [...part(t("Showing"), true), ...part(t("Hidden", "effect"), false)] : [h("option", { value: "" }, t("Hold the picture first"))]));
    pick.disabled = !entries.length;
    // The one the user picked, or holds a value of, stays while it shows, or while nothing shows (another item on stage hides it).
    const kept = entries.find((e) => e.key === was);
    if (kept && (was === picked || held.has(kept.material)) && (kept.visible || !entries.some((e) => e.visible))) pick.value = was;
    else {
      // Open on the first one an effect's life can be scrubbed on, among those that show (Studio v3 W6: a pooled
      // material of a fighter not on stage is not the item's own); else the first that shows.
      const scrub = (on: boolean) => sorted.find((e) => e.visible === on && "uProgress" in e.material.uniforms);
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
  function drawUniforms() {
    list.replaceChildren();
    others.replaceChildren();
    othersFold.hidden = true;
    drawTools();
    const key = pick.value,
      m = find(key);
    if (!m) return;
    const h0 = held.get(m);
    const reset = (name: string) => ({ label: t("Give this uniform back to the game"), cmd: "shader.release", args: { key, name }, changed: () => !!held.get(m)?.has(name), to: () => givenBack(key, name) });
    const all = uniforms(key).map((u) => ({ u, at: rank(u) })).sort((a, b) => a.at - b.at);
    // With none of the common ones, the rest is all there is: it shows open, in the list itself.
    const some = all.some((x) => x.at < FIRST.length);
    for (const { u, at } of all) {
      const v = h0?.get(u.name) ?? u.value;
      let row: HTMLElement;
      if (u.kind === "color") {
        row = colorField({ label: u.name, class: "ui-numfield lab-field", value: String(v), reset: reset(u.name), onInput: (x) => hold(key, u.name, x), onCommit: history.seal }).root;
      } else if (u.kind === "vector") {
        row = numbersField({ label: u.name, class: "ui-numfield lab-field", value: v as number[], reset: reset(u.name), onInput: (x) => (hold(key, u.name, x), history.seal()) }).root;
      } else {
        const n = +v;
        // uProgress is the shared 0..1 life of an effect; other numbers get room either side of where they are.
        const top = /progress/i.test(u.name) ? 1 : Math.max(1, Math.abs(n) * 2);
        row = numberField({
          label: u.name,
          class: "ui-numfield lab-field",
          min: /progress/i.test(u.name) || n >= 0 ? 0 : -top,
          max: top,
          step: top / 200,
          value: n,
          // A typed number is kept as typed, past the slider's ends too.
          clamp: false,
          reset: reset(u.name),
          onInput: (x) => hold(key, u.name, x),
          onCommit: history.seal,
        }).root;
      }
      row.dataset.uniform = u.name;
      (some && at === FIRST.length ? others : list).append(row);
    }
    othersFold.hidden = !others.childElementCount;
    othersName.data = t("Other settings ({childElementCount})", { childElementCount: others.childElementCount });
  }

  // Before the first scan too: the picker says why it is empty, the buttons for held values are off, the presets show.
  draw();
  return {
    scan,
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
    /** Hold these values (a state's), with no history; false when one of them found no material or uniform (named by
     *  missed()). A key saved before U2.4 is found through the old key (shaderkeys.ts). */
    holdValues(values: Record<string, Value>) {
      if (!entries.length) scan();
      const miss: string[] = [];
      for (const [k, v] of Object.entries(values)) {
        const at = k.lastIndexOf("|"),
          m = find(k.slice(0, at)),
          name = k.slice(at + 1);
        if (m && name in m.uniforms) revive(m), set(m, name, v);
        else miss.push(k);
      }
      report(miss);
      draw();
      return !miss.length;
    },
    /** Studio v2 A4: the key of the first material `pick` takes, scanning the scene first when it has not been. */
    keyOf(pick: (m: T.ShaderMaterial) => boolean) {
      if (!entries.length) scan();
      return entries.find((e) => pick(e.material))?.key ?? null;
    },
    /** Studio v2 A4: hold exactly these values, with no history: every other uniform goes back to the game (a skill
     *  preset applied, or its undo). False when one of them found no material or uniform. */
    replaceHeld(values: Record<string, Value>) {
      restore({ held: new Map(), orig: new Map() });
      return this.holdValues(values);
    },
  };
}
