// @ts-nocheck
// Ported from work/rin-kit04/vfxw/m6/ult.js (approved milestone 6). Game changes: cams(f) is a function giving the design
// camera of R's frame f in the world, cal comes in, and the sky points are placed each frame (her frame moves in the game).
// R Huyết Nhật: the cinematic layer of the nine scenes (rin-express/kit/vfx.json R1..R9), drawn in the world with the
// stage toolbox plus one sky object of its own, the eclipse. f = frame of the clip (R starts at 0), F = toolbox, V = screen.
// The eclipse is fixed in the world for each scene: it is placed from the storyboard camera at the scene's first frame, so a
// free camera sees it hang in the sky where the shot put it. Clocks follow each scene window's peak, rise, hold and fall.
const WHITE = [7.0, 6.4, 5.0], GOLDW = [5.6, 4.4, 2.6], GOLD = [3.0, 1.75, 0.5], RUBY = [2.8, 0.07, 0.24], RUBYW = [4.2, 0.9, 1.0];
const mul = (c, k) => c.map((x) => x * k);

const ECL = `varying vec2 p;uniform vec3 cRim,cCor;uniform float rim,cor,black,cover,rimW,pt,ptA,ptR,seed;
float hs(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(p),a=atan(p.y,p.x),r0=.36;
 vec2 q=p-vec2(cover*.6,cover*.18);float rb=length(q);                         // the dark disc slides in from the lower right
 float disc=black*(1.-smoothstep(r0-.006,r0,rb));
 float ring=exp(-pow((r-r0)/rimW,2.));
 float fib=vn(vec2(a*9.+seed,r*3.))*.6+vn(vec2(a*23.-seed,r*7.))*.4;
 float co=cor*exp(-max(r-r0,0.)/(.10+.12*fib))*step(r0*.96,r)*(.55+.9*fib)*(1.-smoothstep(.8,1.,r));
 float halo=cor*.35*exp(-r*r*2.2);
 vec2 P=vec2(cos(ptA),sin(ptA))*r0;float ps=exp(-dot(p-P,p-P)/(ptR*ptR))*pt;
 vec3 col=cRim*ring*rim+cCor*(co+halo*(1.-disc))+vec3(1.,.95,.85)*ps*4.;
 float fd=1.-smoothstep(.72,.98,r);col*=(1.-disc*.97)*fd;gl_FragColor=vec4(col,disc*fd);}`;

