import {mkdirSync,writeFileSync} from 'node:fs'
import {acting,period} from './walk.mjs'
const dir='work/hiyuki-katana/walk-p2'
mkdirSync(dir+'/out',{recursive:true})
const span=(n,start=0)=>Array.from({length:n*2},(_,i)=>start+i/2)
function shot(view,times,folder=view){
  return {folder,frames:times.map(time=>({
    time,view,f:Math.max(0,time%period),...(view.includes('original')?{}:acting(time,view==='blend'))
  }))}
}
function job(name,size,shots){
  writeFileSync(dir+'/'+name+'.json',JSON.stringify({clip:'walk',size,shots}))
}
const gait=[0,4,7,12,19,21,22,29,35,41,49,55,56]
const face=[0,41,73,90,113,131,162,180,226,242,271,336]
job('check',[1200,720],[
  shot('side-original',gait),shot('side-check',gait),
  shot('face-check',face),shot('face-check',[...face].reverse(),'reverse'),
  shot('original',face.map(f=>f%period)),shot('blend',[-6,-2,0,2,4,107,109,112,114,116],'blend-check')
])
job('movie',[1920,1080],[shot('movie',span(period*6))])
job('side',[1664,900],[shot('side',span(period*2))])
job('blend',[1664,900],[shot('blend',span(140,-14))])
