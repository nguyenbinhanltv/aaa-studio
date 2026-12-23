// The library's Tam Ấn room (docs/roadmap.md loop V8): the skill's trinity-lab.mjs rebuilt from descriptions.
// One source, lib:trinity, 3.8 s at 60 frames a second, on the preset chosen: Hỏa Điệp, Băng Liên or Lôi Vũ, each a
// signature() of trinity-stage.mjs. A preset is changed only through validate() (trinity-art.mjs): its buttons, its
// four settings and a preset file all end there, so a value the library refuses never reaches the stage. The contact
// marker follows the preset's strike. The five layers of the lab and its Bloom button are the source's layers; hit and
// miss its outcomes. The room's controls are data (FIELDS, VIEW, CHECKS below), not the lab's handlers line by line.
// The six brush masks (42) are painted on the paint pad in grey on alpha, as in the lab. 50: three moments compared,
// and the lab's 30-frame measure (render plus a one-pixel read, three frames to warm) as one row of the room's table:
// median, p95, draw calls and triangles. The library's pages: .agents/skills/aaa-combat-vfx/references/trinity.md.
import { int, t } from "../../lang";
import * as T from "three";
import { library, presets, validate, type Preset } from "../../../../packages/vfx/library/trinity-art.mjs";
import { signature, type Signature } from "../../../../packages/vfx/library/trinity-stage.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import { h } from "../../ui/dom";
import type { EffectSource } from "../source";
import { libName } from "./names";

const FPS = 60,
  SECONDS = 3.8;
// The lab's six buttons: five layers of signature().seek and the bloom pass.
const LAYERS = [
  { id: "form", name: t("Main shape"), hint: t("Two rows of petals drawn from the brush masks.") },
  { id: "elements", name: t("Particles and elements"), hint: t("Fire Butterfly's sparks and smoke, Thunder Feather's branches of lightning.") },
  { id: "cracks", name: t("Cracks"), hint: t("The cracks under the feet and the pieces that fly on a hit.") },
  { id: "light", name: t("Light", "lamp"), hint: t("A point light in the move's highlight colour.") },
  { id: "camera", name: t("Camera", "layer"), hint: t("Compare at 935 ms: with it off the camera stays on the opening view.") },
  { id: "bloom", name: "Bloom", hint: t("The glow of the whole picture.") },
];
const MASKS: { value: string; label: string }[] = [
  { value: "wing", label: t("Upper wing") },
  { value: "tail", label: t("Lower wing") },
  { value: "petal", label: t("Lotus petal") },
  { value: "feather", label: t("Feather") },
  { value: "flame", label: t("Flame") },
  { value: "spark", label: t("Ray", "shape") },
];
// The mask a preset opens on, and what to look at (the lab's hints).
const OPENS = ["wing", "petal", "feather"];
const HINTS = [
  t("Watch the gap between the two rows of wings, and the embers that rise."),
  t("Compare the edge of the lotus petals with the crystals growing from the floor. Watch the lines of light under the feet."),
  t("Go to 200 ms before the hit to see the branches of lightning form."),
];
/** 49: the preset's four settings. Each goes through validate() before the stage sees it. */
const FIELDS: ({ key: "tint" | "accent"; kind: "color"; label: string; title: string } | { key: "strike" | "spread"; kind: "slider"; label: string; title: string; min: number; max: number; step: number })[] = [
  { key: "tint", kind: "color", label: t("Colour"), title: t("The main colour of the petals and the cracks") },
  { key: "accent", kind: "color", label: t("Highlight"), title: t("The colour of the rays, the light and the edge of the petals") },
  { key: "strike", kind: "slider", label: t("Hit (s)"), title: t("The moment of the hit, in seconds (0.8 to 2)"), min: 0.8, max: 2, step: 0.01 },
  { key: "spread", kind: "slider", label: t("Spread"), title: t("How wide the petals open (0.6 to 1.25)"), min: 0.6, max: 1.25, step: 0.01 },
];
/** The room's switches: Khóa máy reaches the stage, Thang xám only the canvas (a CSS filter: the picture read is not grey). */
const CHECKS: { id: string; key: "fixed" | "gray"; label: string; title: string }[] = [
  { id: "room.motion", key: "fixed", label: t("Lock the camera"), title: t("The camera does not push in with the charge") },
  { id: "room.gray", key: "gray", label: t("Greyscale"), title: t("See the picture in greyscale to compare the brightness") },
];
/** A note's state: the three presets as edited, which one is shown, the mask on the pad and the view's settings. */
export interface TrinityState {
  preset: number;
  presets: Preset[];
  mask: string;
  fixed: boolean;
  gray: boolean;
}
/** One row of 50: the 30 frames measured on one preset. */
export interface TrinityBench {
  preset: string;
  size: [number, number];
  method: string;
  median: number;
  p95: number;
  draws: number;
  triangles: number;
  times: number[];
}

