// One character: the canonical state is project.json (the same schema as the
// project.json inside a 1.1.x .charakit) and the files it lists, under the same
// relative names as in a kit:
//
//   project.json        current state
//   project.prev.json   one previous generation (optional)
//   assets/ images/ documents/   files listed by project.json (or project.prev.json)
//   thumb/              home-screen thumbnail (not part of the project)
//   work/ ...           anything else scripts keep; the store never touches it
//
// Where they stand is not known here: a folder on a person's computer, rows on the server
// (folders.mjs). A save writes the new or changed files first, then project.json, and then
// sweeps assets/, images/ and documents/: a file stays only while the current or the
// previous generation lists it. A crash at any point leaves the last project.json and all
// of its files intact. Writers take turns, and `expected` (the stamp = SHA-256 of the
// project.json a writer read) rejects a write made from an older state.
//
// Every function takes a character, or the path of its folder.
import zlib from 'node:zlib';
import {validateProject,checkFBX,ignoreLegacyMarkers} from '../../../../packages/avatar/project.mjs';
import {newWorkflow} from '../../../../packages/avatar/workflow.mjs';
import {emptyLibrary} from '../../../../packages/avatar/images.mjs';
import {legacyMarkers} from '../../../../packages/avatar/schema.mjs';
import {crc32 as jsCrc32} from '../../../../packages/avatar/archive.mjs';
import {openJson} from '../../json.ts';
import {digest,hashFile} from './atomic.mjs';
import {pruneProject,listedFiles,fileDescriptors} from './prune.mjs';
import {StoreError,PROJECT_FILE,PREVIOUS_FILE,REQUEST_BASE_FILE,MANAGED} from './paths.mjs';
import {characterOf,CharacterFiles,FolderFiles,fileIn} from './folders.mjs';
import {openKit,Packed} from './kit.mjs';

export {StoreError,FolderFiles,fileIn};
export const KIT_LIMIT=1024**3,KIT_ENTRIES=512;
/** A project.json has a few hundred kilobytes at most; one that is opened takes many times its size in memory. */
export const STATE_LIMIT=8*1024**2;
const crc32=zlib.crc32?(b=>zlib.crc32(b)>>>0):jsCrc32;
const u8=b=>b instanceof Uint8Array?b:new Uint8Array(b);

export function parseProject(bytes){
 let p;try{p=openJson(Buffer.from(bytes));}catch{throw new StoreError('broken','project.json を読み取れません。');}
 p.imageLibrary??=emptyLibrary();p.documents??=[];ignoreLegacyMarkers(p);
 try{validateProject(p);}catch(e){throw new StoreError('broken','project.json の内容が不正です: '+e.message);}
 return p;
}

// Every listed file must exist. Hashes are compared only with verify (export/import).
export async function checkFiles(at,p,{verify=false}={}){
 const c=characterOf(at),listed=fileDescriptors(p),there=await c.stats(listed.map(d=>d.path));
 for(const d of listed){
  if(!there.has(d.path))throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
  if(verify&&digest(await c.read(d.path))!==d.sha256)throw new StoreError('broken_file','ファイルが壊れています: '+d.path);
 }
}

