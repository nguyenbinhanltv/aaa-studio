// The library's Cẩm Lý room (docs/roadmap.md loop V8): the skill's koi-lab.mjs rebuilt from descriptions.
// One source, lib:koi, 2.4 s at 60 frames a second, with outcomes hit, miss and cancel (the cut gives up at 0.83 s):
// tide() of koi-stage.mjs on the variant chosen, Lam Triều, Hồng Liên or Ngọc Tuyền. A variant is changed only
// through validate() (koi-runtime.mjs). The six studies 52-58 are the source's layers; with reduced motion the
// refraction and the camera start off, as in the lab. The refraction is the stage's own pass, put into the room's
// composer between the scene and the bloom (refraction(), as the lab's chain). The room's controls are data (FIELDS,
// MOMENTS below). 51: the flow map is painted on the paint pad, the ink the stroke's direction. 52: the blade's two
// sockets are recorded with recordSockets() and shown at the six moments as a table.
// The library's pages: .agents/skills/aaa-combat-vfx/references/koi.md.
import { int, t } from "../../lang";
import * as T from "three";
import { catalog, markers, recordSockets, validate, type Variant } from "../../../../packages/vfx/library/koi-runtime.mjs";
import { tide } from "../../../../packages/vfx/library/koi-stage.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { finds, written } from "../../ui/find";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import { h } from "../../ui/dom";
import type { EffectSource } from "../source";
import { libName } from "./names";

const FPS = 60,
  SECONDS = 2.4,
  CANCEL = 0.83,
  OPENING = 1.13;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// The lab's six buttons, in the order of tide()'s `layers`.
const LAYERS = [
  { id: "trail", name: t("Blade trail"), hint: t("The trail reads the blade's two sockets and the flow map.") },
  { id: "sparks", name: t("Sparks"), hint: t("Only on a hit: one of the three impacts kept ready.") },
  { id: "refraction", name: t("Refraction"), hint: t("A refracting ring over the whole picture after the hit."), motion: true },
  { id: "camera", name: t("Camera"), hint: t("Compare at 750 ms: with it off the camera stands still."), motion: true },
  { id: "spirit", name: t("Spirit beast"), hint: t("A koi with seven bones swims round the figure.") },
  { id: "transform", name: t("Transformation"), hint: t("The body and blade light up with the spirit beast.") },
];
/** The lab's six moments. */
const MOMENTS: [string, number][] = [
  [t("Charge"), 330],
  [t("Trail opens"), 690],
  [t("Cancel", "move"), 830],
  [t("Hit", "moment"), 1060],
  [t("Aftershock"), 1150],
  [t("Sword away"), 1760],
];
/** 60: a variant's five values. Each goes through validate() before the stage sees it. */
const FIELDS: ({ key: "tint" | "edge"; kind: "color"; label: string; title: string } | { key: "history" | "flow" | "force"; kind: "slider"; label: string; title: string; min: number; max: number; step: number })[] = [
  { key: "tint", kind: "color", label: t("Body"), title: t("The colour of the trail's body and the spirit beast") },
  { key: "edge", kind: "color", label: t("Edge"), title: t("The colour of the trail's edge and the blade") },
  { key: "history", kind: "slider", label: t("Trail length"), title: t("How long the trail stays, in seconds (0.15 to 0.65)"), min: 0.15, max: 0.65, step: 0.01 },
  { key: "flow", kind: "slider", label: t("Flow"), title: t("How far the flow map pulls the trail (0 to 1)"), min: 0, max: 1, step: 0.01 },
  { key: "force", kind: "slider", label: t("Refraction"), title: t("How strongly the ring bends the picture (0 to 0.08)"), min: 0, max: 0.08, step: 0.001 },
];
/** A note's state: the variants as edited and which one is shown. Not the flow map painted. */
export interface KoiState {
  variant: number;
  variants: Variant[];
}

