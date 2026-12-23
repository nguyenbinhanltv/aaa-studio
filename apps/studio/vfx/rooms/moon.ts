// The library's Nguyệt Môn room (docs/roadmap.md loop V8): the skill's moon-lab.mjs rebuilt as a room description.
// One source, lib:moon, 3.2 s at 60 frames a second: the gate opens, the cut from 0.96 s, contact at 1.48 s, the smoke,
// the recovery. The ten studies 21-30 are its layers, "Trúng đòn" is the outcome (hit or miss) and "Khóa máy" the
// room's own switch. moonStage(renderer) takes the room's renderer: the moon gate draws its world into a target with
// it and the embers (23) are simulated on it, 30 steps a second. The source stays pure, as the room can draw any
// moment from the time alone, but the embers are resimulated: going back resets them and steps them forward again, so
// their layer is marked "mô phỏng lại". Without EXT_color_buffer_float the embers are off, as in the lab.
// The trail's RGB mask is painted one channel at a time on the paint pad (paintpad.ts); the scarf's vertex animation
// and the camera keys are written out as JSON as the lab did.
// The stage is moon-lab.mjs's own; moon-stage.mjs, moon-motion.mjs and moon-field.mjs moved byte for byte into
// packages/vfx/library/. The library's pages: .agents/skills/aaa-combat-vfx/references/moon.md.
import { int, t } from "../../lang";
import * as T from "three";
import { moonStage } from "../../../../packages/vfx/library/moon-stage.mjs";
import { defaultShot } from "../../../../packages/vfx/library/moon-motion.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { h } from "../../ui/dom";
import { paintPad, type PaintPad } from "../paintpad";
import { download, settle, type LabHost } from "../labhost";
import type { EffectSource } from "../source";
import { libName } from "./names";

const FPS = 60,
  SECONDS = 3.2,
  STRIKE = 0.96,
  CONTACT = 1.48,
  RECOVER = 2.28,
  // The moment the lab opened on, in seconds.
  OPENING = 1.52;
