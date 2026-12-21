import {mkdirSync,writeFileSync} from 'node:fs'
import {acting} from './cheer.mjs'
const dir='work/hiyuki-katana/cheer-p2'
mkdirSync(dir+'/out',{recursive:true})
function shot(view,frames,folder=view){
  return {folder,frames:frames.map(time=>({view,time,f:Math.min(290,Math.max(0,time)),...(view==='baseline'?{}:acting(time))}))}
}
function job(name,size,shots){
  writeFileSync(dir+'/'+name+'.json',JSON.stringify({clip:'cheer',size,shots}))
}
const marks=[-24,-14,-9,-5,0,20,30,38,58,82,100,124,143,174,188,207,232,244,266,284,293,299,306,316]
job('review',[1040,600],[shot('baseline',marks),shot('comparison',marks),shot('comparison',[...marks].reverse(),'reverse'),shot('side',marks)])
const frames=Array.from({length:696},(_,i)=>i/2-24)
job('movie',[1920,1080],[shot('movie',frames)])
job('side',[1664,900],[shot('stance',frames.filter(Number.isInteger))])
