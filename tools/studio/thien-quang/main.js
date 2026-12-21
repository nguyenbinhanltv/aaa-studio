import * as T from 'three'
import {create} from '../../../packages/vfx/thien-quang/effect.mjs'
const $ = s => document.querySelector(s)
const renderer = new T.WebGLRenderer({canvas:$('canvas'), antialias:true})
renderer.setSize(1280,720,false)
const scene = new T.Scene(), camera = new T.PerspectiveCamera(42,16/9,.05,90)
const buffer = new T.WebGLRenderTarget(1280,720,{samples:2})
const post = new T.Scene(), fx = create(T,{base:buffer.texture})
post.add(fx.root)
const quadCamera = new T.OrthographicCamera(-1,1,1,-1,0,2)
function mesh(geo,color,x,y,z,parent=scene){
  const obj = new T.Mesh(geo,new T.MeshStandardMaterial({color,flatShading:true}))
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
scene.fog = new T.FogExp2(0x253355,.055)
scene.background = scene.fog.color
const sky = new T.HemisphereLight(0xddeaff,0x54489a,1.6)
const sun = new T.DirectionalLight(0xfff1d9,2)
sun.position.set(4,6,-3)
scene.add(sky,sun)
mesh(new T.CylinderGeometry(13,13,.3,96),0x96a7c6,0,-.15,0)
for(const r of [2,2.08,5,5.2,8,11]){
  mesh(new T.RingGeometry(r,r+.045,96),0x454c72,0,.005,0).rotation.x=-Math.PI/2
}
for(let i=0;i<24;i++){
  const a=i*Math.PI/12, x=11*Math.sin(a), z=11*Math.cos(a)
  mesh(new T.BoxGeometry(.65,7,.65),0x452f47,x,3,z).rotation.y=a
  mesh(new T.BoxGeometry(.9,.28,.9),0xba8663,x,.5,z).rotation.y=a
}
function proxy(x,z,color){
  const g=new T.Group()
  g.position.set(x,0,z)
  scene.add(g)
  mesh(new T.IcosahedronGeometry(.16,1),0xd1deee,0,1.59,0,g)
  mesh(new T.CylinderGeometry(.23,.11,.54,6),color,0,1.13,0,g)
  mesh(new T.CylinderGeometry(.11,.34,.78,8),color,0,.47,0,g)
  for(const side of [-1,1]){
    mesh(new T.OctahedronGeometry(.13),color,side*.25,1.14,0,g).scale.y=2.5
  }
  return g
}
const actor=proxy(0,2,0x4664ac)
proxy(0,-2,0x293456)
const shots=[
  // frame, camera xyz, look-at xyz
  [0,0,1.58,3.3,0,1.38,2],[26,0,1.55,2.8,0,1.49,2],
  [27,0,2,8,0,2,2],[103,0,2,6,0,2,2],
  [104,2,1,3,0,1.65,2],[162,1,1.5,3,0,1.45,2],
  [163,0,5,8,0,.8,0],[277,0,3,6,0,1,0],[298,1,1.6,4,0,1,0],
  [299,1,.55,3,0,1.4,2],[369,1,.5,4,0,1.75,2],
  [370,0,1.6,2.8,0,1.55,2],[386,0,1.6,2.8,0,1.55,2],
  [387,0,2,10,0,2.5,2],[505,0,2,9,0,2.5,2],
  [506,2,2.6,6,0,1,0],[620,2,2,5,0,1,0],[659,0,3,7,0,1,0]
]
const slider=$('input'), video=$('video'), mode=$('#mode')
const beats=[[0,'Tích lực'],[27,'Cột sáng'],[163,'Sóng lan'],[210,'Hồi chiêu'],[299,'Hội tụ'],[450,'Va chạm'],[506,'Quét trắng'],[554,'Bùng nổ'],[610,'Tan biến']]
let frame=0, start=0, request=0
const speed=()=>parseFloat($('#rate').value)
function draw(n){
  frame=T.MathUtils.clamp(Math.round(n),0,659)
  const i=shots.findLastIndex(s=>s[0]<=frame), a=shots[i], b=shots[i+1]||a
  const t=(frame-a[0])/(b[0]-a[0]||1)
  const v=a.map((x,j)=>x+(b[j]-x)*t)
  camera.position.set(v[1],v[2],v[3])
  camera.lookAt(v[4],v[5],v[6])
  if(mode.selectedIndex===3){camera.position.set(5,4,8);camera.lookAt(0,1,0)}
  actor.position.y=frame>=27&&frame<163?.52*Math.sin(Math.PI*(frame-27)/136):0
  renderer.setRenderTarget(buffer)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  fx.seek(frame,{mode:mode.selectedIndex})
  renderer.render(post,quadCamera)
  slider.value=frame/659
  $('#value').textContent=(frame/659).toFixed(4)
  $('output').textContent='F '+String(frame).padStart(3,'0')+' / 659    '+(frame/60).toFixed(3)+' s'
  $('#phase').textContent=beats.findLast(b=>b[0]<=frame)[1]
  if(video.src && (!request || Math.abs(video.currentTime-frame/60)>.08)) video.currentTime=(frame+.2)/60
}
function pause(){
  cancelAnimationFrame(request)
  request=0
  video.pause()
  $('#play').textContent='Phát ␣'
}
function seek(n){pause();draw(n)}
function play(from=frame){
  pause()
  start=performance.now()-(from===659?0:from)*1000/60/speed()
  function tick(){
    const n=Math.floor((performance.now()-start)*.06*speed())
    if(n>=660)return seek(659)
    request=requestAnimationFrame(tick)
    if(n!==frame)draw(n)
  }
  $('#play').textContent='Dừng ␣'
  if(video.src){video.currentTime=from===659?0:from/60;video.playbackRate=speed();video.play()}
  tick()
}
$('#play').onclick=()=>request?seek(frame):play()
$('#replay').onclick=()=>play(0)
$('#prev').onclick=()=>seek(frame-1)
$('#next').onclick=()=>seek(frame+1)
slider.oninput=()=>seek(slider.value*659)
mode.onchange=()=>draw(frame)
$('#rate').onchange=()=>{if(request)play()}
$('#file').onchange=e=>{
  const file=e.target.files[0]
  if(!file)return
  pause()
  if(video.src)URL.revokeObjectURL(video.src)
  video.onloadedmetadata=()=>seek(frame)
  video.src=URL.createObjectURL(file)
  video.hidden=$('#split').hidden=false
}
$('#split').onclick=()=>{video.hidden=!video.hidden}
window.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const id={KeyR:'replay',Space:'play',ArrowLeft:'prev',ArrowRight:'next'}[e.code]
  if(id){e.preventDefault();$('#'+id).click()}
}
draw(420)
