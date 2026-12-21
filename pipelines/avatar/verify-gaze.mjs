// 視線 (the user's decision of 2026-12-05): does the exported VRM turn its eyes?
// Loads the VRM as the app does (three-vrm), looks all the way to one side and up, and
// reports how far each eye bone turned and how many vertices follow the eye bones.
// The look of it is the user's call; finishVRM only turns a failure into a warning.
import './verify-springs.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectPreviewGLTF} from '../../packages/avatar/preview-gltf.mjs';

export async function verifyGaze(bytes){
 const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),j=inspectPreviewGLTF(data,'vrm');
 const look=j.extensions?.VRMC_vrm?.lookAt;
 if(look?.type!=='bone')throw Error('VRM の視線が骨の型になっていません。');
 const THREE=await import('three'),{PreviewAvatar}=await import('../../packages/avatar/preview-avatar.mjs'),{geometryOnly}=await import('../../packages/avatar/spring-physics.mjs');
 const a=new PreviewAvatar({scene:new THREE.Scene()});a.setActive(true);
 try{
  await a.loadVRM(new File([geometryOnly(bytes,j)],'gaze.vrm'));a.setPhysics(false);
  const vrm=a.vrm,h=vrm.humanoid,eyes={left:h.getRawBoneNode('leftEye'),right:h.getRawBoneNode('rightEye')};
  if(!eyes.left||!eyes.right||!vrm.lookAt)throw Error('VRM に目の骨がありません。');
  const q=n=>n.getWorldQuaternion(new THREE.Quaternion());
  const turn=(yaw,pitch)=>{vrm.lookAt.autoUpdate=false;vrm.lookAt.yaw=0;vrm.lookAt.pitch=0;vrm.update(0);const r={left:q(eyes.left),right:q(eyes.right)};
   vrm.lookAt.yaw=yaw;vrm.lookAt.pitch=pitch;vrm.update(0);const out={left:+THREE.MathUtils.radToDeg(r.left.angleTo(q(eyes.left))).toFixed(2),right:+THREE.MathUtils.radToDeg(r.right.angleTo(q(eyes.right))).toFixed(2)};
   vrm.lookAt.yaw=0;vrm.lookAt.pitch=0;vrm.update(0);return out;};
  const report={toCharacterLeft:turn(90,0),toCharacterRight:turn(-90,0),up:turn(0,90),down:turn(0,-90),pupilVertices:0};
  for(const mesh of a.model.getObjectsByProperty('isSkinnedMesh',true)){
   const bones=mesh.skeleton.bones,ids=[bones.indexOf(eyes.left),bones.indexOf(eyes.right)].filter(i=>i>=0);if(!ids.length)continue;
   const index=mesh.geometry.attributes.skinIndex,weight=mesh.geometry.attributes.skinWeight;
   for(let v=0;v<index.count;v++){let w=0;for(let k=0;k<index.itemSize;k++)if(ids.includes(index.getComponent(v,k)))w+=weight.getComponent(v,k);if(w>.5)report.pupilVertices++;}
  }
  if(!report.pupilVertices)throw Error('目の骨に付いた頂点（瞳）がありません。');
  if(Object.values(report).some(r=>typeof r==='object'&&(r.left<=0.5||r.right<=0.5)))throw Error('視線を動かしても目の骨が回りません。');
  return report;
 }finally{a.dispose();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {loadThree}=await import('./tripo-receive.mjs');await loadThree();
 console.log(JSON.stringify(await verifyGaze(new Uint8Array(await fs.readFile(process.argv[2]))),null,1));
}
