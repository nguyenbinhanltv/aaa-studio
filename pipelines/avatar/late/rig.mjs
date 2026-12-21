// The rigging step on the character folder (⑥): the placed head and body for Tripo, the
// returned bone layout, the body weight transfer, and the rig with its swaying parts and the
// review VRM. The methods are main's (export-rig.py, roundtrip importTripoBones,
// transfer-weights.py with the bundled donor, spring-setup.py audit, export-review.py);
// only the plumbing around them is new: the folder store instead of .charakit round trips,
// one Blender start for the review VRM and the spring audit, and checks that stop only
// what would break the next step (the rest become warnings).
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {saveProject} from '../../../apps/api/avatar/store/project-folder.mjs';
import {digest} from '../../../apps/api/avatar/store/atomic.mjs';
import {checkFBX,identity} from '../../../packages/avatar/project.mjs';
import {workflow} from '../../../packages/avatar/workflow.mjs';
import {TRIPO_MCP_ORIENTATION} from '../../../packages/avatar/production.mjs';
import {transferPreflight} from '../../../packages/avatar/weight-plan.mjs';
import {registerSourceBlend} from '../../../packages/avatar/source-blend.mjs';
import {registerReviewVRM} from '../../../packages/avatar/review-vrm.mjs';
import {weightDonor} from '../../../apps/api/avatar/server-config.mjs';
import {currentExpressionIntegration,expressionModelStamp} from '../../../packages/avatar/expression-authoring.mjs';
import {sourceForReview} from '../source-blend.mjs';
import {runBlender,background,kitScript,workDir,fresh,rel,withThree} from './blender.mjs';

import {resetForRig} from './undo.mjs';
export {resetForRig};

// 1. The placed head and body (no hair) as one FBX for Tripo. export-rig.py bakes the
// head, body and hair placements of the proportion step (project.placements) into it.
export async function exportForTripo({project:p,stamp,folder}){
 if(resetForRig(p))({stamp}=await saveProject(folder,p,null,{expected:stamp}));
 const out=await fresh(path.join(await workDir(folder,'rig'),'head-body.fbx'));
 await fs.rm(path.join(path.dirname(out),'head-body.json'),{force:true});
 await runBlender(background(kitScript('scripts','export-rig.py'),[folder,out]),{timeout:180000,label:'Tripo 用の書き出し'});
 const report=JSON.parse(await fs.readFile(out.replace(/\.fbx$/,'.json'),'utf8'));
 return {fbx:out,meshes:report.meshes,next:`node pipelines/avatar/tripo-upload.mjs --plan "${out}"`};
}

// 2. The bone layout from Tripo's rigged return. Only the bone positions are used; the
// returned mesh and weights never replace the textured parts.
export async function importBones({project:p,files,stamp,folder},{fbx,orientation}={}){
 const {importTripoBones}=await withThree(),{rigBoneSummary}=await import('../../../packages/avatar/rig-review.mjs');
 const file=fbx?path.resolve(fbx):path.join(folder,'work','tripo','rig.fbx')   /* ⑤ tripo-receive keeps downloads in work/tripo/ */;
 const bytes=new Uint8Array(await fs.readFile(file));
 if(p.mode!=='parts'){resetForRig(p);}
 const guide=await importTripoBones(p,files,bytes,{ignoreSourceTextures:true,orientation:orientation||[...TRIPO_MCP_ORIENTATION]});
 await saveProject(folder,p,null,{expected:stamp});
 return {...rigBoneSummary(guide),fbx:file};
}

// 3. The bundled donor fitted to the bones, the body weights transferred, hands and fingers
// weighted and the rest pose levelled (main's method, unchanged), with the user's 2.0.0
// decisions on the hands (body_finish.py): automatic workarounds when Blender cannot solve a
// hand (handWeights, one line for the user) and the VRM rest pose of the hands (handRest).
// Saves weighted.blend in work/ and registers the weighted FBX.
export async function transferWeights({project:p,files,stamp,folder}){
 const springObjects=transferPreflight(p);
 const donor=await weightDonor(),dir=await workDir(folder,'rig','weights-'+Date.now().toString(36));
 const config=path.join(dir,'job.json');
 await fs.writeFile(config,JSON.stringify({donor,project:folder}));
 await runBlender(background(kitScript('scripts','transfer-weights.py'),[config]),{timeout:900000,label:'ウェイトの転送',log:path.join(dir,'blender.log')});
 const report=JSON.parse(await fs.readFile(path.join(dir,'result.json'),'utf8'));
 const fbx=path.join(dir,'weighted-review.fbx'),blend=path.join(dir,'weighted.blend');
 const bytes=new Uint8Array(await fs.readFile(fbx));checkFBX(bytes);
 const modelPath='assets/'+randomUUID()+'/weighted-review.fbx';
 files.setFile(modelPath,fbx,{sha256:digest(bytes)});
 p.assets.push({role:'assembled',path:modelPath,filename:'weighted-review.fbx',sha256:digest(bytes),resources:[]});
 p.updatedModel={path:modelPath,at:new Date().toISOString(),previous:p.updatedModel?.path||null};p.mode='assembled';p.placements.assembled=identity();
 const w=workflow(p);w.phase='weighted';w.attachHair=true;w.boneMap={};delete w.returnAlignment;
 const data=Buffer.from(JSON.stringify(report,null,2)),doc='documents/'+randomUUID()+'-weight-transfer.json';
 files.set(doc,data);p.documents.push({path:doc,filename:'weight-transfer.json',sha256:digest(data)});
 await saveProject(folder,p,files,{expected:stamp});
 // The springs start from the weighted rig: work/character.blend is the agent's working file.
 const work=path.join(folder,'work','character.blend');
 await fs.copyFile(blend,path.join(folder,'work','weighted.blend'));await fs.copyFile(blend,work);
 const finishing=report.bodyFinishing||{};
 return {blend:work,springObjects,handWeights:handWeightsLine(finishing.autoWeights),handRest:handRestLine(finishing.handRest),
  warnings:report.warnings||[],bodyFinishing:finishing,pendingSpringObjects:report.pendingSpringObjects};
}

