import * as T from 'three'
import {V,field,clamp,ramp,pi,tau} from './effects.mjs'
export {T,V,clamp,ramp,pi,tau}
// A tapered curved sheet with a separate edge, dragged grain and pockets of missing ink.
export function paint(trace,tint){
 const fx=field(trace,false)
 fx.hue.copy(tint)
 const {mesh,schedule,updates,rand,root,light}=fx
 const shadows=[]
 updates.push(()=>{light.position.set(0,0,0); light.color.setRGB(tint.x,tint.y,tint.z)})
 function sheet(start,peak,end,c,r,w,from,to,tilt,ink,glow,power=1,travel=V(),brush=.65){
  const q=new T.Quaternion().setFromEuler(new T.Euler(...tilt,'YXZ'))
  const a=[],uv=[],idx=[]
  for(let i=0;i<=96;i++){
   const u=i/96,theta=from+(to-from)*u, taper=Math.sin(pi*u)**.64
   for(let j=0;j<=6;j++){
    const v=j/6,d=r+w*(v-.72)*taper
    a.push(d*Math.cos(theta),d*Math.sin(theta),w*(v-.7)*.32*taper)
    uv.push(u,v)
    const k=i*7+j
    if(i<96&&j<6)idx.push(k,k+1,k+7,k+1,k+8,k+7)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  const m=mesh(g,`uniform float head,tail,flow,rough;uniform vec3 rim;
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    vec4 a=fract(sin(dot(i,vec2(117.,53.))+vec4(0.,117.,53.,170.))*12834.7);
    return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);}
    void main(){
      float x=st.x,y=st.y;
      float window=smoothstep(tail-.05,tail+.15,x)*(1.-smoothstep(head-.14,head+.012,x));
      float n=noise(vec2(x*11.-flow*3.,y*9.))*.68+noise(vec2(x*28.-flow*5.,y*25.))*.32;
      float d=y+.048*rough*(n-.5)+.012*sin(x*31.+flow*3.);
      float grain=sin(208.*d+5.*sin(x*8.+flow)+n*4.);
      float tear=smoothstep(.01,.33,d-(n-.28)*rough*.96);
      float strip=exp(-abs(d-.91)*63.)+exp(-abs(d-.82)*104.)*.27;
      float s=window*smoothstep(.0,.04,x)*(1.-smoothstep(.97,1.,x))*(1.-smoothstep(.93,1.,y));
      vec3 color=hue*gain*tear*(.22+.54*pow(d+.1,2.)+.2*n+.056*grain)+rim*gain*(strip*2.6+.56*exp(-abs(d-.84)*8.));
      gl_FragColor=vec4(max(color,vec3(0.))*s,s*tear*.94);
    }`,{head:0,tail:0,flow:0,rough:brush,hue:ink,rim:glow},4,undefined,true)
  m.quaternion.copy(q)
  return schedule(m,start,end,(t,u,f)=>{
    const k=ramp(f,start,peak), fade=ramp(f,peak,end)
    m.position.copy(c).addScaledVector(travel,u)
    m.scale.setScalar(.76+.24*k+.14*fade)
    m.u.head.value=.16+k;m.u.tail.value=-.16+fade
    m.u.flow.value=u;m.u.gain.value=power*(.28+.72*k)*(1-.91*fade)
  })
 }
 function flash(f,p,size,gain,color=tint,life=7){
  const m=fx.flash(f-2,f,f+life,p,size,gain,1,.08,color)
  m.material.depthTest=false
  updates.push(frame=>{
   const v=gain*9*Math.exp(-(((frame-f)/(life*.45))**2))
   if(v>light.intensity){light.color.setRGB(...color.toArray());light.intensity=v;light.position.copy(p).y+=.48}
  })
 }
 function lens(begin,end,color,alpha){
  const m=mesh(new T.PlaneGeometry(2,2),'void main(){gl_FragColor=vec4(hue,gain);}',{hue:color},1,'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',true)
  m.material.depthTest=false
  return schedule(m,begin,end,(t,u,f)=>{m.u.gain.value=alpha(f)})
 }
 function orb(p,r){
  const ball=new T.Mesh(new T.SphereGeometry(r,36,24),new T.MeshStandardMaterial({color:0xb8c4d4,roughness:.48,metalness:.14}))
  ball.position.copy(p);ball.castShadow=true;root.add(ball)
  const sh=mesh(new T.PlaneGeometry(1,1),'void main(){gl_FragColor=vec4(0.,.002,.009,.68*exp(-18.*dot(st-.5,st-.5)));}',{},2,undefined,true)
  sh.rotation.x=-pi/2; sh.scale.setScalar(r*4)
  shadows.push(()=>sh.position.set(ball.position.x,.012,ball.position.z))
  return ball
 }
 return {...fx,sheet,burst:flash,lens,orb,seek(f,enabled){
   fx.seek(f,enabled)
   if(enabled)for(const update of shadows)update()
 }}
}
