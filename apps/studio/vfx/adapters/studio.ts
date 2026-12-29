// A Studio spell has one absolute frame clock in the library and on a character.
// Only the room needs its own glow pass. A placed spell draws through the scene's renderer.
import * as T from "three";
import { createFilm, createSpell } from "../../../../packages/vfx/spells/index.mjs";
import type { Placed, VendorEntry, VendorSource } from "./vendor";
import type { SeekState } from "../source";

type StudioEntry = Extract<VendorEntry, { from: "studio" }>;
const FPS = 60;

export function studioSource(
  entry: StudioEntry,
  scene: T.Scene,
  gl: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  redraw: () => void,
  placed?: Placed,
): VendorSource {
  const spell = createSpell(entry);
  scene.add(spell.root);
  let film: ReturnType<typeof createFilm> | undefined,
    shown = 0,
    empty = false,
    disposed = false;
  const settings: SeekState = { outcome: "hit", cancelAt: 0 };
  function pose(seconds: number) {
    if (disposed) throw Error("Disposed " + entry.id);
    spell.seek(seconds * FPS, settings);
    placed?.after(spell.root);
  }
  return {
    id: "vendor:" + entry.id,
    name: entry.name,
    origin: "library",
    stage: "room",
    scrub: "pure",
    fps: FPS,
    frames: entry.frames,
    duration: entry.frames / FPS,
    loop: true,
    root: spell.root,
    markers: entry.markers,
    outcomes: ["hit", "cancel"],
    cancelAt: entry.markers.find((m) => m.kind === "accent")?.frame,
    layers: () => [],
    setLayer() {},
    async warm() {
      const target = new T.WebGLRenderTarget(1, 1),
        was = gl.getRenderTarget();
      pose(entry.seconds * 0.4);
      try {
        let ready;
        try {
          gl.setRenderTarget(target);
          ready = gl.compileAsync(spell.root, camera, scene);
        } finally {
          gl.setRenderTarget(was);
        }
        await ready;
      } finally {
        target.dispose();
      }
      if (!disposed) redraw();
    },
    seek(frame, state) {
      shown = frame / FPS;
      settings.outcome = state.outcome === "cancel" ? "cancel" : "hit";
      settings.cancelAt = state.cancelAt;
      redraw();
    },
    render() {
      film ??= createFilm(gl);
      pose(shown);
      if (empty) spell.root.visible = false;
      film.draw(scene, camera, spell.root);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      spell.dispose();
      film?.dispose();
    },
    entry,
    pose,
    own: () => spell.root instanceof T.Object3D,
    blank(on) {
      empty = on;
    },
    seconds: () => shown,
  };
}
