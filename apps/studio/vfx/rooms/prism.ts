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
import { num } from "../../lang";
import * as T from "three";
import { recipes, validate, adaptPalette, budget, caster, horizon, element, type Recipe } from "../../../../packages/vfx/library/prism.mjs";
import { paintBrush } from "../../../../packages/vfx/library/brushes.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import { h } from "../../ui/dom";
import type { EffectSource } from "../source";
import { projectKey } from "../../project/storage";

const FPS = 60,
  /** The lab opened 1340 ms in at speed 1 (normalized time 1.34), with one caster and 1,000 particles. */
  OPEN = 1.34,
  CASTERS = 7,
  /** Snapshots kept in this browser, the lab's own ceiling. */
  KEEP = 24,
  STORE = projectKey("prismPresets");
// The lab's six layer buttons, in the order caster.seek() reads them.
const LAYERS = [
  { id: "slash", name: "61 Vệt chém", hint: "Hai dải vệt chém vẽ từ mặt nạ (62)." },
  { id: "bloom", name: "64 Bloom HDR", hint: "Quầng sáng chọn theo độ sáng, ngưỡng 1,01. So bật và tắt ở cùng một mốc." },
  { id: "dissolve", name: "65 Tan biến", hint: "Một cổng GLSL cho bề mặt và mảnh vỡ: tắt là tắt cả hai." },
  { id: "shards", name: "66 Mảnh GPU", hint: "Mảnh vỡ instance, tuổi tính từ thời gian tuyệt đối. Thử mốc 1.650 ms." },
  { id: "network", name: "67 Mạch sáng", hint: "Hai đường năng lượng trên nhân vật chính." },
  { id: "world", name: "68 Đổi cảnh", hint: "Môi trường của chiêu cuối: dãy núi, tia sáng, nhật thực." },
];
const SHAPES = [
  { value: "silk", label: "Lụa" },
  { value: "flame", label: "Lửa" },
  { value: "quill", label: "Bút" },
  { value: "shard", label: "Mảnh" },
];
const COUNTS = [
  { value: "1", label: "1 nhân vật" },
  { value: "3", label: "3 nhân vật" },
  { value: "7", label: "7 nhân vật" },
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
    title: "Bàn phối",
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
      // One canvas per shape: the mask texture reads the one of the recipe's shape. The pad keeps each one's original.
      // Each shape drawn once, then copied: a GPU's canvas 2D does not rasterize the same paths to the same pixels twice,
      // and a theme's mask must be the pad's "Đặt lại" original pixel for pixel. One canvas per shape is painted on.
      const brushes = new Map(SHAPES.map((s) => [s.value, paintBrush(s.value)]));
      const masks = new Map(
        SHAPES.map((s) => {
          const c = h("canvas", { width: 1024, height: 256 });
          c.getContext("2d")!.drawImage(brushes.get(s.value)!, 0, 0);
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
        stats.value = `${active} / ${look.limit} hạt · ${r.calls} lệnh vẽ · ${num(r.triangles)} △`;
      };
      settle(scene, pose);
      view.set({ scene, bloom, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:prism",
        name: "Bàn phối",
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
      const head = (text: string) => ctx.panel.appendChild(h("strong", { data: { hook: "room-head" }, class: "vx-head" }, text));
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
        form.name.set(p.name);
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
        board.attach({ canvas, erase: "clear", file: "slash.png", name: "Vệt chém · " + SHAPES.find((s) => s.value === p.shape)!.label });
      }
      /** The lab's choose(): a recipe and its opening moment; the mask is the shape's drawing, or a snapshot's. */
      function choose(v: Recipe, img?: CanvasImageSource) {
        p = validate(v);
        const g = masks.get(p.shape)!.getContext("2d")!;
        g.save();
        g.globalCompositeOperation = "copy";
        g.drawImage(img ?? brushes.get(p.shape)!, 0, 0);
        g.restore();
        attach();
        noise();
        show();
        ctx.refresh();
        ctx.seek(Math.round(1340 / p.speed) * (FPS / 1000));
      }

      head("61 Công thức");
      const themes = recipes.map((v) => ctx.command("room.theme", v.name, () => choose(v), `${v.name}: ${SHAPES.find((s) => s.value === v.shape)!.label}, nhịp ${v.speed}×`));
      ctx.choice(
        "room.count",
        "Nhân vật",
        COUNTS,
        String(look.count),
        (v) => {
          look.count = +v;
          redraw();
        },
        "Một, ba hoặc bảy nhân vật chia ngân sách hạt (69)",
      );
      ctx.toggle(
        "room.gray",
        "Thang xám",
        look.gray,
        (on) => {
          look.gray = on;
          view.canvas.style.filter = on ? "grayscale(1)" : "";
        },
        "Xem khung hình ở thang xám để so hình dáng (ảnh tải về vẫn có màu)",
      );
      note("Thử mốc 1.650 ms để xem mảnh vỡ tách khỏi nhân vật. Chuyển sang 7 nhân vật để kiểm tra giới hạn hạt.");
      ctx.panel.append(stats);
      ctx.slider(
        "room.limit",
        "Ngân sách hạt",
        { min: 0, max: 1400, step: 100, value: look.limit },
        (v) => {
          look.limit = v;
          redraw();
        },
        "Số mảnh GPU tối đa cho cả nhóm (69): nhân vật chính lấy 55 %",
      );
      ctx.command(
        "room.capture",
        "Tải ảnh cảnh",
        () => {
          redraw();
          view.canvas.toBlob((b) => b && download("scene.png", b), "image/png");
        },
        "Lưu khung hình đang xem thành tệp PNG (có màu, kể cả khi xem thang xám)",
      );

      // ---- 62: the slash mask on the paint pad.
      head("62 Mặt nạ vệt chém");
      const shape = ctx.choice(
        "room.shape",
        "Nét",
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
        "Hình nét cọ của mặt nạ; mỗi nét giữ nét vẽ của mình",
      );
      const board = (pad = paintPad(ctx, {
        changed() {
          mask.needsUpdate = true;
          redraw();
        },
        size: 31,
      }));
      ctx.panel.append(board.root);
      note("Mực và tẩy đổi kênh alpha. Trục ngang đi từ đuôi tới mũi. Dùng PNG 1024 × 256 có nền trong.");

      // ---- 63: the elemental field and the recipe's colours.
      head("63 Vân nguyên tố");
      const seedView = h("canvas", { width: 256, height: 256, class: "vx-field" });
      ctx.panel.append(seedView);
      ctx.command(
        "room.roll",
        "Tạo vân",
        () => {
          p = validate({ ...p, seed: (p.seed % 255) + 1 });
          look.recipe = { ...p };
          noise();
          redraw();
        },
        "Đổi hạt giống của vân (1 đến 255)",
      );
      ctx.command("room.field", "Tải vân", () => (field.image as HTMLCanvasElement).toBlob((b) => b && download("element.png", b), "image/png"), "Lưu vân nguyên tố thành tệp PNG");
      /** One of the recipe's fields changed: validate() takes the whole recipe or refuses it. */
      function edit(next: Partial<Recipe>) {
        try {
          p = validate({ ...p, ...next });
        } catch {
          ctx.toast("Cấu hình không hợp lệ.");
          show();
          return;
        }
        look.recipe = { ...p };
        redraw();
      }
      const form = {
        tone: ctx.color("room.tone", "Thân", p.tone, (v) => edit({ tone: v }), "Màu thân vệt và mép tan biến"),
        edge: ctx.color("room.edge", "Viền", p.edge, (v) => edit({ edge: v }), "Màu viền vệt, mảnh vỡ và môi trường"),
        emission: ctx.slider("room.emission", "Phát sáng", { min: 0.5, max: 4, step: 0.05, value: p.emission }, (v) => edit({ emission: v }), "Độ sáng HDR của chiêu (0,5 đến 4)"),
        speed: ctx.slider(
          "room.speed",
          "Nhịp chiêu",
          { min: 0.25, max: 2, step: 0.01, value: p.speed },
          (v) => {
            // The same moment of the cast at the new speed, as the lab kept it.
            const at = frame() * p.speed;
            edit({ speed: v });
            ctx.refresh();
            ctx.seek(at / p.speed);
          },
          "Nhịp của chiêu (0,25 đến 2): đổi độ dài của nguồn",
        ),
        name: ctx.text("room.name", "Tên", p.name, (v) => (draft = v), "Tên của bản lưu (42 ký tự)"),
      };
      (form.name.root.querySelector("input") as HTMLInputElement).maxLength = 42;

      // ---- 70: snapshots in this browser, out and in as JSON.
      head("70 Bộ sưu tập");
      const shelf = h("div", { class: "chips vx-shelf" });
      ctx.panel.append(shelf);
      const store = (): PrismItem[] => {
        try {
          const all = JSON.parse(localStorage.getItem(STORE) ?? "[]");
          return Array.isArray(all) ? all.slice(0, KEEP) : [];
        } catch {
          return [];
        }
      };
      let items: PrismItem[] = [];
      const label = (i: number) => `${i + 1} · ${items[i].p.name}`;
      function keep(next: PrismItem[]) {
        try {
          localStorage.setItem(STORE, JSON.stringify(next));
        } catch {
          ctx.toast("Không lưu được vào trình duyệt (hết chỗ). Xuất bộ để giữ.");
          return false;
        }
        items = next;
        list();
        return true;
      }
      let chosen = -1;
      function list() {
        shelf.replaceChildren(
          ...items.map((_, i) => {
            const name = label(i);
            const b = ctx.command("room.snapshot", name, () => void load(items.findIndex((_, j) => label(j) === name)), "Mở bản đã lưu: công thức, lớp và mặt nạ");
            mark(b, i === chosen);
            return b;
          }),
        );
        if (!items.length) shelf.append(h("em", { data: { hook: "room-note" }, class: "vx-note" }, "Chưa có bản lưu."));
      }
      /** Open snapshot `i`: its recipe, mask and layers, at the recipe's opening moment. */
      async function load(i: number) {
        if (i < 0 || !items[i]) return;
        let got: Awaited<ReturnType<typeof decode>>;
        try {
          got = await decode(items[i]);
        } catch {
          return ctx.toast("Bản lưu không hợp lệ.");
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
        "Lưu bản",
        () => {
          if (items.length >= KEEP) return ctx.toast("Tối đa 24 bản.");
          if (!keep([...items, snapshot()])) return;
          chosen = items.length - 1;
          list();
          ctx.toast(`Đã giữ ${items.length} bản trong trình duyệt.`);
        },
        "Giữ công thức, sáu lớp và mặt nạ đang vẽ trong trình duyệt này (tối đa 24)",
      );
      ctx.command(
        "room.drop",
        "Xóa bản",
        () => {
          if (chosen < 0 || !items[chosen]) return ctx.toast("Chọn một bản đã lưu để xóa.");
          const gone = items[chosen].p.name;
          keep(items.filter((_, i) => i !== chosen));
          chosen = -1;
          list();
          ctx.toast(`Đã xóa bản "${gone}".`);
        },
        "Xóa bản đã lưu đang chọn khỏi trình duyệt",
      );
      ctx.command(
        "room.export",
        "Xuất bộ",
        () => download("vesper-presets.json", new Blob([JSON.stringify({ version: 1, items: items.length ? items : [snapshot()] })], { type: "application/json" })),
        "Lưu mọi bản đã giữ thành JSON, hoặc bản đang xem khi chưa giữ bản nào",
      );
      ctx.file(
        "room.import",
        "Nạp JSON",
        ".json,application/json",
        async (file) => {
          try {
            if (file.size > 40000000) throw Error();
            const doc = JSON.parse(await file.text());
            if (doc?.version === undefined) {
              const colors = adaptPalette(doc);
              edit({ name: colors.name, tone: colors.tone, edge: colors.edge });
              show();
              ctx.toast("Đã chuyển màu. Lưu bản để giữ thay đổi.");
              return;
            }
            if (doc.version !== 1 || !Array.isArray(doc.items) || !doc.items.length || doc.items.length + items.length > KEEP) throw Error();
            const incoming: PrismItem[] = [];
            for (const v of doc.items) incoming.push((await decode(v)).item);
            const start = items.length;
            if (!keep([...items, ...incoming])) return;
            await load(start);
            ctx.toast(`Đã nạp ${incoming.length} bản.`);
          } catch {
            ctx.toast("Kiểm tra JSON và giới hạn 24 bản.");
          }
        },
        "Nạp bộ JSON của Bàn phối, hoặc lấy màu từ JSON của Cẩm Lý, Tam Ấn, Long Ấn",
      );
      note("Nạp bộ hoặc lấy màu từ JSON của Cẩm Lý, Tam Ấn, Long Ấn. Bản lưu ở lại trong trình duyệt này; xuất bộ để mang đi.");

      items = store();
      list();
      attach();
      noise();
      show();
      redraw();

      unmount = () => {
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
