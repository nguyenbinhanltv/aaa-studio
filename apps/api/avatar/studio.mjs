// Xưởng nhân vật, round A2 (docs/planning/charakuru.md section 3.2): the avatar engine's routes for one Studio project,
// on the Vite server (tools/vite-avatars.ts, dev and preview) and on the local API (apps/api/server.ts).
//
//   <base> = /studio-api/v1/projects/<project>/avatars      maps to the engine's routes (server-*.mjs):
//   <base>                        /api/characters             GET list, POST {name?} create
//   <base>/import                 /api/characters/import      POST .charakit bytes
//   <base>/<c_id>[/...]           /api/characters/<c_id>/...  detail, rename, delete, restore, duplicate, thumbnail, files,
//                                                             export.vrm|charakit, remake, early, info, gaze, review, finish,
//                                                             before and take-back (the last job of the agent, HU10)
//   <base>/requests[/...]         /api/requests/...           the agent request flow (the screen's side and the agent's)
//   <base>/motions[/...]          /api/motions/...            VRMA motions of the project: list, add, change, take out, restore
//   <base>/settings[/open-folder] /api/settings/...           agent and image settings of the project
//   <base>/app                    /api/app                    which engine answers (agent-session without a URL)
//   <base>/versions               (the SQLite index)          round A8: GET the characters with finished VRM versions
//   <base>/<c_id>/versions/<n>.vrm                            GET one version's VRM (the blob in objects/)
//   <base>/<c_id>/versions/<n>/pick                           POST: the project uses this version from now on
//   <base>/<c_id>/versions/<n>/lod/<1|2>.glb                  GET a lower level of it, once pipelines/avatar/lod.mjs made them
//
// Data: AAA_HOME/projects/<project>/avatars/ holds the character folders c_xxxxxxxx (project.json stays charakit
// version 4-6, so an exported .charakit opens in the kit), .trash/, settings.json, request.json and motions/. The
// URLs in the answers name <base>, and a request's text tells the agent to call back at <base> on the server the
// screen used. After every change the SQLite index (apps/api/avatars.ts) is brought up to date.
//
// One writer: when the local API holds the Store (writer.lock) and answers, the Vite server forwards these routes to
// it with the project's owner key (never sent to the browser), and names its own address as the agent's callback.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {withMount,sendJSON,refuse} from './server-api.mjs';
import {createWizardHandler} from './server-wizard.mjs';
import {createSettingsHandler} from './server-settings.mjs';
import {createCharactersHandler,finishedVRM} from './server-characters.mjs';
import {createEarlyHandler} from './server-early.mjs';
import {createLateHandler} from './server-late.mjs';
import {createRequestsHandler} from './server-requests.mjs';
import {listCharacters} from './store/characters.mjs';
import {shelfOf} from './store/folders.mjs';
import {requestStore} from './requests/store.mjs';
import {ROOT} from '../../../pipelines/avatar/layout.mjs';
import {Fault,id as projectId,objectOf} from '../db.ts';
import {guardPath,home,withStore} from '../local.ts';
import {indexAvatars,addAvatarVersion,avatarIndex,avatarVersionByHash,avatarVersionFile,pickAvatarVersion,versionInUse} from '../avatars.ts';
import {sendKept} from '../ranges.ts';
import { listProjects } from '../projects.ts';
import { repoPackages, resolveProject } from '../registry.ts';
import { WORKSHOP } from '../routes/workshop.ts';
import { matcher } from '../routes/route.ts';
export const ENGINE_VERSION='2.0.0';
export const baseOf=project=>`/studio-api/v1/projects/${project}/avatars`;
/** [, project, rest, search] of a URL under /studio-api/v1/projects/<project>/avatars. */
export const AVATAR_ROUTE=/^\/studio-api\/v1\/projects\/([^/?#]+)\/avatars(\/[^?#]*)?(\?[^#]*)?$/;

/** The project's character store. Not created here: the engine makes folders when it writes. */
export function avatarRoot(project,h=home()){
 projectId.parse(project);
 const root=guardPath(path.join(h,'projects',project,'avatars'));
 if(root.toLowerCase().startsWith(ROOT.toLowerCase()+path.sep)||root.startsWith('\\\\'))throw new Fault('USE_LOCAL_DIRECTORY_OUTSIDE_REPO');
 return root;
}

/** The registry's decision on a project (apps/api/registry.ts): the same one the editor, notes, QA and VFX routes use.
 *  An installed package, a local project or an id the owner lists in AAA_PROJECTS; a folder with only project.json is
 *  not opened (PROJECT_UNSUPPORTED), and a package left out of the allow list is refused (PROJECT_NOT_AUTHORIZED). */
export async function projectAccess(project,env=process.env){
 const locals=String(project).startsWith('local-')?await listProjects():[];
 return resolveProject(project,{scan:repoPackages(),locals:()=>locals,env});
}

// The engine's path for the part after <base>.
const TOP=new Set(['requests','motions','settings','app']);
export function enginePath(rest=''){
 const parts=rest.split('/').filter(Boolean);
 if(!parts.length)return '/api/characters';
 return (TOP.has(parts[0])?'/api/':'/api/characters/')+parts.join('/');
}

// One set of handlers per shelf, so each project keeps its own request state.
const engines=new WeakMap();
function engine(root){
 if(!engines.has(root))engines.set(root,[
  createWizardHandler({root}),createSettingsHandler({root}),createEarlyHandler({root}),createLateHandler({root}),
  createRequestsHandler({root,kit:ROOT,version:ENGINE_VERSION}),createCharactersHandler({root})]);
 return engines.get(root);
}

/** Bring the project's index up to date; `finished`: a character whose finished VRM is kept as a new version. */
export async function syncIndex(index,project,at,finished=null,reviewed=null){
 const root=shelfOf(at);
 await root.indexed(index,async()=>[await listCharacters(root),await requestStore(root).current()],
  (s,[items,r])=>indexAvatars(s,project,items.map(({id,name,updatedAt,step,level,finished,error})=>({id,name,updatedAt,step,level,finished,error})),
   r&&{id:r.id,characterId:r.characterId,kind:r.kind,stage:r.stage}));
 const vrm=reviewed?{bytes:reviewed}:finished&&await finishedVRM(root,finished).catch(()=>null);
 if(vrm)return index(s=>addAvatarVersion(s,project,finished,vrm.bytes));
}

// Round A8: the finished VRM versions are read from the index, not the engine (docs/architecture/local.md#characters).
const VERSIONS=/^\/(?:versions|(c_[0-9a-z]{8})\/versions\/([1-9][0-9]{0,8})(\.vrm|\/pick|\/lod\/[12]\.glb))$/;
/** One character of the index as the Studio's item list reads it: the versions with their URLs, newest first. */
const versionsOf=async(base,r,root)=>({id:r.id,name:r.name,status:r.status,current:r.current,
 versions:await Promise.all(r.versions.map(async v=>{const url=`${base}/${r.id}/versions/${v.version}`,levels=await levelsOf(root,r.id,v.hash);
  return {...v,url:url+'.vrm',...(levels.length?{levels:levels.map((l,i)=>({url:`${url}/lod/${i+1}.glb`,distance:l.distance,triangles:l.triangles}))}:{})};}))});
/** The lower levels of one finished VRM (its SHA-256), as pipelines/avatar/lod.mjs left them among the character's work files; none before. */
async function levelsOf(root,avatar,hash){
 const c=root.character(avatar),dir=`work/lod/${hash}`;
 try{
  const r=JSON.parse(await c.read(dir+'/report.json'));if(r?.source!==hash)return [];
  const levels=[1,2].map(i=>({...r.levels[i],name:`${dir}/lod${i}.glb`})),there=await c.stats(levels.map(l=>l.name));
  return levels.filter(l=>Number.isFinite(l.distance)&&there.has(l.name)).map(l=>({...l,at:there.get(l.name).at}));
 }catch{return [];}
}
async function serveVersions(req,res,{project,m,index,root,only}){
 const base=baseOf(project),[,avatar,n,what]=m,version=Number(n),method=req.method;
 const want=what==='/pick'?'POST':'GET';
 if(method!==want&&!(want==='GET'&&method==='HEAD'))return refuse(res,'method_not_allowed');
 if(!index)return refuse(res,'store_busy');
 try{
  const out=await index(async s=>{
   if(!avatar)return Promise.all((await avatarIndex(s,project)).map(r=>only?{...r,versions:r.versions.filter(v=>only.has(v.hash))}:r).filter(r=>r.versions.length).map(r=>versionsOf(base,r,root)));
   if(want==='GET'){
    const {hash,bytes}=await avatarVersionFile(s,project,avatar,version),level=/^\/lod\/([12])/.exec(what)?.[1];
    if(only&&!only.has(hash))throw new Fault('NOT_FOUND');
    if(!level)return {kept:{files:s.files,name:objectOf(project,hash),hash,bytes}};
    const l=(await levelsOf(root,avatar,hash))[level-1];if(!l)throw new Fault('NOT_FOUND');
    const etag=`"${hash}-lod${level}-${Math.round(l.at)}"`;
    return req.headers['if-none-match']===etag?{etag}:{etag,bytes:await root.character(avatar).read(l.name)};
   }
   await pickAvatarVersion(s,project,avatar,version);
   return versionsOf(base,(await avatarIndex(s,project)).find(r=>r.id===avatar),root);
  });
  if(out===null||out===undefined)return refuse(res,'store_busy');
  if(!avatar||want==='POST')return sendJSON(res,200,out);
  if(out.kept)return await sendKept(req,res,out.kept,'model/gltf-binary');
  const {etag,bytes}=out;
  if(!bytes){res.writeHead(304,{ETag:etag});return res.end();}
  res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length,'Cache-Control':'no-cache',ETag:etag,'X-Content-Type-Options':'nosniff'});
  res.end(method==='HEAD'?undefined:bytes);
 }catch(e){
  if(!(e instanceof Fault))throw e;
  refuse(res,e.message==='NOT_FOUND'?'not_found':'bad_request');
 }
}

