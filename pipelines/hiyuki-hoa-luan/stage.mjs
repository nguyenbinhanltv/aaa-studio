import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { stage, shot } from '../../projects/studio-demo/content/effects/hiyuki-hoa-luan/set.mjs'
import { frames } from './score.mjs'

const V=(...a)=>new T.Vector3(...a)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
renderer.setSize(innerWidth,innerHeight)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0x0c151c)
const camera=new T.PerspectiveCamera(32,16/9,.05,140)
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
const composer=new EffectComposer(renderer,rt)
composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.34,.49,.86)
composer.addPass(bloom)

const sun=new T.DirectionalLight(0xfff1df,2.01)
sun.position.set(-5,9,4)
sun.target.position.set(0,0,1.2);scene.add(sun.target)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.05,far:20})
sun.shadow.bias=-.00025
sun.shadow.normalBias=.011
const rim=new T.DirectionalLight(0xadc9e9,3.05)
rim.position.set(3,3,-2)
scene.add(sun,rim,new T.HemisphereLight(0xe6f3ff,0xa77a6a,1.21))

new GLTFLoader().load(window.asset,g=>{
 const model=g.scene
 scene.add(model)
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true}})
 model.getObjectByName('katana').traverse(o=>{if(o.isMesh){
  o.material=o.material.clone()
  o.material.emissive.setHex(0xf8c79f)
  o.material.emissiveIntensity=.68
 }})
 const mixer=new T.AnimationMixer(model)
 const action=mixer.clipAction(g.animations[0]).setLoop(T.LoopOnce,1)
 action.clampWhenFinished=true
 action.play()
 const grip=model.getObjectByName('katana_gripR')
 const pose=f=>{action.paused=false;action.time=f/60;mixer.update(0);model.updateMatrixWorld(true)}
 const P=n=>model.getObjectByName(n).getWorldPosition(V())
 const trace=[]
 for(let f=0;f<frames;f++){
  pose(f)
  trace.push({root:P('hips'),g:grip.getWorldPosition(V()),tip:grip.localToWorld(V(0,.794,0)),head:P('head')})
 }
 const bounds={}
 const {uniforms,draw,lens}=stage(scene,trace)
 composer.addPass(lens)
 composer.addPass(new OutputPass())
 window.seek=(f,view)=>{
  pose(f)
  uniforms.feetA.value.copy(P('footL'));uniforms.feetB.value.copy(P('footR'));uniforms.hip.value.copy(trace[f].root)
  const on=view!=='clean'
  const [x,y,z,aim,focus]=shot(f,view)
  camera.position.set(x,y,z)
  camera.lookAt(0,aim,focus)
  camera.updateMatrixWorld(true)
  for(const [key,point] of Object.entries({tip:trace[f].tip,head:trace[f].head.clone().add(V(0,.29,0)),
    footL:uniforms.feetA.value,footR:uniforms.feetB.value})){
   const {x,y}=point.clone().project(camera)
   const edge=Math.max(Math.abs(x),Math.abs(y))
   if(!bounds[key]||edge>bounds[key].edge)bounds[key]={edge,f}
  }
  draw(f,on,camera,view)
  lens.enabled=on
  lens.uniforms.frame.value=f
  composer.render(1/60)
 }
 window.stats=()=>({bounds,gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
})
