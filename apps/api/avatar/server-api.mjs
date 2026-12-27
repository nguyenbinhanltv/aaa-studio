// Shared pieces of the 2.0.0 JSON API (/api/settings, /api/characters).
// Errors are { error: { code, message, hint } }; the message can be shown as is, in the
// language of the app (Japanese, English, Korean or Chinese; English for anything else). The status, the English
// message and the hint of a code are in ../faults.ts.
import {AsyncLocalStorage} from 'node:async_hooks';
import {createWriteStream} from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {readSettings} from './store/settings.mjs';
import {workshopRefusal} from '../faults.ts';
import {noStrays} from '../form.ts';

// Where the routes are mounted for the request being served. The engine's own server answers under /api; the Studio
// (apps/api/avatar/studio.mjs) mounts them under /studio-api/v1/projects/<project>/avatars and names the address the
// agent calls back (round A2). The URLs in the answers follow the mount. `row`: the call's, in the table of addresses.
const mount=new AsyncLocalStorage();
export const withMount=(m,fn)=>mount.run(m,fn);
export const charactersBase=()=>mount.getStore()?.characters??'/api/characters';
export const apiBase=()=>mount.getStore()?.api??'/api';
/** Whether somebody asks who edits the project with its owner (../shared.ts). */
export const byMember=()=>!!mount.getStore()?.member;
export const callbackBase=()=>mount.getStore()?.callback??null;
export const keepReviewed=bytes=>mount.getStore()?.keepReviewed?.(bytes);
export const reviewedVersion=(id,hash)=>mount.getStore()?.reviewedVersion?.(id,hash);

const KO={
 bad_request:'요청이 올바르지 않습니다.',
 bad_model:'이 파일은 모델로 읽을 수 없습니다. 메시가 있는 바이너리 FBX(7.4 이상)로 내보내 주세요.',
 rigged_model:'이 FBX에는 뼈가 있습니다. 뼈대 없이 메시만 내보내 주세요.',
 invalid_name:'이름은 1~200자로 입력해 주세요.',
 invalid_setting:'이 설정 값은 올바르지 않습니다.',
 invalid_kit:'이 파일은 Charakuru 키트(.charakit)로 가져올 수 없습니다.',
 invalid_image:'이 이미지를 읽을 수 없습니다. 한 변이 8192px 이하인 PNG, JPEG, WebP 이미지를 골라 주세요.',
 invalid_thumbnail:'썸네일에는 이미지(PNG, JPEG, WebP, GIF)나 동영상(MP4, WebM)을 골라 주세요.',
 invalid_project:'저장할 캐릭터 데이터가 올바르지 않습니다.',
 forbidden:'이 파일은 열 수 없습니다.',
 not_found:'캐릭터나 파일을 찾을 수 없습니다.',
 method_not_allowed:'이 조작은 지원하지 않습니다.',
 busy:'다른 저장이 진행 중입니다. 잠시 후 다시 시도해 주세요.',
 conflict:'다른 조작으로 캐릭터가 바뀌었습니다. 다시 불러온 뒤 시도해 주세요.',
 in_use:'사용 중인 파일이 있어 캐릭터를 삭제하지 못했습니다. 다른 앱(Blender 등)을 닫고 다시 시도해 주세요.',
 not_finished:'완성한 캐릭터만 VRM으로 내보낼 수 있습니다.',
 no_vrm:'아직 내보낼 VRM이 없습니다.',
 missing_file:'이 캐릭터의 파일이 없습니다.',
 too_large:'파일이 너무 큽니다.',
 broken:'캐릭터 데이터를 읽을 수 없습니다.',
 broken_file:'이 캐릭터의 파일이 손상되었습니다.',
 broken_motions:'모션 목록(motions.json)을 읽을 수 없습니다. 아무것도 바꾸지 않았습니다.',
 internal:'문제가 발생했습니다. 다시 시도해 주세요.',
 locked:'에이전트가 이 캐릭터를 작업 중입니다. 작업이 끝나거나 중단할 때까지 바꿀 수 없습니다.',
 request_busy:'다른 캐릭터를 작업 중입니다. 그 작업이 끝날 때까지 기다려 주세요.',
 cancelled:'중단되었습니다. 사용자가 앱에서 이 요청을 중단했습니다.',
 request_done:'이 요청은 이미 끝났습니다.',
 not_ready:'결과가 아직 갖춰지지 않았습니다. 다음 단계에 필요한 것을 등록한 뒤 다시 complete 해 주세요.',
 bad_stage:'이 요청은 지금 그 조작을 할 수 없습니다.',
 nothing_kept:'이 작업 이전의 상태는 더 이상 남아 있지 않습니다.',
 request_waiting:'이 캐릭터의 요청이 에이전트를 기다리고 있습니다. 먼저 그 요청을 취소해 주세요.',
};
const ZH={
 bad_request:'请求无效。',
 bad_model:'无法将此文件读取为模型。请导出包含网格的二进制 FBX（7.4 或更新）。',
 rigged_model:'此 FBX 含有骨骼。请只导出网格，不要骨架。',
 invalid_name:'请输入 1 到 200 个字符的名称。',
 invalid_setting:'此设置值无效。',
 invalid_kit:'此文件无法作为 Charakuru 套件（.charakit）导入。',
 invalid_image:'无法读取这张图片。请选择边长不超过 8192 px 的 PNG、JPEG 或 WebP 图片。',
 invalid_thumbnail:'缩略图请选择图像（PNG、JPEG、WebP、GIF）或视频（MP4、WebM）。',
 invalid_project:'要保存的角色数据无效。',
 forbidden:'无法打开此文件。',
 not_found:'找不到角色或文件。',
 method_not_allowed:'不支持此操作。',
 busy:'另一个保存正在进行。请稍后再试。',
 conflict:'角色已被其他操作更改。请重新加载后再试。',
 in_use:'有文件正在使用，无法删除角色。请关闭其他应用（如 Blender）后再试。',
 not_finished:'只有已完成的角色才能导出为 VRM。',
 no_vrm:'还没有可以导出的 VRM。',
 missing_file:'这个角色的文件缺失。',
 too_large:'文件太大。',
 broken:'无法读取角色数据。',
 broken_file:'这个角色的文件已损坏。',
 broken_motions:'无法读取动作列表（motions.json）。没有做任何更改。',
 internal:'出现了问题。请再试一次。',
 locked:'智能体正在处理这个角色。在工作结束或中止之前无法更改。',
 request_busy:'正在处理另一个角色。请等待那项工作结束。',
 cancelled:'已中止。用户在应用中中止了这个请求。',
 request_done:'这个请求已经结束。',
 not_ready:'结果还不完整。请登记下一步需要的内容后再次 complete。',
 bad_stage:'这个请求现在无法执行该操作。',
 nothing_kept:'这项工作之前的状态已不再保留。',
 request_waiting:'这个角色的请求正在等待智能体。请先撤回该请求。',
};
const OTHER={ko:KO,'zh-CN':ZH};
const JA={bad_model:'モデルとして読み取れないファイルです。メッシュを含むバイナリ FBX（7.4 以降）で書き出してください。',rigged_model:'ボーン付きの FBX です。スケルトンなしでメッシュだけを書き出してください。',bad_request:'リクエストの形式が正しくありません。',method_not_allowed:'この操作には対応していません。',too_large:'ファイルが大きすぎます。',internal:'問題が発生しました。もう一度お試しください。'};

