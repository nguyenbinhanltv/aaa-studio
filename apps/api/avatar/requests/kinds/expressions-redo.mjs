// 表情 → 表情: 「表情を作り直す」. The agent redoes the expressions as the user's note says,
// starting from the current avatar (the faces already on it), and puts them on the body again. A picture of the screen
// comes with the note when the user sends one (HU11).
// Owner ⑥. Remake back to the rig is the expressions kind's undo (the rig without faces is kept
// through the redo in expressionAuthoring.rigBefore / integration.before).
import {defineKind,str,pick,noteLine,pictureInput,pictureLines} from '../kind.mjs';
import {EXPRESSION_STEPS,checkExpressions} from './expressions.mjs';

export default defineKind({
 kind:'expressions-redo',from:'expressions',to:'expressions',owner:'⑥',
 title:{ja:'表情の作り直し',en:'Redo the expressions',ko:'표정 다시 만들기','zh-CN':'重新制作表情'},
 skills:['avatar-expression-authoring'],
 steps:EXPRESSION_STEPS,
 make:{ja:'今の表情を、修正内容（input.note）に沿って直し、体に付けて確認用 VRM を作り直します（pipelines/avatar/expressions.mjs init → Blender で修正 → register）。依頼に関係しない表情は変えません。',
  en:'Fixes the current expressions as the note says (input.note), puts them on the body and writes the review VRM again (pipelines/avatar/expressions.mjs init → fix them in Blender → register). Expressions the note does not mention stay as they are.'},
 input:(p,body)=>({note:str(body?.note,4000),...pictureInput(body)}),
 lines:(input,lang)=>[noteLine(input.note||pick({ja:'（未入力）',en:'(empty)',ko:'(입력 없음)','zh-CN':'（未填写）'},lang),lang),...pictureLines(input,lang)],
 // The head with its expressions, and how the eyes turn: a redo may change only one of the two.
 made:p=>{const e=p.expressionAuthoring,sha=name=>e?.files.find(f=>f.path===name)?.sha256;return {expressions:e&&[sha(e.glb),sha(e.gaze)].join()};},
 check:p=>checkExpressions(p)
});
