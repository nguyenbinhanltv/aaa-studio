// The studio's shader lab: the uniforms of every shader material in the scene, live. A value set here is held over
// the game's own writes (applied before each draw by render hook shader.hold, after the game has updated the frame), so an effect's
// `uProgress` can be scrubbed by hand. Presets of held values are kept in this browser (localStorage) and as JSON.
// See docs/studio/guide.md. Material keys (U2.4) come from apps/studio/shaderkeys.ts: the scene path and name, stable
// through visibility and reloads; presets and links saved with the older keys are still found.
// Studio v2 L6: each uniform is a row of apps/studio/ui/field.ts (a number: slider, number box and reset; a colour well;
// a vector: two to four number boxes), and every change goes through the history (apps/studio/ui/history.ts): a hold,
// "Trả hết", applying and deleting a preset. Letting a uniform go writes back the value it had when it was first held,
// so an undo gives back the game's value even for a uniform the game never writes again.
import * as T from "three";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { dialog } from "./ui/dialog";
import { colorField, field, input, numberField, numbersField, selectField } from "./ui/field";
import { history } from "./ui/history";
import { toast } from "./toast";
import { icon } from "./ui/icons";
import { projectKey } from "./project/storage";
import { findEntry, scanMaterials, type MaterialEntry } from "./shaderkeys";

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

