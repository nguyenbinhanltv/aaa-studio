import assert from 'node:assert/strict'
import * as T from 'three'
import {sightline} from './sightline.mjs'

const camera=new T.PerspectiveCamera(90,1,.1,100)
const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial())
const V=(x,z=-4)=>new T.Vector3(x,0,z)
const test=(options={})=>{
  plane.updateWorldMatrix(true,false)
  return sightline({camera,start:V(-2),end:V(2),width:800,height:800,blockers:[plane],...options})
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,[a,b])
plane.position.z=-2
close(test().blockedFraction,.5)
close(test().blockedPx,200)
close(test().clearPx,200)
close(test().lengthPx,400)
close(test({blockers:[]}).blockedPx,0)
// An object behind or coplanar with the segment cannot hide it.
for(const z of [-6,-4,-.05]){
  plane.position.z=z
  close(test().blockedPx,0)
}
plane.position.z=-2
plane.visible=false
close(test().blockedPx,0)
plane.visible=true
plane.layers.set(2)
close(test().blockedPx,0)
plane.layers.set(0)
const off=test({start:V(3),end:V(7)})
close(off.outsidePx,300)
close(off.clearPx,100)
assert.equal(test({start:V(5),end:V(7)}).blockedFraction,null)
assert.equal(test({start:V(0),end:V(0,-6)}).status,'end-on')
assert.equal(test({end:V(1,.2)}).status,'depth-clipped')
assert.throws(()=>test({samples:0}))
assert.throws(()=>test({start:V(2)}))
// Unequal endpoint depths: screen midpoint is at z=-3, not z=-4.
// A large plane at z=-3 hides exactly the farther half of the image segment.
plane.position.z=-3
plane.scale.setScalar(20)
const angled=test({start:V(-1,-2),end:V(3,-6)})
close(angled.blockedFraction,.5)
assert.equal(angled.states[31],'clear')
assert.equal(angled.states[32],'blocked')
plane.material.transparent=true
assert.throws(()=>test())
console.log('Sightline tests passed: depth, projection, clipping, blockers, invalid input')
