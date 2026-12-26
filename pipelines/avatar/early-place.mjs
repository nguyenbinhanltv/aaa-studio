// ⑤ The agent's rough proportions (requirements 3.5 頭身, 2026-12-06): the last step of the materials request places
// the assembled head (and its hair) on the body, so the 頭身 screen opens roughly fitted and the user only fine-tunes.
//
//   node pipelines/avatar/early.mjs place <character>                              measure only (nothing is written)
//   node pipelines/avatar/early.mjs place <character> --chin Y --head-chin Y       fit and write p.placements.head / .hair
//        [--top Y] [--shoulder Y] [--feet Y]                              override rows read from the three-view
//
// Rows are pixel rows from the top of the picture. What is compared:
//   front three-view   top of the hair, the shoulder line (the first row from the top as wide as the T-pose arms) and
//                      the soles are read automatically; the chin (--chin) is given by the agent, by eye.
//   head-front image   the head model is generated from it, so its top and bottom rows are the top and bottom of the head
//                      model; the chin there (--head-chin, by eye) tells where the chin is on the model.
//   model              the assembled body (soles, the shoulder line by the same rule, the top of the neck) and the head
//                      (head skin and hair together).
// The body stays where it is. Its shoulder-to-sole length sets the picture's scale; the head is scaled so top of the hair
// to chin matches the picture and moved so the chin sits at the picture's height. Front/back and left/right, the bottom
// of the head skin is centred over the top of the neck. If the head skin would float above the neck, it is lowered onto
// it. Rough on purpose (a creative tool): odd results are warnings, the user fine-tunes on the screen.
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import {readProject,fileIn} from '../../apps/api/avatar/store/project-folder.mjs';
import {resolveCharacter} from '../../apps/api/avatar/store/characters.mjs';
import {updateCharacter} from './early-store.mjs';
import {loadThree} from './tripo-receive.mjs';
import {hasAssembly} from '../../packages/avatar/journey.mjs';
import {outerBackground} from '../../packages/avatar/image-background.mjs';
import {cleanPlacement,slotOf} from '../../packages/avatar/steps/early-data.mjs';
import {identity} from '../../packages/avatar/project.mjs';

// A row (or model slice) belongs to the T-pose arms once it is this wide compared with the widest one.
export const SHOULDER_SHARE=.6;
// The top of the neck and the bottom of the head skin that are centred on each other (shares of their heights).
export const NECK_SLICE=.04,HEAD_BASE_SLICE=.15;
// How far the head goes into the neck when it has to be lowered onto it (share of the body height).
export const NECK_OVERLAP=.01;
// A centring move larger than this (metres) is not made (something else is wrong); a warning says so.
export const MAX_CENTRING=.1;

/* ---------- pictures ---------- */
// PNG to RGBA (8- or 16-bit grey / RGB / grey+alpha / RGBA, 8-bit palette; not interlaced). null when it cannot be read.
export function decodePng(bytes){
 const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(b.length<33||b.readUInt32BE(0)!==0x89504e47)return null;
 let width,height,depth,type,interlace,palette=null,alpha=null;const idat=[];
 for(let i=8;i+8<=b.length;){
  const len=b.readUInt32BE(i),name=b.toString('latin1',i+4,i+8),data=b.subarray(i+8,i+8+len);i+=12+len;
  if(name==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);depth=data[8];type=data[9];interlace=data[12];}
  else if(name==='PLTE')palette=data;else if(name==='tRNS')alpha=data;else if(name==='IDAT')idat.push(data);else if(name==='IEND')break;
 }
 const channels={0:1,2:3,3:1,4:2,6:4}[type];
 if(!width||!height||interlace||!channels||(type===3?depth!==8:![8,16].includes(depth)))return null;
 if(width>8192||height>8192)return null;
 const bpp=channels*depth/8,stride=width*bpp;
 let raw;try{raw=zlib.inflateSync(Buffer.concat(idat),{maxOutputLength:height*(stride+1)});}catch{return null;}
 if(raw.length!==height*(stride+1))return null;
 const px=Buffer.alloc(height*stride);
 for(let y=0;y<height;y++){
  const f=raw[y*(stride+1)],src=y*(stride+1)+1,row=y*stride;
  for(let x=0;x<stride;x++){
   const a=x>=bpp?px[row+x-bpp]:0,up=y?px[row-stride+x]:0,c=y&&x>=bpp?px[row-stride+x-bpp]:0;
   let v=raw[src+x];
   if(f===1)v+=a;else if(f===2)v+=up;else if(f===3)v+=(a+up)>>1;
   else if(f===4){const p=a+up-c,pa=Math.abs(p-a),pb=Math.abs(p-up),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?up:c;}
   px[row+x]=v&255;
  }
 }
 const data=new Uint8ClampedArray(width*height*4),step=depth/8;
 for(let p=0;p<width*height;p++){
  const s=p*bpp,at=k=>px[s+k*step],o=p*4;
  if(type===3){const i=px[s];data[o]=palette?.[i*3]??0;data[o+1]=palette?.[i*3+1]??0;data[o+2]=palette?.[i*3+2]??0;data[o+3]=alpha&&i<alpha.length?alpha[i]:255;}
  else if(type===0||type===4){data[o]=data[o+1]=data[o+2]=at(0);data[o+3]=type===4?at(1):255;}
  else{data[o]=at(0);data[o+1]=at(1);data[o+2]=at(2);data[o+3]=type===6?at(3):255;}
 }
 return {width,height,data};
}

