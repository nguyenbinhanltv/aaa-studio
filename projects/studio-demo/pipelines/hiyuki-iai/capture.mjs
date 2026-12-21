// node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs <job.json>
import {chromium} from 'playwright-core'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {transformWithEsbuild} from 'vite'
const out=process.argv[3] ?? 'work/hiyuki-katana/face-p1'
const jobs=JSON.parse(readFileSync(process.argv[2],'utf8'))
const layer='projects/studio-demo/content/characters/hiyuki-katana/face.ts'
const {code}=await transformWithEsbuild(readFileSync(layer,'utf8'),layer)
const base='http://127.0.0.1:14241/'
let browser
try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>{if (m.type()==='error'||process.env.DEBUG_FACE) console.log(m.text())})
  // Serve just the review modules and local GLBs from memory, with no listening server.
  await page.route('**/*', route=>{
    const url=new URL(route.request().url())
    if(url.pathname==='/portrait.html')return route.fulfill({contentType:'text/html',body:`<html><head><link rel="icon" href="data:,">
      <script type="importmap">{"imports":{"three":"/build/three.module.js","three/addons/":"/examples/jsm/"}}</script>
      </head><body></body></html>`})
    const path=url.pathname
    if(path==='/acting.gz')return route.fulfill({path:'projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz',contentType:'application/octet-stream'})
    if(path==='/'+layer)return route.fulfill({body:code,contentType:'text/javascript'})
    if(path.startsWith('/assets/hiyuki/'))return route.fulfill({path:'public'+path,contentType:'model/gltf-binary'})
    if(path.startsWith('/projects/studio-demo/pipelines/hiyuki-iai/'))return route.fulfill({path:path.slice(1),contentType:'text/javascript'})
    if(path.startsWith('/build/')||path.startsWith('/examples/jsm/'))return route.fulfill({path:'node_modules/three'+path,contentType:'text/javascript'})
    return route.abort()
  })
  await page.goto(base+'portrait.html')
  await page.evaluate(async args=>{window.take = await (await import('/projects/studio-demo/pipelines/hiyuki-iai/portrait.mjs')).setup(...args)},[...jobs.size,jobs.clip])
  for(const {folder,frames} of jobs.shots){
    mkdirSync(join(out,folder),{recursive:true})
    for(const [i,shot] of frames.entries()){
      const data=await page.evaluate(opts=>window.take(opts),shot)
      writeFileSync(join(out,folder,String(i).padStart(4,'0')+(data.startsWith('/9j/')?'.jpg':'.png')),Buffer.from(data,'base64'))
    }
    console.log('captured',folder,frames.length)
  }
}finally{await browser?.close()}
