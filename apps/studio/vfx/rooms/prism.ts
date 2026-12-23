// The library's Bàn phối room (docs/roadmap.md loop V9): the skill's composition editor prism-lab.mjs rebuilt from
// descriptions. One source, lib:prism, 3 s of the cast's own time at 60 frames a second: at the recipe's speed the
// source is 3000 / speed ms long, as the lab's scrub bar was. The six studies 61, 64-68 are the source's layers (64 is
// the room's bloom, 68 the environment); there is no hit or miss. Recipes are changed only through validate()
// (prism.mjs): the three buttons, a preset file and a saved snapshot all end there. The slash mask (62) is painted on
// the paint pad, one 1024 x 256 canvas per brush shape, white ink in alpha, the shape's own drawing as the original.
// 63: the elemental field from the recipe's seed, shown in the panel, rolled and saved as PNG. 69: one, three or seven
// casters share the particle budget through budget(count, limit). 70: snapshots (recipe, layers, painted mask) are kept
// in this browser like apps/studio/shaderlab.ts's presets (localStorage, at most 24) and go out and in as the lab's JSON;
// the JSON of Cẩm Lý, Tam Ấn or Long Ấn gives its colours through adaptPalette(). The library's pages:
// .agents/skills/aaa-combat-vfx/references/studio.md.
import { int, t, tn } from "../../lang";
import * as T from "three";
import { recipes, validate, adaptPalette, budget, caster, horizon, element, type Recipe } from "../../../../packages/vfx/library/prism.mjs";
import { paintBrush } from "../../../../packages/vfx/library/brushes.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import { offWhy } from "../../ui/button";
import { h } from "../../ui/dom";
import type { EffectSource } from "../source";
import { projectKey } from "../../project/storage";
import { history } from "../../ui/history";
import { libName } from "./names";

const FPS = 60,
  /** The lab opened 1340 ms in at speed 1 (normalized time 1.34), with one caster and 1,000 particles. */
  OPEN = 1.34,
  CASTERS = 7,
  /** Snapshots kept in this browser, the lab's own ceiling. */
  KEEP = 24,
  STORE = projectKey("prismPresets");
// The lab's six layer buttons, in the order caster.seek() reads them.
const LAYERS = [
  { id: "slash", name: t("Slash trail"), hint: t("Two slash trails drawn from the mask.") },
  { id: "bloom", name: "Bloom HDR", hint: t("The glow is chosen by brightness, threshold 1.01. Compare on and off at the same moment.") },
  { id: "dissolve", name: t("Dissolve"), hint: t("One GLSL gate for the surface and the shards: off turns both off.") },
  { id: "shards", name: t("GPU shards"), hint: t("Instanced shards, their age counted from absolute time. Try 1,650 ms.") },
  { id: "network", name: t("Light veins"), hint: t("Two lines of energy on the main figure.") },
  { id: "world", name: t("Scene change"), hint: t("The world of the ultimate: mountains, light rays, an eclipse.") },
];
/** The rooms whose JSON has colours a recipe can take. */
const COLOUR_ROOMS = "Cẩm Lý, Tam Ấn, Long Ấn"; // words: name
const SHAPES = [
  { value: "silk", label: t("Silk") },
  { value: "flame", label: t("Fire") },
  { value: "quill", label: t("Brush") },
  { value: "shard", label: t("Shards") },
];
const COUNTS = [
  { value: "1", label: t("1 figure") },
  { value: "3", label: t("3 figures") },
  { value: "7", label: t("7 figures") },
];
/** A snapshot, as the lab saved and exported it: the recipe, the six layers, the painted mask as a PNG data URL. */
export interface PrismItem {
  p: Recipe;
  mask: string;
  layers: boolean[];
}
/** A note's state: the recipe on show and the preview's own settings (the lab kept these out of its presets). */
export interface PrismState {
  recipe: Recipe;
  count: number;
  limit: number;
  gray: boolean;
}

const store = (): PrismItem[] => {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(all) ? all : [];
  } catch {
    return [];
  }
};
/** The open room shows the snapshots kept now, `at` chosen: one deleted can come back after the room was left. */
let relist = (_at: number) => {};

