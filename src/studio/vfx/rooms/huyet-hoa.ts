import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createHuyetHoa, presets } from "../../../../huyet-hoa";
import { stageSource } from "../adapters/stage";
import type { LabHost } from "../labhost";
import type { EffectSource } from "../source";

const names: Record<string, string> = {
  crescent: "Trăng khuyết", lances: "Thương máu", vortex: "Xoáy đỏ", rose: "Huyết Hoa",
  wings: "Đôi cánh", spiral: "Xoắn ốc", rift: "Khe nứt", eclipse: "Nhật thực",
  arrival: "Giáng lâm", ember: "Tàn lửa",
};

export function huyetHoaRoom(): LabHost {
  let sources: EffectSource[] = [];
  let close = () => {};
  let state: () => unknown = () => null;
  return {
    id: "huyet-hoa", title: "Huyết Hoa", sources: () => sources,
    state: () => state(), unmount: () => close(),
    async mount(_, ctx) {
      const { view } = ctx;
      const { camera, canvas } = view;
      const fx = createHuyetHoa({ lightning: true, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
      const scene = new T.Scene();
      scene.background = new T.Color(0x080611);
      const floor = new T.GridHelper(16, 32, 0x573245, 0x241a2b);
      floor.position.y = -.015;
      scene.add(floor, fx.group);
      const controls = new OrbitControls(camera, canvas);
      controls.minDistance = 2;
      controls.maxDistance = 22;
      const home = () => {
        camera.position.set(0, 3.35, 8.1 * Math.max(1, 1.5 / camera.aspect));
        controls.target.set(0, 1.25, 0);
        controls.update();
      };
      camera.fov = 36;
      const bloom = { strength: .32, radius: .48, threshold: .83, on: true };
      view.set({ scene, bloom });
      const saved = (ctx.initial as {camera?: number[]})?.camera;
      if (saved?.length === 6 && saved.every(Number.isFinite)) {
        camera.position.fromArray(saved);
        controls.target.fromArray(saved, 3);
        controls.update();
      } else home();
      controls.addEventListener("change", view.draw);
      state = () => ({ camera: [...camera.position.toArray(), ...controls.target.toArray()] });
      const peak = () => fx.preset ? fx.preset.peak - fx.preset.start : 0;
      ctx.command("room.rose.peak", "Khung chính", () => ctx.seek(peak()));
      ctx.command("room.rose.reset", "Góc gốc", home);
      // All ten scores share one set of stroke, particle and material buffers.
      sources = presets.map(({ id, peak, start, duration }) => stageSource({
        id: "lib:huyet-hoa:" + id, name: names[id], fps: 60, seconds: duration,
        loop: true, outcomes: ["hit"], markers: [{ at: (peak - start) / 60, kind: "impact" }],
        layers: () => [{ id: "glow", name: "Quầng sáng" }, { id: "grid", name: "Lưới sàn" }],
        draw(t, _state, off) {
          if (fx.preset?.id !== id) fx.play(id);
          fx.seek(t);
          floor.visible = !off("grid");
          bloom.on = !off("glow");
          view.draw();
        },
        async warm() {
          fx.play(id);
          fx.seek((peak - start) / 60);
          view.draw();
        },
        dispose() {},
      }));
      close = () => {
        controls.removeEventListener("change", view.draw);
        controls.dispose();
        fx.dispose();
        floor.dispose();
      };
    },
  };
}
