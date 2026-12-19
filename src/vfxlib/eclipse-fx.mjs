import * as T from "three";
import { shader, plane } from "./shaders.mjs";
import { random } from "./textures.mjs";

// Original hand-authored Bézier contours. RGB separates body, splinters and ink cuts.
export function ink() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.globalCompositeOperation = "lighter";
  for (const [color, paths] of [
    [
      "red",
      [
        "M0 158 Q376 96 524 73 L470 90 Q797 23 1018 50 C903 53 902 181 655 170 L730 151 Q492 183 233 166 L314 155 Z",
        "M205 178 Q518 205 778 169 Q604 224 205 178",
      ],
    ],
    [
      "lime",
      [
        "M5 130 Q450 5 806 29 Q541 26 5 130",
        "M415 51 Q726 -3 960 33 Q809 17 415 51",
        "M159 207 Q617 258 863 160 Q646 271 159 207",
        "M578 232 Q740 211 928 142 L867 174 Z",
        "M735 141 Q892 104 956 80 L904 108 Z",
      ],
    ],
    [
      "blue",
      [
        "M18 160 Q512 110 815 101 L649 113 L719 112 Z",
        "M335 173 Q604 140 831 134 L560 155 Z",
        "M1 129 Q458 73 567 81 L436 90 Z",
      ],
    ],
  ]) {
    ctx.fillStyle = color;
    for (const path of paths) ctx.fill(new Path2D(path));
  }
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  return tex;
}

