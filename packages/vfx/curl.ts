import * as T from "three";
// Closed-form world-space trajectories with an analytic curl (the curl of
// sin(y+z), sin(z+x), sin(x+y)). No particle state is streamed per frame.
const vertex = `
attribute vec4 seed;
attribute vec2 shape;
uniform vec3 origin,attractor,direction;
uniform float phase,charge,spread,weight;
varying vec2 st;
varying float kind,fade,heat;
vec3 curl(vec3 p){
 vec3 a=cos(p.yzx+p.zxy);
 return a.zxy-a.yzx;
}
void main(){
  float a=seed.x*6.283185, h=2.*seed.y-1.;
  float t=clamp(phase*(.8+seed.z*.58),0.,1.);
  kind=shape.x;
  vec3 dir=normalize(vec3(cos(a),h*1.36,sin(a))+direction*.84);
  float rot=a+phase*(4.+seed.w*4.);
  vec3 planar=vec3(cos(rot),0.,sin(rot));
  vec3 pos;
  if(charge>.5){
    float u=clamp((phase-.28*seed.z)*1.36,0.,1.);
    float radius=(1.-u)*spread*(.27+seed.w*.73);
    pos=mix(origin,attractor,smoothstep(.05,.88,u))+planar*radius;
    pos.y+=((h*.38+.38)*spread+phase*2.)*(1.-u);
    dir=normalize(vec3(-planar.z,.38,planar.x)-planar*.62);
    fade=smoothstep(0.,.12,u)*(1.-smoothstep(.85,1.,u));
  }else{
    pos=origin+dir*(.08+spread*(.34+.66*seed.w)*(1.-pow(1.-t,3.)));
    pos.y+=spread*(.38*t-.63*t*t);
    fade=1.-smoothstep(.26,1.,t);
  }
  pos+=curl(pos*1.3+vec3(phase*3.,seed.x,seed.w))*min(1.,spread*.31)*.16*sin(3.14159*t);
  pos.y=max(.025,pos.y);
  vec4 mv=viewMatrix*vec4(pos,1.);
  vec2 tangent=normalize((mat3(viewMatrix)*dir).xy+vec2(.0001));
  if(kind>.65)tangent=vec2(cos(rot*2.),sin(rot*2.));
  vec2 side=vec2(-tangent.y,tangent.x);
  float s=weight*(.54+shape.y)*(.6+.4*fade);
  vec2 extent=kind<.52?vec2(.103,.008):kind<.72?vec2(.037,.024):vec2(.058,.049);
  if(charge>.5)extent.x*=.59;
  mv.xy+=(position.x*extent.x*tangent+position.y*extent.y*side)*s;
  gl_Position=projectionMatrix*mv;st=position.xy*2.;heat=seed.w;
}`;
const fragment = `
varying vec2 st;
varying float kind,fade,heat;
uniform vec3 tint;
void main(){
  float r=length(st);
  float m=1.-smoothstep(.65,1.,r);
  if(kind>.72){
   float a=atan(st.y,st.x);
   m=1.-smoothstep(.54,.7,r-.21*cos(5.*a)-.075*cos(10.*a));
  }
  if(m*fade<.01)discard;
  vec3 c=kind<.52?mix(tint*2.,vec3(4.,2.4,1.4),heat*heat):kind<.72?vec3(.019,.001,.014):tint*(.14+heat*.82);
  gl_FragColor=vec4(c,m*fade);
}`;
/** `tint`: the colour of an emission that names none (the project's accent). */
export function curlField(scene: T.Scene, tint: T.ColorRepresentation = "#ffffff") {
  const geo = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry();
  geo.setIndex(quad.index);
  geo.setAttribute("position", quad.attributes.position);
  const count = 3072;
  let rand = 19;
  const next = () =>
    (rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const [name, n] of [
    ["seed", 4],
    ["shape", 2],
  ] as const)
    geo.setAttribute(
      name,
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: count * n }, next),
        n,
      ),
    );
  const slots = Array.from({ length: 6 }, () => {
    const g = new T.InstancedBufferGeometry();
    g.setIndex(geo.index);
    for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, v);
    const u = {
      origin: { value: new T.Vector3() },
      attractor: { value: new T.Vector3() },
      direction: { value: new T.Vector3() },
      tint: { value: new T.Color() },
      phase: { value: 0 },
      charge: { value: 0 },
      spread: { value: 1 },
      weight: { value: 1 },
    };
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 7;
    scene.add(mesh);
    return { mesh, u, elapsed: 0, life: 0 };
  });
  function emit(
    at: T.Vector3,
    radius: number,
    life: number,
    n: number,
    charge = false,
    dir?: T.Vector3,
    color: T.ColorRepresentation = tint,
  ) {
    const s =
      slots.find((x) => !x.mesh.visible) ??
      slots.reduce((a, b) => (a.life - a.elapsed < b.life - b.elapsed ? a : b));
    s.elapsed = 0;
    s.life = life;
    s.mesh.visible = true;
    s.mesh.geometry.instanceCount = Math.min(n, count);
    const u = s.u;
    u.origin.value.copy(at);
    u.attractor.value.copy(at);
    u.tint.value.set(color);
    u.direction.value.set(0, 0, 0);
    if (dir) u.direction.value.copy(dir);
    u.charge.value = +charge;
    u.phase.value = 0;
    u.spread.value = radius;
    u.weight.value = radius > 5 ? 1.32 : 1;
  }
  function update(dt: number, tip: T.Vector3) {
    for (const s of slots)
      if (s.mesh.visible) {
        s.elapsed += dt;
        s.u.attractor.value.copy(tip);
        s.u.phase.value = Math.min(1, s.elapsed / s.life);
        if (s.elapsed >= s.life) s.mesh.visible = false;
      }
  }
  function clear(chargingOnly = false) {
    for (const s of slots)
      if (!chargingOnly || s.u.charge.value) s.mesh.visible = false;
  }
  return { emit, update, clear };
}
