#!/usr/bin/env node
// A head and a body built by scripts, from the files of export.py to an assembled character in the workshop.
//
//   node pipelines/avatar/scripted/intake.mjs models CHARACTER FOLDER [head|body]   one mesh to remake, or the two meshes (what a `models` request ends with)
//   node pipelines/avatar/scripted/intake.mjs materials CHARACTER FOLDER   parts, texture groups, assembly and the head on
//                                                                          the body (what a `materials` request ends with)
//   node pipelines/avatar/scripted/intake.mjs joints CHARACTER FOLDER      the armature of the build as the bone layout
//
// CHARACTER is the id, the folder or its project.json; FOLDER is the output folder of export.py. No service is called.
// Parts are named by parts.json, never by eye: a part that cannot be found is an error.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {findBlender} from '../../../apps/api/avatar/server-jobs.mjs';
import {resolveCharacter} from '../../../apps/api/avatar/store/characters.mjs';
import {readProject} from '../../../apps/api/avatar/store/project-folder.mjs';
import {configAction,geometry} from '../tripo-project.mjs';
import {updateCharacter} from '../early-store.mjs';
import {identity} from '../../../packages/avatar/project.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),ZERO=[0,0,0];
const TOLERANCE=2e-4;
const ROLE={hair:'hair',head:'head',upper_body:'body',lower_body:'body'};

async function blender(file,args){
 const exe=await findBlender();if(!exe)throw Error('Blender is required. Set BLENDER to its executable.');
 await new Promise((resolve,reject)=>{
  const child=spawn(exe,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',path.join(here,file),'--',...args],{stdio:['ignore','pipe','pipe'],windowsHide:true});
  let text='';for(const s of [child.stdout,child.stderr])s.on('data',d=>{text=(text+d).slice(-4000);});
  child.once('error',reject);child.once('exit',c=>c?reject(Error(`${file} failed:\n${text}`)):resolve(text));
 });
}

export async function models(target,folder,{onlyPart}={}){
 if(onlyPart!==undefined&&!['head','body'].includes(onlyPart))throw Error('Choose head or body to remake one mesh.');
 const candidates=(onlyPart?[onlyPart]:['head','body']).map(source=>({source,fbx:source+'.fbx',orientation:ZERO}));
 await configAction(target,{action:'candidates',candidates},folder);
 return {action:'models',files:candidates.map(b=>b.fbx)};
}

// The workshop numbers the loose parts itself: find each one in parts.json by its box.
export function nameParts(components,parts){
 const left=new Set(parts.keys()),named=new Map(),missing=[];
 const off=(c,p)=>Math.max(...[0,1,2].flatMap(i=>[Math.abs(c.min[i]-p.min[i]),Math.abs(c.max[i]-p.max[i])]));
 for(const c of components){
  let best=-1,far=TOLERANCE;
  for(const i of left){if(parts[i].source!==c.source)continue;const d=off(c,parts[i]);if(d<far){far=d;best=i;}}
  if(best<0)missing.push(c.id);else{left.delete(best);named.set(c.id,parts[best]);}
 }
 if(missing.length||left.size)throw Error(`${missing.length} parts of the model are not in parts.json and ${left.size} of parts.json are not in the model; run export.py again and give the new head.fbx and body.fbx.`);
 return named;
}

export async function materials(target,folder,{sway={}}={}){
 const dir=resolveCharacter(target),work=path.join(dir,'work','scripted');await fs.mkdir(work,{recursive:true});
 await configAction(target,{action:'segmented',segmented:['head','body'].map(source=>({source,fbx:source+'.fbx',orientation:ZERO}))},folder);
 await geometry(target,'analyze');
 const {parts}=JSON.parse(await fs.readFile(path.join(folder,'parts.json'),'utf8'));
 const {components}=(await readProject(dir)).project.production,named=nameParts(components,parts);
 const of=f=>components.filter(c=>f(named.get(c.id))).map(c=>c.id);
 const textureGroups=['hair','head','upper_body','lower_body'].map(id=>({id,name:id,components:of(p=>p.group===id)}));
 const springGroups=[{id:'hair',name:'hair',kind:'hair',components:of(p=>p.group==='hair')},
  ...Object.entries(sway).filter(([id])=>id!=='hair').map(([id,s])=>({id,name:id,kind:s.kind,components:of(p=>s.parts.includes(p.name))}))].filter(g=>g.components.length);
 await configAction(target,{action:'classify',classification:{roles:Object.fromEntries(components.map(c=>[c.id,ROLE[named.get(c.id).group]])),textureGroups,springGroups}},folder);
 await fs.writeFile(path.join(work,'parts.json'),JSON.stringify(components.map(c=>({id:c.id,...named.get(c.id)})),null,1));
 await geometry(target,'prepare');
 const {project}=await readProject(dir),jobs=project.production.textureGroups.map(g=>({id:g.id,fbx:path.join(dir,g.prepared.path),png:path.resolve(folder,g.id+'.png'),out:path.join(work,g.id+'.fbx')}));
 await fs.writeFile(path.join(work,'textured.json'),JSON.stringify(jobs));await blender('textured.py',[path.join(work,'textured.json')]);
 await configAction(target,{action:'returns',returns:jobs.map(j=>({id:j.id,fbx:j.out,resources:[],rotation:ZERO}))},work);
 const {warnings}=await geometry(target,'assemble');
 return {action:'materials',parts:components.length,groups:Object.fromEntries(textureGroups.map(g=>[g.id,g.components.length])),warnings,placed:await place(target)};
}

// Head and body were built in one space, so the head goes back exactly where it was; the user can still change it.
export async function place(target){
 let head;
 await updateCharacter(target,p=>{
  const n=role=>p.assets.find(a=>a.role===role).normalization,b=n('body'),h=n('head_neutral'),zup=([x,y,z])=>[x,-z,y];
  const scale=b.scale/h.scale,ob=zup(b.offset),oh=zup(h.offset);
  // Going back to the candidates clears their fit. Registering just the head
  // leaves the existing body without the starting placement of a new candidate.
  p.placements.body??={...identity(),position:[0,0,.725]};
  head={position:p.placements.body.position.map((v,i)=>v+ob[i]-scale*oh[i]),rotation:ZERO,scale};
  p.placements.head=head;if(p.assets.some(a=>a.role==='hair'))p.placements.hair=structuredClone(head);
  return head;
 });
 return head;
}

export async function joints(target,folder){
 const {openCharacter}=await import('../late/blender.mjs'),{importBones}=await import('../late/rig.mjs');
 return importBones(await openCharacter(target),{fbx:path.resolve(folder,'joints.fbx'),orientation:ZERO});
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [command,target,folder,onlyPart]=process.argv.slice(2),run={models,materials,joints}[command];
 if(!run||!target||!folder){console.error('Usage: node pipelines/avatar/scripted/intake.mjs models|materials|joints CHARACTER FOLDER');process.exit(1);}
 let options={};try{options=JSON.parse(await fs.readFile(path.join(folder,'recipe.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 run(target,path.resolve(folder),command==='models'?{onlyPart}:options).then(r=>console.log(JSON.stringify(r)),e=>{console.error(e.message);process.exitCode=1;});
}
