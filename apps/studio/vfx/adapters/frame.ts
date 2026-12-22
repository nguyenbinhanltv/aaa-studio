// The skill's frame contract, create(T, opt) -> { root, frames, fps, markers, seek(frame, state), dispose }
// (.agents/skills/aaa-combat-vfx/references/frame-authoring.md), as an effect source. Pure: any frame, any order.
import { t } from "../../lang";
import type * as THREE from "three";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, Points, RingGeometry, Scene, ShaderMaterial } from "three";
import { create } from "../../../../packages/vfx/frame-sample.mjs";
import { check, type SeekReport } from "../../../../packages/vfx/seek.mjs";
import { layerSet, type EffectSource, type SeekState } from "../source";

type Factory = typeof create;
// The contract hands the effect the three.js namespace. Passing the namespace object itself would keep every export of
// three in the first chunk (no tree-shaking, +130 KB), so effects get the names they use: add one here when a new
// frame-contract source needs it.
const T = { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, Points, RingGeometry, Scene, ShaderMaterial } as unknown as typeof THREE;
const NAMES: Record<string, string> = { Mesh: t("Ring"), Points: t("Sparks"), LineSegments: t("Lines"), Sprite: t("Picture") };

/** One frame-contract effect. `make` builds a fresh instance (seekCheck builds its own). */
export function frameSource(id: string, name: string, make: Factory, opt: Parameters<Factory>[1] = {}): EffectSource & { seekCheck(): SeekReport } {
  const fx = make(T, opt);
  // Each child of the root is a layer: the sample has a ring (Mesh) and sparks (Points).
  const layers = layerSet(
    fx.root.children.map((c, i) => ({ id: c.name || `${c.type.toLowerCase()}-${i}`, name: c.name || NAMES[c.type] || c.type, nodes: () => [c] })),
  );
  let last: { frame: number; state: SeekState } = { frame: 0, state: { outcome: "hit", cancelAt: 0 } };
  const seek = (frame: number, state: SeekState) => {
    last = { frame, state };
    fx.seek(frame, state);
    layers.apply();
  };
  return {
    id,
    name,
    origin: "spec",
    stage: "scene",
    scrub: "pure",
    fps: fx.fps,
    frames: fx.frames,
    loop: false,
    root: fx.root,
    markers: fx.markers,
    outcomes: ["hit", "miss", "cancel"],
    layers: layers.layers,
    setLayer(l, on) {
      layers.set(l, on);
      seek(last.frame, last.state);
    },
    async warm(gl, camera, scene) {
      // Every layer drawn once on the main pass's own path, then back where it was: no program is linked later.
      const was = last;
      const all = fx.markers.length ? Math.max(...fx.markers.map((m) => m.frame)) + 4 : Math.floor(fx.frames / 2);
      fx.seek(all, { outcome: "hit", cancelAt: 0 });
      fx.root.traverse((o) => (o.visible = true));
      await gl.compileAsync(fx.root, camera, scene);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      seek(was.frame, was.state);
    },
    seek,
    dispose: () => fx.dispose(),
    seekCheck: () => check(T, () => make(T, opt)),
  };
}

export const sample = () => frameSource("spec:sample", t("Sample of the frame contract"), create, { impact: 40 });
