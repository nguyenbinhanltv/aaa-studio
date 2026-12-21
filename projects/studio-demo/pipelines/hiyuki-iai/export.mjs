// Package review renders without changing the Studio build or invoking a speech engine.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const cwd='work/hiyuki-katana/face-p1'
const mix='../../vfx-ref/hiyuki/ue-katana-iai/audio/hiyuki-katana-kohaku.wav'
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{cwd})
const seq=(folder,rate=60)=>['-framerate',String(rate),'-i',folder+'/%04d.png']
const video=['-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-preset','fast','-movflags','+faststart']
const audio=['-c:a','aac','-b:a','224k','-movflags','+faststart']
const dest='out/HIYUKI-P1'
mkdirSync(join(cwd,'out'),{recursive:true})

// f108 through f159.5, then a matched second angle. The take starts 20 clip frames into each pass.
ff(...seq('front'),...seq('quarter'),'-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[v]',
   '-map','[v]','-an',...video,dest+'-silent.mp4')
ff('-i',dest+'-silent.mp4','-i',mix,'-filter_complex',
   '[1:a]atrim=start_sample=172800:end_sample=256000,asetpts=PTS-STARTPTS,afade=in:d=0.04,afade=out:st=1.62:d=0.11,aloop=loop=1:size=83200[voice]',
   '-map','0:v','-map','[voice]','-c:v','copy',...audio,dest+'-Kohaku.mp4')
ff(...seq('front',15),...seq('quarter',15),'-filter_complex',
   '[0:v]crop=960:1080:480:0[a];[1:v]crop=960:1080:480:0[b];[a][b]hstack[v]',
   '-map','[v]','-an',...video,dest+'-quarter-speed.mp4')
ff(...seq('stage',30),'-i',mix,'-map','0:v','-map','1:a','-t','9.9',...video,...audio,dest+'-Studio.mp4')

const font="fontfile='C\\:/Windows/Fonts/segoeuib.ttf'"
const text=(t,x,y,size,color='0xdce6fa')=>'drawtext='+font+':expansion=none:text='+t+':fontsize='+size+':x='+x+':y='+y+':fontcolor='+color
function board(folder,title,cols,rows,labels,w,h,margin){
  const fx=['scale='+w+':'+h,'tile='+cols+'x'+rows+':padding=3:color=0x12192a',
    'pad=iw+'+margin+':ih+82:'+margin+':82:color=0x101626',text(title,24,24,26)]
  labels.forEach((s,i)=>fx.push(text(s,18,82+(h+3)*i+h/2-11,20,i%2?'0x94ddff':'0xe4e4ea')))
  const marks=folder==='compare'?['F120','F124','F131.5','F137','F145','F225']:['0%','50%','100%']
  for(let i=0;i<rows*cols;i++){
    const row=Math.floor(i/cols)
    const col=i%cols
    const mark=marks[(folder==='compare'?Math.floor(row/2)*3:0)+col]
    fx.push(text(mark,margin+col*(w+3)+15,82+row*(h+3)+14,18))
  }
  ff(...seq(folder),'-vf',fx.join(','),'-frames:v','1',dest+'-'+folder+'.png')
}
board('compare','HIYUKI   /   P1     ·     K O H A K U',3,4,
  ['Original','P1','Original','P1'],480,384,136)
board('range','HIYUKI   /   P1     ·     0%   /   50%   /   100%',3,6,
  ['Blink','Focus','Brow','O','E','U'],360,288,112)
for(let i=0;i<18;i++){
  const frame=(dir,index)=>readFileSync(join(cwd,dir,String(index).padStart(4,'0')+'.png'))
  assert.ok(frame('keys',i).equals(frame('repeat',17-i)),'non-deterministic pose '+i)
}
console.log('18/18 identical face samples in forward and reverse order')
