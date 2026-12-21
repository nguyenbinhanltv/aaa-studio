// Independent of a browser, GPU, game assets and the user's real store.
import { build, createServer } from 'vite'
import assert from 'node:assert/strict'
import { existsSync, mkdtempDisposableSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-launcher-'))
process.env.AAA_HOME = join(tmp.path,'home')
process.env.STUDIO_NOTES_DIR = join(tmp.path,'notes')
delete process.env.VITE_EDITOR_ONLY
const server = await createServer({
  logLevel:'error',
  cacheDir:join(tmp.path,'deps'),
  optimizeDeps:{noDiscovery:true,include:[]},
  server:{host:'127.0.0.1',port:14272,hmr:false,watch:null,preTransformRequests:false}
})
try{
  await server.listen()
  const base=server.resolvedUrls.local[0]
  const editor=base+'__studio/projects/studio-demo/editor'
  const headers={'X-Studio':'1','Content-Type':'application/json'}
  for(const path of ['', 'studio','studio/?item=qing','?project=other','projects/studio-demo/index.html?project=other']){
    const text=await (await fetch(base+path)).text()
    assert.match(text,/id="open-project"/)
    assert.doesNotMatch(text,/rel="preload"|<canvas/)
  }
  assert.equal(existsSync(process.env.AAA_HOME),false)
  assert.equal((await fetch(editor)).status,403)
  assert.equal((await fetch(editor,{headers:{...headers,Origin:'https://example.invalid'}})).status,403)
  assert.equal(existsSync(process.env.AAA_HOME),false)
  const doc=await (await fetch(editor,{headers})).json()
  assert.equal(doc.project,'studio-demo')
  assert.equal(doc.revision,0)
  const body=JSON.stringify({action:'save',base:0,state:{...doc.state,note:'local'}})
  const put=()=>fetch(editor,{headers,method:'POST',body})
  assert.equal((await put()).status,200)
  assert.equal((await put()).status,412)
  assert.equal((await (await fetch(editor,{headers})).json()).state.note,'local')
  assert.match(await (await fetch(base+'studio?project=studio-demo')).text(),/apps\/studio\/boot\.ts/)
}finally{
  await server.close()
}
process.env.VITE_EDITOR_ONLY='1'
const outDir=join(tmp.path,'empty')
await build({logLevel:'error',build:{outDir}})
const files=readdirSync(outDir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
assert.equal(files.filter(e=>e.name==='index.html').length,2)
assert.ok(files.every(e=>/\.(css|html)$/.test(e.name)))
assert.doesNotMatch(readFileSync(join(outDir,'index.html'),'utf8'),/studio-demo|<script|\.glb/)
console.log('Local dev routes, owner bridge, stale state and standalone build passed')
