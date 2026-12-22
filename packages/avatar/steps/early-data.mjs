// ⑤ What the early steps (source, images, model candidates, proportions) keep in project.json, shared by the screen,
// the server (apps/api/avatar/server-early.mjs) and the agent's commands. No DOM and no file access here.
//
//   p.sourceImage            the source picture (a reference asset, as in 1.1.x)
//   p.app.features           残したい特徴 (free text, goes into the images request)
//   p.app.marks              {seq, items:[{id, key, type, color, points, note}]}: numbered marks over all 8 images.
//                            type pen | ring | arrow | pin | whole (= 丸ごと作り直す, no points). points are in a
//                            1000-wide viewBox of the image (the mock's coordinates).
//   p.app.threeView          {visible, opacity, scale, y, x:{front,side}, base}: how the guides sit behind the model
//                            on the proportion step. base is the model height the guides were first fitted to.
//   p.app.meshSource         where the head and body meshes come from (the Studio's own, not in the kit): MESH_SOURCES;
//                            absent = tripo, the kit's way
//   p.placements.head/hair/body  the 1.1.x placements (Blender metres/degrees) that assembly and rig export read.
//                            The screen edits them as the mock's head and body values (fromPlacements/toPlacements).
// tripo: made with Tripo; agent: built by the agent's scripts from the images; file: the user's own FBX files.
export const MESH_SOURCES=['tripo','agent','file'];
export const meshSourceOf=p=>MESH_SOURCES.includes(p?.app?.meshSource)?p.app.meshSource:'tripo';
export const IMAGE_KEYS=['head-front','head-left','head-right','head-back','body-front','body-left','body-right','body-back'];
export const slotOf=key=>{const [part,view]=key.split('-');return `${part}/${view}/neutral`;};
export const keyOf=slot=>{const [part,view,state]=String(slot).split('/');const k=`${part}-${view}`;return state==='neutral'&&IMAGE_KEYS.includes(k)?k:null;};
// Accept either form from the agent: head-front or head/front/neutral.
export const imageKey=x=>IMAGE_KEYS.includes(x)?x:keyOf(x);

export const MARK_TYPES=['pen','ring','arrow','pin','whole'];
export const FEATURES_LIMIT=2000,NOTE_LIMIT=1000,MARK_LIMIT=200,POINT_LIMIT=400;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const color=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);

// The marks as the screen sends them, checked and trimmed. Throws a short message on bad input.
export function cleanMarks(m){
 if(m==null)return {seq:0,items:[]};
 if(typeof m!=='object'||!Array.isArray(m.items))throw Error('印の形式が不正です。');
 if(m.items.length>MARK_LIMIT)throw Error(`印は${MARK_LIMIT}個までです。`);
 const ids=new Set(),items=m.items.map(n=>{
  if(!n||typeof n!=='object'||typeof n.id!=='string'||!/^n\d{1,6}$/.test(n.id)||ids.has(n.id))throw Error('印の番号が不正です。');ids.add(n.id);
  if(!IMAGE_KEYS.includes(n.key))throw Error('印を付けた画像が不正です。');
  if(!MARK_TYPES.includes(n.type))throw Error('印の種類が不正です。');
  if(!color(n.color))throw Error('印の色が不正です。');
  const points=n.type==='whole'?[]:n.points;
  if(!Array.isArray(points)||points.length>POINT_LIMIT||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v)&&Math.abs(v)<=4000)))throw Error('印の座標が不正です。');
  if(n.type!=='whole'&&!points.length)throw Error('印の座標がありません。');
  return {id:n.id,key:n.key,type:n.type,color:n.color.toLowerCase(),points:points.map(p=>p.map(v=>Math.round(v))),note:String(n.note??'').slice(0,NOTE_LIMIT)};
 });
 if(items.filter(n=>n.type==='whole').length!==new Set(items.filter(n=>n.type==='whole').map(n=>n.key)).size)throw Error('丸ごと作り直す指定が重複しています。');
 const seq=Math.max(finite(m.seq)?Math.floor(m.seq):0,...items.map(n=>+n.id.slice(1)));
 return {seq,items};
}
export const marksOf=p=>p?.app?.marks?.items?p.app.marks:{seq:0,items:[]};
// Registering a new image for a key ends the marks on it (the fix is done).
export function dropMarks(p,keys){
 const m=marksOf(p),drop=new Set(keys);if(!m.items.length)return 0;
 const before=m.items.length;p.app??={};p.app.marks={seq:m.seq,items:m.items.filter(n=>!drop.has(n.key))};
 return before-p.app.marks.items.length;
}

