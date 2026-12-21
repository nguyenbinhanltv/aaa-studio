// Registration accepts PNG only. Tripo Studio saves WebP bytes under the name image.png, so the
// registration commands judge the format from the bytes and let Blender re-encode WebP/JPEG as
// 8-bit PNG with the same pixels (pipelines/avatar/image-to-png.py). The background is not removed.
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {findBlender} from '../../apps/api/avatar/server-jobs.mjs';

const script=path.join(path.dirname(fileURLToPath(import.meta.url)),'image-to-png.py');

export function imageFormat(bytes){
 const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),text=(i,n)=>String.fromCharCode(...a.subarray(i,i+n));
 if(a.length>=8&&a.subarray(0,8).join()==='137,80,78,71,13,10,26,10')return 'png';
 if(a.length>=12&&text(0,4)==='RIFF'&&text(8,4)==='WEBP')return 'webp';
 if(a.length>=3&&a[0]===255&&a[1]===216&&a[2]===255)return 'jpeg';
 return null;
}

export const pngName=name=>path.basename(name).replace(/\.[^.]*$/,'')+'.png';

async function blenderConvert(pairs,{blender,find=findBlender}={}){
 const executable=blender||await find();
 if(!executable)throw Error('WebP・JPEG の画像を PNG に変換するには Blender が必要ですが、見つかりません。BLENDER 環境変数に Blender の実行ファイルを指定するか、画像を PNG で保存し直してください。');
 const args=['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',script,'--',...pairs.flat()];
 let output='';
 await new Promise((resolve,reject)=>{
  const child=spawn(executable,args,{shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});
  const timer=setTimeout(()=>{child.kill();reject(Error('PNG への変換が時間内に終わりませんでした。'));},300000);
  child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
  child.on('error',e=>{clearTimeout(timer);reject(e);});
  child.on('close',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Blender で PNG に変換できませんでした: '+output.trim().split(/\r?\n/).slice(-3).join(' ')));});
 });
}

// items: [{bytes, filename}] -> same items with PNG bytes; converted items gain convertedFrom.
export async function ensurePng(items,{convert=blenderConvert,...options}={}){
 const pending=[];
 for(const item of items){
  const format=imageFormat(item.bytes);
  if(format==='png')continue;
  if(!format)throw Error('PNG・WebP・JPEG の画像を指定してください: '+item.filename);
  pending.push({item,format});
 }
 if(!pending.length)return items;
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'charakuru-png-'));
 try{
  const pairs=[];
  for(const [i,{item,format}] of pending.entries()){
   const input=path.join(dir,`${i}.${format==='jpeg'?'jpg':'webp'}`),output=path.join(dir,`${i}.png`);
   await fs.writeFile(input,item.bytes);pairs.push([input,output]);
  }
  await convert(pairs,options);
  for(const [i,{item,format}] of pending.entries()){
   const bytes=new Uint8Array(await fs.readFile(pairs[i][1]));
   if(imageFormat(bytes)!=='png')throw Error('PNG に変換できませんでした: '+item.filename);
   Object.assign(item,{bytes,filename:pngName(item.filename),convertedFrom:format});
  }
 }finally{await fs.rm(dir,{recursive:true,force:true});}
 return items;
}
