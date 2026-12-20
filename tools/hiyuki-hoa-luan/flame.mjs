import * as T from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { effectsPool } from '../hiyuki-loi-giang/storm.mjs'

const V=(...v)=>new T.Vector3(...v), tau=2*Math.PI
const random=i=>T.MathUtils.euclideanModulo(Math.sin(i*12.9898+31.233)*43758.545,1)
const signed=i=>2*random(i)-1
const noise=i=>V(signed(i),signed(i+56),signed(i-79))
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const band=(f,a,b,c,d)=>ease(a,b,f)*(1-ease(c,d,f))
const bell=(x,r)=>Math.exp(-((x/r)**2))
const fire=[1,.112,.006],gold=[1,.41,.048],flare=[1,.69,.23]
const ring=(p,r,a,h=0)=>p.clone().add(V(r*Math.cos(a),h,r*Math.sin(a)))

export function lensPass(){
 return new ShaderPass({
  uniforms:{tDiffuse:{value:null},frame:{value:0}},
  vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;
  uniform float frame;varying vec2 tex;
  void main(){
   float t=frame-68.;
   float hit=step(0.,t)*(1.-smoothstep(4.,17.,t));
   float zoom=hit*.036+(1.-smoothstep(0.,1.,frame))*.096;
   vec2 d=tex-vec2(.58,.39);
   vec2 uv=tex+hit*(.005*vec2(sin(t*4.7),cos(t*2.53))-.019*d);
   vec3 col=texture2D(tDiffuse,uv).rgb;
   if(zoom>0.){
    vec2 delta=d*zoom;
    col*=2.;
    for(int i=-4;i<=4;i++){
     vec2 p=uv+delta*float(i)*.12;
     col+=vec3(texture2D(tDiffuse,p+delta*.35).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-delta*.35).b);
    }
    col/=11.;
   }
   // Keep structure in the brightest tongues even after the sRGB conversion.
   float blast=smoothstep(67.,72.,frame)*(1.-smoothstep(79.,83.,frame));
   float ember=smoothstep(0.,2.,frame)*(1.-smoothstep(67.,68.,frame));
   col.b+=max(0.,col.g-.5)*((.019+.11*smoothstep(30.,44.,frame))*ember+.112*blast);
   // Expose the textured centre separately from the softer, radial lens scatter.
   vec3 src=texture2D(tDiffuse,uv).rgb;
   float centre=smoothstep(1.,3.,col.r)*hit;
   float ridge=clamp((src.g-col.g)/max(1.,col.g),-.72,.75);
   vec2 over=max(vec2(0.),col.gb-.54);
   col.gb=min(vec2(.54),col.gb)+vec2(.48,.445)*(1.-exp(-over*vec2(1.94,2.28)));
   vec2 dx=vec2(.0043,0.),dy=vec2(.0,.0076);
   if(centre>0.){
    float mean=.25*(texture2D(tDiffuse,uv+dx).g+texture2D(tDiffuse,uv-dx).g+
     texture2D(tDiffuse,uv+dy).g+texture2D(tDiffuse,uv-dy).g);
    ridge+=clamp((src.g-mean)/max(1.,mean),-.52,.31);
   }
   col.gb+=centre*vec2(.84,.87)*ridge;
   col.b-=centre*(.097+.104*smoothstep(73.,81.,frame));
   col.gb=max(col.gb,vec2(.0));
   vec2 v=2.*tex-1.;
   gl_FragColor=vec4(col*(1.-.22*smoothstep(.44,1.63,dot(v,v))),1.);
  }`
 })
}

// Strips are laid out in metres, with a separate flow coordinate for the hot filaments.
function plumes(root){
 const geo=new T.BufferGeometry(),max=24000
 const pos=new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage)
 const data=new T.BufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('flow',data)
 const ix=[]
 for(let i=0;i<max-2;i+=2)ix.push(i,i+1,i+2,i+2,i+1,i+3)
 geo.setIndex(ix)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
  uniforms:{clock:{value:0}},
  vertexShader:`attribute vec4 flow;varying vec4 q;
   void main(){q=flow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 q;uniform float clock;
   float h(vec2 p){vec3 n=fract(p.xyx*.1031);n+=dot(n,n.yzx+33.33);return fract((n.x+n.y)*n.z);}
   float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}
   float field(vec2 p){return .54*n(p)+.26*n(p*2.19)+.14*n(p*5.7)+.06*n(p*13.3);}
   void main(){
    vec2 uv=vec2(q.x,q.y);
    vec2 p=uv*vec2(2.72,3.97)+vec2(-clock*.16,clock*.031);
    float w=field(p)-.5;
    float off=field(p*vec2(1.4,1.3)+4.3*w+17.)-.5;
    float f=field(p*vec2(3.2,4.7)+vec2(2.*off,w*2.8)+12.);
    float r=abs(uv.y+(.68*w+.26*off)*q.w);
    float grain=1.-smoothstep(.32,.74,f+.19*w);
    float fuel=clamp(1.-r*1.74+.89*off+1.22*w+(f-.48)*1.64,0.,1.);
    float core=exp(-r*r*135.)*(.26+.74*f);
    float hot=pow(fuel,3.)+core;
    float wisps=exp(-r*2.)*(.08+grain*.65)+exp(-abs(r-.49-.34*w)*55.)*grain;
    vec3 c=vec3(1.,.047,.001)*(wisps+fuel*1.4)+vec3(1.,.43,.019)*hot*1.7+vec3(.7,.62,.21)*hot*hot;
    gl_FragColor=vec4(c*(1.-smoothstep(.71,1.,abs(uv.y)))*q.z,1.);
   }`
 })
 const obj=new T.Mesh(geo,mat)
 obj.renderOrder=4;obj.frustumCulled=false;root.add(obj)
 let n=0
 function strip(steps,offset,at,rough=1){
  if(n+2*(steps+3)>max)throw Error('fire strip capacity')
  let x=offset,last
  for(let i=0;i<=steps;i++){
   const [point,span,power]=at(i/steps)
   if(last)x+=point.distanceTo(last)
   last=point
   for(let side=-1;side<=1;side+=2){
    pos.setXYZ(n,point.x+span.x*side,point.y+span.y*side,point.z+span.z*side)
    data.setXYZW(n++,x,side,power,rough)
   }
   // Collapse both pairs at the boundary, so the next strip cannot bridge the gap.
   if(i===0&&n>2){
    pos.copyAt(n-3,pos,n-2);pos.copyAt(n-4,pos,n-2)
   }
  }
  for(let j=0;j<4;j++){
   pos.copyAt(n,pos,n-1);data.setXYZW(n++,x,1,0,0)
  }
 }
 return {strip,begin(f){n=0;mat.uniforms.clock.value=f},end(){
  for(const a of [pos,data]){
   a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
  }
  geo.setDrawRange(0,Math.max(0,n-2)*3)
 }}
}

export function create(scene,trace,uniforms){
 const pool=effectsPool(scene,fire,gold),{root,line,halo,sparks,smoke}=pool
 const sheets=plumes(root),{strip}=sheets
 const hit=trace[68].tip.clone();hit.y=.04
 uniforms.impact.value.copy(hit)
 const source=V(0,.1,.2)
 const flame=new T.PointLight(0xff7621,1,6)
 root.add(flame)
 const chunks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
  new T.MeshStandardMaterial({color:0x291618,flatShading:true}),130)
 chunks.frustumCulled=false;root.add(chunks)
 const tmp=new T.Object3D()
 const arc=new T.CatmullRomCurve3(trace.map(s=>s.tip))
 const hand=new T.CatmullRomCurve3(trace.map(s=>s.g))
 const blade=(f,t,power)=>{
  strip(50,-f*.03,u=>{
   const time=Math.max(0,f-t*(1-u))/(trace.length-1)
   const h=hand.getPoint(time),p=arc.getPoint(time)
   const v=p.clone().sub(h)
   return [p.addScaledVector(v,-.25),v.multiplyScalar(.43),power*u**2]
  },.47)
 }
 function orbit(c,a,r,tilt){
  const x=Math.sin(a)*r,y=Math.cos(a)*r
  return c.clone().add(V(tilt*x-.09*y,y,.982*x-.139*y))
 }
 function wheel(c,r,front,sweep,width,energy,tilt,k){
  strip(110,k,u=>{
   const a=front-sweep*(1-u)
   const p=orbit(c,a,r*(1+.021*Math.sin(a*5+k)),tilt)
   const w=width*(.68+.32*u)
   const span=p.clone().sub(c).setLength(w)
   return [p,span,energy*ease(0,.15,u)*(.27+.59*u**3+.72*bell(u-.934,.069))]
  })
  for(let i=0;i<5;i++){
   let prev
   for(let j=0;j<=53;j++){
    const u=j/53,a=front-sweep*(1-u)+.42*signed(i+71)
    const b=r+width*(.68*signed(i*11)+.135*Math.sin(4*a+i+k*.29))
    const p=orbit(c,a,b,tilt)
    if(prev)line(prev,p,.006+.013*random(i),energy*(.29+random(i+14))*Math.sin(u*Math.PI),i%2?fire:gold)
    prev=p
   }
  }
 }
 // Shredded burning edges. Phase is local to the moving arc, not the screen.
 function tongues(c,r,front,dir,power,tilt,f){
  for(let i=0;i<47;i++){
   const lag=random(i+8)**1.55
   const a=front-dir*lag*2.67
   const offset=.24*signed(i+29)
   const curl=.14+.36*random(i+54)
   const w=.07+.18*random(i+9)
   const phase=i*7+f*.39
   strip(13,7*i,u=>{
    const angle=a-dir*curl*u
    const rad=r+offset+u*(.21*Math.sin(phase+5*u)+.24*signed(i+77))
    const p=orbit(c,angle,rad,tilt)
    p.y+=u*u*.22
    const span=p.clone().sub(c).setLength(w*(1.08-u))
    return [p,span,power*(1-.75*lag)*(.36+.26*Math.cos(phase))*Math.sin(Math.PI*u)]
   },1.73)
  }
 }
 function dust(f){
  let start=0,wake=0
  for(let i=0;i<59;i++){
   const u=random(i+35)
   const t=(f-3-u*6)/63
   if(.01<t&&t<.97){start++;smoke(V(.33*signed(i),.05+t*(.22+u),1.1-u*3.1),(.38+random(i+13))*(.54+t),.47*band(t,0,.14,.39,1),i+t)}
  }
  for(let i=0;i<111;i++){
   const born=33+Math.floor(random(i+9)*35)
   const age=(f-born)/29
   if(age<=.01||age>=.97)continue
   wake++
   const p=orbit(trace[born].root,tau*random(i+7),1.21,-.26).addScaledVector(noise(i),age*.61)
   smoke(p,.74+age,.66*band(age,0,.1,.33,1),i+age)
  }
  for(let i=0;i<172;i++){
   const t=(f-69-random(i)*9)/53
   if(t<0||t>1)continue
   const r=(1.2+random(i+66)*2.45)*(1-(1-t)**7)
   const p=ring(hit,r,i*2.4,.2+t*random(i+100)*3.8)
   smoke(p,(.61+random(i+93))*(.81+t*1.9),.174*band(t,0,.17,.24,1),i+t*signed(i+1)*3)
  }
  let i=0
  for(const obj of root.children)if(obj.isSprite&&obj.renderOrder===2&&obj.visible){
   obj.material.color.setHex(i>=start&&i<start+wake?0x321e1e:0xb29f95)
   i++
  }
 }
 function launch(f){
  const start=band(f,0,1,8,15)
  if(start){
   const c=V(.03,1.02,-1.69)
   const front=1.89-3.85*ease(-4,12,f)
   wheel(c,1.73,front,-Math.min(3.89,.65+f*.48),.66,start,-.13,21)
   tongues(c,1.73,front,-1,start,-.13,f)
   const p=orbit(c,front+.14,1.73,-.13)
   halo(p,1.43,start*1.06,gold)
   sparks(f,1,source,318,2.6,23,34,V(.01,0,-.17),1.18)
   halo(source,6.36,start*1.44,fire,.52)
   for(let i=0;i<12;i++){
    const d=V(signed(i)*.52,.35+random(i)*1.22,.49+random(i+5)*.72)
    strip(17,i*37,u=>{
     const p=source.clone().addScaledVector(d,u*ease(0,7,f))
     p.y+=.12*Math.sin(u*3.1)
     return [p,V(.05,0,.23).multiplyScalar(1-u),start*(1-u)*.91]
    })
   }
   strip(50,58,u=>{
    const a=2.07-1.71*u
    const q=V(.04,1,-1.96)
    const p=orbit(q,a,2.77,-.12)
    const s=p.clone().sub(q).setLength(.64*(1.03-u**3))
    return [p,s,start*1.15*ease(.0,.24,u)*ease(.0,.4,f*.23-u)]
   })
  }
  const charge=band(f,5,12,32,39)
  if(charge>0){
   const wake=band(f,8,11,13,19)
   if(wake)wheel(trace[f].root,1.18,-4.2*ease(8,19,f)-.84,-3.3,.39,wake*.63,-.03,8)
   const c=trace[f].g
   halo(c,2.28,charge*1.05,fire)
   sparks(f,13,c,58,1.1,23,510,V(0,.4,-.6))
   for(let i=0;i<35;i++){
    const t=(f+random(i)*12)%12/12
    const d=noise(i+11);d.y=Math.abs(d.y)
    const p=c.clone().addScaledVector(d,t*.94)
    line(p,p.clone().addScaledVector(d,t*.34),.017,charge*(1-t)*2.6,gold)
   }
  }
 }
 function spin(f){
  const energy=band(f,30,34,67,75)
  if(!energy)return
  const front=(f-41)*.404+.31+2.63*ease(46,67,f)
  const radius=1.47-.21*ease(41,56,f)
  const c=trace[Math.min(66,f)].root.clone();c.y=Math.max(1.44,c.y-.21);c.z-=.32*ease(40,60,f)+.44*ease(61,67,f)
  const tilt=-.058-.17*Math.sin(f*.35)
  const run=ease(31,35,f)
  const power=(.66+.36*ease(37,44,f)+.19*bell(f-52,2.7)+.2*bell(f-60,2.6))*energy
  wheel(c,radius*(.63+.37*run),front,tau*(.21+.89*run),.59,power,tilt,11)
  tongues(c,radius,front,1,power,tilt,f)
  wheel(c,radius*.79,front+.31,5.9*run,.27,power*.53,tilt+.12,21)
  const head=orbit(c,front-.29,radius,tilt)
  halo(head,2.07,power*1.41,gold)
  halo(c,5.61,power*.36,fire)
  for(let i=1;i<=2;i++){
   const g=Math.min(66,f-i*5-2)
   const echo=band(g,31,37,63,70)*energy
   if(echo)wheel(trace[g].root,radius+.08*i,front-1.34*i,tau*.86,.44,echo*(i===1?.36:.142),tilt-.04*i,61+i)
  }
  for(let i=0;i<530;i++){
   const b=32+Math.floor(random(i+37)*35),t=(f-b)/22
   if(t<0||t>1)continue
   const a=(b-41)*.404+2.63*ease(46,67,b)+signed(i)*.73,r=1.39+signed(i+77)*.27
   const p=orbit(trace[b].root,a+t*.66,r+t*.47,-.27)
   const v=noise(i).add(V(0,-t,-.3))
   p.addScaledVector(v,t*.79)
   line(p,p.clone().addScaledVector(v,.098),.013+.016*random(i),energy*(1-t)*3.1,gold)
  }
 }

 function impact(f,camera){
  if(f<68)return
  const core=band(f,67,72,78,84)
  const shock=band(f,67,69,78,86)
  const flash=bell(f-68,1.52)
  const lift=band(f,70,74,79,84)
  const fireball=hit.clone().add(V(0,.52,0))
  // Lift the arc off the point of contact after the first two frames.
  // The optical sprites are depth-independent, so their centres add up.
  halo(hit,1.51,flash*1.9+core*.16,[.913,.974,1])
  halo(hit,8.1,flash*.22+shock*.12,fire,.63)
  halo(fireball,4.7,core*.09,gold)
  halo(hit,7.8,flash*1.61+core*.32,[1,.68,.29],.024)
  halo(hit,3.56,flash*1.37,flare,1.34)
  const burst=band(f,68,72,72,77)
  halo(hit,8.91,burst*.12,flare,.91)
  halo(hit,10.17,band(f,76,79,82,86)*.14,gold,.67)
  halo(fireball,10.55,band(f,67,71,79,92)*.06,fire)
  halo(hit,12.1,band(f,82,86,90,107)*.345,fire,.7)
  if(shock){
   // Spokes fan out from the blade dent and fragment into low skimming flames.
   for(let i=0;i<42;i++){
    const a=i*2.4,r=(2.21+1.77*random(i))*ease(67,73+random(i+7)*6,f)
    if(r<.08)continue
    strip(21,i*19,u=>{
     const p=ring(hit,r*u,a+.15*u,.12+u*(.19+.41*random(i+1)))
     const axis=V(-Math.sin(a),.25,Math.cos(a))
     return [p,axis.multiplyScalar(.32*(1.22-u)),shock*(.4+.3*Math.sin(22*u+i))*Math.sin(3.14*u)]
    })
   }
   for(let i=0;i<3;i++){
    const radius=(.63+3.1*ease(67,84,f))*(.64+.22*i)
    strip(135,i*37,u=>{
     const a=u*tau
     const p=ring(hit,radius*(1+.042*Math.sin(a*9+i)),a,.07+.16*Math.sin(a*11+i)**2)
     return [p,p.clone().sub(hit).setLength(.58),shock*(.22+.21*Math.cos(11*a+i))]
    })
   }
   const tip=hit.clone();tip.y=1+4.94*ease(70,77,f)
   if(lift){
    strip(40,82,u=>[hit.clone().lerp(tip,u),V(0,0,.25*(1.15-u)),lift*2.37*(1-u**4)],.27)
    line(hit,tip,.044,2.4*lift,flare)
    for(let i=0;i<8;i++){
     const a=ring(hit,.042*i,2.4*i)
     const b=a.clone();b.y=tip.y*(.48+random(i)*.5)
     line(a,b,.026,.78*lift,fire)
    }
   }
  }
  for(let i=0;i<49;i++){
   const t=(f-67.95-random(i+2)**2*5)/22
   if(t<=0||t>=1)continue
   const a=i*2.4,r=(1.24+random(i+3)*3.5),h=.18+random(i+8)**2*4.62
   const v=V(r*Math.cos(a),h,r*Math.sin(a))
   const axis=v.clone().cross(camera.position.clone().sub(hit)).normalize()
   const length=1-(1-t)**5
   const pwr=band(t,0,.12,.52,1)
   strip(37,i*11,u=>{
    const s=(u*(1-t**3)+t**3)*length
    const p=hit.clone().addScaledVector(v,s).addScaledVector(axis,.15*Math.sin(i+s*4.6)*s)
    p.y+=s*(1-s)*.8
    return [p,axis.clone().multiplyScalar((.12+.31*random(i+59))*(1.14-u*u)),ease(.14,.53,s)*pwr*(1.24-u)*(.29+random(i+6))*(.66+.51*Math.sin(41*u+i))]
   })
  }
  sparks(f,68,hit,268,4.9,32,45,V(),1.09)
  sparks(f,73,hit,197,3.1,38,361,V(),1.32)
  for(let i=0;i<73;i++){
   const t=(f-68-random(i+6)*9)/36
   if(t<0||t>1)continue
   const r=(2.18+random(i)*4.04)*(1-(1-t)**3)
   const p=ring(hit,r,i*2.4,t*(8.8+random(i+8)*6)-t*t*10.5)
   if(p.y<0)continue
   const b=band(t,0,.13,.43,1)*random(i+1)
   halo(p,.49,b*.93,fire)
   halo(p,.15,b*3.1,flare)
  }
 }
 function after(f){
  chunks.count=0
  if(f<68)return
  for(let i=0;i<130;i++){
   const age=Math.max(0,f-68-random(i)*6)
   const t=Math.min(1,age/(13+random(i+5)*41))
   const p=ring(hit,(.57+random(i+6)*2.86)*(1-(1-t)**2),i*2.4,t*(1-t)*(.74+random(i+17)*7))
   const size=(.018+.088*random(i+93)**3)*band(f,68,73,170,242)
   tmp.position.copy(p);tmp.position.y+=size*.13-.033
   tmp.rotation.set(i+t*12,i+t*6,8*t)
   tmp.scale.set(size,.57*size,size*1.36)
   tmp.updateMatrix()
   chunks.setMatrixAt(chunks.count++,tmp.matrix)
  }
  chunks.instanceMatrix.needsUpdate=true
  const coal=band(f,73,85,118,198)
  const c=trace[f].g
  halo(c,1.79,coal*.81,fire)
  halo(hit,5.8,band(f,82,89,96,116)*.72,fire,.65)
  for(let i=0;i<784;i++){
   const t=(f-70-random(i+53)**1.64*118)/(11+random(i)*31)
   if(t<0||t>=1)continue
   const a=i*2.4+t*.89
   const p=ring(hit,(.22+1.87*random(i+2))*(1-.33*t),a,t*(.19+1.68*random(i+9)))
   const end=p.clone().add(V(-Math.sin(a)*.041,.014+random(i+63)*.06,Math.cos(a)*.041))
   line(p,end,.011+random(i+22)*.012,(1-t)*coal*2.07,gold)
  }
  if(coal){
   for(let i=0;i<34;i++){
    const p=i<8?c:ring(hit,1.76*random(i+37),i*2.4)
    const d=V(signed(i)*.21,.21+random(i+9)*.55,signed(i+4)*.21)
    strip(14,11*i,u=>{
     const q=p.clone().addScaledVector(d,u)
     q.z+=u*.078*Math.sin(i+f*.29+u*7)
     return [q,V(0,0,.21*(1-u*.8)),coal*(1-u)*(.46+.25*Math.sin(i+f*.31))]
    })
   }
  }
 }
 return (f,on,camera)=>{
  uniforms.time.value=on?f:-1
  root.visible=on
  if(!on)return
  pool.begin();sheets.begin(f)
  dust(f)
  launch(f);spin(f);impact(f,camera);after(f)
  const sword=band(f,0,2,12,21)+band(f,30,33,69,75)+.23*band(f,69,75,123,166)
  const {g,tip}=trace[f]
  if(sword>0){
   blade(f,5.6,sword*(f<12?.55:.97))
   line(g,tip,.037,sword*2.9,gold)
   halo(tip,1.05,sword*.81,fire)
  }
  flame.position.copy(f<68?tip:hit);flame.position.y+=.39
  flame.intensity=sword*1.8+band(f,67,70,80,93)*4.2+band(f,70,82,132,198)*1.6
  sheets.end();pool.end()
 }
}