// The character in a plain-background (or transparent) picture: top and bottom rows, and the shoulder line.
export function pictureRows({width,height,data}){
 const mask=outerBackground(data,width,height),left=new Int32Array(height).fill(-1),right=new Int32Array(height).fill(-1);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x;if(mask?mask[p]:data[p*4+3]<32)continue;
  if(left[y]<0)left[y]=x;right[y]=x;
 }
 let top=-1,bottom=-1,widest=0;
 for(let y=0;y<height;y++)if(left[y]>=0){if(top<0)top=y;bottom=y+1;widest=Math.max(widest,right[y]-left[y]+1);}
 if(top<0)return null;
 let shoulder=null;for(let y=top;y<bottom;y++)if(left[y]>=0&&right[y]-left[y]+1>widest*SHOULDER_SHARE){shoulder=y;break;}
 return {width,height,top,shoulder,bottom};
}
async function readRows(file){
 try{const img=decodePng(new Uint8Array(await fs.readFile(file)));return img?pictureRows(img):null;}catch{return null;}
}

/* ---------- the model ---------- */
// Vertices of an assembled part in the frame its placement moves (three.js axes, y up): normalization, then orientation.
async function partPoints(folder,asset){
 if(!asset)return [];
 const {parseModel,orient,disposeModel}=await loadThree();
 const root=await parseModel(new Uint8Array(await fs.readFile(fileIn(folder,asset.path))),{ignoreTextures:true});
 try{
  const wrapper=orient(root,asset.orientation);wrapper.updateMatrixWorld(true);
  const n=asset.normalization||{scale:1,offset:[0,0,0]},pts=[];
  wrapper.traverse(o=>{
   if(!o.isMesh)return;const pos=o.geometry.attributes.position,e=o.matrixWorld.elements;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    pts.push([(e[0]*x+e[4]*y+e[8]*z+e[12])*n.scale+n.offset[0],(e[1]*x+e[5]*y+e[9]*z+e[13])*n.scale+n.offset[1],(e[2]*x+e[6]*y+e[10]*z+e[14])*n.scale+n.offset[2]]);
   }
  });
  return pts;
 }finally{disposeModel(root);}
}
function extent(points,k){let lo=Infinity,hi=-Infinity;for(const p of points){if(p[k]<lo)lo=p[k];if(p[k]>hi)hi=p[k];}return {lo,hi};}
// The middle (x, z) of the points between two heights.
function middle(points,from,to){
 const s=points.filter(p=>p[1]>=from&&p[1]<=to);if(!s.length)return null;
 const x=extent(s,0),z=extent(s,2);return {x:(x.lo+x.hi)/2,z:(z.lo+z.hi)/2};
}
// Soles, the shoulder line (same rule as the picture, in slices), the top of the neck and its middle.
export function bodyMeasure(points,slices=200){
 const {lo,hi}=extent(points,1),h=hi-lo,minX=new Array(slices).fill(Infinity),maxX=new Array(slices).fill(-Infinity);
 if(!(h>0))throw Error('体の高さを読み取れません。');
 for(const p of points){const s=Math.min(slices-1,Math.floor((p[1]-lo)/h*slices));minX[s]=Math.min(minX[s],p[0]);maxX[s]=Math.max(maxX[s],p[0]);}
 const w=s=>maxX[s]>minX[s]?maxX[s]-minX[s]:0;let widest=0;for(let s=0;s<slices;s++)widest=Math.max(widest,w(s));
 let shoulder=hi;for(let s=slices-1;s>=0;s--)if(w(s)>widest*SHOULDER_SHARE){shoulder=lo+(s+1)/slices*h;break;}
 return {feet:lo,shoulder,top:hi,neck:middle(points,hi-h*NECK_SLICE,hi)};
}
// Top and bottom of the whole head (skin and hair, as the head image), the bottom of the skin and its middle.
export function headMeasure(skin,hair=[]){
 const s=extent(skin,1),all=extent([...skin,...hair],1);
 if(!(all.hi>all.lo))throw Error('頭の高さを読み取れません。');
 return {top:all.hi,bottom:all.lo,skinBottom:s.lo,base:middle(skin,s.lo,s.lo+(s.hi-s.lo)*HEAD_BASE_SLICE)};
}
export async function measureModel(folder,p){
 const asset=role=>p.assets.find(a=>a.role===role);
 const [body,skin,hair]=await Promise.all(['body','head_neutral','hair'].map(r=>partPoints(folder,asset(r))));
 return {body:bodyMeasure(body),head:headMeasure(skin,hair)};
}

