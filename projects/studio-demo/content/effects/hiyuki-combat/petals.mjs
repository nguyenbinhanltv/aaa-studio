import * as T from 'three'

// Split-tip petals in blade space. Rebuild from clip age, including on reverse seeks.
export function petals(parent) {
  const geo = new T.BufferGeometry()
  const xyz = [], colors = [], indices = []
  for (let i=0; i<=12; i++) {
    const u=i/12, w=Math.pow(Math.sin(u*Math.PI),.62)*(.19+.23*u)
    for (let j=-1;j<=1;j++) {
      xyz.push(w*j, u-.4-(j===0?.12*u**8:0), .16*u*u-.11*w*Math.abs(j))
      const c=new T.Color(0xff548c).lerp(new T.Color(0xfffaff),u*u*.84)
      colors.push(c.r,c.g,c.b)
    }
    const a=i*3
    if(i<12)for(let k=a;k<a+2;k++)indices.push(k,k+1,k+3,k+1,k+4,k+3)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh = new T.InstancedMesh(geo,new T.MeshBasicMaterial({
    side:T.DoubleSide,vertexColors:true,transparent:true,forceSinglePass:true,depthWrite:false
  }),12)
  mesh.name='HIYUKI_TuyetMai'
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=6
  parent.add(mesh)
  const obj=new T.Object3D(), side=new T.Vector3(), cross=new T.Vector3(), axis=new T.Vector3()
  return (origin,dir,age,size=1)=>{
    mesh.visible=age>=0 && age<25
    if(!mesh.visible)return
    axis.copy(dir).normalize()
    side.set(0,1,0)
    if(Math.abs(axis.y)>.91)side.set(1,0,0)
    side.cross(axis).normalize()
    cross.crossVectors(side,axis)
    mesh.material.opacity=.95*(1-T.MathUtils.smoothstep(age,9,25))
    for(let i=0;i<mesh.count;i++){
      const phase=i*2.39996, t=Math.max(0,age-i%4)/60, drag=1-Math.exp(-6*t)
      const radius=drag*(.16+.085*(i%6))*size
      obj.position.copy(origin).addScaledVector(axis,radius*(i%3-.6))
        .addScaledVector(side,radius*Math.cos(phase)).addScaledVector(cross,radius*Math.sin(phase))
      obj.position.y+=size*(.76*t-2.3*t*t)
      obj.rotation.set(phase+t*11,phase*.5-t*8,phase+t*3)
      obj.scale.setScalar(size*(.032+.013*(i%4))*Math.min(1,t*45))
      obj.updateMatrix()
      mesh.setMatrixAt(i,obj.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}
