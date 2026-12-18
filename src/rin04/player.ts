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
  // Rin 018 (approved 18/12/2026): every entry is sized to the blade's path, and a dodge may enter where the
  // outgoing pose already is. Both act on the drawn pose only: root travel, i-frames, hits and timing are the game's.
  // - blend length: the tip's path over the crossfade (sampled at 8 weights; joint rotations carry it on an arc,
  //   longer than the straight gap) may not need more than `speed` m/s; smoothstep's top speed is 1.5 x path / time.
  //   A2/A4 into the dodge, Jump into J and idle into Recall whipped the tip at 66-120 m/s in a 0.05-0.1 s blend.
  // - dodge entry frame: A3 and A5 leave the blade on dodge f8 / f3, and blending to f0 swung it back and through the
  //   flip again (zigzag). The dodge then starts at the nearest of its first frames and catches up with the clip.
  const DODGE = new Set<Take>(["S", "DodgeL", "DodgeR", "DodgeBack"] as Take[]);
  const entry = { speed: 40, most: 0.3, match: 12, on: true, log: [] as { from: Take; to: Take; at: number; gap: number; blend: number; off: number; top: number; ms: number }[] };
  scene.userData.entryBlend = entry;
  const tipNode = anchors.blade_tip, hiltNode = anchors.blade_hilt;
  const tipA = new T.Vector3(), tipB = new T.Vector3(), hilt0 = new T.Vector3(), tip0 = new T.Vector3();
  const local = (node: T.Object3D, out: T.Vector3) => scene.worldToLocal(node.getWorldPosition(out));
  const planned = new Map<string, [number, number]>();
  let blendNow = 0, entryOff = 0, entryCatch = 0;
  /** [blend seconds, entry offset seconds] for a switch from `previous` (frozen) into `current` */
  function plan(prev: T.AnimationAction, cur: T.AnimationAction, from: Take, to: Take): [number, number] {
    const id = from + "@" + Math.round(prev.time * 60) + ">" + to;
    const hit = planned.get(id);
    if (hit) return hit;
    const t0 = performance.now();
    const base = blendFor(from, to);
    cur.reset().play();
    const pose = (wPrev: number, t: number) => {
      prev.setEffectiveWeight(wPrev);
      cur.setEffectiveWeight(1 - wPrev);
      cur.time = t;
      mixer.update(0);
      // only the chains read below (the whole scene is updated once the real pose is set)
      tipNode.updateWorldMatrix(true, false);
      hiltNode.updateWorldMatrix(true, false);
    };
    let off = 0;
    if (DODGE.has(to) && !DODGE.has(from)) {
      pose(1, 0);
      local(tipNode, tip0);
      local(hiltNode, hilt0);
      const cost = (f: number) => {
        pose(0, f / 60);
        return local(tipNode, tipA).distanceTo(tip0) + local(hiltNode, tipB).distanceTo(hilt0);
      };
      let best = 0, low = cost(0);
      const first = low;
      for (let f = 1; f <= entry.match; f++) {
        const c = cost(f);
        if (c < low) (low = c), (best = f);
      }
      // only when f0 is clearly the wrong place to enter (from idle, A1, E or C it is the nearest)
      if (best && first > 2 * low) off = best / 60;
    }
    let gap = 0;
    for (let k = 0; k <= 8; k++) {
      pose(1 - k / 8, off);
      local(tipNode, k & 1 ? tipB : tipA);
      if (k) gap += tipA.distanceTo(tipB);
    }
    let blend = Math.min(entry.most, Math.max(base, (1.5 * gap) / entry.speed));
    // Rin 019: a far gap is played out tick by tick with the incoming clip running, as the game draws it (the pose
    // gap alone left A2 -> dodge at 72 m/s, because the dodge's own blade flip runs inside the longer blend, and made
    // EI -> P worse, its sweep starting inside the blend). The shortest length whose top tip speed stays within the
    // clip's own (or `speed`) wins; failing that, the one with the lowest top.
    let top = 0;
    if (blend > base) {
      const catchUp = Math.max(10 / 60, 1.75 * off);
      const timeAt = (t: number) => (off ? t + off * (1 - T.MathUtils.smoothstep(t, 0, catchUp)) : t);
      const run = (B: number, solo: boolean) => {
        const n = Math.ceil((solo ? entry.most : B) * 60) + 1;
        pose(solo ? 0 : 1, timeAt(0));
        local(tipNode, tipA);
        let most = 0;
        for (let k = 1; k <= n; k++) {
          const w = solo ? 1 : T.MathUtils.smoothstep(k / 60, 0, B);
          pose(1 - w, timeAt(k / 60));
          local(tipNode, k & 1 ? tipB : tipA);
          most = Math.max(most, tipA.distanceTo(tipB) * 60);
        }
        return most;
      };
      const goal = Math.max(entry.speed, 1.1 * run(0, true));
      let pick = base, low = Infinity;
      for (const B of [base, 0.1, 0.15, 0.2, 0.25, entry.most]) {
        if (B < base) continue;
        const m = run(B, false);
        if (m < low) (low = m), (pick = B);
        if (m <= goal) break;
      }
      blend = pick;
      top = low;
    }
    const out: [number, number] = [blend, off];
    planned.set(id, out);
    entry.log.push({ from, to, at: Math.round(prev.time * 60), gap: +gap.toFixed(3), blend: +blend.toFixed(3), off: Math.round(off * 60), top: +top.toFixed(1), ms: +(performance.now() - t0).toFixed(2) });
    if (entry.log.length > 64) entry.log.shift();
    return out;
  }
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
      blendNow = 0;
      entryOff = 0;
      if (entry.on && previous && !instant) {
        [blendNow, entryOff] = plan(previous, current, prevKey, next);
        // catch up with the clip on a smoothstep: playback never drops below ~15% speed nor runs backwards
        entryCatch = Math.max(10 / 60, 1.75 * entryOff);
      }
      current.reset().play();
      current.paused = true;
      elapsed = 0;
      token = serial;
      key = next;
    }
    elapsed += dt;
    const m = takes[key];
    const w = instant || !previous ? 1 : T.MathUtils.smoothstep(elapsed, 0, blendNow || blendFor(prevKey, key));
    weight = w;
    instant = false;
    if (previous) {
      if (w === 1) {
        previous.stop();
        previous = undefined;
      } else previous.setEffectiveWeight(1 - w);
    }
    current.setEffectiveWeight(w);
    const t = T.MathUtils.clamp(p, 0, 1) * m.duration;
    current.time = entryOff ? Math.min(m.duration, t + entryOff * (1 - T.MathUtils.smoothstep(t, 0, entryCatch))) : t;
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
