// From project root, run via tools/test/queued.sh. A new local directory per review.
import {demoURL} from '../../../../tests/lib/demo-url.mjs'
import {launch} from '../../../../tests/lib/studio-page.mjs'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
mkdirSync(dir)
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const report={model:hash('public/assets/hiyuki/HIYUKI.glb'),motion:hash('projects/studio-demo/content/characters/hiyuki-r1/motion.bin.gz'),fps:60,views:{}}
const {createServer}=await import('vite')
const server=await createServer({server:{host:'127.0.0.1',port:14633,hmr:false,watch:null},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await launch()
  const page=await browser.newPage({viewport:{width:1480,height:808}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Instrument the test response only, using the same rig as tests/hiyuki-r1.mjs.
  await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/,async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace('body.add(model);','body.add(model); window.rig = model;')})
  })
  await page.goto(demoURL(server.resolvedUrls.local[0]+'studio?item=hiyuki&clip=Hiyuki_Hoa_Luan&t=1'),{waitUntil:'commit',timeout:90000})
  const canvas=page.locator('canvas[data-ready]').first()
  await canvas.waitFor({timeout:120000})
  await page.waitForSelector('[data-r1] input',{timeout:60000})
  await page.locator('[data-r1] input').uncheck()
  await page.evaluate(()=>{
    const shoe=rig.getObjectByName('body_00001001_1'),old=shoe.onBeforeRender
    shoe.onBeforeRender=function(...args){
      if(args[2].isPerspectiveCamera)window.reviewCam=args[2]
      old.apply(this,args)
    }
  })
  const sample=async (id,f)=>{
    const data=await page.evaluate(async ({id,f})=>{
      const s=window.__studio
      s.tl.seek(f/60)
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const stage=rig.parent.getObjectByName(id+'_fx'),cam=window.reviewCam
      const bone=n=>rig.getObjectByName(n),v=()=>rig.position.clone().setScalar(0)
      const world=n=>bone(n).getWorldPosition(v())
      const point=p=>({stage:stage.worldToLocal(p.clone()).toArray(),ndc:p.project(cam).toArray()})
      const points={tip:point(bone('katana_gripR').localToWorld(v().set(0,.794,0)))}
      for(const name of ['hips','head','upper_armL','upper_armR','footL','footR','katana_gripR'])
        points[name]=point(world(name))
      const shoe=bone('body_00001001_1'),a=shoe.geometry.attributes.position
      const sole=[Infinity,Infinity],p=v()
      for(let i=0;i<a.count;i++)if(a.getY(i)<.13){
        const j=a.getX(i)>0?0:1
        const y=stage.worldToLocal(shoe.getVertexPosition(i,p).applyMatrix4(shoe.matrixWorld)).y
        sole[j]=Math.min(sole[j],y*1000)
      }
      return {frame:Math.round(s.now().t*60),points,sole,fx:document.querySelector('[data-r1] input').checked,
        camera:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray()}
    },{id,f})
    assert.equal(data.frame,f)
    assert.equal(data.fx,false)
    assert.ok(data.sole.every(Number.isFinite))
    for(const point of Object.values(data.points))assert.ok([...point.stage,...point.ndc].every(Number.isFinite))
    return data
  }
  for(const [key,id,start,end] of [['hoa','Hiyuki_Hoa_Luan',60,80],['anh','Hiyuki_Anh_Liet',185,247]]){
    await page.evaluate(id=>{__studio.tl.pick(id);__studio.tl.seek(0)},id)
    await page.locator('[data-r1] input').uncheck()
    for(const view of ['film','wide']){
      await page.locator('[data-r1] select').first().selectOption(view)
      const name=key+'-'+view,frames=[]
      await sample(id,start)
      await page.waitForTimeout(450)
      const clip=await canvas.boundingBox()
      for(let f=start;f<=end;f++){
        frames.push(await sample(id,f))
        await page.screenshot({clip,type:'jpeg',quality:93,path:join(dir,name+'-'+f+'.jpg')})
      }
      let repeatError=0
      for(const row of frames){
        const again=await sample(id,row.frame)
        for(const [k,p] of Object.entries(row.points)){
          const q=again.points[k]
          for(const space of ['stage','ndc'])
            repeatError=Math.max(repeatError,...p[space].map((x,i)=>Math.abs(x-q[space][i])))
        }
      }
      console.log(name,clip,repeatError)
      report.views[name]={clip,frames,repeatError}
      writeFileSync(join(dir,'review.json'),JSON.stringify(report))
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