export function crescent(map) {
  const geometry = new T.PlaneGeometry(1, 1, 144, 12);
  const material = shader(
    `
 varying vec2 v; uniform float head;
 void main(){
 v=uv;float a=head-(1.-uv.x)*3.65;
 float w=sin(uv.x*3.14159);
 float r=2.29+(.42-uv.y)*1.34*(.2+.8*w);
 vec3 p=vec3(r*cos(a),r*sin(a),.28*sin(2.*a)+.44*w*sin(uv.y*3.14159));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    `
 varying vec2 v; uniform sampler2D ink; uniform float gain;
 void main(){
 vec3 m=texture2D(ink,v).rgb;
 float d=abs(v.y-.36+.11*sin(3.14*v.x));
 float glow=exp(-d*8.);
 vec3 ember=vec3(1.,.083,.013),gold=vec3(1.,.63,.13);
 float f=smoothstep(.0,.32,v.x)*(1.-smoothstep(.92,1.,v.x));
 vec3 c=ember*.41*glow+gold*m.g+mix(ember,vec3(1.7,1.05,.48),glow)*m.r*(1.-m.b);
 gl_FragColor=vec4(c,gain*f);`,
    { ink: map, gain: 1, head: 0 },
  );
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

export function sigil(dye = new T.Color(1, 0.425, 0.084)) {
  return new T.Mesh(
    new T.PlaneGeometry(5.5, 5.5),
    shader(
      plane,
      `
 varying vec2 v;uniform float age,gain;
 uniform vec3 dye;
 float band(float d,float w){return 1.-smoothstep(w,w+max(.001,fwidth(d)),abs(d));}
 void main(){
 vec2 p=v*2.-1.;float r=length(p),a=atan(p.y,p.x)+age*.18;
 float mark=abs(fract(a*7.63944)-.5);
 float tick=band(mark,.026)*band(r-.87,.022);
 float rings=band(r-.92,.001)+band(r-.934,.002)+band(r-.813,.002)+tick;
 vec2 local=vec2((fract(a*3.81972)-.5)*.23,r-.871);
 float rune=band(abs(local.x)+abs(local.y)-.036,.002)+band(local.x,.001)*band(local.y,.043);
 float tri=band(r*cos(mod(a,1.047198)-.523599)-.69,.001);
 float star=band(r*cos(mod(a+.523599,1.047198)-.523599)-.69,.001);
 gl_FragColor=vec4(dye,gain*(.55*rings+.67*rune+.33*(tri+star)));
 `,
      { age: 0, gain: 1, dye },
    ),
  );
}

// Midpoint integration of an analytic curl field (three coupled stream terms).
export function curl(field, count = 960) {
  const geo = new T.BufferGeometry(),
    rng = random(81);
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 3 * count }, () => rng() * 2 - 1),
      3,
    ),
  );
  const mat = shader(
    `
 uniform float age;varying float light;uniform sampler2D field;
 vec3 velocity(vec3 p){
 vec2 st=p.xy*.16;vec2 h=vec2(.006,0.);
 float dx=textureLod(field,st+h,0.).r-textureLod(field,st-h,0.).r;
 float dy=textureLod(field,st+h.yx,0.).r-textureLod(field,st-h.yx,0.).r;
 return vec3(dy,-dx,0.)*1.6+vec3(sin(2.8*p.y)+cos(3.*p.z),sin(2.4*p.z)-cos(3.*p.x),sin(3.*p.x)+cos(2.2*p.y));}
 void main(){
 vec3 p=position*vec3(3.5,2.,1.7);
 float dt=age/10.;
 for(int i=0;i<10;i++)p+=dt*velocity(p+.5*dt*velocity(p));
 light=.2+.8*abs(position.x);
 gl_PointSize=1.+3.*pow(light,5.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    `
 varying float light;uniform float gain;
 void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.5,.15),light*gain*(1.-smoothstep(.12,.49,r)));
 `,
    { age: 0, gain: 1, field },
  );
  const obj = new T.Points(geo, mat);
  obj.frustumCulled = false;
  return obj;
}

export function eclipse(field) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(26, 17),
    shader(
      plane,
      `
 varying vec2 v;uniform float age,gain;uniform sampler2D field;
 void main(){
 vec2 p=(v-.5)*vec2(26.,17.);
 float r=length(p),a=atan(p.y,p.x);
 vec2 st=p*.13+vec2(.025,-.04)*age;
 float haze=texture2D(field,st).r;
 float rim=abs(r-1.48);
 float flame=texture2D(field,vec2(cos(a),sin(a))*.51+age*.042).r;
 vec3 sky=mix(vec3(.006,.003,.022),vec3(.11,.008,.032),haze*haze*2.);
 vec3 corona=vec3(1.,.18,.015)*exp(-rim*(8.-flame*6.))*(.24+flame)+vec3(1.,.79,.35)*exp(-rim*54.);
 float disk=smoothstep(1.45,1.49,r);
 vec3 c=mix(vec3(.012,.003,.017),sky,disk)+corona*(.38+.62*disk);
 gl_FragColor=vec4(mix(vec3(.004,.003,.014),c,gain),1.);
 `,
      { age: 0, gain: 1, field },
      false,
    ),
  );
  mesh.position.set(0, 0.56, -3);
  return mesh;
}

// Bounded volume behind actors, integrated in local slab space.
export function shafts(field) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(10, 7),
    shader(
      plane,
      `
 varying vec2 v;uniform float age,gain;uniform sampler2D field;
 void main(){
 vec2 xy=(v-.5)*vec2(10.,7.);float trans=1.;
 for(int i=0;i<14;i++){
 float z=(float(i)+.5)/14.-.5;
 vec3 q=vec3(xy,z);q.x-=q.y*.42+.25*sin(z*4.);
 float line=texture2D(field,vec2(q.x*.26-age*.08,q.z*.25+age*.06)).r;
 float density=pow(max(0.,line-.42),3.)*6.*smoothstep(-3.,1.8,q.y);
 trans*=exp(-density*.24);
 }
 gl_FragColor=vec4(vec3(1.,.37,.11),gain*(1.-trans)*smoothstep(.0,.19,min(min(v.x,1.-v.x),min(v.y,1.-v.y))));
 `,
      { age: 0, gain: 1, field },
    ),
  );
  mesh.position.z = -2.55;
  return mesh;
}

export function manga() {
  const mat = shader(
    plane,
    `
 varying vec2 v;uniform float gain;
 void main(){
 vec2 p=v-.5;float r=length(p),a=atan(p.y,p.x);
 float k=fract(sin(floor(a*39.))*423.17);
 float ray=.57*step(.68,k)*smoothstep(.0,.05,r-k*.11)*(1.-smoothstep(.1,.45,r));
 float diamond=abs(p.x*p.y)*300.;
 float spike=1.-smoothstep(.03,.34,diamond+r*.68);
 gl_FragColor=vec4(vec3(1.,.83,.53),gain*(ray+spike)*(1.-smoothstep(.31,.49,r)));
 `,
    { gain: 0 },
  );
  return new T.Mesh(new T.PlaneGeometry(4, 4), mat);
}
