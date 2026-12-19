import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { sample } from '../hiyuki-lightning/score.mjs'
import { frames } from './score.mjs'
import { create } from './storm.mjs'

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
composer.addPass(new OutputPass())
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
const uniforms={glint:{value:new T.Vector4()},footL:{value:V()},footR:{value:V()},center:{value:V()},strike:{value:V()},flux:{value:0},crater:{value:0}}
const plane=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShaderMaterial({
 uniforms,
 vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;uniform vec4 glint;uniform vec3 footL,footR,center,strike;uniform float flux,crater;
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float ao(vec3 v){vec2 d=(p.xz-v.xz-vec2(0,.045))*vec2(1.6,1.);return exp(-dot(d,d)*22.-max(0.,v.y-.15)*12.);}
 void main(){
 vec2 q=p.xz-vec2(0.,2.);float d=length(q*vec2(.94,.66));
 float g=n(2.1*q)*.3+n(q*9.)*.23+n(q*39.)*.21+hash(floor(q*190.))*.26;
 vec3 mid=vec3(.104,.111,.154)*(.73+.5*g);
 vec3 c=mix(mid,vec3(.005,.007,.018),smoothstep(2.,15.,d));
 c+=vec3(.026,.029,.048)*exp(-d*.135)*(.64+.36*n(q*.63));
 c*=1.-.8*max(ao(footL),ao(footR));
 c*=1.-.28*exp(-length(p.xz-center.xz)*1.3-max(0.,center.y-.88)*2.);
 vec2 b=p.xz-strike.xz;
 float r=length(b);
 float a=atan(b.y,b.x);
 float edge=1.2+.34*sin(7.*a)+.12*sin(27.*a)+g*.31;
 float scar=(1.-smoothstep(.18,edge,r))*(.7+.6*g);
 c*=1.-clamp(crater*scar,0.,.95);
 c+=vec3(.21,.26,.61)*flux*exp(-1.56*r)*(.55+g);
 vec2 toEye=normalize(cameraPosition.xz-glint.xy);
 vec2 delta=p.xz-glint.xy;
 float len=dot(delta,toEye);
 float side=delta.x*toEye.y-delta.y*toEye.x;
 float reflected=exp(-side*side*1.35-pow(abs(len-glint.z),2.)*.18);
 c+=glint.w*vec3(.72,.79,1.42)*reflected*(.6+.74*g);
 gl_FragColor=vec4(c*.78,1.);}`
}))
plane.rotation.x=-Math.PI/2
scene.add(plane)
const shadow=new T.Mesh(new T.PlaneGeometry(24,24),new T.ShadowMaterial({opacity:.53}))
shadow.rotation.x=-Math.PI/2
shadow.position.y=.003
shadow.receiveShadow=true
scene.add(shadow)
const moves=[
 [0,-5.35,1.71,3.55,.6,1.024],[28,-5.54,1.65,3.04,.63,1.158],
 [65,-5.51,1.52,2.39,.68,1.03],[85,-5.14,1.39,1.8,.75,1.01],
 [96,-6.11,1.79,1.7,1.29,1.11],[122,-6.35,1.82,1.72,1.62,1.17],
 [147,-6.78,2.61,1.43,1.96,1.2],[168,-7.11,2.79,1.2,2.44,1.16],
 [185,-6.56,2.03,1.96,2.53,1.26],[200,-8.34,3.48,3.5,2.58,1.88],
 [215,-8.66,3.77,4.6,2.65,1.98],[222,-8.13,3.21,4.8,2.86,1.93],
 [231,-9.11,3.69,4.85,3.41,1.27],[242,-9.96,4.16,4.94,3.83,1.12],
 [270,-7.96,3.14,5.54,3.92,1.09],[297,-6.66,2.37,6.43,3.45,1.03],
 [340,-5.07,1.64,6.27,3.045,1.01],[416,-4.33,1.34,5.97,2.908,.986]
]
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
 const storm=create(scene,trace,uniforms)
 window.seek=(f,view)=>{
  pose(f)
  uniforms.footL.value.copy(P('footL')); uniforms.footR.value.copy(P('footR')); uniforms.center.value.copy(P('hips'))
  const on=!['clean','side'].includes(view)
  storm(f,on,view==='wide')
  let [x,y,z,focus,aim]=sample(moves,f)
  if(view==='wide'){
   const travel=T.MathUtils.smoothstep(f,90,244)
   x=-16.25;y=5.62;z=2.95;focus=2.93+.38*travel;aim=1.01+.47*travel
  }
  if(view==='side'){x=-8.14;y=1.42;z=2.05;focus=2.05;aim=1.92}
  camera.position.set(x,y,z)
  camera.lookAt(0,aim,focus)
  composer.render(1/60)
 }
 window.stats=()=>({gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
})
