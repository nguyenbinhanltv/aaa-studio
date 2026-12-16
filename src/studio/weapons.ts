// Studio weapon stand (step 7): each weapon from its own GLB, standing point
// up on its own spot well away from the arena, for the studio camera to
// circle. "In hand" is the character items with a move that uses it.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { scytheToon } from "./scythetoon";

export interface Weapon {
  id: string;
  name: string;
  sub: string;
  /** Its own file and node; Rin's blade has none and is copied from her hand. */
  file?: string;
  node?: string;
  /** Where to see it in hand: a character item and one of its VFX entries. */
  hand?: [item: string, fx: string, label: string];
}
export const WEAPONS: Weapon[] = [
  {id:"eclipse",name:"Xích Kiếm",sub:"Rin · Huyết Nhật Thực",hand:["rin","chain","Trên tay Rin"]},
  { id: "jian", name: "Kiếm", sub: "Qingxiao", file: "qingxiao_jian.glb", node: "Qingxiao_Sword", hand: ["qing", "chain", "Trên tay Qingxiao: Stringblade"] },
  { id: "jianSheath", name: "Vỏ kiếm", sub: "Qingxiao", file: "qingxiao_jian.glb", node: "Qingxiao_Scabbard", hand: ["qing", "E", "Trên người Qingxiao"] },
  { id: "jianSmall", name: "Kiếm bay", sub: "Qingxiao", file: "qingxiao_jian.glb", node: "Qingxiao_Sword_Small", hand: ["qing", "fly", "Bay quanh Qingxiao"] },
  { id: "scythe", name: "Lưỡi hái", sub: "Chưa ai dùng", file: "scythe.glb", node: "Scythe" },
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
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const files = new Map<string, Promise<T.Group>>();
  const file = (name: string) => {
    let f = files.get(name);
    if (!f) {
      f = loader.loadAsync("/assets/weapons/" + name).then((g) => {
        const scythe = g.scene.getObjectByName("Scythe");
        if (scythe instanceof T.Mesh) scytheToon(scythe);
        g.scene.updateMatrixWorld(true);
        return g.scene;
      });
      files.set(name, f);
    }
    return f;
  };
  let shown = "";
  const size = { tall: 1, hilt: 0.5, center: 0.5, wide: 0.5 };
  const p = new T.Vector3(),
    q = new T.Vector3();

  async function show(w: Weapon | null) {
    shown = w?.id ?? "";
    holder.visible = false;
    for (const c of [...holder.children]) if (c !== key && c !== key.target) holder.remove(c);
    if (!w) return size;
    let piece: T.Object3D, tip: T.Object3D | undefined, hilt: T.Object3D | undefined;
    if(w.id==="eclipse"){
      const source=scene.getObjectByName("EclipseIV");
      if(!source)return size;
      piece=source.clone(true);
      piece.position.set(0,0,0);
      piece.quaternion.identity();
    }else {
      const src = await file(w.file!);
      if (shown !== w.id) return size;
      const node = src.getObjectByName(w.node!);
      if (!node) return size;
      // The weapon in its file's own frame, then turned point up.
      piece = node.clone(true);
      node.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
      tip = src.getObjectByName("blade_tip");
      hilt = src.getObjectByName("blade_hilt");
    }
    const turn = new T.Group();
    turn.add(piece);
    const box = new T.Box3();
    if (tip && hilt && (w.node === "Qingxiao_Sword")) {
      tip.getWorldPosition(p);
      hilt.getWorldPosition(q);
      turn.quaternion.setFromUnitVectors(p.sub(q).normalize(), new T.Vector3(0, 1, 0));
    } else {
      box.setFromObject(piece);
      box.getSize(p);
      const axis = p.x >= p.y && p.x >= p.z ? new T.Vector3(1, 0, 0) : p.z >= p.y ? new T.Vector3(0, 0, 1) : null;
      if (axis) turn.quaternion.setFromUnitVectors(axis, new T.Vector3(0, 1, 0));
    }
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
    // A scythe's is its blade, at the top.
    size.hilt = box.min.y - at.y + (box.max.y - box.min.y) * (w.id === "scythe" ? 0.85 : 0.22);
    piece.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      m.castShadow = false;
      // Shapes only: in the game a glow shader draws them. Here, pale light.

    });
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
