// The library's Nét chém room (docs/roadmap.md loop V7): the skill's brush-lab.mjs rebuilt as a room description.
// One source, lib:brush, 800 ms at 60 frames a second with the contact at 300 ms; the four inks and the eight impact
// drawings are the room's own buttons, the lab's checkboxes are the source's layers. The stage and the camera rule
// are brush-lab.mjs's own; the masks and the swing are the modules moved byte for byte into packages/vfx/library/.
// New in the Studio: the ink being shown can be painted on (paintpad.ts), since its canvas is the texture's image,
// and so can the two sheets of impact drawings; the pad's PNG export replaces the old test's mask export.
// A note keeps the ink chosen, not what was painted. The library's pages: .agents/skills/aaa-combat-vfx/references/brush.md.
import { t } from "../../lang";
import * as T from "three";
import { makeBrushSet, brushes } from "../../../../packages/vfx/library/brushes.mjs";
import { swing } from "../../../../packages/vfx/library/brush-fx.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { h } from "../../ui/dom";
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
  [t("Silk"), t("Silk keeps one unbroken curve. Watch the empty area between the body and the bright threads.")],
  [t("Brush"), t("The brush tip splits into branches, for a dry, sharp feel. Check that it stays clear when small.")],
  [t("Fire"), t("The tongues of flame are out of step, for a soft edge. Compare with the Shards stroke.")],
  [t("Shards"), t("The gaps between the shards make the direction clear. Try it with the second trails off.")],
];
const SHEETS = [
  ["cuts", t("Draw the slash sheet"), t("Slash sheet")],
  ["rings", t("Draw the ring sheet"), t("Ring sheet")],
];
const LAYERS = [
  { id: "echo", name: t("Second trails"), hint: t("Two trails that follow the main one.") },
  { id: "glow", name: t("Glow"), hint: t("Turn it off to compare the strokes without bloom.") },
  { id: "burst", name: t("Rays and rings"), hint: t("Eight impact drawings at 30 a second, and the sparks.") },
  { id: "freeze", name: t("Hold the trail 48 ms"), hint: t("The slash stands still for 48 ms on a hit.") },
  { id: "shake", name: t("Shake"), hint: t("The camera jolts sideways on a hit."), on: false },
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
    title: t("Slash Strokes"),
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 38;
      camera.near = 0.1;
      camera.far = 80;
      const scene = new T.Scene();
      const set = makeBrushSet(),
        fx = swing(set);
      scene.add(fx.group);
      // The shared stage, its floor where the lab's rings lay under the swing (Studio v3 N2).
      ctx.stage.dress(scene, { ground: -1.95, lab: "brush" });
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
        name: t("Slash Strokes"),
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
      const note = (text: string) => ctx.panel.appendChild(h("em", { class: "vx-note", data: { hook: "room-note" } }, text));
      /** A small picture on a button: the ink's mask, an impact drawing. */
      const thumb = (b: HTMLElement, w: number, h: number) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        b.classList.add("vx-thumb");
        b.prepend(c);
        return c.getContext("2d")!;
      };
      ctx.panel.append(h("strong", { class: "vx-head", data: { hook: "room-head" } }, t("Brush strokes")));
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
      // What one uses less folds: the panel was twice as long as its view.
      ctx.fold("drawings", t("Impact drawings"));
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
          t("Go to impact drawing {i}, on a hit", { i: i + 1 }),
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
      note(t("Choose a cell to see the hit at 30 drawings a second. Turn off the glow and second trails to compare the strokes at the same moment."));
      ctx.fold("mask", t("Slash mask"));
      // The pad paints the ink shown, or one of the two sheets of eight drawings (4 x 2 cells, top left first).
      const sheets = SHEETS.map(([name, label, sheet]) => {
        const b = ctx.command("room.sheet", label, () => onPad(name, sheet), t("Put the sheet of eight impact drawings on the drawing pad: four columns, two rows, the top left cell is drawing 1"));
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
      note(t("Draw straight on the mask of the chosen stroke: the left is the tail, the right is the tip. The slash changes with every stroke you draw."));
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
      // The other masks drawn on when the room was left show in the effect and the pictures too.
      for (const name of Object.keys(set.maps)) if (ctx.drawn.has(`net-chem-${name}.png`)) onPad(name, name);
      choose(brush);

      unmount = () => {
        board.dispose();
        fx.dispose();
        set.dispose();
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
