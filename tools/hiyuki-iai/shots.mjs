// Sample the same 30 Hz action on half-frames for the 60 fps portrait.
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = 'work/hiyuki-katana/face-p1'
mkdirSync(dir,{recursive:true})
const save=(name,size,shots)=>writeFileSync(dir+'/'+name+'.json',JSON.stringify({size,shots}))
const take=(yaw,size)=>Array.from({length:104},(_,i)=>({
  f:108+i/2, yaw, pitch:0.057, size, portrait:true, acting:true
}))
save('close',[1920,1080],[
  {folder:'front',frames:take(-0.018,0.235)},
  {folder:'quarter',frames:take(-0.566,0.25)}
])
const check=[118,120,122,126,128,131.5,134.5,137,139,142,155,161,192,222,225,230,258,296]
const compare=[120,124,131.5,137,145,225]
const pose=f=>({f,acting:true,pitch:0.06})
save('audit',[800,640],[
  {folder:'keys',frames:check.map(pose)},
  {folder:'range',frames:['blink','angry_eye','brow_angry','oh','ee','ou'].flatMap(
    name=>[0,0.5,1].map(value=>({weights:{[name]:value}})))},
  {folder:'compare',frames:[0,3].flatMap(k=>[false,true].flatMap(
    acting=>compare.slice(k,k+3).map(f=>({f,acting,pitch:0.06}))))},
  {folder:'repeat',frames:[...check].reverse().map(pose)}
])
