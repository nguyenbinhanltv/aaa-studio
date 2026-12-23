// The library's Long Ấn room (docs/roadmap.md loop V8): the skill's wyrm-lab.mjs rebuilt as a room description.
// One source, lib:wyrm, 4 s at 60 frames a second: the world turns, the dragon is called, the cut from 1.76 s, contact at
// 2.25 s, the fade from 2.9 s. The eight studies 31-38 are its layers (36, the impact rays, starts off as in the lab),
// "Trúng đòn" is the outcome (hit or miss); "Khóa máy" and the quality tier (40) are the room's own controls.
// 32, the six hand-drawn impact frames, are painted on the paint pad (paintpad.ts) one 128 x 128 frame at a time, with
// the frame before shown faintly behind it; each stroke is copied into the 768 x 128 sheet the flipbook reads.
// 39, the core's node graph (graphDefault, compileGraph), is a form: two sources, a blend, a curve, a colour and a
// strength, written out and read back as JSON; compileGraph() refuses a graph it does not know.
// The stage is wyrm-lab.mjs's own, drawn without a composer as in the lab; shrine() and its parts are wyrm-stage.mjs
// and wyrm-art.mjs, moved byte for byte into packages/vfx/library/. The quality tier sets the core's sphere and the flecks; the
// pixel ratio is the room's (the screen's, at most 1.5), where the lab's tier set it too.
// The library's pages: .agents/skills/aaa-combat-vfx/references/wyrm.md.
import { num, t } from "../../lang";
import * as T from "three";
import { shrine } from "../../../../packages/vfx/library/wyrm-stage.mjs";
import { graphDefault, type Graph, type Quality } from "../../../../packages/vfx/library/wyrm-art.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { h } from "../../ui/dom";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import type { EffectSource } from "../source";

const FPS = 60,
  SECONDS = 4,
  CUT = 1.76,
  CONTACT = 2.25,
  FADE = 2.9,
  // The moment the lab opened on, in seconds.
  OPENING = 2.32,
  TILE = 128;
// The lab's eight buttons with their hints, in the order of shrine()'s `layers`.
const LAYERS = [
  { id: "slash", name: t("31 Slash trail"), hint: t("Scrub from 1,760 to 2,910 ms to compare the body of the stroke, its bright edge and the gold threads.") },
  { id: "frames", name: t("32 Drawn frame by frame"), hint: t("Each cell stays for 1/12 of a second. Turn Hit on to see it.") },
  { id: "core", name: t("33 Energy core"), hint: t("Try other pattern sources and curves in part 39.") },
  { id: "dragon", name: "34 Linh long", hint: t("Watch the curves of the body, horns and whiskers at 1,900 ms.") },
  { id: "world", name: t("35 Scene change"), hint: t("Compare the mountains behind at 900 and 1,600 ms.") },
  { id: "rays", name: t("36 Impact rays"), hint: t("The rays at the edge of the screen show only on a hit, in the first 140 ms."), on: false },
  { id: "glow", name: t("37 Light on the robe"), hint: t("Change the core's colour in part 39, then look at the robe at 1,700 ms. Needs layer 33 on.") },
  { id: "choreo", name: t("38 Choreography"), hint: t("Turn it off to keep the main layers in their open pose and lock the camera.") },
];
const QUALITY: { value: Quality; label: string }[] = [
  { value: "low", label: t("Low") },
  { value: "medium", label: t("Medium") },
  { value: "high", label: t("High") },
];
const SOURCES = [
  { value: "veins", label: t("Fire pattern") },
  { value: "rings", label: t("Waves") },
  { value: "storm", label: t("Vortex") },
];
const BLENDS = [
  { value: "solo", label: t("A only") },
  { value: "product", label: "A × B" },
  { value: "add", label: "A + B" },
  { value: "difference", label: "|A − B|" },
];
const CURVES = [
  { value: "smooth", label: t("Smooth") },
  { value: "steps", label: t("Steps", "curve") },
  { value: "inverse", label: t("Inverted") },
];
/** A note's state: the fixed camera, the quality tier, the core's graph and the onion skin. Not what was painted. */
export interface WyrmState {
  fixed: boolean;
  quality: Quality;
  graph: Graph;
  onion: boolean;
}

