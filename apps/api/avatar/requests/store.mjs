// The one request the app works on with the agent (plan.md section 4). It is request.json, one of
// the papers of a shelf (../store/folders.mjs), so it survives an app restart; only server processes
// write it (the agent reports through pipelines/avatar/agent-session.mjs and the HTTP API). Several
// may serve a project: the state is read again when another one wrote it.
//
//   copied  the user copied the request text; waiting for the paste
//   lock    the agent ran `begin`; the screen of that character is locked
//   run     the agent reports steps (`progress`)
//   failed  the agent reported a failure (`fail`); the screen shows the reason until dismissed
//
// complete, cancel and dismiss end the request. `begin` keeps the character's project.json
// as project.request.json; stopping a working request puts it back, so the character
// returns to where it was before the request (nothing made halfway is used).
//
// Xưởng nhân vật, round A7 (docs/planning/charakuru.md section 3.5): a time limit the kit has not.
// A request copied, locked or running with no sign from the agent (create, begin, a resumed
// begin, progress) for REQUEST_LIMIT_MS is `stale`: nothing changes by itself, the screen
// offers to take it back (cancel, as the kit does) or to close it (`close`: the request ends as
// `expired`, what the agent saved stays, like a failure). A report on a closed request tells the
// agent to stop (code cancelled).
//
// How it ended (the Studio's own, docs/planning/humanoit.md HU8): `reason` stays the kit's word, by which a late report is
// answered; `kind`, `end` and `same` say what happened to the request, for the page and for the agent:
//   finished   complete: the agent did it              withdrawn  taken back before the agent began
//   stopped    taken back while the agent worked       failed     the agent reported a failure, then it was closed
//   expired    closed past the time limit
//   same       names what the request had to make that is, byte for byte, what it was at begin (the kind's `made`)
import {randomBytes} from 'node:crypto';
import {dataRoot,validId,StoreError,PROJECT_FILE,PREVIOUS_FILE,REQUEST_BASE_FILE} from '../store/paths.mjs';
import {shelfOf,characterIn} from '../store/folders.mjs';
import {readProject,saveLocked,sweep} from '../store/project-folder.mjs';
import {readSettings} from '../store/settings.mjs';
import {KINDS} from './registry.mjs';
import {kindFor,pick,str} from './kind.mjs';

const REQUEST_FILE='request.json';
export const RUNNING=Object.freeze(['lock','run']);
/** How long a request may go without a sign from the agent before the screen offers to take it back or close it. */
export const REQUEST_LIMIT_MS=30*60*1000;
const WAITING=Object.freeze(['copied','lock','run']);
/** The last sign of the agent (or the copy), and whether the request has gone past the limit. */
export function staleness(r,at=Date.now()){
 if(!r||!WAITING.includes(r.stage))return {seenAt:r?.seenAt??r?.updatedAt??null,staleAt:null,stale:false};
 const seen=r.seenAt||r.updatedAt||r.createdAt,limit=Date.parse(seen)+REQUEST_LIMIT_MS;
 return {seenAt:seen,staleAt:Number.isFinite(limit)?new Date(limit).toISOString():null,stale:Number.isFinite(limit)&&at>limit};
}
const ENDED_KEEP=30;
/** What becomes of a request that ends in this stage without being finished or closed for its time. */
const endOf=stage=>stage==='failed'?'failed':RUNNING.includes(stage)?'stopped':'withdrawn';
const ended=(r,reason,{end=endOf(r.stage),same=[]}={})=>({id:r.id,characterId:r.characterId,reason,kind:r.kind,from:r.from,to:r.to,end,at:now(),...(same.length?{same}:{})});
const ALPHABET='0123456789abcdefghijklmnopqrstuvwxyz';
export const newRequestId=()=>'r_'+Array.from(randomBytes(10),b=>ALPHABET[b%36]).join('');
export const validRequestId=id=>typeof id==='string'&&/^r_[0-9a-z]{10}$/.test(id);
const now=()=>new Date().toISOString();
const fresh=()=>({version:1,current:null,ended:[]});

// What the character list shows as `job` (the screen needs no other call).
export const summary=r=>r&&{id:r.id,kind:r.kind,stage:r.stage,from:r.from,to:r.to,steps:r.steps,index:r.index,line:r.line,progress:r.progress,error:r.error,...(r.input?.source?{source:r.input.source}:{}),...staleness(r)};
// What the character list shows as `last`: how the character's last request ended.
const lastOf=e=>e&&{id:e.id,kind:e.kind,from:e.from,to:e.to,end:e.end,at:e.at,...(e.same?{same:e.same}:{})};
// The request as GET /api/requests/current returns it.
export const publicRequest=r=>r&&{id:r.id,characterId:r.characterId,kind:r.kind,from:r.from,to:r.to,stage:r.stage,steps:r.steps,index:r.index,line:r.line,progress:r.progress,error:r.error,input:r.input,createdAt:r.createdAt,updatedAt:r.updatedAt,...staleness(r),...(r.text?{text:r.text}:{})};

