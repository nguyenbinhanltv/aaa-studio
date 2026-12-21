import { mkdirSync, writeFileSync } from 'node:fs'
import { acting, length } from './idle.mjs'
const out='work/hiyuki-katana/idle-p2'
mkdirSync(out+'/out',{recursive:true})
function save(file,size,shots){
  writeFileSync(out+'/'+file+'.json',JSON.stringify({clip:'idle',size,shots}))
}
function shot(view,keys,folder=view){
  return {folder,frames:keys.map(f=>({view,f,...(view==='baseline'?{}:acting(f))}))}
}
const keys=[0,46,57,61,95,108,129,158,186,199,219,256,276,309,338,367,368]
save('check',[1280,720],[
  shot('baseline',keys),shot('comparison',keys),shot('comparison',[...keys].reverse(),'repeat-check')
])
save('side',[1440,900],[shot('stance',[0,120,174,221,275,305,350])])
const frames=Array.from({length:length*2},(_,i)=>i/2)
save('movie',[1920,1080],[shot('movie',frames)])
save('stance',[1440,900],[shot('stance',frames.filter(Number.isInteger))])
