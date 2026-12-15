// More shapes for the dual-form kit, built on the conventions of formvfx.ts:
// pooled, built once, a dark ink layer under an additive light layer where a
// shape has a body, one palette call for all of them.
//
// glassArc    a crescent of clear glass that bends what is behind it
// crossWaves  two blade waves thrown together, rolled apart into an X
// panels      crystal panes flanking a line, which then break into shards
// sigil       line figures of constant width on screen: squares, diamond, cage
// discs       plates hung round a target; discFire(i) sends a needle from one
// spikeCrown  a ring of ice spikes that rises, holds and breaks
// spiral      two ribbons of water winding up an axis, until stopped
// star        a four-point glint, two or three frames, drawn over everything
// ringChain   rings along a line that light in turn and burst into stars
//
// Anything that repeats is one instanced draw whose instances animate in the
// vertex shader from their birth time, so firing a shape writes a few numbers
// and nothing is updated per frame.
import * as T from "three";

const V = T.Vector3;
const TAU = Math.PI * 2;

const common = `uniform vec3 a,b,hot,dark;uniform float now,slow,ink;
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float back(float x){float c=1.70158;x-=1.;return 1.+(c+1.)*x*x*x+c*x*x;}
`;
// Ink is drawn with normal blending, light is added over it.
const paint = (alpha: string, light: string) =>
  `if(ink>.5)gl_FragColor=vec4(dark,clamp(${alpha},0.,1.));else gl_FragColor=vec4(${light},1.);`;

// --- Arc: a band swept round a centre, bulging toward +Z. The band closes to
// nothing at both ends, so it reads as a crescent. ---
const arcVertex = `uniform float sweep,inner,cup;varying vec2 vUv;varying vec3 vP;varying vec2 vDir;
void main(){vUv=uv;float an=(uv.x-.5)*sweep,r=mix(1.,mix(inner,1.,uv.y),sin(uv.x*3.14159));
 vec3 out3=vec3(sin(an),0.,cos(an)),p=out3*r+vec3(0.,cup*(1.-r),0.);
 vec4 mv=modelViewMatrix*vec4(p,1.);vP=mv.xyz;
 vec4 c0=projectionMatrix*mv,c1=projectionMatrix*modelViewMatrix*vec4(p+out3*.25,1.);
 vec2 d=c1.xy/c1.w-c0.xy/c0.w;vDir=d/max(length(d),1e-5);gl_Position=c0;}`,
  arcFragment =
    common +
    `uniform float fade,mode,seed;varying vec2 vUv;varying vec3 vP;
void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float f=1.-abs(dot(n,normalize(-vP)));
 float ends=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x),k=0.,body=0.;vec3 c=a;
 if(mode<.5){
  // Glass: nearly nothing in the middle, a thin bright leading rim, a tint
  // where it is seen edge-on, a few streaks of light along the sweep.
  // vfx-r1: glass. A wider leading edge with a white-hot core line, a faint tinted body that
  // fills the pane, and (ink layer) a dark band behind the edge so it reads on a pale floor.
  float rim=smoothstep(.8,1.,vUv.y),core=smoothstep(.955,.99,vUv.y),back2=smoothstep(.07,0.,vUv.y)*.3;
  float streak=pow(noise(vec2(vUv.y*26.+seed,vUv.x*2.2)),6.)*smoothstep(.15,.7,vUv.y);
  float fill=smoothstep(.1,.85,vUv.y)*(.75+.25*noise(vec2(vUv.x*9.+seed,vUv.y*3.)));
  k=(rim*rim*1.25+core*.8+back2+pow(f,2.2)*.4+streak*.6+fill*.13+.03)*ends;
  c=mix(mix(b,a,smoothstep(.3,.95,vUv.y))*vec3(.55,.9,1.1),hot,core*.7);
  body=smoothstep(.25,.9,vUv.y)*(1.-core*.7)*.75*ends;
 }else{
  // Blade wave: an indigo body behind a bright cutting edge.
  float edge=smoothstep(.78,1.,vUv.y),grain=.75+.25*noise(vec2(vUv.x*40.+seed,vUv.y*5.-now*9.));
  k=(pow(edge,2.5)*2.4+smoothstep(.35,1.,vUv.y)*.22*grain)*ends;
  c=mix(a,hot,pow(edge,4.));
  body=smoothstep(0.,.3,vUv.y)*ends*(1.-pow(edge,3.)*.7)*.92*grain;
 }
 ${paint("body*fade", "c*k*fade")}
 // vfx-r9: the Sovereign band's body deep blue at the back, azure toward its edge (ref-18).
 if(ink>.5&&mode>1.5)gl_FragColor.rgb=mix(vec3(.02,.1,.42),vec3(.08,.5,.95),smoothstep(.2,.95,vUv.y));
 // vfx-r13: mode 2's light only on the edge, tinted azure; its ink a little more opaque.
 if(ink<.5&&mode>1.5)gl_FragColor.rgb*=vec3(.35,.6,.9)*(.1+.9*pow(smoothstep(.78,1.,vUv.y),2.));
 if(ink>.5&&mode>1.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.25);
 // vfx-r19: the base-form glass reads cyan: deep teal ink behind it, red cut from its light but the core line.
 if(ink>.5&&mode<.5)gl_FragColor.rgb=mix(vec3(.02,.16,.3),vec3(.04,.42,.7),smoothstep(.2,.95,vUv.y));
 if(ink<.5&&mode<.5)gl_FragColor.rgb*=mix(vec3(.38,.86,1.),vec3(1.),smoothstep(.955,.99,vUv.y)*.6);
 // vfx-r23: a wider, more opaque cyan body for the base-form glass (video: a solid glass crescent).
 if(ink>.5&&mode<.5)gl_FragColor.a=min(1.,gl_FragColor.a*1.35);
 if(ink<.5&&mode<.5)gl_FragColor.rgb+=vec3(0.,.16,.24)*smoothstep(.2,.9,vUv.y)*ends*fade;}`,
  // The same band, written into the screen's bend field: a lens across its width.
  bendFragment = `uniform float fade;varying vec2 vUv;varying vec2 vDir;
void main(){float ends=smoothstep(0.,.2,vUv.x)*smoothstep(1.,.8,vUv.x);
 float lens=sin(vUv.y*3.14159)*(vUv.y*2.-1.2);
 gl_FragColor=vec4(vDir*lens*ends*fade*.03,0.,1.);}`;

