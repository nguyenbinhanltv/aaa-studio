// 頭身 → リギング: bones (Tripo MCP), body weights, swaying parts and the review VRM.
// Owner ⑥ (.agents/skills/avatar-rigging, pipelines/avatar/rig.mjs). The proportions are saved by the 頭身
// step, so the request has no input but the mesh source: a character built by scripts brings its own joints.
import {defineKind,pick,builtInput,sourceLines} from '../kind.mjs';
import {linesOf} from '../../../../../packages/avatar/steps/late-data.mjs';
import {isWeighted} from '../../../../../packages/avatar/journey.mjs';
import {currentReviewVRM} from '../../../../../packages/avatar/review-vrm.mjs';
import {resetForRig} from '../../../../../pipelines/avatar/late/undo.mjs';

export default defineKind({
 kind:'rig',from:'proportion',to:'rig',owner:'⑥',
 title:{ja:'リギング',en:'Rigging',ko:'리깅','zh-CN':'绑定'},
 skills:['avatar-rigging','avatar-weight-transfer','avatar-spring-setup'],
 steps:linesOf('rig'),
 make:{ja:'頭身を合わせた頭と体に Tripo で VRM の骨を入れ（骨の配置だけを使う）、同梱素体から体へウェイトを転送し、髪と衣装の揺れものを設定して、確認用 VRM まで作ります（pipelines/avatar/rig.mjs export → bones → weights → finish）。見た目の確認では止まりません。',
  en:'Rigs the placed head and body with Tripo (VRM bones; only the bone layout is used), transfers the body weights from the bundled donor, sets up the swaying hair and clothes and makes the review VRM (pipelines/avatar/rig.mjs export → bones → weights → finish). Do not stop for visual checks.'},
 input:builtInput,
 by:({source})=>source==='agent'?{skills:['agent-built-character','avatar-rigging','avatar-weight-transfer','avatar-spring-setup'],make:{ja:'スクリプトで作ったキャラクターに骨・ウェイト・揺れものを付け、確認用 VRM まで作ります。骨の位置は作ったときのもの（joints.fbx）を使い、Tripo は使いません（pipelines/avatar/scripted/run.mjs rig → stances）。見た目の確認では止まりません。',en:'Gives the built character its bones, weights and swaying parts and makes the review VRM. The joints come from the build itself (joints.fbx), not from Tripo (pipelines/avatar/scripted/run.mjs rig, then stances). Do not stop for visual checks.'}}:null,
 lines:(input,lang)=>[...sourceLines(input,lang),pick({ja:'この頭身で骨を入れ、揺れものを設定してください。',en:'Rig the character with these proportions and set up the swaying parts.',ko:'이 비율로 뼈대를 넣고, 흔들림 부위를 설정해 주세요.','zh-CN':'请按此比例加入骨骼，并设置摆动部位。'},lang)],
 // The rigging screen and the next request need the rigged model and its review VRM.
 check:p=>isWeighted(p)&&p.workflow?.phase==='springs'&&currentReviewVRM(p)?null:'リグと確認用 VRM が登録されていません。node pipelines/avatar/rig.mjs finish CHARACTER を実行してから complete してください。',
 // Back to the proportions: the rig, its Blend and review VRM go; the spring classification of the assembly stays.
 undo:p=>{resetForRig(p);}
});
