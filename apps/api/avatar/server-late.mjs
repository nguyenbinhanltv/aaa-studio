// ⑥ The rigging, expression, test-drive and finished screens' API (plan.md section 4).
//   GET   /api/characters/:id               adds files.expressions, info, vrmSize (lateDetail below)
//   PATCH /api/characters/:id/info          model information (動作確認 / プレビュー), autosaved
//   PATCH /api/characters/:id/gaze          {scale}: how far the eyes turn (表情 の 視線), autosaved
//   POST  /api/characters/:id/finish        「完成にする」: project.json app.finished = true
//   POST  /api/characters/:id/review        「動作確認に進む」: 表情 → 動作確認 without the agent (requirements 3.5,
//                                           the one step the user moves on); refused while a request runs
//   GET   /api/motions                      motions registered for every character (VRMA); ?takenOut=1: those taken out
//   POST  /api/motions?name=NAME            register a VRMA (body: the file); &scope= &author= &source= &licence=
//   PATCH /api/motions/:id                  {name?, rights?}
//   DELETE /api/motions/:id                 take it out: the file stays, and restore puts it back
//   POST  /api/motions/:id/restore
//   GET   /api/motions/:id.vrma             the file
// Motions are kept for the whole shelf (store/folders.mjs), not per character: a
// motion is the user's, used to try any character, and a .charakit stays a character.
// What is written down of each is ../motions.ts.
import {randomBytes} from 'node:crypto';
import {ensure} from '../db.ts';
import {read} from '../form.ts';
import {openJson} from '../json.ts';
import {MotionChange,NewMotion,oneLine,WhichMotions,withOwn} from '../motions.ts';
import {checkMaker,UNSAID} from '../rights.ts';
import {cleanName} from './store/characters.mjs';
import {dataRoot} from './store/paths.mjs';
import {characterIn,shelfOf} from './store/folders.mjs';
import {readProject,saveLocked,StoreError,STATE_LIMIT} from './store/project-folder.mjs';
import {firstOf} from './store/atomic.mjs';
import {isFinished} from './store/progress.mjs';
import {currentReviewVRM,validGazeScale} from '../../../packages/avatar/review-vrm.mjs';
import {currentExpressions,currentExpressionIntegration} from '../../../packages/avatar/expression-authoring.mjs';

// 動作確認 shows the avatar with its faces on the body and the review VRM of it.
export const reviewReady=p=>progressOf(p).step!=='expressions'?'表情の工程から進めます。':currentExpressionIntegration(p)&&currentReviewVRM(p)?null:'表情を体に付けた確認用 VRM がまだありません。';
import {keepReviewed,sendJSON,sendError,bodyFile,readJSON,ApiError,charactersBase,apiBase,byMember} from './server-api.mjs';
import {requireDecision} from './wizard/handoff.mjs';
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
// A small save from a screen. The writers of a character take turns, each on what the one before it wrote: two fields
// changed at once are both kept. An edit that answers false saves nothing.
const change=(c,edit)=>c.held(async()=>{
 const {project,stamp}=await readProject(c),out=await edit(project,stamp);
 if(out!==false)await saveLocked(c,project,null,{expected:stamp,snapshot:false});
 return out;
});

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
export async function lateDetail(p,id,c){
 const e=currentExpressions(p),integrated=!!currentExpressionIntegration(p),review=currentReviewVRM(p);
 const vrmSize=review?(await c.stats([review.path])).get(review.path)?.size??0:0;
 const warnings=p.springVerification?.warnings||[];
 return {info:infoOf(p),vrmSize,gazeScale:validGazeScale(p.gazeScale)?p.gazeScale:1,
  // The authored expression head until the VRM step puts the expressions on the body.
  expressions:e&&!integrated&&e.glb?url(id,e.glb):null,
  integrated,...(warnings.length?{warnings}:{})};
}

