// The expression and VRM steps on the character folder (⑥). The method is main's:
// expression-studio.py (prepare, the agent's work in live Blender, save/export),
// expression-mask.py / expression-transfer.py, and integrate-expressions.py with the
// 26-key VRM mapping. What changed is the plumbing:
//   init      restores the rig's source Blend and prepares the working copy (main's init)
//   register  keeps the finished expressions in the character (the "表情" step shows them
//             on the body); main's register also integrated, here that is the VRM step
//   finish    integrates them into the full avatar and writes the review VRM, auditing the
//             springs in the same Blender start; the motion and expression checks of the
//             exported VRM stop only what would break the review (the rest are warnings)
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {saveProject} from '../../../apps/api/avatar/store/project-folder.mjs';
import {digest,exists} from '../../../apps/api/avatar/store/atomic.mjs';
import {expressionSourceStamp,currentExpressions,expressionModelStamp} from '../../../packages/avatar/expression-authoring.mjs';
import {registerSourceBlend} from '../../../packages/avatar/source-blend.mjs';
import {registerReviewVRM} from '../../../packages/avatar/review-vrm.mjs';
import {vrmExpressionMapping} from '../../../packages/avatar/vrm-expression-map.mjs';
import {sourceForReview} from '../source-blend.mjs';
import {initializeLab} from '../expression-lab.mjs';
import {RIG_RECORDS} from './undo.mjs';
import {runBlender,background,kitScript,workDir,rel,withThree} from './blender.mjs';

export const LINK='project-link.json';

// A new working folder each time (main: never init the same folder twice).
async function freshWork(folder){
 const base=path.join(folder,'work','expression-authoring');
 for(let n=1;;n++){const dir=n===1?base:`${base}-${n}`;if(!await exists(path.join(dir,'session.json')))return dir;}
}

export async function initExpressions({project:p,files,stamp,folder},{config={}}={}){
 if(!p.springSetup||p.workflow?.phase!=='springs')throw Error('骨と揺れものを設定したモデルがありません。リギングを先に終えてください。');
 const had=!!p.sourceBlend,input=await sourceForReview(p,files,folder);
 // An older rig keeps its source only in work/character.blend: register it once.
 if(!had&&p.sourceBlend)await saveProject(folder,p,files,{expected:stamp});
 const work=await freshWork(folder);
 await initializeLab(input,work,{config});
 const link={project:folder,sourceStamp:expressionSourceStamp(p),sourceBlend:rel(folder,input)};
 await fs.writeFile(path.join(work,LINK),JSON.stringify(link,null,2));
 return {work,blend:path.join(work,'current.blend'),source:input,next:'node pipelines/avatar/expression-lab.mjs open "'+work+'"'};
}

