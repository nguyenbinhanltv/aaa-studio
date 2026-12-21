// Independent depth check for the R1 suit. Screen triangles use interpolated
// NDC depth. No raycasting, camera translation inferred from the head.
import * as T from 'three'
import {sentinel} from '../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const data=name=>JSON.parse(readFileSync(join(process.argv[2],name+'.json'))).views
const views=data('review'),report=data('sightline')
const root=new T.Group(),animate=sentinel(root)
const v=a=>new T.Vector3().fromArray(a)
const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
let checks=0,mismatch=0
for(const key of ['anh-film','anh-wide'])for(const [i,line] of report[key].rows.entries()){
  const row=views[key].frames[i],p=row.points
  assert.equal(line.frame,row.frame)
  const P=new T.Matrix4().fromArray(row.projection).multiply(new T.Matrix4().fromArray(row.camera).invert())
  const origin=v(p.head.ndc).applyMatrix4(P.clone().invert()).sub(v(p.head.stage))
  animate(row.frame)
  root.updateMatrixWorld(true)
  const tris=[]
  root.traverseVisible(m=>{
    if(!m.isMesh)return
    assert.equal(m.material.side,T.FrontSide)
    const g=m.geometry,pts=[]
    for(let j=0;j<g.attributes.position.count;j++){
      const vertex=new T.Vector3().fromBufferAttribute(g.attributes.position,j).applyMatrix4(m.matrixWorld).add(origin).applyMatrix4(P)
      assert.ok(Math.abs(vertex.z)<1,'Depth clipping requires an explicit triangle clipper')
      pts.push(vertex)
    }
    for(let j=0;j<(g.index?.count??pts.length);j+=3){
      const [a,b,c]=[0,1,2].map(k=>pts[g.index?g.index.getX(j+k):j+k])
      const det=orient(a,b,c)
      if(det>0)tris.push({a,b,c,det})
    }
  })
  for(const [n1,n2,mask] of [['katana_gripR','tip',line.mask],['hips','head',line.landmarks.trunk.mask],
    ['upper_armL','upper_armR',line.landmarks.shoulders.mask],['upper_armR','katana_gripR',line.landmarks.arm.mask]]){
    for(let j=0;j<mask.length;j++){
      const q=v(p[n1].ndc).lerp(v(p[n2].ndc),(j+.5)/mask.length)
      const outside=Math.max(Math.abs(q.x),Math.abs(q.y))>1
      const shadow=tris.some(({a,b,c,det})=>{
        const x=orient(b,c,q),y=orient(c,a,q),z=det-x-y
        return x>=0&&y>=0&&z>=0&&x*a.z+y*b.z+z*c.z<det*q.z
      })
      checks++
      if(mask[j]!==(outside?'-':shadow?'#':'.'))mismatch++
    }
  }
}
console.log({checks,mismatch})
assert.equal(checks,2*63*4*128)
assert.equal(mismatch,0)