/** The checks the lab made on a snapshot before it took it; the mask decoded, 1024 x 256. */
async function decode(v: Partial<PrismItem> | null) {
  const cfg = validate(v?.p);
  if (
    !v ||
    !Array.isArray(v.layers) ||
    v.layers.length !== 6 ||
    v.layers.some((x) => typeof x !== "boolean") ||
    typeof v.mask !== "string" ||
    !v.mask.startsWith("data:image/png;base64,") ||
    v.mask.length > 1600000
  )
    throw Error("Snapshot");
  const img = new Image();
  img.src = v.mask;
  await img.decode();
  if (img.width !== 1024 || img.height !== 256) throw Error("Snapshot");
  return { cfg, img, item: { p: cfg, mask: v.mask, layers: [...v.layers] } as PrismItem };
}

export function prismRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  let look: PrismState = { recipe: { ...recipes[0] }, count: 1, limit: 1000, gray: false };
  return {
    id: "prism",
    title: t("Mixing Desk"),
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera,
        gl = view.gl;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 80;
      camera.updateProjectionMatrix();

      // ---- A note's state, the recipe through validate(); anything refused falls back to the first recipe.
      const saved0 = ctx.initial as Partial<PrismState> | undefined;
      let p: Recipe;
      try {
        p = validate(saved0?.recipe);
      } catch {
        p = { ...recipes[0] };
      }
      look = {
        recipe: p,
        count: [1, 3, 7].includes(saved0?.count as number) ? saved0!.count! : 1,
        limit: Number.isInteger(saved0?.limit) && saved0!.limit! >= 0 && saved0!.limit! <= 1400 ? saved0!.limit! : 1000,
        gray: saved0?.gray === true,
      };

      // ---- prism-lab.mjs's stage: the horizon and seven casters on one mask texture, on the shared stage (Studio v3
      // N2). The horizon is the lab's sky that the effect's "world" layer turns: on the stage it shows only while that
      // layer acts, and always in the comparison with the sealed lab.
      const scene = new T.Scene();
      ctx.stage.dress(scene);
      // One canvas per shape: the mask texture reads the one of the recipe's shape. The pad keeps each one's original, which
      // a theme goes back to: a GPU's canvas 2D does not rasterize the same paths to the same pixels twice.
      const masks = new Map(
        SHAPES.map((s) => {
          const c = h("canvas", { width: 1024, height: 256 });
          c.getContext("2d")!.drawImage(paintBrush(s.value), 0, 0);
          return [s.value, c];
        }),
      );
      const mask = new T.CanvasTexture(masks.get(p.shape)!);
      mask.flipY = false;
      const sky = horizon(),
        units = Array.from({ length: CASTERS }, (_, i) => caster(mask, i));
      scene.add(sky, ...units.map((o) => o.group));
      let field = element(p.seed);
      const now = { t: OPEN / p.speed, layers: LAYERS.map(() => true) };
      const bloom = { strength: 0.47, radius: 0.22, threshold: 1.01, on: true };
      view.canvas.style.filter = look.gray ? "grayscale(1)" : "";
      let active = 0,
        /** The name typed for the next snapshot. */
        draft = p.name;
      /** prism-lab.mjs draw(), with the page's controls as plain values. */
      function pose() {
        const count = look.count,
          q = budget(count, look.limit),
          aspect = camera.aspect,
          t = now.t;
        camera.position.set(0, 2.15, Math.max(count > 1 ? 10 : 8.05, (count > 1 ? 18.4 : 13.3) / aspect));
        camera.lookAt(0, 1.68, 0);
        camera.updateProjectionMatrix();
        sky.seek(t, p, aspect, now.layers[5]);
        sky.visible = ctx.stage.frozen || (sky.material as T.ShaderMaterial).uniforms.world.value > 0;
        active = 0;
        units.forEach((o, i) => {
          o.group.visible = i < count;
          if (!o.group.visible) return;
          const j = Math.ceil(i / 2),
            s = i % 2 ? 1 : -1;
          o.group.position.set(j * 1.61 * s, 0, -j * 0.79);
          o.group.scale.setScalar(i ? 0.54 : 1);
          o.seek(t - i * 0.035, p, field, q[i], now.layers, !i);
          const bits = o.group.children[1] as T.Mesh<T.InstancedBufferGeometry>;
          if (bits.visible) active += bits.geometry.instanceCount;
        });
        bloom.on = now.layers[1];
      }
      const stats = h("output", { data: { hook: "room-stats" }, class: "vx-note vx-stats" });
      const redraw = () => {
        pose();
        view.draw();
        const r = gl.info.render;
        stats.value = t("{active} / {limit} particles · {calls} draw calls · {triangles} △", { active, limit: look.limit, calls: r.calls, triangles: int(r.triangles) });
      };
      settle(scene, pose);
      view.set({ scene, bloom, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:prism",
        name: t("Mixing Desk"),
        fps: FPS,
        // The lab's scrub bar ran to 3000 / speed ms.
        get seconds() {
          return Math.round(3000 / p.speed) / 1000;
        },
        loop: true,
        outcomes: [],
        get markers() {
          return [
            { at: 0.98 / p.speed, kind: "dissolve" },
            { at: OPEN / p.speed, kind: "compare" },
            { at: 1.64 / p.speed, kind: "shards" },
          ];
        },
        layers: () => LAYERS,
        draw(at, _s, off) {
          now.t = Math.max(0, at);
          now.layers = LAYERS.map((l) => !off(l.id));
          redraw();
        },
        async warm() {
          // The sweep, the dissolve with its fragments, the environment, with every layer and every caster.
          const was = { t: now.t, layers: now.layers, count: look.count };
          look.count = CASTERS;
          for (const f of [0.6, OPEN, 1.7, 2.3]) {
            now.t = f / p.speed;
            now.layers = LAYERS.map(() => true);
            redraw();
          }
          Object.assign(now, { t: was.t, layers: was.layers });
          look.count = was.count;
          pose();
        },
        dispose() {},
      });

      // ---- The panel. Every control is a command (labhost.ts).
      const note = (text: string) => ctx.panel.appendChild(h("em", { data: { hook: "room-note" }, class: "vx-note" }, text));
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      const frame = () => ctx.clock.frame();
      /** The fields and buttons show the recipe now on. */
      function show() {
        form.tone.set(p.tone);
        form.edge.set(p.edge);
        form.emission.set(p.emission);
        form.speed.set(p.speed);
        title.set(p.name);
        draft = p.name;
        shape.set(p.shape);
        themes.forEach((b, i) => mark(b, recipes[i].name === p.name));
        look.recipe = { ...p };
      }
      function noise() {
        field.dispose();
        field = element(p.seed);
        seedView.getContext("2d")!.drawImage(field.image as HTMLCanvasElement, 0, 0);
      }
      /** The shape's canvas is the mask: show it on the pad and in the texture. */
      function attach() {
        const canvas = masks.get(p.shape)!;
        mask.image = canvas;
        mask.needsUpdate = true;
        board.attach({ canvas, erase: "clear", file: "slash.png", id: p.shape, name: t("Slash trail · {label}", { label: SHAPES.find((s) => s.value === p.shape)!.label }) });
      }
      /** The lab's choose(): a recipe and its opening moment; the mask is the shape's drawing, or a snapshot's. */
      function choose(v: Recipe, img?: CanvasImageSource) {
        p = validate(v);
        attach();
        board.show(img);
        noise();
        show();
        ctx.refresh();
        ctx.seek(Math.round(1340 / p.speed) * (FPS / 1000));
      }

      ctx.panel.append(h("strong", { data: { hook: "room-head" }, class: "vx-head" }, t("Recipes")));
      const themes = recipes.map((v) => ctx.command("room.theme", libName(v.name), () => choose(v), t("{name}: {label}, pace {speed}×", { name: libName(v.name), label: SHAPES.find((s) => s.value === v.shape)!.label, speed: v.speed })));
      /** One of the recipe's fields changed: validate() takes the whole recipe or refuses it. */
      function edit(next: Partial<Recipe>) {
        try {
          p = validate({ ...p, ...next });
        } catch {
          ctx.toast(t("The settings are not valid."));
          show();
          return;
        }
        look.recipe = { ...p };
        redraw();
      }
      const form = {
        tone: ctx.color("room.tone", t("Body"), p.tone, (v) => edit({ tone: v }), t("The colour of the trail's body and the dissolving edge")),
        edge: ctx.color("room.edge", t("Edge"), p.edge, (v) => edit({ edge: v }), t("The colour of the trail's edge, the shards and the world")),
        emission: ctx.slider("room.emission", t("Brightness"), { min: 0.5, max: 4, step: 0.05, value: p.emission }, (v) => edit({ emission: v }), t("The move's HDR brightness (0.5 to 4)")),
        speed: ctx.slider(
          "room.speed",
          t("Pace"),
          { min: 0.25, max: 2, step: 0.01, value: p.speed },
          (v) => {
            // The same moment of the cast at the new speed, as the lab kept it.
            const at = frame() * p.speed;
            edit({ speed: v });
            ctx.refresh();
            ctx.seek(at / p.speed);
          },
          t("The move's pace (0.25 to 2): it changes the length of the source"),
        ),
      };
      ctx.toggle(
        "room.gray",
        t("Greyscale"),
        look.gray,
        (on) => {
          look.gray = on;
          view.canvas.style.filter = on ? "grayscale(1)" : "";
        },
        t("See the picture in greyscale to compare the shapes (a downloaded picture keeps its colours)"),
      );
      ctx.command(
        "room.capture",
        t("Download the picture"),
        () => {
          redraw();
          view.canvas.toBlob((b) => b && download("scene.png", b), "image/png");
        },
        t("Save the picture on show as a PNG file (in colour, even while you see it in greyscale)"),
      );

      // ---- 69: the casters and the particles they share.
      ctx.fold("figures", t("Figures and particles"));
      ctx.choice(
        "room.count",
        t("Character"),
        COUNTS,
        String(look.count),
        (v) => {
          look.count = +v;
          redraw();
        },
        t("One, three or seven figures share the particle budget"),
      );
      note(t("Try 1,650 ms to see the shards leave the figure. Change to 7 figures to check the particle limit."));
      ctx.panel.append(stats);
      ctx.slider(
        "room.limit",
        t("Particle budget"),
        { min: 0, max: 1400, step: 100, value: look.limit },
        (v) => {
          look.limit = v;
          redraw();
        },
        t("The most GPU shards for the whole group: the main figure takes 55%"),
      );

      // ---- 62: the slash mask on the paint pad.
      ctx.fold("mask", t("Slash mask"));
      const shape = ctx.choice(
        "room.shape",
        t("Lines"),
        SHAPES,
        p.shape,
        (v) => {
          const next = { ...p, shape: v };
          try {
            p = validate(next);
          } catch {
            return;
          }
          look.recipe = { ...p };
          attach();
          redraw();
        },
        t("The shape of the mask's brush stroke; each stroke keeps what you drew on it"),
      );
      const board = (pad = paintPad(ctx, {
        changed() {
          mask.needsUpdate = true;
          redraw();
        },
        size: 31,
      }));
      ctx.panel.append(board.root);
      note(t("Ink and eraser change the alpha channel. The horizontal axis goes from the tail to the tip. Use a 1024 × 256 PNG with a transparent background."));

      // ---- 63: the elemental field.
      ctx.fold("pattern", t("Element pattern"));
      const seedView = h("canvas", { width: 256, height: 256, class: "vx-field" });
      ctx.panel.append(seedView);
      ctx.command(
        "room.roll",
        t("New pattern"),
        () => {
          p = validate({ ...p, seed: (p.seed % 255) + 1 });
          look.recipe = { ...p };
          noise();
          redraw();
        },
        t("Change the pattern's seed (1 to 255)"),
      );
      ctx.command("room.field", t("Download the pattern"), () => (field.image as HTMLCanvasElement).toBlob((b) => b && download("element.png", b), "image/png"), t("Save the element pattern as a PNG file"));

      // ---- 70: snapshots in this browser, out and in as JSON.
      ctx.fold("copies", t("Collection"));
      const title = ctx.text("room.name", t("Name"), p.name, (v) => (draft = v), t("The name of the saved copy (42 characters)"));
      title.root.querySelector("input")!.maxLength = 42;
      const shelf = h("div", { class: "chips vx-shelf" });
      ctx.panel.append(shelf);
      let items: PrismItem[] = [],
        chosen = -1;
      const label = (i: number) => `${i + 1} · ${libName(items[i].p.name)}`;
      relist = (at) => {
        items = store();
        chosen = at;
        list();
      };
      function keep(next: PrismItem[], at = chosen) {
        try {
          localStorage.setItem(STORE, JSON.stringify(next));
        } catch {
          ctx.toast(t("It could not be saved in the browser (no room left). Export the set to keep it."));
          return false;
        }
        relist(at);
        return true;
      }
      function list() {
        const focused = [...shelf.children].indexOf(document.activeElement!);
        shelf.replaceChildren(
          ...items.map((_, i) => {
            const name = label(i);
            const b = ctx.command("room.snapshot", name, () => void load(items.findIndex((_, j) => label(j) === name)), t("Open a saved copy: recipe, layers and mask"));
            mark(b, i === chosen);
            return b;
          }),
        );
        offWhy(drop, chosen < 0 && t("Choose a saved copy to delete."));
        if (!items.length) shelf.append(h("em", { data: { hook: "room-note" }, class: "vx-note" }, t("No saved copies yet.")));
        // Opening one by keyboard keeps the keyboard on it.
        (shelf.children[focused] as HTMLElement | undefined)?.focus();
      }
      /** Open snapshot `i`: its recipe, mask and layers, at the recipe's opening moment. */
      async function load(i: number) {
        if (i < 0 || !items[i]) return;
        let got: Awaited<ReturnType<typeof decode>>;
        try {
          got = await decode(items[i]);
        } catch {
          return ctx.toast(t("The saved copy is not valid."));
        }
        chosen = i;
        got.item.layers.forEach((on, k) => ctx.layer(LAYERS[k].id, on));
        choose(got.cfg, got.img);
        list();
      }
      function snapshot(): PrismItem {
        const name = draft.trim() || p.name;
        const layers = new Map((source?.layers() ?? []).map((l) => [l.id, l.on]));
        return { p: validate({ ...p, name }), mask: masks.get(p.shape)!.toDataURL("image/png"), layers: LAYERS.map((l) => layers.get(l.id) ?? true) };
      }
      ctx.command(
        "room.save",
        t("Save a copy"),
        () => {
          if (items.length >= KEEP) return ctx.toast(t("24 copies at most."));
          if (!keep([...items, snapshot()], items.length)) return;
          board.saved();
          ctx.toast(tn("{n} copy is kept in the browser.", "{n} copies are kept in the browser.", items.length));
        },
        t("Keep the recipe, the six layers and the mask being drawn in this browser (24 at most)"),
      );
      const drop = ctx.command(
        "room.drop",
        t("Delete the copy"),
        () => {
          if (chosen < 0 || !items[chosen]) return ctx.toast(t("Choose a saved copy to delete."));
          const at = chosen,
            gone = items[at],
            { name } = gone.p;
          /** Out of its place, or back in it, in the set as it is then: copies may have been saved since, and the room left. */
          const put = (back: PrismItem[]) => {
            const all = store();
            all.splice(at, 1 - back.length, ...back);
            return keep(all, back.length ? at : -1);
          };
          if (!put([])) return;
          const e = history.push({ label: t("Delete the copy {name}", { name }), by: "workspace", undo: () => void put([gone]), redo: () => void put([]) });
          ctx.toast(t("Deleted the copy \"{gone}\".", { gone: name }), { action: { label: t("Undo"), run: () => history.take(e) } });
        },
        t("Delete the chosen copy from the browser"),
      );
      ctx.command(
        "room.export",
        t("Export the set"),
        () => download("vesper-presets.json", new Blob([JSON.stringify({ version: 1, items: items.length ? items : [snapshot()] })], { type: "application/json" })),
        t("Save every kept copy as JSON, or the one on show when none is kept"),
      );
      ctx.file(
        "room.import",
        t("Load JSON"),
        ".json,application/json",
        async (file) => {
          try {
            if (file.size > 40000000) throw Error();
            const doc = JSON.parse(await file.text());
            if (doc?.version === undefined) {
              const colors = adaptPalette(doc);
              edit({ name: colors.name, tone: colors.tone, edge: colors.edge });
              show();
              ctx.toast(t("The colours are taken over. Save a copy to keep the change."));
              return;
            }
            if (doc.version !== 1 || !Array.isArray(doc.items) || !doc.items.length || doc.items.length + items.length > KEEP) throw Error();
            const incoming: PrismItem[] = [];
            for (const v of doc.items) incoming.push((await decode(v)).item);
            const start = items.length;
            if (!keep([...items, ...incoming])) return;
            await load(start);
            ctx.toast(tn("Loaded {n} copy.", "Loaded {n} copies.", incoming.length));
          } catch {
            ctx.toast(t("Check the JSON and the limit of 24 copies."));
          }
        },
        t("Load a JSON set of the Mixing Desk, or take the colours from the JSON of another room ({rooms})", { rooms: COLOUR_ROOMS }),
      );
      note(t("Load a set, or take the colours from the JSON of another room ({rooms}). Saved copies stay in this browser; export the set to take them with you.", { rooms: COLOUR_ROOMS }));

      relist(-1);
      // The other shapes drawn on when the room was left are put back at once: a recipe or a copy loaded later replaces them.
      const opens = p;
      for (const { value } of SHAPES) if (ctx.drawn.has(value)) (p = { ...opens, shape: value as Recipe["shape"] }), attach();
      p = opens;
      attach();
      noise();
      show();
      redraw();

      unmount = () => {
        relist = () => {};
        board.dispose();
        for (const u of units) u.dispose();
        sky.geometry.dispose();
        (sky.material as T.Material).dispose();
        field.dispose();
        mask.dispose();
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
    state: (): PrismState => ({ ...look, recipe: { ...look.recipe } }),
    pad: () => pad?.info() ?? null,
  };
}
