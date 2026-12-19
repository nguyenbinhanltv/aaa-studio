// The library's Cẩm Lý room (STUDIO_PLAN_V2.md loop V8): the skill's koi-lab.mjs rebuilt from descriptions.
// One source, lib:koi, 2.4 s at 60 frames a second, with outcomes hit, miss and cancel (the cut gives up at 0.83 s):
// tide() of koi-stage.mjs on the variant chosen, Lam Triều, Hồng Liên or Ngọc Tuyền. A variant is changed only
// through validate() (koi-runtime.mjs). The six studies 52-58 are the source's layers; with reduced motion the
// refraction and the camera start off, as in the lab. The refraction is the stage's own pass, put into the room's
// composer between the scene and the bloom (refraction(), as the lab's chain). The room's controls are data (FIELDS,
// MOMENTS below). 51: the flow map is painted on the paint pad, the ink the stroke's direction. 52: the blade's two
// sockets are recorded with recordSockets() and shown at the six moments as a table.
// The library's pages: .agents/skills/aaa-combat-vfx/references/koi.md.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { catalog, markers, recordSockets, validate, type Variant } from "../../../vfxlib/koi-runtime.mjs";
import { tide } from "../../../vfxlib/koi-stage.mjs";
import { random } from "../../../vfxlib/textures.mjs";
import { stageSource } from "../adapters/stage";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import { h } from "../../ui/dom";
import type { EffectSource } from "../source";

const FPS = 60,
  SECONDS = 2.4,
  CANCEL = 0.83,
  OPENING = 1.13;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// The lab's six buttons, in the order of tide()'s `layers`.
