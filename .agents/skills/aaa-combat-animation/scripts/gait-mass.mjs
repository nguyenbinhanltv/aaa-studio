// Segment coefficients from na-bey/gait-motion-lab ff9599b, engine/mechanics.py.
// MIT, Copyright (c) 2026 Gait Motion contributors. See ../references/gait-lab-license.txt.
import assert from 'node:assert/strict'

export const gravity=9.80665
export function extent(values){
  assert.ok(values.length && values.every(Number.isFinite),'Missing or invalid samples')
  const min=Math.min(...values),max=Math.max(...values)
  return {min,max,range:max-min,firstMin:values.indexOf(min),firstMax:values.indexOf(max)}
}

// Positions must all use the same units. Select the reduction explicitly,
// never in response to missing landmarks on a damaged detailed rig.
export function segmentCentre(points,model){
  assert.ok(['lab20','proxy14'].includes(model),'Specify lab20 or proxy14')
  const c=[0,0,0]
  let sum=0
  function add(start,end,fraction,weight){
    const a=points[start],b=points[end]
    for(const p of [a,b])assert.ok(p?.length===3&&p.every(Number.isFinite),'Missing or invalid segment '+start+' / '+end)
    for(let k=0;k<3;k++)c[k]+=weight*(a[k]+fraction*(b[k]-a[k]))
    sum+=weight
  }
  add('neck','head_end',.51,.081)
  if(model==='lab20'){
    add('hips','L5',.53,.144)
    add('L5','lower_chest',.49,.143)
    add('lower_chest','neck',.42,.210)
  }else add('hips','neck',.49,.497)
  for(const side of ['.L','.R']){
    add('upper_arm'+side,'forearm'+side,.436,.028)
    add('forearm'+side,'hand'+side,.43,.016)
    add('hand'+side,'hand'+side+'_end',.5,.006)
    add('thigh'+side,'shin'+side,.433,.10)
    add('shin'+side,'foot'+side,.433,.0465)
    if(model==='lab20'){
      add('calc'+side,'mid'+side,.29,.006)
      add('mid'+side,'toe'+side,.53,.006)
      add('MTP2'+side,'tip2'+side,.47,.0025)
    }else add('foot'+side,'toe'+side+'_end',.42,.0145)
  }
  assert.ok(Math.abs(sum-1)<1e-12)
  return c
}

// One complete periodic stride with unique samples. Fixed-speed horizontal
// travel can be removed first. Never wrap a take with changing speed.
export function cyclicSmooth(values,sigma){
  assert.ok(Number.isFinite(sigma)&&sigma>0&&sigma<values.length&&values.every(Number.isFinite))
  const r=Math.round(4*sigma)
  const weights=Array.from({length:2*r+1},(_,j)=>Math.exp(-.5*((j-r)/sigma)**2))
  const norm=weights.reduce((a,b)=>a+b,0),n=values.length
  return values.map((_,i)=>weights.reduce((s,w,j)=>s+w*values[(i+j-r+4*n)%n],0)/norm)
}

export function derivative(values,hz,order,loop=false){
  assert.ok(values.length>=3&&values.every(Number.isFinite)&&Number.isFinite(hz)&&hz>0)
  assert.ok(order===1||order===2)
  const n=values.length
  return values.map((v,i)=>{
    if(!loop&&(i===0||i===n-1))return null
    const a=values[(i+n-1)%n],b=values[(i+1)%n]
    return order===1?(b-a)*hz/2:(a+b-2*v)*hz*hz
  })
}

// Compare a fully sampled airborne span against free fall through its own
// endpoints. Restrict the fit to interior airborne samples. No forces inferred.
export function flightArc(y,hz){
  assert.ok(y.length>=3&&y.every(Number.isFinite)&&Number.isFinite(hz)&&hz>0)
  const last=y.length-1
  const residual=y.map((h,i)=>{
    const chord=y[0]+(y[last]-y[0])*i/last
    return (h-chord-gravity*i*(last-i)/(2*hz*hz))*1000
  })
  return {spanSeconds:last/hz,peakAbsMm:Math.max(...residual.map(Math.abs)),residualMm:residual}
}

// Detect an observed airborne -> grounded edge before starting the clock.
// A take beginning in support has no observed touchdown at sample zero.
export function afterContact(heights,centreY,hz,{enter=.0005,leave=.001,seconds=.05}={}){
  assert.ok(heights.length===centreY.length&&heights.every(Number.isFinite))
  assert.ok(Number.isFinite(enter)&&Number.isFinite(leave)&&leave>=enter)
  const vy=derivative(centreY,hz,1)
  const offset=Math.round(seconds*hz)
  assert.ok(seconds>=0&&Math.abs(seconds*hz-offset)<1e-8,'Resample to resolve the requested offset')
  const events=[]
  let airborne=false
  for(const [i,y] of heights.entries()){
    if(y>leave)airborne=true
    else if(airborne&&y<=enter){
      const j=i+offset
      events.push({contact:i,at:j<heights.length?j:null,vy:vy[j]??null})
      airborne=false
    }
  }
  return events
}
