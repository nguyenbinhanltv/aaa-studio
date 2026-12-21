// Encode the silent review after gait-capture.mjs ... movie (Windows + FFmpeg).
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const cwd=process.argv[2]
mkdirSync(join(cwd,'review'),{recursive:true})
const run=(...args)=>{
  const output=join('review',args.pop())
  execFileSync('ffmpeg',['-loglevel','error','-n',...args,output],{cwd,stdio:'inherit'})
}
const font="fontfile='C\\:/Windows/Fonts/segoeuib.ttf'"
const text=(label,x,y,size=22,color='e4faff')=>
  'drawtext='+font+":text='"+label+"':x="+x+':y='+y+':fontsize='+size+':fontcolor=0x'+color
const video=['-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart']
const frames=name=>['-framerate','60','-i',name+'/%04d.jpg']
const report=JSON.parse(readFileSync(join(cwd,'playback.json')))
const mm=value=>value.toFixed(2).replace('.',',')+' mm'
for(const [name,title] of [['mix','Đi bộ   /   Chạy nhẹ   /   Đi bộ'],['jog','Chạy nhẹ']]){
  const label=text('HIYUKI     /     '+title,30,24)
  const speed=rate=>text(rate,'w-tw-30',24,22,'81ecdf')
  const filter='[0:v]'+label+',split=2[a][b];[a]'+speed('1×')+
    '[normal];[b]setpts=2*PTS,'+speed('0.5×')+'[slow];[normal][slow]concat=n=2:v=1:a=0,fps=60'
  run(...frames(name),'-filter_complex',filter,...video,'HIYUKI-'+name+'.mp4')
}
const pair=text('Walk C    /    Đã duyệt',34,25)+','+text('Walk    /    Bản thử',674,25,22,'81ecdf')
run(...frames('walk'),...frames('walk-study'),'-filter_complex',
  '[0:v]crop=640:720:640:0[a];[1:v]crop=640:720:640:0[b];[a][b]hstack,'+
  pair+',split=2[a1][a2];[a1]'+text('1×',32,665)+'[normal];[a2]setpts=2*PTS,'+
  text('0.5×',32,665)+'[slow];[normal][slow]concat=n=2:v=1:a=0,fps=60',...video,'HIYUKI-walk.mp4')
assert.ok(report.walk.gap>report['walk-study'].gap)
const side=(name,label)=>'crop=1200:270:40:330,pad=1280:360:40:60:color=0x142339,'+
  text(label,38,20)+','+text('Hở tối đa cả bài   '+mm(report[name].gap),'w-tw-38',20,21,'81ecdf')
run('-i','walk-shoe-2.jpg','-i','walk-study-shoe-2.jpg','-filter_complex',
  '[0:v]'+side('walk','Walk C    /    3,025 s')+'[a];[1:v]'+side('walk-study','Bản thử    /    3,025 s')+
  '[b];[a][b]vstack','-frames:v','1','HIYUKI-soles.png')
