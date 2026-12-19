// The library's Nét chém room (STUDIO_PLAN_V2.md loop V7): the skill's brush-lab.mjs rebuilt as a room description.
// One source, lib:brush, 800 ms at 60 frames a second with the contact at 300 ms; the four inks and the eight impact
// drawings are the room's own buttons, the lab's checkboxes are the source's layers. The stage and the camera rule
// are brush-lab.mjs's own; the masks and the swing are the modules moved byte for byte into src/vfxlib/.
// New in the Studio: the ink being shown can be painted on (paintpad.ts), since its canvas is the texture's image,
// and so can the two sheets of impact drawings; the pad's PNG export replaces the old test's mask export.
// A note keeps the ink chosen, not what was painted. The library's pages: .agents/skills/aaa-combat-vfx/references/brush.md.
import * as T from "three";
import { makeBrushSet, brushes } from "../../../vfxlib/brushes.mjs";
import { swing } from "../../../vfxlib/brush-fx.mjs";
import { random } from "../../../vfxlib/textures.mjs";
import { stageSource } from "../adapters/stage";
import { paintPad, type PaintPad } from "../paintpad";
import type { LabHost } from "../labhost";
import type { EffectSource } from "../source";

const FPS = 60,
  MS = 800,
  CONTACT = 300,
  /** brush-fx.mjs holds a cancelled swing at this moment, whatever cancel frame the player has. */
  CANCEL = 210;
// The lab's names and hints, in the order of brushes.mjs.
const INKS = [
  ["Lụa", "Lụa giữ một đường cong liền mạch. Quan sát vùng rỗng giữa thân và sợi sáng."],
  ["Bút", "Đầu bút xẻ nhánh tạo cảm giác khô và sắc. Kiểm tra độ rõ khi thu nhỏ."],
  ["Lửa", "Các lưỡi lửa lệch nhịp tạo biên mềm. So sánh với nét Mảnh."],
  ["Mảnh", "Khoảng trống giữa các mảnh làm rõ hướng bay. Thử tắt vệt phụ."],
];
const SHEETS = [
  ["cuts", "Vẽ tấm cắt"],
  ["rings", "Vẽ tấm vòng"],
];
const LAYERS = [
  { id: "echo", name: "Vệt phụ", hint: "Hai vệt theo sau vệt chính." },
  { id: "glow", name: "Quầng sáng", hint: "Tắt để so đường nét khi không có bloom." },
  { id: "burst", name: "Tia & vòng", hint: "Tám hình va chạm ở 30 hình/giây và các tia lửa." },
  { id: "freeze", name: "Giữ vệt 48 ms", hint: "Vệt chém đứng lại 48 ms khi đòn trúng." },
  { id: "shake", name: "Rung", hint: "Máy quay giật ngang khi đòn trúng.", on: false },
];
type Mode = "hit" | "miss" | "cancel";
/** A note's state: the ink shown. */
export interface BrushState {
  brush: string;
}