export function studioShaderLab(scene: T.Scene, pane: HTMLElement) {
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
  function save(name: string) {
    const p: Preset = {},
      current = currentKeys();
    for (const [m, h] of held) {
      const key = keyFor(m, current);
      if (key) p[key] = Object.fromEntries(h);
    }
    const all = store();
    all[name] = p;
    localStorage.setItem(STORE, JSON.stringify(all));
    draw();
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
    if (n) history.push({ label: `Áp preset ${name}`, undo: () => restore(was), redo: () => restore(now) });
    report(miss);
    // U2.4: a preset that found only part of its materials says which (before, it held what it found and said nothing).
    if (miss.length) toast(`Preset "${name}": ${n ? `đã áp ${n} giá trị, ` : ""}không tìm thấy ${miss.length} trong cảnh (${short(miss)})`);
    draw();
    return n;
  }
  /** Up to three "<key>|<uniform>", then how many more. */
  const short = (keys: string[]) => keys.slice(0, 3).join(", ") + (keys.length > 3 ? ` và ${keys.length - 3} nữa` : "");
  /** Keeps what the last preset or state missed, and shows it under the list (nothing when all were found). */
  function report(miss: string[]) {
    missed = miss;
    const text = miss.length ? `Không tìm thấy trong cảnh: ${short(miss)}. Quét lại khi hiệu ứng đang hiện rồi áp lại.` : "";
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
      label: `Xóa preset ${name}`,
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
    return history.push({ label: "Trả hết uniform", undo: () => restore(was), redo: () => restore(none) });
  }

  // ---- Drawer ----------------------------------------------------------------
  const head = h("div", { class: "chips" });
  const pickField = selectField({ label: "Vật liệu", class: "ui-numfield lab-body", options: [], onChange: () => drawUniforms() });
  const pick = pickField.select;
  const presets = h("div", { class: "chips" });
  const list = h("div");
  const note = h("p", { class: "st-soon", role: "status", "data-shader": "missed", hidden: true });
  const foot = h(
    "p",
    { class: "st-soon" },
    "Dừng hình (Space) giữa chiêu rồi bấm Quét để thấy shader của hiệu ứng đang hiện. Giá trị kéo ở đây được giữ đè lên giá trị game ghi mỗi khung; ↺ trả lại cho game.",
  );
  pane.append(head, pickField.root, list, note, presets, foot);
  // Studio v2 L1: every button runs a command.
  const add = (parent: HTMLElement, id: string, text: string, title: string, args?: unknown) => {
    const b = button({ variant: "bare", cmd: id, args, attrs: { title } }, text);
    parent.append(b);
    return b;
  };
  const group = "Shader";
  commands.add(
    { id: "shader.scan", title: "Quét vật liệu shader", group, run: () => scan() },
    {
      id: "shader.releaseAll",
      title: "Trả mọi uniform cho game",
      group,
      // At once, with "Hoàn tác" for 8 s in the message (plan section 6).
      run() {
        const e = releaseAll();
        if (e) toast("Đã trả mọi uniform cho game", { action: { label: "Hoàn tác", run: () => history.take(e) } });
        return !!e;
      },
    },
    {
      id: "shader.savePreset",
      title: "Lưu preset",
      group,
      // A name saves at once (scripts, tests); without one a dialog asks for it (Studio v2 L3b, in place of the browser's prompt box).
      run(name) {
        if (typeof name === "string") return name && save(name);
        askName();
      },
    },
    {
      id: "shader.removePreset",
      title: "Xóa preset",
      group,
      // At once, with "Hoàn tác" for 8 s in the message (plan section 6: deletes that can be taken back ask nothing).
      run(name) {
        const e = drop(String(name));
        if (!e) return false;
        toast(`Đã xóa preset "${name}"`, { action: { label: "Hoàn tác", run: () => history.take(e) } });
        return true;
      },
    },
    {
      id: "shader.download",
      title: "Tải mọi preset thành JSON",
      group,
      run() {
        const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(store(), null, 1)], { type: "application/json" })), download: "studio-shader-presets.json" });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    },
    { id: "shader.preset", title: "Áp preset", group, run: (name) => load(String(name)) },
    {
      id: "shader.release",
      title: "Trả một uniform cho game",
      group,
      run(a) {
        const { key, name } = a as { key: string; name: string };
        hold(key, name, null);
        drawUniforms();
      },
    },
  );
  add(head, "shader.scan", "Quét", "Tìm mọi vật liệu shader trong cảnh, kể cả hiệu ứng đang ẩn");
  add(head, "shader.releaseAll", "Trả hết", "Trả mọi uniform đang giữ cho game");
  add(head, "shader.savePreset", "Lưu preset", "Lưu các giá trị đang giữ thành một preset");
  add(head, "shader.download", "Tải JSON", "Lưu mọi preset thành file JSON");

  function draw() {
    const was = pick.value;
    pick.replaceChildren(...entries.map((e) => new Option(`${e.visible ? "● " : "○ "}${e.key.slice(1)} (${e.objects})`, e.key)));
    pick.disabled = !entries.length;
    // The one picked before stays while it shows, or while nothing shows (another item on stage hides it).
    const kept = entries.find((e) => e.key === was);
    if (kept && (kept.visible || !entries.some((e) => e.visible))) pick.value = was;
    else {
      // Open on the first one an effect's life can be scrubbed on, among those that show (Studio v3 W6: a pooled
      // material of a fighter not on stage is not the item's own); else the first that shows.
      const scrub = (on: boolean) => entries.find((e) => e.visible === on && "uProgress" in e.material.uniforms);
      const first = scrub(true) ?? entries.find((e) => e.visible) ?? scrub(false);
      if (first) pick.value = first.key;
    }
    drawUniforms();
    presets.replaceChildren();
    for (const name of Object.keys(store())) {
      add(presets, "shader.preset", name, "Áp preset này", name);
      // Deleting is a button of its own, seen and reached by Tab (no right click, no confirm box).
      presets.append(button({ variant: "bare", cmd: "shader.removePreset", args: name, label: `Xóa preset ${name}`, attrs: { class: "st-mini", title: `Xóa preset ${name}` } }, icon("trash")));
    }
  }
  /** "Lưu preset": the name in a dialog, with the next free "preset N" filled in. */
  function askName() {
    const name = input({ value: `preset ${Object.keys(store()).length + 1}` });
    const f = field({ label: "Tên preset", control: name, hint: "Lưu các giá trị đang giữ của mọi shader dưới tên này." });
    const ok = () => {
      const n = name.value.trim();
      if (!n) return f.error("Cần một tên.");
      d.close();
      save(n);
    };
    name.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok()));
    const d = dialog({ title: "Lưu preset", body: f.root, footer: [button({ variant: "outline", onClick: () => d.close() }, "Hủy"), button({ onClick: ok }, "Lưu")] });
    d.open();
    name.select();
  }
  function drawUniforms() {
    list.replaceChildren();
    const key = pick.value,
      m = find(key);
    if (!m) return;
    const h0 = held.get(m);
    const reset = (name: string) => ({ label: "Trả uniform này cho game", cmd: "shader.release", args: { key, name } });
    for (const u of uniforms(key)) {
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
      list.append(row);
    }
  }

  return {
    scan,
    uniforms,
    hold,
    value,
    save,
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
     *  U2.4: keyed by the stable key, a held material out of the scene by the key it had when last seen. */
    heldValues() {
      const out: Record<string, Value> = {},
        current = currentKeys();
      for (const [m, h] of held) {
        const key = keyFor(m, current);
        if (key) for (const [name, v] of h) out[`${key}|${name}`] = Array.isArray(v) ? v.slice() : v;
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
