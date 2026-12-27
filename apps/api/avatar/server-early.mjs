// ⑤ /api/characters/:id/early — the data of the early steps (source, images, model candidates, proportions) and the
// user's inputs on them, saved as they change (autosave, no new generation).
//
//   GET   /api/characters/:id/early                  everything the four screens show (file URLs, marks, placements …)
//   PATCH /api/characters/:id/early                  {features?, marks?, proportion?, threeView?} autosave; meshSource?
//                                                    (where the meshes come from, chosen in the images step) and turn?
//                                                    (head or body: a quarter turn of the user's own FBX)
//   PUT   /api/characters/:id/early/source           the source picture (PNG / JPEG / WebP bytes)
//   PUT   /api/characters/:id/early/overlay/<key>    a picture of one image with its marks (PNG; empty body removes it),
//                                                    kept in work/marks/ for the agent (pipelines/avatar/early.mjs info)
//   PUT   /api/characters/:id/early/model/<part>     the user's own FBX as the head or the body (mesh source file)
//   POST  /api/characters/:id/early/model            both are there: on to the mesh check, without the agent
// While a request runs on the character the writes are refused (409 locked, ④'s request store).
import {dataRoot} from './store/paths.mjs';
import {characterIn,shelfOf} from './store/folders.mjs';
import {readProject,StoreError} from './store/project-folder.mjs';
import {sha256} from '../../../packages/avatar/project.mjs';
import {imageInfo} from '../../../packages/avatar/image-info.mjs';
import {selectedCandidates} from '../../../packages/avatar/production.mjs';
import {hasAssembly} from '../../../packages/avatar/journey.mjs';
import {fileURL} from './server-characters.mjs';
import {sendJSON,sendError,readBody,readJSON,ApiError} from './server-api.mjs';
import {updateCharacter} from '../../../pipelines/avatar/early-store.mjs';
import {requireDecision} from './wizard/handoff.mjs';
import {requestStore,moveStep} from './requests/store.mjs';
import MODELS from './requests/kinds/models.mjs';
import {progressOf} from './store/progress.mjs';
import {adoptCandidate} from '../../../packages/avatar/production-files.mjs';
import {inspectModel} from '../../../pipelines/avatar/tripo-receive.mjs';
import {overlayName} from '../../../pipelines/avatar/early.mjs';
import {IMAGE_KEYS,MESH_SOURCES,meshSourceOf,slotOf,cleanMarks,marksOf,FEATURES_LIMIT,toPlacements,fromPlacements,cleanPlacement,cleanThreeView,threeViewOf} from '../../../packages/avatar/steps/early-data.mjs';

export const SOURCE_LIMIT=20*1024**2,MODEL_LIMIT=256*1024**2;
const TURNED=[0,0,0];   // an FBX says its own axes; a file that still faces another way is turned by the user

// The screens' view of a character. URLs only; nothing here is a local path.
export function describeEarly(id,p){
 const url=rel=>rel?fileURL(id,rel):null,l=p.imageLibrary||{slots:{},versions:[]};
 const asset=rel=>p.assets.find(a=>a.path===rel);
 const src=asset(p.sourceImage);
 const images=Object.fromEntries(IMAGE_KEYS.map(k=>{const v=l.versions.find(v=>v.id===l.slots[slotOf(k)]?.adopted);return [k,v?{url:url(v.path),width:v.width,height:v.height,id:v.id}:null];}));
 const model=d=>d&&{id:d.id,name:d.name,path:d.path,url:url(d.path),normalization:d.normalization,orientation:d.orientation||null,
  resources:(d.resources||[]).map(r=>({path:r.path,url:url(r.path)})),tripo:d.tripo?{modelId:d.tripo.modelId||null}:null};
 const w=p.production,sel=w?selectedCandidates(p):{};
 const candidates=w?Object.fromEntries(['head','body'].map(s=>[s,model(sel[s]||w.candidates[s].at(-1))])):null;
 const assembled=hasAssembly(p)?p.assets.filter(a=>['body','head_neutral','hair'].includes(a.role)).map(a=>({role:a.role,path:a.path,url:url(a.path),normalization:a.normalization,orientation:a.orientation||null,resources:(a.resources||[]).map(r=>({path:r.path,url:url(r.path)}))})):[];
 return {
  id,updatedAt:p.savedAt||null,
  source:src?{url:url(src.path),width:src.width||null,height:src.height||null}:null,
  features:p.app?.features||'',meshSource:meshSourceOf(p),
  images,marks:marksOf(p),
  threeViews:Object.fromEntries(Object.entries(p.threeViews?.views||{}).map(([k,v])=>[k,{url:url(v.path)}])),threeView:threeViewOf(p),
  production:w?{phase:w.phase,selected:w.selected}:null,candidates,assembled,
  placements:{head:p.placements.head||null,body:p.placements.body||null,hair:p.placements.hair||null},proportion:fromPlacements(p.placements)
 };
}