export function koiRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  const look: KoiState = { variant: 0, variants: catalog.map((p) => ({ ...p })) };
  return {
    id: "koi",
    title: "Cẩm Lý", // words: name
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera,
        gl = view.gl;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 80;
      // ---- koi-lab.mjs's lights, then the shared stage where the lab had its fog, stars and set (Studio v3 N2).
      const fx = tide();
      const scene = new T.Scene();
      const sun = new T.DirectionalLight(0xffe5c3, 2.4);
      sun.position.set(3, 7, 4);
      scene.add(fx.root, new T.HemisphereLight(0xffeedf, 0xa4b6ff, 1.55), sun);
      ctx.stage.dress(scene, { lab: "koi" });

      // A note's state, each variant through validate(); anything refused falls back to the library's own.
      const saved = ctx.initial as Partial<KoiState> | undefined;
      look.variants = catalog.map((p, i) => {
        try {
          return validate(saved?.variants?.[i] ?? p);
        } catch {
          return { ...p };
        }
      });
      look.variant = Number.isInteger(saved?.variant) && saved!.variant! >= 0 && saved!.variant! < catalog.length ? saved!.variant! : 0;
      const variant = () => look.variants[look.variant];

      const now = { t: OPENING, mode: "hit" as "hit" | "miss" | "cancel", layers: LAYERS.map((l) => !(l.motion && reduced())) };
      const stats = h("output", { data: { hook: "room-note" }, class: "vx-note" });
      let said = "";
      // After a cancel (0.83 s on) the blade eases back from its arm's angle as last drawn; the mixer writes that angle
      // only when its value changes, so drawing 1.0 s twice eased twice. Drawing the clip's first pose before each
      // moment makes every moment a function of its time alone, as a pure source must be.
      function pose() {
        if (now.mode === "cancel") fx.seek(0, variant(), { mode: "hit", layers: now.layers });
        return fx.seek(now.t, variant(), { camera, aspect: camera.aspect, mode: now.mode, layers: now.layers });
      }
      const redraw = () => {
        const q = pose();
        view.draw();
        const r = gl.info.render,
          line = t("Impacts {active}/3 · {calls} draw calls · {triangles} △", { active: q.active, calls: r.calls, triangles: int(r.triangles) });
        if (line !== said) stats.value = said = line;
      };
      settle(scene, () => fx.seek(OPENING, variant(), { camera, aspect: camera.aspect, mode: "hit", layers: now.layers }));
      view.set({ scene, pass: fx.distort, bloom: { strength: 0.25, radius: 0.25, threshold: 0.67 }, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:koi",
        name: "Cẩm Lý", // words: name
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss", "cancel"],
        cancelAt: CANCEL,
        markers: [{ at: CANCEL, kind: "cancel" }, ...markers.map((m) => ({ at: m.time, kind: m.name === "contact" ? "impact" : m.name }))],
        layers: () => LAYERS.map((l) => ({ id: l.id, name: l.name, hint: l.hint, on: !(l.motion && reduced()) })),
        draw(at, s, off) {
          now.t = Math.min(Math.max(0, at), SECONDS);
          now.mode = s.outcome === "miss" || s.outcome === "cancel" ? s.outcome : "hit";
          now.layers = LAYERS.map((l) => !off(l.id));
          redraw();
        },
        async warm() {
          // The open, the contact with sparks and refraction, the spirit, the cancel: every material.
          const was = { ...now, layers: [...now.layers] };
          for (const [t, mode] of [[0.6, "hit"], [1.1, "hit"], [1.5, "hit"], [1.0, "cancel"]] as const) {
            Object.assign(now, { t, mode, layers: LAYERS.map(() => true) });
            redraw();
          }
          Object.assign(now, was);
          pose();
        },
        dispose() {},
      });

      // ---- The six moments.
      const head = (text: string) => ctx.panel.appendChild(h("strong", { data: { hook: "room-head" }, class: "vx-head" }, text));
      const note = (text: string) => ctx.panel.appendChild(h("em", { data: { hook: "room-note" }, class: "vx-note" }, text));
      for (const [label, ms] of MOMENTS) ctx.command("room.moment", label, () => ctx.seek((ms / 1000) * FPS), t("Go to {ms} ms", { ms: int(ms) }));
      ctx.panel.append(stats);

      // ---- 60: the variants, a search over their names, their five values and files. Every change goes through validate().
      head(t("Move library"));
      ctx.text("room.find", t("Search"), "", (text) => {
        const wanted = finds(text);
        // A style, not `hidden`: the buttons' own display would win over the attribute.
        names.forEach(({ b }, i) => (b.style.display = wanted(written(libName(look.variants[i].name))) ? "" : "none"));
      }, t("Find a move by name"), () => names.map(({ b }) => b));
      const names = look.variants.map((p, i) => {
        const b = ctx.command("room.variant", libName(p.name), () => choose(i), t("{name}: see and edit this move", { name: libName(p.name) }));
        const c = document.createElement("canvas");
        c.width = 156;
        c.height = 68;
        b.classList.add("vx-thumb");
        b.prepend(c);
        return { b, g: c.getContext("2d")! };
      });
      /** The lab's icon: five strokes in the variant's colours, bent by its flow and history. */
      function icon(i: number) {
        const g = names[i].g,
          p = look.variants[i];
        g.clearRect(0, 0, 156, 68);
        for (let j = 0; j < 5; j++) {
          g.strokeStyle = j === 0 ? p.edge : p.tint;
          g.lineWidth = j === 2 ? 10 : 2;
          g.beginPath();
          g.moveTo(3, 50 + j);
          g.quadraticCurveTo(83, 52 + 25 * p.flow + j * 3, 100 + p.history * 90, 6 + j * 5);
          g.stroke();
        }
      }
      const form = {} as Record<(typeof FIELDS)[number]["key"], { set(v: never): void }>;
      for (const f of FIELDS) {
        const set = (v: string | number) => edit({ [f.key]: v });
        form[f.key] =
          f.kind === "color"
            ? ctx.color("room." + f.key, f.label, variant()[f.key], set, f.title)
            : ctx.slider("room." + f.key, f.label, { min: f.min, max: f.max, step: f.step, value: variant()[f.key] }, set, f.title);
      }
      function show() {
        const p = variant();
        for (const f of FIELDS) form[f.key].set(p[f.key] as never);
        names.forEach(({ b }, i) => {
          b.classList.toggle("on", i === look.variant);
          b.setAttribute("aria-pressed", String(i === look.variant));
        });
      }
      /** A variant changed: validate() takes it whole or refuses it. */
      function edit(next: Partial<Variant>, index = look.variant) {
        let p: Variant;
        try {
          p = validate({ ...look.variants[index], ...next });
        } catch {
          ctx.toast(t("It needs a valid preset."));
          show();
          return false;
        }
        look.variants[index] = p;
        look.variant = index;
        icon(index);
        show();
        redraw();
        return true;
      }
      function choose(i: number) {
        look.variant = i;
        show();
        redraw();
      }
      ctx.command("room.variantReset", t("Reset"), () => edit({ ...catalog[look.variant] }), t("Give the move on show the library's own values again"));
      ctx.command(
        "room.variantSave",
        t("Download JSON"),
        () => download(variant().id + ".json", new Blob([JSON.stringify(variant())], { type: "application/json" })),
        t("Save the move on show as a JSON file"),
      );
      ctx.file(
        "room.variantLoad",
        t("Load JSON"),
        ".json,application/json",
        async (file) => {
          let data: Partial<Variant>;
          try {
            data = JSON.parse(await file.text());
          } catch {
            return ctx.toast(t("It needs a valid preset."));
          }
          const index = catalog.findIndex((p) => p.id === data?.id);
          if (index >= 0 && edit(data, index)) ctx.toast(t("Loaded {name}", { name: file.name }));
          else if (index < 0) ctx.toast(t("It needs a valid preset."));
        },
        t("Replace a move with a JSON file; the move is told by the id field"),
      );
      look.variants.forEach((_, i) => icon(i));

      // ---- 51: the flow map on the paint pad: drag in the direction the trail should be pulled.
      ctx.fold("flow", t("Flow map"));
      const board = (pad = paintPad(ctx, {
        changed() {
          fx.map.needsUpdate = true;
          redraw();
        },
        size: 29,
      }));
      board.attach({ canvas: fx.map.image as HTMLCanvasElement, erase: "rgb(128,128,0)", ink: "flow", file: "flow.png", name: t("Flow map") });
      ctx.panel.append(board.root);
      note(t("Drag the brush along the flow: red is across, green is up and down, 128 is still. The eraser makes it still again. One PNG serves all three moves and is saved apart from the JSON."));

      // ---- 52: the blade's sockets at the six moments, recorded from the stage with recordSockets().
      ctx.fold("sockets", t("Blade sockets"));
      const sockets = h("table", { data: { hook: "sockets" }, class: "vx-bench vx-sockets" }, h("thead", null, h("tr", null, ...[t("Mark"), t("Hilt x, y, z"), t("Tip x, y, z")].map((c) => h("th", null, c)))));
      const rows = h("tbody");
      sockets.append(rows);
      function record() {
        const arm = fx.root.getObjectByName("arm")!,
          base = arm.children.at(-2)!,
          tip = arm.children.at(-1)!;
        // The stage's own clock as a mixer: setting its time poses the blade (a hit, so nothing is cancelled).
        const clock = {
          time: now.t,
          setTime(t: number) {
            fx.seek(t, variant(), { mode: "hit", layers: now.layers });
          },
        };
        // 200 a second, as the stage records its own: the contact, 1.06 s, is then a sample, not a blend of two.
        const sample = recordSockets(clock, fx.root, base, tip, SECONDS, 200);
        const a = new T.Vector3(),
          b = new T.Vector3(),
          f = (v: T.Vector3) => v.toArray().map((n) => n.toFixed(3)).join(", ");
        rows.replaceChildren(
          ...MOMENTS.map(([label, ms]) => {
            sample(ms / 1000, a, b);
            return h("tr", { data: { ms: String(ms), tip: b.toArray().join(",") } }, h("td", null, label), h("td", null, f(a)), h("td", null, f(b)));
          }),
        );
        if (!sockets.isConnected) recorder.after(sockets);
        redraw();
      }
      const recorder = ctx.command("room.sockets", t("Record sockets"), record, t("Record the hilt and tip of the sword 200 times a second over the whole 2.4 seconds, shown at six marks"));
      show();

      unmount = () => {
        board.dispose();
        fx.dispose();
        sun.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): KoiState => ({ variant: look.variant, variants: look.variants.map((p) => ({ ...p })) }),
    pad: () => pad?.info() ?? null,
  };
}
