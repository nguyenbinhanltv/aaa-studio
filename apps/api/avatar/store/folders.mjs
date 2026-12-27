// Where a project's characters stand. The engine above (project-folder.mjs, characters.mjs, settings.mjs, requests/, the
// routes) is written once and knows two things only: a shelf, which is one project's characters, and a character on it.
// There are two kinds of both. This is the one of a person's computer: a folder per character, as the kit has them, which
// Blender and the agents' scripts open. The server's is rows.mjs: rows in PostgreSQL and files in a bucket.
//
//   shelf       ids()  character(id)  add(fill): a new one, seen once `fill(character)` is done  trash(id)  restore(id)
//               paper(name)  keepPaper(name,text): the project's settings and its request
//               motions(): the records of the motion files (../../motions.ts), also of those taken out  motion(id): a file, unless
//               it was taken out  addMotion(record,file)  changeMotion(id,edit)
//               alone(work): one change of these at a time, on this shelf
//               indexed(index,read,write): the project's index (../../avatars.ts) from what the shelf says
//               dir: the folder, for a person to open; the server has none
//   character   state(which)  keepState(which,bytes)  exchange(): project.json, the one before it, and the one before a request (the last changes places with the first)
//               held(work): one writer at a time
//               stats(names)  read(name)  hashOf(name)  file(name)  list(dir)  write  take  unpack  copy  remove: its files, by their relative names
//               (take: a file of this computer, by its path; unpack: one out of a .charakit, kit.mjs)
//               files(): the same as the package's functions use them, kept until the project is saved
//               folder: where a script opens it; the server has none
//
// The engine's functions take either: a folder's path means the character in it, a data root's path the shelf in it.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {safePath} from '../../../../packages/avatar/archive.mjs';
import {motionsIn} from '../../motions.ts';
import {UNSAID} from '../../rights.ts';
import {dataRoot,charactersDir,trashDir,isProjectStore,newId,validId,StoreError,PROJECT_FILE,REQUEST_BASE_FILE,ASIDE_FILE,MANAGED} from './paths.mjs';
import {exists,atomicWrite,atomicCopy,atomicMake,hashFile,rename,retry,TEMP_PATTERN} from './atomic.mjs';

export const LOCK_FILE='project.json.lock';
const STALE_LOCK=10*60*1000,LOCK_WAIT=5000;
const missing=e=>e.code==='ENOENT'||e.code==='ENOTDIR';
/** The SHA-256 of a file; nothing when it is not there. */
const hashOf=file=>hashFile(file).catch(e=>{if(missing(e))return undefined;throw e;});
const u8=b=>b instanceof Uint8Array?b:new Uint8Array(b);
export function fileIn(folder,name){return path.join(folder,...safePath(name).split('/'));}

// Files of a character with a Map-like interface, so that the project functions of the package (files.get/set/has/delete)
// work unchanged. What is set is kept here and written by saveProject().
export class CharacterFiles{
 constructor(character){this.character=character;this.staged=new Map();this.removed=new Set();}
 set(name,bytes){safePath(name);this.staged.set(name,{bytes:u8(bytes)});this.removed.delete(name);return this;}
 // Register a file on disk by path (copied on save, never moved).
 setFile(name,source,{sha256}={}){safePath(name);this.staged.set(name,{source:path.resolve(source),sha256});this.removed.delete(name);return this;}
 delete(name){this.staged.delete(name);this.removed.add(name);}
}
// Those of a folder answer at once: the agents' scripts read them so.
export class FolderFiles extends CharacterFiles{
 constructor(at){super(characterOf(at));}
 file(name){return fileIn(this.character.folder,name);}
 has(name){if(this.staged.has(name))return true;if(this.removed.has(name))return false;try{return fss.statSync(this.file(name)).isFile();}catch{return false;}}
 get(name){
  const s=this.staged.get(name);if(s)return s.bytes??new Uint8Array(fss.readFileSync(s.source));
  if(this.removed.has(name))return undefined;
  try{return new Uint8Array(fss.readFileSync(this.file(name)));}catch(e){if(e.code==='ENOENT'||e.code==='EISDIR')return undefined;throw e;}
 }
}

/** The writers of this program, folder by folder: each begins when the one before it is done. */
const turns=new Map();
function inTurn(key,work){
 const mine=(turns.get(key)??Promise.resolve()).then(work),over=mine.catch(()=>{}).then(()=>{if(turns.get(key)===over)turns.delete(key);});
 turns.set(key,over);
 return mine;
}

class FolderCharacter{
 constructor(folder){this.folder=path.resolve(folder);}
 get id(){return path.basename(this.folder);}
 same(other){return other instanceof FolderCharacter&&other.folder===this.folder;}
 files(){return new FolderFiles(this);}

