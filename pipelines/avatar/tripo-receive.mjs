// Receive Tripo Studio MCP results: download (or read) each FBX in parallel,
// inspect it with the app's own FBX parser and measure it without Blender, then
// register it in the character's project.json (⑤, 2.0.0).
// Signed URLs are used once and never written to files, logs or errors.
//
//   node pipelines/avatar/tripo-receive.mjs - <character>            items JSON on stdin (keeps URLs off the disk)
//   node pipelines/avatar/tripo-receive.mjs ITEMS.json <character>   local files ("file") resolve from the JSON's folder
//   --no-register                                           only download, inspect and report
//
// <character> is the id (c_xxxxxxxx), the character folder or its project.json. The FBXs are kept as
// <character>/work/tripo/<role>.fbx (scratch, outside the saved project) and registered:
//   head / body          the part's model candidate, replacing the previous one (generate and regenerate)
//   segmented:head|body  the segmentation of the selected candidate
//   texture:<group>      the retextured FBX of a texture group (orientation = restore rotation)
//   rig                  downloaded only (the rig step registers bones)
// The report (no URLs) goes to stdout.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {checkFBX} from '../../packages/avatar/project.mjs';
import {TRIPO_MCP_ORIENTATION,TEXTURE_GROUP_IDS,TRIPO_RECORD_KEYS} from '../../packages/avatar/production.mjs';
import {adoptCandidate,addSegmented,addReturn} from '../../packages/avatar/production-files.mjs';
import {resolveCharacter} from '../../apps/api/avatar/store/characters.mjs';
import {updateCharacter} from './early-store.mjs';

// 'three' is the repo's three r180 from node_modules (the kit registered a resolve hook to its vendored copy).
export async function loadThree(){
 const [models,roundtrip]=await Promise.all([import('../../packages/avatar/models.mjs'),import('../../packages/avatar/roundtrip.mjs')]);
 return {...models,...roundtrip};
}

export const MAX_DOWNLOAD=512*1024**2;
// role: head | body | segmented:head | segmented:body | texture:<group> | rig
export function parseRole(role){
 if(role==='head'||role==='body')return {kind:'model',source:role};
 if(role==='rig')return {kind:'rig'};
 const [kind,target]=String(role).split(':');
 if(kind==='segmented'&&['head','body'].includes(target))return {kind,source:target};
 if(kind==='texture'&&/^[a-z][a-z0-9_-]{0,59}$/.test(target||''))return {kind,group:target};
 throw Error(`役割が不正です: ${role}（head / body / segmented:head / segmented:body / texture:<${TEXTURE_GROUP_IDS.join('|')}> / rig）`);
}
const ORDER={model:0,segmented:1,texture:2,rig:3};
export function tripoRecord(item){
 const t=Object.fromEntries(TRIPO_RECORD_KEYS.filter(k=>item[k]!==undefined).map(k=>[k,item[k]]));
 return Object.keys(t).length?t:undefined;
}

