// Run an explicitly supplied, trusted local checkout of Nabe's Python lab.
// No download, no shell, no writes to the source tree. Upstream owns --out.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'
import {readLab} from './gait-lab.mjs'

const revision='ff9599b90a14a932f018c80e59bf910113df4df5'
const {values}=parseArgs({options:Object.fromEntries(
  ['source','out','profile','posture','gesture','python'].map(k=>[k,{type:'string'}]))})
assert.ok(values.source&&values.out,'Supply --source <trusted lab checkout> --out <fresh folder>')
const cwd=resolve(values.source),out=resolve(values.out)
assert.ok(!existsSync(out),'Use a new output directory')
assert.ok(!(values.posture!==undefined&&values.gesture!==undefined),'Choose posture or gesture')
const args=['-B','generate.py','--out',out]
for(const [key,pattern] of [['profile',/^(F01|P10|P05|P06|G02)$/],['posture',/^[1-8]$/],['gesture',/^[1-3]$/]]){
  if(values[key]===undefined)continue
  assert.ok(values.profile&&pattern.test(values[key]),'Select a valid profile and '+key)
  args.push('--'+key,values[key])
}
const git=(...argv)=>execFileSync('git',argv,{cwd,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),revision,'Unexpected lab version')
assert.equal(git('status','--porcelain','--untracked-files=normal'),'','Use a clean, trusted checkout')
execFileSync(values.python??(process.platform==='win32'?'python':'python3'),args,
  {cwd,stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}})
const clips=readLab(out)
assert.equal(clips.length,values.profile?2:10)
writeFileSync(join(out,'audit.json'),JSON.stringify({revision,args:args.slice(4),clips},null,2)+'\n',{flag:'wx'})
console.log('Verified',clips.length,'takes ·',join(out,'audit.json'))
