// /api/characters: the character list and its operations (plan.md section 2).
import path from 'node:path';
import {dataRoot,validId} from './store/paths.mjs';
import {readSettings} from './store/settings.mjs';
import {openJson} from '../json.ts';
import {characterIn} from './store/folders.mjs';
import {readProject,checkFiles,writeKit,StoreError,KIT_LIMIT,STATE_LIMIT} from './store/project-folder.mjs';
import {listCharacters,summarize,createCharacter,renameCharacter,duplicateCharacter,trashCharacter,restoreCharacter,importCharacter,setThumbnail,characterFile} from './store/characters.mjs';
import {currentReviewVRM,finalizeVRM} from '../../../packages/avatar/review-vrm.mjs';
import {sendJSON,sendError,bodyFile,readJSON,writer,attachment,ApiError,charactersBase} from './server-api.mjs';
import {lateDetail} from './server-late.mjs';   // ⑥
import {requestStore,summary} from './requests/store.mjs';
import {differs} from './requests/before.mjs';
import {describeEarly} from './server-early.mjs';
import {progressOf} from './store/progress.mjs';

export const THUMB_LIMIT=100*1024**2;
const MIME={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.vrm':'model/gltf-binary','.glb':'model/gltf-binary','.vrma':'model/gltf-binary','.fbx':'application/octet-stream','.blend':'application/octet-stream'};

export const fileURL=(id,rel,version)=>`${charactersBase()}/${id}/files/${rel.split('/').map(encodeURIComponent).join('/')}${version?'?v='+version:''}`;
function present(item){
 if(!item)return item;
 const {thumb,...rest}=item;
 return {...rest,thumb:{kind:thumb.kind,url:thumb.path?fileURL(item.id,thumb.path,thumb.version):null}};
}
// ④ requests: `job` is the summary of the request in progress for the character (or null), `ended` how its last ones ended,
// the newest first (HU8), and `kept` the last one while the state from before it is kept, so that it can be taken back (HU10).
// Both only where agents work: on this computer, and only when there was one.
async function withJob(root,items){
 const store=requestStore(root),r=await store.current(),here=!!store.shelf.dir,ended=here?await store.endedJobs():new Map(),kept=here?await store.keptJobs():new Map();
 return items.map(c=>({...c,job:r&&r.characterId===c.id?summary(r):null,...(ended.get(c.id)?{ended:ended.get(c.id)}:{}),...(kept.get(c.id)?{kept:kept.get(c.id)}:{})}));
}
async function item(root,id){const s=await summarize(root,id);if(!s)throw new StoreError('not_found','キャラクターが見つかりません。');return (await withJob(root,[present(s)]))[0];}
export const characterItem=item;

// The VRM to hand out for a finished character: the exported one (1.1.x vrmExport),
// otherwise the verified review VRM with the saved model information.
export async function finishedVRM(root,id){
 const c=characterIn(root,id),{project:p}=await readProject(c);
 if(!(await summarize(root,id)).finished)throw new ApiError('not_finished','完成したキャラクターだけ VRM を書き出せます。');
 if(p.vrmExport&&p.documents.some(d=>d.path===p.vrmExport.path)){const bytes=await c.read(p.vrmExport.path);if(bytes)return {name:p.name,bytes};}
 const review=currentReviewVRM(p),bytes=review&&await c.read(review.path);
 // Its description is opened: as large as a project.json may be, no larger, and with no more in it.
 if(!bytes||bytes.length<20||bytes.readUInt32LE(12)>STATE_LIMIT)throw new ApiError('no_vrm','書き出せる VRM がまだありません。');
 try{openJson(bytes.subarray(20,20+bytes.readUInt32LE(12)));return {name:p.name,bytes:finalizeVRM(new Uint8Array(bytes),p.vrmMetadata??{},{gazeScale:p.gazeScale})};}
 catch(e){throw new ApiError('no_vrm','VRM を書き出せません: '+e.message);}
}

/** What a step shows of a character beside its pictures: the addresses of the model with its bones and of the authored face. */
async function detailOf(p,id,c){
 const vrm=p.vrmExport&&p.documents.some(d=>d.path===p.vrmExport.path)?p.vrmExport:currentReviewVRM(p),{expressions,...late}=await lateDetail(p,id,c);   // ⑥
 return {...late,files:{source:p.sourceImage?fileURL(id,p.sourceImage):null,vrm:vrm?fileURL(id,vrm.path):null,expressions}};
}
/** The other state of a character around its last job (HU10), as the steps show it. */
async function beforeOf(root,id){
 const {other,project,...said}=await requestStore(root).lookBack(id),{step,finished}=progressOf(other),{files,gazeScale}=await detailOf(other,id,characterIn(root,id));
 return {...said,step,finished,changed:differs(other,project),early:describeEarly(id,other),files,gazeScale};
}

async function sendFile(req,res,{size,stream},rel){
 const type=MIME[path.extname(rel).toLowerCase()]||'application/octet-stream';
 const headers={'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
 const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
 let start=0,end=size-1,status=200;
 if(range&&size>0&&(range[1]||range[2])){
  if(range[1]){start=Number(range[1]);if(range[2])end=Math.min(Number(range[2]),size-1);}
  else start=Math.max(0,size-Number(range[2]));
  if(start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}
  status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;
 }
 headers['Content-Length']=size?end-start+1:0;
 res.writeHead(status,headers);
 if(req.method==='HEAD'||!size)return res.end();
 await new Promise((resolve)=>{const s=stream(start,end);s.on('error',()=>{res.destroy();resolve();});s.on('end',resolve);res.on('close',()=>{s.destroy();resolve();});s.pipe(res);});
}

// What a duplicate's name ends with, in the language of the app (English for anything else).
export const COPY_SUFFIX={ja:' のコピー',en:' (copy)',ko:' 복사본','zh-CN':' 的副本'};
export function createCharactersHandler({root=dataRoot()}={}){
 const language=async()=>{try{return (await readSettings(root)).language;}catch{return 'ja';}};
 return async function handle(req,res,pathname){
  if(pathname!=='/api/characters'&&!pathname.startsWith('/api/characters/'))return false;
  try{
   const route=new URL(req.url,'http://localhost'),parts=pathname.split('/').slice(3),method=req.method;
   if(!parts.length){
    if(method==='GET')return sendJSON(res,200,await withJob(root,(await listCharacters(root)).map(present))),true;
    if(method==='POST'){
     const body=await readJSON(req),lang=await language();
     const id=await createCharacter(root,{name:body.name,defaultName:{ja:'新しいキャラクター',ko:'새 캐릭터','zh-CN':'新角色'}[lang]||'New character'});
     return sendJSON(res,201,await item(root,id)),true;
    }
    throw new ApiError('method_not_allowed');
   }
   if(parts[0]==='import'&&parts.length===1){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    const gone=new AbortController();res.once('close',()=>gone.abort());
    const id=await bodyFile(req,KIT_LIMIT,file=>importCharacter(root,file,{signal:gone.signal}));
    return sendJSON(res,201,await item(root,id)),true;
   }
   const id=parts[0];if(!validId(id))throw new StoreError('not_found','キャラクターが見つかりません。');
   const action=parts[1];
   if(parts.length===1){
    if(method==='GET'){
     const result=await item(root,id),c=characterIn(root,id);
     const detail=await readProject(c).then(({project})=>detailOf(project,id,c)).catch(()=>({files:{source:null,vrm:null}}));
     return sendJSON(res,200,{...result,...detail}),true;
    }
    if(method==='PATCH'){
     const body=await readJSON(req);
     if(Object.keys(body).some(k=>k!=='name')||!Object.hasOwn(body,'name'))throw new ApiError('bad_request','変更できるのは名前（name）だけです。');
     await requestStore(root).assertWritable(id);   // ④: not while the agent works on it
     await renameCharacter(root,id,body.name);
     return sendJSON(res,200,await item(root,id)),true;
    }
    if(method==='DELETE'){await item(root,id);await requestStore(root).assertWritable(id);await trashCharacter(root,id);await requestStore(root).forget(id);return sendJSON(res,200,{ok:true,id}),true;}
    throw new ApiError('method_not_allowed');
   }
   if(action==='restore'&&parts.length===2){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    await restoreCharacter(root,id);
    return sendJSON(res,200,await item(root,id)),true;
   }
   if(action==='before'&&parts.length===2){
    if(method!=='GET')throw new ApiError('method_not_allowed');
    return sendJSON(res,200,await beforeOf(root,id)),true;
   }
   if(action==='take-back'&&parts.length===2){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    const {job,to}=await readJSON(req);
    if(!['before','after'].includes(to))throw new ApiError('bad_request');
    await requestStore(root).takeBack(id,{id:job,to});
    return sendJSON(res,200,await item(root,id)),true;
   }
   if(action==='duplicate'&&parts.length===2){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    const {name}=await readJSON(req);
    const copy=await duplicateCharacter(root,id,{suffix:COPY_SUFFIX[await language()]||' (copy)',name});
    return sendJSON(res,201,await item(root,copy)),true;
   }
   if(action==='thumbnail'&&parts.length===2){
    if(method!=='PUT')throw new ApiError('method_not_allowed');
    const kind=route.searchParams.get('kind')||'custom';
    if(!['custom','snapshot'].includes(kind))throw new ApiError('bad_request','kind は custom か snapshot を指定してください。');
    await bodyFile(req,THUMB_LIMIT,file=>setThumbnail(root,id,file,{kind}));
    return sendJSON(res,200,await item(root,id)),true;
   }
   if(action==='files'&&parts.length>2){
    if(method!=='GET'&&method!=='HEAD')throw new ApiError('method_not_allowed');
    let rel;try{rel=parts.slice(2).map(decodeURIComponent).join('/');}catch{throw new ApiError('bad_request');}
    await sendFile(req,res,await characterFile(root,id,rel),rel);return true;
   }
   if(action==='export.vrm'&&parts.length===2){
    if(method!=='GET')throw new ApiError('method_not_allowed');
    const {name,bytes}=await finishedVRM(root,id);
    res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length,'Content-Disposition':attachment(name,'.vrm'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(bytes);return true;
   }
   if(action==='export.charakit'&&parts.length===2){
    if(method!=='GET')throw new ApiError('method_not_allowed');
    const c=characterIn(root,id),{project}=await readProject(c);
    await checkFiles(c,project);   // fail before the download starts when a file is missing
    res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':attachment(project.name,'.charakit'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    await writeKit(c,writer(res));res.end();return true;
   }
   throw new StoreError('not_found','見つかりません。');
  }catch(e){await sendError(res,e,root);return true;}
 };
}