// X-Filename: the file's name, URL-encoded by the Studio's client (only kept as a record in project.json).
function givenName(req){
 let given=String(req.headers['x-filename']||'');try{given=decodeURIComponent(given);}catch{}
 return given.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,'_').trim().slice(0,80);
}
// A model is opened on the user's own computer only: a small FBX can take a thousand times its size in memory, and the steps
// after it need the agent there anyway. A server's shelf has no folder.
const ownComputer=root=>{if(!shelfOf(root).dir)throw new ApiError('hosted','この工程は自分のコンピューターの Studio で行ってください。');};
// Measure the user's FBX; the reason it is refused is one of two codes the screen has words for.
async function measured(bytes,part,orientation){
 try{return (await inspectModel(bytes,{role:part,orientation})).normalization;}
 catch(e){throw new ApiError(/リグ付き/.test(e.message)?'rigged_model':'bad_model');}
}
const own=(p,steps)=>{if(meshSourceOf(p)!=='file'||!steps.includes(progressOf(p).step)||progressOf(p).finished)throw new StoreError('bad_stage','この工程では自分のモデルを登録できません。');};

export function createEarlyHandler({root=dataRoot(),writable=id=>requestStore(root).assertWritable(id)}={}){
 return async function handle(req,res,pathname){
  const m=/^\/api\/characters\/([^/]+)\/early(?:\/(source|overlay|model)(?:\/([^/]+))?)?$/.exec(pathname);
  if(!m)return false;
  try{
   const [,id,what,key]=m,method=req.method;
   const c=characterIn(root,id);
   const guard=()=>writable(id);
   if(!what){
    if(method==='GET'){const {project}=await readProject(c);return sendJSON(res,200,describeEarly(id,project)),true;}
    if(method!=='PATCH')throw new ApiError('method_not_allowed');
    const body=await readJSON(req,1024*1024);await guard();
    const allowed=['features','marks','proportion','threeView','meshSource','turn'];
    if(!Object.keys(body).length||Object.keys(body).some(k=>!allowed.includes(k)))throw new ApiError('bad_request','変更できるのは features・marks・proportion・threeView・meshSource・turn です。');
    if('meshSource' in body&&!MESH_SOURCES.includes(body.meshSource)||'turn' in body&&!['head','body'].includes(body.turn))throw new ApiError('bad_request');
    let marks,proportion;
    try{
     if('marks' in body)marks=cleanMarks(body.marks);
     if('proportion' in body){
      const v=body.proportion,num=x=>typeof x==='number'&&Number.isFinite(x),vec=o=>o&&['x','y','z'].every(k=>num(o[k])&&Math.abs(o[k])<=10);
      if(!v||!num(v.headScale)||!num(v.bodyScale)||v.headScale<=0||v.bodyScale<=0||v.headScale>10||v.bodyScale>10||!vec(v.headOff)||!vec(v.bodyOff))throw Error('頭身の値が不正です。');
      proportion=v;
     }
     if('features' in body&&typeof body.features!=='string')throw Error('残したい特徴は文字で送ってください。');
    }catch(e){throw new ApiError('bad_request',e.message);}
    if('turn' in body)ownComputer(root);
    const {project}=await updateCharacter(c,async(p,files)=>{
     p.app??={};
     // Another source starts over: meshes of the old one do not stay behind in the images step.
     if('meshSource' in body&&body.meshSource!==meshSourceOf(p)){
      if(progressOf(p).step!=='images')throw new StoreError('bad_stage','モデルの作り方は画像の工程で選びます。');
      // The Studio's Ctrl+Z gives the user's files again, which a server does not take: they would be lost.
      if(p.production)ownComputer(root);
      MODELS.undo(p);p.app.meshSource=body.meshSource;
     }
     if('turn' in body){
      own(p,['images','candidates']);
      const model=selectedCandidates(p)[body.turn];if(!model)throw new StoreError('not_found','モデルがありません。');
      const o=model.orientation||TURNED,orientation=[o[0],o[1],(o[2]+90)%360];
      model.normalization=await measured(new Uint8Array(await files.get(model.path)),body.turn,orientation);model.orientation=orientation;
     }
     if('features' in body)p.app.features=body.features.slice(0,FEATURES_LIMIT);
     if(marks)p.app.marks=marks;
     if('threeView' in body)p.app.threeView=cleanThreeView(body.threeView,threeViewOf(p));
     if(proportion){
      if(!hasAssembly(p))throw new ApiError('bad_request','組み立てが済んでから頭身を合わせます。');
      const next=toPlacements(proportion,p.placements);
      for(const k of ['head','body','hair'])p.placements[k]=cleanPlacement(next[k]);
     }
    },{snapshot:false});
    return sendJSON(res,200,describeEarly(id,project)),true;
   }
   if(what==='source'&&!key){
    if(method!=='PUT')throw new ApiError('method_not_allowed');
    const bytes=new Uint8Array(await readBody(req,SOURCE_LIMIT));await guard();
    let info;try{info=imageInfo(bytes);}catch(e){throw new ApiError('invalid_image',e.message);}
    if(!['image/png','image/jpeg','image/webp'].includes(info.mime))throw new ApiError('invalid_image','PNG・JPEG・WebP の画像を選んでください。');
    const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[info.mime];
    const name=givenName(req);
    const {project}=await updateCharacter(c,async(p,files)=>{
     const rel=`assets/source/${crypto.randomUUID()}.${ext}`;
     p.assets.push({path:rel,role:'reference',filename:name||'source.'+ext,mime:info.mime,width:info.width,height:info.height,sha256:await sha256(bytes)});
     // The replaced picture goes unless something else still points at it (a guide or an image's reference).
     const old=p.sourceImage,used=old&&(Object.values(p.threeViews?.views||{}).some(v=>v.path===old)||(p.imageLibrary?.versions||[]).some(v=>v.references.includes(old)));
     if(old&&!used)p.assets=p.assets.filter(a=>a.path!==old);
     files.set(rel,bytes);p.sourceImage=rel;
    });
    return sendJSON(res,200,describeEarly(id,project)),true;
   }
   if(what==='model'&&!key){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    await guard();own((await readProject(c)).project,['images']);
    const p=await moveStep(c,'candidates',{check:async p=>{await requireDecision(c,p,'preview');return MODELS.check(p);}});
    return sendJSON(res,200,describeEarly(id,p)),true;
   }
   if(what==='model'){
    if(method!=='PUT')throw new ApiError('method_not_allowed');
    if(!['head','body'].includes(key))throw new ApiError('bad_request');
    ownComputer(root);
    const bytes=new Uint8Array(await readBody(req,MODEL_LIMIT));await guard();
    own((await readProject(c)).project,['images','candidates']);
    const normalization=await measured(bytes,key,TURNED),name=givenName(req)||key+'.fbx';
    const {project}=await updateCharacter(c,async(p,files)=>{
     own(p,['images','candidates']);
     await adoptCandidate(p,files,key,{name:'model.fbx',data:bytes,resources:[]},normalization,{name,orientation:TURNED.slice()});
    });
    return sendJSON(res,200,describeEarly(id,project)),true;
   }
   if(what==='overlay'&&key){
    if(method!=='PUT')throw new ApiError('method_not_allowed');
    if(!IMAGE_KEYS.includes(key))throw new ApiError('bad_request');
    const bytes=await readBody(req,SOURCE_LIMIT);await guard();
    await readProject(c);   // the character exists
    if(!bytes.length){await c.remove(overlayName(key));return sendJSON(res,200,{ok:true}),true;}
    if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw new ApiError('bad_request','PNG を送ってください。');
    await c.write(overlayName(key),bytes);
    return sendJSON(res,200,{ok:true}),true;
   }
   throw new StoreError('not_found','見つかりません。');
  }catch(e){await sendError(res,e,root);return true;}
 };
}
