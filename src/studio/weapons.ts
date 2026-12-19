// Studio weapon stand (step 7): a weapon standing point up on its own spot
// well away from the arena, for the studio camera to circle. "In hand" is the
// character item with a move that uses it. None has a file of its own: each is
// copied from the game's scene (Rin's blade from her hand; Qingxiao's spirit jian
// from her sword rig, src/sword-rig.ts, and the great sword of her R from
// src/tsvk/heaven.ts, plan B1). The old jian, small sword and scythe left the list
// on 2026-12-18.
import * as T from "three";

export interface Weapon {
  id: string;
  name: string;
  sub: string;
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
  // Rin04's blade is a skinned chain of 16 links (W04_Mesh on the W04_Eclipse bones). Its geometry at rest is the
  // whole blade, straight, hilt up along Y.
  eclipse: { name: "W04_Mesh", flip: true },
  // Point up in its own space; the rig draws it at this scale.
  jian: { name: "Xiao spirit jian", scale: [3, 2.62, 3], flip: false, shader: true },
  // Tip at y = 0, hilt up; the R plants it at this scale.
  heaven: { name: "Thiên Sương đại kiếm", scale: [1.47, 10.3, 1.47], flip: true, shader: true },
};
export const WEAPONS: Weapon[] = [
  {id:"eclipse",name:"Xích Kiếm",sub:"Rin · Huyết Nhật Thực",hand:["rin","chain","Trên tay Rin"]},
  { id: "jian", name: "Kiếm linh", sub: "Qingxiao · kiếm cầm tay", hand: ["qing", "chain", "Trên tay Qingxiao"] },
  { id: "heaven", name: "Đại kiếm Thiên Sương", sub: "Qingxiao · chiêu R", hand: ["qing", "R", "Trong chiêu R"] },
];

/** The stand: one weapon at a time at `at`, lifted clear of the floor. */
export function weaponStand(scene: T.Scene) {
  const at = new T.Vector3(0, 0, 70);
  const holder = new T.Group();
  holder.name = "studio_weapon";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  // Its own light, so the steel reads away from the arena's lamps.
  const key = new T.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 3);
  holder.add(key, key.target);
  const size = { tall: 1, hilt: 0.5, center: 0.5, wide: 0.5 };
  const p = new T.Vector3();
  let copy: T.Material | null = null;

  function show(w: Weapon | null) {
    holder.visible = false;
    for (const c of [...holder.children]) if (c !== key && c !== key.target) holder.remove(c);
    // The copied shader material of the last one goes with it (the geometry is the game's).
    copy?.dispose();
    copy = null;
    if (!w) return size;
    // A plain mesh of the same geometry (and material, or a copy of it) stands here, point up.
    const from = SOURCES[w.id],
      source = from && scene.getObjectByName(from.name);
    if (!(source instanceof T.Mesh)) return size;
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
    // Heights above the stand's foot.
    size.tall = box.max.y - at.y + 0.05;
    size.wide = Math.max(0.5, box.max.x - box.min.x);
    size.center = (box.min.y + box.max.y) / 2 - at.y;
    // Close-up: the grip end (the lower third of a point-up blade).
    size.hilt = box.min.y - at.y + (box.max.y - box.min.y) * 0.22;
    piece.castShadow = false;
    if (material !== source.material) copy = material;
    holder.visible = true;
    return size;
  }
  /** Move the stand to another height. */
  function lift(y: number) {
    at.y = y;
    holder.position.y = y;
  }
  return { at, size, show, holder, lift };
}
