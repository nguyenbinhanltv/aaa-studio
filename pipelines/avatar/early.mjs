#!/usr/bin/env node
// ⑤ What the agent needs from a character for the early steps, in one read (no unpacking, absolute paths).
//
//   node pipelines/avatar/early.mjs info <character>
//   node pipelines/avatar/early.mjs place <character> [--chin Y --head-chin Y [--top Y] [--shoulder Y] [--feet Y]]
//        the rough proportions at the end of materials (pipelines/avatar/early-place.mjs): without --chin it only measures
//
// <character> is the id (c_xxxxxxxx), the folder or its project.json. Prints JSON: the source picture, 残したい特徴,
// the 8 images, the marks and their notes (with an overlay PNG per marked image when the screen made one), the
// three-view guides, and the production state (candidates, segmentation, parts, texture groups) with the Tripo
// idempotency key prefix. Nothing is written.
import fs from 'node:fs';
import path from 'node:path';
import {resolveCharacter,rootOf} from '../../apps/api/avatar/store/characters.mjs';
import {readProject,fileIn} from '../../apps/api/avatar/store/project-folder.mjs';
import {readSettings} from '../../apps/api/avatar/store/settings.mjs';
import {IMAGE_KEYS,slotOf,marksOf} from '../../packages/avatar/steps/early-data.mjs';
import {keyPrefix,idOf,isMain} from './early-store.mjs';

/** The picture of an image with the user's marks, among a character's files. */
export const overlayName=key=>`work/marks/${key}.png`;

export async function earlyInfo(target,{root}={}){
 const folder=resolveCharacter(target,root),{project:p}=await readProject(folder);
 const abs=rel=>rel?fileIn(folder,rel):null,l=p.imageLibrary||{slots:{},versions:[]};
 let settings={};try{const s=await readSettings(root??rootOf(folder));settings={agent:s.agent,imageMode:s.imageMode};}catch{}
 const images=IMAGE_KEYS.map(key=>{const v=l.versions.find(v=>v.id===l.slots[slotOf(key)]?.adopted);return {key,slot:slotOf(key),file:abs(v?.path),sha256:v?.sha256||null,width:v?.width||null,height:v?.height||null};});
 const m=marksOf(p),number=new Map(m.items.map((n,i)=>[n.id,i+1]));
 const marks=m.items.map(n=>({number:number.get(n.id),image:n.key,type:n.type,color:n.color,points:n.points,note:n.note}));
 const overlays=Object.fromEntries([...new Set(m.items.filter(n=>n.type!=='whole').map(n=>n.key))].map(k=>[k,fileIn(folder,overlayName(k))]).filter(([,f])=>fs.existsSync(f)));
 const w=p.production,model=d=>d?{id:d.id,file:abs(d.path),...(d.orientation?{orientation:d.orientation}:{}),...(d.tripo?{tripo:d.tripo}:{})}:null;
 return {
  id:idOf(folder),name:p.name,folder,keyPrefix:keyPrefix(folder),settings,
  source:abs(p.sourceImage),features:p.app?.features||'',
  images,marks,redo:m.items.filter(n=>n.type==='whole').map(n=>n.key),overlays,
  threeViews:Object.fromEntries(Object.entries(p.threeViews?.views||{}).map(([k,v])=>[k,abs(v.path)])),
  production:w?{
   phase:w.phase,settings:w.settings,
   candidates:Object.fromEntries(['head','body'].map(s=>[s,w.candidates[s].map(model)])),selected:w.selected,
   segmented:Object.fromEntries(['head','body'].map(s=>[s,model(w.segmented?.[s])])),
   inventory:abs(w.inventory?.path),components:w.components,
   overview:(()=>{const dir=path.join(folder,'work','overview');try{return fs.readdirSync(dir).filter(n=>n.endsWith('.png')).sort().map(n=>path.join(dir,n));}catch{return [];}})(),
   textureGroups:w.textureGroups.map(g=>({id:g.id,name:g.name,components:g.components,prepared:abs(g.prepared?.path),
    guides:Object.fromEntries(Object.entries(g.guides||{}).map(([k,d])=>[k,abs(d.path)])),references:Object.fromEntries(Object.entries(g.references||{}).map(([k,d])=>[k,abs(d.path)])),
    returned:abs(g.returned?.path),...(g.returned?.tripo?{tripo:g.returned.tripo}:{})})),
   springGroups:w.springGroups
  }:null,
  assembled:p.assets.filter(a=>['body','head_neutral','hair'].includes(a.role)).map(a=>({role:a.role,file:abs(a.path)})),
  placements:p.placements
 };
}

async function main(){
 const [command,target,...rest]=process.argv.slice(2);
 if(command==='info'&&target)return console.log(JSON.stringify(await earlyInfo(target),null,1));
 if(command==='place'&&target){const {place,parsePlaceArgs}=await import('./early-place.mjs');return console.log(JSON.stringify(await place(target,parsePlaceArgs(rest)),null,1));}
 throw Error('使い方: node pipelines/avatar/early.mjs info <キャラクター> / node pipelines/avatar/early.mjs place <キャラクター> [--chin 行 --head-chin 行 [--top 行] [--shoulder 行] [--feet 行]]');
}
if(isMain(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