 async state(which=PROJECT_FILE){
  const read=async name=>{try{return await fs.readFile(path.join(this.folder,name));}catch(e){if(missing(e))return null;throw e;}};
  return await read(which)??(which===REQUEST_BASE_FILE?await read(ASIDE_FILE):null);
 }
 async keepState(which,bytes){
  const file=path.join(this.folder,which);
  if(bytes)await atomicWrite(file,bytes);else await retry(()=>fs.rm(file,{force:true}));
  if(which===REQUEST_BASE_FILE)await retry(()=>fs.rm(path.join(this.folder,ASIDE_FILE),{force:true}));
 }
 /** project.json and the state from before a job change places, each byte as it was. The one that goes is kept aside first and is
  *  read there until it has its place, so a stop or a refused rename at any point loses neither. */
 async exchange(){
  const [one,two,aside]=[PROJECT_FILE,REQUEST_BASE_FILE,ASIDE_FILE].map(name=>path.join(this.folder,name));
  if(!await exists(two))await rename(aside,two);   // the end of one that was stopped
  try{await atomicWrite(aside,await fs.readFile(one));await rename(two,one);}
  catch(e){await fs.rm(aside,{force:true}).catch(()=>{});throw e;}
  await rename(aside,two).catch(()=>{});
 }
 async writtenAt(){return (await fs.stat(path.join(this.folder,PROJECT_FILE))).mtime;}

