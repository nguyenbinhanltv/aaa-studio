// Offline strict surface crossings. Coordinates in metres, triangle IDs in index order.
import {Box3, Vector3} from 'three'
import assert from 'node:assert/strict'

function tree(faces){
  const bounds=new Box3()
  for(const f of faces)bounds.union(f.bounds)
  if(faces.length<=6)return {bounds,faces}
  const axis=bounds.getSize(new Vector3()).toArray()
  const k=['x','y','z'][axis.indexOf(Math.max(...axis))]
  const mid=f=>f.bounds.min[k]+f.bounds.max[k]
  faces.sort((a,b)=>mid(a)-mid(b))
  const n=faces.length>>1
  return {bounds,left:tree(faces.slice(0,n)),right:tree(faces.slice(n))}
}

function refit(t){
  if(t.faces){
    t.bounds.makeEmpty()
    for(const f of t.faces)t.bounds.union(f.bounds)
  }else t.bounds.copy(refit(t.left)).union(refit(t.right))
  return t.bounds
}

// Call after scene.updateMatrixWorld(true). getVertexPosition includes morphs and skinning.
// Assumes all triangles participate. Supply a filtered mesh for hidden draw groups.
export function surface(mesh){
  const {index,attributes:{position}}=mesh.geometry
  const count=index?index.count:position.count
  assert.ok(count>0&&count%3===0,'Complete triangles required')
  const points=Array.from({length:position.count},()=>new Vector3())
  const faces=Array.from({length:count/3},(_,id)=>{
    const ids=[0,1,2].map(i=>index?index.getX(3*id+i):3*id+i)
    assert.ok(ids.every(i=>points[i]),'Invalid vertex index')
    return {id,ids,p:ids.map(i=>points[i]),bounds:new Box3()}
  })
  const s={mesh,points,faces,update(){
    for(let i=0;i<points.length;i++){
      const p=mesh.getVertexPosition(i,points[i]).applyMatrix4(mesh.matrixWorld)
      assert.ok(Number.isFinite(p.x+p.y+p.z),'Invalid world position')
    }
    for(const f of faces)f.bounds.setFromPoints(f.p)
    if(s.root)refit(s.root)
    else s.root=tree(faces.slice())
    return s
  }}
  return s.update()
}

// Slice triangle a by the plane of b. Require vertices strictly on both sides.
// Use signed distances, so epsilon is independent of triangle area.
function slice([p,q,r],[u,v,w],eps){
  const n=new Vector3().subVectors(v,u).cross(new Vector3().subVectors(w,u)).normalize()
  const d=n.dot(u)
  const x=n.dot(p)-d,y=n.dot(q)-d,z=n.dot(r)-d
  if(Math.min(x,y,z)>=-eps||Math.max(x,y,z)<=eps)return null
  const ends=(a,b,c,i,j,k)=>[a.clone().lerp(b,i/(i-j)),a.clone().lerp(c,i/(i-k))]
  if((x>0)!==(y>0)&&(x>0)!==(z>0))return ends(p,q,r,x,y,z)
  if((y>0)!==(z>0)&&(y>0)!==(x>0))return ends(q,r,p,y,z,x)
  return ends(r,p,q,z,x,y)
}

function segment(a,b,eps){
  const x=slice(a,b,eps)
  if(!x)return
  const y=slice(b,a,eps)
  if(!y)return
  const axis=x[1].sub(x[0]),len=axis.length()
  if(len<=eps)return
  axis.divideScalar(len)
  const i=y[0].sub(x[0]).dot(axis),j=y[1].sub(x[0]).dot(axis)
  const lo=Math.max(0,Math.min(i,j)),hi=Math.min(len,Math.max(i,j))
  if(hi-lo<=eps)return
  return {from:x[0].clone().addScaledVector(axis,lo),to:x[0].clone().addScaledVector(axis,hi),mm:(hi-lo)*1000}
}

export function crossings(a,b,visit,epsilon=1e-7){
  assert.ok(a.mesh!==b.mesh&&Number.isFinite(epsilon)&&epsilon>0,'Distinct meshes and positive tolerance required')
  function walk(x,y){
    if(!x.bounds.intersectsBox(y.bounds))return
    if(!x.faces){
      walk(x.left,y)
      walk(x.right,y)
    }else if(!y.faces){
      walk(x,y.left)
      walk(x,y.right)
    }else for(const p of x.faces)for(const q of y.faces){
      if(!p.bounds.intersectsBox(q.bounds))continue
      const hit=segment(p.p,q.p,epsilon)
      if(hit)visit(p,q,hit)
    }
  }
  walk(a.root,b.root)
}