export function trinityRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  const look: TrinityState = { preset: 0, presets: presets.map((p) => ({ ...p })), mask: OPENS[0], fixed: false, gray: false };
  return {
    id: "trinity",
    title: "Tam Ấn", // words: name
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera,
        gl = view.gl;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 80;
      // ---- trinity-lab.mjs's lights, then the shared stage where the lab had its stars, floor and rings (Studio v3 N2).
      const scene = new T.Scene();
      const sun = new T.DirectionalLight(0xffdfbf, 2.1);
      sun.position.set(3, 6, 3);
      scene.add(sun, new T.HemisphereLight(0xe3efff, 0xabb2ff, 1.55));
      ctx.stage.dress(scene, { lab: "trinity" });
      const kit = library();

      // A note's state, each preset through validate(); anything refused falls back to the library's own.
      const saved = ctx.initial as Partial<TrinityState> | undefined;
      look.presets = presets.map((p, i) => {
        try {
          return validate(saved?.presets?.[i] ?? p);
        } catch {
          return { ...p };
        }
      });
      look.preset = Number.isInteger(saved?.preset) && saved!.preset! >= 0 && saved!.preset! < presets.length ? saved!.preset! : 0;
      look.fixed = typeof saved?.fixed === "boolean" ? saved.fixed : matchMedia("(prefers-reduced-motion: reduce)").matches;
      look.gray = saved?.gray === true;
      look.mask = MASKS.some((m) => m.value === saved?.mask) ? saved!.mask! : OPENS[look.preset];
      const preset = () => look.presets[look.preset];
      view.canvas.style.filter = look.gray ? "grayscale(1)" : "";

      // ---- The signature on show: built again when the preset or one of its settings changes, as in the lab.
      let fx: Signature = signature(preset(), kit);
      scene.add(fx.root);
      const opening = () => preset().strike + 0.26;
      const now = { t: opening(), hit: true, layers: LAYERS.map(() => true) };
      const bloom = { strength: 0.29, radius: 0.25, threshold: 0.58, on: true };
      const phase = ctx.panel.appendChild(h("strong", { data: { hook: "room-head" }, class: "vx-head" }));
      function pose() {
        const q = fx.seek(now.t, { camera, aspect: camera.aspect, hit: now.hit, layers: now.layers.slice(0, 5), locked: look.fixed });
        bloom.on = now.layers[5];
        const stage = q.age < 0 ? t("Charge") : q.age < 0.65 ? t("Seal opens") : t("Dissolve", "phase"),
          name = t("Phase: {stage}", { stage });
        if (phase.textContent !== name) phase.textContent = name;
      }
      const redraw = () => {
        pose();
        view.draw();
      };
      /** Charge, contact, the shards and smoke after it, the fade, with every layer: every material of the preset. */
      function prime() {
        const was = { ...now };
        for (const t of [0.5, preset().strike + 0.05, preset().strike + 0.6, preset().strike + 1.3]) {
          Object.assign(now, { t, hit: true, layers: LAYERS.map(() => true) });
          redraw();
        }
        Object.assign(now, was);
        pose();
      }
      /** Another preset, or new settings: a new signature, its programs linked now rather than while playing. */
      function rebuild() {
        fx.dispose();
        fx = signature(preset(), kit);
        scene.add(fx.root);
        settle(scene, () => fx.seek(now.t, { camera, aspect: camera.aspect, hit: now.hit, layers: now.layers.slice(0, 5), locked: look.fixed }));
        prime();
      }
      settle(scene, () => fx.seek(now.t, { camera, aspect: camera.aspect, hit: true, locked: look.fixed }));
      view.set({ scene, bloom, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:trinity",
        name: "Tam Ấn", // words: name
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss"],
        get markers() {
          const p = preset();
          return [
            { at: p.strike * 0.65, kind: "charge" },
            { at: p.strike, kind: "impact" },
            { at: p.strike + 1.13, kind: "fade" },
          ];
        },
        layers: () => LAYERS,
        draw(at, s, off) {
          now.t = Math.min(Math.max(0, at), SECONDS);
          now.hit = s.outcome !== "miss";
          now.layers = LAYERS.map((l) => !off(l.id));
          redraw();
        },
        async warm() {
          prime();
        },
        dispose() {},
      });

      // ---- 41-49: the presets, their settings and files. Every change is a whole preset through validate().
      const head = (text: string) => ctx.panel.appendChild(h("strong", { data: { hook: "room-head" }, class: "vx-head" }, text));
      const note = (text: string) => ctx.panel.appendChild(h("em", { data: { hook: "room-note" }, class: "vx-note" }, text));
      const hint = h("em", { data: { hook: "room-note" }, class: "vx-note" });
      head(t("Move settings"));
      const names = presets.map((p, i) =>
        ctx.command("room.preset", libName(p.title), () => pick(i), t("{title}: go to {strike} ms after the hit and draw its mask", { title: libName(p.title), strike: Math.round((p.strike + 0.26) * 1000) })),
      );
      ctx.panel.append(hint);
      const form = {} as Record<(typeof FIELDS)[number]["key"], { set(v: never): void }>;
      for (const f of FIELDS) {
        const set = (v: string | number) => edit({ [f.key]: v });
        form[f.key] =
          f.kind === "color"
            ? ctx.color("room." + f.key, f.label, preset()[f.key], set, f.title)
            : ctx.slider("room." + f.key, f.label, { min: f.min, max: f.max, step: f.step, value: preset()[f.key] }, set, f.title);
      }
      /** The settings and buttons show the preset now on. */
      function show() {
        const p = preset();
        for (const f of FIELDS) form[f.key].set(p[f.key] as never);
        names.forEach((b, i) => {
          b.classList.toggle("on", i === look.preset);
          b.setAttribute("aria-pressed", String(i === look.preset));
        });
        hint.textContent = HINTS[look.preset];
      }
      /** A preset changed: validate() takes it whole or refuses it, and the stage is built again. */
      function edit(next: Partial<Preset>, index = look.preset) {
        let p: Preset;
        try {
          p = validate({ ...look.presets[index], ...next });
        } catch {
          ctx.toast(t("The settings are not valid."));
          show();
          return false;
        }
        look.presets[index] = p;
        look.preset = index;
        rebuild();
        show();
        ctx.refresh();
        redraw();
        return true;
      }
      function pick(i: number) {
        look.preset = i;
        now.t = opening();
        rebuild();
        show();
        mask(OPENS[i]);
        masks.set(OPENS[i]);
        ctx.refresh();
        ctx.seek(opening() * FPS);
      }
      ctx.command(
        "room.presetSave",
        t("Download JSON"),
        () => download(preset().style + ".json", new Blob([JSON.stringify(preset(), null, 2)], { type: "application/json" })),
        t("Save the settings of the move on show as a JSON file"),
      );
      ctx.file(
        "room.presetLoad",
        t("Load JSON"),
        ".json,application/json",
        async (file) => {
          let data: Partial<Preset>;
          try {
            data = JSON.parse(await file.text());
          } catch {
            return ctx.toast(t("The settings are not valid."));
          }
          const index = presets.findIndex((p) => p.style === data?.style);
          if (index < 0) return ctx.toast(t("The settings are not valid."));
          if (edit(data, index)) {
            ctx.seek(opening() * FPS);
            ctx.toast(t("Loaded {name}", { name: file.name }));
          }
        },
        t("Replace a move's settings with a JSON file; the move is told by the style field"),
      );

      // ---- The view: Khóa máy, Thang xám (the background is the shared stage's Sáng or Tối, N2).
      for (const c of CHECKS)
        ctx.toggle(
          c.id,
          c.label,
          look[c.key],
          (on) => {
            look[c.key] = on;
            view.canvas.style.filter = look.gray ? "grayscale(1)" : "";
            redraw();
          },
          c.title,
        );

      // ---- 42: the six brush masks on the paint pad, grey ink kept in alpha.
      ctx.fold("brushes", t("Brush library"));
      const board = (pad = paintPad(ctx, {
        changed() {
          kit.maps[look.mask].needsUpdate = true;
          redraw();
        },
        size: 21,
        shade: 250,
      }));
      const mask = (name: string) => {
        look.mask = name;
        board.attach({ canvas: kit.maps[name].image as HTMLCanvasElement, erase: "clear", ink: "grey", file: name + ".png", name: MASKS.find((m) => m.value === name)!.label });
      };
      const masks = ctx.choice("room.mask", t("Mask"), MASKS, look.mask, mask, t("The brush mask being drawn"));
      ctx.panel.append(board.root);
      const opens = look.mask;
      // The other masks drawn on when the room was left show in the effect too.
      for (const m of MASKS) if (ctx.drawn.has(m.value + ".png")) mask(m.value);
      mask(opens);
      note(t("Draw straight on the mask the effect reads. Download the PNG to keep the drawing; the JSON keeps the settings only."));

      // ---- 50: three moments compared, and the 30-frame measure as a row of the room's table.
      ctx.fold("measures", t("Measures"));
      const report = ctx.panel.appendChild(h("output", { data: { hook: "room-note" }, class: "vx-note" }, t("Choose a measurement to see its numbers at the size of the picture now.")));
      const table = h("table", { data: { hook: "bench" }, class: "vx-bench" }, h("thead", null, h("tr", null, ...[t("Move"), t("Median"), "p95", t("Draw calls"), "△"].map((c) => h("th", null, c)))));
      const rows = h("tbody");
      table.append(rows);
      let result: Record<string, unknown> | null = null;
      const raw = gl.getContext();
      /** Draw `t` with the player's outcome and layers, as the lab's inspect() did with its page's. */
      function frame(t: number) {
        now.t = t;
        redraw();
        return gl.info.render;
      }
      function info() {
        return {
          preset: { ...preset() },
          size: [raw.drawingBufferWidth, raw.drawingBufferHeight] as [number, number],
          hit: now.hit,
          locked: look.fixed,
          layers: [...now.layers],
        };
      }
      function review() {
        const was = now.t,
          p = preset(),
          base = info(),
          [w, hgt] = base.size,
          px = new Uint8Array(w * hgt * 4);
        const samples = [p.strike * 0.65, p.strike + 0.26, p.strike + 1.13].map((t) => {
          const r = frame(t);
          raw.readPixels(0, 0, w, hgt, raw.RGBA, raw.UNSIGNED_BYTE, px);
          let bright = 0,
            sum = 0;
          for (let j = 0; j < px.length; j += 4) {
            const l = 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2];
            sum += l;
            if (l >= 245) bright++;
          }
          return { ms: Math.round(t * 1000), mean: +(sum / (255 * w * hgt)).toFixed(4), brightPercent: +((100 * bright) / (w * hgt)).toFixed(3), draws: r.calls, triangles: r.triangles };
        });
        frame(was);
        result = { ...base, samples };
        report.value = t("{title} · Share of bright pixels ≥ 245/255 · {samples}", { title: libName(p.title), samples: samples.map((s) => s.ms + " ms → " + s.brightPercent + "%").join("  /  ") });
      }
      function bench() {
        const was = now.t,
          p = preset(),
          base = info(),
          px = new Uint8Array(4),
          times: number[] = [];
        let draws = 0,
          triangles = 0;
        for (let k = 0; k < 33; k++) {
          const start = performance.now();
          const r = frame((SECONDS * Math.max(0, k - 3)) / 29);
          raw.readPixels(0, 0, 1, 1, raw.RGBA, raw.UNSIGNED_BYTE, px);
          if (k < 3) continue;
          times.push(performance.now() - start);
          draws = Math.max(draws, r.calls);
          triangles = Math.max(triangles, r.triangles);
        }
        frame(was);
        const sorted = [...times].sort((a, b) => a - b);
        const row: TrinityBench = { preset: p.title, size: base.size, method: "render + synchronous readPixels, ms", median: (sorted[14] + sorted[15]) / 2, p95: sorted[28], draws, triangles, times };
        result = { ...base, ...row, preset: { ...p } };
        report.value = t("{title} · 30 frames, reading from the GPU included · median {median} ms · p95 {p95} ms", { title: libName(p.title), median: row.median.toFixed(1), p95: row.p95.toFixed(1) });
        rows.prepend(h("tr", { data: { preset: p.style } }, ...[row.preset, row.median.toFixed(1) + " ms", row.p95.toFixed(1) + " ms", String(row.draws), int(row.triangles)].map((c) => h("td", null, c))));
        while (rows.children.length > 6) rows.lastElementChild!.remove();
        if (!table.isConnected) report.after(table);
      }
      ctx.command("room.review", t("Compare 3 marks"), review, t("Measure the share of bright pixels at the charge, after the hit and at the fade"));
      ctx.command("room.bench", t("Measure 30 frames"), bench, t("30 frames across the 3.8 seconds, each drawn and read at one pixel; the first three warm it up"));
      ctx.command(
        "room.report",
        t("Download the report"),
        () => {
          if (!result) review();
          const r = result!,
            style = (r.preset as Preset).style;
          download(style + ("times" in r ? "-timing.json" : "-review.json"), new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }));
        },
        t("Save the last measurement as a JSON file"),
      );
      show();

      unmount = () => {
        board.dispose();
        fx.dispose();
        kit.dispose();
        sun.dispose();
        view.canvas.style.filter = "";
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): TrinityState => ({ ...look, presets: look.presets.map((p) => ({ ...p })) }),
    pad: () => pad?.info() ?? null,
  };
}
