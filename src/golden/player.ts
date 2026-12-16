import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Pose } from "../actors";
import { takes, takeFor, type Take } from "./motion";
import { presentation } from "./presentation.js";

export async function loadGolden() {
  const { scene, animations } = await new GLTFLoader().loadAsync(
    new URL("./Rin08G.glb", import.meta.url).href,
  );
  scene.name = "Rin Golden Eclipse 03 · 08G";
  const joint = (name: string) => {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error("Missing 08G joint " + name);
    return node;
  };
  const relic = joint("EclipseIV") as T.Group;
  const nodes = [
    relic.children[0],
    ...relic.children.filter((n) => n.name.endsWith("_Core")),
    relic.children[1],
  ];
  const anchors: Record<string, T.Object3D> = {
    Head: joint("J_Bip_C_Head"),
    Hips: joint("J_Bip_C_Hips"),
    Spine2: joint("Socket_Chest"),
    LeftFoot: joint("J_Bip_L_Foot"),
    RightFoot: joint("J_Bip_R_Foot"),
    blade_hilt: joint("Socket_Hand_R"),
    blade_tip: nodes[17],
  };
  const tone = { flash: { value: 0 }, rim: { value: new T.Color(0) } };
  const view = await presentation(scene, relic, nodes, tone);
  // Sample the authored grip once, then keep it on the hand through every blend,
  // including movement clips that predate the held performance.
  const ready = animations.find((c) => c.name === "Held_Ready")!;
  const bind = new T.AnimationMixer(scene);
  bind.clipAction(ready).play();
  bind.update(0);
  scene.updateMatrixWorld(true);
  const grip = joint("J_Bip_R_Hand");
  const local = grip.matrixWorld.clone().invert().multiply(relic.matrixWorld);
  const restY = anchors.Hips.matrixWorld.elements[13];
  // Locomotion was recorded empty-handed. Preserve the support pose and
  // finger curl on this one arm, leaving torso motion and secondary tracks intact.
  const heldArm = new Map<string, T.Quaternion>();
  joint("J_Bip_R_UpperArm").traverse((o) => {
    if (o instanceof T.Bone) heldArm.set(o.name + ".quaternion", o.quaternion.clone());
  });
  bind.stopAllAction();
  bind.uncacheRoot(scene);
  grip.add(relic);
  local.decompose(relic.position, relic.quaternion, relic.scale);
  // The repeated ornaments are rigid relative to EclipseIV in the held takes.
  const groups = new Map<T.BufferGeometry, T.Mesh[]>();
  for (const child of relic.children)
    if (child instanceof T.Mesh) {
      const list = groups.get(child.geometry) ?? [];
      list.push(child);
      groups.set(child.geometry, list);
    }
  for (const [geo, items] of groups) {
    if (items.length < 2) continue;
    const batch = new T.InstancedMesh(geo, items[0].material, items.length);
    items.forEach((mesh, i) => {
      mesh.updateMatrix();
      batch.setMatrixAt(i, mesh.matrix);
      mesh.visible = false;
    });
    relic.add(batch);
  }
  scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      o.frustumCulled = false;
      o.castShadow = true;
    }
  });
  const mixer = new T.AnimationMixer(scene);
  const bank = new Map<Take, T.AnimationAction>();
  for (const clip of animations) {
    clip.tracks = clip.tracks.filter((t) => !t.name.startsWith("EclipseIV."));
    if (!takes[clip.name as Take].held) {
      for (const track of clip.tracks) {
        const pose = heldArm.get(track.name);
        if (pose) for (let i = 0; i < track.values.length; i += 4) pose.toArray(track.values, i);
      }
    }
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    bank.set(clip.name as Take, action);
  }
  let current: T.AnimationAction | undefined, previous: T.AnimationAction | undefined;
  let elapsed = 0,
    token = -1,
    instant = true,
    key: Take = "Held_Ready";
  const point = new T.Vector3();
  function advance(dt: number, name: Pose, serial: number, p: number) {
    const next = takeFor(name);
    if (next !== key || token !== serial || !current) {
      previous?.stop();
      previous = current;
      current = bank.get(next)!;
      if (previous === current) previous = undefined;
      current.reset().play();
      current.paused = true;
      elapsed = 0;
      token = serial;
      key = next;
    }
    elapsed += dt;
    const m = takes[key];
    const w = instant || !previous ? 1 : T.MathUtils.smoothstep(elapsed, 0, m.beats ? 0.065 : 0.105);
    instant = false;
    if (previous) {
      if (w === 1) {
        previous.stop();
        previous = undefined;
      } else previous.setEffectiveWeight(1 - w);
    }
    current.setEffectiveWeight(w);
    current.time = T.MathUtils.clamp(p, 0, 1) * m.duration;
    mixer.update(0);
    scene.updateMatrixWorld(true);
  }
  advance(0, "Idle_Graceful", 0, 0);
  return {
    scene,
    animations,
    anchors,
    relic,
    tone,
    advance,
    effects: view.effects,
    get take() {return key},
    present(camera: T.Camera) {
      view.draw(camera, takes[key], current!.time);
    },
    snap() {
      instant = true;
    },
    stride: () => current!.time / takes[key].duration,
    blend: () =>
      [previous, current]
        .filter((a): a is T.AnimationAction => !!a)
        .map((a) => [a.getClip().name, a.getEffectiveWeight(), a.time] as [string, number, number]),
    height: () =>
      Math.max(0, anchors.Hips.getWorldPosition(point).y - (scene.parent?.position.y ?? 0) - restY),
  };
}
