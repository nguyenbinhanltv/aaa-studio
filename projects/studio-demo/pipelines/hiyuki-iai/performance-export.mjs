import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const kit='projects/studio-demo/content/characters/hiyuki-performance/'
const dir='work/hiyuki-katana/performance/'
const {shots}=JSON.parse(fs.readFileSync(dir+'reel.json'))
const list=JSON.parse(gunzipSync(fs.readFileSync(kit+'acting.json.gz')))
const total=shots.reduce((n,s)=>n+s.frames.length,0)
const track=Buffer.alloc(total*800*2)
const output=dir+'out/HIYUKI-Performance-C'
const filters=['drawbox=x=879:y=0:w=2:h=ih:color=0x93c5ef@.34:t=fill',
  'drawbox=x=26:y=815:w=3:h=57:color=0xa7dfff:t=fill']
const timeline=[]
let at=0
for(const [index,{folder,frames}] of shots.entries()){
  const {cue,label}=list.find(v=>v.clip.name===folder)
  const start=at
  at+=frames.length
  timeline.push({folder,label,start:start/60,end:at/60,voice:cue?.text,voiceAt:cue?start/60+cue.start:undefined})
  if(cue){
    const voice=execFileSync('ffmpeg',['-v','error','-i',kit+folder+'.wav','-af','aresample=48000,volume='+cue.gain,
      '-ar','48000','-ac','1','-f','s16le','pipe:1'])
    const offset=(start*800+Math.round(cue.start*48000))*2
    assert.ok(offset+voice.length<=at*1600)
    voice.copy(track,offset)
  }
  const number=String(index+1).padStart(2,'0')
  for(const [text,y,size,color] of [['HIYUKI     /     '+number,815,16,'0xade3ff'],[label,840,27,'white']])
    filters.push("drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':expansion=none:text='"+text+
      "':x=43:y="+y+":fontsize="+size+":fontcolor="+color+":shadowx=1:shadowy=2:shadowcolor=0x111b32:enable='between(n,"+start+","+(at-1)+")'")
}
fs.writeFileSync(dir+'mix.pcm',track)
fs.writeFileSync(dir+'out/timeline.json',JSON.stringify(timeline,null,2))
const ff=spawn('ffmpeg',['-nostdin','-y','-v','error','-framerate','60','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0',
  '-f','s16le','-ar','48000','-ac','1','-i',dir+'mix.pcm','-vf',filters.join(','),'-pix_fmt','yuv420p',
  '-c:v','libx264','-crf','16','-preset','fast','-threads','6','-c:a','aac','-b:a','160k',
  '-metadata','artist=VOICEVOX:九州そら','-metadata','title=HIYUKI · Performance C','-movflags','+faststart',output+'.mp4'],
  {stdio:['pipe','ignore','inherit'],windowsHide:true})
const finished=once(ff,'close')
for(const {folder,frames} of shots){
  for(const i of frames.keys()){
    const image=fs.readFileSync(dir+'C/'+folder+'/'+String(i).padStart(4,'0')+'.jpg')
    if(!ff.stdin.write(image))await once(ff.stdin,'drain')
  }
  console.log(folder,frames.length)
}
ff.stdin.end()
assert.equal((await finished)[0],0)
execFileSync('ffmpeg',['-v','error','-y','-i',output+'.mp4','-an','-c:v','copy','-movflags','+faststart',output+'-silent.mp4'])
for(const part of ['','-silent']){
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=duration,width,height,nb_frames,codec_name','-of','json',output+part+'.mp4']))
  assert.equal(+streams[0].nb_frames,total)
  assert.equal(streams.length,part?1:2)
  for(const stream of streams)assert.ok(Math.abs(+stream.duration-total/60)<.002)
  console.log(streams)
}
