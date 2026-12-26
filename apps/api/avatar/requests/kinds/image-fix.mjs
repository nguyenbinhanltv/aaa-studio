// 画像 → 画像: redraw only the marked images (all 8 in one request) and the ones to redo whole. Owner ⑤.
// The marks and their notes are what the 画像 step saved (project.json app.marks, apps/api/avatar/server-early.mjs); the agent reads
// their shapes and the marked pictures with `node pipelines/avatar/early.mjs info <character>`.
import {defineKind,pick} from '../kind.mjs';
import {marksOf,slotOf} from '../../../../../packages/avatar/steps/early-data.mjs';

// Words in [ja, en, ko, zh-CN].
const I={ja:0,en:1,ko:2,'zh-CN':3},at=(row,lang)=>row[I[lang]??1];
const PART={head:['頭','Head','머리','头'],body:['体','Body','몸','身体']};
const VIEW={front:['正面','front','정면','正面'],left:['左','left','왼쪽','左'],right:['右','right','오른쪽','右'],back:['背面','back','뒷면','背面']};
const TYPE={pen:['ペン','pen','펜','笔'],ring:['囲み','circle','동그라미','圈'],arrow:['矢印','arrow','화살표','箭头'],pin:['コメント','comment','코멘트','评论']};
const JOIN=['・',', ','·','·'];
const W={
 marks:{ja:'印と修正内容：',en:'Marks and notes:',ko:'표시와 수정 내용:','zh-CN':'标记和修改内容：'},
 redo:{ja:'丸ごと作り直す：',en:'Redo whole:',ko:'통째로 다시 만들기:','zh-CN':'整张重画：'},
 empty:{ja:'（内容なし）',en:'(no note)',ko:'(내용 없음)','zh-CN':'（无内容）'},
 type:{ja:x=>`（${x}）：`,en:x=>` (${x}): `,ko:x=>` (${x}): `,'zh-CN':x=>`（${x}）：`},
 sep:{ja:'：',en:': ',ko:': ','zh-CN':'：'}};
export function imageName(key,lang){
 const [part,view]=String(key||'').split(/[-/]/);
 if(!PART[part]||!VIEW[view])return String(key||'');
 return at(PART[part],lang)+at(JOIN,lang)+at(VIEW[view],lang);
}

export default defineKind({
 kind:'image-fix',from:'images',to:'images',owner:'⑤',
 title:{ja:'画像修正',en:'Fix the images',ko:'이미지 수정','zh-CN':'修改图像'},
 skills:['character-images'],
 steps:{
  ja:['印と修正内容を読む','印の付いた画像を描き直す','画像を登録する'],
  en:['Read the marks and the fixes','Redraw the marked images','Register the images'],
  ko:['표시와 수정 내용 읽기','표시한 이미지 다시 그리기','이미지 등록하기'],
  'zh-CN':['读取标记和修改内容','重画做了标记的图像','登记图像']},
 make:{ja:'印と修正内容のある画像と、丸ごと作り直す画像だけを直し、pipelines/avatar/register-images.mjs で登録します。ほかの画像は変えません。印の形と印を重ねた画像は pipelines/avatar/early.mjs info で読めます。',en:'Fix only the marked images and the ones to redo whole, and register them with pipelines/avatar/register-images.mjs. Leave the others. pipelines/avatar/early.mjs info shows the marks and the marked pictures.'},
 // Numbers run through all 8 images in the order the marks were made, as on the screen.
 input:p=>{const all=marksOf(p).items.map((m,i)=>({n:i+1,image:m.key,type:m.type,note:m.note}));
  return {marks:all.filter(m=>m.type!=='whole'),redo:all.filter(m=>m.type==='whole')};},
 // The picture in use for each marked image, by its key (head-front ...).
 made:(p,{marks=[],redo=[]})=>Object.fromEntries([...marks,...redo].map(({image})=>{const l=p.imageLibrary,id=l?.slots[slotOf(image)]?.adopted;return [image,id&&l.versions.find(v=>v.id===id)?.sha256];})),
 lines(input,lang){
  const out=[];
  if(input.marks.length){out.push(pick(W.marks,lang));for(const m of input.marks)out.push(`  ${m.n}. ${imageName(m.image,lang)}${pick(W.type,lang)(at(TYPE[m.type],lang))}${m.note||pick(W.empty,lang)}`);}
  if(input.redo.length){out.push(pick(W.redo,lang));for(const m of input.redo)out.push(`  ${m.n}. ${imageName(m.image,lang)}${m.note?pick(W.sep,lang)+m.note:''}`);}
  return out;
 }
});
