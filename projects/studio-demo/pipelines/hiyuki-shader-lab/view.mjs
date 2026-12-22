// HIYUKI's shader-lab scene (the VFX skill's references/shader-lab.md): her rig, katana and saya, the Loi Giang take and
// the camera, with the skill's five trial materials (effects.mjs) on it. Bundled by run.mjs for a muted headless page.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {motion} from '../../content/characters/hiyuki-r1/motion.ts'
import {fitGrip,fitCollar} from '../../content/characters/hiyuki-katana/fit.ts'
import {vertex,fragment,output} from '../../../../.agents/skills/aaa-combat-vfx/scripts/shader-lab/effects.mjs'

const substeps=8
const V=(...v)=>new T.Vector3(...v)
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
import {cases,sample} from './clock.mjs'

function strip(){
  const g=new T.PlaneGeometry(1,1,12*substeps,1)
  g.attributes.position.setUsage(T.DynamicDrawUsage)
  return g
}
function shard(){
  const g=new T.CylinderGeometry(1,1,1,6,5, true)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)+.5
    const scale=y>.99?.01:y>.75?.91:1
    p.setXYZ(i,p.getX(i)*scale*.18,y+(y>.99?.18:0),p.getZ(i)*scale*.18)
  }
  const out=g.toNonIndexed()
  g.dispose()
  out.computeVertexNormals()
  return out
}

