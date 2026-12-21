// Register agent results or run the Blender geometry jobs on a character folder (2.0.0, ⑤).
//
//   node pipelines/avatar/tripo-project.mjs <character> analyze|prepare|assemble
//   node pipelines/avatar/tripo-project.mjs <character> overview   parts sheets for classifying by eye (work/overview/*.png)
//   node pipelines/avatar/tripo-project.mjs <character> CONFIG.json
//
// <character> is the id (c_xxxxxxxx), the folder or its project.json. CONFIG actions (paths resolve from CONFIG's folder):
//   classify    {"classification":{roles, textureGroups, springGroups}, "fragments":"nearest"}   with fragments:"nearest"
//               only the large parts are named; the tiny fragments analyze found follow their nearest large part
//               (within fragmentDistance, default 0.01; farther ones must be named)
//   references  {"references":[{"id":"lower_body","view":"front","png":"x.png"}]}   WebP/JPEG become PNG
//   returns     {"returns":[{"id":"hair","fbx":"hair.fbx","resources":[],"rotation":[0,0,0]}]}   local files
//   segmented   {"segmented":[{"source":"head","fbx":"head.fbx","orientation":[0,0,0]}]}         local files
//   candidates  {"candidates":[{"source":"head","fbx":"head.fbx","orientation":[0,0,0]}]}        local files (replace)
// Tripo MCP results come in through pipelines/avatar/tripo-receive.mjs instead; local files are the fallback when MCP is down
// (Studio's own FBX export uses orientation [0,0,0]). The Blender jobs run on a temporary .charakit of the folder,
// exactly as 1.1.x did, and the result is saved back into the folder as a new generation.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setClassification,productionPreflight,expandFragments} from '../../packages/avatar/production.mjs';
import {adoptCandidate,addReturn,addReference,addSegmented} from '../../packages/avatar/production-files.mjs';
import {findBlender} from '../../apps/api/avatar/server-jobs.mjs';
import {packProductionResult} from '../../apps/api/avatar/server-production.mjs';
import {resolveCharacter} from '../../apps/api/avatar/store/characters.mjs';
import {readProject,saveProject,kitBytes,readKit} from '../../apps/api/avatar/store/project-folder.mjs';
import {ensurePng} from './image-png.mjs';
import {updateCharacter,isMain} from './early-store.mjs';

import {script} from './layout.mjs';
async function blender(args){
 const executable=await findBlender();if(!executable)throw Error('Blender is required. Set BLENDER to its executable.');
 await new Promise((resolve,reject)=>{const child=spawn(executable,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',script('production.py'),'--',...args],{shell:false,windowsHide:true,stdio:['ignore','inherit','inherit']});const timer=setTimeout(()=>{child.kill();reject(Error('Blender timed out'));},600000);child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Blender failed: '+code));});});
}
async function measure(fbx,source,orientation){
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'charakit-measure-'));
 try{const out=path.join(temp,'m.json');await blender(['measure',fbx,source,out,...(orientation||[0,0,0]).map(String)]);return JSON.parse(await fs.readFile(out,'utf8'));}
 finally{await fs.rm(temp,{recursive:true,force:true});}
}

// analyze / prepare / assemble: Blender on a temporary kit of the folder, then the result back into the folder.
export async function geometry(target,action){
 const folder=resolveCharacter(target);
 const {project:p,stamp}=await readProject(folder);productionPreflight(p,action);
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'charakit-production-'));
 try{
  await fs.writeFile(path.join(temp,'input.charakit'),await kitBytes(folder));
  await blender([action,path.join(temp,'input.charakit'),temp]);
  const report=JSON.parse(await fs.readFile(path.join(temp,'result.json'),'utf8'));await packProductionResult(temp,report);
  // Smart UV limits, non-4K textures and tolerated UV restoration are warnings, not failures.
  const warnings=[...report.warnings||[],...(report.restoration||[]).flatMap(r=>(r.warnings||[]).map(w=>r.id+': '+w))];
  for(const w of warnings)console.error('WARNING '+w);
  const {project,files}=await readKit(await fs.readFile(path.join(temp,'result.charakit')));
  // The assembly Blend is kept as scratch for the rig step (1.1.x kept it beside the kit).
  if(action==='assemble'){const dir=path.join(folder,'work');await fs.mkdir(dir,{recursive:true});await fs.copyFile(path.join(temp,'assembly.blend'),path.join(dir,'assembly.blend'));}
  await saveProject(folder,project,files,{expected:stamp});
  const f=(report.components||[]).filter(c=>c.nearest);
  return {action,warnings,...(report.components?{components:report.components.length}:{}),...(f.length?{fragments:{count:f.length,farthest:Math.max(...f.map(c=>c.distance))}}:{})};
 }finally{
  const t=path.resolve(temp);if(path.dirname(t)===path.resolve(os.tmpdir())&&path.basename(t).startsWith('charakit-production-'))await fs.rm(t,{recursive:true,force:true});
 }
}

