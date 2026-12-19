import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const cwd='work/hiyuki-katana/cheer-p2'
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{cwd})
const out='out/HIYUKI-Cheer-D'
function text(s,x,y,size,color='0xe1ebf7'){
  return "drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':expansion=none:text="+s+
     ':x='+x+':y='+y+':fontsize='+size+':fontcolor='+color
}
const split=x=>'drawbox=x='+x+':y=0:w=2:h=ih:color=0x8acff1@0.35:t=fill'
function encode(folder,suffix,count,rate,filters,start=0) {
  ff('-framerate',String(rate),'-start_number',String(start),'-i','D/'+folder+'/%04d.jpg',
     '-frames:v',String(count),'-vf',filters.join(','),'-an','-c:v','libx264','-crf','15',
     '-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',out+suffix+'.mp4')
  const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=codec_name,width,height,duration,nb_frames','-of','json',out+suffix+'.mp4'],{cwd}))
  assert.equal(meta.streams.length,1)
  assert.equal(+meta.streams[0].nb_frames,count)
  console.log(folder,suffix,meta.streams[0])
}
const rows=['baseline','comparison'].map((dir,i)=>
  '['+i+":v]select='eq(n,5)+eq(n,7)+eq(n,12)+eq(n,14)',crop=582:600:0:0,scale=380:392,tile=4x1:padding=3:color=0x0e1422[r"+i+']')
const labels=['pad=iw+164:ih+86:164:78:color=0x0e1422',text('HIYUKI',24,26,25),
  text('Gốc',26,257,24),text('Cheer D',26,652,24,'0x95daff')]
for(const [i,s] of ['F20    Lấy đà','F38    Reo vui','F143    Nghiêng đầu','F188    Cười tươi'].entries())
  labels.push(text(s,188+i*383,26,23,'0x95daff'))
ff('-i','D/baseline/%04d.png','-i','D/comparison/%04d.png','-filter_complex',
  [...rows,'[r0][r1]vstack,'+labels.join(',')].join(';'),'-frames:v','1',out+'-compare.png')
encode('movie','',696,60,[split(1074)])
encode('stance','-side',348,30,[split(831),text('01    /    TOÀN THÂN',26,24,18),text('02    /    NHÌN NGANG',858,24,18)])
encode('movie','-slow',90,15,[split(1074)],360)
