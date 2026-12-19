// The library's Tứ Linh room (STUDIO_PLAN_V2.md loop V7): the skill's bloom-lab.mjs rebuilt as a room description.
// One source, lib:bloom, 2.8 s at 60 frames a second: the gathering, the seal opening at 1.12 s, the fade from
// 1.88 s. The seven studies 14-20 are its layers, "Xác nhận trúng" is the outcome (hit or miss); the element, the
// dissolve threshold and the fixed camera are the room's own controls. The mantle's dissolve reads a mask the paint
// pad (paintpad.ts) paints on: the mask's canvas is the texture's image, as in the lab.
// The stage is bloom-lab.mjs's own; regalia() and its grading pass are bloom-stage.mjs and bloom.mjs, moved byte
// for byte into src/vfxlib/. The pass sits after the bloom and the renderer tone-maps with ACES, as in the lab.
// A note keeps the element, the threshold and the camera switch, not what was painted.
// The library's pages: .agents/skills/aaa-combat-vfx/references/bloom.md.
import * as T from "three";
import { ink, palettes, type Element } from "../../../vfxlib/bloom.mjs";
import { regalia } from "../../../vfxlib/bloom-stage.mjs";
import { random } from "../../../vfxlib/textures.mjs";
import { stageSource } from "../adapters/stage";
import { paintPad, type PaintPad } from "../paintpad";
import type { LabHost } from "../labhost";
import type { EffectSource } from "../source";

const FPS = 60,
  SECONDS = 2.8,
  OPEN = 1.12,
  FADE = 1.88,
  // The frame the lab opened on, in seconds.
  OPENING = 1.34;
// The lab's seven buttons with their hints, in the order of regalia()'s `layers`.
const LAYERS = [
  { id: "warp", name: "14 Biến dạng", hint: "So độ cong và chiều sâu của 12 dải khi tắt biến dạng." },
  { id: "dissolve", name: "15 Tan biến", hint: "Tua tới 2.200 ms rồi thay đổi ngưỡng để xem đường viền tan biến." },
  { id: "motes", name: "16 Hạt nguyên tố", hint: "So đốm lửa bay lên, giọt nước rơi, tinh thể và vệt gió xoắn." },
  { id: "aura", name: "17 Hào quang", hint: "Quan sát đường sáng đi từ gấu áo tới đỉnh đầu." },
  { id: "fracture", name: "18 Vỡ địa hình", hint: "Đổi sang trượt để giữ vòng đá nguyên vẹn." },
  { id: "grade", name: "19 Chỉnh màu", hint: "So màu bóng tối và vùng sáng. Bloom vẫn chạy khi tắt chỉnh màu." },
  { id: "camera", name: "20 Góc máy", hint: "Tua từ 900 tới 1.600 ms để xem máy tiến và trả khung." },
];
const ELEMENTS = Object.keys(palettes) as Element[];
const NAMES = ["Lửa", "Nước", "Băng", "Gió"];
/** A note's state: the element, the dissolve threshold (-25..78, hundredths) and whether camera and actor are fixed. */
export interface BloomState {
  element: Element;
  cut: number;
  fixed: boolean;
}

