// Which files a character still uses. A character folder keeps the files the
// current project.json lists plus those of the one previous generation; the rest is
// removed by sweep() in characters.mjs.
//
// pruneProject() also drops list entries no current role refers to (earlier
// assembled models, superseded production outputs, VRMs, Blends, image versions
// that are not adopted). User input always stays: reference pictures (the source
// picture included), the parts placed in the scene, adopted images, and notes put
// directly under documents/.
import {safePath} from '../../../../packages/avatar/archive.mjs';
import {selectedOnly} from '../../../../packages/avatar/images.mjs';

const PARTS=new Set(['body','hair','head_neutral','head_happy','head_angry','head_sad','head_relaxed','head_surprised','head_blink','iris_left','iris_right']);

// Every string value in the project, except inside the file lists themselves and the
// model history chain. A file stays when any role (production, source Blend, review
// VRM, expressions, ...) names its path.
function strings(p){
 const out=new Set();
 const walk=(value,owner,key)=>{
  if(owner===p&&(key==='assets'||key==='documents'))return;
  if(owner===p.updatedModel&&key==='previous')return;
  if(typeof value==='string'){out.add(value);return;}
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value)){for(const v of value)walk(v,value);return;}
  for(const [k,v] of Object.entries(value))walk(v,value,k);
 };
 walk(p);return out;
}

// Mutates p. Returns the paths dropped from the lists.
export function pruneProject(p){
 const dropped={assets:[],documents:[],images:[]};
 if(p.imageLibrary?.versions){
  const keep=new Set(selectedOnly(p).imageLibrary.versions.map(v=>v.id));
  dropped.images=p.imageLibrary.versions.filter(v=>!keep.has(v.id)).map(v=>v.path);
  p.imageLibrary.versions=p.imageLibrary.versions.filter(v=>keep.has(v.id));
 }
 const named=strings(p);
 p.assets=(p.assets||[]).filter(a=>{
  const keep=a.role==='reference'||PARTS.has(a.role)||a.path===p.updatedModel?.path||named.has(a.path);
  if(!keep)dropped.assets.push(a.path);
  return keep;
 });
 const assetPaths=new Set(p.assets.map(a=>a.path));
 for(const key of Object.keys(p.imageLibrary?.modelSources||{}))if(!assetPaths.has(key))delete p.imageLibrary.modelSources[key];
 if(p.updatedModel?.previous&&!assetPaths.has(p.updatedModel.previous))p.updatedModel.previous=null;
 if(Array.isArray(p.documents)){
  const keep=new Set(p.documents.filter(d=>named.has(d.path)||/^documents\/[^/]+$/.test(d.path)).map(d=>d.path));
  // A kept model document keeps its textures.
  const at=new Map(p.documents.map(d=>[d.path,d])),todo=[...keep];
  for(const path of todo)for(const r of at.get(path)?.resources||[])if(!keep.has(r.path)){keep.add(r.path);todo.push(r.path);}
  p.documents=p.documents.filter(d=>{if(keep.has(d.path))return true;dropped.documents.push(d.path);return false;});
 }
 return dropped;
}

// Paths of every file a (possibly old or invalid) project lists. Never throws.
export function listedFiles(p){
 const out=new Set(),list=x=>Array.isArray(x)?x:[];
 const add=x=>{if(typeof x?.path!=='string')return;try{out.add(safePath(x.path));}catch{}};
 for(const a of list(p?.assets)){add(a);for(const r of list(a?.resources))add(r);}
 for(const v of list(p?.imageLibrary?.versions))add(v);
 for(const d of list(p?.documents)){add(d);for(const r of list(d?.resources))add(r);}
 return out;
}

// The files a valid project must have: path, SHA-256 and whether it is a model FBX.
export function fileDescriptors(p){
 const out=new Map(),add=(x,model=false)=>{if(!out.has(x.path))out.set(x.path,{path:x.path,sha256:x.sha256,model});};
 for(const a of p.assets||[]){add(a,a.role!=='reference');for(const r of a.resources||[])add(r);}
 for(const v of p.imageLibrary?.versions||[])add(v);
 for(const d of p.documents||[]){add(d);for(const r of d.resources||[])add(r);}
 return [...out.values()];
}
