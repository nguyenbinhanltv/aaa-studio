import * as T from "three";
import { GPUComputationRenderer } from "three/addons/misc/GPUComputationRenderer.js";
import { random } from "../../../../../src/vfxlib/textures.mjs";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
const S = T.MathUtils.smoothstep;
export function embers(renderer, side = 32) {
  const gpu = new GPUComputationRenderer(side, side, renderer),
    init = gpu.createTexture(),
    rng = random(804);
  const g = new T.BufferGeometry(),
    refs = [];
  for (let i = 0; i < side * side; i++) {
    let a = rng() * 6.283,
      r = 0.8 + rng() * 3.3;
    init.image.data.set(
      [Math.cos(a) * r, rng() * 4.4, Math.sin(a) * r - 0.6, rng()],
      4 * i,
    );
    refs.push(
      ((i % side) + 0.5) / side,
      (Math.floor(i / side) + 0.5) / side,
      0,
    );
  }
  const state = gpu.addVariable(
    "positions",
    `
uniform float pulse;
void main(){
vec4 s=texture2D(positions,gl_FragCoord.xy/resolution.xy);
vec2 p=s.xz+vec2(0.,.6);
vec2 dir=p/max(length(p),.01);
p+=.033333*(vec2(-p.y,p.x)*(.45+s.w*.57)+dir*(pulse*4.-.25));
s.xz=p-vec2(0.,.6);
s.y=mod(s.y+.033333*(.33+1.45*s.w+.22*sin(p.x*3.)),4.4);
gl_FragColor=s;
}`,
    init,
  );
  state.material.uniforms.pulse = { value: 0 };
  gpu.setVariableDependencies(state, [state]);
  const error = gpu.init();
  if (error) {
    gpu.dispose();
    throw Error(error);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(refs, 3));
  const o = new T.Points(
    g,
    shader(
      `
uniform sampler2D field;varying float b;
void main(){
vec4 p=texture2D(field,position.xy);b=p.w;
gl_Position=projectionMatrix*modelViewMatrix*vec4(p.xyz,1.);
gl_PointSize=(1.4+4.*b*b)*10./max(1.,gl_Position.w);
}`,
      `varying float b;uniform float opacity;
void main(){
vec2 d=abs(gl_PointCoord-.5);
gl_FragColor=vec4(mix(vec3(.07,.55,1.),vec3(2.,.85,.23),step(.7,b)),opacity*(1.-smoothstep(.15,.51,d.x+d.y)));
`,
      { field: null, opacity: 1 },
    ),
  );
  o.frustumCulled = false;
  let tick = 0,
    lastHit;
  o.seek = (t, hit = true) => {
    const target = Math.floor(Math.min(3.2, Math.max(0, t)) * 30);
    if (target < tick || lastHit !== hit) {
      gpu.renderTexture(init, gpu.getCurrentRenderTarget(state));
      tick = 0;
    }
    lastHit = hit;
    while (tick < target) {
      state.material.uniforms.pulse.value =
        hit && tick >= 45 && tick < 52 ? 1 : 0;
      gpu.compute();
      tick++;
    }
    o.material.uniforms.field.value = gpu.getCurrentRenderTarget(state).texture;
    o.material.uniforms.opacity.value = S(t, 0, 0.7) * (1 - S(t, 2.4, 3.2));
  };
  o.release = () => {
    state.material.dispose();
    gpu.dispose();
  };
  return o;
}
export function gateway(size = 512) {
  const target = new T.WebGLRenderTarget(size, size, { depthBuffer: false });
  const sky = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: plane,
      uniforms: { time: { value: 0 } },
      fragmentShader: `
varying vec2 v;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
void main(){
vec2 p=v-.5;
float d=length(p-vec2(0.,.172));
float moon=1.-smoothstep(.156,.158,d);
vec3 c=mix(vec3(.01,.59,.68),vec3(.009,.025,.16),smoothstep(.01,.43,p.y));
c+=vec3(.16,.66,.67)*exp(-7.*d)+moon*vec3(.86,.8,.61);
vec2 star=p*72.;
c+=step(.978,hash(floor(star)))*(1.-smoothstep(.03,.14,length(fract(star)-.5)));
float light=moon;
for(int i=0;i<4;i++){
float k=float(i),x=p.x+time*(.012+.008*k)+k*5.;
float ridge=.04-.091*k+.19*abs(p.x)+.041*sin(25.*x)+.014*sin(85.*x)+.007*sin(160.*x);
if(p.y<ridge){c=vec3(.016,.26,.35)*exp(-.75*k)+vec3(.001,.01,.026);light=0.;}}
gl_FragColor=vec4(c,light);
}`,
    }),
  );
  sky.add(backdrop);
  const o = new T.Mesh(
    new T.PlaneGeometry(5.16, 5.16),
    shader(
      plane,
      `
varying vec2 v;uniform sampler2D world;uniform float time,gain;
void main(){
vec2 p=v-.5;
float a=atan(p.y,p.x+.00001),r=length(p);
if(r>.495)discard;
vec2 st=v+.009*sin(28.*a+time*4.)*p*smoothstep(.35,.48,r);
vec3 c=texture2D(world,st).rgb;
float rays=0.;
if(gain>.0){
vec2 uv=st,delta=(vec2(.5,.672)-uv)*.036;
float w=.043;
for(int i=0;i<22;i++){
uv+=delta;rays+=w*texture2D(world,uv).a;w*=.958;}}
c*=.24;c+=gain*rays*vec3(.14,.42,.58);
c*=1.-smoothstep(.445,.452,r);
float edge=abs(r-.451+.004*sin(a*13.+time*2.));
c+=vec3(.17,1.4,1.7)*exp(-210.*edge);
c+=vec3(1.65,.76,.15)*(1.-smoothstep(.001,.0026,abs(r-.475)))*(.44+.56*step(.14,cos(32.*a+time)));
gl_FragColor=vec4(c,1.);
`,
      { world: target.texture, time: 0, gain: 1 },
      false,
    ),
  );
  o.position.set(-1.46, 2.4, -2.12);
  o.renderWorld = (renderer, t, open, rays) => {
    o.scale.setScalar(Math.max(0.001, open));
    o.visible = open > 0.01;
    if (!o.visible) return;
    o.material.uniforms.time.value = backdrop.material.uniforms.time.value = t;
    o.material.uniforms.gain.value = +rays;
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(sky, camera);
    } finally {
      renderer.setRenderTarget(prev);
    }
  };
  o.release = () => {
    target.dispose();
    backdrop.geometry.dispose();
    backdrop.material.dispose();
  };
  return o;
}
export function meadow(count = 2400) {
  const rng = random(41),
    coords = [],
    uv = [];
  for (let i = 0; i < count; i++) {
    let x = rng() * 14 - 7,
      z = rng() * 7 - 3.6,
      w = 0.02 + rng() * 0.034,
      h = 0.09 + 0.43 * rng();
    if (Math.abs(x) < 2.3 && Math.abs(z) < 2) h *= 0.28;
    coords.push(x - w, 0, z, x + w, 0, z, x + 0.055, h, z);
    uv.push(0, 0, 1, 0, 0.5, 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const o = new T.Mesh(
    g,
    shader(
      `
uniform float time,hit;varying float h,pulse;
void main(){
vec3 p=position;h=uv.y;vec2 d=p.xz-vec2(1.85,.5);float r=length(d);
pulse=hit*exp(-5.*pow(abs(r-max(0.,time-1.48)*6.),2.));
p.x+=h*.08*sin(2.*p.x+3.*time+p.z);
p.xz+=d/max(.01,r)*pulse*h*.46;
p.y*=1.-pulse*.72;
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
      `varying float h,pulse;
void main(){gl_FragColor=vec4(mix(vec3(.001,.006,.021),vec3(.024,.176,.194)+pulse*vec3(.88,.34,.07),h),1.);
`,
      { time: 0, hit: 0 },
      false,
    ),
  );
  o.material.side = T.DoubleSide;
  o.seek = (t, confirmed) => {
    o.material.uniforms.time.value = t;
    o.material.uniforms.hit.value = +confirmed;
  };
  return o;
}
export function smoke() {
  const n = 32,
    rng = random(377),
    o = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      shader(
        `
varying float tone;
void main(){tone=dot(mat3(instanceMatrix)*normal,vec3(-.45,.82,.32))/max(.001,length(instanceMatrix[0].xyz));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        `varying float tone;uniform float flash;
void main(){
vec3 c=mix(vec3(.057,.042,.116),vec3(.13,.12,.21),step(.14,tone));
c+=step(.69,tone)*vec3(.22,.16,.24);
gl_FragColor=vec4(mix(c,vec3(2.,.78,.12),flash),1.);
`,
        { flash: 0 },
        false,
      ),
      n,
    );
  o.frustumCulled = false;
  const data = Array.from({ length: n }, () => [rng() * 6.28, rng(), rng()]),
    tmp = new T.Object3D();
  o.seek = (age, hit) => {
    o.visible = hit && age >= 0 && age < 1.38;
    if (!o.visible) return;
    o.material.uniforms.flash.value = 1 - S(age, 0.035, 0.24);
    data.forEach(([a, r, b], i) => {
      const f = S(age, b * 0.14, 0.65 + b * 0.34),
        d = f * (0.36 + r * 1.18);
      tmp.position.set(
        1.85 + d * Math.cos(a),
        0.18 + f * (0.18 + 1.7 * b),
        0.5 + d * Math.sin(a),
      );
      tmp.scale.setScalar(
        (0.1 + 0.31 * r) *
          S(age, 0, 0.15) *
          (1 - S(age, 0.41 + b * 0.4, 1.12 + 0.26 * b)),
      );
      tmp.updateMatrix();
      o.setMatrixAt(i, tmp.matrix);
    });
    o.instanceMatrix.needsUpdate = true;
  };
  return o;
}
