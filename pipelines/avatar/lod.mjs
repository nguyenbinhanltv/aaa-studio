// The shared ending of a finished character (docs/planning/character-sources.md): three GLB levels for Three.js and a
// check table, from any finished VRM, whatever made its meshes. No service, no credit.
//
//   node pipelines/avatar/lod.mjs CHAR                      a character folder of Xưởng nhân vật (after Hoàn tất)
//   node pipelines/avatar/lod.mjs FILE.vrm --out FOLDER     any VRM 1.0 file
//   options: --lod1 35000  --lod2 15000 (triangles), --no-images (keep the textures as they are; needs no Blender)
//
// Writes CHAR/work/lod/<sha256 of the VRM>/lod0.glb, lod1.glb, lod2.glb and report.json, prints the table and exits 1 when
// a row fails. Nothing goes to public/.
//   lod0  the finished VRM, packed without changing a value (tools/glb-meshopt-lossless.mjs)
//   lod1  fewer triangles; same skeleton, springs, shapes and expressions; textures up to 2048 px
//   lod2  far view: a third of the spring chains, only the blink and mouth shapes, textures up to 1024 px. Every
//         expression keeps its name; those without a shape left do nothing
// The reduction (meshoptimizer) only picks among the vertices the model has, so weights, UVs and shapes stay exact.
// The files hold EXT_meshopt_compression: give the loader a decoder (GLTFLoader.setMeshoptDecoder).
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {MeshoptSimplifier} from 'meshoptimizer/meshopt_simplifier.module.js';
import {ROOT,script} from './layout.mjs';

export const LIMITS={lod0:[0,100000],lod1:[25000,45000],lod2:[10000,20000],outline:{lod1:.98,lod2:.96}};
/** Camera distance, metres, from which each level is drawn. */
export const DISTANCES=[0,6,15];
const FAR_SHAPES=['blink','blinkLeft','blinkRight','aa','ih','ou','ee','oh'];
const TYPES={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};

// ---- GLB -------------------------------------------------------------------------------------------------------------
export function readGLB(bytes){
 const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(b.length<20||b.readUInt32LE(0)!==0x46546c67)throw Error('Not a GLB file.');
 const n=b.readUInt32LE(12),json=JSON.parse(b.subarray(20,20+n)),at=20+n;
 return {json,bin:at+8<=b.length?b.subarray(at+8,at+8+b.readUInt32LE(at)):Buffer.alloc(0)};
}
export function writeGLB(json,bin){
 const pad=(x,c)=>Buffer.concat([x,Buffer.alloc((4-x.length%4)%4,c)]),j=pad(Buffer.from(JSON.stringify(json)),32),d=pad(bin,0),head=Buffer.alloc(20),mid=Buffer.alloc(8);
 head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+j.length+d.length,8);head.writeUInt32LE(j.length,12);head.writeUInt32LE(0x4e4f534a,16);
 mid.writeUInt32LE(d.length,0);mid.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,j,mid,d]);
}
/** The values of an accessor, packed: strides and sparse parts resolved. */
function values({json,bin},index){
 const a=json.accessors[index],T=TYPES[a.componentType],w=WIDTH[a.type],out=new T(a.count*w),size=T.BYTES_PER_ELEMENT;
 const read=(view,offset,n,width,Type,stride)=>{
  const v=json.bufferViews[view];if(v.extensions?.EXT_meshopt_compression)throw Error('This file is packed already: start from the VRM.');
  const o=(v.byteOffset??0)+(offset??0),step=stride??v.byteStride??width*Type.BYTES_PER_ELEMENT,r=new Type(n*width);
  for(let i=0;i<n;i++)r.set(new Type(new Uint8Array(bin.subarray(o+i*step,o+i*step+width*Type.BYTES_PER_ELEMENT)).buffer),i*width);
  return r;
 };
 if(a.bufferView!==undefined)out.set(read(a.bufferView,a.byteOffset,a.count,w,T));
 if(a.sparse){
  const s=a.sparse,I=TYPES[s.indices.componentType],at=read(s.indices.bufferView,s.indices.byteOffset,s.count,1,I,I.BYTES_PER_ELEMENT),v=read(s.values.bufferView,s.values.byteOffset,s.count,w,T,w*size);
  at.forEach((i,k)=>out.set(v.subarray(k*w,k*w+w),i*w));
 }
 return out;
}

