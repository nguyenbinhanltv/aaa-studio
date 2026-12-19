import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {stage} from '../hiyuki-twin/stage.mjs'
import {effects} from './effects.mjs'
import {contact} from './contact.mjs'
import {kit,score,sequences,request,gate,dodges} from './kit.mjs'
const $=q=>document.querySelector(q)
const V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,.04,90)
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,preserveDrawingBuffer:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const update=stage(scene,true)
const softbox=new T.DirectionalLight(0xfff1ec,1.36)
softbox.position.set(-1,2,5)
scene.add(softbox)
scene.fog=new T.FogExp2(0x111a2b,.085)
function size(){
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
}
size()
new GLTFLoader().load(window.modelUrl,g=>{
 const model=g.scene
 const mixer=new T.AnimationMixer(model)
 const actions={}
 for(const c of g.animations){
   const a=mixer.clipAction(c).setLoop(T.LoopOnce,1)
   a.clampWhenFinished=true
   actions[c.name.slice(4)]=a
 }
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true}})
 const blade=model.getObjectByName('katana')
 blade.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.emissive.setHex(0x91acbf);o.material.emissiveIntensity=.65}})
 scene.add(model)
 const hips=model.getObjectByName('hips')
 let active
 function pose(id,f,x,z){
   const action=actions[id]
   if(active!==action){active?.stop();active=action;action.reset().play()}
   action.paused=false
   action.time=Math.max(0,Math.min(kit[id].n,f))/60
   mixer.update(0)
   model.position.set(x,0,z)
   model.updateMatrixWorld(true)
 }
 const traces=window.traces
 const fx=effects(scene,traces)
 // Read after blending, including the local sword track during draw and return.
 const inspect=$('#inspect'),dots=new T.Group()
 scene.add(dots)
 const joints=['footR','footL','handR','handL'].map(n=>model.getObjectByName(n))
 const edge=[V(),V(0,-.052,-.397),V(-.00025947,-.1604652,-.7942165)]
 for(const color of [0x8fffd5,0x8fffd5,0xffb35b,0xffb35b,0x70cfff,0x70cfff,0x70cfff]){
   const dot=new T.Mesh(new T.SphereGeometry(.02,10,8),new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true}))
   dot.renderOrder=10
   dots.add(dot)
 }
 const nodes=[]
 model.traverse(o=>{if(o.isBone)nodes.push(o)})
 const framePose=()=>nodes.map(o=>[o.position.clone(),o.quaternion.clone()])
 const restore=(from,t)=>nodes.forEach((o,i)=>{
   o.position.lerp(from[i][0],t)
   o.quaternion.slerp(from[i][1],t)
 })
 const capture=location.search.includes('capture')
 if(capture)document.body.classList.add('capture')
 const series=$('#series'),mode=$('#mode'),slider=$('input[type=range]'),play=$('#play')
 let parts=[],length=0,clock=0,playing=false,last=0,queued,branchId='',choice=''
 function options(label,entries){
   const group=document.createElement('optgroup')
   group.label=label
   entries.forEach(([s,v])=>group.append(new Option(s,v)))
   series.append(group)
 }
 options('Bài phối hợp',sequences)
 options('16 động tác',Object.values(kit).map(m=>[m.id+' · '+m.label,m.id]))
 function compile(rows){
   parts=rows
   length=parts.at(-1).start+parts.at(-1).end
   slider.max=length
   document.querySelectorAll('#timeline i').forEach(x=>x.remove())
   // Keep one target per combination. Set new spacing only on a new exercise.
   let target
   for(let i=0;i<parts.length;i++){
     const m=parts[i],prev=parts[i-1]
     if(prev){
       pose(prev.id,prev.end,0,0)
       m.from=framePose()
       m.from[nodes.indexOf(hips)][0].sub(hips.parent.worldToLocal(V(prev.x,0,prev.z)).sub(hips.parent.worldToLocal(V())))
     }
     if(!prev||!['A2','A3','S2','J2','C1'].includes(m.id)&&!(prev.id==='A2'&&m.id==='H1')){
       target=null
       if(m.range!==null)target=V(m.x0,0,m.z0+m.range+(mode.value==='miss'?1.12:0))
     }
     m.target=target
     m.event=target?contact(m,traces[m.id],target,mode.value):null
     for(const [frame,cls] of [[m.start,'cut'],[m.hit===null?null:m.start+m.hit,'']]){
       if(frame===null)continue
       const mark=document.createElement('i')
       mark.className=cls;mark.style.left=100*frame/length+'%'
       $('#timeline').append(mark)
     }
   }
 }
 function load(ids){
   choice=ids
   if(mode.value==='miss')ids=ids.replaceAll('D1 C1','D1')
   compile(score(ids))
   branchId='';queued=null;clock=0
 }
 function draw(t,view=$('#view').value,on=$('#fx').checked){
   const m=parts.findLast(p=>p.start<=t)||parts[0]
   const f=Math.min(m.end,Math.max(0,t-m.start))
   pose(m.id,f,m.x0,m.z0)
   const saved=m.from&&f<6?framePose():null
   if(saved){
     restore(m.from,1-T.MathUtils.smoothstep(f,0,6))
     model.updateMatrixWorld(true)
   }
   const target=mode.value==='none'?null:m.target
   // The camera follows a smoothed travel curve, independent of render rate.
   const rootAt=time=>{
     const r=parts.findLast(p=>p.start<=time)||parts[0]
     const k=T.MathUtils.clamp(time-r.start,0,r.end)
     const u=T.MathUtils.smoothstep(k,0,r.end)
     return V(r.x0+r.x*u,0,r.z0+r.z*u)
   }
   const root=rootAt(t).multiplyScalar(.5).addScaledVector(rootAt(t-9),.25).addScaledVector(rootAt(t+9),.25)
   const p=hips.getWorldPosition(V())
   update(p)
   let az=-.69,el=.205,r=5.82,y=1.16
   if(view==='film'){
     az=-.84+.41*Math.sin(t*.016)+.26*Math.sin(t*.004)
     el=.16+.084*Math.cos(t*.021)
     r=5.38+.26*Math.sin(t*.025)
   }
   if(view==='side')az=-1.57
   if(view==='front')az=0
   if(view==='left')az=1.31
   if(view==='back')az=2.48
   if(view==='high'){az=.13;el=1.27;r=6.45}
   const centre=root.clone().add(V(0,y,.21))
   if(view==='hands'){az=-.35;el=.16;r=2.8;centre.copy(p).add(V(0,.31,.19))}
   if(target)centre.z+=.19
   if(view!=='hands'&&view!=='high'){
     const lift=Math.max(0,...parts.filter(part=>['J1','J2','H1','A3','S2'].includes(part.id)).map(part=>{
       const u=t-part.start, air=part.id.startsWith('J')
       return T.MathUtils.smoothstep(u,-14,air?16:11)*(1-T.MathUtils.smoothstep(u,part.hit-4,part.hit+15))*(air?1:.28)
     }))
     centre.y+=.29*lift
     r+=lift*.91
   }
   if(!capture){r*=innerWidth<750?1.42:1.22;centre.y-=innerWidth<750?.32:.22}
   camera.position.copy(centre).add(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(r*Math.max(1,1.08/camera.aspect)))
   camera.lookAt(centre)
   fx(m,f,target?m.event:null,target,mode.value,on,camera)
   dots.visible=inspect.checked
   if(dots.visible){
     joints.forEach((joint,i)=>joint.getWorldPosition(dots.children[i].position))
     edge.forEach((point,i)=>blade.localToWorld(dots.children[i+4].position.copy(point)))
     const center=m.event?.at??m.hit
     const near=center!=null&&Math.abs(f-center)<=2
     dots.children.slice(4).forEach(dot=>dot.material.color.setHex(near?0xff5683:0x70cfff))
   }
   renderer.render(scene,camera)
   if(saved)restore(saved,1)
   if(!capture){
    slider.value=t
    $('h1').textContent=m.label
    $('#status').textContent='HYK_'+m.id+'   /   f'+Math.floor(f)+' · '+m.n+'   /   '+(m.event&&target?(m.event.kind==='parry'?'Gạt':m.event.kind==='block'?'Bị đỡ':'Chạm')+' f'+m.event.at:target?'Hụt':'60 Hz')
    $('#clock').textContent='F'+Math.floor(t)+' / '+length+'  ·  '+(t/60).toFixed(2)+' s'
    $('#marks').textContent=queued?'Đã nhận '+queued.to+' · f'+queued.at:(m.hit!==null?'Đòn f'+m.hit+'   ':'')+(m.dodge?'Né f'+m.dodge:'')
    if(branchId!==m.id){
     branchId=m.id;const box=$('#branch');box.replaceChildren()
     if($('#manual').checked){
      for(const next of Object.keys(kit)){
       const at=gate(m.id,next,mode.value!=='miss')
       if(at===null)continue
       const b=document.createElement('button')
       b.textContent=next+' · '+(at?'f'+(at-6)+'–'+(at+3):kit[next].label)
       b.onclick=()=>{
         const q=Math.floor(clock-m.start)
         const when=request(m.id,next,q,mode.value!=='miss')
         if(when===null){$('#marks').textContent='Ngoài cửa nối '+next;return}
         if(!queued||dodges.includes(next)||!dodges.includes(queued.to))queued={at:when,to:next}
         if(!playing)advance(clock)
       }
       box.append(b)
      }
     }
    }
   }
   return m
 }
 function select(){
   load($('#manual').checked?'G':series.value)
   draw(clock)
 }
 function advance(t){
   if(queued!==null){
     const m=parts.at(-1)
     if(t>=m.start+queued.at){
       const next=score(queued.to)[0]
       next.start=m.start+queued.at;next.x0=m.x0+m.x;next.z0=m.z0+m.z
       m.end=queued.at
       compile([...parts,next])
       queued=null
     }
   }
   if(t>=length&&playing){
     if($('#manual').checked){
       const lastMove=parts.at(-1)
       const next=lastMove.id==='OUT'?'IN':'G'
       if(lastMove.id==='G'){t=lastMove.start+(t-length)%120}
       else{
         const row=score(next)[0]
         row.start=length;row.x0=lastMove.x0+lastMove.x;row.z0=lastMove.z0+lastMove.z
         compile([...parts,row])
       }
     }else if($('#loop').checked)t%=length
     else pause()
   }
   clock=T.MathUtils.clamp(t,0,length)
   draw(clock)
 }
 function pause(){playing=false;play.textContent='Phát'}
 function start(){
   if(playing)return pause()
   if(clock>=length)clock=0
   last=performance.now();playing=true;play.textContent='Dừng'
 }
 function tick(now){
   if(playing){const dt=Math.min(.12,(now-last)/1000);last=now;advance(clock+Math.max(0,dt)*60*Number($('#speed').value))}
   requestAnimationFrame(tick)
 }
 function scrub(t){
   pause();queued=null
   if($('#manual').checked&&t<parts.at(-1).start){
     const i=parts.findLastIndex(p=>p.start<=Math.max(0,t))
     const retain=parts.slice(0,i+1)
     retain.at(-1).end=retain.at(-1).n
     compile(retain)
   }
   advance(t)
 }
 play.onclick=start;play.disabled=false
 $('#next').onclick=()=>scrub(Math.floor(clock+.00001)+1)
 $('#prev').onclick=()=>scrub(Math.ceil(clock-.00001)-1)
 slider.oninput=()=>scrub(+slider.value)
 series.onchange=()=>{$('#manual').checked=false;select()}
 mode.onchange=$('#manual').onchange=select
 inspect.onchange=$('#fx').onchange=$('#view').onchange=()=>draw(clock)
 window.onresize=()=>{size();draw(clock)}
 document.onvisibilitychange=()=>{if(document.hidden)pause()}
 document.onkeydown=e=>{
   if(e.target.tagName==='SELECT')return
   if(e.code==='Space'){e.preventDefault();start()}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();$(e.key==='ArrowRight'?'#next':'#prev').click()}
 }
 series.value=sequences.at(-1)[1]
 select()
 if(!capture)requestAnimationFrame(tick)
 window.seek=(id,f,view='three',on=false,receiver='none')=>{
   if(choice!==id||mode.value!==receiver){mode.value=receiver;load(id)}
   const m=draw(f,view,on)
   return [m.id,m.event?.at,m.event?.kind]
 }
 window.stats=()=>renderer.info.render
})
