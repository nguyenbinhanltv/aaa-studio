import * as T from "three";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
export const V = (...args) => new T.Vector3(...args),
  tau = Math.PI * 2;
export const S = T.MathUtils.smoothstep;
export function instances(g, n, color) {
  const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color }), n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}
const yAxis = V(0, 1, 0),
  dummy = new T.Object3D();
export function put(mesh, i, pos, direction, width, length, twist = 0) {
  dummy.position.copy(pos);
  dummy.quaternion.setFromUnitVectors(yAxis, direction.normalize());
  dummy.rotateY(twist);
  dummy.scale.set(width, length, width);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
  if (i === mesh.count - 1) mesh.instanceMatrix.needsUpdate = true;
}

// Tapered two-edge strip, UV length follows the normalized sampling parameter.
export function stroke(color, n = 72, ink = false) {
  const g = new T.PlaneGeometry(1, 1, n, 1),
    p = g.attributes.position;
  p.setUsage(T.DynamicDrawUsage);
  const m = shader(
    plane,
    `
 varying vec2 v; uniform vec3 tint; uniform float strength,brush;
 void main(){
 float d=abs(v.y-.5);
 float lines=pow(.5+.5*sin(v.y*69.+sin(v.x*15.)*1.7),5.);
 float core=exp(-d*22.)*2.5;
 float a=smoothstep(0.,.15,v.x)*(1.-smoothstep(.91,1.,v.x));
 vec3 c=tint*(.52+lines*brush+core*1.4)+vec3(core*.45);
 gl_FragColor=vec4(c,a*strength*(1.-smoothstep(.22,.5,d)));`,
    { tint: new T.Color(color), strength: 1, brush: +ink },
  );
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.trace = (fn, strength = 1) => {
    m.uniforms.strength.value = strength;
    for (let i = 0; i <= n; i++) fn(i / n, p, i, i + n + 1);
    p.needsUpdate = true;
  };
  return mesh;
}

export function swordFleet(n, color) {
  const group = new T.Group();
  const blade = instances(new T.OctahedronGeometry(1), n, color),
    spine = instances(new T.OctahedronGeometry(1), n, 0xffffff);
  const guard = instances(new T.OctahedronGeometry(1), n, 0xffbf52),
    grip = instances(new T.CylinderGeometry(0.036, 0.036, 1, 6), n, 0x63446e);
  group.add(blade, spine, guard, grip);
  const a = V(),
    right = V(),
    z = V(0, 0, 1);
  group.place = (i, tip, dir, scale) => {
    dir.normalize();
    right.crossVectors(dir, z);
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    put(
      blade,
      i,
      a.copy(tip).addScaledVector(dir, -0.67 * scale),
      dir,
      0.082 * scale,
      0.67 * scale,
    );
    put(
      spine,
      i,
      a.addScaledVector(z, 0.047 * scale),
      dir,
      0.043 * scale,
      0.62 * scale,
    );
    put(
      guard,
      i,
      a.copy(tip).addScaledVector(dir, -1.29 * scale),
      right,
      0.064 * scale,
      0.29 * scale,
    );
    put(
      grip,
      i,
      a.copy(tip).addScaledVector(dir, -1.48 * scale),
      dir,
      scale,
      0.42 * scale,
    );
  };
  return group;
}

export function disk(field, color, gravity = false) {
  const m = shader(
    plane,
    `
 varying vec2 v;uniform sampler2D field;uniform vec3 tint;uniform float t,gravity;
 void main(){
 vec2 p=(v-.5)*2.;
 float r=length(p);float a=atan(p.y,p.x);
 float rim=.39+.018*sin(t*6.);
 vec2 q=vec2(cos(a+t),sin(a+t));
 float n=texture2D(field,q*.45+r*.52).r;
 float edge=r-rim;
 float fil=pow(max(.0,n),3.);
 float hot=exp(-abs(edge)*86.);
 float haze=exp(-abs(edge)*9.);
 float corona=exp(-abs(edge)*(8.+n*15.))*(1.+fil*5.);
 vec3 c=tint*(hot*2.4+corona+haze*.34)+vec3(.92,.58,.26)*hot;
 c*=smoothstep(-.016,.0,edge);
 float u=length(vec2(p.x,p.y*5.));
 float disk=exp(-abs(p.y)*16.)*smoothstep(.25,.54,u);
 float band=.45+.55*sin(u*130.-t*11.+n*6.);
 float lens=abs(length(vec2(p.x,p.y*1.4))-.69);
 c+=gravity*tint*(disk*(.3+band)+exp(-lens*42.)*step(0.,p.y)*1.25)*smoothstep(.31,.42,r);
 float alpha=1.-smoothstep(.69,.99,r);
 gl_FragColor=vec4(c,alpha);`,
    { field, tint: new T.Color(color), t: 0, gravity: +gravity },
  );
  m.blending = T.NormalBlending;
  const mesh = new T.Mesh(new T.PlaneGeometry(6, 6), m);
  mesh.renderOrder = -3;
  return mesh;
}

export function motes(n, color) {
  const rng = random(29),
    g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(Array.from({ length: n * 3 }, rng), 3),
  );
  const m = shader(
    `
 uniform float t,signDir;varying float f;
 void main(){
 float u=fract(position.x+t*.68);
 float a=position.y*6.283185+t*2.+u*1.7;
 float r=.4+3.3*(signDir>0.?u:1.-u);
 vec3 p=vec3(cos(a)*r,(position.z-.5)*3.+sin(a)*r*.48,sin(a)*r);
 f=sin(u*3.14159);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(1.+position.y*3.)*f;
 }`,
    `varying float f;uniform vec3 tint; void main(){gl_FragColor=vec4(tint*2.,f*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));`,
    { t: 0, signDir: 1, tint: new T.Color(color) },
  );
  const points = new T.Points(g, m);
  points.frustumCulled = false;
  return points;
}
