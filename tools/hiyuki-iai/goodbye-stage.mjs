import * as T from 'three'
import {idleStage} from './idle-stage.mjs'
import {bindGoodbye} from './goodbye.mjs'

// Two lacquered supports built to the seated costume and right shoe of wave_goodbye_01.
function pedestal(scene,x,z,r,h){
  const ink=0x121728,blue=0x253856,gold=0xbc9259
  function layer(y,depth,top,bottom,color){
    const m=new T.Mesh(new T.CylinderGeometry(top*r,bottom*r,depth,96),
      new T.MeshStandardMaterial({color,roughness:.92,metalness:0}))
    m.position.set(x,y+depth/2,z)
    scene.add(m)
  }
  layer(0,.024,.94,1,ink)
  layer(.024,.004,.93,.94,gold)
  layer(.028,.014,.81,.93,blue)
  layer(.042,h-.095,.85,.81,ink)
  layer(h-.053,.017,1,.85,blue)
  layer(h-.036,.004,1,1,gold)
  layer(h-.032,.024,1,1,blue)
  layer(h-.008,.008,.96,1,0x1a202f)
}
export function goodbyeStage(options){
  const {scene,rig,clip,axes}=options
  pedestal(scene,0,.04,.193,.423)
  pedestal(scene,-.098,.42,.124,.33135)
  return idleStage(options,{
    apply:bindGoodbye(rig,clip,axes),
    draw({mode,f,view,width,floor}){
      floor.visible=true
      const [left,right]=floor.children.slice(5)
      right.position.set(-.098,.332,.444)
      right.scale.set(.066,.093,1)
      right.material.opacity=.95
      left.scale.set(.094,.165,1)
      left.material.opacity=.93
      if(floor.children.length===7)for(const [x,z,r] of [[0,.04,.34],[-.098,.42,.215],[-.503,-.307,.089],[-.25,-.4,.253],[.245,-.38,.225]]){
        const shadow=left.clone()
        shadow.position.set(x,-.0006,z)
        shadow.scale.set(r,r,1)
        floor.add(shadow)
      }
      if(mode==='side'||mode==='stance'){
        view(0,width/2,-.55,4.5,[.02,.69,.192],1.16)
        view(width/2,width/2,Math.PI/2,4.62,[0,.69,.003],1.03)
        return
      }
      const split=Math.round(width*.57)
      const reach=T.MathUtils.smootherstep(f,30,73)-T.MathUtils.smootherstep(f,99,145)
      floor.visible=false
      view(0,split,.08,1.23+.69*reach,[.024+.083*reach,1.074+.047*reach,0],1.165)
      floor.visible=true
      view(split,width-split,-.19,4.4,[-.013,.688,.135],1.24)
    }
  })
}
