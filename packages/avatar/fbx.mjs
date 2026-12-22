// three's FBXLoader with the two things the kit's own copy of it added (public/vendor/FBXLoader.js, not brought in:
// the Studio uses three from npm). It hands on the file's axes and unit as userData.fbxSettings, for sourceMatrix
// (models.mjs), and it can leave the pictures out, which Node needs: it has no window to make them in. Both are read
// from the file itself, a binary FBX 7.x, so three stays as npm gives it.
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
const MAGIC='Kaydara FBX Binary  ',START=27;
const text=(bytes,from,length)=>new TextDecoder().decode(bytes.subarray(from,from+length));
const viewOf=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const isBinary=bytes=>bytes.length>START&&text(bytes,0,MAGIC.length)===MAGIC;

/** The records between two offsets: name, and where the name, the values, the records inside and the end are. Stops at
 *  the empty record that closes a list, and at a record that does not fit (the loader then refuses the file). */
function* records(bytes,from,to){
 const view=viewOf(bytes),wide=view.getUint32(23,true)>=7500,step=wide?8:4;
 const number=at=>wide?Number(view.getBigUint64(at,true)):view.getUint32(at,true);
 for(let at=from;at+step*3+1<=to;){
  const end=number(at),nameAt=at+step*3+1,values=nameAt+view.getUint8(nameAt-1),inside=values+number(at+step*2);
  if(end<=at||end>to||inside>end)return;
  yield {name:text(bytes,nameAt,values-nameAt),nameAt,values,inside,end};
  at=end;
 }
}
function* within(bytes,list,name){for(const r of list)if(r.name===name)yield* records(bytes,r.inside,r.end);}

/** A record's texts and numbers, up to the first value of another kind. */
function valuesOf(bytes,{values,inside}){
 const view=viewOf(bytes),out=[];
 for(let at=values;at<inside;){
  const kind=String.fromCharCode(bytes[at++]);
  if(kind==='S'){const length=view.getUint32(at,true);out.push(text(bytes,at+4,length));at+=4+length;}
  else if(kind==='I'){out.push(view.getInt32(at,true));at+=4;}
  else if(kind==='D'){out.push(view.getFloat64(at,true));at+=8;}
  else break;
 }
 return out;
}

/** The numbers of the file's GlobalSettings (UpAxis, FrontAxis, UnitScaleFactor…); {} when it has none. */
export function fbxSettings(bytes){
 const out={};
 if(!isBinary(bytes))return out;
 for(const p of within(bytes,within(bytes,records(bytes,START,bytes.length),'GlobalSettings'),'Properties70')){
  const [name,,,,value]=valuesOf(bytes,p);
  if(typeof value==='number')out[name]=value;
 }
 return out;
}

/** The model in an FBX file, as FBXLoader gives it, with userData.fbxSettings. The bytes given are not changed. */
export function parseFBX(data,manager,{skipTextures=false}={}){
 const bytes=new Uint8Array(ArrayBuffer.isView(data)?data:data.slice(0)); // a copy either way
 // Under another name the loader passes the pictures over, and a material that points to one gets no map.
 if(skipTextures&&isBinary(bytes))for(const r of within(bytes,records(bytes,START,bytes.length),'Objects'))
  if(r.name==='Texture'||r.name==='Video')bytes[r.nameAt]=95; // _
 const root=new FBXLoader(manager).parse(bytes.buffer,'');
 root.userData.fbxSettings=fbxSettings(bytes);
 return root;
}
