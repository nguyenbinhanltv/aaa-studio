import * as T from "three";
import { createEffects } from "./effects.js";
import { cues } from "./cues.js";

// Each key describes one analytic primitive in 640 x 360 coordinates.
// No texture inputs. The same geometry and shaders can take authored keys.
const colors = [
  [0.69, 0.55, 1],
  [1, 0.23, 0.39],
  [1, 0.76, 0.35],
  [0.21, 0.47, 1],
];
const vs = `
attribute vec4 bounds;
attribute vec4 brush;
attribute vec4 pigment;
varying vec2 v;
varying vec4 tint;
varying vec3 params;
varying vec2 at;
void main(){
 vec2 p=position.xy;
 v=p;
 vec2 offset=p*bounds.zw;
 float c=cos(brush.x),s=sin(brush.x);
 at=bounds.xy+mat2(c,s,-s,c)*offset;
 tint=pigment;
 params=brush.yzw;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(at*2.5,0.,1.);
}`;
const fs = `
varying vec2 v,at;
varying vec4 tint;
varying vec3 params;
uniform float clock;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 float kind=params.x;
 float x=v.x,y=v.y;
 float taper=max(0.,1.-x*x);
 vec3 col=tint.rgb;
 float energy=tint.w;
 float r=dot(v,v);
 vec3 result;
 if(kind<.5){
  // Turbulent veil with a torn outer edge.
  vec2 q=at*.049+vec2(-clock*1.2,clock*.59);
  float f=.6*noise(q)+.27*noise(2.8*q)+.13*noise(7.9*q);
  float plume=exp(-r*4.6)*(.63+.78*f)*(1.-smoothstep(.41,.93,r+.25*f));
  result=col*plume;
 }else if(kind<1.5){
  // Chisel tip, transparent tail and striations.
  float d=abs(y+.11*sin(x*3.)*taper);
  float edge=exp(-5.5*d/max(.21,taper));
  float ink=pow(.5+.5*cos(49.*y+5.*x+clock*5.),8.);
  float core=1.-smoothstep(0.,.043+fwidth(y)*.67,d);
  result=(col*(edge+.23*exp(-d*d*5.)+.14*ink*edge)+vec3(.71,.65,.58)*core)*taper;
 }else if(kind<2.5){
  float d=abs(y);
  result=(.6*col+.4)*taper*taper*(.15*exp(-d*d*5.)+exp(-d*10.));
 }else if(kind<3.5){
  vec2 d=abs(v);
  float rays=exp(-43.*min(d.x,d.y))*pow(max(0.,1.-max(d.x,d.y)),2.);
  result=(col+.38)*(rays+exp(-r*21.)*.86);
 }else if(kind<4.5){
  // A quadratic stroke in a local frame. params.yz hold bend and slope.
  float fade=smoothstep(0.,.33,taper);
  float d=abs(y-params.y*taper-params.z*x);
  float width=max(.001,1.-abs(params.y)-abs(params.z));
  float k=d/width;
  float threads=pow(.5+.5*sin(k*40.+9.*x+3.*sin(4.*x+clock*3.)),10.);
  float edge=1.-smoothstep(.0,.029+fwidth(k)*.45,abs(k-.21));
  result=fade*(col*(.52*exp(-k*k*4.)+.19*threads*exp(-k*3.))+
    vec3(.98,.92,.94)*(.58*exp(-k*9.)+.37*edge));
 }else if(kind<5.5){
  float w=.05+.84*(1.-abs(x));
  float d=abs(y)/w;
  float bevel=exp(-abs(d-.83)*21.);
  float fill=1.-smoothstep(.84,.94,d);
  result=col*(bevel+.09*fill+.21*step(.0,y)*fill)*taper;
 }else{
  // Folded edges on tall shafts, broken into moving longitudinal filaments.
  float border=exp(-abs(abs(y)-.48)*48.);
  float f=noise(vec2(y*32.,x*2.-clock*5.));
  float shaft=.38*exp(-abs(y)*3.)+.18*f*f*(1.-smoothstep(.32,.55,abs(y)));
  result=(col*shaft+vec3(.52,.47,.36)*border)*smoothstep(0.,.5,taper);
 }
 vec3 rgb=max(result*energy,vec3(0.))*(1.-smoothstep(.88,1.,abs(y)));
 gl_FragColor=vec4(rgb,clamp(max(rgb.r,max(rgb.g,rgb.b)),0.,1.));
}`;
export function createStudy(frames) {
  const root = new T.Group(),
    legacy = createEffects();
  root.add(legacy.mesh);
  const geo = new T.InstancedBufferGeometry();
  const plane = new T.PlaneGeometry(2, 2);
  geo.setIndex(plane.index);
  geo.setAttribute("position", plane.attributes.position);
  function buffer(name) {
    const attr = new T.InstancedBufferAttribute(
      new Float32Array(512 * 4),
      4,
    ).setUsage(T.DynamicDrawUsage);
    geo.setAttribute(name, attr);
    return attr;
  }
  const bounds = buffer("bounds"),
    brush = buffer("brush"),
    pigment = buffer("pigment");
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: vs,
    fragmentShader: fs,
    transparent: true,
    premultipliedAlpha: true,
    blending: T.CustomBlending,
    blendSrc: T.OneMinusDstColorFactor,
    blendDst: T.OneFactor,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo, mat);
  const strip = legacy.mesh.material;
  strip.blending = T.CustomBlending;
  strip.blendSrc = T.OneMinusDstColorFactor;
  strip.blendDst = T.OneFactor;
  mesh.frustumCulled = false;
  root.add(mesh);
  let n = 0;
  function stamp(type, x, y, w, h, a, c, p, b = 0, s = 0) {
    if (p <= 0.001) return;
    const t = mat.uniforms.clock.value;
    if (c === 3 && t > 64.6 && t < 79.3 && y < 132 && x > 340) return;
    if (n >= 512) throw Error("brush capacity");
    bounds.setXYZW(n, x, y, w, h);
    brush.setXYZW(n, (a * Math.PI) / 180, type, b, s);
    pigment.setXYZW(n, ...colors[c], p);
    n++;
  }
  function layer(key, weight) {
    if (!key?.length) return;
    const [clouds, lines, edges, stars, arcs] = key;
    for (const [x, y, w, h, a, c, d, hot] of clouds) {
      if (w * h < 95 && !hot) continue;
      stamp(
        0,
        x,
        y,
        w * 1.78,
        h * 2.1,
        a,
        c,
        weight * d * (hot ? 0.0073 : 0.0037),
      );
      if (hot && w * h > 800)
        stamp(3, x, y, w * 0.95, h * 0.89, a, c, weight * 0.36);
    }
    for (const [x, y, l, h, a, c, p] of lines) {
      if (l < 17 && p < 85) continue;
      stamp(
        1,
        x,
        y,
        l * 0.79,
        Math.min(115, 3.4 * h + 2),
        a,
        c,
        p * 0.0065 * weight,
      );
      if (l > 60 && h > 4)
        stamp(0, x, y, l * 0.87, h * 4.6, a, c, weight * 0.23);
    }
    for (const [x, y, l, a, c, p] of edges) {
      stamp(2, x, y, l * 0.75, 3.8, a, c, p * 0.0049 * weight);
      if (l > 56 && (c === 1 || c === 3))
        stamp(5, x, y, l * 0.6, l * 0.042, a, c, 0.62 * weight);
    }
    for (const [x, y, r, c] of stars)
      stamp(3, x, y, 7 + r * 1.3, 6 + r, 14, c, 0.83 * weight);
    for (const [flip, x0, x1, y0, y1, y2, w, c] of arcs) {
      const mid = (x0 + x1) * 0.5,
        base = (y0 + y2) * 0.5,
        dy = (y2 - y0) * 0.5,
        bend = (y1 - base) * 0.5;
      const span = 4 + w * 1.26 + Math.abs(dy) + Math.abs(bend);
      const sign = flip ? -1 : 1;
      stamp(
        4,
        flip ? base : mid,
        flip ? mid : base,
        (x1 - x0) * 0.53,
        span,
        flip ? 90 : 0,
        c,
        weight * 0.9,
        (sign * bend) / span,
        (sign * dy) / span,
      );
    }
  }
  function accents(t) {
    const pulse = (center, width) => Math.exp(-(((t - center) / width) ** 2));
    const tip = pulse(19.49, 0.107);
    stamp(
      3,
      554 + 440 * (t - 19.49),
      206 - 135 * (t - 19.49),
      84,
      54,
      -21,
      0,
      tip * 1.8,
    );
    stamp(0, 534, 220, 125, 72, -26, 0, tip * 0.62);
    const split = pulse(32.46, 0.2) + pulse(51.88, 0.19);
    if (split > 0.01) {
      for (const side of [-1, 1]) {
        const x = 328 + side * 171;
        stamp(0, x, 170, 122, 112, 26 * side, 0, split * 0.97);
        stamp(3, x, 170, 112, 73, 41 * side, 0, split * 1.2);
        for (let j = 0; j < 4; j++)
          stamp(
            5,
            x + 18 * j * side,
            148 - j * 14,
            83,
            9,
            -51 * side,
            1,
            0.81 * split,
          );
      }
    }
    const blast =
      pulse(23.62, 0.14) +
      pulse(29.94, 0.12) +
      0.28 * pulse(32.46, 0.13) +
      pulse(51.59, 0.14);
    if (blast > 0.01) {
      const x = t > 31 && t < 34 ? 405 : 332;
      for (let j = -2; j <= 2; j++) {
        stamp(1, x, 211 + j * 5, 364, 49, j * 9, 0, 0.46 * blast);
        stamp(
          0,
          x + j * 107,
          217 - 10 * j * j,
          153,
          91,
          12 * j,
          0,
          blast * 0.75,
        );
      }
    }
    const lance = pulse(37.52, 0.13) + pulse(57.5, 0.13);
    if (lance > 0.01) {
      for (let j = -3; j <= 3; j++)
        stamp(1, 265, 142 + j * 4, 400, 100, -21 + j * 0.65, 0, 0.62 * lance);
      stamp(0, 223, 144, 254, 136, -19, 0, lance * 0.78);
    }
    const rise = pulse(63.66, 0.32) + pulse(64.21, 0.17);
    if (rise > 0.01) {
      for (let i = 0; i < 24; i++) {
        const a = i * 2.39996;
        stamp(
          1,
          320 + Math.cos(a) * 163,
          180 + Math.sin(a) * 138,
          188,
          42,
          (a * 180) / Math.PI,
          2,
          0.44 * rise,
        );
      }
      stamp(0, 349, 177, 390, 310, 0, 2, 0.79 * rise);
    }
    if (t > 88.7 && t < 92.33) {
      const k = Math.min(1, (t - 88.7) * 3, (92.33 - t) * 5);
      const z = 1 + 0.24 * Math.sin((t - 89) * 3.25);
      for (let j = -3; j <= 3; j++) {
        const x = 320 + j * 93 * z;
        stamp(6, x, 146, 311, 35 + (j % 2) * 14, 90 + j * 5, 2, k * 1.65);
        stamp(0, x, 167, 280, 61, 90 + j * 5, 3, k * 0.44);
      }
      stamp(0, 320, 75, 472, 157, 0, 2, k * 0.94);
      for (let j = 0; j < 4; j++)
        stamp(1, 320, 100 + j * 13, 356, 61, 3.5 * j - 7, 2, k * 0.65);
    }
  }
  function update(time) {
    const i = Math.min(frames.length - 1, Math.max(0, Math.round(time * 60)));
    const key = frames[i];
    n = 0;
    mat.uniforms.clock.value = i / 60;
    if (key?.length) {
      layer(key, 0.66);
      layer(frames[i - 1], 0.15);
      layer(frames[i + 1], 0.11);
      accents(time);
    }
    geo.instanceCount = n;
    mesh.visible = n > 0;
    for (const attr of [bounds, brush, pigment]) attr.needsUpdate = true;
    const nearest = cues.reduce((a, b) =>
      Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a,
    );
    const gain = key?.length
      ? time > 88
        ? 0.18
        : time > 63 && time < 64.53
          ? 0.1
          : { arc: 0.4, beam: 0.52, thorn: 0.44, sun: 0.33, storm: 0.49 }[
              nearest.type
            ]
      : 0;
    legacy.update(time);
    legacy.mesh.visible = legacy.mesh.visible && gain > 0;
    legacy.mesh.material.uniforms.gain.value = gain;
    return n;
  }
  return {
    mesh: root,
    update,
    dispose() {
      legacy.dispose();
      geo.dispose();
      plane.dispose();
      mat.dispose();
    },
  };
}