export function bloomRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  const look: BloomState = { element: "fire", cut: 0, fixed: false };
  return {
    id: "bloom",
    title: "Tứ Linh",
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 36;
      camera.near = 0.1;
      camera.far = 90;
      const texture = ink(),
        fx = regalia(texture);
      // As in the Thiên Lôi room: the instanced parts take the bounding sphere of the lab's opening frame before
      // anything is drawn, so three.js orders the transparent parts as the lab did. Without it four of nine key
      // frames differed from the lab by one level in up to 39 pixels (tests/vfx-rooms-frozen.mjs).
      fx.seek(OPENING, { element: "fire", hit: true });
      fx.group.traverse((o) => (o as T.InstancedMesh).isInstancedMesh && (o as T.InstancedMesh).computeBoundingSphere());
      const scene = new T.Scene();
      scene.add(fx.group, new T.HemisphereLight(0xffebdd, 0x8792ff, 1.4));
      const sun = new T.DirectionalLight(0xffeedc, 2.8);
      sun.position.set(4, 6, 4);
      scene.add(sun);
      const lamp = new T.PointLight(0xffbb66, 8, 7);
      lamp.position.set(0, 1.2, 1.7);
      scene.add(lamp);
      scene.background = new T.Color(0x090e20);
      scene.fog = new T.FogExp2(0x11162b, 0.041);
      const rng = random(217),
        stars = new T.BufferGeometry();
      stars.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 1900 }, () => [(rng() - 0.5) * 39, rng() * 11, -rng() * 15 - 2]).flat(), 3));
      const starMat = new T.PointsMaterial({ color: 0xffe6ce, size: 0.021 });
      scene.add(new T.Points(stars, starMat));
      const set: T.Mesh<T.BufferGeometry, T.Material>[] = [];
      const floor = new T.Mesh(new T.CircleGeometry(24, 128), new T.MeshStandardMaterial({ color: 0x18172c, roughness: 0.54, metalness: 0.47 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      set.push(floor);
      for (const r of [1.08, 1.49, 2.53, 2.59, 3.67, 5.4]) {
        const o = new T.Mesh(new T.RingGeometry(r, r + 0.014, 180), new T.MeshBasicMaterial({ color: 0x86654c }));
        scene.add(o);
        o.rotation.x = -Math.PI / 2;
        o.position.y = 0.005;
        set.push(o);
      }
      for (const r of [0.63, 0.72, 2.54, 2.63, 3.61]) {
        const o = new T.Mesh(new T.RingGeometry(r, r + 0.012, 180), new T.MeshBasicMaterial({ color: r < 1 ? 0xe8ae5a : 0x785638 }));
        scene.add(o);
        o.position.set(0, 2.47, -2.4);
        set.push(o);
      }

      const saved = ctx.initial as Partial<BloomState> | undefined;
      look.element = saved?.element && ELEMENTS.includes(saved.element) ? saved.element : "fire";
      look.cut = Number.isFinite(saved?.cut) ? Math.max(-25, Math.min(78, Math.round(saved!.cut!))) : 0;
      look.fixed = typeof saved?.fixed === "boolean" ? saved.fixed : matchMedia("(prefers-reduced-motion: reduce)").matches;
      const now = { t: 1.34, hit: true, layers: Array<boolean>(7).fill(true) };
      // bloom-lab.mjs draw(), with the page's controls as plain values.
      function pose() {
        const q = fx.seek(now.t, { camera, aspect: camera.aspect, element: look.element, layers: now.layers, bias: look.cut / 100, hit: now.hit, motion: !look.fixed });
        lamp.color.setHex(palettes[look.element][1]);
        lamp.intensity = 1 + q.power * 1.2 + q.burst * 1.8;
      }
      const redraw = () => {
        pose();
        view.draw();
      };
      view.set({ scene, bloom: { strength: 0.23, radius: 0.18, threshold: 0.73 }, grade: fx.pass, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:bloom",
        name: "Tứ Linh",
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss"],
        markers: [
          { at: OPEN, kind: "impact" },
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
          // The gathering, the seal with its debris, the fade, every layer on: every material and the grading pass.
          const keep = { ...now };
          for (const t of [0.7, 1.34, 1.6, 2.25]) {
            Object.assign(now, { t, hit: true, layers: Array<boolean>(7).fill(true) });
            redraw();
          }
          Object.assign(now, keep);
          pose();
        },
        dispose() {},
      });

      // ---- The room's own controls: the element, the threshold, the fixed camera, the mask.
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      const note = (text: string) => ctx.panel.appendChild(Object.assign(document.createElement("em"), { className: "vx-note", textContent: text }));
      const elements = ELEMENTS.map((name, i) => {
        const b = ctx.command(
          "room.element",
          NAMES[i],
          () => {
            look.element = name;
            elements.forEach((e, j) => mark(e, j === i));
            redraw();
          },
          "Nguyên tố của áo choàng, hạt và hào quang",
        );
        b.dataset.element = name;
        mark(b, name === look.element);
        return b;
      });
      ctx.toggle(
        "room.motion",
        "Cố định camera và nhân vật",
        look.fixed,
        (on) => {
          look.fixed = on;
          redraw();
        },
        "Máy quay không tiến, nhân vật không nhấc lên",
      );
      ctx.slider(
        "room.cut",
        "Ngưỡng tan biến",
        { min: -25, max: 78, value: look.cut },
        (v) => {
          look.cut = v;
          redraw();
        },
        "Cộng vào ngưỡng tan biến của áo choàng (phần trăm); tắt lớp 15 thì không dùng",
      );
      note("00 Tụ lực · 1.120 ms Khai ấn · 1.880 ms Tan biến.");
      const board = (pad = paintPad(ctx, {
        changed() {
          texture.needsUpdate = true;
          redraw();
        },
      }));
      board.attach({ canvas: texture.image as HTMLCanvasElement, erase: "black", file: "vesper-mask.png", name: "Mặt nạ nét cọ" });
      ctx.panel.append(board.root);
      note("Vẽ trực tiếp lên mặt nạ. Nét sáng tồn tại lâu hơn khi áo choàng tan biến. Tua tới 2.200 ms để xem phần còn lại.");

      unmount = () => {
        board.dispose();
        fx.dispose();
        texture.dispose();
        stars.dispose();
        starMat.dispose();
        for (const o of set) {
          o.geometry.dispose();
          o.material.dispose();
        }
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): BloomState => ({ ...look }),
    pad: () => pad?.info() ?? null,
  };
}
