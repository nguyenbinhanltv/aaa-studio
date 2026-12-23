// One character folder: the canonical state is project.json (the same schema as the
// project.json inside a 1.1.x .charakit) and the files it lists, at the same
// relative paths as in a kit:
//
//   project.json        current state
//   project.prev.json   one previous generation (optional)
//   assets/ images/ documents/   files listed by project.json (or project.prev.json)
//   thumb/              home-screen thumbnail (not part of the project)
//   work/ ...           anything else scripts keep; the store never touches it
//
// A save writes the new or changed files first, then project.json (temporary file +
// rename) and then sweeps assets/, images/ and documents/: a file stays only while the
// current or the previous generation lists it. A crash at any point leaves the last
// project.json and all of its files intact. Writers share project.json.lock, and
// `expected` (the stamp = SHA-256 of the project.json a writer read) rejects a write
// made from an older state.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {validateProject,checkFBX,ignoreLegacyMarkers} from '../../../../packages/avatar/project.mjs';
import {newWorkflow} from '../../../../packages/avatar/workflow.mjs';
import {emptyLibrary} from '../../../../packages/avatar/images.mjs';
import {legacyMarkers} from '../../../../packages/avatar/schema.mjs';
import {safePath,unzip,crc32 as jsCrc32} from '../../../../packages/avatar/archive.mjs';
import {digest,hashFile,exists,atomicWrite,atomicCopy,rename,TEMP_PATTERN} from './atomic.mjs';
import {pruneProject,listedFiles,fileDescriptors} from './prune.mjs';

export const PROJECT_FILE='project.json',PREVIOUS_FILE='project.prev.json',LOCK_FILE='project.json.lock';
// ④ requests: while the agent works, the project.json from before the request is kept
// here so stopping the work can put it back (apps/api/avatar/requests/store.mjs). sweep() keeps
// its files too.
export const REQUEST_BASE_FILE='project.request.json';
export const MANAGED=['assets','images','documents'];
export const KIT_LIMIT=1024**3,KIT_ENTRIES=512;
const STALE_LOCK=10*60*1000,LOCK_WAIT=5000;
const crc32=zlib.crc32?(b=>zlib.crc32(b)>>>0):jsCrc32;

export class StoreError extends Error{constructor(code,message,detail){super(message);this.code=code;if(detail)this.detail=detail;}}
const u8=b=>b instanceof Uint8Array?b:new Uint8Array(b);

export function fileIn(folder,name){return path.join(folder,...safePath(name).split('/'));}

// Files of a character folder with a Map-like interface, so the existing project
// functions (files.get/set/has/delete) work unchanged. Reads are lazy and synchronous;
// set() and setFile() are staged and written by saveProject().
export class FolderFiles{
 constructor(folder){this.folder=path.resolve(folder);this.staged=new Map();this.removed=new Set();}
 file(name){return fileIn(this.folder,name);}
 has(name){if(this.staged.has(name))return true;if(this.removed.has(name))return false;try{return fss.statSync(this.file(name)).isFile();}catch{return false;}}
 get(name){
  const s=this.staged.get(name);if(s)return s.bytes??new Uint8Array(fss.readFileSync(s.source));
  if(this.removed.has(name))return undefined;
  try{return new Uint8Array(fss.readFileSync(this.file(name)));}catch(e){if(e.code==='ENOENT'||e.code==='EISDIR')return undefined;throw e;}
 }
 set(name,bytes){safePath(name);this.staged.set(name,{bytes:u8(bytes)});this.removed.delete(name);return this;}
 // Register a file on disk by path (copied on save, never moved).
 setFile(name,source,{sha256}={}){safePath(name);this.staged.set(name,{source:path.resolve(source),sha256});this.removed.delete(name);return this;}
 delete(name){const had=this.has(name);this.staged.delete(name);this.removed.add(name);return had;}
 // Where a Blender/Python process can open the file directly (null: only in memory).
 location(name){const s=this.staged.get(name);if(s)return s.source??null;return this.file(name);}
}

// A save takes a fraction of a second: who finds the lock taken (another window, a script) waits for it.
export async function withLock(folder,fn){
 const lock=path.join(folder,LOCK_FILE),until=Date.now()+LOCK_WAIT;
 let handle;
 while(!handle){
  try{handle=await fs.open(lock,'wx');}
  catch(e){
   if(e.code==='ENOENT')throw new StoreError('not_found','キャラクターが見つかりません。');
   // Windows answers EPERM while another writer's lock is being removed.
   if(e.code!=='EEXIST'&&e.code!=='EPERM')throw e;
   // A writer that crashed leaves its lock behind; an old lock is stale.
   const stat=await fs.stat(lock).catch(()=>null);
   if(stat&&Date.now()-stat.mtimeMs>STALE_LOCK)await fs.rm(lock,{force:true});
   else if(Date.now()<until)await new Promise(r=>setTimeout(r,30));
   else throw e.code==='EEXIST'?new StoreError('busy','別の保存が進行中です。少し待ってからもう一度お試しください。'):e;
  }
 }
 try{return await fn();}finally{await handle.close();await fs.rm(lock,{force:true}).catch(()=>{});}
}

