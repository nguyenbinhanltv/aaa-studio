// メッシュ確認 (candidates) → 頭身: split, UV, retexture (the first texture: candidates are made without one) and assemble
// the chosen head and body, then place the head roughly on the body (pipelines/avatar/early.mjs place) so the 頭身 screen opens
// fitted. Owner ⑤. undo() drops the parts, the analysis, the placements and the rig; the chosen candidates stay.
import {defineKind,str,pick} from '../kind.mjs';
import {resetRig} from '../../../../../packages/avatar/production.mjs';
import {ROLES,LEGACY_ROLES} from '../../../../../packages/avatar/project.mjs';
import {hasAssembly} from '../../../../../packages/avatar/journey.mjs';

// The assembled parts (and their placement) leave together.
const PART_ROLES=new Set([...ROLES,...LEGACY_ROLES,'assembled']);
export function dropParts(p){p.assets=(p.assets||[]).filter(a=>!PART_ROLES.has(a.role));p.placements={};}

export default defineKind({
 kind:'materials',from:'candidates',to:'proportion',owner:'⑤',
 title:{ja:'この組み合わせで決定',en:'Use this pair',ko:'이 조합으로 결정','zh-CN':'确定这个组合'},
 skills:['tripo-agent-workflow','character-images'],
 steps:{
  ja:['頭と体をパーツに分ける','パーツを分類する','UV を展開する','テクスチャの見本を描く','テクスチャを付ける','組み立てる','頭身を大まかに合わせる'],
  en:['Split the head and body into parts','Classify the parts','Unwrap the UVs','Draw the texture references','Texture the parts','Assemble','Roughly fit the proportions'],
  ko:['머리와 몸을 파츠로 나누기','파츠 분류하기','UV 펼치기','텍스처 견본 그리기','텍스처 입히기','조립하기','머리와 몸의 비율을 대략 맞추기'],
  'zh-CN':['把头和身体分成部件','给部件分类','展开 UV','画贴图参考','贴图','组装','大致调整头身比例']},
 make:{ja:'決めた頭と体を分割し、Smart UV・部位ごとのテクスチャ（候補はテクスチャ無しなので、ここで初めて付きます）を経て組み立て、登録します（pipelines/avatar/tripo-receive.mjs と pipelines/avatar/tripo-project.mjs）。最後に、元絵と三面図に合わせて頭の位置と大きさを大まかに合わせます（pipelines/avatar/early.mjs place）。',en:'Split the chosen head and body, Smart UV and texture them part by part (the candidates have no texture; this is the first), assemble and register them. Last, roughly fit the position and size of the head to the source picture and the three views (pipelines/avatar/early.mjs place).'},
 // The chosen candidates: what the screen sent, otherwise what the step saved.
 input:(p,body)=>({head:str(body?.head,120)||p.production?.selected?.head||'',body:str(body?.body,120)||p.production?.selected?.body||''}),
 lines:(input,lang)=>input.head||input.body?[pick({ja:(h,b)=>`決めた候補：頭 ${h}、体 ${b}`,en:(h,b)=>`Chosen: head ${h}, body ${b}`,ko:(h,b)=>`결정한 후보: 머리 ${h}, 몸 ${b}`,'zh-CN':(h,b)=>`确定的候选：头 ${h}，身体 ${b}`},lang)(input.head||'-',input.body||'-')]:[],
 check:p=>hasAssembly(p)?null:'頭と体がまだ組み立てられていません。pipelines/avatar/tripo-project.mjs <キャラクター> assemble を実行してから complete を実行してください。',
 undo(p){
  const w=p.production;
  if(w){w.phase='candidates';w.components=[];w.textureGroups=[];w.springGroups=[];delete w.inventory;delete w.sourceStamp;delete w.assemblyStamp;delete w.segmented;}
  dropParts(p);resetRig(p);
 }
});
