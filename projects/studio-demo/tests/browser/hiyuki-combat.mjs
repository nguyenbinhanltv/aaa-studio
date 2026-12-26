// Exercise the native Studio path with an isolated notes directory and muted Chrome.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import { launch, show } from '../../../../tests/lib/studio-page.mjs'
import { kit, sequences, score } from '../../content/effects/hiyuki-combat/kit.mjs'

const notes = mkdtempSync(join(tmpdir(), 'hyk-studio-'))
process.env.STUDIO_NOTES_DIR = notes
const server = await createServer({ server: { hmr: false, watch: null, host: '127.0.0.1', port: 14769 }, logLevel: 'error' })
let browser
try {
  await server.listen()
  browser = await launch()
  const page = await browser.newPage({viewport:{width:1600,height:900}})
  const errors = []
  page.on('pageerror', e => { console.error(e.message); errors.push(e.message) })
  page.on('console', m => {
    if (/HIYUKI|THREE\.PropertyBinding|WebGLProgram: Shader Error/.test(m.text())) {
      console.error(m.text().slice(0,300))
      errors.push(m.text().slice(0,200))
    }
  })
  const urls = []
  page.on('request', r => urls.push(r.url()))
  await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/, async route => {
    const response = await route.fetch()
    const source = (await response.text())
      .replace('body.add(model);', 'body.add(model); window.rig = model; window.avatarHolder = holder;')
      .replace('kit.inPlace(inPlace);', 'kit.inPlace(inPlace); window.testKit = kit; window.steel = skillAudio;')
    await route.fulfill({ response, body: source })
  })
  await page.goto(demoURL(server.resolvedUrls.local[0]), {waitUntil:'commit'})
  await page.waitForSelector('canvas[data-ready]', {timeout:180000})
  await page.waitForFunction(() => window.__studio)
  assert(!urls.some(u => u.includes('motion.bin.gz')))
  await page.evaluate(() => __studio.choose('hiyuki'))
  await show(page,'Hoạt ảnh')
  await page.waitForSelector('[data-clip="HYK_DEMO"]',{timeout:60000})
  const search = page.getByPlaceholder('Tìm clip…', {exact:true})
  await search.fill('Tuyết Mai')
  assert.equal(await page.locator('[data-clip^="HYK_"]').count(),25)
  for (const name of ['ue_katana_iai','Hiyuki_Violet','Hiyuki_Moon_02','Hiyuki_Loi_Giang']) {
    assert.equal(await page.locator(`[data-clip="${name}"]`).count(),1,name)
  }
  assert.equal(await page.locator('[data-clip="idle"]').count(),0)
  const shot = async id => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS,{recursive:true})
    await page.waitForTimeout(450)
    await page.screenshot({path: join(process.env.SHOTS,id+'.jpg'),quality:94})
  }
  const pick = (name,f) => page.evaluate(([name,f])=>{
    if (!__studio.tl.pick(name)) throw Error(name)
    __studio.tl.seek(f/60)
  },[name,f])
  await page.click('[data-clip="HYK_DEMO"]')
  await search.fill('')
  await page.evaluate(() => __studio.tl.seek(122/60))
  await shot('studio-demo')
  const mode = page.locator('[data-hook="hiyuki-tools"] select').first()
  const view = page.locator('[data-hook="hiyuki-tools"] select').last()
  await mode.selectOption('hit')
  await pick('HYK_CHAIN_1',17)
  await shot('studio-hit')
  console.log('Studio loaded Combat')
  const ids = Object.keys(kit)
  const trace = process.env.CHECK_TRACE ? JSON.parse(readFileSync('work/hiyuki-combat/trace.json')) : null
  const result = await page.evaluate(({ids,kit,trace,sequences})=>{
    const tl = __studio.tl
    tl.setStill(false)
    function position(node,tip){
      avatarHolder.updateMatrixWorld(true)
      const p = node.position.clone().set(0,0,0)
      if (tip) p.set(-.00025947,-.1604652,-.7942165)
      return avatarHolder.worldToLocal(node.localToWorld(p)).toArray()
    }
    const sword = rig.getObjectByName('katana')
    const skin = rig.getObjectByName('body_00001001')
    const vertex = i => skin.localToWorld(skin.getVertexPosition(i, sword.position.clone()))
    function handleRadius(i) {
      const p = sword.worldToLocal(vertex(i)).multiplyScalar(1000)
      const center = -9.45 + .083*p.z - .000195*p.z*p.z
      return Math.hypot((p.x+.22)/9.55,(p.y-center)/17.4)
    }
    // The old wrist/socket trace passed even with both fingertips inside
    // the handle. Probe the deformed surface and the worst collar seam.
    for (const [name, f, limit] of [['HYK_A1',16,6], ['HYK_S1',29,6], ['ue_katana_iai',82,6]]) {
      tl.pick(name)
      tl.seek(f/60)
      avatarHolder.updateMatrixWorld(true)
      const edge = 1000 * vertex(12144).distanceTo(vertex(12151))
      if (!(edge > 2 && edge < limit)) throw Error(name+' collar '+edge)
      const fingers = name==='HYK_A1' ? [6159,16160] : [16160]
      for (const i of fingers) {
        const radius = handleRadius(i)
        if (!(radius>.95 && radius<1.45)) throw Error(name+' finger '+i+' radius '+radius)
      }
    }
    // During release and recovery these vertices used to cross the handle.
    for (const [id, f, i] of [
      ['A3',27,6323], ['A3',49,7300], ['A3',54,7289], ['A3',55,6376],
      ['C1',31,6459], ['J2',8,6570], ['J2',40,5863], ['IN',13,17412],
      ['IN',62,6656], ['OUT',9,6458], ['OUT',71,16307]
    ]) {
      tl.pick('HYK_'+id)
      tl.seek(f/60)
      avatarHolder.updateMatrixWorld(true)
      if (!(handleRadius(i)>1)) throw Error(id+' f'+f+' crossed hilt at '+i)
    }
    // Check the far end of the sheathed blade between baked keys, including
    // a rewind and a repeated sample to exercise Three's property cache.
    const hip = rig.getObjectByName('katana_hipL')
    for (const [id, frames] of [['IN',[0,10.5,13.25,9.5,9.5,16]], ['OUT',[68,74.5,71.25,74.5,81]]]) {
      tl.pick('HYK_'+id)
      for (const f of frames) {
        tl.seek(f/60)
        avatarHolder.updateMatrixWorld(true)
        const tip = hip.worldToLocal(sword.localToWorld(sword.position.clone().set(-.00025947,-.1604652,-.7942165)))
        if (!(Math.hypot(tip.x+.00025947,tip.y-.7942165,tip.z+.1604652)<.00001)) throw Error(id+' sheath f'+f)
      }
    }
    let worst = 0
    const samples = []
    for (const id of ids) {
      const m = kit[id]
      tl.pick('HYK_'+id)
      const f = m.hit ?? (id==='D1'?11:Math.floor(m.n/2))
      tl.seek(f/60)
      const n = __studio.now()
      if (n.name!=='HYK_'+id || Math.round(n.dur*60)!==m.n || !sword.parent.name.endsWith('gripR')) throw Error(id)
      const a = position(sword,true)
      tl.step(1)
      if(Math.round(__studio.now().t*60)!==f+1) throw Error('step '+id)
      tl.seek(f/60)
      const b = position(sword,true)
      if(a.some((v,i)=>Math.abs(v-b[i])>.00001)) throw Error('seek '+id)
      if(trace) {
        for (let k=0;k<m.n;k++) {
          tl.seek(k/60)
          const tip=position(sword,true), ref=trace[id][k].tip
          const delta=Math.hypot(...tip.map((v,i)=>v-ref[i]))
          if(delta>.00001) throw Error('GLB mismatch '+id+' f'+k+' '+delta)
          worst=Math.max(worst,delta)
        }
      }
      samples.push([id, a])
    }
    for (const [name,frames] of sequences){
      tl.pick(name)
      if(Math.round(__studio.now().dur*60)!==frames) throw Error('duration '+name)
      const snap = f=>{
        tl.seek(f/60)
        return position(sword,true)
      }
      const before = Array.from({length:18},(_,i)=>snap(i*frames/18))
      for(let i=17;i>=0;i--){
        const after=snap(i*frames/18)
        if(before[i].some((v,j)=>Math.abs(v-after[j])>.00001)) throw Error('combo seek '+name+' '+i)
      }
    }
    tl.pick('HYK_A1')
    tl.seek(41/60)
    const moving=position(sword,true)
    tl.setStill(true)
    const held=position(sword,true)
    if(Math.abs(moving[2]-held[2]-.22)>.002 || Math.abs(held[1]-moving[1])>.00001) throw Error('in place')
    tl.seek(23/60)
    const free=position(sword,true)
    tl.pick('HYK_CHAIN_1')
    tl.seek(23/60)
    if(position(sword,true).some((v,i)=>Math.abs(v-free[i])>.00001)) throw Error('travel changed before A2')
    return {worst,count:samples.length}
  },{ids,kit,trace,sequences:sequences.map(([,s],i)=>{
    const parts = score(s), end = parts.at(-1)
    return [i===7?'HYK_DEMO':'HYK_CHAIN_'+(i+1),end.start+end.end]
  })})
  console.log('motion',result)
  await page.waitForFunction(()=>window.steel.ready(), null, {timeout:60000})
  // Drive the actual player synchronously while the timeline is stopped.
  // Inspect mixer calls, retaining --mute-audio on the browser throughout.
  await page.evaluate(async()=>{
    const {combatAudio: audio}=await import('/projects/studio-demo/runtime/audio/combatAudioEngine.ts')
    const saved=[audio.playBuffer,audio.playDialogue,audio.play]
    const calls=[], winds=[]
    let stops=0
    const handle={stop(){stops++}}
    audio.playBuffer=(b,pitch,g,n,tag,t,mix)=>{
      if (b===steel.sample('cut1-air')) winds.push({pitch,mix})
      calls.push(b===steel.sample('cut1-air')?'swing':b===steel.sample('cut1')?'cut':'other')
      return handle
    }
    audio.playDialogue=()=>{calls.push('voice');return handle}
    audio.play=slot=>{calls.push(slot);return handle}
    const selector=document.querySelector('[data-hook="hiyuki-tools"] select')
    try {
      for(const fps of [30,60,120,9])for(const mode of ['guard','none','miss','hit']){
        selector.value=mode
        selector.dispatchEvent(new Event('change'))
        __studio.tl.pick('HYK_A1')
        __studio.tl.seek(0)
        calls.length=0
        while(testKit.now().name)testKit.tick(1/fps,1)
        testKit.seek(.3)
        testKit.refresh()
        const expected=['voice','swing']
        if(mode==='hit')expected.push('cut')
        if(mode==='guard')expected.push('other')
        if(String(calls)!==String(expected))throw Error(mode+' '+fps+'Hz got '+calls)
      }
      for(let i=2;i<winds.length;i++) {
        if(new Set(winds.slice(i-2,i+1).map(w=>w.pitch)).size!==3)throw Error('repeated take')
        const {from,to,speech}=winds[i].mix
        if(!(from*to<0 && speech>.04))throw Error('wind mix '+JSON.stringify(winds[i]))
      }
      __studio.tl.pick('HYK_CHAIN_3')
      __studio.tl.seek(0)
      calls.length=0
      for(let f=0;f<40;f++)testKit.tick(1/60,f<15?.25:1)
      if(calls.filter(x=>x==='voice').length!==1||calls.filter(x=>x==='sfx_parry_clang').length!==1)
        throw Error('parry and counter '+calls)
      const count=calls.length, before=stops
      testKit.tick(0,0)
      testKit.seek(0)
      testKit.refresh()
      if(calls.length!==count || stops===before)throw Error('pause/seek cancellation')
    } finally {
      [audio.playBuffer,audio.playDialogue,audio.play]=saved
    }
  })
  console.log('Combat voices, stereo and katana outcomes passed at 9/30/60/120 Hz')
  await pick('HYK_CHAIN_3',11)
  await mode.selectOption('miss')
  assert.equal(await page.evaluate(()=>Math.round(__studio.now().dur*60)),34)
  await page.evaluate(()=>__studio.tl.seek(20/60))
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/D1.*Hụt/)
  await mode.selectOption('guard')
  await pick('HYK_H1',41)
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/Đỡ/)
  await view.selectOption('side')
  await shot('studio-block')
  await view.selectOption('three')
  await mode.selectOption('hit')
  await pick('HYK_CHAIN_5',28)
  await shot('studio-jump')
  await page.locator('[data-hook="hiyuki-tools"] input').last().check()
  await pick('HYK_A1',16)
  await shot('studio-joints')
  await page.locator('[data-hook="hiyuki-tools"] input').last().uncheck()
  await page.locator('[data-hook="hiyuki-tools"] button').first().click()
  await page.evaluate(()=>__studio.tl.seek(0))
  await page.click('[data-to="A1"]')
  await page.evaluate(()=>__studio.tl.seek(17/60))
  await page.click('[data-to="A2"]')
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/Ngoài/)
  await page.evaluate(()=>__studio.tl.seek(19/60))
  await page.click('[data-to="A2"]')
  await shot('studio-link')
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/→ A2/)
  await page.evaluate(()=>{__studio.tl.setSpeed(.25);__studio.tl.stop(false)})
  await page.waitForFunction(()=>document.querySelector('[data-hook="hiyuki-tools"] output').textContent.startsWith('A2'))
  await page.evaluate(()=>__studio.tl.seek((24+23)/60))
  await page.click('[data-to="H1"]')
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/^H1/)
  await page.evaluate(()=>__studio.tl.seek(12/60))
  assert.match(await page.locator('[data-hook="hiyuki-tools"] output').textContent(),/^A1/)
  await page.evaluate(()=>{
    const tl = __studio.tl
    tl.seek(19/60)
    document.querySelector('[data-to="A2"]').click()
    for(let j=0;j<5;j++)tl.step(1)
    if(!document.querySelector('[data-hook="hiyuki-tools"] output').textContent.startsWith('A2'))throw Error('queue lost on step')
  })
  // Unlike a direct tick, the Studio host receives a rate-scaled delta.
  // Catch double scaling against the browser clock, including after a change.
  const speeds = await page.evaluate(async()=>{
    const {tl}=__studio
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    tl.pick('HYK_G')
    tl.setSpeed(.25)
    const measured=[]
    for(const speed of [.25,.5,1]){
      tl.setSpeed(speed)
      const start=await frame(), t=__studio.now().t
      let end=start
      while(end-start<450)end=await frame()
      measured.push((__studio.now().t-t)*1000/(end-start))
    }
    return measured
  })
  console.log('Studio clock',speeds)
  for(const [i,speed] of [.25,.5,1].entries())assert(Math.abs(speeds[i]-speed)<.04)
  await page.evaluate(()=>{__studio.tl.setSpeed(1);__studio.tl.setLoop(true);__studio.tl.pick('HYK_A1');__studio.tl.seek(40/60);__studio.tl.stop(false)})
  await page.waitForFunction(()=>__studio.now().name==='HYK_A1'&&__studio.now().t<.45)
  for(const name of ['idle','ue_katana_iai','Hiyuki_Star','Hiyuki_Jade','walk']){
    await pick(name,6)
    assert.equal(await page.locator('[data-hook="hiyuki-tools"]').count(),0)
    assert(await page.evaluate(name=>!avatarHolder.getObjectByName('HIYUKI_Combat_v2')&&
      rig.getObjectByName('katana').parent.name===((name==='idle'||name==='walk')?'katana_hipL':'katana_gripR'),name))
    await pick('HYK_A3',25)
  }
  await page.evaluate(()=>__studio.choose('tacet'))
  assert.equal(await page.locator('[data-hook="hiyuki-tools"]').count(),0)
  assert(await page.evaluate(()=>!avatarHolder.visible&&!avatarHolder.getObjectByName('HIYUKI_Combat_v2')))
  await page.evaluate(()=>__studio.choose('hiyuki'))
  await page.waitForFunction(()=>__studio.now().name==='idle')
  await pick('HYK_DEMO',122)
  // R1 has its own motion.bin.gz. Each bundle should load once per avatar.
  for (const group of ['combat','r1'])
    assert.equal(urls.filter(u=>u.includes('hiyuki-'+group+'/motion.bin.gz')).length,1,group)
  console.log('8 combos, manual inputs, target modes, loop and switching passed')
  if (process.env.SHOTS) {
    const hd=process.env.HYK_HD==='1'
    await page.setViewportSize(hd?{width:1920,height:1080}:{width:1280,height:720})
    await pick('HYK_CHAIN_1',16)
    await shot('studio-small')
    const times = await page.evaluate(async()=>{
      const tl = __studio.tl
      const stats = []
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      for(const on of [false,true,true,false]){
        const fx=document.querySelector('[data-hook="hiyuki-tools"] input')
        if(fx.checked!==on) fx.click()
        const a=[], spikes=[]
        let last=await raf()
        for(let f=-30;f<120;f++){
          tl.seek(((f+113)%113)/60)
          const t=await raf()
          if(f>=0){
            a.push(t-last)
            if(t-last>33)spikes.push([f,t-last])
          }
          last=t
        }
        a.sort((a,b)=>a-b)
        stats.push({on,median:a[60],p95:a[113],max:a[119],spikes})
      }
      return stats
    })
    console.log(hd?'1920×1080 rAF (ms)':'1280×720 rAF (ms)', times)
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
  rmSync(notes,{recursive:true,force:true})
}
