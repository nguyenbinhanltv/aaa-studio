// The library's Nguyệt Môn room (STUDIO_PLAN_V2.md loop V8): the skill's moon-lab.mjs rebuilt as a room description.
// One source, lib:moon, 3.2 s at 60 frames a second: the gate opens, the cut from 0.96 s, contact at 1.48 s, the smoke,
// the recovery. The ten studies 21-30 are its layers, "Trúng đòn" is the outcome (hit or miss) and "Khóa máy" the
// room's own switch. moonStage(renderer) takes the room's renderer: the moon gate draws its world into a target with
// it and the embers (23) are simulated on it, 30 steps a second. The source stays pure, as the room can draw any
// moment from the time alone, but the embers are resimulated: going back resets them and steps them forward again, so
// their layer is marked "mô phỏng lại". Without EXT_color_buffer_float the embers are off, as in the lab.
// The trail's RGB mask is painted one channel at a time on the paint pad (paintpad.ts); the scarf's vertex animation
// and the camera keys are written out as JSON as the lab did.
// The stage is moon-lab.mjs's own; moon-stage.mjs, moon-motion.mjs and moon-field.mjs moved byte for byte into
// src/vfxlib/. The library's pages: .agents/skills/aaa-combat-vfx/references/moon.md.
import * as T from "three";
import { moonStage } from "../../../vfxlib/moon-stage.mjs";
import { defaultShot } from "../../../vfxlib/moon-motion.mjs";
import { random } from "../../../vfxlib/textures.mjs";
import { stageSource } from "../adapters/stage";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import type { EffectSource } from "../source";

const FPS = 60,
  SECONDS = 3.2,
  STRIKE = 0.96,
  CONTACT = 1.48,
  RECOVER = 2.28,
  // The moment the lab opened on, in seconds.
  OPENING = 1.52;
// The lab's ten buttons with their hints, in the order of moonStage()'s `layers`.
const LAYERS = [
  { id: "mask", name: "21 Mặt nạ RGB", hint: "Vẽ lên mặt nạ lúc 1.420 ms. Tắt 21 để so với dải màu phẳng. Cần bật 26." },
  { id: "scarf", name: "22 Khăn VAT", hint: "Quan sát khăn đỏ. Tắt 22 để giữ nguyên hàng dữ liệu đầu tiên." },
  { id: "embers", name: "23 Hạt GPU", hint: "Tua ngược để tính lại quỹ đạo từ hạt giống ban đầu.", resim: true },
  { id: "rays", name: "24 Tia sáng", hint: "Quan sát ánh trăng trên các lớp núi khi bật cổng 28." },
  { id: "burst", name: "25 Nổ và khói", hint: "So sánh chớp sáng ở 1.520 ms với khói ở 1.920 ms." },
  { id: "trail", name: "26 Vệt kiếm", hint: "Vệt nối các vị trí gốc và mũi kiếm trong 520 ms gần nhất." },
  { id: "echoes", name: "27 Ảnh dư", hint: "Ở 1.420 ms, so ba tư thế trước với nhân vật hiện tại." },
  { id: "gate", name: "28 Cổng trăng", hint: "Cổng hiển thị một cảnh núi riêng với các lớp chuyển động lệch tốc độ." },
  { id: "grass", name: "29 Cỏ phản ứng", hint: "Tại 1.920 ms, quan sát cỏ nghiêng và sáng lên ở mặt sóng." },
  { id: "camera", name: "30 Góc máy", hint: "So góc máy khi tụ lực và xuất kiếm. Bỏ khóa máy để xem chuyển động." },
];
// The lab's five moments.
const MOMENTS: [string, number][] = [
  ["Khai môn", 810],
  ["Xuất kiếm", 1420],
  ["Chạm đất", 1520],
  ["Khói tỏa", 1920],
  ["Thu hồi", 2630],
];
/** A note's state: whether the camera is fixed, and the camera keys with the fields of view set in the room. */
export interface MoonState {
  fixed: boolean;
  keys: number[][];
}
const keysOf = (saved: unknown) =>
  Array.isArray(saved) && saved.length === defaultShot.length && saved.every((k, i) => Array.isArray(k) && k.length === 4 && k.every(Number.isFinite) && k[0] === defaultShot[i][0] && k[1] >= 28 && k[1] <= 48)
    ? (saved as number[][]).map((k) => k.slice())
    : defaultShot.map((k) => k.slice());

