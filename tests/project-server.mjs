// Independent of a browser, GPU, game assets and the user's real store.
import './lib/tmp.mjs'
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
  // `/` alone is the front page (tests/landing.mjs); the project list is at /studio and wherever a query names no project.
  const front=await (await fetch(base)).text()
  assert.match(front,/href="\/studio"/)
  assert.doesNotMatch(front,/id="open-project"|<canvas/)
  for(const path of ['?item=ta-hoi-yen', 'studio','studio/?item=ta-hoi-yen','?project=other','projects/studio-demo/index.html?project=other']){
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
  // Two windows send a save on the same revision at the same moment: exactly one wins, the other gets a conflict.
  const race=await Promise.all(['a','b'].map(note=>fetch(editor,{headers,method:'POST',body:JSON.stringify({action:'save',base:1,state:{...doc.state,note}})})))
  assert.deepEqual(race.map(r=>r.status).sort(),[200,412])
  const winner=(await (await fetch(editor,{headers})).json())
  assert.equal(winner.revision,2)
  assert.equal(winner.state.note,(await race.find(r=>r.status===200).json()).state.note)
  assert.match(await (await fetch(base+'studio?project=studio-demo')).text(),/apps\/studio\/boot\.ts/)
}finally{
  await server.close()
}
process.env.VITE_EDITOR_ONLY='1'
const outDir=join(tmp.path,'empty')
await build({logLevel:'error',build:{outDir}})
const files=readdirSync(outDir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
assert.equal(files.filter(e=>e.name==='index.html').length,2)
assert.ok(files.some(e=>e.name==='editor.html'))
assert.ok(files.some(e=>/^editor-.*\.js$/.test(e.name)))
for(const page of ['index.html','studio/index.html']){
  const html=readFileSync(join(outDir,page),'utf8')
  assert.doesNotMatch(html,/studio-demo|\.glb/)
  assert.match(html,/data-l="en">Create an empty project</)
  assert.match(html,/data-l="vi">Tạo dự án trống</)
}
// Nothing from public/ (models, audio, vendor effects) and no CSS that points at demo files.
for(const e of files){
  const rel=join(e.parentPath,e.name).slice(outDir.length+1).replaceAll('\\','/')
  assert.ok(!existsSync(join('public',rel)),rel+' copied from public/')
  if(e.name.endsWith('.css')) assert.doesNotMatch(readFileSync(join(e.parentPath,e.name),'utf8'),/url\((?!["']?data:)|\.(glb|ogg|mp3|wav|ktx2|hdr)\b/)
}
console.log('Local dev routes, owner bridge, stale state and standalone build passed')
