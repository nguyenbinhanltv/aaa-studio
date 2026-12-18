// Three.js review utilities. Only applyLayer mutates its input.
// Position units are meters, Y up, seconds. Quaternions use XYZW.
import {Vector3,Quaternion} from "three";
const v = xyz => new Vector3(...xyz);
const q = xyzw => new Quaternion(...xyzw).normalize();
const unit = x => Math.min(1,Math.max(0,x));
const smooth = x => unit(x)**2*(3-2*unit(x));
const validate = (ok,msg) => { if(!ok) throw Error(msg); };
const valid = p => Array.isArray(p) && p.length===3 && p.every(Number.isFinite);

// P0: track is uniformly sampled. Weights are explicit segment mass proxies.
export function analyze(frames,hz,mass,events=[],limits={}) {
  const parts=Object.entries(mass);
  const total=parts.reduce((s,[,m])=>s+m,0);
  validate(frames.length>=3 && hz>0 && total>0 && parts.every(([,m])=>m>0),"Invalid sampling");
  const rows=frames.map((f,i)=>{
    const com=new Vector3();
    for(const [name,m] of parts){
      validate(valid(f[name]),"Missing segment "+name);
      com.addScaledVector(v(f[name]),m/total);
    }
    validate(valid(f.tip),"Missing tip");
    const speed=i?v(f.tip).distanceTo(v(frames[i-1].tip))*hz:0;
    const drift={};
    for(const [name,point] of Object.entries(f.plants??{})){
      validate(valid(point),"Invalid plant");
      let j=i;
      while(j>0 && frames[j-1].plants?.[name])j--;
      const d=v(point).sub(v(frames[j].plants[name]));
      drift[name]=1000*Math.hypot(d.x,d.z);
    }
    return {frame:i,ms:i*1000/hz,com:com.toArray(),speed,drift};
  });
  const issues=[];
  for(const [i,r] of rows.entries()){
    if(i>0 && i+1<rows.length){
      const second=(a,b,c)=>v(a).add(v(c)).addScaledVector(v(b),-2);
      const a=second(rows[i-1].com,r.com,rows[i+1].com).multiplyScalar(hz*hz);
      r.acceleration=a.toArray();
      r.netForceProxy=a.multiplyScalar(total).toArray();
      r.tipJump=second(frames[i-1].tip,frames[i].tip,frames[i+1].tip).length();
      if(r.tipJump>(limits.jump??.05))issues.push({i,reason:"tip discontinuity"});
    }
    if(Object.values(r.drift).some(x=>x>(limits.slipMM??2)))issues.push({i,reason:"foot slip"});
  }
  const peak=rows.reduce((a,b)=>a.speed>b.speed?a:b);
  const sheet=events.map(e=>{
    validate(Number.isInteger(e.frame)&&rows[e.frame],"Invalid authored event");
    return {...e,ms:rows[e.frame].ms,source:"authored"};
  });
  sheet.push({frame:peak.frame,ms:peak.ms,name:"tip speed peak",source:"measured"});
  return {rows,issues,sheet:sheet.sort((a,b)=>a.frame-b.frame)};
}

// Isolated spike correction for a sampled position channel. No event edits.
export function repairTrack(points,locked,threshold){
  validate(points.every(valid) && threshold>0,"Invalid trace");
  const out=points.map(p=>p.slice());
  for(let i=1;i<points.length-1;i++){
    if(locked.includes(i))continue;
    const [a,b,c]=points.slice(i-1,i+2).map(v);
    if(a.distanceTo(c)<threshold && b.distanceTo(a)>threshold && b.distanceTo(c)>threshold)
      out[i]=a.lerp(c,.5).toArray();
  }
  return out;
}

