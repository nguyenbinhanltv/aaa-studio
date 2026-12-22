// 画像 → メッシュ確認 (step id candidates): one head and one body from the 8 images with Tripo Studio MCP, without a
// texture (the screen only checks the mesh; the texture comes in materials). Owner ⑤.
import {defineKind,sourceInput,sourceLines} from '../kind.mjs';
import {resetRig} from '../../../../../packages/avatar/production.mjs';
import {dropParts} from './materials.mjs';
import {hasCandidates} from '../../../../../packages/avatar/journey.mjs';

const BUILT={
 ja:['画像を測る','頭と髪を作る','体と服を作る','画像と見比べて直す','モデルを登録する'],
 en:['Measure the images','Build the head and hair','Build the body and clothes','Compare with the images and correct','Register the models'],
 ko:['이미지 측정하기','머리와 머리카락 만들기','몸과 옷 만들기','이미지와 비교해 고치기','모델 등록하기'],
 'zh-CN':['测量图像','制作头部和头发','制作身体和服装','对照图像修正','登记模型']};

export default defineKind({
 kind:'models',from:'images',to:'candidates',owner:'⑤',
 title:{ja:'メッシュ確認',en:'Mesh check',ko:'메시 확인','zh-CN':'网格检查'},
 skills:['tripo-agent-workflow'],
 steps:{
  ja:['8枚の画像を Tripo へ送る','頭のメッシュを生成する','体のメッシュを生成する','モデルを受け取って登録する'],
  en:['Send the 8 images to Tripo','Generate the head mesh','Generate the body mesh','Receive and register the models'],
  ko:['이미지 8장을 Tripo로 보내기','머리 메시 생성하기','몸 메시 생성하기','모델을 받아 등록하기'],
  'zh-CN':['把 8 张图像发送到 Tripo','生成头部网格','生成身体网格','接收并登记模型']},
 make:{ja:'8枚の画像から、Tripo Studio MCP で頭1つ・体1つをテクスチャ無し（texture: false）で生成し、pipelines/avatar/tripo-receive.mjs で受け取って登録します。テクスチャは「この組み合わせで決定」の後に付けます。',en:'Generate one head and one body from the 8 images with Tripo Studio MCP without a texture (texture: false) and register them. The texture comes after 「この組み合わせで決定」.'},
 input:sourceInput,lines:sourceLines,
 by:({source})=>source==='agent'?{skills:['agent-built-character'],steps:BUILT,make:{ja:'8枚の画像から、頭1つ・体1つを Blender のスクリプトで作り（Tripo は使わない）、画像と同じ角度で見比べて直し、pipelines/avatar/tripo-receive.mjs で受け取って登録します（ファイルは file、orientation は [0,0,0]）。',en:'Build one head and one body from the 8 images with Blender scripts, without Tripo: measure the images, build, compare from the same angles, correct. Register them with pipelines/avatar/tripo-receive.mjs (local files, orientation [0,0,0]).'}}:null,
 check:p=>hasCandidates(p)?null:'頭と体のモデルが両方そろっていません。pipelines/avatar/tripo-receive.mjs で登録してから complete を実行してください。',
 undo:p=>{delete p.production;dropParts(p);resetRig(p);}
});
