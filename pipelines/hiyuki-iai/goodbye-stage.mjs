import * as T from 'three'
import {idleStage} from './idle-stage.mjs'
import {bindGoodbye} from './goodbye.mjs'

import {seat} from '../../projects/studio-demo/content/effects/hiyuki-iai/seat.mjs'

export function goodbyeStage(options){
  const {scene,rig,clip,axes}=options
  seat(scene)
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
