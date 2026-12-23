// The characters in the data root: list, create, rename, duplicate, delete (to
// .trash), import/export .charakit, thumbnails. One folder per character,
// <root>/characters/c_xxxxxxxx (see project-folder.mjs for what is inside).
//
// For scripts: resolveCharacter(target) turns an id, a character folder or its
// project.json path into the folder; then loadProject/saveProject from
// project-folder.mjs read and write it safely (lock + stamp).
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {newProject} from '../../../../packages/avatar/project.mjs';
import {dataRoot,charactersDir,trashDir,newId,validId} from './paths.mjs';
import {rename,retry,atomicWrite,exists} from './atomic.mjs';
import {StoreError,PROJECT_FILE,PREVIOUS_FILE,readProject,readProjectBytes,saveLocked,withLock,fileIn,readKit,writeKit,FolderFiles} from './project-folder.mjs';
import {progressOf} from './progress.mjs';

export const THUMB_DIR='thumb';
export const NAME_LIMIT=200;

export function characterFolder(id,root=dataRoot()){
 if(!validId(id))throw new StoreError('not_found','キャラクターが見つかりません。');
 return path.join(charactersDir(root),id);
}
// The data root a character folder belongs to: <root>/characters/<id> in the kit's layout, <root>/<id> in a
// Studio project's store (paths.mjs isProjectStore).
export function rootOf(folder){
 const parent=path.dirname(path.resolve(folder));
 return path.basename(parent)==='characters'?path.dirname(parent):parent;
}
// An id (c_xxxxxxxx), a character folder, or its project.json / project.prev.json.
export function resolveCharacter(target,root=dataRoot()){
 if(typeof target!=='string'||!target)throw new StoreError('not_found','キャラクターを指定してください。');
 if(validId(target))return characterFolder(target,root);
 const t=path.resolve(target),base=path.basename(t).toLowerCase();
 return base===PROJECT_FILE||base===PREVIOUS_FILE?path.dirname(t):t;
}

function cleanName(name){
 if(typeof name!=='string')throw new StoreError('invalid_name','名前を入力してください。');
 const n=name.replace(/[\x00-\x1f\x7f]/g,'').trim();
 if(!n||n.length>NAME_LIMIT)throw new StoreError('invalid_name',`名前は1〜${NAME_LIMIT}文字で入力してください。`);
 return n;
}

