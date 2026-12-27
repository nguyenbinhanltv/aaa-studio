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
// The state kept at begin stays after a job that was completed, failed or closed, until the character's next one begins, so
// that the user can take the job back (HU10, takeBack; before.mjs). `back` in request.json says of which job each is.
//
// Xưởng nhân vật, round A7 (docs/planning/charakuru.md section 3.5): a time limit the kit has not.
// A request copied, locked or running with no sign from the agent (create, begin, a resumed
// begin, progress) for REQUEST_LIMIT_MS is `stale`: nothing changes by itself, the screen
// offers to take it back (cancel, as the kit does) or to close it (`close`: the request ends as
// `expired`, what the agent saved stays, like a failure). A report on a closed request tells the
// agent to stop (code cancelled).
//
// What an ended request keeps (HU8): its kind, and how it really ended. The kit's `reason` cannot say that: a request taken
// back before the agent began and one stopped halfway are both `cancelled`. A completed one also names what came back as it
// was before (`same`, see `made` in kind.mjs), against the state kept at begin; nothing is refused for it.
import {randomBytes} from 'node:crypto';
import {dataRoot,validId,StoreError,PROJECT_FILE,PREVIOUS_FILE,REQUEST_BASE_FILE} from '../store/paths.mjs';
import {shelfOf,characterIn} from '../store/folders.mjs';
import {readProject,parseProject,saveLocked,sweep} from '../store/project-folder.mjs';
import {digest} from '../store/atomic.mjs';
import {readSettings} from '../store/settings.mjs';
import {KINDS} from './registry.mjs';
import {kindFor,pick,str} from './kind.mjs';
import {sealOf,changedSince} from './before.mjs';
import {prepareJob,beginWizard,consumeJob} from '../wizard/handoff.mjs';
import {discardJob} from '../wizard/staging.mjs';
import {requireWizard} from '../wizard/model.mjs';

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
/** Of how many characters the state before the last job is kept; past that the oldest goes. */
const BACK_KEEP=100;
const ALPHABET='0123456789abcdefghijklmnopqrstuvwxyz';
export const newRequestId=()=>'r_'+Array.from(randomBytes(10),b=>ALPHABET[b%36]).join('');
export const validRequestId=id=>typeof id==='string'&&/^r_[0-9a-z]{10}$/.test(id);
const now=()=>new Date().toISOString();
const fresh=()=>({version:1,current:null,ended:[],back:{}});

/** How a request ended: taken back before the agent began it, stopped while it worked, failed and closed, closed past its time limit, or finished. */
const endOf=(r,reason)=>reason==='completed'?'finished':reason==='expired'?'expired':r.stage==='failed'?'failed':RUNNING.includes(r.stage)?'stopped':'withdrawn';
const endedAs=(r,reason,same=[])=>{
 const end=endOf(r,reason);
 // An old job must still say what happened after the owner changes modes.
 const discarded=r.wizard&&(end==='failed'||end==='expired');
 const to=r.kind==='free'&&end==='finished'&&r.to;
 return {id:r.id,characterId:r.characterId,kind:r.kind,end,reason,at:now(),...(discarded?{discarded:true}:{}),...(to?{to}:{}),...(same.length?{same}:{})};
};
/** The names of what a kind had to make that are there and as they were. */
const sameIn=(before,after)=>Object.keys(after).filter(k=>after[k]&&after[k]===before[k]);

