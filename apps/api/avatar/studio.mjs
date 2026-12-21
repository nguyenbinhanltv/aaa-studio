// Xưởng nhân vật, round A2 (docs/planning/charakuru.md section 3.2): the avatar engine's routes for one Studio project,
// on the Vite server (tools/vite-vrm.ts, dev and preview) and on the local API (apps/api/server.ts).
//
//   <base> = /studio-api/v1/projects/<project>/avatars      maps to the engine's routes (server-*.mjs):
//   <base>                        /api/characters             GET list, POST {name?} create
//   <base>/import                 /api/characters/import      POST .charakit bytes
//   <base>/<c_id>[/...]           /api/characters/<c_id>/...  detail, rename, delete, duplicate, thumbnail, files,
//                                                             export.vrm|charakit, remake, early, info, gaze, review, finish
//   <base>/requests[/...]         /api/requests/...           the agent request flow (the screen's side and the agent's)
//   <base>/motions[/...]          /api/motions/...            VRMA motions of the project
//   <base>/settings[/open-folder] /api/settings/...           agent and image settings of the project
//   <base>/app                    /api/app                    which engine answers (agent-session without a URL)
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
import {withMount,sendJSON} from './server-api.mjs';
import {createSettingsHandler} from './server-settings.mjs';
import {createCharactersHandler,finishedVRM} from './server-characters.mjs';
import {createEarlyHandler} from './server-early.mjs';
import {createLateHandler} from './server-late.mjs';
import {createRequestsHandler} from './server-requests.mjs';
import {listCharacters} from './store/characters.mjs';
import {requestStore} from './requests/store.mjs';
import {ROOT} from '../../../pipelines/avatar/layout.mjs';
import {Store,Fault,home,guardPath,id as projectId} from '../db.ts';
import {indexAvatars,addAvatarVersion} from '../avatars.ts';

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

/** A project the Vite server may open: one in projects/<id>/project.json of the repo, or named by AAA_PROJECTS. */
export function knownProject(project,env=process.env){
 if(!projectId.safeParse(project).success)return false;
 const listed=String(env.AAA_PROJECTS||env.AAA_PROJECT||'').split(',').map(s=>s.trim());
 return listed.includes(project)||fs.existsSync(path.join(ROOT,'projects',project,'project.json'));
}

// The engine's path for the part after <base>.
const TOP=new Set(['requests','motions','settings','app']);
export function enginePath(rest=''){
 const parts=rest.split('/').filter(Boolean);
 if(!parts.length)return '/api/characters';
 return (TOP.has(parts[0])?'/api/':'/api/characters/')+parts.join('/');
}

// One set of handlers per store, so each project keeps its own request state.
const engines=new Map();
function engine(root){
 if(!engines.has(root))engines.set(root,[
  createSettingsHandler({root}),createEarlyHandler({root}),createLateHandler({root}),
  createRequestsHandler({root,kit:ROOT,version:ENGINE_VERSION}),createCharactersHandler({root})]);
 return engines.get(root);
}

/** Bring the project's index up to date; `finished`: a character whose finished VRM is kept as a new version. */
export async function syncIndex(index,project,root,finished=null){
 const items=await listCharacters(root),r=await requestStore(root).current();
 let vrm=null;
 if(finished&&items.find(c=>c.id===finished)?.finished)vrm=(await finishedVRM(root,finished).catch(()=>null))?.bytes??null;
 return index(s=>{
  indexAvatars(s,project,items.map(({id,name,updatedAt,step,level,finished,error})=>({id,name,updatedAt,step,level,finished,error})),
   r&&{id:r.id,characterId:r.characterId,kind:r.kind,stage:r.stage});
  if(vrm)return addAvatarVersion(s,project,finished,vrm);
 });
}

/** Serve one request on this process. index(fn) runs fn with an open Store (or skips when none can be had). */
export async function serveAvatars(req,res,{project,rest='',search='',callback,index,root=avatarRoot(project)}){
 const base=baseOf(project),pathname=enginePath(rest);
 req.url=pathname+search;
 const write=!['GET','HEAD'].includes(req.method);
 // Hoàn tất, and an agent's complete on a finished character (a change in Đã xong), keep the VRM as a version.
 let finished=null;
 if(write){
  const m=/^\/api\/characters\/(c_[0-9a-z]{8})\/finish$/.exec(pathname);
  if(m)finished=m[1];
  else if(/^\/api\/requests\/r_[0-9a-z]{10}\/complete$/.test(pathname))finished=(await requestStore(root).current())?.characterId??null;
 }
 await withMount({characters:base,api:base,callback},async()=>{
  for(const handle of engine(root))if(await handle(req,res,pathname))return;
  sendJSON(res,404,{error:{code:'not_found',message:'Not found'}});
 });
 if(write&&index&&res.statusCode<400)await syncIndex(index,project,root,finished).catch(e=>console.warn('avatar index: '+e.message));
}

/** Run fn with the Store opened in this process, one at a time; skipped while another process holds it. */
let queue=Promise.resolve();
export function localIndex(fn){
 const run=queue.then(()=>{
  let s;
  try{s=new Store();}catch(e){if(e instanceof Fault&&e.message==='WRITER_BUSY'){console.warn('avatar index: the Store is busy; the local API indexes the project when it starts');return null;}throw e;}
  try{return fn(s);}finally{s.close();}
 });
 queue=run.catch(()=>{});
 return run;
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
  out.on('error',()=>{if(!res.headersSent)sendJSON(res,502,{error:{code:'internal',message:'The local API did not answer.'}});else res.destroy();done();});
  req.pipe(out);
 });
}

/** The Vite server's side: a known project, served here or by the local API when that holds the Store. */
export async function serveStudio(req,res,{project,rest='',search=''}){
 try{
  if(!knownProject(project))return sendJSON(res,404,{error:{code:'not_found',message:'Unknown project.'}});
  const callback=callbackFor(req,project),port=apiPort();
  if(storeHeld()){
   const key=ownerKey(project);
   if(key&&await apiUp(port))return await forward(req,res,{key,callback,port});
  }
  await serveAvatars(req,res,{project,rest,search,callback,index:localIndex});
 }catch(e){
  if(res.headersSent)return void res.destroy();
  const status=e instanceof Fault?e.status:500;
  sendJSON(res,status,{error:{code:status===500?'internal':'bad_request',message:e instanceof Fault?e.message:'Something went wrong.'}});
 }
}
