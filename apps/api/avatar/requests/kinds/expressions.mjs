// リギング → 表情: make the expressions (main's method), put them on the body and write the
// review VRM, in one request (requirements 3.5). Owner ⑥ (.agents/skills/avatar-expression-authoring,
// pipelines/avatar/expressions.mjs init → Blender → register).
import {defineKind,pick,builtInput} from '../kind.mjs';
import {linesOf} from '../../../../../packages/avatar/steps/late-data.mjs';
import {currentExpressionIntegration} from '../../../../../packages/avatar/expression-authoring.mjs';
import {currentReviewVRM} from '../../../../../packages/avatar/review-vrm.mjs';
import {undoExpressions} from '../../../../../pipelines/avatar/late/undo.mjs';

// Shared with the redo request (expressions-redo.mjs).
export const EXPRESSION_STEPS=linesOf('expressions');
export const checkExpressions=p=>currentExpressionIntegration(p)&&currentReviewVRM(p)?null:'表情を体に付けた確認用 VRM がありません。node pipelines/avatar/expressions.mjs register CHARACTER（失敗したときは finish）を実行してから complete してください。';

export default defineKind({
 kind:'expressions',from:'rig',to:'expressions',owner:'⑥',
 title:{ja:'表情制作',en:'Make the expressions',ko:'표정 제작','zh-CN':'制作表情'},
 skills:['avatar-expression-authoring'],
 steps:EXPRESSION_STEPS,
 make:{ja:'目・口・眉の表情（同梱の26表情）と視線（瞳を目の骨で動かす）を作り、体に付けて確認用 VRM まで作ります（pipelines/avatar/expressions.mjs init → Blender で制作 → register。register が体への統合と VRM の書き出しまで行います）。',
  en:'Makes the eye, mouth and brow expressions (the bundled 26) and the gaze (the pupils turned by the eye bones), puts them on the body and writes the review VRM (pipelines/avatar/expressions.mjs init → shape them in Blender → register, which also integrates them and writes the VRM).'},
 input:builtInput,
 by:({source})=>source==='agent'?{skills:['agent-built-character','avatar-expression-authoring'],make:{ja:'同梱の26表情と視線を作り、体に付けて確認用 VRM まで作ります。スクリプトで作った顔は部位の名前が分かっているので、pipelines/avatar/scripted/run.mjs face で作り、撮影した画像を確かめて直します。',en:'Makes the bundled 26 expressions and the gaze, puts them on the body and writes the review VRM. The parts of a built face are already named: run pipelines/avatar/scripted/run.mjs face, look at the captures and correct them.'}}:null,
 lines:(input,lang)=>[pick({ja:'笑顔・怒り・悲しみ・やすらぎ・驚き・まばたき・あいうえおの表情と、視線（瞳が上下左右を向く動き）を作り、体に付けてください。',en:'Make the expressions (happy, angry, sad, relaxed, surprised, blink and the mouth shapes A I U E O) and the gaze (the pupils turning up, down, left and right), and put them on the body.',ko:'웃음·화남·슬픔·편안함·놀람·눈 깜빡임·아이우에오 입 모양의 표정과 시선(눈동자가 상하좌우를 보는 움직임)을 만들어 몸에 붙여 주세요.','zh-CN':'请制作笑脸、生气、悲伤、放松、惊讶、眨眼和 A I U E O 口型的表情，以及视线（瞳孔朝上下左右转动），并装到身体上。'},lang)],
 check:p=>checkExpressions(p),
 // Back to the rig: the faces come off the body (the rig's own model, Blend and review VRM
 // without faces come back) and the registered expressions go.
 undo:p=>{undoExpressions(p);}
});
