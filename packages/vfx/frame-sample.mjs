// Sample for the frame contract (.agents/skills/aaa-combat-vfx/references/frame-authoring.md): a ground ring and a spark burst written as a pure function of the clip frame.
// Original Vesper study code. The frame-keyed, seekable structure follows the approach of the MIT-licensed
// nightglass-afterstrike kit (github.com/kevintngo/nightglass-afterstrike); no code is copied from it.

export const clamp = (x) => Math.min(1, Math.max(0, x));
/** 0 before a, 1 after b, eased between. */
export const smooth = (a, b, f) => { const t = clamp((f - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Rises a..b, holds, falls c..d. */
export const windowed = (a, b, c, d, f) => smooth(a, b, f) * (1 - smooth(c, d, f));
/** Symmetric bump centred on c with half-width w. */
export const bell = (c, w, f) => Math.exp(-(((f - c) / w) ** 2));
/** 1 at the frame it starts, decaying at rate k per frame. 0 before. */
export const kick = (f, k = 0.2) => (f < 0 ? 0 : Math.exp(-k * f));
/** Repeatable random numbers: the same seed gives the same effect on every machine. */
export const seeded = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

const SPARK_VERT = `
attribute vec4 origin;   // xyz start, w birth frame
attribute vec4 motion;   // xyz velocity per second, w life in seconds
uniform float uFrame, uFps, uSize;
varying float vFade;
void main() {
  float age = (uFrame - origin.w) / uFps, t = age / motion.w;
  if (t < 0. || t >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = origin.xyz + motion.xyz * age;
  p.y = max(0., origin.y + motion.y * age - 4.9 * age * age);   // closed form: no simulation step, so any frame can be drawn
  vFade = 1. - t;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uSize * vFade / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_FRAG = `
uniform vec3 uColor; varying float vFade;
void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uColor * vFade, 1.); }`;

/**
 * @param T      the three.js namespace
 * @param opt    { impact: contact frame, frames, fps, seed }
 * @returns      { root, frames, fps, markers, seek(frame, state), dispose() }
 */
export function create(T, opt = {}) {
  const fps = opt.fps ?? 60, frames = opt.frames ?? 120, impact = opt.impact ?? 40, rnd = seeded(opt.seed ?? 7);
  const root = new T.Group();
  root.name = "sample-impact";
  const owned = [];

  // Layer 1 · warning ring on the ground (anticipation), then the shock ring (impact).
  const ringMat = new T.MeshBasicMaterial({ color: 0xffb040, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const ring = new T.Mesh(new T.RingGeometry(0.92, 1, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  root.add(ring);
  owned.push(ring.geometry, ringMat);

  // Layer 2 · sparks, all authored up front and sorted by birth frame.
  const N = 240, rows = [];
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, s = 2 + rnd() * 5;
    rows.push({ birth: impact + rnd() * 4, life: 0.25 + rnd() * 0.5, v: [Math.cos(a) * s, 2 + rnd() * 5, Math.sin(a) * s] });
  }
  rows.sort((p, q) => p.birth - q.birth);
  const origin = new Float32Array(N * 4), motion = new Float32Array(N * 4);
  rows.forEach((r, i) => { origin.set([0, 0.1, 0, r.birth], i * 4); motion.set([...r.v, r.life], i * 4); });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute("origin", new T.BufferAttribute(origin, 4));
  geo.setAttribute("motion", new T.BufferAttribute(motion, 4));
  const uniforms = { uFrame: { value: 0 }, uFps: { value: fps }, uSize: { value: 60 }, uColor: { value: new T.Color(1, 0.6, 0.2) } };
  const sparkMat = new T.ShaderMaterial({ uniforms, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const sparks = new T.Points(geo, sparkMat);
  sparks.frustumCulled = false;
  root.add(sparks);
  owned.push(geo, sparkMat);
  const lastDeath = Math.max(...rows.map((r) => r.birth + r.life * fps));

  /** Draws frame f. state.outcome is "hit", "miss" or "cancel"; state.cancelAt is the frame a cancel happened. */
  function seek(f, state = {}) {
    const outcome = state.outcome ?? "hit";
    const cancelled = outcome === "cancel", cut = state.cancelAt ?? 0;
    const alive = cancelled ? 1 - smooth(cut, cut + 6, f) : 1;           // a cancel fades every layer from that frame
    const landed = outcome === "hit" || (cancelled && impact < cut);     // a cancel after contact keeps the contact layers
    root.visible = f >= 0 && f < frames;

    const warn = windowed(impact - 30, impact - 12, impact - 2, impact, f);
    const shock = landed ? kick(f - impact, 0.12) : 0;
    ring.scale.setScalar(f < impact ? 1.2 : 1.2 + 3.2 * smooth(impact, impact + 14, f));
    ringMat.opacity = Math.max(warn * 0.6, shock) * alive;
    ring.visible = ringMat.opacity > 0.002;

    uniforms.uFrame.value = f;
    sparks.visible = landed && f >= impact && f < lastDeath;
    // Upload nothing per frame: rows are sorted by birth, so the live range is a prefix.
    let n = 0;
    while (n < N && rows[n].birth <= f) n++;
    geo.setDrawRange(0, n);
    return api;
  }

  const api = {
    root, frames, fps,
    // Visual markers for review and sound. Gameplay hits stay with the move's kit.
    markers: [{ frame: impact - 30, kind: "warn" }, { frame: impact, kind: "impact" }],
    seek,
    dispose() { root.removeFromParent(); owned.forEach((o) => o.dispose()); owned.length = 0; root.clear(); },
  };
  return seek(0);
}
