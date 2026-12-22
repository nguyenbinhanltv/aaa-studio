// Node only. The trial materials' guards, then, with the pinned upstream checkout, bundle.py's dependency closure.
//   node .agents/skills/aaa-combat-vfx/scripts/shader-lab/test.mjs [checkout]
// A run of the lab on a character is checked by that scene's own test (HIYUKI: projects/studio-demo/pipelines/hiyuki-shader-lab/test.mjs).
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {fragment} from './effects.mjs'

const [source]=process.argv.slice(2)
assert.throws(()=>fragment('test',2,'x'))
assert.throws(()=>fragment('trail',3,'x'))
assert.throws(()=>fragment('vortex',1,''))
if(!source){
  console.log('Shader variant guards passed. Supply the pinned checkout for dependency tests.')
  process.exit(0)
}
const run=(...args)=>spawnSync(process.platform==='win32'?'python':'python3',
  ['-I','-B',fileURLToPath(new URL('bundle.py',import.meta.url)),source,...args],{encoding:'utf8'})
const get=(...names)=>{
  const p=run(...names)
  assert.equal(p.status,0,p.stderr)
  return p.stdout
}
assert.match(run('hash21').stderr,/Unknown/)
assert.match(run('raymarch').stderr,/scene map/)
const curl=get('curlNoise')
assert.equal(curl,get('curlNoise','curlNoise'))
assert.match(curl,/vec2 curlNoise\(/)
assert.match(curl,/vec3 curlNoise\(/)
assert.match(curl,/vec3 gradientNoiseD\(/)
assert.doesNotMatch(curl,/voronoiBorder|fxProbe/)
assert.match(curl,/Copyright \(c\) 2026 gokayfem/)
const data=JSON.parse(get())
assert.equal(new Set(Object.values(data.modules).flat()).size,275)
assert.equal(Object.keys(data.modules).length,25)
const ids=Object.keys(data.shaders)
assert.equal(ids.length,5)
for(const id of ids){
  const variants=[0,1,2].map(q=>fragment(id,q,data.shaders[id]))
  assert.equal(new Set(variants).size,3)
}
console.log('Dependency closure, overloads, missing symbols and module inventory OK')