// ---- What the model holds --------------------------------------------------------------------------------------------
const expressionsOf=json=>{const e=json.extensions?.VRMC_vrm?.expressions??{};return {...e.preset,...e.custom};};
/** The primitives with their values, in file order. */
function primitives(src){
 const out=[];
 src.json.meshes.forEach((mesh,m)=>mesh.primitives.forEach((p,k)=>{
  if((p.mode??4)!==4)throw Error('Only triangle lists can be reduced: '+mesh.name);
  const attributes=Object.fromEntries(Object.entries(p.attributes).map(([n,i])=>[n,{accessor:src.json.accessors[i],data:values(src,i)}]));
  const count=attributes.POSITION.accessor.count,index=p.indices===undefined?Uint32Array.from({length:count},(_,i)=>i):Uint32Array.from(values(src,p.indices));
  out.push({m,k,p,count,index,attributes,targets:(p.targets??[]).map(t=>Object.fromEntries(Object.entries(t).map(([n,i])=>[n,{accessor:src.json.accessors[i],data:values(src,i)}])))});
 }));
 return out;
}
/** The shapes that move the vertices most, for the reduction to respect: at most `most` of them. */
function moving(q,most){
 return q.targets.map(t=>{const d=t.POSITION?.data;let s=0;if(d)for(let i=0;i<d.length;i++)s+=Math.abs(d[i]);return {d,s};}).filter(x=>x.s>1e-6).sort((a,b)=>b.s-a.s).slice(0,most).map(x=>x.d);
}

// ---- Reduction ------------------------------------------------------------------------------------------------------
/** The index lists of a level with about `goal` triangles. One error limit for the whole model, found by halving, spends the
 *  triangles where the shape needs them; meshes with moving shapes (the face) get a stricter one. */
function reduce(prims,goal){
 // Vertices two primitives share (a material border) stay, or the border would open.
 const seen=new Map(),key=(d,i)=>Math.round(d[i*3]*2e5)+'|'+Math.round(d[i*3+1]*2e5)+'|'+Math.round(d[i*3+2]*2e5);
 prims.forEach((q,n)=>{const d=q.attributes.POSITION.data;for(let i=0;i<q.count;i++){const s=key(d,i),o=seen.get(s);if(o===undefined)seen.set(s,n);else if(o!==n)seen.set(s,-1);}});
 const work=prims.map(q=>{
  const pos=q.attributes.POSITION.data,shapes=moving(q,8),nor=q.attributes.NORMAL?.data,uv=q.attributes.TEXCOORD_0?.data,w=3+2+shapes.length*3,extra=new Float32Array(q.count*w),lock=new Uint8Array(q.count);
  for(let i=0;i<q.count;i++){
   if(nor)extra.set(nor.subarray(i*3,i*3+3),i*w);
   if(uv&&uv instanceof Float32Array)extra.set(uv.subarray(i*2,i*2+2),i*w+3);
   shapes.forEach((d,s)=>extra.set(d.subarray(i*3,i*3+3),i*w+5+s*3));
   if(seen.get(key(pos,i))===-1)lock[i]=1;
  }
  const scale=MeshoptSimplifier.getScale(pos,3)||1;
  return {q,pos,extra,w,lock,strict:shapes.length?.4:1,weights:[.25,.25,.25,.5,.5,...Array(shapes.length*3).fill(2/scale)]};
 });
 const at=error=>work.map(({q,pos,extra,w,lock,weights,strict})=>q.index.length<96?q.index:MeshoptSimplifier.simplifyWithAttributes(q.index,pos,3,extra,w,weights,lock,0,error*strict,['ErrorAbsolute'])[0]);
 const total=l=>l.reduce((n,i)=>n+i.length/3,0);
 let low=1e-6,high=.2,best=prims.map(q=>q.index);
 if(total(best)<=goal)return best;
 for(let i=0;i<18;i++){const mid=Math.sqrt(low*high),l=at(mid);if(total(l)>goal)low=mid;else{high=mid;best=l;}}
 // Every part keeps a triangle: the levels pair up mesh by mesh (apps/studio/characters/lods.ts).
 return best.map((l,i)=>l.length?l:prims[i].index.slice(0,3));
}

