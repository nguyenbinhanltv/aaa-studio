// メッシュ確認 (candidates) → 頭身: split, UV, retexture (the first texture: candidates are made without one) and assemble
// the chosen head and body, then place the head roughly on the body (pipelines/avatar/early.mjs place) so the 頭身 screen opens
// fitted. Owner ⑤. undo() drops the parts, the analysis, the placements and the rig; the chosen candidates stay.
import {defineKind,str,pick,sourceInput,sourceLines} from '../kind.mjs';
import {resetRig} from '../../../../../packages/avatar/production.mjs';
import {ROLES,LEGACY_ROLES} from '../../../../../packages/avatar/project.mjs';
import {hasAssembly} from '../../../../../packages/avatar/journey.mjs';

// The assembled parts (and their placement) leave together.
const PART_ROLES=new Set([...ROLES,...LEGACY_ROLES,'assembled']);
export function dropParts(p){p.assets=(p.assets||[]).filter(a=>!PART_ROLES.has(a.role));p.placements={};}

// Without Tripo: the same results (parts, textures, assembly) from the agent's own scripts.
const PAINT={
 ja:['パーツを分けて名前を付ける','UV を展開する','各方向の色を描く','色をテクスチャに焼き込む','組み立てる','頭身を大まかに合わせる'],
 en:['Separate and name the parts','Unwrap the UVs','Paint the views','Bake the paint into the textures','Assemble','Roughly fit the proportions'],
 ko:['파츠를 나누고 이름 붙이기','UV 펼치기','방향별 색 그리기','색을 텍스처로 굽기','조립하기','머리와 몸의 비율을 대략 맞추기'],
 'zh-CN':['分开部件并命名','展开 UV','绘制各方向的颜色','把颜色烘焙到贴图','组装','大致调整头身比例']};
const BY={
 agent:{skills:['agent-built-character','character-images'],steps:PAINT,make:{ja:'スクリプトで作った頭と体を、Tripo を使わずに仕上げます：パーツに名前を付け、UV を展開し、モデルの各方向の絵に色を描いて投影し、部位ごとのテクスチャに焼き込み、組み立てて登録します。最後に pipelines/avatar/early.mjs place で頭を大まかに合わせます。',en:'Finish the built head and body without Tripo: name the parts, unwrap, paint renders of the model from each side, project the paint into one texture per group, assemble and register. Last, roughly fit the head with pipelines/avatar/early.mjs place.'}},
 file:{skills:['agent-built-character','character-images'],steps:PAINT,make:{ja:'ユーザーの FBX（input.head・input.body）を、Tripo を使わずに仕上げます：つながったパーツを Blender で分けて名前を付け、UV が無い部分だけ展開し、テクスチャが無ければ描いて焼き込み、組み立てて登録します。形は変えません。最後に pipelines/avatar/early.mjs place で頭を大まかに合わせます。',en:'Finish the user\'s own FBX files (input.head, input.body) without Tripo: separate fused parts in Blender and name them, unwrap what has no UVs, paint and bake textures where the file has none, assemble and register. Do not change the shape. Last, roughly fit the head with pipelines/avatar/early.mjs place.'}}};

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
 input:(p,body)=>({head:str(body?.head,120)||p.production?.selected?.head||'',body:str(body?.body,120)||p.production?.selected?.body||'',...sourceInput(p)}),
 by:({source})=>BY[source]??null,
 lines:(input,lang)=>[...(input.head||input.body?[pick({ja:(h,b)=>`決めた候補：頭 ${h}、体 ${b}`,en:(h,b)=>`Chosen: head ${h}, body ${b}`,ko:(h,b)=>`결정한 후보: 머리 ${h}, 몸 ${b}`,'zh-CN':(h,b)=>`确定的候选：头 ${h}，身体 ${b}`},lang)(input.head||'-',input.body||'-')]:[]),...sourceLines(input,lang)],
 check:p=>hasAssembly(p)?null:'頭と体がまだ組み立てられていません。pipelines/avatar/tripo-project.mjs <キャラクター> assemble を実行してから complete を実行してください。',
 undo(p){
  const w=p.production;
  if(w){w.phase='candidates';w.components=[];w.textureGroups=[];w.springGroups=[];delete w.inventory;delete w.sourceStamp;delete w.assemblyStamp;delete w.segmented;}
  dropParts(p);resetRig(p);
 }
});
