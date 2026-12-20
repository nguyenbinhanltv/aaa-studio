// Rin04 + W04 in the game, behind the interface the 08G player had (src/golden/player.ts, removed in b61aad9).
// One GLB (work/rin-kit04/game/export.py + pack.py): Claude's 183-bone rig with
// every approved clip (milestones 1, 2, 4, 5, 6) and older M05 takes for roles the
// new kit has no clip for. Clips are in place; root motion is in clips.json.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { takes, takeFor, blendFor, type Take, type Pose } from "./motion";
import { shadeRin04 } from "./shade";
import { presentation } from "./presentation";
import { createRin04VFX } from "./vfx/stage";
import VFXMETA from "./vfx/data/meta.json";

/** `progress`: the share of the GLB downloaded (Studio v2 G9c, her load inside the page). */
export async function loadRin04(progress?: (share: number) => void) {
  // The file is packed without loss by tools/glb-meshopt-lossless.mjs (values unchanged: the shaders read raw metres).
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(new URL("./Rin04.glb", import.meta.url).href, (e) => e.total && progress?.(e.loaded / e.total));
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
  const entry = { speed: 40, most: 0.3, match: 12, on: true, check: false, grip: true, clear: () => planned.clear(), log: [] as { from: Take; to: Take; at: number; gap: number; blend: number; off: number; top: number; err: number; ms: number }[] };
  scene.userData.entryBlend = entry;
  const tipNode = anchors.blade_tip, hiltNode = anchors.blade_hilt;
  const tipA = new T.Vector3(), tipB = new T.Vector3(), hilt0 = new T.Vector3(), tip0 = new T.Vector3();
  const local = (node: T.Object3D, out: T.Vector3) => scene.worldToLocal(node.getWorldPosition(out));
  // Rin 020: the plan reads only the blade tip and the hand, so it poses only their chains (13 joints, the weapon is
  // its own animated root) from the clips' tracks, mixed the way the mixer mixes two actions (slerp / lerp by the
  // incoming weight; a missing track mixes with the rest value). A whole-rig mixer update per sample made the A2 ->
  // dodge plan cost 5.5 ms.
  const chain: T.Object3D[] = [];
  for (const end of [tipNode, hiltNode]) {
    const up: T.Object3D[] = [];
    for (let n: T.Object3D | null = end; n && n !== scene; n = n.parent) up.push(n);
    for (const n of up.reverse()) if (!chain.includes(n)) chain.push(n);
  }
  const up = chain.map((n) => chain.indexOf(n.parent!));
  const rest = chain.map((n) => ({ p: n.position.clone(), q: n.quaternion.clone(), s: n.scale.clone() }));
  const tipIx = chain.indexOf(tipNode), hiltIx = chain.indexOf(hiltNode);
  type Ch = { p?: T.Interpolant; q?: T.Interpolant; s?: T.Interpolant };
  const chainOf = new Map<string, Ch[]>();
  const chainFor = (clip: T.AnimationClip) => {
    let list = chainOf.get(clip.name);
    if (!list) {
      const by = new Map(clip.tracks.map((t) => [t.name, t]));
      const ip = (name: string) => (by.get(name) as unknown as { createInterpolant(): T.Interpolant } | undefined)?.createInterpolant();
      list = chain.map((n) => ({ p: ip(n.name + ".position"), q: ip(n.name + ".quaternion"), s: ip(n.name + ".scale") }));
      chainOf.set(clip.name, list);
    }
    return list;
  };
  const mats = chain.map(() => new T.Matrix4());
  const qa = new T.Quaternion(), qb = new T.Quaternion(), pa = new T.Vector3(), pb = new T.Vector3(), sa = new T.Vector3(), sb = new T.Vector3();
  const fkTip = new T.Vector3(), fkHilt = new T.Vector3(), chk = new T.Vector3();
  /** tip and hand in scene space for clip `a` at `ta` mixed with clip `b` at `tb` by `wb` */
  function fk(a: Ch[], ta: number, b: Ch[], tb: number, wb: number) {
    for (let i = 0; i < chain.length; i++) {
      const r = rest[i], x = a[i], y = b[i];
      x.q ? qa.fromArray(x.q.evaluate(ta) as unknown as number[]) : qa.copy(r.q);
      y.q ? qb.fromArray(y.q.evaluate(tb) as unknown as number[]) : qb.copy(r.q);
      x.p ? pa.fromArray(x.p.evaluate(ta) as unknown as number[]) : pa.copy(r.p);
      y.p ? pb.fromArray(y.p.evaluate(tb) as unknown as number[]) : pb.copy(r.p);
      x.s ? sa.fromArray(x.s.evaluate(ta) as unknown as number[]) : sa.copy(r.s);
      y.s ? sb.fromArray(y.s.evaluate(tb) as unknown as number[]) : sb.copy(r.s);
      mats[i].compose(pa.lerp(pb, wb), qa.slerp(qb, wb), sa.lerp(sb, wb));
      if (up[i] >= 0) mats[i].premultiply(mats[up[i]]);
    }
    fkTip.setFromMatrixPosition(mats[tipIx]);
    fkHilt.setFromMatrixPosition(mats[hiltIx]);
  }
  // Rin 027: the weapon is its own animated root, not a child of the hand, so a crossfade mixed hand and blade apart
  // and the sword slid 4-6 cm in her grip (A2 -> dodge). While two takes blend, the blade keeps the grip: its pose in
  // hand space is mixed between the two takes and carried by the blended hand.
  const wIx = chain.indexOf(relic);
  const gA = new T.Matrix4(), gB = new T.Matrix4(), gM = new T.Matrix4(), held = new T.Matrix4(), tipIn = new T.Matrix4();
  const gpA = new T.Vector3(), gqA = new T.Quaternion(), gsA = new T.Vector3(), gpB = new T.Vector3(), gqB = new T.Quaternion(), gsB = new T.Vector3();
  function grip(a: Ch[], ta: number, out: T.Matrix4) {
    fk(a, ta, a, ta, 0);
    return out.copy(mats[hiltIx]).invert().multiply(mats[wIx]);
  }
  function gripMix(a: Ch[], ta: number, b: Ch[], tb: number, wb: number) {
    grip(a, ta, gA).decompose(gpA, gqA, gsA);
    grip(b, tb, gB).decompose(gpB, gqB, gsB);
    return gM.compose(gpA.lerp(gpB, wb), gqA.slerp(gqB, wb), gsA.lerp(gsB, wb));
  }
  /** fk with the blade held in the hand while two takes blend (what `advance` draws) */
  function fkHeld(a: Ch[], ta: number, b: Ch[], tb: number, wb: number) {
    if (!entry.grip || wb <= 0 || wb >= 1) return fk(a, ta, b, tb, wb);
    gripMix(a, ta, b, tb, wb);
    fk(a, ta, b, tb, wb);
    tipIn.copy(mats[wIx]).invert().multiply(mats[tipIx]);
    fkTip.setFromMatrixPosition(held.copy(mats[hiltIx]).multiply(gM).multiply(tipIn));
  }
  let gripped = false;
  // Rin 031: A1 and A2 slid their planted feet 30-56 cm inside the clips (round 26). While a take plays alone and its
  // baked foot socket is planted (within 2.5 cm of its lowest, vertical < 0.3 m/s), the foot holds the world x/z where
  // it landed: two-bone IK on the leg in the knee's own plane, the foot keeping its animated orientation, faded in and
  // out over `fade`; past `reach` (a turn or lunge) the anchor is dragged along at that distance. A3 is locked too, so
  // a plant carried over the seamless A2 -> A3 link is not released (and slid back) in A3's first frames.
  // Rin 042: E, B4, N and C too (measured from a facing start: 24/22/13/38 cm of planted slide -> 13/12/3/19).
  // `all` locks every baked take (tests only).
  // Rin 043: B2 too, and through a blend when both takes have the foot planted (`blend`).
  // Rin 044: K too (20 -> 13 cm at 7 m); not J (9-10 cm either way, a harder stop on its landing).
  const LOCKED = new Set<string>(["A1", "A2", "A3", "E", "B4", "N", "C", "B2", "K"]);
  // Rin 035: any take, while she turns fast (the game's face-the-target warp, up to 180 deg in 3-10 frames): a planted
  // foot holds where it is and pivots instead of sweeping round her at up to 9 m/s. Once seen, the turn lock lasts for
  // that take until each foot's plant ends (the clip lifts it), so the foot catches up while it is off the floor.
  // Rin 037: in a turn, a foot pulled past `stepAt` steps (lifted `lift`, over `stepT`, one foot at a time) to where the
  // pose has it now, instead of being dragged along the floor (dragged at `reach` only while the other foot steps).
  const feet = { on: true, reach: 0.25, fade: 4 / 60, turn: true, rate: 1.5, step: true, stepAt: 0.12, stepT: 6 / 60, lift: 0.09, snap: true, all: false, blend: true };
  scene.userData.footLock = feet;
  let turnKey = "", lastYaw = NaN;
  const yawFw = new T.Vector3();
  const legs = (["L", "R"] as const).map((s) => {
    const up = joint(`J_Bip_${s}_UpperLeg`), low = joint(`J_Bip_${s}_LowerLeg`), foot = joint(`J_Bip_${s}_Foot`);
    return { name: `Socket_Foot_${s}`, sock: joint(`Socket_Foot_${s}`), bones: [up, low, foot], base: [up, low, foot].map((b) => b.quaternion.clone()), left: [up, low, foot].map((b) => b.quaternion.clone()), anchor: new T.Vector3(), from: new T.Vector3(), step: 0, held: false, w: 0 };
  });
  const plants = new Map<string, boolean[][]>();
  function plantsOf(take: Take) {
    const known = plants.get(take);
    if (known) return known;
    const n = Math.round(takes[take].duration * 60) + 1, out: boolean[][] = [];
    for (const leg of legs) {
      const h: number[] = [];
      for (let f = 0; f < n; f++) {
        const a = vfx.probe(take, f, leg.name), g = vfx.probe(take, f, "Socket_Ground_Center");
        if (!a || !g) return null; // the baked keys are still loading
        h.push(a[1] - g[1]);
      }
      const low = Math.min(...h);
      out.push(h.map((y, f) => y - low < 0.025 && Math.abs(y - h[f ? f - 1 : 1]) * 60 < 0.3));
    }
    plants.set(take, out);
    return out;
  }
  const lfS = new T.Vector3(), lfH = new T.Vector3(), lfK = new T.Vector3(), lfA = new T.Vector3(), lfT = new T.Vector3(), lfK2 = new T.Vector3(), lfD = new T.Vector3(), lfV = new T.Vector3(), lfF = new T.Vector3(), lfG = new T.Vector3();
  const lqD = new T.Quaternion(), lqW = new T.Quaternion(), lqP = new T.Quaternion(), lqF = new T.Quaternion();
  function turn(bone: T.Object3D, from: T.Vector3, to: T.Vector3) {
    lqD.setFromUnitVectors(from.normalize(), to.normalize());
    bone.getWorldQuaternion(lqW);
    bone.parent!.getWorldQuaternion(lqP);
    bone.quaternion.copy(lqP.invert().multiply(lqD).multiply(lqW));
    bone.updateWorldMatrix(false, true);
  }
  /** the mixer only writes a value that changed since its last tick: a leg it left alone gets its take pose back */
  function unlockFeet() {
    for (const leg of legs)
      leg.bones.forEach((b, i) => (b.quaternion.equals(leg.left[i]) ? b.quaternion.copy(leg.base[i]) : leg.base[i].copy(b.quaternion)));
  }
  function lockFeet(dt: number) {
    yawFw.setFromMatrixColumn(scene.matrixWorld, 2);
    const yaw = Math.atan2(yawFw.x, yawFw.z);
    if (dt > 0 && lastYaw === lastYaw) {
      const d = Math.abs(Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw))) / dt;
      if (feet.turn && d > feet.rate) turnKey = key;
    }
    if (dt > 0) lastYaw = yaw;
    if (turnKey && turnKey !== key) turnKey = "";
    const mine = feet.on && (LOCKED.has(key) || feet.all);
    const Q = mine && previous && feet.blend ? plantsOf(prevKey) : null;
    const P = feet.on && ((mine && (!previous || Q)) || turnKey === key) ? plantsOf(key) : null;
    const f = Math.round(current!.time * 60), fq = previous ? Math.round(previous.time * 60) : 0;
    legs.forEach((leg, i) => {
      const down = !!P && !!P[i][Math.min(P[i].length - 1, f)] && (!Q || !!Q[i][Math.min(Q[i].length - 1, fq)]);
      leg.sock.getWorldPosition(lfS);
      // Rin 038: the anchor starts where the foot lands, so the lock can take it at full weight on that frame (no slide
      // while it fades in); it still fades out over `fade` when the foot lifts.
      if (down && !leg.held) {
        leg.anchor.copy(lfS);
        if (feet.snap) leg.w = 1;
      }
      leg.held = down;
      const far = Math.hypot(lfS.x - leg.anchor.x, lfS.z - leg.anchor.z);
      let lift = 0;
      if (!down) leg.step = 0;
      if (leg.step > 0) {
        leg.step = Math.max(0, leg.step - dt / feet.stepT);
        const u = 1 - leg.step, e = u * u * (3 - 2 * u);
        leg.anchor.set(leg.from.x + (lfS.x - leg.from.x) * e, 0, leg.from.z + (lfS.z - leg.from.z) * e);
        lift = feet.lift * Math.sin(Math.PI * u);
      } else if (down && feet.step && turnKey === key && far > feet.stepAt && !legs.some((o) => o.step > 0)) {
        leg.from.copy(leg.anchor);
        leg.step = 1;
      } else if (down && far > feet.reach) leg.anchor.sub(lfS).multiplyScalar(feet.reach / far).add(lfS);
      if (dt > 0) leg.w = T.MathUtils.clamp(leg.w + ((down ? 1 : -1) * dt) / feet.fade, 0, 1);
      if (leg.w > 0) {
        const [up, low, foot] = leg.bones;
        // the ankle moves by the socket's offset to the anchor (x/z only: the clip keeps its height)
        lfT.set(leg.anchor.x - lfS.x, lift, leg.anchor.z - lfS.z).multiplyScalar(leg.w);
        up.getWorldPosition(lfH);
        low.getWorldPosition(lfK);
        foot.getWorldPosition(lfA);
        foot.getWorldQuaternion(lqF);
        lfT.add(lfA);
        const a = lfH.distanceTo(lfK), b = lfK.distanceTo(lfA);
        const c = T.MathUtils.clamp(lfH.distanceTo(lfT), Math.abs(a - b) + 1e-4, a + b - 1e-4);
        lfD.subVectors(lfT, lfH).normalize();
        lfV.subVectors(lfK, lfH);
        lfV.addScaledVector(lfD, -lfV.dot(lfD));
        if (lfV.lengthSq() > 1e-10) {
          lfV.normalize();
          const cos = (a * a + c * c - b * b) / (2 * a * c), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
          lfK2.copy(lfH).addScaledVector(lfD, a * cos).addScaledVector(lfV, a * sin);
          turn(up, lfF.subVectors(lfK, lfH), lfG.subVectors(lfK2, lfH));
          low.getWorldPosition(lfK);
          foot.getWorldPosition(lfA);
          turn(low, lfF.subVectors(lfA, lfK), lfG.subVectors(lfT, lfK));
          low.getWorldQuaternion(lqP);
          foot.quaternion.copy(lqP.invert().multiply(lqF));
          foot.updateWorldMatrix(false, true);
        }
      }
      leg.bones.forEach((b, k) => leg.left[k].copy(b.quaternion));
    });
  }
  const planned = new Map<string, [number, number]>();
  let blendNow = 0, entryOff = 0, entryCatch = 0;
  /** [blend seconds, entry offset seconds] for a switch from `previous` (frozen) into `current` */
  function plan(prev: T.AnimationAction, cur: T.AnimationAction, from: Take, to: Take): [number, number] {
    const id = from + "@" + Math.round(prev.time * 60) + ">" + to;
    const hit = planned.get(id);
    if (hit) return hit;
    const t0 = performance.now();
    const base = blendFor(from, to);
    const A = chainFor(prev.getClip()), B = chainFor(cur.getClip()), tPrev = prev.time;
    let err = 0;
    if (entry.check) cur.reset().play();
    const pose = (wPrev: number, t: number) => {
      fkHeld(A, tPrev, B, t, 1 - wPrev);
      if (!entry.check) return;
      // test mode: the mixer's own pose, for the largest difference
      prev.setEffectiveWeight(wPrev);
      cur.setEffectiveWeight(1 - wPrev);
      cur.time = t;
      mixer.update(0);
      tipNode.updateWorldMatrix(true, false);
      hiltNode.updateWorldMatrix(true, false);
      err = Math.max(err, local(tipNode, chk).distanceTo(fkTip), local(hiltNode, chk).distanceTo(fkHilt));
    };
    const at = (node: T.Object3D, out: T.Vector3) => out.copy(node === tipNode ? fkTip : fkHilt);
    let off = 0;
    if (DODGE.has(to) && !DODGE.has(from)) {
      pose(1, 0);
      at(tipNode, tip0);
      at(hiltNode, hilt0);
      const cost = (f: number) => {
        pose(0, f / 60);
        return at(tipNode, tipA).distanceTo(tip0) + at(hiltNode, tipB).distanceTo(hilt0);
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
      at(tipNode, k & 1 ? tipB : tipA);
      if (k) gap += tipA.distanceTo(tipB);
    }
    // Rin 023: the VFX stage draws a move's sweeps from the clip's own blade (from 6 frames before its first hit), not
    // from the blended one, so a blend may not run into that window: from Toàn Thực idle the parry's flash (hit f4) sat
    // up to 1.9 m off the drawn blade for six ticks under round 19's 0.15 s blend.
    const h = (VFXMETA.clips as Record<string, { hits?: number[] }>)[to]?.hits?.[0];
    const cap = h == null ? entry.most : Math.max(base, (h - 6) / 60);
    let blend = Math.min(entry.most, cap, Math.max(base, (1.5 * gap) / entry.speed));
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
        at(tipNode, tipA);
        let most = 0;
        for (let k = 1; k <= n; k++) {
          const w = solo ? 1 : T.MathUtils.smoothstep(k / 60, 0, B);
          pose(1 - w, timeAt(k / 60));
          at(tipNode, k & 1 ? tipB : tipA);
          most = Math.max(most, tipA.distanceTo(tipB) * 60);
        }
        return most;
      };
      const goal = Math.max(entry.speed, 1.1 * run(0, true));
      let pick = base, low = Infinity;
      for (const B of [base, 0.1, 0.15, 0.2, 0.25, entry.most]) {
        if (B < base || B > cap) continue;
        const m = run(B, false);
        if (m < low) (low = m), (pick = B);
        if (m <= goal) break;
      }
      blend = pick;
      top = low;
    }
    const out: [number, number] = [blend, off];
    planned.set(id, out);
    entry.log.push({ from, to, at: Math.round(prev.time * 60), gap: +gap.toFixed(3), blend: +blend.toFixed(3), off: Math.round(off * 60), top: +top.toFixed(1), err: +(err * 1000).toFixed(2), ms: +(performance.now() - t0).toFixed(2) });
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
    unlockFeet();
    if (previous && w < 1 && entry.grip) {
      gripMix(chainFor(previous.getClip()), previous.time, chainFor(current.getClip()), current.time, w);
      hiltNode.updateWorldMatrix(true, false);
      held.copy(scene.matrixWorld).invert().multiply(hiltNode.matrixWorld).multiply(gM);
      held.decompose(relic.position, relic.quaternion, relic.scale);
      gripped = true;
    } else if (gripped) {
      // the mixer only writes a value that changed since its last tick: put the take's own blade pose back
      fk(chainFor(current.getClip()), current.time, chainFor(current.getClip()), current.time, 0);
      mats[wIx].decompose(relic.position, relic.quaternion, relic.scale);
      gripped = false;
    }
    tmp.fill(0);
    face(key, current.time, tmp, w);
    if (previous) face(prevKey, previous.time, tmp, 1 - w);
    param.set(tmp);
    scene.parent?.updateWorldMatrix(true, false);
    scene.updateMatrixWorld(true);
    lockFeet(dt);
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
