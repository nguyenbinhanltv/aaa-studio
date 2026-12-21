import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { stage, shot } from '../../projects/studio-demo/content/effects/hiyuki-loi-giang/set.mjs'
import { frames } from './score.mjs'

const V=(...a)=>new T.Vector3(...a)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
renderer.setSize(innerWidth,innerHeight)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0x0d0f20)
const camera=new T.PerspectiveCamera(32,16/9,.05,140)
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
const composer=new EffectComposer(renderer,rt)
composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.32,.47,.73)
composer.addPass(bloom)

const sun=new T.DirectionalLight(0xfff4ed,2)
sun.position.set(-4,7,5)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-5,right:6,top:5,bottom:-5,near:.05,far:20})
sun.shadow.bias=-.00025
sun.shadow.normalBias=.011
const rim=new T.DirectionalLight(0xc1caff,3.7)
rim.position.set(3,3,-2)
scene.add(sun,rim,new T.HemisphereLight(0xe2e6ff,0xa9afd8,1.43))

// Continuous charcoal-grey cyclorama. Pools use world coordinates, not the actor's UVs.
new GLTFLoader().load(window.asset,g=>{
 const model=g.scene
 scene.add(model)
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true}})
 model.getObjectByName('katana').traverse(o=>{if(o.isMesh){
  o.material=o.material.clone()
  o.material.emissive.setHex(0x99c4ff)
  o.material.emissiveIntensity=.86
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
 const {uniforms,draw}=stage(scene,trace)
 composer.addPass(new OutputPass())
 window.seek=(f,view)=>{
  pose(f)
  uniforms.footL.value.copy(P('footL')); uniforms.footR.value.copy(P('footR')); uniforms.center.value.copy(P('hips'))
  const on=!['clean','side'].includes(view)
  const [x,y,z,aim,focus]=shot(f,view)
  camera.position.set(x,y,z)
  camera.lookAt(0,aim,focus)
  draw(f,on,camera,view)
  composer.render(1/60)
 }
 window.stats=()=>({gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
})
