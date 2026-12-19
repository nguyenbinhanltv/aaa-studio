// Standalone Eclipse. Scene units are inferred from a single shot.
const {sin,cos,PI,exp,max,min,abs}=Math, TAU=PI*2
function S(a,b,x){const q=min(1,max(0,(x-a)/(b-a)));return q*q*(3-2*q)}
function curve(f,keys){
 for(let i=1;i<keys.length;i++){
  let [a,u]=keys[i-1],[b,v]=keys[i]
  if(f<=b)return u+(v-u)*max(0,(f-a)/(b-a))
 }
 return keys.at(-1)[1]
}
export const beats=[0,172,294,414,555,660]
export function cameraShot(cam,f){
 const rise=curve(f,[[0,1.32],[180,1.5],[210,5.5],[265,6.85],[555,6.85],[575,5.4],[601,2.3],[630,2.3],[673,7.1],[779,8.9]])
 const D=curve(f,[[0,18],[45,16],[101,11.9],[140,13],[155,17],[180,19],[215,15.1],[548,15.1],[564,15],[608,12.6],[628,12.9],[660,15.7],[779,14.8]])
 const cy=curve(f,[[0,.25],[45,.303],[102,.37],[130,.39],[154,.26],[164,.17],[173,.032],[180,.035]])
 const base=curve(f,[[170,.84],[180,.83],[214,.65],[268,.63],[365,.654],[480,.66],[550,.646],[565,.68],[600,.681],[622,.695],[668,.62],[779,.59]])
 let kick=0
 for(const x of beats.slice(1,5))if(f>=x)kick+=exp(-(f-x)/13)
 const focal=875, yaw=.1*sin(f*.018)+S(180,550,f)*.28
 const pitch1=Math.atan2(10-rise,D)-Math.atan((.5-cy)*720/focal)
 const pitch2=Math.atan2(-rise,D)+Math.atan((base-.5)*720/focal)
 const pitch=pitch1+(pitch2-pitch1)*S(160,181,f)+.008*kick*sin(f*2.39)
 cam.fov=2*Math.atan(360/focal)*180/PI
 cam.position.set(D*sin(yaw),rise,D*cos(yaw))
 const x=curve(f,[[0,-.09],[52,-.053],[85,.024],[120,.026],[161,-.016],[194,.018],[237,-.04],[330,-.016],[530,.01],[650,-.01],[779,.003]])
 cam.rotation.order='YXZ'
 cam.rotation.set(pitch,yaw+x*1280/focal+.011*kick*cos(f*1.56),.006*sin(f*.067)+.012*kick*cos(f))
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
export function create(T,{fragmentShader='',seed=271}={}){
 const root=new T.Group(),random=()=> (seed=seed*16807%2147483647)/2147483647
 const a=new Uint8Array(256*256*2)
 for(let i=0;i<a.length;i+=2)a[i]=random()*256
 for(let i=0;i<65536;i++)a[2*i+1]=a[2*((((i>>8)+17)&255)*256+((i+37)&255))]
 const field=new T.DataTexture(a,256,256,T.RGFormat)
 field.wrapS=field.wrapT=T.RepeatWrapping;field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true
 const u={}
 for(const [name,value] of Object.entries({field,frame:0,saturation:1,strength:1,flashMode:1,sizeFactor:1,detail:30,clean:0,sun:new T.Vector3(0,10,0),moon:new T.Vector3(),radius:0,disk:0,blast:0,anchor:new T.Vector3()}))u[name]={value}
 const volume=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,vertexShader:`varying vec3 ray;
  void main(){
   ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
   gl_Position=vec4(position.xy,1.,1.);
  }`,fragmentShader,depthWrite:true,depthTest:true}))
 volume.frustumCulled=false;volume.renderOrder=-99;root.add(volume)
 const group=new T.Group();root.add(group)
 const temp=new T.Object3D(),rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x2e2124,roughness:.84}),440)
 rocks.frustumCulled=false;group.add(rocks)
 const light=new T.PointLight(0xff9553,40,16,2)
 group.add(light,new T.HemisphereLight(0x8b96ac,0x473254,.39))
 const seeds=Array.from({length:2700},()=>[random()*TAU,random(),random(),random(),random()])
 const coords=new Float32Array(seeds.length*3), colors=new Float32Array(seeds.length*3)
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.BufferAttribute(coords,3));geom.setAttribute('color',new T.BufferAttribute(colors,3))
 const dust=new T.Points(geom,new T.ShaderMaterial({
  vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying vec3 lum;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(38./-p.z,1.,5.);lum=color;}`,
  fragmentShader:`varying vec3 lum;void main(){gl_FragColor=vec4(lum,1.-smoothstep(.05,.51,length(gl_PointCoord-.5)));}`
 }))
 dust.frustumCulled=false;group.add(dust)
 // Expanding banks of illuminated ejecta, depth-tested against the impact.
 const smokeGeo=new T.BufferGeometry(),smokePos=new Float32Array(240*3),smokeAge=new Float32Array(240*3)
 smokeGeo.setAttribute('position',new T.BufferAttribute(smokePos,3))
 smokeGeo.setAttribute('params',new T.BufferAttribute(smokeAge,3))
 const smoke=new T.Points(smokeGeo,new T.ShaderMaterial({
   uniforms:{field:u.field,frame:u.frame},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`attribute vec3 params;varying vec3 v;
    void main(){v=params;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(1400.*v.x/-p.z,1.,350.);}`,
   fragmentShader:`varying vec3 v;uniform sampler2D field;uniform float frame;
    void main(){vec2 p=gl_PointCoord-.5;
     vec2 s=p*4.+vec2(v.z*97.,frame*.023);
     float a=texture2D(field,s/256.).r;
     a+=.55*texture2D(field,(s*2.9+a*1.6)/256.).r;
     a+=.26*texture2D(field,(s*7.3+v.z*20.)/256.).r;
     float k=smoothstep(.36,1.32,a)*(1.-smoothstep(.04,.5,length(p)));
     vec3 col=frame>645.?vec3(.48,.36,.33):vec3(1.,.72,.52);
     gl_FragColor=vec4(col,k*v.y);}`
 }))
 smoke.frustumCulled=false;group.add(smoke)
 const paths=new T.BufferGeometry(),verts=new Float32Array(32*90*6),ink=new Float32Array(verts.length)
 paths.setAttribute('position',new T.BufferAttribute(verts,3));paths.setAttribute('color',new T.BufferAttribute(ink,3))
 const arcs=new T.LineSegments(paths,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 arcs.frustumCulled=false;group.add(arcs)
 let count,lines,particleRatio=1
 function rock(x,y,z,r,b,c){
   temp.position.set(x,y,z);temp.rotation.set(c,b*65,c*.7);temp.scale.set(r,r*(.47+b*b*1.44),r*(.61+b*.85))
   temp.updateMatrix();rocks.setMatrixAt(count++,temp.matrix)
 }
 function segment(p,q,v,blue){
  let idx=lines*6;verts.set(p,idx);verts.set(q,idx+3)
  for(let j=idx;j<idx+6;j+=3){ink[j]=v*(blue?.37:1);ink[j+1]=v*(blue?.78:.65);ink[j+2]=v*(blue?1:.21)}
  lines++
 }
 function seek(frame){
  const f=min(779,max(0,frame)),t=f/60
  u.frame.value=f;u.anchor.value.copy(root.position)
  const solar=1-S(107,151,f),nova=(.59*S(558,565,f)+.41*S(565,588,f))*(1-S(624,674,f)),size=u.sizeFactor.value
  u.radius.value=2.69*solar*size;u.disk.value=(1.97+.23*S(30,87,f))*solar*size
  const D=curve(f,[[0,18],[45,16],[101,11.9],[140,13],[155,17],[180,19]])
  const yaw=.1*sin(f*.018)
  u.moon.value.set(.269*D*sin(yaw)-3.52*(1-S(-9,68,f)),7.685,.269*D*cos(yaw))
  u.blast.value=nova
  const last=beats.filter(x=>x<=f).at(-1),age=(f-min(last,555))/60
  const beam=f>=172&&f<555,blue=f>=294&&f<414,hot=f>=555
  const flash=[[172,180],[294,300],[414,420],[555,563]].some(([i,j])=>f>=i&&f<j)
  group.visible=!u.clean.value&&!(flash&&u.flashMode.value)
  light.color.set(blue?0x55bfff:f>=414&&!hot?0xcb6aff:0xff9744)
  light.position.set(0,f<172?10:1,0);light.intensity=f<172?17:hot?42*nova+12:22
  count=0;lines=0
  if(f<179)for(let i=0;i<216;i++){
   let [a,b,c,v,h]=seeds[i],ang=a+t*.59,r=5.47*size+(c-.5)*.44
   let down=S(140,181,f)*h*3
   rock(r*cos(ang),10+r*.59*sin(ang+.56)+b*.36-down,r*.65*sin(ang)+v*.32,.036+.212*h**4,b,ang)
  }
  if(f>=174)for(let i=0;i<310;i++){
   const [a,b,c,v,h]=seeds[i],start=f-174-v*40,r=1.52+.69*c+.29*sin(a*6.)
   if(start<0)continue
   if(i<153){
     const k=S(0,23,start)
     rock(r*cos(a),-.14+.19*k*b,r*sin(a),(.058+.205*h*h)*k,b,a)
   }else{
     const fly=hot?age-v*.38:(t+v*8)%1.22
     if(fly<0)continue
     const y=fly*((hot?10:6)*h+1.8)-9*fly*fly
     if(y<0)continue
     let rr=1.04+fly*(hot?6:4.7)*c
     rock(rr*cos(a),y,rr*sin(a),(.009+.115*b*b*b)*(hot?1.65:1),v,fly*6)
   }
  }
  let num=0
  if(f>=172)for(let i=0;i<240;i++){
    const [a,b,c,v]=seeds[i+345]
    const edge=i<162
    const s=edge?age-v*.22:(t*.92+b)%1
    if(s<0||s>1.34)continue
    const r=edge?1+s*(5.3+3.8*c):1.38+1.36*c*s
    const y=edge?.06+s*v*1.72:s*1.76*b
    const opacity=edge?.112*Math.sin(Math.PI*s/1.34)**.72:.085*sin(s*PI)
    smokePos.set([r*cos(a),y,r*sin(a)],num*3)
    smokeAge.set([.53+s*.92+.41*b,opacity*(1-.48*S(630,779,f)),b],num*3)
    num++
  }
  smokeGeo.setDrawRange(0,num);smokeGeo.attributes.position.needsUpdate=smokeGeo.attributes.params.needsUpdate=true
  rocks.count=count;rocks.instanceMatrix.needsUpdate=true
  let n=0
  if(f>165)for(let i=0;i<seeds.length*particleRatio;i++){
    const [a,b,c,v,h]=seeds[i]
    const life=(t*.94+v)%1,rr=(.36+life*5.65*c)*(hot?1.4:1),y=life*(b*8.1+1.4-life*7.3)
    if(y<0||life>t-2.74)continue
    const k=5.4*h*h*(1-life)*S(165,192,f)*(1-.91*S(635,780,f))
    coords[n]=cos(a)*rr;coords[n+1]=y;coords[n+2]=sin(a)*rr
    colors[n]=k;colors[n+1]=k*(.46+.44*b);colors[n+2]=k*(blue?.9:.18);n+=3
  }
  geom.setDrawRange(0,n/3);geom.attributes.position.needsUpdate=geom.attributes.color.needsUpdate=true
  if(beam||solar>.01||nova>.05)for(let j=0;j<30;j++){
   const [a,b,c,v]=seeds[j]
   let prev
   for(let i=0;i<=90;i++){
    let q=i/90,w=q*PI,jitter=.044*sin(q*314+b*36+t*14)+.076*sin(q*56+c+t*7),p,lum
    if(beam){
     const y=q*10,ang=a+q*(5+8*v)-t*(2+4*b)+.22*sin(q*29+t*8+j)+jitter
     let r=(.44+b*.82+jitter+.13*cos(ang*3))*(blue?1.47:f>=414?1.83:1)*size*(1-S(532,555,f))
     p=[cos(ang)*r,y,sin(ang)*r];lum=( .004+.16*(.5+.5*sin(t*18+q*9+j))**3)*S(532,555,1087-f)
    }else{
     let ang=(j<15?2.37:-.11)+.018*(j%5)+.51*q+.082*sin(t*1.2),rad=(2.61+sin(w)**2*(.76+1.46*(.79+.12*cos(j*.25)))+jitter*.44)*(hot?nova:solar)*size
     p=[rad*cos(ang), (hot?1.29*nova:10)+rad*sin(ang),rad*.21*sin(q*6+a)]
     lum=1.52*sin(w)*(hot?nova:solar)
    }
    if(prev)segment(prev,p,lum,blue)
    prev=p
   }
  }
  paths.setDrawRange(0,lines*2);paths.attributes.position.needsUpdate=paths.attributes.color.needsUpdate=true
 }
 function dispose(){root.removeFromParent();root.traverse(x=>{x.geometry?.dispose();x.material?.dispose();if(x.isInstancedMesh)x.dispose()});field.dispose()}
 return {root,seek,dispose,setDensity(v){particleRatio=min(1,max(0,v))},uniforms:u,frames:780,fps:60,markers:beats.map(frame=>({frame}))}
}
