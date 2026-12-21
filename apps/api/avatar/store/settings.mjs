// App settings, kept in <data root>/settings.json next to the characters folder.
// A missing or partly invalid file falls back to the defaults (onboardedVersion null,
// so the first-run questions appear, also for people coming from 1.1.x).
import fs from 'node:fs/promises';
import {dataRoot,settingsFile,charactersDir,isProjectStore} from './paths.mjs';
import {atomicWrite} from './atomic.mjs';
import {StoreError} from './project-folder.mjs';

export const SETTING_VALUES=Object.freeze({
 language:['ja','en','ko','zh-CN'],
 theme:['light','dark'],
 agent:['claude','codex',null],
 imageMode:['tripo','custom',null],
});
export const DEFAULT_SETTINGS=Object.freeze({language:'ja',theme:'light',agent:null,imageMode:null,onboardedVersion:null});
const validVersion=v=>v===null||typeof v==='string'&&/^\d+\.\d+\.\d+([-.][0-9A-Za-z.-]+)?$/.test(v)&&v.length<=40;
const valid=(key,value)=>key==='onboardedVersion'?validVersion(value):SETTING_VALUES[key].includes(value);

export async function readSettings(root=dataRoot()){
 let stored={};
 // A Studio project's store writes the agent's texts in English unless told otherwise (the Studio's screen picks
 // Vietnamese words by error code; docs/planning/charakuru.md).
 const defaults=isProjectStore(root)?{...DEFAULT_SETTINGS,language:'en'}:DEFAULT_SETTINGS;
 try{stored=JSON.parse(await fs.readFile(settingsFile(root),'utf8'));}catch(e){if(e.code!=='ENOENT')console.warn('設定ファイルを読み取れないため、既定の設定を使います: '+e.message);}
 const out={...defaults};
 if(stored&&typeof stored==='object')for(const key of Object.keys(DEFAULT_SETTINGS))if(Object.hasOwn(stored,key)&&valid(key,stored[key]))out[key]=stored[key];
 return {...out,dataDir:charactersDir(root)};
}

// Change some settings; returns the whole settings object.
export async function patchSettings(root,changes){
 if(!changes||typeof changes!=='object'||Array.isArray(changes))throw new StoreError('invalid_setting','設定の形式が正しくありません。');
 for(const [key,value] of Object.entries(changes)){
  if(!Object.hasOwn(DEFAULT_SETTINGS,key))throw new StoreError('invalid_setting','変更できない設定です: '+key);
  if(!valid(key,value))throw new StoreError('invalid_setting','設定の値が正しくありません: '+key);
 }
 const {dataDir,...current}=await readSettings(root);
 const next={...current,...changes};
 await atomicWrite(settingsFile(root),Buffer.from(JSON.stringify({version:1,...next},null,2)));
 return {...next,dataDir};
}
