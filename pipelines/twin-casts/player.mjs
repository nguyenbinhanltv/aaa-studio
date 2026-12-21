import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {tracks,create} from '../../projects/studio-demo/content/effects/twin-casts/casts.mjs'
import {synth,rate} from '../../projects/studio-demo/content/effects/twin-casts/sound.mjs'
const el=id=>document.getElementById(id),renderer=new T.WebGLRenderer({canvas:el('scene'),preserveDrawingBuffer:location.search.includes('test'),powerPreference:'high-performance'})
renderer.setSize(1280,720,false)
const fx=create(renderer),orbit=new OrbitControls(fx.camera,el('scene'))
orbit.minDistance=405;orbit.maxDistance=3400;orbit.enablePan=true
let k=0,f=0,live=true,last=0,speed=1,sound=false,ac,out,source,dirty=true
const buffers=[]
function sync(){
 source?.stop();source=null
 if(sound&&live){
  if(!ac){ac=new AudioContext();out=ac.createGain();out.gain.value=.6;out.connect(ac.destination)}
  ac.resume()
  if(!buffers[k]){
   const buf=ac.createBuffer(2,rate*8,rate);synth(k).forEach((c,i)=>buf.copyToChannel(c,i));buffers[k]=buf
  }
  source=ac.createBufferSource();source.buffer=buffers[k];source.playbackRate.value=speed
  source.connect(out);source.start(0,f/24)
 }
 el('sound').textContent=sound?'Mute SFX':'Enable SFX'
 el('play').textContent=live?'Pause':'Play';last=performance.now();dirty=true
}
function seek(x,run=false){f=Math.max(0,Math.min(191,x));live=run;sync()}
function home(){orbit.target.set(0,0,0);fx.original();orbit.update();dirty=true}
function choose(i){
 k=i;document.body.dataset.set=i
 el('beats').replaceChildren()
 for(let [j,name] of tracks[i].names.entries()){
  let b=document.createElement('button');b.textContent=name;b.onclick=()=>seek(tracks[i].at[j],live);el('beats').append(b)
 }
 for(let j=0;j<2;j++)el('s'+j).classList.toggle('on',i===j)
 home();seek(0,true)
}
orbit.addEventListener('change',()=>dirty=true)
el('home').onclick=home
el('play').onclick=()=>{live=!live;sync()}
el('sound').onclick=()=>{sound=!sound;sync()}
el('s0').onclick=()=>choose(0);el('s1').onclick=()=>choose(1)
el('time').oninput=e=>seek(+e.target.value)
el('speed').onchange=e=>{speed=+e.target.value;sync()}
for(let key of ['density','glow','scale'])el(key).oninput=e=>{fx.settings[key]=Number(e.target.value);dirty=true}
addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();el('play').click()}
 if(e.code==='KeyM')el('sound').click()
 if(e.code==='KeyR')seek(0,true)
 if(e.code==='KeyC')home()
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(Math.floor(f)+(e.key==='ArrowLeft'?-1:1))}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){live=false;sync()}})
function loop(ms){
 if(live){f+=Math.max(0,ms-last)*.024*speed;if(f>=192){f%=192;sync()}dirty=true}
 last=ms
 if(dirty){
  fx.render(k,f)
  el('time').value=Math.floor(f);el('counter').textContent=(f/24).toFixed(2)+' s  ·  '+Math.floor(f)+' / 191'
  Array.from(el('beats').children).forEach((b,j)=>b.classList.toggle('on',f>=tracks[k].at[j]&&f<(tracks[k].at[j+1]??192)))
  dirty=false
 }
 requestAnimationFrame(loop)
}
if(location.search.includes('test'))window.capture={fx,renderer}
else{choose(location.hash==='#leap'?1:0);requestAnimationFrame(loop)}
