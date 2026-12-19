// HIYUKI's katana skill effects, 1:1 with the UE Niagara reference in size (H), coverage and lifetime.
// Layer names, frames and sizes come from work/vfx-ref/hiyuki/ue-katana-iai/spec.json (clip frames at 30 fps,
// 0-based: t = f / 30). Every layer is a function of the frame f; `track` holds where the blade and hips are on each
// frame of the clip, sampled once when the clip loads.
import * as T from "three";
import {
  arcPoint, billboard, clamp01, crescent, env, GLOW, GOLD, groundDecal, H, ICE, Ribbon, rng, screenLayer, shards, smooth, Sparks, WHITE,
} from "./prims";
import { trainingDummy } from "./dummy";
import { CUT_BORN } from "./timing";

export type Track = { tip: T.Vector3[]; base: T.Vector3[]; hips: T.Vector3[] };
const UP = new T.Vector3(0, 1, 0);

export function katanaFx(track: Track) {
  const group = new T.Group();
  group.name = "hiyuki_katana_fx";
  const N = track.hips.length;
  const at = (arr: T.Vector3[], f: number, out: T.Vector3) => {
    const i = Math.max(0, Math.min(N - 1, f));
    const a = Math.floor(i),
      b = Math.min(N - 1, a + 1);
    return out.copy(arr[a]).lerp(arr[b], i - a);
  };
  // The dummy stands on the dash line, 2.3 m from where she starts it (the reference keeps it about 1.5 H off her
  // guard; the dash passes through it and ends 1 m beyond).
  const s0 = track.hips[84].clone().setY(0),
    s1 = track.hips[104].clone().setY(0);
  const dashDir = s1.clone().sub(s0).normalize();
  const D = s0.clone().addScaledVector(dashDir, 2.3);
  const end = track.hips[200].clone().setY(0);
  const faceA = Math.atan2(s0.x - D.x, s0.z - D.z),
    faceB = Math.atan2(end.x - D.x, end.z - D.z);
  const dummy = trainingDummy(D, faceA, faceB);
  group.add(dummy.root);

  const add = <O extends T.Object3D>(o: O) => (group.add(o), o);
  const rib = (n: number, core = ICE, glow = GLOW) => {
    const r = new Ribbon(n, core, glow);
    add(r.mesh);
    return r;
  };
  const bb = (color = ICE, rays = 0, sharp = 8) => {
    const b = billboard(color, rays, sharp);
    add(b.mesh);
    return b;
  };
  const light = new T.PointLight(0x9fcfff, 0, 9, 1.6);
  light.name = "hiyuki_katana_light";

  // ---- layers
  const L = {
    trail: rib(24),
    cut1: rib(40),
    cut1Needle: rib(2, WHITE),
    cut1Halo: bb(GLOW),
    cut2: rib(40),
    cut2Needle: rib(2, WHITE),
    rings: [rib(56), rib(56), rib(56)],
    spinBurst: bb(WHITE, 14, 10),
    sliver: rib(8, WHITE),
    pop: bb(WHITE),
    aura: shards(420, ICE),
    auraGlow: bb(GLOW),
    bladeGlow: rib(10, ICE),
    iaiFlash: bb(ICE, 13, 8),
    iaiStreak: rib(24, ICE),
    groundLine: groundDecal("line", 15, ICE),
    gatherFog: groundDecal("fog", 10, new T.Color(0.55, 0.65, 0.85)),
    gather: Array.from({ length: 9 }, () => rib(20)),
    pillar: rib(2, GLOW, GLOW),
    starburst: bb(ICE, 19, 7),
    starSpikes: shards(26, WHITE),
    dome: Array.from({ length: 6 }, () => rib(64)),
    domeFloor: groundDecal("fog", 8.6, new T.Color(0.5, 0.62, 0.9)),
    flash: screenLayer(WHITE, true),
    dark: screenLayer(new T.Color(0, 0.01, 0.04), false),
    cuts: Array.from({ length: 14 }, () => rib(2, ICE)),
    slash2: groundDecal("segs", 6, ICE),
    scars: groundDecal("segs", 12, new T.Color(0.004, 0.008, 0.018), true),
  };
  // Sparks need their own objects (orbiting, iai, motes, dome sparkles share one pool each).
  const frosted = [L.cut1, L.cut2, ...L.rings, L.iaiStreak, ...L.gather, ...L.dome];
  for (const rb of frosted) rb.mat.uniforms.uFlow.value = 1;
  for (const rb of L.cuts) rb.mat.uniforms.uCut.value = 1;
  const orbit = new Sparks(240),
    iaiSparks = new Sparks(70),
    motes = new Sparks(70),
    sparkle = new Sparks(940),
    fragments = new Sparks(420);
  for (const s of [orbit, iaiSparks, motes, sparkle, fragments]) add(s.points);
  for (const k of ["aura", "starSpikes"] as const) add(L[k].mesh);
  for (const k of ["groundLine", "gatherFog", "domeFloor", "slash2", "scars"] as const) add(L[k].mesh);
  add(L.flash.mesh);
  add(L.dark.mesh);

  // Ground marks: two fresh slashes after the dash, and the scars the space cuts leave.
  const r0 = rng(77);
  for (let k = 0; k < 3; k++) {
    const a = -0.4 + k * 0.35 + r0() * 0.1;
    const len = 1.6 + r0();
    L.slash2.u.uSeg.value[k].set(Math.cos(a) * -len / 2, Math.sin(a) * -len / 2, Math.cos(a) * len / 2, Math.sin(a) * len / 2);
  }
  L.slash2.u.uW.value = 0.025;
  const cutDirs: { p: T.Vector3; d: T.Vector3; born: number }[] = [];
  const r1 = rng(4242);
  for (let k = 0; k < 14; k++) {
    // Straight cuts through the space around the dummy: steep, diagonal and a few flat ones, one born every ~1.5 f.
    const yaw = r1() * Math.PI,
      pitch = (k % 4 === 3 ? 0.1 : 0.45 + r1() * 0.9) * (r1() < 0.5 ? 1 : -1);
    const d = new T.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)).normalize();
    if (k === 1) d.copy(dashDir).multiplyScalar(-1).addScaledVector(UP, 0.4).normalize();
    const p = D.clone().add(new T.Vector3((r1() - 0.5) * 2.2, 0.4 + r1() * 1.6, (r1() - 0.5) * 2.2));
    if (k === 1) p.copy(D).setY(1.23);
    cutDirs.push({ p, d, born: CUT_BORN[k] });
    // Where the cut meets the floor, a scar 1.5-4 H long along its ground direction.
    if (k < 16) {
      const g = new T.Vector2(d.x, d.z).normalize();
      const len = (1.5 + r1() * 2.5) * H;
      const c = new T.Vector2(p.x - D.x, p.z - D.z).multiplyScalar(0.6);
      L.scars.u.uSeg.value[k].set(c.x - (g.x * len) / 2, -(c.y - (g.y * len) / 2), c.x + (g.x * len) / 2, -(c.y + (g.y * len) / 2));
    }
  }
  L.scars.u.uW.value = 0.031;
  for (const m of [L.slash2.mesh, L.scars.mesh, L.domeFloor.mesh]) m.position.set(D.x, 0.012, D.z);

  const v = new T.Vector3(),
    w = new T.Vector3(),
    c = new T.Vector3(),
    e1 = new T.Vector3(),
    e2 = new T.Vector3(),
    hero = new T.Vector3(),
    chest = new T.Vector3();
  const toHero = new T.Vector3();
  const side = new T.Vector3();

  function update(f: number) {
    at(track.hips, f, hero);
    for (const rb of frosted) rb.mat.uniforms.uFrame.value = f;
    const frost = Math.max(smooth(17, 20, f) * (1 - smooth(55, 62, f)), smooth(93, 96, f) * (1 - smooth(103, 107, f)), smooth(164, 172, f) * (1 - smooth(228, 236, f)));
    const crystalOn = smooth(164, 200, f) * (1 - smooth(265, 280, f));
    dummy.update(f, frost, crystalOn);
    dummy.chestAt(chest);
    toHero.subVectors(hero, D).setY(0).normalize();
    side.crossVectors(UP, toHero).normalize();
    let lightI = 0;

    // Blade trail on her own swings: a soft blue ribbon behind the tip on fast frames.
    {
      const n = L.trail.n,
        span = 5;
      let speed = 0;
      at(track.tip, f, v);
      at(track.tip, f - 1, w);
      speed = v.distanceTo(w) * 30;
      const on = smooth(5, 9, speed) * (f > 4 ? 1 : 0);
      L.trail.set(
        (k, out) => at(track.tip, f - span + (span * k) / (n - 1), out).lerp(at(track.base, f - span + (span * k) / (n - 1), w), 0.18),
        (k) => 0.05 * (k / (n - 1)),
        (k) => (k / (n - 1)) ** 1.5,
        on * 0.55,
      );
    }

    // cut1 · f15-25: rising diagonal crescent wrapped round the dummy's front, 2.9 H long, plus a white needle.
    {
      c.copy(chest).addScaledVector(toHero, -0.25);
      e1.copy(toHero).multiplyScalar(-0.84).addScaledVector(side, 0.54).normalize();
      e2.copy(UP).multiplyScalar(0.78).addScaledVector(side, 0.57).addScaledVector(toHero, 0.34).normalize();
      crescent(L.cut1, f, { c, e1, e2, r: 1.55, a0: -1.55, a1: 1.45, f0: 15, f1: 18.5, lag: 2, gone: 25, w: 0.2, i: 1.4 });
      const ni = env(f, 16.5, 17.5, 24);
      w.copy(toHero).multiplyScalar(0.81).addScaledVector(UP, 0.53).addScaledVector(side, 0.22).normalize();
      L.cut1Needle.set((k, out) => out.copy(chest).addScaledVector(w, (k - 0.5) * 3.6).addScaledVector(toHero, 0.45), () => 0.035, () => 1, ni * 1.6);
      L.cut1Halo.set(w.copy(chest).addScaledVector(toHero, -0.25), 1.5 * H, env(f, 15, 17, 22) * 0.55);
      lightI += env(f, 15, 17.5, 24) * 3;
    }
    // cut2 · f26-35: near-vertical cut, 2.4 H, with a vertical white streak 1.9 H.
    {
      c.copy(chest).addScaledVector(toHero, -0.2);
      e1.copy(side).addScaledVector(toHero, 0.2).normalize();
      e2.copy(UP).addScaledVector(side, -0.18).normalize();
      crescent(L.cut2, f, { c, e1, e2, r: 1.3, a0: 1.45, a1: -1.5, f0: 26, f1: 28.6, lag: 1.6, gone: 35, w: 0.22, i: 1.4 });
      L.cut2Needle.set((k, out) => out.copy(chest).addScaledVector(e2, (k - 0.5) * 1.9 * H).addScaledVector(toHero, 0.3), () => 0.05, () => 1, env(f, 26.5, 27.5, 32) * 1.8);
      lightI += env(f, 26, 28, 34) * 3;
    }
    // orbit sparks · f29-42: blue motes circling the dummy.
    {
      let n = 0;
      if (f > 29 && f < 42) {
        const r = rng(31);
        for (let k = 0; k < 190; k++) {
          const a = r() * 6.28 + (f - 29) * (0.12 + r() * 0.1),
            rad = 0.6 + r() * 1.0,
            y = chest.y - 0.6 + r() * 1.4 + (f - 29) * 0.02;
          v.set(D.x + Math.cos(a) * rad, y, D.z + Math.sin(a) * rad);
          orbit.put(n++, v, 0.025 + r() ** 3 * 0.084, env(f, 29, 33, 42) * (0.7 + r()) * (1 + Math.sin(k + f * 0.72)), k % 8 ? ICE : GOLD);
        }
      }
      orbit.done(n);
    }
    // spin rings · f41-61: three tilted arcs of 3 H diameter spinning round the dummy, a burst at f53.
    {
      const i = env(f, 41, 50, 61, 1.2);
      L.rings.forEach((rb, k) => {
        if (i <= 0) return rb.set(() => {}, () => 0, () => 0, 0);
        const tilt = 0.12 + k * 0.16,
          spin = (f - 41) * (0.38 + k * 0.05) + k * 2.1;
        c.copy(D).setY(0.75 + k * 0.28);
        e1.set(Math.cos(spin), Math.sin(tilt) * Math.sin(spin * 0.5), Math.sin(spin)).normalize();
        e2.crossVectors(w.set(Math.sin(tilt), Math.cos(tilt), 0), e1).normalize();
        const len = 2.4 + k * 0.6;
        rb.set((j, out) => arcPoint(c, e1, e2, 1.5 * H, (len * j) / (rb.n - 1), out), (j) => 0.065 * Math.sin((Math.PI * (j + 0.5)) / rb.n) ** 0.5 * (0.4 + j / rb.n), (j) => 0.2 + 0.8 * j / rb.n, i * 1.3);
      });
      L.spinBurst.set(chest, 0.6 * H, env(f, 52, 53, 56) * 1.6);
      lightI += i * 1.5 + env(f, 52, 53, 57) * 4;
      // A small white sliver leaves the dummy at f58 and flies off.
      const u = clamp01((f - 58) / 8);
      at(track.hips, 60, w);
      L.sliver.set((k, out) => out.copy(chest).lerp(w.setY(1.0), u * 0.8 + k * 0.05), () => 0.03, () => 1, env(f, 58, 60, 66) * 1.5);
    }
    // charge · f69-86: white pop round her (2.1 H), then a blue aura of ice shards (3.5 H) and the glowing blade.
    {
      v.copy(hero).setY(0.85);
      L.pop.set(v, 1.05 * H * (0.6 + 0.4 * smooth(69, 72, f)), env(f, 69, 71, 74, 1.2) * 0.8);
      L.auraGlow.set(v, 1.7 * H, env(f, 72, 76, 85) * 0.25);
      let n = 0;
      const ai = env(f, 72, 76, 85, 0.85);
      if (ai > 0) {
        const r = rng(99);
        for (let k = 0; k < 420; k++) {
          const phase = r() * 6.283;
          const y = r() * 1.31 - 0.31;
          const planar = Math.sqrt(1 - y * y);
          const t = smooth(74, 85, f + r() * 2);
          const a = phase + (f - 72) * (0.035 + r() * 0.06) + 0.7 * t;
          const radius = (0.71 + r() * 0.29) * 1.75 * H * (1 - 0.92 * t);
          w.set(Math.cos(a) * planar, y, Math.sin(a) * planar);
          c.copy(v).addScaledVector(w, radius);
          const tw = (0.5 + 0.5 * Math.cos(phase * 5 + f * (0.5 + r()))) ** 3;
          w.x -= Math.sin(a) * 0.7;
          w.z += Math.cos(a) * 0.7;
          L.aura.put(n++, c, w.normalize(), 0.024 + r() ** 3 * 0.12, 0.026 + r() * 0.06,
            ai * (0.2 + tw * 1.45), k % 5 ? GLOW : ICE);
          fragments.put(k, c, 0.055 + r() * 0.17, ai * (0.12 + tw * 1.4), k % 4 ? GLOW : ICE);
        }
      }
      L.aura.done(n);
      const bi = env(f, 75, 78, 87, 0.6);
      L.bladeGlow.set((k, out) => at(track.base, f, out).lerp(at(track.tip, f, w), 0.12 + (0.9 * k) / (L.bladeGlow.n - 1)), () => 0.04, () => 1, bi * 1.6);
      lightI += env(f, 69, 71, 76) * 6 + ai * 2;
    }
    // iai dash · f86-107: white flash on the dummy (2.2 H), a 3.2 H streak along the dash, white-gold sparks.
    {
      c.copy(chest);
      L.iaiFlash.set(c, 1.1 * H, env(f, 86, 88, 91.5, 1.3) * 0.95);
      const si = env(f, 88, 90, 98);
      at(track.hips, 87, w).setY(0.95);
      at(track.hips, 97, v).setY(0.9);
      v.addScaledVector(dashDir, 0.6);
      const head = clamp01((f - 87) / 4);
      L.iaiStreak.set((k, out) => out.copy(w).lerp(v, (k / (L.iaiStreak.n - 1)) * head), (k) => 0.2 * Math.sin((Math.PI * (k + 0.5)) / L.iaiStreak.n) ** 0.6, (k) => 0.3 + 0.7 * k / L.iaiStreak.n, si * 1.5);
      let n = 0;
      if (f > 88 && f < 99) {
        const r = rng(5);
        for (let k = 0; k < 70; k++) {
          const dt = (f - 88) / 30,
            sp = 2 + r() * 5;
          const dir = w.set(r() - 0.5, r() * 0.8, r() - 0.5).normalize();
          v.copy(chest).addScaledVector(dir, sp * dt);
          v.y -= 4 * dt * dt;
          iaiSparks.put(n++, v, 0.04 + r() * 0.08, env(f, 88, 89, 98) * (0.6 + r()), r() < 0.5 ? GOLD : WHITE);
        }
      }
      iaiSparks.done(n);
      const gi = env(f, 94, 98, 107);
      L.slash2.mesh.visible = gi > 0;
      for (let k = 0; k < 3; k++) L.slash2.u.uOn.value[k] = gi > 0 ? smooth(94, 97, f) : 0;
      L.slash2.u.uI.value = gi;
      lightI += env(f, 86, 88, 93) * 8;
    }
    // gather · f122-160: ground line (9 H), fog fan (6 H), crescents circling her, a faint pillar, gold motes.
    {
      const gi = env(f, 122, 135, 158, 0.8);
      L.groundLine.mesh.visible = gi > 0;
      L.groundLine.mesh.position.set(hero.x, 0.015, hero.z);
      L.groundLine.u.uI.value = gi * 0.9;
      L.groundLine.u.uW.value = 0.03;
      const fi = env(f, 122, 140, 160, 0.9);
      L.gatherFog.mesh.visible = fi > 0;
      L.gatherFog.mesh.position.set(hero.x, 0.02, hero.z);
      L.gatherFog.u.uI.value = fi * 0.75;
      L.gatherFog.u.uT.value = f / 30;
      L.gather.forEach((rb, k) => {
        const r = rng(500 + k * 7919);
        const born = 122 + r() * 20,
          life = 14 + r() * 12;
        const local = (f - born) / life;
        if (local < 0 || local > 1 || f > 159) return rb.set(() => {}, () => 0, () => 0, 0);
        const rad = (1.0 + r() * 1.6) * (1 - 0.5 * smooth(150, 159, f));
        const a = r() * 6.28 + local * (1.5 + r());
        const y = 0.25 + r() * 2.15 + local * 0.55;
        c.set(hero.x + Math.cos(a) * rad, y, hero.z + Math.sin(a) * rad);
        e1.set(Math.cos(a + 1.57), (k % 2 ? 1 : -1) * (0.52 + r() * 1.6), Math.sin(a + 1.57)).normalize();
        e2.crossVectors(e1, UP).normalize();
        const span = (0.5 + r() * 0.75) * H;
        rb.set(
          (j, out) => arcPoint(c, e2, e1, 0.7, (j / (rb.n - 1) - 0.5) * (span / 0.7), out),
          (j) => 0.05 * Math.sin((Math.PI * (j + 0.5)) / rb.n) ** 0.8,
          (j) => 0.3 + 0.7 * j / rb.n,
          Math.sin(Math.PI * local) * 0.89,
        );
      });
      L.pillar.set((k, out) => out.copy(hero).setY(k * 4 * H), () => 0.32 * H, (k) => 1 - k * 0.85, env(f, 127, 142, 156) * 0.065);
      let n = 0;
      if (f > 122 && f < 161) {
        const r = rng(123);
        for (let k = 0; k < 60; k++) {
          const a = r() * 6.28 + f * 0.01 * (r() - 0.5),
            rad = 0.4 + r() * 1.8;
          v.set(hero.x + Math.cos(a) * rad, 0.3 + r() * 2.2 + Math.sin(f * 0.05 + k) * 0.1, hero.z + Math.sin(a) * rad);
          motes.put(n++, v, 0.02 + r() * 0.055, env(f, 122, 135, 161, 0.7) * (0.3 + r()), r() < 0.7 ? GOLD : ICE);
        }
      }
      motes.done(n);
      lightI += gi * 1.2;
    }
    // starburst · f159-166 at her front (3.5 H), spikes flying out.
    {
      v.copy(hero).addScaledVector(toHero, -0.6).setY(1.0);
      const si = env(f, 159, 161, 166, 1.4);
      L.starburst.set(v, 1.75 * H, si * 0.59);
      let n = 0;
      if (si > 0) {
        const r = rng(808);
        for (let k = 0; k < 26; k++) {
          const dir = w.set(r() - 0.5, r() - 0.35, r() - 0.5).normalize();
          const d = smooth(159, 165, f) * (0.6 + r() * 1.4);
          c.copy(v).addScaledVector(dir, d);
          L.starSpikes.put(n++, c, dir, 0.15 + r() * 0.33, 0.09, si * 1.1, ICE);
        }
      }
      L.starSpikes.done(n);
      lightI += si * 4;
    }
    // dome · f163-201: rotating arcs on a 4.7 H dome round the dummy, sparkle bands, lit floor; implodes at f198.
    {
      const di = env(f, 163, 175, 199, 0.4) * (1 - smooth(197, 201, f));
      const shrink = 1 - 0.45 * smooth(196, 201, f);
      const R = 2.35 * H * shrink;
      L.dome.forEach((rb, k) => {
        if (di <= 0) return rb.set(() => {}, () => 0, () => 0, 0);
        const r = rng(900 + k);
        if (k === 0) {
          // The ground ring.
          c.copy(D).setY(0.05);
          e1.set(1, 0, 0);
          e2.set(0, 0, 1);
          const a0 = (f - 163) * 0.25;
          return rb.set((j, out) => arcPoint(c, e1, e2, R, a0 + (j / (rb.n - 1)) * 5.2, out), (j) => 0.05 * (0.3 + 0.7 * j / rb.n), (j) => 0.2 + 0.8 * j / rb.n, di * 1.4);
        }
        // Great-circle arcs on the dome, each turning about its own axis.
        const yaw = r() * 6.28 + (f - 163) * (0.05 + r() * 0.06) * (r() < 0.5 ? 1 : -1);
        const tilt = 0.25 + r() * 1.1;
        c.copy(D).setY(0.05);
        e1.set(Math.cos(yaw), 0, Math.sin(yaw));
        e2.set(-Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt) * 1.3, Math.cos(yaw) * Math.cos(tilt)).normalize();
        // A travelling highlight along a complete arch avoids detached ends over empty space.
        const phase = (f - 163) * (0.16 + r() * 0.1) + r() * 6;
        const crest = (j: number) => 0.5 + 0.5 * Math.cos(phase - Math.PI * j / (rb.n - 1));
        rb.set(
          (j, out) => arcPoint(c, e1, e2, R, (j / (rb.n - 1)) * Math.PI, out),
          (j) => 0.012 + 0.024 * crest(j) ** 2,
          (j) => 0.09 + 0.91 * crest(j) ** 3,
          di * 1.21,
        );
      });
      let n = 0;
      if (di > 0.004) {
        const r = rng(321);
        // Distribute glitter along the actual rendered arcs, leaving holes between bands.
        for (let k = 0; k < 940; k++) {
          const rb = L.dome[k % L.dome.length];
          const t = r() * (rb.n - 1);
          const j = Math.floor(t);
          const points = rb.mesh.geometry.getAttribute("position");
          const scatter = 0.14 + 0.63 * r() ** 2;
          v.fromBufferAttribute(points, j * 2).lerp(w.fromBufferAttribute(points, j * 2 + 2), t - j);
          v.x += (r() - 0.5) * scatter;
          v.y += (r() - 0.25) * scatter;
          v.z += (r() - 0.5) * scatter;
          const tw = (0.5 + 0.5 * Math.sin(f * (0.42 + r() * 0.5) + k)) ** 2;
          sparkle.put(n++, v, 0.04 + r() ** 3 * 0.144, di * (0.2 + 4.3 * tw) * (0.35 + t / rb.n), k % 9 ? ICE : GOLD);
        }
      }
      sparkle.done(n);
      const fl = env(f, 163, 180, 201, 0.5);
      L.domeFloor.mesh.visible = fl > 0;
      L.domeFloor.u.uI.value = fl * 0.7;
      L.domeFloor.u.uT.value = f / 30;
      L.dark.set(env(f, 196, 199.5, 201.5, 0.6) * 0.45);
      lightI += di * 2.5;
    }
    // flash and space cuts · f201-235: white frame (gone by f207), then 14 straight cuts born one after another.
    {
      // Measured on the reference: the frame whitens over ref 402-404 (f201-202), drops by f203.5 and keeps a faint
      // veil to about f207.
      L.flash.set(env(f, 200.8, 201.5, 203.5, 1) * 0.55 + env(f, 201, 202, 207, 1.5) * 0.2);
      L.cuts.forEach((rb, k) => {
        const cd = cutDirs[k];
        const age = f - cd.born;
        if (age < 0 || f > 236) return rb.set(() => {}, () => 0, () => 0, 0);
        const grow = clamp01(age / 1.5);
        const i = (age < 4 ? 2.2 : 1) * (1 - smooth(226, 236, f));
        const wid = 0.029 + 0.044 * Math.exp(-age / 2.2);
        rb.set((j, out) => out.copy(cd.p).addScaledVector(cd.d, (j - 0.5) * 2 * 7.5 * grow), () => wid, () => 1, i * 0.95);
      });
      lightI += env(f, 200.8, 201.5, 206) * 14;
    }
    // Reuse the aura pool during the disjoint cut and crumble windows.
    {
      let n = L.aura.mesh.count;
      if (f >= 201 && f < 238) {
        for (let k = 0; k < cutDirs.length; k++) {
          const cut = cutDirs[k], age = f - cut.born;
          if (age <= 0 || age >= 14) continue;
          const r = rng(377 + k);
          for (let j = 0; j < 18; j++) {
            v.copy(cut.p).addScaledVector(cut.d, (r() - 0.5) * 5);
            w.set(r() - 0.5, r(), r() - 0.5);
            v.addScaledVector(w, age * 0.12);
            v.y -= 0.005 * age ** 2;
            fragments.put(n++, v, 0.03 + r() * 0.08, 1.7 * (1 - age / 14), j % 6 ? ICE : GOLD);
          }
        }
      }
      if (f > 228 && f < 282) {
        const r = rng(214);
        for (let k = 0; k < 160; k++) {
          const y = r() * 1.8, age = f - (228 + (1 - y / 1.8) * 37 + r() * 4);
          const angle = r() * 6.28 + age * 0.08, radius = 0.05 + r() * 0.32;
          const size = 0.035 + r() * 0.105;
          if (age < 0 || age > 16) continue;
          v.set(D.x + Math.cos(angle) * radius, y + 0.04 * age, D.z + Math.sin(angle) * radius);
          fragments.put(n++, v, size, env(age, 0, 3, 16) * (1 - smooth(274, 282, f)) * 2.7, k % 3 ? ICE : GLOW);
        }
      }
      fragments.done(n);
    }
    // ground scars · from f202 to the end, revealed as the cuts land.
    {
      const on = f > 202;
      L.scars.mesh.visible = on;
      for (let k = 0; k < 14; k++) L.scars.u.uOn.value[k] = on ? smooth(cutDirs[k].born, cutDirs[k].born + 3, f) : 0;
      L.scars.u.uI.value = 0.97;
    }
    light.position.copy(chest).setY(1.4);
    light.intensity = lightI;
  }

  return { group, light, update, dummyAt: D };
}
