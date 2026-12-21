import * as T from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { effectsPool } from '../hiyuki-loi-giang/storm.mjs'
import { cuts, distance } from './score.mjs'

const V=(...v)=>new T.Vector3(...v), tau=2*Math.PI
const random=i=>T.MathUtils.euclideanModulo(Math.sin(i*12.9898+31.233)*43758.545,1)
const signed=i=>2*random(i)-1
const noise=i=>V(signed(i),signed(i+56),signed(i-79))
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const band=(f,a,b,c,d)=>ease(a,b,f)*(1-ease(c,d,f))
const bell=(x,r)=>Math.exp(-((x/r)**2))
const violet=[.31,.043,1],rose=[1,.052,.28],pink=[1,.18,.84],frost=[.83,.61,1]
const ringPoint=(at,r,a,y)=>at.clone().add(V(r*Math.cos(a),y,r*Math.sin(a)))

// Pixel coordinates from the 384 x 216 survey, independent of the camera dolly.
const axes=[[68,215,283,0],[0,75,383,192],[221,0,378,215],[49,0,117,215],[342,0,346,215],[88,215,152,0]]
export function lensPass(){
 return new ShaderPass({
  uniforms:{tDiffuse:{value:null},frame:{value:0}},
  vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;
  uniform float frame;varying vec2 tex;
  float h(float x){return fract(sin(x*54.238)*25972.457);}
  float n(float x){return mix(h(floor(x)),h(floor(x)+1.),smoothstep(.0,1.,fract(x)));}
  float peak(float t,float s){return exp(-t*t/(s*s));}
  float band(float x,float a,float b,float c,float d){return smoothstep(a,b,x)*(1.-smoothstep(c,d,x));}
  void fracture(inout vec3 rgb,vec2 pos,vec2 a,vec2 b,float age,float id){
   if(age< -2.||age>113.)return;
   vec2 v=normalize(b-a);
   float along=dot(pos-a,v);
   float side=dot(pos-a,vec2(-v.y,v.x));
   float cut=peak(age,1.31);
   float rough=n(along*.39+id)*.65+n(along*.071)*.73;
   float life=band(frame,191.,194.,284.+id*.6,295.+id*1.5);
   float edge=side+(rough-.64)*(.91-.54*cut);
   float d=abs(edge);
   float width=.33+.66*rough+.23*n(along*.27);
   float fissure=1.-smoothstep(width*.49,width*1.4,d);
   float chip=peak(d-width,.21)*(.24+.86*n(along*.61+id));
   float black=smoothstep(.8,4.1,age)*life;
   rgb*=1.-black*fissure*.945;
   float crack=peak(abs(edge)-width*1.52,.24)*smoothstep(.45,.84,n(along*.18));
   rgb+=black*(chip*.081+crack*.13+peak(age-4.,3.)*chip*.29)*vec3(.66,.55,.88);
   rgb*=1.-.45*black*peak(edge-2.1*n(along*.33),.37);
   float after=band(age,.2,1.27,1.78,5.3);
   rgb+=vec3(.67,.56,.88)*after*exp(-d*1.52)*(.31+rough);
   float w=(id<1.5?4.55:3.62)+.36*rough;
   float blade=1.-smoothstep(w*.58,w*1.09,d);
   float hot=peak(edge-.36,1.31);
   float pulse=band(age,-1.98,-.32,.35,1.96);
   float slit=peak(d-w*1.18,.29)*step(.42,rough);
   vec3 lit=vec3(.24,.018,.97)*(1.54*exp(-d*.159)+.24*exp(-d*.048));
   vec3 seam=mix(vec3(.224,.73,1.),vec3(1.,.089,.263),step(4.5,id));
   lit+=vec3(.913,.974,1.)*blade*1.54+seam*(slit*1.3+hot);
   rgb+=pulse*lit;
  }
  void main(){
   vec2 uv=tex;
   vec2 rel=uv-vec2(.5,.46);
   float r=length(rel*vec2(1.77778,1.));
   float rush=peak(frame-185.,3.4)+peak(frame-1.,3.6)*.91+peak(frame-253.,2.6)*.59+peak(frame-288.,3.7)*.84;
   float tension=band(frame,164.,182.,194.,199.)+.72*band(frame,259.,279.,285.,290.);
   float slam=peak(frame-290.,4.);
   vec2 shake=vec2(h(frame),h(frame+81.))-.5;
   uv+=shake*(.014*slam+.005*rush);
   float split=(tension*.009+rush*.004)*(.29+r);
   vec3 c=texture2D(tDiffuse,uv).rgb;
   if(split>.0001){
    c.r=texture2D(tDiffuse,uv+rel*split).r;
    c.b=texture2D(tDiffuse,uv-rel*split).b;
   }
   if(rush>.01){
    vec3 sum=vec3(0);
    for(int i=0;i<12;i++)sum+=texture2D(tDiffuse,uv-rel*rush*float(i)*.016).rgb;
    c=mix(c,sum/12.,min(.94,rush*(.48+1.5*r)));
   }
   vec2 pos=vec2(uv.x,1.-uv.y)*vec2(384.,216.);
   ${axes.map(([a,b,x,y],i)=>'fracture(c,pos,vec2('+a+'.,'+b+'.),vec2('+x+'.,'+y+'.),frame-'+cuts[i]+'.0,'+i+'.0);').join('\n')}
   float angle=atan(rel.y,rel.x);
   float ray=pow(n(angle*173.+frame*.174),5.)+.4*pow(n(angle*67.),3.);
   c+=vec3(.74,.56,.84)*ray*pow(n(angle*42.),.8)*(.18*slam+.022*rush)*smoothstep(.21,.83,r);
   c*=1.-smoothstep(.22,1.19,r)*(.69+.32*tension);
   c*=1.-.51*peak(frame-284.,4.)*smoothstep(.21,.84,r);
   gl_FragColor=vec4(c,1.);
  }`
 })
}

// A tapered brush in a plane that rotates around the target. The inner lip
// is ink-dark. A second edge breaks into hot threads over its lifetime.
function brush(root,index){
 const geom=new T.BufferGeometry(),pts=[],uv=[],indices=[]
 for(let i=0;i<=88;i++){
  const u=i/88,theta=u*tau*(index<3?.96:.76)
  for(let j=0;j<2;j++){
   const r=1+(j-.5)*Math.sin(u*Math.PI)*.163
   pts.push(r*Math.cos(theta),r*Math.sin(theta),.16*Math.sin(theta*2+index))
   uv.push(u,j)
  }
  const k=2*i
  if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices)
 const uniforms={power:{value:0},age:{value:0},shade:{value:new T.Color()}}
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  vertexShader:`varying vec2 tc;void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 tc;uniform float power,age;uniform vec3 shade;
  void main(){
   float x=tc.x,y=tc.y;
   float m=sin(37.*x+age*.51)*.038+sin(151.*x)*.029;
   float e=y-.804+m;
   float bristle=.62+.38*sin(91.*y+17.*x+age*.6);
   float roll=.42+.55*cos(6.28*x-age*.19);
   float opacity=power*smoothstep(.0,.135,x)*(1.-smoothstep(.89,1.,x));
   vec3 col=vec3(.009,.002,.019)+shade*max(.0,roll)*(bristle*.54+exp(-abs(e)*18.)*2.92);
   col+=vec3(.99,.73,1.)*exp(-abs(e)*48.)*1.61;
   gl_FragColor=vec4(col,opacity*(1.-smoothstep(.88,1.,y))*smoothstep(.0,.24,y));
  }`
 })
 const mesh=new T.Mesh(geom,mat)
 mesh.renderOrder=4;root.add(mesh)
 return (at,r,angle,x,y,opacity,t,color)=>{
  mesh.visible=opacity>.012
  if(!mesh.visible)return
  mesh.position.copy(at);mesh.scale.setScalar(r);mesh.rotation.set(x,y,angle,'YXZ')
  uniforms.power.value=opacity;uniforms.age.value=t;uniforms.shade.value.setRGB(...color)
 }
}

function shatter(root,base){
 const tool=new T.Object3D()
 const stone=new T.InstancedMesh(new T.OctahedronGeometry(1),
  new T.MeshStandardMaterial({color:0x160c2b,roughness:.42,metalness:.48,flatShading:true}),180)
 const glass=new T.InstancedMesh(new T.TetrahedronGeometry(1),
  new T.MeshStandardMaterial({color:0xe9e2ff,roughness:.12,metalness:.28,transparent:true,opacity:.67,
   side:T.DoubleSide,depthWrite:false,flatShading:true}),88)
 for(const m of [stone,glass]){m.frustumCulled=false;root.add(m)}
 stone.castShadow=true
 return f=>{
  stone.count=glass.count=0
  if(f<287||f>388)return
  for(let i=0;i<268;i++){
   const seed=i*7.13,sheet=i>=180,fixed=i<49
   const t=(f-286-random(seed)*6)/60
   if(t<=0)continue
   const life=sheet?1.04+random(seed+1)*.64:.49+random(seed+1)*.71
   const u=Math.min(1,t/life)
   const k=sheet?band(t,0,.19,.64,life):band(t,0,.12,.48,.82+random(seed+6)*.81)
   if(k<.004)continue
   const r=fixed?.76+random(seed+5)*1.61:(.72+random(seed+3)*3.82)*(1-(1-u)**2)
   const y=fixed?-.04:4.905*life*life*u*(1-u)
   const size=k*(fixed?.19+random(seed)*.16:.034+random(seed+7)**3*(sheet?.27:.12))
   tool.position.copy(ringPoint(base,r,2.4*i,y+.31*size))
   tool.rotation.set(i+u*5.68,seed+u*4.4,seed*.3+u*7)
   tool.scale.set(size*1.5,size*(sheet?.063:.95),size*.81)
   tool.updateMatrix()
   const mesh=sheet?glass:stone
   mesh.setMatrixAt(mesh.count++,tool.matrix)
  }
  stone.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=true
 }
}
export function create(scene,trace,uniform){
 const pool=effectsPool(scene,violet,pink)
 const {root,line,halo,smoke,smokeRing,bolt,sparks}=pool
 const origin=V(0,.042,0),base=V(0,.031,distance),chest=V(0,1.04,distance)
 const ink=Array.from({length:9},(_,i)=>brush(root,i))
 const rocks=shatter(root,base)
 const lamp=new T.PointLight(0xa54bff,0,5.1,1.6)
 root.add(lamp)
 const curve=new T.CatmullRomCurve3(trace.map(p=>p.tip))
 // Dark needles frame each bright discharge. Large ones form the broken crown.
 const spike=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0x090512}),250)
 spike.frustumCulled=false;root.add(spike)
 const tool=new T.Object3D(),up=V(0,1,0)
 function needle(a,b,w){
  if(w<.001||a.distanceToSquared(b)<.00001)return
  tool.position.lerpVectors(a,b,.5)
  tool.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  tool.scale.set(w,.5*a.distanceTo(b),.5*w);tool.updateMatrix()
  spike.setMatrixAt(spike.count++,tool.matrix)
 }
 function star(p,strength,seed,radius,color){
  if(strength<.015)return
  halo(p,2.56*radius,.52*strength,color)
  halo(p,1.07*radius,1.53*strength,frost)
  for(let i=0;i<17;i++){
   const off=noise(seed+i*3).normalize().multiplyScalar((.43+.63*random(i+seed))*radius*strength)
   const end=p.clone().add(off)
   needle(p,end,.079*strength)
   line(p,p.clone().addScaledVector(off,1.07),.034,strength*1.76,i%2===0?color:frost)
  }
 }
 function orbit(center,radius,n,power,seed,tilt,t){
  if(power<.005)return
  let last
  for(let i=0;i<=n;i++){
   const a=tau*i/n
   const r=radius*(1+.042*Math.sin(7*a+t)+.021*signed(i+seed))
   const p=ringPoint(center,r,a,Math.sin(a)*r*tilt+.049*Math.sin(a*5+t))
   if(last)line(last,p,.027,.73*power*(1+random(seed+i)),pink)
   last=p
  }
 }
 return (f,on,camera)=>{
  root.visible=on
  uniform.scar.value=uniform.mark.value=uniform.burst.value=0
  if(!on)return
  pool.begin();spike.count=0
  const {root:hip,g,tip}=trace[f]
  const spin=band(f,72,82,106,115)
  const focus=band(f,89,109,111,126)
  const arc=band(f,188,194,246,254)
  const charge=band(f,68,87,121,142)
  const hit=Math.max(...cuts.map(h=>bell(f-h,2.32)))
  // Break sharply after the white frame, then sustain the thinner purple column.
  const impact=bell(f-290,f<290?1.21:1.17)+.21*bell(f-294,2.41)*ease(291,293,f)
  const tail=band(f,287,293,301,325)
  const wake=band(f,286,296,316,354)
  const chargeCenter=hip.clone().add(V(0,.13,.1))
  const anchor=trace[135].tip
  const caster=trace[165].root
  const ball=anchor.clone().lerp(chest,T.MathUtils.clamp((f-135)/9,0,1))
  const hub=f<133?chargeCenter:f<153?ball:f<183?caster:f<253?chest:f<287?hip:base
  const power=charge*1.36+bell(f-138,3)*.81+bell(f-150,4)*.59+bell(f-165,3)*1.1+
   arc*(.84+hit*.49)+impact*4.77+tail*2.1+wake*.58
  lamp.position.copy(hub).add(V(-.42,.47,0));lamp.intensity=power*1.48
  lamp.color.setHex(f>285&&f<295?0xff609a:0x8d38ff)
  uniform.core.value.copy(hub)
  uniform.burst.value=power*.83
  uniform.scar.value=band(f,287,295,356,426)
  uniform.mark.value=band(f,161,174,183,204)
  const blade=charge*.49+hit*.62+.24*arc+bell(f-137,6)+bell(f-248,4)+bell(f-286,4)
  line(g,tip,.023,blade,pink)
  halo(tip,.55,blade*.64,violet)
  for(const h of [135,...cuts,248,287]){
   if(f<h-5||f>h+8)continue
   for(let j=0;j<6;j++){
    const k=f-j,t=band(k,h-5,h-2,h+1,h+5)*Math.exp(-j*.5)
    if(t<.02)continue
    let p=trace[k-1].tip
    for(let sub=1;sub<=4;sub++){
     const end=curve.getPoint((k-1+sub/4)/(trace.length-1))
     line(p,end,.034,t*1.53,pink);p=end
    }
    for(let i=0;i<9;i++){
     const r=.25+i*.089
     line(trace[k-1].g.clone().lerp(trace[k-1].tip,r),trace[k].g.clone().lerp(trace[k].tip,r),
       .077,t*(.027+.009*i),violet)
    }
   }
  }
  // A broad tongue of ink contracts into a bright sphere before the projectile leaves.
  const r=.44+1.41*band(f,73,87,89,110)
  ink[0](chargeCenter,r,f*.214,1.66,0,spin,f,pink)
  ink[1](chargeCenter,r*.94,-f*.241,1.4+.65*focus,.16,spin,f+7,violet)
  ink[2](chargeCenter,r*.92,f*.188,1.57-1.18*focus,.63,focus,f+2,frost)
  orbit(chargeCenter,r,86,spin,1,.17,f*.25)
  halo(chargeCenter,2.16,focus*.65,violet)
  star(chargeCenter,focus*.56,18,.94,pink)
  halo(chargeCenter,3.62,.29*focus,violet)
  sparks(f,94,chargeCenter,37,1.56,26,167)
  star(anchor,bell(f-138,3.37),31,.84,rose)
  if(f>=135&&f<=145){
   const direction=chest.clone().sub(anchor).normalize()
   const trail=ball.clone().addScaledVector(direction,-Math.min(1.78,ball.distanceTo(anchor)))
   line(trail,ball,.036,2.04,violet)
   line(trail,ball,.011,3.71,frost)
   halo(ball,.47,1.94,pink)
  }
  halo(chest,2.64,.61*bell(f-144,2.3),rose)
  star(chest,bell(f-150,3.47),11,1.14,violet)
  sparks(f,144,chest,36,1.04,16,128)
  star(caster,bell(f-165,2.85),93,1.05,violet)
  smokeRing(f,164,origin,.78,37,24,.82)
  if(f>=173&&f<=197){
   const dash=band(f,175,182,188,194)
   for(let i=0;i<17;i++){
    const p=hip.clone().addScaledVector(noise(i),.32)
    const b=p.clone().add(V(0,-.2,-random(i)*2.7))
    needle(p,b,.09*dash);line(p,b,.022,.43*dash,violet)
   }
   const p=chest.clone().add(V(0,1.15,0))
   needle(p,p.clone().add(V(0,3.31,0)),.139*bell(f-192,1.7))
   line(p,p.clone().add(V(0,3,0)),.031,1.48*bell(f-192,1.37),violet)
  }
  // The planes of the close cuts orbit independently of the fractures across the lens.
  cuts.forEach((h,i)=>{
   const t=f-h,e=band(t,-4,0,4,13)
   ink[3+i](chest,1.34+.039*(t+4),t*.275+i,1.04+i*.7,i*1.69,e,f+i,i%2?rose:violet)
   if(t< -3||t>13)return
   const a=[-.31,-.96,.79,.11,-1.21,1.27][i]
   const direction=V(Math.cos(a),Math.sin(a),0).applyQuaternion(camera.quaternion)
   line(chest.clone().addScaledVector(direction,-1.47),chest.clone().addScaledVector(direction,3.84),
     .039,e*1.48,i%2?rose:pink)
   const accent=V(Math.cos(a+.064),Math.sin(a+.064),0).applyQuaternion(camera.quaternion)
   line(chest,chest.clone().addScaledVector(accent,2.28),.012,e*.97,rose)
   sparks(f,h-1,chest,27,1.38,12,i*35)
   star(chest,bell(t,2.41),17+i,1.04,i%2?pink:rose)
  })
  halo(chest,3.19,arc*.24,rose)
  halo(hip,1.42,arc*.39,violet)
  if(f>243&&f<256){
   const t=bell(f-248,2.27)
   line(base.clone().add(V(.24,0,-1.32)),chest.clone().add(V(-.14,2.42,1.72)),.036,t*2.4,rose)
   star(chest,t,24,1.26,pink)
  }
  const air=band(f,251,255,280,287)
  if(air>0){
   const echo=bell(f-256,3.2)
   star(hip,echo*.77,35,.86,rose)
   for(let i=0;i<14;i++){
    const p=hip.clone().addScaledVector(noise(i+201),.64)
    needle(p,p.clone().addScaledVector(noise(i),.58),air*.071)
   }
   halo(hip,2.18,air*.064,violet)
   line(g,tip,.021,air*.69,violet)
  }
  const spear=band(f,285,289,292,300)
  if(spear>0){
   for(let i=0;i<16;i++){
    const p=ringPoint(base,random(i)*.49,i,.04)
    const q=p.clone().add(V(0,2.11+random(i+17)*3.2,-.11))
    line(p,q,.012+.038*random(i),spear*.55,i%2?frost:pink)
   }
  }
  if(f>=286){
   const glow=base.clone().add(V(0,1.16,0))
   const plume=band(f,286,290,298,307)
   const seed=Math.floor(f/3)
   halo(glow,6.71,impact*.38,rose)
   halo(glow,2.65,impact*.94,frost,1.5)
   halo(base,8.2,impact*.29,rose,.56)
   halo(glow,6.15,tail*.21,violet)
   halo(base,4.6,wake*.28,violet,.61)
   for(let i=0;i<44;i++){
    const a=i*2.4,r=(.44+random(i+2)*1.12)*(.87+.47*ease(286,302,f))
    const p=ringPoint(base,r,a,0)
    const end=ringPoint(base,r*(1.12+.47*random(i+71)),a,(.84+random(i+92)**2*3.1)*plume)
    needle(p,end,(.048+random(i)*.119)*plume)
    line(p,end,.014+.023*random(i),plume*(.21+random(i)),i%5===0?rose:violet)
   }
   for(let i=0;i<8;i++){
    const end=ringPoint(base,2.3*random(i+5),i,3.51+random(i)*3.17)
    bolt(base,end,.032,plume*1.56,seed+i,.061,2)
    const p=ringPoint(base,.94+random(i+9)*1.39,i*2.4,.03)
    bolt(base,p,.017,wake*.72,i*3+seed,.092)
   }
   orbit(base,2.31*ease(286,295,f),99,tail*.92,12,.03,f*.12)
   for(let i=0;i<14;i++){
    const p=ringPoint(base,1.1+random(i)*1.48,i*2.39,.18)
    halo(p,2.28,tail*.29,violet)
    line(p,p.clone().add(V(0,4.8*random(i*2),0)),.014,plume*.82,pink)
   }
   smokeRing(f,287,base,2.61,78,51,1.34)
   sparks(f,285,glow,72,3.74,22,44,V(),.68)
   sparks(f,286,base,141,2.49,38,37,V(),1.91)
   sparks(f,291,base,64,3.85,66,19,V(),.79)
  }
  rocks(f)
  spike.instanceMatrix.needsUpdate=true
  pool.end()
 }
}
