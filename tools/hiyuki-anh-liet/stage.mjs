import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { sample } from '../hiyuki-lightning/score.mjs'
import { frames } from './score.mjs'
import { create, lensPass } from './rift.mjs'
import { sentinel } from './sentinel.mjs'

const V=(...a)=>new T.Vector3(...a)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
renderer.setSize(innerWidth,innerHeight)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0x0b0c19)
const camera=new T.PerspectiveCamera(32,16/9,.05,140)
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4})
const composer=new EffectComposer(renderer,rt)
composer.addPass(new RenderPass(scene,camera))
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.32,.47,.73)
composer.addPass(bloom)
const lens=lensPass()
composer.addPass(lens)
composer.addPass(new OutputPass())
const sun=new T.DirectionalLight(0xffeee6,1.72)
sun.position.set(-5,10,8)
sun.target.position.set(0,0,5.25);scene.add(sun.target)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.05,far:20})
sun.shadow.bias=-.00025
sun.shadow.normalBias=.011
const rim=new T.DirectionalLight(0xb8bbff,3.18)
rim.position.set(3,3,-2)
scene.add(sun,rim,new T.HemisphereLight(0xe2e6ff,0x9987be,1.04))

const uniforms={footL:{value:V()},footR:{value:V()},core:{value:V()},burst:{value:0},scar:{value:0},mark:{value:0}}
const floor=new T.Mesh(new T.PlaneGeometry(210,210),new T.ShaderMaterial({
 uniforms,
 vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;uniform vec3 footL,footR,core;uniform float burst,scar,mark;
 float hash(vec2 p){vec3 n=fract(p.xyx*.1031);n+=dot(n,n.yzx+33.33);return fract((n.x+n.y)*n.z);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 float ao(vec3 foot){vec2 d=(p.xz-foot.xz)*vec2(1.6,1.0);return exp(-dot(d,d)*17.-max(0.,foot.y-.15)*13.);}
 void main(){
  vec2 q=p.xz;vec2 uv=(q+vec2(.58,.21))/1.165;
  vec2 id=floor(uv);vec2 cell=abs(fract(uv)-.5);
  float seam=smoothstep(.482,.5,max(cell.x,cell.y));
  float rough=.29*noise(q*2.)+.27*noise(q*14.)+.28*noise(q*68.)+.16*hash(floor(q*207.));
  vec3 c=mix(vec3(.026,.026,.042),vec3(.127,.133,.174),mod(id.x+id.y,2.));
  c*=(.56+.33*hash(id)+.54*rough)*(1.-seam*.65);
  vec3 view=normalize(cameraPosition-p);
  float refl=pow(max(.0,dot(reflect(-view,vec3(0,1,0)),normalize(vec3(3.,4.,3.)))),7.);
  c+=vec3(.1,.12,.17)*refl*(.26+rough);
  c*=1.-.8*max(ao(footL),ao(footR));
  vec2 d=q-vec2(0.,10.5);float r=length(d);
  c*=1.-.69*exp(-dot(d,d)*3.);
  c*=1.-.79*mark*exp(-length(q)*1.21);
  float a=atan(d.y,d.x);
  float perimeter=2.17+.21*sin(a*9.)+.11*sin(a*22.)+rough*.69;
  float burnt=(1.-smoothstep(.4,perimeter,r));
  c*=1.-min(.96,scar*burnt*(.48+rough*1.31));
  c+=mix(vec3(.29,.045,.94),vec3(1.,.18,.38),smoothstep(3.,6.,burst))*burst*exp(-.84*length(q-core.xz))*(.35+rough*1.24);
  c+=vec3(.33,.054,.76)*scar*burst*exp(-abs(r-perimeter)*4.);
  float depth=length(p-cameraPosition);
  c=mix(c,vec3(.038,.039,.065)*(.38+.85*noise(q*.078)),smoothstep(11.,31.,depth));
  gl_FragColor=vec4(mix(.56*c,vec3(.004,.004,.01),smoothstep(23.,68.,depth)),1.);
 }`
}))
floor.rotation.x=-Math.PI/2
scene.add(floor)
const shadow=new T.Mesh(new T.PlaneGeometry(32,32),new T.ShadowMaterial({opacity:.64}))
shadow.position.set(0,.004,5);shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true
scene.add(shadow)
const opponent=sentinel(scene)
// Time, look-at Z and Y, horizontal radius, elevation and azimuth in degrees.
const wide=[
 [0,1.6,1.11,12.96,25,45],[13,1.38,1.14,13.92,25,45],[110,1.38,1.14,13.92,25,45],
 [178,1.52,1.14,13.8,25,45],[183,2.74,1.16,12.4,26,46],[188,9.21,1.35,10.55,30,50],
 [193,10.5,1.14,9.41,32,51],[249,10.5,1.14,9.52,32,51],[257,10.33,2.69,11.23,32,51],
 [284,10.23,2.77,11.67,32,51],[290,10.5,1.42,8.91,33,51],[304,10.43,1.35,9.44,33,51],
 [344,10.32,1.43,11.72,30,50],[391,10.14,1.49,12.9,29,49],[451,10.14,1.49,12.9,29,49]
]
const film=[
 [0,.62,1,6.24,16,113],[30,.49,1,5.16,13,128],[64,.43,1.03,4.58,12,135],
 [91,.33,1.01,5.15,19,109],[113,.55,1.05,5.47,21,85],
 [129,1.43,1.01,8.52,25,59],[137,3.58,.98,11.85,26,50],
 [149,4.07,1.05,11.93,27,49],[165,3.21,1.08,11.25,28,48],
 [180,2.28,1.1,9.14,26,44],[184,3.54,.92,9.31,24,42],
 [189,9.66,1.14,6.99,23,43],[194,10.43,1.18,6.57,24,46],
 [213,10.49,1.24,6.35,21,51],[232,10.56,1.09,6.86,19,59],
 [248,10.47,1.13,7.04,22,64],[258,10.21,2.72,11.46,17,72],
 [273,10.14,2.98,11.75,10,79],[283,10.03,2.84,11.57,9,85],
 [289,10.34,1.56,7.69,20,88],[293,10.43,1.63,8.58,26,90],
 [307,10.39,1.28,8.19,28,95],[333,10.23,1.13,6.23,23,108],
 [363,9.95,1.02,6.07,18,119],[410,9.94,.986,5.6,13,127],[451,9.91,1,5.53,12,130]
]
new GLTFLoader().load(window.asset,g=>{
 const model=g.scene
 scene.add(model)
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true}})
 model.getObjectByName('katana').traverse(o=>{if(o.isMesh){
  o.material=o.material.clone()
  o.material.emissive.setHex(0xddadff)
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
 const rift=create(scene,trace,uniforms)
 window.seek=(f,view)=>{
  pose(f);opponent(f)
  uniforms.footL.value.copy(P('footL'));uniforms.footR.value.copy(P('footR'))
  const on=view!=='clean'
  const [z,y,r,elev,yaw]=sample(view==='wide'?wide:film,f)
  const a=yaw*Math.PI/180
  camera.position.set(-r*Math.sin(a),y+r*Math.tan(elev*Math.PI/180),z-r*Math.cos(a))
  camera.lookAt(0,y,z)
  camera.updateMatrixWorld(true)
  for(const [key,point] of Object.entries({tip:trace[f].tip,head:trace[f].head.clone().add(V(0,.29,0)),
    footL:uniforms.footL.value,footR:uniforms.footR.value})){
   const {x,y}=point.clone().project(camera)
   const edge=Math.max(Math.abs(x),Math.abs(y))
   if(!bounds[key]||edge>bounds[key].edge)bounds[key]={edge,f}
  }
  rift(f,on,camera)
  lens.enabled=on
  lens.uniforms.frame.value=f
  composer.render(1/60)
 }
 window.stats=()=>({bounds,gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
})
