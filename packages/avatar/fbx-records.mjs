// Binary FBX 7.x records shared by the loader and local workshop comparisons.
const MAGIC='Kaydara FBX Binary  ';
export const START=27;
const text=(bytes,from,length)=>new TextDecoder().decode(bytes.subarray(from,from+length));
const viewOf=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
export const isBinary=bytes=>bytes.length>START&&text(bytes,0,MAGIC.length)===MAGIC;

/** The records between two offsets: name, and where the name, the values, the records inside and the end are. Stops at
 *  the empty record that closes a list, and at a record that does not fit (the loader then refuses the file). */
export function* records(bytes,from,to){
 const view=viewOf(bytes),wide=view.getUint32(23,true)>=7500,step=wide?8:4;
 const number=at=>wide?Number(view.getBigUint64(at,true)):view.getUint32(at,true);
 for(let at=from;at+step*3+1<=to;){
  const end=number(at),nameAt=at+step*3+1,values=nameAt+view.getUint8(nameAt-1),inside=values+number(at+step*2);
  if(end<=at||end>to||inside>end)return;
  yield {name:text(bytes,nameAt,values-nameAt),nameAt,values,inside,end};
  at=end;
 }
}
export function* within(bytes,list,name){for(const r of list)if(r.name===name)yield* records(bytes,r.inside,r.end);}

/** A record's texts and numbers, up to the first value of another kind. */
export function valuesOf(bytes,{values,inside}){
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
