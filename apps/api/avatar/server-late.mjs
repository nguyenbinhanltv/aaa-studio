// ⑥ The rigging, expression, test-drive and finished screens' API (plan.md section 4).
//   GET   /api/characters/:id               adds files.expressions, info, vrmSize (lateDetail below)
//   PATCH /api/characters/:id/info          model information (動作確認 / プレビュー), autosaved
//   PATCH /api/characters/:id/gaze          {scale}: how far the eyes turn (表情 の 視線), autosaved
//   POST  /api/characters/:id/finish        「完成にする」: project.json app.finished = true
//   POST  /api/characters/:id/review        「動作確認に進む」: 表情 → 動作確認 without the agent (requirements 3.5,
//                                           the one step the user moves on); refused while a request runs
//   GET   /api/motions                      motions registered for every character (VRMA)
//   POST  /api/motions?name=NAME            register a VRMA (body: the file)
//   GET   /api/motions/:id.vrma             the file
// Motions are kept app-wide under the data root (<root>/motions/), not per character: a
// motion is the user's, used to try any character, and a .charakit stays a character.
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {dataRoot,validId} from './store/paths.mjs';
import {readProject,saveProject,saveLocked,withLock,FolderFiles,fileIn,StoreError} from './store/project-folder.mjs';
import {characterFolder} from './store/characters.mjs';
import {atomicWrite} from './store/atomic.mjs';
import {isFinished} from './store/progress.mjs';
import {currentReviewVRM,validGazeScale} from '../../../packages/avatar/review-vrm.mjs';
import {currentExpressions,currentExpressionIntegration} from '../../../packages/avatar/expression-authoring.mjs';

// 動作確認 shows the avatar with its faces on the body and the review VRM of it.
export const reviewReady=p=>progressOf(p).step!=='expressions'?'表情の工程から進めます。':currentExpressionIntegration(p)&&currentReviewVRM(p)?null:'表情を体に付けた確認用 VRM がまだありません。';
import {sendJSON,sendError,readBody,readJSON,ApiError,charactersBase,apiBase} from './server-api.mjs';
import {requestStore,moveStep} from './requests/store.mjs';
import {progressOf} from './store/progress.mjs';

export const MOTION_LIMIT=64*1024**2;
const url=(id,rel)=>`${charactersBase()}/${id}/files/${rel.split('/').map(encodeURIComponent).join('/')}`;

/* ---------- model information: the screen's fields ⇄ VRM 1.0 meta (project.json vrmMetadata) ---------- */
export const INFO_CHOICES={
 avatar:['onlyAuthor','onlySeparatelyLicensedPerson','everyone'],
 commercial:['personalNonProfit','personalProfit','corporation'],
 modify:['prohibited','allowModification','allowModificationRedistribution'],
 credit:['required','unnecessary']};
const META={avatar:'avatarPermission',commercial:'commercialUsage',modify:'modification',credit:'creditNotation'};
// The mock's starting values (redesign/charakuru.mjs makeState().info).
export const INFO_DEFAULT={author:'',version:'1.0',contact:'',avatar:'everyone',commercial:'personalNonProfit',modify:'prohibited',credit:'required'};
export function infoOf(p){
 const m=p.vrmMetadata||{};
 return {name:p.name||'',author:Array.isArray(m.authors)?m.authors[0]||'':INFO_DEFAULT.author,version:typeof m.version==='string'?m.version:INFO_DEFAULT.version,
  contact:typeof m.contactInformation==='string'?m.contactInformation:'',
  ...Object.fromEntries(Object.entries(META).map(([k,v])=>[k,INFO_CHOICES[k].includes(m[v])?m[v]:INFO_DEFAULT[k]]))};
}
// The VRM meta to write on export (review-vrm.mjs finalizeVRM): the character's name
// and the screen's values. VRM needs an author: the screen asks for one before exporting.
export function metadataOf(info){
 return {name:info.name,authors:[info.author],version:info.version,contactInformation:info.contact,
  avatarPermission:info.avatar,commercialUsage:info.commercial,modification:info.modify,creditNotation:info.credit};
}
// A one-field save from a screen. Those of one character run one after the other, each on what the one before it wrote:
// two fields changed at once are both kept. Another writer's save (the agent's result) is waited for, for up to a second.
const small=new Map();
function change(folder,edit){
 const run=(small.get(folder)??Promise.resolve()).then(async()=>{
  for(let left=20;;left--)try{
   return await withLock(folder,async()=>{
    const {project,stamp}=await readProject(folder),out=edit(project);
    await saveLocked(folder,project,new FolderFiles(folder),{expected:stamp,snapshot:false});
    return out;
   });
  }catch(e){if(e.code!=='busy'||!left)throw e;await new Promise(r=>setTimeout(r,50));}
 });
 const over=run.catch(()=>{}).then(()=>{if(small.get(folder)===over)small.delete(folder);});
 small.set(folder,over);
 return run;
}

export function applyInfo(p,patch){
 const info={...infoOf(p)};
 for(const [k,v] of Object.entries(patch||{})){
  if(!(k in info))throw new ApiError('bad_request','変更できない項目です: '+k);
  if(INFO_CHOICES[k]){if(!INFO_CHOICES[k].includes(v))throw new ApiError('bad_request','選べない値です: '+k);}
  else if(typeof v!=='string'||v.length>(k==='name'?200:2000))throw new ApiError('bad_request','文字で入力してください: '+k);
  info[k]=v;
 }
 if(!info.name.trim())throw new StoreError('invalid_name','名前を入力してください（1〜200文字）。');
 p.name=info.name.trim();p.vrmMetadata=metadataOf({...info,name:p.name});
 return infoOf(p);
}

