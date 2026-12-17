// @ts-nocheck
// Ported from work/rin-kit04/vfx/moves.js (milestone 2 toolbox VFX for A1-A5 and F). Change: A4's swing centre is
// measured every frame (the stage cached it in its fixed world; the game's world follows her).
// What each move draws. f = frame of the string, m = {id, start, hits, next}, F = toolbox, V = screen layer.
// Shapes are Rin's (gold, black, ruby, eclipse); sizes and light follow the reference measurements (vfx.json).
const WHITE = [7.0, 6.4, 5.0], GOLDW = [5.6, 4.4, 2.6], GOLD = [3.0, 1.75, 0.5], CHAMP = [1.9, 1.5, 1.0], RUBY = [2.8, 0.07, 0.24], RUBYW = [4.2, 0.9, 1.0];
const mul = (c, k) => c.map((x) => x * k);
const memo = {};

function sparks(F, f, h, at, n, o) {   // streaks flying out of `at` from frame h
  const t = f - h; if (t < 0 || t > o.life) return;
  for (let i = 0; i < n; i++) {
    const a = F.hash(i * 7 + o.seed) * Math.PI * 2, e = (F.hash(i * 13 + o.seed) - 0.3) * (o.up ?? 1.2), sp = o.speed * (0.4 + 0.8 * F.hash(i * 3 + o.seed));
    const dir = F.V(Math.cos(a) * Math.cos(e), Math.sin(e) + (o.lift ?? 0), Math.sin(a) * Math.cos(e)).normalize();
    const life = o.life * (0.5 + 0.5 * F.hash(i * 5 + o.seed)); if (t > life) continue;
    const p = at.clone().addScaledVector(dir, sp * t); p.y -= 0.004 * t * t;
    const k = 1 - t / life, len = dir.clone().multiplyScalar(sp * (o.stretch ?? 2.2) * k + 0.02);
    const c = i % (o.rubyEvery ?? 4) === 0 ? RUBYW : o.color ?? GOLDW;
    F.spark(p, len, o.w * (0.6 + 0.6 * F.hash(i + o.seed)), c.map((x) => x * k * (o.gain ?? 1)));
  }
}
function puffs(F, f, h, at, n, o) {   // thin black smoke
  const t = f - h; if (t < 0 || t > o.life) return;
  for (let i = 0; i < n; i++) {
    const a = F.hash(i * 11 + o.seed) * Math.PI * 2, r = o.r * (0.3 + F.hash(i * 17 + o.seed));
    const p = at.clone().add(F.V(Math.cos(a) * r * (0.4 + t / o.life), (o.rise ?? 0.3) * (t / o.life) + F.hash(i) * 0.2, Math.sin(a) * r * (0.4 + t / o.life)));
    const k = Math.sin(Math.PI * Math.min(1, t / o.life));
    F.smoke(p, F.V(0, 1, 0), o.size * (0.6 + t / o.life), [o.alpha * k, F.hash(i * 3 + o.seed), 0]);
  }
}

