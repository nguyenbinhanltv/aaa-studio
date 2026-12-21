// メッシュ確認 → メッシュ確認 (step id candidates): make the head or the body again, without a texture, and replace it.
// Owner ⑤. The part comes from the screen's button (頭を作り直す / 体を作り直す).
import {defineKind,pick} from '../kind.mjs';

const PART={head:{ja:'頭',en:'the head',ko:'머리','zh-CN':'头'},body:{ja:'体',en:'the body',ko:'몸','zh-CN':'身体'}};
const LABEL={ja:'作り直す部位：',en:'Part to remake: ',ko:'다시 만들 부위: ','zh-CN':'重新制作的部位：'};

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
 input:(project,body)=>({part:body?.part==='body'?'body':'head'}),
 lines:(input,lang)=>[pick(LABEL,lang)+pick(PART[input.part],lang)],
 check:(p,input)=>p.production?.candidates?.[input.part]?.length?null:'作り直したモデルが登録されていません。'
});