// ---- A level --------------------------------------------------------------------------------------------------------
/** The model with other index lists: unused vertices dropped, `shapes` (morph target indices per mesh) kept, `springs` kept. */
function build(src,prims,lists,{shapes=null,springs=1,images=null}={}){
 const json=structuredClone(src.json),parts=[],views=[],accessors=[];let at=0;
 const view=(bytes,target)=>{const pad=(4-bytes.length%4)%4;views.push({buffer:0,byteOffset:at,byteLength:bytes.length,...(target?{target}:{})});parts.push(bytes,Buffer.alloc(pad));at+=bytes.length+pad;return views.length-1;};
 const put=(data,like,count,target)=>{
  const a={bufferView:view(Buffer.from(data.buffer,data.byteOffset,data.byteLength),target),componentType:like.componentType,count,type:like.type};
  if(like.normalized)a.normalized=true;
  if(like.min){const w=WIDTH[like.type];a.min=Array(w).fill(Infinity);a.max=Array(w).fill(-Infinity);data.forEach((v,i)=>{a.min[i%w]=Math.min(a.min[i%w],v);a.max[i%w]=Math.max(a.max[i%w],v);});}
  accessors.push(a);return accessors.length-1;
 };
 const pick=({accessor:a,data},used)=>{const w=WIDTH[a.type],o=new data.constructor(used.length*w);used.forEach((v,i)=>o.set(data.subarray(v*w,v*w+w),i*w));return put(o,a,used.length,34962);};
 prims.forEach((q,n)=>{
  const list=lists[n],to=new Int32Array(q.count).fill(-1),used=[],out=new (q.count>65535?Uint32Array:Uint16Array)(list.length);
  list.forEach((v,i)=>{if(to[v]<0){to[v]=used.length;used.push(v);}out[i]=to[v];});
  const p=json.meshes[q.m].primitives[q.k];
  p.attributes=Object.fromEntries(Object.entries(q.attributes).map(([name,a])=>[name,pick(a,used)]));
  p.indices=put(out,{componentType:out.BYTES_PER_ELEMENT===4?5125:5123,type:'SCALAR'},out.length,34963);
  if(p.targets){const keep=shapes?q.targets.filter((_,i)=>shapes.get(q.m)?.has(i)):q.targets;if(keep.length)p.targets=keep.map(t=>Object.fromEntries(Object.entries(t).map(([name,a])=>[name,pick(a,used)])));else delete p.targets;}
 });
 json.skins?.forEach((s,i)=>{const id=src.json.skins[i].inverseBindMatrices;if(id!==undefined)s.inverseBindMatrices=put(values(src,id),src.json.accessors[id],src.json.accessors[id].count);});
 json.images?.forEach((im,i)=>{const v=src.json.bufferViews[im.bufferView],own=src.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);if(images?.[i])im.mimeType='image/png';im.bufferView=view(images?.[i]??own);});
 if(json.animations)delete json.animations;
 if(shapes){
  const slot=(mesh,i)=>[...shapes.get(mesh)??[]].sort((a,b)=>a-b).indexOf(i);
  for(const e of Object.values(expressionsOf(json)))if(e.morphTargetBinds){e.morphTargetBinds=e.morphTargetBinds.map(b=>({...b,index:slot(json.nodes[b.node].mesh,b.index)})).filter(b=>b.index>=0);if(!e.morphTargetBinds.length)delete e.morphTargetBinds;}
  json.meshes.forEach((m,i)=>{
   const keep=v=>v.filter((_,k)=>shapes.get(i)?.has(k));
   if(m.weights){m.weights=keep(m.weights);if(!m.weights.length)delete m.weights;}
   if(m.extras?.targetNames)m.extras.targetNames=keep(m.extras.targetNames);
   // Which of the full model's shapes these are, in order.
   if(shapes.has(i))m.extras={...m.extras,lodShapes:[...shapes.get(i)].sort((a,b)=>a-b)};
  });
 }
 const sb=json.extensions?.VRMC_springBone;
 if(sb?.springs&&springs<1)sb.springs=longest(src,sb.springs,springs);
 json.accessors=accessors;json.bufferViews=views;json.buffers=[{byteLength:at}];
 return writeGLB(json,Buffer.concat(parts));
}
/** The longest chains, the ones seen from afar. */
function longest(src,springs,share){
 const w=worlds(src.json),length=s=>{let n=0;for(let i=1;i<s.joints.length;i++){const a=w[s.joints[i-1].node],b=w[s.joints[i].node];n+=Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14]);}return n;};
 const keep=new Set(springs.map((s,i)=>[length(s),i]).sort((a,b)=>b[0]-a[0]).slice(0,Math.ceil(springs.length*share)).map(x=>x[1]));
 return springs.filter((_,i)=>keep.has(i));
}

