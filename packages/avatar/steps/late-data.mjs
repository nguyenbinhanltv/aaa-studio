// ⑥ Fixed data of the rigging, expression, test-drive and finished screens, shared by the
// screen and the request registry (apps/api/avatar/requests/kinds/rig.mjs, expressions.mjs, free.mjs). Values are the mock's
// (redesign/charakuru.mjs: TESTS, VOWELS, MOTS, SEL, SKILLS, RULES, JOBS lines).

// Joint sliders: [key, ja, en, min°, max°] (the mock's limits, so a joint never bends past what reads as a break).
export const TESTS=[['arm','腕の上げ下げ','Raise the arms',-70,70],['elbow','ひじ','Elbows',0,110],['knee','ひざ','Knees',0,100],['twist','体のひねり','Twist the body',-40,40],['tilt','首のかしげ','Tilt the head',-30,30]];
export const VOWELS=['aa','ih','ou','ee','oh'];
// Built-in motions: [key, ja, en, icon]. Registered VRMA motions follow them.
export const MOTS=[['walk','歩く','Walk','walk'],['idle','待機','Idle','idle']];
// Model information choices (VRM 1.0 meta values).
export const SEL={avatar:[['onlyAuthor','作者だけ','Only the author'],['onlySeparatelyLicensedPerson','許可した人だけ','Licensed people'],['everyone','誰でも','Everyone']],
 commercial:[['personalNonProfit','個人の非営利のみ','Personal non-profit'],['personalProfit','個人の営利まで','Personal profit'],['corporation','法人も可','Corporations too']],
 modify:[['prohibited','禁止','Prohibited'],['allowModification','改変できる','Allowed'],['allowModificationRedistribution','改変して再配布できる','With redistribution']],
 credit:[['required','必要','Required'],['unnecessary','不要','Not required']]};
// Free request: what to change. [key, icon, ja, en, ja hint, en hint]
export const SKILLS=[['color','brush','色や柄を変える','Colours and patterns','髪や服の色、模様','Hair or clothes colour, patterns'],
 ['shape','cube','形を少し直す','Small shape fixes','髪のはね、袖の長さ','A strand of hair, sleeve length'],
 ['sway','wave','揺れものを調整','Swaying parts','揺れ方や硬さ','How they sway, stiffness'],
 ['face','face','表情を足す・直す','Add or fix expressions','新しい表情、目の形','A new expression, eye shape'],
 ['other','sparkle','そのほか','Something else','自由に書いて依頼','Write anything']];
// Korean and Chinese of the Japanese texts above (TESTS, MOTS, SEL, SKILLS), keyed by the Japanese text. The screen
// merges them into its phrases (i18n.mjs); the free request reads them for the kind of change.
export const LATE_PHRASES={
 ko:{
  '腕の上げ下げ':'팔 올리고 내리기','ひじ':'팔꿈치','ひざ':'무릎','体のひねり':'몸 비틀기','首のかしげ':'고개 기울이기',
  '歩く':'걷기','待機':'대기',
  '作者だけ':'제작자만','許可した人だけ':'허락한 사람만','誰でも':'누구나','個人の非営利のみ':'개인 비영리만','個人の営利まで':'개인 영리까지','法人も可':'법인도 가능',
  '禁止':'금지','改変できる':'수정 가능','改変して再配布できる':'수정·재배포 가능','必要':'필요','不要':'불필요',
  '色や柄を変える':'색이나 무늬 바꾸기','髪や服の色、模様':'머리카락이나 옷의 색, 무늬','形を少し直す':'모양을 조금 고치기','髪のはね、袖の長さ':'삐친 머리카락, 소매 길이',
  '揺れものを調整':'흔들림 부위 조정','揺れ方や硬さ':'흔들리는 방식이나 단단함','表情を足す・直す':'표정 추가·수정','新しい表情、目の形':'새 표정, 눈 모양',
  'そのほか':'그 밖의 것','自由に書いて依頼':'자유롭게 적어서 요청'},
 'zh-CN':{
  '腕の上げ下げ':'抬放手臂','ひじ':'手肘','ひざ':'膝盖','体のひねり':'扭转身体','首のかしげ':'歪头',
  '歩く':'走路','待機':'待机',
  '作者だけ':'仅作者','許可した人だけ':'仅获许可的人','誰でも':'任何人','個人の非営利のみ':'仅限个人非营利','個人の営利まで':'可用于个人营利','法人も可':'法人也可',
  '禁止':'禁止','改変できる':'可以修改','改変して再配布できる':'可修改并再分发','必要':'需要','不要':'不需要',
  '色や柄を変える':'更改颜色或图案','髪や服の色、模様':'头发或衣服的颜色、花纹','形を少し直す':'稍微修改形状','髪のはね、袖の長さ':'翘起的头发、袖子长度',
  '揺れものを調整':'调整摆动部位','揺れ方や硬さ':'摆动方式或硬度','表情を足す・直す':'添加或修改表情','新しい表情、目の形':'新表情、眼睛形状',
  'そのほか':'其他','自由に書いて依頼':'自由填写并请求'}};
