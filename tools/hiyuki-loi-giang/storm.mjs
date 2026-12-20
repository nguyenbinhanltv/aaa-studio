import * as T from 'three'
const V=(...a)=>new T.Vector3(...a),tau=Math.PI*2
const sat=x=>Math.min(1,Math.max(0,x))
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const gate=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t))
const bell=(x,w)=>Math.exp(-(x*x)/(w*w))
const rand=i=>{const x=Math.sin(127.1*i+428.2)*43758.5453;return x-Math.floor(x)}
const jitter=i=>rand(i)*2-1
const vec=i=>V(jitter(i),jitter(i+4.2),jitter(i-3.6))
const circle=(p,r,a,y=0)=>p.clone().add(V(Math.cos(a)*r,y,Math.sin(a)*r))
const add={depthWrite:false,transparent:true,blending:T.AdditiveBlending}
const hot=[.75,.89,1],ice=[.115,.107,1],indigo=[.106,.034,1]

// A single dynamic batch. Segment widths are in metres and face the current camera.
function filaments(root){
 const count=12000
 const geo=new T.BufferGeometry()
 const attributes={}
 for(const [name,n] of Object.entries({position:3,to:3,hue:3,shape:3})){
  const attr=new T.BufferAttribute(new Float32Array(4*count*n),n).setUsage(T.DynamicDrawUsage)
  geo.setAttribute(name,attr);attributes[name]=attr
 }
 const indices=[]
 for(let i=0;i<4*count;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3)
 geo.setIndex(indices)
 const mat=new T.ShaderMaterial({...add,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`attribute vec3 hue,to,shape;varying vec3 c;varying vec2 coord;
  void main(){
   vec3 d=to-position;vec3 axis=normalize(d);
   vec3 normal=normalize(cross(axis,cameraPosition-modelMatrix[3].xyz-position));
   vec3 pos=mix(position,to,shape.x)+normal*shape.y*shape.z*3.8+axis*(shape.x-.5)*.56*min(length(d),shape.z*4.);
   coord=vec2(2.*shape.x-1.,shape.y);c=hue;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`,
  fragmentShader:`varying vec3 c;varying vec2 coord;
   void main(){
    float x=abs(coord.x),y=abs(coord.y);
    float r=y*(1.+1.8*x*x*x*x);
    float thin=exp(-r*r*96.);
    float glow=exp(-r*4.9);
    float end=1.-smoothstep(.69,1.,x);
    vec3 core=c*.47+vec3(.32,.41,.89)*c.b;
    gl_FragColor=vec4((core*thin*1.7+c*glow*.61)*end,1.);
   }`
 })
 const mesh=new T.Mesh(geo,mat)
 mesh.frustumCulled=false;mesh.renderOrder=6;root.add(mesh)
 let n=0
 function segment(a,b,width,power,color=ice){
  if(width<=.0001||power<.005||a.distanceToSquared(b)<1e-10)return
  if(n>=count*4)throw Error('filament capacity')
  for(let j=0;j<4;j++,n++){
   attributes.position.setXYZ(n,a.x,a.y,a.z)
   attributes.to.setXYZ(n,b.x,b.y,b.z)
   attributes.hue.setXYZ(n,color[0]*power,color[1]*power,color[2]*power)
   attributes.shape.setXYZ(n,j>>1,j%2?1:-1,width)
  }
 }
 return {segment,begin(){n=0},end(){
  for(const a of Object.values(attributes)){
   a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true
  }
  geo.setDrawRange(0,n*1.5)
 }}
}

// Procedural density tile for rolling charcoal smoke and soft light sprites.
function texture(smoke){
 const n=192,pixels=new Uint8Array(n*n*4)
 const noise=(x,y)=>{
  const k=Math.floor(x)+Math.floor(y)*117,u=ease(0,1,x%1),v=ease(0,1,y%1)
  return T.MathUtils.lerp(T.MathUtils.lerp(rand(k),rand(k+1),u),T.MathUtils.lerp(rand(k+117),rand(k+118),u),v)
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,u=x/n,v=y/n,r=Math.hypot(u-.5,v-.5)*2
  let a=Math.exp(-r*r*6)*(1-ease(.74,1,r))
  if(smoke){
   let density=0
   for(let s=3;s<=96;s*=2)density+=(noise(u*s,v*s)-.5)*Math.pow(3/s,.63)
   a=sat((1-r*1.18+density*.76)*1.4)*(1-ease(.56,1,r))
  }
  pixels.set([255,255,255,Math.round(a*255)],i)
 }
 const t=new T.DataTexture(pixels,n,n)
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}

