// メッシュ確認 → メッシュ確認 (step id candidates): make the head or the body again, without a texture, and replace it.
// Owner ⑤. The part comes from the screen's button (頭を作り直す / 体を作り直す), and with it what the user wants changed and
// a picture of the mesh as they see it, when they give them (HU11).
import {defineKind,pick,noteInput,noteLine,pictureInput,pictureLines,sourceInput,sourceLines} from '../kind.mjs';

const PART={head:{ja:'頭',en:'the head',ko:'머리','zh-CN':'头'},body:{ja:'体',en:'the body',ko:'몸','zh-CN':'身体'}};
const LABEL={ja:'作り直す部位：',en:'Part to remake: ',ko:'다시 만들 부위: ','zh-CN':'重新制作的部位：'};

const BUILT={
 ja:['直す点を測る','メッシュを作り直す','画像と見比べて置き換える'],
 en:['Measure what is wrong','Build the mesh again','Compare with the images and replace'],
 ko:['고칠 곳 측정하기','메시 다시 만들기','이미지와 비교해 바꾸기'],
 'zh-CN':['测量要修改的地方','重新制作网格','对照图像并替换']};

export default defineKind({
 kind:'regenerate',from:'candidates',to:'candidates',owner:'⑤',
 title:{ja:'モデルの作り直し',en:'Remake a model',ko:'모델 다시 만들기','zh-CN':'重新制作模型'},
 skills:['tripo-agent-workflow'],
 steps:{
  ja:['4枚の画像を Tripo へ送る','メッシュを生成し直す','受け取って置き換える'],
  en:['Send the 4 images to Tripo','Generate the mesh again','Receive and replace'],
  ko:['이미지 4장을 Tripo로 보내기','메시 다시 생성하기','받아서 바꾸기'],
  'zh-CN':['把 4 张图像发送到 Tripo','重新生成网格','接收并替换']},
 make:{ja:'指定の部位（input.part）だけを Tripo Studio MCP でテクスチャ無し（texture: false）で生成し直し、pipelines/avatar/tripo-receive.mjs で受け取って今の候補と置き換えます。もう一方はそのままです。',en:'Generate only the given part (input.part) again with Tripo Studio MCP without a texture (texture: false) and replace the current candidate. Leave the other part as it is.'},
 input:(project,body)=>({part:body?.part==='body'?'body':'head',...noteInput(body),...pictureInput(body),...sourceInput(project)}),
 by:({source})=>source==='agent'?{skills:['agent-built-character'],steps:BUILT,make:{ja:'指定の部位（input.part）だけを Blender のスクリプトで作り直し（Tripo は使わない）、画像と見比べて直し、pipelines/avatar/tripo-receive.mjs で今の候補と置き換えます。もう一方はそのままです。',en:'Build only the given part (input.part) again with Blender scripts, without Tripo, compare it with the images, and replace the current candidate with pipelines/avatar/tripo-receive.mjs. Leave the other part as it is.'}}:null,
 lines:(input,lang)=>[pick(LABEL,lang)+pick(PART[input.part],lang),...(input.note?[noteLine(input.note,lang)]:[]),...pictureLines(input,lang),...sourceLines(input,lang)],
 made:(p,{part})=>({[part]:p.production?.candidates?.[part]?.map(c=>c.sha256).join()}),
 check:(p,input)=>p.production?.candidates?.[input.part]?.length?null:'作り直したモデルが登録されていません。'
});
