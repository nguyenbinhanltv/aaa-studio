// Run with tools/test/queued.sh, a study output folder and optionally "movie".
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
const script=await build({entryPoints:['projects/studio-demo/pipelines/hiyuki-iai/gait-view.mjs'],bundle:true,format:'esm',write:false})
const files=new Map()
for(const name of ['walk','walk-study','jog','mix'])
  files.set('/'+name+'.json',gunzipSync(readFileSync(join(dir,name+'.json.gz'))))
for(const name of ['katana','saya','HIYUKI'])
  files.set('/'+name+'.glb',readFileSync('public/assets/hiyuki/'+name+'.glb'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try {
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'})
    if(path==='/view.js')return route.fulfill({contentType:'text/javascript',body:script.outputFiles[0].text})
    if(files.has(path))return route.fulfill({body:files.get(path)})
    return route.abort()
  })
  await page.goto('http://127.0.0.1/')
  await page.evaluate(async()=>{window.draw=await (await import('/view.js')).setup(1280,720)})
  const frame=async (...args)=>Buffer.from(await page.evaluate(a=>window.draw(...a),args),'base64')
  const base=await frame('walk',3.025,'feet')
  assert.ok(base.equals(await frame('walk',3.025,'feet')),'unstable baseline')
  for(const name of ['walk','walk-study']){
    for(let i=-2;i<=2;i++)writeFileSync(join(dir,name+'-shoe-'+(2+i)+'.jpg'),await frame(name,3.025+i/240,'feet'))
    writeFileSync(join(dir,name+'.jpg'),await frame(name,3.025))
  }
  for(const [i,t] of [0,.135,.24,.35,.47,.58,.67].entries()){
    writeFileSync(join(dir,'step-'+i+'.jpg'),await frame('jog',t))
    writeFileSync(join(dir,'back-'+i+'.jpg'),await frame('jog',t,'rear'))
  }
  if(process.argv[3]==='movie'){
    for(const [name,n] of [['mix',392],['jog',168],['walk',112],['walk-study',112]]){
      const frames=join(dir,name)
      mkdirSync(frames,{recursive:true})
      for(let i=0;i<n;i++){
        const time=name.startsWith('walk')?i/60+1/120:i/60
        writeFileSync(join(frames,String(i).padStart(4,'0')+'.jpg'),await frame(name,time))
      }
      console.log(name,n)
    }
  }
}finally{await browser.close()}
