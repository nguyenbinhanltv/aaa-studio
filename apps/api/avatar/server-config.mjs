// The extracted donor is bundled for the weight transfer. A developer can point at another
// donor in local/config.json (or CHARAKIT_CONFIG): {"donor":{"blend","armature","meshes"}}.
import fs from 'node:fs/promises';
import path from 'node:path';
import {ROOT as root,ASSETS} from '../../../pipelines/avatar/layout.mjs';
const bundledDonor={donor_blend:path.join(ASSETS,'donor','weighted-body.blend'),donor_armature:'DonorRig',donor_meshes:['DonorBody_1','DonorBody_2']};
export async function localConfig(filename=process.env.CHARAKIT_CONFIG||path.join(root,'local/config.json')){
 let value;try{value=JSON.parse(await fs.readFile(filename,'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw Error('ローカル設定ファイルを確認してください。');}
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('ローカル設定ファイルを確認してください。');
 const resolve=p=>typeof p==='string'&&p?path.resolve(path.dirname(filename),p):null;
 const result={};
 if(value.donor){
  const d=value.donor;
  if(!resolve(d.blend)||typeof d.armature!=='string'||!d.armature||d.armature.length>=200||!Array.isArray(d.meshes)||!d.meshes.length||d.meshes.length>64||!d.meshes.every(n=>typeof n==='string'&&n.length>0&&n.length<200))throw Error('転送元の素体設定を確認してください。');
  result.donor={donor_blend:resolve(d.blend),donor_armature:d.armature,donor_meshes:d.meshes};
 }
 return result;
}

export async function weightDonor(){
 const {donor}=await localConfig();
 const selected=donor||bundledDonor;
 try{if(!(await fs.stat(selected.donor_blend)).isFile())throw Error();}catch{throw Error(donor?'転送元の素体ファイルが見つかりません。ローカル設定を確認してください。':'同梱素体が見つかりません。packages/avatar/assets/donor/weighted-body.blend を確認してください。');}
 return selected;
}