/* ---------- what the late screens need in GET /api/characters/:id ---------- */
export async function lateDetail(p,id,folder){
 const e=currentExpressions(p),integrated=!!currentExpressionIntegration(p),review=currentReviewVRM(p);
 let vrmSize=0;if(review)try{vrmSize=(await fs.stat(fileIn(folder,review.path))).size;}catch{}
 const warnings=p.springVerification?.warnings||[];
 return {info:infoOf(p),vrmSize,gazeScale:validGazeScale(p.gazeScale)?p.gazeScale:1,
  // The authored expression head until the VRM step puts the expressions on the body.
  expressions:e&&!integrated&&e.glb?url(id,e.glb):null,
  integrated,...(warnings.length?{warnings}:{})};
}

/* ---------- motions (app-wide) ---------- */
export const motionsDir=root=>path.join(root,'motions');
async function readMotions(root){try{const list=JSON.parse(await fs.readFile(path.join(motionsDir(root),'motions.json'),'utf8'));return Array.isArray(list)?list:[];}catch{return [];}}
const motionURL=m=>`${apiBase()}/motions/${m.id}.vrma`;
export async function listMotions(root){return (await readMotions(root)).map(m=>({id:m.id,name:m.name,url:motionURL(m),createdAt:m.createdAt}));}
// A VRM animation is a binary glTF whose JSON names the VRMC_vrm_animation extension.
export function checkVRMA(bytes){
 const b=Buffer.from(bytes);
 if(b.length<28||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(16)!==0x4e4f534a)throw new ApiError('bad_request','VRMA（VRM アニメーション）のファイルを選んでください。');
 let json;try{json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));}catch{throw new ApiError('bad_request','VRMA のファイルを読み取れません。');}
 if(!json.extensions?.VRMC_vrm_animation)throw new ApiError('bad_request','VRM アニメーション（VRMC_vrm_animation）を含むファイルを選んでください。');
 return json;
}
export async function addMotion(root,bytes,name){
 checkVRMA(bytes);
 const dir=motionsDir(root);await fs.mkdir(dir,{recursive:true});
 const id='m_'+randomBytes(5).toString('hex'),clean=String(name||'').replace(/\.vrma$/i,'').replace(/[\x00-\x1f]/g,'').trim().slice(0,80)||id;
 await atomicWrite(path.join(dir,id+'.vrma'),bytes);
 const list=await readMotions(root);list.push({id,name:clean,createdAt:new Date().toISOString()});
 await atomicWrite(path.join(dir,'motions.json'),Buffer.from(JSON.stringify(list,null,2)));
 return {id,name:clean,url:motionURL({id})};
}

/* ---------- the handler ---------- */
export function createLateHandler({root=dataRoot()}={}){
 return async function handle(req,res,pathname){
  try{
   if(pathname==='/api/motions'||pathname.startsWith('/api/motions/')){
    if(pathname==='/api/motions'){
     if(req.method==='GET')return sendJSON(res,200,await listMotions(root)),true;
     if(req.method==='POST'){const name=new URL(req.url,'http://localhost').searchParams.get('name');return sendJSON(res,201,await addMotion(root,await readBody(req,MOTION_LIMIT),name)),true;}
     throw new ApiError('method_not_allowed');
    }
    const m=/^\/api\/motions\/(m_[0-9a-f]{10})\.vrma$/.exec(pathname);
    if(!m||!['GET','HEAD'].includes(req.method))throw new StoreError('not_found','モーションが見つかりません。');
    const bytes=await fs.readFile(path.join(motionsDir(root),m[1]+'.vrma')).catch(()=>{throw new StoreError('not_found','モーションが見つかりません。');});
    res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:bytes);return true;
   }
   const m=/^\/api\/characters\/([^/]+)\/(info|gaze|finish|review)$/.exec(pathname);
   if(!m)return false;
   const [,id,action]=m;if(!validId(id))throw new StoreError('not_found','キャラクターが見つかりません。');
   const folder=characterFolder(id,root);
   // While the agent works on this character, the screen does not save into it.
   if(req.method!=='GET')await requestStore(root).assertWritable(id);
   if(action==='info'){
    if(req.method!=='PATCH')throw new ApiError('method_not_allowed');
    const patch=await readJSON(req),info=await change(folder,p=>applyInfo(p,patch));
    return sendJSON(res,200,{info}),true;
   }
   if(action==='gaze'){
    if(req.method!=='PATCH')throw new ApiError('method_not_allowed');
    const {scale}=await readJSON(req);
    if(!validGazeScale(scale))throw new ApiError('bad_request','視線の動く大きさは 50〜250% で指定してください。');
    const gazeScale=await change(folder,p=>p.gazeScale=Math.round(scale*100)/100);
    return sendJSON(res,200,{gazeScale}),true;
   }
   if(action==='review'){
    if(req.method!=='POST')throw new ApiError('method_not_allowed');
    await moveStep(folder,'review',{check:reviewReady});
    return sendJSON(res,200,{ok:true,id,step:'review'}),true;
   }
   if(action==='finish'){
    if(req.method!=='POST')throw new ApiError('method_not_allowed');
    const {project:p,stamp}=await readProject(folder);
    if(!currentReviewVRM(p))throw new ApiError('no_vrm','動作確認できる VRM がまだありません。');
    if(!isFinished(p)){p.app={...(p.app||{}),finished:true};await saveProject(folder,p,null,{expected:stamp,snapshot:false});}
    return sendJSON(res,200,{ok:true,id,finished:true}),true;
   }
  }catch(e){await sendError(res,e,root);return true;}
  return false;
 };
}