const MESSAGES={
 busy:{ja:name=>`「${name}」の作業が終わるまで、ほかの依頼はできません。`,en:name=>`Wait until the work on "${name}" is done.`,ko:name=>`“${name}”의 작업이 끝날 때까지 다른 요청은 할 수 없습니다.`,'zh-CN':name=>`在“${name}”的工作结束前，无法发出其他请求。`},
 locked:{ja:'エージェントの作業中です。作業が終わるか中断するまで、このキャラクターは変更できません。',en:'The agent is working on this character. It cannot be changed until the work is done or stopped.',ko:'에이전트가 작업 중입니다. 작업이 끝나거나 중단할 때까지 이 캐릭터는 바꿀 수 없습니다.','zh-CN':'智能体正在工作。在工作结束或中止之前，无法更改这个角色。'},
 cancelled:{ja:'中断されました。ユーザーがアプリでこの依頼の作業を中断しました。ここで作業を止めてください。',en:'Stopped. The user stopped this request in the app. Stop working on it now.',ko:'중단되었습니다. 사용자가 앱에서 이 요청의 작업을 중단했습니다. 여기서 작업을 멈춰 주세요.','zh-CN':'已中止。用户在应用中中止了这个请求的工作。请在此停止工作。'},
 done:{ja:'この依頼はもう終わっています。',en:'This request has already ended.',ko:'이 요청은 이미 끝났습니다.','zh-CN':'这个请求已经结束。'},
 unknown:{ja:'依頼が見つかりません。アプリで依頼文をコピーし直してください。',en:'The request was not found. Copy the request text from the app again.',ko:'요청을 찾을 수 없습니다. 앱에서 요청문을 다시 복사해 주세요.','zh-CN':'找不到这个请求。请在应用中重新复制请求文本。'},
 failed:{ja:'この依頼は失敗として終わっています。アプリで依頼し直してください。',en:'This request ended as failed. Make the request again in the app.',ko:'이 요청은 실패로 끝났습니다. 앱에서 다시 요청해 주세요.','zh-CN':'这个请求已以失败结束。请在应用中重新请求。'},
 notBegun:{ja:'まだ begin を実行していません。依頼文の開始のコマンドを先に実行してください。',en:'Run begin (the start command in the request text) first.',ko:'아직 begin을 실행하지 않았습니다. 요청문의 시작 명령을 먼저 실행해 주세요.','zh-CN':'还没有运行 begin。请先运行请求文本中的开始命令。'},
 expired:{ja:'期限切れです。ユーザーがアプリでこの依頼を閉じました。ここで作業を止めてください。',en:'Timed out. The user closed this request in the app. Stop working on it now.',ko:'기한이 지났습니다. 사용자가 앱에서 이 요청을 닫았습니다. 여기서 작업을 멈춰 주세요.','zh-CN':'已超时。用户在应用中关闭了这个请求。请在此停止工作。'},
 notStale:{ja:'期限を過ぎた依頼だけを閉じられます。',en:'Only a request past its time limit can be closed.',ko:'기한이 지난 요청만 닫을 수 있습니다.','zh-CN':'只能关闭已超时的请求。'},
 failNoReason:{ja:'エージェントから理由が届いていません。',en:'The agent sent no reason.',ko:'에이전트가 이유를 보내지 않았습니다.','zh-CN':'智能体没有发来原因。'}
};
const say=(key,lang,...a)=>{const m=MESSAGES[key][lang]??MESSAGES[key].en;return typeof m==='function'?m(...a):m;};