export function effectsPool(scene, ice, hot){
 const root=new T.Group()
 scene.add(root)
 const batch=filaments(root),line=batch.segment
 const soft=texture(false),smudge=texture(true)
 const lights=[],mist=[]
 let li,mi
 function halo(p,size,alpha,color=ice,ratio=1){
  if(alpha<.002)return
  if(!lights[li]){
   const s=new T.Sprite(new T.SpriteMaterial({...add,map:soft,depthTest:false}))
   s.renderOrder=7;root.add(s);lights.push(s)
  }
  const s=lights[li++];s.visible=true;s.position.copy(p)
  s.scale.set(size,size*ratio,1)
  s.material.color.setRGB(...color).multiplyScalar(alpha)
 }
 function smoke(p,size,alpha,angle){
  if(alpha<.002)return
  if(!mist[mi]){
   const s=new T.Sprite(new T.SpriteMaterial({depthWrite:false,transparent:true,map:smudge,color:0x090826}))
   // Fade the bottom of each billow before its billboard intersects the ground.
   s.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float above;\n'+shader.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;',
      'above = dot(mvPosition.xyz,viewMatrix[1].xyz)+cameraPosition.y;gl_Position = projectionMatrix * mvPosition;')
    shader.fragmentShader='varying float above;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= smoothstep(0.,.23,above);\n#include <opaque_fragment>')
   }
   s.renderOrder=2;root.add(s);mist.push(s)
  }
  const s=mist[mi++];s.visible=true;s.position.copy(p)
  s.material.rotation=angle;s.material.opacity=alpha;s.scale.setScalar(size)
 }
 // Multi-scale displacement is zero at endpoints so forks never detach.
 function bolt(a,b,w,power,seed,rough=.12,forks=0){
  if(power<.015)return
  const length=a.distanceTo(b)
  const num=Math.max(7,Math.ceil(length*13))
  let prev=a
  for(let i=1;i<=num;i++){
   const u=i/num
   let p=a.clone().lerp(b,u)
   for(let j=1;j<=32;j*=2){
    const t=u*j,k=seed+j*71+Math.floor(t)*11
    const off=vec(k).lerp(vec(k+11),t%1)
    p.addScaledVector(off,rough*length/Math.pow(j,.53)*Math.sin(Math.PI*u))
   }
   const strength=.49+.66*rand(i+seed)
   line(prev,p,w*(.55+.75*rand(i+seed+14)),power*strength*.79,ice)
   if(forks>0&&i<num*.83&&rand(i*3+seed)<forks/num){
    const end=p.clone().lerp(b,.25).addScaledVector(vec(i*19+seed),length*.21)
    end.y=Math.max(.01,end.y)
    bolt(p,end,w*.39,power*.53,seed+i*4,.21)
   }
   prev=p
  }
 }
 function sparks(f,start,p,num,radius,duration,seed,axis=V(),height=1){
  const t=f-start
  if(t<0||t>duration)return
  for(let i=0;i<num;i++){
   const k=i*32+seed,u=(t-rand(k)*3)/duration
   if(u<=0||u>=1)continue
   const v=vec(k+1).add(axis);v.y=Math.abs(v.y)*height
   v.multiplyScalar(radius*(.3+rand(k+2)*.87))
   const q=p.clone().addScaledVector(v,1-(1-u)**2)
   q.y-=u*u*duration*.056
   if(q.y<0)continue
   const end=q.clone().addScaledVector(v,-(.016+.143*rand(k+3)**3)*(1-u))
   end.y+=.09*u
   line(end,q,(.005+.026*rand(k+7))*(1-.5*u),(.4+rand(k+5)*2.8)*(1-u)**1.5,hot)
  }
 }
 function smokeRing(f,start,center,radius,duration,n,height){
  for(let i=0;i<n;i++){
   const t=(f-start-rand(i)*6)/duration
   if(t<=0||t>1)continue
   const a=tau*i/n
   const r=radius*(.3+.44*rand(i+27)+.57*(1-(1-t)**3))
   const p=circle(center,r,a,.14+t*height*rand(i+41))
   smoke(p,(.4+rand(i+4))*(.47+t*1.64),.65*gate(t,0,.17,.28,1),a+1.9*t*jitter(i))
  }
 }
 return {root, line, halo, smoke, bolt, sparks, smokeRing,
  begin(){li=mi=0;batch.begin()},
  end(){
   for(let i=li;i<lights.length;i++)lights[i].visible=false
   for(let i=mi;i<mist.length;i++)mist[i].visible=false
   batch.end()
  }}
}

