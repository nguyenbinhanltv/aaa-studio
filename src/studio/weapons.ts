// Studio weapon stand (step 7): a weapon standing point up on its own spot
// well away from the arena, for the studio camera to circle. "In hand" is the
// character item with a move that uses it. Rin's blade is the only weapon here
// (the jian, the small sword and the scythe left the list on 2026-12-18): it
// has no file of its own and is copied from her hand.
import * as T from "three";

export interface Weapon {
  id: string;
  name: string;
  sub: string;
  /** Where to see it in hand: a character item and one of its VFX entries. */
  hand?: [item: string, fx: string, label: string];
}
export const WEAPONS: Weapon[] = [
  {id:"eclipse",name:"Xích Kiếm",sub:"Rin · Huyết Nhật Thực",hand:["rin","chain","Trên tay Rin"]},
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

  function show(w: Weapon | null) {
    holder.visible = false;
    for (const c of [...holder.children]) if (c !== key && c !== key.target) holder.remove(c);
    if (!w) return size;
    // Rin04's blade is a skinned chain of 16 links (W04_Mesh on the W04_Eclipse bones). Its geometry at rest is the
    // whole blade, straight, hilt up along Y: a plain mesh of the same geometry and material stands here, point up.
    const source = scene.getObjectByName("W04_Mesh");
    if (!(source instanceof T.Mesh)) return size;
    const piece = new T.Mesh(source.geometry, source.material);
    const turn = new T.Group();
    turn.rotation.z = Math.PI;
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