export class RequestStore{
 constructor(root=dataRoot(),{kinds=KINDS,language}={}){
  this.shelf=shelfOf(root);this.kinds=kinds;this.language=language||(async()=>{try{return (await readSettings(this.shelf)).language;}catch{return 'ja';}});
  this.kept=null;this.stamp=null;   // what was read last, and when it was written
  this.state=null;                  // what the change that runs now works on (serial)
 }
 character(r){return characterIn(this.shelf,r.characterId);}
 async load(){
  let s;
  try{s=JSON.parse(await this.shelf.paper(REQUEST_FILE)??'null');}
  catch(e){console.warn('依頼の状態を読み取れないため、空にします: '+e.message);s=null;}
  if(!s||s.version!==1||typeof s!=='object')s=fresh();
  if(s.current&&(!validRequestId(s.current.id)||!validId(s.current.characterId)||!this.kinds[s.current.kind]))s.current=null;
  if(!Array.isArray(s.ended))s.ended=[];
  return s;
 }
 save(){return this.shelf.keepPaper(REQUEST_FILE,JSON.stringify(this.state,null,2));}
 // One change at a time, on a reading of its own: who only asks sees what is kept, and a change that failed leaves nothing.
 serial(fn){return this.shelf.alone(async()=>{this.state=await this.load();return fn();});}
 async read(){
  const stamp=await this.shelf.paperStamp(REQUEST_FILE);
  if(!this.kept||stamp!==this.stamp){const s=await this.load();this.kept=s;this.stamp=stamp;}
  return this.kept;
 }
 async current(){return (await this.read()).current;}
 // For the list, in one reading: the request in progress, and how the last one of a character ended. One that ended
 // before these words were kept has no `end`: it is not told.
 async told(){const {current,ended}=await this.read();return {current,last:id=>lastOf(ended.find(e=>e.characterId===id&&e.end))??null};}
 async jobFor(characterId){const c=await this.current();return c?.characterId===characterId?summary(c):null;}
 async isLocked(characterId){const c=await this.current();return !!c&&c.characterId===characterId&&RUNNING.includes(c.stage);}
 // For every screen save of a character (PATCH routes of the steps): 409 while the agent works on it.
 async assertWritable(characterId){if(await this.isLocked(characterId))throw new StoreError('locked',say('locked',await this.language()));}

 async end(reason,how){
  const c=this.state.current;if(!c)return;
  this.keepEnded(ended(c,reason,how));
  this.state.current=null;await this.save();
 }
 keepEnded(e){this.state.ended=[e,...this.state.ended].slice(0,ENDED_KEEP);}
 // The request a report is about: the current one, or why it is gone.
 async find(id){
  const c=this.state.current,lang=await this.language();
  if(c&&(c.id===id))return c;
  const gone=this.state.ended.find(e=>e.id===id);
  if(gone?.reason==='cancelled')throw new StoreError('cancelled',say('cancelled',lang));
  if(gone?.reason==='expired')throw new StoreError('cancelled',say('expired',lang));
  if(gone)throw new StoreError('request_done',say('done',lang));
  throw new StoreError('not_found',say('unknown',lang));
 }

 // A new request in `copied`, or with preview a draft that is not kept (the screen shows its
 // text before the user copies). id: the draft's id, so the copied text and the request match.
 create({characterId,kind:name,input,id,text,lang='ja',preview=false,name:characterName='',project}){
  return this.serial(async()=>{
   const kind=this.kinds[name];
   if(!kind)throw new StoreError('bad_request',lang==='ja'?'依頼の種類が正しくありません。':'Unknown request kind.');
   const c=this.state.current;
   if(c&&RUNNING.includes(c.stage)){
    let other=c.characterId;try{other=(await readProject(this.character(c))).project.name;}catch{}
    throw new StoreError('request_busy',say('busy',lang,other));
   }
   const reuse=validRequestId(id)&&c?.id!==id&&!this.state.ended.some(e=>e.id===id);
   const given=kind.input(project,input||{});
   const t=now(),r={id:reuse?id:newRequestId(),characterId,kind:name,from:kind.from,to:kind.to,stage:preview?'preview':'copied',
    steps:pick(kindFor(kind,given).steps,lang).slice(),index:-1,line:'',progress:0,error:null,input:given,lang,createdAt:t,updatedAt:t,seenAt:t};
   if(preview)return r;
   if(typeof text==='string'&&text.trim())r.text=text.slice(0,20000);
   if(c)this.keepEnded(ended(c,c.stage==='failed'?'dismissed':'cancelled'));
   this.state.current=r;await this.save();
   return r;
  });
 }

 // target: a request id, or a character id (with the kind) when the user's edit lost the command.
 begin(target,kindName){
  return this.serial(async()=>{
   const lang=await this.language();let r;
   if(validId(target)){
    r=this.state.current;
    if(!r||r.characterId!==target||(kindName&&r.kind!==kindName))throw new StoreError('not_found',say('unknown',lang));
   }else r=await this.find(target);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',lang));
   const resumed=RUNNING.includes(r.stage);
   if(!resumed){
    await keepBase(this.character(r));
    const t=now();Object.assign(r,{stage:'lock',line:'',index:-1,progress:0,updatedAt:t,seenAt:t});await this.save();
   }else{r.seenAt=now();await this.save();}   // A7: a resumed begin is a sign of the agent (the step stays)
   return {request:r,resumed};
  });
 }

