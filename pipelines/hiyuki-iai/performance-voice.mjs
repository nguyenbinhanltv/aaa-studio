// Offline only. VOICEVOX:九州そら 16. Keep the reviewed Wave take intact.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const dir='projects/studio-demo/content/characters/hiyuki-performance/',work='work/hiyuki-katana/performance/'
fs.mkdirSync(dir,{recursive:true})
fs.mkdirSync(work+'out',{recursive:true})
const lines=[
  ['greet','おかえり。',.34,1.04,-.02,1.03],
  ['listen','うん、聞いてる。',.20,1.09,-.023,.96],
  ['ready','行きます。',.25,1.16,-.043,.89],
  ['victory','もう、大丈夫。',1.14,1.025,-.03,.97],
  ['cheer','ありがとう。',1.73,1.07,-.012,1.09],
  ['wave_goodbye_01','またね。',62/30,1.07,-.025,.98]
]
async function post(path,params,body){
  const url='http://127.0.0.1:50021/'+path+'?'+new URLSearchParams({speaker:16,...params})
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!r.ok)throw Error(path+' '+r.status)
  return r
}
const cues={}
for(const [name,text,start,speedScale,pitchScale,intonationScale] of lines){
  const file=dir+name+'.wav',take=work+name+'.json'
  const old='work/hiyuki-katana/goodbye-p2/sora'
  if(name==='wave_goodbye_01'&&fs.existsSync(old+'.wav')&&fs.existsSync(old+'.json')){
    fs.copyFileSync(old+'.wav',file)
    fs.copyFileSync(old+'.json',take)
  }
  const gap=name==='listen'?.32:name==='victory'?.36:undefined
  if(!fs.existsSync(file)||!fs.existsSync(take)||
    (gap && JSON.parse(fs.readFileSync(take)).query.accent_phrases[0].pause_mora?.vowel_length!==gap)){
    const query=await (await post('audio_query',{text})).json()
    if(gap)query.accent_phrases[0].pause_mora.vowel_length=gap
    Object.assign(query,{speedScale,pitchScale,intonationScale,prePhonemeLength:.09,postPhonemeLength:.16})
    const data=Buffer.from(await (await post('synthesis',{},query)).arrayBuffer())
    if(data.toString('ascii',0,4)!=='RIFF')throw Error(name)
    fs.writeFileSync(file,data)
    fs.writeFileSync(take,JSON.stringify({id:16,text,query},null,2))
  }
  const {query}=JSON.parse(fs.readFileSync(take))
  const pcm=execFileSync('ffmpeg',['-v','error','-i',file,'-ar','24000','-ac','1','-f','s16le','pipe:1'])
  let peak=0,first=-1,last=0
  for(let i=0;i<pcm.length/2;i++){
    const amp=Math.abs(pcm.readInt16LE(2*i))/32768
    peak=Math.max(peak,amp)
    if(amp>.008){if(first===-1)first=i;last=i}
  }
  const vowels=[]
  let time=query.prePhonemeLength
  for(const phrase of query.accent_phrases){
    for(const m of phrase.moras){
      time+=m.consonant_length??0
      if('aiueo'.includes(m.vowel))vowels.push([m.vowel,time/query.speedScale,(time+m.vowel_length)/query.speedScale])
      time+=m.vowel_length
    }
    time+=phrase.pause_mora?.vowel_length??0
  }
  const duration=pcm.length/48000
  if(first<0||last<=first)throw Error('Silent take '+name)
  cues[name]={text,start,duration,first,last,peak,gain:Math.min(2,.5/peak),vowels}
  console.log(name,start+first/24000,start+last/24000,'end',start+duration,peak)
}
fs.writeFileSync(work+'cues.json',JSON.stringify(cues,null,2))
