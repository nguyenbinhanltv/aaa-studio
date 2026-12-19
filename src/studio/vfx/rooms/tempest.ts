// The library's Thiên Lôi room (STUDIO_PLAN_V2.md loop V7): the skill's tempest-lab.mjs rebuilt as a room description.
// One source, lib:tempest, 2.5 s at 60 frames a second: charge, leader at 0.93 s, contact at 1.2 s, recovery from
// 1.86 s. The five studies 09-13 are its layers, "Xác nhận trúng" is the outcome (hit or miss) and "Giảm chuyển động"
// the room's own switch. The stage is tempest-lab.mjs's own; ultimate() and its ripple pass are tempest.mjs, moved
// byte for byte into src/vfxlib/: the pass sits in the room's composer between the scene and the bloom, as in the lab.
// The library's pages: .agents/skills/aaa-combat-vfx/references/tempest.md.
import * as T from "three";
import { random } from "../../../vfxlib/textures.mjs";
import { ultimate } from "../../../vfxlib/tempest.mjs";
import { stageSource } from "../adapters/stage";
import type { LabHost } from "../labhost";
import type { EffectSource } from "../source";

const FPS = 60,
  SECONDS = 2.5,
  LEADER = 0.93,
  CONTACT = 1.2,
  RECOVER = 1.86,
  // The frame the lab opened on, in seconds.
  OPENING = 1.36;
// The lab's five buttons with their hints, in the order of ultimate()'s `layers`.
const LAYERS = [
  { id: "flow", name: "09 Dòng hạt", hint: "Chú ý hướng của hạt khi đổi độ cao. Tua lại cùng một mốc để kiểm tra đường xoắn." },
  { id: "bolt", name: "10 Sét phân nhánh", hint: "Ở 1.100 ms, so điểm bắt đầu của nhánh với thân sét. Từ 1.200 ms, đổi sang trượt để kiểm tra phản hồi." },
  { id: "ripple", name: "11 Sóng biến dạng", hint: "Quan sát các cánh hoa bên trong ấn từ 1.250 đến 1.650 ms. Sóng chỉ chạy khi trúng và khi không bật giảm chuyển động." },
  { id: "sigil", name: "12 Ấn mặt đất", hint: "Vòng vàng ngoài giữ nguyên bán kính. Vành sáng bên trong thể hiện thời gian tích điện." },
  { id: "cinema", name: "13 Tuyệt kỹ điện ảnh", hint: "So góc máy lúc 1.180 và 1.640 ms. Bật giảm chuyển động để giữ máy cố định." },
];
/** A note's state: whether motion is reduced. */
export interface TempestState {
  reduce: boolean;
}