export function create(scene,trace,uniform){
 const pool=effectsPool(scene,ice,hot)
 const {root,line,halo,smokeRing,bolt,sparks}=pool
 const bladeCurve=new T.CatmullRomCurve3(trace.map(p=>p.tip))
 const lamp=new T.PointLight(0x6657ff,0,5.5,1.7)
 root.add(lamp)
 const ground=V(0,.017,0)
 const impact=trace[231].tip.clone()
 impact.y=.03
 const strike=impact.clone().add(V(-.63,0,1.02))
 uniform.strike.value.copy(strike)
 // Debris follows ballistic paths, settles and dissolves into the floor mark.
 const debris=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({
  color:0x29273f,roughness:.83,flatShading:true}),180)
 debris.frustumCulled=false;debris.castShadow=true
 root.add(debris)
 const obj=new T.Object3D()
 function stones(f){
  let n=0
  for(let i=0;i<180;i++){
   const k=i*37,t=(f-232-rand(k)*9)/60
   if(t<0)continue
   const fixed=i<53
   const size=(fixed?.1:.021)+rand(k+1)**3*(fixed?.235:.109)
   const age=t/(.34+rand(k+3)*.78)
   const u=sat(age)
   const freeze=fixed?ease(0,.138,t):u
   const angle=i*2.4
   const r=fixed?.18+rand(k+4)*1.25:(.62+rand(k+4)*2.66)*(1-(1-freeze)**2)
   const y=fixed?-.07:4.905*(.34+rand(k+3)*.78)**2*u*(1-u)
   const scale=size*gate(t,0,.09,fixed?.76:.52,1.3+rand(k+14)*1.25)
   if(scale<.001)continue
   obj.position.copy(circle(strike,r,angle,y+scale*.23))
   obj.rotation.set(jitter(k+2)+u*7,angle+u*4,u*9)
   obj.scale.set(scale*1.38,scale*(fixed?.64:1),scale*.79)
   obj.updateMatrix();debris.setMatrixAt(n++,obj.matrix)
  }
  debris.count=n;debris.instanceMatrix.needsUpdate=true
 }
 return (f,on,wide)=>{
  uniform.glint.value.set(0,0,0,0)
  root.visible=on
  uniform.flux.value=uniform.crater.value=0
  if(!on)return
  pool.begin()
  const {g,tip,root:hip}=trace[f]
  const floor=hip.clone();floor.y=.025
  const phase=Math.floor(f/3)
  const charge=gate(f,24,37,48,66), opening=bell(f-46,3.1)
  const sweep=gate(f,140,153,166,178),lift=gate(f,180,193,207,221)
  const flash=bell(f-215,3.5)
  // Preserve the double flare and weaker aftershock measured in the source.
  const slam=bell(f-238,1.66)+.49*bell(f-235,1.42)+.24*bell(f-241.5,1.46)
  const tail=gate(f,239,244,246,254)*(.79+.21*Math.sin(f*1.19))
  const jump=trace[187].root.clone();jump.y=.04
  const late=gate(f,228,231,243,258)
  const residual=gate(f,236,246,288,355)
  // Reflected slash on the rough floor, then the double reflection under the column.
  const reflection = uniform.glint.value
  if(f<140)reflection.set(0,1.3,wide?4.25:1.86,(wide?1.42:.41)*gate(f,90,91,91.1,99))
  else if(f<180)reflection.set(0,3.51,1.52,(wide?.96:.43)*sweep)
  else if(f<222)reflection.set(0,2.49,1.5,.18*lift)
  else reflection.set(strike.x,strike.z,1.08,(wide?.53:.29)*late+.05*slam)
  const hold=gate(f,27,41,216,222)+gate(f,226,229,239,249)
  lamp.position.copy(f<226?g:strike).add(V(-.35,.24,.18))
  lamp.intensity=hold*1.09+opening*6+lift*2+flash*4+late*4+slam*21+residual
  uniform.flux.value=late*.36+slam*2+.14*residual
  uniform.crater.value=gate(f,231,239,374,455)

  // Conducting blade, tip afterimage and short fan generated from actual grip samples.
  line(g,tip,.021,.71*hold)
  halo(tip,.47,.52*hold)
  for(const hit of [39,91,105,113,130,153,162,188,230,281]){
   if(f<hit-5||f>hit+11)continue
   for(let j=0;j<8;j++){
    const k=f-j
    const a=trace[k],b=trace[k-1]
    const e=gate(k,hit-6,hit-2,hit+1,hit+5)*Math.exp(-j*.41)
    if(!e)continue
    let prev=b.tip
    for(let sub=1;sub<=5;sub++){
     const next=bladeCurve.getPoint((k-1+sub/5)/(trace.length-1))
     line(prev,next,.031,e*1.53);prev=next
    }
    for(let h=0;h<12;h++){
     const r=.21+.065*h
     line(a.g.clone().lerp(a.tip,r),b.g.clone().lerp(b.tip,r),.071,e*(.022+.006*h),ice)
    }
   }
  }
  // Electrical priming across the floor, then a compact discharge at the body.
  if(charge>0){
   for(let i=0;i<10;i++){
    const v=circle(ground,(1.42+rand(i)*1.9)*gate(f,25,38,43,61),i*2.39)
    bolt(ground,v,.022,charge*1.3,phase*42+i,.075,2)
    halo(v,1.14,.52*charge,ice,.3)
    if(i<6)bolt(hip,circle(hip,1+rand(i),i*2.4,jitter(i+7)*1.92),.025,opening*2.1,i*11+phase,.21,3)
   }
   halo(floor,4.3,.6*charge,ice,.31)
   halo(hip,wide?6.7:4.4,opening*.97,hot);halo(hip,wide?4.8:2.9,opening*.68)
   halo(hip,1.5,.24*charge)
  }
  sparks(f,42,ground,132,2.71,23,38,V(),1.25)
  // Long separate cuts cross the camera plane, distinct from the small blade sweep.
  function slash(frame,a,b,width=1){
   const e=gate(f,frame-3,frame,frame+1,frame+10)
   if(!e)return
   const end=a.clone().lerp(b,ease(frame-3,frame+1,f))
   const start=a.clone().lerp(b,.65*ease(frame+1,frame+10,f))
   for(let i=0;i<10;i++){
    const p=vec(i*14+frame).multiplyScalar(.12)
    const u=i===0?0:rand(i)*.74
    line(start.clone().lerp(end,u).addScaledVector(p,i?1:0),
     start.clone().lerp(end,i?.74+.26*rand(i+1):1).addScaledVector(p,i?.35:0),
     width*(i?.006+.011*rand(i):.029),e*(i?.34:1.8),i%3?ice:hot)
   }
   halo(start.clone().lerp(end,.58),3.6,.47*e,ice,.34)
  }
  slash(91,V(-.14,.035,-.91),V(.02,2.58,4.75))
  slash(105,V(-.31,2.91,.23),V(-.15,.029,3.91),.7)
  const corner=V(0,3.22,.58),far=V(-.09,.09,3.96)
  const arc=gate(f,103,110,118,135)
  bolt(corner,far,.049,arc*2.3,phase*13,.09,4)
  bolt(corner,tip,.023,arc*1.4,phase*18,.12,2)
  const vertical=bell(f-119,4.1)
  halo(V(.13,2.75,.62),wide?1.91:1.14,vertical*.74,indigo,13)
  halo(hip,2.98,bell(f-130,6)*.63,ice)
  sparks(f,90,V(0,.67,.91),55,1.86,17,7,V(0,0,1.06))
  sparks(f,108,far,63,1.6,33,57,V(0,0,-.92),1.26)
  smokeRing(f,144,V(0,0,2.04),2.33,49,31,.63)
  const high=V(.23,2.81,.33),elbow=V(-.16,1.92,3.74),knee=V(-.38,.6,3.99)
  bolt(V(0,.54,.96),high,.025,sweep*1.7,phase,.12,3)
  bolt(high,elbow,.054,sweep*2.1,phase*5,.073,5)
  bolt(elbow,knee,.039,sweep*1.9,phase*9,.13,3)
  for(let i=0;i<3;i++){
   bolt(high,elbow,.015,sweep*1.2,i+phase*19,.16)
   bolt(knee,V(.11,.19,-.98),.026,sweep*ease(154,161,f),phase+i*2,.084,3)
  }
  slash(154,V(-.51,.02,2.91),V(-.52,1.81,4.97))
  slash(162,V(-.18,1.13,-.86),V(-.18,.16,4.97),1.34)
  sparks(f,157,knee,173,2.57,22,7,V(0,0,-.12))
  halo(knee,3.1,1.31*bell(f-162,4),ice)

  // Four ground anchors send current to the raised sword. The fifth fork leaves frame.
  smokeRing(f,184,jump,.68,46,18,1.85)
  if(lift>0){
   const sky=g.clone().lerp(tip,.31)
   for(let i=0;i<4;i++){
    const foot=circle(jump,2.62+.43*rand(i),i*1.61+.32)
    const mid=foot.clone().lerp(sky,.54).add(V(jitter(i)*.52,.43,jitter(i+2)*.32))
    const e=lift*(.48+.56*rand(i+phase))
    bolt(foot,mid,.031,e*1.62,i*17+phase,.16,3)
    bolt(mid,sky,.046,e*1.57,i*18+phase,.23,7)
    halo(foot,2.3,e*1.53,ice,.18)
    halo(foot,1.19,e*2.3,hot,.086)
    halo(mid,1.54,e*.31)
    sparks(f,186+i*4,foot,18,.48,19,i)
   }
   bolt(sky,V(.34,7,5.93),.038,lift*1.4,phase*31,.22,5)
   bolt(sky,jump,.024,lift,phase*8,.19,6)
   for(let j=0;j<7;j++){
    const kink=circle(sky,.82+rand(j),j*2.39,-.52+rand(j+2)*1.12)
    bolt(sky,kink,.021,lift*.96,phase*47+j,.31,5)
    bolt(kink,circle(floor,.77+rand(j)*.94,j*2.39,.34),.011,lift*.76,phase*31+j,.22,4)
   }
   halo(hip,2.36,lift*.36)
   halo(sky,wide?2.48:1.78,flash*1.68,hot)
   halo(sky,wide?8.55:5.2,flash*.39,ice)
   halo(sky,16,flash*1.15,ice,.009)
   halo(sky,9,flash*.46,ice,.054)
   for(let i=0;i<8;i++){
    const a=i*tau/8+.44
    line(sky,sky.clone().add(V(0,Math.sin(a),Math.cos(a)).multiplyScalar(.55+rand(i)*1.39)),.026,flash*2.25,hot)
   }
  }
  sparks(f,198,jump,57,1.44,25,12,V(),2.03)
  if(f>=220&&f<232){
   for(let i=0;i<17;i++){
    const start=hip.clone().addScaledVector(vec(i),.33)
    line(start,start.clone().add(V(.03,1.18+rand(i),-.29)),.027,.38*bell(f-225,3))
   }
  }

  const fall=gate(f,225,230,231,237)
  if(fall>0){
   const curve=new T.CatmullRomCurve3([V(0,1.24,2.05),V(0,2.81,2.11),V(0,3.11,3.1),V(0,2.49,4.21),strike])
   for(let j=0;j<5;j++){
    let last=curve.getPoint(0)
    for(let i=1;i<=42;i++){
     const p=curve.getPoint(i/42)
     p.addScaledVector(vec(j*113+i),j?.034:.005)
     const k=i/42
     const width=.008+.025*Math.sin(k*Math.PI)
     const alpha=fall*gate(k,0,.28,.74,1)*(1-ease(ease(225,231,f),ease(225,231,f)+.16,k))
     line(last,p,width,alpha*(j?.12:.86),hot)
     last=p
    }
   }
  }
  halo(impact,1.51,1.32*bell(f-231,1.7),hot,.39)
  sparks(f,230,impact,38,1.39,12,92)
  if(late>0||residual>0){
   const crown=strike.clone().add(V(.22,8.6,.7))
   for(let i=0;i<3;i++){
    const a=crown.clone().addScaledVector(vec(i),1.51)
    const power=late*(i===0?1.94:.075+slam*.64)
    bolt(strike,a,(.055+slam*.066)*(i?.57:1),power,Math.floor(f/2)*61+i,.132,7)
   }
   halo(strike.clone().add(V(.23,2,0)),wide?4.34:3.05,late*.096+slam*.74,ice,4)
   halo(strike,3.5,late*.16+slam*.88,hot,.55)
   halo(strike,wide?17.5:11.32,slam*.52,hot,.62)
   halo(strike.clone().add(V(0,2.4,0)),wide?12.84:7.1,late*(wide?.36:.127)+tail*.095,ice,1.37)
   halo(strike.clone().add(V(0,3.87,0)),wide?6.38:3.71,tail*.61,indigo,2.73)
   for(let i=0;i<19;i++){
    const p=circle(strike,.93*rand(i+phase*3),i*8,rand(phase*102+i)*6.21)
    const q=p.clone().add(V(jitter(i)*.37,.39+rand(i+9)*1.32,jitter(i+71)*.3))
    bolt(p,q,.063,tail*2.83,phase*57+i,.102,1)
    halo(p,1.36,tail*.78,ice)
   }
   halo(strike.clone().add(V(0,2.09,0)),wide?6.44:4.52,slam*.49,hot,3.8)
   halo(strike,6.52,residual*.32,indigo,.48)
   for(let i=0;i<15;i++){
    const a=circle(strike,1.3+rand(i*13)*.95,i*2.4,.04)
    bolt(strike,a,.026,late*.47+residual*(.44+.56*Math.sin(i*3+f*.13)),phase*17+i,.114,2)
    if(i<4)bolt(a,circle(a,.42,i,.78+rand(i+phase)*.42),.016,residual*rand(i*37+phase)*1.48,phase*32+i,.32,2)
   }
  }
  // Shock front expands over the floor. Individual fractures flicker independently.
  if(f>=234&&f<264){
   const wave=gate(f,234,238,242,258)
   for(let j=0;j<6;j++){
    const r=(wide?1.35:1)*(2.65+1.21*ease(235,257,f))*(.46+.096*j)*ease(233,238,f)
    let last=circle(strike,r,0)
    for(let i=1;i<=128;i++){
     const p=circle(strike,r*(1+.043*jitter(i+phase+j*8)+.036*Math.sin(i*.51+j)+.033*Math.sin(i*1.29)),tau*i/128,.021)
     line(last,p,.032,wave*(.13+1.62*rand(i*13+j+phase)**2),ice)
     if(i%5===0)bolt(p,circle(strike,r*.78,tau*i/128+.06),.015,wave*.86,i*11+phase,.14)
     last=p
    }
   }
  }
  smokeRing(f,235,strike,1.38,74,34,1.35)
  sparks(f,236,strike,172,3.05,34,177,V(),1.1)
  sparks(f,245,strike,78,1.74,59,211,V(),2.9)
  if(residual>0)for(let j=0;j<65;j++){
   const u=((f+rand(j)*82)%82)/82
   const p=circle(strike,.35+rand(j)*.67,j+u*5,.2+4.4*u)
   line(p,p.clone().add(V(.014,.062,.036)),.014,residual*(1-u)*rand(j+phase)*2.31)
  }
  stones(f)
  pool.end()
 }
}
