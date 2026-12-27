// ④ /api/requests: the request flow between the screen and the agent (plan.md section 4),
// /api/characters/:id/remake, and /api/app (which kit answers on this port).
//
// Other handlers refuse screen saves while the agent works on a character with
//   import {requestStore} from './requests/store.mjs';
//   await requestStore(root).assertWritable(characterId);   // throws 409 `locked`
import fs from 'node:fs/promises';
import path from 'node:path';
import {readSettings} from './store/settings.mjs';
import {readProject,StoreError} from './store/project-folder.mjs';
import {characterIn} from './store/folders.mjs';
import {sniffThumbnail} from './store/characters.mjs';
import {dataRoot,validId} from './store/paths.mjs';
import {ROOT} from '../../../pipelines/avatar/layout.mjs';
import {requestStore,publicRequest,moveStep,validRequestId} from './requests/store.mjs';
import {jobFolder,attachmentFolder,publishJob} from './wizard/staging.mjs';
import {buildRequestText} from './requests/text.mjs';
import {kindFor,pick} from './requests/kind.mjs';
import {remakeCharacter} from './requests/remake.mjs';
import {characterItem,fileURL,COPY_SUFFIX} from './server-characters.mjs';
import {sendJSON,sendError,readJSON,readBody,ApiError,callbackBase} from './server-api.mjs';

export const APP_NAME='charakuru';
export const ATTACH_LIMIT=20*1024**2;
// Pictures the screen sends with a request (the free request's "今の画面の画像").
const attachmentDir=requestId=>'work/requests/'+requestId;
/** Where the agent opens them: in the character's folder, or at their addresses when it has none (the server). */
async function attachments(c,requestId){
 return (await c.list(attachmentDir(requestId))).map(f=>f.name).filter(n=>!n.endsWith('.tmp')).sort().map(n=>c.folder?path.join(c.folder,n).replaceAll('\\','/'):fileURL(c.id,n));
}

