// 元絵 → 画像: the 8 images (head and body, front/left/right/back) and the three views. Owner ⑤.
// 残したい特徴 is what the 元絵 step saved (project.json app.features, apps/api/avatar/server-early.mjs).
import {defineKind,str,pick} from '../kind.mjs';
import {imageCount} from '../../../../../packages/avatar/journey.mjs';
import {emptyLibrary} from '../../../../../packages/avatar/images.mjs';

export default defineKind({
 kind:'images',from:'source',to:'images',owner:'⑤',
 title:{ja:'画像制作',en:'Make the images',ko:'이미지 제작','zh-CN':'制作图像'},
 skills:['character-images'],
 steps:{
  ja:['元絵と残したい特徴を読む','頭の4方向を描く','体の4方向を描く','三面図を描く','画像を登録する'],
  en:['Read the picture and the features to keep','Draw the head in 4 views','Draw the body in 4 views','Draw the three views','Register the images'],
  ko:['원화와 남기고 싶은 특징 읽기','머리 4방향 그리기','몸 4방향 그리기','삼면도 그리기','이미지 등록하기'],
  'zh-CN':['读取原画和想保留的特征','画头部的 4 个方向','画身体的 4 个方向','画三视图','登记图像']},
 make:{ja:'元絵から、頭（髪込み）とTポーズの体の正面・左・右・背面の8枚と、三面図（正面・右側面・背面）を作り、pipelines/avatar/register-images.mjs で登録します。',en:'Make 8 images from the source picture (head with hair, T-pose body; front, left, right, back) and the three views (front, right side, back), and register them with pipelines/avatar/register-images.mjs.'},
 input:p=>({features:str(p?.app?.features,2000)}),
 lines:(input,lang)=>input.features?[pick({ja:'残したい特徴：',en:'Keep these features: ',ko:'남기고 싶은 특징: ','zh-CN':'想保留的特征：'},lang)+input.features]:[],
 // The models step needs all 8 views.
 check:p=>imageCount(p)===8?null:`画像が8枚そろっていません（${imageCount(p)}枚）。8枚を登録してから complete を実行してください。`,
 undo:p=>{p.imageLibrary=emptyLibrary();delete p.threeViews;if(p.app)delete p.app.marks;}
});