// What the character list shows as `job` (the screen needs no other call).
export const summary=r=>r&&{id:r.id,kind:r.kind,stage:r.stage,from:r.from,to:r.to,steps:r.steps,index:r.index,line:r.line,progress:r.progress,error:r.error,...(r.input?.source?{source:r.input.source}:{}),...staleness(r)};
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
 nothingKept:{ja:'この作業の前の状態は残っていません。',en:'The state from before this job is not kept any more.',ko:'이 작업 이전의 상태는 더 이상 남아 있지 않습니다.','zh-CN':'这项工作之前的状态已不再保留。'},
 waiting:{ja:'このキャラクターの依頼がエージェントを待っています。先にその依頼を取り消してください。',en:'A request for this character waits for the agent. Take that request back first.',ko:'이 캐릭터의 요청이 에이전트를 기다리고 있습니다. 먼저 그 요청을 취소해 주세요.','zh-CN':'这个角色的请求正在等待智能体。请先撤回该请求。'},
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
  if(!s.back||typeof s.back!=='object')s.back={};
  return s;
 }
 /** Whether a stop left two states between their places and the papers (takeBack): what stands there says which one the
  *  character has. */
 async settle(s){
  let open=false;
  for(const [id,b] of Object.entries(s.back))if(b.going){
   const other=await characterIn(this.shelf,id).state(REQUEST_BASE_FILE).catch(()=>null);
   if(other&&digest(other)===b.going.kept)b.side=b.going.to;
   delete b.going;open=true;
  }
  return open;
 }
 save(){return this.shelf.keepPaper(REQUEST_FILE,JSON.stringify(this.state,null,2));}
 // One change at a time, on a reading of its own: who only asks sees what is kept, and a change that failed leaves nothing.
 serial(fn){return this.shelf.alone(async()=>{this.state=await this.load();await this.settle(this.state);return fn();});}
 async current(){
  const stamp=await this.shelf.paperStamp(REQUEST_FILE);
  if(!this.kept||stamp!==this.stamp){const s=await this.load(),open=await this.settle(s);this.kept=s;this.stamp=open?null:stamp;}
  return this.kept.current;
 }
 /** The requests of each character that ended, the newest first, as its row shows them (one kept before it had a kind says nothing). */
 async endedJobs(){
  await this.current();
  const of=new Map();
  for(const {characterId,reason,...e} of this.kept.ended)if(e.kind)of.set(characterId,[...(of.get(characterId)??[]),e]);
  return of;
 }
 /** Of which character the state before its last job is kept: that job, and which of the two it has now. */
 async keptJobs(){await this.current();return new Map(Object.entries(this.kept.back).map(([id,b])=>[id,{id:b.id,kind:b.kind,end:b.end,at:b.at,side:b.side}]));}
 async jobFor(characterId){const c=await this.current();return c?.characterId===characterId?summary(c):null;}
 async isLocked(characterId){const c=await this.current();return !!c&&c.characterId===characterId&&(RUNNING.includes(c.stage)||!!c.wizard&&c.stage==='copied');}
 // For every screen save of a character (PATCH routes of the steps): 409 while the agent works on it.
 async assertWritable(characterId){if(await this.isLocked(characterId))throw new StoreError('locked',say('locked',await this.language()));}

 async end(reason,same){
  const c=this.state.current;if(!c)return;
  this.state.ended=[endedAs(c,reason,same),...this.state.ended].slice(0,ENDED_KEEP);
  this.state.current=null;await this.save();
  if(c.wizard)await discardJob(this.character(c),c);
 }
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
   if(c&&(RUNNING.includes(c.stage)||c.wizard)){
    let other=c.characterId;try{other=(await readProject(this.character(c))).project.name;}catch{}
    throw new StoreError('request_busy',say('busy',lang,other));
   }
   const reuse=validRequestId(id)&&c?.id!==id&&!this.state.ended.some(e=>e.id===id);
   const given=kind.input(project,input||{});
   const t=now(),r={id:reuse?id:newRequestId(),characterId,kind:name,from:kind.from,to:kind.to,stage:preview?'preview':'copied',
    steps:pick(kindFor(kind,given).steps,lang).slice(),index:-1,line:'',progress:0,error:null,input:given,lang,createdAt:t,updatedAt:t,seenAt:t};
   const owner=this.character(r);
   if(owner.folder)await owner.held(async()=>{
    await prepareJob(owner,r,kind,input);
    if(!r.wizard)return;
    requireWizard(!c,'request_busy');
    requireWizard(!id||reuse,'conflict');
   });
   if(preview)return r;
   if(typeof text==='string'&&text.trim())r.text=text.slice(0,20000);
   if(c)this.state.ended=[endedAs(c,c.stage==='failed'?'dismissed':'cancelled'),...this.state.ended].slice(0,ENDED_KEEP);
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
    if(!r||r.wizard||r.characterId!==target||(kindName&&r.kind!==kindName))throw new StoreError('not_found',say('unknown',lang));
   }else r=await this.find(target);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',lang));
   const resumed=RUNNING.includes(r.stage);
   if(!resumed){
    const lock=async()=>{
     const t=now();Object.assign(r,{stage:'lock',line:'',index:-1,progress:0,updatedAt:t,seenAt:t});
     await this.save();
    };
    if(r.wizard){
     const c=this.character(r);
     await c.held(async()=>{
      // Another server may have claimed this ticket while we waited for the character.
      // Recheck before clearing any partial copy and record the claim under the same lock.
      const live=(await this.load()).current;
      requireWizard(live?.id===r.id&&live.createdAt===r.createdAt&&live.stage==='copied','conflict');
      await beginWizard(c,r);
      try{await lock();}catch(e){await discardJob(c,r,{keepIncoming:true});throw e;}
     });
    }else{await this.keep(r);await lock();}
   }else{r.seenAt=now();await this.save();}   // A7: a resumed begin is a sign of the agent (the step stays)
   return {request:r,resumed};
  });
 }

 progress(id,{step,steps,line}={}){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',await this.language()));
   requireWizard(!r.wizard||r.stage!=='copied','bad_stage');
   if(r.stage==='copied')await this.keep(r);   // a missed begin
   const n=Number.isInteger(steps)&&steps>0?steps:r.steps.length||1;
   if(Number.isInteger(step)&&step>0){r.index=Math.min(step-1,Math.max(r.steps.length-1,0));r.progress=Math.max(0,Math.min(0.99,(step-1)/n));}
   if(line!==undefined)r.line=str(line,200);
   r.stage='run';r.updatedAt=r.seenAt=now();await this.save();
   return r;
  });
 }

 // finishing: (request, kind) => Promise of the project, run before the request ends (the server moves app.step).
 complete(id,finishing){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')throw new StoreError('bad_stage',say('failed',await this.language()));
   const c=this.character(r),{made}=this.kinds[r.kind],input=r.input||{};
   const before=RUNNING.includes(r.stage)?await c.state(r.wizard?PROJECT_FILE:REQUEST_BASE_FILE):null;   // none when the agent never began it
   requireWizard(!r.wizard||RUNNING.includes(r.stage),'bad_stage');
   const after=await finishing(r,this.kinds[r.kind],()=>this.keep(r));
   let same=[];
   try{if(before&&after)same=sameIn(made(JSON.parse(before),input),made(after,input));}catch{}   // a state that cannot be read says nothing: the job ends all the same
   // One that the agent never began left the state from before the job before it: that one can still be taken back.
   if(RUNNING.includes(r.stage))await(before?this.note(r,'completed'):this.letGoIn(r.characterId));
   await this.end('completed',same);
   if(r.wizard)await consumeJob(c,r).catch(()=>{});
   return {...r,same};
  });
 }

 fail(id,reason){
  return this.serial(async()=>{
   const r=await this.find(id);
   if(r.stage==='failed')return r;
   if(!r.wizard&&RUNNING.includes(r.stage))await this.note(r,'failed');
   r.stage='failed';r.error={message:str(reason,1000)||say('failNoReason',r.lang)};r.updatedAt=r.seenAt=now();   // saying that it failed is a report too
   await this.save();
   if(r.wizard)await discardJob(this.character(r),r);
   return r;
  });
 }

 // copied: take the request back. lock/run: stop the work and put the character back.
 cancel(id){
  return this.serial(async()=>{
   const r=this.state.current;
   if(!r||r.id!==id)throw new StoreError('not_found',say('unknown',await this.language()));
   if(!r.wizard&&RUNNING.includes(r.stage))await restoreBase(this.character(r));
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

 // A7: close a request past its time limit. The original steps keep partial saves.
 // Wizard jobs discard them. In both cases a later report is told to stop.
 close(id){
  return this.serial(async()=>{
   const r=this.state.current,lang=await this.language();
   if(!r||r.id!==id)throw new StoreError('not_found',say('unknown',lang));
   if(!staleness(r).stale)throw new StoreError('bad_stage',say('notStale',lang));
   if(!r.wizard&&RUNNING.includes(r.stage))await this.note(r,'expired');
   await this.end('expired');return null;
  });
 }

 // A character moved to the trash takes its request with it.
 forget(characterId){
  return this.serial(async()=>{if(this.state.current?.characterId===characterId)await this.end('cancelled');});
 }

 /* ---------- the state from before a job (serial: who calls the first three holds the papers, and saves them) ---------- */
 /** A job begins: what is there now is kept, in place of what the job before it left. */
 async keep(r){await keepBase(this.character(r));delete this.state.back[r.characterId];}
 /** The job is over: which one the kept state belongs to, and what each of the two was like. */
 async note(r,reason){
  const c=this.character(r),seals={};
  try{for(const [side,which] of [['before',REQUEST_BASE_FILE],['after',PROJECT_FILE]])seals[side]=sealOf(JSON.parse(await c.state(which)));}catch{}   // one that cannot be read says nothing
  const {back}=this.state;
  back[r.characterId]={id:r.id,kind:r.kind,end:reason==='completed'?'finished':reason,at:now(),side:'after',seals};
  for(const [id] of Object.entries(back).sort(([,a],[,b])=>b.at<a.at?-1:1).slice(BACK_KEEP))await this.letGoIn(id);
 }
 async letGoIn(characterId){delete this.state.back[characterId];await dropBase(characterIn(this.shelf,characterId));}
 /** The state from before the last job is kept no longer: the character went back to an earlier step, or another one comes in its
  *  place (then who puts it there sweeps, once it is there). */
 letGo(characterId,{sweeping=true}={}){
  return this.serial(async()=>{
   if(!this.state.back[characterId])return;
   await this.letGoIn(characterId);await this.save();
   if(!sweeping)return;
   const c=characterIn(this.shelf,characterId);
   await c.held(()=>sweep(c)).catch(()=>{});
  });
 }
 /** The two states of a character around its last job, for looking at: the one that is not there now, and what a person changed since the job, or since it was taken back. */
 async lookBack(characterId){
  await this.current();
  const b=this.kept.back[characterId],c=characterIn(this.shelf,characterId),other=b&&await c.state(REQUEST_BASE_FILE);
  if(!other)throw new StoreError('nothing_kept',say('nothingKept',await this.language()));
  const {project}=await readProject(c);
  return {job:{id:b.id,kind:b.kind,end:b.end,at:b.at},side:b.side,other:parseProject(other),project,since:changedSince(b.seals[b.side],project)};
 }
 /** Takes the last job of a character back, or brings its result back (`to`): the two states change places. Nothing happens when that one is there already. */
 takeBack(characterId,{id,to}){
  return this.serial(async()=>{
   const lang=await this.language(),r=this.state.current,b=this.state.back[characterId],c=characterIn(this.shelf,characterId),other=b&&await c.state(REQUEST_BASE_FILE);
   if(r?.characterId===characterId&&r.stage!=='failed')throw RUNNING.includes(r.stage)?new StoreError('locked',say('locked',lang)):new StoreError('request_waiting',say('waiting',lang));
   if(!other||b.id!==id)throw new StoreError('nothing_kept',say('nothingKept',lang));
   parseProject(other);   // one that cannot be read does not take the place of one that can
   if(r?.characterId===characterId)await this.end('dismissed');
   if(b.side===to)return;
   await c.held(async()=>{
    // Said before it is done: after a stop anywhere in it the papers can tell (settle).
    const {project,stamp}=await readProject(c);
    b.seals[b.side]=sealOf(project);b.going={to,kept:stamp};await this.save();
    await c.exchange();
   });
   b.side=to;delete b.going;await this.save();
  });
 }
 /** The finished version that the project used with the state `left`, which is the other one now. Gives the one it used with the state that is there. */
 noteUsed(characterId,left,version){
  return this.serial(async()=>{
   const b=this.state.back[characterId];if(!b)return null;
   (b.used??={})[left]=version;await this.save();
   return b.used[b.side]??null;
  });
 }
}

/* ---------- the character's state before the request ---------- */
async function keepBase(c){
 const bytes=await c.state();
 if(!bytes)throw new StoreError('not_found','キャラクターが見つかりません。');
 await c.keepState(REQUEST_BASE_FILE,bytes);
}
const dropBase=c=>c.keepState(REQUEST_BASE_FILE,null).catch(()=>{});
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
  const problem=await check?.(project);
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
