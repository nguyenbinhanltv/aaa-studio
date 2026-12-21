import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {tracks} from '../../projects/studio-demo/content/effects/twin-casts/casts.mjs'
import {synth,rate} from '../../projects/studio-demo/content/effects/twin-casts/sound.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const folder='../../work/twin-casts/'
mkdirSync(folder,{recursive:true})
const js=await build({absWorkingDir:process.cwd(),entryPoints:['player.mjs'],bundle:true,write:false,minify:true})
const html=readFileSync('shell.html','utf8').replace('/*bundle*/',()=>js.outputFiles[0].text+'\n/*'+readFileSync('../../node_modules/three/LICENSE')+'*/')
writeFileSync(folder+'Twin-Casts.html',html)
const url=pathToFileURL(resolve(folder+'Twin-Casts.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:930}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 p.on('request',r=>{if(!r.url().startsWith(url))errors.push(r.url())})
 await p.goto(url+'?test')
 async function shot(k,f,theta=0){
  return Buffer.from(await p.evaluate(([k,f,a])=>{
   const {renderer,fx}=window.capture
   fx.original()
   if(a){fx.camera.position.set(1180*Math.sin(a),160,1180*Math.cos(a));fx.camera.lookAt(0,0,0)}
   fx.render(k,f)
   return renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1]
  },[k,f,theta]),'base64')
 }
 for(let k=0;k<2;k++){
  let [l,r]=synth(k),wav=Buffer.alloc(44+l.length*4)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
  for(let [i,x] of [[20,1],[22,2],[32,4],[34,16]])wav.writeUInt16LE(x,i)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  for(let i=0;i<l.length;i++){wav.writeInt16LE(l[i]*32767,44+i*4);wav.writeInt16LE(r[i]*32767,46+i*4)}
  const base=folder+tracks[k].id
  writeFileSync(base+'.wav',wav)
  const picks=k?[0,28,54,80,94,106,134,168]:[17,28,54,78,101,119,134,161]
  for(let f of picks)writeFileSync(folder+k+'-'+f+'.jpg',await shot(k,f))
  assert.equal(errors.length,0)
  const pic=await shot(k,picks[2])
  const side=await shot(k,picks[2],1.27)
  writeFileSync(folder+'side'+k+'.jpg',side)
  assert(!side.equals(pic));assert(pic.equals(await shot(k,picks[2])))
  if(process.argv[2]==='render'){
   const proc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-i',base+'.wav','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart',base+'-3D.mp4'],{stdio:['pipe','inherit','inherit']})
   for(let i=0;i<192;i++)if(!proc.stdin.write(await shot(k,i)))await once(proc.stdin,'drain')
   proc.stdin.end();assert.equal((await once(proc,'exit'))[0],0)
  }
 }
 await p.goto(url)
 await p.click('#play');await p.click('#s1');await p.click('#sound');await p.click('#play')
 await p.locator('#time').evaluate(e=>{e.value=108;e.dispatchEvent(new Event('input'))})
 await p.keyboard.press('ArrowRight')
 await p.waitForFunction(()=>document.querySelector('output').innerText.includes('109 /'))
 await p.screenshot({path:folder+'Viewer.png'})
 await p.mouse.move(500,400);await p.mouse.down();await p.mouse.move(730,381,{steps:5});await p.mouse.up()
 await p.mouse.wheel(0,100);await p.click('#home');await p.click('#s0');await p.click('#sound')
 assert.deepEqual(errors,[])
 console.log('Both casts, frame seek, offline playback and audio controls passed.')
}finally{await browser.close()}
