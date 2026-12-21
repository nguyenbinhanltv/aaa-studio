// Translate director's poses to the rig's local axes, preserving accumulated turns.
export function root(rows) {
 return rows.map(([f,x,z,h,bend,wind,turn,bank=0,flip=0])=>[f,z,h,wind*.38,wind*.62,bend,bank,x,turn,flip])
}
export function hands(rows) {
 return rows.map(([f,x,y,z,elev,az,roll=0,lx=.24,ly=-.19,lz=-.11])=>[f,x,y,z,elev,az,roll,lx,ly,lz])
}
export function chapters(name,code,frames) {
 const n=frames.at(-1)
 return [[name,0,n],...frames.slice(1).map((end,i)=>[code+String(i+1).padStart(2,'0'),frames[i],end])]
}
export function stanceKeys(rows) {
 return rows.map(([f,span,reach,u=0,v=0,r=1])=>[f,span,reach,u,Math.min(54,u*210),span*.95,-reach*r,v,Math.min(52,v*190)])
}