const LAYERS = [
  { id: "trail", name: "52 Vệt kiếm", hint: "Dải vệt đọc hai socket của lưỡi kiếm và bản đồ dòng chảy (51)." },
  { id: "sparks", name: "54 Tia lửa", hint: "Chỉ khi trúng: một suất từ kho ba suất va chạm." },
  { id: "refraction", name: "55 Khúc xạ", hint: "Vòng khúc xạ trên cả khung hình sau lúc chạm.", motion: true },
  { id: "camera", name: "56 Máy quay", hint: "So ở 750 ms: tắt thì máy đứng yên.", motion: true },
  { id: "spirit", name: "57 Linh thú", hint: "Cá chép bảy xương bơi quanh người." },
  { id: "transform", name: "58 Biến đổi", hint: "Thân và lưỡi kiếm sáng lên theo linh thú." },
];
/** The lab's six moments. */
const MOMENTS: [string, number][] = [
  ["Tụ lực", 330],
  ["Mở vệt", 690],
  ["Hủy đòn", 830],
  ["Chạm", 1060],
  ["Hậu chấn", 1150],
  ["Thu kiếm", 1760],
];
/** 60: a variant's five values. Each goes through validate() before the stage sees it. */
const FIELDS: ({ key: "tint" | "edge"; kind: "color"; label: string; title: string } | { key: "history" | "flow" | "force"; kind: "slider"; label: string; title: string; min: number; max: number; step: number })[] = [
  { key: "tint", kind: "color", label: "Thân", title: "Màu thân vệt và linh thú" },
  { key: "edge", kind: "color", label: "Viền", title: "Màu mép vệt và lưỡi kiếm" },
  { key: "history", kind: "slider", label: "Độ dài", title: "Vệt giữ bao lâu, giây (0,15 đến 0,65)", min: 0.15, max: 0.65, step: 0.01 },
  { key: "flow", kind: "slider", label: "Dòng chảy", title: "Bản đồ dòng chảy kéo vệt tới đâu (0 đến 1)", min: 0, max: 1, step: 0.01 },
  { key: "force", kind: "slider", label: "Khúc xạ", title: "Sức bẻ của vòng khúc xạ (0 đến 0,08)", min: 0, max: 0.08, step: 0.001 },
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
    title: "Cẩm Lý",
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera,
        gl = view.gl;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 80;
      // ---- koi-lab.mjs's stage: fog, lights, 2,400 stars, then the backdrop merged into one mesh (same random order).
      const fx = tide();
      const scene = new T.Scene();
      scene.background = new T.Color(0x060e24);
      scene.fog = new T.FogExp2(0x113756, 0.038);
      const sun = new T.DirectionalLight(0xffe5c3, 2.4);
      sun.position.set(3, 7, 4);
      scene.add(fx.root, new T.HemisphereLight(0xffeedf, 0xa4b6ff, 1.55), sun);
      const rng = random(831),
        stars = new T.BufferGeometry(),
        starMat = new T.PointsMaterial({ color: 0xffd3a1, size: 0.022 });
      stars.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 2400 }, () => [(rng() - 0.5) * 41, rng() * 12, -3 - rng() * 14]).flat(), 3));
      scene.add(new T.Points(stars, starMat));
      const parts: T.BufferGeometry[] = [];
      const solid = (geo: T.BufferGeometry, color: number, x: number, y: number, z: number, flat = false) => {
        const o = new T.Object3D();
        o.position.set(x, y, z);
        if (flat) o.rotation.x = -Math.PI / 2;
        o.updateMatrix();
        const g = geo.toNonIndexed();
        geo.dispose();
        g.applyMatrix4(o.matrix);
        const c = new T.Color(color),
          colors = new T.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
        for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
        g.setAttribute("color", colors);
        parts.push(g);
      };
      solid(new T.CircleGeometry(26, 140), 0x081425, 0, 0, 0, true);
      for (const radius of [1.31, 1.38, 2.9, 3, 4.7, 6.2]) solid(new T.RingGeometry(radius, radius + 0.017, 150), 0x357087, 0, 0.004, 0, true);
      for (const radius of [1.92, 1.99, 2.49]) solid(new T.RingGeometry(radius, radius + 0.013, 180), 0xc48746, -0.68, 2.24, -2.7);
      for (let i = 0; i < 55; i++) {
        const x = rng() * 27 - 13.5,
          tall = 0.72 + rng() * 3.3;
        solid(new T.ConeGeometry(rng() * 2 + 1, tall, 5), 0x091726, x, tall / 2, -6 - rng() * 7);
      }
      for (let i = 0; i < 29; i++) {
        const x = rng() * 18 - 9;
        if (Math.abs(x) < 3.35) continue;
        const y = 0.5 + 3.8 * rng(),
          z = -4.8 * rng();
        solid(new T.CylinderGeometry(0.055, 0.049, 0.135, 7), 0xff9743, x, y, z);
        solid(new T.ConeGeometry(0.096, 0.056, 6), 0x211625, x, y + 0.095, z);
      }
      const backdrop = new T.Mesh(mergeGeometries(parts), new T.MeshBasicMaterial({ vertexColors: true }));
      parts.forEach((g) => g.dispose());
      scene.add(backdrop);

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
      const stats = h("output", { class: "vx-note" });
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
          line = `Va chạm ${q.active}/3 · ${r.calls} lệnh vẽ · ${r.triangles.toLocaleString("vi")} △`;
        if (line !== said) stats.value = said = line;
      };
      settle(scene, () => fx.seek(OPENING, variant(), { camera, aspect: camera.aspect, mode: "hit", layers: now.layers }));
      view.set({ scene, pass: fx.distort, bloom: { strength: 0.25, radius: 0.25, threshold: 0.67 }, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:koi",
        name: "Cẩm Lý",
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
      const head = (text: string) => ctx.panel.appendChild(h("strong", { class: "vx-head" }, text));
      const note = (text: string) => ctx.panel.appendChild(h("em", { class: "vx-note" }, text));
      for (const [label, ms] of MOMENTS) ctx.command("room.moment", label, () => ctx.seek((ms / 1000) * FPS), `Tới ${ms.toLocaleString("vi")} ms`);
      ctx.panel.append(stats);

      // ---- 60: the variants, a search over their names, their five values and files. Every change goes through validate().
      head("60 Thư viện chiêu");
      ctx.text("room.find", "Tìm", "", (text) => {
        const q = text.trim().toLowerCase();
        // A style, not `hidden`: the buttons' own display would win over the attribute.
        names.forEach(({ b }, i) => (b.style.display = look.variants[i].name.toLowerCase().includes(q) ? "" : "none"));
      }, "Tìm chiêu theo tên");
      const names = look.variants.map((p, i) => {
        const b = ctx.command("room.variant", p.name, () => choose(i), `${p.name}: xem và chỉnh chiêu này`);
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
          ctx.toast("Cần preset hợp lệ.");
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
      ctx.command("room.variantReset", "Đặt lại", () => edit({ ...catalog[look.variant] }), "Đưa chiêu đang xem về giá trị gốc của thư viện");
      ctx.command(
        "room.variantSave",
        "Tải JSON",
        () => download(variant().id + ".json", new Blob([JSON.stringify(variant())], { type: "application/json" })),
        "Lưu chiêu đang xem thành tệp JSON",
      );
      ctx.file(
        "room.variantLoad",
        "Nạp JSON",
        ".json,application/json",
        async (file) => {
          let data: Partial<Variant>;
          try {
            data = JSON.parse(await file.text());
          } catch {
            return ctx.toast("Cần preset hợp lệ.");
          }
          const index = catalog.findIndex((p) => p.id === data?.id);
          if (index >= 0 && edit(data, index)) ctx.toast("Đã nạp " + file.name);
          else if (index < 0) ctx.toast("Cần preset hợp lệ.");
        },
        "Thay một chiêu bằng tệp JSON; chiêu theo trường id",
      );
      look.variants.forEach((_, i) => icon(i));

      // ---- 51: the flow map on the paint pad: drag in the direction the trail should be pulled.
      head("51 Bản đồ dòng chảy");
      const board = (pad = paintPad(ctx, {
        changed() {
          fx.map.needsUpdate = true;
          redraw();
        },
        size: 29,
      }));
      board.attach({ canvas: fx.map.image as HTMLCanvasElement, erase: "rgb(128,128,0)", ink: "flow", file: "flow.png", name: "Bản đồ dòng chảy" });
      ctx.panel.append(board.root);
      note("Kéo cọ theo hướng dòng: đỏ là ngang, lục là dọc, 128 là đứng yên. Tẩy đưa về đứng yên. PNG dùng chung cho ba chiêu, lưu riêng với JSON.");

      // ---- 52: the blade's sockets at the six moments, recorded from the stage with recordSockets().
      head("52 Socket lưỡi kiếm");
      const sockets = h("table", { class: "vx-bench vx-sockets" }, h("thead", null, h("tr", null, ...["Mốc", "Chuôi x, y, z", "Mũi x, y, z"].map((c) => h("th", null, c)))));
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
      const recorder = ctx.command("room.sockets", "Ghi socket", record, "Ghi chuôi và mũi kiếm 200 lần mỗi giây trên cả 2,4 giây, xem ở sáu mốc");
      show();

      unmount = () => {
        board.dispose();
        fx.dispose();
        stars.dispose();
        starMat.dispose();
        backdrop.geometry.dispose();
        backdrop.material.dispose();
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
