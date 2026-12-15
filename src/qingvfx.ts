import * as T from 'three'

const V = T.Vector3
const Q = T.Quaternion
const UP = new V(0, 1, 0)
const FWD = new V(0, 0, 1)

// Shared GLSL FBM noise block for organic ink-wash dissolution and plasma turbulence
const GLSL_NOISE = `
float qHash(vec2 p){
  vec3 v = fract(p.xyx * 0.1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float qNoise(vec2 p){
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 i = floor(p);
  return mix(
    mix(qHash(i), qHash(i + vec2(1.0, 0.0)), f.x),
    mix(qHash(i + vec2(0.0, 1.0)), qHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float qFbm(vec2 p){
  return qNoise(p) * 0.50 + qNoise(p * 2.07 + 1.3) * 0.26 + qNoise(p * 4.21 - 2.1) * 0.14 + qNoise(p * 8.6 + 4.7) * 0.10;
}
`

// Premultiplied custom blending: rgb adds bright celadon/gold light while alpha lays down abyssal ink contrast
const PREMULTIPLIED = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
} as const

type VolleySword = {
  mesh: T.Mesh
  trailA: T.Mesh
  trailB: T.Mesh
  active: boolean
  pierced: boolean
  t: number
  dur: number
  p0: T.Vector3
  ctrl: T.Vector3
  p1: T.Vector3
  rain: boolean
  streak: boolean
  scaleMul: number
}

type PierceSlot = {
  mesh: T.Mesh
  mat: T.ShaderMaterial
  t: number
  dur: number
  maxS: number
}

type RuneSlot = {
  mesh: T.Mesh
  mat: T.ShaderMaterial
  t: number
  dur: number
  maxR: number
}

type RippleSlot = {
  mesh: T.Mesh
  mat: T.ShaderMaterial
  t: number
  dur: number
  scale: number
}

/**
 * AAA Wuthering Waves-grade pooled xianxia VFX suite for Qingxiao:
 * 1. Crystalline spectral flying-sword array (4-6 Sword Flight halo -> 12-blade 2-tier radial lotus fan)
 * 2. Curved Bezier homing sword volleys & 12-blade skyward rain with cross-ribbon trails & pierce bursts
 * 3. Multi-ring celadon-gold Bagua trigram & cloud-scroll floor formations with ink-wash contrast backing
 * 4. Skyward convergence tether for Heaven's Reckoning
 * 5. GPU-driven drifting celadon-jade & imperial gold ink-mist motes (Billows Stage A & Transcendence)
 * 6. 4-layer volumetric cyan/gold/ink-sheath colossal sword-beam sweep + muzzle lotus shock rings
 * 7. Arena-spanning rippling celadon ink-water & cloud wave aftermath
 *
 * Strictly zero per-frame allocations; pre-compile all programs via warm(true/false).
 */
