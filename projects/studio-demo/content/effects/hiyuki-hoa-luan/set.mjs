import * as T from 'three'
import { sample } from '../hiyuki-lightning/score.mjs'
import { create, lensPass } from './flame.mjs'
const V=(...a)=>new T.Vector3(...a)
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

export function shot(f,view){
  const [z,y,r,elev,yaw]=sample(view==='wide'?wide:film,f)
  const a=yaw*Math.PI/180
  return [-r*Math.sin(a),y+r*Math.tan(elev*Math.PI/180),z-r*Math.cos(a),y,z]
}

// Geometry and uniforms stay in stand coordinates, even when Studio moves the stand.
export function stage(scene,trace){
 const uniforms={feetA:{value:V()},feetB:{value:V()},hip:{value:V()},impact:{value:V()},time:{value:-1}}
 const floor=new T.Mesh(new T.PlaneGeometry(210,210),new T.ShaderMaterial({
  uniforms,
  vertexShader:`varying vec3 p,localEye;
  void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);p-=modelMatrix[3].xyz;localEye=cameraPosition-modelMatrix[3].xyz;}`,
  fragmentShader:`
  varying vec3 p,localEye;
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
   vec3 view=normalize(localEye-p);
   float refl=pow(max(.0,dot(reflect(-view,vec3(0,1,0)),normalize(vec3(2.,5.,-1.)))),14.);
   c+=vec3(.091,.11,.14)*refl*(.26+rough);
   c*=1.-.8*max(ao(feetA),ao(feetB));
   vec2 fromRoot=q-hip.xz;
   c*=1.-.26*exp(-2.*dot(fromRoot,fromRoot)-max(0.,hip.y-.84));
   float depth=length(p-localEye);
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
    float rim=exp(-abs(outline-(.5+growth*2.5))*4.);
    c+=vec3(1.,.25,.045)*(wave*(.76*exp(-.82*r)+rim)+.8*band(74.,79.,82.,86.)*exp(-.51*r))*(.63+rough*.76+turbulence*.66);
   }
   gl_FragColor=vec4(mix(c,vec3(.003,.007,.011),smoothstep(25.,63.,depth)),1.);
  }`
 }))
 floor.rotation.x=-Math.PI/2
 floor.userData.floor=true
 scene.add(floor)
 const shadow=new T.Mesh(new T.PlaneGeometry(32,32),new T.ShadowMaterial({opacity:.59}))
 shadow.position.set(0,.003,1);shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true
 scene.add(shadow)

 const draw=create(scene,trace,uniforms)
 return {uniforms,lens:lensPass(),draw(f,on,camera,view){
  draw(f,on,camera)
 }}
}
