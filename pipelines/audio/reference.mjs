// Extract matching source and PCM so a hybrid reference never silently loses its recordings.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function reference(ref, base, files) {
  const git = (...args) => execFileSync('git',args,{maxBuffer:16*1024*1024})
  const revision = git('rev-parse','--verify','--end-of-options',ref+'^{commit}').toString().trim()
  const paths = new Set(git('ls-tree','-r','--name-only',revision,'packages/audio','src/audio').toString().split('\n'))
  const prefix = paths.has('packages/audio/dsp.ts') ? 'packages/audio/' : 'src/audio/'
  const read = file => git('show',revision+':'+prefix+file)
  const priorFoley = paths.has(prefix+'foley.ts')
  const recorded = paths.has(prefix+'recordings.ts')
  mkdirSync(base,{recursive:true})
  for(const file of [...files,...(priorFoley?['foley.ts']:[]),...(recorded?['recordings.ts','foley-index.json']:[])]) {
    writeFileSync(join(base,file),read(file))
  }
  return {priorFoley,pcm:recorded?read('foley-bank.wav').subarray(44):null}
}