// The editing rules the app adds to every free request (requirements 3.7; the kit's template is
// .agents/skills/avatar-free-edit/SKILL.md, which the agent reads with the request).
export const RULES={
 ja:`【編集の基本ルール（AAA Studio が添えます）】
・Blenderの操作は、MCPではなくComputer Useで行ってください。
・完成品を直接上書きせず、作業用のBlendで直してから書き出してください。
・直したら確認用VRMを作り直し、自動検査を通してください。
・ユーザーの修正依頼に沿って修正してください。`,
 en:`[Editing rules (added by AAA Studio)]
- Operate Blender with Computer Use, not through MCP.
- Do not overwrite the finished model; fix it in a working Blend and export from there.
- After the fix, make the review VRM again and pass the automatic checks.
- Change what the user asked for, as the user asked.`,
 ko:`[편집 기본 규칙 (AAA Studio가 덧붙입니다)]
- Blender 조작은 MCP가 아니라 Computer Use로 해 주세요.
- 완성품을 직접 덮어쓰지 말고, 작업용 Blend에서 고친 뒤 내보내 주세요.
- 고친 뒤에는 확인용 VRM을 다시 만들고 자동 검사를 통과시켜 주세요.
- 사용자의 수정 요청에 따라 수정해 주세요.`,
 'zh-CN':`【编辑基本规则（由 AAA Studio 附加）】
・请用 Computer Use 操作 Blender，而不是通过 MCP。
・不要直接覆盖成品，在工作用的 Blend 中修改后再导出。
・修改后重新制作预览用 VRM，并通过自动检查。
・按照用户的修改请求进行修改。`};
// Expression names: VRM 1.0 presets and the kit's part keys (.agents/avatar/vrm-expression-integration.md). [ja, en, ko, zh-CN]
export const EXPR={happy:['笑顔','Happy','웃음','笑脸'],angry:['怒り','Angry','화남','生气'],sad:['悲しみ','Sad','슬픔','悲伤'],relaxed:['やすらぎ','Relaxed','편안함','放松'],surprised:['驚き','Surprised','놀람','惊讶'],
 blink:['まばたき','Blink','눈 깜빡임','眨眼'],blinkLeft:['ウインク（左）','Wink (left)','윙크(왼쪽)','眨眼（左）'],blinkRight:['ウインク（右）','Wink (right)','윙크(오른쪽)','眨眼（右）'],
 aa:['あ','A','아','A'],ih:['い','I','이','I'],ou:['う','U','우','U'],ee:['え','E','에','E'],oh:['お','O','오','O'],
 blink_smile:['笑顔で閉じた目','Smiling closed eyes','웃으며 감은 눈','笑眯眼'],blink_smile_L:['笑顔のウインク（左）','Smiling wink (left)','웃는 윙크(왼쪽)','笑着眨眼（左）'],blink_smile_R:['笑顔のウインク（右）','Smiling wink (right)','웃는 윙크(오른쪽)','笑着眨眼（右）']};
const PART={eye:['目','eyes','눈','眼睛'],mouth:['口','mouth','입','嘴'],brow:['眉','brows','눈썹','眉毛']};
const LANG_INDEX={ja:0,en:1,ko:2,'zh-CN':3};
// "<expression><part>" in each language's order (笑顔の目, Happy eyes, 웃음 눈, 笑脸的眼睛).
const JOIN=[(e,p)=>`${e}の${p}`,(e,p)=>`${e} ${p}`,(e,p)=>`${e} ${p}`,(e,p)=>`${e}的${p}`];
export function exprLabel(name,lang='ja'){
 const i=LANG_INDEX[lang]??1;if(EXPR[name])return EXPR[name][i];
 const m=/^(happy|angry|sad|relaxed|surprised)_(eye|mouth)$/.exec(name)||/^brow_(happy|angry|sad|relaxed|surprised)$/.exec(name);
 if(m)return JOIN[i](EXPR[m[1]][i],PART[m[2]||'brow'][i]);
 return name;
}
// The work steps shown in the right panel while the agent works (the agent reports --step i/n on these). [ja, en, ko, zh-CN]
export const LINES={
 rig:[['骨の位置を合わせています','Fitting the bones','뼈대 위치를 맞추고 있습니다','正在对齐骨骼位置'],['ウェイトを移しています','Transferring the weights','웨이트를 옮기고 있습니다','正在传递权重'],['揺れものを設定しています','Setting up the swaying parts','흔들림 부위를 설정하고 있습니다','正在设置摆动部位'],['動きを確かめています','Checking the motion','움직임을 확인하고 있습니다','正在检查动作']],
 expressions:[['表情の形を作っています','Shaping the expressions','표정 모양을 만들고 있습니다','正在制作表情的形状'],['目と口を合わせています','Fitting the eyes and mouth','눈과 입을 맞추고 있습니다','正在对齐眼睛和嘴'],['まばたきと視線を確かめています','Checking the blink and the gaze','눈 깜빡임과 시선을 확인하고 있습니다','正在检查眨眼和视线'],['体に付けてVRMを書き出しています','Putting them on the body and writing the VRM','몸에 붙여 VRM을 내보내고 있습니다','正在装到身体上并导出 VRM']],
 free:[['依頼の内容と添付を読んでいます','Reading the request and the picture','요청 내용과 첨부를 읽고 있습니다','正在读取请求内容和附件'],['作業用のBlendで直しています','Editing in a working Blend','작업용 Blend에서 고치고 있습니다','正在工作用的 Blend 中修改'],['確認用VRMを作り直しています','Making the review VRM again','확인용 VRM을 다시 만들고 있습니다','正在重新制作预览用 VRM'],['自動検査を通しています','Running the automatic checks','자동 검사를 하고 있습니다','正在进行自动检查']]};
// LINES[kind] as a kind's steps ({ja, en, ko, zh-CN}).
export const linesOf=kind=>Object.fromEntries(Object.entries(LANG_INDEX).map(([l,i])=>[l,LINES[kind].map(x=>x[i])]));
