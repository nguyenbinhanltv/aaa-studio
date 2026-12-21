import * as T from 'three'
import { bindIdle } from './idle.mjs'

// Matched lighting for the reference, isolated motion and close-up views.
export function idleStage({renderer,scene,cam,rig,clip,key,edge,fill},performance) {
  const apply=performance?.apply ?? bindIdle(rig,clip)
  const {width,height}=renderer.domElement
  const floor=new T.Group()
  floor.visible=false
  scene.add(floor)
  function disc(x,z,w,h,color,opacity=1) {
    const mesh=new T.Mesh(new T.CircleGeometry(1,120), new T.MeshBasicMaterial({
      color,transparent:true,opacity,depthWrite:false
    }))
    mesh.rotation.x=-Math.PI/2
    mesh.scale.set(w,h,1)
    mesh.position.set(x,-.001,z)
    mesh.renderOrder=floor.children.length
    floor.add(mesh)
    return mesh
  }
  disc(-.1,0,1.45,1.45,0x121c32)
  disc(-.1,0,1.08,1.08,0x23324a)
  disc(-.1,0,1.076,1.076,0x182438)
  disc(-.1,0,.79,.79,0x39516d)
  disc(-.1,0,.787,.787,0x1b2a41)
  const tex=document.createElement('canvas')
  tex.width=tex.height=128
  const ctx=tex.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ffffff');g.addColorStop(.43,'#ffffff85');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(tex)
  const shadows=['L','R'].map(s=>{
    const patch=disc(0,0,.116,.255,0x030816,.94)
    patch.material.map=map
    return {patch,toe:rig.getObjectByName('toes'+s)}
  })
  const v=new T.Vector3()
  function view(x,w,angle,distance,target,cameraY) {
    renderer.setViewport(x,0,w,height)
    renderer.setScissor(x,0,w,height)
    cam.aspect=w/height
    cam.updateProjectionMatrix()
    cam.position.set(target[0]+distance*Math.sin(angle),cameraY,target[2]+distance*Math.cos(angle))
    cam.up.set(0,1,0)
    cam.lookAt(...target)
    renderer.render(scene,cam)
  }
  return {
    prepare(f,mode) {
      apply(f,mode!=='uncorrected',mode==='baseline')
    },
    render(f,mode) {
      renderer.setScissorTest(true)
      key.position.set(-.54,.8,1)
      edge.position.set(.5,.62,-1)
      fill.position.set(.82,.12,.4)
      for(const {patch,toe} of shadows) {
        toe.getWorldPosition(v)
        patch.position.set(Math.round(v.x*10000)/10000,-.0005,Math.round(v.z*10000)/10000-.016)
        patch.material.opacity=Math.round(960-9000*Math.max(0,v.y-.048))/1000
      }
      const movie=mode==='movie'
      const split=Math.round(width*.57)
      const mark=mode==='comparison'||mode==='baseline'||mode==='uncorrected'
      if(performance){
        performance.draw({f,mode,view,width,floor})
      }else if(movie || mark){
        // Fixed horizon. A soft pan follows the sideways transfer without cancelling head motion.
        const shift=T.MathUtils.smoothstep(f,136,205)-T.MathUtils.smoothstep(f,285,354)
        const x=.015-.262*shift+.04*(T.MathUtils.smoothstep(f,95,135)-T.MathUtils.smoothstep(f,136,177))
        floor.visible=false
        view(0,split,-.07,.998,[x,1.479,0],1.509)
        floor.visible=true
        view(split,width-split,.24,4.84,[-.107,.816,0],1.11)
      }else{
        floor.visible=true
        view(0,width/2,.24,4.84,[-.107,.816,0],1.11)
        view(width/2,width/2,Math.PI/2,4.88,[-.1,.816,-.24],1.08)
      }
      floor.visible=false
      renderer.setScissorTest(false)
      renderer.setViewport(0,0,width,height)
      return renderer.domElement.toDataURL(movie||mode==='stance'?'image/jpeg':'image/png',.974).split(',')[1]
    }
  }
}
