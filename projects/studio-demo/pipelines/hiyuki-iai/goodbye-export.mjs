// Run from the repository root after goodbye-shots, capture and goodbye-audit.
// The silent master and the voiced cut use the same video stream.
import {execFileSync} from 'node:child_process'
import {existsSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {voiceStart} from './goodbye.mjs'
const cwd='work/hiyuki-katana/goodbye-p2'
const out='out/HIYUKI-Wave-Goodbye-D'
const ff=(...args)=>execFileSync('ffmpeg',['-nostdin','-v','error','-y',...args],{cwd})
const id=16,text='またね。'
async function api(endpoint,params,body){
  const url='http://127.0.0.1:50021/'+endpoint+'?'+new URLSearchParams({speaker:id,...params})
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!response.ok)throw Error(endpoint+' '+response.status)
  return response
}
if(!existsSync(cwd+'/sora.wav')){
  const query=await (await api('audio_query',{text})).json()
  Object.assign(query,{speedScale:1.07,pitchScale:-.025,intonationScale:.98,prePhonemeLength:.09,postPhonemeLength:.16})
  const data=Buffer.from(await (await api('synthesis',{},query)).arrayBuffer())
  assert.equal(data.toString('ascii',0,4),'RIFF')
  writeFileSync(cwd+'/sora.wav',data)
  writeFileSync(cwd+'/sora.json',JSON.stringify({id,text,query}))
}
const check=(suffix,count,sound=false)=>{
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=codec_name,width,height,duration,nb_frames','-of','json',out+suffix+'.mp4'],{cwd}))
  assert.equal(+streams[0].nb_frames,count)
  assert.equal(streams.length,sound?2:1)
  if(sound){
    assert.equal(streams[1].codec_name,'aac')
    assert.ok(Math.abs(+streams[0].duration-streams[1].duration)<.002)
  }
  console.log(suffix||'main',streams)
}
function encode(folder,suffix,count,rate,split,start=0){
  ff('-framerate',String(rate),'-start_number',String(start),'-i','D/'+folder+'/%04d.jpg',
    '-frames:v',String(count),'-vf','drawbox=x='+split+':y=0:w=2:h=ih:color=0x8acff1@0.35:t=fill',
    '-an','-c:v','libx264','-crf','15','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',out+suffix+'.mp4')
  check(suffix,count)
}
encode('movie','-silent',316,60,1093)
ff('-i',out+'-silent.mp4','-i','sora.wav','-map','0:v','-map','1:a','-c:v','copy',
   '-af','aresample=48000,volume=4dB,adelay='+voiceStart*1600+'S:all=1,apad=whole_len=252800',
   '-c:a','aac','-b:a','160k',
   '-metadata','artist=VOICEVOX:九州そら','-metadata','title=HIYUKI · Wave Goodbye',
   '-movflags','+faststart',out+'.mp4')
check('',316,true)
encode('stance','-side',158,30,767)
encode('movie','-slow',128,15,1093,106)
const rows=['baseline','comparison'].map((dir,i)=>
  '['+i+":v]select='eq(n,7)+eq(n,10)+eq(n,12)+eq(n,16)',crop=656:648:0:0,scale=410:405,tile=4x1:padding=3:color=0x0e1422[r"+i+']')
ff('-i','D/baseline/%04d.png','-i','D/comparison/%04d.png','-filter_complex',
   [...rows,'[r0][r1]vstack=inputs=2'].join(';'),'-frames:v','1',out+'-compare.png')
