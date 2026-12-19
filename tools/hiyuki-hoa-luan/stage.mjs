import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { sample } from '../hiyuki-lightning/score.mjs'
import { frames } from './score.mjs'
import { create, lensPass } from './flame.mjs'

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
const lens=lensPass()
composer.addPass(lens)
composer.addPass(new OutputPass())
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

const uniforms={feetA:{value:V()},feetB:{value:V()},hip:{value:V()},impact:{value:V()},time:{value:-1}}
const floor=new T.Mesh(new T.PlaneGeometry(210,210),new T.ShaderMaterial({
 uniforms,
 vertexShader:`varying vec3 p;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`
 varying vec3 p;
 uniform vec3 feetA,feetB,hip,impact;
 uniform float time;
 float hash(vec2 p){vec3 n=fract(p.xyx*.1031);n+=dot(n,n.yzx+33.33);return fract((n.x+n.y)*n.z);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 float rock(vec2 q){
  return noise(q)*.5+noise(q*2.43)*.26+noise(q*5.03)*.15+noise(q*12.4)*.09;
 }
 float ao(vec3 foot){vec2 d=(p.xz-foot.xz)*vec2(1.6,1.0);return exp(-dot(d,d)*17.-max(0.,foot.y-.15)*13.);}
 float band(float a,float b,float c,float d){return smoothstep(a,b,time)*(1.-smoothstep(c,d,time));}
 void main(){
  vec2 q=p.xz;vec2 uv=(q+vec2(.24,.12))/.663;
  vec2 id=floor(uv);vec2 cell=abs(fract(uv)-.5);
  float seam=smoothstep(.48,.5,max(cell.x,cell.y));
  float rough=.27*noise(q*2.)+.31*noise(q*14.)+.26*noise(q*68.)+.16*hash(floor(q*207.));
  vec3 c=mix(vec3(.059,.074,.085),vec3(.246,.27,.296),mod(id.x+id.y,2.));
  c*=(.58+.24*hash(id)+.55*rough)*(1.-seam*.58);
  vec3 view=normalize(cameraPosition-p);
  float refl=pow(max(.0,dot(reflect(-view,vec3(0,1,0)),normalize(vec3(2.,5.,-1.)))),14.);
  c+=vec3(.091,.11,.14)*refl*(.26+rough);
  c*=1.-.8*max(ao(feetA),ao(feetB));
  vec2 fromRoot=q-hip.xz;
  c*=1.-.26*exp(-2.*dot(fromRoot,fromRoot)-max(0.,hip.y-.84));
  float depth=length(p-cameraPosition);
  float fog=smoothstep(14.,34.,depth);
  c=mix(c,vec3(.019,.027,.036)*(.5+.85*noise(q*.078)),fog);
  if(time>=0.){
   float ignition=band(.1,3.,8.,18.);
   float passing=band(27.,35.,66.,73.);
   vec2 scratch=q*vec2(2.8,.78)+vec2(0.,.48);
   float drag=1.-smoothstep(.21,1.5,length(scratch)+(.5-rough)*1.73);
   c*=1.-.92*drag*band(1.,6.,141.,205.);
   c+=vec3(1.,.222,.017)*ignition*exp(-length(scratch)*.86)*2.;
   c+=vec3(1.,.154,.012)*band(5.,11.,32.,81.)*drag*pow(rough,7.)*23.;
   c+=vec3(1.,.139,.007)*passing*exp(-length(fromRoot)*1.42)*.67;
   vec2 d=q-impact.xz;
   float r=length(d),a=atan(d.y,d.x);
   float turbulence=rock(d*2.16)-.5;
   float outline=r+.14*sin(a*9.)+.08*sin(a*19.)+1.32*turbulence;
   float growth=smoothstep(67.,80.,time);
   float charred=(1.-smoothstep(1.41*growth,2.63*growth+.1,outline))*band(67.,74.,230.,320.);
   float vein=abs(.5-rock(d*2.44+rock(d*5.)*.58));
   float radial=abs(sin(12.*a+8.*turbulence+noise(d*7.)+.38*r));
   float fissure=exp(-vein*68.)+.77*exp(-radial*13.);
   float hot=band(69.,83.,133.,239.);
   float flicker=.58+.5*noise(d*5.3+time*.047);
   float fuel=hot*(.85+.45*turbulence)+.16-r*.175;
   float coal=charred*max(.0,fuel)*flicker*(.65+.85*exp(-1.61*r)+.44*band(75.,84.,102.,128.));
   float wave=band(67.,72.,79.,87.);
   c*=1.-charred*(.94+.06*turbulence);
   c+=.026*rough*charred;
   c+=vec3(1.,.174,.007)*coal*(.15+fissure*3.77+24.*pow(rough,7.));
   c+=vec3(1.,.52,.061)*coal*coal*pow(fissure,2.)*1.75;
   c+=vec3(1.,.32,.059)*(wave*2.81*exp(-.58*r)+1.68*band(74.,79.,82.,86.)*exp(-.414*r))*(.63+rough*.76+turbulence*.66);
  }
  gl_FragColor=vec4(mix(c,vec3(.003,.007,.011),smoothstep(25.,63.,depth)),1.);
 }`
}))
floor.rotation.x=-Math.PI/2
scene.add(floor)
const shadow=new T.Mesh(new T.PlaneGeometry(32,32),new T.ShadowMaterial({opacity:.59}))
shadow.position.set(0,.003,1);shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true
scene.add(shadow)
// Look-at along Z, elevation of the target, horizontal distance, pitch and azimuth.
const wide=[[0,1.6,1.04,14.37,30,113],[1,1.48,1.04,14.47,30,113],[251,1.48,1.04,14.47,30,113]]
const film=[
 [0,-.88,1.27,7.45,16,111],[6,-.91,1.78,7.59,15,110],
 [13,-1.27,1.61,7.02,15,106],[22,-1.86,1.09,5.99,14,103],
 [29,-1.87,1.01,5.66,12,102],[36,-1.28,1.66,7.21,14,106],
 [46,.06,1.95,8.18,18,115],[55,1.52,1.86,8.66,20,121],
 [63,3.07,1.59,8.94,22,118],[68,4.06,1.31,9.24,23,113],
 [73,4.39,1.41,10.77,26,110],[81,4.61,1.44,11.21,29,109],
 [95,4.61,1.21,9.91,31,114],[119,4.28,1.15,8.61,24,121],
 [145,4.04,.99,7.32,16,129],[172,3.99,.99,6.42,13,135],
 [211,3.91,.97,5.83,11,139],[251,3.86,.97,5.58,11,141]
]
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
 const wheel=create(scene,trace,uniforms)
 window.seek=(f,view)=>{
  pose(f)
  uniforms.feetA.value.copy(P('footL'));uniforms.feetB.value.copy(P('footR'));uniforms.hip.value.copy(trace[f].root)
  const on=view!=='clean'
  const [z,y,r,elev,yaw]=sample(view==='wide'?wide:film,f)
  const a=yaw*Math.PI/180
  camera.position.set(-r*Math.sin(a),y+r*Math.tan(elev*Math.PI/180),z-r*Math.cos(a))
  camera.lookAt(0,y,z)
  camera.updateMatrixWorld(true)
  for(const [key,point] of Object.entries({tip:trace[f].tip,head:trace[f].head.clone().add(V(0,.29,0)),
    footL:uniforms.feetA.value,footR:uniforms.feetB.value})){
   const {x,y}=point.clone().project(camera)
   const edge=Math.max(Math.abs(x),Math.abs(y))
   if(!bounds[key]||edge>bounds[key].edge)bounds[key]={edge,f}
  }
  wheel(f,on,camera)
  lens.enabled=on
  lens.uniforms.frame.value=f
  composer.render(1/60)
 }
 window.stats=()=>({bounds,gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
})
