import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../../../../work/vfx-ref/standalone/eclipse-13/',import.meta.url)))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11']})
try{
 const p=await b.newPage({viewport:{width:1366,height:920}})
 let errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 await p.goto(new URL('../../../../work/vfx-ref/standalone/eclipse-13/Eclipse.html?test',import.meta.url).href)
 async function shot(f,mode=0){
  return Buffer.from(await p.evaluate(([f,mode])=>{
    const {cam,controls,follow,render,fx,renderer}=window.test
    fx.uniforms.clean.value=mode===2?1:0
    if(mode===1||mode===2){
     controls.enabled=true
     const a=mode===2?1:f/780*Math.PI*2,y=7-4*Math.min(1,Math.max(0,(f-135)/65))
     cam.position.set(18*Math.sin(a),y+3.2,18*Math.cos(a));cam.lookAt(0,y,0)
    }else controls.enabled=false
    render(f);return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
  },[f,mode]),'base64')
 }
 let frames=[0,86,154,170,188,266,355,495,547,566,600,685]
 for(let f of frames)writeFileSync('_tmp/k'+f+'.jpg',await shot(f))
 assert.equal(errors.length,0)
 for(let f of [60,210,320,493,618]){
  const ref=await shot(f);writeFileSync('_tmp/clean'+f+'.jpg',await shot(f,2))
  writeFileSync('_tmp/side'+f+'.jpg',await shot(f,1))
  assert(ref.equals(await shot(f)))
 }
 if(process.argv[2]==='bench'){
  const report=await p.evaluate(async()=>{
   const {renderer,fx,render}=test,gl=renderer.getContext(),results={}
   for(let mode of ['off','core','full']){
    fx.uniforms.clean.value=mode==='off'?1:0
    const seek=fx.seek;fx.seek=f=>{seek(f);if(mode==='core')fx.root.children[1].visible=false}
    let samples=[]
    for(let i=0;i<150;i++){
     let a=performance.now()
     render(421+i%93)

     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
     if(i>=15)samples.push(performance.now()-a)
     if(i%25===0)await new Promise(r=>setTimeout(r,0))
    }
    fx.seek=seek;samples.sort((a,b)=>a-b)
    results[mode]={median:samples[67],p95:samples[128],worst:samples.at(-1),calls:renderer.info.render.calls}
   }
   return results
  })
  console.log(report);writeFileSync('_tmp/perf.json',JSON.stringify(report))
 }else if(process.argv[2]){
  const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-','-i','Eclipse.wav','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','15','-c:a','aac','-b:a','256k','-movflags','+faststart',process.argv[2]+'.mp4'],{stdio:['pipe','inherit','inherit']})
  for(let i=0;i<780;i++){
   if(i%180===0)console.log(i)
   if(!enc.stdin.write(await shot(i,process.argv[2]==='Orbit'?1:0)))await once(enc.stdin,'drain')
  }
  enc.stdin.end();assert.equal((await once(enc,'exit'))[0],0)
 }
 console.log(await p.evaluate(()=>{const {renderer:r}=test,g=r.getContext();return [r.info.render,g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]}))
 assert.deepEqual(errors,[])
}finally{await b.close()}