async function ids(root){
 const out=[];
 for(const e of await fs.readdir(charactersDir(root),{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;}))
  if(e.isDirectory()&&validId(e.name))out.push(e.name);
 return out;
}
async function freeId(root){for(;;){const id=newId();if(!await exists(path.join(charactersDir(root),id)))return id;}}
// A staging folder in the characters folder (hidden from the list by its dot name),
// renamed into place once complete.
async function staging(root){const dir=path.join(charactersDir(root),'.new-'+randomBytes(4).toString('hex'));await fs.mkdir(dir,{recursive:true});return dir;}
async function commitStaging(root,dir){
 const id=await freeId(root),target=path.join(charactersDir(root),id);
 try{await rename(dir,target);}catch(e){await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
 return id;
}

/* ---------- summary for the list ---------- */

export async function thumbnailOf(folder,project){
 const names=await fs.readdir(path.join(folder,THUMB_DIR)).catch(()=>[]);
 const pick=async(prefix,kind)=>{const name=names.find(n=>n.startsWith(prefix+'.'));if(!name)return null;const rel=THUMB_DIR+'/'+name,stat=await fs.stat(path.join(folder,THUMB_DIR,name)).catch(()=>null);if(!stat)return null;return {kind:kind(name),path:rel,version:Math.round(stat.mtimeMs)};};
 return await pick('custom',n=>/\.(mp4|webm)$/i.test(n)?'video':'image')
  ??await pick('snapshot',()=>'snapshot')
  ??(project?.sourceImage&&project.assets?.some(a=>a.path===project.sourceImage)?{kind:'image',path:project.sourceImage,version:0}:{kind:'none',path:null,version:0});
}

// What the home list shows. A folder whose project.json cannot be read is still
// listed (with `error`), so the user can see it and move it to the trash.
export async function summarize(root,id){
 const folder=characterFolder(id,root);
 const bytes=await readProjectBytes(folder);
 if(!bytes)return null;
 const stat=await fs.stat(path.join(folder,PROJECT_FILE));
 let project=null,error=null;
 try{project=JSON.parse(bytes.toString('utf8'));}catch{error='project.json を読み取れません。';}
 const progress=project?progressOf(project):{step:'source',level:0,finished:false};
 const name=typeof project?.name==='string'&&project.name?project.name:id;
 const updatedAt=typeof project?.savedAt==='string'&&Number.isFinite(Date.parse(project.savedAt))?project.savedAt:stat.mtime.toISOString();
 return {id,name,updatedAt,...progress,thumb:await thumbnailOf(folder,project),job:null,...(error?{error}:{})};
}

export async function listCharacters(root=dataRoot()){
 const items=(await Promise.all((await ids(root)).map(id=>summarize(root,id).catch(()=>null)))).filter(Boolean);
 return items.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}

/* ---------- operations ---------- */

export async function nextDefaultName(root,base='新しいキャラクター'){
 const used=new Set((await listCharacters(root)).map(c=>c.name));
 for(let n=1;;n++)if(!used.has(`${base} ${n}`))return `${base} ${n}`;
}

export async function createCharacter(root=dataRoot(),{name,defaultName}={}){
 const p=newProject();
 p.name=name===undefined||name===null||name===''?(await nextDefaultName(root,defaultName)):cleanName(name);
 const dir=await staging(root);
 try{await saveLocked(dir,p,null,{});}catch(e){await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
 return commitStaging(root,dir);
}

// Rename without a new generation.
export async function renameCharacter(root,id,name){
 const folder=characterFolder(id,root),n=cleanName(name);
 return withLock(folder,async()=>{
  const {project,stamp}=await readProject(folder);project.name=n;
  return saveLocked(folder,project,new FolderFiles(folder),{expected:stamp,snapshot:false});
 });
}

// Copy the current state (not the previous generation, not work/ files) and the thumbnail.
// name: the copy's own name; without one, the character's with the suffix.
export async function duplicateCharacter(root,id,{suffix=' のコピー',name}={}){
 const source=characterFolder(id,root);
 const {project}=await readProject(source);
 project.id=randomUUID();
 project.name=name===undefined?(project.name.slice(0,NAME_LIMIT-suffix.length)+suffix).trim():cleanName(name);
 const dir=await staging(root);
 try{
  await saveLocked(dir,project,new FolderFiles(source),{});
  await fs.cp(path.join(source,THUMB_DIR),path.join(dir,THUMB_DIR),{recursive:true}).catch(e=>{if(e.code!=='ENOENT')throw e;});
 }catch(e){await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
 return commitStaging(root,dir);
}

// Move the folder to <characters>/.trash/<id>-<time>. Nothing is deleted.
export async function trashCharacter(root,id){
 const folder=characterFolder(id,root);
 if(!await exists(path.join(folder,PROJECT_FILE))&&!await exists(folder))throw new StoreError('not_found','キャラクターが見つかりません。');
 await fs.mkdir(trashDir(root),{recursive:true});
 const target=path.join(trashDir(root),`${id}-${new Date().toISOString().replace(/[-:.TZ]/g,'').slice(0,14)}`);
 try{await rename(folder,target);}
 catch(e){
  if(e.code==='ENOENT')throw new StoreError('not_found','キャラクターが見つかりません。');
  if(['EPERM','EBUSY','EACCES'].includes(e.code))throw new StoreError('in_use','ファイルが使用中のため削除できませんでした。開いているアプリ（Blender など）を閉じてから、もう一度お試しください。');
  throw e;
 }
 return target;
}

// Bring back the character deleted last under this id, with everything its folder held.
export async function restoreCharacter(root,id){
 const folder=characterFolder(id,root),bin=trashDir(root);
 const last=(await fs.readdir(bin).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(n=>n.startsWith(id+'-')&&/^\d{14}$/.test(n.slice(id.length+1))).sort().at(-1);
 if(!last)throw new StoreError('not_found','キャラクターが見つかりません。');
 if(await exists(folder))throw new StoreError('conflict','同じキャラクターがすでにあります。');
 try{await rename(path.join(bin,last),folder);}
 catch(e){
  if(e.code==='ENOENT')throw new StoreError('not_found','キャラクターが見つかりません。');
  if(['EPERM','EBUSY','EACCES'].includes(e.code))throw new StoreError('busy','ファイルが使用中です。もう一度お試しください。');
  throw e;
 }
 return id;
}

// A .charakit (2.0.0 or 1.1.x v4-v6) becomes a new character. The bytes are read
// from memory; the file the user picked is never touched.
export async function importCharacter(root,bytes){
 const {project,files}=await readKit(bytes);
 const taken=new Set();
 for(const other of await ids(root))try{taken.add(JSON.parse((await readProjectBytes(characterFolder(other,root))).toString('utf8')).id);}catch{}
 if(taken.has(project.id))project.id=randomUUID();
 const dir=await staging(root);
 try{await saveLocked(dir,project,files,{});}
 catch(e){await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
 return commitStaging(root,dir);
}

export async function exportCharacter(root,id,write){
 const folder=characterFolder(id,root);
 return writeKit(folder,write);
}

/* ---------- thumbnails ---------- */

export function sniffThumbnail(bytes){
 const b=Buffer.from(bytes.buffer?bytes.buffer:bytes,bytes.byteOffset||0,bytes.byteLength??bytes.length),ascii=(s,e)=>b.subarray(s,e).toString('latin1');
 if(b.length>=8&&b[0]===0x89&&ascii(1,4)==='PNG')return {ext:'png',kind:'image'};
 if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return {ext:'jpg',kind:'image'};
 if(b.length>=12&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP')return {ext:'webp',kind:'image'};
 if(b.length>=6&&ascii(0,4)==='GIF8')return {ext:'gif',kind:'image'};
 if(b.length>=12&&ascii(4,8)==='ftyp')return {ext:'mp4',kind:'video'};
 if(b.length>=4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return {ext:'webm',kind:'video'};
 return null;
}
// kind 'custom': an image or video the user chose (wins over everything).
// kind 'snapshot': a still the UI rendered from the 3D display (PNG/JPEG/WebP).
export async function setThumbnail(root,id,bytes,{kind='custom'}={}){
 const folder=characterFolder(id,root);
 if(!await readProjectBytes(folder))throw new StoreError('not_found','キャラクターが見つかりません。');
 const type=sniffThumbnail(bytes);
 if(!type||(kind==='snapshot'&&(type.kind!=='image'||type.ext==='gif')))throw new StoreError('invalid_thumbnail',kind==='snapshot'?'スナップショットは PNG・JPEG・WebP の画像にしてください。':'サムネイルには画像（PNG・JPEG・WebP・GIF）か動画（MP4・WebM）を選んでください。');
 const dir=path.join(folder,THUMB_DIR),name=`${kind}.${type.ext}`;
 await atomicWrite(path.join(dir,name),bytes);
 for(const old of await fs.readdir(dir).catch(()=>[]))if(old!==name&&old.startsWith(kind+'.'))await retry(()=>fs.rm(path.join(dir,old),{force:true})).catch(()=>{});
 return thumbnailOf(folder,(await readProject(folder).catch(()=>({project:null}))).project);
}

// A file inside the character folder (never outside it).
export async function characterFile(root,id,rel){
 const folder=characterFolder(id,root);
 let file;try{file=fileIn(folder,rel);}catch{throw new StoreError('forbidden','このファイルは開けません。');}
 let real;try{real=await fs.realpath(file);}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')throw new StoreError('not_found','ファイルが見つかりません。');throw e;}
 const realFolder=await fs.realpath(folder);
 if(!real.startsWith(realFolder+path.sep))throw new StoreError('forbidden','このファイルは開けません。');
 const stat=await fs.stat(real);if(!stat.isFile())throw new StoreError('not_found','ファイルが見つかりません。');
 return {file:real,size:stat.size,mtime:stat.mtime};
}

