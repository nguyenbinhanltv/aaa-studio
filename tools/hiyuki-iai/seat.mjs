import * as T from 'three'
// Two lacquered supports built to the seated costume and right shoe of wave_goodbye_01.
function pedestal(scene,x,z,r,h){
  const ink=0x121728,blue=0x253856,gold=0xbc9259
  function layer(y,depth,top,bottom,color){
    const m=new T.Mesh(new T.CylinderGeometry(top*r,bottom*r,depth,96),
      new T.MeshStandardMaterial({color,roughness:.92,metalness:0}))
    m.position.set(x,y+depth/2,z)
    scene.add(m)
  }
  layer(0,.024,.94,1,ink)
  layer(.024,.004,.93,.94,gold)
  layer(.028,.014,.81,.93,blue)
  layer(.042,h-.095,.85,.81,ink)
  layer(h-.053,.017,1,.85,blue)
  layer(h-.036,.004,1,1,gold)
  layer(h-.032,.024,1,1,blue)
  layer(h-.008,.008,.96,1,0x1a202f)
}

export function seat(scene){
  pedestal(scene,0,.04,.193,.423)
  pedestal(scene,-.098,.42,.124,.33135)
}
