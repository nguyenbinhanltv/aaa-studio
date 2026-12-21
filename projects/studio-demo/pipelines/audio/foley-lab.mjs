// Run compare.mjs first to include the blind comparison in the listening room.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const out = resolve('work/hybrid')
const dest = join(out,'index.html')
const bank = readFileSync('projects/studio-demo/content/audio/foley-bank.wav')
const index = JSON.parse(readFileSync('projects/studio-demo/content/audio/foley-index.json','utf8'))
const keys = Object.keys(index)
mkdirSync(join(out,'samples'), { recursive:true })
let end = 0
for(const [key,[start,length]] of Object.entries(index)){
  assert.equal(start,end)
  assert.match(key,/^[a-z]+\d*$/)
  const wav = Buffer.alloc(44+length*2)
  bank.copy(wav,0,0,44)
  bank.copy(wav,44,44+2*start,44+2*(start+length))
  wav.writeUInt32LE(wav.length-8,4)
  wav.writeUInt32LE(length*2,40)
  writeFileSync(join(out,'samples',key+'.wav'),wav)
  end += length
}
assert.equal(end*2+44,bank.length)
let html = readFileSync('projects/studio-demo/pipelines/audio/foley-lab.html','utf8')
if(!existsSync(join(out,'compare/index.html'))) html=html.replace(/<a href="\.\/compare[^>]*>.*?<\/a>/,'')
writeFileSync(dest,html.replace('__INDEX__',JSON.stringify(index)).replace('__WAV__',bank.toString('base64')))

const browser = await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  const page = await browser.newPage({viewport:{width:1080,height:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(dest).href)
  assert.equal(await page.locator('.item').count(),53)
  assert.equal(await page.evaluate(()=>!!ctx),false)
  await page.screenshot({path:join(out,'lab.png')})
  await page.locator('.item').first().click()
  const tested = await page.evaluate(()=>{
    const tested=[]
    for(const el of document.querySelectorAll('.item')){
      el.click()
      const b=voice.buffer
      if(b.sampleRate!==48000 || b.length!==selection.n || !b.getChannelData(0).some(x=>x!==0))throw Error(selection.k)
      tested.push(selection.k)
    }
    stop()
    return tested
  })
  assert.deepEqual(tested.sort(),keys.sort())
  await page.locator('.fav').first().click()
  await page.reload()
  await page.locator('#filters button').last().click()
  assert.equal(await page.locator('.item').count(),1)
  const [download] = await Promise.all([page.waitForEvent('download'),page.click('#download')])
  assert.deepEqual(readFileSync(await download.path()),readFileSync(join(out,'samples','wind1.wav')))
  await page.locator('#filters button').first().click()
  await page.click('#all')
  await page.waitForFunction(()=>selection.k==='wind2' && queue)
  await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(()=>!voice&&!timer&&!queue))
  await page.setViewportSize({width:375,height:760})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log(dest, tested.length,'samples verified, favorites, WAV, sequence and stop OK')
} finally {await browser.close()}
