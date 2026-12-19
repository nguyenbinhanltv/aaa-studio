// Assemble the silent approval clips and check the decoded video metadata.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const cwd='work/hiyuki-katana/walk-p2'
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{cwd})
const base='out/HIYUKI-Walk-C'
const divider=x=>'drawbox=x='+x+':y=0:w=2:h=ih:color=0x8acff1@0.35:t=fill'
function label(s,x,y,size=20,color='0xe1ebf7') {
  return "drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':expansion=none:text="+s+
    ':x='+x+':y='+y+':fontsize='+size+':fontcolor='+color
}
function movie(folder,suffix,count,rate,filters){
  const dest=base+suffix+'.mp4'
  ff('-framerate',String(rate),'-i','C/'+folder+'/%04d.jpg','-frames:v',String(count),
     '-vf',filters.join(','),'-an','-c:v','libx264','-crf','15','-preset','fast','-pix_fmt','yuv420p',
     '-movflags','+faststart',dest)
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_entries',
    'stream=codec_name,width,height,nb_frames,duration',dest],{cwd}))
  assert.equal(probe.streams.length,1)
  assert.equal(+probe.streams[0].nb_frames,count)
  console.log(dest,probe.streams[0])
}
const png=(dir,i)=>readFileSync(cwd+'/C/'+dir+'/'+String(i).padStart(4,'0')+'.png')
for(let i=0;i<12;i++)assert.ok(png('face-check',i).equals(png('reverse',11-i)),'Reverse seek '+i)
const rows=['original','face-check'].map((dir,i)=>
  '['+i+":v]select='eq(n,1)+eq(n,3)+eq(n,9)',crop=660:720:0:0,scale=440:480,tile=3x1:padding=3:color=0x0e1422[r"+i+']')
const labels=['pad=iw+162:ih+84:162:78:color=0x0e1422',label('HIYUKI',24,26,25),
  label('Gốc',30,300,24),label('Walk C',30,785,24,'0x95daff')]
for(const [i,s] of ['F41   Chớp mắt','F90   Nhìn sang bên','F242   Chú ý'].entries())
  labels.push(label(s,184+i*443,26,23,'0x95daff'))
ff('-i','C/original/%04d.png','-i','C/face-check/%04d.png','-filter_complex',
  [...rows,'[r0][r1]vstack,'+labels.join(',')].join(';'),'-frames:v','1',base+'-compare.png')
const views=[divider(831),label('01    /    TOÀN THÂN',26,24,18),label('02    /    NHÌN NGANG',858,24,18)]
movie('side','-side',224,60,views)
movie('side','-slow',112,15,views)
movie('blend','-transition',280,60,[divider(831),label('HIYUKI     /     ĐỨNG CHỜ    ·    ĐI BỘ    ·    ĐỨNG CHỜ',26,24,18)])
movie('movie','',672,60,[divider(1055)])
