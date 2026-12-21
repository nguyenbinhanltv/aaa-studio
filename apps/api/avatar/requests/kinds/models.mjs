// 画像 → メッシュ確認 (step id candidates): one head and one body from the 8 images with Tripo Studio MCP, without a
// texture (the screen only checks the mesh; the texture comes in materials). Owner ⑤.
import {defineKind} from '../kind.mjs';
import {resetRig} from '../../../../../packages/avatar/production.mjs';
import {dropParts} from './materials.mjs';
import {hasCandidates} from '../../../../../packages/avatar/journey.mjs';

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
 check:p=>hasCandidates(p)?null:'頭と体のモデルが両方そろっていません。pipelines/avatar/tripo-receive.mjs で登録してから complete を実行してください。',
 undo:p=>{delete p.production;dropParts(p);resetRig(p);}
});
