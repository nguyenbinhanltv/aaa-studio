// Run the actual clip scheduler against an exact device clock, with no audio device.
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {katanaSfx} from './projects/studio-demo/content/characters/hiyuki-katana/sfx'
    export {CUES} from './projects/studio-demo/content/characters/hiyuki-katana/sfx-cues'
    export {combatAudio as engine} from './projects/studio-demo/runtime/audio/combatAudioEngine'
    export {COMBAT_AUDIO_SLOTS as slots} from './projects/studio-demo/content/audio/registry'
  `}, write:false,format:'iife',globalName:'lib',bundle:true,logLevel:'silent',
})
const fixture={
  performance, console, URL:class {},
  AudioBuffer:class {
    constructor({length,sampleRate}){this.duration=length/sampleRate}
    copyToChannel(){}
  },
  Worker:class {
    postMessage(){
      for(const c of fixture.lib.CUES) {
        const pcm={sr:48000,l:{length:Math.round(c.sec*48000)}}
        this.onmessage({data:{id:c.id,pcm}})
      }
    }
    terminate(){}
  },
}
runInNewContext(outputFiles[0].text,fixture)
const {katanaSfx,CUES,engine,slots}=fixture.lib
assert.equal(Object.keys(slots).length,15)
for(const id of ['sfx_rin_slash_light','sfx_rin_slash_heavy','sfx_eclipse_rush','sfx_eclipse_drop','sfx_cutscene_whoosh']) {
  assert.equal(Object.hasOwn(slots,id),false,id)
}
assert.equal(slots.sfx_hit_heavy.variants,4)
assert.equal(slots.sfx_dodge_whoosh.variants,2)
assert.equal(new Set(CUES.map(c=>c.id)).size,CUES.length)
assert.equal(CUES.find(c=>c.id==='iai-draw').f,88)
const device={currentTime:0}
const starts=[]
engine.context=()=>device
engine.playBuffer=(b,rate,gain,count,tag,when)=>{
  const event={b,rate,when,stopped:false}
  starts.push(event)
  return {stop:()=>{event.stopped=true}}
}
const player=katanaSfx(async()=>null)
await player.preload()
assert(player.ready())
for(const hz of [60,120]) for(const rate of [1,.5,.25]){
  starts.length=0
  player.stop()
  for(let n=0;n<=10*hz/rate;n++){
    device.currentTime=n/hz
    player.update(n*30*rate/hz,true,rate)
  }
  assert.equal(starts.length,CUES.length)
  const expected=[...CUES].sort((a,b)=>a.f-b.f)
  const errors=starts.sort((a,b)=>a.when-b.when).map(({rate:r,when},i)=>{
    assert.equal(r,expected[i].followSpeed?rate:1)
    return Math.abs(when-expected[i].f/(30*rate))
  }).sort((a,b)=>a-b)
  assert(errors.at(-1)<1/hz)
  console.log({hz,rate,cues:starts.length,p95ms:+(1000*errors[Math.floor(errors.length*.95)]).toFixed(3)})
}
function pending() {
  starts.length=0
  player.update(86,false)
  player.update(87,true,1)
  assert.equal(starts.length,2)
  assert(starts.every(e=>e.when>device.currentTime))
}
pending()
player.pause()
assert(starts.every(e=>e.stopped))
pending()
player.update(87.1,true,.25)
assert(starts.every(e=>e.stopped))
pending()
player.update(151,false)
assert(starts.every(e=>e.stopped))
pending()
player.update(0,true)
assert(starts.every(e=>e.stopped))
player.update(195,true)
assert(starts.length<6,'do not queue a backlog after a stall')
console.log('Pause, seek, speed change, loop and stall passed')