export function createRequestsHandler({root=dataRoot(),kit=ROOT,port=8766,version='2.0.0'}={}){
 const store=requestStore(root);
 const language=async()=>{try{return (await readSettings(root)).language;}catch{return 'ja';}};
 // The address the agent calls back: the Studio's mount names it (the exact route base); otherwise this server's origin.
 const origin=req=>{const named=callbackBase();if(named)return named;const host=String(req.headers.host||'');return /^(127\.0\.0\.1|localhost):\d{1,5}$/.test(host)?`http://${host}`:`http://127.0.0.1:${port}`;};
 async function character(id){
  const c=characterIn(root,id),{project}=await readProject(c);
  return {c,project};
 }
 // The project-AGENTS.md of the kit becomes the character folder's AGENTS.md (an agent that
 // opens the folder finds the way back to the kit). Best effort.
 async function entry(c){
  if(c.folder)try{await c.write('AGENTS.md',await fs.readFile(path.join(kit,'.agents','avatar','project-AGENTS.md')));}catch{}
 }

 return async function handle(req,res,pathname){
  const method=req.method;
  if(pathname==='/api/app'){
   if(method==='GET')sendJSON(res,200,{name:APP_NAME,version,appRoot:kit});
   else await sendError(res,new ApiError('method_not_allowed'),root);
   return true;
  }
  const remake=/^\/api\/characters\/([^/]+)\/remake$/.exec(pathname);
  if(!remake&&pathname!=='/api/requests'&&!pathname.startsWith('/api/requests/'))return false;
  try{
   if(remake){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    const id=remake[1],body=await readJSON(req),copy=body.copy===true,lang=await language();
    await character(id);
    if(!copy)await store.assertWritable(id);
    const target=await remakeCharacter(root,id,{from:body.from,copy,revision:body.revision,suffix:COPY_SUFFIX[lang]||' (copy)',name:body.name});
    return sendJSON(res,copy?201:200,await characterItem(root,target)),true;
   }
   const parts=pathname.split('/').slice(3);
   if(!parts.length){
    if(method!=='POST')throw new ApiError('method_not_allowed');
    const body=await readJSON(req,256*1024),lang=await language();
    const {project}=await character(body.characterId);
    const request=await store.create({characterId:body.characterId,kind:body.kind,input:body.input,id:body.id,text:body.text,preview:body.preview===true,lang,project});
    const text=buildRequestText({request,character:project,kind:store.kinds[request.kind],origin:origin(req),kitDir:kit,lang});
    return sendJSON(res,body.preview===true?200:201,{request:publicRequest(request),text}),true;
   }
   if(parts[0]==='current'&&parts.length===1){
    if(method!=='GET')throw new ApiError('method_not_allowed');
    return sendJSON(res,200,publicRequest(await store.current())),true;
   }
   const [id,action]=parts;
   if(parts.length!==2||!(validRequestId(id)||validId(id)&&action==='begin'))throw new StoreError('not_found','見つかりません。');
   if(action==='attachment'){
    if(method!=='PUT')throw new ApiError('method_not_allowed');
    const r=await store.current();
    if(!r||r.id!==id)throw new StoreError('not_found','依頼が見つかりません。');
    const bytes=await readBody(req,ATTACH_LIMIT),type=sniffThumbnail(bytes);
    if(!type||type.kind!=='image'||type.ext==='gif')throw new ApiError('bad_request','添える画像は PNG・JPEG・WebP にしてください。');
    const name=`screen.${type.ext}`;
    const c=characterIn(root,r.characterId),file=`${attachmentDir(r.id)}/${name}`;
    if(r.wizard)await store.serial(async()=>{
     const live=await store.find(id);
     if(live.stage==='failed')throw new StoreError('bad_stage','Wizard');
     await attachmentFolder(c,live).write(file,bytes);
    });
    else await c.write(file,bytes);
    return sendJSON(res,200,{ok:true,name}),true;
   }
   if(method!=='POST')throw new ApiError('method_not_allowed');
   const body=await readJSON(req);
   if(action==='begin'){
    const {request:r,resumed}=await store.begin(id,typeof body.kind==='string'?body.kind:undefined);
    const {c:live,project}=await character(r.characterId);
    const c=r.wizard?jobFolder(live,r):live,folder=c.folder?.replaceAll('\\','/')??null,kind=kindFor(store.kinds[r.kind],r.input),lang=r.lang;
    await entry(c);
    return sendJSON(res,200,{request:publicRequest(r),resumed,
     character:{id:r.characterId,name:project.name,folder,project:folder&&folder+'/project.json'},
     title:pick(kind.title,lang),skills:kind.skills,make:pick(kind.make,lang),attachments:await attachments(c,r.id),language:lang}),true;
   }
   if(action==='progress'){
    const r=await store.progress(id,{step:body.step,steps:body.steps,line:body.line});
    return sendJSON(res,200,{ok:true,stage:r.stage,index:r.index,progress:r.progress}),true;
   }
   if(action==='complete'){
    const r=await store.complete(id,(r,kind,keep)=>r.wizard?publishJob(characterIn(root,r.characterId),r,kind,keep):moveStep(characterIn(root,r.characterId),kind.to,{check:p=>kind.check(p,r.input||{})}));
    return sendJSON(res,200,{ok:true,step:r.to,...(r.same.length?{same:r.same}:{})}),true;
   }
   if(action==='fail'){const r=await store.fail(id,body.reason);return sendJSON(res,200,{ok:true,stage:r.stage}),true;}
   if(action==='cancel')return sendJSON(res,200,await store.cancel(id)),true;
   if(action==='dismiss')return sendJSON(res,200,await store.dismiss(id)),true;
   if(action==='close')return sendJSON(res,200,await store.close(id)),true;   // A7: a request past its time limit
   throw new StoreError('not_found','見つかりません。');
  }catch(e){await sendError(res,e,root);return true;}
 };
}