// ---- Outline ---------------------------------------------------------------------------------------------------------
const mul=(a,b)=>{const o=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
function local(n){
 if(n.matrix)return Float64Array.from(n.matrix);
 const [x,y,z,w]=n.rotation??[0,0,0,1],[a,b,c]=n.scale??[1,1,1],[p,q,r]=n.translation??[0,0,0];
 return Float64Array.from([(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,p,q,r,1]);
}
function worlds(json){
 const out=[],visit=(i,up)=>{out[i]=up?mul(up,local(json.nodes[i])):local(json.nodes[i]);json.nodes[i].children?.forEach(c=>visit(c,out[i]));};
 const child=new Set(json.nodes.flatMap(n=>n.children??[]));json.nodes.forEach((_,i)=>{if(!child.has(i))visit(i,null);});return out;
}
/** Every primitive's vertices in the world at rest. */
function posed(src,prims){
 const w=worlds(src.json),nodes=src.json.nodes.map((n,i)=>({...n,i})).filter(n=>n.mesh!==undefined);
 return prims.map(q=>{
  const n=nodes.find(x=>x.mesh===q.m),d=q.attributes.POSITION.data,o=new Float32Array(d.length),skin=n?.skin===undefined?null:src.json.skins[n.skin],J=q.attributes.JOINTS_0?.data,W=q.attributes.WEIGHTS_0?.data;
  if(!n)return o;
  let mats=null;
  if(skin&&J&&W){const ibm=skin.inverseBindMatrices===undefined?null:values(src,skin.inverseBindMatrices);mats=skin.joints.map((j,k)=>ibm?mul(w[j],ibm.subarray(k*16,k*16+16)):w[j]);}
  for(let i=0;i<q.count;i++){
   const x=d[i*3],y=d[i*3+1],z=d[i*3+2];let a=0,b=0,c=0;
   const add=(m,s)=>{a+=s*(m[0]*x+m[4]*y+m[8]*z+m[12]);b+=s*(m[1]*x+m[5]*y+m[9]*z+m[13]);c+=s*(m[2]*x+m[6]*y+m[10]*z+m[14]);};
   if(mats)for(let k=0;k<4;k++){const s=W[i*4+k];if(s)add(mats[J[i*4+k]],s);}else add(w[n.i],1);
   o[i*3]=a;o[i*3+1]=b;o[i*3+2]=c;
  }
  return o;
 });
}
const SIZE=512;
function silhouette(points,lists,yaw,box){
 const mask=new Uint8Array(SIZE*SIZE),c=Math.cos(yaw),s=Math.sin(yaw),k=SIZE*.96/box.span;
 lists.forEach((list,n)=>{
  const p=points[n],X=new Float32Array(p.length/3),Y=new Float32Array(p.length/3);
  for(let i=0;i<X.length;i++){X[i]=SIZE/2+((p[i*3]-box.x)*c+(p[i*3+2]-box.z)*s)*k;Y[i]=SIZE/2-(p[i*3+1]-box.y)*k;}
  for(let t=0;t<list.length;t+=3){
   const [i,j,l]=[list[t],list[t+1],list[t+2]],x0=Math.max(0,Math.floor(Math.min(X[i],X[j],X[l]))),x1=Math.min(SIZE-1,Math.ceil(Math.max(X[i],X[j],X[l]))),y0=Math.max(0,Math.floor(Math.min(Y[i],Y[j],Y[l]))),y1=Math.min(SIZE-1,Math.ceil(Math.max(Y[i],Y[j],Y[l])));
   const A=(X[j]-X[i])*(Y[l]-Y[i])-(X[l]-X[i])*(Y[j]-Y[i]);if(!A)continue;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const px=x+.5,py=y+.5,u=((X[j]-px)*(Y[l]-py)-(X[l]-px)*(Y[j]-py))/A,v=((X[l]-px)*(Y[i]-py)-(X[i]-px)*(Y[l]-py))/A;
    if(u>=0&&v>=0&&u+v<=1)mask[y*SIZE+x]=1;
   }
  }
 });
 return mask;
}
/** The overlap of each level's outline with the full model's, from 8 cameras around it: [level][camera]. */
function outlines(src,prims,levels){
 const points=posed(src,prims),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of points)for(let i=0;i<p.length;i++){lo[i%3]=Math.min(lo[i%3],p[i]);hi[i%3]=Math.max(hi[i%3],p[i]);}
 const box={x:(lo[0]+hi[0])/2,y:(lo[1]+hi[1])/2,z:(lo[2]+hi[2])/2,span:Math.max(hi[1]-lo[1],Math.hypot(hi[0]-lo[0],hi[2]-lo[2]))||1};
 return levels.map(l=>Array.from({length:8},(_,k)=>{
  const a=silhouette(points,prims.map(q=>q.index),k*Math.PI/4,box),b=silhouette(points,l,k*Math.PI/4,box);let both=0,any=0;
  for(let i=0;i<a.length;i++){both+=a[i]&b[i];any+=a[i]|b[i];}return any?both/any:1;
 }));
}

