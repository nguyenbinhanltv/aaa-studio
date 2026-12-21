import * as T from 'three'
export const V=(...p)=>new T.Vector3(...p),pi=Math.PI,tau=pi*2
export const clamp=t=>Math.min(1,Math.max(0,t))
export const ramp=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
export function field(trace,jade){
  let seed=23432
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const root=new T.Group(), updates=[], particles=[]
  const hue=jade?V(.075,1,.48):V(1,.089,.263), white=V(.913,.974,1)
  const guide=(t,i=1)=>{
    const f=clamp(t/(trace.length-1))*(trace.length-1.001), n=Math.floor(f)
    return trace[n][i].clone().lerp(trace[n+1][i],f-n)
  }
  function mesh(geo,frag,props={},order=4,vertex,normal=false){
    const uniforms=Object.fromEntries(Object.entries({hue,white,gain:1,...props}).map(([k,value])=>[k,{value}]))
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:normal?T.NormalBlending:T.AdditiveBlending,
      side:T.DoubleSide,forceSinglePass:true,uniforms, vertexShader:vertex||`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform vec3 hue,white;uniform float gain;\n`+frag})
    const m=new T.Mesh(geo,mat)
    m.frustumCulled=false;m.renderOrder=order;root.add(m);m.u=uniforms
    return m
  }
  function schedule(m,start,end,fn){
    updates.push((f,low)=>{m.visible=f>=start&&f<end;if(m.visible)fn(f-start,(f-start)/(end-start),f,low)})
    return m
  }
  // Sweep surface. Its profile is evaluated in local curve coordinates, independent of camera.
  const strip=`uniform float head,tail,clock,kind;
  void main(){
    float u=st.x,v=st.y*2.-1.,x=abs(v);
    float a=smoothstep(tail-.02,tail+.21,u)*(1.-smoothstep(head-.17,head+.015,u));
    a*=smoothstep(0.,.09,u)*(1.-smoothstep(.91,1.,u));
    float d=x/(.12+.88*a);
    float power=exp(-d*4.8)+.36*exp(-d*2.9);
    float edge=1.-smoothstep(.023,.11,d);
    float core=1.-smoothstep(.009,.048,d);
    float vein=sin(v*55.+sin(u*13.+clock*.08)*2.)*.5+.5;
    float wake=max(0.,1.-abs(v+.24)*3.)*step(v,0.)*(.21+.24*vein);
    vec3 rgb=hue*(power*.84+edge*.66+wake*kind)+white*(core*.91+edge*.35);
    rgb+=hue*(1.-smoothstep(.003,.021,abs(v+.18+.037*sin(u*6.+clock*.06))))*.42*kind;
    gl_FragColor=vec4(rgb*a*gain*(1.-smoothstep(.64,1.,x)),1.);
  }`
  function curve(start,rise,hold,fade,wide,path,amp=1,kind=1,tint=hue){
    const count=100, rows=[],uv=[],idx=[]
    for(let i=0;i<=count;i++){
      const k=i/count,[c,a]=path(k)
      rows.push(c,a)
      for(let j=0;j<=1;j++){
        const p=c.clone().addScaledVector(a,(j*2-1)*wide)
        uv.push(k,j);idx.push(...p.toArray())
      }
    }
    const g=new T.BufferGeometry(),tris=[]
    for(let i=0;i<count*2;i+=2)tris.push(i,i+1,i+2,i+1,i+3,i+2)
    g.setIndex(tris);g.setAttribute('position',new T.Float32BufferAttribute(idx,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const m=mesh(g,strip,{head:0,tail:0,clock:0,kind,hue:tint})
    return schedule(m,start,start+rise+hold+fade,(t,u,f)=>{
      m.u.head.value=Math.min(1.2,t/rise+.21)
      m.u.tail.value=-.19+1.08*clamp((t-rise-hold)/fade)
      m.u.gain.value=amp*(1-ramp(t,rise+hold,rise+hold+fade))
      m.u.clock.value=f
    })
  }
  function arc(start,rise,hold,fade,wide,c,r,from,to,euler,amp=1,kind=1,tint=hue){
    const q=new T.Quaternion().setFromEuler(new T.Euler(...euler))
    return curve(start,rise,hold,fade,wide,k=>{
      const a=from+(to-from)*k
      const dir=V(Math.cos(a),0,Math.sin(a)).applyQuaternion(q)
      return [c.clone().addScaledVector(dir,r),dir.clone().addScaledVector(V(0,.21,0).applyQuaternion(q),.72).normalize()]
    },amp,kind,tint)
  }
  function cut(f,life,c,axis,dist,wide,power=1,tint=hue){
    const side=axis.clone().cross(V(0,.44,1)).normalize()
    return curve(f,1.4,1,life,wide,u=>[c.clone().addScaledVector(axis,(2*u-1)*dist),side],power,0,tint)
  }
  // Short specular ribbon follows the real socket even when long, released arcs persist.
  const n=24,g=new T.PlaneGeometry(1,1,n,1)
  const trail=mesh(g,`void main(){
    float v=st.y, t=st.x;
    float a=smoothstep(.0,.87,t)*smoothstep(.28,.8,v)*(1.-smoothstep(.96,1.,v));
    float blade=exp(-abs(v-.92+.027*sin(t*4.))*53.);
    float split=exp(-abs(v-.79+.062*cos(t*5.))*85.);
    vec3 ink=mix(vec3(.38,.32,.81),hue,t);
    gl_FragColor=vec4((white*(1.6*blade+.48*split)+ink*(.27+.07*sin(117.*v+t*6.)))*a*gain,1.);
  }`,{},3)
  updates.push(f=>{
    const speed=guide(f).distanceTo(guide(f-1))
    trail.visible=speed>.028
    if(!trail.visible)return
    trail.u.gain.value=clamp(speed*2.6)
    const pos=g.attributes.position
    for(let i=0;i<=n;i++){
      const t=f-(1-i/n)*2.55, tip=guide(t), wrist=guide(t,0)
      pos.setXYZ(i,...tip.toArray());pos.setXYZ(i+n+1,...wrist.lerp(tip,.18).toArray())
    }
    pos.needsUpdate=true
  })
  const halo=`uniform float rays,spin,bar;
  void main(){
    vec2 p=2.*st-1.;
    float r=length(p),a=atan(p.y,p.x)+spin;
    float star=pow(max(0.,cos(a*7.+sin(a*4.)*2.2)),5.)+.7*pow(max(0.,sin(a*11.)),9.);
    float line=exp(-length(p*vec2(3.4,95.)))*bar;
    float k=exp(-r*5.9)*1.38+line+exp(-r*4.1)*star*rays*1.88;
    k*=1.-smoothstep(.78,1.,r);
    gl_FragColor=vec4((hue*k+white*(k*k*.67+exp(-r*22.)*3.))*gain,1.);
  }`
  const billboard=`varying vec2 st;uniform vec2 size;
  void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*size;gl_Position=projectionMatrix*p;}`
  function flash(start,peak,end,pt,size,power=1,rays=1,bar=0,tint=hue){
    const m=mesh(new T.PlaneGeometry(),halo,{size:new T.Vector2(size,size),rays,spin:rand()*6,bar,hue:tint},8,billboard)
    return schedule(m,start,end,(t,u,f)=>{
      const k=ramp(f,start,peak)*(1-ramp(f,peak,end))
      m.position.copy(typeof pt==='function'?pt(f):pt)
      m.u.gain.value=power*k;m.u.size.value.set(size*(.75+k*.25),size*(bar>0?.54:1)*(.67+.33*k))
    })
  }
  const mist=`uniform float phase,turn; void main(){
    vec2 v=2.*st-1.; float r=length(v),a=atan(v.y,v.x);
    float n=sin(7.*a+turn+r*9.)*.48+sin(17.*a-r*18.-phase*3.)*.33+sin(37.*a+14.*r)*.14;
    float d=abs(r-.67+n*.062);
    float m=(.4+.35*n)*exp(-d*9.)+.38*exp(-d*43.);
    gl_FragColor=vec4(hue*m*gain,1.);
  }`
  function ripple(f,life,p,r,gain,tint=hue){
    const m=mesh(new T.PlaneGeometry(1,1),mist,{turn:rand()*8,phase:0,hue:tint},2)
    m.rotation.x=-pi/2;m.position.copy(p)
    return schedule(m,f,f+life,(t,u)=>{
      m.scale.setScalar(r*(.2+2.75*(1-(1-u)**3)))
      m.u.phase.value=u;m.u.gain.value=gain*Math.sin(pi*Math.sqrt(u))**.74
    })
  }
  function scatter(f,pt,count,speed,duration,up=.5,scale=1,fall=.0024){
    for(let i=0;i<count;i++){
      const a=rand()*tau,s=speed*(.17+rand()*.83)
      const vel=V(Math.cos(a)*s,(rand()-.18)*s*up,Math.sin(a)*s)
      particles.push([f+rand()*2,pt.clone(),vel,duration*(.34+rand()*.74),(.006+rand()**2*.021)*scale,fall,rand()])
    }
  }
  // Sharp tips and tapered streaks in a single instanced draw.
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),4096)
  sparks.frustumCulled=false;sparks.renderOrder=7;root.add(sparks)
  const o=new T.Object3D(), Y=V(0,1,0), col=new T.Color()
  const light=new T.PointLight(jade?0x70ff80:0xff5ed4,0,6)
  root.add(light)
  function seek(f,enabled){
    root.visible=!!enabled
    light.intensity=0
    if(!enabled)return
    const low=enabled==='core'
    for(const update of updates)update(f,low)
    sparks.count=0
    if(!low)for(const [t,p,v,d,r,g,c] of particles){
      const age=f-t
      if(age<=0||age>=d)continue
      o.position.copy(p).addScaledVector(v,age)
      o.position.y-=g*age*age
      if(o.position.y<.01)continue
      const vel=v.clone();vel.y-=2*g*age
      const size=r*(1-(age/d)**2)
      o.scale.set(size,size*(1.7+vel.length()*23),size)
      o.quaternion.setFromUnitVectors(Y,vel.normalize());o.updateMatrix()
      sparks.setMatrixAt(sparks.count,o.matrix)
      col.setRGB(hue.x,hue.y,hue.z).lerp(new T.Color(1,1,1),c*c)
      sparks.setColorAt(sparks.count++,col)
    }
    sparks.instanceMatrix.needsUpdate=true
    if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true
  }
  return {root,rand,hue,white,updates,mesh,schedule,curve,guide,arc,cut,flash,ripple,scatter,light,seek}
}
