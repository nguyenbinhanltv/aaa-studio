import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {create,cameraShot,beats} from '../../projects/studio-demo/content/effects/eclipse-three/effect.mjs'
import fragmentShader from '../../projects/studio-demo/content/effects/eclipse-three/volume.glsl'
import {soundtrack} from '../../projects/studio-demo/content/effects/eclipse-three/audio.mjs'
const el=id=>document.getElementById(id),can=el('view'),qa=location.search.includes('test')
const renderer=new T.WebGLRenderer({canvas:can,antialias:false,preserveDrawingBuffer:qa,powerPreference:'high-performance'})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.025,260),fx=create(T,{fragmentShader}),u=fx.uniforms
scene.add(fx.root)
const controls=new OrbitControls(cam,can)
controls.enabled=false;controls.minDistance=6.1;controls.maxDistance=45;controls.maxPolarAngle=Math.PI*.492
controls.enablePan=true;controls.screenSpacePanning=true
const audio=soundtrack(),names=['Nhật thực','Trụ lửa','Lôi quang','Quá tải','Bùng nổ','Tàn lửa']
let f=0,playing=!qa,last=performance.now(),sound=false,level=.56,speed=1,dirty=true
function render(frame=f){
 if(!controls.enabled)cameraShot(cam,frame)
 fx.seek(frame);renderer.render(scene,cam);dirty=false
}
function follow(free){
 if(free===controls.enabled)return
 if(free){
  const targetY=f<170?7:3
  controls.target.set(0,targetY,0);cam.position.y=Math.max(cam.position.y,targetY+.5);controls.update()
 }
 controls.enabled=free;el('free').classList.toggle('on',free);el('lock').classList.toggle('on',!free);dirty=true
}
controls.addEventListener('change',()=>{dirty=true;if(cam.position.y<.15)cam.position.y=.15})
can.addEventListener('pointerdown',()=>follow(true),true)
can.addEventListener('wheel',()=>follow(true),{capture:true,passive:true})
function sync(){
 audio.stop()
 if(playing&&sound)audio.play(f/60,speed,level)
 last=performance.now();dirty=true
 el('play').textContent=playing?'Ⅱ':'▶';el('sfx').textContent=sound?'Tắt SFX':'Bật SFX'
 el('sfx').classList.toggle('on',sound)
}
function seek(v,play=false){f=Math.min(779,Math.max(0,v));playing=play;sync()}
el('play').onclick=()=>{playing=!playing;sync()}
el('reset').onclick=()=>seek(0,true)
el('sfx').onclick=()=>{sound=!sound;sync()}
el('free').onclick=()=>follow(true);el('lock').onclick=()=>follow(false)
el('time').oninput=e=>seek(+e.target.value)
el('rate').onchange=e=>{speed=+e.target.value;sync()}
el('gain').oninput=e=>{level=+e.target.value;audio.volume(level)}
el('flash').onchange=e=>{u.flashMode.value=+e.target.checked;dirty=true}
el('size').oninput=e=>{u.sizeFactor.value=+e.target.value;dirty=true}
el('density').oninput=e=>{fx.setDensity(+e.target.value);dirty=true}
el('color').oninput=e=>{u.saturation.value=+e.target.value;dirty=true}
function quality(v){
 u.detail.value=+v
 renderer.setSize(v==16?896:1280,v==16?504:720,false);dirty=true
}
el('quality').onchange=e=>quality(e.target.value);quality(30)
for(let [i,x] of beats.entries()){
 let b=document.createElement('button');b.textContent=names[i];b.onclick=()=>seek(x,playing);el('beats').append(b)
}
function loop(now){
 if(playing){f+=Math.max(0,now-last)*.06*speed;if(f>=780){f%=780;sync()}dirty=true}
 last=now
 if(dirty){
  let frame=Math.floor(f);render(frame);el('time').value=frame
  el('counter').textContent=(frame/60).toFixed(2)+' s   ·   '+frame+' / 779'
  for(let i=0;i<6;i++)el('beats').children[i].classList.toggle('on',f>=beats[i]&&f<(beats[i+1]??780))
 }
 requestAnimationFrame(loop)
}
addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();el('play').click()}
 if(e.code==='KeyR')seek(0,true)
 if(e.code==='KeyM')el('sfx').click()
 if(e.code==='KeyC')follow(!controls.enabled)
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();seek(Math.floor(f)+(e.code==='ArrowRight'?1:-1))}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;sync()}})
if(qa)window.test={render,renderer,cam,fx,controls,follow,quality}
else {sync();requestAnimationFrame(loop)}