/* ---------- the fit ---------- */
// model: bodyMeasure / headMeasure (local). picture: rows of the front three-view {top, chin, shoulder, feet} and of the
// head image {top, chin, bottom}. Returns the new head placement (Blender metres, as p.placements) and a short report.
export function fitHead(model,picture,head,placements={}){
 const warnings=[],bp=placements.body||{...identity(),position:[0,0,.725]},hp=placements.head||{...identity(),position:[0,0,1.6]};
 if([bp,hp].some(t=>t.rotation?.some(r=>Math.abs(r)>1e-6)))warnings.push('頭か体が回転しています。回転は無いものとして合わせました。');
 const {top,chin,shoulder,feet}=picture;
 if(![top,chin,shoulder,feet].every(Number.isFinite)||!(top<chin&&chin<shoulder&&shoulder<feet))throw Error(`三面図の行の順が合いません（上から 頭頂 ${top} < 顎 ${chin} < 肩 ${shoulder} < 足 ${feet} になるように指定してください）。`);
 if(![head.top,head.chin,head.bottom].every(Number.isFinite)||!(head.top<head.chin&&head.chin<=head.bottom))throw Error(`頭の画像の行の順が合いません（上から 頭頂 ${head.top} < 顎 ${head.chin} ≦ 下端 ${head.bottom}）。`);
 const bs=bp.scale||1,at=y=>bp.position[2]+bs*y;   // body local height → placed height (Blender z)
 const F=at(model.body.feet),S=at(model.body.shoulder),N=at(model.body.top);
 if(!(S>F))throw Error('体の肩の高さを読み取れません。');
 // Picture: metres per pixel from the body's shoulder-to-sole length, then the chin and the top of the hair.
 const k=(S-F)/(feet-shoulder),C=F+k*(feet-chin),T=F+k*(feet-top);
 // Model: the chin on the head model, where the head image has it.
 const m=model.head,localChin=m.top-(m.top-m.bottom)*(head.chin-head.top)/(head.bottom-head.top);
 const scale=(T-C)/(m.top-localChin);let z=C-scale*localChin;
 const relative=scale/bs;
 if(relative<.5||relative>2)warnings.push(`頭の大きさが体に対して ${relative.toFixed(2)} 倍になりました。顎の行を確かめてください。`);
 // The head skin rests on the neck.
 let lowered=0;
 const skinAt=z+scale*m.skinBottom,overlap=NECK_OVERLAP*(N-F);
 if(skinAt>N-overlap){lowered=skinAt-(N-overlap);z-=lowered;warnings.push(`頭が首の上端から ${(lowered*100).toFixed(1)} cm 浮いていたので、首に乗るまで下げました。`);}
 // Front/back and left/right: the bottom of the head skin over the top of the neck (screen x → Blender x, screen z → -Blender y).
 let x=hp.position[0],y=hp.position[1],centred=null;
 if(model.body.neck&&m.base){
  const nx=bp.position[0]+bs*model.body.neck.x,ny=bp.position[1]-bs*model.body.neck.z;
  const hx=x+scale*m.base.x,hy=y-scale*m.base.z,dx=nx-hx,dy=ny-hy;
  if(Math.hypot(dx,dy)>MAX_CENTRING)warnings.push(`首と頭の中心が ${(Math.hypot(dx,dy)*100).toFixed(1)} cm 離れています。前後・左右は動かしていません。`);
  else{x+=dx;y+=dy;centred={x:dx,y:dy};}
 }
 const r=n=>Math.round(n*1e6)/1e6;
 const placed={position:[r(x),r(y),r(z)],rotation:(hp.rotation||[0,0,0]).slice(),scale:r(scale)};
 const height=T-lowered-F,headHeight=T-C;
 return {head:placed,warnings,report:{height:r(height),headHeight:r(headHeight),heads:r(height/headHeight),headScale:r(relative),lowered:r(lowered),...(centred?{centred:{x:r(centred.x),y:r(centred.y)}}:{})}};
}