export function qingxiaoVfx(scene: T.Scene, swordGeoSource?: T.BufferGeometry) {
  const root = new T.Group()
  root.name = 'qingxiao_vfx'
  scene.add(root)

  const timeU = { value: 0 }

  // ---------------------------------------------------------------------------
  // 1. Crystalline Spectral Flying-Sword Material & Authentic Tripo Geometry
  // Premultiplied blending gives abyssal icy-teal crystal body absorption under
  // blazing icy-cyan Fresnel rims + scrolling antique imperial gold engravings.
  // ---------------------------------------------------------------------------
  const spectralGeo = swordGeoSource
    ? swordGeoSource.clone()
    : (() => {
        const g = new T.ConeGeometry(0.055, 1.32, 4)
        g.translate(0, 0.45, 0)
        return g
      })()

  const spectralMat = new T.ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: {
      time: timeU,
      boost: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNorm, vView, vPos;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time, boost;
      varying vec3 vNorm, vView, vPos;
      void main() {
        float ndv = clamp(abs(dot(normalize(vNorm), normalize(vView))), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 1.75);
        float tip = smoothstep(-0.12, 1.12, vPos.y);
        // Scrolling imperial-gold harmonic frequency & guqin-string engravings along the Jian spine
        float spine = exp(-pow(vPos.x * 26.0, 2.0));
        float waveA = sin(vPos.y * 24.0 - time * 11.0);
        float waveB = sin(vPos.y * 54.0 + time * 17.0);
        float glyph = smoothstep(0.62, 0.94, waveA * 0.65 + waveB * 0.35) * (0.35 + 0.65 * spine);
        float crystalN = qFbm(vec2(vPos.y * 7.0 - time * 1.4, vPos.x * 16.0));

        vec3 abyssalCrystal = vec3(0.015, 0.12, 0.18);
        vec3 celadon = vec3(0.06, 0.72, 0.70);
        vec3 iceCyan = vec3(0.28, 0.96, 0.94);
        vec3 alabaster = vec3(0.92, 1.0, 0.99);
        vec3 imperialGold = vec3(1.08, 0.80, 0.32);

        vec3 glow = mix(celadon, iceCyan, 0.25 + 0.75 * fres) * (0.36 + 0.62 * fres);
        glow += alabaster * pow(fres, 3.2) * (0.48 + 0.35 * tip);
        glow += imperialGold * glyph * (0.85 + 0.45 * (1.0 - tip * 0.35));
        glow *= (0.84 + 0.24 * crystalN) * boost;

        // Deep icy-teal crystal body absorption keeps silhouette razor-sharp without milky blowout
        float bodyInk = (0.48 + 0.28 * (1.0 - ndv)) * (0.78 + 0.22 * crystalN);
        vec3 outRgb = abyssalCrystal * bodyInk + glow * 0.78;
        gl_FragColor = vec4(outRgb, clamp(bodyInk * 0.88, 0.0, 0.82));
      }`,
  })

  // 12-Sword Orbiting / Layered 2-Tier Radial Lotus Halo Array behind Qingxiao
  const FAN_COUNT = 12
  const fanSwords = Array.from({ length: FAN_COUNT }, () => {
    const m = new T.Mesh(spectralGeo, spectralMat)
    m.frustumCulled = false
    m.visible = false
    m.renderOrder = 7
    root.add(m)
    return m
  })

  // Tapered cross-ribbon energy + gold-spark trail behind volley/rain flying swords
  const trailGeo = new T.PlaneGeometry(0.16, 1.95, 1, 8)
  trailGeo.translate(0, -0.88, 0)
  const trailMat = new T.ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: { time: timeU },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time;
      varying vec2 v;
      void main() {
        float taper = mix(0.22, 1.0, pow(v.y, 0.55));
        float x = 1.0 - abs(v.x - 0.5) * 2.0 / max(taper, 0.05);
        if (x <= 0.0) discard;
        float tailN = qFbm(vec2(v.x * 4.0, v.y * 8.0 - time * 14.0));
        float erosion = smoothstep(0.0, 0.42, v.y + (tailN - 0.5) * 0.26) * (1.0 - smoothstep(0.90, 1.0, v.y));
        float core = pow(x, 2.4);
        float wing = pow(x, 1.25);
        float spark = smoothstep(0.76, 0.96, qNoise(vec2(v.x * 16.0, v.y * 28.0 - time * 26.0))) * smoothstep(0.15, 0.75, v.y);

        vec3 ink = vec3(0.015, 0.06, 0.09);
        vec3 cyan = vec3(0.18, 0.96, 0.92);
        vec3 white = vec3(0.96, 1.0, 1.0);
        vec3 gold = vec3(1.0, 0.83, 0.47);

        vec3 rgb = mix(cyan, white, core * 0.78) * wing * 1.55 + gold * spark * 1.65;
        float inkA = smoothstep(0.05, 0.55, wing) * (1.0 - core * 0.7) * erosion * 0.42;
        gl_FragColor = vec4(ink * inkA + rgb * erosion, inkA);
      }`,
  })

  // Pooled Darting Volley / Sky Rain / Converging Streak Spectral Swords (18 slots)
  const volleys: VolleySword[] = Array.from({ length: 18 }, () => {
    const mesh = new T.Mesh(spectralGeo, spectralMat)
    const trailA = new T.Mesh(trailGeo, trailMat)
    const trailB = new T.Mesh(trailGeo, trailMat)
    trailB.rotation.y = Math.PI / 2
    mesh.add(trailA, trailB)
    mesh.frustumCulled = false
    trailA.frustumCulled = false
    trailB.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = 8
    root.add(mesh)
    return {
      mesh,
      trailA,
      trailB,
      active: false,
      pierced: false,
      t: 0,
      dur: 0.42,
      p0: new V(),
      ctrl: new V(),
      p1: new V(),
      rain: false,
      streak: false,
      scaleMul: 1,
    }
  })
  let volleyCursor = 0

  // Crystalline Pierce Burst Pool (10 slots triggered on flying-sword impacts)
  const pierceGeo = new T.PlaneGeometry(1.75, 1.75)
  const makePierceMat = () =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { prog: { value: 0 }, seed: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `
        uniform float prog, seed;
        varying vec2 v;
        void main() {
          float r = length(v);
          if (r > 1.0) discard;
          float c = cos(seed), s = sin(seed);
          vec2 p = mat2(c, -s, s, c) * v;
          // Razor 4-point celestial diamond star + expanding gold crystal ring
          float star = exp(-abs(p.x) * 18.0 - abs(p.y) * 2.2) + exp(-abs(p.y) * 18.0 - abs(p.x) * 2.2);
          float diag = (exp(-abs(p.x + p.y) * 14.0 - abs(p.x - p.y) * 3.8) + exp(-abs(p.x - p.y) * 14.0 - abs(p.x + p.y) * 3.8)) * 0.55;
          float ring = exp(-pow((r - (0.18 + prog * 0.76)) * 18.0, 2.0)) * 0.3; // qxvfx: a faint ring, the star marks the hit
          float core = exp(-r * r * 24.0);
          float env = smoothstep(0.0, 0.12, prog) * (1.0 - smoothstep(0.32, 1.0, prog));
          vec3 cyan = vec3(0.22, 0.94, 0.90);
          vec3 white = vec3(0.95, 1.0, 0.99);
          vec3 gold = vec3(1.10, 0.80, 0.34);
          vec3 col = white * (core * 1.15 + star * 0.85) + cyan * (star * 0.85 + diag * 0.95 + ring * 1.1) + gold * (ring * 1.05 + diag * 0.55);
          gl_FragColor = vec4(col * env, clamp((star + diag + ring + core) * env, 0.0, 0.92));
        }`,
    })
  const pierces: PierceSlot[] = Array.from({ length: 10 }, (_, i) => {
    const mat = makePierceMat()
    mat.uniforms.seed.value = i * 1.17
    const mesh = new T.Mesh(pierceGeo, mat)
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 9
    root.add(mesh)
    return { mesh, mat, t: 99, dur: 0.28, maxS: 1.2 }
  })
  let pierceCursor = 0

  // ---------------------------------------------------------------------------
  // 2. Multi-Ring Celadon-Gold Bagua & Cloud-Scroll Floor Formations (4 slots)
  // Premultiplied blending lays a delicate abyssal ink disc directly beneath
  // counter-rotating Bagua trigrams, xiangyun cloud scrolls & harmonic seals.
  // ---------------------------------------------------------------------------
  const runeGeo = new T.PlaneGeometry(2, 2)
  runeGeo.rotateX(-Math.PI / 2)

  const makeRuneMat = () =>
    new T.ShaderMaterial({
      ...PREMULTIPLIED,
      uniforms: {
        time: timeU,
        prog: { value: 0 },
        goldTint: { value: 1.0 },
        gain: { value: 1.0 }, // qxvfx
      },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:
        GLSL_NOISE +
        `
        uniform float time, prog, goldTint, gain;
        varying vec2 v;
        float rBand(float r, float c, float w){ return exp(-pow((r - c) / w, 2.0)); }
        void main() {
          float r = length(v);
          if (r > 1.0) discard;
          // Radial ink-and-gold unfurl + organic FBM dissolve at exit
          float inkN = qFbm(v * 3.8 + vec2(time * 0.14, -time * 0.11));
          float unfurl = smoothstep(0.0, 0.16, prog);
          float reach = mix(0.22, 1.04, 1.0 - pow(1.0 - unfurl, 3.0));
          float edgeCut = 1.0 - smoothstep(reach - 0.10, reach, r + (inkN - 0.5) * 0.08);
          float fadeOut = 1.0 - smoothstep(0.64, 1.0, prog + (inkN - 0.5) * 0.22);
          float env = unfurl * edgeCut * fadeOut;
          if (env < 0.004) discard;

          float a = atan(v.y, v.x);
          float a1 = a + time * 0.42;
          float a2 = a - time * 0.68;
          float a3 = a + time * 0.95;

          // Concentric outer imperial-gold rim & celadon containment rings
          float outerGold = rBand(r, 0.94, 0.013) + rBand(r, 0.855, 0.008) + rBand(r, 0.725, 0.009);
          float innerCyan = rBand(r, 0.57, 0.011) + rBand(r, 0.34, 0.010);

          // Authentic 8-fold Bagua Trigram ring (3 stacked solid/broken yang/yin lines per sector)
          float secF = fract(a1 / 6.2831853 * 8.0);
          float secId = floor(mod(a1 / 6.2831853 * 8.0, 8.0));
          float barMask = smoothstep(0.14, 0.19, secF) * (1.0 - smoothstep(0.81, 0.86, secF));
          float gapCenter = 1.0 - smoothstep(0.42, 0.46, secF) * (1.0 - smoothstep(0.54, 0.58, secF));
          float b0 = mod(secId, 2.0);
          float b1 = mod(floor(secId * 0.5), 2.0);
          float b2 = mod(floor(secId * 0.25), 2.0);
          float line0 = rBand(r, 0.762, 0.008) * mix(1.0, gapCenter, b0);
          float line1 = rBand(r, 0.794, 0.008) * mix(1.0, gapCenter, b1);
          float line2 = rBand(r, 0.826, 0.008) * mix(1.0, gapCenter, b2);
          float bagua = (line0 + line1 + line2) * barMask;

          // Counter-rotating Xiangyun cloud-scroll filigree between r=0.58 and r=0.71
          float scrollR = 0.645 + 0.042 * sin(a2 * 8.0) * cos(a2 * 4.0 + 0.5);
          float scrollR2 = 0.645 - 0.036 * sin(a2 * 8.0 + 1.57);
          float cloudScroll = rBand(r, scrollR, 0.009) + rBand(r, scrollR2, 0.007) * 0.75;

          // 8-petal celestial lotus + inner harmonic guqin wave seal
          float petalR = 0.45 + 0.10 * cos(a2 * 8.0);
          float lotus = rBand(r, petalR, 0.011);
          float harmonicR = 0.25 + 0.028 * sin(a3 * 12.0 + time * 5.0) * sin(a3 * 3.0);
          float harmonic = rBand(r, harmonicR, 0.010);

          // Delicate 8-fold radial frequency spokes & inner compass ticks
          float spokes = exp(-pow(abs(sin(a1 * 4.0)) * r * 16.0, 2.0)) * smoothstep(0.14, 0.30, r) * (1.0 - smoothstep(0.71, 0.74, r));
          float outerTicks = smoothstep(0.865, 0.875, r) * (1.0 - smoothstep(0.92, 0.93, r)) * smoothstep(0.55, 0.82, sin(a2 * 48.0));

          // Soft celadon ground-bounce illumination + center qi bloom
          float groundBounce = exp(-r * r * 3.2) * (0.28 + 0.12 * sin(time * 5.5)) + rBand(r, 0.64, 0.16) * 0.18;
          float coreQi = exp(-r * r * 26.0) * (0.85 + 0.25 * sin(time * 9.0));

          vec3 abyssInk = vec3(0.010, 0.036, 0.052);
          vec3 celadon = vec3(0.09, 0.80, 0.74);
          vec3 iceCyan = vec3(0.32, 0.96, 0.92);
          vec3 alabaster = vec3(0.92, 1.0, 0.99);
          vec3 gold = vec3(1.18, 0.82, 0.32) * goldTint;

          vec3 glow = celadon * (innerCyan * 0.92 + lotus * 1.02 + harmonic * 1.08 + spokes * 0.48 + groundBounce * 0.68)
                    + iceCyan * (cloudScroll * 0.72 + coreQi * 0.82)
                    + gold * (outerGold * 1.28 + bagua * 1.62 + outerTicks * 0.92 + cloudScroll * 0.56)
                    + alabaster * (bagua * 0.22 + harmonic * 0.26 + coreQi * 0.34);

          // Crisp ink-wash contrast underlay directly behind the outer rings & Bagua band
          float inkMask = (smoothstep(0.98, 0.68, r) * 0.42 + rBand(r, 0.80, 0.11) * 0.38 + rBand(r, 0.48, 0.12) * 0.26) * (0.65 + 0.35 * inkN);
          float alpha = clamp(inkMask * env, 0.0, 0.70);
          gl_FragColor = vec4((abyssInk * alpha + glow * env * 0.92) * gain, alpha * gain);
        }`,
    })

  const runes: RuneSlot[] = Array.from({ length: 4 }, () => {
    const mat = makeRuneMat()
    const mesh = new T.Mesh(runeGeo, mat)
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    root.add(mesh)
    return { mesh, mat, t: 99, dur: 1.6, maxR: 5 }
  })
  let runeCursor = 0

  // ---------------------------------------------------------------------------
  // 3. Skyward Energy Convergence Tether (Heaven's Reckoning Buildup)
  // ---------------------------------------------------------------------------
  const convGeo = new T.CylinderGeometry(1.85, 0.45, 12.5, 28, 1, true)
  convGeo.translate(0, 6.25, 0)
  const convMat = new T.ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: { time: timeU, prog: { value: 0 } },
    vertexShader: `
      varying vec2 v; varying float fres;
      void main() {
        v = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        fres = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time, prog;
      varying vec2 v; varying float fres;
      void main() {
        float env = smoothstep(0.0, 0.15, prog) * (1.0 - smoothstep(0.58, 1.0, prog));
        float hFade = smoothstep(0.0, 0.14, v.y) * (1.0 - smoothstep(0.68, 1.0, v.y));
        float spiral = v.x * 6.0 + v.y * 2.2 - time * 2.6;
        float strands = pow(0.5 + 0.5 * sin(spiral * 6.28318), 4.0);
        float mist = qFbm(vec2(v.x * 9.0, v.y * 4.0 - time * 5.2));
        float goldThread = pow(0.5 + 0.5 * sin((v.x * 4.0 - v.y * 1.8 + time * 1.9) * 6.28318), 10.0);

        vec3 ink = vec3(0.012, 0.048, 0.068);
        vec3 cyan = vec3(0.20, 0.96, 0.92);
        vec3 gold = vec3(1.0, 0.83, 0.47);
        vec3 white = vec3(0.96, 1.0, 1.0);

        vec3 rgb = cyan * (strands * 1.35 + pow(fres, 2.0) * 1.1) * (0.55 + 0.55 * mist)
                 + gold * goldThread * 1.85
                 + white * pow(strands * fres, 2.0) * 1.6;
        float alpha = (1.0 - strands * 0.5) * smoothstep(0.32, 0.72, mist) * hFade * env * 0.34;
        gl_FragColor = vec4(ink * alpha + rgb * hFade * env * 1.25, alpha);
      }`,
  })
  const convergence = new T.Mesh(convGeo, convMat)
  convergence.visible = false
  convergence.frustumCulled = false
  convergence.renderOrder = 6
  root.add(convergence)
  let convT = 99
  let convDur = 0.72

  // ---------------------------------------------------------------------------
  // 4. Drifting Celadon-Jade & Imperial Gold Ink-Mist Motes (GPU Points Pool)
  // Blooms around Qingxiao during Billows Beneath Heaven & Ephemeral Transcendence
  // ---------------------------------------------------------------------------
  const MOTE_COUNT = 220
  const moteGeo = new T.BufferGeometry()
  const moteSeeds = new Float32Array(MOTE_COUNT * 4)
  const motePos = new Float32Array(MOTE_COUNT * 3)
  let mSeed = 9187
  const mRand = () => (mSeed = (mSeed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < MOTE_COUNT; i++) {
    const a = mRand() * Math.PI * 2
    const r = 0.45 + Math.pow(mRand(), 0.72) * 5.8
    const y = mRand() * 4.4
    motePos[i * 3] = Math.cos(a) * r
    motePos[i * 3 + 1] = y
    motePos[i * 3 + 2] = Math.sin(a) * r
    moteSeeds[i * 4] = a
    moteSeeds[i * 4 + 1] = r
    moteSeeds[i * 4 + 2] = mRand() // kind: <0.28 ink, <0.78 cyan, >=0.78 imperial gold
    moteSeeds[i * 4 + 3] = 0.5 + mRand() * 1.2
  }
  moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3))
  moteGeo.setAttribute('aSeed', new T.BufferAttribute(moteSeeds, 4))

  const moteMat = new T.ShaderMaterial({
    ...PREMULTIPLIED,
    uniforms: {
      time: timeU,
      intensity: { value: 0 },
      origin: { value: new V() },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float time, intensity;
      uniform vec3 origin;
      varying float vKind, vAlpha;
      void main() {
        float ang = aSeed.x + time * (0.28 + 0.22 * aSeed.w);
        float rad = aSeed.y * (0.65 + 0.35 * sin(time * 0.8 + aSeed.x));
        float h = mod(position.y + time * (0.45 + 0.35 * aSeed.w), 4.6);
        vec3 w = origin + vec3(cos(ang) * rad, h, sin(ang) * rad);
        vec4 mv = modelViewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = (aSeed.z < 0.28 ? 34.0 : 24.0) * aSeed.w * (0.6 + 0.4 * intensity);
        gl_PointSize = clamp(size / max(0.8, -mv.z), 1.5, 18.0);
        vKind = aSeed.z;
        float life = smoothstep(0.0, 0.55, h) * (1.0 - smoothstep(3.4, 4.6, h));
        vAlpha = life * intensity;
      }`,
    fragmentShader: `
      varying float vKind, vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        if (vKind < 0.28) {
          // Abyssal ink-mist droplet with faint celadon rim
          float m = smoothstep(1.0, 0.32, r) * vAlpha * 0.65;
          vec3 col = vec3(0.015, 0.055, 0.08) * m + vec3(0.14, 0.85, 0.78) * smoothstep(0.55, 0.95, r) * m * 0.5;
          gl_FragColor = vec4(col, m * 0.78);
        } else if (vKind < 0.78) {
          // Luminous icy-cyan jade mote
          float g = exp(-r * r * 5.2) * vAlpha;
          gl_FragColor = vec4(vec3(0.32, 1.0, 0.94) * g * 1.9 + vec3(0.95, 1.0, 1.0) * exp(-r * r * 18.0) * vAlpha, 0.0);
        } else {
          // Brushed imperial-gold spark mote
          float g = exp(-r * r * 5.8) * vAlpha;
          gl_FragColor = vec4(vec3(1.0, 0.84, 0.45) * g * 2.1 + vec3(1.0, 0.98, 0.90) * exp(-r * r * 18.0) * vAlpha, 0.0);
        }
      }`,
  })
  const motes = new T.Points(moteGeo, moteMat)
  motes.visible = false
  motes.frustumCulled = false
  motes.renderOrder = 8
  root.add(motes)
  let moteFade = 0

  // ---------------------------------------------------------------------------
  // 5. Colossal 4-Layer Volumetric Cyan/Gold/Ink Sword-Beam Sweep (Billows Climax)
  // ---------------------------------------------------------------------------
  const beamGroup = new T.Group()
  beamGroup.visible = false
  root.add(beamGroup)

  // Layer 1: Inner incandescent alabaster-white & cyan plasma core cylinder
  const beamCoreMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: timeU, prog: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time, prog; varying vec2 v;
      void main() {
        float env = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.42, 1.0, prog));
        float turb = qFbm(vec2(v.x * 10.0 - time * 4.5, v.y * 8.0 - time * 16.0));
        float helix = pow(0.5 + 0.5 * sin(v.x * 24.0 + v.y * 18.0 - time * 32.0), 2.5);
        float lenFade = smoothstep(0.0, 0.07, v.y) * (1.0 - smoothstep(0.76, 1.0, v.y));
        vec3 cyan = vec3(0.24, 1.0, 0.96);
        vec3 white = vec3(0.97, 1.0, 1.0);
        vec3 gold = vec3(1.0, 0.84, 0.47);
        // vfx-r18: deep cyan core, less white, dimmer (stacked over the blade sheets it read as a white cone).
        vec3 col = mix(vec3(0.1, 0.72, 0.88), white, 0.06 + 0.15 * helix) * (0.78 + 0.38 * turb) * 0.4;
        col += gold * smoothstep(0.68, 0.95, helix * turb * 1.5) * 0.95;
        gl_FragColor = vec4(col * 1.15 * env, lenFade * env * 0.95); // qxvfx: was 1.85
      }`,
  })
  const beamCylGeo = new T.CylinderGeometry(0.46, 1.85, 25, 28, 1, true)
  beamCylGeo.translate(0, 12.5, 0)
  beamCylGeo.rotateX(Math.PI / 2)
  const beamCore = new T.Mesh(beamCylGeo, beamCoreMat)
  beamCore.frustumCulled = false
  beamCore.renderOrder = 8
  beamGroup.add(beamCore)

  // Layer 2: Wide sweeping celadon-cyan blade fan with imperial-gold leading razor edge
  const beamBladeGeo = new T.PlaneGeometry(7.2, 25, 1, 20)
  beamBladeGeo.translate(0, 12.5, 0)
  beamBladeGeo.rotateX(Math.PI / 2)
  const beamBladeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: timeU, prog: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time, prog; varying vec2 v;
      void main() {
        float env = smoothstep(0.0, 0.07, prog) * (1.0 - smoothstep(0.38, 1.0, prog));
        float dist = abs(v.x - 0.5) * 2.0;
        float turb = qFbm(vec2(v.x * 6.0, v.y * 10.0 - time * 20.0));
        float wing = pow(max(0.0, 1.0 - dist + (turb - 0.5) * 0.22), 1.35);
        float len = smoothstep(0.0, 0.10, v.y) * (1.0 - smoothstep(0.68, 1.0, v.y));
        float goldRim = exp(-pow((dist - 0.56) * 14.0, 2.0)) * (0.6 + 0.4 * sin(v.y * 28.0 - time * 28.0));
        vec3 col = mix(vec3(0.09, 0.86, 0.80), vec3(0.94, 1.0, 1.0), pow(max(0.0, 1.0 - dist), 6.0)); // vfx-r8: white only at the spine
        col += vec3(1.0, 0.84, 0.46) * goldRim * 1.4;
        gl_FragColor = vec4(col * 0.8 * env, clamp((wing + goldRim * 0.6) * len * env, 0.0, 1.0)); // vfx-r18: was 1.1 (r8), 2.15
      }`,
  })
  const beamSheetA = new T.Mesh(beamBladeGeo, beamBladeMat)
  const beamSheetB = new T.Mesh(beamBladeGeo, beamBladeMat)
  beamSheetB.rotation.z = Math.PI / 2
  beamSheetA.frustumCulled = false
  beamSheetB.frustumCulled = false
  beamSheetA.renderOrder = 7
  beamSheetB.renderOrder = 7
  beamGroup.add(beamSheetA, beamSheetB)

  // Layer 3: Abyssal ink-black contrast sheath behind the beam fan (NormalBlending so beam pops on bright sky!)
  const beamInkGeo = new T.PlaneGeometry(8.8, 25, 1, 12)
  beamInkGeo.translate(0, 12.5, 0)
  beamInkGeo.rotateX(Math.PI / 2)
  const beamInkMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.NormalBlending,
    uniforms: { time: timeU, prog: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:
      GLSL_NOISE +
      `
      uniform float time, prog; varying vec2 v;
      void main() {
        float env = smoothstep(0.0, 0.06, prog) * (1.0 - smoothstep(0.45, 1.0, prog));
        float dist = abs(v.x - 0.5) * 2.0;
        float n = qFbm(vec2(v.x * 5.5, v.y * 7.0 - time * 16.0));
        float mask = smoothstep(1.0, 0.25, dist + (n - 0.5) * 0.35);
        float len = smoothstep(0.0, 0.08, v.y) * (1.0 - smoothstep(0.70, 1.0, v.y));
        float alpha = mask * len * env * 0.78;
        if (alpha < 0.01) discard;
        vec3 ink = mix(vec3(0.008, 0.032, 0.048), vec3(0.045, 0.22, 0.25), smoothstep(0.45, 0.85, n));
        gl_FragColor = vec4(ink, alpha);
      }`,
  })
  const beamInk = new T.Mesh(beamInkGeo, beamInkMat)
  beamInk.position.y = -0.15
  beamInk.frustumCulled = false
  beamInk.renderOrder = 5
  beamGroup.add(beamInk)

  // Layer 4: Twin concentric muzzle lotus shock rings around beam origin
  const muzzleGeo = new T.PlaneGeometry(4.8, 4.8)
  const muzzleMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: timeU, prog: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform float time, prog; varying vec2 v;
      void main() {
        float r = length(v);
        if (r > 1.0) discard;
        float a = atan(v.y, v.x);
        float ring1 = exp(-pow((r - (0.28 + prog * 0.58)) * 16.0, 2.0));
        float ring2 = exp(-pow((r - (0.14 + prog * 0.42)) * 22.0, 2.0));
        float rays = pow(max(0.0, cos(a * 12.0 + time * 8.0)), 6.0) * smoothstep(0.15, 0.5, r) * (1.0 - smoothstep(0.65, 1.0, r));
        float env = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.45, 1.0, prog));
        // vfx-r20: muzzle rings deeper cyan and dimmer; seen face-on down the beam they stacked into a pale disc.
        vec3 col = vec3(0.12, 0.78, 0.9) * (ring1 * 0.9 + rays * 0.45) + vec3(1.0, 0.84, 0.46) * ring2 * 1.0;
        gl_FragColor = vec4(col * env, clamp((ring1 + ring2 + rays * 0.5) * env, 0.0, 1.0));
      }`,
  })
  const muzzleA = new T.Mesh(muzzleGeo, muzzleMat)
  const muzzleB = new T.Mesh(muzzleGeo, muzzleMat)
  muzzleA.position.z = 1.2
  muzzleB.position.z = 3.6
  muzzleB.scale.setScalar(1.35)
  muzzleA.frustumCulled = false
  muzzleB.frustumCulled = false
  muzzleA.renderOrder = 8
  muzzleB.renderOrder = 8
  beamGroup.add(muzzleA, muzzleB)

  let beamT = 99
  let beamDur = 0.92
  let beamBaseYaw = 0

  // ---------------------------------------------------------------------------
  // 6. Rippling Celadon Water / Cloud Ink-Wave Floor Aftermath (30m Arena Span)
  // ---------------------------------------------------------------------------
  const rippleGeo = new T.PlaneGeometry(30, 30)
  rippleGeo.rotateX(-Math.PI / 2)
  const makeRippleMat = () =>
    new T.ShaderMaterial({
      ...PREMULTIPLIED,
      uniforms: { time: timeU, prog: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:
        GLSL_NOISE +
        `
        uniform float time, prog; varying vec2 v;
        void main() {
          float r = length(v);
          if (r > 1.0) discard;
          float a = atan(v.y, v.x);
          float cloudN = qFbm(v * 5.2 + vec2(cos(a) * 0.4, sin(a) * 0.4) - time * 0.35);
          float front = prog * 1.16;
          // Broad multi-crest concentric water/cloud shockwave rolling outward across arena
          float band = smoothstep(front + 0.04, front - 0.08, r) * smoothstep(max(0.0, front - 0.64), front - 0.12, r);
          float phase = r * 36.0 - prog * 28.0 + (cloudN - 0.5) * 4.2;
          float waves = 0.5 + 0.5 * sin(phase);
          float crest = smoothstep(0.64, 0.96, waves);
          float foam = smoothstep(0.76, 0.99, waves) * (0.65 + 0.35 * cloudN);
          float inkTrough = smoothstep(0.42, 0.04, waves);
          // Delicate imperial-gold harmonic ripple lines riding the outer wave front
          float goldRing = exp(-pow((r - (front - 0.04)) * 28.0, 2.0)) * (0.6 + 0.4 * sin(a * 16.0 + time * 4.0));

          float env = smoothstep(0.0, 0.07, prog)
                    * (1.0 - smoothstep(0.54, 1.0, prog + (cloudN - 0.5) * 0.18))
                    * (1.0 - smoothstep(0.78, 1.0, r));
          if (env < 0.004) discard;

          vec3 abyssInk = vec3(0.012, 0.052, 0.074);
          vec3 celadon = vec3(0.14, 0.94, 0.86);
          vec3 alabaster = vec3(0.95, 1.0, 1.0);
          vec3 gold = vec3(1.0, 0.84, 0.46);

          float inkA = clamp(band * (0.52 * inkTrough + 0.24 * cloudN) * env, 0.0, 0.66);
          vec3 lightRgb = celadon * crest * 0.9 + alabaster * foam * 0.3 + gold * (goldRing * 1.2 + foam * 0.15); // vfx-r8: less white foam
          gl_FragColor = vec4(abyssInk * inkA + lightRgb * band * env, inkA);
        }`,
    })

  const ripples: RippleSlot[] = Array.from({ length: 2 }, () => {
    const mat = makeRippleMat()
    const mesh = new T.Mesh(rippleGeo, mat)
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 3
    root.add(mesh)
    return { mesh, mat, t: 99, dur: 2.4, scale: 1 }
  })
  let rippleCursor = 0

  // Scratch vectors & quaternions (strictly zero per-frame allocations)
  const tmpA = new V()
  const tmpB = new V()
  const tmpC = new V()
  const tmpDir = new V()
  const tmpQ = new Q()
  const backDir = new V()
  const sideDir = new V()
  const prevHero = new V()
  const heroVel = new V()
  let hasPrevHero = false

  function spawnPierce(at: T.Vector3, size = 1.25) {
    const p = pierces[pierceCursor++ % pierces.length]
    p.t = 0
    p.dur = 0.26
    p.maxS = size
    p.mesh.position.copy(at)
    p.mesh.scale.setScalar(size * 0.35)
    p.mesh.visible = true
  }

  function spawnRune(at: T.Vector3, radius = 4.8, dur = 1.65, goldTint = 1.05, gain = 1) {
    const slot = runes[runeCursor++ % runes.length]
    slot.t = 0
    slot.dur = dur
    slot.maxR = radius
    slot.mat.uniforms.goldTint.value = goldTint
    slot.mat.uniforms.gain.value = gain
    slot.mesh.position.set(at.x, 0.032, at.z)
    slot.mesh.scale.setScalar(0.35)
    slot.mesh.visible = true
  }

  function spawnRipple(at: T.Vector3, dur = 2.45, scale = 1.0) {
    const slot = ripples[rippleCursor++ % ripples.length]
    slot.t = 0
    slot.dur = dur
    slot.scale = scale
    slot.mesh.position.set(at.x, 0.028, at.z)
    slot.mesh.scale.setScalar(scale)
    slot.mesh.visible = true
  }

  function fireConvergence(at: T.Vector3, dur = 0.68) {
    convT = 0
    convDur = dur
    convergence.position.set(at.x, 0.04, at.z)
    convergence.scale.set(1, 1, 1)
    convergence.visible = true
  }

  function launchVolley(from: T.Vector3, to: T.Vector3, count = 3, spread = 1.85) {
    tmpDir.subVectors(to, from).setY(0).normalize()
    if (tmpDir.lengthSq() < 0.01) tmpDir.copy(FWD)
    sideDir.set(-tmpDir.z, 0, tmpDir.x)
    for (let i = 0; i < count; i++) {
      const v = volleys[volleyCursor++ % volleys.length]
      const k = count === 1 ? 0 : (i / (count - 1)) * 2 - 1
      v.active = true
      v.pierced = false
      v.rain = false
      v.streak = false
      v.scaleMul = 1.02
      v.t = -i * 0.038
      v.dur = 0.32
      v.p0
        .copy(from)
        .addScaledVector(sideDir, k * 1.05)
        .add(tmpA.set(0, 1.48 + (1 - Math.abs(k)) * 0.42, 0))
      v.ctrl
        .lerpVectors(v.p0, to, 0.46)
        .addScaledVector(sideDir, k * spread * 1.18)
        .add(tmpA.set(0, 0.85 + Math.abs(k) * 0.52, 0))
      v.p1.copy(to).addScaledVector(tmpDir, 0.72).add(tmpA.set(0, 1.18 + k * 0.28, 0))
      v.mesh.visible = true
    }
  }

  /** High-speed crisscrossing flying-sword streak slicing straight through the boss (Billows Stage B). */
  function launchConvergingSlash(target: T.Vector3, index: number) {
    const v = volleys[volleyCursor++ % volleys.length]
    const ang = index * 2.18 + 0.45
    const elev = 1.35 + ((index % 3) - 1) * 0.65
    const dist = 5.4
    v.active = true
    v.pierced = false
    v.rain = false
    v.streak = true
    v.scaleMul = 1.35
    v.t = 0
    v.dur = 0.20
    v.p0.set(target.x + Math.cos(ang) * dist, Math.max(0.8, 1.9 + elev), target.z + Math.sin(ang) * dist)
    v.ctrl.set(target.x + Math.cos(ang + 0.35) * 1.1, 1.35, target.z + Math.sin(ang + 0.35) * 1.1)
    v.p1.set(target.x - Math.cos(ang) * dist * 0.82, Math.max(0.45, 1.15 - elev * 0.45), target.z - Math.sin(ang) * dist * 0.82)
    v.mesh.visible = true
  }

  /** Cascading barrage of 12 giant translucent cyan flying swords plunging from the sky (Heaven's Reckoning). */
  function launchRain(target: T.Vector3, count = 12) {
    const n = Math.min(count, volleys.length)
    for (let i = 0; i < n; i++) {
      const v = volleys[volleyCursor++ % volleys.length]
      const ang = (i / n) * Math.PI * 2 + (i % 2) * 0.22
      const rad = 1.45 + (i % 3) * 0.95
      v.active = true
      v.pierced = false
      v.rain = true
      v.streak = false
      v.scaleMul = i === 0 ? 1.85 : 1.48
      v.t = -i * 0.022
      v.dur = 0.38
      v.p0.set(target.x + Math.cos(ang) * rad * 1.2, 8.2 + (i % 3) * 1.1, target.z + Math.sin(ang) * rad * 1.2)
      v.ctrl.set(target.x + Math.cos(ang) * rad * 0.5, 4.1, target.z + Math.sin(ang) * rad * 0.5)
      v.p1.set(target.x + Math.cos(ang) * (i === 0 ? 0.08 : 0.68), 0.08, target.z + Math.sin(ang) * (i === 0 ? 0.08 : 0.68))
      v.mesh.visible = true
    }
  }

  function fireColossalBeam(origin: T.Vector3, target: T.Vector3) {
    beamT = 0
    beamDur = 1.05
    beamGroup.position.set(origin.x, origin.y + 1.32, origin.z)
    tmpDir.subVectors(target, origin).setY(0).normalize()
    if (tmpDir.lengthSq() < 0.01) tmpDir.copy(FWD)
    beamBaseYaw = Math.atan2(tmpDir.x, tmpDir.z)
    beamGroup.rotation.set(0.05, beamBaseYaw - 0.66, 0.16)
    beamGroup.visible = true
  }

  function update(
    dt: number,
    active: boolean,
    heroPos: T.Vector3,
    heroQuat: T.Quaternion,
    alt: number,
    trans: boolean,
    steps: number,
    flight: boolean,
    ultimate: boolean,
    camera?: T.Camera,
  ) {
    timeU.value += dt

    if (hasPrevHero && dt > 0.0001) {
      heroVel.subVectors(heroPos, prevHero).divideScalar(dt)
      if (heroVel.lengthSq() > 400) heroVel.setScalar(0)
    } else {
      heroVel.setScalar(0)
    }
    prevHero.copy(heroPos)
    hasPrevHero = true

    // 1. Update Orbiting Halo / 2-Tier Radial Lotus Spectral Flying-Sword Array behind Qingxiao
    const desiredCount = !active || handedOver
      ? 0
      : ultimate
        ? FAN_COUNT
        : trans
          ? Math.min(FAN_COUNT, 8 + steps)
          : flight
            ? 6
            : // On the ground with nothing charged no spectral sword stands behind her (src/flysword.ts).
              0
    spectralMat.uniforms.boost.value = ultimate ? 0.92 : trans ? 0.98 : flight ? 0.88 : 0.82

    backDir.set(0, 0, -1).applyQuaternion(heroQuat)
    sideDir.set(1, 0, 0).applyQuaternion(heroQuat)
    const speedFwd = -heroVel.dot(backDir)
    const speedSide = heroVel.dot(sideDir)

    for (let i = 0; i < FAN_COUNT; i++) {
      const m = fanSwords[i]
      if (i >= desiredCount) {
        m.visible = false
        continue
      }
      m.visible = true
      if (trans || ultimate) {
        // Dramatic 2-tier radial celestial lotus fan arching cleanly behind Qingxiao's shoulders
        const outerTier = i < 8
        const tierCount = outerTier ? Math.min(8, desiredCount) : Math.max(1, desiredCount - 8)
        const tierIdx = outerTier ? i : i - 8
        const frac = tierCount === 1 ? 0.5 : tierIdx / (tierCount - 1)
        const span = outerTier ? Math.PI * 1.22 : Math.PI * 0.72
        const angle = (frac - 0.5) * span
        const baseR = outerTier ? (ultimate ? 1.26 : 1.14) : ultimate ? 0.92 : 0.84
        const radius = baseR + 0.065 * Math.sin(timeU.value * 3.8 + i * 0.85)
        const sx = Math.sin(angle) * radius
        const sy = (outerTier ? 1.38 : 1.54) + alt + Math.cos(angle) * radius * (outerTier ? 0.72 : 0.60)
        const depth = (outerTier ? (ultimate ? 0.92 : 0.68) : ultimate ? 1.14 : 0.90) + Math.abs(frac - 0.5) * 0.24
        m.position
          .copy(heroPos)
          .addScaledVector(backDir, depth)
          .addScaledVector(sideDir, sx)
        m.position.y = sy
        m.quaternion.copy(heroQuat)
        m.rotateZ(-angle)
        m.rotateX((outerTier ? 0.22 : 0.34) + 0.06 * Math.sin(timeU.value * 4.2 + i))
        m.scale.setScalar(outerTier ? (ultimate ? 0.74 : 0.82) : ultimate ? 0.62 : 0.70)
      } else {
        // Layered hovering Sword-Flight halo pitching dynamically with Qingxiao's velocity & banking
        const layer = i % 2
        const orbit = timeU.value * (flight ? 1.45 : 0.88) * (layer ? -0.75 : 1.0) + (i * Math.PI * 2) / desiredCount
        const r = (flight ? 0.98 : 0.80) + layer * 0.16
        m.position
          .copy(heroPos)
          .addScaledVector(backDir, (layer ? 0.72 : 0.50) + 0.18 * Math.cos(orbit))
          .addScaledVector(sideDir, Math.sin(orbit) * r)
        m.position.y = 1.22 + alt + layer * 0.24 + 0.18 * Math.sin(orbit * 1.4 + i)
        m.quaternion.copy(heroQuat)
        m.rotateZ(Math.sin(orbit) * 0.28 - T.MathUtils.clamp(speedSide * 0.05, -0.35, 0.35))
        m.rotateX((flight ? 0.68 : 0.18) + T.MathUtils.clamp(speedFwd * 0.06, -0.25, 0.48))
        m.scale.setScalar(layer ? 0.66 : 0.78)
      }
    }

    // 2. Update Darting Volley / Rain / Converging Streak Spectral Swords
    for (const v of volleys) {
      if (!v.active) continue
      v.t += dt
      if (v.t < 0) {
        v.mesh.visible = false
        continue
      }
      const u = v.t / v.dur
      if (u >= 1) {
        v.active = false
        v.mesh.visible = false
        continue
      }
      v.mesh.visible = true
      const inv = 1 - u
      tmpA.copy(v.p0).multiplyScalar(inv * inv)
      tmpA.addScaledVector(v.ctrl, 2 * inv * u)
      tmpA.addScaledVector(v.p1, u * u)
      v.mesh.position.copy(tmpA)

      tmpB.copy(v.ctrl).sub(v.p0).multiplyScalar(2 * inv)
      tmpC.copy(v.p1).sub(v.ctrl).multiplyScalar(2 * u)
      tmpDir.addVectors(tmpB, tmpC).normalize()
      if (tmpDir.lengthSq() > 0.001) {
        tmpQ.setFromUnitVectors(UP, tmpDir)
        v.mesh.quaternion.copy(tmpQ)
      }
      const s = v.scaleMul * (1 - 0.14 * u)
      v.mesh.scale.setScalar(s)

      // Trigger crystalline pierce burst as the sword strikes the target!
      const impactGate = v.streak ? 0.48 : 0.88
      if (!v.pierced && u >= impactGate) {
        v.pierced = true
        spawnPierce(tmpA, v.rain ? 1.85 : v.streak ? 1.65 : 1.15)
      }
    }

    // 3. Update Crystalline Pierce Bursts (billboarded to camera)
    for (const p of pierces) {
      if (p.t >= p.dur) continue
      p.t += dt
      const u = Math.min(1, p.t / p.dur)
      if (u >= 1) {
        p.mesh.visible = false
        continue
      }
      p.mat.uniforms.prog.value = u
      if (camera) p.mesh.quaternion.copy(camera.quaternion)
      p.mesh.scale.setScalar(p.maxS * (0.45 + 0.85 * (1 - Math.pow(1 - u, 3))))
      p.mesh.visible = true
    }

    // 4. Update Multi-Ring Bagua & Cloud-Scroll Floor Rune Formations
    for (const slot of runes) {
      if (slot.t >= slot.dur) continue
      slot.t += dt
      const u = Math.min(1, slot.t / slot.dur)
      if (u >= 1) {
        slot.mesh.visible = false
        continue
      }
      slot.mat.uniforms.prog.value = u
      const expand = slot.maxR * (0.46 + 0.54 * (1 - Math.pow(1 - Math.min(1, u * 4.2), 3)))
      slot.mesh.scale.setScalar(expand)
      slot.mesh.visible = true
    }

    // 5. Update Skyward Energy Convergence Tether (Heaven's Reckoning)
    if (convT < convDur) {
      convT += dt
      const u = Math.min(1, convT / convDur)
      if (u >= 1) {
        convergence.visible = false
      } else {
        convMat.uniforms.prog.value = u
        const squeeze = 1.15 - 0.65 * Math.sin(u * Math.PI * 0.8)
        convergence.scale.set(squeeze, 0.85 + 0.35 * u, squeeze)
        convergence.visible = true
      }
    }

    // 6. Update Drifting Celadon-Jade & Gold Ink-Mist Motes
    const wantMote = active ? (ultimate ? 1.0 : trans ? 0.65 : flight ? 0.25 : 0) : 0
    moteFade += (wantMote - moteFade) * (1 - Math.exp(-dt * 6.5))
    if (moteFade > 0.015) {
      motes.visible = true
      moteMat.uniforms.intensity.value = moteFade
      moteMat.uniforms.origin.value.set(heroPos.x, 0.15 + alt * 0.4, heroPos.z)
    } else {
      motes.visible = false
    }

    // 7. Update 4-Layer Volumetric Colossal Cyan Sword-Beam Sweep
    if (beamT < beamDur) {
      beamT += dt
      const u = Math.min(1, beamT / beamDur)
      if (u >= 1) {
        beamGroup.visible = false
      } else {
        beamGroup.visible = true
        beamCoreMat.uniforms.prog.value = u
        beamBladeMat.uniforms.prog.value = u
        beamInkMat.uniforms.prog.value = u
        muzzleMat.uniforms.prog.value = u
        const sweep = 1 - Math.pow(1 - Math.min(1, u * 2.15), 3)
        beamGroup.rotation.y = beamBaseYaw - 0.68 + sweep * 1.38
        beamGroup.rotation.z = 0.18 - sweep * 0.38
        const width = 0.78 + 0.62 * Math.sin(Math.min(1, u * 1.65) * Math.PI)
        beamGroup.scale.set(width * 0.5, width * 0.5, 1.0 + 0.28 * sweep) // qxvfx: half as thick
      }
    }

    // 8. Update Rippling Celadon Water / Cloud Wave Aftermath
    for (const slot of ripples) {
      if (slot.t >= slot.dur) continue
      slot.t += dt
      const u = Math.min(1, slot.t / slot.dur)
      if (u >= 1) {
        slot.mesh.visible = false
        continue
      }
      slot.mat.uniforms.prog.value = u
      slot.mesh.visible = true
    }
  }

  // src/qingswarm.ts draws the small flying swords in place of the spectral array.
  let handedOver = false
  function handOver() {
    handedOver = true
  }

  function clear() {
    for (const m of fanSwords) m.visible = false
    for (const v of volleys) {
      v.active = false
      v.mesh.visible = false
    }
    for (const p of pierces) {
      p.t = 99
      p.mesh.visible = false
    }
    for (const r of runes) {
      r.t = 99
      r.mesh.visible = false
    }
    for (const rp of ripples) {
      rp.t = 99
      rp.mesh.visible = false
    }
    convT = 99
    convergence.visible = false
    beamT = 99
    beamGroup.visible = false
    moteFade = 0
    motes.visible = false
    hasPrevHero = false
  }

  function warm(on: boolean) {
    fanSwords[0].visible = on
    volleys[0].mesh.visible = on
    pierces[0].mesh.visible = on
    pierces[0].mat.uniforms.prog.value = on ? 0.35 : 0
    runes[0].mesh.visible = on
    runes[0].mat.uniforms.prog.value = on ? 0.42 : 0
    convergence.visible = on
    convMat.uniforms.prog.value = on ? 0.4 : 0
    motes.visible = on
    moteMat.uniforms.intensity.value = on ? 0.8 : 0
    beamGroup.visible = on
    beamCoreMat.uniforms.prog.value = on ? 0.3 : 0
    beamBladeMat.uniforms.prog.value = on ? 0.3 : 0
    beamInkMat.uniforms.prog.value = on ? 0.3 : 0
    muzzleMat.uniforms.prog.value = on ? 0.3 : 0
    ripples[0].mesh.visible = on
    ripples[0].mat.uniforms.prog.value = on ? 0.35 : 0
    if (!on) clear()
  }

  return {
    spawnRune,
    spawnRipple,
    spawnPierce,
    fireConvergence,
    launchVolley,
    launchConvergingSlash,
    launchRain,
    fireColossalBeam,
    handOver,
    update,
    clear,
    warm,
  }
}
