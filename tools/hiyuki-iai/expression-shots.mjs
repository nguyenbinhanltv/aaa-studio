import { mkdirSync, writeFileSync } from 'node:fs'
import { expression, poses } from './expressions.mjs'

const dir='work/hiyuki-katana/face-p2'
mkdirSync(dir,{recursive:true})
function save(name,size,shots) {
  writeFileSync(dir+'/'+name+'.json', JSON.stringify({size,clip:'idle',shots}))
}
function ease(t,a,b) {
  const x = Math.max(0,Math.min(1,(t-a)/(b-a)))
  return x*x*(3-2*x)
}
// One continuous control test. Hold the original body pose for a stable comparison.
function take(i,t) {
  const pain = i===6, alert = i===4 || i===1
  const attack = pain ? .42 : alert ? .66 : 1
  const release = pain ? 30 : 46
  const pulse = (a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
  const onset = (start,duration,offset)=>pulse(3+start*attack,3+(start+duration)*attack,release+offset,60+offset)
  const blink = [pulse(6,9,10,15),0,0,pulse(31,35,39,46),0,0,pulse(5,8,10,16),pulse(12,18,22,32)][i]
  const gaze=onset(0,6,-3)
  return expression(i,{gaze,eyes:onset(2,10,-1),brows:onset(3,13,0),lips:onset(5,15,2),shut:blink})
}
const fixed = {f:0,pitch:.04,size:.249}
const peaks=poses.map((_,i)=>({...fixed,...take(i,i===3?37:i===7?21:26)}))
const controls=[
  expression(4,{eyes:0,brows:0,lips:0}),expression(6,{gaze:0,brows:0,lips:0}),
  expression(5,{gaze:0,eyes:0,lips:0}),expression(3,{gaze:0,eyes:0,brows:0}),
  expression(5,{shut:1}),expression(3,{speech:{oh:.54}}),expression(3,{speech:{ee:.51}})
]
save('review',[520,520],[
  {folder:'peaks',frames:peaks},
  {folder:'angle',frames:peaks.map(frame=>({...frame,yaw:-.59}))},
  {folder:'controls',frames:controls.flatMap(shape=>[fixed,{...fixed,...shape},{...fixed,...take(3,63)}])},
  {folder:'neutral',frames:poses.flatMap((_,i)=>[fixed,{...fixed,...take(i,0)},peaks[i],{...fixed,...take(i,63)}])},
])
const frames=poses.flatMap((_,i)=>Array.from({length:64},(_,t)=>({
  ...fixed, ...take(i,t), yaw:-.38*Math.sin((64*i+t)*Math.PI/256)**2,
  size:.264+.016*Math.cos((64*i+t)*Math.PI/128)
})))
save('motion',[1080,800],[{folder:'motion',frames}])