export function wyrmRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  const look: WyrmState = { fixed: false, quality: "medium", graph: { ...graphDefault }, onion: true };
  return {
    id: "wyrm",
    title: "Long Ấn", // words: name
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera,
        gl = view.gl;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 80;
      const fx = shrine();
      const scene = new T.Scene();
      // The shared stage (Studio v3 N2). The shrine's landscape is the lab's sky that the "world" layer turns: on the
      // stage it shows only while that layer acts, and always in the comparison with the sealed lab.
      ctx.stage.dress(scene);
      const sky = fx.root.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
      const light = new T.DirectionalLight(0xffdfad, 2.4);
      light.position.set(3, 6, 4);
      scene.add(fx.root, light, new T.HemisphereLight(0xe3ffff, 0x7393cf, 1.6));

      const saved = ctx.initial as Partial<WyrmState> | undefined;
      look.fixed = typeof saved?.fixed === "boolean" ? saved.fixed : matchMedia("(prefers-reduced-motion: reduce)").matches;
      look.quality = QUALITY.some((q) => q.value === saved?.quality) ? saved!.quality! : "medium";
      look.onion = typeof saved?.onion === "boolean" ? saved.onion : true;
      try {
        if (saved?.graph) fx.change(saved.graph);
        look.graph = saved?.graph ? { ...saved.graph } : { ...graphDefault };
      } catch {
        look.graph = { ...graphDefault };
      }
      const now = { t: OPENING, hit: true, layers: LAYERS.map((l) => l.on !== false) };
      const stats = document.createElement("output");
      stats.className = "vx-note";
      stats.dataset.hook = "room-note";
      let said = "";
      // wyrm-lab.mjs draw(), with the page's controls as plain values; the pad follows the flipbook frame shown, once
      // it is there.
      let frame = -1,
        follow = (_i: number) => {};
      function pose() {
        const q = fx.seek(now.t, { camera, aspect: camera.aspect, layers: now.layers, hit: now.hit, motion: !look.fixed, quality: look.quality });
        sky.visible = ctx.stage.frozen || sky.material.uniforms.world.value > 0;
        if (q.frame >= 0) follow(q.frame);
      }
      const redraw = () => {
        pose();
        view.draw();
        const r = gl.info.render,
          line = t("{width} × {height} · {calls} draw calls · {triangles} △", { width: view.canvas.width, height: view.canvas.height, calls: r.calls, triangles: num(r.triangles) });
        if (line !== said) stats.value = said = line;
      };
      settle(scene, () => fx.seek(OPENING, { camera, aspect: camera.aspect, hit: true, layers: now.layers, motion: !look.fixed, quality: look.quality }));
      view.set({ draw: (r, c) => r.render(scene, c), resize: pose });
      source = stageSource({
        id: "lib:wyrm",
        name: "Long Ấn", // words: name
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss"],
        markers: [
          { at: CUT, kind: "strike" },
          { at: CONTACT, kind: "impact" },
          { at: FADE, kind: "fade" },
        ],
        layers: () => LAYERS,
        draw(at, s, off) {
          now.t = Math.min(Math.max(0, at), SECONDS);
          now.hit = s.outcome !== "miss";
          now.layers = LAYERS.map((l) => !off(l.id));
          redraw();
        },
        async warm() {
          // The world turning, the call, the cut, the six frames with the rays, the fade: every material.
          const keep = { ...now };
          for (const t of [0.8, 1.7, 1.9, 2.3, 2.6]) {
            Object.assign(now, { t, hit: true, layers: LAYERS.map(() => true) });
            redraw();
          }
          Object.assign(now, keep);
          pose();
        },
        dispose() {},
      });

      // ---- The room's own controls: the fixed camera, the quality tier, the six frames, the core's graph.
      const head = (text: string) => ctx.panel.appendChild(h("strong", { class: "vx-head", data: { hook: "room-head" } }, text));
      const note = (text: string) => ctx.panel.appendChild(h("em", { class: "vx-note", data: { hook: "room-note" } }, text));
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      ctx.toggle(
        "room.motion",
        t("Lock the camera"),
        look.fixed,
        (on) => {
          look.fixed = on;
          redraw();
        },
        t("The camera does not push in with the energy of the strike"),
      );
      ctx.choice(
        "room.quality",
        t("40 Quality"),
        QUALITY,
        look.quality,
        (v) => {
          look.quality = v as Quality;
          redraw();
        },
        t("The detail of the core's sphere and the number of embers"),
      );
      ctx.panel.append(stats);

      // 32: the sheet the flipbook reads, and one canvas per frame for the pad (its own undo steps and original).
      head(t("32 Drawn frame by frame"));
      const sheet = fx.map.image as HTMLCanvasElement,
        paper = sheet.getContext("2d")!;
      const tiles = Array.from({ length: 6 }, (_, i) => {
        const c = document.createElement("canvas");
        c.width = c.height = TILE;
        c.getContext("2d", { willReadFrequently: true })!.drawImage(sheet, i * TILE, 0, TILE, TILE, 0, 0, TILE, TILE);
        return c;
      });
      const thumbs = tiles.map((_, i) => {
        const b = ctx.command(
          "room.tile",
          String(i + 1),
          () => {
            ctx.outcome("hit");
            ctx.layer("frames", true);
            ctx.seek((CONTACT + 0.001 + i / 12) * FPS);
            show(i);
          },
          t("Frame {i}: go to the moment it shows (on a hit) and put it on the drawing pad", { i: i + 1 }),
        );
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        b.classList.add("vx-thumb");
        b.prepend(c);
        return { b, g: c.getContext("2d")! };
      });
      const sketch = (i: number) => {
        const g = thumbs[i].g;
        g.clearRect(0, 0, 64, 64);
        g.drawImage(tiles[i], 0, 0, 64, 64);
      };
      tiles.forEach((_, i) => sketch(i));
      /** The frame before, faint, behind the pad: the onion skin. */
      function onion() {
        const c = tiles[frame];
        if (!look.onion || frame < 1) return void (c.style.backgroundImage = "");
        const faint = document.createElement("canvas");
        faint.width = faint.height = TILE;
        const g = faint.getContext("2d")!;
        g.globalAlpha = 0.21;
        g.drawImage(tiles[frame - 1], 0, 0);
        c.style.backgroundImage = `url(${faint.toDataURL()})`;
        c.style.backgroundSize = "100% 100%";
      }
      function show(i: number) {
        if (i === frame) return;
        if (frame >= 0) tiles[frame].style.backgroundImage = "";
        frame = i;
        thumbs.forEach((t, j) => mark(t.b, j === i));
        board.attach({ canvas: tiles[i], erase: "clear", file: `strike-${i + 1}.png`, name: t("Frame {n} / 6", { n: i + 1 }) });
        onion();
      }
      const board = (pad = paintPad(ctx, {
        changed() {
          paper.clearRect(frame * TILE, 0, TILE, TILE);
          paper.drawImage(tiles[frame], frame * TILE, 0);
          fx.map.needsUpdate = true;
          sketch(frame);
          redraw();
        },
        size: 4,
      }));
      ctx.panel.append(board.root);
      // The other frames drawn on when the room was left show in the effect too.
      tiles.forEach((_, i) => ctx.drawn.has(`strike-${i + 1}.png`) && show(i));
      show(0);
      follow = show;
      ctx.toggle(
        "room.onion",
        t("Onion skin"),
        look.onion,
        (on) => {
          look.onion = on;
          onion();
        },
        t("Show the frame before faintly behind the drawing pad"),
      );
      ctx.command(
        "room.sheet",
        t("Download the 6 frames as PNG"),
        () => sheet.toBlob((blob) => blob && download("strike.png", blob), "image/png"),
        t("Save the whole sheet of 6 frames (768 × 128) as a PNG file"),
      );
      note(t("Each frame stays for 1/12 of a second from the hit (2,250 ms). Choose a frame to go to the moment it shows and draw on it."));

      // 39: the core's node graph as a form.
      head(t("39 Core material"));
      const form = {
        source: ctx.choice("room.source", t("Source A"), SOURCES, look.graph.source, (v) => edit({ source: v as Graph["source"] }), t("The pattern of source A")),
        blend: ctx.choice("room.blend", t("Blend"), BLENDS, look.graph.blend, (v) => edit({ blend: v as Graph["blend"] }), t("How source A is mixed with source B")),
        second: ctx.choice("room.second", t("Source B"), SOURCES, look.graph.second, (v) => edit({ second: v as Graph["second"] }), t("The pattern of source B")),
        curve: ctx.choice("room.curve", t("Curve"), CURVES, look.graph.curve, (v) => edit({ curve: v as Graph["curve"] }), t("The curve put on the result of the mix")),
        color: ctx.color("room.hue", t("Colour"), look.graph.color, (v) => edit({ color: v }), t("The colour of the core; the robe (37) catches this light")),
        power: ctx.slider("room.power", t("Strength"), { min: 0, max: 4, step: 0.1, value: look.graph.power }, (v) => edit({ power: v }), t("The brightness of the core")),
      };
      /** A new graph: compileGraph() checks it; a new source, blend or curve links a new program, as in the lab. */
      function edit(next: Partial<Graph>) {
        const graph = { ...look.graph, ...next };
        try {
          fx.change(graph);
        } catch {
          ctx.toast(t("The material file is not valid."));
          return false;
        }
        look.graph = graph;
        for (const k of ["source", "blend", "second", "curve", "color", "power"] as const) form[k].set(graph[k] as never);
        redraw();
        return true;
      }
      ctx.command(
        "room.graphSave",
        t("Download JSON"),
        () => download("core.json", new Blob([JSON.stringify(look.graph)], { type: "application/json" })),
        t("Save the graph of the core material as a JSON file"),
      );
      ctx.file(
        "room.graphLoad",
        t("Load JSON"),
        ".json,application/json",
        async (file) => {
          let graph: Graph;
          try {
            graph = JSON.parse(await file.text());
          } catch {
            return ctx.toast(t("The material file is not valid."));
          }
          if (edit(graph)) ctx.toast(t("Loaded {name}", { name: file.name }));
        },
        t("Replace the graph of the core material with a JSON file"),
      );

      unmount = () => {
        board.dispose();
        fx.dispose();
        light.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): WyrmState => ({ ...look, graph: { ...look.graph } }),
    pad: () => pad?.info() ?? null,
  };
}
