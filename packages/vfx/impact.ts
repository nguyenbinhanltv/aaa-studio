import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DISTORTION_LAYER } from "../renderer/render";
import { curlField } from "./curl";
import { theme } from "../renderer/theme";

const names = [
  "slash_arc_wide",
  "slash_arc_crescent",
  "vortex_cone",
  "shockwave_dome",
  "shockwave_ring",
  "rift_shard_cluster",
  "ground_crater_decal",
] as const;
type Shape = (typeof names)[number] | "sprite";
type Sheet = "havoc_ink" | "energy_slash" | "frequency_arcs" | "impact_burst";
type Style =
  | "slash"
  | "smear"
  | "vortex"
  | "ring"
  | "pressure"
  | "shards"
  | "tear"
  | "floor"
  | "smoke"
  | "star"
  | "bolt";
const V = T.Vector3;
function gradient() {
  const colors = [
    "#090312",
    "#400621",
    "#cc083b",
    "#ff235b",
    "#ffa1df",
    "#fff7ef",
  ].map((x) => new T.Color(x));
  const data = new Uint8Array(256 * 4);
  const c = new T.Color();
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * (colors.length - 1),
      j = Math.min(colors.length - 2, Math.floor(x));
    c.lerpColors(colors[j], colors[j + 1], x - j);
    data.set(
      [
        Math.round(c.r * 255),
        Math.round(c.g * 255),
        Math.round(c.b * 255),
        255,
      ],
      4 * i,
    );
  }
  const lut = new T.DataTexture(data, 256, 1);
  lut.magFilter = lut.minFilter = T.LinearFilter;
  lut.needsUpdate = true;
  return lut;
}
const vertex = `
varying vec2 st;varying float edge,fr;varying vec3 normalV;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 normalV=normalize(normalMatrix*normal);
 fr=1.-abs(dot(normalV,normalize(-p.xyz)));
 st=uv;edge=color.r;
 gl_Position=projectionMatrix*p;
}`;
export class FlipbookVFXMaterial extends T.ShaderMaterial {
  constructor(lut: T.Texture, hot: boolean) {
    super({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: hot ? T.AdditiveBlending : T.NormalBlending,
      uniforms: {
        sheet: { value: null },
        lut: { value: lut },
        phase: { value: 0 },
        gain: { value: 1 },
        hot: { value: +hot },
        tint: { value: new T.Color() },
        flow: { value: new T.Vector2() },
        mode: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: `
 varying vec2 st;varying float edge,fr;varying vec3 normalV;
 uniform sampler2D sheet,lut;
 uniform float phase,gain,hot,mode;
 uniform vec2 flow;
 uniform vec3 tint;
 vec3 sampleCell(float frame,vec2 p){
   vec2 cell=vec2(mod(frame,4.),3.-floor(frame*.25));
   return texture2D(sheet,(cell+.009+p*.982)*.25).rgb;
 }
 void main(){
   vec2 p=vec2(fract(st.x*flow.x+phase*flow.y),st.y);
   // Funnel blades carry three thin strokes each instead of one broad band.
   if(mode==6.)p.y=fract(st.y*3.+st.x*.6);
   float frame=phase*15.;
   vec3 frameA=sampleCell(floor(frame),p);
   vec3 frameB=sampleCell(min(15.,floor(frame)+1.),p);
   vec3 tex=mix(frameA,frameB,fract(frame));
   float core=tex.r,mask=tex.g;
   if(mode==1.){
     float silhouette=1.-smoothstep(.42,1.,length(st*2.-1.)+.36*(tex.b-.47));
     mask*=silhouette;core*=mask;
   }
   if(mode==5.){float endFade=smoothstep(0.,.095,min(st.x,1.-st.x));mask*=endFade*.6;core=pow(core,1.7)*endFade;}
   if(mode==2.){mask*=.12+.87*pow(fr,2.);core*=mask;}
   // Obsidian splinters: a black body, lit only on its glancing facets and
   // where a frequency arc crosses it.
   if(mode==3.){core=pow(fr,3.)*.8+smoothstep(.6,1.,core)*.3;mask=.86;}
   if(mode==6.){core=core*core*1.25;mask*=.4;}
   if(mode==4.){mask=max(mask,.68);core=max(core,.28);}
   float erosion=1.-smoothstep(tex.b*.55+.36,tex.b*.55+.61,phase);
   float fade=edge*gain*erosion*(1.-smoothstep(.7,1.,phase));
   float isJade=step(tint.b*1.05,tint.g)*step(tint.r*1.8,tint.g);
   float alpha=(hot>.5?core:mask*(1.+.48*isJade))*fade;
   if(alpha<.007) discard;
   vec3 ramp=texture2D(lut,vec2(clamp(core,0.,1.),.5)).rgb;
   if(tint.g>tint.r)ramp=mix(tint*.54,vec3(.88,1.,.98),smoothstep(.61,1.,core));
   vec3 energy=mix(tint*(.45+core),ramp,smoothstep(.33,1.,core))*(1.+2.8*pow(core,4.));
   vec3 ink=vec3(.006,.001,.011)+tint*core*.052;
   if(isJade>.5){
    // Celadon-Cyan Xianxia Ink-Wash + Imperial Gold filigree highlight without HDR white blowout
    float harmonic=.84+.16*sin(st.x*32.-phase*22.+tex.b*6.28);
    float goldBand=smoothstep(.46,.68,core)*(1.-smoothstep(.76,.94,core));
    vec3 jadeCore=mix(vec3(.05,.72,.68),vec3(.24,.96,.90),smoothstep(.16,.66,core));
    jadeCore=mix(jadeCore,vec3(.90,1.,.99),smoothstep(.74,.98,core));
    energy=(jadeCore*(.52+core*.76)+vec3(1.,.78,.34)*goldBand*1.12)*harmonic*(1.+1.25*pow(core,4.2));
    ink=mix(vec3(.008,.024,.036),vec3(.032,.18,.20),smoothstep(.58,.94,core));
   }
   gl_FragColor=vec4(hot>.5?energy:ink,min(1.,alpha));
 }`,
    });
    this.forceSinglePass = true;
  }
}
function refraction(normal: T.Texture) {
  const m = new T.ShaderMaterial({
    vertexColors: true,
    vertexShader: vertex,
    transparent: true,
    side: T.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    uniforms: {
      ripple: { value: normal },
      phase: { value: 0 },
      power: { value: 0 },
    },
    fragmentShader: `
   varying vec2 st;varying float edge,fr;varying vec3 normalV;
   uniform sampler2D ripple;uniform float phase,power;
   void main(){
    vec2 n=texture2D(ripple,st*vec2(4.,1.)+vec2(.34,-.65)*phase).rg*2.-1.;
    vec2 offset=(n*.71+normalV.xy*.78)*edge*(.26+.74*fr)*power;
    gl_FragColor=vec4(offset,0.,1.);
   }`,
  });
  m.forceSinglePass = true;
  return m;
}
export async function impactKit(
  scene: T.Scene,
  distortion: T.Scene,
  camera: T.Camera,
) {
  const loader = new T.TextureLoader(),
    base = "/assets/vfx/";
  const [kit, ink, slash, arcs, burst, normal] = await Promise.all([
    new GLTFLoader().loadAsync(base + "vfx_meshes.glb"),
    ...[
      "flipbook_havoc_ink",
      "flipbook_energy_slash",
      "flipbook_frequency_arcs",
      "flipbook_impact_burst",
      "ripple_normal",
    ].map((x) => loader.loadAsync(base + x + ".webp")), // cleanup-load: lossless WebP of the PNG frames
  ] as const);
  const sheets = {
    havoc_ink: ink,
    energy_slash: slash,
    frequency_arcs: arcs,
    impact_burst: burst,
  };
  for (const tex of Object.values(sheets)) {
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
  }
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  const plane: T.BufferGeometry = new T.PlaneGeometry();
  plane.setAttribute(
    "color",
    new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3),
  );
  const meshes = { sprite: plane } as Record<Shape, T.BufferGeometry>;
  for (const name of names) {
    const mesh = kit.scene.getObjectByName("vfx_" + name) as T.Mesh;
    if (!mesh?.geometry.attributes.color || !mesh.geometry.attributes.uv)
      throw Error("Invalid VFX mesh " + name);
    meshes[name] = mesh.geometry;
    // Studio v2 A4: the Kỹ năng VFX workshop finds the shockwave shapes by name (apps/studio/vfx/layers.ts).
    mesh.geometry.name = "vfx_" + name;
  }
  const lut = gradient(),
    particles = curlField(scene);
  const pool = Array.from({ length: 38 }, () => {
    const dark = new T.Mesh(plane, new FlipbookVFXMaterial(lut, false));
    const light = new T.Mesh(plane, new FlipbookVFXMaterial(lut, true));
    const wave = new T.Mesh(plane, refraction(normal));
    dark.renderOrder = 2;
    light.renderOrder = 6;
    dark.name = light.name = "impact_pool";
    wave.layers.set(DISTORTION_LAYER);
    for (const m of [dark, light, wave]) {
      m.visible = false;
      m.frustumCulled = false;
    }
    scene.add(dark, light);
    distortion.add(wave);
    return {
      dark,
      light,
      wave,
      style: "ring" as Style,
      age: 0,
      life: 0,
      width: 0,
      height: 0,
      power: 0,
      frames: 0,
      delay: 0,
      base: new T.Quaternion(),
      origin: new V(),
      gain: 1,
    };
  });
  function spawn(
    shape: Shape,
    style: Style,
    at: T.Vector3,
    tex: Sheet,
    width: number,
    height: number,
    life: number,
    power = 0,
    gain = 1,
    delay = 0,
    color = theme.core,
  ) {
    const s =
      pool.find((x) => x.life <= 0) ??
      pool.reduce((a, b) => (a.life - a.age < b.life - b.age ? a : b));
    s.style = style;
    s.life = life;
    s.age = 0;
    s.delay = delay;
    s.width = width;
    s.height = height;
    s.power = power;
    s.gain = gain;
    s.frames = 0;
    s.origin.copy(at);
    s.base.identity();
    for (const m of [s.light, s.dark, s.wave]) {
      m.visible = false;
      m.geometry = meshes[shape];
    }
    for (const m of [s.dark, s.light]) {
      const u = m.material.uniforms;
      u.sheet.value = sheets[tex];
      u.tint.value.set(color);
      u.mode.value =
        style === "smoke"
          ? 1
          : style === "pressure"
            ? 2
            : style === "shards" || style === "tear"
              ? 3
              : style === "floor"
                ? 4
                : style === "bolt"
                  ? 5
                  : style === "vortex"
                    ? 6
                    : 0;
      u.flow.value.set(
        shape === "shockwave_ring" ? 4 : 1,
        shape === "sprite" ? 0 : style === "vortex" ? -0.87 : 0.32,
      );
    }
    return s;
  }
  const axis = new V(),
    vertical = new V(0, 1, 0),
    side = new V(),
    normalDir = new V(),
    blade = new V(),
    prevBlade = new V(),
    hiltAt = new V(),
    smearRoll = new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), -2.86),
    tmpQ = new T.Quaternion(),
    matrix = new T.Matrix4();
  function orient(q: T.Quaternion, x: T.Vector3, z: T.Vector3) {
    side.crossVectors(z, x).normalize();
    q.setFromRotationMatrix(
      matrix.makeBasis(x, side, normalDir.crossVectors(x, side).normalize()),
    );
  }
  function sweep(
    at: T.Vector3,
    n: T.Vector3,
    first: T.Vector3,
    r: number,
    wide: boolean,
    seconds: number,
    sweepAngle: number,
  ) {
    const s = spawn(
      wide ? "slash_arc_wide" : "slash_arc_crescent",
      "slash",
      at,
      "energy_slash",
      r,
      r,
      seconds,
      0.0055,
      wide ? 0.94 : 0.78,
    );
    // Align the crest of the tapered mesh with the middle of the baked arc.
    orient(s.base, first, n);
    s.base.multiply(
      tmpQ.setFromAxisAngle(
        axis.set(0, 0, 1),
        0.5 * (sweepAngle - (wide ? 4.45 : 2.86)),
      ),
    );
  }
  function smear() {
    spawn(
      "slash_arc_crescent",
      "smear",
      hiltAt,
      "energy_slash",
      1.36,
      1.36,
      0.06,
      0.009,
      1.24,
    );
  }
  function shock(
    at: T.Vector3,
    r: number,
    seconds: number,
    color = theme.core,
    delay = 0,
  ) {
    spawn(
      "shockwave_ring",
      "ring",
      at,
      "energy_slash",
      r,
      r * 0.55,
      seconds,
      0.014,
      r > 8 ? 0.48 : 0.68,
      delay,
      color,
    );
  }
  function dome(at: T.Vector3, r: number, time: number, color = theme.core) {
    spawn(
      "shockwave_dome",
      "pressure",
      at,
      "havoc_ink",
      r,
      r,
      time,
      0.018,
      0.48,
      0,
      color,
    );
  }
  function vortex(
    at: T.Vector3,
    r: number,
    h: number,
    life: number,
    color = theme.core,
    gain = 0.9,
  ) {
    spawn(
      "vortex_cone",
      "vortex",
      at,
      "energy_slash",
      r,
      h,
      life,
      0.006,
      gain,
      0,
      color,
    );
  }
  // Dash wake: a low crescent thrown out behind the step for a few frames.
  function wake(at: T.Vector3, dir: T.Vector3, color = theme.core) {
    hiltAt.copy(at).setY(at.y + 0.85);
    const s = spawn(
      "slash_arc_crescent",
      "slash",
      hiltAt,
      "energy_slash",
      1.05,
      1.05,
      0.11,
      0.012,
      0.8,
      0,
      color,
    );
    orient(
      s.base,
      axis.copy(dir).negate().applyAxisAngle(vertical, -1.43),
      vertical,
    );
  }
  function star(at: T.Vector3, size: number, color = theme.core) {
    spawn(
      "sprite",
      "star",
      at,
      "impact_burst",
      size,
      size,
      0.235,
      0,
      1,
      0,
      color,
    );
  }
  function bolts(at: T.Vector3, n: number, r: number) {
    for (let i = 0; i < n; i++) {
      const s = spawn(
        "sprite",
        "bolt",
        at,
        "frequency_arcs",
        r,
        0.2 * r,
        0.34,
        0.0,
        0.8,
        (i % 3) * 0.012,
      );
      s.base.copy(camera.quaternion);
      if (n >= 6)
        s.base.multiply(
          tmpQ.setFromAxisAngle(
            vertical,
            0.68 * Math.sin(i * 2.4),
          ),
        );
      s.base.multiply(
        tmpQ.setFromAxisAngle(
          axis.set(0, 0, 1),
          (i * Math.PI) / n + 0.28,
        ),
      );
    }
  }
  function slam(at: T.Vector3, r: number, color = theme.core) {
    spawn(
      "ground_crater_decal",
      "floor",
      at,
      "energy_slash",
      r,
      1,
      1.84,
      0,
      0.86,
      0.018,
      color,
    );
    spawn(
      "rift_shard_cluster",
      "shards",
      at,
      "frequency_arcs",
      r * 0.67,
      r * 0.61,
      0.76,
      0.008,
      0.72,
      0.024,
      color,
    );
    shock(at, r * 1.25, 0.64, color);
    particles.emit(at, r * 1.13, 0.71, 620, false, vertical, color);
  }
  function smoke(at: T.Vector3, r: number) {
    for (let i = 0; i < 9; i++) {
      axis
        .set(Math.cos((i * 6.283) / 9) * r, 0.65, Math.sin((i * 6.283) / 9) * r)
        .add(at);
      spawn(
        "sprite",
        "smoke",
        axis,
        "havoc_ink",
        r * 1.52,
        r * 0.86,
        1.04,
        0,
        0.77,
        0.04 * (i % 3),
        "#72208a",
      );
    }
  }
  function tear(at: T.Vector3) {
    const s = spawn(
      "rift_shard_cluster",
      "tear",
      at,
      "frequency_arcs",
      6.6,
      5,
      1.58,
      0.027,
      0.92,
    );
    s.base
      .copy(camera.quaternion)
      .multiply(tmpQ.setFromAxisAngle(axis.set(0, 0, 1), 0.34));
    shock(at, 11, 1.18);
    shock(at, 15, 1.54, theme.edge, 0.12);
    particles.emit(at, 11, 1.24, 3072);
  }
  function wavePulse(at: T.Vector3, r: number, seconds = 0.42, power = 0.022) {
    spawn("shockwave_dome", "pressure", at, "havoc_ink", r, r, seconds, power, 0.0);
  }
  function update(dt: number, hilt: T.Object3D, tip: T.Vector3) {
    hilt.getWorldPosition(hiltAt);
    blade.subVectors(tip, hiltAt).normalize();
    for (const s of pool) {
      const { dark, light, wave, style } = s;
      if (!s.life) continue;
      if (s.delay > 0) {
        s.delay -= dt;
        continue;
      }
      if (s.age >= s.life || (style === "smear" && s.frames === 2)) {
        dark.visible = light.visible = wave.visible = false;
        s.life = 0;
        continue;
      }
      const t = s.age / s.life,
        out = 1 - (1 - t) ** 3;
      const m = dark;
      dark.visible = light.visible = true;
      wave.visible = s.power > 0;
      m.position.copy(s.origin);
      m.quaternion.copy(s.base);
      let x = s.width,
        y = s.height,
        z = x;
      switch (style) {
        case "ring":
        case "pressure":
          x *= 0.11 + 0.89 * out;
          z = x;
          y *= 0.15 + 0.85 * out;
          break;
        case "smear":
          normalDir.crossVectors(prevBlade, blade);
          if (normalDir.lengthSq() > 0.0001 || !s.frames) {
            if (normalDir.lengthSq() <= 0.0001)
              normalDir.copy(
                Math.abs(blade.y) > 0.94 ? axis.set(0, 0, 1) : vertical,
              );
            orient(s.base, blade, normalDir.normalize());
            s.base.multiply(smearRoll);
          }
          m.position.copy(hiltAt);
          m.quaternion.copy(s.base);
          break;
        case "slash":
          x *= 0.8 + 0.32 * out;
          y = x;
          z = x;
          break;
        case "vortex":
          m.rotateY(t * 7);
          y *= 0.18 + 0.82 * out;
          break;
        case "shards":
        case "tear":
          x *= 0.58 + 0.52 * out;
          z = style === "tear" ? x * 0.13 : x;
          y *= 0.06 + 0.94 * Math.sin(Math.PI * Math.sqrt(t));
          m.position.y += t * 0.65;
          if (style === "tear") m.position.y -= y * 0.44;
          break;
        case "smoke":
        case "star":
          m.quaternion.copy(camera.quaternion);
          if (style === "smoke") {
            m.position.y += t * 0.96;
            x *= 0.6 + out * 0.65;
            y *= 0.63 + out * 0.54;
          }
          break;
        case "floor":
          x *= 0.51 + 0.49 * out;
          z = x;
          break;
        case "bolt":
          break;
      }
      m.scale.set(x, y, z);
      for (const node of [light, wave]) {
        node.position.copy(m.position);
        node.quaternion.copy(m.quaternion);
        node.scale.copy(m.scale);
      }
      for (const node of [light, dark]) {
        const u = node.material.uniforms;
        u.phase.value = t;
        u.gain.value =
          s.gain * (node === light && style === "smoke" ? 0.12 : 1);
      }
      wave.material.uniforms.phase.value = t;
      wave.material.uniforms.power.value = s.power * (1 - t) ** 2;
      s.frames++;
      s.age += dt;
    }
    prevBlade.copy(blade);
    particles.update(dt, tip);
  }
  function clear() {
    for (const s of pool) {
      s.dark.visible = s.light.visible = s.wave.visible = false;
      s.life = 0;
    }
    particles.clear();
  }
  function warm(on: boolean, hilt: T.Object3D, tip: T.Vector3) {
    if (!on) {
      clear();
      return;
    }
    for (const [i, name] of [...names, "sprite" as const].entries())
      spawn(
        name,
        "ring",
        tip,
        (Object.keys(sheets) as Sheet[])[i % 4],
        0.12,
        0.12,
        0.5,
        0.001,
      );
    particles.emit(tip, 1, 1, 3072);
    update(0, hilt, tip);
  }
  return {
    particles,
    sweep,
    smear,
    shock,
    dome,
    vortex,
    wake,
    star,
    bolts,
    slam,
    smoke,
    tear,
    wavePulse,
    update,
    clear,
    warm,
  };
}
