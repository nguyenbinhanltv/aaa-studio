import * as T from "three";
import type { Step } from "./score";

export function rig(model: T.Object3D, mixer: T.AnimationMixer, clips: Record<string, T.AnimationClip>, blade: T.Object3D, baked = false) {
  const contacts = transition(model);
  const actions = new Map<string, T.AnimationAction>();
  const socket = model.getObjectByName("katana_hipL")!;
  const seat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
  const local = new T.Matrix4(), scale = new T.Vector3();
  const bladePosition = new T.Vector3(), bladeRotation = new T.Quaternion();
  let docked = false;
  const bones: T.Bone[] = [];
  model.traverse(node => { if (node instanceof T.Bone) bones.push(node); });
  const hips = bones.findIndex(o => o.name === "hips");
  const fingers = new Set<number>();
  bones.forEach((o,i) => { if (/^(index|middle|ring|little|thumb)_.*L$/.test(o.name)) fingers.add(i); });
  const snapshot = () => bones.map(o => ({ p: o.position.clone(), q: o.quaternion.clone() }));
  const source = snapshot(), saved = snapshot();
  let mixed = false;
  let active: T.AnimationAction | undefined;
  let calibrated = false;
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
  function sample(m: Pick<Step, 'id'>, f: number) {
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
    if (!calibrated) {
      sample({id:"G"},0);
      contacts.reference();
      calibrated = true;
    }
    if (prev && f < 6 && prev !== from) {
      sample(prev, prev.end);
      bones.forEach((o, i) => {
        source[i].p.copy(o.position);
        source[i].q.copy(o.quaternion);
      });
      const parent = bones[hips].parent!;
      const advance = parent.worldToLocal(new T.Vector3(prev.x, 0, prev.z)).sub(parent.worldToLocal(new T.Vector3()));
      source[hips].p.sub(advance);
      bones[hips].position.copy(source[hips].p);
      contacts.capture();
      bones[hips].position.add(advance);
      from = prev;
    }
    // A3 can cancel before the left fingers have closed again. Follow its
    // authored path around the hilt instead of taking a shortcut through it.
    const closing = f < 6 && prev?.id === "A3" && prev.end < 58;
    if (closing) {
      sample(prev, T.MathUtils.lerp(prev.end, 58, f/6));
      contacts.captureGrip();
      for (const i of fingers) source[i].q.copy(bones[i].quaternion);
    }
    sample(m, f);
    const blending = !!prev && f < 6;
    // The closed intervals mirror the authored free-hand curves in bake.mjs.
    const closed = m.id === "C1" ? f <= 4 || f >= 32 :
      m.id === "J2" ? f <= 7 || f >= 42 :
      m.id === "A3" ? f <= 25 || f >= 58 :
      m.id === "IN" ? f >= 65 : m.id === "OUT" ? f <= 7 : true;
    // Clear the hilt between the last closed C1 key and its first free key.
    // The portable GLB already contains this short finger motion.
    const open = !baked && m.id === "C1" && f>4 && f<5 ? Math.sin((f-4)*Math.PI) : 0;
    if (blending || (closed && !Number.isInteger(f)) || open) {
      const t = blending ? 1 - T.MathUtils.smoothstep(f, 0, 6) : 0;
      const hold = closing ? 1 : m.id === "C1" ? 0 : t;
      contacts.prepare(t, hold, closed);
      bones.forEach((o, i) => {
        saved[i].p.copy(o.position);
        saved[i].q.copy(o.quaternion);
        if (blending) {
          o.position.lerp(source[i].p, t);
          o.quaternion.slerp(source[i].q, fingers.has(i) ? hold : t);
        }
        if (open && fingers.has(i)) {
          if (o.name === "thumb_proximalL") o.rotateZ(-.3*open);
          else if (!o.name.startsWith("thumb") && !o.name.includes("distal")) o.rotateX(.5*open);
        }
      });
      if (blending || closed) contacts.solve(blending);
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

// Keep contacts in the character's frame. The holder moves between samples,
// including when the timeline switches between travel and in-place playback.
function transition(model: T.Object3D) {
  const bone = (n: string) => model.getObjectByName(n)!;
  const point = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
  const rotation = (o: T.Object3D) => o.getWorldQuaternion(new T.Quaternion());
  const local = (o: T.Object3D) => model.worldToLocal(point(o));
  const orient = (o: T.Object3D, q: T.Quaternion) => {
    o.quaternion.copy(rotation(o.parent!).invert().multiply(q));
  };
  const aim = (o: T.Object3D, from: T.Vector3, to: T.Vector3) => {
    const q = new T.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
    orient(o, q.multiply(rotation(o)));
  };
  function limb(name: string) {
    const end = bone(name), mid = end.parent!, root = mid.parent!;
    const start = new T.Vector3();
    const target = new T.Vector3();
    const turn = new T.Quaternion();
    function capture() { start.copy(local(end)); }
    function blend(t: number) {
      target.copy(model.localToWorld(local(end).lerp(start,t)));
      turn.copy(rotation(end));
    }
    function offset() {
      const a = point(root), b = point(mid), c = point(end);
      const reach = a.distanceTo(b) + b.distanceTo(c);
      const d = a.sub(target);
      return d.setLength(Math.max(0,d.length()-reach));
    }
    // Analytic two-bone solve in the blended bend plane. Preserve the
    // animated twist and the world orientation of the contact surface.
    function solve() {
      const a = point(root), b = point(mid), c = point(end);
      const ab = b.clone().sub(a);
      const u = ab.length(), v = b.distanceTo(c);
      const axis = target.clone().sub(a);
      const d = T.MathUtils.clamp(axis.length(), Math.abs(u-v)+1e-7, u+v);
      axis.normalize();
      const along = (u*u-v*v+d*d)/(2*d);
      const pole = ab.clone().addScaledVector(axis,-ab.dot(axis));
      const joint = pole.setLength(Math.sqrt(Math.max(0,u*u-along*along))).addScaledVector(axis,along);
      aim(root,ab,joint);
      aim(mid,point(end).sub(point(mid)),target.clone().sub(point(mid)));
      orient(end,turn);
    }
    return {end, target, turn, capture, blend, solve, offset};
  }
  const feet = [limb("footR"),limb("footL")];
  const main = limb("handR"), aux = limb("handL");
  const relative = () => rotation(main.end).invert().multiply(rotation(aux.end));
  const grip = () => main.end.worldToLocal(point(aux.end));
  const start = new T.Vector3(), startQ = new T.Quaternion(), startR = new T.Quaternion();
  const locked = new T.Vector3(), lockedQ = new T.Quaternion();
  function reference() {
    locked.copy(grip());
    lockedQ.copy(relative());
  }
  function capture() {
    feet.forEach(foot=>foot.capture());
    main.capture();
    captureGrip();
    startR.copy(rotation(model).invert().multiply(rotation(main.end)));
  }
  function captureGrip() {
    start.copy(grip());
    startQ.copy(relative());
  }
  function prepare(t: number, hold: number, closed: boolean) {
    if (t > 0) feet.forEach(foot=>foot.blend(t));
    main.blend(t);
    main.turn.slerp(rotation(model).multiply(startR),t);
    const hand = closed ? locked.clone() : grip();
    const wrist = closed ? lockedQ.clone() : relative();
    aux.turn.copy(main.turn).multiply(wrist.slerp(startQ,hold));
    aux.target.copy(hand).lerp(start,hold).multiply(main.end.getWorldScale(new T.Vector3()))
      .applyQuaternion(main.turn).add(main.target);
  }
  function solve(blending: boolean) {
    if (!blending) return aux.solve();
    feet.forEach(foot=>foot.solve());
    // Move both wrists together if a straight arm reaches its limit.
    for (let i=0;i<4;i++) {
      const correction = main.offset().add(aux.offset());
      if (correction.lengthSq()<1e-14) break;
      main.target.add(correction);
      aux.target.add(correction);
    }
    main.solve();
    aux.solve();
  }
  return {capture,captureGrip,prepare,solve,reference};
}

export function markers(model: T.Object3D, blade: T.Object3D) {
  const dots = new T.Group();
  dots.name = "HYK_joints";
  // The Studio's own marks, as its skeleton lines are: not in a film, nor in the model's numbers.
  dots.userData.studio = true;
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
