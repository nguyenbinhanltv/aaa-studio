// Blind, level-matched scenes rendered through each revision's real Web Audio graph.
// node projects/studio-demo/pipelines/audio/compare.mjs [git revision] [output directory]
import { build } from 'esbuild'
import { reference } from './reference.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const ref = process.argv[2] || '62b02b3'
const out = resolve(process.argv[3] || 'work/hybrid/compare')
const base = join(out, 'baseline')
const {priorFoley,pcm} = reference(ref,base,['combatAudioEngine.ts','sfxSynth.ts','combatAudioSlots.ts','dsp.ts'])
const sweep = [0, 'qing_aero_slash', 1.04, 1]
const heavy = [.112,'hit_heavy',1,.96]
const light = [.112,'hit_light',1.04,.92]
const clash = [.112,'parry_clang',1,1.04]
const scenes = [
  ['Vung hụt', sweep], ['Trúng nhẹ', sweep, light], ['Trúng nặng', sweep, heavy],
  ['Đỡ', sweep, clash], ['Đỡ và phá thế', sweep, clash, [.112,'stagger_break',1,1]],
  ['Liên kích', sweep, light, [.21,'qing_aero_slash',1,1], [.32,'hit_light',1,.92],
    [.35,'boss_telegraph_dodge',1,.92], [.61,'qing_aero_slash',.9,1], [.78,'hit_heavy',1,.96]],
]
const stress = ['30 giây']
for (let n=0;n<20;n++) stress.push([n*.25,'step',n%2?1.13:.94,.43])
for (let n=0;n<24;n++) {
  const t=5+n*.91
  stress.push([t,'qing_aero_slash',n<12?1:1.06,.88])
  if (n%4===0) stress.push([t+.07,'boss_telegraph_dodge',1,.92])
  stress.push([t+.125,n%3?'hit_light':'hit_heavy',1,.96])
}
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const report = []
const layers = ['qing_aero_slash','hit_light','hit_heavy','parry_clang','stagger_break','boss_telegraph_dodge']
const files={}
try {
  const page = await browser.newPage()
  page.on('pageerror', e => console.error(e))
  await page.route('http://localhost/', r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto('http://localhost/')
  for (const version of ['old','new']) {
    const { outputFiles } = await build({
      stdin:{resolveDir:version==='old'?base:resolve('projects/studio-demo'),contents:version==='old'
        ? "export {CombatAudioEngine} from './combatAudioEngine'; export {synthJobs} from './sfxSynth'"
        : "export {CombatAudioEngine} from './runtime/audio/combatAudioEngine'; export {synthJobs} from './content/audio/sfxSynth'"},
      format:'iife',globalName:'bank',write:false,bundle:true,logLevel:'silent',
    })
    await page.addScriptTag({content:outputFiles[0].text})
    await page.evaluate(data => {
      const samples = data ? new Int16Array(Uint8Array.from(atob(data), c=>c.charCodeAt(0)).buffer) : null
      window.jobs = [...bank.synthJobs(48000, Date.now, samples)]
    },version==='old'?pcm?.toString('base64')??null:readFileSync('projects/studio-demo/content/audio/foley-bank.wav').subarray(44).toString('base64'))
    for (const id of layers) {
      const raw=await page.evaluate(id=>{
        const {l,r}=jobs.find(m=>m.id==='sfx_'+id).variants[0]
        const data=new Int16Array(l.length*2)
        for(let j=0;j<l.length;j++){data[2*j]=l[j]*13600;data[2*j+1]=r[j]*13600}
        const bytes=new Uint8Array(data.buffer)
        let str=''
        for(let n=0;n<bytes.length;n+=16384) str+=String.fromCharCode(...bytes.subarray(n,n+16384))
        return btoa(str)
      },id)
      const key=id+'-'+version
      const path=join(out,key+'.wav')
      execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','48000','-ac','2','-i','pipe:0',path],{input:Buffer.from(raw,'base64')})
      files[key]='data:audio/wav;base64,'+readFileSync(path).toString('base64')
    }
    for (const [i,[name,...plan]] of [...scenes,stress].entries()) {
      const events = plan.map(e=>[...e])
      if (i===3 || i===4) {
        if (version==='old' && !priorFoley) events.splice(1,0,heavy)
        else if (i===4) events[2]=[.112,'stagger_break',1,.88,.032]
      }
      const { raw, trace } = await page.evaluate(async ({events,stress})=>{
        const ctx = new OfflineAudioContext(2, 48000*(stress?30:3), 48000)
        const engine = new bank.CombatAudioEngine()
        const Audio = window.AudioContext
        window.AudioContext = function(){return ctx}
        try { engine.prepare() } finally { window.AudioContext=Audio }
        engine.live = true
        for (const m of jobs) engine.accept(m)
        const trace=[]
        const schedule=engine.scheduleVoice.bind(engine)
        engine.scheduleVoice=(slot,b,rate,gain,...rest)=>{
          trace.push({slot,at:ctx.currentTime,variant:engine.procBuffers.get(slot)?.indexOf(b)??[...engine.extraBuffers.entries()].find(([,buf])=>buf===b)?.[0],rate,gain,when:rest[4]||ctx.currentTime})
          return schedule(slot,b,rate,gain,...rest)
        }
        // Fix variant and gain to isolate timbre. Replay cooldown against the scene clock.
        const random=Math.random
        let seed=93
        Math.random=stress?()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296):()=>.5
        // Match attack variants even when a newer bank has more choices.
        const counts=new Map()
        if(!stress) engine.pickBuffer=slot=>{
          const pool=engine.procBuffers.get(slot)
          const n=counts.get(slot)??0
          counts.set(slot,n+1)
          return pool?.[n%pool.length]
        }
        performance.now=()=>ctx.currentTime*1000
        const groups=Map.groupBy(events,e=>e[0])
        function play(group) {
          for (const [,id,rate,gain,delay] of group) {
            const count=trace.length
            if(id==='step') engine.playExtra(id,rate,gain)
            else engine.play('sfx_'+id,rate,gain,{spread:0,delay})
            if (trace.length===count) trace.push({id,skip:engine.procBuffers.has('sfx_'+id)?'cooldown':'cold'})
          }
        }
        play(groups.get(0))
        for (const [at,group] of groups) if (at) ctx.suspend(at).then(()=>{play(group);return ctx.resume()})
        const buffer=await ctx.startRendering()
        Math.random=random
        delete performance.now
        const pcm=new Float32Array(buffer.length*2)
        for(let c=0;c<2;c++) buffer.getChannelData(c).forEach((x,n)=>{pcm[2*n+c]=x})
        const bytes=new Uint8Array(pcm.buffer)
        let str=''
        for(let n=0;n<bytes.length;n+=16384) str+=String.fromCharCode(...bytes.subarray(n,n+16384))
        return {raw:btoa(str),trace}
      },{events,stress:i===scenes.length})
      assert.equal(trace.length,events.length,'every planned event must reach the mixer')
      assert(!trace.some(t=>t.skip))
      if (i===scenes.length && version==='new') {
        const steps=trace.filter(t=>t.slot==='extra:step').map(t=>t.variant)
        assert.equal(steps.length,20)
        assert(steps.every((v,k)=>k===0||steps[k-1]!==v))
        assert.equal(new Set(steps).size,4)
      }
      const path=join(out,i+'-'+version+'.wav')
      execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','pipe:0','-c:a','pcm_f32le',path],{input:Buffer.from(raw,'base64')})
      // Repeat three times so even short cues have comparable gating and silence.
      const log=spawnSync('ffmpeg',['-nostats','-hide_banner','-stream_loop','2','-i',path,'-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{stdio:['ignore','ignore','pipe']})
      assert.equal(log.status,0)
      const summary=log.stderr.toString().split('Summary:').at(-1)
      const lufs=Number(summary.match(/I:\s+(-?[\d.]+)/)?.[1])
      const peak=Number(summary.match(/Peak:\s+(-?[\d.]+)/)?.[1])
      assert(Number.isFinite(lufs) && peak<=-1, summary)
      report.push({i,name,version,trace,lufs,peak})
    }
  }
} finally { await browser.close() }


for(const row of report) {
  const target=Math.min(...report.filter(r=>r.i===row.i).map(r=>r.lufs))
  const stem=join(out,row.i+'-'+row.version)
  row.trim=+(target-row.lufs).toFixed(1)
  execFileSync('ffmpeg',['-v','error','-y','-i',stem+'.wav','-af','volume='+row.trim+'dB',stem+'-match.wav'])
}
writeFileSync(join(out,'metrics.json'),JSON.stringify({ref,report},null,2))
console.table(report.map(({trace,...r})=>r))
for(const r of report.filter(r=>r.i<scenes.length)) for (const suffix of ['','-match']) {
  const key=r.i+'-'+r.version+suffix
  files[key]='data:audio/wav;base64,'+readFileSync(join(out,key+'.wav')).toString('base64')
}
writeFileSync(join(out,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>So sánh âm thanh</title><style>body{background:#10161e;color:#e8ecef;font:16px system-ui;margin:6vh auto;padding:14px;max-width:680px}button,select{font:inherit;border:1px solid #597188;border-radius:8px;padding:.65em 1em;background:#192736;color:white;margin:.25em}button:hover{background:#375368}h1{font-size:25px}strong{color:#91e5c5}label{display:inline-block;margin:12px}section{padding:16px 0;border-top:1px solid #364352}output{display:block;margin:10px}</style>
<h1>So sánh âm thanh · Phòng tập</h1><p>Chọn A hoặc B để nghe. Thứ tự cũ và mới được trộn riêng cho từng cảnh. Chọn bản nghe thật hơn để xem đáp án.</p>
<label><input id="mono" type="checkbox"> Mono</label><label><input id="hp" type="checkbox"> Cắt trầm 180 Hz</label><label><input id="raw" type="checkbox"> Mức gốc</label>
<button id="stop">Dừng</button><main></main><script>
const files=${JSON.stringify(files)}
const player=new Audio()
let ctx,hp,fold
function play(file,layer=false){
  player.pause()
  if(!ctx){
    ctx=new AudioContext()
    hp=ctx.createBiquadFilter()
    hp.type='highpass'
    fold=ctx.createGain()
    ctx.createMediaElementSource(player).connect(hp).connect(fold).connect(ctx.destination)
  }
  ctx.resume()
  hp.frequency.value=document.querySelector('#hp').checked?180:0
  hp.Q.value=-3
  fold.channelCountMode='explicit'
  fold.channelCount=document.querySelector('#mono').checked?1:2
  player.src=files[file+(layer||document.querySelector('#raw').checked?'':'-match')]
  player.play().catch(e=>{if(e.name!=='AbortError')throw e})
}
document.querySelector('#stop').onclick=()=>player.pause()
const names=${JSON.stringify(scenes.map(s=>s[0]))}
names.forEach((name,i)=>{
  const order=Math.random()<.5?['old','new']:['new','old']
  const el=document.createElement('section')
  el.innerHTML='<strong>Cảnh '+(i+1)+'</strong> <button>A</button><button>B</button> &nbsp; Chọn <button>A</button><button>B</button><button>Ngang</button><output></output>'
  el.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{
    if(j<2) play(i+'-'+order[j])
    else el.querySelector('output').textContent=name+' · Bản mới là '+(order[0]==='new'?'A':'B')+' · Đã chọn '+b.textContent
  })
  document.querySelector('main').append(el)
})
const solo=document.createElement('details')
solo.innerHTML='<summary>Nghe riêng từng lớp · không vang</summary>'
const labels=['Gió kiếm','Trúng nhẹ','Trúng nặng','Thép đỡ','Phá thế','Báo né']
const ids=${JSON.stringify(layers)}
ids.forEach((id,i)=>{
  const el=document.createElement('div')
  el.innerHTML='<button>Cũ</button><button>Mới</button> '+labels[i]
  el.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>play(id+(j?'-new':'-old'),true))
  solo.append(el)
})
document.querySelector('main').append(solo)
</script></html>`)
const preview=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try {
  const page=await preview.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(join(out,'index.html')).href)
  assert.equal(await page.locator('section').count(),6)
  await page.locator('section button').first().click()
  await page.waitForFunction(()=>player.currentTime>.15)
  await page.locator('section button').nth(2).click()
  await page.locator('#mono').check()
  await page.locator('#hp').check()
  await page.locator('#raw').check()
  await page.locator('section button').nth(1).click()
  await page.waitForFunction(()=>player.currentTime>.15 && fold.channelCount===1 && hp.frequency.value===180)
  await page.locator('summary').click()
  await page.locator('details button').last().click()
  await page.waitForFunction(()=>player.currentTime>.12)
  assert.deepEqual(errors,[])
  console.log('Preview passed',await page.locator('output').first().innerText())
} finally {await preview.close()}