// Expiry is read from the signed URL itself (AWS SigV4, CloudFront policy or Expires).
export function urlExpiry(url){
 const q=url.searchParams;
 if(q.has('X-Amz-Date')&&q.has('X-Amz-Expires')){
  const m=q.get('X-Amz-Date').match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if(m)return Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6])+Number(q.get('X-Amz-Expires'))*1000;
 }
 if(q.has('Policy'))try{
  const json=JSON.parse(Buffer.from(q.get('Policy').replace(/-/g,'+').replace(/_/g,'=').replace(/~/g,'/'),'base64').toString('utf8'));
  const t=json?.Statement?.[0]?.Condition?.DateLessThan?.['AWS:EpochTime'];if(Number.isFinite(t))return t*1000;
 }catch{}
 if(/^\d+$/.test(q.get('Expires')||''))return Number(q.get('Expires'))*1000;
 return null;
}
function expiredMessage(item){
 const lookup=item.exportId||item.role==='rig'?'tripo_get_model_export（export_id: '+(item.exportId||'書き出しのID')+'）':'tripo_get_model_asset（model_id: '+(item.modelId||'モデルID')+'）';
 return `${item.role}: ダウンロードURLの期限が切れているか、無効です。${lookup} で同じ資産を照会し直し、新しいURLを渡してください。生成や書き出しをやり直す必要はありません。`;
}
export async function fetchModel(item,{now=Date.now(),fetchImpl=fetch}={}){
 let url;try{url=new URL(item.url);}catch{throw Error(item.role+': URLが不正です。');}
 if(url.protocol!=='https:')throw Error(item.role+': https のURLだけを受け取ります。');
 const expiry=urlExpiry(url);if(expiry!==null&&expiry<=now)throw Error(expiredMessage(item));
 let response;
 try{response=await fetchImpl(url,{signal:AbortSignal.timeout(600000),redirect:'follow'});}
 catch(e){throw Error(`${item.role}: ダウンロードに失敗しました（${e.name==='TimeoutError'?'時間切れ':e.cause?.code||e.name}）。`);}
 if([401,403,410].includes(response.status))throw Error(expiredMessage(item));
 if(!response.ok)throw Error(`${item.role}: ダウンロードに失敗しました（HTTP ${response.status}）。`);
 if(Number(response.headers.get('content-length')||0)>MAX_DOWNLOAD)throw Error(item.role+': ファイルが大きすぎます。');
 const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>MAX_DOWNLOAD)throw Error(item.role+': ファイルが大きすぎます。');
 return bytes;
}

// Measure exactly like the app: same parser, same axes, same normalizeAsset.
export async function inspectModel(bytes,{role,orientation}){
 const {parseModel,normalizeAsset,orient,disposeModel}=await loadThree();
 try{checkFBX(bytes);}catch(e){throw Error(role+': '+e.message);}
 const root=await parseModel(bytes,{ignoreTextures:true}).catch(e=>{throw Error(role+': '+e.message);});
 try{
  let meshes=0,skinned=0,triangles=0;
  root.traverse(o=>{if(o.isMesh){meshes++;if(o.isSkinnedMesh)skinned++;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;}});
  const {kind,source}=parseRole(role);
  if(kind==='rig'&&!skinned)throw Error(role+': リグ（ボーン）を含むFBXではありません。');
  if(kind!=='rig'&&skinned)throw Error(role+': リグ付きのFBXです。リグなしのモデルを渡してください。');
  const info={meshes,triangles:Math.round(triangles)};
  if(kind==='model'||kind==='segmented'){
   const wrapper=orient(root,orientation);
   try{info.normalization=normalizeAsset(wrapper,source==='body'?'body':'head_neutral');}finally{if(wrapper!==root)wrapper.remove(root);}
  }
  return info;
 }finally{disposeModel(root);}
}