export function brushRoom(): LabHost {
  let source: EffectSource | null = null;
  let pad: PaintPad | null = null;
  let unmount = () => {};
  let brush = brushes[0];
  return {
    id: "brush",
    title: "Nét chém",
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 38;
      camera.near = 0.1;
      camera.far = 80;
      const scene = new T.Scene();
      scene.background = new T.Color(0x080e20);
      scene.fog = new T.FogExp2(0x080e20, 0.045);
      const set = makeBrushSet(),
        fx = swing(set);
      scene.add(fx.group);
      const rng = random(306),
        stars = new T.BufferGeometry();
      stars.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 900 }, () => [(rng() - 0.5) * 32, rng() * 12 - 2, -rng() * 12]).flat(), 3));
      const starMat = new T.PointsMaterial({ color: 0x58779a, size: 0.019 });
      scene.add(new T.Points(stars, starMat));
      const rings = [2, 2.04, 3.8, 4, 5.6, 7, 9].map((r) => {
        const ring = new T.Mesh(new T.RingGeometry(r, r + 0.014, 160), new T.MeshBasicMaterial({ color: 0x214366, side: T.DoubleSide }));
        ring.position.y = -1.95;
        ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
        return ring;
      });
      const crystal = new T.Mesh(new T.OctahedronGeometry(0.43), new T.MeshStandardMaterial({ color: 0x4582ba, flatShading: true, metalness: 0.3, roughness: 0.38 }));
      crystal.scale.y = 2.25;
      crystal.position.set(1.95, 0.43, 0.15);
      crystal.rotation.y = 0.49;
      scene.add(crystal, new T.HemisphereLight(0xc6eeff, 0x222868, 1.4));
      const sun = new T.DirectionalLight(0x86dfff, 3);
      sun.position.set(-4, 5, 1);
      scene.add(sun);
      const bloom = { strength: 0.21, radius: 0.16, threshold: 0.68, on: true };

      const saved = (ctx.initial as Partial<BrushState> | undefined)?.brush;
      brush = saved && brushes.includes(saved) ? saved : brushes[0];
      const now = { t: 382, mode: "hit" as Mode, echo: true, glow: true, burst: true, freeze: true, shake: false };
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      let tiles: HTMLButtonElement[] = [],
        lit = -2;
      // brush-lab.mjs draw(), with the page's controls as plain values.
      function pose() {
        const f = fx.seek(now.t, { brush, confirmed: now.mode === "hit", cancelled: now.mode === "cancel", echo: now.echo, burst: now.burst, freeze: now.freeze });
        crystal.visible = now.mode !== "miss";
        crystal.material.emissive.setRGB(1, 0.58, 0.19).multiplyScalar(f.hit ? Math.max(0, 1 - (now.t - CONTACT) / 135) : 0);
        camera.position.x = now.shake ? f.kick : 0;
        bloom.on = now.glow;
        // The impact drawing on screen lights its tile; written only when it changes.
        if (f.frame !== lit) {
          lit = f.frame;
          tiles.forEach((b, i) => mark(b, i === lit));
        }
      }
      const redraw = () => {
        pose();
        view.draw();
      };
      view.set({
        scene,
        bloom,
        resize() {
          camera.position.set(0, 0.05, Math.max(7.5, 13.6 / camera.aspect));
          pose();
        },
      });
      source = stageSource({
        id: "lib:brush",
        name: "Nét chém",
        fps: FPS,
        seconds: MS / 1000,
        loop: true,
        outcomes: ["hit", "miss", "cancel"],
        cancelAt: CANCEL / 1000,
        markers: [
          { at: CANCEL / 1000, kind: "cancel" },
          { at: CONTACT / 1000, kind: "impact" },
        ],
        layers: () => LAYERS,
        draw(at, s, off) {
          Object.assign(now, {
            t: Math.min(Math.max(0, at * 1000), MS),
            mode: s.outcome === "miss" || s.outcome === "cancel" ? s.outcome : "hit",
            echo: !off("echo"),
            glow: !off("glow"),
            burst: !off("burst"),
            freeze: !off("freeze"),
            shake: !off("shake"),
          });
          redraw();
        },
        async warm() {
          // The swing on its way, the impact with its plates and sparks, the way out: every material, glow on.
          const keep = { ...now };
          for (const t of [150, 382, 600]) {
            Object.assign(now, { t, mode: "hit", echo: true, glow: true, burst: true, freeze: true, shake: false });
            redraw();
          }
          Object.assign(now, keep);
          pose();
        },
        dispose() {},
      });

      // ---- The room's own controls: the ink, the impact drawing, the paint pad.
      const head = (text: string) => ctx.panel.appendChild(Object.assign(document.createElement("strong"), { className: "vx-head", textContent: text }));
      const note = (text: string) => ctx.panel.appendChild(Object.assign(document.createElement("em"), { className: "vx-note", textContent: text }));
      /** A small picture on a button: the ink's mask, an impact drawing. */
      const thumb = (b: HTMLElement, w: number, h: number) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        b.classList.add("vx-thumb");
        b.prepend(c);
        return c.getContext("2d")!;
      };
      head("Nét cọ");
      const thumbs = new Map<string, CanvasRenderingContext2D>();
      const inks = brushes.map((name, i) => {
        const b = ctx.command("room.brush", INKS[i][0], () => choose(name), INKS[i][1]);
        b.dataset.brush = name;
        thumbs.set(name, thumb(b, 320, 80));
        return b;
      });
      const sketch = (name: string) => {
        const g = thumbs.get(name)!;
        g.clearRect(0, 0, 320, 80);
        g.drawImage(set.maps[name].image as HTMLCanvasElement, 0, 0, 320, 80);
      };
      brushes.forEach(sketch);
      const tip = note("");
      head("Hình va chạm");
      const tileThumbs: CanvasRenderingContext2D[] = [];
      tiles = Array.from({ length: 8 }, (_, i) => {
        // The middle of the drawing's two frames: 30 drawings a second on a clock of 60.
        const b = ctx.command(
          "room.tile",
          String(i + 1),
          () => {
            ctx.outcome("hit");
            ctx.layer("burst", true);
            ctx.seek((CONTACT / 1000) * FPS + 1 + i * 2);
          },
          "Tới hình va chạm thứ " + (i + 1) + ", đòn trúng",
        );
        tileThumbs.push(thumb(b, 128, 128));
        return b;
      });
      const drawings = () =>
        tileThumbs.forEach((g, i) => {
          g.clearRect(0, 0, 128, 128);
          for (const name of ["rings", "cuts"]) g.drawImage(set.maps[name].image as HTMLCanvasElement, (i % 4) * 256, Math.floor(i / 4) * 256, 256, 256, 0, 0, 128, 128);
        });
      drawings();
      note("Chọn một ô để xem cú đánh ở 30 hình/giây. Tắt quầng sáng và vệt phụ để so sánh đường nét tại cùng thời điểm.");
      // The pad paints the ink shown, or one of the two sheets of eight drawings (4 x 2 cells, top left first).
      const sheets = SHEETS.map(([name, label]) => {
        const b = ctx.command("room.sheet", label, () => onPad(name, label.slice(3)), "Đặt tấm tám hình va chạm lên bảng vẽ: bốn cột, hai hàng, ô trên trái là hình 1");
        b.dataset.sheet = name;
        return b;
      });
      let painted = brush;
      const board = (pad = paintPad(ctx, {
        changed() {
          set.maps[painted].needsUpdate = true;
          if (thumbs.has(painted)) sketch(painted);
          else drawings();
          redraw();
        },
      }));
      ctx.panel.append(board.root);
      note("Vẽ thẳng lên mặt nạ của nét đang chọn: trái là đuôi, phải là mũi. Vệt chém đổi theo từng nét vẽ.");
      function onPad(name: string, label: string) {
        painted = name;
        sheets.forEach((b) => mark(b, b.dataset.sheet === name));
        board.attach({ canvas: set.maps[name].image as HTMLCanvasElement, erase: "clear", file: `net-chem-${name}.png`, name: label });
      }
      lit = -2;
      function choose(name: string) {
        brush = name;
        const i = brushes.indexOf(name);
        inks.forEach((b, j) => mark(b, j === i));
        tip.textContent = INKS[i][1];
        onPad(name, INKS[i][0]);
        redraw();
      }
      choose(brush);

      unmount = () => {
        board.dispose();
        fx.dispose();
        set.dispose();
        stars.dispose();
        starMat.dispose();
        for (const r of rings) {
          r.geometry.dispose();
          r.material.dispose();
        }
        crystal.geometry.dispose();
        crystal.material.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      pad = null;
    },
    sources: () => (source ? [source] : []),
    state: (): BrushState => ({ brush }),
    pad: () => pad?.info() ?? null,
  };
}
