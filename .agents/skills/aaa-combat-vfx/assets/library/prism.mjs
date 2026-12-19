import * as T from "three";
import { champion } from "../../../../../src/vfxlib/trinity-stage.mjs";
import { presets } from "../../../../../src/vfxlib/trinity-art.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
const S = T.MathUtils.smoothstep;
export const recipes = [
  {
    name: "Thiên Hồ",
    shape: "silk",
    tone: "#22cfff",
    edge: "#ffac43",
    seed: 32,
    emission: 2.3,
    speed: 1,
  },
  {
    name: "Xích Diệm",
    shape: "flame",
    tone: "#ff4623",
    edge: "#ffdb7a",
    seed: 78,
    emission: 2.05,
    speed: 1.38,
  },
  {
    name: "Nguyệt Ảnh",
    shape: "shard",
    tone: "#a676ff",
    edge: "#63fff1",
    seed: 117,
    emission: 2.45,
    speed: 0.76,
  },
];
export function validate(p) {
  if (
    !p ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    p.name.length > 42 ||
    !["silk", "quill", "flame", "shard"].includes(p.shape) ||
    ![p.tone, p.edge].every(
      (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
    ) ||
    !Number.isInteger(p.seed) ||
    p.seed < 1 ||
    p.seed > 255 ||
    !Number.isFinite(p.emission) ||
    p.emission < 0.5 ||
    p.emission > 4 ||
    !Number.isFinite(p.speed) ||
    p.speed < 0.25 ||
    p.speed > 2
  )
    throw Error("Invalid preset");
  return Object.fromEntries(Object.keys(recipes[0]).map((k) => [k, p[k]]));
}
export function adaptPalette(doc) {
  let p;
  if (["jade", "tide", "lotus"].includes(doc?.id))
    p = {
      ...recipes[0],
      name: "Cẩm Lý · " + doc.id,
      tone: doc.tint,
      edge: doc.edge,
    };
  else if (["fire", "storm", "ice"].includes(doc?.style))
    p = {
      ...recipes[1],
      name: "Tam Ấn · " + doc.style,
      tone: doc.tint,
      edge: doc.accent,
    };
  else if (["veins", "rings", "storm"].includes(doc?.source))
    p = { ...recipes[2], name: "Long Ấn · " + doc.source, tone: doc.color };
  else throw Error("Unknown palette");
  return validate(p);
}
export function element(seed) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d"),
    image = ctx.createImageData(256, 256),
    rng = random(seed),
    grid = Float32Array.from({ length: 128 * 128 }, rng);
  function noise(x, y, n) {
    let i = Math.floor(x),
      j = Math.floor(y),
      u = S(x - i, 0, 1),
      v = S(y - j, 0, 1);
    function at(a, b) {
      return grid[((a + n) % n) + 128 * ((b + n) % n)];
    }
    return (
      (1 - v) * ((1 - u) * at(i, j) + u * at(i + 1, j)) +
      v * ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1))
    );
  }
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      let x = i / 256,
        y = j / 256,
        f = 0;
      const a = x + 0.19 * noise(x * 4, y * 4, 4),
        b = y + 0.17 * noise(y * 4, x * 4, 4);
      for (let k = 0; k < 5; k++) {
        let n = 4 << k;
        f += (noise(a * n, b * n, n) * 0.51) / (1 << k);
      }
      image.data.set(
        [255 * f, 255 * (1 - Math.abs(2 * f - 1)), 255 * S(f, 0.41, 0.69), 255],
        4 * (i + j * 256),
      );
    }
  ctx.putImageData(image, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}
