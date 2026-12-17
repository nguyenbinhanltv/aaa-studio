// @ts-nocheck
// Ported unchanged from work/rin-kit04/vfxw/m4/moves_old.js (vfx4 hand-made moves; the m4 hybrid keeps E, P and IN).
// Milestone 4 effects. f = frame of the string, m = {id, start, hits, next}, F = toolbox, V = screen layer.
// Shapes are Rin's (gold, black, ruby, eclipse); size, light and clock follow the reference windows
// (rin-express/kit/vfx/windows.json: box, white, effect cover, rise / hold / fall) at each move's peak frame.
const WHITE = [7.0, 6.4, 5.0], GOLDW = [5.6, 4.4, 2.6], GOLD = [3.0, 1.75, 0.5], CHAMP = [1.9, 1.5, 1.0], RUBY = [2.8, 0.07, 0.24], RUBYW = [4.2, 0.9, 1.0], VIOL = [1.4, 0.5, 2.6];
const mul = (c, k) => c.map((x) => x * k);

function sparks(F, f, h, at, n, o) {   // streaks flying out of `at` from frame h
  const t = f - h; if (t < 0 || t > o.life) return;
  for (let i = 0; i < n; i++) {
    const a = F.hash(i * 7 + o.seed) * Math.PI * 2, e = (F.hash(i * 13 + o.seed) - 0.3) * (o.up ?? 1.2), sp = o.speed * (0.4 + 0.8 * F.hash(i * 3 + o.seed));
    const dir = F.V(Math.cos(a) * Math.cos(e), Math.sin(e) + (o.lift ?? 0), Math.sin(a) * Math.cos(e)).normalize();
    const life = o.life * (0.5 + 0.5 * F.hash(i * 5 + o.seed)); if (t > life) continue;
    const p = at.clone().addScaledVector(dir, sp * t); p.y -= (o.grav ?? 0.004) * t * t;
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
const toCam = (F, p) => { const n = F.camera.position.clone().sub(p); n.y = 0; return n.normalize(); };
const freeChain = (F, f) => { const P = F.chain(f); return F.held(0, f) < 0.5 ? P : null; };

export const MOVES = {
  // ---- E Vòng Nhật Thực: hit 1, the released chain closes into a ring around her and a wide flat ring of gold light sweeps
  // round at waist height (reference: 4.9 H wide, rise 4, hold 5, fall 6); hit 2, the ring tightens on the foe, a ruby
  // band and a short burst. Between the hits the free chain carries a thin gold thread.
  E(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H(), c = F.sample("Socket_Ground_Center", h1);
    const e1 = F.env(f - h1, 4, 2, 6);
    if (e1 > 0.01) {
      const ring = F.V(c.x, 0.3 * H, c.z), R = 2.6 * H;
      F.disc(ring, R, { cA: GOLD, cB: mul(GOLD, 0.5), gain: 0.75 * e1, ring: 0.84, ringW: 0.09, fill: 0.18 });
      F.disc(ring.clone().setY(0.15 * H), R * 0.8, { cA: GOLD, cB: GOLD, gain: 0.45 * e1, ring: 0.9, ringW: 0.04, fill: 0.05 });
      const sw = (k, rr, hi) => Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2 + (f - h1) * 0.09 + k; return F.V(c.x + Math.cos(a) * rr, (0.15 + hi * (0.5 - 0.5 * Math.sin(a))) * H, c.z + Math.sin(a) * rr); }), L = sw(0, R * 0.82, 1.9);
      const L2 = sw(2.2, R * 0.6, 2.6); F.thread(L2, L2.map((_, i) => 0.05 + 0.22 * e1 * Math.sin(Math.PI * i / 48)), { core: GOLD, edge: mul(GOLD, 0.6), gain: 0.5 * e1, coreW: 0.15, seed: 4 });
      F.thread(L, L.map((_, i) => 0.1 + 0.45 * e1 * Math.pow(Math.sin(Math.PI * i / 48), 0.4)), { core: GOLD, edge: GOLD, gain: 0.6 * e1, coreW: 0.2, seed: 2 });
      sparks(F, f, h1, ring, 50, { speed: 0.14, life: 8, w: 0.016, seed: 3, up: 1.0, lift: 0.6, color: GOLD });
    }
    const P = freeChain(F, f);
    if (P && f > h1 - 14 && f < m.start + 100) F.thread(P.slice(1, 18), 0.03, { core: GOLDW, edge: GOLD, gain: 0.6 * (1 - F.sm(m.start + 84, m.start + 100, f)) });
    const foe = F.foe().setY(1.0), e2 = F.env(f - h2, 3, 3, 8);
    if (e2 > 0.01) {
      const r = (0.9 - 0.5 * F.sm(h2 - 3, h2 + 2, f)) * H, L = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return foe.clone().add(F.V(Math.cos(a) * r, 0.15 * Math.sin(a * 3), Math.sin(a) * r)); });
      F.thread(L, 0.06 + 0.1 * e2, { core: RUBYW, edge: RUBY, gain: 0.9 * e2, dark: 0.5, seed: 5 }, true);
      F.burst(foe, 0.55 * H, 0.55 * H, 0, { cA: GOLDW, cB: RUBY, gain: 0.8 * e2, rays: 12, coreR: 0.1, rayLen: 0.9, ring: 0.45, ringW: 0.03, sharp: 30, seed: 7 });
      sparks(F, f, h2, foe, 24, { speed: 0.08, life: 10, w: 0.013, seed: 9, rubyEvery: 2 });
    }
    V.dim = 1 - 0.08 * F.sm(m.start + 10, h1 - 4, f) * (1 - F.sm(h2 + 10, h2 + 30, f));
    V.flash = Math.max(V.flash, 0.03 * F.env(f - h1, 1, 1, 4));
    V.shake = Math.max(V.shake, (f >= h1 ? 0.02 * Math.exp(-(f - h1) / 3) : 0) + (f >= h2 ? 0.03 * Math.exp(-(f - h2) / 3) : 0));
  },

  // ---- S Bán Ảnh: the dash leaves dark posed afterimages (bone snapshots of her own pose a few frames back); at frame 5
  // a thin horizontal ruby-white glint across her chest is the "on time" tell (reference: rise 3, hold 3, fall 7, small)
  S(f, m, F, V) {
    const H = F.H(), t = f - m.start, pk = m.start + 5;
    for (const [lag, a] of [[4, 0.22], [8, 0.15], [12, 0.09]]) {
      const w = F.sm(m.start + 1, m.start + 4, f) * (1 - F.sm(m.start + 10, m.start + 16, f));
      if (w > 0.01 && t - lag >= 0) F.ghost(f - lag, { color: [0.05, 0.02, 0.08], alpha: a * w });
    }
    const g = F.env(f - pk, 3, 0, 8);
    if (g > 0.01) {
      const at = F.sample("Socket_Ground_Center", pk).setY(1.15 * H * 0.62);
      F.burst(at, 2.6 * H, 0.05 * H, 0, { cA: RUBYW, cB: RUBY, gain: 0.8 * Math.sqrt(g), rays: 2, coreR: 0.15, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 11 });
      F.burst(at.clone().add(F.V(0, 0.35 * H, 0)), 0.5 * H, 0.45 * H, 0, { cA: VIOL, cB: mul(VIOL, 0.5), gain: 0.55 * g, rays: 9, coreR: 0.3, rayLen: 0.8, ring: 0.55, ringW: 0.05, sharp: 14, seed: 12 });
      F.disc(F.sample('Socket_Ground_Center', pk), 0.45 * H, { cA: RUBYW, cB: RUBY, gain: 0.6 * g, ring: 0.8, ringW: 0.05, fill: 0.1 });
    }
  },

  // ---- C Viền Lửa: point-blank counter. A black mirrored shadow rises at her old spot and cuts the other half of the X;
  // hit 1 the chain's diagonal cut as a white-gold band and a huge flash at the foe (reference: white 27 %, cover 34 %,
  // 94 % of the width, rise 3, hold 7, fall 19), hit 2 a second, weaker flash where the two cuts cross.
  C(f, m, F, V) {
    const [h1, h2] = m.hits, H = F.H(), foe = F.foe().setY(1.0);
    const sh = F.sm(m.start + 2, m.start + 6, f) * (1 - F.sm(h2 + 6, h2 + 16, f));
    if (sh > 0.01) F.ghost(f, { mirror: true, offset: F.V(0, 0, 0).sub(F.sample("Socket_Ground_Center", f)).add(F.sample("Socket_Ground_Center", m.start)).setY(0), color: [0.02, 0.0, 0.03], alpha: 0.7 * sh });
    F.sweep(f, h1 - 6, h1 + 3, 7, 0.05, 1.0, { core: WHITE, edge: GOLD, gain: 1.2 * (1 - F.sm(h1 + 4, h1 + 12, f)), coreW: 0.4, tail: 1.2, seed: 21, ext: 0.4, taper: 0.5 });
    F.sweep(f, h2 - 6, h2 + 3, 7, 0.05, 1.0, { core: WHITE, edge: RUBY, gain: 1.0 * (1 - F.sm(h2 + 4, h2 + 14, f)), coreW: 0.35, dark: 0.5, tail: 1.1, seed: 22, ext: 0.4, taper: 0.6 });
    const e1 = F.env(f - h1, 3, 0, 22), e2 = F.env(f - h2, 2, 0, 10), hot = F.env(f - h1, 3, 0, 7);
    F.burst(foe, 16 * H, 0.9 * H, 0.05, { cA: GOLD, cB: mul(GOLD, 0.6), gain: 0.3 * e1, rays: 2, coreR: 0.1, rayLen: 1.0, ring: 0, ringW: 0, sharp: 50, seed: 28 });
    F.burst(foe, 4.4 * H, 4.6 * H, 0.2, { cA: GOLD, cB: mul(GOLD, 0.6), gain: 0.15 * e1, rays: 24, coreR: 0.1, rayLen: 1.0, ring: 0.3, ringW: 0.02, sharp: 26, seed: 23 });
    F.burst(foe, 1.0 * H, 1.0 * H, 0, { cA: WHITE, cB: GOLDW, gain: 0.33 * Math.sqrt(e1), rays: 8, coreR: 0.3, rayLen: 0.6, ring: 0, ringW: 0, sharp: 16, seed: 29 });
    F.burst(foe, 1.3 * H, 1.1 * H, 0, { cA: WHITE, cB: GOLDW, gain: 0.8 * hot, rays: 10, coreR: 0.35, rayLen: 0.7, ring: 0.6, ringW: 0.05, sharp: 16, seed: 24 });
    F.burst(foe.clone().add(F.V(0, 0.2, 0)), 1.6 * H, 0.9 * H, -0.5, { cA: GOLDW, cB: RUBYW, gain: 0.35 * e2, rays: 14, coreR: 0.15, rayLen: 0.9, ring: 0.4, ringW: 0.03, sharp: 30, seed: 25 });
    sparks(F, f, h1, foe, 60, { speed: 0.16, life: 14, w: 0.018, seed: 26 });
    sparks(F, f, h2, foe, 30, { speed: 0.12, life: 12, w: 0.015, seed: 27, rubyEvery: 2 });
    V.flash = Math.max(V.flash, 0.12 * F.env(f - h1, 1, 1, 6) + 0.05 * F.env(f - h2, 1, 1, 4));
    V.dim = 1 - 0.12 * F.sm(m.start, h1 - 2, f) * (1 - F.sm(h2 + 12, h2 + 32, f));
    V.shake = Math.max(V.shake, (f >= h1 ? 0.06 * Math.exp(-(f - h1) / 3) : 0) + (f >= h2 ? 0.04 * Math.exp(-(f - h2) / 3) : 0));
  },

  // ---- P Khóa Nguyệt: the parry. The chain disc in front flares, a thin cross flash (one level, one upright) at the
  // contact and the disc's rim breaks into pieces (reference: 36 % wide, 60 % tall, rise 4, hold 9, fall 13)
  P(f, m, F, V) {
    const h = m.hits[0], H = F.H(), P = F.chain(h), c = P.slice(1, 17).reduce((a, b) => a.add(b), F.V(0, 0, 0)).divideScalar(16);
    const n = F.foe().sub(c); n.y = 0; n.normalize();
    const e = F.env(f - h, 4, 3, 13);
    if (e > 0.01) {
      F.burst(c.clone().setY(1.55 * H), 0.7 * H, 1.55 * H, 0, { cA: [0.5, 0.8, 1.9], cB: [0.25, 0.45, 1.3], gain: 0.8 * e, noDepth: true, onHit: true, rays: 2, coreR: 0.25, rayLen: 1.0, ring: 0, ringW: 0, sharp: 30, seed: 36 });
      F.disc(c, 1.7 * H, { stand: n, cA: GOLD, cB: mul(GOLD, 0.5), gain: 0.7 * e, ring: 0.62, ringW: 0.04, fill: 0.12, cracks: 0, grow: 1, seed: 31, split: 1 });
      F.burst(c, 0.1 * H, 1.6 * H, 0, { cA: WHITE, cB: GOLDW, gain: 0.5 * F.env(f - h, 4, 0, 16), rays: 2, coreR: 0.2, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 32 });
      F.burst(c, 2.2 * H, 0.14 * H, 0, { cA: GOLD, cB: mul(GOLD, 0.6), gain: 0.5 * e, rays: 2, coreR: 0.2, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 33 });
      F.burst(c, 0.3 * H, 0.3 * H, 0, { cA: WHITE, cB: RUBY, gain: 0.7 * F.env(f - h, 1, 2, 6), rays: 8, coreR: 0.3, rayLen: 0.6, ring: 0.6, ringW: 0.05, sharp: 18, seed: 34 });
    }
    sparks(F, f, h + 2, c, 36, { speed: 0.1, life: 14, w: 0.014, seed: 35, up: 1.4 });
    V.flash = Math.max(V.flash, 0.05 * F.env(f - h, 1, 1, 4));
    V.shake = Math.max(V.shake, f >= h ? 0.03 * Math.exp(-(f - h) / 3) : 0);
  },

  JA() {},

  // ---- J Nhật Lạc: the plunge. A gold streak follows the blade down; on contact a tall burst, ruby-black spikes that fan
  // out low along the floor and black cracks (reference: 38 % wide, 62 % tall, white 11.6 %, rise 4, hold 5, fall 10)
  J(f, m, F, V) {
    const h = m.hits[0], H = F.H(), at = F.sample("Socket_Weapon_Tip", h).setY(0);
    F.track(f, m.start + 10, h, 8, (t) => F.sample("Socket_Weapon_Tip", t), 0.12, { core: WHITE, edge: GOLD, gain: 0.9 * (1 - F.sm(h + 1, h + 6, f)), coreW: 0.4, tail: 1.3, seed: 41 });
    const e = F.env(f - h, 4, 0, 11), hot = F.env(f - h, 4, 0, 5);
    F.burst(at.clone().setY(0.9 * H), 0.2 * H, 1.3 * H, 0.35, { cA: [4, 3.6, 5.6], cB: VIOL, gain: 0.18 * hot, rays: 2, coreR: 0.2, rayLen: 1.0, ring: 0, ringW: 0, sharp: 30, seed: 47 });
    F.burst(at.clone().setY(0.5 * H), 1.45 * H, 1.6 * H, 0, { cA: [0.85, 0.22, 2.0], cB: [0.6, 0.15, 1.4], gain: 2.0 * e, rays: 22, coreR: 0.08, rayLen: 1.0, ring: 0.3, ringW: 0.02, sharp: 20, seed: 48 });
    F.burst(at.clone().setY(0.6 * H), 0.9 * H, 1.1 * H, 0, { cA: GOLDW, cB: RUBY, gain: 0.25 * e, rays: 18, coreR: 0.08, rayLen: 1.0, ring: 0.3, ringW: 0.02, sharp: 34, seed: 42 });
    F.burst(at.clone().setY(0.15 * H), 0.4 * H, 0.4 * H, 0, { cA: GOLDW, cB: GOLD, gain: 0.4 * e, rays: 8, coreR: 0.3, rayLen: 0.6, ring: 0.55, ringW: 0.05, sharp: 18, seed: 43 });
    const sp = F.sm(h, h + 3, f) * (1 - F.sm(h + 14, h + 24, f));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + F.hash(i + 140) * 0.4, r = (0.15 + 0.25 * F.hash(i + 141)) * H;
      const base = at.clone().add(F.V(Math.cos(a) * r, 0, Math.sin(a) * r)), dir = F.V(Math.cos(a), 0.35 + 0.4 * F.hash(i + 142), Math.sin(a));
      F.spike(base, dir, 0.05 + 0.04 * F.hash(i + 143), (0.4 + 0.5 * F.hash(i + 144)) * H * sp, 0.4 + 0.5 * F.env(f - h, 1, 2, 8), 0.25 * F.env(f - h, 1, 2, 5), 1);
    }
    F.disc(at, 0.9 * H, { cA: [1.3, 0.3, 2.6], cB: [0.8, 0.2, 1.8], gain: 1.2 * e, ring: 0.7, ringW: 0.12, fill: 0.8 });
    const cf = 1 - F.sm(h + 24, h + 40, f);
    if (cf > 0.01) F.disc(at, 1.3 * H, { gain: cf, cracks: F.sm(h - 1, h + 6, f), grow: 0.3 + 0.7 * F.sm(h, h + 6, f), seed: 44, dark: 0.35 * F.sm(h, h + 5, f) * cf, lift: 0.002 });
    sparks(F, f, h, at.clone().setY(0.1), 40, { speed: 0.11, life: 14, w: 0.015, seed: 45, lift: 0.4 });
    puffs(F, f, h + 1, at.clone().setY(0.1), 8, { life: 30, r: 0.7, size: 0.7, alpha: 0.45, seed: 46, rise: 0.5 });
    V.flash = Math.max(V.flash, 0.04 * F.env(f - h, 1, 0, 5));
    V.shake = Math.max(V.shake, f >= h ? 0.07 * Math.exp(-(f - h) / 4) : 0);
  },

  // ---- IN Rạng Đông: she walks out of a thin upright slit of light; at the call the pieces line up along the arm; the
  // hit is one long level sweep of the great blade (reference: 74 % wide, 36 % tall, rise 5, hold 1, fall 19)
  IN(f, m, F, V) {
    const h = m.hits[0], H = F.H(), st = F.sample("Socket_Ground_Center", m.start);
    const sl = F.env(f - m.start - 2, 2, 4, 12);
    if (sl > 0.01) F.burst(st.clone().setY(0.55 * H), 0.05 * H, 0.75 * H, 0, { cA: WHITE, cB: GOLD, gain: 0.8 * sl, rays: 2, coreR: 0.25, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 51 });
    const call = m.start + 24, P = freeChain(F, f);
    if (P && f >= call - 8 && f < h) F.thread(P.slice(1, 18), 0.03, { core: GOLDW, edge: GOLD, gain: 0.8 * F.sm(call - 8, call, f) });
    F.sweep(f, h - 7, h + 4, 9, 0.0, 1.0, { core: GOLDW, edge: GOLD, gain: 0.8 * (0.55 + 0.6 * F.env(f - h, 5, 0, 19)) * (1 - F.sm(h + 1, h + 12, f)), coreW: 0.35, tail: 1.5, seed: 52, ext: 0.6, taper: 0.4 });
    const tip = F.sample("Socket_Weapon_Tip", h), e = F.env(f - h, 5, 0, 30), hot = F.env(f - h, 5, 0, 1), mid = F.sample("Socket_Weapon_Base", h).lerp(tip, 0.4);
    F.burst(mid, 5.0 * H, 2.0 * H, 0.25, { cA: GOLD, cB: mul(GOLD, 0.5), gain: 0.09 * e, rays: 2, coreR: 0.12, rayLen: 1.0, ring: 0, ringW: 0, sharp: 40, seed: 58 });
    sparks(F, f, h, mid, 50, { speed: 0.16, life: 14, w: 0.014, seed: 59, up: 2.4, lift: 0.5, color: GOLD });
    F.burst(mid, 3.4 * H, 0.35 * H, 0.25, { cA: WHITE, cB: GOLDW, gain: 0.2 * Math.pow(e, 0.25), rays: 2, coreR: 0.12, rayLen: 1.0, ring: 0, ringW: 0, sharp: 40, seed: 57 });
    F.burst(mid, 5.0 * H, 0.5 * H, 0.25, { cA: WHITE, cB: GOLDW, gain: 0.4 * hot, rays: 2, coreR: 0.12, rayLen: 1.0, ring: 0, ringW: 0, sharp: 40, seed: 56 });
    F.burst(tip, 1.7 * H, 0.12 * H, 0, { cA: WHITE, cB: GOLDW, gain: 0.55 * e, rays: 2, coreR: 0.15, rayLen: 1.0, ring: 0, ringW: 0, sharp: 60, seed: 53 });
    sparks(F, f, h, tip, 30, { speed: 0.12, life: 12, w: 0.014, seed: 54, up: 0.6 });
    if (f >= m.start + 46 && f < m.start + 60) sparks(F, f, m.start + 46, F.sample("Socket_Weapon_Tip", m.start + 46), 24, { speed: 0.05, life: 14, w: 0.012, seed: 55, color: CHAMP });
    V.flash = Math.max(V.flash, 0.05 * F.env(f - h, 1, 1, 4));
    V.shake = Math.max(V.shake, f >= h ? 0.03 * Math.exp(-(f - h) / 3) : 0);
  },

  // ---- OUT Hoàng Hôn: one cluster flies to the partner as a small gold mote with a thread; at the end she comes apart in
  // faint gold flakes from the hem up (reference: almost no light, white 0.2 %, cover 0.5 %, hold 6, fall 24)
  OUT(f, m, F, V) {
    const H = F.H(), s = m.start, g = F.sample("Socket_Ground_Center", f);
    let lone = -1; for (let i = 0; i < 16; i++) if (F.held(i, s + 12) < 0.5) { lone = i; break; }
    if (lone >= 0 && f >= s + 6 && f <= s + 28) {
      const p = F.core(lone, f); F.burst(p, 0.06 * H, 0.06 * H, 0, { cA: GOLDW, cB: GOLD, gain: 0.7 * (1 - F.sm(s + 22, s + 28, f)), rays: 6, coreR: 0.3, rayLen: 0.7, ring: 0.5, ringW: 0.05, sharp: 18, seed: 61 });
      F.track(f, s + 8, s + 30, 6, (t) => F.core(lone, t), 0.03, { core: GOLDW, edge: GOLD, gain: 0.5, coreW: 0.5, tail: 1.2, seed: 62 });
    }
    const d = s + 30;
    const ga = Math.pow(F.env(f - d, 0, 6, 24), 1.5);
    if (ga > 0.01) { const c = F.sample('Socket_Ground_Center', d), L = Array.from({ length: 33 }, (_, i) => { const a = -0.4 + 2.6 * i / 32; return F.V(c.x + Math.cos(a) * 1.7 * H * 1.8, 0.03, c.z + Math.sin(a) * 1.7 * H * 1.0); });
      F.thread(L, L.map((_, i) => 0.12 * Math.sin(Math.PI * i / 32)), { core: GOLD, edge: mul(GOLD, 0.6), gain: 0.5 * ga, coreW: 0.25, dark: 0.4, seed: 63 }); }
    if (f >= d) for (let i = 0; i < 18; i++) {     // soft motes drifting up from her, the lightest pieces
      const t = f - d; if (t > 30) break; const a = F.hash(i + 660) * Math.PI * 2, y = (0.3 + 1.3 * F.hash(i + 661)) * H + 0.04 * t;
      F.burst(g.clone().add(F.V(Math.cos(a) * 0.35 * H, y, Math.sin(a) * 0.35 * H)), 0.07 * H, 0.07 * H, 0, { cA: mul(GOLD, 0.5), cB: mul(GOLD, 0.3), gain: 0.5 * (1 - t / 30), rays: 4, coreR: 0.4, rayLen: 0.6, ring: 0, ringW: 0, sharp: 10, seed: 670 + i });
    }
    if (f >= d) for (let i = 0; i < 120; i++) {
      const t = f - d, wh = i % 3 === 0, life = wh ? (F.hash(i + 640) < 0.4 ? 30 : 4) : 30; if (t > life) continue;
      const a = F.hash(i + 610) * Math.PI * 2, r = 0.3 * H * (0.4 + F.hash(i + 620)) + 0.02 * t, y = (0.05 + 1.0 * F.hash(i + 630)) * H + 0.03 * t;
      const p = g.clone().add(F.V(Math.cos(a) * r, y, Math.sin(a) * r)), k = wh ? 1 - F.sm(life - 2, life, t) : Math.pow(1 - t / life, 1.5);
      F.spark(p, F.V(0, 0.05, 0), 0.04, mul(wh ? WHITE : GOLD, (wh ? 0.9 : 0.4) * k));
    }
  },
};
