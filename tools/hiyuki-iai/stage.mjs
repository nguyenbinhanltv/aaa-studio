// Capture a separate, headless Studio preview of the proposed layer with gameplay framing.
// Apply the layer only inside this Playwright context. Never patch game or dist files.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
const dir = 'work/hiyuki-katana/face-p1/stage'
mkdirSync(dir,{recursive:true})
const server = await createServer({
  server:{host:'127.0.0.1', port:14237, strictPort:true, hmr:false, watch:null},logLevel:'error'
})
let browser
const errors=[]
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
  const page=await browser.newPage({viewport:{width:1440,height:860}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{ if(m.type()==='error')errors.push(m.text()) })
  await page.route(/\/src\/studio\/avatar\.ts(\?|$)/,async route=>{
    const response=await route.fetch()
    const original=await response.text()
    const code=original.replace('body.add(model);','body.add(model); window.portrait=iaiFace(model); window.rig=model;')
    if(code===original)throw Error('Avatar setup changed')
    await route.fulfill({response,body:'import {iaiFace} from "/tools/hiyuki-iai/face.mjs";\n'+code})
  })
  await page.route(/\/src\/render\.ts(\?|$)/,async route=>{
    const response=await route.fetch()
    const original=await response.text()
    const body=original.replace('composer.render();','window._pre?.();composer.render();')
    if(body===original)throw Error('Render hook changed')
    await route.fulfill({response,body})
  })
  await page.goto(server.resolvedUrls.local[0]+'studio',{waitUntil:'commit'})
  await page.waitForSelector('canvas[data-ready]',{timeout:240000})
  await page.waitForFunction(()=>window.__studio)
  await page.evaluate(()=>{
    window.__studio.choose('hiyuki')
    window.__studio.arena('neutral-grid:dark')
  })
  await page.waitForFunction(()=>__studio.tl.pick('ue_katana_iai')&&__studio.now()?.name==='ue_katana_iai',null,{timeout:180000,polling:1000})
  await page.waitForTimeout(5500)
  const clip=await page.evaluate(()=>{
    if(!window.portrait)throw Error('Missing layer')
    window._pre=()=>{
      window.portrait(window._f)
      window.rig.updateMatrixWorld(true)
    }
    window._f=0
    const {x,y,width,height}=__studio.ui.viewport()
    return {x,y,width,height}
  })
  await page.addStyleTag({content:'body *:not(canvas):not(:has(canvas)){visibility:hidden!important}'})
  for(let f=0;f<=296;f++){
    await page.evaluate(async n=>{
      window._f=n
      __studio.tl.seek(n/30)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    },f)
    await page.screenshot({path:dir+'/'+String(f).padStart(4,'0')+'.png',clip})
  }
  if(errors.length)throw Error(errors.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
