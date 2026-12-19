// Silent, frame-accurate review of one idle loop and a magnified replay of its seam.
import {execFileSync} from 'node:child_process'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const cwd='work/hiyuki-katana/idle-p2'
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{cwd})
const input=(name,rate)=>['-framerate',String(rate),'-i','C/'+name+'/%04d.jpg']
const encode=['-an','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart']
const base='out/HIYUKI-Idle-C'
function text(label,x,y,size,color='0xddeafb') {
  return "drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':expansion=none:text="+label+
    ':x='+x+':y='+y+':fontsize='+size+':fontcolor='+color
}
function shot(dir,n) {
  return readFileSync(cwd+'/C/'+dir+'/'+String(n).padStart(4,'0')+'.png')
}
assert.ok(shot('comparison',0).equals(shot('comparison',16)),'The start and end poses must match')
assert.ok(existsSync(cwd+'/C/stance/0367.jpg'))
const divider=x=>'drawbox=x='+x+':y=0:w=2:h=ih:color=0x8acff1@0.35:t=fill'
ff(...input('stance',30),'-vf',[divider(719),text('01     /     TOÀN THÂN',24,30,17),text('02     /     NHÌN NGANG',745,30,17)].join(','),
   ...encode,base+'-side.mp4')
// Compare the same head motion with and without the new layer.
const blocks=['baseline','comparison'].map((dir,i)=>
  '['+i+":v]select='eq(n,2)+eq(n,6)+eq(n,11)',crop=730:720:0:0,scale=460:454,tile=3x1:padding=3:color=0x0e1422[r"+i+']')
const filters=['pad=iw+168:ih+88:168:80:color=0x0e1422',text('HIYUKI',24,27,25),
  text('Gốc',30,298,24),text('Idle C',30,752,24,'0x95daff')]
for(const [i,label] of ['F57    Chớp mắt','F129    Chú ý','F256    Thả lỏng'].entries())
  filters.push(text(label,192+i*463,26,24,'0x95daff'))
ff('-i','C/baseline/%04d.png','-i','C/comparison/%04d.png','-filter_complex',
   [...blocks,'[r0][r1]vstack,'+filters.join(',')].join(';'),'-frames:v','1',base+'-compare.png')
assert.ok(existsSync(cwd+'/C/movie/0735.jpg'))
ff(...input('movie',60),'-vf',divider(1093),...encode,base+'.mp4')
// End -> start across the real loop without duplicate endpoints or crossfade.
ff('-i',base+'.mp4','-filter_complex',
  '[0:v]split=2[a][b];[a]trim=start_frame=646,setpts=PTS-STARTPTS[end];[b]trim=end_frame=90,setpts=PTS-STARTPTS[start];[end][start]concat=n=2:v=1:a=0,setpts=4*PTS',
  '-r','15',...encode,base+'-seam.mp4')