// --- Lines of constant width on screen. Each instance is one segment, given in
// the frame of a slot (a centre, a size and a turn), spinning about the slot's
// own Y. Slot 4 is the world. ---
const lineVertex =
  common +
  `attribute vec3 sa,sb,sw;attribute vec4 si;uniform vec4 slotPos[5],slotRot[5];uniform vec2 res;
varying vec2 vUv;varying float vK,vStyle;
vec3 rotY(vec3 p,float t){float c=cos(t),s=sin(t);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
void main(){float age=now-si.x,life=si.y;int s=int(si.w+.5);vStyle=sw.z;
 float on=clamp(age/(.08*slow),0.,1.),off=clamp((life-age)/(.15*slow),0.,1.);
 if(sw.z>.5){on=1.;off=1.;}
 vec3 A=rotY(sa,si.z*age/slow),B=rotY(sb,si.z*age/slow);
 vec4 sp=slotPos[s];
 vec3 p0=qrot(slotRot[s],mix(A,B,1.-off)*sp.w)+sp.xyz,p1=qrot(slotRot[s],mix(A,B,on)*sp.w)+sp.xyz;
 vec4 c0=projectionMatrix*viewMatrix*vec4(p0,1.),c1=projectionMatrix*viewMatrix*vec4(p1,1.);
 vec2 d=(c1.xy/c1.w-c0.xy/c0.w)*res;d/=max(length(d),1e-4);
 float w=sw.x*(ink>.5?2.2:1.)+1.5;
 vec4 c=mix(c0,c1,position.x);c.xy+=vec2(-d.y,d.x)*position.y*w/res*c.w;
 vUv=vec2(position.x,position.y);vK=sw.y*min(1.,on*3.)*smoothstep(0.,.5,off);
 gl_Position=(age>=0.&&age<life&&c0.w>0.&&c1.w>0.)?c:vec4(2.,2.,2.,1.);}`,
  lineFragment =
    common +
    `varying vec2 vUv;varying float vK,vStyle;
void main(){float x=abs(vUv.y),line=smoothstep(1.,.5,x),core=smoothstep(.55,0.,x),k=line*(.55+core);
 if(vStyle>.5)k*=1.+(exp(-vUv.x*16.)+exp(-(1.-vUv.x)*16.))*3.;
 ${paint("line*.7*min(vK,1.)", "mix(a,hot,core)*k*vK")}}`;

// --- Crystal panes: a rhombus standing on its point. ---
const paneVertex =
  common +
  `attribute vec4 pa,pb;varying vec2 vP2;varying float vAge,vSeed;
void main(){float age=now-pb.y,life=pb.z;vAge=age/max(life,1e-4);vSeed=pb.w;vP2=position.xy;
 float s=pb.x*back(clamp(age/(.04*slow),0.,1.)),c=cos(pa.w),n=sin(pa.w);
 vec3 p=position*s;p=vec3(c*p.x+n*p.z,p.y,-n*p.x+c*p.z)+pa.xyz;
 gl_Position=(age>=0.&&age<life)?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
  paneFragment =
    common +
    `varying vec2 vP2;varying float vAge,vSeed;
void main(){float d=1.-(abs(vP2.x)/.45+abs(vP2.y));
 float bevel=smoothstep(.07,0.,d)*1.6+smoothstep(.03,0.,abs(d-.2))*.5;
 float sweep=smoothstep(.16,0.,abs(vP2.x*.8+vP2.y-1.6+vAge*3.4+vSeed))*.55;
 float grad=.05+.1*smoothstep(-1.,1.,vP2.y+vP2.x);
 float k=bevel+sweep+grad,flash=1.+smoothstep(.85,1.,vAge)*2.;
 ${paint(".3*smoothstep(0.,.1,d)", "mix(b,hot,clamp(bevel*.5+sweep,0.,1.))*k*flash")}}`;

// --- Shards: thin triangles thrown out, tumbling and falling. ---
const shardVertex =
  common +
  `attribute vec3 bary;attribute vec4 ha,hb,hc;varying vec3 vB;varying float vU;