export async function readProjectBytes(folder){try{return await fs.readFile(path.join(folder,PROJECT_FILE));}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e;}}
export function parseProject(bytes){
 let p;try{p=JSON.parse(Buffer.from(bytes).toString('utf8'));}catch{throw new StoreError('broken','project.json を読み取れません。');}
 p.imageLibrary??=emptyLibrary();p.documents??=[];ignoreLegacyMarkers(p);
 try{validateProject(p);}catch(e){throw new StoreError('broken','project.json の内容が不正です: '+e.message);}
 return p;
}

// Every listed file must exist. Hashes are compared only with verify (export/import).
export async function checkFiles(folder,p,{verify=false}={}){
 for(const d of fileDescriptors(p)){
  const file=fileIn(folder,d.path);let stat;
  try{stat=await fs.stat(file);}catch(e){if(e.code==='ENOENT')throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);throw e;}
  if(!stat.isFile())throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
  if(verify&&await hashFile(file)!==d.sha256)throw new StoreError('broken_file','ファイルが壊れています: '+d.path);
 }
}

// Read only project.json (validated).
export async function readProject(folder){
 const bytes=await readProjectBytes(folder);
 if(!bytes)throw new StoreError('not_found','キャラクターが見つかりません。');
 return {project:parseProject(bytes),stamp:digest(bytes),folder};
}
// Open a character for editing: project.json, its files (lazy) and the stamp to pass
// back to saveProject as `expected`.
export async function loadProject(folder){
 const {project,stamp}=await readProject(folder);
 await checkFiles(folder,project);
 return {project,files:new FolderFiles(folder),stamp,folder};
}

// The same normalization packProject (packages/avatar/project.mjs) applies to a saved kit.
export function prepareForSave(project,{keepRevision=false}={}){
 const p=structuredClone(project);
 p.version=p.production?6:5;p.workflow??=newWorkflow();p.imageLibrary??=emptyLibrary();p.documents??=[];
 p.markers=legacyMarkers(p.markers);delete p.scene;
 if(!keepRevision){p.revision=(p.revision||0)+1;p.savedAt=new Date().toISOString();}
 pruneProject(p);validateProject(p);
 return p;
}

// Save a project into its folder.
//   files     FolderFiles (staged changes) or Map(path -> bytes); null when no file changed
//   expected  stamp of the project.json the caller read (required when one exists)
//   snapshot  true (default): the replaced project.json becomes project.prev.json, the
//             one previous generation. false: replace without a new generation (small
//             edits such as a rename or UI autosave).
export async function saveProject(folder,project,files=null,options={}){
 await fs.mkdir(folder,{recursive:true});
 return withLock(folder,()=>saveLocked(folder,project,files,options));
}
export async function saveLocked(folder,project,files,{expected,snapshot=true,keepRevision=false}={}){
 const current=await readProjectBytes(folder);
 if(current){
  if(expected===undefined)throw new StoreError('conflict','既存のキャラクターを上書きするには、読み込んだときの状態（stamp）が必要です。');
  if(digest(current)!==expected)throw new StoreError('conflict','キャラクターが別の操作で更新されています。読み直してください。');
  let old;try{old=JSON.parse(current.toString('utf8'));}catch{old=null;}
  if(old&&old.id!==project.id)throw new StoreError('conflict','別のキャラクターのデータです。');
 }else if(expected)throw new StoreError('not_found','キャラクターが見つかりません。');
 let copy;try{copy=prepareForSave(project,{keepRevision});}catch(e){if(e instanceof StoreError)throw e;throw new StoreError('invalid_project','保存する内容が不正です: '+e.message);}
 for(const d of fileDescriptors(copy)){
  const dest=fileIn(folder,d.path),staged=files instanceof FolderFiles?files.staged.get(d.path):undefined;
  if(staged?.bytes||(files instanceof Map&&files.has(d.path))){
   const bytes=staged?.bytes||u8(files.get(d.path));
   if(digest(bytes)!==d.sha256)throw new StoreError('broken_file','ファイルの内容が登録と一致しません: '+d.path);
   if(d.model)checkModel(bytes,d.path);
   if(!staged&&(await fs.stat(dest).catch(()=>null))?.size===bytes.length)continue;   // already in the folder
   await atomicWrite(dest,bytes);
  }else if(staged?.source){
   if((staged.sha256||await hashFile(staged.source))!==d.sha256)throw new StoreError('broken_file','ファイルの内容が登録と一致しません: '+d.path);
   if(path.resolve(staged.source)!==dest)await atomicCopy(staged.source,dest);
  }else if(files instanceof FolderFiles&&files.folder!==path.resolve(folder)&&!await exists(dest)){
   const source=files.file(d.path);if(!await exists(source))throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
   await atomicCopy(source,dest);
  }else if(!await exists(dest))throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
 }
 if(snapshot&&current)await atomicWrite(path.join(folder,PREVIOUS_FILE),current);
 const json=Buffer.from(JSON.stringify(copy,null,2));
 await atomicWrite(path.join(folder,PROJECT_FILE),json);
 const removed=await sweep(folder).catch(e=>{console.warn('使われなくなったファイルを整理できませんでした: '+e.message);return [];});
 return {project:copy,stamp:digest(json),folder,removed};
}
function checkModel(bytes,name){try{checkFBX(bytes);}catch(e){throw new StoreError('broken_file',e.message+' '+name);}}