export function receivePlan(items,base){
 if(!Array.isArray(items)||!items.length)throw Error('items に受け取るモデルを1つ以上指定してください。');
 const seen=new Set();
 return items.map((item,index)=>{
  if(!item||typeof item!=='object')throw Error('items の形式が不正です。');
  const role=parseRole(item.role);if(seen.has(item.role))throw Error('同じ役割が重複しています: '+item.role);seen.add(item.role);
  if(!!item.url===!!item.file)throw Error(item.role+': url か file のどちらか一方を指定してください。');
  for(const k of TRIPO_RECORD_KEYS)if(item[k]!==undefined&&(typeof item[k]!=='string'||!item[k]||item[k].length>128||/[\s/?#&]/.test(item[k])))throw Error(`${item.role}: ${k} が不正です。`);
  // MCP results face +X. A local file from another source passes orientation [0,0,0].
  const orientation=item.orientation??[...TRIPO_MCP_ORIENTATION];
  if(!Array.isArray(orientation)||orientation.length!==3||!orientation.every(Number.isFinite))throw Error(item.role+': orientation は [X,Y,Z] 度で指定してください。');
  return {...item,index,...role,orientation,file:item.file?path.resolve(base,item.file):undefined};
 }).sort((a,b)=>ORDER[a.kind]-ORDER[b.kind]||a.index-b.index);
}

export const receivedName=role=>role.replace(':','-')+'.fbx';
export async function receiveAll(plan,{saveTo,fetchImpl}={}){
 return Promise.all(plan.map(async item=>{
  const bytes=item.file?new Uint8Array(await fs.readFile(item.file)):await fetchModel(item,{fetchImpl});
  const info=await inspectModel(bytes,{role:item.role,orientation:item.orientation});
  let saved;
  if(saveTo){
   // Write beside the target and rename, so a failed run never leaves half a file.
   await fs.mkdir(saveTo,{recursive:true});saved=path.join(saveTo,receivedName(item.role));
   const temp=saved+'.'+process.pid+'.part';await fs.writeFile(temp,bytes);await fs.rename(temp,saved);
  }
  return {...item,bytes,info,saved};
 }));
}

// The character folder, given as the folder itself or its project.json.
export async function destinationFolder(dest){
 if(!dest)throw Error('受け取り先（キャラクターのID・フォルダ・その project.json）を指定してください。');
 if(/^c_[0-9a-z]{8}$/.test(dest))dest=resolveCharacter(dest);
 const target=path.resolve(dest),stat=await fs.stat(target).catch(()=>null);
 if(stat?.isFile()){if(path.basename(target).toLowerCase()!=='project.json')throw Error('受け取り先はキャラクターのフォルダか project.json です: '+target);return path.dirname(target);}
 if(stat?.isDirectory())return target;
 throw Error('受け取り先が見つかりません: '+target);
}
// Everything the caller needs to register a result. No URL appears here.
export function receiveReport(received,folder){
 return received.map(item=>({role:item.role,file:item.saved?path.relative(folder,item.saved).split(path.sep).join('/'):undefined,bytes:item.bytes.length,
  sha256:crypto.createHash('sha256').update(item.bytes).digest('hex'),meshes:item.info.meshes,triangles:item.info.triangles,
  ...(item.info.normalization?{normalization:item.info.normalization}:{}),orientation:item.orientation,...(tripoRecord(item)?{tripo:tripoRecord(item)}:{})}));
}
// Register received models in project.json (one save for the whole batch, in dependency order).
export async function registerReceived(folder,received){
 const items=received.filter(i=>i.kind!=='rig');if(!items.length)return [];
 const done=[];
 await updateCharacter(folder,async(p,files)=>{
  done.length=0;
  for(const item of items){
   const input={name:receivedName(item.role),data:item.bytes,resources:[]},tripo=tripoRecord(item);
   if(item.kind==='model'){const c=await adoptCandidate(p,files,item.source,input,item.info.normalization,{name:item.source==='head'?'頭':'体',orientation:item.orientation,tripo});done.push({role:item.role,candidate:c.id});}
   else if(item.kind==='segmented'){await addSegmented(p,files,item.source,input,item.info.normalization,{orientation:item.orientation,tripo});done.push({role:item.role});}
   else if(item.kind==='texture'){await addReturn(p,files,item.group,input,item.orientation,{tripo});done.push({role:item.role});}
  }
 });
 return done;
}
async function readStdin(){let text='';for await(const chunk of process.stdin)text+=chunk;return text;}
async function main(){
 const args=process.argv.slice(2),register=!args.includes('--no-register'),[source,dest]=args.filter(a=>a!=='--no-register');
 if(!source||!dest)throw Error('使い方: node pipelines/avatar/tripo-receive.mjs -|ITEMS.json <キャラクター> [--no-register]（キャラクター: ID・フォルダ・その project.json）');
 const folder=await destinationFolder(dest);
 const text=source==='-'?await readStdin():await fs.readFile(source,'utf8'),base=source==='-'?process.cwd():path.dirname(path.resolve(source));
 let config;try{config=JSON.parse(text);}catch{throw Error('受け取りの指定が JSON として読めません。');}
 const items=Array.isArray(config)?config:config?.items;
 const received=await receiveAll(receivePlan(items,base),{saveTo:path.join(folder,'work','tripo')});
 const registered=register?await registerReceived(folder,received):[];
 console.log(JSON.stringify({destination:folder,received:receiveReport(received,folder),registered},null,1));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
