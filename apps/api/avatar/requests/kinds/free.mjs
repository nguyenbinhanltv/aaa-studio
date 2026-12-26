// 完成後 → 完成後: a free request on a finished character (kind of change, what to change,
// the picture of the current screen). The step does not change.
// Owners: ⑥ (.agents/skills/avatar-free-edit: the editing template and the Skills), ④ (the flow).
import {defineKind,str,pick} from '../kind.mjs';
import {SKILLS,RULES,LATE_PHRASES,linesOf} from '../../../../../packages/avatar/steps/late-data.mjs';
import {currentReviewVRM} from '../../../../../packages/avatar/review-vrm.mjs';

// The mock's kinds of change: key → [ja, en] (Korean and Chinese from LATE_PHRASES).
export const FREE_SKILLS=Object.freeze(Object.fromEntries(SKILLS.map(s=>[s[0],[s[2],s[3]]])));
const W={kind:{ja:'種類：',en:'Kind: ',ko:'종류: ','zh-CN':'类型：'},text:{ja:'内容：',en:'Request: ',ko:'내용: ','zh-CN':'内容：'},
 empty:{ja:'（未入力）',en:'(empty)',ko:'(입력 없음)','zh-CN':'（未填写）'},
 attached:{ja:'今の画面の画像を添付しています（begin の attachments）。',en:'A picture of the current screen is attached (attachments in the begin output).',ko:'지금 화면의 이미지를 첨부했습니다 (begin의 attachments).','zh-CN':'已附上当前画面的图像（begin 输出中的 attachments）。'}};

export default defineKind({
 kind:'free',from:'finished',to:null,owner:'⑥',
 title:{ja:'自由依頼',en:'Free request',ko:'자유 요청','zh-CN':'自由请求'},
 skills:['avatar-free-edit'],
 steps:linesOf('free'),
 make:{ja:'完成したキャラクターを、依頼の内容（input.text）に沿って作業用の Blend で直し、確認用 VRM を作り直します（node pipelines/avatar/rig.mjs edit → Blender で修正 → node pipelines/avatar/rig.mjs finish）。',
  en:'Changes the finished character as the request says (input.text) in a working Blend and makes the review VRM again (node pipelines/avatar/rig.mjs edit → fix in Blender → node pipelines/avatar/rig.mjs finish).'},
 input:(p,body)=>({skill:FREE_SKILLS[body?.skill]?body.skill:'other',text:str(body?.text,4000),attach:body?.attach!==false}),
 lines(input,lang){
  return [pick(W.kind,lang)+(LATE_PHRASES[lang]?.[FREE_SKILLS[input.skill][0]]??FREE_SKILLS[input.skill][lang==='ja'?0:1]),pick(W.text,lang)+(input.text||pick(W.empty,lang)),...(input.attach?[pick(W.attached,lang)]:[]),'',pick(RULES,lang)];
 },
 made:p=>({character:p.reviewVRM?.sha256}),
 check:p=>currentReviewVRM(p)?null:'確認用 VRM がありません。node pipelines/avatar/rig.mjs finish CHARACTER を実行してから complete してください。'
});