export function moonRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  const look: MoonState = { fixed: false, keys: defaultShot.map((k) => k.slice()) };
  return {
    id: "moon",
    title: "Nguyệt Môn",
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 37;
      camera.near = 0.1;
      camera.far = 80;
      const fx = moonStage(view.gl);
      const scene = new T.Scene();
      scene.background = new T.Color(0x080f25);
      scene.add(fx.root, new T.HemisphereLight(0xfff5df, 0x7f95ff, 1.6));
      const key = new T.DirectionalLight(0xffdbb8, 2.5);
      key.position.set(3, 6, 4);
      scene.add(key);
      const floor = new T.Mesh(new T.CircleGeometry(24, 96), new T.MeshStandardMaterial({ color: 0x14203c, roughness: 0.7 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      const rng = random(22),
        stars = new T.BufferGeometry();
      stars.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 1500 }, () => [(rng() - 0.5) * 37, rng() * 11, -rng() * 13 - 4]).flat(), 3));
      const starMat = new T.PointsMaterial({ color: 0xc4e5ff, size: 0.022 });
      scene.add(new T.Points(stars, starMat));

      const saved = ctx.initial as Partial<MoonState> | undefined;
      look.fixed = typeof saved?.fixed === "boolean" ? saved.fixed : matchMedia("(prefers-reduced-motion: reduce)").matches;
      look.keys = keysOf(saved?.keys);
      // Without the GPU embers their layer is not offered, as the lab disabled its button.
      const offered = fx.gpu ? LAYERS : LAYERS.filter((l) => l.id !== "embers");
      const now = { t: OPENING, hit: true, layers: Array<boolean>(10).fill(true) };
      const phase = document.createElement("strong");
      phase.className = "vx-head";
      let said = "";
      // moon-lab.mjs draw(), with the page's controls as plain values.
      function pose() {
        const q = fx.seek(now.t, { hit: now.hit, camera, keys: look.keys, aspect: camera.aspect, layers: now.layers, motion: !look.fixed });
        if (q.phase !== said) phase.textContent = "Giai đoạn: " + (said = q.phase);
      }
      const redraw = () => {
        pose();
        view.draw();
      };
      // What three.js sorts the transparent parts by is set on the first frame drawn: the lab's opening frame.
      settle(scene, () => fx.seek(OPENING, { hit: true, camera, keys: look.keys, aspect: camera.aspect, motion: !look.fixed }));
      view.set({ scene, bloom: { strength: 0.19, radius: 0.22, threshold: 0.76 }, toneMapping: T.ACESFilmicToneMapping, resize: pose });
      source = stageSource({
        id: "lib:moon",
        name: "Nguyệt Môn",
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss"],
        markers: [
          { at: STRIKE, kind: "strike" },
          { at: CONTACT, kind: "impact" },
          { at: RECOVER, kind: "recover" },
        ],
        layers: () => offered,
        draw(at, s, off) {
          now.t = Math.min(Math.max(0, at), SECONDS);
          now.hit = s.outcome !== "miss";
          now.layers = LAYERS.map((l) => (l.id === "embers" ? fx.gpu : true) && !off(l.id));
          redraw();
        },
        async warm() {
          // The gate opening, the cut with its trail and echoes, the contact with flash and smoke, the recovery:
          // every material, the gate's world and the embers' simulation step.
          const keep = { ...now };
          for (const t of [0.5, 1.2, 1.52, 1.9, 2.6]) {
            Object.assign(now, { t, hit: true, layers: Array<boolean>(10).fill(true) });
            redraw();
          }
          Object.assign(now, keep);
          pose();
        },
        dispose() {},
      });

      // ---- The room's own controls: the moments, the fixed camera, the mask, the scarf, the camera keys.
      const note = (text: string) => ctx.panel.appendChild(Object.assign(document.createElement("em"), { className: "vx-note", textContent: text }));
      ctx.panel.append(phase);
      for (const [label, ms] of MOMENTS) ctx.command("room.moment", label, () => ctx.seek((ms / 1000) * FPS), `Tới ${ms} ms`);
      ctx.toggle(
        "room.motion",
        "Khóa máy",
        look.fixed,
        (on) => {
          look.fixed = on;
          redraw();
        },
        "Giữ máy quay ở khung cố định; lớp 30 không chạy",
      );
      note(fx.gpu ? "1.024 hạt GPU · 30 bước/giây" : "Thiếu EXT_color_buffer_float. Đã tắt hạt GPU.");
      const board = (pad = paintPad(ctx, {
        changed() {
          fx.map.needsUpdate = true;
          redraw();
        },
        size: 11,
        channels: ["R · Thân", "G · Lửa", "B · Lõi"],
      }));
      board.attach({ canvas: fx.map.image as HTMLCanvasElement, erase: "black", ink: "rgb", file: "moon-mask.png", name: "Mặt nạ RGB" });
      ctx.panel.append(board.root);
      note("Vẽ theo từng kênh màu: vệt kiếm (26) đọc mặt nạ khi lớp 21 bật. Tua tới 1.420 ms để xem.");
      ctx.command(
        "room.vat",
        "Tải VAT",
        () => {
          const { data, width, height } = fx.vat.image as { data: Float32Array; width: number; height: number };
          const json = { width, height, fps: 36, format: "RGBA32F", space: "local", layout: "frame-major", geometry: "PlaneGeometry(2.24,.32,44,5).translate(-1.12,0,0)", data: Array.from(data) };
          download("scarf-vat.json", new Blob([JSON.stringify(json)], { type: "application/json" }));
        },
        "Lưu hoạt ảnh đỉnh của khăn (48 khung, 36 khung/giây) thành tệp JSON",
      );
      let at = 1;
      const focus = () => {
        fov.set(look.keys[at][1]);
        ctx.seek(look.keys[at][0] * FPS);
      };
      ctx.choice(
        "room.key",
        "Mốc máy",
        look.keys.map((k, i) => ({ value: String(i), label: Math.round(k[0] * 1000).toLocaleString("vi") + " ms" })),
        String(at),
        (v) => {
          at = +v;
          focus();
        },
        "Mốc góc máy để chỉnh góc nhìn dọc; thanh thời gian tới mốc đó",
      );
      const fov = ctx.slider(
        "room.fov",
        "FOV",
        { min: 28, max: 48, value: look.keys[at][1] },
        (v) => {
          look.keys[at][1] = v;
          focus();
          redraw();
        },
        "Góc nhìn dọc (độ) tại mốc đã chọn. Bật 30 và bỏ khóa máy để xem nội suy giữa các mốc.",
      );
      ctx.command(
        "room.track",
        "Tải góc máy",
        () => download("moon-shot.json", new Blob([JSON.stringify({ columns: ["seconds", "fovDegrees", "x", "y"], keys: look.keys })], { type: "application/json" })),
        "Lưu các mốc góc máy thành tệp JSON",
      );

      unmount = () => {
        board.dispose();
        fx.dispose();
        stars.dispose();
        starMat.dispose();
        floor.geometry.dispose();
        floor.material.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): MoonState => ({ fixed: look.fixed, keys: look.keys.map((k) => k.slice()) }),
    pad: () => pad?.info() ?? null,
  };
}