 progress(id,{step,steps,line}={}){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',await this.language()));
   if(r.stage==='copied')await keepBase(this.character(r));   // a missed begin
   const n=Number.isInteger(steps)&&steps>0?steps:r.steps.length||1;
   if(Number.isInteger(step)&&step>0){r.index=Math.min(step-1,Math.max(r.steps.length-1,0));r.progress=Math.max(0,Math.min(0.99,(step-1)/n));}
   if(line!==undefined)r.line=str(line,200);
   r.stage='run';r.updatedAt=r.seenAt=now();await this.save();
   return r;
  });
 }

 // finishing: (request, kind) => Promise of the project, run before the request ends (the server moves app.step).
 // Returns the request, and in `same` what of it came back as it was: that is told, never refused.
 complete(id,finishing){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',await this.language()));
   const kind=this.kinds[r.kind],project=await finishing(r,kind),c=this.character(r);
   const same=RUNNING.includes(r.stage)?await unchanged(c,kind,r.input||{},project):[];   // without a begin nothing was kept to compare with
   await dropBase(c);
   await this.end('completed',{end:'finished',same});
   return {...r,same};
  });
 }

 fail(id,reason){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')return r;
   r.stage='failed';r.error={message:str(reason,1000)||say('failNoReason',r.lang)};r.updatedAt=r.seenAt=now();
   await dropBase(this.character(r));
   await this.save();return r;
  });
 }

 // copied: take the request back. lock/run: stop the work and put the character back.
 cancel(id){
  return this.serial(async()=>{
   const r=this.state.current;
   if(!r||r.id!==id)throw new StoreError('not_found',say('unknown',await this.language()));
   if(RUNNING.includes(r.stage))await restoreBase(this.character(r));
   await this.end(r.stage==='failed'?'dismissed':'cancelled');
   return null;
  });
 }

 dismiss(id){
  return this.serial(async()=>{
   const r=this.state.current;
   if(!r||r.id!==id)return null;   // already gone: nothing to close
   if(r.stage!=='failed')throw new StoreError('bad_stage',r.lang==='ja'?'失敗した依頼だけを閉じられます。':'Only a failed request can be closed.');
   await this.end('dismissed');return null;
  });
 }

 // A7: close a request past its time limit. What the agent saved stays (the base is dropped,
 // as a failure does); the request ends as `expired` and a later report is told to stop.
 close(id){
  return this.serial(async()=>{
   const r=this.state.current,lang=await this.language();
   if(!r||r.id!==id)throw new StoreError('not_found',say('unknown',lang));
   if(!staleness(r).stale)throw new StoreError('bad_stage',say('notStale',lang));
   if(RUNNING.includes(r.stage))await dropBase(this.character(r));
   await this.end('expired',{end:'expired'});return null;
  });
 }

 // A character moved to the trash takes its request with it.
 forget(characterId){
  return this.serial(async()=>{if(this.state.current?.characterId===characterId)await this.end('cancelled');});
 }
}

/* ---------- the character's state before the request ---------- */
async function keepBase(c){
 const bytes=await c.state();
 if(!bytes)throw new StoreError('not_found','キャラクターが見つかりません。');
 await c.keepState(REQUEST_BASE_FILE,bytes);
}
const dropBase=c=>c.keepState(REQUEST_BASE_FILE,null).catch(()=>{});
/** The names of what the request made that has the bytes it had at begin. A base that cannot be read claims nothing. */
async function unchanged(c,kind,input,project){
 try{
  const base=await c.state(REQUEST_BASE_FILE);
  if(!base||!project)return [];
  const was=kind.made(JSON.parse(base),input),is=kind.made(project,input);
  return Object.keys(is).filter(name=>is[name]&&is[name]===was[name]);
 }catch(e){console.warn('依頼の前と後を比べられません: '+e.message);return [];}
}
// Put project.json back as it was at begin. What the agent saved meanwhile becomes the
// previous generation (so its files stay one generation), then unused files are swept.
async function restoreBase(c){
 const base=await c.state(REQUEST_BASE_FILE);if(!base)return;
 await c.held(async()=>{
  const current=await c.state();
  if(current&&!current.equals(base)){
   await c.keepState(PREVIOUS_FILE,current);
   await c.keepState(PROJECT_FILE,base);
  }
  await dropBase(c);
  await sweep(c).catch(()=>{});
 });
}

// Move the character to the step a completed request leads to (project.json app.step).
// No new generation: the agent's registrations already made them.
export async function moveStep(c,to,{check}={}){
 return c.held(async()=>{
  const {project,stamp}=await readProject(c);
  const problem=check?.(project);
  if(problem)throw new StoreError('not_ready',problem);
  if(!to)return project;
  project.app={...(project.app&&typeof project.app==='object'?project.app:{}),step:to};
  await saveLocked(c,project,null,{expected:stamp,snapshot:false});
  return project;
 });
}

const stores=new WeakMap();
// The store of a shelf, shared by every handler of the server process.
export function requestStore(root=dataRoot()){
 const shelf=shelfOf(root);
 if(!stores.has(shelf))stores.set(shelf,new RequestStore(shelf));
 return stores.get(shelf);
}
