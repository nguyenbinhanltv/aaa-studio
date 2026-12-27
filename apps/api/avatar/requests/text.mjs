// The request text the user copies into the agent chat (plan.md section 4, 依頼文).
// Short on purpose: the agent learns everything else from `begin`. The first line has the
// character's name and ID and the kind is written as its ASCII name, so the agent can still
// start when the user edits the text and the command is lost (see parseRequestText).
// Written in the app's language (ja, en, ko, zh-CN); anything else uses English.
import {pick} from './kind.mjs';

const STEP_NAMES={
 source:{ja:'元絵',en:'Source',ko:'원화','zh-CN':'原画'},images:{ja:'画像',en:'Images',ko:'이미지','zh-CN':'图像'},
 candidates:{ja:'メッシュ確認',en:'Mesh check',ko:'메시 확인','zh-CN':'网格检查'},proportion:{ja:'頭身',en:'Proportions',ko:'비율','zh-CN':'比例'},
 rig:{ja:'リギング',en:'Rigging',ko:'리깅','zh-CN':'绑定'},expressions:{ja:'表情',en:'Expressions',ko:'표정','zh-CN':'表情'},
 review:{ja:'動作確認',en:'Test',ko:'동작 확인','zh-CN':'动作测试'},finished:{ja:'完成後',en:'Finished',ko:'완성 후','zh-CN':'完成后'}};
export const stepName=(id,lang)=>STEP_NAMES[id]?pick(STEP_NAMES[id],lang):id;

const WORDS={
 ja:{head:(n,id)=>`【AAA Studio】${n}（ID: ${id}）`,step:'工程：',request:'依頼：',kind:k=>`（${k}）`,run:dir=>`AAA Studio のフォルダ（${dir}）で次のコマンドを実行し、出力に従って作業してください。`},
 en:{head:(n,id)=>`[AAA Studio] ${n} (ID: ${id})`,step:'Step: ',request:'Request: ',kind:k=>` (${k})`,run:dir=>`In the AAA Studio folder (${dir}), run this command and follow its output.`},
 ko:{head:(n,id)=>`[AAA Studio] ${n} (ID: ${id})`,step:'단계: ',request:'요청: ',kind:k=>` (${k})`,run:dir=>`AAA Studio 폴더(${dir})에서 다음 명령을 실행하고, 출력에 따라 작업해 주세요.`},
 'zh-CN':{head:(n,id)=>`【AAA Studio】${n}（ID: ${id}）`,step:'步骤：',request:'请求：',kind:k=>`（${k}）`,run:dir=>`请在 AAA Studio 文件夹（${dir}）中运行下面的命令，并按照输出进行工作。`}};

export const beginCommand=(origin,requestId)=>`node pipelines/avatar/agent-session.mjs begin ${origin} ${requestId}`;

import {wizardLines} from '../wizard/handoff.mjs';

// request: {id, characterId, kind, from, to, input}; character: {name}; kind: the registry row.
export function buildRequestText({request,character,kind,origin,kitDir,lang='ja'}){
 const l=WORDS[lang]?lang:'en',w=WORDS[l];
 const name=String(character?.name||'').replace(/\s+/g,' ').trim()||request.characterId;
 const from=request.from,to=request.to;
 const lines=[w.head(name,request.characterId)];
 lines.push(w.step+stepName(from,l)+(to&&to!==from?` → ${stepName(to,l)}`:''));
 lines.push(w.request+pick(kind.title,l)+w.kind(request.kind));
 const inputs=kind.lines(request.input||{},l).filter(x=>typeof x==='string');
 if(inputs.length)lines.push(...inputs);
 lines.push(...wizardLines(request.input?.wizard));
 lines.push('',w.run(String(kitDir||'').replaceAll('\\','/')),beginCommand(origin,request.id));
 return lines.join('\n');
}

// What an agent can still read from an edited text: the request ID (in the command), the
// character ID, the kind and the address to call back (an origin, or the Studio's route base
// http://127.0.0.1:PORT/studio-api/v1/projects/<project>/avatars). Used by tests and described in the kit's AGENTS.md.
export function parseRequestText(text){
 const s=String(text||'');
 const requestId=/\br_[0-9a-z]{10}\b/.exec(s)?.[0]||null;
 const characterId=/\bc_[0-9a-z]{8}\b/.exec(s)?.[0]||null;
 const url=/\bhttp:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}(?:\/studio-api\/v1\/projects\/[a-z0-9][a-z0-9_-]{0,63}\/avatars\b)?/.exec(s)?.[0]||null;
 const kind=/[（(]([a-z][a-z-]{1,30})[)）]/.exec(s)?.[1]||null;
 return {requestId,characterId,kind,url};
}
