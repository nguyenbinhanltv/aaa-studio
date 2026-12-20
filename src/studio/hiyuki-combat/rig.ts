import * as T from "three";
import type { Step } from "./score";

export function rig(model: T.Object3D, mixer: T.AnimationMixer, clips: Record<string, T.AnimationClip>, blade: T.Object3D) {
  const actions = new Map<string, T.AnimationAction>();
  const socket = model.getObjectByName("katana_hipL")!;
  const seat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
  const local = new T.Matrix4(), scale = new T.Vector3();
  const bladePosition = new T.Vector3(), bladeRotation = new T.Quaternion();
  let docked = false;
  const bones: T.Bone[] = [];
  model.traverse(node => { if (node instanceof T.Bone) bones.push(node); });
  const hips = bones.findIndex(o => o.name === "hips");
  const snapshot = () => bones.map(o => ({ p: o.position.clone(), q: o.quaternion.clone() }));
  const source = snapshot(), saved = snapshot();
  let mixed = false;
  let active: T.AnimationAction | undefined;
  let from: Step | undefined;
  function restore() {
    if (docked) {
      blade.position.copy(bladePosition);
      blade.quaternion.copy(bladeRotation);
      docked = false;
    }
    if (!mixed) return;
    bones.forEach((o, i) => {
      o.position.copy(saved[i].p);
      o.quaternion.copy(saved[i].q);
    });
    mixed = false;
  }
  function stop() {
    restore();
    active?.stop();
    active = undefined;
    from = undefined;
  }
  function sample(m: Step, f: number) {
    let action = actions.get(m.id);
    if (!action) {
      // Bind only once the prop is attached under the right hand.
      action = mixer.clipAction(clips[m.id]).setLoop(T.LoopOnce, 1);
      action.clampWhenFinished = true;
      actions.set(m.id, action);
    }
    if (active !== action) {
      active?.stop();
      active = action.reset().play();
    }
    action.paused = false;
    action.time = f / 60;
    mixer.update(0);
  }
  function pose(m: Step, f: number, prev?: Step) {
    // Undo our six-frame override before Three's property mixer compares with its last sample.
    restore();
    if (prev && f < 6 && prev !== from) {
      sample(prev, prev.end);
      bones.forEach((o, i) => {
        source[i].p.copy(o.position);
        source[i].q.copy(o.quaternion);
      });
      const parent = bones[hips].parent!;
      source[hips].p.sub(parent.worldToLocal(new T.Vector3(prev.x, 0, prev.z)).sub(parent.worldToLocal(new T.Vector3())));
      from = prev;
    }
    sample(m, f);
    if (prev && f < 6) {
      const t = 1 - T.MathUtils.smoothstep(f, 0, 6);
      bones.forEach((o, i) => {
        saved[i].p.copy(o.position);
        saved[i].q.copy(o.quaternion);
        o.position.lerp(source[i].p, t);
        o.quaternion.slerp(source[i].q, t);
      });
      mixed = true;
    }
    // Match the inSheath interval in bake.mjs. Interpolating a moving grip
    // and its inverse independently lets the tip swing out of the scabbard.
    // Keep the original parent so Three's animation bindings stay valid.
    if ((m.id === "IN" && f <= 16) || (m.id === "OUT" && f >= 68)) {
      bladePosition.copy(blade.position);
      bladeRotation.copy(blade.quaternion);
      socket.updateWorldMatrix(true, false);
      blade.parent!.updateWorldMatrix(true, false);
      local.copy(blade.parent!.matrixWorld).invert().multiply(socket.matrixWorld);
      local.decompose(blade.position, blade.quaternion, scale);
      blade.quaternion.multiply(seat);
      docked = true;
    }
  }
  return { stop, pose };
}

export function markers(model: T.Object3D, blade: T.Object3D) {
  const dots = new T.Group();
  dots.name = "HYK_joints";
  const joints = ["footR","footL","handR","handL"].map(n => model.getObjectByName(n)!);
  const edge = [new T.Vector3(), new T.Vector3(0,-.052,-.397), new T.Vector3(-.00025947,-.1604652,-.7942165)];
  const shape = new T.SphereGeometry(.02,10,8);
  const points = [0x8fffd5,0x8fffd5,0xffb35b,0xffb35b,0x70cfff,0x70cfff,0x70cfff].map(color => {
    const pt = new T.Mesh(shape, new T.MeshBasicMaterial({ color, depthTest:false, depthWrite:false, transparent:true }));
    pt.renderOrder = 10;
    dots.add(pt);
    return pt;
  });
  function update(on: boolean, near: boolean) {
    dots.visible = on;
    if (!on) return;
    joints.forEach((joint,i) => dots.worldToLocal(joint.getWorldPosition(points[i].position)));
    edge.forEach((p,i) => {
      dots.worldToLocal(blade.localToWorld(points[i+4].position.copy(p)));
      points[i+4].material.color.setHex(near ? 0xff5683 : 0x70cfff);
    });
  }
  return { dots, update };
}
