// Upload files to Tripo with upload grants read from stdin.
// The grant (upload URL, headers, object key) never appears in arguments,
// output, logs or files: the agent passes object_key on from the grant itself.
//
//   node pipelines/avatar/tripo-upload.mjs --plan FILE...   -> which grant tool and arguments each file needs
//   node pipelines/avatar/tripo-upload.mjs FILE... < grants -> PUT each file (grants as a JSON array in FILE order)
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const IMAGE_TYPES={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
const MODEL_FORMATS=new Set(['glb','fbx','obj','stl']);
const LIMITS={image:20*1024**2,model:100*1024**2};
const HOSTS=[/\.amazonaws\.com$/,/(^|\.)tripo3d\.com$/];

export function fileKind(file){
 const ext=path.extname(file).toLowerCase();
 if(IMAGE_TYPES[ext])return {kind:'image',contentType:IMAGE_TYPES[ext]};
 if(MODEL_FORMATS.has(ext.slice(1)))return {kind:'model',contentType:'application/octet-stream',format:ext.slice(1)};
 throw Error(`${path.basename(file)}: PNG・JPEG・WebP の画像か、GLB・FBX・OBJ・STL のモデルだけを送れます。`);
}
export async function uploadPlan(files){
 return Promise.all(files.map(async file=>{
  const k=fileKind(file),size=(await fs.stat(file)).size;
  if(size<1||size>LIMITS[k.kind])throw Error(`${path.basename(file)}: 大きさが範囲外です（${size} bytes）。`);
  return k.kind==='image'
   ?{file:path.basename(file),tool:'tripo_create_image_upload_grant',arguments:{content_type:k.contentType,size_bytes:size}}
   :{file:path.basename(file),tool:'tripo_create_model_upload_grant',arguments:{format:k.format,size_bytes:size}};
 }));
}
// Accept the tool result as returned ({upload_grant:{...}}), the grant itself, or an array of either.
export function parseGrants(text,count){
 let value;try{value=JSON.parse(text);}catch{throw Error('標準入力のアップロード許可が JSON として読めません。');}
 const list=Array.isArray(value)?value:[value];
 if(list.length!==count)throw Error(`アップロード許可の数（${list.length}）がファイルの数（${count}）と違います。ファイルと同じ順に並べてください。`);
 return list.map((item,i)=>{
  const g=item?.upload_grant??item;
  if(!g||typeof g.upload_url!=='string'||!g.required_headers||typeof g.required_headers!=='object')throw Error(`${i+1}番目のアップロード許可の形式が違います（upload_url と required_headers が必要）。`);
  return g;
 });
}
function grantExpiry(g,url){
 const t=Date.parse(g.expire_time||'');if(Number.isFinite(t))return t;
 const q=url.searchParams,m=(q.get('X-Amz-Date')||'').match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
 return m&&q.has('X-Amz-Expires')?Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6])+Number(q.get('X-Amz-Expires'))*1000:null;
}
export async function putFile(file,grant,{fetchImpl=fetch,now=Date.now()}={}){
 const name=path.basename(file),k=fileKind(file),bytes=await fs.readFile(file);
 let url;try{url=new URL(grant.upload_url);}catch{throw Error(name+': アップロード先が不正です。');}
 if(url.protocol!=='https:'||!HOSTS.some(h=>h.test(url.hostname)))throw Error(name+': Tripo のアップロード先ではありません。許可の結果をそのまま渡してください。');
 const expiry=grantExpiry(grant,url);
 if(expiry!==null&&expiry<=now)throw Error(name+': アップロード許可の期限が切れています。同じ大きさで許可を取り直してください。');
 // Headers exactly as granted. Image grants sign Content-Length and Content-Type;
 // model grants sign neither. fetch derives Content-Length from the body (a hand-set
 // value that differs makes fetch fail), so a signed length is checked against the file
 // first and left to fetch.
 const headers={},granted=Object.entries(grant.required_headers);
 for(const [key,value] of granted){
  if(/^content-length$/i.test(key)){if(Number(value)!==bytes.length)throw Error(`${name}: ファイルの大きさ（${bytes.length} bytes）が許可の大きさ（${value} bytes）と違います。今の大きさで許可を取り直してください。`);continue;}
  if(/^content-type$/i.test(key)&&String(value).toLowerCase()!==k.contentType)throw Error(`${name}: 許可の種類（${value}）がファイル（${k.contentType}）と違います。`);
  headers[key]=String(value);
 }
 if(!granted.some(([key])=>/^content-type$/i.test(key)))headers['Content-Type']=k.contentType;
 let response;
 try{response=await fetchImpl(url,{method:'PUT',headers,body:bytes,signal:AbortSignal.timeout(600000)});}
 catch(e){throw Error(`${name}: 送信に失敗しました（${e.name==='TimeoutError'?'時間切れ':e.cause?.code||e.name}）。`);}
 await response.arrayBuffer().catch(()=>{});
 const result={file:name,ok:response.ok,status:response.status,bytes:bytes.length};
 if(response.status===412)result.note='この許可にはすでに送信済みです（同じ許可は1回だけ使えます）。送信済みなら object_key をそのまま使えます。';
 else if(response.status===403)result.note='署名か大きさ・ヘッダーが許可と合いません。ファイルを変えたなら、今の大きさで許可を取り直してください。';
 else if(!response.ok)result.note='送信できませんでした。許可を取り直して、もう一度送ってください。';
 return result;
}
async function stdin(){const chunks=[];for await(const c of process.stdin)chunks.push(c);return Buffer.concat(chunks).toString('utf8');}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),plan=args[0]==='--plan',files=(plan?args.slice(1):args).map(f=>path.resolve(f));
 try{
  if(!files.length)throw Error('使い方: node pipelines/avatar/tripo-upload.mjs --plan FILE... ／ node pipelines/avatar/tripo-upload.mjs FILE... < 許可のJSON');
  if(plan){console.log(JSON.stringify(await uploadPlan(files),null,1));}
  else{
   await uploadPlan(files);const grants=parseGrants(await stdin(),files.length);
   const results=await Promise.all(files.map((f,i)=>putFile(f,grants[i]).catch(e=>({file:path.basename(f),ok:false,error:e.message}))));
   console.log(JSON.stringify({ok:results.every(r=>r.ok),results},null,1));
   if(!results.every(r=>r.ok))process.exitCode=1;
  }
 }catch(e){console.error(e.message);process.exitCode=1;}
}
