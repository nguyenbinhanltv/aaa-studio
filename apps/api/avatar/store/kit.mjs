// A .charakit on this computer's disk, read without holding it. A ZIP says how large its files are and may lie, and a
// thousandth of what comes out can be what went in: so its directory is read alone (packages/avatar/archive.mjs), and each
// file is unpacked by itself, a piece at a time, straight to where it goes. One that is not what the directory and
// project.json say, by size, CRC and SHA-256, ends the import.
import {createReadStream,createWriteStream} from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {checkFBX} from '../../../../packages/avatar/project.mjs';
import {zipEntries} from '../../../../packages/avatar/archive.mjs';
import {Turns} from '../../db.ts';
import {StoreError} from './paths.mjs';

const HEAD=4096;   // what checkFBX looks at
const turns=new Turns();

/** One file in a kit. `hash`: the SHA-256 it must have. */
export class Packed{
 #file;#entry;#name;#signal;#sound=false;
 constructor(file,name,entry,{hash,signal}={}){this.#file=file;this.#name=name;this.#entry=entry;this.#signal=signal;this.hash=hash;this.bytes=entry.size;this.model=false;}
 #broken(){return new StoreError('invalid_kit','キットのファイルが欠けているか壊れています: '+this.#name);}
 async #pour(...to){
  const {at,packed,size,crc,deflated}=this.#entry,sum=createHash('sha256'),broken=()=>this.#broken();
  let bytes=0,check=0,head=Buffer.alloc(0);
  if(this.#signal?.aborted)throw new StoreError('cancelled','読み込みは中断されました。');
  const checked=async function*(parts){
   for await(const part of parts){
    if((bytes+=part.length)>size)throw broken();
    if(head.length<HEAD)head=Buffer.concat([head,part.subarray(0,HEAD-head.length)]);
    check=zlib.crc32(part,check);sum.update(part);
    yield part;
   }
  };
  try{await pipeline(packed?createReadStream(this.#file,{start:at,end:at+packed-1}):Readable.from([]),...(deflated?[zlib.createInflateRaw({chunkSize:65536})]:[]),checked,...to);}
  catch(e){throw String(e.code).startsWith('Z_')?broken():e;}
  if(bytes!==size||check!==crc||this.hash&&sum.digest('hex')!==this.hash)throw broken();
  if(this.model)try{checkFBX(head);}catch(e){throw new StoreError('invalid_kit',e.message+' '+this.#name);}
  this.#sound=true;
 }
 /** Unpacked into a new file; what is not sound leaves one that the caller takes away. `flush`: it is on the disk when this ends. */
 to(target,{flush=false}={}){return this.#pour(createWriteStream(target,{flags:'wx',mode:0o600,flush}));}
 /** Looks at it and keeps nothing. */
 async check(){if(!this.#sound)await this.#pour(async parts=>{for await(const _ of parts);});}
 /** In memory: for project.json. */
 async read(){const parts=[];await this.#pour(async all=>{for await(const part of all)parts.push(part);});return Buffer.concat(parts);}
 /** Unpacked in the temporary folder while `work` needs it. One at a time in this program, whoever asks: that folder is small
  *  on a server (k8s/accounts), and one that is full ends the server for everybody. */
 onDisk(work){
  return turns.take('',async()=>{
   const dir=await fs.mkdtemp(path.join(os.tmpdir(),'aaa-kit-'));
   try{const file=path.join(dir,'file');await this.to(file);return await work(file);}
   finally{await fs.rm(dir,{recursive:true,force:true});}
  });
 }
}

/** What is in the kit, by name. */
export async function openKit(file,{signal,...limits}={}){
 const h=await fs.open(file);
 try{
  const read=async(start,length)=>{const {buffer,bytesRead}=await h.read(Buffer.alloc(length),0,length,start);return buffer.subarray(0,bytesRead);};
  const entries=await zipEntries((await h.stat()).size,read,limits);
  return {has:name=>entries.has(name),size:name=>entries.get(name).size,file:(name,hash)=>new Packed(file,name,entries.get(name),{hash,signal})};
 }finally{await h.close();}
}
