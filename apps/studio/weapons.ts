// Studio weapon stand (step 7): a weapon standing point up on its own spot
// well away from the arena, for the studio camera to circle. "In hand" is the
// character item with a move that uses it. Xuyên Vũ is built from its own model. The others are
// copied from the game's scene (Qingxiao's spirit jian from her sword rig,
// packages/animation/sword-rig.ts, and the great sword of her R from packages/vfx/tsvk/heaven.ts, plan B1).
// The old jian, small sword and scythe left the list on 2026-12-18, the red chain
// blade on 2026-12-20 (R0). Studio v2 A1: its light is the fixed rig's "stand" (packages/core/lights.ts), and each weapon is built
// once and kept, so showing one links no shader program.
import * as T from "three";
import { xuyenVu } from "../../projects/studio-demo/content/weapons/xuyen-vu";
import { TA_HOI_YEN } from "../../projects/studio-demo/content/characters/ta-hoi-yen";

export interface Weapon {
  id: string;
  name: string;
  sub: string;
  owner?: string;
  /** Where to see it in hand: a character item and one of its VFX entries. */
  hand?: [item: string, fx: string, label: string];
}
/** Where a weapon comes from in the scene, and how it stands: its game scale, and turned over when its point is down. */
interface Source {
  name: string;
  scale?: [number, number, number];
  flip: boolean;
  /** Its own shader: shown whole (gain 1), on a copy of the material, so the game's state never hides it. */
  shader?: boolean;
}
const SOURCES: Record<string, Source> = {
  // Point up in its own space; the rig draws it at this scale.
  jian: { name: "Xiao spirit jian", scale: [3, 2.62, 3], flip: false, shader: true },
  // Tip at y = 0, hilt up; the R plants it at this scale.
  heaven: { name: "Thiên Sương đại kiếm", scale: [1.47, 10.3, 1.47], flip: true, shader: true },
};
export const WEAPONS: Weapon[] = [
  { id: "jian", name: "Kiếm linh", sub: "Qingxiao · kiếm cầm tay", hand: ["qing", "chain", "Trên tay Qingxiao"] },
  { id: "heaven", name: "Đại kiếm Thiên Sương", sub: "Qingxiao · chiêu R", hand: ["qing", "R", "Trong chiêu R"] },
  { id: "xuyen-vu", name: "Xuyên Vũ", sub: TA_HOI_YEN.name + " · katana", owner: TA_HOI_YEN.id },
];

/** The stand: one weapon at a time at `at`, lifted clear of the floor. `key` is the light rig's "stand" light
 *  (packages/core/lights.ts): in the scene from before the warm-up, 0 while the stand is empty and 2.2 while it shows one. */
export function weaponStand(scene: T.Scene, key: T.Light) {
  const at = new T.Vector3(0, 0, 70);
  const holder = new T.Group();
  holder.name = "studio_weapon";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const size = { tall: 1, hilt: 0.5, center: 0.5, wide: 0.5 };
  const p = new T.Vector3();
  // Each weapon is built once and kept, hidden, with its measures: showing it again (or after warm()) makes nothing new.
  const built = new Map<string, { stand: T.Group; size: typeof size }>();
  let shown = "";

  function displayModel(w: Weapon) {
    if (w.id === "xuyen-vu") {
      const { sword, saya } = xuyenVu();
      // Align their tips. Leave the silk tie clear of the open throat.
      saya.position.x = .125;
      const pair = new T.Group();
      pair.add(sword, saya);
      return pair;
    }
    const from = SOURCES[w.id],
      source = from && scene.getObjectByName(from.name);
    if (!(source instanceof T.Mesh)) return null;
    let material = source.material as T.Material;
    if (from.shader && material instanceof T.ShaderMaterial) {
      // The same shader source: three reuses the program, nothing compiles.
      material = material.clone();
      if ((material as T.ShaderMaterial).uniforms.gain) (material as T.ShaderMaterial).uniforms.gain.value = 1;
    }
    const piece = new T.Mesh(source.geometry, material);
    if (from.scale) piece.scale.set(...from.scale);
    const turn = new T.Group();
    if (from.flip) turn.rotation.z = Math.PI;
    turn.add(piece);
    return turn;
  }

  function build(w: Weapon) {
    const have = built.get(w.id);
    if (have) return have;
    const turn = displayModel(w);
    if (!turn) return null;
    const box = new T.Box3();
    const stand = new T.Group();
    stand.add(turn);
    holder.add(stand);
    holder.updateMatrixWorld(true);
    box.setFromObject(turn);
    // Sit it 0.3 m above the ground, centred on the spot.
    box.getCenter(p);
    // The holder is at `at`, unturned: a world shift is a local one.
    stand.position.set(at.x - p.x, at.y + 0.3 - box.min.y, at.z - p.z);
    holder.updateMatrixWorld(true);
    box.setFromObject(turn);
    const entry = {
      stand,
      // Heights above the stand's foot.
      size: {
        tall: box.max.y - at.y + 0.05,
        wide: Math.max(0.5, box.max.x - box.min.x),
        center: (box.min.y + box.max.y) / 2 - at.y,
        // Close-up: the grip end (the lower third of a point-up blade).
        hilt: box.min.y - at.y + (box.max.y - box.min.y) * 0.22,
      },
    };
    built.set(w.id, entry);
    return entry;
  }

  function show(w: Weapon | null) {
    holder.visible = false;
    for (const b of built.values()) b.stand.visible = false;
    const entry = w && build(w);
    shown = entry ? w.id : "";
    key.intensity = entry ? 2.2 : 0;
    if (!entry) return size;
    entry.stand.visible = true;
    Object.assign(size, entry.size);
    holder.visible = true;
    return size;
  }
  /** Build every weapon hidden, for the Studio's compile before the first show (apps/studio/arenas/index.ts warm()). */
  function warm() {
    for (const w of WEAPONS) {
      const entry = build(w);
      if (entry && w.id !== shown) entry.stand.visible = false;
    }
    return holder;
  }
  /** Move the stand to another height. */
  function lift(y: number) {
    at.y = y;
    holder.position.y = y;
  }
  return { at, size, show, holder, lift, warm };
}
