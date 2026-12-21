// Read a local Gait Motion Lab export. No installation, network or writes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Vector3,Line3,Triangle} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {segmentCentre,cyclicSmooth,derivative,extent,gravity} from './gait-mass.mjs'

const sides=['L','R'],axes=['x','y','z']
const near=(a,b,eps,name)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=eps,
  name+' mismatch '+a+' vs '+b)
const positive=x=>Number.isFinite(x)&&x>0

// Rebuild the reduced skeleton from serialized channels independently of JSON.
// BVHLoader retains dots in joint names, so split on the final dot only.
function projection(c,text){
  const parts=text.trim().split(/^MOTION\s*$/m)
  assert.equal(parts.length,2)
  const [header,motion]=parts
  assert.equal((header.match(/\b(?:ROOT|JOINT)\s+/g)??[]).length,29)
  assert.equal((header.match(/Zrotation Yrotation Xrotation/g)??[]).length,29)
  const [count,time,...keys]=motion.trim().split(/\r?\n/)
  assert.equal(Number(count.split(':')[1]),c.frames.length)
  near(Number(time.split(':')[1]),1/60,1e-10,'BVH step')
  assert.equal(keys.length,c.frames.length)
  for(const line of keys){
    const values=line.trim().split(/\s+/).map(Number)
    assert.ok(values.length===90&&values.every(Number.isFinite),'Invalid BVH row')
  }
  const {clip,skeleton}=new BVHLoader().parse(text)
  const root=skeleton.bones[0]
  const tracks=clip.tracks.map(t=>{
    const i=t.name.lastIndexOf('.')
    return [root.getObjectByName(t.name.slice(0,i))[t.name.slice(i+1)],t.values]
  })
  const world=(o,p=new Vector3())=>p.applyMatrix4(o.matrixWorld).multiplyScalar(10).toArray()
  return i=>{
    for(const [v,keys] of tracks)v.fromArray(keys,i*(v.isQuaternion?4:3))
    root.updateMatrixWorld(true)
    const p={}
    for(const s of sides){
      const toe=root.getObjectByName('toe.'+s)
      p['toe.'+s]=world(toe)
      p['toe.'+s+'_end']=world(toe.children[0])
      p['heel.'+s]=world(root.getObjectByName('foot.'+s),new Vector3(0,-.102*c.leg_cm,-c.heel_cm))
    }
    return p
  }
}

function checkCSV(rows,text){
  const [header,...lines]=text.trimEnd().split(/\r?\n/)
  const names=header.split(',')
  assert.equal(lines.length,rows.length)
  assert.equal(new Set(names).size,457)
  assert.equal(names.length,457)
  lines.forEach((line,i)=>{
    const {a,m,d}=rows[i],expected={...d,...a,...m},values=line.split(',')
    assert.equal(values.length,names.length)
    names.forEach((k,j)=>{
      const value=values[j]
      assert.ok(value===''?expected[k]===null:value.trim()&&Number.isFinite(expected[k])&&Number(value)===expected[k],
        'CSV '+k+' F'+i)
    })
  })
}

// Lab-specific support widths from upstream tests/test_motion.py (MIT,
// Copyright (c) 2026 Gait Motion contributors, ../references/gait-lab-license.txt).
// The hull is the union of all node triangles. Keep singleton and line contact.
function supports(p,side,height,x,z){
  const [heel,ball,tip]=['heel.'+side,'toe.'+side,'toe.'+side+'_end'].map(k=>new Vector3(...p[k]))
  const forward=tip.clone().sub(ball).setY(0).normalize()
  assert.ok(forward.lengthSq()>.99,'Degenerate toe axis')
  const across=new Vector3(forward.z,0,-forward.x).multiplyScalar(side==='L'?1:-1)
  const query=new Vector3(1000*x,0,1000*z),nodes=[]
  const add=(point,width,back=0)=>nodes.push(point.clone().setY(0)
    .addScaledVector(across,width*height/168).addScaledVector(forward,-back*height/168))
  for(const [point,width] of [[heel,19],[ball,34.5]]){
    if(Math.abs(point.y)<.01){add(point,width);add(point,-width)}
  }
  if(Math.abs(tip.y)<.01){
    add(tip,-34.8)
    if(Math.abs(ball.y)<.01)add(tip,-17.4,2.6)
  }
  const nearest=new Vector3()
  for(let i=0;i<nodes.length;i++){
    if(nodes[i].distanceTo(query)<=.02)return true
    for(let j=0;j<i;j++){
      const edge=new Line3(nodes[i],nodes[j])
      if(edge.closestPointToPoint(query,true,nearest).distanceTo(query)<=.02)return true
      for(let k=0;k<j;k++)if(new Triangle(nodes[i],nodes[j],nodes[k]).containsPoint(query))return true
    }
  }
  return false
}

