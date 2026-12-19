import * as T from "three";
import { random } from "../../../../../src/vfxlib/textures.mjs";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
export const presets = [
  {
    style: "fire",
    title: "Hỏa Điệp",
    tint: "#ff5326",
    accent: "#ffcb60",
    strike: 1.32,
    spread: 1,
    seed: 37,
  },
  {
    style: "ice",
    title: "Băng Liên",
    tint: "#218dff",
    accent: "#6ffaff",
    strike: 1.62,
    spread: 0.96,
    seed: 17,
  },
  {
    style: "storm",
    title: "Lôi Vũ",
    tint: "#9653ff",
    accent: "#ffe59a",
    strike: 1.08,
    spread: 1.05,
    seed: 61,
  },
];
export function validate(data) {
  const base = presets.find((v) => v.style === data?.style);
  if (
    !base ||
    ![data.tint, data.accent].every(
      (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s),
    ) ||
    !Number.isFinite(data.strike) ||
    data.strike < 0.8 ||
    data.strike > 2 ||
    !Number.isFinite(data.spread) ||
    data.spread < 0.6 ||
    data.spread > 1.25 ||
    !Number.isInteger(data.seed) ||
    data.seed < 0 ||
    data.seed > 65535
  )
    throw Error("Preset");
  return {
    ...base,
    tint: data.tint,
    accent: data.accent,
    strike: data.strike,
    spread: data.spread,
    seed: data.seed,
  };
}
const S = T.MathUtils.smoothstep;
export function timeline(t, p, hit = false) {
  const age = t - p.strike,
    charge = S(t, 0, p.strike),
    fade = 1 - S(age, 0.66, 1.61);
  return {
    t,
    age,
    charge,
    fade,
    hit: hit && age >= 0,
    open: (0.58 * S(t, 0.08, p.strike) + 0.42 * S(age, -0.1, 0.15)) * fade,
    power: hit && age >= 0 ? 1 - S(age, 0.08, 0.83) : 0,
    view: charge * (1 - S(age, 0, 0.44)),
  };
}
const strokes = {
  wing: [
    [
      0.45,
      "M5 402 Q68 98 484 12 Q485 121 409 205 L442 180 Q390 315 246 309 L298 319 Q119 347 5 402Z",
    ],
    [
      0.86,
      "M25 373 Q109 126 461 32 Q336 175 25 373Z M51 364 L429 91 Q321 247 51 364Z M68 368 L391 161 Q310 286 68 368Z",
    ],
    [
      0.08,
      "M58 342 Q199 73 418 61 Q194 148 58 342Z M114 311 L441 56 L229 240Z",
    ],
    [
      1,
      "M7 403 Q117 80 483 12 Q157 105 7 403Z M54 372 Q274 214 350 229 Q304 294 54 372Z M202 126 Q281 54 459 28 Q309 68 202 126Z",
    ],
  ],
  tail: [
    [
      0.54,
      "M0 96 Q178 41 425 238 Q416 352 260 338 Q352 389 474 463 Q289 448 207 357 L241 397 Q92 366 0 96Z",
    ],
    [
      0.92,
      "M18 99 Q220 110 392 242 Q283 249 18 99Z M26 117 Q315 238 335 307 Q227 323 26 117Z M73 194 Q219 333 428 446 Q198 371 73 194Z",
    ],
    [
      1,
      "M16 102 Q293 163 361 266 Q234 189 16 102Z M26 139 Q167 363 456 453 Q222 360 26 139Z",
    ],
  ],
  petal: [
    [0.61, "M250 506 Q-5 254 252 6 Q512 250 250 506Z"],
    [0.82, "M250 489 Q123 248 252 17 L277 252Z"],
    [0.24, "M255 487 L339 199 L263 61 Q463 238 255 487Z"],
    [
      1,
      "M250 505 Q-8 234 252 6 Q26 245 250 505Z M252 15 Q510 255 250 505 Q480 260 252 15Z M242 425 L252 39 L268 304Z",
    ],
  ],
  feather: [
    [
      0.62,
      "M16 470 L126 213 L128 270 L192 119 L186 195 L266 83 L495 15 L354 217 L307 222 L323 241 L158 318 L198 317Z",
    ],
    [
      1,
      "M18 471 L490 17 L209 321 L233 278Z M43 403 L116 249 L117 302Z M136 269 L260 121 L216 200Z M167 293 L361 175 L313 205Z",
    ],
  ],
  flame: [
    [
      0.62,
      "M230 503 Q32 395 123 210 Q127 340 179 271 Q149 142 300 4 Q248 96 344 233 Q406 305 370 369 Q424 352 451 277 Q435 497 230 503Z",
    ],
    [
      1,
      "M248 498 Q132 399 235 275 Q285 217 259 112 Q407 309 297 412 L363 374Z",
    ],
  ],
  spark: [
    [
      1,
      "M255 0 L274 228 L464 254 L275 271 L251 512 L232 274 L32 255 L234 229Z",
    ],
  ],
};
export function library() {
  const maps = {};
  for (const [name, layers] of Object.entries(strokes)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    for (const [v, path] of layers) {
      ctx.fillStyle =
        "rgb(" +
        Array(3)
          .fill(Math.round(v * 255))
          .join(",") +
        ")";
      ctx.fill(new Path2D(path));
    }
    maps[name] = new T.CanvasTexture(canvas);
  }
  return {
    maps,
    dispose: () => Object.values(maps).forEach((t) => t.dispose()),
  };
}
export function pigment(map, p) {
  return shader(
    `varying vec2 v;uniform float clock;void main(){v=uv;vec3 p=position;p.z+=.11*sin(uv.x*5.+clock*3.)*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    `
varying vec2 v;uniform float clock,alpha,flame;uniform sampler2D mask;uniform vec3 tint,accent;
void main(){
vec2 st=v;st.x+=flame*.093*sin(v.y*9.-clock*6.)*v.y;vec4 s=texture2D(mask,st);float glint=.5+.5*sin(10.*v.y+4.*v.x-clock*4.);
vec3 c=mix(.76*tint,accent,smoothstep(.48,1.,s.r));
gl_FragColor=vec4(c*(.52+.57*s.r+.28*glint),s.a*alpha);
`,
    {
      clock: 0,
      alpha: 1,
      flame: 0,
      mask: map,
      tint: new T.Color(p.tint),
      accent: new T.Color(p.accent),
    },
  );
}
export function ground(p) {
  const o = new T.Mesh(
    new T.PlaneGeometry(8.6, 8.6),
    shader(
      plane,
      `
varying vec2 v;uniform float age,ice,power;uniform vec3 tint;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55);}
void main(){
vec2 uv=(v-.5)*2.;float r=length(uv);
vec2 x=uv*5.8;
if(ice>.5)x+=.23*sin(uv.yx*10.+age*2.);
vec2 k=floor(x);float a=10.,b=10.;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
vec2 m=k+vec2(float(i),float(j));vec2 c=m+.14+.72*vec2(hash(m),hash(m+13.));
float d=length(x-c);
b=min(b,max(a,d));a=min(a,d);}
float line=1.-smoothstep(.005,ice>.5?.087:.033,b-a);
float front=smoothstep(r,r+.12,age*2.6);
float wave=1.-smoothstep(.003,.019,abs(r-age*1.56));
float f=(line*front+.65*wave)*(1.-smoothstep(.59,.98,r));
gl_FragColor=vec4(tint*1.75,f*power);
`,
      {
        age: 0,
        ice: +(p.style === "ice"),
        power: 0,
        tint: new T.Color(p.accent),
      },
    ),
  );
  o.position.y = 0.022;
  o.rotation.x = -Math.PI / 2;
  o.seek = (q) => {
    o.visible = q.hit && q.age < 1.48;
    o.material.uniforms.age.value = q.age;
    o.material.uniforms.power.value = 1 - S(q.age, 0.45, 1.48);
  };
  return o;
}
export function thunder(p) {
  const rng = random(p.seed),
    coords = [],
    uv = [],
    ix = [];
  function branch(a, b, w, n, delay) {
    let pts = [a, b];
    for (let l = 0; l < n; l++) {
      let next = [];
      for (let j = 0; j < pts.length - 1; j++) {
        let m = pts[j].clone().lerp(pts[j + 1], 0.5);
        m.x += (rng() - 0.5) * 1.31 * Math.pow(0.55, l);
        m.z += (rng() - 0.5) * 0.7 * Math.pow(0.58, l);
        next.push(pts[j], m);
      }
      pts = [...next, b];
    }
    pts.forEach((point, i) => {
      let k = coords.length / 3,
        u = i / (pts.length - 1);
      for (let sign of [-1, 1]) {
        coords.push(point.x + sign * w * (1 - 0.66 * u), point.y, point.z);
        uv.push(sign, delay + (1 - delay) * u);
      }
      if (i) ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    });
    return pts;
  }
  for (let side of [-1, 1]) {
    const pts = branch(
      new T.Vector3(3.8 * side, 5, -0.7),
      new T.Vector3(1.19 * side, 0.06, 0.1),
      0.11,
      6,
      0,
    );
    for (let i = 0; i < 7; i++) {
      let j = 10 + i * 7;
      branch(
        pts[j],
        pts[j].clone().add(new T.Vector3((rng() - 0.5) * 2.4, -0.83, 0.35)),
        0.042,
        4,
        j / 64,
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  const o = new T.Mesh(
    geo,
    shader(
      plane,
      `varying vec2 v;uniform vec3 tint;uniform float power,head;
void main(){float x=abs(v.x);vec3 c=tint*pow(max(0.,1.-x),2.)*2.+vec3(1.6)*(1.-smoothstep(.08,.24+min(.32,fwidth(v.x)),x));
gl_FragColor=vec4(c,power*(1.-smoothstep(head,head+.03,v.y)));
`,
      { tint: new T.Color(p.tint), power: 0, head: 0 },
    ),
  );
  o.seek = (q) => {
    o.visible = q.age < 0 ? q.age > -0.27 : q.hit && q.age < 0.83;
    o.material.uniforms.head.value = S(q.age, -0.27, 0);
    o.material.uniforms.power.value = q.age < 0 ? 0.29 : q.power;
  };
  return o;
}