// Delete files under assets/, images/ and documents/ that neither the current nor the
// previous generation lists. Never runs without a readable current project.json.
export async function sweep(folder){
 const keep=new Set(),removed=[];
 try{for(const f of listedFiles(JSON.parse(await fs.readFile(path.join(folder,PROJECT_FILE),'utf8'))))keep.add(f);}catch{return removed;}
 try{for(const f of listedFiles(JSON.parse(await fs.readFile(path.join(folder,PREVIOUS_FILE),'utf8'))))keep.add(f);}
 catch(e){if(e.code!=='ENOENT')return removed;}   // an unreadable previous generation: keep everything
 try{for(const f of listedFiles(JSON.parse(await fs.readFile(path.join(folder,REQUEST_BASE_FILE),'utf8'))))keep.add(f);}
 catch(e){if(e.code!=='ENOENT')return removed;}   // the state before a running request (④)
 async function walk(rel){
  let entries;try{entries=await fs.readdir(path.join(folder,...rel.split('/')),{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return true;throw e;}
  let empty=true;
  for(const e of entries){
   const name=rel+'/'+e.name,file=path.join(folder,...name.split('/'));
   if(e.isDirectory()){if(await walk(name))await fs.rmdir(file).catch(()=>{});else empty=false;}
   else if(!keep.has(name)){await fs.rm(file,{force:true});removed.push(name);}
   else empty=false;
  }
  return empty;
 }
 for(const dir of MANAGED)if(await walk(dir))await fs.rmdir(path.join(folder,dir)).catch(()=>{});
 for(const name of await fs.readdir(folder).catch(()=>[]))if(name.startsWith('project.')&&TEMP_PATTERN.test(name))await fs.rm(path.join(folder,name),{force:true}).catch(()=>{});
 return removed;
}

/* ---------- .charakit: carrying a character ---------- */

// Read a kit (2.0.0, or 1.1.x v4-v6). Every listed file is checked against its hash.
export async function readKit(bytes){
 let entries;
 try{entries=await unzip(bytes,{maxBytes:KIT_LIMIT,maxEntries:KIT_ENTRIES});}catch(e){throw new StoreError('invalid_kit','キットを開けません: '+e.message);}
 if(!entries['project.json'])throw new StoreError('invalid_kit','キットに project.json がありません。');
 let project;try{project=parseProject(entries['project.json']);}catch(e){throw new StoreError('invalid_kit',e.message);}
 const files=new Map();
 for(const d of fileDescriptors(project)){
  const data=entries[d.path];
  if(!data||digest(data)!==d.sha256)throw new StoreError('invalid_kit','キットのファイルが欠けているか壊れています: '+d.path);
  if(d.model)try{checkFBX(data);}catch(e){throw new StoreError('invalid_kit',e.message+' '+d.path);}
  files.set(d.path,data);
 }
 return {project,files};
}

// Write the current state of a folder as a .charakit (stored ZIP: the listed files and
// project.json, the layout 1.1.x reads). `write` receives Buffers in order. Files are
// re-hashed as they leave the folder.
export async function writeKit(folder,write,{project}={}){
 project??=(await readProject(folder)).project;
 const descriptors=fileDescriptors(project);
 if(descriptors.length+1>KIT_ENTRIES)throw new StoreError('too_large','ファイル数が多すぎてキットにできません。');
 const enc=new TextEncoder(),central=[];let offset=0,total=0;
 const put=async(name,data)=>{
  const n=enc.encode(name),crc=crc32(data);total+=data.length;
  if(total>KIT_LIMIT)throw new StoreError('too_large','キットは1GB以内にしてください。');
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(n.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  central.push(c,Buffer.from(n));
  await write(local);await write(Buffer.from(n));await write(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  offset+=30+n.length+data.length;
 };
 for(const d of descriptors){
  const data=await fs.readFile(fileIn(folder,d.path)).catch(e=>{if(e.code==='ENOENT')throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);throw e;});
  if(digest(data)!==d.sha256)throw new StoreError('broken_file','ファイルが壊れています: '+d.path);
  await put(d.path,data);
 }
 await put('project.json',Buffer.from(JSON.stringify(project,null,2)));
 const cd=Buffer.concat(central),end=Buffer.alloc(22),count=central.length/2;
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
 await write(cd);await write(end);
 return project;
}
export async function kitBytes(folder){const chunks=[];await writeKit(folder,async b=>{chunks.push(Buffer.from(b));});return Buffer.concat(chunks);}

// Move a finished staging folder into place (same volume, so a rename).
export const moveFolder=(from,to)=>rename(from,to);