 // Other programs write here too (a script, a second server): they share a lock file. A save takes a fraction of a second;
 // who finds the lock taken waits for it.
 held(work){return inTurn(this.folder,()=>this.#locked(work));}
 async #locked(work){
  const lock=path.join(this.folder,LOCK_FILE),until=Date.now()+LOCK_WAIT;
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
  try{return await work();}finally{await handle.close();await fs.rm(lock,{force:true}).catch(()=>{});}
 }

 /** Size and time of those of the names that are there. */
 async stats(names){
  const found=await Promise.all(names.map(async name=>[name,await fs.stat(fileIn(this.folder,name)).catch(e=>{if(missing(e))return null;throw e;})]));
  return new Map(found.filter(([,s])=>s?.isFile()).map(([name,s])=>[name,{size:s.size,at:s.mtimeMs}]));
 }
 async read(name){try{return await fs.readFile(fileIn(this.folder,name));}catch(e){if(missing(e))return null;throw e;}}
 async hashOf(name){return hashOf(fileIn(this.folder,name));}
 /** To send it: never a file outside the folder, also not through a link. */
 async file(name){
  let real;try{real=await fs.realpath(fileIn(this.folder,name));}catch(e){if(missing(e))return null;throw e;}
  if(!real.startsWith(await fs.realpath(this.folder)+path.sep))throw new StoreError('forbidden','このファイルは開けません。');
  const stat=await fs.stat(real);
  return stat.isFile()?{size:stat.size,stream:(start,end)=>fss.createReadStream(real,{start,end})}:null;
 }
 /** Every file below a folder of it. */
 async list(dir){
  const root=fileIn(this.folder,dir),out=[];
  for(const e of await fs.readdir(root,{withFileTypes:true,recursive:true}).catch(e=>{if(missing(e))return [];throw e;})){
   if(e.isDirectory())continue;
   const file=path.join(e.parentPath,e.name),stat=await fs.stat(file).catch(()=>null);
   if(stat)out.push({name:path.relative(this.folder,file).replaceAll('\\','/'),size:stat.size,at:stat.mtimeMs});
  }
  return out;
 }
 async write(name,bytes){await atomicWrite(fileIn(this.folder,name),bytes);}
 async take(name,source){const dest=fileIn(this.folder,name);if(path.resolve(source)!==dest)await atomicCopy(source,dest);}
 async unpack(name,packed){await atomicMake(fileIn(this.folder,name),temp=>packed.to(temp,{flush:true}));}
 async copy(name,from){await this.take(name,fileIn(from.folder,name));}
 async remove(name){await retry(()=>fs.rm(fileIn(this.folder,name),{force:true}));}
 /** After files went: the folders left empty, and what a stopped save left behind. */
 async tidy(){
  const walk=async dir=>{
   for(const e of await fs.readdir(dir,{withFileTypes:true}).catch(()=>[]))if(e.isDirectory())await walk(path.join(dir,e.name));
   await fs.rmdir(dir).catch(()=>{});   // refused while something is in it
  };
  for(const dir of MANAGED)await walk(path.join(this.folder,dir));
  for(const name of await fs.readdir(this.folder).catch(()=>[]))if(name.startsWith('project.')&&TEMP_PATTERN.test(name))await fs.rm(path.join(this.folder,name),{force:true}).catch(()=>{});
 }
}

const inUse=e=>['EPERM','EBUSY','EACCES'].includes(e.code);
const MOTIONS='motions/motions.json';
class FolderShelf{
 constructor(root){this.root=root;this.studio=isProjectStore(root);this.dir=charactersDir(root);}
 alone(work){return inTurn(this.root,work);}
 async indexed(index,read,write){const found=await read();return index(s=>write(s,found));}
 character(id){return new FolderCharacter(path.join(this.dir,id));}
 async ids(){return (await fs.readdir(this.dir,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(e=>e.isDirectory()&&validId(e.name)).map(e=>e.name);}
 // Made in a folder the list does not show (its name begins with a dot), renamed into place once complete.
 async add(fill){
  const dir=path.join(this.dir,'.new-'+randomBytes(4).toString('hex'));
  await fs.mkdir(dir,{recursive:true});
  try{
   await fill(new FolderCharacter(dir));
   let id;do id=newId();while(await exists(path.join(this.dir,id)));
   await rename(dir,path.join(this.dir,id));
   return id;
  }catch(e){await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
 }
 // To <characters>/.trash/<id>-<time>. Nothing is deleted.
 async trash(id){
  const bin=trashDir(this.root);await fs.mkdir(bin,{recursive:true});
  try{await rename(path.join(this.dir,id),path.join(bin,`${id}-${new Date().toISOString().replace(/[-:.TZ]/g,'').slice(0,14)}`));}
  catch(e){
   if(e.code==='ENOENT')throw new StoreError('not_found','キャラクターが見つかりません。');
   if(inUse(e))throw new StoreError('in_use','ファイルが使用中のため削除できませんでした。開いているアプリ（Blender など）を閉じてから、もう一度お試しください。');
   throw e;
  }
 }
 async restore(id){
  const folder=path.join(this.dir,id),bin=trashDir(this.root);
  const last=(await fs.readdir(bin).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(n=>n.startsWith(id+'-')&&/^\d{14}$/.test(n.slice(id.length+1))).sort().at(-1);
  if(!last)throw new StoreError('not_found','キャラクターが見つかりません。');
  if(await exists(folder))throw new StoreError('conflict','同じキャラクターがすでにあります。');
  try{await rename(path.join(bin,last),folder);}
  catch(e){
   if(e.code==='ENOENT')throw new StoreError('not_found','キャラクターが見つかりません。');
   if(inUse(e))throw new StoreError('busy','ファイルが使用中です。もう一度お試しください。');
   throw e;
  }
 }
 async paper(name){try{return await fs.readFile(path.join(this.root,name),'utf8');}catch(e){if(missing(e))return null;throw e;}}
 /** Another one says that another program wrote it meanwhile. */
 async paperStamp(name){const s=await fs.stat(path.join(this.root,name)).catch(()=>null);return s?`${s.mtimeMs}:${s.size}`:'none';}
 async keepPaper(name,text){await atomicWrite(path.join(this.root,name),Buffer.from(text));}

 #vrma(id){return path.join(this.root,'motions',id+'.vrma');}
 /** The list of motions.json: empty while there is no such file, undefined when it cannot be read. */
 async #listed(){
  let file;try{file=await fs.readFile(path.join(this.root,MOTIONS));}catch(e){if(missing(e))return [];throw e;}
  return motionsIn(file);
 }
 // A list that cannot be read is refused and never taken for an empty one: the next change would be written over it. A record
 // from before has no SHA-256. The first change writes it down, with the whole list.
 async motions(){
  const list=await this.#listed(),out=[];
  if(!list)throw new StoreError('broken_motions','モーションの一覧（motions.json）を読み取れません。何も変更していません。');
  for(const m of list)out.push(m.sha256?m:{...m,sha256:await hashOf(this.#vrma(m.id))});
  return out;
 }
 async motion(id){
  if((await this.#listed())?.find(m=>m.id===id)?.takenOut)return null;
  return fs.readFile(this.#vrma(id)).catch(e=>{if(missing(e))return null;throw e;});
 }
 /** `file`: its bytes, or its path on this computer. Answers the record as it is kept. */
 async addMotion(entry,file){
  const list=await this.motions(),to=this.#vrma(entry.id);
  await (typeof file==='string'?atomicCopy(file,to):atomicWrite(to,file));
  const added={...entry,sha256:await hashFile(to),rights:entry.rights??UNSAID};
  await this.#keepMotions([...list,added]);
  return added;
 }
 /** `edit` gives the record as it is from now on, or nothing when this one cannot be changed so; then there is no such motion. */
 async changeMotion(id,edit){
  const list=await this.motions(),was=list.find(m=>m.id===id),is=was&&edit(was);
  if(!is)throw new StoreError('not_found','モーションが見つかりません。');
  await this.#keepMotions(list.map(m=>m===was?is:m));
  return is;
 }
 #keepMotions(list){return this.keepPaper(MOTIONS,JSON.stringify(list,null,2));}
}

const shelves=new Map();
/** The shelf in a data root; a shelf is itself. */
export function shelfOf(root=dataRoot()){
 if(typeof root!=='string')return root;
 const at=path.resolve(root);
 if(!shelves.has(at))shelves.set(at,new FolderShelf(at));
 return shelves.get(at);
}
/** The character in a folder; a character is itself. */
export const characterOf=at=>typeof at==='string'?new FolderCharacter(at):at;
export function characterIn(root,id){
 if(!validId(id))throw new StoreError('not_found','キャラクターが見つかりません。');
 return shelfOf(root).character(id);
}