// ---- Table ----------------------------------------------------------------------------------------------------------
function pngSize(b){return b.length>24&&b.readUInt32BE(0)===0x89504e47?[b.readUInt32BE(16),b.readUInt32BE(20)]:null;}
function measure(bytes){
 const src=readGLB(bytes),{json}=src,prims=primitives(src),e=expressionsOf(json);let off=0,unknown=0;
 for(const q of prims){
  const w=q.attributes.WEIGHTS_0,J=q.attributes.JOINTS_0?.data;if(!w)continue;
  const scale=w.data instanceof Float32Array?1:w.data instanceof Uint8Array?255:65535,node=json.nodes.find(n=>n.mesh===q.m&&n.skin!==undefined),joints=node?json.skins[node.skin].joints.length:0;
  for(let i=0;i<q.count;i++){let s=0;for(let k=0;k<4;k++){const v=w.data[i*4+k]/scale;s+=v;if(v&&J[i*4+k]>=joints)unknown++;}off=Math.max(off,Math.abs(s-1));}
 }
 const texture=Math.max(0,...(json.images??[]).map(im=>{const v=json.bufferViews[im.bufferView],s=pngSize(src.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));return s?Math.max(...s):0;}));
 return {triangles:prims.reduce((n,q)=>n+q.index.length/3,0),vertices:prims.reduce((n,q)=>n+q.count,0),meshes:json.meshes.length,drawCalls:prims.length,bones:Math.max(0,...(json.skins??[]).map(s=>s.joints.length)),
  springs:json.extensions?.VRMC_springBone?.springs?.length??0,shapes:Math.max(0,...prims.map(q=>q.targets.length)),expressions:Object.keys(e).sort(),working:Object.values(e).filter(x=>x.morphTargetBinds?.length||x.materialColorBinds?.length||x.textureTransformBinds?.length).length,
  texture,weightError:off,unknownJoints:unknown};
}
/** The rows of the check table: [what, value per level, passed per level]. */
export function table(levels,limits=LIMITS){
 const [a]=levels,same=f=>levels.map(l=>JSON.stringify(f(l))===JSON.stringify(f(a))),n=x=>x.toLocaleString('en-US');
 return [
  ['triangles',levels.map(l=>n(l.triangles)),levels.map((l,i)=>{const [lo,hi]=limits['lod'+i];return l.triangles<=hi&&(l.triangles>=lo||l.triangles===a.triangles);})],
  ['bones (same skeleton)',levels.map(l=>n(l.bones)),same(l=>l.bones)],
  ['draw calls',levels.map(l=>n(l.drawCalls)),levels.map(l=>l.drawCalls<=a.drawCalls)],
  ['largest texture, px',levels.map(l=>n(l.texture)),levels.map(l=>l.texture<=4096)],
  ['bytes',levels.map(l=>n(l.bytes)),levels.map((l,i)=>!i||l.bytes<levels[i-1].bytes)],
  ['weights off 1 by at most',levels.map(l=>l.weightError.toExponential(1)),levels.map(l=>l.weightError<2e-2&&!l.unknownJoints)],
  ['expression names',levels.map(l=>`${l.expressions.length} (${l.working} move)`),same(l=>l.expressions)],
  ['spring chains',levels.map(l=>n(l.springs)),levels.map(l=>l.springs<=a.springs)],
  ['outline against lod0, worst of 8',levels.map(l=>(Math.min(...l.outline)*100).toFixed(1)+'%'),levels.map((l,i)=>!i||Math.min(...l.outline)>=limits.outline['lod'+i])],
 ].map(([name,value,ok])=>({name,values:value,passed:ok}));
}

