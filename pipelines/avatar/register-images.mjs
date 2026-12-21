#!/usr/bin/env node
// ⑤ Register the agent's images into a character folder: the 8 views and the three-view guides.
//
//   node pipelines/avatar/register-images.mjs <character> CONFIG.json
//   {"images":[{"key":"head-front","file":"head-front.png","prompt":"..."}],
//    "threeViews":[{"view":"front","file":"front.png","prompt":"..."}]}
//
// <character> is the id (c_xxxxxxxx), the folder or its project.json. Paths in CONFIG resolve from its folder.
// key is head-front … body-back (head/front/neutral is accepted too). WebP and JPEG (Tripo Studio saves WebP named
// .png) are re-encoded as PNG with the same pixels; backgrounds stay. A new image replaces the slot's image and ends
// the marks on it. The previous state stays as the previous generation (project.prev.json).
import fs from 'node:fs/promises';
import path from 'node:path';
import {sha256} from '../../packages/avatar/project.mjs';
import {replaceImage} from '../../packages/avatar/image-package.mjs';
import {readImageMetadata,withImagePrompt} from '../../packages/avatar/image-metadata.mjs';
import {importThreeViews} from '../../packages/avatar/three-view-import.mjs';
import {THREE_VIEWS} from '../../packages/avatar/three-view-data.mjs';
import {ensurePng} from './image-png.mjs';
import {imageKey,slotOf,dropMarks} from '../../packages/avatar/steps/early-data.mjs';
import {updateCharacter,isMain} from './early-store.mjs';

export async function readConfig(file){
 const config=JSON.parse(await fs.readFile(file,'utf8')),base=path.dirname(path.resolve(file));
 const images=[],views=[],keys=new Set(),seen=new Set();
 for(const item of config.images||[]){
  const key=imageKey(item?.key??item?.slot);if(!key)throw Error('画像の向きが不正です: '+(item?.key??item?.slot)+'（head-front … body-back）');
  if(keys.has(key))throw Error('同じ画像が重複しています: '+key);keys.add(key);
  const file=path.resolve(base,item.file);images.push({key,filename:path.basename(file),bytes:new Uint8Array(await fs.readFile(file)),prompt:item.prompt});
 }
 for(const item of config.threeViews||[]){
  if(!THREE_VIEWS.includes(item?.view)||seen.has(item.view))throw Error('三面図の向きが不正か重複しています: '+item?.view+'（front / side / back）');seen.add(item.view);
  const file=path.resolve(base,item.file);views.push({view:item.view,filename:path.basename(file),bytes:new Uint8Array(await fs.readFile(file)),prompt:item.prompt});
 }
 if(!images.length&&!views.length)throw Error('登録する画像がありません（images / threeViews）。');
 return {images,views};
}

export async function registerImages(target,{images=[],views=[]},{convert,root}={}){
 await ensurePng([...images,...views],convert?{convert}:{});
 const result={images:[],threeViews:0,marksCleared:0};
 await updateCharacter(target,async(p,files)=>{
  result.images=[];
  for(const item of images){
   const raw=item.bytes,prompt=item.prompt??readImageMetadata(raw)?.prompt??null,bytes=withImagePrompt(raw,prompt);
   const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),id=crypto.randomUUID(),dest=`images/${id}.png`;
   const v={id,slot:slotOf(item.key),path:dest,mime:'image/png',width:view.getUint32(16),height:view.getUint32(20),sha256:await sha256(bytes),filename:item.filename,
    createdAt:new Date().toISOString(),method:'image_gen',prompt,note:'',references:[]};
   files.set(dest,bytes);replaceImage(p,v);result.images.push({key:item.key,path:dest,width:v.width,height:v.height,...(item.convertedFrom?{convertedFrom:item.convertedFrom}:{})});
  }
  result.threeViews=views.length?await importThreeViews(p,files,views.map(v=>({...v}))):0;
  result.marksCleared=dropMarks(p,images.map(i=>i.key));
 },{root});
 return result;
}

async function main(){
 const [target,config]=process.argv.slice(2);
 if(!target||!config)throw Error('使い方: node pipelines/avatar/register-images.mjs <キャラクター> CONFIG.json');
 console.log(JSON.stringify(await registerImages(target,await readConfig(config)),null,1));
}
if(isMain(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
