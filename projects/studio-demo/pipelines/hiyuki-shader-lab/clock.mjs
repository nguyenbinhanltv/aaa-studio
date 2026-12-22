// The trials' windows on HIYUKI's take Hiyuki_Loi_Giang at 60 Hz (projects/studio-demo/content/characters/hiyuki-r1). [hit, relative start, relative end, comparison frame].
export const cases={
  trail:[91,-6,9,93], crystal:[91,0,22,98], dissolve:[91,0,24,101],
  vortex:[91,-30,0,79], impact:[231,0,18,236]
}

// Pure sampling. The caller owns the attack outcome and playback time.
// No flash or event can fire twice by reading the same pose again.
export function sample(id,frame,confirmed=true,cancelled=false){
  if(!Object.hasOwn(cases,id)||!Number.isFinite(frame))throw Error('Unknown trial or frame')
  const [hit,start,end]=cases[id]
  const age=(frame-hit-start)/(end-start)
  const attached=id==='trail'||id==='vortex'
  return {hit,age,visible:!cancelled&&age>0&&age<1&&(confirmed||attached)}
}