export function makeUlt({ T, scene, PREMUL, cams, cal, shot }) {
  shot = shot || cams;   // the camera that frames each scene's sky (storyboard, or the game's own camera at the scene's first frame)
  const CAL = cal || {}, q = (k, n, d) => (CAL[k] || {})[n] ?? d;   // per scene: g (layer gain), fl (screen flash), sz (size)
  const u = { cRim: { value: new T.Vector3() }, cCor: { value: new T.Vector3() } };
  for (const k of ["rim", "cor", "black", "cover", "rimW", "pt", "ptA", "ptR", "seed"]) u[k] = { value: 0 };
  const ecl = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...PREMUL, depthWrite: false, uniforms: u,
    vertexShader: "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: ECL }));
  ecl.frustumCulled = false; ecl.renderOrder = -2; ecl.visible = false; scene.add(ecl);

  // world point for a scene: from the storyboard camera at frame f0, at screen (sx, sy) in half-heights, d metres away
  const at = (f0, sx, sy, d) => {
    const c = shot(f0), L = new T.Vector3(c[0], c[1], c[2]), Fw = new T.Vector3(c[3], c[4], c[5]).sub(L).normalize();
    const R = new T.Vector3().crossVectors(Fw, new T.Vector3(0, 1, 0)).normalize(), U = new T.Vector3().crossVectors(R, Fw), th = 10.125 / c[6];
    return { p: L.clone().addScaledVector(Fw, d).addScaledVector(R, sx * th * d).addScaledVector(U, sy * th * d), h: th * d };
  };
  // game: the design camera comes in her moving frame, so the sky points are placed again each frame (same shot, same spot)
  const SKY = {};
  function eclipse(F, pos, radius, o) {
    ecl.visible = true; ecl.position.copy(pos); ecl.quaternion.copy(F.camera.quaternion); ecl.scale.setScalar(radius / 0.36);
    u.cRim.value.fromArray(o.cRim ?? GOLDW); u.cCor.value.fromArray(o.cCor ?? GOLD);
    for (const k of ["rim", "cor", "black", "cover", "pt", "ptA", "ptR", "seed"]) u[k].value = o[k] ?? 0;
    u.rimW.value = o.rimW ?? 0.012;
  }
  const hand = (F, f) => F.sample("Socket_Hand_L", f).clone();

  function R(f, m, F, V) {
    const env = F.env, sm = F.sm, hs = F.hash, G = F.sample("Socket_Ground_Center", f).clone().setY(0);
    // ---- R1 Buông kiếm 0-42: the screen drops dark (0.44 of the start over 13 frames), a gold column follows the cores up
    if (f < 42) {
      V.dim *= 1 - 0.56 * sm(0, 13, f);
      const k = sm(6, 28, f) * (f < 42 ? 1 : 0), g = q('R1', 'g', 1);
      F.column(G, 0.28 + 0.1 * k, 1.5 + 7 * k, GOLD, 0.45 * k * g);
      F.burst(F.sample('Socket_Chest', f).clone(), 3.2 * q('R1', 'sz', 1), 0.07, 0, { cA: GOLDW, cB: GOLD, gain: 0.7 * k * g, rays: 2, coreR: 0.12, rayLen: 1, ring: 0, ringW: 0, sharp: 50, seed: 2 });
      for (let i = 0; i < 16; i++) { const c = F.core(i, f), t = (f + i * 3) % 14; F.spark(c.clone().add(F.V(0, -0.15 * t / 14, 0)), F.V(0, 0.25 + 0.2 * hs(i), 0), 0.012, mul(GOLDW, 0.25 * k * (1 - t / 14))); }
    }
    // ---- R2 Vảy bay lên 42-90: thin gold rings wrap the column of scales and climb with it (peak 45: rise 3, hold 13, fall 41)
    if (f >= 42 && f < 90) {
      const e = env(f - 45, 3, 12, 41) * q('R2', 'g', 1), zs = q('R2', 'sz', 1.6);
      for (let j = 0; j < 5; j++) {
        const y = 0.9 + j * 0.85 + 2.2 * sm(42, 90, f) + 0.25 * Math.sin(f * 0.07 + j), r = (0.45 + 0.18 * Math.sin(j * 1.7 + f * 0.05)) * zs;
        F.disc(F.V(G.x, y, G.z), r, { stand: F.V(1e-4, -1, 0), cA: WHITE, cB: GOLD, gain: 0.7 * e * (j % 2 ? 0.7 : 1), ring: 0.9, ringW: 0.014 });
      }
      for (let i = 0; i < 24; i++) { const a = i * 2.4 + f * 0.09, y = ((i * 0.37 + (f - 42) * 0.06) % 5) + 0.6, p = F.V(G.x + Math.cos(a) * 0.55, y, G.z + Math.sin(a) * 0.55); F.spark(p, F.V(-Math.sin(a) * 0.12, 0.18, Math.cos(a) * 0.12), 0.01, mul(GOLDW, 0.35 * e)); }
    }
    // ---- R3 Nhật thực 90-144: the sky turns ash, a halo opens round the sun, then a black disc slides over it (peak 116)
    if (f >= 90 && f < 144) {
      const s = (SKY.R3 = at(90, 0.32, 0.5, 40)), halo = 0.4 * sm(96, 108, f), cov = 1 - sm(108, 124, f), e = env(f - 116, 10, 8, 7);
      V.dim *= 1 - 0.35 * sm(90, 110, f);
      const rad = q('R3', 'sz', 0.32) * s.h, g3 = q('R3', 'g', 1);
      F.burst(s.p.clone().addScaledVector(F.camera.position.clone().sub(s.p).normalize(), -2), 5.5 * rad, 2.6 * rad, 0, { cA: [1.05, 1.02, 1.0], cB: [0.4, 0.46, 0.62], gain: (0.25 * halo + 0.7 * e) * g3, rays: 28, coreR: 0.35, rayLen: 1, ring: 0, ringW: 0, sharp: 6, seed: 13, noDepth: true });
      eclipse(F, s.p, rad, { rim: 1.2 * halo + 1.5 * e, cor: 0.55 * halo + 1.3 * e, black: sm(104, 112, f), cover: cov, rimW: 0.012 + 0.02 * e, seed: 3 });
    }
    // ---- R4 Mở mắt 144-198: hard gold light on one side of the face (peak 154: rise 1, hold 2, fall 8), a shadow crosses,
    //      the ruby eyes light when they open (frame 162). The approved face stays as it is.
    if (f >= 144 && f < 198) {
      const hd = F.sample("Socket_Head", f).clone(), e = env(f - 154, 1, 1, 8);
      F.burst(hd.clone().add(F.V(0.33, 0.06, -0.22)), 0.4, 0.45, 0.4, { cA: GOLDW, cB: GOLD, gain: 0.8 * e, rays: 6, coreR: 0.3, rayLen: 0.9, ring: 0, ringW: 0, sharp: 6, seed: 4 });
      V.dim *= q('R4', 'base', 0.8); V.flash += q('R4', 'fl', 0.3) * e; V.flashC = [1, 0.82, 0.5];
      V.dim *= 1 - 0.4 * Math.sin(Math.PI * sm(166, 190, f));         // the shadow passing over
      const ey = sm(160, 166, f) * (1 - sm(194, 198, f));
      for (const sx of [-1, 1]) F.burst(hd.clone().add(F.V(0.031 * sx, 0.035, 0.085)), 0.035, 0.03, 0, { cA: RUBYW, cB: RUBY, gain: 0.5 * ey * (0.85 + 0.15 * Math.sin(f * 0.4)), rays: 4, coreR: 0.25, rayLen: 0.8, ring: 0, ringW: 0, sharp: 20, seed: 5 + sx });
    }
    // ---- R5 Hạ hai ngón 198-234: the eclipse rim behind her raised hand brightens for the whole scene, gold threads run
    //      out of the rim into the fingertips (peak 225, hold 5, fall 13)
    if (f >= 198 && f < 234) {
      { const c = shot(198), L = new T.Vector3(c[0], c[1], c[2]), hn = hand(F, 214); SKY.R5 = { p: hn.clone().add(hn.clone().sub(L).normalize().multiplyScalar(12)), h: (10.125 / c[6]) * (12 + hn.distanceTo(L)) }; }
      const s = SKY.R5, g = 0.3 * sm(198, 225, f), e = env(f - 225, 25, 2, 8), g5 = q('R5', 'g', 1);
      V.flash += q('R5', 'fl', 0.25) * e; V.flashC = [1, 0.9, 0.7];
      eclipse(F, s.p, q('R5', 'sz', 0.75) * s.h, { rim: (0.5 + 1.2 * g + 2.0 * e) * g5, cor: (0.25 + 0.6 * g + 1.2 * e) * g5, black: 1, rimW: 0.01 + 0.01 * g, seed: 8 });
      const tip = hand(F, f), r = q('R5', 'sz', 0.75) * s.h;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3, src = s.p.clone().add(new T.Vector3().setFromMatrixColumn(F.camera.matrixWorld, 1).multiplyScalar(Math.sin(a) * r)).add(new T.Vector3().setFromMatrixColumn(F.camera.matrixWorld, 0).multiplyScalar(Math.cos(a) * r));
        const t0 = 200 + i * 2.5, dur = 18;
        F.track(f, t0, t0 + dur, 10, (t) => src.clone().lerp(tip, F.sat((t - t0) / dur) ** 1.6), 0.02 + 0.015 * g, { core: WHITE, edge: GOLD, gain: 0.9 * g, coreW: 0.25, tail: 1, seed: 30 + i });
      }
    }
    // ---- R6 Vành sập 234-288: each small hit bursts where its core lands, the chain packs into one big gold sun (peak 244)
    if (f >= 234 && f < 288) {
      const fo = F.foe().setY(1.0);
      m.hits.slice(0, 16).forEach((h, i) => {
        const e = env(f - h, 1, 1, 10); if (e <= 0.01) return;
        const c = F.core(i, h);
        F.burst(c, 0.3, 0.3, hs(i) * 3, { cA: GOLDW, cB: RUBY, gain: 0.7 * e, rays: 10, coreR: 0.14, rayLen: 0.9, ring: 0.5, ringW: 0.03, sharp: 26, seed: 40 + i });
        for (let j = 0; j < 5; j++) { const a = hs(i * 9 + j) * 6.28, d = F.V(Math.cos(a), 0.6 * hs(j + i), Math.sin(a)).normalize(); F.spark(c.clone().addScaledVector(d, 0.05 + 0.04 * (f - h)), d.multiplyScalar(0.25 * e), 0.012, mul(j % 3 ? GOLDW : RUBYW, e)); }
      });
      const big = env(f - 244, 10, 15, 43) * (f < 288 ? 1 : 0), c6 = cams(Math.round(f)), aim = new T.Vector3(c6[3], c6[4], c6[5]), z6 = q('R6', 'sz', 2.6);
      V.flash += q('R6', 'fl', 0.2) * big; V.flashC = [1, 0.85, 0.55];
      F.burst(aim, z6, z6, 0, { cA: GOLDW, cB: GOLD, gain: q('R6', 'g', 1.1) * big, rays: 18, coreR: 0.18, rayLen: 0.95, ring: 0.55, ringW: 0.025, sharp: 30, seed: 60 });
      F.disc(fo, 2.2, { cA: GOLD, cB: mul(GOLD, 0.4), gain: 0.5 * big, ring: 0.8, ringW: 0.05, fill: 0.2 });
    }
    // ---- R7 Tắt 288-306: the light goes, three inverted frames (black rim and silhouette on white, 300-302), then black
    if (f >= 288 && f < 306) {
      const s = (SKY.R7 = at(288, -0.55, 0.42, 34));
      V.dim *= f < 300 ? 1 - 0.8 * sm(288, 298, f) : f < 303 ? 0.2 : 0;
      eclipse(F, s.p, 0.3 * s.h, { rim: f < 303 ? 2.2 : 0, cor: f < 300 ? 0.4 : 0, black: 1, rimW: 0.01, seed: 9 });
      if (f >= 300 && f < 303) V.invert = 1;
    }
    // ---- R8 Vòng Kim Cương 306-336: a point on the rim blooms over the whole screen, holds 10 frames, a gold wave runs
    //      along the floor (peak 314: rise 5, hold 10, fall 12)
    if (f >= 306 && f < 340) {
      // safety over 1:1: out of the black of R7 the light climbs over ~10 frames (each step under 0.08 of mean luminance),
      // so R7's inversion and this bloom stay two strong flashes, not five (the window's rise is 5 video frames)
      const lr = Math.min(1, Math.max(0, (f - 305) / 14)), s = (SKY.R7 = at(288, -0.55, 0.42, 34)), lg = Math.pow(lr, 2.2), e = f < 319 ? lg : env(f - 319, 0.01, 5, 12), grow = lr;   // lg: linear light, so the screen climbs evenly after sRGB
      V.dim *= 0.05 + 0.95 * lg;
      eclipse(F, s.p, 0.3 * s.h, { rim: 2.2 * lg * (1 - sm(318, 330, f)), cor: 0.6 * e, black: 1, pt: 3 * lg, ptA: 0.75, ptR: 0.03 + 0.5 * grow, rimW: 0.01, seed: 9 });
      V.flash += q('R8', 'fl', 0.55) * e; V.flashC = [1, 0.93, 0.78];
      const w = sm(308, 338, f), R0 = 0.5 + 13 * w;
      F.disc(G, R0, { cA: GOLDW, cB: GOLD, gain: (0.9 * (1 - w) + 0.15) * lg, ring: 0.93, ringW: 0.03, fill: 0.06 });
      F.disc(G, R0 * 0.82, { cA: GOLD, cB: GOLD, gain: 0.5 * (1 - w) * lg, ring: 0.9, ringW: 0.015 });
    }
    // ---- R9 Bắt lại kiếm 336-420: black shards and gold ash fall through the shot, the light sinks, then comes back as the
    //      camera returns to the battle view
    if (f >= 336) {
      const k = 1 - sm(400, 420, f), e9 = env(f - 348, 12, 19, 20);
      const c9 = cams(Math.round(f)), a9 = new T.Vector3(c9[3], c9[4], c9[5]), d9 = a9.clone().sub(new T.Vector3(c9[0], c9[1], c9[2])).normalize();
      F.burst(a9.clone().addScaledVector(d9, 14).add(F.V(0, 3.2, 0)), q('R9', 'sz', 3.0) * 2.6, q('R9', 'sz', 3.0) * 1.4, 0, { cA: [2.4, 2.0, 1.4], cB: [0.5, 0.45, 0.8], gain: q('R9', 'g', 0.9) * e9, rays: 20, coreR: 0.3, rayLen: 1, ring: 0, ringW: 0, sharp: 8, seed: 70, noDepth: true });
      V.flash += q('R9', 'fl', 0.12) * e9; V.flashC = [1, 0.9, 0.7];
      V.dim *= 1 - 0.55 * Math.sin(Math.PI * sm(336, 420, f));
      const c0 = F.camera.position.clone(), fw = new T.Vector3().setFromMatrixColumn(F.camera.matrixWorld, 2).negate();
      for (let i = 0; i < 26; i++) {
        const t = ((f - 336) * (0.012 + 0.01 * hs(i)) + hs(i * 3)) % 1, d = 1.5 + 5 * hs(i * 7);
        const p = c0.clone().addScaledVector(fw, d).add(F.V((hs(i * 5) - 0.5) * d * 1.2, (0.6 - 1.4 * t) * d * 0.5, (hs(i * 11) - 0.5) * 0.6));
        if (i % 6 === 0) F.spike(p, F.V(Math.sin(i + f * 0.05), Math.cos(i * 2.0), 0.3).normalize(), 0.02 + 0.02 * hs(i), 0.06 + 0.06 * hs(i * 2), 0.04 * k, 0, 1);
        else F.spark(p, F.V(0.02, -0.06 - 0.05 * hs(i), 0), 0.008 + 0.01 * hs(i), mul(i % 4 ? GOLDW : RUBYW, 0.5 * k * (1 - t)));
      }
    }
  }
  // ---- Rin 033 · R short (Held_Burst, the second cast; control back at f164). No video of its own: R's arc condensed onto
  //      this take's gesture, the left hand raised f18-80 and the two fingers brought down on the contact f103 (R5 in R).
  //      The rim gathers in the sky beyond the foe while the hand rises (R5), the disc slides over it as the hand comes
  //      down (R3), a point blooms on the rim, the contact bursts on the foe with R6's big sun and R8's floor wave, gold
  //      ash falls after (R9). Screen flash kept under R8's (0.35 vs 0.55).
  function S(f, m, F, V) {
    const env = F.env, sm = F.sm, hs = F.hash, fo = F.foe().clone(), G = fo.clone().setY(0.02);
    if (!m.sky) {
      const d = fo.clone().sub(F.camera.position).setY(0);
      if (d.lengthSq() < 1e-6) d.set(0, 0, -1);
      m.sky = fo.clone().addScaledVector(d.normalize(), 9).add(F.V(0, 7, 0));
    }
    const rise = sm(18, 80, f), down = sm(78, 102, f), out = 1 - sm(120, 152, f);
    V.dim *= 1 - 0.32 * rise * (1 - sm(110, 150, f));
    if (f >= 14 && f < 152) {
      const flare = env(f - 103, 1, 4, 30), pt = env(f - 101, 3, 1, 5);
      eclipse(F, m.sky, 2.4 * (0.8 + 0.2 * rise), { rim: (0.3 + 1.3 * rise + 2.0 * flare) * out, cor: (0.2 + 0.7 * rise + 1.0 * flare) * out, black: 1,
        cover: 1 - down, rimW: 0.01 + 0.008 * rise, pt: 3 * pt, ptA: 0.75, ptR: 0.03 + 0.3 * pt, seed: 11 });
    }
    // gold threads off the raised hand while it climbs
    if (f >= 18 && f < 104) {
      const hn = hand(F, f), k = rise * (1 - sm(98, 104, f));
      for (let i = 0; i < 10; i++) { const t = (f * 0.9 + i * 7) % 18 / 18; F.spark(hn.clone().add(F.V((hs(i) - 0.5) * 0.12, 0.05 + 0.5 * t, (hs(i * 3) - 0.5) * 0.12)), F.V(0, 0.18 + 0.1 * hs(i * 5), 0), 0.01, mul(i % 3 ? GOLDW : RUBYW, 0.35 * k * (1 - t))); }
    }
    // the contact: R6's big sun on the foe, R8's floor wave from under it
    if (f >= 101 && f < 150) {
      const e = env(f - 103, 2, 6, 24), body = fo.clone().setY(1.0);
      V.flash += 0.35 * e; V.flashC = [1, 0.88, 0.62];
      F.burst(body, 2.6, 2.6, 0, { cA: GOLDW, cB: GOLD, gain: 1.1 * e, rays: 18, coreR: 0.18, rayLen: 0.95, ring: 0.55, ringW: 0.025, sharp: 30, seed: 61 });
      F.burst(body, 0.9, 0.9, 0.4, { cA: WHITE, cB: RUBY, gain: 0.8 * env(f - 103, 1, 2, 10), rays: 10, coreR: 0.2, rayLen: 0.9, ring: 0.4, ringW: 0.03, sharp: 24, seed: 62 });
      const w = sm(103, 135, f), lg = sm(101, 105, f), R0 = 0.5 + 9 * w;
      F.disc(G, R0, { cA: GOLDW, cB: GOLD, gain: (0.9 * (1 - w) + 0.15) * lg * (1 - sm(132, 148, f)), ring: 0.93, ringW: 0.03, fill: 0.06 });
      F.disc(G, R0 * 0.82, { cA: GOLD, cB: GOLD, gain: 0.5 * (1 - w) * lg, ring: 0.9, ringW: 0.015 });
    }
    // gold ash and a few black shards over the foe until control returns
    if (f >= 104 && f < 166) {
      const k = 1 - sm(150, 166, f);
      for (let i = 0; i < 20; i++) {
        const t = ((f - 104) * (0.012 + 0.01 * hs(i)) + hs(i * 3)) % 1, a = hs(i * 7) * 6.28, r = 0.6 + 2.2 * hs(i * 11);
        const p = fo.clone().add(F.V(Math.cos(a) * r, 3.2 - 3.0 * t, Math.sin(a) * r));
        if (i % 5 === 0) F.spike(p, F.V(Math.sin(i + f * 0.05), Math.cos(i * 2.0), 0.3).normalize(), 0.02 + 0.02 * hs(i), 0.06 + 0.05 * hs(i * 2), 0.04 * k, 0, 1);
        else F.spark(p, F.V(0.02, -0.06 - 0.05 * hs(i), 0), 0.008 + 0.01 * hs(i), mul(i % 4 ? GOLDW : RUBYW, 0.5 * k * (1 - t)));
      }
    }
  }
  return { R, S, reset: () => { ecl.visible = false; } };
}