export class ApiError extends Error{constructor(code,message){super(message||JA[code]||code);this.code=code;}}

export function sendJSON(res,status,data){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(JSON.stringify(data));
}
export async function sendError(res,error,root){
 // A name the row of the call does not have: for a program, so in no language of the workshop's.
 if(error?.name==='ZodError'&&error.said){
  const code=mount.getStore()?.row?.errors?.includes('invalid_setting')?'invalid_setting':'bad_request';
  return refuse(res,code,workshopRefusal(code).message+' '+error.said);
 }
 // A Fault of the store below (../db.ts) has its code as its message; ../faults.ts has the words.
 if(error?.status&&!error.code&&workshopRefusal(error.message))return refuse(res,error.message);
 const code=error?.code&&workshopRefusal(error.code)?error.code:'internal';
 if(code==='internal')console.error(error);
 let language='ja';try{language=(await readSettings(root)).language;}catch{}
 const message=language==='ja'?(code==='internal'?JA.internal:error.message||JA[code]):OTHER[language]?.[code];
 refuse(res,code,message);
}
/** Answer with a refusal of ../faults.ts, in its words unless others are given. */
export function refuse(res,code,message){
 if(res.headersSent){res.destroy();return;}
 const r=workshopRefusal(code)??workshopRefusal('internal');
 sendJSON(res,r.status,{error:{code,message:message??r.message,hint:r.hint}});
}
const SMALL=1024**2;
/** A body in memory. A larger one waits on the disk until all of it is there: many on slow lines would fill the memory. */
export async function readBody(req,limit){
 if(limit>SMALL)return bodyFile(req,limit,file=>fs.readFile(file));
 if(Number(req.headers['content-length'])>limit)throw new ApiError('too_large');
 const chunks=[];let total=0;
 for await(const chunk of req){total+=chunk.length;if(total>limit)throw new ApiError('too_large');chunks.push(chunk);}
 return Buffer.concat(chunks);
}
/** A large body goes to the temporary folder of this computer as it comes, so that a memory shared with others does not hold
 *  it; `work` gets its path there. */
export async function bodyFile(req,limit,work){
 if(Number(req.headers['content-length'])>limit)throw new ApiError('too_large');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'aaa-workshop-')),file=path.join(dir,'body');let total=0;
 try{
  await pipeline(req,async function*(chunks){for await(const chunk of chunks){if((total+=chunk.length)>limit)throw new ApiError('too_large');yield chunk;}},createWriteStream(file,{flags:'wx',mode:0o600}));
  return await work(file);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
export async function readJSON(req,limit=64*1024){
 const bytes=await readBody(req,limit);
 if(!bytes.length)return {};
 let body;try{body=JSON.parse(bytes.toString('utf8'));}catch{throw new ApiError('bad_request');}
 // A name the row of the call does not have is refused, not dropped.
 const row=mount.getStore()?.row;
 if(row?.body)noStrays(row.body,body,row.example.body);
 return body;
}
// Write to a response, waiting when its buffer is full.
export function writer(res){
 return chunk=>new Promise((resolve,reject)=>{
  if(res.destroyed)return reject(Error('The download was cancelled.'));
  if(res.write(chunk))return resolve();
  const done=()=>{res.off('close',fail);resolve();},fail=()=>{res.off('drain',done);reject(Error('The download was cancelled.'));};
  res.once('drain',done);res.once('close',fail);
 });
}
export function attachment(name,ext){
 const base=(name||'character').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,'_').trim().slice(0,120)||'character';
 const ascii=base.replace(/[^\x20-\x7e]/g,'_');
 return `attachment; filename="${ascii}${ext}"; filename*=UTF-8''${encodeURIComponent(base+ext)}`;
}