// ---- Run ------------------------------------------------------------------------------------------------------------
/** Pictures no larger than `max` px per level, made by Blender: [level][image] or null where the picture stays. */
function smaller(src,sizes,folder){
 const images=(src.json.images??[]).map((im,i)=>{const v=src.json.bufferViews[im.bufferView],b=src.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),file=path.join(folder,`image-${i}.${im.mimeType==='image/jpeg'?'jpg':'png'}`);fs.writeFileSync(file,b);return {file,size:pngSize(b)};});
 const jobs=sizes.flatMap((max,l)=>images.map((im,i)=>max&&(!im.size||Math.max(...im.size)>max)?{level:l,image:i,from:im.file,to:path.join(folder,`image-${i}-${max}.png`),max}:null).filter(Boolean));
 const out=sizes.map(()=>images.map(()=>null));if(!jobs.length)return out;
 const list=path.join(folder,'images.json');fs.writeFileSync(list,JSON.stringify(jobs));
 execFileSync(process.env.BLENDER||(process.platform==='darwin'?'/Applications/Blender.app/Contents/MacOS/Blender':'blender'),['-b','--factory-startup','--python-exit-code','1','--python',script('lod-images.py'),'--',list],{stdio:['ignore','ignore','inherit']});
 for(const j of jobs)out[j.level][j.image]=fs.readFileSync(j.to);
 return out;
}
/** Write the levels of a VRM (its bytes) and their report into `out`. `limits`: other limits for the table (the tests' small model). */
export async function makeLevels(vrm,out,{lod1=35000,lod2=15000,images=true,limits=LIMITS}={}){
 await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
 const src=readGLB(vrm);if(!src.json.extensions?.VRMC_vrm)throw Error('Not a VRM 1.0 file.');
 const prims=primitives(src),full=prims.reduce((n,q)=>n+q.index.length/3,0),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lod-'));
 try{
  const near=reduce(prims,Math.min(lod1,full*.7)),far=reduce(prims,Math.min(lod2,full*.35)),pictures=images?smaller(src,[2048,1024],tmp):[null,null];
  const shapes=new Map();for(const [name,e] of Object.entries(expressionsOf(src.json)))if(FAR_SHAPES.includes(name))for(const b of e.morphTargetBinds??[]){const m=src.json.nodes[b.node].mesh;shapes.set(m,(shapes.get(m)??new Set()).add(b.index));}
  const plain=[Buffer.from(vrm),build(src,prims,near,{images:pictures[0]}),build(src,prims,far,{images:pictures[1],shapes,springs:1/3})],seen=outlines(src,prims,[near,far]);
  fs.mkdirSync(out,{recursive:true});
  const levels=plain.map((bytes,i)=>{
   const from=path.join(tmp,`lod${i}.glb`),to=path.join(out,`lod${i}.glb`);fs.writeFileSync(from,bytes);
   execFileSync(process.execPath,[path.join(ROOT,'tools','glb-meshopt-lossless.mjs'),from,to],{stdio:['ignore','ignore','inherit']});
   return {file:`lod${i}.glb`,distance:DISTANCES[i],bytes:fs.statSync(to).size,...measure(bytes),outline:i?seen[i-1].map(x=>+x.toFixed(4)):Array(8).fill(1)};
  });
  const rows=table(levels,limits),report={version:1,source:createHash('sha256').update(vrm).digest('hex'),levels,rows,passed:rows.every(r=>r.passed.every(Boolean))};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1)+'\n');return report;
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
/** Where the levels of one finished VRM of a character live. */
export const lodFolder=(character,sha256)=>path.join(character,'work','lod',sha256);