// Parts sheets for classifying by eye: front, left and back of the head and the body, large parts in their own colours
// with their numbers, fragments in grey; after classify also a set coloured by texture group. Written to work/overview/.
// Characters analyzed before fragments were recorded get their nearest large parts here.
export async function overview(target){
 const folder=resolveCharacter(target);
 const {project:p}=await readProject(folder);productionPreflight(p,'overview');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'charakit-production-'));
 try{
  await fs.writeFile(path.join(temp,'input.charakit'),await kitBytes(folder));
  await blender(['overview',path.join(temp,'input.charakit'),temp]);
  const result=JSON.parse(await fs.readFile(path.join(temp,'result.json'),'utf8')),dir=path.join(folder,'work','overview');
  await fs.rm(dir,{recursive:true,force:true});await fs.mkdir(dir,{recursive:true});
  for(const name of result.images)await fs.copyFile(path.join(temp,name),path.join(dir,name));
  let added=0;
  await updateCharacter(folder,q=>{added=0;for(const c of q.production.components){const n=result.nearest?.[c.id];if(n&&c.nearest===undefined){Object.assign(c,n);added++;}}return added?undefined:false;},{snapshot:false});
  return {action:'overview',images:result.images.map(n=>path.join(dir,n)),large:result.large,fragments:result.fragments,fragmentFaces:result.fragmentFaces,...(added?{nearestAdded:added}:{})};
 }finally{
  const t=path.resolve(temp);if(path.dirname(t)===path.resolve(os.tmpdir())&&path.basename(t).startsWith('charakit-production-'))await fs.rm(t,{recursive:true,force:true});
 }
}

export async function configAction(target,config,base){
 const resolve=name=>path.resolve(base,name);
 const model=async spec=>({name:path.basename(spec.fbx),data:new Uint8Array(await fs.readFile(resolve(spec.fbx))),resources:await Promise.all((spec.resources||[]).map(async name=>({name:path.basename(name),data:new Uint8Array(await fs.readFile(resolve(name)))})))});
 const action=config.action;
 // Measurements and conversions run before the folder is opened for writing.
 const measured=[];
 if(['candidates','segmented'].includes(action))for(const c of config[action]||[])measured.push(await measure(resolve(c.fbx),c.source,c.orientation));
 let refs=[];
 if(action==='references')refs=await ensurePng(await Promise.all((config.references||[]).map(async r=>({...r,filename:path.basename(r.png),bytes:new Uint8Array(await fs.readFile(resolve(r.png)))}))));
 if(!['classify','references','returns','segmented','candidates'].includes(action))throw Error('Unknown action: '+action);
 if(config.fragments!==undefined&&config.fragments!=='nearest')throw Error('fragments は "nearest" だけを指定できます。');
 const report={action};
 await updateCharacter(target,async(p,files)=>{
  if(action==='classify'){
   let classification=config.classification;
   if(config.fragments==='nearest'){
    const d=config.fragmentDistance??0.01,expanded=expandFragments(p,classification,{maxDistance:d});
    if(expanded.distant.length)throw Error(`${expanded.distant.length} fragments are farther than ${d} from a classified large part; name them in the classification: `+JSON.stringify(expanded.distant.slice(0,20)));
    classification=expanded.classification;report.fragmentsAssigned=expanded.assigned.length;
   }
   setClassification(p,classification);
  }
  else if(action==='candidates')for(const [i,c] of config.candidates.entries())await adoptCandidate(p,files,c.source,await model(c),measured[i],{name:c.name||(c.source==='head'?'頭':'体'),...(c.orientation?{orientation:c.orientation}:{})});
  else if(action==='segmented')for(const [i,c] of config.segmented.entries())await addSegmented(p,files,c.source,await model(c),measured[i],c.orientation?{orientation:c.orientation}:undefined);
  else if(action==='returns')for(const item of config.returns)await addReturn(p,files,item.id,await model(item),item.rotation||[0,0,0]);
  else if(action==='references')for(const r of refs)await addReference(p,files,r.id,r.view,r.filename,r.bytes);
 });
 return report;
}

async function run(){
 const [target,arg]=process.argv.slice(2);
 if(!target||!arg)throw Error('使い方: node pipelines/avatar/tripo-project.mjs <キャラクター> analyze|prepare|assemble|CONFIG.json');
 if(['analyze','prepare','assemble'].includes(arg)){console.log(JSON.stringify(await geometry(target,arg)));return;}
 if(arg==='overview'){console.log(JSON.stringify(await overview(target),null,1));return;}
 const file=path.resolve(arg),config=JSON.parse(await fs.readFile(file,'utf8'));
 console.log(JSON.stringify(await configAction(target,config,path.dirname(file))));
}
if(isMain(import.meta.url))run().catch(e=>{console.error(e.message);process.exitCode=1;});