export async function setup(shaders,width,height){
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
  renderer.setSize(width,height)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.info.autoReset=false
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const vendor=gl.getExtension('WEBGL_debug_renderer_info')
  const errors=[]
  renderer.debug.onShaderError=(ctx,program,vs,fs)=>{
    errors.push([ctx.getProgramInfoLog(program),ctx.getShaderInfoLog(vs),ctx.getShaderInfoLog(fs)].join(' '))
  }
  const hdr=gl.getExtension('EXT_color_buffer_float')
  const target=()=>new T.WebGLRenderTarget(width,height,{type:hdr?T.HalfFloatType:T.UnsignedByteType})
  const bg=target(),fx=target()
  bg.depthTexture=new T.DepthTexture(width,height)
  const world=new T.Scene(),layers=new T.Scene(),cam=new T.PerspectiveCamera(28,width/height,.05,32)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{backgroundMap:{value:bg.texture},fx:{value:fx.texture}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:output,depthWrite:false,depthTest:false
  }))
  quad.frustumCulled=false
  const post=new T.Scene()
  post.add(quad)
  const loader=new GLTFLoader()
  const [rig,blade,saya]=await Promise.all(['HIYUKI','katana','saya'].map(async id=>(await loader.loadAsync('/'+id+'.glb')).scene))
  fitCollar(rig)
  rig.getObjectByName('katana_gripR').add(blade)
  rig.getObjectByName('katana_hipL').add(saya)
  blade.rotation.x=saya.rotation.x=Math.PI/2
  rig.traverse(m=>{
    if(!m.isMesh)return
    m.frustumCulled=false
    m.material=new T.MeshStandardMaterial({map:m.material.map,side:T.DoubleSide,roughness:.86})
  })
  world.background=new T.Color(0x0b1a32)
  world.fog=new T.FogExp2(0x0b1a32,.077)
  world.add(rig,new T.HemisphereLight(0xe9eeff,0xb2a2fa,1.5))
  for(const [color,intensity,x,y,z] of [[0xffeee1,2.3,-.54,.8,1],[0x66bbff,5,.5,.62,-1],[0xbbccff,1,.82,.12,.4]]){
    const light=new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    world.add(light)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshBasicMaterial({color:0x193050}))
  ground.rotation.x=-Math.PI/2
  ground.position.y=-.006
  world.add(ground,new T.GridHelper(30,60,0x334a69,0x233a55))
  const {clip,trace,hits}=(await motion()).find(x=>x.id==='loi-giang')
  fitGrip(clip,true)
  const mix=new T.AnimationMixer(rig),action=mix.clipAction(clip).play()
  action.paused=true
  // The R1 trace uses a straight nominal blade. Measure the curved mesh tip
  // in sword space once and keep authored hit anchors separate.
  const sword=blade.getObjectByName('sword')
  sword.updateWorldMatrix(true,false)
  const tip=V(0,0,Infinity),attr=sword.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
    const pt=blade.worldToLocal(sword.localToWorld(V().fromBufferAttribute(attr,i)))
    if(pt.z<tip.z)tip.copy(pt)
  }
  if(tip.z>-.78||tip.y>-.14)throw Error('Unexpected sword geometry')
  const path=new Map()
  let maxTrailAdjustment=0
  function samplePath(f){
    if(!path.has(f)){
      action.time=f/60
      mix.update(0)
      rig.updateMatrixWorld(true)
      path.set(f,{g:blade.localToWorld(V()),tip:blade.localToWorld(tip.clone())})
    }
    return path.get(f)
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(2,1.35),new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:'varying vec2 a; void main(){a=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 a; void main(){gl_FragColor=vec4(.002,.006,.013,.76*exp(-dot(a,a)*18.));}'
  }))
  shadow.rotation.x=-Math.PI/2
  world.add(shadow)
  const shapes={trail:strip(),crystal:shard(),dissolve:new T.IcosahedronGeometry(.65,2),
    vortex:new T.SphereGeometry(1.38,36,24),impact:new T.PlaneGeometry(3.55,3.55)}
  const mats=new Map(),groups={}
  const uniforms={sceneMap:{value:bg.texture},depthMap:{value:bg.depthTexture},
    resolution:{value:new T.Vector2(width,height)},age:{value:0},gain:{value:1},anchor:{value:V()},debugView:{value:0}}
  for(const [id,geo] of Object.entries(shapes)){
    if(!hits.includes(cases[id][0]))throw Error('Authored hit missing')
    for(let tier=0;tier<3;tier++){
      const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment(id,tier,shaders[id]),
        side:id==='vortex'?T.BackSide:id==='trail'?T.DoubleSide:T.FrontSide})
      mats.set(id+tier,mat)
    }
    const group=groups[id]=new T.Group()
    layers.add(group)
    const count=id==='crystal'?11:1
    for(let i=0;i<count;i++){
      const mesh=new T.Mesh(geo,mats.get(id+'0'))
      mesh.frustumCulled=false
      if(id==='impact')mesh.rotation.x=-Math.PI/2
      if(id==='crystal'){
        const a=i*2.399
        mesh.position.set(Math.cos(a)*.225,.005,Math.sin(a)*.225)
        mesh.rotation.set(.54*Math.sin(a),a,-.54*Math.cos(a))
        mesh.scale.setScalar(i===0?1.19:.42+.47*((i*7)%9)/9)
      }
      group.add(mesh)
    }
  }
  const stage=(id,tier,frame,debug=0,angle=0,confirmed=true)=>{
    const {hit,age,visible}=sample(id,frame,confirmed)
    if(frame<12||frame>=trace.length)throw Error('Frame outside study range')
    const pos=trace[hit].tip.clone()
    const aim=trace[hit].root.clone().lerp(pos,.42)
    aim.y=id==='impact'?.47:id==='crystal'?.96:1.
    const range=id==='impact'?5.9:id==='crystal'?5.45:id==='dissolve'?5.1:4.7
    if(id==='trail')aim.x-=.26
    const yaw=(id==='vortex'?-.25:id==='trail'?-.93:-1.06)+angle
    cam.position.copy(aim).add(V(range*Math.sin(yaw),id==='impact'?2.36:.94,range*Math.cos(yaw)))
    cam.lookAt(aim)
    shadow.position.copy(trace[frame].root)
    shadow.position.y=.002
    if(id==='trail'){
      // Filter only the fading interior, taper to zero at the live tip.
      const p=shapes.trail.attributes.position
      const count=12*substeps
      for(let i=0;i<=count;i++){
        const row=samplePath(frame-12+i/substeps)
        for(let j=0;j<2;j++){
          const pt=row.g.clone().lerp(row.tip,j?.15:1.12)
          const radius=Math.min(5,i,count-i)
          if(radius){
            const mean=V()
            for(let h=-radius;h<=radius;h++){
              const q=samplePath(frame-12+(i+h)/substeps)
              mean.addScaledVector(q.g.clone().lerp(q.tip,j?.15:1.12),radius+1-Math.abs(h))
            }
            mean.divideScalar((radius+1)**2)
            const offset=mean.sub(pt).clampLength(0,.025)
            maxTrailAdjustment=Math.max(maxTrailAdjustment,offset.length())
            pt.add(offset)
          }
          p.setXYZ(i+j*(count+1),pt.x,pt.y,pt.z)
        }
      }
      p.needsUpdate=true
      shapes.trail.computeVertexNormals()
    }
    action.time=frame/60
    mix.update(0)
    rig.updateMatrixWorld(true)
    for(const g of Object.values(groups))g.visible=false
    const group=groups[id]
    group.visible=tier>=0&&visible
    for(const child of group.children)child.material=mats.get(id+Math.max(tier,0))
    const ease=T.MathUtils.smoothstep
    const grow=ease(age,0,.26)
    group.scale.setScalar(id==='crystal'?.05+.95*grow:1)
    uniforms.age.value=age
    uniforms.gain.value=ease(age,0,.12)*(1-ease(age,.68,1))
    uniforms.debugView.value=debug
    if(id==='trail')group.position.set(0,0,0)
    else if(id==='vortex'){
      group.position.copy(trace[frame].root)
      group.position.y=.86
    }else{
      group.position.copy(pos)
      group.position.y=id==='dissolve'?.62:id==='impact'?.014:-.068
      if(id==='dissolve')group.scale.setScalar(.77)
    }
    uniforms.anchor.value.copy(group.position)
  }
  const render=()=>{
    renderer.info.reset()
    renderer.setRenderTarget(bg)
    renderer.render(world,cam)
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(fx)
    renderer.render(layers,cam)
    renderer.setRenderTarget(null)
    renderer.render(post,cam)
    if(errors.length)throw Error(errors.join('\n'))
  }
  const capture=(...args)=>{
    stage(...args)
    render()
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
    return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
  }
  const info={bladeTipLocal:tip.toArray(),substeps,width,height,dpr:renderer.getPixelRatio(),three:T.REVISION,clip:clip.name,hits,cases,
    floatTarget:!!hdr,gpuTimer:!!ext,renderer:vendor?gl.getParameter(vendor.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}
  return {capture,info,geometry:()=>({maxTrailAdjustmentMm:maxTrailAdjustment*1000}),bench:async samples=>{
    const rows=[],pending=[],pixel=new Uint8Array(4)
    let disjoint=0
    function poll(){
      if(!ext)return
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        for(const {query} of pending)gl.deleteQuery(query)
        pending.length=0
        disjoint++
        return
      }
      while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,row}=pending.shift()
        row.gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
      }
    }
    for(const [id,[,,,key]] of Object.entries(cases)){
      for(let i=-8;i<samples;i++)for(let j=0;j<4;j++){
        const tier=((i+8+j)%4)-1
        const frame=key+((i+9)%3)-1
        await tick()
        poll()
        const start=performance.now()
        stage(id,tier,frame)
        const query=ext&&pending.length<8?gl.createQuery():null
        if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
        render()
        if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
        // Explicit readback measures completion, not FPS or GPU-only duration.
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        const {calls,triangles}=renderer.info.render
        const row={id,tier,frame,calls,triangles,wallMs:performance.now()-start,gpuMs:null}
        if(query)pending.push({query,row})
        if(i>=0)rows.push(row)
      }
    }
    for(let i=0;i<120&&pending.length;i++){await tick();poll()}
    for(const {query} of pending)gl.deleteQuery(query)
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Timing failed')
    return {rows,disjoint,unresolved:pending.length,memory:renderer.info.memory}
  }}
}
