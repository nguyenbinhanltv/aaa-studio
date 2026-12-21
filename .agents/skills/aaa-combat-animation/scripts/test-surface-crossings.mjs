import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Mesh,Ray,Vector3} from 'three'
import {surface,crossings} from './surface-crossings.mjs'

function build(points,index){
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points.flat(),3))
  if(index)geometry.setIndex(index)
  return surface(new Mesh(geometry))
}
function collect(a,b,eps){
  const out=[]
  crossings(a,b,(p,q,h)=>out.push([p.id,q.id,h.mm]),eps)
  return out
}
const base=[[0,0,0],[2,0,0],[0,2,0]]
const a=build(base,[0,1,2])
const b=build([[.5,-1,-1],[.5,3,-1],[.5,0,1]])
const len=collect(a,b)[0][2]
assert.ok(Math.abs(len-1500)<1e-6)
assert.equal(collect(b,a)[0][2],len)
const vertex=build([[.5,0,0],[.5,1,1],[.5,1,-1]])
assert.ok(Math.abs(collect(a,vertex)[0][2]-1000)<1e-6)
for(const tri of [base,[[0,0,0],[0,1,0],[0,1,1]],[[0,0,0],[1,1,1],[1,1,1]],
  [[0,0,0],[1,0,1],[0,1,1]],[[1,1,-1],[1,1,1],[2,2,0]]]){
  assert.deepEqual(collect(a,build(tri)),[])
}
assert.throws(()=>collect(a,a))
assert.throws(()=>collect(a,b,0))
b.mesh.position.x=10
b.mesh.updateMatrixWorld(true)
assert.deepEqual(collect(a,b.update()),[])
assert.throws(()=>build([[0,0,0],[1,0,0],[0,NaN,0]]))

// Independent finite-ray oracle on generic random triangles, both directions.
// This also exercises internal BVH nodes, refitting and reversed winding.
function oracle(u,v){
  const points=[]
  for(const [p,q] of [[u,v],[v,u]])for(let j=0;j<3;j++){
    const start=p[j],end=p[(j+1)%3]
    const ray=new Ray(start,end.clone().sub(start).normalize())
    const hit=ray.intersectTriangle(...q,false,new Vector3())
    if(hit&&start.distanceTo(hit)<start.distanceTo(end))points.push(hit)
  }
  return points.length===2?points[0].distanceTo(points[1])*1000:0
}
let seed=909
const rnd=()=>((seed=16807*seed%2147483647)/2147483647)
const random=()=>build(Array.from({length:120},()=>[rnd(),rnd(),rnd()]))
const s=random(),t=random()
for(const dx of [0,.35,2]){
  s.mesh.position.x=dx
  s.mesh.updateMatrixWorld(true)
  const hits=new Map(collect(s.update(),t,1e-12).map(([i,j,d])=>[i+':'+j,d]))
  for(const p of s.faces)for(const q of t.faces){
    const expected=oracle(p.p,q.p)
    assert.ok(Math.abs((hits.get(p.id+':'+q.id)??0)-expected)<1e-6)
  }
}
console.log('Surface crossings OK · proper cuts, exclusions, refit and 4800 ray comparisons')
