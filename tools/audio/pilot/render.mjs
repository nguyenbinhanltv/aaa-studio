// Local lab only. No credentials, network generation or changes to runtime assets.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const root = 'work/sfx-pilot/render/'+(process.argv.includes('--library')?'library/':'')
const baseline = '9f58e6b'
execFileSync('git', ['diff', '--exit-code', '--quiet', baseline, '--', 'src/audio', 'src/studio/hiyuki-katana', 'src/studio/hiyuki-twin/unity.mp3'])
const light = 'rin_slash_light', heavy = 'rin_slash_heavy', note = 'qing_guqin_pluck_single'
const scenes = [
  ['rin','Rin','Xích Kiếm','Hai nhát nhẹ rồi hãm nhát nặng',3,
    [[0,light,1.04],[.55,light,1.04],[1.16,heavy,.97]]],
  ['rinFight','Rin','Liên kích','Đổi hướng, chạm đích và báo né',3,
    [[0,light],[.112,'hit_light',1.04,.92],[.43,'boss_telegraph_dodge',1,.92],[.65,heavy,.97],[.83,'hit_heavy',1,.96],[1.28,light]]],
  ['qin','Xiao','Cổ cầm','Nghe đầu ngón tay ở bốn cao độ',3.6,
    [1,1.125,1.5,1.6875].map((r,i)=>[i*.53,note,r,.8])],
  ['sword','Xiao','Kiếm bay','Dây đàn dưới tiếng kiếm và gió',3.6,
    [[0,'qing_sheathe_draw',1.05,.82],[0,note,1,.8],[0,'qing_aero_slash',.88,.72],
     [.56,note,1.125,.8],[.56,'qing_aero_slash',1.15,.72],[1.12,note,1.5,.8],[1.12,'qing_flying_sword_volley',1,.82]]],
  ['target','Phòng tập','Lực va','Một cú nhẹ, hai cú nặng',3,
    [[0,'hit_light',1.04,.92],[.55,'hit_heavy',1,.96],[1.29,'hit_heavy',1,.96]]],
  ['guard','Phòng tập','Đỡ và phản đòn','Nghe đòn nặng sau tiếng phá thế',3.5,
    [[0,light],[.112,'parry_clang',1,1.04],[.144,'stagger_break',1,.88],[.54,heavy],[.72,'hit_heavy',1,.96],
     [1.25,'boss_telegraph_parry',1,.92],[1.65,heavy],[1.83,'hit_heavy',1,.96]]],
  ['iai','HIYUKI','Iai','Băng tách ở 2,95 giây, trước câu thoại',6,[]],
  ['unity','HIYUKI','Hồng Tinh','Tường tinh thể vỡ ở 3,53 giây',425/60,[]],
]
const versions = ['base','free','a','b']
const {outputFiles} = await build({stdin:{resolveDir:process.cwd(),contents:`
  export { CombatAudioEngine } from './src/audio/combatAudioEngine'
  export { synthJobs, synthSfx } from './src/audio/sfxSynth'
  export { mixFoley, unpack } from './src/audio/recordings'
  export { render, loudest } from './src/audio/dsp'
  export { CUES } from './src/studio/hiyuki-katana/sfx-cues'
  export { default as index } from './src/audio/foley-index.json'
`},bundle:true,write:false,format:'iife',globalName:'lib',logLevel:'silent'})
const b64 = f=>readFileSync(f).toString('base64')
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const traces = {}
try {
  const page = await browser.newPage()
  page.on('pageerror', e=>console.error(e))
  await page.route('http://localhost/', r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto('http://localhost/')
  await page.addScriptTag({content:outputFiles[0].text})
  const cuts = JSON.parse(readFileSync(root+'cuts.json'))
  await page.evaluate(({wav,cuts,line})=>{
    const unpack64 = str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer
    const bank = lib.unpack(unpack64(wav))
    if (Object.keys(lib.index).length !== 53) throw Error('Expected 53 CC0 cuts')
    const takes = Object.fromEntries(cuts.map(([key,bytes])=>[key,new Float32Array(unpack64(bytes))]))
    const jobs = [...lib.synthJobs(48000,Date.now,bank)]
    const cues = lib.CUES.filter(c=>c.f<180).map(c=>({...c,pcm:lib.mixFoley(lib.render(c.sec,c.make,c.o),bank,c.id)}))
    // Each replacement lives in a private bank copy for just the intended slot.
    function swap(copy,key,audio,scale) {
      const [start,size] = lib.index[key]
      copy.fill(0,start,start+size)
      audio.subarray(0,size).forEach((x,i)=>{copy[start+i]=Math.round(x*scale*32767)})
    }
    function sample(key) {
      const [start,size] = lib.index[key]
      return Float32Array.from(bank.subarray(start,start+size),x=>x/32768)
    }
    function change(id,v,version) {
      const copy = bank.slice()
      const free = version==='free'
      if (id.startsWith('sfx_rin_slash')) {
        if (free) swap(copy,'buckle',new Float32Array(),0)
        else swap(copy,'buckle',takes['R1'+version],1.05)
      } else if (id==='sfx_hit_heavy') {
        // Clear competing tap in both edits, retain edge and cloth.
        swap(copy,'tap'+(3-v),sample('tap'+(3-v)),.52)
        if (!free) swap(copy,'punch'+v,takes['P1'+version],1)
      } else if (id==='sfx_qing_guqin_pluck_single') {
        const pcm = lib.synthSfx(id,v)
        const attack = free ? sample('cloth1').subarray(0,2160) : takes['X1'+version]
        const before = lib.loudest(pcm.l,pcm.r)
        for (const ch of [pcm.l,pcm.r]) {
          for(let i=0;i<attack.length;i++) {
            const fade=Math.min(1,i/32,(attack.length-1-i)/320)
            ch[i]=ch[i]*(1-.35*fade)+attack[i]*.64*fade
          }
        }
        const trim=before/lib.loudest(pcm.l,pcm.r)
        for(const ch of [pcm.l,pcm.r]) for(let i=0;i<ch.length;i++) ch[i]*=trim
        return pcm
      } else if (id==='iai-boom') {
        swap(copy,'rock'+id.length%4,sample('rock'+id.length%4),.4)
        if (!free) swap(copy,'ice2',takes['H1'+version],1)
        const c=cues.find(c=>c.id===id)
        return lib.mixFoley(lib.render(c.sec,c.make,c.o),copy,id)
      }
      return lib.mixFoley(lib.synthSfx(id,v),copy,id,v)
    }
    window.renderScene = async ([key,group,,,seconds,events],version)=>{
      const ctx=new OfflineAudioContext(2,Math.round(seconds*48000),48000)
      const engine=new lib.CombatAudioEngine()
      const Audio=window.AudioContext
      window.AudioContext=function(){return ctx}
      try {engine.prepare()} finally {window.AudioContext=Audio}
      engine.live=true
      const trace=[]
      const match={Rin:'sfx_rin_slash',Xiao:'sfx_qing_guqin_pluck_single','Phòng tập':'sfx_hit_heavy'}[group]
      for(const job of jobs) {
        if (job.kind==='ir') engine.accept(job)
        if (job.kind!=='sfx'||!events.some(e=>'sfx_'+e[1]===job.id)) continue
        if(version!=='base' && match && job.id.startsWith(match))
          engine.accept({...job,variants:job.variants.map((_,v)=>change(job.id,v,version))})
        else engine.accept(job)
      }
      if(key==='iai'){
        const voice = await ctx.decodeAudioData(unpack64(line))
        for(const c of cues) {
          const pcm=c.id==='iai-boom' && version!=='base' ? change(c.id,0,version) : c.pcm
          const start=c.f/30
          engine.playBuffer(engine.toBuffer(pcm),1,.9,18,c.id,start)
          trace.push([c.id,start])
        }
        engine.scheduleVoice('dialogue',voice,1,.7071*10**(-5.1/20),1,'sfx',0,2344/24000,128/30)
        trace.push(['voice',128/30])
      }
      const counts=new Map()
      engine.pickBuffer=id=>{
        const pool=engine.procBuffers.get(id)
        const n=counts.get(id)??0
        counts.set(id,n+1)
        return pool[n%pool.length]
      }
      const rand=Math.random
      Math.random=()=>.5
      performance.now=()=>ctx.currentTime*1000
      const groups=Map.groupBy(events,e=>e[0])
      const play=group=>{
        for(const [,id,rate=1,gain=1] of group) {
          engine.play('sfx_'+id,rate,gain,{spread:0})
          trace.push([id,ctx.currentTime,counts.get('sfx_'+id),rate,gain])
        }
      }
      for(const [at,group] of groups) {
        if (!at) play(group)
        else ctx.suspend(at).then(()=>{play(group);return ctx.resume()})
      }
      const buf=await ctx.startRendering()
      Math.random=rand
      delete performance.now
      if(events.length!==[...counts.values()].reduce((a,b)=>a+b,0)) throw Error('Dropped event')
      const pcm=new Float32Array(2*buf.length)
      for(let ch=0;ch<2;ch++) buf.getChannelData(ch).forEach((x,i)=>{pcm[2*i+ch]=x})
      const bytes=new Uint8Array(pcm.buffer)
      let str=''
      for(let i=0;i<bytes.length;i+=16384) str+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {data:btoa(str),trace}
    }
  },{wav:b64('src/audio/foley-bank.wav'),cuts:cuts.map(({key})=>[key,b64(root+key+'.f32')]),line:b64('src/studio/hiyuki-katana/sora-freeze.wav')})
  for(const scene of scenes.slice(0,-1)) {
    for(const v of [...versions,'repeat']){
      const {data,trace}=await page.evaluate(([s,v])=>window.renderScene(s,v),[scene,v==='repeat'?'base':v])
      const path=root+scene[0]+'-'
      if(v==='base') traces[scene[0]]=trace
      assert.deepEqual(trace,traces[scene[0]])
      if(v==='repeat') {
        const asFloat = buf=>new Float32Array(buf.buffer,buf.byteOffset,buf.length/4)
        const one=asFloat(readFileSync(path+'base.pcm')), two=asFloat(Buffer.from(data,'base64'))
        const residual=one.reduce((m,x,i)=>Math.max(m,Math.abs(x-two[i])),0)
        console.log('repeat max error',residual)
        assert.ok(residual<1e-5)
      }
      else writeFileSync(path+v+'.pcm',Buffer.from(data,'base64'))
    }
    console.log(scene[0],traces[scene[0]].length,'events, control repeated')
  }
} finally {await browser.close()}
writeFileSync(root+'scenes.json',JSON.stringify({baseline,scenes,versions,traces},null,2))