// One line for the user when a hand needed an automatic workaround (body_finish.py
// HAND_ATTEMPTS); null when both hands were solved the usual way.
const HAND_SIDE={left:'左手',right:'右手'};
export function handWeightsLine(auto){
 const used=Object.entries(auto?.attempts||{}).filter(([,a])=>a!=='plain');
 if(!used.length)return null;
 const said=used.map(([side,attempt])=>{
  const n=auto.filled?.[side]?.vertices||0,fill=`計算できない小さな部分 ${n} 頂点は近くの指・手のウェイトで補完`;
  const how={scaled:'拡大して計算し直し','scaled+nearest':'拡大して計算し直し、'+fill,'plain+nearest':fill}[attempt]||attempt;
  return `${HAND_SIDE[side]||side}：${how}`;
 });
 return `手の自動ウェイトは通常の計算で通らなかったため、自動の回避策で塗りました（${said.join('／')}）。`;
}
const handRestLine=r=>r?.applied?`手を VRM の推奨のレストポーズにしました（指をそろえて水平、親指は前へ45度。最大 ${r.maxTurnDeg} 度動かしました）。`:null;

// 4. The saved rig with its swaying parts: registered with the Blend it came from, then
// exported once to the review VRM. One Blender start exports the VRM (and the FBX when the
// agent did not make one) and audits the spring plan of the same saved Blend. The spring
// coverage and motion checks are reported as warnings: the look is the user's to judge.
export async function finishRig({project:p,files,stamp,folder},{blend,fbx}={}){
 const source=path.resolve(folder,blend||'work/character.blend');
 // A free edit starts from the avatar with its expressions on the body: they stay registered.
 const carried=currentExpressionIntegration(p);
 const before=await fs.readFile(source),blendHash=digest(before);
 const dir=await workDir(folder,'rig','review-'+Date.now().toString(36));
 const vrm=path.join(dir,'review.vrm'),audit=path.join(dir,'audit.json'),madeFbx=fbx?null:path.join(dir,'character.fbx');
 await runBlender(background(kitScript('scripts','export-review.py'),['--output',vrm,'--audit',audit,...(madeFbx?['--fbx',madeFbx]:[])],{blend:source,factory:false}),{timeout:300000,label:'確認用 VRM の書き出し',log:path.join(dir,'blender.log')});
 if(digest(await fs.readFile(source))!==blendHash)throw Error('書き出し中に Blend が保存し直されました。もう一度実行してください。');
 const fbxFile=fbx?path.resolve(folder,fbx):madeFbx,model=new Uint8Array(await fs.readFile(fbxFile));checkFBX(model);
 const prefix='assets/'+randomUUID()+'/',assetPath=prefix+path.basename(fbxFile);
 files.setFile(assetPath,fbxFile,{sha256:digest(model)});
 p.assets.push({path:assetPath,role:'assembled',filename:path.basename(fbxFile),sha256:digest(model),resources:[]});
 p.updatedModel={path:assetPath,at:new Date().toISOString(),previous:p.updatedModel?.path||null};p.mode='assembled';p.placements.assembled=identity();
 p.springSetup={version:1,blendHash,modelHash:digest(model)};delete p.springVerification;
 const w=workflow(p);w.phase='springs';w.attachHair=false;w.boneMap={};delete w.returnAlignment;
 await registerSourceBlend(p,files,before);
 const report=JSON.parse(await fs.readFile(audit,'utf8')),warnings=[];
 await withThree();const {checkSpringCoverage,expectedSpringSources}=await import('../../../packages/avatar/spring-physics.mjs');
 if(report.blendHash!==blendHash)throw Error('検査した Blend が一致しません。もう一度実行してください。');
 try{checkSpringCoverage(report.plan,expectedSpringSources(p));}catch(e){warnings.push(e.message);}
 const bytes=new Uint8Array(await fs.readFile(vrm));
 let runtime=null;
 try{const {verifyExportSprings}=await import('../verify-springs.mjs');runtime=await verifyExportSprings(bytes,report.plan);}catch(e){warnings.push('揺れものの動き: '+e.message);}
 const r=await registerReviewVRM(p,files,bytes);
 p.springVerification={version:1,blendHash,vrmHash:r.sha256,targets:report.targets,runtime,...(warnings.length?{warnings}:{})};
 if(carried)Object.assign(carried,{resultBlendHash:p.sourceBlend.sha256,modelStamp:expressionModelStamp(p),vrmHash:r.sha256});
 await saveProject(folder,p,files,{expected:stamp});
 return {reviewVRM:r.path,model:rel(folder,fbxFile),expressionsKept:!!carried,warnings};
}

// A free edit (完成後の自由依頼): the saved source Blend of the current avatar as the working
// copy work/character.blend. The finished model itself is never edited in place.
export async function prepareEdit({project:p,files,stamp,folder}){
 const had=!!p.sourceBlend,source=await sourceForReview(p,files,folder);
 if(!had&&p.sourceBlend)await saveProject(folder,p,files,{expected:stamp});
 const work=path.join(await workDir(folder),'character.blend');
 await fs.copyFile(source,work);
 return {blend:work,next:'node pipelines/avatar/rig.mjs finish '+p.id+' (after saving the Blend)'};
}
