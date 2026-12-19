// The studio's shader lab: the uniforms of every shader material in the scene, live. A value set here is held over
// the game's own writes (applied in the scene's onBeforeRender, after the game has updated the frame), so an effect's
// `uProgress` can be scrubbed by hand. Presets of held values are kept in this browser (localStorage) and as JSON.
// Plan: STUDIO_PLAN.md, loop 6.
import * as T from "three";
import "./lab.css";
import { bind, commands } from "./ui/commands";
import { icon } from "./ui/icons";

const STORE = "studio_shader_presets_v1";

interface Entry {
  key: string;
  /** The first object seen drawing it, or its nearest named parent. */
  owner: string;
  material: T.ShaderMaterial;
  objects: number;
  visible: boolean;
}
export interface UniformView {
  name: string;
  kind: "number" | "color" | "vector";
  value: number | string | number[];
}
type Held = Map<string, number | string>;
type Preset = Record<string, Record<string, number | string>>;

const kindOf = (v: unknown): UniformView["kind"] | null =>
  typeof v === "number" ? "number" : (v as T.Color)?.isColor ? "color" : (v as T.Vector2)?.isVector2 || (v as T.Vector3)?.isVector3 || (v as T.Vector4)?.isVector4 ? "vector" : null;

export function studioShaderLab(scene: T.Scene, pane: HTMLElement) {
  let entries: Entry[] = [];
  const held = new Map<T.ShaderMaterial, Held>();

  /** Every shader material under the scene: visible ones first, then the pooled ones waiting hidden. */
  function scan(hidden = true) {
    const seen = new Map<T.ShaderMaterial, Entry>(),
      shown = new Set<T.Object3D>();
    scene.traverseVisible((o) => shown.add(o));
    scene.traverse((o) => {
      const mats = (o as T.Mesh).material;
      if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        const sm = m as T.ShaderMaterial;
        if (!sm.isShaderMaterial || !Object.keys(sm.uniforms ?? {}).length) continue;
        const vis = shown.has(o) && o.layers.mask !== 0;
        if (!vis && !hidden) continue;
        const e = seen.get(sm);
        if (e) {
          e.objects++;
          e.visible ||= vis;
        } else {
          let named: T.Object3D | null = o;
          while (named && !named.name) named = named.parent;
          seen.set(sm, { key: "", owner: named?.name ?? "", material: sm, objects: 1, visible: vis });
        }
      }
    });
    const count = new Map<string, number>();
    entries = [...seen.values()].sort((a, b) => +b.visible - +a.visible);
    for (const e of entries) {
      const m = e.material,
        base = m.name || e.owner || m.type + ":" + (Object.keys(m.uniforms).find((u) => u !== "time" && u !== "uTime") ?? "");
      const n = (count.get(base) ?? 0) + 1;
      count.set(base, n);
      e.key = n > 1 ? `${base}#${n}` : base;
    }
    draw();
    return entries.map((e) => ({ key: e.key, objects: e.objects, visible: e.visible, uniforms: uniforms(e.key) }));
  }
  const find = (key: string) => entries.find((e) => e.key === key)?.material;
  function uniforms(key: string): UniformView[] {
    const m = find(key);
    if (!m) return [];
    return Object.entries(m.uniforms).flatMap(([name, u]) => {
      const kind = kindOf(u.value);
      if (!kind) return [];
      const v = u.value;
      return [{ name, kind, value: kind === "number" ? v : kind === "color" ? "#" + (v as T.Color).getHexString() : (v as T.Vector4).toArray() }];
    });
  }
  /** Hold a number or colour uniform at `value`; null gives it back to the game. */
  function hold(key: string, name: string, value: number | string | null) {
    const m = find(key);
    if (!m || !(name in m.uniforms)) return false;
    let h = held.get(m);
    if (!h) held.set(m, (h = new Map()));
    if (value === null) h.delete(name);
    else h.set(name, value);
    if (!h.size) held.delete(m);
    apply();
    return true;
  }
  function apply() {
    for (const [m, h] of held)
      for (const [name, v] of h) {
        const u = m.uniforms[name];
        if (!u) continue;
        if (typeof v === "number" && typeof u.value === "number") u.value = v;
        else if (typeof v === "string" && (u.value as T.Color)?.isColor) (u.value as T.Color).set(v);
      }
  }
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) {
    before.apply(this, a);
    if (held.size) apply();
  };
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
    const p: Preset = {};
    for (const [m, h] of held) {
      const key = entries.find((e) => e.material === m)?.key;
      if (key) p[key] = Object.fromEntries(h);
    }
    const all = store();
    all[name] = p;
    localStorage.setItem(STORE, JSON.stringify(all));
    draw();
    return p;
  }
  function load(name: string) {
    const p = store()[name];
    if (!p) return 0;
    if (!entries.length) scan();
    let n = 0;
    for (const [key, us] of Object.entries(p)) for (const [u, v] of Object.entries(us)) if (hold(key, u, v)) n++;
    draw();
    return n;
  }
  function remove(name: string) {
    const all = store();
    delete all[name];
    localStorage.setItem(STORE, JSON.stringify(all));
    draw();
  }
  function release() {
    held.clear();
    draw();
  }

  // ---- Drawer ----------------------------------------------------------------
  const head = document.createElement("div");
  head.className = "chips";
  const pick = document.createElement("select");
  const presets = document.createElement("div");
  presets.className = "chips";
  const list = document.createElement("div");
  const foot = document.createElement("p");
  foot.className = "st-soon";
  foot.textContent = "Dừng hình (Space) giữa chiêu rồi bấm Quét để thấy shader của hiệu ứng đang hiện. Giá trị kéo ở đây được giữ đè lên giá trị game ghi mỗi khung; ↺ trả lại cho game.";
  const pickRow = document.createElement("div");
  pickRow.className = "lab-row lab-body";
  pickRow.append(pick);
  pane.append(head, pickRow, list, presets, foot);
  // Studio v2 L1: every button runs a command.
  const button = (parent: HTMLElement, id: string, text: string, title: string, args?: unknown) => {
    const b = bind(document.createElement("button"), id, args);
    b.textContent = text;
    b.title = title;
    parent.append(b);
    return b;
  };
  const group = "Shader";
  commands.add(
    { id: "shader.scan", title: "Quét vật liệu shader", group, run: () => scan() },
    { id: "shader.releaseAll", title: "Trả mọi uniform cho game", group, run: () => release() },
    {
      id: "shader.savePreset",
      title: "Lưu preset",
      group,
      run(name) {
        const n = typeof name === "string" ? name : prompt("Tên preset", `preset ${Object.keys(store()).length + 1}`);
        if (n) save(n);
      },
    },
    {
      id: "shader.download",
      title: "Tải mọi preset thành JSON",
      group,
      run() {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(store(), null, 1)], { type: "application/json" }));
        a.download = "studio-shader-presets.json";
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
  button(head, "shader.scan", "Quét", "Tìm mọi vật liệu shader trong cảnh, kể cả hiệu ứng đang ẩn");
  button(head, "shader.releaseAll", "Trả hết", "Trả mọi uniform đang giữ cho game");
  button(head, "shader.savePreset", "Lưu preset", "Lưu các giá trị đang giữ thành một preset");
  button(head, "shader.download", "Tải JSON", "Lưu mọi preset thành file JSON");
  pick.onchange = () => drawUniforms();

  function draw() {
    const was = pick.value;
    pick.replaceChildren(...entries.map((e) => new Option(`${e.visible ? "● " : "○ "}${e.key} (${e.objects})`, e.key)));
    if (entries.some((e) => e.key === was)) pick.value = was;
    else {
      // Open on the first one an effect's life can be scrubbed on.
      const scrub = entries.find((e) => "uProgress" in e.material.uniforms);
      if (scrub) pick.value = scrub.key;
    }
    drawUniforms();
    presets.replaceChildren();
    for (const name of Object.keys(store())) {
      const b = button(presets, "shader.preset", name, "Áp preset này", name);
      b.oncontextmenu = (ev) => {
        ev.preventDefault();
        if (confirm(`Xóa preset "${name}"?`)) remove(name);
      };
    }
  }
  function drawUniforms() {
    list.replaceChildren();
    const key = pick.value,
      m = find(key);
    if (!m) return;
    const h = held.get(m);
    for (const u of uniforms(key)) {
      if (u.kind === "vector") continue;
      const row = document.createElement("div");
      row.className = "lab-row";
      const label = document.createElement("label"),
        input = document.createElement("input"),
        out = document.createElement("output"),
        free = document.createElement("button");
      label.textContent = u.name;
      label.title = u.name;
      if (u.kind === "color") {
        input.type = "color";
        input.value = String(h?.get(u.name) ?? u.value);
        input.oninput = () => hold(key, u.name, input.value);
      } else {
        const v = +(h?.get(u.name) ?? u.value);
        // uProgress is the shared 0..1 life of an effect; other numbers get room either side of where they are.
        const top = /progress/i.test(u.name) ? 1 : Math.max(1, Math.abs(v) * 2);
        input.type = "range";
        input.min = String(/progress/i.test(u.name) || v >= 0 ? 0 : -top);
        input.max = String(top);
        input.step = String(top / 200);
        input.value = String(v);
        out.textContent = v.toFixed(3);
        input.oninput = () => {
          hold(key, u.name, +input.value);
          out.textContent = (+input.value).toFixed(3);
        };
      }
      free.append(icon("rotateCcw"));
      free.title = "Trả uniform này cho game";
      free.setAttribute("aria-label", `${u.name}: ${free.title}`);
      bind(free, "shader.release", { key, name: u.name });
      row.append(label, input, out, free);
      list.append(row);
    }
  }

  return { scan, uniforms, hold, value, save, load, remove, release, presets: () => Object.keys(store()), held: () => held.size };
}
