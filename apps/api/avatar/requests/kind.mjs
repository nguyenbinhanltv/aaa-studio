// How one request kind is described (plan.md section 4). Every kind lives in its own
// file under kinds/ so the people who own a step can edit their rows without touching
// the others; registry.mjs only lists them.
//
//   kind      the name the screen, the server and the agent use (images, rig, ...)
//   from, to  the step the request is made from and the step complete() moves the
//             character to (to: null keeps the step, e.g. a free request)
//   owner     who writes the contents (⑤ / ⑥); placeholder: true until they do
//   title     what the request is, short ({ja, en, ko, zh-CN}); shown in the request text
//   skills    skill folder names under skills/ the agent reads (after charakit-project)
//   steps     the work list on the right panel while the agent works ({ja:[...], en:[...], ko, zh-CN});
//             `progress --step i/n` points into it
//   make      what the request makes, one line ({ja, en}); printed by `begin`
//   input(project, body)   the inputs of the request: read the values the step saved in
//             project.json (and/or what the screen sent in body). Returns a plain object;
//             it is stored with the request and printed by `begin`
//   lines(input, lang)     the user's inputs as lines of the request text
//   check(project, input)  on complete: a message when the result would break the next
//             step, otherwise null. Only what breaks the next step (requirements 2.4)
//   made(project, input)   what the request has to make again, as {name: SHA-256} (HU8): complete compares it with the
//             state from before the request and names what is the same. Nothing for a kind that makes it for the first time
//   by(input)              what another mesh source changes (skills, steps, make): the Studio's own, see meshSourceOf
//             in packages/avatar/steps/early-data.mjs. Without a source in the input: nothing, the kit's request
//   undo(project)          remove what this kind made (used by remake: every kind whose
//             `to` comes after the step the user goes back to is undone)
import {meshSourceOf} from '../../../../packages/avatar/steps/early-data.mjs';

export const STEP_ORDER=Object.freeze(['source','images','candidates','proportion','rig','expressions','review']);
export const LANGS=Object.freeze(['ja','en','ko','zh-CN']);

// A language a text does not have falls back to English (titles, steps and lines have all four: ja, en, ko, zh-CN).
export const pick=(text,lang)=>text==null?'':typeof text==='string'?text:text[lang]??text.en??text.ja??'';
export const str=(v,max=4000)=>typeof v==='string'?v.replace(/\r\n?/g,'\n').trim().slice(0,max):'';

/** The kind as this request needs it: its skills, steps and make for the input's mesh source. */
export const kindFor=(kind,input)=>({...kind,...kind.by(input||{})});
/** The source as a request's input (nothing for Tripo: that request stays the kit's), and as a line of its text. */
export const sourceInput=p=>{const source=meshSourceOf(p);return source==='tripo'?{}:{source};};
/** After Tỉ lệ only the agent's own build changes a request: its bones and its named face parts come with it. */
export const builtInput=p=>{const given=sourceInput(p);return given.source==='agent'?given:{};};
const SOURCE={agent:{ja:'メッシュ：スクリプトで作る（Tripo は使わない）',en:'Meshes: built with scripts, without Tripo',ko:'메시: 스크립트로 제작 (Tripo 사용 안 함)','zh-CN':'网格：用脚本制作（不使用 Tripo）'},file:{ja:'メッシュ：ユーザーの FBX ファイル（Tripo は使わない）',en:'Meshes: the user\'s own FBX files, without Tripo',ko:'메시: 사용자의 FBX 파일 (Tripo 사용 안 함)','zh-CN':'网格：用户自己的 FBX 文件（不使用 Tripo）'}};
export const sourceLines=(input,lang)=>SOURCE[input.source]?[pick(SOURCE[input.source],lang)]:[];
/** HU11: what the user wants changed when something is made again, in their words, and that a picture of the screen comes
 *  with it. Neither stands in the input or the text of a request without it: that one stays as it was. */
export const noteInput=body=>{const note=str(body?.note,4000);return note?{note}:{};};
export const pictureInput=body=>body?.attach===true?{attach:true}:{};
const CHANGE={ja:'直したいところ：',en:'What to change: ',ko:'고치고 싶은 곳: ','zh-CN':'想修改的地方：'};
const PICTURE={ja:'今の画面の画像を添付しています（begin の attachments）。',en:'A picture of the current screen is attached (attachments in the begin output).',ko:'지금 화면의 이미지를 첨부했습니다 (begin의 attachments).','zh-CN':'已附上当前画面的图像（begin 输出中的 attachments）。'};
export const noteLine=(note,lang)=>pick(CHANGE,lang)+note;
export const pictureLines=(input,lang)=>input.attach?[pick(PICTURE,lang)]:[];

export function defineKind(def){
 const k={input:()=>({}),lines:()=>[],check:()=>null,made:()=>({}),undo:()=>{},by:()=>null,skills:[],placeholder:false,...def};
 if(!/^[a-z][a-z-]{1,30}$/.test(k.kind))throw Error('kind: '+k.kind);
 if(!STEP_ORDER.includes(k.from)&&k.from!=='finished')throw Error(k.kind+': from '+k.from);
 if(k.to!==null&&!STEP_ORDER.includes(k.to))throw Error(k.kind+': to '+k.to);
 for(const f of ['input','lines','check','made','undo','by'])if(typeof k[f]!=='function')throw Error(k.kind+': '+f);
 if(!Array.isArray(k.steps?.ja)||!Array.isArray(k.steps?.en))throw Error(k.kind+': steps');
 return Object.freeze(k);
}
