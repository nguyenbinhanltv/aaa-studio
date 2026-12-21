// Measure the clean Studio capture. Emit JSON and silent matched-view replays.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {beats} from '../../../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs'
const cwd=process.argv[2]
const {views,fps,motion,model}=JSON.parse(readFileSync(join(cwd,'review.json')))
const verified=(path,expected)=>{
  const bytes=readFileSync(path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,path)
  return bytes
}
verified('public/assets/hiyuki/HIYUKI.glb',model)
const bytes=gunzipSync(verified('projects/studio-demo/content/characters/hiyuki-r1/motion.bin.gz',motion))
const headers=JSON.parse(bytes.subarray(4,bytes.readUInt32LE(0)))
const out={}
for(const [id,marks,start] of [['hoa',[68,72],60],['anh',[195,204,212,221,231,240],185]]){
  const film=views[id+'-film'],wide=views[id+'-wide']
  const source=headers.find(h=>h.id===(id==='hoa'?'hoa-luan':'anh-liet'))
  assert.deepEqual(source.hits.filter(f=>f>=start&&f<=film.frames.at(-1).frame),marks)
  assert.equal(film.frames[0].frame,start)
  assert.equal(film.frames.length,wide.frames.length)
  for(const [i,r] of film.frames.entries()){
    const other=wide.frames[i]
    assert.equal(other.frame,r.frame)
    for(const key of Object.keys(r.points))assert.deepEqual(other.points[key].stage,r.points[key].stage)
    assert.deepEqual(other.sole,r.sole)
  }
  const group=out[id]={}
  for(const [key,view] of [['film',film],['wide',wide]]){
    assert.ok(view.repeatError<1e-5)
    const screen=p=>[view.clip.width*p.ndc[0]/2,view.clip.height*p.ndc[1]/2,0]
    const sweep=(radius,coord,root='hips')=>beats({fps,marks,radius,rows:view.frames.map(({frame,points:p})=>({
      frame,tip:coord(p.tip),root:root?coord(p[root]):[0,0,0]
    }))})
    group[key]=sweep(2,screen)
    if(key==='film'){
      const stage=p=>p.stage
      group.hips=sweep(2,stage)
      group.wider=sweep(3,stage)
      group.grip=sweep(2,stage,'katana_gripR')
      group.absolute=sweep(3,stage,null)
      console.log(id,'peak frames, +/-2 vs +/-3',group.hips.map(b=>b.peak),group.wider.map(b=>b.peak))
    }
  }
  if(id==='hoa'){
    const landing=film.frames.filter(({frame})=>frame>=66&&frame<=74)
    group.landing=landing.map(({frame,sole,points:p})=>({frame,sole,tipMm:p.tip.stage[1]*1000}))
    console.log('nearest ground',group.landing.reduce((a,b)=>a.tipMm<b.tipMm?a:b))
  }
  if(process.argv.includes('--metrics-only'))continue
  const video=['film','wide'].flatMap(k=>['-framerate',String(fps),'-start_number',String(start),'-i',id+'-'+k+'-%d.jpg'])
  const label="drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':fontsize=26:fontcolor=white:y=18:x=22:text="
  const filter="[0:v][1:v]hstack,"+label+"'HIYUKI  /  "+(id==='hoa'?'Hỏa Luân':'Ảnh Liệt')+
    "    ·    F%{n}':start_number="+start+",split=3[a][b][c];[a]"+label+"'1×':x=w-tw-22[a1];[b]setpts=2*PTS,"+
    label+"'0.5×':x=w-tw-22[b1];[c]setpts=4*PTS,"+label+"'0.25×':x=w-tw-22[c1];[a1][b1][c1]concat=n=3:v=1:a=0,fps=60"
  execFileSync('ffmpeg',['-loglevel','error','-n',...video,'-filter_complex',filter,'-an','-c:v','libx264',
    '-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',id+'.mp4'],{cwd,stdio:'inherit'})
}
writeFileSync(join(cwd,'timing.json'),JSON.stringify(out,null,2))
