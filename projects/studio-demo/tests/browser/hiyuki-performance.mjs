// Exercise the shipping stand, animation mixer, face mesh and actual Web Audio sources.
import assert from 'node:assert/strict'
import '../../../../tests/lib/vietnamese.mjs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {gunzipSync} from 'node:zlib'
import fs from 'node:fs'

const clips=JSON.parse(gunzipSync(fs.readFileSync('projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz')))
const names=clips.map(({clip})=>clip.name)
assert.equal(names.length,18)
names.push('jog','walk_jog')
const words=Object.fromEntries(clips.filter(c=>c.cue).map(({clip,cue})=>[clip.name,cue]))
assert.equal(Object.keys(words).length,12)
// The six allure lines (allure-bake.mjs) form their own group and come back to idle like the others.
const allure=clips.filter(c=>c.clip.name.startsWith('allure_'))
assert.equal(allure.length,6)
for(const {group,cue,loop} of allure)assert.ok(group==='Quyến rũ'&&cue&&!loop)
// The exit of each gesture must match its next anchor. q and -q encode the same rotation.
for(const {clip,weights} of clips){
  const end=clip.name
  if(end==='wave_goodbye_01')continue // one seated take, no standing transition
  const next=['walk','cheer'].includes(end)?end:
    ['ready','guard_idle','evade_side','hit_light'].includes(end)?'guard_idle':'idle'
  const anchor=clips.find(c=>c.clip.name===next)
  clip.tracks.forEach(({name,values,type},i)=>{
    const track=anchor.clip.tracks[i]
    assert.equal(track.name,name)
    const length=type==='quaternion'?4:3
    const start=track.values.slice(0,length),finish=values.slice(-length)
    if(end==='evade_side'&&name==='hips.position')start[0]+=.354
    const gap=sign=>Math.hypot(...finish.map((v,j)=>v-sign*start[j]))
    assert.ok(gap(1)<.00001||(length===4&&gap(-1)<.00001),end+' '+name)
  })
  for(const key of new Set([...Object.keys(weights),...Object.keys(anchor.weights)]))
    assert.equal(weights[key]?.at(-1)??0,anchor.weights[key]?.[0]??0,end+' '+key)
}
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite-acting',optimizeDeps:{entries:['projects/studio-demo/studio/avatar.ts']},logLevel:'error',server:{port:14273,host:'127.0.0.1',hmr:false,watch:null}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/THREE\.PropertyBinding|HIYUKI/.test(m.text()))errors.push(m.text().slice(0,200))})
  await page.route('**/stand.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>HIYUKI</title>'}))
  await page.goto(server.resolvedUrls.local[0]+'stand.html')
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,160))})
  const results=await page.evaluate(async ({names,words})=>{
    const {connect}=await import('/projects/studio-demo/studio/services.ts')
    const {button}=await import('/apps/studio/ui/button.ts')
    const {commands}=await import('/apps/studio/ui/commands.ts')
    connect({button,commands})
    const {avatarStand}=await import('/projects/studio-demo/studio/avatar.ts')
    const {combatAudio}=await import('/projects/studio-demo/runtime/audio/combatAudioEngine.ts')
    const {CUES}=await import('/projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts')
    const {DOME_SWEEPS,CUT_BORN}=await import('/projects/studio-demo/content/characters/hiyuki-katana/timing.ts')
    const T=await import('/node_modules/three/build/three.module.js')
    const scene=new T.Scene(),hero=avatarStand(scene,new T.DirectionalLight())
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const check=(ok,message)=>{if(!ok)throw Error(message)}
    for(const [i,{f}] of DOME_SWEEPS.entries())
      check(CUES.some(c=>c.id==='dome-cut-'+i&&c.f===f),'dome '+i)
    for(const [i,f] of CUT_BORN.entries())
      check(CUES.some(c=>c.id==='space-cut-'+i&&c.f===f),'cut '+i)
    const lines=[],start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer.numberOfChannels===1)lines.push({offset:args[1],speed:this.playbackRate.value,duration:this.buffer.duration})
      return start.apply(this,args)
    }
    const t0=performance.now()
    hero.show(true)
    check(await hero.load(),hero.error)
    const loadMs=Math.round(performance.now()-t0)
    const list=hero.clips()
    for(const name of names)check(list.some(c=>c.name===name&&c.fps===60),'clip '+name)
    let face
    scene.traverse(m=>{if(m.morphTargetDictionary?.EA_blink!==undefined)face=m})
    const w=key=>face.morphTargetInfluences[face.morphTargetDictionary['EA_'+key]]
    const mouth=()=>Math.max(...['aa','ih','ee','oh','ou'].map(w))
    const seat=scene.getObjectByName('wave_seat')
    const x=()=>scene.getObjectByName('hips').getWorldPosition(new T.Vector3()).x
    hero.inPlace(false)
    const z0=hero.at.z
    const {group}=list.find(c=>c.name==='walk') // its label is in the page's language
    const movement=list.filter(c=>c.group===group)
    check(movement.map(c=>c.name).join(',')==='walk,jog,walk_jog','movement rows')
    check(list.slice(list.indexOf(movement[0]),list.indexOf(movement[0])+3).every(c=>movement.includes(c)),'split movement group')
    for(const [name,duration,travel] of [['walk',11.2,14.9205],['jog',2.8,6.32],['walk_jog',392/60,11.2935]]){
      hero.play(name)
      check(Math.abs(hero.now().dur-duration)<.00001,name+' duration')
      hero.seek(duration/2)
      const framed=()=>Math.abs(hero.at.z-z0-travel/2)<.0001
      check(framed(),name+' framing')
      hero.inPlace(true)
      check(hero.at.z===z0,name+' in place')
      hero.inPlace(false)
      check(framed(),name+' restore travel')
      if(name==='walk_jog'){
        hero.seek(1)
        check(Math.abs(hero.at.z-z0-1.3321875)<.0001,'transition starts at walking speed')
      }
      hero.seek(duration-.01)
      hero.tick(.02,1)
      check(hero.now().name===''&&Math.abs(hero.at.z-z0-travel)<.0001,name+' end without looping')
    }
    hero.play('evade_side')
    check(hero.at.z===z0,'walk reset')
    const x0=x()
    hero.seek(.899)
    check(Math.abs(x()-x0-.354)<.0001,'evade travel')
    hero.inPlace(true)
    check(Math.abs(x()-x0)<.0001,'evade in place')
    const cost=[]
    for(const fps of [30,60,120]){
      let frames=0,maxError=0
      const t0=performance.now()
      for(const name of names){
        const count=lines.length
        hero.play(name)
        check(seat.visible===(name==='wave_goodbye_01'),'seat '+name)
        const cue=words[name]
        if(cue){
          const [v,begin,end]=cue.vowels[0]
          hero.seek(cue.start+(begin+end)/2)
          check(mouth()>.13,name+' '+v+' seek')
          hero.seek(cue.start+.04)
          hero.tick(1/fps,1)
          check(lines.length===count,'late cue '+name)
          hero.play(name)
        }
        let fired=false
        for(let i=0;i<Math.ceil(list.find(c=>c.name===name).dur*fps);i++){
          hero.tick(1/fps,1)
          scene.updateMatrixWorld()
          frames++
          if(!fired && lines.length>count){
            const line=lines.at(-1)
            check(cue&&line.speed===1&&Math.abs(line.duration-cue.duration)<.001,'source '+name)
            maxError=Math.max(maxError,Math.abs((i+1)/fps-cue.start-line.offset))
            fired=true
          }
        }
        check(lines.length===count+Number(!!cue),'voice count '+name+' '+fps)
      }
      check(maxError<1/30,'onset')
      cost.push({fps,frames,maxError,msPerTick:(performance.now()-t0)/frames})
    }
    hero.play('greet')
    hero.seek(.33)
    hero.tick(.05,.5)
    await wait(120)
    hero.tick(0,0)
    const saved=mouth()
    await wait(65)
    hero.tick(0,0)
    check(saved===mouth(),'pause')
    hero.tick(.01,.5)
    check(lines.at(-1).offset>.06&&lines.at(-1).speed===1,'resume')
    // Allure: the group lists six clips; the take starts on its cue, a rewind plays it again from the start,
    // and a pause holds the mouth.
    const charm=list.find(c=>c.name==='allure_secret').group
    check(list.filter(c=>c.group===charm).length===6,'allure group')
    {
      const cue=words.allure_secret,before=lines.length
      hero.play('allure_secret')
      for(let i=0;i<Math.ceil((cue.start+.5)*60);i++)hero.tick(1/60,1)
      check(lines.length===before+1&&Math.abs(lines.at(-1).duration-cue.duration)<.001,'allure cue')
      hero.seek(0)
      for(let i=0;i<Math.ceil((cue.start+.25)*60);i++)hero.tick(1/60,1)
      check(lines.length===before+2&&lines.at(-1).offset<1/30,'allure rewind')
      hero.tick(0,0)
      const held=mouth()
      await wait(65)
      hero.tick(0,0)
      check(held===mouth(),'allure pause')
    }
    const count=lines.length
    hero.play('idle')
    check(w('relaxed_eye')>0&&mouth()===0,'reset')
    combatAudio.setMuted(true)
    hero.play('listen')
    hero.tick(.3,1)
    check(lines.length===count,'mute')
    hero.show(false)
    check(face.morphTargetInfluences.every(v=>v===0),'hide')
    const {actingLayer,performances}=await import('/projects/studio-demo/content/characters/hiyuki-performance/index.ts')
    const fallback=actingLayer(new T.Group(),new T.Group(),await performances(),new Map())
    fallback.select('ready')
    fallback.tick(.4,true)
    fallback.select('')
    check(lines.length===count,'missing WAV and morph fallback')
    return {loadMs,cost,lines:count,iai:CUES.length}
  },{names,words})
  console.log(results)
  // The separate blade-air and dome accents introduced in d622b30 bring the total to 59.
  assert.equal(results.iai,59)
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
