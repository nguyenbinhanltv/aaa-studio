import * as T from 'three'
import {vert,quad,sky,surface,ribbon,composite} from './materials.mjs'
const {sin,cos,exp,PI,min,max,abs,sqrt}=Math,TAU=PI*2
export const tracks=[
 {id:'crystal-prism-slash',title:'Crystal Prism Slash',at:[0,18,39,75,111,155],names:['Ignition','Prism arc','Twirl','Dash','Orbit cuts','Shatter']},
 {id:'crimson-starburst-leap',title:'Crimson Starburst Leap',at:[0,24,52,89,96,143],names:['Ascent','Vortex','Leap','Ignition','Starburst','Afterglow']}
]
const S=(a,b,x)=>{let u=max(0,min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const gate=(a,b,c,d,x)=>S(a,b,x)*(1-S(c,d,x))
const mix=(x,y,k)=>x+(y-x)*k
export const focal=1180
// Artist control points in the source camera, with depth inferred along each ray.
function at(x,y,z){return [(x-640)*(1-z/focal),(360-y)*(1-z/focal),z]}
const world=p=>new T.Vector3(...p)
export function create(renderer){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(360/focal)*180/PI,16/9,1,16000)
 const target=new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const uniforms={}
 for(const [key,value] of Object.entries({frame:0,kind:0,pulse:0,zoom:0,star:new T.Vector2(),lens:1,picture:target.texture,glow:1}))uniforms[key]={value}
 function shader(vertexShader,fragmentShader,params={}){
  return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...uniforms},...params})
 }
 const square=new T.PlaneGeometry(2,2)
 const screen=new T.Mesh(square,shader(quad,composite,{depthTest:false,depthWrite:false}));screen.frustumCulled=false
 const clouds=new T.Mesh(square,shader(quad,sky,{depthTest:false,depthWrite:false}));clouds.frustumCulled=false;clouds.renderOrder=-5;scene.add(clouds)
 const stone=new T.Mesh(new T.PlaneGeometry(6400,6400),shader(vert,surface,{side:T.DoubleSide}))
 stone.rotation.x=-.98;stone.position.set(0,-155,0);scene.add(stone)
 const cliffGeo=new T.PlaneGeometry(1,1,130,160),cliff=new T.Mesh(cliffGeo,shader(vert,surface,{side:T.DoubleSide}))
 scene.add(cliff);cliff.frustumCulled=false
 let seed=773
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const points=Array.from({length:3700},()=>[rand(),rand(),rand(),rand(),rand(),rand()])
 const pool=[]
 let used=0
 // Dynamic 3D ribbons share topology. A faceted edge and independent thickness give side views volume.
 function strip(get,style,intensity,key){
   if(intensity<.001)return
   let mesh=pool[used]
   const N=96
   if(!mesh){
    const geo=new T.PlaneGeometry(1,1,N,2)
    const mat=shader(vert,ribbon,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
    for(const k of ['style','intensity','seed'])mat.uniforms[k]={value:0}
    mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;pool.push(mesh);scene.add(mesh)
   }
   used++;mesh.visible=true
   const u=mesh.material.uniforms
   u.style.value=style;u.intensity.value=intensity;u.seed.value=key
   const pos=mesh.geometry.attributes.position
   for(let j=0;j<=N;j++){
    let [x,y,z,dx,dy,dz]=get(j/N)
    for(let l=0;l<3;l++){
      let k=1-l
      pos.setXYZ(l*(N+1)+j,x+k*dx,y+k*dy,z+k*dz+(l===1?.24*Math.hypot(dx,dy):0))
    }
   }
   pos.needsUpdate=true
 }
 function dart(a,b,width,force,key,arc=0){
  let x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)+.001
  strip(q=>{
    let m=width*(.01+sin(q*PI)**1.32),w=arc*sin(q*PI)
    return [a[0]+q*x-y*w/l,a[1]+q*y+x*w/l,mix(a[2],b[2],q),-y*m/l,x*m/l,m*.64]
  },3,force,key)
 }
 function prism(f){
  const cut=gate(9,22,36,48,f),spin=gate(38,43,63,76,f),dash=gate(74,77,81,96,f)
  const blast=gate(105,110,149,156,f),finish=gate(153,156,165,185,f)
  uniforms.pulse.value=cutsum()
  function cutsum(){return .35*cut+.65*spin+dash+blast*(1.17+.48*exp(-abs(f-115)*.3))+finish*.66}
  let cx=mix(464,644,S(6,52,f)),cy=362+26*sin(f*.095)
  // Vertical slash. The leading tip reaches the ground at the end of the forward sweep.
  strip(q=>{
    const a=mix(2.68-1.63*S(34,46,f),2.65-3.53*S(12,28,f),q)
    let k=sin(PI*q)**.64*cut,w=54*k,r=301*cut
    let [x,y,z]=at(cx+36+r*cos(a),cy+44-r*sin(a),105*sin(a+.4))
    return [x,y,z,cos(a)*w,sin(a)*w,19*k]
  },0,cut*1.16,0)
  for(let j=0;j<7;j++){
    let zoff=j<3?j*23:-j*20
    let v=j<3?spin:spin*.22
    strip(q=>{
      let a=(f-40)*.238+q*(j<3?3.98:5.4)+j*2.071
      let w=sin(PI*q)**.6*(j===0?37:12),r=285+8*j
      const tilt=.41+.19*sin(f*.18+j)
      return [cx-640+r*cos(a),zoff+r*sin(a)*tilt+cos(a)*22,-r*sin(a)*.81,w*cos(a),w*(.64+sin(a)*tilt),-w*sin(a)]
    },1,v*(j===0?1:.69),j*.43)
  }
  for(let i=0;i<24&&dash>.001;i++){
    let [a,b,c,h]=points[i],x=280+630*S(73,84,f),y=312+(a-.5)*148,z=(b-.5)*233
    dart(at(x-570*c,y-117*c,z),at(x+230+200*h,y+88,z+67),1.8+7*b,dash*(.23+c),i,h*44-22)
  }
  let expand=.23+.85*S(105,116,f)+.17*S(144,154,f)
  // Planes of the five orbits intersect at the final strike, each with its own depth basis.
  const orbits=[[.39,692,85,23],[-.49,576,144,49],[-1.47,650,77,41],[-.77,473,197,25],[.93,287,90,18]]
  for(let [i,[angle,rx,ry,w]] of orbits.entries()){
    let turn=angle+.097*sin(f*.087+i)+.24*S(147,155,f)
    strip(q=>{
      let a=q*TAU+.023*f+i*.61,xx=rx*cos(a)*expand,yy=ry*sin(a)*expand
      const z=sin(a)*(150+i*43)
      const [x,y]=at(665+xx*cos(turn)-yy*sin(turn),402+xx*sin(turn)+yy*cos(turn),z)
      let thickness=w*(.6+.35*sin(a*2.+f*.08+i))*expand
      return [x,y,z,thickness*(-sin(turn)*sin(a)+cos(turn)*cos(a)),thickness*(-cos(turn)*sin(a)-sin(turn)*cos(a)),thickness*cos(a)]
    },2,blast*(.76+.17*sin(f*.077+i))*(i===4?.59:1.17),i*1.87)
  }
  for(let i=0;i<8;i++){
    let [a,b,c]=points[i]
    const ang=.27+.21*b
    dart(at(-68,126+a*94,-60),at(1410,140+a*94+1440*Math.tan(ang),130),2+10*c,blast*(.023+.55*exp(-abs(f-109)*.32)),i,77*c)
  }
  const beams=[[-.29,0],[.41,4],[-1.05,2],[1.57,10],[-.14,6],[1.33,8]]
  for(let [i,[a,delay]] of beams.entries()){
    let t=f-delay,m=gate(154,156,160,177,t),d=(i%2?1:-1)*(70+i*26+(t-156)*14)
    let norm=[-sin(a),cos(a)]
    let x=135+norm[0]*d,y=-70+norm[1]*d
    dart([x-1010*cos(a),y+1010*sin(a),-90],[x+1010*cos(a),y-1010*sin(a),233],1+6*exp(-abs(t-157)*.34),m*1.67,i)
  }
  return {cx,cy,cut,spin,dash,blast,finish}
 }
 function crimson(f){
  let zoom=gate(36,94,96,157,f),flare=gate(87,94,111,153,f)
  uniforms.zoom.value=zoom;uniforms.pulse.value=flare
  let cx=814-48*zoom-35*S(95,142,f)+35*S(144,185,f),cy=206+12*sin(f*.041)+36*zoom
  const pivot=at(cx,cy,-350),scale=1+.44*zoom
  const pos=cliffGeo.attributes.position
  for(let j=0;j<=160;j++)for(let i=0;i<=130;i++){
    let k=131*j+i,u=j/160,s=i/130-.5,b=points[k%points.length][0]
    let x=cx-294*u+(100+1260*u)*s+sin(u*11+f*.021)*u*36
    let y=cy+720*u+abs(s)*u*287+(b-.5)*31*sqrt(u)
    let z=-350+u*1210-abs(s)*210+49*b
    pos.setXYZ(k,...at(x,y,z))
  }
  pos.needsUpdate=true
  const life=1-.99*gate(87,94,131,157,f)
  for(let i=0;i<44;i++){
   let [a,b,c,h,k]=points[i]
   strip(q=>{
    let w=sin(PI*q)**.64*(31+94*b)*(i<20?1:.45)*(.72+zoom*.48)
    let r=(q**1.23*(640+670*h)+6)*scale
    let base=i*2.39996+f*.006
    let theta=base+(2.15+c*2.8)*exp(-q*5.1)+.133*sin(q*9+f*.083+k*9)
    let x=cos(theta)*r,y=sin(theta)*r*(.62+.32*a)
    let z=-350+q*(1110*b-141)+85*sin(theta+q*4.)
    let [px,py]=at(cx+x,cy+y,z)
    return [px,py,z,w*sin(theta),w*cos(theta),w*cos(3*q)*1.7]
   },0,life*(.15+.56*c)*(i<12?1.24:.39),i)
  }
  for(let i=0;i<9;i++){
    let [a,b,c]=points[i]
    strip(q=>{
     let ang=i*TAU/9+q*3.38-f*.041
     let r=(16+q*(180+270*b))*(.6+.62*S(5,39,f))
     let w=(21+39*a)*sin(q*PI),z=-350+97*cos(ang)
     const [x,y]=at(cx+r*cos(ang),cy-r*.72*sin(ang),z)
     return [x,y,z,w*cos(ang),w*sin(ang),w]
    },0,life*(.22+.47*c),i+2)
  }
  // The jump itself is represented by a curving streak and a rising glint.
  const leap=gate(39,54,123,158,f),q=S(40,101,f)
  let tip=at(mix(377,640,q)-63*S(106,150,f),mix(476,237,q)+101*S(99,147,f),155)
  dart(at(218,645,257),tip,4.4,leap*.76,3,48)
  dart([tip[0]-63,tip[1],tip[2]],[tip[0]+63,tip[1],tip[2]],1.8,leap*1.58,1)
  return {pivot,cx,cy,flare,zoom,tip}
 }
 const gems=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false,side:T.DoubleSide}),points.length)
 gems.frustumCulled=false;scene.add(gems)
 const m=new T.Object3D(),color=new T.Color()
 function particles(f,k,state){
   let count=0
   for(let i=0;i<points.length*settings.density;i++){
    const [a,b,c,s,h,g]=points[i];let x,y,z,size,angle=a*TAU+f*.013
    if(k===0){
     const finale=i%3===0
     const birth=finale?109+49*b:i%3===1?73+15*b:10+58*b
     const u=(f-birth)/(15+24*c)
     if(u<=0||u>=1)continue
     let r=(finale?102+661*h:260+59*h)+u*169
     if(i%3===1){x=181+735*a-u*160;y=194+220*a+s*98+u*43;z=150*c}
     else{
      if(!finale&&birth<37)angle=2.7-3.54*a
      x=(finale?674:state.cx)+r*cos(angle);y=377-r*sin(angle)*(finale?.68:birth<37?.96:.4)+u*u*108
      z=(s-.5)*523
     }
     size=(1.1+15*g**7)*sin(u*PI)*(.44+c)
     color.setRGB(.14+g*.83,.07+.67*h,.63+g)
     if(a<.18)color.setRGB(1.4,.04,.44)
    }else{
     let burst=i<2600
     let u=burst?(f-90-6*b)/(44+26*s):(f*.003+c)%1
     if(u<=0||u>1)continue
     let r=burst?(14+(u**.48)*(160+948*g)):213+790*b
     let theta=a*TAU+u*(burst?.12:.76)
     x=state.cx+cos(theta)*r;y=state.cy+sin(theta)*r*.74+u*u*284
     z=-91+u*748*h;angle=theta
     size=(1.42+23*c**5)*sin(PI*u)**.6
     if(s<.56)color.setRGB(.25+c*.59,.003,.016)
     else color.setRGB(2.9,.27+g*.59,.044)
    }
    m.position.set(...at(x,y,z));m.scale.set(size,size*(.21+.39*h),size*.22)
    m.rotation.set(s*3+f*.045,h*3+f*.066,-angle)
    m.updateMatrix();gems.setMatrixAt(count,m.matrix);gems.setColorAt(count++,color)
   }
   gems.count=count;gems.instanceMatrix.needsUpdate=true
   if(gems.instanceColor)gems.instanceColor.needsUpdate=true
 }
 const settings={density:1,glow:1,scale:1}
 function original(){camera.position.set(0,0,focal);camera.lookAt(0,0,0);camera.updateMatrixWorld()}
 original()
 function render(k,f){
   used=0;stone.visible=!k;clouds.visible=cliff.visible=!!k
   uniforms.kind.value=k;uniforms.frame.value=f;uniforms.glow.value=settings.glow*(k?.6:.79)
   uniforms.zoom.value=0;uniforms.pulse.value=0
   let state=k?crimson(f):prism(f)
   for(let j=used;j<pool.length;j++)pool[j].visible=false
   for(let j=0;j<used;j++)pool[j].scale.setScalar(settings.scale)
   particles(f,k,state);gems.scale.setScalar(settings.scale)
   camera.updateMatrixWorld()
   if(k){
    let point=world(state.pivot).project(camera)
    uniforms.star.value.set(.5+point.x*.5,.5+point.y*.5)
    uniforms.lens.value=point.z>1?0:1
   }
   renderer.setRenderTarget(target);renderer.render(scene,camera)
   renderer.setRenderTarget(null);renderer.render(screen,camera)
 }
 function dispose(){
   scene.traverse(o=>{
     o.geometry?.dispose()
     o.material?.dispose()
     if(o.isInstancedMesh)o.dispose()
   })
   screen.material.dispose()
   target.dispose()
 }
 return {render,settings,original,camera,scene,dispose}
}