// Read only project.json (validated).
export async function readProject(at){
 const bytes=await characterOf(at).state();
 if(!bytes)throw new StoreError('not_found','キャラクターが見つかりません。');
 return {project:parseProject(bytes),stamp:digest(bytes)};
}
// Open a character for editing: project.json, its files (lazy) and the stamp to pass
// back to saveProject as `expected`.
export async function loadProject(at){
 const {project,stamp}=await readProject(at);
 await checkFiles(at,project);
 return {project,files:characterOf(at).files(),stamp};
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

// Save a project of a character.
//   files     what files() gave (staged changes) or Map(path -> bytes, or what readKit gave); null when no file changed
//   expected  stamp of the project.json the caller read (required when one exists)
//   snapshot  true (default): the replaced project.json becomes project.prev.json, the
//             one previous generation. false: replace without a new generation (small
//             edits such as a rename or UI autosave).
export async function saveProject(at,project,files=null,options={}){
 const c=characterOf(at);
 return c.held(()=>saveLocked(c,project,files,options));
}
/** The same for who holds the character already (held). */
export async function saveLocked(at,project,files,{expected,snapshot=true,keepRevision=false}={}){
 const c=characterOf(at),current=await c.state();
 if(current){
  if(expected===undefined)throw new StoreError('conflict','既存のキャラクターを上書きするには、読み込んだときの状態（stamp）が必要です。');
  if(digest(current)!==expected)throw new StoreError('conflict','キャラクターが別の操作で更新されています。読み直してください。');
  let old;try{old=JSON.parse(current.toString('utf8'));}catch{old=null;}
  if(old&&old.id!==project.id)throw new StoreError('conflict','別のキャラクターのデータです。');
 }else if(expected)throw new StoreError('not_found','キャラクターが見つかりません。');
 let copy;try{copy=prepareForSave(project,{keepRevision});}catch(e){if(e instanceof StoreError)throw e;throw new StoreError('invalid_project','保存する内容が不正です: '+e.message);}
 const listed=fileDescriptors(copy),there=await c.stats(listed.map(d=>d.path)),given=files instanceof CharacterFiles?files:null;
 for(const d of listed){
  const staged=given?.staged.get(d.path),packed=files instanceof Map&&files.get(d.path);
  if(packed instanceof Packed){
   if(packed.hash!==d.sha256)throw new StoreError('broken_file','ファイルの内容が登録と一致しません: '+d.path);
   if(there.get(d.path)?.size===packed.bytes)await packed.check();   // it is there already
   else await c.unpack(d.path,packed);
  }else if(staged?.bytes||(files instanceof Map&&files.has(d.path))){
   const bytes=staged?.bytes||u8(files.get(d.path));
   if(digest(bytes)!==d.sha256)throw new StoreError('broken_file','ファイルの内容が登録と一致しません: '+d.path);
   if(d.model)checkModel(bytes,d.path);
   if(!staged&&there.get(d.path)?.size===bytes.length)continue;   // it is there already
   await c.write(d.path,bytes);
  }else if(staged?.source){
   if((staged.sha256||await hashFile(staged.source))!==d.sha256)throw new StoreError('broken_file','ファイルの内容が登録と一致しません: '+d.path);
   await c.take(d.path,staged.source);
  }else if(there.has(d.path))continue;
  else if(given&&!given.character.same(c)&&(await given.character.stats([d.path])).size)await c.copy(d.path,given.character);
  else throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
 }
 if(snapshot&&current)await c.keepState(PREVIOUS_FILE,current);
 const json=Buffer.from(JSON.stringify(copy,null,2));
 await c.keepState(PROJECT_FILE,json);
 const removed=await sweep(c).catch(e=>{console.warn('使われなくなったファイルを整理できませんでした: '+e.message);return [];});
 return {project:copy,stamp:digest(json),removed};
}
export function checkModel(bytes,name){try{checkFBX(bytes);}catch(e){throw new StoreError('broken_file',e.message+' '+name);}}

// Delete files under assets/, images/ and documents/ that neither the current nor the
// previous generation lists, nor the state before a running request. Never runs without a
// readable current project.json; when another one cannot be read, everything stays.
export async function sweep(at){
 const c=characterOf(at),keep=new Set(),removed=[];
 for(const which of [PROJECT_FILE,PREVIOUS_FILE,REQUEST_BASE_FILE]){
  const bytes=await c.state(which);
  if(!bytes){if(which===PROJECT_FILE)return removed;continue;}
  try{for(const f of listedFiles(JSON.parse(bytes.toString('utf8'))))keep.add(f);}catch{return removed;}
 }
 for(const dir of MANAGED)for(const {name} of await c.list(dir))if(!keep.has(name)){await c.remove(name);removed.push(name);}
 await c.tidy();
 return removed;
}

/* ---------- .charakit: carrying a character ---------- */

// Read a kit (2.0.0, or 1.1.x v4-v6), a file of this computer: its project.json, and what it says of the listed files, which
// stay packed. saveProject unpacks them, one after the other, and checks each against its size, CRC and hash as it is
// written; the kit has to stay until then. `most`: the largest file that is taken.
export async function readKit(file,{most=KIT_LIMIT,signal}={}){
 let kit;
 try{kit=await openKit(file,{signal,maxBytes:KIT_LIMIT,maxEntries:KIT_ENTRIES});}catch(e){throw new StoreError('invalid_kit','キットを開けません: '+e.message);}
 if(!kit.has(PROJECT_FILE)||kit.size(PROJECT_FILE)>STATE_LIMIT)throw new StoreError('invalid_kit','キットに読み取れる project.json がありません。');
 const state=await kit.file(PROJECT_FILE).read();
 let project;try{project=parseProject(state);}catch(e){throw new StoreError('invalid_kit',e.message);}
 // A content that stands under two names is one file of one size: that it is what it says is then looked at once.
 const files=new Map(),known=new Map();
 for(const d of fileDescriptors(project)){
  const same=known.get(d.sha256);
  if(!kit.has(d.path)||same&&same.bytes!==kit.size(d.path))throw new StoreError('invalid_kit','キットのファイルが欠けているか壊れています: '+d.path);
  if(kit.size(d.path)>most)throw new StoreError('too_large','キットの中のファイルが大きすぎます: '+d.path);
  const packed=same??kit.file(d.path,d.sha256);
  packed.model||=d.model;known.set(d.sha256,packed);files.set(d.path,packed);
 }
 return {project,files};
}

// Write the current state of a character as a .charakit (stored ZIP: the listed files and
// project.json, the layout 1.1.x reads). `write` receives Buffers in order. Files are
// re-hashed as they leave.
export async function writeKit(at,write){
 const c=characterOf(at),{project}=await readProject(c);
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
  const data=await c.read(d.path);if(!data)throw new StoreError('missing_file','ファイルが見つかりません: '+d.path);
  if(digest(data)!==d.sha256)throw new StoreError('broken_file','ファイルが壊れています: '+d.path);
  await put(d.path,data);
 }
 await put('project.json',Buffer.from(JSON.stringify(project,null,2)));
 const cd=Buffer.concat(central),end=Buffer.alloc(22),count=central.length/2;
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
 await write(cd);await write(end);
 return project;
}
export async function kitBytes(at){const chunks=[];await writeKit(at,async b=>{chunks.push(Buffer.from(b));});return Buffer.concat(chunks);}