// Keep the finished expressions (main's registerVisual without the integration).
export async function registerExpressions({project:p,files,stamp,folder},{work}={}){
 work=path.resolve(work||await latestWork(folder));
 const link=JSON.parse(await fs.readFile(path.join(work,LINK),'utf8'));
 if(link.sourceStamp!==expressionSourceStamp(p))throw Error('表情を作り始めた後にモデルが変わりました。今のモデルで作り直してください。');
 const result=JSON.parse(await fs.readFile(path.join(work,'exports/result.json'),'utf8')),session=JSON.parse(await fs.readFile(path.join(work,'session.json'),'utf8'));
 if(session.version!==2)throw Error('旧方式の結果は登録できません。');
 session.targets=await fs.readFile(path.join(work,'targets.json'),'utf8').then(JSON.parse).catch(()=>session.targets);
 if(result.version!==2||!result.audit?.invariants_preserved||result.quality!=='ready_for_review'||result.source_sha256!==session.source_sha256)throw Error('作業モデルを helper.save(export=True) で保存してから登録してください。');
 // A redo starts from the avatar with faces: the rig without faces stays the place remake goes back to.
 const old=p.expressionAuthoring,rigBefore=old?.rigBefore||(old?.integration||old?.adoption)?.before;
 const previous=new Set((p.expressionAuthoring?.files||[]).map(a=>a.path));
 p.documents=p.documents.filter(d=>!previous.has(d.path));for(const file of previous)files.delete(file);
 const prefix='documents/expression-authoring/'+randomUUID()+'/',assets=[];
 const relative=new Set(['exports/expressions.blend','exports/head-expressions.glb','exports/result.json','session.json','events.jsonl']);
 if(await exists(path.join(work,'targets.json')))relative.add('targets.json');
 // The gaze (視線, the user's decision of 2026-12-05): chosen with helper.set_gaze, put on the body in finishVRM.
 const gaze=await fs.readFile(path.join(work,'exports/gaze.json'),'utf8').then(JSON.parse).catch(()=>null);
 if(gaze){if(gaze.source_sha256!==session.source_sha256)throw Error('視線を選んだ後に作業モデルが変わりました。set_gaze からやり直してください。');relative.add('exports/gaze.json');}
 for(const shot of session.captures||[])for(const file of shot.paths)relative.add(file);
 for(const targets of Object.values(session.targets||{}))for(const target of Object.values(targets))relative.add(target.path);
 for(const name of relative){
  if(!/^(exports|captures|targets)\/[a-zA-Z0-9_.-]+$/.test(name)&&!['session.json','events.jsonl','targets.json'].includes(name))throw Error('Invalid expression artifact path');
  const file=path.join(work,name),stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('Use regular artifact files');
  const data=new Uint8Array(await fs.readFile(file)),dest=prefix+name,hash=digest(data);
  assets.push({path:dest,relative:name,sha256:hash});p.documents.push({path:dest,sha256:hash});files.set(dest,data);
 }
 const get=name=>assets.find(a=>a.relative===name).path;
 p.expressionAuthoring={version:2,sourceStamp:link.sourceStamp,sourceSha256:session.source_sha256,visualReview:'ready_for_review',userReview:'pending',
  keys:Object.fromEntries(Object.keys(result.keys).map(e=>[e,Object.entries(result.keys[e]||{}).map(([object,key])=>({object,key}))])),files:assets,
  blend:get('exports/expressions.blend'),glb:get('exports/head-expressions.glb'),report:get('exports/result.json'),session:get('session.json'),...(gaze?{gaze:get('exports/gaze.json')}:{}),...(rigBefore?{rigBefore}:{})};
 const saved=await saveProject(folder,p,files,{expected:stamp});
 return {expressions:Object.keys(result.keys),gaze:!!gaze,work,stamp:saved.stamp};
}
async function latestWork(folder){
 const dir=path.join(folder,'work');let best=null;
 for(const name of await fs.readdir(dir).catch(()=>[]))if(/^expression-authoring(-\d+)?$/.test(name)){const s=await fs.stat(path.join(dir,name,LINK)).catch(()=>null);if(s&&(!best||s.mtimeMs>best.t))best={name,t:s.mtimeMs};}
 if(!best)throw Error('表情の作業フォルダがありません。init から始めてください。');
 return path.join(dir,best.name);
}

