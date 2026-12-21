import fs from 'node:fs'
import {beats} from './performance.mjs'
const dir='work/hiyuki-katana/performance/'
const marks={
  greet:[0,31,68],idle_saya:[64,168],listen:[23,65],ready:[15,34,60,95],
  guard_idle:[71],evade_side:[7,18,29,40],hit_light:[8,26],victory:[33,64,95,139],
  cheer:[129],wave_goodbye_01:[151]
}
const keys=Object.entries(marks).flatMap(([name,times])=>times.map(k=>({name,k,view:'review'})))
const movie=[['greet',144],['listen',120],['idle_saya',288],['ready',96],['guard_idle',192],
  ['evade_side',54],['hit_light',51],['victory',216],['cheer',696],['wave_goodbye_01',316]]
function job(file,size,shots){
  fs.writeFileSync(dir+file+'.json',JSON.stringify({clip:'performance',size,shots}))
}
job('check',[1024,576],[{folder:'check',frames:keys},{folder:'side',frames:keys.map(k=>({...k,view:'side'}))},
  {folder:'reverse',frames:[...keys].reverse()}])
job('reel',[1600,900],movie.map(([name,count])=>{
  if(beats[name]&&beats[name][0]!==count)throw Error(name)
  return {folder:name,frames:Array.from({length:count},(_,k)=>({name,k}))}
}))