/** What the table of addresses (../routes/workshop.ts) has at a path, by method; the engine sees nothing else. The address
 *  with the fewest open parts goes first: "settings" is no character. */
const LISTED=Object.values(WORKSHOP).map(row=>({row,open:row.api.split('{').length,match:matcher(row.api)})).sort((a,b)=>a.open-b.open);
function rowOf(method,project,rest){
 const at=[baseOf(project),...rest.split('/').filter(Boolean)].join('/'),here=LISTED.filter(r=>r.match(at)).map(r=>r.row);
 return here.find(r=>r.method===(method==='HEAD'?'GET':method))??(here.length?'method_not_allowed':'not_found');
}

/** Serve one request on this process. index(fn) runs fn with an open Store (or skips when none can be had); `root`: where the
 *  project's characters stand, a folder or a shelf (store/folders.mjs). `only`: for somebody who looks at the project, the
 *  finished versions with these files and nothing else. `member`: somebody edits it with its owner. */
export async function serveAvatars(req,res,{project,rest='',search='',callback,index,only,member,root:at=avatarRoot(project)}){
 const root=shelfOf(at);
 const row=rowOf(req.method,project,rest);
 if(typeof row==='string')return refuse(res,row);
 const m=VERSIONS.exec(rest);
 if(only&&(!m||!['GET','HEAD'].includes(req.method)))return refuse(res,'look_only');
 // The versions are read once the writes that came before have reached the index (it follows each answer).
 if(m)return (await writing.get(root),serveVersions(req,res,{project,m,index,root,only}));
 const write=!['GET','HEAD'].includes(req.method);
 if(!write)return serveEngine(req,res,{project,rest,search,callback,index,root,row});
 const earlier=writing.get(root),job=serveEngine(req,res,{project,rest,search,callback,index,member,root,row,earlier});
 const all=Promise.all([earlier,job]).catch(()=>{});
 writing.set(root,all);
 try{return await job;}finally{if(writing.get(root)===all)writing.delete(root);}
}
/** The writes of each store still being served or indexed. */
const writing=new WeakMap();
async function serveEngine(req,res,{project,rest,search,callback,index,member,root,row,earlier}){
 const base=baseOf(project),pathname=enginePath(rest);
 req.url=pathname+search;
 const write=!['GET','HEAD'].includes(req.method);
 // Hoàn tất, and an agent's complete on a finished character (a change in Đã xong), keep the VRM as a version.
 // Taking a job back, or its result, puts the version in use again that the project had with that state (HU10). It is noted when
 // a job ends, however it ends, and at each change; a taking back itself never makes a version.
 let of=null,what='',job=null;
 if(write){
  const m=/^\/api\/characters\/(c_[0-9a-z]{8})\/(finish|take-back)$/.exec(pathname);
  if(m)[,of,what]=m;
  else if((what=/^\/api\/requests\/r_[0-9a-z]{10}\/(complete|fail|close)$/.exec(pathname)?.[1]??''))of=(await requestStore(root).current())?.characterId??null;
  if(of&&what!=='finish'&&index)await earlier,job={was:(await requestStore(root).keptJobs()).get(of)?.side,used:await index(s=>versionInUse(s,project,of))};
 }
 // Keep the approved bytes from inside the character lock even if another edit arrives before indexing.
 let reviewed=null;
 // The Wizard can be opened on a finished character and its author can change. Only
 // the indexed bytes tell whether this comparison already has a project version.
 const reviewedVersion=async(id,hash)=>{
  if(write||!index||!hash)return;
  await writing.get(root);
  const file=await index(s=>avatarVersionByHash(s,project,id,hash));
  if(file)return Number(file.version);
 };
 await withMount({characters:base,api:base,callback,member,row,reviewedVersion,keepReviewed:bytes=>{reviewed=bytes;}},async()=>{
  for(const handle of engine(root))if(await handle(req,res,pathname))return;
  refuse(res,'not_found');
 });
 // One that answers with an error may have changed the two all the same (a paper that could not be written).
 if(write&&index&&(res.statusCode<400||what==='take-back'))await (async()=>{
  const now=job&&(await requestStore(root).keptJobs()).get(of)?.side;
  const back=now&&now!==job.was&&job.used!==null?await requestStore(root).noteUsed(of,now==='before'?'after':'before',job.used):null;
  await syncIndex(index,project,root,what==='finish'||what==='complete'?of:null,reviewed);
  if(back)await index(s=>pickAvatarVersion(s,project,of,back));
 })().catch(e=>console.warn('avatar index: '+e.message));
}

