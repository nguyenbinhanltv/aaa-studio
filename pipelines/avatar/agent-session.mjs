// The agent's side of a request (plan.md section 4). Run it in the repo root (the kit folder of old):
//
//   node pipelines/avatar/agent-session.mjs begin    [URL] REQUEST_ID          (or CHARACTER_ID KIND)
//   node pipelines/avatar/agent-session.mjs progress [URL] REQUEST_ID --step N/TOTAL --line "TEXT"
//   node pipelines/avatar/agent-session.mjs complete [URL] REQUEST_ID
//   node pipelines/avatar/agent-session.mjs fail     [URL] REQUEST_ID --reason "TEXT"
//   node pipelines/avatar/agent-session.mjs status   [URL]
//
// URL is the app's address from the request text (http://127.0.0.1:8766); without it the
// kit's running app is looked up on ports 8766-8775. begin prints, as JSON, everything the
// agent needs: the character folder, what to read, the steps, what to make and the report
// commands. Exit codes: 0 done, 1 error, 2 the app is not running or the user stopped the work.
import fs from 'node:fs';
import path from 'node:path';

import {ROOT as kit,script,skillFile,AGENT_DOCS} from './layout.mjs';
const slash=p=>p.replaceAll('\\','/');
const USAGE='Usage: node pipelines/avatar/agent-session.mjs begin|progress|complete|fail|status [http://127.0.0.1:8766] REQUEST_ID [--step N/TOTAL] [--line TEXT] [--reason TEXT]';
const [command,...args]=process.argv.slice(2);
if(!['begin','progress','complete','fail','status'].includes(command)){console.error(USAGE);process.exit(1);}

const flags={},words=[];
for(let i=0;i<args.length;i++){
 const m=/^--(step|line|reason|kind)(?:=(.*))?$/.exec(args[i]);
 if(!m){words.push(args[i]);continue;}
 flags[m[1]]=m[2]!==undefined?m[2]:args[++i];
}
let base=/^https?:\/\//.test(words[0]||'')?words.shift():null;
const target=words.shift();
if(command!=='status'&&!target){console.error(USAGE);process.exit(1);}

function down(origin){
 console.error(`アプリが起動していません（${origin}）。アプリを起動してから、同じコマンドをもう一度実行してください。`);
 console.error(`The app is not running at ${origin}. Start the app, then run the same command again.`);
 process.exit(2);
}
function stopped(){
 console.error('中断されました。ユーザーがアプリでこの依頼の作業を中断しました。ここで作業を止めてください。');
 console.error('Stopped. The user stopped this request in the app. Stop working on it now.');
 process.exit(2);
}
const network=e=>['ECONNREFUSED','ECONNRESET','UND_ERR_SOCKET','UND_ERR_CONNECT_TIMEOUT','ETIMEDOUT'].includes(e?.cause?.code)||e?.name==='TimeoutError';

// Without a URL: the kit's own app on 8766-8775 (PORT first).
async function find(){
 const first=Number(process.env.PORT)||8766,ports=[...new Set([first,...Array.from({length:10},(_,i)=>8766+i)])];
 for(const port of ports){
  try{
   const app=await (await fetch(`http://127.0.0.1:${port}/api/app`,{signal:AbortSignal.timeout(1500)})).json();
   if(app?.name==='charakuru'&&path.resolve(app.appRoot).toLowerCase()===kit.toLowerCase())return `http://127.0.0.1:${port}`;
  }catch{}
 }
 down('http://127.0.0.1:8766');
}
if(!base)base=await find();
const url=new URL(base);
if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||url.username||url.password){console.error('アプリのURL（http://127.0.0.1:ポート）を指定してください。 / Give the app URL (http://127.0.0.1:PORT).');process.exit(1);}

async function call(route,body){
 let response;
 try{response=await fetch(new URL(route,url),body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}
 catch(e){if(network(e))down(url.origin);throw e;}
 const data=await response.json().catch(()=>null);
 if(!response.ok){
  if(data?.error?.code==='cancelled')stopped();
  console.error(data?.error?.message||`HTTP ${response.status}`);process.exit(1);
 }
 return data;
}
const enc=encodeURIComponent,id=target;

if(command==='status'){console.log(JSON.stringify(await call('/api/requests/current'),null,2));process.exit(0);}

if(command==='begin'){
 const kind=flags.kind||words.shift();
 const b=await call(`/api/requests/${enc(id)}/begin`,kind?{kind}:{});
 const r=b.request,run=`node "${slash(script('agent-session.mjs'))}"`,a=`${url.origin} ${r.id}`;
 const instructions=[path.join(AGENT_DOCS,'AGENTS.md')].find(f=>fs.existsSync(f));   // the kit's AGENTS.md, kept in .agents/avatar
 const skills=['charakit-project',...b.skills].map(skillFile).filter(f=>fs.existsSync(f));
 console.log(JSON.stringify({
  request:r.id,kind:r.kind,title:b.title,...(b.resumed?{resumed:true}:{}),
  character:b.character,
  read:[instructions,...skills].filter(Boolean).map(slash),
  steps:r.steps,make:b.make,input:r.input,
  ...(b.attachments.length?{attachments:b.attachments}:{}),
  report:{
   progress:`${run} progress ${a} --step N/${r.steps.length||1} --line "…"`,
   complete:`${run} complete ${a}`,
   fail:`${run} fail ${a} --reason "…"`},
  language:b.language
 },null,2));
 process.exit(0);
}

if(command==='progress'){
 const body={};
 if(flags.step!==undefined){
  const m=/^(\d{1,3})\/(\d{1,3})$/.exec(flags.step||'');
  if(!m){console.error('--step は「今の手順/全体の数」（例：--step 2/5）で渡してください。 / Give --step as N/TOTAL (for example --step 2/5).');process.exit(1);}
  body.step=Number(m[1]);body.steps=Number(m[2]);
 }
 const line=flags.line??(words.length?words.join(' '):undefined);
 if(line!==undefined)body.line=line;
 const r=await call(`/api/requests/${enc(id)}/progress`,body);
 console.log(JSON.stringify(r));process.exit(0);
}

if(command==='complete'){console.log(JSON.stringify(await call(`/api/requests/${enc(id)}/complete`,{})));process.exit(0);}

if(command==='fail'){
 const reason=flags.reason??words.join(' ');
 console.log(JSON.stringify(await call(`/api/requests/${enc(id)}/fail`,{reason})));process.exit(0);
}
