import * as T from 'three'
import {idleStage} from './idle-stage.mjs'
import {bindCheer} from './cheer.mjs'

export function cheerStage(options) {
  const {rig,clip,axes,animations}=options
  const head=rig.getObjectByName('head')
  const v=new T.Vector3()
  return idleStage(options,{
    apply:bindCheer(rig,clip,animations.find(c=>c.name==='idle'),axes),
    draw({f,mode,view,width,floor}){
      const side=mode==='stance'||mode==='side'
      const split=Math.round(width*(side?.5:.56))
      if(side){
        floor.visible=true
        view(0,split,-.32,5.61,[0,.967,0],1.30)
        view(split,width-split,Math.PI/2,5.72,[0,.967,-.16],1.31)
      }else{
        head.getWorldPosition(v)
        floor.visible=false
        view(0,split,-.28,1.035,[v.x*.82,1.453+(v.y-1.408)*.5,v.z*.63],1.605)
        floor.visible=true
        view(split,width-split,-.16,5.56,[0,.965,0],1.23)
      }
    }
  })
}
