// @ts-nocheck
// Ported unchanged from work/rin-kit04/vfxw/v2world.js (approved milestones 4-6) for the game; only the import paths differ.
// V2 in the world. Codex's Rin VFX V2 (tools/rin-vfx, commit 3c57884) draws each accent (effects.js draw) and each
// frame's brush key (brushes.js layer + accents) in 1600 x 900 screen units for the video's camera. Here the same code
// runs unchanged in those units, and every point it produces is lifted into the world through a design camera D: the
// camera the video was shot from, placed where our ref camera is, with V2's screen centre on Rin's body centre and one
// unit = H / (char% x 9) metres, so sizes keep the video's ratio to her body. The lift adds what one view drops:
//   - V2's ellipses (arc ry .31, sun ry .21) are drawn as circles tilted so that the design camera sees that ellipse,
//     near side low as V2's own depth term says: a real ring round her, readable from any camera;
//   - thorn blades get faceted crystal bodies and a depth lean, storm branches and spark rays a depth slope;
//   - V2's ground streaks lie on the floor; flares and veils face whatever camera renders.
// From the ref camera the result is V2 frame for frame; from any other camera it is the same object in 3D.
import { PAL, LIFE, v2clock } from "./rinfx";
import * as T from "three";

const { sin, cos, PI, sqrt, max, min, round, floor } = Math;
const sat = (x) => min(1, max(0, x));
const STUDY = [[0.69, 0.55, 1], [1, 0.23, 0.39], [1, 0.76, 0.35], [0.21, 0.47, 1], [1, 0.82, 0.5]];   // + 4: K's pale gold dome (the video's K wave is gold-white, not saturated)   // brushes.js colours
const GAIN = { arc: 0.4, beam: 0.52, thorn: 0.44, sun: 0.33, storm: 0.49 };           // brushes.js update(): strip gain by nearest cue
const hf = (i) => { const s = sin(i * 127.1 + 311.7) * 43758.5453; return s - floor(s); };