export function budget(count, limit = 1400) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 7 ||
    !Number.isInteger(limit) ||
    limit < 0 ||
    limit > 1400
  )
    throw Error("budget");
  const main = count === 1 ? limit : Math.ceil(limit * 0.55),
    left = limit - main;
  return Array.from({ length: count }, (_, i) =>
    !i
      ? main
      : Math.floor(left / (count - 1)) + (i <= left % (count - 1) ? 1 : 0),
  );
}
const dissolve = `float gate(vec3 p){
return p.y*.31+.26*texture2D(field,p.xy*.48).r;
}`;
function particles(body, uniforms) {
  const source = body.geometry.attributes.position,
    base = new T.OctahedronGeometry(),
    g = new T.InstancedBufferGeometry();
  g.setAttribute("position", base.attributes.position);
  const rng = random(271),
    points = [],
    data = [];
  for (let i = 0; i < 1400; i++) {
    const k = 3 * Math.floor((rng() * source.count) / 3),
      u = Math.sqrt(rng()),
      v = rng();
    for (let axis = 0; axis < 3; axis++)
      points.push(
        (1 - u) * source.array[3 * k + axis] +
          u *
            ((1 - v) * source.array[3 * k + 3 + axis] +
              v * source.array[3 * k + 6 + axis]),
      );
    data.push(rng(), rng(), rng(), rng());
  }
  g.setAttribute(
    "anchor",
    new T.InstancedBufferAttribute(new Float32Array(points), 3),
  );
  g.setAttribute(
    "seed",
    new T.InstancedBufferAttribute(new Float32Array(data), 4),
  );
  const m = shader(
    `attribute vec3 anchor;attribute vec4 seed;uniform float cut,clock;uniform sampler2D field;varying float f;${dissolve}
void main(){
float life=cut-gate(anchor);
float a=seed.x*6.283+clock*1.65;
float age=clamp(life/.49,0.,1.);
vec3 p=anchor+vec3(cos(a),.4+seed.y,sin(a))*age*(1.+seed.z*2.5);
float s=sin(3.14159*age)*(.008+.032*seed.w);
f=seed.z;
gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position*vec3(s,s*2.5,s),1.);}`,
    `varying float f;uniform vec3 tint,edge;uniform float power;
void main(){gl_FragColor=vec4(mix(tint,edge,step(.6,f))*power,1.);`,
  );
  m.uniforms = uniforms;
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}
function aura(u) {
  const group = new T.Group();
  for (let s of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      [
        [0, 1.72, 0.42],
        [s * 0.36, 1.91, 0.21],
        [s * 0.58, 1.52, 0.18],
        [s * 1.14, 1.35, 0.14],
        [s * 1.61, 1.67, 0],
        [s * 1.2, 2.63, -0.3],
        [0, 3.07, -0.32],
      ].map((p) => new T.Vector3(...p)),
    );
    const mat = shader(
      `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `
varying vec2 v;uniform float clock,alpha,power;uniform vec3 tint,edge;
void main(){float f=fract(3.*v.x-clock*1.8);gl_FragColor=vec4(mix(tint,edge,f)*power,alpha*(.27+.73*pow(f,5.)));`,
    );
    mat.uniforms = u;
    group.add(new T.Mesh(new T.TubeGeometry(curve, 80, 0.014, 5, false), mat));
  }
  return group;
}
function arc(u, side) {
  const m = shader(
    `uniform float sweep;uniform float side;varying vec2 v;
void main(){v=uv;float f=uv.x*sweep;
float a=-2.92+2.7*f;float w=(uv.y-.5)*(.45+.78*sin(f*2.86));
vec3 p=vec3(side*(3.6+w)*cos(a),1.98+(1.66+w)*sin(a)+side*.44*(f-.48),.42+1.4*sin(f*3.14159));p.y+=side<0.?1.93:0.;
if(side<0.){p.y=4.87-p.y;p.z-=2.22;}
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    `varying vec2 v;uniform sampler2D mask,field;uniform float clock,power,alpha,side;uniform vec3 tint,edge;
void main(){
vec3 n=texture2D(field,v*vec2(2.,.45)-vec2(clock*.36,0.)).rgb;
vec2 st=vec2(v.x,1.-v.y+.085*(n.r-.5));float k=texture2D(mask,st).a;
vec3 c=mix(tint,edge,smoothstep(.45,.67,v.y));
if(side<0.)c=mix(edge,tint,n.b);
c+=vec3(.8)*smoothstep(.76,.96,n.g)*smoothstep(.44,.64,v.y);
gl_FragColor=vec4(c*power*(.2+.67*n.b),k*alpha*smoothstep(.0,.27,v.x));`,
  );
  m.uniforms = { ...u, side: { value: side } };
  const o = new T.Mesh(new T.PlaneGeometry(1, 1, 112, 9), m);
  o.frustumCulled = false;
  return o;
}
export function caster(mask, style = 0) {
  const group = new T.Group(),
    body = champion(presets[style % 3]);
  const u = {
    field: { value: null },
    mask: { value: mask },
    tint: { value: new T.Color() },
    edge: { value: new T.Color() },
    power: { value: 1 },
    cut: { value: 0 },
    clock: { value: 0 },
    alpha: { value: 1 },
    sweep: { value: 1 },
  };
  body.material.dispose();
  body.material = shader(
    `
attribute vec3 color;varying vec3 p,c;
void main(){p=position;c=color*(.54+.65*max(0.,dot(normalize(normalMatrix*normal),normalize(vec3(.5,1.,.6)))));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec3 p,c;uniform sampler2D field;uniform float cut,power;uniform vec3 tint;${dissolve}
void main(){float d=gate(p)-cut;if(d<0.)discard;gl_FragColor=vec4(c+tint*(1.-smoothstep(.0,.065,d))*power,1.);`,
    {},
    false,
  );
  body.material.uniforms = u;
  const bits = particles(body, u),
    net = aura(u),
    front = arc(u, 1),
    back = arc(u, -1);
  group.add(body, bits, net, front, back);
  function seek(t, p, field, quota, layers, main = true) {
    t = Math.max(0, t);
    let f = t * p.speed;
    u.field.value = field;
    u.tint.value.set(p.tone);
    u.edge.value.set(p.edge);
    u.power.value = p.emission * (main ? 1 : 0.47);
    u.clock.value = f;
    u.alpha.value =
      (main ? 1 : 0.65) * S(f, 0.23, 0.98) * (1 - S(f, 1.67, 2.68));
    u.sweep.value = S(f, 0.19, 1.07);
    u.cut.value = layers[2] ? -0.1 + 1.78 * S(f, 0.98, 2.59) : -0.1;
    bits.visible = layers[3] && layers[2] && quota > 0 && f > 1 && f < 2.61;
    bits.geometry.instanceCount = quota;
    net.visible = layers[4] && main && u.alpha.value > 0.001;
    front.visible = layers[0] && u.alpha.value > 0.001;
    back.visible = front.visible && main;
  }
  function dispose() {
    group.removeFromParent();
    group.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  return { group, seek, dispose };
}
export function horizon() {
  const o = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    shader(
      `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      `uniform float aspect,world,clock;uniform vec3 tint,edge;varying vec2 v;
void main(){
vec2 p=(v-.5)*vec2(aspect,1.);float d=length(p-vec2(.0,.139));
vec3 c=mix(vec3(.006,.013,.046),.13*tint+.042*edge,world)*(1.13-v.y);
float a=atan(p.y-.139,p.x+.0001);
float rays=pow(abs(cos(a*21.+clock*.5)),17.);
c+=edge*world*(.09+rays*.088)*exp(-6.*abs(d-.24));
c=mix(c,vec3(.004,.006,.021),world*(1.-smoothstep(.233,.24,d)));
c+=edge*world*(.88*exp(-290.*abs(d-.24))+.36*exp(-580.*abs(d-.278)));
for(int i=0;i<4;i++){
float k=float(i),x=p.x+k+clock*.005*(k+1.);
float h=-.12-.055*k+.21*abs(p.x)+.061*sin(x*15.)+.027*sin(x*37.)+.012*cos(x*91.);
if(p.y<h)c=(.08*tint*world+.022)*exp(-.82*k)+vec3(.003,.006,.016);}
gl_FragColor=vec4(min(c,vec3(.94)),1.);`,
      {
        aspect: 1,
        world: 0,
        clock: 0,
        tint: new T.Color(),
        edge: new T.Color(),
      },
      false,
    ),
  );
  o.material.depthWrite = false;
  o.renderOrder = -90;
  o.frustumCulled = false;
  o.seek = (t, p, aspect, on) => {
    const u = o.material.uniforms;
    u.aspect.value = aspect;
    u.world.value = on ? S(t, 0, 0.88) * (1 - S(t, 2, 2.88)) : 0;
    u.clock.value = on ? t : 0;
    u.tint.value.set(p.tone);
    u.edge.value.set(p.edge);
  };
  return o;
}
