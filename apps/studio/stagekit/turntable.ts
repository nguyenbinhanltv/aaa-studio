// Studio v3 N1: the turntable a prop stands on (a weapon today). A low round plinth at the middle of the stage, as tall
// as the gap the weapon stand leaves under a blade (apps/studio/weapons.ts sits it 0.3 m above the ground), and as wide
// as the prop asks. With "Xoay" on it turns the prop under a still camera, so the key light stays where it is.
import * as T from "three";
import { TURNTABLE, type StageMode } from "./palette";
import { SPIN } from "./shots";

const TALL = 0.3;

export function turntable() {
  const material = new T.MeshStandardMaterial({ name: "stage-turntable", color: TURNTABLE.light.colour, roughness: 0.85, metalness: 0 });
  const plinth = new T.Mesh(new T.CylinderGeometry(1, 1.08, TALL, 64), material);
  plinth.name = "stage:turntable";
  plinth.position.y = TALL / 2;
  plinth.receiveShadow = true;
  plinth.visible = false;
  let carried: T.Object3D | null = null;
  return {
    plinth,
    setMode: (m: StageMode) => void material.color.set(TURNTABLE[m].colour),
    /** Show it under `prop` (turned with it), `wide` metres across; null takes it away. */
    carry(prop: T.Object3D | null, wide = 0.5) {
      if (carried && carried !== prop) carried.rotation.y = 0;
      carried = prop;
      plinth.visible = !!prop;
      const r = Math.min(0.9, Math.max(0.22, wide * 0.4));
      plinth.scale.set(r, 1, r);
      plinth.rotation.y = prop ? prop.rotation.y : 0;
    },
    /** One frame of "Xoay"; false when nothing stands on it. */
    turn(dt: number) {
      if (!carried) return false;
      carried.rotation.y += dt * SPIN.rate;
      plinth.rotation.y = carried.rotation.y;
      return true;
    },
    get on() {
      return !!carried;
    },
  };
}