// The lab's ten buttons with their hints, in the order of moonStage()'s `layers`.
const LAYERS = [
  { id: "mask", name: t("RGB mask"), hint: t("Draw on the mask at 1,420 ms. Turn this layer off to compare with a flat band of colour. Needs the Blade trail layer on.") },
  { id: "scarf", name: t("VAT scarf"), hint: t("Watch the red scarf. Turn this layer off to hold the first row of data.") },
  { id: "embers", name: t("GPU particles"), hint: t("Scrub back to work the paths out again from the first seed."), resim: true },
  { id: "rays", name: t("Light rays"), hint: t("Watch the moonlight on the layers of mountains with the Moon gate layer on.") },
  { id: "burst", name: t("Blast and smoke"), hint: t("Compare the flash at 1,520 ms with the smoke at 1,920 ms.") },
  { id: "trail", name: t("Blade trail"), hint: t("The trail joins where the hilt and tip were in the last 520 ms.") },
  { id: "echoes", name: t("Afterimages"), hint: t("At 1,420 ms, compare the three earlier poses with the figure now.") },
  { id: "gate", name: t("Moon gate"), hint: t("The gate shows a mountain scene of its own, its layers moving at different speeds.") },
  { id: "grass", name: t("Grass that answers"), hint: t("At 1,920 ms, watch the grass bend and light up at the front of the wave.") },
  { id: "camera", name: t("Camera"), hint: t("Compare the camera at the charge and at the draw of the sword. Unlock the camera to see it move.") },
];
// The lab's five moments.
const MOMENTS: [string, number][] = [
  [t("Gate opens"), 810],
  [t("Sword drawn"), 1420],
  [t("Landing"), 1520],
  [t("Smoke spreads"), 1920],
  [t("Recover"), 2630],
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
    title: "Nguyệt Môn", // words: name
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 37;
      camera.near = 0.1;
      camera.far = 80;
      const fx = moonStage(view.gl);
      const scene = new T.Scene();
      scene.add(fx.root, new T.HemisphereLight(0xfff5df, 0x7f95ff, 1.6));
      const key = new T.DirectionalLight(0xffdbb8, 2.5);
      key.position.set(3, 6, 4);
      scene.add(key);
      // The shared stage, where the lab had its floor and stars (Studio v3 N2).
      ctx.stage.dress(scene, { lab: "moon" });

      const saved = ctx.initial as Partial<MoonState> | undefined;
      look.fixed = typeof saved?.fixed === "boolean" ? saved.fixed : matchMedia("(prefers-reduced-motion: reduce)").matches;
      look.keys = keysOf(saved?.keys);
      // Without the GPU embers their layer is not offered, as the lab disabled its button.
      const offered = fx.gpu ? LAYERS : LAYERS.filter((l) => l.id !== "embers");
      const now = { t: OPENING, hit: true, layers: Array<boolean>(10).fill(true) };
      const phase = document.createElement("strong");
      phase.className = "vx-head";
      phase.dataset.hook = "room-head";
      let said = "";
      // moon-lab.mjs draw(), with the page's controls as plain values.
      function pose() {
        const q = fx.seek(now.t, { hit: now.hit, camera, keys: look.keys, aspect: camera.aspect, layers: now.layers, motion: !look.fixed });
        if (q.phase !== said) phase.textContent = t("Phase: {said}", { said: libName((said = q.phase)) });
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
        name: "Nguyệt Môn", // words: name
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
      const note = (text: string) => ctx.panel.appendChild(h("em", { class: "vx-note", data: { hook: "room-note" } }, text));
      ctx.panel.append(phase);
      for (const [label, ms] of MOMENTS) ctx.command("room.moment", label, () => ctx.seek((ms / 1000) * FPS), t("Go to {ms} ms", { ms }));
      ctx.toggle(
        "room.motion",
        t("Lock the camera"),
        look.fixed,
        (on) => {
          look.fixed = on;
          redraw();
        },
        t("Keep the camera on a fixed view; the Camera layer does not run"),
      );
      ctx.command(
        "room.vat",
        t("Download the VAT"),
        () => {
          const { data, width, height } = fx.vat.image as { data: Float32Array; width: number; height: number };
          const json = { width, height, fps: 36, format: "RGBA32F", space: "local", layout: "frame-major", geometry: "PlaneGeometry(2.24,.32,44,5).translate(-1.12,0,0)", data: Array.from(data) };
          download("scarf-vat.json", new Blob([JSON.stringify(json)], { type: "application/json" }));
        },
        t("Save the scarf's vertex animation (48 frames, 36 a second) as a JSON file"),
      );
      note(fx.gpu ? t("1,024 GPU particles · 30 steps a second") : t("EXT_color_buffer_float is missing. The GPU particles are off."));
      // What one uses less folds: the panel was 1.6 times as long as its view.
      ctx.fold("mask", t("RGB mask"));
      const board = (pad = paintPad(ctx, {
        changed() {
          fx.map.needsUpdate = true;
          redraw();
        },
        size: 11,
        channels: [t("R · Body"), t("G · Fire"), t("B · Core")],
      }));
      board.attach({ canvas: fx.map.image as HTMLCanvasElement, erase: "black", ink: "rgb", file: "moon-mask.png", name: t("RGB mask") });
      ctx.panel.append(board.root);
      note(t("Draw one colour channel at a time: the blade trail reads the mask while the RGB mask layer is on. Go to 1,420 ms to see it."));
      ctx.fold("camera", t("Camera keys"));
      let at = 1;
      const focus = () => {
        fov.set(look.keys[at][1]);
        ctx.seek(look.keys[at][0] * FPS);
      };
      ctx.choice(
        "room.key",
        t("Camera key"),
        look.keys.map((k, i) => ({ value: String(i), label: int(Math.round(k[0] * 1000)) + " ms" })),
        String(at),
        (v) => {
          at = +v;
          focus();
        },
        t("The camera key whose vertical angle you edit; the timeline goes to that key"),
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
        t("The vertical angle (degrees) at the chosen key. Turn the Camera layer on and unlock the camera to see it move between the keys."),
      );
      ctx.command(
        "room.track",
        t("Download the camera"),
        () => download("moon-shot.json", new Blob([JSON.stringify({ columns: ["seconds", "fovDegrees", "x", "y"], keys: look.keys })], { type: "application/json" })),
        t("Save the camera keys as a JSON file"),
      );

      unmount = () => {
        board.dispose();
        fx.dispose();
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
