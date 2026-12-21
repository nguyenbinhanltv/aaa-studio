import * as T from 'three'
import { petals } from './petals.mjs'
const V=(...a)=>new T.Vector3(...a)
const smooth=T.MathUtils.smoothstep
function mesh(parent,geo,color,x,y,z,metal=.14){
 const o=new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness:metal,roughness:.56}))
 o.position.set(x,y,z);parent.add(o);o.castShadow=true;return o
}
function dummy(scene){
 const root=new T.Group(),body=new T.Group()
 scene.add(root);root.add(body)
 const cylinder=(parent,top,bottom,h,y,c)=>mesh(parent,new T.CylinderGeometry(top,bottom,h,16),c,0,y,0)
 const ink=0x202938,brass=0xba8753,red=0x943540
 cylinder(root,.26,.31,.065,.033,ink)
 cylinder(root,.246,.25,.014,.072,brass)
 cylinder(body,.051,.068,1.33,.741,0x754532)
 for(let i=0;i<12;i++){
  const radius=.142+Math.sin(i*.21)*.026
  cylinder(body,radius,radius*.98,.051,.705+i*.051,i===2||i===9?red:0xb09870)
 }
 for(const y of [.66,.685,1.292,1.32])cylinder(body,.179,.181,.018,y,ink)
 cylinder(body,.127,.116,.214,1.475,ink)
 cylinder(body,.111,.139,.038,1.592,brass)
 cylinder(body,.13,.13,.033,1.497,red)
 const mark=mesh(body,new T.TorusGeometry(.075,.009,8,28),brass,0,1.108,-.164)
 const bar=mesh(body,new T.CylinderGeometry(.045,.045,.72,12),ink,0,1.232,0)
 bar.rotation.z=Math.PI/2
 const sword=mesh(root,new T.CylinderGeometry(.014,.019,1,8),0xc4d7e8,0,0,0,.65)
 const joint=mesh(root,new T.SphereGeometry(.043,12,8),brass,0,0,0)
 const axis=V(0,1,0)
 return (part,f,event,target,mode)=>{
   root.visible=!!target
   if(!target)return
   root.position.copy(target)
   const t=event?f-event.at:-1,hit=event?.kind==='hit'
   const kick=t<0?0:smooth(t,.4,4)*Math.exp(-.094*(t-4))*Math.cos((t-4)*.266)
   const side=['A2','C1'].includes(part.id)?-1:1
   body.rotation.set(kick*(hit?.14:.036),side*kick*.24,side*kick*(hit?.097:.027))
   mark.material.emissive.setHex(0xff6933).multiplyScalar(Math.max(0,kick))
   const parry=part.id==='D1'
   sword.visible=joint.visible=parry||mode==='guard'
   if(!sword.visible)return
   const anchor=V(-.255,1.19,-.12)
   const dest=event?event.point.clone().sub(target):V(.43,.95,-.47)
   const bladePoint=parry?V(.04,1.87,-.42).lerp(dest,smooth(f,1,11)).lerp(V(.58,1.49,-.28),smooth(f,11,17)):dest
   const dir=bladePoint.sub(anchor).normalize()
   sword.quaternion.setFromUnitVectors(axis,dir)
   joint.position.copy(anchor)
   sword.position.copy(anchor).addScaledVector(dir,.5)
 }
}
// World-space ribbon sampled from the baked blade. Each seek reconstructs the
// previous four ticks, never carrying an old stroke across an interruption.
export function effects(scene,traces){
 const target=dummy(scene)
 const bloom=petals(scene),swing=V(),up=V(0,0,1),dir=V()
 const steps=28,geo=new T.PlaneGeometry(1,1,steps,1)
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,
  uniforms:{opacity:{value:1},tint:{value:new T.Color(0x61bbff)}},
  vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 p;
  uniform vec3 tint;
  uniform float opacity;
  void main(){
    float u=p.x,v=p.y;
    float grain=sin(121.*v+4.*u+.73*sin(38.*v-5.*u));
    float d=v-.925+.032*sin(3.14*u);
    float aa=max(.009,fwidth(d)*.58);
    float edge=1.-smoothstep(.009,.021+aa,abs(d));
    float fine=exp(-abs(d+.108+.066*cos(4.*u))*88.);
    float split=exp(-abs(d+.245-.055*sin(u*7.))*72.)*smoothstep(.22,.8,u);
    float body=smoothstep(.72-.49*u+.046*grain,.94,v);
    vec3 frost=mix(vec3(.38,.32,.81),tint,smoothstep(.06,.78,u));
    vec3 rgb=mix(vec3(.007,.01,.028),frost,.74*body+.07*grain);
    rgb+=vec3(.91,.973,1.)*(2.35*edge+fine+.83*split);
    float a=smoothstep(0.,.48,u)*(1.-smoothstep(.969,1.,v));
    gl_FragColor=vec4(rgb,clamp(opacity*a*(body*.66+edge+fine+split),0.,1.));
  }`
 })
 const ribbon=new T.Mesh(geo,mat);ribbon.frustumCulled=false;scene.add(ribbon)
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
   color:0xffd293,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),26)
 scene.add(sparks);sparks.frustumCulled=false
 const ring=new T.Mesh(new T.RingGeometry(.96,1,48),new T.MeshBasicMaterial({color:0xffeab9,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 // Studio may orbit its camera after the animation tick.
 ring.onBeforeRender=(_renderer,_scene,camera)=>{
   ring.quaternion.copy(camera.quaternion)
   ring.updateMatrixWorld()
 }
 scene.add(ring)
 const light=new T.PointLight(0x86ccff,0,2.5);scene.add(light)
 const obj=new T.Object3D()
 return(part,f,event,at,mode,on,camera)=>{
  target(part,f,event,at,mode)
  const {trail,id,x0,z0}=part
  const t=event?f-event.at:-1
  ribbon.visible=!!(on&&trail&&f>trail[0]&&f<trail[1]+4)
  sparks.visible=ring.visible=on&&t>=0&&t<13
  light.intensity=0
  if(ribbon.visible){
    const [start,stop]=trail
    const end=Math.min(f,stop),begin=Math.max(start,f-4)
    const pos=geo.attributes.position,rows=traces[id]
    for(let i=0;i<=steps;i++){
      const u=begin+(end-begin)*i/steps
      const a=rows[Math.floor(u)],b=rows[Math.ceil(u)]
      const vec=k=>V(...a[k]).lerp(V(...b[k]),u%1).add(V(x0,0,z0))
      const outer=vec('tip'),inner=vec('base').lerp(vec('mid'),.68)
      pos.setXYZ(i,outer.x,outer.y,outer.z)
      pos.setXYZ(i+steps+1,inner.x,inner.y,inner.z)
      if(i===steps)light.position.copy(outer)
    }
    pos.needsUpdate=true
    mat.uniforms.opacity.value=1.5*smooth(f,start,start+1.5)*(1-smooth(f,stop,stop+4))
    mat.uniforms.tint.value.setHex(['A3','S2','H1','J2'].includes(id)?0xff548c:0x82deff)
    light.intensity=mat.uniforms.opacity.value*.36
  }
  const finish=on&&event?.kind==='hit'&&['A3','S2','H1','J2','C1'].includes(id)
  if(finish)swing.fromArray(traces[id][part.hit+1].tip).sub(dir.fromArray(traces[id][part.hit-1].tip))
  bloom(event?.point,swing,finish?t:-1,id==='H1'?1.4:1)
  if(sparks.visible){
    const parry=event.kind==='parry',block=event.kind==='block'
    ring.position.copy(event.point);if(camera)ring.quaternion.copy(camera.quaternion)
    const r=.032+.24*(1-Math.exp(-t*.33))
    ring.scale.set(r*(parry?1.45:1),r*(block?.34:parry?1:.14),r)
    ring.material.color.setHex(parry?0xffd793:block?0xffb36e:0xf5fcff)
    ring.material.opacity=1-smooth(t,0,6)
    sparks.material.color.setHex(block||parry?0xffd793:0x82deff)
    sparks.material.opacity=1-smooth(t,1,13)
    for(let i=0;i<sparks.count;i++){
      const a=parry?(i%4+.5)*Math.PI/2+.09*Math.sin(i):block?.97+.9*Math.sin(i*7):i*2.39996
      const v=dir.set(Math.cos(a),Math.sin(a),Math.sin(i*31)*.56)
      const u=.07*(1-Math.exp(-t*.17))*(1+i%7)
      obj.position.copy(event.point).addScaledVector(v,u)
      obj.position.y-=.00105*t*t
      obj.scale.set(.006,.006,(.06+.017*(i%5))*(1-t/13))
      obj.quaternion.setFromUnitVectors(up,v.normalize())
      obj.updateMatrix();sparks.setMatrixAt(i,obj.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
 }
}