// Analytic two-link elbow or knee with an explicit pole and FK blend.
export function twoLink(root,target,pole,a,b){
  const p=v(root), axis=v(target).sub(p), distance=axis.length();
  validate(a>0 && b>0 && distance>1e-8,"Invalid reach");
  axis.normalize();
  const bend=v(pole).sub(p).projectOnPlane(axis);
  validate(bend.lengthSq()>1e-12,"Collinear pole");
  const d=Math.min(a+b,Math.max(1e-8,Math.abs(a-b),distance));
  const along=(d*d+a*a-b*b)/(2*d);
  const joint=p.clone().addScaledVector(axis,along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
  return {joint:joint.toArray(),end:p.addScaledVector(axis,d).toArray(),residual:Math.abs(distance-d)};
}

export const blendRotation=(fk,ik,weight)=>q(fk).slerp(q(ik),unit(weight)).toArray();

// Coupled position-based solver for a tree of shared joints including pelvis.
// link=[parent, child]. Pins stay fixed. Verify residuals before reconstructing rotations.
export function solveChains(rest,links,pins,goals,iterations=48){
  const p=rest.map(v), lengths=links.map(([a,b])=>p[a].distanceTo(p[b]));
  validate(lengths.every(l=>l>0) && iterations>0,"Zero bone or iterations");
  const fixed=new Set(pins);
  for(let pass=0;pass<iterations;pass++){
    for(const {index,point,weight=1} of goals)if(!fixed.has(index))
      p[index].lerp(v(point),unit(weight));
    for(const [i,[a,b]] of links.entries()){
      const d=p[b].clone().sub(p[a]), length=d.length();
      const free=Number(!fixed.has(a))+Number(!fixed.has(b));
      if(!free || length<1e-10)continue;
      d.multiplyScalar((length-lengths[i])/(length*free));
      if(!fixed.has(a))p[a].add(d);
      if(!fixed.has(b))p[b].sub(d);
    }
  }
  return {pose:p.map(x=>x.toArray()),errors:goals.map(g=>p[g.index].distanceTo(v(g.point))),
          lengthError:Math.max(...links.map(([a,b],i)=>Math.abs(p[a].distanceTo(p[b])-lengths[i])))};
}

// Author a rigid weapon arc around a moving grip. Exaggerate only the load.
export function attack({grip,direction,axis,length,windup,sweep,frames,load,hit,hz=60,gain=1}){
  const n=v(axis),dir=v(direction);
  validate(Number.isInteger(frames)&&0<load && load<hit && hit<frames && length>0 && hz>0 &&
           n.lengthSq()>0 && dir.lengthSq()>0,"Invalid arc");
  n.normalize();dir.normalize();
  return Array.from({length:frames},(_,i)=>{
    const angle=i<=load?windup*gain*smooth(i/load):i<=hit?
      windup*gain+(sweep-windup*gain)*((i-load)/(hit-load))**2:
      sweep+.25*(sweep-windup)*smooth((i-hit)/(frames-1-hit));
    const base=v(grip(i));
    return {t:i/hz,base:base.toArray(),tip:dir.clone().applyAxisAngle(n,angle).multiplyScalar(length).add(base).toArray()};
  });
}

export function speedPose(previous,current,stretch=.25){
  return {base:current.base.slice(),tip:v(current.tip).lerp(v(previous.tip),-unit(stretch)).toArray(),visualOnly:true};
}
export function warp(path,start,end,delta,maxDistance){
  validate(0<=start && start<end && end<path.length && maxDistance>=0,"Bad warp range");
  const d=v(delta).clampLength(0,maxDistance);
  return path.map((p,i)=>v(p).addScaledVector(d,smooth((i-start)/(end-start))).toArray());
}

export function stagePair(tip,receiver,camera,axis,radius){
  const a=v(tip), b=v(receiver), n=v(axis);
  validate(n.lengthSq()>0 && radius>=0,"Invalid staging");
  const subject=a.clone().lerp(b,.5);
  return {gap:a.distanceTo(b)-radius,aim:subject.toArray(),
          cameraSide:Math.sign(v(camera).sub(subject).dot(n.cross(new Vector3(0,1,0))))};
}

// Cubic camera rail plus two-actor framing. Supply safe margins through the FOV.
export function cameraRail(points,u,actor,receiver,radius,fov,aspect){
  validate(points.length===4 && points.every(valid) && radius>0 && fov>0 && fov<180 && aspect>0,
           "Invalid framing");
  const t=unit(u), s=1-t, [a,b,c,d]=points.map(v);
  const position=a.multiplyScalar(s**3).addScaledVector(b,3*s*s*t)
    .addScaledVector(c,3*t*t*s).addScaledVector(d,t**3);
  const aim=v(actor).lerp(v(receiver),.5);
  const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,aspect));
  const minDistance=(radius+v(actor).distanceTo(v(receiver))/2)/Math.sin(half);
  const offset=position.sub(aim);
  validate(offset.lengthSq()>1e-10,"Camera at target");
  return {aim:aim.toArray(),position:offset.setLength(Math.max(minDistance,offset.length())).add(aim).toArray()};
}