export const MOVES = {
  // ---- A1 Hồng Ấn: straight gold streak along the thrust, a tall burst at the tip, a ruby seal from the left palm
  A1(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H();
    F.sweep(f, h1 - 6, h1 + 1, 6, 0.4, 1.0, { core: WHITE, edge: GOLD, gain: 1.1 * (1 - F.sm(h1 + 1, h1 + 7, f)), coreW: 0.25, tail: 1.1, seed: 1, ext: 0.3, taper: 0.4 });
    const tip = F.sample("Socket_Weapon_Tip", h1), e1 = F.env(f - h1, 1, 2, 8);
    F.burst(tip, 1.25 * H, 3.3 * H, 0.04, { cA: GOLD, cB: RUBY, gain: 1.35 * e1, rays: 13, coreR: 0.04, rayLen: 1.0, ring: 0.2, ringW: 0.0, sharp: 34, seed: 3 });
    F.burst(tip, 0.42 * H, 0.42 * H, 0, { cA: GOLDW, cB: GOLD, gain: 1.0 * e1, rays: 7, coreR: 0.3, rayLen: 0.6, ring: 0.62, ringW: 0.04, sharp: 18, seed: 4 });
    sparks(F, f, h1, tip, 30, { speed: 0.1, life: 12, w: 0.016, seed: 11, up: 1.6, color: GOLD });
    puffs(F, f, h1, tip, 5, { life: 20, r: 0.25, size: 0.45, alpha: 0.35, seed: 2 });
    const seal = F.sample("Socket_Hand_L", h2).lerp(tip, 0.35), e2 = F.env(f - h2, 2, 3, 8);
    F.burst(seal, 0.3 * H, 0.3 * H, (f - h2) * 0.04, { cA: RUBY, cB: RUBY, gain: 0.55 * e2, rays: 8, coreR: 0.1, rayLen: 0.85, ring: 0.55 + 0.02 * Math.max(0, f - h2), ringW: 0.03, sharp: 70, seed: 7 });
    sparks(F, f, h2, seal, 16, { speed: 0.07, life: 10, w: 0.012, seed: 21, rubyEvery: 2, gain: 0.7, color: GOLD });
    puffs(F, f, h2, seal, 4, { life: 18, r: 0.2, size: 0.4, alpha: 0.3, seed: 5 });
    V.shake = Math.max(V.shake, f >= h1 ? 0.025 * Math.exp(-(f - h1) / 3) : 0);
  },

  // ---- A2 Song Nguyệt: crescent of the closed blade, then the thrown chain as a thick white band (ruby rim, dark lower edge), then the crescent of its 180-degree return
  A2(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H();
    F.sweep(f, h1 - 5, h1 + 4, 6, 0.1, 1.0, { core: WHITE, edge: RUBY, gain: 0.5 + 0.9 * F.env(f - h1, 2, 1, 3), coreW: 0.45, dark: 0.5, tail: 1.0, seed: 2, ext: 1.1, taper: 0.75 });
    const beam = F.env(f - h2, 2, 2, 2);
    if (beam > 0.01) {
      const P = F.chain(f), dir = P.at(-1).clone().sub(P[0]).normalize(), a0 = P[0].clone().addScaledVector(dir, -2.6), a1 = P.at(-1).clone().addScaledVector(dir, 5.5).add(F.V(0, 4.1, 0)), L = Array.from({ length: 24 }, (_, i) => a0.clone().lerp(a1, i / 23));
      const ws = L.map((_, i) => { const u = i / (L.length - 1); return (0.1 + 3.3 * beam) * (1 - 0.75 * u) * Math.pow(Math.sin(Math.PI * (0.03 + 0.94 * u)), 0.35); });
      F.thread(L, ws, { core: WHITE, edge: RUBY, gain: 0.5 * beam, coreW: 0.13, dark: 0.7, seed: 4 });
      const hp = F.foe(); hp.y = 1.1;
      F.burst(hp, 0.55 * H, 1.6 * H, 0.1, { cA: RUBYW, cB: RUBY, gain: 0.55 * beam, rays: 11, coreR: 0.03, rayLen: 1.0, ring: 0.3, ringW: 0.0, sharp: 40, seed: 19 });
    }
    F.sweep(f, h2 + 1, m.next + 2, 7, 0.35, 1.0, { core: GOLDW, edge: RUBY, gain: 0.7 * (1 - F.sm(m.next, m.next + 5, f)), coreW: 0.3, dark: 0.85, tail: 1.0, seed: 5, taper: 0.8 });
    const mid = Math.round((h1 + h2) / 2), term = F.sample("A03 • Terminus", mid);
    F.burst(term, 0.55 * H, 0.55 * H, 0, { cA: GOLD, cB: RUBY, gain: 0.9 * F.env(f - mid, 2, 1, 3), rays: 10, coreR: 0.2, rayLen: 0.85, ring: 0.5, ringW: 0.03, sharp: 26, seed: 9 });
    if (F.held(0, f) < 0.5 && beam < 0.3) F.thread(F.chain(f).slice(0, 18), 0.03, { core: RUBYW, edge: RUBY, gain: 0.9 });
    F.track(f, h2 + 1, m.next, 9, (t) => { const p = F.sample("A03 • Terminus", t); p.y = 0.04; return p; }, 0.45, { core: CHAMP, edge: mul(CHAMP, 0.4), gain: 0.4 * (1 - F.sm(m.next, m.next + 8, f)), coreW: 0.6, tail: 1.4, seed: 3, flat: true });
    sparks(F, f, h2, F.sample("A03 • Terminus", h2), 34, { speed: 0.13, life: 10, w: 0.016, seed: 31, color: GOLD });
    V.dim = 1 - 0.05 * F.sm(h1 - 8, h1, f) * (1 - F.sm(m.next, m.next + 8, f));
    V.shake = Math.max(V.shake, f >= h2 ? 0.035 * Math.exp(-(f - h2) / 3) : 0);
  },

  // ---- A3 Tinh Vũ: five clusters fall one after another; gold spikes rise along an arc behind the foe, from both ends inward; the last, at the foe, is tallest, with a ring and a column
  A3(f, m, F, V) {
    const H = F.H(), foe = F.foe(); foe.y = 0;
    if (!memo.A3) {
      const used = new Set(); memo.A3 = m.hits.map((h) => { let best = -1, y = 9; for (let i = 0; i < 16; i++) { if (used.has(i) || F.held(i, h) > 0.5) continue; const q = F.core(i, h).y; if (q < y) { y = q; best = i; } } used.add(best); return best; });
    }
    const first = m.hits[0], end = m.hits.at(-1), gone = F.sm(end + 3, end + 7, f);
    const away = foe.clone().sub(F.sample("Socket_Ground_Center", first)); away.y = 0; away.normalize();
    const R = 2.7 * H, K = 12;
    for (let k = 0; k <= K; k++) for (const sgn of k === K ? [1] : [-1, 1]) {
      const th = sgn * (1 - k / K) * 1.75, dirA = F.V(away.x * Math.cos(th) - away.z * Math.sin(th), 0, away.x * Math.sin(th) + away.z * Math.cos(th));
      const base = foe.clone().addScaledVector(dirA, k === K ? 0 : R * (0.75 + 0.25 * (1 - k / K)));
      const born = first + 2 + (end - first - 2) * (k / K), g = F.sm(born, born + 3, f) * (1 - gone);
      const tall = (k === K ? 1.6 : 0.5 + 0.6 * k / K) * H * (0.85 + 0.3 * F.hash(k * 3 + sgn));
      const lean = F.V(dirA.x * 0.22, 1, dirA.z * 0.22);
      F.spike(base, lean, (k === K ? 0.12 : 0.06) + 0.02 * F.hash(k), tall * g, 0.7 + 0.4 * F.env(f - born, 1, 2, 10), 1.0 * F.env(f - born - 1, 1, 1, 4), 0);
      if (k < K) F.spike(base.clone().addScaledVector(dirA, 0.22), F.V(dirA.x * 0.5, 1, dirA.z * 0.5), 0.04, tall * 0.55 * g, 0.7, 0, 0);
    }
    m.hits.forEach((h, k) => {
      const i = memo.A3[k]; if (i < 0) return;
      F.track(f, h - 7, h, 4, (t) => F.core(i, t), 0.08, { core: WHITE, edge: GOLD, gain: 1, coreW: 0.5, tail: 1.3, seed: k });
      const p = F.core(i, h); p.y = 0;
      F.burst(p.clone().setY(0.3), 0.42 * H, 0.42 * H, 0, { cA: GOLDW, cB: GOLD, gain: 2.3 * F.env(f - h, 1, 2, k < m.hits.length - 1 ? 2 : 5), rays: 12, coreR: 0.14, rayLen: 0.8, ring: 0.45, ringW: 0.03, sharp: 26, seed: k * 5 });
      F.column(p, 0.04, 1.5 * H, GOLDW, 0.6 * F.env(f - h, 1, 0, 2));   // a thin shaft that shows over her shoulder when she stands between the camera and the hit
      F.disc(p, 0.9 * H, { cA: GOLD, cB: GOLD, gain: F.env(f - h, 1, 1, 8), ring: 0.2 + 0.08 * Math.max(0, f - h), ringW: 0.05, fill: 0.2 });
      sparks(F, f, h, p.clone().setY(0.05), 14, { speed: 0.07, life: 9, w: 0.013, seed: 40 + k, lift: 0.6, color: GOLD });
    });
    F.column(foe, 0.08 + 0.4 * F.sm(end - 3, end, f), 3.4 * H, GOLDW, 0.72 * F.env(f - end, 3, 0, 3));
    F.disc(foe, 2.2 * H, { cA: GOLDW, cB: GOLD, gain: F.env(f - end, 1, 1, 4), ring: 0.3 + 0.05 * Math.max(0, f - end), ringW: 0.03, fill: 0.25 });
    sparks(F, f, end + 4, foe.clone().setY(0.5), 50, { speed: 0.07, life: 12, w: 0.016, seed: 77, lift: 0.4, stretch: 1.2, color: GOLD });
    V.dim = 1 - 0.09 * F.sm(first - 10, first, f) * (1 - F.sm(end + 6, end + 14, f));
    V.shake = Math.max(V.shake, f >= end ? 0.03 * Math.exp(-(f - end) / 3) : 0);
  },

  // ---- A4 Đảo Nguyệt: the ruby's trail, and at the hits a standing ring (gold above, ruby below) turned toward the camera; the slam raises black dust
  A4(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H();
    const P = (t) => F.sample("Socket_Weapon_Tip", t);
    { const c = F.V(0, 0, 0); let n = 0; for (let t = h1 - 5; t <= h2 + 2; t++) { c.add(P(t)); n++; } c.divideScalar(n); let r = 0; for (let t = h1 - 5; t <= h2 + 2; t++) r += P(t).distanceTo(c) / n; memo.A4 = { c, r }; }
    const { c, r } = memo.A4, end = 1 - F.sm(h2 + 3, h2 + 9, f);
    const run = (up) => F.track(f, h1 - 8, h2 + 3, 24, (t) => P(t), 0.1, { core: up ? WHITE : RUBYW, edge: up ? GOLD : RUBY, gain: end * (0.45 + 0.8 * F.env(f - (up ? h1 : h2), 2, 1, 4)), coreW: 0.4, tail: 0.7, taper: false, seed: up ? 1 : 2, keep: (t) => (P(t).y > c.y) === up });
    run(true); run(false);
    const toCam = F.camera.position.clone().sub(c); toCam.y = 0; const n = toCam.normalize();
    const RR = 1.75 * H, cc = c.clone(); cc.y = 1.45 * H;
    const ring = Math.max(F.env(f - h1, 1, 0, 3), 0.45 * F.env(f - h2, 1, 0, 3));
    if (ring > 0.01) F.disc(cc, RR / 0.7, { stand: n, cA: WHITE, cB: RUBYW, gain: 1.3 * ring, ring: 0.7, ringW: 0.028, split: 1, seed: 6 });
    const slam = F.sample("Socket_Weapon_Tip", h2 + 2); slam.y = 0;
    F.burst(slam.clone().setY(0.2), 0.32 * H, 0.24 * H, 0, { cA: GOLD, cB: RUBY, gain: 0.5 * F.env(f - h2 - 2, 1, 2, 5), rays: 14, coreR: 0.12, rayLen: 0.7, ring: 0.4, ringW: 0.03, sharp: 26, seed: 13 });
    F.disc(slam, 0.7 * H, { cA: GOLD, cB: RUBY, gain: F.env(f - h2 - 2, 1, 1, 8), ring: 0.2 + 0.07 * Math.max(0, f - h2 - 2), ringW: 0.05, fill: 0.15 });
    puffs(F, f, h2 + 2, slam.clone().setY(0.1), 8, { life: 26, r: 0.5, size: 0.6, alpha: 0.5, seed: 8, rise: 0.4 });
    sparks(F, f, h2 + 2, slam.clone().setY(0.05), 18, { speed: 0.08, life: 9, w: 0.013, seed: 51, lift: 0.5, color: GOLD });
    if (F.held(0, f) < 0.5) F.thread(F.chain(f).slice(0, 18), 0.025, { core: RUBYW, edge: RUBY, gain: 0.8 });
    V.dim = 1 - 0.1 * F.sm(h1 - 12, h1 - 2, f) * (1 - F.sm(m.next, m.next + 8, f));
    V.shake = Math.max(V.shake, f >= h2 + 2 ? 0.04 * Math.exp(-(f - h2 - 2) / 3) : 0);
  },

  // ---- A5 Nhật Miện: crown of clusters over the foe, it falls (gold column); then the flat white-gold corona, ruby-black spikes that stand 0.6 s, black cracks
  A5(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H(), foe = F.foe();
    const free = []; for (let i = 0; i < 16; i++) if (F.held(i, f) < 0.5) free.push(F.core(i, f));
    if (free.length > 3 && f < h2 + 4) {
      const c = free.reduce((a, b) => a.add(b), F.V(0, 0, 0)).divideScalar(free.length);
      free.sort((a, b) => Math.atan2(a.z - c.z, a.x - c.x) - Math.atan2(b.z - c.z, b.x - c.x));
      const g = (f < h1 ? F.sm(h1 - 26, h1 - 8, f) : 1 - F.sm(h1, h1 + 6, f)) * 0.9 + 0.8 * F.env(f - h2, 2, 2, 4);
      F.thread(free, 0.03, { core: GOLDW, edge: GOLD, gain: g }, true);
      free.forEach((p, i) => F.burst(p, 0.07 * H, 0.07 * H, 0, { cA: GOLDW, cB: RUBY, gain: 0.6 * g, rays: 6, coreR: 0.25, rayLen: 0.8, ring: 0.6, ringW: 0.05, sharp: 18, seed: i }));
    }
    // hit 1: crown slams down, gold column and burst
    const e1 = F.env(f - h1, 2, 3, 8), g1 = foe.clone(); g1.y = 0;
    F.column(g1, 0.36, 2.2 * H, GOLD, 0.65 * e1);
    F.burst(g1.clone().setY(0.6), 0.7 * H, 0.95 * H, 0, { cA: GOLD, cB: RUBY, gain: 0.6 * e1, rays: 20, coreR: 0.16, rayLen: 0.95, ring: 0.5, ringW: 0.02, sharp: 36, seed: 17 });
    F.disc(g1, 1.4 * H, { cA: GOLDW, cB: GOLD, gain: e1, ring: 0.25 + 0.06 * Math.max(0, f - h1), ringW: 0.04, fill: 0.35 });
    sparks(F, f, h1, g1.clone().setY(0.3), 40, { speed: 0.1, life: 12, w: 0.014, seed: 61, lift: 0.5 });
    // hit 2: flat corona, ring wave, spikes, cracks
    const at = F.sample("Socket_Ground_Center", h2).lerp(g1, 0.5); at.y = 0;
    const e2 = F.env(f - h2, 3, 3, 17);
    F.burst(at.clone().setY(0.55), 2.0 * H, 1.6 * H, 0, { cA: [6.3, 5.4, 3.8], cB: GOLD, gain: 0.42 * e2, rays: 36, coreR: 0.16, rayLen: 0.8, ring: 0.62, ringW: 0.05, sharp: 22, seed: 23 });
    F.disc(at, 2.1 * H, { cA: GOLDW, cB: GOLD, gain: e2, ring: 0.2 + 0.035 * Math.max(0, f - h2), ringW: 0.035, fill: 0.2 });
    const stand = 36, sp = F.sm(h2, h2 + 4, f) * (1 - F.sm(h2 + stand, h2 + stand + 8, f));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + F.hash(i + 90) * 0.3, r = (0.5 + 0.9 * F.hash(i + 91)) * H * 0.6;
      const base = at.clone().add(F.V(Math.cos(a) * r, 0, Math.sin(a) * r));
      const dir = F.V(Math.cos(a) * (0.5 + 0.4 * F.hash(i + 92)), 1, Math.sin(a) * (0.5 + 0.4 * F.hash(i + 92)));
      F.spike(base, dir, 0.06 + 0.05 * F.hash(i + 93), (0.5 + 0.7 * F.hash(i + 94)) * H * sp, 0.35 + 0.5 * F.env(f - h2, 1, 3, 12), 0.6 * F.env(f - h2, 1, 2, 6), 1);
    }
    F.disc(at, 2.4 * H, { gain: 1 - F.sm(h2 + 30, h2 + 52, f), cracks: F.sm(h2 - 1, h2 + 8, f), grow: 0.25 + 0.75 * F.sm(h2, h2 + 7, f), seed: 4, dark: 0.35 * F.sm(h2, h2 + 6, f), lift: 0.002 });
    sparks(F, f, h2, at.clone().setY(0.2), 70, { speed: 0.13, life: 16, w: 0.016, seed: 71, lift: 0.35 });
    puffs(F, f, h2 + 2, at.clone().setY(0.1), 12, { life: 40, r: 1.2, size: 0.9, alpha: 0.45, seed: 12, rise: 0.6 });
    V.dim = 1 - 0.07 * F.sm(m.start + 20, h1 - 6, f);
    if (f >= h2 - 1) { V.blur = Math.max(V.blur, 0.45 * Math.exp(-Math.max(0, f - h2) / 5)); V.blurAt = at.clone().setY(0.4); }
    V.flash = Math.max(V.flash, 0.04 * F.env(f - h2, 2, 3, 6));
    V.shake = Math.max(V.shake, (f >= h1 ? 0.05 * Math.exp(-(f - h1) / 3) : 0) + (f >= h2 ? 0.09 * Math.exp(-(f - h2) / 4) : 0));
  },
  // ---- F Hồi Thực: the eight clusters come home as long level streams of light that flow in from both sides to the
  // hilt (the reference fills 80 % of the width, 35 % of the height); a thin ruby thread marks each cluster's pull; at the
  // lock a wide flat flare across the hilt holds and fades. Sizes and clock from vfx.json F: rise 20, hold 16, fall 22.
  F(f, m, F, V) {
    const H = F.H(), lock = m.hits[0], t0 = m.start;
    if (!memo.F) {
      memo.F = [];
      for (let i = 0; i < 16; i++) { if (F.held(i, t0 + 4) > 0.5) continue; let a = -1; for (let q = t0 + 4; q <= lock + 6; q++) if (F.held(i, q) > 0.5) { a = q; break; } if (a > 0) memo.F.push({ i, a }); }
      memo.F.sort((x, y) => x.a - y.a);
    }
    const hilt = F.sample("Socket_Weapon_Base", f), cam = F.camera;
    const right = F.V(1, 0, 0).applyQuaternion(cam.quaternion); right.y = 0; right.normalize();
    const toCam = cam.position.clone().sub(hilt); toCam.y = 0; toCam.normalize();
    // overall swell of the move: builds over 20 frames to the lock, holds, then a 22-frame fall
    const swell = F.sm(lock - 32, lock, f) * (1 - F.sm(lock + 6, lock + 31, f));
    memo.F.forEach(({ i, a }, k) => {
      const go = a - 12, p = F.core(i, Math.min(f, a));
      // the pull: a thin ruby thread from the cluster to the hilt just before it leaves
      if (f >= go - 6 && f < a) {
        const L = []; for (let s = 0; s <= 8; s++) L.push(p.clone().lerp(hilt, s / 8));
        F.thread(L, 0.018, { core: RUBYW, edge: RUBY, gain: 0.6 * F.sm(go - 6, go, f) * (1 - F.sm(a - 3, a, f)) });
      }
      F.track(f, go, a, 6, (q) => F.core(i, q), 0.07, { core: WHITE, edge: GOLD, gain: 0.9, coreW: 0.5, tail: 1.2, seed: k });
      // two level streams per cluster, one from each side, flowing to the hilt with a long tail
      for (const side of [-1, 1]) {
        const j = k * 2 + (side > 0 ? 1 : 0), far = (3.2 + 2.2 * F.hash(j + 300)) * side, hgt = (F.hash(j + 310) - 0.45) * 1.6, dep = (F.hash(j + 320) - 0.5) * 2.0;
        const s0 = a - 16 - Math.round(6 * F.hash(j + 330)), s1 = a + 2;
        const path = (q) => {
          const u = Math.pow(F.sm(s0, s1, q), 1.4), start = hilt.clone().addScaledVector(right, far).add(F.V(0, hgt, 0)).addScaledVector(toCam, dep);
          const mid = hilt.clone().addScaledVector(right, far * 0.45).add(F.V(0, hgt * 0.6 + 0.15 * side, 0)).addScaledVector(toCam, dep * 0.5);
          const A = start.clone().lerp(mid, u), B = mid.clone().lerp(hilt, u); return A.lerp(B, u);
        };
        F.track(f, s0, s1, 14, path, 0.10 + 0.05 * F.hash(j + 340), { core: GOLDW, edge: GOLD, gain: 0.2 + 0.5 * swell, coreW: 0.35, tail: 1.6, seed: 50 + j });
      }
      F.burst(hilt, 0.16 * H, 0.16 * H, 0, { cA: GOLDW, cB: RUBY, gain: 0.9 * F.env(f - a, 1, 1, 5), rays: 8, coreR: 0.2, rayLen: 0.8, ring: 0.5, ringW: 0.04, sharp: 20, seed: 30 + k });
    });
    // the flow itself: level streams that keep pouring in from both sides while the move swells (period 12 frames each)
    if (swell > 0.01) for (let j = 0; j < 20; j++) {
      const side = j % 2 ? 1 : -1, P = 12, off = Math.floor(F.hash(j + 400) * P), c = Math.floor((f - off) / P);
      for (const cy of [c - 1, c]) {
        const s0 = off + cy * P, s1 = s0 + 13, h_ = F.hash(j * 31 + cy * 7 + 410), far = (3.4 + 2.4 * F.hash(j * 17 + cy + 420)) * side;
        const hgt = (h_ - 0.45) * 3.2, dep = (F.hash(j * 13 + cy + 430) - 0.5) * 2.4;
        const path = (q) => {
          const u = Math.pow(F.sm(s0, s1, q), 1.3), st = hilt.clone().addScaledVector(right, far).add(F.V(0, hgt, 0)).addScaledVector(toCam, dep);
          const mid = hilt.clone().addScaledVector(right, far * 0.4).add(F.V(0, hgt * 0.5, 0)).addScaledVector(toCam, dep * 0.4);
          const A = st.clone().lerp(mid, u), B = mid.clone().lerp(hilt, u); return A.lerp(B, u);
        };
        F.track(f, s0, s1, 18, path, (0.24 + 0.18 * F.hash(j + 440)) * (0.5 + 0.5 * swell), { core: GOLD, edge: GOLD, gain: 1.0 * swell, coreW: 0.3, tail: 1.8, seed: 70 + j });
      }
    }
    // a small hot core at the hilt that grows with the swell (no round ball: the reference reads flat and wide)
    if (swell > 0.01) F.burst(hilt, (0.10 + 0.12 * swell) * H, (0.10 + 0.12 * swell) * H, 0, { cA: WHITE, cB: GOLD, gain: 0.7 * swell, rays: 6, coreR: 0.25, rayLen: 0.9, ring: 0, ringW: 0, sharp: 30, seed: 41 });
    // the lock: a wide flat flare across the hilt, held then fading, and a second, weaker pulse 11 frames later
    const fl = F.env(f - lock, 1, 6, 20) + 0.45 * F.env(f - lock - 11, 1, 2, 8);
    if (fl > 0.01) {
      F.burst(hilt, 3.4 * H, 0.16 * H, 0, { cA: GOLDW, cB: GOLD, gain: 0.5 * fl, rays: 2, coreR: 0.12, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 43 });
      F.burst(hilt, 1.5 * H, 0.08 * H, 0, { cA: WHITE, cB: GOLDW, gain: 0.55 * fl, rays: 2, coreR: 0.2, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 44 });
    }
    sparks(F, f, lock, hilt, 22, { speed: 0.08, life: 10, w: 0.013, seed: 99, color: GOLD });
    V.dim = 1 - 0.16 * F.sm(t0 + 10, t0 + 24, f) * (1 - F.sm(lock + 14, lock + 34, f));
    V.flash = Math.max(V.flash, 0.03 * F.env(f - lock, 1, 1, 4) + 0.02 * F.env(f - lock - 11, 1, 1, 4));
    V.shake = Math.max(V.shake, f >= lock ? 0.025 * Math.exp(-(f - lock) / 3) : 0);
  },

};
