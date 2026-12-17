// Rin04 + W04 in the game, behind the same interface as src/golden/player.ts.
// One GLB (work/rin-kit04/game/export.py + pack.py): Claude's 183-bone rig with
// every approved clip (milestones 1, 2, 4, 5, 6) and older M05 takes for roles the
// new kit has no clip for. Clips are in place; root motion is in clips.json.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { takes, takeFor, blendFor, type Take, type Pose } from "./motion";
import { shadeRin04 } from "./shade";
import { presentation } from "./presentation";
import { createRin04VFX } from "./vfx/stage";

export async function loadRin04() {
  const gltf = await new GLTFLoader().loadAsync(new URL("./Rin04.glb", import.meta.url).href);
  const { scene, animations } = gltf;
  scene.name = "Rin04 Golden Eclipse · W04";
  const joint = (name: string) => {
    const node = scene.getObjectByName(name);
    if (!node) throw new Error("Missing Rin04 joint " + name);
    return node;
  };
  const tone = { flash: { value: 0 }, rim: { value: new T.Color(0) } };
  const { meta, param } = await shadeRin04(gltf, tone);
  const relic = joint("W04_Eclipse") as T.Group;
  const anchors: Record<string, T.Object3D> = {
    Head: joint("J_Bip_C_Head"),
    Hips: joint("J_Bip_C_Hips"),
    Spine2: joint("Socket_Chest"),
    LeftFoot: joint("J_Bip_L_Foot"),
    RightFoot: joint("J_Bip_R_Foot"),
    blade_hilt: joint("Socket_Hand_R"),
    blade_tip: joint("Socket_Weapon_Tip"),
  };
  const view = presentation(scene, anchors);
  // the approved Rin04 VFX (milestones 2, 4, 5, 6), drawn from the take and clip time each frame
  const vfx = createRin04VFX(view, scene, animations);
  // Face controls: one float32 track of 44 values per clip frame.
  const tracks = new Map<string, Float32Array>();
  await Promise.all(
    meta.clips.map(async (c) => {
      const bytes: ArrayBuffer = await gltf.parser.getDependency("bufferView", c.param);
      tracks.set(c.name, new Float32Array(bytes.slice(0)));
    }),
  );
  const mixer = new T.AnimationMixer(scene);
  const bank = new Map<Take, T.AnimationAction>();
  for (const clip of animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    bank.set(clip.name as Take, action);
  }
  let current: T.AnimationAction | undefined, previous: T.AnimationAction | undefined;
  let elapsed = 0,
    token = -1,
    instant = true,
    key: Take = "Held_Ready",
    prevKey: Take = "Held_Ready";
  let restY = 0;
  // Rin 001: a link between two takes whose poses already meet (A1's last frame is A2's first) gets no crossfade:
  // blending a finished, frozen clip into an identical pose only stalls the blade for the blend (51 -> 1 m/s).
  const tracksOf = new Map<string, { name: string; q: boolean; f: T.Interpolant }[]>();
  const sampleOf = (clip: T.AnimationClip) => {
    let list = tracksOf.get(clip.name);
    if (!list) {
      list = clip.tracks
        .filter((t) => t.name.endsWith(".quaternion") || t.name.endsWith(".position"))
        .map((t) => ({ name: t.name, q: t.name.endsWith(".quaternion"), f: (t as unknown as { createInterpolant(): T.Interpolant }).createInterpolant() }));
      tracksOf.set(clip.name, list);
    }
    return list;
  };
  const ga = new T.Quaternion(), gb = new T.Quaternion();
  /** largest bone difference between two take poses: [degrees, centimetres] */
  function poseGap(a: T.AnimationClip, ta: number, b: T.AnimationClip, tb: number) {
    const B = new Map(sampleOf(b).map((t) => [t.name, t]));
    let deg = 0, cm = 0;
    for (const t of sampleOf(a)) {
      const u = B.get(t.name);
      if (!u) continue;
      const x = t.f.evaluate(ta), y = u.f.evaluate(tb);
      if (t.q) {
        ga.fromArray(x as unknown as number[]); gb.fromArray(y as unknown as number[]);
        deg = Math.max(deg, T.MathUtils.radToDeg(ga.angleTo(gb)));
      } else cm = Math.max(cm, 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]));
    }
    return [deg, cm];
  }
  const meets = new Map<string, boolean>();
  const point = new T.Vector3(),
    tmp = new Float32Array(44);
  function face(name: Take, time: number, out: Float32Array, w: number) {
    const tr = tracks.get(name);
    if (!tr) return;
    const n = tr.length / 44,
      x = T.MathUtils.clamp(time * 60, 0, n - 1),
      a = Math.floor(x),
      b = Math.min(n - 1, a + 1),
      u = x - a;
    for (let j = 0; j < 44; j++) out[j] += w * (tr[a * 44 + j] * (1 - u) + tr[b * 44 + j] * u);
  }
  let weight = 1;
  function advance(dt: number, name: Pose, serial: number, p: number) {
    const next = takeFor(name);
    if (next !== key || token !== serial || !current) {
      // Switching mid-crossfade: blend out of whichever take still holds most of the pose
      // (a one-tick idle between two chain moves must not become the blend source).
      if (previous && current && weight < 0.5) current.stop();
      else {
        previous?.stop();
        previous = current;
        prevKey = key;
      }
      current = bank.get(next)!;
      if (previous === current) previous = undefined;
      // seamless link: the outgoing take is in its last frame (the game ends it as it runs out, mid-tick)
      // and its end pose is the incoming take's first pose
      if (previous && !instant && previous.time >= previous.getClip().duration - 1.5 / 60) {
        const id = prevKey + ">" + next;
        let ok = meets.get(id);
        if (ok === undefined) {
          const [deg, cm] = poseGap(previous.getClip(), previous.getClip().duration, current.getClip(), 0);
          meets.set(id, (ok = deg < 1.5 && cm < 1));
        }
        if (ok) {
          previous.stop();
          previous = undefined;
        }
      }
      current.reset().play();
      current.paused = true;
      elapsed = 0;
      token = serial;
      key = next;
    }
    elapsed += dt;
    const m = takes[key];
    const w = instant || !previous ? 1 : T.MathUtils.smoothstep(elapsed, 0, blendFor(prevKey, key));
    weight = w;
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
    tmp.fill(0);
    face(key, current.time, tmp, w);
    if (previous) face(prevKey, previous.time, tmp, 1 - w);
    param.set(tmp);
    scene.updateMatrixWorld(true);
  }
  advance(0, "Idle_Graceful", 0, 0);
  restY = anchors.Hips.getWorldPosition(point).y;
  return {
    scene,
    animations,
    anchors,
    relic,
    tone,
    advance,
    effects: view.effects,
    /** The VFX stage: ctx in, view (screen layer) out. */
    stage: view,
    vfx,
    get take() {
      return key;
    },
    present(camera: T.Camera) {
      view.draw(camera, key, current!.time, token);
    },
    snap() {
      instant = true;
    },
    stride: () => current!.time / takes[key].duration,
    blend: () =>
      [previous, current]
        .filter((a): a is T.AnimationAction => !!a)
        .map((a) => [a.getClip().name, a.getEffectiveWeight(), a.time] as [string, number, number]),
    height: () => Math.max(0, anchors.Hips.getWorldPosition(point).y - (scene.parent?.position.y ?? 0) - restY),
  };
}