/** Run fn with the Store opened in this process; skipped while another process holds it. */
export async function localIndex(fn){
 try{return await withStore(fn);}
 catch(e){if(!(e instanceof Fault&&e.message==='WRITER_BUSY'))throw e;}
 console.warn('avatar index: the Store is busy; the local API indexes the project when it starts');
 return null;
}

/** The address the agent calls back: this server as the screen reached it (loopback only), at the project's base. */
export function callbackFor(req,project){
 const host=String(req.headers.host||'');
 return (/^(127\.0\.0\.1|localhost):\d{1,5}$/.test(host)?`http://${host}`:`http://127.0.0.1:${req.socket.localPort}`)+baseOf(project);
}
/** A callback a forwarding Vite server names (X-Avatar-Callback), if it is a loopback address of this project's base. */
export function callbackFrom(header,project,fallback){
 const v=String(header||''),base=baseOf(project);
 return v.endsWith(base)&&/^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/.test(v.slice(0,-base.length))?v:fallback;
}

// Is the Store held by another process (the local API, a backup, an import)?
function storeHeld(h=home()){
 const lock=path.join(h,'writer.lock');
 if(!fs.existsSync(lock))return false;
 let db=null;
 try{db=new DatabaseSync(lock);db.exec('begin exclusive');db.exec('rollback');return false;}
 catch{return true;}
 finally{try{db?.close();}catch{}}
}
const apiPort=()=>Number(process.env.AAA_PORT||47831);
function ownerKey(project,h=home()){try{return fs.readFileSync(path.join(h,'sessions',project,'owner.key'),'utf8').trim()||null;}catch{return null;}}
function apiUp(port){
 return new Promise(done=>{
  const r=http.get({host:'127.0.0.1',port,path:'/health',headers:{host:`127.0.0.1:${port}`},timeout:800},res=>{let t='';res.on('data',b=>t+=b);res.on('end',()=>done(res.statusCode===200&&t.includes('"ready":true')));});
  r.on('error',()=>done(false));r.on('timeout',()=>{r.destroy();done(false);});
 });
}
const FORWARD=['content-type','content-length','transfer-encoding','range','x-filename'];
function forward(req,res,{key,callback,port}){
 return new Promise(done=>{
  const headers={host:`127.0.0.1:${port}`,authorization:'Bearer '+key,'x-avatar-callback':callback};
  for(const k of FORWARD)if(req.headers[k]!==undefined)headers[k]=req.headers[k];
  const out=http.request({host:'127.0.0.1',port,method:req.method,path:req.url,headers},back=>{
   res.writeHead(back.statusCode||502,back.headers);back.pipe(res);back.on('end',done);back.on('error',done);
  });
  out.on('error',()=>{refuse(res,'internal','The local API did not answer.');done();});
  req.pipe(out);
 });
}

/** The Vite server's side: a known project, served here or by the local API when that holds the Store. */
export async function serveStudio(req,res,{project,rest='',search=''}){
 try{
  const access=await projectAccess(project);
  if(access.status!=='available')return refuse(res,access.code.toLowerCase(),access.message);
  const callback=callbackFor(req,project),port=apiPort();
  if(storeHeld()){
   const key=ownerKey(project),up=await apiUp(port);
   if(key&&up)return await forward(req,res,{key,callback,port});
   // The API holds the Store but opened no session for this project (started with another AAA_PROJECTS): writing
   // here would bypass the one writer, so say so, as the editor route does.
   if(up)return refuse(res,'project_not_open_in_api');
  }
  await serveAvatars(req,res,{project,rest,search,callback,index:localIndex});
 }catch(e){
  if(!(e instanceof Fault))console.error(e);
  refuse(res,e instanceof Fault?'bad_request':'internal');
 }
}
