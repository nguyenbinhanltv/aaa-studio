// Isolated Chrome profile. No server, no network and no audible device output.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const root=resolve('work/sfx-pilot')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try {
  const page=await browser.newPage({viewport:{width:1320,height:960}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await page.goto(pathToFileURL(root+'/index.html').href)
  await page.waitForSelector('#list button',{timeout:5000})
  assert.equal(await page.locator('#list button').count(),8)
  assert.ok(await page.evaluate(()=>!ctx&&!source))
  await page.screenshot({path:root+'/render/desktop.png'})
  // Decode every final WAV from the user-facing artifact.
  const count=await page.evaluate(async()=>{
    const offline=new OfflineAudioContext(2,48000,48000)
    let total=0
    for(const s of scenes)for(const b of s.audio){
      const decoded=await offline.decodeAudioData(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer)
      if(decoded.numberOfChannels!==2||Math.abs(decoded.duration-s.seconds)>.0001)throw Error(s.name)
      total++
    }
    return total
  })
  assert.equal(count,32)
  async function listen(k){
    await page.click('#'+k)
    await page.waitForFunction(k=>active===k&&elapsed()>.035,k,{timeout:3500})
  }
  assert.ok(await page.isDisabled('[data-v="A"]'))
  for(const setting of ['loop','sync','mono','low','focus'])await page.check('#'+setting)
  await listen('A')
  await listen('B')
  assert.ok(await page.evaluate(()=>source.loop&&filter.type==='highpass'&&fold.channelCount===1&&
    source.loopStart===1.06&&source.loopEnd===1.78&&elapsed()>=1.06))
  await page.keyboard.press('Space')
  assert.ok(await page.evaluate(()=>!source))
  await page.fill('#comment','Kiểm thử · âm lượng')
  await page.click('[data-v="A"]')
  const previous=await page.evaluate(()=>record.order)
  await page.reload()
  await page.waitForSelector('#list button')
  await page.locator('#list button').first().click()
  assert.deepEqual(await page.evaluate(()=>record.order),previous)
  assert.equal(await page.inputValue('#comment'),'Kiểm thử · âm lượng')
  await page.click('#next')
  for(let i=1;i<8;i++){
    await listen('B')
    await listen('A')
    await page.click('[data-v="="]')
    await page.click('#next')
  }
  assert.equal(await page.locator('#results p').count(),8)
  await page.selectOption('#pair',{index:4})
  await page.check('#abx')
  for(let i=0;i<8;i++){
    for(const k of ['A','B','X'])await listen(k)
    const choice=await page.evaluate(()=>which('X')===which('A')?'A':'B')
    await page.click('[data-v="'+choice+'"]')
    await page.click('#next')
  }
  page.once('dialog',d=>d.accept())
  await page.click('#reveal')
  assert.match(await page.innerText('#results'),/8\/8/)
  const download=page.waitForEvent('download')
  await page.click('#save')
  const report=JSON.parse(readFileSync(await (await download).path()))
  assert.equal(report.sets['0-ab'].rows.length,8)
  assert.ok(report.sets['4-abx'].rows.every(r=>r.correct))
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:root+'/render/mobile.png',fullPage:true})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('Verified 32 clips, blind order, filters, stop, persistence, results, ABX, JSON, mobile, offline')
} finally {
  await browser.close()
}
