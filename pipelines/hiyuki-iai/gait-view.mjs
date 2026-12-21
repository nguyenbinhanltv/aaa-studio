// Isolated Three.js review. No audio, application storage or live Studio state.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fitCollar} from '../../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'

export async function setup(w,h){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(w,h)
  document.body.append(renderer.domElement)
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,.02,35)
  scene.background=new T.Color(0x142339)
  scene.fog=new T.FogExp2(0x142339,.064)
  const loader=new GLTFLoader()
  const [rig,sword,sheath]=await Promise.all(['HIYUKI','katana','saya'].map(async name=>
    (await loader.loadAsync('/'+name+'.glb')).scene))
  fitCollar(rig)
  scene.add(rig)
  for(const item of [sword,sheath]){
    rig.getObjectByName('katana_hipL').add(item)
    item.rotation.x=Math.PI/2
  }
  const faces=[]
  rig.traverse(o=>{
    if(!o.isMesh)return
    o.frustumCulled=false
    o.material=new T.MeshStandardMaterial({map:o.material.map,side:T.DoubleSide,roughness:1})
    if(o.morphTargetDictionary)faces.push(o)
  })
  scene.add(new T.HemisphereLight(0xfffaff,0xd1c4f3,1.3))
  for(const [color,intensity,x,y,z] of [[0xffeee1,2,-.54,.8,1],[0x7ddfff,4.3,.5,.62,-1],[0xa8cbff,.6,.82,.12,.4]]){
    const light=new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(50,50),new T.MeshBasicMaterial({color:0x203552}))
  floor.rotation.x=-Math.PI/2
  floor.position.y=-.001
  const grid=new T.GridHelper(30,60,0x37506c,0x37506c)
  grid.position.y=-.0008
  scene.add(grid,floor)
  const shadows=['toesL','toesR'].map(n=>{
    const m=new T.Mesh(new T.PlaneGeometry(.35,.51),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},
      vertexShader:'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float opacity;void main(){gl_FragColor=vec4(.005,.01,.02,opacity*exp(-16.*dot(v,v)));}'
    }))
    m.rotation.x=-Math.PI/2
    scene.add(m)
    return {m,toe:rig.getObjectByName(n)}
  })
  const clips={}
  const mixer=new T.AnimationMixer(rig)
  for(const name of ['walk','walk-study','jog','mix']){
    const data=await (await fetch('/'+name+'.json')).json()
    const clip=T.AnimationClip.parse(data.clip)
    const action=mixer.clipAction(clip)
    action.setLoop(T.LoopOnce,1)
    action.paused=true
    clips[name]={...data,action,duration:clip.duration}
  }
  let active
  function pose(name,t){
    const take=clips[name]
    if(active!==take){
      mixer.stopAllAction()
      active=take
      take.action.play()
      take.action.paused=true
    }
    const time=t%take.duration
    take.action.time=time
    mixer.update(0)
    rig.updateMatrixWorld(true)
    const k=Math.floor(time*60),frac=time*60-k
    const sample=v=>T.MathUtils.lerp(v[k],v[k+1]??v[k],frac)
    const travelled=sample(take.travel)+Math.floor(t/take.duration)*take.travel.at(-1)
    grid.position.z=-travelled%0.5
    for(const face of faces)for(const [key,values] of Object.entries(take.weights)){
      const id=face.morphTargetDictionary['EA_'+key]
      if(id!==undefined)face.morphTargetInfluences[id]=sample(values)
    }
    for(const {m,toe} of shadows){
      toe.getWorldPosition(m.position)
      m.material.uniforms.opacity.value=.9*Math.exp(-Math.max(0,m.position.y-.05)*12)
      m.position.y=-.0003
      m.position.z-=.036
    }
  }
  function view(x,width,yaw,range,y,target,centerZ=0){
    renderer.setViewport(x,0,width,h)
    renderer.setScissor(x,0,width,h)
    cam.aspect=width/h
    cam.position.set(range*Math.sin(yaw),y,range*Math.cos(yaw)+centerZ)
    cam.lookAt(0,target,centerZ)
    cam.updateProjectionMatrix()
    renderer.render(scene,cam)
  }
  renderer.setScissorTest(true)
  return (name,t,angle='pair')=>{
    pose(name,t)
    if(angle==='feet')view(0,w,Math.PI/2,1.54,.093,.175)
    else if(angle==='rear')view(0,w,-2.24,4.74,1,.835)
    else if(angle==='side')view(0,w,Math.PI/2,4.74,1,.835)
    else {
      view(0,w/2,.19,5.15,1.04,.83)
      view(w/2,w/2,Math.PI/2,5.15,1,.83,-.32)
    }
    return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
  }
}