// options: rows {chin, headChin, top, shoulder, feet}. Without chin and headChin it only measures.
export async function place(target,options={},{root}={}){
 const folder=resolveCharacter(target,root),{project:p}=await readProject(folder);
 if(!hasAssembly(p))throw Error('頭と体がまだ組み立てられていません。pipelines/avatar/tripo-project.mjs <キャラクター> assemble の後に実行してください。');
 const viewPath=p.threeViews?.views?.front?.path,l=p.imageLibrary||{slots:{},versions:[]};
 const headPath=l.versions.find(v=>v.id===l.slots[slotOf('head-front')]?.adopted)?.path;
 const [view,headRows,model]=await Promise.all([viewPath&&readRows(fileIn(folder,viewPath)),headPath&&readRows(fileIn(folder,headPath)),measureModel(folder,p)]);
 const result={
  threeView:viewPath?{file:fileIn(folder,viewPath),...(view?{width:view.width,height:view.height,top:view.top,shoulder:view.shoulder,feet:view.bottom}:{})}:null,
  headImage:headPath?{file:fileIn(folder,headPath),...(headRows?{width:headRows.width,height:headRows.height,top:headRows.top,bottom:headRows.bottom}:{})}:null,
  model,placements:{head:p.placements.head||null,body:p.placements.body||null}};
 if(options.chin===undefined||options.headChin===undefined){
  result.next=viewPath&&headPath
   ?'正面の三面図で顎の行を --chin に、頭の正面の画像で顎の行を --head-chin に入れて実行してください（上からのピクセル）。自動で読んだ行が違うときは --top・--shoulder・--feet で直せます。'
   :'正面の三面図か頭の正面の画像がありません。頭身は今の位置のままにします。';
  return result;
 }
 const picture={top:options.top??view?.top,chin:options.chin,shoulder:options.shoulder??view?.shoulder,feet:options.feet??view?.bottom};
 for(const k of ['top','shoulder','feet'])if(!Number.isFinite(picture[k]))throw Error(`三面図の ${k} の行を読み取れませんでした。--${k} で指定してください。`);
 if(!headRows)throw Error('頭の正面の画像を読み取れませんでした。');
 const fit=fitHead(model,picture,{top:headRows.top,chin:options.headChin,bottom:headRows.bottom},p.placements);
 await updateCharacter(folder,q=>{
  if(!hasAssembly(q))throw Error('組み立てが外れています。');
  q.placements.head=cleanPlacement(fit.head);q.placements.hair=structuredClone(q.placements.head);
 },{snapshot:false,root});
 return {...result,picture,placed:fit.head,report:fit.report,warnings:fit.warnings};
}

export function parsePlaceArgs(args){
 const out={},names={'--chin':'chin','--head-chin':'headChin','--top':'top','--shoulder':'shoulder','--feet':'feet'};
 for(let i=0;i<args.length;i++){
  const key=names[args[i]];if(!key)throw Error('不明な指定です: '+args[i]+'（'+Object.keys(names).join(' ')+'）');
  const v=Number(args[++i]);if(!Number.isFinite(v)||v<0)throw Error(`${args[i-1]} には上からのピクセルの行を数値で指定してください。`);out[key]=v;
 }
 return out;
}
