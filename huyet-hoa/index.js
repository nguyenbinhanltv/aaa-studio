import * as T from 'three'
import {presets,score} from './score.js'
import {rose,stamps} from './surfaces.js'
import {strokes,shower} from './strokes.js'
export {presets}

const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>1-(1-clamp(x))**3
const up=new T.Vector3(0,1,0)
const front=new T.Vector3(0,0,1)
const zero=new T.Vector3()
function random(seed){
  let n=seed>>>0
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

export function createHuyetHoa({
  seed=17,origin=zero,direction=front,target,scale=1,reducedMotion=false,
  quality='high',lightning=false
}={}){
  const group=new T.Group()
  group.name='Huyết Hoa'
  const clock={value:0}, rng=random(seed), low=quality==='low'
  const ribbons=strokes(group,clock)
  const bloom=rose(group,clock,rng)
  const bursts=Array.from({length:3},()=>shower(group,clock,rng,low?48:156))
  const pools=[3,2,1,1,1].map((count,k)=>Array.from({length:count},()=>
    stamps(group,clock,k,[8,2,0,9,1][k],k<2)))
  const used=new Uint8Array(5)
  let frame=0, burstCount=0, current=null, playing=false, disposed=false, time=0
  const phase=(start,duration)=>(frame-start)/duration
  const inside=t=>t>=0 && t<1
  const fade=t=>clamp((1-t)*2.4)*clamp(t*9)
  const fx={
    lightning,
    arc(start,duration,tilt,width,rx,rz,turn,y,angle=0,rise=0,end=1,cold=0,lift=0){
      const t=phase(start,duration)
      if(!inside(t)) return
      const head=ease(t*1.36), tail=clamp((t-.28)/.72)**1.6
      ribbons.add([0,y,0],[rx*Math.cos(tilt),rx*Math.sin(tilt),0],[0,lift,rz],
        width*fade(t),fade(t),0,cold,angle,turn*Math.PI,rise,end,head-tail,tail)
    },
    ray(start,duration,base,axis,width,type=0,cold=0){
      const t=phase(start,duration)
      if(!inside(t)) return
      const length=ease(t*(type===1?4:2.5))
      const bend=type===2?[0,Math.sin(base[1])*3,1]:[0,0,0]
      ribbons.add(base,axis,bend,width*fade(t),fade(t),type,cold,0,0,0,1,length)
    },
    rain(start,duration,size,pull=false,cold=0,rock=false){
      const t=phase(start,duration)
      if(!inside(t)) return
      const {mesh,u}=bursts[burstCount++]
      mesh.visible=true
      mesh.scale.setScalar(size)
      mesh.position.y=pull?1.15:.55
      u.age.value=t
      u.pull.value=+pull
      u.cold.value=cold
      u.rock.value=+rock
    },
    flower(start,duration,size,fan,heat){
      const t=phase(start,duration)
      if(!inside(t)) return
      const {mesh,u}=bloom
      mesh.visible=true
      mesh.position.y=fan?.21:.08
      mesh.scale.setScalar(size*ease(t*5)*(fan?clamp((1-t)*2.4):1))
      mesh.rotation.y=fan?0:t*.6
      u.open.value=clamp(t*4.8)
      u.erosion.value=clamp((t-.31)/.69)
      u.fan.value=fan
      u.heat.value=heat*fade(t)
    }
  }
  for(const [k,name] of ['star','ring','moon','ink','veil'].entries()){
    fx[name]=(start,duration,size,y=0.98,cold=0)=>{
      const t=phase(start,duration)
      if(!inside(t) || (k===3 && reducedMotion) || (k===4 && low)) return
      const {mesh,u}=pools[k][used[k]++]
      mesh.visible=true
      mesh.position.set(0,k===1?.027:y,k===2?-2.55:k===4?-1.3:0)
      mesh.scale.setScalar(size*(k===1?.13+.87*ease(t*1.24):k===4?.33+.67*ease(t*2):1))
      u.life.value=t
      u.cold.value=cold
      u.gain.value=k===3?[.81,.81,.62,.46,.17,.56,1,1][Math.floor(t*8)]:fade(t)*(k===0?(reducedMotion?.42:1.82):k===4?.96:1)
    }
  }
  function check(){
    if(disposed) throw new Error('Effect already disposed')
  }
  function place(position=zero,forward=front,anchor=null,size=1){
    check()
    if(!(size>0 && Number.isFinite(size))) throw new RangeError('Invalid scale')
    group.position.copy(anchor??position)
    const dir=anchor?new T.Vector3().subVectors(anchor,position):forward
    group.quaternion.setFromAxisAngle(up,Math.atan2(dir.x,dir.z))
    group.scale.setScalar(size)
  }
  function stop(){
    playing=false
    group.visible=false
  }
  function seek(seconds){
    check()
    if(!current || !Number.isFinite(seconds)) throw new RangeError('Select a preset and a finite time')
    time=Math.max(0,Math.min(seconds,current.duration))
    if(time+1e-9>=current.duration){time=current.duration;stop();return}
    group.visible=true
    // Snap only the sampled phase to suppress accumulation drift at cue boundaries.
    frame=current.start+Math.round(time*60*1e7)/1e7
    clock.value=(frame-current.start)/60
    ribbons.clear()
    used.fill(0)
    burstCount=0
    for(const child of group.children) child.visible=false
    score(current.id,frame,fx)
    ribbons.flush()
  }
  function play(id){
    check()
    const p=presets.find(p=>p.id===id)
    if(!p) throw new RangeError('Unknown preset '+id)
    current=p
    playing=true
    seek(0)
  }
  function dispose(){
    if(disposed) return
    stop()
    group.removeFromParent()
    for(const child of group.children){
      child.geometry.dispose()
      child.material.dispose()
    }
    group.clear()
    disposed=true
  }
  place(origin,direction,target,scale)
  stop()
  return {group,place,play,seek,stop,dispose,
    update(dt){if(playing) seek(time+dt)},
    get time(){return time},
    get playing(){return playing},
    get preset(){return current}
  }
}
