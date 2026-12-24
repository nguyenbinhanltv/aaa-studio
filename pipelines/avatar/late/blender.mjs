// Running Blender for the rigging, expression and VRM steps (⑥): one background process,
// the last lines of its log on failure, a time limit, and the character folder helpers the
// step commands share.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {ROOT,script} from '../layout.mjs';
import {findBlender} from '../../../apps/api/avatar/server-jobs.mjs';
import {resolveCharacter} from '../../../apps/api/avatar/store/characters.mjs';
import {loadProject} from '../../../apps/api/avatar/store/project-folder.mjs';

// The app's three.js modules (FBX/VRM parsing, spring checks); 'three' comes from the repo's node_modules.
export async function withThree(){return (await import('../tripo-receive.mjs')).loadThree();}
export {ROOT as KIT} from '../layout.mjs';
// kitScript('scripts', name): a script of pipelines/avatar (the kit's scripts/ folder).
export const kitScript=(dir,...parts)=>dir==='scripts'?script(...parts):path.join(ROOT,dir,...parts);

export async function blender(){
 const exe=await findBlender();
 if(!exe)throw Error('Blender 5.2 以降が見つかりません。BLENDER 環境変数で実行ファイルを指定してください。');
 return exe;
}

// args: Blender's arguments after the executable. Resolves with the log tail.
export async function runBlender(args,{timeout=600000,label='Blender の処理',log}={}){
 const exe=await blender();
 return new Promise((resolve,reject)=>{
  const child=spawn(exe,args,{shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let tail='';const collect=d=>{tail=(tail+d).slice(-8000);};child.stdout.on('data',collect);child.stderr.on('data',collect);
  const timer=setTimeout(()=>{child.kill();reject(Error(`${label}が制限時間を超えました。`));},timeout);
  child.on('error',e=>{clearTimeout(timer);reject(e);});
  child.on('close',async code=>{
   clearTimeout(timer);
   if(log)await fs.writeFile(log,tail).catch(()=>{});
   code===0?resolve(tail):reject(Error(`${label}に失敗しました。\n`+tail.slice(-3000)));
  });
 });
}
export const background=(script,args,{blend,factory=true}={})=>[
 '--background',...(blend?[blend]:[]),...(factory?['--factory-startup']:[]),'--disable-autoexec','--python-exit-code','1','--python',script,'--',...args];

// A character: its id (c_...), folder or project.json.
export async function openCharacter(target){
 if(!target)throw Error('キャラクター（ID かフォルダ）を指定してください。');
 const folder=resolveCharacter(target);
 return {...await loadProject(folder),folder};
}
export async function workDir(folder,...parts){const dir=path.join(folder,'work',...parts);await fs.mkdir(dir,{recursive:true});return dir;}
// A fresh path for a Blender output that refuses to overwrite.
export async function fresh(file){await fs.rm(file,{force:true});await fs.mkdir(path.dirname(file),{recursive:true});return file;}
export const rel=(folder,file)=>path.relative(folder,file).split(path.sep).join('/');
export function print(value){console.log(JSON.stringify(value,null,2));}
export function cli(commands,usage){
 const [command,...args]=process.argv.slice(2),fn=commands[command];
 if(!fn){console.error(usage);process.exit(1);}
 const option=name=>{const i=args.indexOf('--'+name);if(i<0)return undefined;const v=args[i+1];args.splice(i,2);return v;};
 Promise.resolve().then(()=>fn(args,option)).then(print).catch(e=>{console.error(e?.message||String(e));process.exit(1);});
}
