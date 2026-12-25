// Small file helpers shared by the store. Writes go to a temporary file beside the
// target and are renamed into place, so a reader never sees a half-written file.
// Windows (antivirus, OneDrive, an open preview) can briefly refuse a rename: retry a
// few times before giving up.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';

export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function hashFile(file){const h=createHash('sha256');for await(const chunk of fss.createReadStream(file))h.update(chunk);return h.digest('hex');}
/** The first bytes of a file, or fewer when it has fewer. */
export async function firstOf(file,length){
 const h=await fs.open(file);
 try{const {buffer,bytesRead}=await h.read(Buffer.alloc(length),0,length,0);return buffer.subarray(0,bytesRead);}finally{await h.close();}
}
export const exists=file=>fs.access(file).then(()=>true,()=>false);
const tempName=target=>target+'.'+randomBytes(4).toString('hex')+'.tmp';
export const TEMP_PATTERN=/\.[0-9a-f]{8}\.tmp$/;

const BUSY=new Set(['EPERM','EBUSY','EACCES','ENOTEMPTY']);
export async function retry(fn,{attempts=6,delay=150}={}){
 for(let i=0;;i++){
  try{return await fn();}
  catch(e){if(i>=attempts-1||!BUSY.has(e.code))throw e;await new Promise(r=>setTimeout(r,delay*(i+1)));}
 }
}
export const rename=(from,to)=>retry(()=>fs.rename(from,to));

export async function atomicWrite(filename,bytes){
 const target=path.resolve(filename),temp=tempName(target);
 await fs.mkdir(path.dirname(target),{recursive:true});
 try{
  const h=await fs.open(temp,'wx');
  try{await h.writeFile(bytes);await h.sync();}finally{await h.close();}
  await rename(temp,target);
 }finally{await fs.rm(temp,{force:true}).catch(()=>{});}
}
/** The same for a file that `write` makes at the path it is given. */
export async function atomicMake(filename,write){
 const target=path.resolve(filename),temp=tempName(target);
 await fs.mkdir(path.dirname(target),{recursive:true});
 try{await write(temp);await rename(temp,target);}
 finally{await fs.rm(temp,{force:true}).catch(()=>{});}
}
export const atomicCopy=(source,filename)=>atomicMake(filename,temp=>fs.copyFile(source,temp));