/* ---------- motions (app-wide) ---------- */
/** A record as it is answered, with the address of its file. */
const motionOf=({id,name,createdAt,sha256,rights,takenOut})=>({id,name,url:`${apiBase()}/motions/${id}.vrma`,createdAt,sha256,rights,takenOut});
/** What somebody said of a file. How far it may go is the owner's to say, as of a model (../shared.ts). */
function rightsOf(said){
 const rights={...UNSAID,...oneLine(said)};
 ensure(!byMember()||rights.scope==='private','OWNER_ONLY');
 checkMaker(rights);
 return rights;
}
// A VRM animation is a binary glTF whose JSON names the VRMC_vrm_animation extension.
export function checkVRMA(bytes){
 const b=Buffer.from(bytes);
 if(b.length<28||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(16)!==0x4e4f534a)throw new ApiError('bad_request','VRMA（VRM アニメーション）のファイルを選んでください。');
 let json;try{json=openJson(b.subarray(20,20+b.readUInt32LE(12)));}catch{throw new ApiError('bad_request','VRMA のファイルを読み取れません。');}
 if(!json.extensions?.VRMC_vrm_animation)throw new ApiError('bad_request','VRM アニメーション（VRMC_vrm_animation）を含むファイルを選んでください。');
 // A page that opens the file asks for nothing outside it (../uploads.ts says the same of a model).
 for(const group of [json.buffers,json.images])if(group!==undefined&&!(Array.isArray(group)&&group.every(e=>!e?.uri)))throw new ApiError('bad_request','VRMA のファイルを読み取れません。');
 return json;
}
/** What a file is called on the shelf. */
export const motionName=(name,id)=>String(name||'').replace(/\.vrma$/i,'').replace(/[\x00-\x1f]/g,'').trim().slice(0,80)||id;
/** `file`: its path on this computer, or its bytes. */
export async function addMotion(shelf,file,name,rights,id='m_'+randomBytes(5).toString('hex')){
 const begin=n=>typeof file==='string'?firstOf(file,n):file.subarray(0,n),head=await begin(28);
 if(head.length>=20&&head.readUInt32LE(12)>STATE_LIMIT)throw new ApiError('bad_request','VRMA のファイルを読み取れません。');
 const is=checkVRMA(head.length<20?head:await begin(Math.max(28,20+head.readUInt32LE(12))));
 return shelf.alone(()=>shelf.addMotion({id,name:motionName(name,id),createdAt:new Date().toISOString(),rights:withOwn(rights,is)},file));
}
/** /api/motions */
async function serveMotions(req,res,shelf){
 const query=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);
 if(req.method==='GET'){
  const {takenOut}=read(WhichMotions,query,{takenOut:'1'});
  return sendJSON(res,200,(await shelf.motions()).filter(m=>!m.takenOut===!takenOut).map(motionOf));
 }
 if(req.method!=='POST')throw new ApiError('method_not_allowed');
 const {name,...said}=read(NewMotion,query,{name:'Wave'}),rights=rightsOf(said);
 return sendJSON(res,201,motionOf(await bodyFile(req,MOTION_LIMIT,file=>addMotion(shelf,file,name,rights))));
}
/** /api/motions/<at>. One that was taken out can only be put back; to every other call it is not there. */
async function serveMotion(req,res,shelf,at){
 const [,id,what='']=/^(m_[0-9a-f]{10})(\.vrma|\/restore)?$/.exec(at)??[],call=req.method+what;
 const change=edit=>shelf.alone(()=>shelf.changeMotion(id,edit));
 if(id&&call==='PATCH'){
  const {name,rights}=read(MotionChange,await readJSON(req),{name:'Wave'}),is={};
  ensure(!byMember()||!rights,'OWNER_ONLY');
  if(name!==undefined)is.name=cleanName(name);
  if(rights)is.rights=rightsOf(rights);
  return sendJSON(res,200,motionOf(await change(m=>m.takenOut?null:{...m,...is})));
 }
 if(id&&call==='DELETE'){
  const takenOut=new Date().toISOString();
  await change(m=>m.takenOut?null:{...m,takenOut});
  return sendJSON(res,200,{ok:true,id});
 }
 if(id&&call==='POST/restore')return sendJSON(res,200,motionOf(await change(({takenOut,...m})=>takenOut?m:null)));
 const bytes=id&&['GET.vrma','HEAD.vrma'].includes(call)?await shelf.motion(id):null;
 if(!bytes)throw new StoreError('not_found','モーションが見つかりません。');
 res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
 res.end(req.method==='HEAD'?undefined:bytes);
}

/* ---------- the handler ---------- */
export function createLateHandler({root=dataRoot()}={}){
 return async function handle(req,res,pathname){
  try{
   if(pathname==='/api/motions')return await serveMotions(req,res,shelfOf(root)),true;
   if(pathname.startsWith('/api/motions/'))return await serveMotion(req,res,shelfOf(root),pathname.slice('/api/motions/'.length)),true;
   const m=/^\/api\/characters\/([^/]+)\/(info|gaze|finish|review)$/.exec(pathname);
   if(!m)return false;
   const [,id,action]=m,c=characterIn(root,id);
   // While the agent works on this character, the screen does not save into it.
   if(req.method!=='GET')await requestStore(root).assertWritable(id);
   if(action==='info'){
    if(req.method!=='PATCH')throw new ApiError('method_not_allowed');
    const patch=await readJSON(req),info=await change(c,p=>applyInfo(p,patch));
    return sendJSON(res,200,{info}),true;
   }
   if(action==='gaze'){
    if(req.method!=='PATCH')throw new ApiError('method_not_allowed');
    const {scale}=await readJSON(req);
    if(!validGazeScale(scale))throw new ApiError('bad_request','視線の動く大きさは 50〜250% で指定してください。');
    const gazeScale=await change(c,p=>p.gazeScale=Math.round(scale*100)/100);
    return sendJSON(res,200,{gazeScale}),true;
   }
   if(action==='review'){
    if(req.method!=='POST')throw new ApiError('method_not_allowed');
    await moveStep(c,'review',{check:async p=>{await requireDecision(c,p,'fitting');return reviewReady(p);}});
    return sendJSON(res,200,{ok:true,id,step:'review'}),true;
   }
   if(action==='finish'){
    if(req.method!=='POST')throw new ApiError('method_not_allowed');
    const {revision}=await readJSON(req);
    await change(c,async(p,stamp)=>{
     const reviewed=await requireDecision(c,p,'result',revision,stamp);
     if(reviewed)keepReviewed(reviewed);
     if(!currentReviewVRM(p))throw new ApiError('no_vrm','動作確認できる VRM がまだありません。');
     if(isFinished(p))return false;
     p.app={...(p.app||{}),finished:true};
    });
    return sendJSON(res,200,{ok:true,id,finished:true}),true;
   }
  }catch(e){await sendError(res,e,root);return true;}
  return false;
 };
}