// Fixed-step damped point chain. Pass anchors every step, reset after discontinuities.
export function settle(points,previous,rest,anchor,dt,drag=.9,gravity=[0,-9.81,0]){
  validate(points.length===previous.length && rest.length===points.length-1 && dt>0 && dt<=1/30,"Bad fixed step");
  const out=[v(anchor)];
  for(let i=1;i<points.length;i++){
    const p=v(points[i]), next=p.clone().addScaledVector(p.clone().sub(v(previous[i])),unit(drag))
      .addScaledVector(v(gravity),dt*dt);
    const d=next.sub(out[i-1]);
    validate(d.lengthSq()>1e-12 && rest[i-1]>0,"Collapsed segment");
    out.push(out[i-1].clone().addScaledVector(d.normalize(),rest[i-1]));
  }
  return out.map(x=>x.toArray());
}

// Build a JSON-serializable feature database. Queries must share feature order and units.
export function database(entries){
  validate(entries.length>0 && entries[0].features.length>0,"Empty index");
  const n=entries[0].features.length;
  validate(entries.every(e=>e.features.length===n && e.features.every(Number.isFinite)),"Feature mismatch");
  const mean=entries[0].features.map((_,i)=>entries.reduce((s,e)=>s+e.features[i],0)/entries.length);
  const scale=mean.map((m,i)=>Math.sqrt(entries.reduce((s,e)=>s+(e.features[i]-m)**2,0)/entries.length)||1);
  return {mean,scale,entries};
}
export function match(db,query,allowed,weights){
  validate(query.length===db.mean.length && query.every(Number.isFinite),"Bad query");
  let best=null;
  for(const e of db.entries){
    if(!allowed(e))continue;
    const cost=query.reduce((s,x,i)=>s+((x-e.features[i])/db.scale[i])**2*(weights?.[i]??1),0);
    if(!best || cost<best.cost)best={entry:e,cost};
  }
  return best;
}

// Quaternion rest mapping: basis transforms source joint-local axes to destination axes.
export function retarget(src,srcRest,dstRest,basis){
  const delta=q(srcRest).invert().multiply(q(src));
  return q(dstRest).multiply(q(basis)).multiply(delta).multiply(q(basis).invert()).normalize().toArray();
}
export function applyLayer(joints,deltas,mask){
  for(const [name,weight] of Object.entries(mask))if(joints[name] && deltas[name])
    joints[name].quaternion.multiply(new Quaternion().slerp(q(deltas[name]),unit(weight))).normalize();
}
export function faceMix(neutral,layers){
  return neutral.map((base,i)=>unit(base+layers.reduce((s,l)=>s+(l.delta[i]??0)*l.weight,0)));
}

// Reduce linear positions or spherical rotations. Preserve authored frames as hard boundaries.
export function reduceKeys(values,tolerance,locks=[],rotation=false){
  const n=values.length;
  validate(n>=2 && tolerance>=0 && locks.every(i=>Number.isInteger(i)&&i>=0&&i<n),"Invalid keys");
  const keep=[...new Set([0,...locks,n-1])].sort((a,b)=>a-b), stack=keep.slice(1).map((b,i)=>[keep[i],b]);
  while(stack.length){
    const [a,b]=stack.pop();
    let worst=tolerance,mid=-1;
    for(let i=a+1;i<b;i++){
      const u=(i-a)/(b-a);
      const error=rotation?q(values[a]).slerp(q(values[b]),u).angleTo(q(values[i])):
        v(values[a]).lerp(v(values[b]),u).distanceTo(v(values[i]));
      if(error>worst){worst=error;mid=i;}
    }
    if(mid>=0){keep.push(mid);stack.push([a,mid],[mid,b]);}
  }
  return keep.sort((a,b)=>a-b);
}

// Only decimate cosmetic updates. Never skip the gameplay timeline or confirmed contacts.
export function updateBudget(pixels,active,elapsed){
  const rate=active||pixels>=400?60:pixels>=120?30:12;
  return {rate,updateCosmetics:elapsed>=1/rate,updateGameplay:true};
}