/* ---------- proportions ---------- */
// The mock's balance values: the head relative to the body (on its default seat, before the body's scale), the body
// from its feet. Offsets in metres in the screen's axes (x right, y up, z towards the viewer), as the mock.
export const HEAD_SEAT=1.60,BODY_HALF=.725;
// No upper limit on how far a part moves or how large it gets (the user's decision). Only what keeps the values usable is
// kept: a size above zero, and placements that cleanPlacement (the server's check) accepts.
export const MIN_SCALE=.01;
const ident=()=>({position:[0,0,0],rotation:[0,0,0],scale:1});
export function fromPlacements(placements={}){
 const b=placements.body||{...ident(),position:[0,0,BODY_HALF]},h=placements.head||{...ident(),position:[0,0,HEAD_SEAT]};
 const bs=b.scale||1,z=n=>Math.round(n*1e9)/1e9||0,bodyOff={x:z(b.position[0]),y:z(b.position[2]-BODY_HALF*bs),z:z(-b.position[1])};
 const headOff={x:z((h.position[0]-bodyOff.x)/bs),y:z((h.position[2]-bodyOff.y)/bs-HEAD_SEAT),z:z((-h.position[1]-bodyOff.z)/bs)};
 return {bodyScale:bs,bodyOff,headScale:(h.scale||1)/bs,headOff};
}
// Rotations already in the project are kept (the screen does not rotate parts).
export function toPlacements(v,placements={}){
 const bs=v.bodyScale,bo=v.bodyOff,ho=v.headOff,rot=k=>(placements[k]?.rotation||[0,0,0]).slice();
 const r=n=>Math.round(n*1e6)/1e6;
 const body={position:[bo.x,-bo.z,bo.y+BODY_HALF*bs].map(r),rotation:rot('body'),scale:r(bs)};
 const head={position:[bo.x+bs*ho.x,-(bo.z+bs*ho.z),bo.y+bs*(HEAD_SEAT+ho.y)].map(r),rotation:rot('head'),scale:r(bs*v.headScale)};
 // The hair shares the head's normalization and placement (as assembly sets it).
 return {body,head,hair:structuredClone(head)};
}
// A part's new values, or null when they cannot be stored (not a number, or outside what cleanPlacement accepts).
export function clampPart(part,{scale,off},current){
 if(![scale,off?.x,off?.y,off?.z].every(finite))return null;
 const v={...current,[part==='head'?'headScale':'bodyScale']:Math.max(MIN_SCALE,scale),[part==='head'?'headOff':'bodyOff']:{x:off.x,y:off.y,z:off.z}};
 if(current){const pl=toPlacements(v);if(!['head','body'].every(k=>validPlacement(pl[k])))return null;}
 return {scale:v[part==='head'?'headScale':'bodyScale'],off:v[part==='head'?'headOff':'bodyOff']};
}
const validPlacement=t=>{try{cleanPlacement(t);return true;}catch{return false;}};
export function cleanPlacement(t){
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(n=>finite(n)&&Math.abs(n)<=100);
 if(!t||!vec(t.position)||!vec(t.rotation)||!finite(t.scale)||t.scale<=0||t.scale>100)throw Error('頭身の値が不正です。');
 return {position:t.position.slice(),rotation:t.rotation.slice(),scale:t.scale};
}

/* ---------- three-view guides on the proportion step ---------- */
export const defaultThreeView=()=>({visible:true,opacity:40,scale:1,y:0,x:{front:0,side:0},base:null});
export function cleanThreeView(v,old=defaultThreeView()){
 if(!v||typeof v!=='object')throw Error('三面図の設定が不正です。');
 const n=(x,lo,hi,d)=>finite(x)?Math.max(lo,Math.min(hi,x)):d;
 return {visible:typeof v.visible==='boolean'?v.visible:old.visible,opacity:n(v.opacity,0,100,old.opacity),scale:n(v.scale,.5,2,old.scale),y:n(v.y,-1,1,old.y),
  x:{front:n(v.x?.front,-1,1,old.x?.front??0),side:n(v.x?.side,-1,1,old.x?.side??0)},base:finite(v.base)&&v.base>0&&v.base<20?v.base:old.base??null};
}
export const threeViewOf=p=>({...defaultThreeView(),...(p?.app?.threeView||{})});
