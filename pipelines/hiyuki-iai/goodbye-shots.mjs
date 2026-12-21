import {mkdirSync,writeFileSync} from 'node:fs'
import {acting} from './goodbye.mjs'
const dir='work/hiyuki-katana/goodbye-p2'
mkdirSync(dir+'/out',{recursive:true})
function shot(view,frames,folder=view){
  return {folder,frames:frames.map(f=>({view,f,...(view==='baseline'?{}:acting(f))}))}
}
function job(name,size,shots){
  writeFileSync(dir+'/'+name+'.json',JSON.stringify({clip:'wave_goodbye_01',size,shots}))
}
const marks=[0,20,35,46,54,61,65,67,70,72,75,78,83,91,97,101,105,109,114,120,136,158]
job('review',[1152,648],[shot('comparison',marks),shot('side',marks),shot('baseline',marks),
  shot('comparison',[...marks].reverse(),'reverse')])
const frames=Array.from({length:316},(_,i)=>i/2)
job('movie',[1920,1080],[shot('movie',frames)])
job('side',[1536,864],[shot('stance',frames.filter(Number.isInteger))])
