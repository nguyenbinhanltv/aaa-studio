// Offline facial review. Use the shipped GLB and action, no game DOM, render loop or audio device.
import * as T from 'three'
import { iaiFace } from '../../projects/studio-demo/content/characters/hiyuki-katana/face.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function setup(width, height, clipName='ue_katana_iai') {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height)
  document.body.append(renderer.domElement)
  const scene = new T.Scene()
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{phase:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform float phase;
      float h(float p){return fract(sin(p*36.414+32.7)*4567.13);}
      void main(){
        vec2 p=v;
        vec3 c=vec3(.003,.006,.019);
        vec2 d=p-vec2(.78,.66);
        c+=vec3(.027,.093,.177)*exp(-6.*dot(d,d));
        d=p-vec2(.18,.26);
        c+=vec3(.041,.025,.076)*exp(-7.*dot(d,d));
        for(int i=0;i<24;i++){
          float k=float(i);
          vec2 u=vec2(h(k),h(k+41.));
          u+=vec2(sin(k+phase*.46)*.019,phase*.008);
          float r=.002+.061*pow(h(k+13.),2.);
          float a=length((p-u)*vec2(1.6,1.))/r;
          c+=vec3(.09,.19,.34)*(.12+.21*h(k+7.))*exp(-a*a*2.);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  backdrop.frustumCulled=false
  backdrop.renderOrder=-100
  scene.add(backdrop)
  const cam = new T.PerspectiveCamera(23, width / height, 0.012, 40)
  const loader = new GLTFLoader()
  const [asset, blade, saya] = await Promise.all(['HIYUKI','katana','saya'].map(name =>
    loader.loadAsync('/assets/hiyuki/' + name + '.glb')))
  const rig = asset.scene
  scene.add(rig)
  rig.getObjectByName(clipName==='ue_katana_iai'?'katana_gripR':'katana_hipL').add(blade.scene)
  rig.getObjectByName('katana_hipL').add(saya.scene)
  blade.scene.rotation.x = saya.scene.rotation.x = Math.PI / 2
  const head = rig.getObjectByName('head')
  const left = rig.getObjectByName('eyeL'), right = rig.getObjectByName('eyeR')
  const V = T.Vector3, Q = T.Quaternion
  const perform=iaiFace(rig)
  const restInverse = head.getWorldQuaternion(new Q()).invert()
  const axes = restInverse.clone().invert()
  let face
  rig.traverse(m => {
    if (!m.isMesh) return
    if (m.morphTargetDictionary?.EA_blink !== undefined) face = m
    m.frustumCulled = false
    m.material = new T.MeshStandardMaterial({ map:m.material.map, side:T.DoubleSide, roughness:1, metalness:0 })
  })
  // Local portrait lighting: a soft cavity shadow measured in the bind pose.
  // Restrict attenuation to surfaces behind the lips. Nothing is baked into the GLB.
  const coords=face.geometry.getAttribute('position')
  const shade=new Float32Array(coords.count*3)
  const smooth=T.MathUtils.smoothstep
  // The cavity is disconnected from the outer face. Never darken the skin or the lip contour.
  const indices=face.geometry.index.array
  const edges=Array.from({length:coords.count},()=>[])
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    edges[a].push(b,c);edges[b].push(c,a);edges[c].push(a,b)
  }
  const inside=new Set()
  const visited=new Set()
  for(let i=0;i<coords.count;i++){
    if(visited.has(i))continue
    const island=[], stack=[i]
    while(stack.length){
      const a=stack.pop()
      if(visited.has(a))continue
      visited.add(a)
      island.push(a)
      stack.push(...edges[a])
    }
    const seam=island.every(v=>Math.abs(coords.getX(v))<.012 && Math.abs(coords.getY(v)-1.445)<.002 && coords.getZ(v)<.0275)
    if((seam || island.some(v=>coords.getZ(v)<.011)) &&
       island.every(v=>Math.abs(coords.getX(v))<.022 && coords.getY(v)>1.429 && coords.getY(v)<1.461))
      for (const v of island)inside.add(v)
  }
  // UV seams duplicate vertices of the inner lip. Both sides must receive the same light.
  const keyOf=i=>[coords.getX(i),coords.getY(i),coords.getZ(i)].map(x=>Math.round(x*1e5)).join(',')
  const innerPositions=new Set([...inside].map(keyOf))
  for(let i=0;i<coords.count;i++){
    const z=coords.getZ(i)
    const ao=innerPositions.has(keyOf(i)) ? .075+.072*smooth(z,.017,.029) : 1
    shade.set([ao,ao,ao],3*i)
  }
  face.geometry.setAttribute('color',new T.BufferAttribute(shade,3))
  face.material.vertexColors=true
  const hemi = new T.HemisphereLight(0xfffaff,0xd1c4f3,1.23)
  scene.add(hemi)
  function lamp(color, power) {
    const l = new T.DirectionalLight(color, power)
    scene.add(l)
    return l
  }
  const key = lamp(0xffeee1,1.97), edge = lamp(0x7ddfff,4.3), fill = lamp(0xa8cbff,0.54)
  const mixer = new T.AnimationMixer(rig)
  if(clipName==='performance')return (await import('./performance-stage.mjs')).performanceStage({
    renderer,scene,cam,rig,key,edge,fill,face,mixer,head,backdrop
  })
  const clip = asset.animations.find(a => a.name === clipName)
  const action = mixer.clipAction(clip)
  action.setLoop(T.LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  function pose(f) {
    action.time = f / 30
    mixer.update(0)
    rig.updateMatrixWorld(true)
    const q = head.getWorldQuaternion(new Q()).multiply(restInverse)
    const mid = left.getWorldPosition(new V()).lerp(right.getWorldPosition(new V()),0.5)
    return { q, mid }
  }
  const options={renderer,scene,cam,rig,clip,key,edge,fill,animations:asset.animations,axes}
  const stage = clipName==='walk' ? (await import('./walk-stage.mjs')).walkStage(options)
    : clipName==='cheer' ? (await import('./cheer-stage.mjs')).cheerStage(options)
    : clipName==='wave_goodbye_01' ? (await import('./goodbye-stage.mjs')).goodbyeStage(options)
    : clipName==='idle' && (await import('./idle-stage.mjs')).idleStage(options)
  return function render({f=131,yaw=0,pitch=0,size=0.28,y=-0.012,weights={},look,acting=false,portrait=false,view,time=f}) {
    const {q,mid}=pose(f)
    if(view) stage.prepare(time,view)
    const t=T.MathUtils.smoothstep(f,119,158)
    const arrival=T.MathUtils.smoothstep(f,119,128)
    const release=T.MathUtils.smoothstep(f,151,162)
    const magic=portrait ? Math.max(0, Math.sin(Math.PI*T.MathUtils.smoothstep(f,121,160))) : 0
    if(portrait){
      yaw+=.16*(1-arrival)-.078*t+.12*release
      pitch+=.062*(1-arrival)-.14*release
      size+=.064*(1-arrival)-.018*t+.077*release+.024*(1-T.MathUtils.smoothstep(f,108,119))
      y-=.011*(1-arrival)+.018*release
    }
    backdrop.material.uniforms.phase.value=portrait?(f-118)/30:0
    edge.intensity=4.3+magic*1.93
    fill.intensity=.54+magic*.36
    const target = mid.clone().add(new V(0,y,0).applyQuaternion(q))
    cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(size / (2 * Math.tan(cam.fov*Math.PI/360))).applyQuaternion(q).add(target)
    cam.up.set(0,1,0).applyQuaternion(q)
    cam.lookAt(target)
    if(portrait)cam.rotateZ(.037*(1-arrival)-.018*t+.048*release)
    key.position.set(-0.54,0.8,1).applyQuaternion(q)
    edge.position.set(0.5,0.62,-1).applyQuaternion(q)
    fill.position.set(0.82,0.12,0.4).applyQuaternion(q)
    perform(0)
    face.morphTargetInfluences.fill(0)
    if (look) {
      const k = Math.PI/180
      const d = new Q().setFromEuler(new T.Euler(-look[1]*k,look[0]*k,0,'YXZ')).premultiply(restInverse).multiply(axes)
      for (const eye of [left,right]) eye.quaternion.premultiply(d).normalize()
    }
    for(const [name, value] of Object.entries(weights)) {
      const index = face.morphTargetDictionary['EA_'+name]
      if(index===undefined || !(0<=value && value<=1)) throw Error('Invalid control '+name+' '+value)
      face.morphTargetInfluences[index]=value
    }
    if(acting)perform(f)
    if(view) return stage.render(time,view)
    renderer.render(scene,cam)
    return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
}
