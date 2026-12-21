import * as T from 'three'
import { cuts, distance } from './score.mjs'
import { sample } from '../hiyuki-lightning/score.mjs'

// A hollow suit of armour, articulated at the waist, knees, shoulders and elbows.
// Its fixed stance gives the blade a stable target even while the camera moves.
export function sentinel(scene) {
 const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
 }
 const shell=(color,roughness=.36,metalness=.44)=>new T.MeshStandardMaterial({
  color,roughness,metalness,flatShading:true,emissive:0xff480e
 })
 const dark=shell(0x201c35),steel=shell(0x514b61),bronze=shell(0x9c684e),fabric=shell(0x342140,.85,0)
 const eye=new T.MeshBasicMaterial({color:new T.Color(2,.17,.057)})
 const gem=new T.MeshBasicMaterial({color:new T.Color(.69,.097,1)})
 const body=group(scene,0,0,distance),base=group(body,0,.89),torso=group(base)
 const box=new T.BoxGeometry(),orb=new T.DodecahedronGeometry(.5)
 const part=(parent,geo,mat,x,y,z,sx,sy,sz,rz=0,rx=0)=>{
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.scale.set(sx,sy,sz)
  m.castShadow=true;parent.add(m)
  return m
 }
 const plate=(p,mat,...args)=>part(p,orb,mat,...args)
 const wedge=new T.ConeGeometry(.5,1,6)
 plate(base,dark,0,.03,0,.46,.36,.36)
 plate(torso,steel,0,.34,0,.69,.64,.46)
 plate(torso,dark,0,.41,-.089,.61,.46,.35)
 plate(torso,bronze,0,.34,-.249,.167,.254,.083)
 plate(torso,gem,0,.35,-.284,.089,.159,.052)
 plate(torso,bronze,0,.091,0,.54,.109,.451)
 const head=group(torso,0,.653,-.036)
 plate(head,dark,0,.11,0,.35,.413,.34)
 plate(head,steel,0,.18,0,.39,.319,.38)
 part(head,box,eye,0,.119,-.161,.25,.022,.03)
 part(head,wedge,bronze,0,.094,-.177,.087,.244,.052,Math.PI)
 const arms=[],legs=[]
 for(const side of [-1,1]){
  part(head,wedge,steel,side*.193,.304,.045,.123,.395,.15,-side*.43,.42)
  part(head,wedge,bronze,side*.166,.248,.021,.14,.143,.14,-side*.43,.42)
  const shoulder=group(torso,.348*side,.491)
  plate(shoulder,steel,0,-.02,0,.354,.321,.358)
  plate(shoulder,bronze,0,-.083,0,.367,.099,.369)
  part(shoulder,wedge,dark,.056*side,.113,0,.231,.364,.24,-side*.76)
  plate(shoulder,dark,0,-.22,0,.201,.435,.205)
  const elbow=group(shoulder,0,-.336)
  plate(elbow,steel,0,-.15,0,.219,.384,.221)
  plate(elbow,bronze,0,-.237,0,.216,.061,.219)
  plate(elbow,dark,0,-.348,0,.165,.199,.178)
  arms.push({shoulder,elbow,side})
  const thigh=group(base,side*.141,0,0)
  thigh.rotation.z=side*.145
  plate(thigh,dark,0,-.212,0,.25,.529,.25)
  plate(thigh,steel,side*.065,-.124,0,.244,.348,.33)
  const knee=group(thigh,0,-.427)
  plate(knee,steel,0,-.176,0,.227,.51,.219)
  plate(knee,bronze,0,-.033,-.092,.175,.19,.134)
  plate(knee,dark,0,-.376,-.052,.243,.191,.385)
  legs.push({thigh,knee,side})
  plate(torso,fabric,side*.198,-.051,.189,.27,1.20,.124,side*.17,-.25)
 }
 body.rotation.y=.34
 const bell=(t,w)=>Math.exp(-(t*t)/(w*w))
 return f=>{
  const [lean,spread,kneel]=sample([[0,-6,0,0],[137,-7,0,0],[145,26,21,.09],[155,11,13,.05],
    [185,-4,0,0],[192,-8,0,0],[218,0,11,.043],[249,6,14,.081],[255,31,39,.083],
    [270,13,27,.124],[285,-19,6,.19],[290,39,7,.43],[297,27,17,.39],[307,-24,0,.41],
    [327,-38,0,.37],[352,-29,1,.24],[373,-18,2,.081],[391,-5,0,0],[451,-6,0,0]],f)
  let recoil=0,sideHit=0
  cuts.forEach((h,i)=>{
   const a=bell(f-h-1,2.61)
   recoil+=a;sideHit+=a*(i%2?-1:1)
  })
  const rad=Math.PI/180
  const legAngle=Math.acos(1-kneel/.844)
  body.position.z=distance+sample([[0,0],[287,0],[292,.46],[302,.83],[314,.91],[451,.91]],f)[0]
  base.position.set(0,.89-kneel,0)
  torso.rotation.set(rad*(lean+recoil*19+Math.sin(f*.076)*1.4),sideHit*.42,sideHit*.238)
  head.rotation.x=rad*(lean*.41-2)+.18*recoil
  for(const {shoulder,elbow,side} of arms){
   shoulder.rotation.z=side*(.21+spread*rad+.24*recoil)
   shoulder.rotation.x=.17+side*.16+.56*kneel+recoil*.28
   elbow.rotation.x=.42+side*.19-.36*recoil
  }
  for(const {thigh,knee,side} of legs){
   thigh.rotation.x=legAngle+.119*side
   knee.rotation.x=-2*legAngle-.12
  }
  const fire=1.52*bell(f-144,3.1)+.13*recoil+1.18*bell(f-254,2.54)+
   1.07*T.MathUtils.smoothstep(f,296,310)*(1-T.MathUtils.smoothstep(f,326,345))
  for(const m of [dark,steel,fabric,bronze])m.emissiveIntensity=fire*(m===dark?.36:m===fabric?.12:m===steel?.85:1.5)
 }
}
