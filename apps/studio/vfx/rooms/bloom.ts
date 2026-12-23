// The library's Tứ Linh room (docs/roadmap.md loop V7): the skill's bloom-lab.mjs rebuilt as a room description.
// One source, lib:bloom, 2.8 s at 60 frames a second: the gathering, the seal opening at 1.12 s, the fade from
// 1.88 s. The seven studies 14-20 are its layers, "Xác nhận trúng" is the outcome (hit or miss); the element, the
// dissolve threshold and the fixed camera are the room's own controls. The mantle's dissolve reads a mask the paint
// pad (paintpad.ts) paints on: the mask's canvas is the texture's image, as in the lab.
// The stage is bloom-lab.mjs's own; regalia() and its grading pass are bloom-stage.mjs and bloom.mjs, moved byte
// for byte into packages/vfx/library/. The pass sits after the bloom and the renderer tone-maps with ACES, as in the lab.
// A note keeps the element, the threshold and the camera switch, not what was painted.
// The library's pages: .agents/skills/aaa-combat-vfx/references/bloom.md.
import { t } from "../../lang";
import * as T from "three";
import { ink, palettes, type Element } from "../../../../packages/vfx/library/bloom.mjs";
import { regalia } from "../../../../packages/vfx/library/bloom-stage.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { h } from "../../ui/dom";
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
  { id: "warp", name: t("Deformation"), hint: t("Compare the curve and depth of the 12 strips with deformation off.") },
  { id: "dissolve", name: t("Dissolve"), hint: t("Go to 2,200 ms, then change the threshold to see the dissolving edge.") },
  { id: "motes", name: t("Element particles"), hint: t("Compare rising embers, falling drops, crystals and twisting streaks of wind.") },
  { id: "aura", name: t("Aura"), hint: t("Watch the line of light go from the hem of the robe to the top of the head.") },
  { id: "fracture", name: t("Broken ground"), hint: t("Change to a miss to keep the ring of stone whole.") },
  { id: "grade", name: t("Colour grade"), hint: t("Compare the colours of the shadows and the lights. Bloom still runs with the grade off.") },
  { id: "camera", name: t("Camera"), hint: t("Go from 900 to 1,600 ms to see the camera push in and come back.") },
];
const ELEMENTS = Object.keys(palettes) as Element[];
const NAMES = [t("Fire"), t("Water"), t("Ice"), t("Wind")];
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
    title: "Tứ Linh", // words: name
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
      // The shared stage, where the lab had its fog, stars, metal floor and rings (Studio v3 N2).
      ctx.stage.dress(scene, { lab: "bloom" });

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
        name: "Tứ Linh", // words: name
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
      const note = (text: string) => ctx.panel.appendChild(h("em", { class: "vx-note", data: { hook: "room-note" } }, text));
      const elements = ELEMENTS.map((name, i) => {
        const b = ctx.command(
          "room.element",
          NAMES[i],
          () => {
            look.element = name;
            elements.forEach((e, j) => mark(e, j === i));
            redraw();
          },
          t("The element of the robe, particles and aura"),
        );
        b.dataset.element = name;
        mark(b, name === look.element);
        return b;
      });
      ctx.toggle(
        "room.motion",
        t("Fixed camera and figure"),
        look.fixed,
        (on) => {
          look.fixed = on;
          redraw();
        },
        t("The camera does not push in and the figure does not rise"),
      );
      ctx.slider(
        "room.cut",
        t("Dissolve threshold"),
        { min: -25, max: 78, value: look.cut },
        (v) => {
          look.cut = v;
          redraw();
        },
        t("Added to the robe's dissolve threshold (percent); not used with the Dissolve layer off"),
      );
      note(t("0 ms Charge · 1,120 ms Seal opens · 1,880 ms Dissolve."));
      ctx.fold("mask", t("Brush mask"));
      const board = (pad = paintPad(ctx, {
        changed() {
          texture.needsUpdate = true;
          redraw();
        },
      }));
      board.attach({ canvas: texture.image as HTMLCanvasElement, erase: "black", file: "vesper-mask.png", name: t("Brush mask") });
      ctx.panel.append(board.root);
      note(t("Draw straight on the mask. Bright strokes last longer while the robe dissolves. Go to 2,200 ms to see what is left."));

      unmount = () => {
        board.dispose();
        fx.dispose();
        texture.dispose();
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
