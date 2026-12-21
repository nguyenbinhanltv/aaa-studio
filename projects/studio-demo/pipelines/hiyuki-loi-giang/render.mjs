// Offline 60 Hz capture. Headless, no audio device or web server needed.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { writeFileSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
// An optional score URL keeps captures from other HIYUKI studies isolated.
const score = await import(process.argv[5] ? pathToFileURL(process.argv[5]).href : './score.mjs')
const { dir, filename, frames, stage='projects/studio-demo/pipelines/hiyuki-loi-giang/stage.mjs', mix='Loi-Giang.wav' } = score

const [view='film',size='960',mode='test'] = process.argv.slice(2)
const width=+size, height=width*9/16
const tmp=dir+'_tmp/'
mkdirSync(tmp,{recursive:true})
const code=(await build({entryPoints:[stage],bundle:true,
  format:'iife',minify:true,write:false})).outputFiles[0].text
const file=tmp+view+'.html'
writeFileSync(file,'<!doctype html><canvas></canvas><script>window.asset="../'+filename+'";'+
  code.replaceAll('</script','<\\/script')+'</script>')
const browser=await chromium.launch({headless:true,channel:'chrome',args:[
  '--mute-audio','--allow-file-access-from-files','--enable-gpu']})
let movie
try {
 const page=await browser.newPage({viewport:{width,height}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message.slice(0,400));errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1500)); errors.push(m.text())}})
 await page.goto(pathToFileURL(file).href)
 await page.waitForFunction(()=>window.seek,{},{timeout:20000})
 const take=async f=>Buffer.from(await page.evaluate(([f,view])=>{
   window.seek(f,view)
   return document.querySelector('canvas').toDataURL('image/jpeg',.97).split(',')[1]
 },[f,view]),'base64')
 const marks=score.marks ?? [0,28,38,46,55,82,91,94,105,112,119,131,143,154,162,170,184,193,205,215,223,229,231,235,238,245,256,284,306,340,415]
 const all=mode==='movie'
 if(all){
  movie=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-',
    '-i',dir+mix,'-c:v','libx264','-pix_fmt','yuv420p','-crf','14','-threads','6','-preset','fast',
    '-c:a','aac','-b:a','256k','-movflags','+faststart',dir+view+'.mp4'],{stdio:['pipe','inherit','inherit']})
 }
 const start=Date.now()
 const list=all?Array.from({length:frames},(_,i)=>i):marks
 for(const f of list){
  const data=await take(f)
  if(errors.length)throw Error('renderer')
  if(!all || marks.includes(f))writeFileSync(tmp+view+f+'.jpg',data)
  if(movie&&!movie.stdin.write(data))await once(movie.stdin,'drain')
  if(f%100===0)console.log(view,f,Date.now()-start)
 }
 if(movie){
  movie.stdin.end()
  const [status]=await once(movie,'close')
  if(status)throw Error('encode '+status)
 }else{
  const results=await page.evaluate(([view,checks,last])=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   const read=f=>{
    window.seek(f,view)
    const p=new Uint8Array(innerWidth*innerHeight*4)
    gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
    return p
   }
   return checks.map(f=>{
    const a=read(f);window.seek(last,view);window.seek(0,view)
    const b=read(f)
    let sum=0,max=0
    for(let i=0;i<a.length;i++){
     const d=Math.abs(a[i]-b[i]);sum+=d;max=Math.max(max,d)
    }
    return {f,max,mean:sum/a.length}
   })
  },[view,score.checks ?? [46,91,162,205,238,284],frames-1])
  console.log('repeated frames',results)
  if(results.some(r=>r.mean>.01)||errors.length)throw Error('render mismatch')
 }
 console.log(view,'ms',Date.now()-start,await page.evaluate(()=>window.stats()))
} finally {
 if(movie?.exitCode===null)movie.kill()
 await browser.close()
}