export function tempestRoom(): LabHost {
  let source: EffectSource | null = null;
  let unmount = () => {};
  let reduce = false;
  return {
    id: "tempest",
    title: "Thiên Lôi",
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 37;
      camera.near = 0.1;
      camera.far = 100;
      const fx = ultimate();
      // three.js orders transparent objects by the centre of their bounding sphere, and an InstancedMesh keeps
      // the sphere of the first frame it is drawn in. The lab opened at 1360 ms, so its flow kept that frame's
      // sphere. The room takes the same one before it draws anything: with the sphere of another frame the flow
      // is drawn in another order against the bolt, and from about 1050 to 1210 ms a few pixels at the bolt's tip
      // differ from the lab (92 of 1200 x 675 at 1050 ms; tests/vfx-rooms-frozen.mjs).
      fx.seek(OPENING, camera, 1, { hit: true });
      fx.group.traverse((o) => (o as T.InstancedMesh).isInstancedMesh && (o as T.InstancedMesh).computeBoundingSphere());
      const scene = new T.Scene();
      scene.background = new T.Color(0x0b0921);
      scene.fog = new T.FogExp2(0x211d47, 0.045);
      const rng = random(75),
        stars = new T.BufferGeometry();
      stars.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 2400 }, () => [(rng() - 0.5) * 46, rng() * 13, -rng() * 16 - 3]).flat(), 3));
      const starMat = new T.PointsMaterial({ color: 0xcac4ff, size: 0.023 });
      scene.add(new T.Points(stars, starMat));
      const solids: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
      function solid(g: T.BufferGeometry, color: number, x: number, y: number, z: number) {
        const o = new T.Mesh(g, new T.MeshBasicMaterial({ color }));
        scene.add(o);
        o.position.set(x, y, z);
        solids.push(o);
        return o;
      }
      // The lab's set, in its order: the random numbers are drawn one after another.
      solid(new T.CircleGeometry(32, 96), 0x08081a, 0, 0, 0).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 70; i++) {
        const h = rng() * 8,
          x = rng() * 44 - 22;
        solid(new T.ConeGeometry(1 + rng() * 3, h, 5), 0x100f27, x, h / 2, -11 - rng() * 9);
      }
      for (const side of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const x = side * (5.5 + i * 0.65),
            z = -1 - i * 1.6,
            h = 1.6 + rng() * 5;
          solid(new T.BoxGeometry(0.59, h, 0.64), 0x09061a, x, h / 2, z);
          solid(new T.BoxGeometry(0.62, 0.055, 0.68), 0xffba63, x, h * 0.85, z);
          solid(new T.BoxGeometry(0.025, h * 0.55, 0.04), 0x9884ed, x, h * 0.5, z + 0.32);
          solid(new T.OctahedronGeometry(0.19), 0xffcc76, x, h + 0.4, z).scale.y = 2;
        }
      scene.add(fx.group);

      const saved = (ctx.initial as Partial<TempestState> | undefined)?.reduce;
      reduce = typeof saved === "boolean" ? saved : matchMedia("(prefers-reduced-motion: reduce)").matches;
      const now = { t: 1.36, hit: true, layers: [true, true, true, true, true] };
      const phase = document.createElement("strong");
      phase.className = "vx-head";
      let said = "";
      // tempest-lab.mjs render(), with the page's controls as plain values.
      function pose() {
        fx.seek(now.t, camera, camera.aspect, { hit: now.hit, motion: !reduce, layers: now.layers, controlCamera: true });
        const name = now.t < LEADER ? "Tích điện" : now.t < CONTACT ? "Dẫn sét" : now.t < RECOVER && now.hit ? "Phóng điện" : "Thu hồi";
        if (name !== said) phase.textContent = "Giai đoạn: " + (said = name);
      }
      const redraw = () => {
        pose();
        view.draw();
      };
      view.set({ scene, pass: fx.pass, bloom: { strength: 0.38, radius: 0.3, threshold: 0.55 }, resize: pose });
      source = stageSource({
        id: "lib:tempest",
        name: "Thiên Lôi",
        fps: FPS,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss"],
        markers: [
          { at: LEADER, kind: "leader" },
          { at: CONTACT, kind: "impact" },
          { at: RECOVER, kind: "recover" },
        ],
        layers: () => LAYERS,
        draw(at, s, off) {
          now.t = Math.min(Math.max(0, at), SECONDS);
          now.hit = s.outcome !== "miss";
          now.layers = LAYERS.map((l) => !off(l.id));
          redraw();
        },
        async warm() {
          // The charge, the leader, the discharge with its ripple pass, the recovery: every material and the pass.
          const keep = { ...now },
            was = reduce;
          reduce = false;
          for (const t of [0.5, 1.05, 1.3, 1.5, 2]) {
            Object.assign(now, { t, hit: true, layers: [true, true, true, true, true] });
            redraw();
          }
          reduce = was;
          Object.assign(now, keep);
          pose();
        },
        dispose() {},
      });

      ctx.panel.append(phase);
      ctx.toggle(
        "room.motion",
        "Giảm chuyển động",
        reduce,
        (on) => {
          reduce = on;
          redraw();
        },
        "Giữ máy quay cố định, dừng vòng xoay và bỏ sóng biến dạng; hạt và sét vẫn chạy",
      );
      const tip = document.createElement("em");
      tip.className = "vx-note";
      tip.textContent = "Bật tắt từng lớp 09-13 ở trên. Kéo thanh thời gian qua mốc 1.200 ms để so sánh lúc tích điện và phóng điện.";
      ctx.panel.append(tip);
      unmount = () => {
        fx.dispose();
        stars.dispose();
        starMat.dispose();
        for (const o of solids) {
          o.geometry.dispose();
          o.material.dispose();
        }
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
    },
    sources: () => (source ? [source] : []),
    state: (): TempestState => ({ reduce }),
  };
}