export function auditLab(c,bvh,csv){
  const {frames:rows,mass_kg:mass,fps:hz}=c,n=rows.length
  assert.ok(n>=6&&hz===60&&['walk','run'].includes(c.mode)&&[mass,c.height_cm,c.width_cm,c.speed_m_s,c.step_cm,c.leg_cm,c.heel_cm].every(positive))
  near(c.speed_m_s*n/hz,c.step_cm*.02,1e-8,'Stride distance')
  if(csv!==undefined)checkCSV(rows,csv)
  const fk=bvh===undefined?null:projection(c,bvh)
  const raw=rows.map(r=>segmentCentre(r.p,'lab20'))
  const smooth=axes.map((_,k)=>cyclicSmooth(raw.map(p=>p[k]),.048*n))
  const ref=axes.map(k=>rows.map(r=>r.d['ref_'+k]))
  const acc=ref.map(v=>derivative(v,hz,2,true))
  const vy=derivative(ref[1],hz,1,true)
  const BW=mass*gravity,impulse=[0,0,0],states={left:0,right:0,both:0,flight:0}
  const events=[],load=[],contacts=[],peaks={}
  let maxAnchorMm=0,maxDriftStepMm=0,sq=0,unloaded=0
  for(const [i,{p,d}] of rows.entries()){
    const prev=rows[(i+n-1)%n],out=fk?.(i)
    assert.equal(d.frame0,i)
    near(d.mass_kg,mass,0,'Mass')
    near(d.gravity_N,-BW,1e-6,'Gravity')
    near(d.t_s,i/hz,1e-9,'Time')
    near(d.vertical_BW,d.Fy/BW,1e-8,'BW')
    near(d.fit_mm,Math.hypot(...axes.map((_,k)=>smooth[k][i]-ref[k][i]*1000)),1e-5,'Fit')
    for(const [k,a] of axes.entries()){
      near(d['body_'+a]*1000,raw[i][k],1e-5,'Segment CoM')
      near(d['smooth_'+a]*1000,smooth[k][i],1e-5,'Smoothed CoM')
      sq+=(raw[i][k]-ref[k][i]*1000)**2
      const force=d['F'+a]
      near(force,d['L_F'+a]+d['R_F'+a],1e-5,'Foot sum')
      near(force,mass*(acc[k][i]+(k===1?gravity:0)),1e-5,'CoM acceleration')
      impulse[k]+=force/hz
    }
    const state=['flight','left','right','both'][d.L_contact+2*d.R_contact]
    states[state]++
    if(!d.Fy)unloaded++
    for(const s of sides){
      const contact=d[s+'_contact'],fy=d[s+'_Fy'],fz=d[s+'_Fz']
      assert.ok([0,1].includes(contact)&&Number.isFinite(fy)&&fy>=0&&(contact||fy===0),'Invalid support')
      near(d[s+'_share'],d.Fy?fy/d.Fy:0,1e-8,'Load share')
      if(!fy)for(const a of axes)near(d[s+'_F'+a],0,1e-8,'Unloaded foot')
      if(contact&&!prev.d[s+'_contact'])contacts.push({side:s,frame:i})
      if(fy&&!prev.d[s+'_Fy'])load.push({side:s,frame:i})
      const keys=['heel.'+s,'toe.'+s,'toe.'+s+'_end']
      const low=Math.min(...keys.map(k=>p[k][1]))
      assert.ok(contact?Math.abs(low)<1e-5:low>0,'Support geometry F'+i)
      for(const name of keys){
        const a=prev.p[name],b=p[name]
        assert.ok(a.length===3&&b.length===3&&b.every(Number.isFinite))
        if(out)maxAnchorMm=Math.max(maxAnchorMm,Math.hypot(...b.map((x,k)=>out[name][k]-x)))
        if(contact&&prev.d[s+'_contact']&&Math.abs(a[1])<1e-5&&Math.abs(b[1])<1e-5){
          maxDriftStepMm=Math.max(maxDriftStepMm,Math.hypot(b[0]-a[0],b[2]-a[2]+1000*c.speed_m_s/hz))
        }
      }
      for(const axis of ['x','z']){
        const v=d[s+'_cop_'+axis]
        assert.ok(fy?Number.isFinite(v):v===null,'CoP must be null when unloaded')
      }
      if(fy)assert.ok(supports(p,s,c.height_cm,d[s+'_cop_x'],d[s+'_cop_z']),'CoP outside support '+s+' F'+i)
      if(i===3){
        const knee=p['shin.'+s],cop=d[s+'_cop_z']
        events.push({side:s,contact:!!contact,fy,fz,copZ:cop,
          externalKneeXNm:fy?-knee[1]/1000*fz-(cop-knee[2]/1000)*fy:0,
          forward10mmDeltaNm:fy?-.01*fy:0})
      }
    }
    for(const [axis,k] of [['x',0],['z',2]]){
      const sum=sides.reduce((v,s)=>v+(d[s+'_cop_'+axis]??0)*d[s+'_Fy'],0)
      if(!d.Fy)assert.equal(d['cop_'+axis],null,'Flight CoP')
      else near(d['cop_'+axis],sum/d.Fy,1e-8,'Combined CoP')
      near(d['M'+axis+'y_Nm'],sum-ref[k][i]*d.Fy+ref[1][i]*d['F'+axis],1e-5,'Projected moment')
    }
  }
  assert.ok(maxAnchorMm<.01&&maxDriftStepMm<.001,'Projected sole or contact drift')
  assert.ok(states.left&&states.right&&contacts.length===2&&contacts[0].side==='L'&&contacts[0].frame===0&&contacts[1].side==='R')
  assert.ok(c.mode==='walk'?states.both>0&&!states.flight:states.flight>0&&!states.both)
  impulse.forEach((v,k)=>near(v,k===1?BW*n/hz:0,1e-5,'Cycle impulse'))
  for(const k of ['L_knee','R_knee','L_mtp','R_mtp'])peaks[k]=extent(rows.map(r=>r.a[k]))
  return {id:c.id,hz,frames:n,massKg:mass,speed:c.speed_m_s,cadence:120*hz/n,stepCm:c.step_cm,widthCm:c.width_cm,
    states,unloaded,contacts,load,impulseNs:impulse,verticalBW:extent(rows.map(r=>r.d.vertical_BW)),peaks,
    lateralMm:{hips:extent(rows.map(r=>r.p.hips[0])).range,body:extent(raw.map(p=>p[0])).range,
      smooth:extent(smooth[0]).range,ref:extent(ref[0]).range*1000},
    bodyRefRmsMm:Math.sqrt(sq/n),maxFitMm:extent(rows.map(r=>r.d.fit_mm)).max,
    maxAnchorMm:fk?maxAnchorMm:null,maxDriftStepMm,at50ms:{vy:vy[3],verticalBW:rows[3].d.vertical_BW,feet:events}}
}

export function readLab(folder){
  const read=name=>readFileSync(join(folder,name),'utf8')
  const {clips}=JSON.parse(read('data.json'))
  assert.ok(clips.length&&new Set(clips.map(c=>c.id)).size===clips.length)
  return clips.map(c=>{
    assert.ok(/^[A-Za-z0-9_]+$/.test(c.id)&&c.id.endsWith('_'+c.mode))
    return auditLab(c,read(c.id+'.bvh'),read(c.id+'.csv'))
  })
}
if(import.meta.main)console.log(JSON.stringify(readLab(process.argv[2]),null,2))