void main(){float age=now-hc.x,life=hc.y,t=age/slow;vB=bary;vU=age/max(life,1e-4);
 vec3 ax=normalize(vec3(hash(vec2(hc.z,1.))-.5,hash(vec2(hc.z,2.))-.5,hash(vec2(hc.z,3.))-.5)+1e-3);
 float an=hb.w*t+hc.z*6.,c=cos(an),s=sin(an);vec3 p=position*ha.w;
 p=p*c+cross(ax,p)*s+ax*dot(ax,p)*(1.-c);
 p+=ha.xyz+hb.xyz*t-vec3(0.,.5*hc.w*t*t,0.);
 gl_Position=(age>=0.&&age<life)?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
  shardFragment =
    common +
    `varying vec3 vB;varying float vU;
void main(){float e=min(vB.x,min(vB.y,vB.z)),rim=smoothstep(.12,0.,e),k=(rim*1.5+.22)*pow(1.-vU,1.4);
 gl_FragColor=vec4(mix(b,hot,rim)*k,1.);}`;

// --- Discs: round plates facing what they aim at. ---
const discVertex =
  common +
  `attribute vec4 da,dq,db;varying vec2 vP2;varying float vFire,vSeed;
void main(){float age=now-db.x,life=db.y;vP2=position.xy;vSeed=db.z;vFire=exp(-max(0.,now-db.w)*26./slow);
 float s=da.w*back(clamp(age/(.12*slow),0.,1.))*smoothstep(0.,.12*slow,life-age);
 vec3 p=qrot(dq,position*s)+da.xyz;
 gl_Position=(age>=0.&&age<life)?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
  discFragment =
    common +
    `varying vec2 vP2;varying float vFire,vSeed;
void main(){float r=length(vP2),an=atan(vP2.y,vP2.x);
 float rim=smoothstep(.05,0.,abs(r-.93)),dash=step(.45,fract((an+now*2.4+vSeed)*1.2732));
 float ring=smoothstep(.035,0.,abs(r-.6))*dash,dot2=smoothstep(.16,0.,r);
 float k=rim*1.3+ring*1.1+dot2*(.5+vFire*3.)+vFire*smoothstep(1.,.2,r)*.8;
 ${paint("smoothstep(1.,.95,r)*.88", "mix(a,hot,clamp(dot2+vFire,0.,1.))*k")}}`;

// --- Ice spikes: five-sided cones leaning out of the floor. ---
const spikeVertex =
  common +
  `attribute vec4 ka,kq,kb;varying vec3 vP;varying float vY,vU;
void main(){float age=now-kb.x,life=kb.y;vY=position.y;vU=age/max(life,1e-4);
 float rise=back(clamp(age/(.08*slow),0.,1.))*smoothstep(0.,.05*slow,life-age);
 vec3 p=qrot(kq,position*vec3(kb.w,ka.w*rise,kb.w))+ka.xyz;vec4 mv=viewMatrix*vec4(p,1.);vP=mv.xyz;
 gl_Position=(age>=0.&&age<life)?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`,
  spikeFragment =
    common +
    `varying vec3 vP;varying float vY,vU;
void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float f=1.-abs(dot(n,normalize(-vP)));
 float k=pow(f,1.6)*1.5+pow(vY,3.)*.9+.1+smoothstep(.12,0.,vU)*.9;
 ${paint(".6-.3*vY", "mix(mix(b,a,vY),hot,pow(vY,5.))*k")}}`;

// --- Water spiral: two ribbons round an axis, flowing upward. ---
const spiralVertex =
  common +
  `attribute vec4 wa,wb;varying vec2 vUv;varying float vK,vSeed;
void main(){vUv=uv;vSeed=wb.w;float t=now*1.5+wb.w,c=cos(t),s=sin(t);
 vec3 p=position*vec3(wa.w,wb.x,wa.w);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+wa.xyz;
 vK=wb.y>0.?smoothstep(0.,.3,now-wb.y)*(wb.z>0.?1.-smoothstep(0.,.3,now-wb.z):1.):0.;
 gl_Position=vK>.001?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
  spiralFragment =
    common +
    `varying vec2 vUv;varying float vK,vSeed;
void main(){float across=sin(vUv.y*3.14159),flow=noise(vec2(vUv.x*14.-now*2.6+vSeed,vUv.y*2.));
 float k=across*(.25+.75*flow)*smoothstep(0.,.12,vUv.x)*smoothstep(1.,.6,vUv.x)*.42*vK;
 gl_FragColor=vec4(mix(b,a,flow)*k,1.);}`;

// --- Sprites: stars that face the camera and sit over everything, rings and
// mist that take their own turn. tb.z: 0 star, 1 ring, 2 mist. ---
const spriteVertex =
  common +
  `attribute vec4 ta,tq,tb;varying vec2 vP2;varying float vU,vMode,vSeed;
void main(){float age=now-tb.x,life=tb.y,u=age/max(life,1e-4);vU=u;vMode=tb.z;vSeed=tb.w;vP2=position.xy;
 vec3 p;
 if(tb.z<.5){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float c=cos(tb.w),s=sin(tb.w);vec2 q=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*ta.w*(.7+.3*min(1.,u*3.));
  p=ta.xyz+r*q.x+up*q.y;}
 else p=qrot(tq,position*ta.w*(tb.z<1.5?.35+.65*u:tb.z<2.5?.4+.6*sqrt(u):.92+.08*u))+ta.xyz;
 vec4 c4=projectionMatrix*viewMatrix*vec4(p,1.);
 if(tb.z<.5)c4.z=-c4.w*.998;
 gl_Position=(age>=0.&&age<life)?c4:vec4(2.,2.,2.,1.);}`,
  spriteFragment =
    common +
    `varying vec2 vP2;varying float vU,vMode,vSeed;
void main(){float r=length(vP2),k=0.;vec3 c=a;
 if(vMode<.5){vec2 q=abs(vP2);
  k=(.018/(q.x*q.y*36.+.018)+smoothstep(.3,0.,r)*1.4)*smoothstep(1.,.15,max(q.x,q.y))*(1.-smoothstep(.55,1.,vU))*1.15;
  c=mix(hot,a,smoothstep(0.,.7,r));}
 else if(vMode<1.5){float an=atan(vP2.y,vP2.x);
  // vfx-r21: a glass vortex: a wide band of spiral arms under a soft rim, the eye left empty (ref-21).
  float band=smoothstep(.3,.6,r)*smoothstep(1.,.88,r),rim=smoothstep(.06,0.,abs(r-.88));
  float sw=pow(sin(an*4.+log(max(r,.05))*7.-vU*16.+vSeed)*.5+.5,3.);
  k=(band*(.2+.6*sw)+rim*1.1)*(1.-vU*vU);c=mix(mix(b,a,sw)*vec3(.45,.88,1.1),hot,rim*.5);}
 else if(vMode>2.5){vec2 q=abs(vP2);float m=max(q.x,q.y),fade=smoothstep(0.,.06,vU)*pow(1.-vU,1.4);
  float frame=smoothstep(.88,.97,m)*smoothstep(1.,.97,m),inner=smoothstep(.035,0.,abs(m-.62))*.55;
  float sp=step(.9,noise(vP2*24.+vSeed*3.+vU*5.));
  k=(.24*(1.-.45*m)+frame*1.15+inner+sp*.9*(1.-m))*fade*smoothstep(1.,.985,m);
  c=mix(mix(b,a,m)*vec3(.5,.88,1.15),hot,sp*.7+frame*.12);}
 else{float n=noise(vP2*3.+vSeed)*.6+noise(vP2*7.-vSeed)*.4;
  k=smoothstep(1.,.6,r)*smoothstep(.2,.65,r)*n*.3*(1.-vU);c=mix(b,a,n);}
 gl_FragColor=vec4(c*k,1.);}`;

// vfx-r32: water: glass blobs of water, deep blue under a cold rim, wobbling as they swell.
const blobVertex =
  common +
  `attribute vec4 wa,wb,wc;varying vec3 vN,vV;varying float vU,vSeed;
void main(){float age=now-wc.x,life=wc.y,t=age/slow;vU=age/max(life,1e-4);vSeed=wb.w;
 float n=sin(position.x*3.1+wb.w+t*5.)*sin(position.y*2.7-wb.w*1.3+t*4.)*sin(position.z*3.4+t*3.);
 float grow=back(clamp(age/(.18*slow),0.,1.))*(1.+.35*vU);
 vec3 p=position*(1.+.22*n)*wa.w*grow+wa.xyz+wb.xyz*(1.-exp(-t*3.))/3.;
 vec4 mv=viewMatrix*vec4(p,1.);vV=-mv.xyz;vN=normalize(mat3(viewMatrix)*normal);
 gl_Position=(age>=0.&&age<life)?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`,
  blobFragment =
    common +
    `varying vec3 vN,vV;varying float vU,vSeed;
void main(){float f=1.-abs(dot(normalize(vN),normalize(vV))),fade=pow(1.-vU,1.8);
 float rim=pow(f,2.2),cau=noise(vN.xy*6.+vSeed+now*1.5);
 ${paint("(.5-.25*rim)*fade", "(mix(b*.55,a,rim*rim)*(.07+rim*1.15)+hot*pow(f,7.)*.4+b*cau*cau*.16)*fade")}}`;

export type SigilKind = "squares" | "diamond" | "cage";

export function formVfx2(
  scene: T.Scene,
  now: { value: number },
  /** The renderer's bend-field scene (src/render.ts). Without it glass does not refract. */
  distortion?: T.Scene,
  distortionLayer = 7,
) {
  const colors = {
    a: { value: new T.Color() },
    b: { value: new T.Color() },
    hot: { value: new T.Color() },
    dark: { value: new T.Color() },
  };
  const slow = { value: 1 },
    res = { value: new T.Vector2(1280, 720) };
  const all: T.Mesh[] = [];
  function material(
    vertexShader: string,
    fragmentShader: string,
    ink: boolean,
    extra: Record<string, T.IUniform> = {},
  ) {
    return new T.ShaderMaterial({
      uniforms: { ...colors, now, slow, ink: { value: +ink }, ...extra },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: ink ? T.NormalBlending : T.AdditiveBlending,
    });
  }
  function add(
    geometry: T.BufferGeometry,
    m: T.ShaderMaterial,
    ink: boolean,
    parent: T.Object3D = scene,
  ) {
    const mesh = new T.Mesh(geometry, m);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = ink ? 1 : 2;
    parent.add(mesh);
    all.push(mesh);
    return mesh;
  }
  const uniformOf = (m: T.Mesh, name: string) =>
    (m.material as T.ShaderMaterial).uniforms[name];

  /** One instanced draw (or an ink and a light draw of the same instances). */
  function instanced(
    base: T.BufferGeometry,
    capacity: number,
    sizes: Record<string, number>,
    vertexShader: string,
    fragmentShader: string,
    inked: boolean,
    extra: Record<string, T.IUniform> = {},
  ) {
    const geometry = new T.InstancedBufferGeometry();
    geometry.index = base.index;
    for (const name in base.attributes)
      geometry.setAttribute(name, base.attributes[name]);
    const data: Record<string, T.InstancedBufferAttribute> = {};
    for (const name in sizes) {
      const attribute = new T.InstancedBufferAttribute(
        new Float32Array(capacity * sizes[name]),
        sizes[name],
      );
      attribute.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      data[name] = attribute;
    }
    geometry.instanceCount = capacity;
    const meshes = (inked ? [true, false] : [false]).map((ink) =>
      add(geometry, material(vertexShader, fragmentShader, ink, extra), ink),
    );
    let cursor = 0;
    return {
      meshes,
      data,
      capacity,
      /** Draw until this time; after it nothing in the pool is alive. */
      until: 0,
      /** The next instance to write, oldest first. Keeps the pool drawn until `end`. */
      take(end: number) {
        const i = cursor;
        cursor = (cursor + 1) % capacity;
        this.until = Math.max(this.until, end);
        for (const name in data) data[name].needsUpdate = true;
        return i;
      },
    };
  }
  type Pool = ReturnType<typeof instanced>;
  const quad = new T.PlaneGeometry(2, 2);

  // --- 1. glassArc, 5. crossWaves ---
  const band = new T.PlaneGeometry(1, 1, 48, 2).translate(0.5, 0.5, 0);
  const arcUniforms = (mode: number) => ({
    sweep: { value: 2 },
    inner: { value: 0.6 },
    cup: { value: 0 },
    fade: { value: 0 },
    mode: { value: mode },
    seed: { value: Math.random() * 40 },
  });
  const arcState = () => ({
    on: false,
    birth: 0,
    life: 1,
    radius: 1,
    at: new V(),
    dir: new V(),
  });
  const glass = Array.from({ length: 9 }, () => { // vfx-r31: 9 (was 3), room for the ultimate's fan
    const shared = arcUniforms(0);
    // vfx-r1: ink under the glass (same band, same uniforms, normal blending, drawn first).
    const ink = add(band, material(arcVertex, arcFragment, true, shared), true);
    const light = add(band, material(arcVertex, arcFragment, false, shared), false);
    let bend: T.Mesh | null = null;
    if (distortion) {
      const m = new T.ShaderMaterial({
        uniforms: {
          sweep: uniformOf(light, "sweep"),
          inner: uniformOf(light, "inner"),
          cup: uniformOf(light, "cup"),
          fade: { value: 0 },
        },
        vertexShader: arcVertex,
        fragmentShader: bendFragment,
        transparent: true,
        side: T.DoubleSide,
        depthTest: false,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
      });
      bend = add(band, m, false, distortion);
      bend.layers.set(distortionLayer);
    }
    return { ...arcState(), light, ink, bend, gain: 1 };
  });
  const waves = [0, 1].map((i) => ({
    ...arcState(),
    ink: add(band, material(arcVertex, arcFragment, true, arcUniforms(1)), true),
    light: add(band, material(arcVertex, arcFragment, false, arcUniforms(1)), false),
    roll: i ? -0.8 : 0.8,
  }));
  const bx = new V(),
    by = new V(),
    bz = new V(),
    up = new V(0, 1, 0),
    basis = new T.Matrix4(),
    turn = new T.Quaternion(),
    zAxis = new V(0, 0, 1);
  /** Turn a mesh so its +Z looks along `dir`, then roll it about that line. */
  function aim(q: T.Quaternion, dir: T.Vector3, roll: number) {
    bz.copy(dir).normalize();
    bx.crossVectors(up, bz);
    if (bx.lengthSq() < 1e-6) bx.set(1, 0, 0);
    bx.normalize();
    by.crossVectors(bz, bx);
    q.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
    if (roll) q.multiply(turn.setFromAxisAngle(zAxis, roll));
  }
  /** vfx-r1: +Z along `dir`, +Y (the band's normal) as close to `normal` as it can be. */
  function facing(q: T.Quaternion, dir: T.Vector3, normal: T.Vector3) {
    bz.copy(dir).normalize();
    by.copy(normal).addScaledVector(bz, -normal.dot(bz));
    if (by.lengthSq() < 1e-6) by.set(0, 1, 0);
    by.normalize();
    bx.crossVectors(by, bz);
    q.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
  }
  /** A crescent of glass centred on `at`, bulging toward `dir`. `roll` turns its
   * plane about `dir`: 0 lies level, a quarter turn stands it upright. */
  function glassArc(
    at: T.Vector3,
    dir: T.Vector3,
    radius: number,
    sweep = 2.2,
    life = 0.26,
    roll = 0,
    gain = 1,
    normal?: T.Vector3, // vfx-r1: facing. The pane's normal (e.g. toward the camera); roll is then unused.
    wave = false, // vfx-r9: draw the pane as a blade wave (indigo body, bright edge)
  ) {
    const g =
      glass.find((x) => !x.on) ?? glass.reduce((p, c) => (p.birth < c.birth ? p : c));
    g.on = true;
    g.birth = now.value;
    g.life = life * slow.value;
    g.radius = radius;
    g.gain = gain;
    g.at.copy(at);
    g.dir.copy(dir).normalize();
    if (normal) facing(g.light.quaternion, g.dir, normal);
    else aim(g.light.quaternion, dir, roll);
    uniformOf(g.light, "sweep").value = sweep;
    uniformOf(g.light, "cup").value = 0.6;
    uniformOf(g.light, "mode").value = wave ? 2 : 0; // vfx-r9: 2 = blade wave with a deep-blue body
    uniformOf(g.light, "seed").value = Math.random() * 40;
    g.light.visible = true;
    g.ink.quaternion.copy(g.light.quaternion);
    g.ink.visible = true;
    if (g.bend) {
      g.bend.quaternion.copy(g.light.quaternion);
      g.bend.visible = true;
    }
  }
  /** Two blade waves from `at` along `dir`, rolled apart so they cross in an X,
   * flying `length` metres at about 40 m/s. */
  function crossWaves(at: T.Vector3, dir: T.Vector3, length = 15, radius = 3.2) {
    waves.forEach((w, i) => {
      w.on = true;
      w.birth = now.value + i * 0.05 * slow.value;
      w.life = (length / 40) * slow.value;
      w.radius = radius;
      w.at.copy(at);
      w.dir.copy(dir).normalize();
      for (const m of [w.ink, w.light]) {
        aim(m.quaternion, dir, w.roll);
        uniformOf(m, "sweep").value = 1.9;
        // Cupped, so the blade has a face when it is seen from behind.
        uniformOf(m, "cup").value = i ? -1.3 : 1.3;
        uniformOf(m, "seed").value = Math.random() * 40;
      }
    });
  }

  // --- 3. Lines: sigils, needle beams, the bar between panels ---
  const slotPos = Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, 1)),
    slotRot = Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, 1));
  const lineBase = new T.BufferGeometry();
  lineBase.setAttribute(
    "position",
    new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3),
  );
  lineBase.setIndex([0, 1, 2, 0, 2, 3]);
  const lines = instanced(
    lineBase,
    192,
    { sa: 3, sb: 3, sw: 3, si: 4 },
    lineVertex,
    lineFragment,
    true,
    { slotPos: { value: slotPos }, slotRot: { value: slotRot }, res },
  );
  function segment(
    ax: number,
    ay: number,
    az: number,
    bxx: number,
    byy: number,
    bzz: number,
    slot: number,
    spin: number,
    width: number,
    gain: number,
    needle: boolean,
    life: number,
    delay = 0,
  ) {
    const birth = now.value + delay,
      i = lines.take(birth + life);
    lines.data.sa.setXYZ(i, ax, ay, az);
    lines.data.sb.setXYZ(i, bxx, byy, bzz);
    lines.data.sw.setXYZ(i, width, gain, +needle);
    lines.data.si.setXYZW(i, birth, life, spin, slot);
  }
  let nextSlot = 0;
  function polygon(
    points: [number, number][],
    y: number,
    slot: number,
    spin: number,
    life: number,
    width: number,
    phase = 0,
  ) {
    const c = Math.cos(phase),
      s = Math.sin(phase),
      at = (p: [number, number]) => [c * p[0] + s * p[1], -s * p[0] + c * p[1]];
    points.forEach((p, i) => {
      const a = at(p),
        b = at(points[(i + 1) % points.length]);
      segment(a[0], y, a[1], b[0], y, b[1], slot, spin, width, 1, false, life);
    });
  }
  const square = (h: number): [number, number][] => [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const circle = (r: number, n: number): [number, number][] =>
    Array.from({ length: n }, (_, i) => [
      Math.cos((i / n) * TAU) * r,
      Math.sin((i / n) * TAU) * r,
    ]);
  /** A line figure at `at`, `size` metres from its centre to its edge. It lies
   * flat unless `facing` turns it. The lines draw on, hold and wipe off. */
  function sigil(
    kind: SigilKind,
    at: T.Vector3,
    size: number,
    life: number,
    facing?: T.Quaternion,
    width = 2,
  ) {
    const slot = nextSlot;
    nextSlot = (nextSlot + 1) % 4;
    slotPos[slot].set(at.x, at.y, at.z, size);
    if (facing) slotRot[slot].set(facing.x, facing.y, facing.z, facing.w);
    else slotRot[slot].set(0, 0, 0, 1);
    const t = life * slow.value;
    if (kind === "squares") {
      polygon(square(1), 0, slot, 0.9, t, width);
      polygon(square(0.71), 0, slot, -1.5, t, width, Math.PI / 4);
      polygon(square(0.44), 0, slot, 2.3, t, width);
    } else if (kind === "diamond") {
      polygon(
        [
          [0, 1],
          [0.6, 0],
          [0, -1],
          [-0.6, 0],
        ],
        0,
        slot,
        0.6,
        t,
        width,
      );
      segment(-0.6, 0, 0, 0.6, 0, 0, slot, 0.6, width, 1, false, t);
      segment(0, 0, -1, 0, 0, 1, slot, 0.6, width, 1, false, t);
    } else {
      const top: [number, number, number] = [0, 1, 0],
        bottom: [number, number, number] = [0, -1, 0],
        waist = square(1).map((p): [number, number, number] => [
          (p[0] + p[1]) / 2,
          0,
          (p[1] - p[0]) / 2,
        ]);
      waist.forEach((p, i) => {
        const q = waist[(i + 1) % 4];
        segment(p[0], p[1], p[2], q[0], q[1], q[2], slot, 1.2, width, 1, false, t);
        segment(p[0], p[1], p[2], top[0], top[1], top[2], slot, 1.2, width, 1, false, t);
        segment(p[0], p[1], p[2], bottom[0], bottom[1], bottom[2], slot, 1.2, width, 1, false, t);
      });
      polygon(circle(1.15, 24), -1, slot, -0.5, t, width * 0.75);
    }
  }

  // --- 2. Panels and the shards they break into ---
  const rhombus = new T.BufferGeometry();
  rhombus.setAttribute(
    "position",
    new T.Float32BufferAttribute([0, 1, 0, 0.45, 0, 0, 0, -1, 0, -0.45, 0, 0], 3),
  );
  rhombus.setIndex([0, 1, 2, 0, 2, 3]);
  const panes = instanced(rhombus, 12, { pa: 4, pb: 4 }, paneVertex, paneFragment, true);
  const sliver = new T.BufferGeometry();
  sliver.setAttribute(
    "position",
    new T.Float32BufferAttribute([0, 0.5, 0, 0.36, -0.3, 0, -0.3, -0.36, 0], 3),
  );
  sliver.setAttribute(
    "bary",
    new T.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3),
  );
  const bits = instanced(
    sliver,
    160,
    { ha: 4, hb: 4, hc: 4 },
    shardVertex,
    shardFragment,
    false,
  );
  function shard(
    at: T.Vector3,
    size: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    gravity: number,
    delay = 0,
  ) {
    const birth = now.value + delay,
      i = bits.take(birth + life);
    bits.data.ha.setXYZW(i, at.x, at.y, at.z, size);
    bits.data.hb.setXYZW(i, vx, vy, vz, 5 + Math.random() * 10);
    bits.data.hc.setXYZW(i, birth, life, Math.random() * 40, gravity);
  }
  const p = new V(),
    q = new V(),
    side = new V(),
    along = new V();
  /** A burst of `count` glass shards from `at`, flying out at up to `speed`. */
  function shards(at: T.Vector3, count: number, speed: number, life = 0.5, size = 0.22) {
    for (let i = 0; i < count; i++) {
      q.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(speed * (0.4 + 0.6 * Math.random()));
      shard(at, size * (0.6 + 0.8 * Math.random()), q.x, q.y, q.z, life * slow.value, 4);
    }
  }
  // vfx-r32: glass water blobs swelling out of `at`, `spread` metres, for `life` seconds.
  const water = instanced(new T.IcosahedronGeometry(1, 2), 16, { wa: 4, wb: 4, wc: 4 }, blobVertex, blobFragment, true);
  function blobs(at: T.Vector3, count = 9, spread = 2.4, size = 0.8, life = 1.1) {
    for (let k = 0; k < count; k++) {
      const birth = now.value + k * 0.025 * slow.value,
        i = water.take(birth + life * slow.value);
      q.set(Math.random() - 0.5, Math.random() * 0.8 - 0.2, Math.random() - 0.5).normalize();
      p.copy(at).addScaledVector(q, spread * (0.35 + 0.35 * Math.random()));
      water.data.wa.setXYZW(i, p.x, p.y, p.z, size * (0.5 + Math.random()));
      water.data.wb.setXYZW(i, q.x * spread, q.y * spread, q.z * spread, Math.random() * 40);
      water.data.wc.setXYZW(i, birth, life * slow.value, 0, 0);
    }
  }
  /** `count` panes of crystal standing either side of the line, joined by a bar
   * of light; a quarter of a second later they break outward. */
  function panels(from: T.Vector3, to: T.Vector3, count = 4, height = 1.1) {
    along.subVectors(to, from);
    const length = along.length() || 1;
    along.divideScalar(length);
    side.set(along.z, 0, -along.x).normalize();
    const hold = 0.28 * slow.value,
      yaw = Math.atan2(-along.z, along.x);
    for (let i = 0; i < count; i++) {
      const sign = i % 2 ? 1 : -1,
        size = 0.42 + 0.3 * Math.random();
      p.copy(from)
        .addScaledVector(along, ((i + 0.5) / count) * length)
        .addScaledVector(side, sign * (0.55 + 0.35 * Math.random()));
      p.y += height + (Math.random() - 0.5) * 0.5;
      const n = panes.take(now.value + hold);
      panes.data.pa.setXYZW(n, p.x, p.y, p.z, yaw + (Math.random() - 0.5) * 0.7);
      panes.data.pb.setXYZW(n, size, now.value, hold, Math.random() * 3);
      for (let k = 6 + ((Math.random() * 3) | 0); k--; ) {
        q.copy(p)
          .addScaledVector(along, (Math.random() - 0.5) * size * 0.6)
          .setY(p.y + (Math.random() - 0.5) * size * 1.4);
        const out = sign * (1.4 + 2.4 * Math.random()),
          drift = (Math.random() - 0.5) * 2.4;
        shard(
          q,
          size * (0.25 + 0.3 * Math.random()),
          side.x * out + along.x * drift,
          Math.random() * 2.2 - 0.4,
          side.z * out + along.z * drift,
          0.3 * slow.value,
          3,
          hold,
        );
      }
    }
    segment(
      from.x,
      from.y + height,
      from.z,
      to.x,
      to.y + height,
      to.z,
      4,
      0,
      1.5,
      1.3,
      false,
      hold,
    );
  }

  // --- 4. Discs ---
  const plates = instanced(quad, 6, { da: 4, dq: 4, db: 4 }, discVertex, discFragment, true);
  const discAt = Array.from({ length: 6 }, () => new V()),
    discAim = new V(),
    look = new T.Matrix4(),
    quat = new T.Quaternion();
  let discEnd = 0;
  /** `count` plates (at most 6) hung on a sphere of `radius` round `target`. */
  function discs(target: T.Vector3, count = 5, radius = 2.6, life = 0.9, size = 0.38) {
    count = Math.min(6, count);
    discAim.copy(target);
    discEnd = now.value + life * slow.value;
    for (let i = 0; i < 6; i++) {
      if (i >= count) {
        plates.data.db.setXYZW(i, 0, 0, 0, -1e6);
        continue;
      }
      const az = ((i + 0.5) / count) * TAU,
        el = 0.38 + (i % 2) * 0.36;
      discAt[i]
        .set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el))
        .multiplyScalar(radius)
        .add(target);
      quat.setFromRotationMatrix(look.lookAt(discAt[i], target, up));
      plates.data.da.setXYZW(i, discAt[i].x, discAt[i].y, discAt[i].z, size);
      plates.data.dq.setXYZW(i, quat.x, quat.y, quat.z, quat.w);
      plates.data.db.setXYZW(i, now.value + i * 0.03 * slow.value, life * slow.value, i * 1.7, -1e6);
    }
    for (const name in plates.data) plates.data[name].needsUpdate = true;
    plates.until = discEnd + 0.2;
  }
  /** Disc `i` fires: a needle to the target for three frames, a spark on arrival. */
  function discFire(i: number) {
    if (now.value > discEnd || i > 5) return;
    plates.data.db.setW(i, now.value);
    plates.data.db.needsUpdate = true;
    const a = discAt[i];
    segment(a.x, a.y, a.z, discAim.x, discAim.y, discAim.z, 4, 0, 2.5, 2.4, true, 0.05 * slow.value);
    star(discAim, 0.55);
  }

  // --- 6. Spike crown ---
  const cone = new T.ConeGeometry(0.5, 1, 5, 1, true).translate(0, 0.5, 0);
  const spikes = instanced(cone, 28, { ka: 4, kq: 4, kb: 4 }, spikeVertex, spikeFragment, true);
  const flatTurn = new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2),
    lean = new V();
  /** A ring of `count` spikes (at most 14) round `at`: up in a blink, held, then broken. */
  function spikeCrown(at: T.Vector3, radius: number, count = 12) {
    count = Math.min(14, count);
    const hold = 0.38 * slow.value;
    for (let i = 0; i < count; i++) {
      const an = ((i + Math.random() * 0.5) / count) * TAU,
        height = radius * (0.5 + 0.45 * Math.random()),
        start = i * 0.004 * slow.value;
      side.set(Math.cos(an), 0, Math.sin(an));
      p.copy(at).addScaledVector(side, radius * (0.9 + 0.2 * Math.random()));
      lean.crossVectors(up, side).normalize();
      quat.setFromAxisAngle(lean, 0.3 + 0.22 * Math.random());
      const n = spikes.take(now.value + start + hold);
      spikes.data.ka.setXYZW(n, p.x, p.y, p.z, height);
      spikes.data.kq.setXYZW(n, quat.x, quat.y, quat.z, quat.w);
      spikes.data.kb.setXYZW(n, now.value + start, hold, Math.random() * 9, height * 0.24);
      for (let k = 0; k < 2; k++) {
        q.copy(p).addScaledVector(side, height * 0.15).setY(p.y + height * (0.35 + 0.4 * k));
        shard(
          q,
          height * 0.16,
          side.x * (1 + Math.random()),
          0.6 + Math.random() * 1.8,
          side.z * (1 + Math.random()),
          0.45 * slow.value,
          9,
          start + hold - 0.03 * slow.value,
        );
      }
    }
    sprite(p.copy(at).setY(at.y + 0.06), radius * 1.9, 2, 0.7, hold - 0.03 * slow.value, flatTurn);
  }

  // --- 7. Water spiral ---
  const helix = new T.BufferGeometry();
  {
    const N = 40,
      position: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    for (let j = 0; j < 2; j++)
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          an = t * 2.2 * TAU + j * Math.PI,
          r = 1 - 0.4 * t,
          n = position.length / 3;
        position.push(Math.cos(an) * r, t - 0.035, Math.sin(an) * r, Math.cos(an) * r, t + 0.035, Math.sin(an) * r);
        uv.push(t, 0, t, 1);
        if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    helix.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    helix.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    helix.setIndex(index);
  }
  const springs = instanced(helix, 3, { wa: 4, wb: 4 }, spiralVertex, spiralFragment, false);
  const spiralOn = [false, false, false],
    spiralEnd = [0, 0, 0];
  /** Start (or move) the looping spiral in `slot` 0-2; it runs until spiralStop. */
  function spiral(at: T.Vector3, radius = 0.7, height = 1.6, slot = 0) {
    const fresh = !spiralOn[slot] || spiralEnd[slot] > 0;
    spiralOn[slot] = true;
    spiralEnd[slot] = 0;
    springs.data.wa.setXYZW(slot, at.x, at.y, at.z, radius);
    springs.data.wb.setXYZW(
      slot,
      height,
      fresh ? Math.max(now.value, 1e-3) : springs.data.wb.getY(slot),
      0,
      slot * 2.1,
    );
    springs.data.wa.needsUpdate = springs.data.wb.needsUpdate = true;
  }
  /** Fade one spiral out over 0.3 s, or all of them. */
  function spiralStop(slot?: number) {
    for (let i = 0; i < 3; i++)
      if ((slot === undefined || slot === i) && spiralOn[i] && !spiralEnd[i]) {
        spiralEnd[i] = now.value + 0.3;
        springs.data.wb.setZ(i, now.value);
        springs.data.wb.needsUpdate = true;
      }
  }

  // --- 8. star, 9. ringChain, and the mist under the spike crown ---
  const sprites = instanced(quad, 24, { ta: 4, tq: 4, tb: 4 }, spriteVertex, spriteFragment, false);
  function sprite(
    at: T.Vector3,
    size: number,
    mode: number,
    life: number,
    delay: number,
    turnTo?: T.Quaternion,
  ) {
    const birth = now.value + delay,
      i = sprites.take(birth + life);
    sprites.data.ta.setXYZW(i, at.x, at.y, at.z, size);
    if (turnTo) sprites.data.tq.setXYZW(i, turnTo.x, turnTo.y, turnTo.z, turnTo.w);
    sprites.data.tb.setXYZW(i, birth, life, mode, Math.random() * 1.6);
  }
  /** A four-point glint over everything, three frames long at 60 fps. */
  function star(at: T.Vector3, size = 1, delay = 0) {
    sprite(at, size, 0, 0.05 * slow.value, delay);
  }
  /** vfx-r7: a lit square tile lying on the floor at `at`, `half` metres from centre to edge. */
  function floorTile(at: T.Vector3, half: number, life: number) {
    sprite(p.copy(at).setY(at.y + 0.03), half, 3, life * slow.value, 0, flatTurn);
  }
  /** `count` rings from `from` along `dir`, lit 0.06 s apart, each bursting
   * into a star as the next one lights. */
  function ringChain(from: T.Vector3, dir: T.Vector3, count = 5, spacing = 1.3, size = 0.9) {
    quat.setFromUnitVectors(zAxis, along.copy(dir).normalize());
    for (let i = 0; i < count; i++) {
      p.copy(from).addScaledVector(along, spacing * (i + 0.5));
      const at = i * 0.06 * slow.value;
      sprite(p, size, 1, 0.24 * slow.value, at, quat); // vfx-r5: held long enough to read
      sprite(p, Math.min(size * 1.5, 2.1), 0, 0.1 * slow.value, at + 0.2 * slow.value); // vfx-r25: the burst capped, the rings grew
    }
  }

  const pools: Pool[] = [lines, panes, bits, plates, spikes, sprites, water]; // vfx-r32
  function update(_real: number, camera: T.Camera) {
    const t = now.value,
      k = slow.value;
    res.value.set(innerWidth, innerHeight);
    void camera;
    for (const g of glass) {
      if (!g.on) continue;
      const age = t - g.birth,
        u = age / g.life;
      if (u >= 1) {
        g.on = g.light.visible = g.ink.visible = false;
        if (g.bend) g.bend.visible = false;
        continue;
      }
      const fade = Math.min(1, age / (0.02 * k)) * (1 - u) ** 1.3;
      g.light.position.copy(g.at).addScaledVector(g.dir, 0.15 * g.radius * u);
      g.light.scale.setScalar(g.radius * (0.86 + 0.14 * Math.min(1, age / (0.033 * k))));
      uniformOf(g.light, "inner").value = (uniformOf(g.light, "mode").value < 0.5 ? 0.46 : 0.6) + 0.32 * u; // vfx-r23: base-form glass wider
      uniformOf(g.light, "fade").value = fade * g.gain;
      g.ink.position.copy(g.light.position);
      g.ink.scale.copy(g.light.scale);
      if (g.bend) {
        g.bend.position.copy(g.light.position);
        g.bend.scale.copy(g.light.scale);
        uniformOf(g.bend, "fade").value = fade;
      }
    }
    for (const w of waves) {
      if (!w.on) continue;
      const age = t - w.birth,
        u = age / w.life,
        shown = age >= 0 && u < 1;
      w.ink.visible = w.light.visible = shown;
      if (u >= 1) w.on = false;
      if (!shown) continue;
      const tail = T.MathUtils.smoothstep(u, 0.55, 1),
        fade = Math.min(1, age / (0.03 * k)) * (1 - tail);
      for (const m of [w.ink, w.light]) {
        m.position.copy(w.at).addScaledVector(w.dir, (40 * age) / k - w.radius * 0.9);
        m.scale.setScalar(w.radius * (1 - 0.45 * tail));
        uniformOf(m, "inner").value = 0.6 + 0.25 * u;
        uniformOf(m, "fade").value = fade;
      }
    }
    for (const pool of pools) {
      const shown = t < pool.until;
      for (const m of pool.meshes) m.visible = shown;
    }
    let wet = false;
    for (let i = 0; i < 3; i++) {
      if (spiralOn[i] && spiralEnd[i] && t > spiralEnd[i]) {
        spiralOn[i] = false;
        springs.data.wb.setY(i, 0);
        springs.data.wb.needsUpdate = true;
      }
      wet ||= spiralOn[i];
    }
    springs.meshes[0].visible = wet;
  }
  const white = new T.Color(1, 1, 1);
  /** The same palette call as formvfx.ts. */
  function tint(
    core: T.ColorRepresentation,
    light: T.ColorRepresentation,
    edge: T.ColorRepresentation,
    ink: T.ColorRepresentation,
  ) {
    colors.a.value.set(light).multiplyScalar(1.5);
    colors.b.value.set(core).multiplyScalar(1.3);
    colors.hot.value.set(edge).lerp(white, 0.7).multiplyScalar(2.4);
    colors.dark.value.set(ink);
  }
  function clear() {
    for (const g of glass) g.on = g.light.visible = g.ink.visible = false;
    for (const w of waves) w.on = false;
    // Life is the second number of each pool's clock attribute: zero ends it.
    const clocks: [Pool, string][] = [
      [lines, "si"],
      [panes, "pb"],
      [bits, "hc"],
      [plates, "db"],
      [spikes, "kb"],
      [sprites, "tb"],
    ];
    for (const [pool, name] of clocks) {
      const at = pool.data[name];
      for (let i = 0; i < pool.capacity; i++)
        if (name === "pb") at.setZ(i, 0);
        else at.setY(i, 0);
      at.needsUpdate = true;
      pool.until = 0;
    }
    discEnd = 0;
    for (let i = 0; i < 3; i++) {
      spiralOn[i] = false;
      spiralEnd[i] = 0;
      springs.data.wb.setY(i, 0);
    }
    springs.data.wb.needsUpdate = true;
    for (const m of all) m.visible = false;
  }
  /** Draw every shape once so its program compiles under the loader. */
  function warm(on: boolean) {
    for (const m of all) {
      m.visible = on;
      if (on && !(m.geometry as T.InstancedBufferGeometry).isInstancedBufferGeometry) {
        m.position.set(0, 1, 0);
        m.scale.setScalar(0.2);
        uniformOf(m, "fade").value = 0.02;
      }
    }
    if (!on) clear();
  }
  /** ?formQA: fire one shape in front of `origin`, toward `target`. */
  function demo(name: string, origin: T.Vector3, target: T.Vector3) {
    const dir = new V().subVectors(target, origin).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const near = new V().copy(origin).addScaledVector(dir, 2.2),
      chest = near.clone().setY(origin.y + 1.2),
      floor = near.clone().setY(origin.y + 0.05);
    if (name === "glassArc") glassArc(chest.addScaledVector(dir, -1.6), dir, 2.6, 2.3, 0.3, 0.9);
    else if (name === "panels") panels(origin.clone().addScaledVector(dir, 0.8), origin.clone().addScaledVector(dir, 5.2), 5);
    else if (name === "squares") sigil("squares", floor, 1.5, 0.9);
    else if (name === "diamond") sigil("diamond", floor, 1.5, 0.9);
    else if (name === "cage") sigil("cage", chest, 1.15, 0.9);
    else if (name === "discs") {
      discs(chest, 5, 2.2, 0.9);
      for (let i = 0; i < 5; i++) setTimeout(() => discFire(i), (300 + i * 70) * slow.value);
    } else if (name === "crossWaves") crossWaves(chest.addScaledVector(dir, -1.2), dir, 15);
    else if (name === "spikeCrown") spikeCrown(floor.setY(origin.y), 1.6, 12);
    else if (name === "spiral") {
      spiral(floor.setY(origin.y), 0.7, 1.7, 0);
      setTimeout(() => spiralStop(0), 1600 * slow.value);
    } else if (name === "star") star(chest, 0.9);
    else if (name === "ringChain") ringChain(origin.clone().setY(origin.y + 1.2).addScaledVector(dir, 0.6), dir, 5);
    else if (name === "shards") shards(chest, 50, 6, 0.8);
    else if (name === "all")
      for (const n of ["glassArc", "panels", "squares", "cage", "discs", "crossWaves", "spikeCrown", "spiral", "star", "ringChain"])
        demo(n, origin, target);
    else return false;
    return true;
  }
  return {
    shapes: {
      glassArc,
      crossWaves,
      panels,
      shards,
      sigil,
      discs,
      discFire,
      spikeCrown,
      spiral,
      spiralStop,
      star,
      ringChain,
      floorTile, // vfx-r7
      blobs, // vfx-r32
    },
    update,
    tint,
    clear,
    warm,
    demo,
    /** ?formQA: stretch every shape's clock so a capture can catch it. */
    stretch: (n: number) => (slow.value = Math.max(1, n)),
    get drawn() {
      return all.reduce((n, m) => n + +m.visible, 0);
    },
    /** Meshes built, for the pool budget. */
    get built() {
      return all.length;
    },
  };
}
