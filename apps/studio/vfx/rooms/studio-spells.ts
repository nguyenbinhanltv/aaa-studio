// The Studio's own room shares the spell factories and key frames of its six placeable cards.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { stageSource } from "../../../../packages/project-api/stage-source";
import { createFilm, createSpell } from "../../../../packages/vfx/spells/index.mjs";
import spells from "../../../../packages/vfx/spells/catalog.json";
import { t } from "../../lang";
import { shotOf } from "../shots";
import type { EffectSource } from "../source";
import type { LabHost } from "../labhost";

const FPS = 60;
type Spell = (typeof spells)[number];
type Cast = ReturnType<typeof createSpell>;
type View = { id: string; camera: number[] } | null;
const shot = (e: Spell) => shotOf({ ...e, seconds: e.frames / FPS });

export function studioSpellsRoom(): LabHost {
  let sources: EffectSource[] = [];
  let state = (): View => null;
  let unmount = () => {};
  return {
    id: "studio-spells",
    title: t("Celestial Arts"),
    async mount(_el, ctx) {
      const { view } = ctx;
      const { camera, gl } = view;
      const scene = new T.Scene();
      const stage = ctx.stage.dress(scene, { ground: -0.04 });
      const controls = new OrbitControls(camera, view.canvas);
      const film = createFilm(gl);
      const made = new Map<string, Cast>();
      const saved = ctx.initial as View;
      let current = spells[0],
        active: Cast | undefined,
        orbited = false,
        homing = false,
        glow = true;
      camera.fov = 42;
      camera.near = 0.07;
      camera.far = 1700;
      camera.updateProjectionMatrix();
      function home() {
        const [, h, distance, , yaw = 0, pitch = 0.2] = shot(current);
        homing = true;
        orbited = false;
        controls.target.set(0, h, 0);
        camera.position.setFromSphericalCoords(distance / Math.min(1, camera.aspect / 1.45), Math.PI / 2 - pitch, yaw).add(controls.target);
        controls.update();
        homing = false;
      }
      function onOrbit() {
        if (homing) return;
        orbited = true;
        view.draw();
      }
      controls.addEventListener("change", onOrbit);
      state = () => (orbited ? { id: current.id, camera: [...camera.position.toArray(), ...controls.target.toArray()] } : null);
      function show(e: Spell) {
        if (active && current === e) return active;
        active?.root.removeFromParent();
        current = e;
        const first = !made.has(e.id);
        active = made.get(e.id) ?? createSpell(e);
        made.set(e.id, active);
        scene.add(active.root);
        home();
        if (first && saved?.id === e.id && Array.isArray(saved.camera) && saved.camera.length === 6 && saved.camera.every(Number.isFinite)) {
          camera.position.fromArray(saved.camera);
          controls.target.fromArray(saved.camera, 3);
          controls.update();
          orbited = true;
        }
        return active;
      }
      unmount = () => {
        controls.removeEventListener("change", onOrbit);
        controls.dispose();
        for (const spell of made.values()) spell.dispose();
        made.clear();
        film.dispose();
      };
      view.set({
        draw: () => film.draw(scene, camera, active?.root, glow),
        resize() {
          if (!orbited) home();
        },
      });
      sources = spells.map((e) =>
        stageSource({
          id: "lib:studio-spells:" + e.id,
          name: shot(e)[0],
          fps: FPS,
          seconds: e.frames / FPS,
          loop: true,
          outcomes: ["hit", "cancel"],
          cancelAt: (e.markers.find((m) => m.kind === "accent")?.frame ?? 0) / FPS,
          markers: e.markers.map(({ frame, kind }) => ({ at: frame / FPS, kind })),
          layers: () => [
            { id: "glow", name: t("Glow") },
            { id: "particles", name: t("Secondary effects") },
            { id: "floor", name: t("Floor grid") },
          ],
          draw(seconds, settings, off) {
            const cast = show(e);
            glow = !off("glow");
            stage.floor(!off("floor"));
            cast.seek(seconds * FPS, { ...settings, core: off("particles") });
            view.draw();
          },
          async warm() {
            const cast = show(e);
            cast.seek(shot(e)[3] * FPS);
            await gl.compileAsync(cast.root, camera, scene);
          },
          // The room owns the casts, so switching moves does not discard a compiled spell.
          dispose() {},
        }),
      );
      ctx.command("room.hero", t("Key frame"), () => ctx.seek(Math.round(shot(current)[3] * FPS)));
      ctx.command("room.home", t("First view"), () => {
        home();
        view.draw();
      });
    },
    sources: () => sources,
    state: () => state(),
    unmount() {
      unmount();
      unmount = () => {};
      state = () => null;
      sources = [];
    },
  };
}