async function main(argv){
 const opt=k=>{const i=argv.indexOf(k);return i<0?undefined:argv.splice(i,2)[1];},out=opt('--out'),lod1=Number(opt('--lod1')??35000),lod2=Number(opt('--lod2')??15000),images=!argv.includes('--no-images'),from=argv.find(a=>!a.startsWith('--'));
 if(!from||!(lod1>lod2&&lod2>0)){console.error('usage: node pipelines/avatar/lod.mjs CHAR | FILE.vrm --out FOLDER [--lod1 35000] [--lod2 15000] [--no-images]');process.exit(2);}
 let vrm,folder=out;
 if(fs.statSync(from).isDirectory()){
  const {finishedVRM}=await import('../../apps/api/avatar/server-characters.mjs'),character=path.resolve(from);
  vrm=Buffer.from((await finishedVRM(path.dirname(character),path.basename(character))).bytes);folder??=lodFolder(character,createHash('sha256').update(vrm).digest('hex'));
 }else{vrm=fs.readFileSync(from);if(!out){console.error('Give --out FOLDER for a single file.');process.exit(2);}}
 const r=await makeLevels(vrm,path.resolve(folder),{lod1,lod2,images});
 for(const row of r.rows)console.log(row.name.padEnd(36)+row.values.map((v,i)=>(v+(row.passed[i]?'':' ✗')).padStart(18)).join(''));
 console.log((r.passed?'passed':'FAILED')+' -> '+path.resolve(folder));process.exitCode=r.passed?0:1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main(process.argv.slice(2));
