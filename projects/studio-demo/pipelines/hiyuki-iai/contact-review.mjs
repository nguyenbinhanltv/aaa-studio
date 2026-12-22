// node projects/studio-demo/pipelines/hiyuki-iai/contact-review.mjs work/<contact-study-dir>
import {contactRig} from './contact-study.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'

const out=resolve(process.argv[2])
assert.equal(resolve(out,'..'),resolve('work'))
const read=id=>JSON.parse(readFileSync(join(out,id+'.json')))
const info=read('contact')
const {start,scan,report}=await contactRig()
for(const key of ['model','motion','acting','gait'])assert.equal(info[key],report[key])
const windows={walk:[430,438],jog:[82,90],walk_jog:[109,119],
  'hoa-luan':[63,74],'loi-giang':[228,240],'anh-liet':[284,296]}
const groups=['hair','cloth','hairCloth','ribbon']
function total(row,group){
  return Object.entries(row).reduce((sum,[k,r])=>sum+(k.startsWith(group+'/')&&k.endsWith('/free')?r.mm:0),0)
}
const review={}
for(const id of Object.keys(info.clips).reverse()){
  const pose=start(id),rows=read(id)
  assert.equal(rows.length,info.clips[id].count+1)
  const [lo,hi]=windows[id]
  const summary=review[id]={samples:rows.length,window:[lo,hi],groups:{},subframes:[]}
  for(const group of groups){
    const values=rows.map(row=>total(row,group))
    const peakMm=Math.max(...values)
    const runs=[]
    values.forEach((v,f)=>{
      if(!v)return
      if(runs.at(-1)?.[1]===f-1)runs.at(-1)[1]=f
      else runs.push([f,f])
    })
    summary.groups[group]={positive:values.filter(Boolean).length,runs,peakMm,peakFrame:peakMm?values.indexOf(peakMm):null}
  }
  // Reverse clip order, compare integer poses and check intermediate seeks at 240 Hz.
  const probes=new Set([0,rows.length-1,...Object.values(summary.groups).map(g=>g.peakFrame??0)])
  for(let f=lo;f<=hi;f+=.25)probes.add(f)
  for(const f of [...probes].sort((a,b)=>a-b)){
    pose(f)
    const measure=eps=>{
      const data={}
      scan(({group,src,dst,a,b,from,to,mm})=>{
        if(!a.distal)return
        const r=data[group]??={mm:0,n:0}
        r.n++
        r.mm+=mm
        if(!r.example||r.example.mm<mm)r.example={src,dst,i:a.id,j:b.id,source:a.bone,target:b.bone,mm,from:from.toArray(),to:to.toArray()}
      },eps)
      return data
    }
    const data=measure(info.epsilonM)
    if(Number.isInteger(f)){
      const coarse=measure(info.epsilonM*10)
      for(const group of groups){
        const mm=data[group]?.mm??0
        assert.ok(Math.abs(mm-total(rows[f],group))<1e-5,id+' '+group+' '+f)
        if(data[group])data[group].coarseMm=coarse[group]?.mm??0
      }
    }
    summary.subframes.push({f,data})
  }
  console.log(id,rows.length,groups.map(g=>{const r=summary.groups[g];return g+' '+r.positive+' F'+r.peakFrame+' '+r.peakMm.toFixed(1)}))
}
writeFileSync(join(out,'review.json'),JSON.stringify(review,null,2))
