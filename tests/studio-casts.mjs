import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {launch} from './lib/studio-page.mjs'
process.env.STUDIO_NOTES_DIR = mkdtempSync(join(tmpdir(), 'studio-casts-'))
const {createServer} = await import('vite')
const server = await createServer({server:{host:'127.0.0.1',port:14286,open:false,hmr:false,watch:null}})
let browser
try {
  await server.listen()
  browser = await launch()
  const p = await browser.newPage({viewport:{width:1440,height:900}})
  const errors = []
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300))})
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,220))})
  await p.addInitScript(()=>{
    const start = AudioBufferSourceNode.prototype.start
    window.voices = new Set()
    AudioBufferSourceNode.prototype.start = function(...args){
      if([8,13].includes(this.buffer?.duration) && this.buffer.numberOfChannels===2) {
        window.voices.add(this)
        this.addEventListener('ended',()=>window.voices.delete(this))
      }
      return start.apply(this,args)
    }
  })
  await p.goto(demoURL(server.resolvedUrls.local[0]+'studio?item=hiyuki'))
  await p.waitForFunction(()=>window.__studio?.vfx,null,{timeout:75000})
  await p.keyboard.press('Alt+6') // Thư viện VFX, where the cinematic casts are
  const button = cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').first()
  const probe = ()=>p.evaluate(()=>window.__studio.vfx.probe())
  for(const [id,fps,frames,f] of [['eclipse-13',60,780,350],['crystal-prism-slash',24,192,127],['crimson-starburst-leap',24,192,57]]){
    // The cast's card, then its Mở phòng (UX11).
    await button('lib.group').click()
    await p.locator('[data-hook="card"][data-room="'+id+'"]').click()
    await button('vfx.cast.'+id).click({timeout:8000})
    await p.waitForFunction(id=>window.__studio.vfx.active()?.id==='lib:'+id,id,{timeout:15000})
    await p.waitForFunction(()=>window.voices.size===1)
    const info=await p.evaluate(f=>{
      const {vfx,tl}=window.__studio
      tl.stop(true)
      return vfx.seek(f).then(()=>vfx.active())
    },f)
    console.log(id,info.fps,info.frames,info.frame)
    assert.deepEqual([info.fps,info.frames,info.frame],[fps,frames,f])
    await p.waitForFunction(()=>!window.voices.size)
    const front=await probe()
    assert(front.mean>1 && !front.glError)
    await p.screenshot({path:'work/studio-'+id+'.png'})
    const {x,y,width,height}=await p.locator('canvas[data-hook="view"]').boundingBox()
    await p.mouse.move(x+width*.5,y+height*.5)
    await p.mouse.down()
    await p.mouse.move(x+width*.7,y+height*.48,{steps:5})
    await p.mouse.up()
    assert.notEqual((await probe()).hash,front.hash)
    assert.equal(await p.evaluate(()=>window.__studio.vfx.room().state.camera.length),6)
    await button('room.cast.reset').click()
    const restored=await probe()
    console.log('reset',front.hash,restored.hash,front.mean,restored.mean)
    assert.equal(await p.evaluate(()=>window.__studio.vfx.room().state.camera),null)
    assert(Math.abs(front.mean-restored.mean)<.05)
    await p.evaluate(()=>window.__studio.tl.stop(false))
    await p.waitForFunction(()=>window.voices.size===1)
    assert.equal(await p.evaluate(()=>[...window.voices][0].buffer.duration),frames/fps)
    await button('room.cast.sfx').click()
    await p.waitForFunction(()=>!window.voices.size)
    await button('lib.grid').click()
    await p.waitForFunction(()=>!document.querySelector('canvas[data-hook="view"]'))
    assert.deepEqual(await p.evaluate(()=>window.__studio.vfx.left()),{room:id,geometries:0,textures:0})
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
