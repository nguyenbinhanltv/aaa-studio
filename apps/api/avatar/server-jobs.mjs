// Finding Blender and the local-only request check, shared by the server and the kit scripts.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';

// ⑥ (from v2, requirements 7.1) The kit needs Blender 5.2 or later. Several versions may be
// installed side by side (Program Files\Blender Foundation\Blender 3.3 ... 5.2, an unversioned
// "Blender" folder, one on PATH), so every candidate is confirmed with --version and older
// versions are skipped. An explicit BLENDER that is too old is an error.
export const MIN_BLENDER=[5,2];
const blenderVersions=new Map();
export function parseBlenderVersion(text){const m=String(text).match(/Blender\s+(\d+)\.(\d+)/);return m?[+m[1],+m[2]]:null;}
export const supportedBlender=v=>!!v&&(v[0]>MIN_BLENDER[0]||v[0]===MIN_BLENDER[0]&&v[1]>=MIN_BLENDER[1]);
export function blenderVersion(executable){
 if(!blenderVersions.has(executable))blenderVersions.set(executable,new Promise(resolve=>{
  let out='';const child=spawn(executable,['--version'],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  const timer=setTimeout(()=>child.kill(),20000);
  child.stdout.on('data',b=>{out+=b;});child.on('error',()=>{clearTimeout(timer);resolve(null);});
  child.on('close',()=>{clearTimeout(timer);resolve(parseBlenderVersion(out));});
 }));
 return blenderVersions.get(executable);
}
async function isFile(file){try{return (await fs.stat(file)).isFile();}catch{return false;}}
export async function blenderCandidates(env=process.env,platform=process.platform){
 const list=[];
 if(platform==='win32'){
  const base=path.join(env.ProgramFiles||'C:/Program Files','Blender Foundation');let names=[];
  try{names=await fs.readdir(base);}catch{}
  const versioned=names.map(n=>({n,v:parseBlenderVersion(n)})).filter(x=>/^Blender \d+\.\d+$/.test(x.n)&&supportedBlender(x.v)).sort((a,b)=>b.v[0]-a.v[0]||b.v[1]-a.v[1]);
  for(const {n} of versioned)list.push(path.join(base,n,'blender.exe'));
  if(names.includes('Blender'))list.push(path.join(base,'Blender','blender.exe'));
 }else if(platform==='darwin')list.push('/Applications/Blender.app/Contents/MacOS/Blender');
 for(const directory of (env.PATH||'').split(path.delimiter))if(directory)list.push(path.join(directory,platform==='win32'?'blender.exe':'blender'));
 return [...new Set(list)];
}
export async function findBlender({env=process.env,platform=process.platform,version=blenderVersion}={}){
 if(env.BLENDER){
  if(!await isFile(env.BLENDER))throw Error('BLENDER に指定された Blender が見つかりません。Blender 5.2 以降の実行ファイルを指定してください。');
  const v=await version(env.BLENDER);
  if(v&&!supportedBlender(v))throw Error(`BLENDER に指定された Blender は ${v.join('.')} です。Blender ${MIN_BLENDER.join('.')} 以降を指定してください。`);
  return env.BLENDER;
 }
 for(const candidate of await blenderCandidates(env,platform))if(await isFile(candidate)&&supportedBlender(await version(candidate)))return candidate;
 return null;
}
export function sameOrigin(req){
 const host=req.headers.host;
 return !!host&&/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)&&(!req.headers.origin||req.headers.origin===`http://${host}`);
}
