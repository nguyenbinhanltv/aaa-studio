import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {kit,sequences,score} from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const dir='work/hiyuki-combat/',src='pipelines/hiyuki-combat/'
const [mode='grid',view='three',w='1200']=process.argv.slice(2)
const file=dir+'Hiyuki.html'
const js=(await build({entryPoints:[src+'viewer.mjs'],bundle:true,minify:true,write:false})).outputFiles[0].text
const html=existsSync(src+'index.html')?readFileSync(src+'index.html','utf8'):'<!doctype html><canvas></canvas>'
writeFileSync(file,html+'<!-- Three.js\n'+readFileSync('node_modules/three/LICENSE','utf8')+' --><script>window.traces='+readFileSync(dir+'trace.json','utf8')+';window.modelUrl="data:model/gltf-binary;base64,'+readFileSync(dir+'Hiyuki.glb').toString('base64')+'"</script><script>'+js.replaceAll('</script','<\\/script')+'</script></body></html>')
if(mode==='pack')process.exit(0)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu']})
try{
 const page=await browser.newPage({viewport:mode==='grid'?{width:332,height:296}:{width:+w,height:Math.round(+w*9/16)}})
 page.on('pageerror',e=>console.error(e.message.slice(0,400)))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))})
 await page.goto(pathToFileURL(file).href+(mode==='ui'?'':'?capture'))
 await page.waitForFunction(()=>!!window.seek)
 if(mode==='movie'||mode==='drill'){
   const ids=sequences.at(-1)[1]
   const shots=mode==='drill'?[
     ['A1 A2 A3','three','hit'],['A1 A2 H1','side','guard'],
     ['D1 C1','left','miss'],['D1 C1','left','hit'],['EB S1 S2','three','hit'],['J1 J2','side','hit']
   ]:[[ids,view,'none']]
   const frames=shots.flatMap(([series,camera,target])=>{
     const end=score(target==='miss'?series.replaceAll('D1 C1','D1'):series).at(-1)
     return Array.from({length:end.start+end.end},(_,t)=>[series,t,camera,mode==='drill'||!['side','front'].includes(camera),target])
   })
   const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-threads','4','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+view+'.mp4'],{stdio:['pipe','ignore','inherit']})
   const ended=once(enc,'close')
   try{
    for(let f=0;f<frames.length;f++){
      const jpg=await page.evaluate(args=>{
        window.seek(...args)
        return document.querySelector('canvas').toDataURL('image/jpeg',.962).split(',')[1]
      },frames[f])
      if(!enc.stdin.write(Buffer.from(jpg,'base64')))await once(enc.stdin,'drain')
      if(f%120===0)console.log(view,f,frames.length)
    }
   }finally{enc.stdin.end()}
   const [result]=await ended
   if(result)throw Error('ffmpeg '+result)
 }else if(mode==='test'){
    const results=await page.evaluate(async({sequences,kit,scoreParts})=>{
     const g=document.querySelector('canvas').getContext('webgl2')
     const px=new Uint8Array(4),gl=g.getExtension('WEBGL_debug_renderer_info')
     const renderer=gl?g.getParameter(gl.UNMASKED_RENDERER_WEBGL):'WebGL2'
     const check=(ok,msg)=>{if(!ok)throw Error(msg)}
     const checks=[]
     for(const m of Object.values(kit)){
       if(m.range===null)continue
       for(const mode of ['hit','guard','miss']){
         const out=window.seek(m.id,m.hit??11,'side',true,mode)
         const expected=m.id==='D1'?'parry':mode==='guard'?'block':'hit'
         check(mode==='miss'?out[1]==null:out[2]===expected&&Math.abs(out[1]-(m.hit??11))<=1,'contact '+m.id+' '+mode)
         checks.push([mode,...out])
       }
     }
     const combo=sequences.at(-1)[1]
     const chain=[]
     for(const part of scoreParts){
       if(part.range===null)continue
       const out=window.seek(combo,part.start+(part.hit??11),'side',true,'hit')
       chain.push(out)
       check(out[0]===part.id&&out[1]!=null,'combo contact '+part.id)
     }
     check(window.seek('D1 C1',20,'side',true,'miss')[0]==='D1','counter on miss')
     const hash=f=>{
       window.seek(combo,f,'three',true,'hit')
       const data=new Uint8Array(innerWidth*innerHeight*4)
       g.readPixels(0,0,innerWidth,innerHeight,g.RGBA,g.UNSIGNED_BYTE,data)
       return data
     }
     const frames=[16,43,70,122,124,131,143,154,179,246,253,268,342,352,378,469,508,586,599,628,692,739]
     const hashes=frames.map(hash)
     const diffs=[]
     for(let i=frames.length-1;i>=0;i--){
       const before=hashes[i],after=hash(frames[i])
       let max=0,changed=0
       for(let j=0;j<before.length;j++)if(before[j]!==after[j]){changed++;max=Math.max(max,Math.abs(before[j]-after[j]))}
       if(changed)diffs.push({at:frames[i],changed,max})
     }
     const perf=on=>{
       const ms=[];let calls=0
       for(let i=-12;i<84;i++){
         const t=performance.now()
         window.seek(combo,i<0?122:106+i,'film',on,'hit')
         g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)
         if(i>=0){ms.push(performance.now()-t);calls=Math.max(calls,window.stats().calls)}
       }
       ms.sort((a,b)=>a-b)
       return {median:ms[42],p95:ms[79],calls}
     }
     return {renderer,width:innerWidth,height:innerHeight,checks,chain,frames,diffs,clean:perf(false),effects:perf(true)}
    },{sequences,kit,scoreParts:score(sequences.at(-1)[1])})
    console.log(results)
    writeFileSync(dir+'runtime.json',JSON.stringify(results,null,2))
    if(results.diffs.length)throw Error('seek mismatch')
 }else if(mode==='ui'){
   await page.screenshot({path:dir+'start.jpg'})
   await page.selectOption('#series','A1 A2 A3')
   await page.selectOption('#mode','hit')
   await page.locator('input[type=range]').evaluate(o=>{o.value=17;o.dispatchEvent(new Event('input'))})
   await page.screenshot({path:dir+'strike.jpg'})
   await page.check('#inspect')
   await page.screenshot({path:dir+'joints.jpg'})
   await page.uncheck('#inspect')
   await page.selectOption('#speed','.25')
   await page.check('#manual')
   await page.locator('#branch button').first().click()
   await page.locator('input[type=range]').evaluate(o=>{o.value=19;o.dispatchEvent(new Event('input'))})
   await page.locator('#branch button').filter({hasText:'A2'}).click()
   await page.click('#play')
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('HYK_A2'))
   await page.click('#play')
   console.log('manual link passed')
 }else if(mode==='grid'){
   const rows=[
    ['G',0,32,65,90,120],['A1',8,12,16,21,24],['A2',6,10,13,17,23],['A3',12,25,29,36,50],
    ['H1',16,31,40,46,59],['EL',5,12,17,22,28],['ER',5,12,17,22,28],['EB',6,13,17,22,30],
    ['D1',5,10,13,17,25],['C1',6,11,15,20,28],['S1',8,13,18,24,29],['S2',7,15,26,31,38],
    ['J1',7,21,28,40,48],['J2',4,19,30,35,40],['IN',0,12,16,29,43],['OUT',12,24,36,54,69]
   ]
   for(let i=0;i<4;i++){
    const data=await page.evaluate(([rows,view])=>{
     const c=document.createElement('canvas'),src=document.querySelector('canvas'),ctx=c.getContext('2d')
     c.width=5*src.width;c.height=4*src.height
     rows.forEach(([id,...keys],j)=>keys.forEach((f,k)=>{
       window.seek(id,f,view)
       const x=k*src.width,y=j*src.height
       ctx.drawImage(src,x,y)
       ctx.fillStyle='white';ctx.font='14px monospace';ctx.fillText(id+' '+f,x+8,y+19)
     }))
     return c.toDataURL('image/jpeg',.95).split(',')[1]
    },[rows.slice(i*4,i*4+4),view])
    writeFileSync(dir+view+i+'.jpg',Buffer.from(data,'base64'))
   }
 }
}finally{await browser.close()}
