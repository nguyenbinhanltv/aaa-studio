// The characters of a project: list, create, rename, duplicate, delete (to the bin),
// import/export .charakit, thumbnails. `root` is a data root (a folder) or a shelf; where a
// character stands is folders.mjs's to know, and project-folder.mjs says what is in one.
//
// For scripts: resolveCharacter(target) turns an id, a character folder or its
// project.json path into the folder; then loadProject/saveProject from
// project-folder.mjs read and write it safely (one writer at a time + stamp).
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {newProject} from '../../../../packages/avatar/project.mjs';
import {safePath} from '../../../../packages/avatar/archive.mjs';
import {firstOf} from './atomic.mjs';
import {dataRoot,charactersDir,validId,StoreError,PROJECT_FILE,PREVIOUS_FILE} from './paths.mjs';
import {shelfOf,characterIn} from './folders.mjs';
import {readProject,saveLocked,readKit} from './project-folder.mjs';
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

export function cleanName(name){
 if(typeof name!=='string')throw new StoreError('invalid_name','名前を入力してください。');
 const n=name.replace(/[\x00-\x1f\x7f]/g,'').trim();
 if(!n||n.length>NAME_LIMIT)throw new StoreError('invalid_name',`名前は1〜${NAME_LIMIT}文字で入力してください。`);
 return n;
}

/* ---------- summary for the list ---------- */

async function thumbnailOf(c,project){
 const files=await c.list(THUMB_DIR);
 const pick=(prefix,kind)=>{const f=files.find(f=>f.name.startsWith(`${THUMB_DIR}/${prefix}.`));return f?{kind:kind(f.name),path:f.name,version:Math.round(f.at)}:null;};
 return pick('custom',n=>/\.(mp4|webm)$/i.test(n)?'video':'image')
  ??pick('snapshot',()=>'snapshot')
  ??(project?.sourceImage&&project.assets?.some(a=>a.path===project.sourceImage)?{kind:'image',path:project.sourceImage,version:0}:{kind:'none',path:null,version:0});
}

// What the home list shows. A character whose project.json cannot be read is still
// listed (with `error`), so the user can see it and move it to the trash.
export async function summarize(root,id){
 const c=characterIn(root,id),bytes=await c.state();
 if(!bytes)return null;
 let project=null,error=null;
 try{project=JSON.parse(bytes.toString('utf8'));}catch{error='project.json を読み取れません。';}
 const progress=project?progressOf(project):{step:'source',level:0,finished:false};
 const name=typeof project?.name==='string'&&project.name?project.name:id;
 const updatedAt=typeof project?.savedAt==='string'&&Number.isFinite(Date.parse(project.savedAt))?project.savedAt:(await c.writtenAt()).toISOString();
 return {id,name,updatedAt,...progress,thumb:await thumbnailOf(c,project),job:null,...(error?{error}:{})};
}

export async function listCharacters(root=dataRoot()){
 const items=(await Promise.all((await shelfOf(root).ids()).map(id=>summarize(root,id).catch(()=>null)))).filter(Boolean);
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
 return shelfOf(root).add(c=>saveLocked(c,p,null));
}

// Rename without a new generation.
export async function renameCharacter(root,id,name){
 const c=characterIn(root,id),n=cleanName(name);
 return c.held(async()=>{
  const {project,stamp}=await readProject(c);project.name=n;
  return saveLocked(c,project,null,{expected:stamp,snapshot:false});
 });
}

// Copy the current state (not the previous generation, not work/ files) and the thumbnail.
// name: the copy's own name; without one, the character's with the suffix.
export async function duplicateCharacter(root,id,{suffix=' のコピー',name}={}){
 const source=characterIn(root,id),{project}=await readProject(source);
 project.id=randomUUID();
 project.name=name===undefined?(project.name.slice(0,NAME_LIMIT-suffix.length)+suffix).trim():cleanName(name);
 return shelfOf(root).add(async c=>{
  await saveLocked(c,project,source.files());
  for(const f of await source.list(THUMB_DIR))await c.copy(f.name,source);
 });
}

// Into the bin. Nothing is deleted.
export const trashCharacter=(root,id)=>shelfOf(root).trash(characterIn(root,id).id);

// Bring back the character deleted last under this id, with everything it held.
export async function restoreCharacter(root,id){
 await shelfOf(root).restore(characterIn(root,id).id);
 return id;
}

// A .charakit (2.0.0 or 1.1.x v4-v6), a file of this computer, becomes a new character. It is only read, a piece at a
// time: how large it is does not matter for the memory. `signal`: whoever asked is gone.
export async function importCharacter(root,file,{signal}={}){
 const shelf=shelfOf(root),{project,files}=await readKit(file,{most:shelf.most,signal});
 const taken=new Set();
 for(const other of await shelf.ids())try{taken.add(JSON.parse((await shelf.character(other).state()).toString('utf8')).id);}catch{}
 if(taken.has(project.id))project.id=randomUUID();
 return shelf.add(c=>saveLocked(c,project,files));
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
// `picture`: its bytes, or its path on this computer.
// kind 'custom': an image or video the user chose (wins over everything).
// kind 'snapshot': a still the UI rendered from the 3D display (PNG/JPEG/WebP).
export async function setThumbnail(root,id,picture,{kind='custom'}={}){
 const c=characterIn(root,id);
 if(!await c.state())throw new StoreError('not_found','キャラクターが見つかりません。');
 const held=typeof picture!=='string',type=sniffThumbnail(held?picture:await firstOf(picture,64));
 if(!type||(kind==='snapshot'&&(type.kind!=='image'||type.ext==='gif')))throw new StoreError('invalid_thumbnail',kind==='snapshot'?'スナップショットは PNG・JPEG・WebP の画像にしてください。':'サムネイルには画像（PNG・JPEG・WebP・GIF）か動画（MP4・WebM）を選んでください。');
 const name=`${THUMB_DIR}/${kind}.${type.ext}`;
 await (held?c.write(name,picture):c.take(name,picture));
 for(const old of await c.list(THUMB_DIR))if(old.name!==name&&old.name.startsWith(`${THUMB_DIR}/${kind}.`))await c.remove(old.name).catch(()=>{});
}

// A file of the character, to send (never one outside it).
export async function characterFile(root,id,rel){
 const c=characterIn(root,id);
 try{safePath(rel);}catch{throw new StoreError('forbidden','このファイルは開けません。');}
 const file=await c.file(rel);if(!file)throw new StoreError('not_found','ファイルが見つかりません。');
 return file;
}