export function createV2World(rx) {
  let seed = 1;
  const rand = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const V = () => new T.Vector3();
  // ---- design camera ----
  // D = { B: body centre (world), R, U, F: design camera basis, m: metres per unit, sinE: sine of its pitch, G: floor point under her }
  // sx, sy: the video's spread across / up the screen where V2's reconstruction falls short of it (fitted per move)
const lift = (D, x, y, z = 0, out = V()) => out.copy(D.B).addScaledVector(D.R, (x - 800) * D.m * (D.sx ?? 1)).addScaledVector(D.U, -(y - 450) * D.m * (D.sy ?? 1)).addScaledVector(D.F, -z * D.m);
const aniso = (D, O, P) => { const q = P.clone().sub(O), a = q.dot(D.R), b = q.dot(D.U); return P.addScaledVector(D.R, a * ((D.sx ?? 1) - 1)).addScaledVector(D.U, b * ((D.sy ?? 1) - 1)); };
  const sdir = (D, a, out = V()) => out.copy(D.R).multiplyScalar(cos(a)).addScaledVector(D.U, -sin(a));          // screen direction (y down) in the world
  let miss = null, mul = 1, cloudK = 1;   // cloudK: weight of the soft cloud stamps (type 0)   // miss: { foe, r } drops contact pieces near the foe; mul: branch fade
  const away = (p) => !miss || p.distanceTo(miss.foe) > miss.r;
  // V2 stroke(fn, steps, width, col, power) with fn(u) -> world point (and width scale)
  function stroke(pts, ws, width, col, power) { if (power * mul > 0.001) rx.strokePts(pts, ws, width, col, power * mul); }
  function flare(D, P, r, c, p, a) {   // r in units
    if (p * mul <= 0.001) return;
    const F = rx.facing(P); rx.flare(F, 0, 0, r * D.m, c, p * mul, a);
  }
  function ray2(D, x, y, ang, len, w, col, p, z0 = 0, z1 = 0) {   // V2 ray() in units, lifted, optional depth at ends
    const P = [], dx = cos(ang) * len, dy = sin(ang) * len;
    for (let i = 0; i <= 6; i++) { const u = i / 6; P.push(lift(D, x + dx * u, y + dy * u, z0 + (z1 - z0) * u)); }
    stroke(P, null, w * D.m, col, p);
  }

  // ---------------- effects.js draw(e, t, id), lifted ----------------
  function cue(e, vt, id, D, contact) {
    // TAIL > 1 lets a cue die more slowly after its moment without slowing the sweep before it (V2's lives are short)
    const dt0 = vt - e.time, dt = dt0 > 0 ? dt0 / TAIL : dt0, kind = e.type, life = LIFE[kind];
    if (dt < -life * 0.58 || dt > life) return;
    seed = 96 + id * 371;
    const { p, q, f } = v2clock(dt, life);
    const x = e.x * 1600, y = e.y * 900, r = e.size, a = e.angle;
    const c = e.time >= 63 ? PAL.gold : PAL.violet, alt = c === PAL.gold ? PAL.ice : PAL.rose;
    const A = V(), Bs = V(), Bt = V(), O = lift(D, x, y);
    if (kind === "arc" || kind === "sun") {
      const sweep = kind === "sun" ? 2 * PI : e.time === 19.48 ? 3.22 : 4.42, dir = e.time === 19.48 ? -1 : id % 2 ? 1 : -1;
      const end = 0.5 * PI + dir * (sweep * (q * 0.66 + 0.22 * sat(p)) - 0.21 * sweep), span = sweep * (0.23 + 0.77 * q) * (1 - 0.68 * sat(p));
      for (let j = 0; j < 11; j++) {
        const off = j === 0 ? 0 : (rand() - 0.5) * 0.29, tilt = (rand() - 0.5) * 0.12, angle = a + tilt, rxx = r * (1 + off + p * 0.12);
        const k = max(0.08, kind === "sun" ? 0.21 : 0.31 + tilt);
        // the tilted circle: major axis along the screen angle, minor axis leaning toward the camera by acos(k)
        sdir(D, angle, A); sdir(D, angle + PI / 2, Bs); Bt.copy(Bs).multiplyScalar(k).addScaledVector(D.F, -sqrt(1 - k * k));
        const P = [], ws = [];
        for (let i = 0; i <= 68; i++) {
          const u = i / 68, v = end - dir * (1 - u) * span * (1 - j * 0.043), h = sin(v) * rxx + (sin(v * 3 + j) * r * 0.016) / k, w = cos(v) * rxx;
          P.push(aniso(D, O, O.clone().addScaledVector(A, w * D.m).addScaledVector(Bt, h * D.m))); ws.push(0.26 + u * 1.25);
        }
        stroke(P, ws, r * (j === 0 ? 0.26 : j < 3 ? 0.085 : 0.012) * D.m, j === 3 ? alt : j === 1 ? PAL.pearl : c, f * (j === 0 ? 0.86 : 0.49));
        if (j === 0) flare(D, P[round(0.96 * 68)], r * 0.3, c, f, a - 0.33);
      }
    }
    if (kind === "beam" && contact) {
      for (let j = 0; j < 12; j++) {
        const ang = a + (rand() - 0.5) * 0.076, off = (rand() - 0.5) * 0.15 * r, l = r * (j ? 1 + rand() : 2) * (0.4 + 0.6 * q), z = (hf(id * 31 + j) - 0.5) * r * 0.12;
        ray2(D, x - cos(ang) * l * 0.5 - sin(ang) * off, y - sin(ang) * l * 0.5 + cos(ang) * off, ang, l, r * (j === 0 ? 0.18 : j < 3 ? 0.065 : 0.01), j === 2 ? alt : c, f * (j === 0 ? 1 : 0.51), z, -z);
      }
      flare(D, O, 0.47 * r, c, f, a);
    }
    const ground = kind === "sun" && e.time > 70 && e.time < 86;
    if (ground) {   // V2 floor streaks, laid on the floor round her: screen x along the floor, screen y into depth
      const Rf = D.R.clone().setY(0).normalize(), Ff = D.F.clone().setY(0).normalize();
      for (let j = 0; j < 16; j++) {
        const h = (rand() - 0.5) * r * 0.26, shift = (rand() - 0.5) * r * 0.6, P = [];
        for (let i = 0; i <= 24; i++) { const u = i / 24, sx = shift + (u - 0.5) * r * 1.5, sy = h + sin(u * 5 + j) * r * 0.046;
          P.push(D.G.clone().addScaledVector(Rf, sx * D.m).addScaledVector(Ff, (-sy * D.m) / D.sinE).setY(D.G.y + 0.02)); }
        stroke(P, null, r * (j % 3 ? 0.009 : 0.047) * D.m, j % 5 ? c : PAL.pearl, f * 0.63);
      }
      flare(D, O, r * 0.36, c, f, 0.13);
    }
    if ((kind === "thorn" && contact) || (kind === "sun" && !ground)) {
      for (let j = 0; j < 15; j++) {
        const ang = -PI + 0.15 + rand() * (PI - 0.3), len = r * (0.38 + rand() * 0.8) * (0.22 + 0.78 * q), wide = r * (0.02 + rand() * 0.065);
        const px = x + (rand() - 0.5) * r * 0.39, py = y + rand() * r * 0.07;
        const dx = kind === "sun" ? (j - 7) * r * 0.136 : cos(ang) * len, dy = kind === "sun" ? -len * 1.52 : sin(ang) * len;
        const tint = kind === "sun" ? (j % 3 ? PAL.gold : PAL.ice) : j % 3 ? c : alt;
        const dz = (hf(id * 17 + j) - 0.5) * 1.1 * sqrt(dx * dx + dy * dy);   // the fan leans in depth too
        const blade = (u, s) => lift(D, px + dx * u + s * wide * (1 - u), py + dy * u + wide * s * 0.32 * sin(u * PI), dz * u);
        const line = (s, n) => Array.from({ length: n + 1 }, (_, i) => blade(i / n, s)), ws = Array.from({ length: 11 }, (_, i) => 1.8 * (1 - i / 10));
        if (kind === "thorn" && j % 2 === 0) { const b0 = blade(0, 0), b1 = blade(0.55, 0); rx.crystal(b0, b1.clone().sub(b0), b0.distanceTo(b1), wide * 0.7 * D.m, tint, f * 0.6 * mul); }   // a faceted core under the glow, short and thin
        stroke(line(0, 10), ws, wide * 2 * D.m, tint, f * 0.65); stroke(line(0.38, 10), ws, wide * 0.86 * D.m, PAL.pearl, f * 0.38);
        for (const s of [-1, 1]) stroke(line(s, 12), null, wide * 0.15 * D.m, tint, f * 0.76);
        if (j % 3 === 0) flare(D, blade(0.81, 0), r * 0.1, tint, f, ang);
      }
      flare(D, O, r * 0.83, c, 1.3 * f, 0.04);
    }
    if (kind === "storm" && contact) {
      seed += floor(vt * 18);
      for (let j = 0; j < 8; j++) {
        const ang = (j * PI) / 4 + rand() * 0.55, l = r * (0.46 + rand() * 0.75), dx = cos(ang) * l, dy = sin(ang) * l * 0.6, dz = (hf(id * 7 + j + floor(vt * 18)) - 0.5) * l * 0.9;
        const P = Array.from({ length: 33 }, (_, i) => { const u = i / 32, h = (sin(u * 14 + j) * 0.06 + (rand() - 0.5) * 0.076) * sin(u * PI); return lift(D, x + dx * u - dy * h, y + dy * u + dx * h, dz * u); });
        for (const w of [4, 31]) stroke(P, null, w * D.m, c, f * (w === 4 ? 0.85 : 0.43));
      }
      flare(D, O, r * 0.53, c, f, -0.32);
    }
    if (kind !== "beam" && kind !== "thorn" && kind !== "storm" || contact) for (let j = 0; j < 46; j++) {
      const ang = rand() * 6.283, d = r * (0.16 + rand() * 0.95) * (0.58 + p * 0.57), l = r * (0.008 + rand() ** 4 * 0.23);
      const px = x + cos(ang) * d, py = y + sin(ang) * d * 0.57, z = (hf(id * 53 + j) - 0.5) * d * 0.9;
      if (j % 11 === 0) flare(D, lift(D, px, py, z), l * 0.44 + 9, PAL.pearl, f * 0.86, 0.18);
      else ray2(D, px, py, ang, l, 1 + rand() * 6, j % 3 ? c : PAL.pearl, f * 0.84, z, z);
    }
  }

  // ---------------- brushes.js layer(key, weight) + accents(t), lifted ----------------
  let vclock = 0, nStamp = 0, TAIL = 1;
  const C3 = V(), AX = V(), AY = V(), TC = V();
  // V2 stamp(type, x, y, w, h, a, c, p, b, s) in 640 x 360 units: veils and stars face the camera, directional strokes
  // keep their world direction and turn their width to the camera
  function stamp(D, type, x, y, w, h, a, c, p, b = 0, s = 0) {
    if (type === 0) p *= cloudK;
    if (p * mul <= 0.001) return;
    if (c === 3 && vclock > 64.6 && vclock < 79.3 && y < 132 && x > 340) return;      // V2's HUD mask
    const i = nStamp++, z = (hf(i * 7.3 + type) - 0.5) * (type === 0 ? 90 : 50);
    lift(D, x * 2.5, y * 2.5, z, C3); if (!away(C3)) return;
    const ar = (a * PI) / 180, W = w * 2.5 * D.m, Hh = h * 2.5 * D.m;
    if (type === 0 || type === 3) { rx.stamp(type, C3, W, Hh, ar, STUDY[c], p * mul, b, s); return; }
    // V2 found the video's standing crystals only as their edges: a long upright edge grows a real faceted pillar from its foot
    if ((type === 2 || type === 5) && Math.abs(sin(ar)) > 0.85 && w * 2.5 > 60) {
      const up = sdir(D, ar); if (up.y < 0) up.negate();
      rx.crystal(C3.clone().addScaledVector(up, -W), up, 2 * W, Math.max(0.025, W * 0.07), STUDY[c].map((v) => min(1, v * 0.8 + 0.25)), min(1, p * mul * 1.4));
    }
    sdir(D, ar, AX); const dy = sdir(D, ar + PI / 2, V());
    TC.copy(rx.camPos()).sub(C3).normalize(); AY.crossVectors(AX, TC).normalize(); if (AY.dot(dy) < 0) AY.negate();
    rx.brush(type, C3, AX.multiplyScalar(W), AY.multiplyScalar(Hh), STUDY[c], p * mul, b, s);
  }
  function layer(D, key, weight) {
    if (!key?.length) return;
    const [clouds, lines, edges, stars, arcs] = key;
    for (const [x, y, w, h, a, c, d, hot] of clouds) {
      if (w * h < 95 && !hot) continue;
      stamp(D, 0, x, y, w * 1.78, h * 2.1, a, c, weight * d * (hot ? 0.0073 : 0.0037));
      if (hot && w * h > 800) stamp(D, 3, x, y, w * 0.95, h * 0.89, a, c, weight * 0.36);
    }
    for (const [x, y, l, h, a, c, p] of lines) {
      if (l < 17 && p < 85) continue;
      stamp(D, 1, x, y, l * 0.79, min(115, 3.4 * h + 2), a, c, p * 0.0065 * weight);
      if (l > 60 && h > 4) stamp(D, 0, x, y, l * 0.87, h * 4.6, a, c, weight * 0.23);
    }
    for (const [x, y, l, a, c, p] of edges) {
      stamp(D, 2, x, y, l * 0.75, 3.8, a, c, p * 0.0049 * weight);
      if (l > 56 && (c === 1 || c === 3)) stamp(D, 5, x, y, l * 0.6, l * 0.042, a, c, 0.62 * weight);
    }
    for (const [x, y, r, c] of stars) stamp(D, 3, x, y, 7 + r * 1.3, 6 + r, 14, c, 0.83 * weight);
    for (const [flip, x0, x1, y0, y1, y2, w, c] of arcs) {
      const mid = (x0 + x1) * 0.5, base = (y0 + y2) * 0.5, dy = (y2 - y0) * 0.5, bend = (y1 - base) * 0.5, span = 4 + w * 1.26 + Math.abs(dy) + Math.abs(bend), sign = flip ? -1 : 1;
      // a thick arc that hardly bends is a bright patch of the video V2 mistook for a thread: lifted, it is a flat slab
      if (w > 45 && Math.abs(bend) < 8 && Math.abs(dy) < 12) continue;
      stamp(D, 4, flip ? base : mid, flip ? mid : base, (x1 - x0) * 0.53, span, flip ? 90 : 0, c, weight * 0.9, (sign * bend) / span, (sign * dy) / span);
    }
  }
  function accents(D, t) {
    const pulse = (center, width) => Math.exp(-(((t - center) / width) ** 2));
    const tip = pulse(19.49, 0.107);
    stamp(D, 3, 554 + 440 * (t - 19.49), 206 - 135 * (t - 19.49), 84, 54, -21, 0, tip * 1.8);
    stamp(D, 0, 534, 220, 125, 72, -26, 0, tip * 0.62);
    const split = pulse(32.46, 0.2) + pulse(51.88, 0.19);
    if (split > 0.01) for (const side of [-1, 1]) {
      const x = 328 + side * 171;
      stamp(D, 0, x, 170, 122, 112, 26 * side, 0, split * 0.97); stamp(D, 3, x, 170, 112, 73, 41 * side, 0, split * 1.2);
      for (let j = 0; j < 4; j++) stamp(D, 5, x + 18 * j * side, 148 - j * 14, 83, 9, -51 * side, 1, 0.81 * split);
    }
    const blast = pulse(23.62, 0.14) + pulse(29.94, 0.12) + 0.28 * pulse(32.46, 0.13) + pulse(51.59, 0.14);
    if (blast > 0.01) { const x = t > 31 && t < 34 ? 405 : 332;
      for (let j = -2; j <= 2; j++) { stamp(D, 1, x, 211 + j * 5, 364, 49, j * 9, 0, 0.46 * blast); stamp(D, 0, x + j * 107, 217 - 10 * j * j, 153, 91, 12 * j, 0, blast * 0.75); } }
    const lance = pulse(37.52, 0.13) + pulse(57.5, 0.13);
    if (lance > 0.01) { for (let j = -3; j <= 3; j++) stamp(D, 1, 265, 142 + j * 4, 400, 100, -21 + j * 0.65, 0, 0.62 * lance); stamp(D, 0, 223, 144, 254, 136, -19, 0, lance * 0.78); }
    const rise = pulse(63.66, 0.32) + pulse(64.21, 0.17);
    if (rise > 0.01) { for (let i = 0; i < 24; i++) { const a = i * 2.39996; stamp(D, 1, 320 + cos(a) * 163, 180 + sin(a) * 138, 188, 42, (a * 180) / PI, 4, 0.44 * rise); } stamp(D, 0, 349, 177, 390, 310, 0, 4, 0.79 * rise); }
    if (t > 88.7 && t < 92.33) {
      const k = min(1, (t - 88.7) * 3, (92.33 - t) * 5), zz = 1 + 0.24 * sin((t - 89) * 3.25);
      for (let j = -3; j <= 3; j++) { const x = 320 + j * 93 * zz; stamp(D, 6, x, 146, 311, 35 + (j % 2) * 14, 90 + j * 5, 2, k * 1.65); stamp(D, 0, x, 167, 280, 61, 90 + j * 5, 3, k * 0.44); }
      stamp(D, 0, 320, 75, 472, 157, 0, 2, k * 0.94);
      for (let j = 0; j < 4; j++) stamp(D, 1, 320, 100 + j * 13, 356, 61, 3.5 * j - 7, 2, k * 0.65);
    }
  }
  // one move at video time vt: the study keys (V2 weights .66 / .15 / .11) and accents, then the cues at V2's strip gain
  // opts: { contact: false drops beams/thorns/storms and contact sparks; miss: {foe, r}; mul: fade; study, strips: on/off }
  function play(mv, vt, D, opts = {}) {
    miss = opts.miss || null; cloudK = opts.cloud ?? 1; TAIL = opts.tail ?? 1; mul = (opts.mul ?? 1) * (opts.expo ?? 1); vclock = vt; nStamp = 0; rx.setHot(opts.hot ?? 0, opts.wenv ?? 1);
    const i = round(vt * 60), key = mv.keys[i];
    if (opts.study !== false && key?.length) { layer(D, key, 0.66); layer(D, mv.keys[i - 1], 0.15); layer(D, mv.keys[i + 1], 0.11); accents(D, vt); }
    if (opts.strips === false || !key?.length) return;
    const near = (opts.all || mv.cues).reduce((a, b) => (Math.abs(b.time - vt) < Math.abs(a.time - vt) ? b : a));
    const g = vt > 88 ? 0.18 : vt > 63 && vt < 64.53 ? 0.1 : GAIN[near.type], m0 = mul;
    mul = m0 * g;
    mv.cues.forEach((e) => cue(e, vt, e.id ?? 0, D, opts.contact !== false));
    mul = m0;
  }
  // impact flare: a white V2 flare at the contact on the video's white envelope (its hold and fall are the video's)
  function flash(D, P, r, p, hot) { if (p <= 0.001) return; rx.setHot(hot, 1); const m0 = mul; mul = 1; flare(D, P, r, PAL.pearl, p, 0.2); mul = m0; }
  return { play, cue, layer, accents, lift, flash };
}
