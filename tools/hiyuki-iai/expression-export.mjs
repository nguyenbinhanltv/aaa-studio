import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { poses } from './expressions.mjs'

const cwd='work/hiyuki-katana/face-p2'
mkdirSync(cwd+'/out',{recursive:true})
const output='out/HIYUKI-P2.1-'
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{cwd})
const seq=folder=>['-framerate','30','-i','C/'+folder+'/%04d.png']
const navy='0x0e1422', ice='0x99d9ff', pink='0xff97b2', white='0xf4f2fa', grey='0x93a2bf'
function label(s,x,y,size,color=white) {
  return "drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':expansion=none:text="+s+
    ':x='+x+':y='+y+':fontsize='+size+':fontcolor='+color
}
function box(x,y,w,h,color) {
  return 'drawbox=x='+x+':y='+y+':w='+w+':h='+h+':color='+color+':t=fill'
}
function image(folder,filters) {
  ff(...seq(folder),'-vf',filters.join(','),'-frames:v','1',output+folder+'.png')
}
const read=(folder,i)=>readFileSync(cwd+'/C/'+folder+'/'+String(i).padStart(4,'0')+'.png')
const neutral=read('neutral',0)
for(let i=0;i<poses.length;i++) {
  for(const k of [0,1,3]) assert.ok(read('neutral',4*i+k).equals(neutral),'Neutral pose '+i)
  assert.ok(!read('neutral',4*i+2).equals(neutral),'Empty pose '+i)
}
for(let i=0;i<7;i++) {
  for(const k of [0,2]) assert.ok(read('controls',3*i+k).equals(neutral),'Control reset '+i)
  assert.ok(!read('controls',3*i+1).equals(neutral),'Empty control '+i)
}
console.log('Verified neutral recovery for 8 expressions and 7 control tests')
for(const folder of ['peaks','angle']) {
  const filters=['scale=380:380:flags=lanczos','pad=380:436:0:0:color='+navy,
    'tile=4x2:padding=4:color='+navy,'pad=iw+48:ih+104:24:80:color='+navy,
    label('H I Y U K I',27,23,29), label('P2.1     /     BIỂU CẢM',256,29,20,ice),
    label(folder==='peaks'?'CHÍNH DIỆN':'GÓC NGHIÊNG',1340,29,20,grey)]
  poses.forEach(([s],i)=>{
    const x=24+(i%4)*384,y=80+440*Math.floor(i/4)+395
    filters.push(label('0'+(i+1),x+10,y+2,20,pink),label(s,x+61,y,23))
  })
  image(folder,filters)
}
const groups=['Hướng nhìn','Mí mắt','Lông mày','Khóe môi','Chớp mắt','Cười + âm O','Cười + âm E']
const strip=['scale=336:336','crop=336:202:0:84','tile=3x7:padding=3:color='+navy,
  'pad=iw+220:ih+96:200:76:color='+navy,label('HIYUKI   /   P2.1',18,25,20,pink)]
for(const [i,s] of ['Trung tính','Thử từng nhóm','Trở về nền'].entries()) strip.push(label(s,218+i*339,24,22,ice))
groups.forEach((s,i)=>strip.push(label(s,18,167+i*205,21)))
image('controls',strip)

const fx=['pad=1440:800:360:0:color='+navy, label('H I Y U K I',42,60,39),
  label('P2.1    /    BIỂU CẢM',44,124,19,ice),box(44,180,265,1,'0x364159')]
poses.forEach(([s],i)=>{
  const y=220+62*i
  const during=":enable='between(n,"+i*64+','+(i*64+63)+")'"
  fx.push(label('0'+(i+1),46,y+4,18,grey),label(s,96,y,23,grey),
    box(23,y-14,313,54,'0x202d44')+during,box(23,y-14,4,54,pink)+during,
    label('0'+(i+1),46,y+4,18,pink)+during,label(s,96,y,23,white)+during)
})
for(let i=0;i<8;i++) fx.push(box(44+i*34,747,28,3,'0x364159'),
  box(44+i*34,747,28,3,ice)+":enable='gte(n,"+i*64+")'")
assert.ok(read('motion',511).length>0)
ff(...seq('motion'),'-vf',fx.join(','),'-an','-c:v','libx264','-crf','15','-preset','fast',
  '-pix_fmt','yuv420p','-movflags','+faststart',output+'motion.mp4')