// The VRM step: the registered expressions are integrated into the full avatar.
export async function finishVRM({project:p,files,stamp,folder}){
 const e=currentExpressions(p);
 const rigBefore=e?.rigBefore;if(e)delete e.rigBefore;   // kept in integration.before below
 if(!e)throw Error('今のモデルに合う表情がありません。表情を作り直してください。');
 if(e.integration||e.adoption)return {already:true,reviewVRM:p.reviewVRM?.path};
 if(e.sourceSha256!==p.springSetup?.blendHash)throw Error('表情を作った後にリグが変わりました。表情を作り直してください。');
 const source=await sourceForReview(p,files,folder),work=await workDir(folder,'vrm','run-'+Date.now().toString(36));
 const authored=path.join(work,'authored.blend');await fs.writeFile(authored,files.get(e.blend),{flag:'wx'});
 const config={source,authored,blend:path.join(work,'integrated.blend'),vrm:path.join(work,'review.vrm'),fbx:path.join(work,'integrated.fbx'),report:path.join(work,'preservation.json'),audit:path.join(work,'audit.json'),keys:e.keys,mapping:vrmExpressionMapping(e.keys)};
 // The gaze goes on after the preservation checks (integrate-expressions.py, expression-gaze.py).
 if(e.gaze&&files.has(e.gaze)){config.gaze=path.join(work,'gaze.json');await fs.writeFile(config.gaze,files.get(e.gaze));}
 const configFile=path.join(work,'config.json');await fs.writeFile(configFile,JSON.stringify(config));
 await runBlender(background(kitScript('scripts','integrate-expressions.py'),[configFile]),{timeout:420000,label:'表情の統合',log:path.join(work,'blender.log')});
 const report=JSON.parse(await fs.readFile(config.report,'utf8'));
 if(!report.preserved||report.sourceSha256!==p.springSetup.blendHash||report.authoredSha256!==digest(files.get(e.blend)))throw Error('表情の保持検査の結果が一致しません。');
 const blend=await fs.readFile(config.blend),fbx=await fs.readFile(config.fbx),vrm=new Uint8Array(await fs.readFile(config.vrm)),priorSource=p.springSetup.blendHash;
 // What remake puts back (pipelines/avatar/late/undo.mjs undoVRM): the rig without faces on the body.
 const before=rigBefore||{...Object.fromEntries(RIG_RECORDS.map(k=>[k,p[k]==null?null:structuredClone(p[k])])),workflowPhase:p.workflow?.phase};
 const assetPath='assets/'+randomUUID()+'/expression-integrated.fbx';
 p.assets.push({path:assetPath,role:'assembled',filename:'expression-integrated.fbx',sha256:digest(fbx),resources:[]});files.setFile(assetPath,config.fbx,{sha256:digest(fbx)});
 p.updatedModel={path:assetPath,previous:p.updatedModel.path,at:new Date().toISOString()};
 p.springSetup={version:1,blendHash:digest(blend),modelHash:digest(fbx)};await registerSourceBlend(p,files,blend);
 const audit=JSON.parse(await fs.readFile(config.audit,'utf8')),warnings=[];
 if(audit.blendHash!==p.springSetup.blendHash)throw Error('検査した Blend が一致しません。');
 let runtime=null,expressionRuntime=null;await withThree();
 try{const {verifyExportSprings}=await import('../verify-springs.mjs');runtime=await verifyExportSprings(vrm,audit.plan);}catch(x){warnings.push('揺れものの動き: '+x.message);}
 try{const {verifyVRMExpressions}=await import('../verify-vrm-expressions.mjs');expressionRuntime=await verifyVRMExpressions(vrm,{expected:config.mapping.map(x=>x.name)});}catch(x){warnings.push('表情の検査: '+x.message);}
 let gazeRuntime=null;
 if(config.gaze)try{const {verifyGaze}=await import('../verify-gaze.mjs');gazeRuntime=await verifyGaze(vrm);}catch(x){warnings.push('視線の検査: '+x.message);}
 const r=await registerReviewVRM(p,files,vrm);
 p.springVerification={version:1,blendHash:p.springSetup.blendHash,vrmHash:r.sha256,targets:audit.targets,runtime,...(warnings.length?{warnings}:{})};
 const reportBytes=Buffer.from(JSON.stringify({preservation:report,mapping:config.mapping,audit:{targets:audit.targets},runtime,expressionRuntime,gazeRuntime,warnings},null,2)),reportPath='documents/expression-integration/'+digest(reportBytes)+'.json';
 p.documents.push({path:reportPath,sha256:digest(reportBytes)});files.set(reportPath,reportBytes);
 e.integration={version:1,sourceBlendHash:priorSource,authoredBlendHash:digest(files.get(e.blend)),resultBlendHash:p.sourceBlend.sha256,modelStamp:expressionModelStamp(p),vrmHash:r.sha256,report:reportPath,before};
 delete p.expressionEditor;
 await saveProject(folder,p,files,{expected:stamp});
 return {reviewVRM:r.path,expressions:config.mapping.map(x=>x.name),gaze:gazeRuntime||(config.gaze?false:null),warnings};
}
