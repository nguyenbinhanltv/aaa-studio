// 作り直す (plan.md section 4): put a character (or a copy of it) back to a step. What that
// step shows stays; what the later steps made is taken off (each kind's undo() in the
// registry says what it made). The files stay in the previous generation.
import {StoreError,readProject,saveLocked} from '../store/project-folder.mjs';
import {characterIn} from '../store/folders.mjs';
import {duplicateCharacter} from '../store/characters.mjs';
import {STEP_ORDER} from './kind.mjs';
import {progressOf} from '../store/progress.mjs';
import {KINDS,kindsAfter} from './registry.mjs';
import {requestStore} from './store.mjs';

// The steps a remake can start from: the mock offers 画像〜表情; looking back at 元絵 also works.
export const REMAKE_FROM=Object.freeze(['source','images','candidates','proportion','rig','expressions']);

export function rewind(project,from,kinds=KINDS){
 for(const k of kindsAfter(from,kinds))k.undo(project);
 project.app={...(project.app&&typeof project.app==='object'?project.app:{}),step:from,finished:false};
 return project;
}

// copy: make a duplicate first (named like a duplicate, or by `name`) and rewind that one. Returns the id
// of the character that was put back.
export async function remakeCharacter(root,id,{from,copy=false,suffix=' のコピー',name,kinds=KINDS}={}){
 if(!REMAKE_FROM.includes(from))throw new StoreError('bad_request','作り直す工程が正しくありません。');
 const {project:now}=await readProject(characterIn(root,id));
 if(STEP_ORDER.indexOf(from)>STEP_ORDER.indexOf(progressOf(now).step))throw new StoreError('bad_request','まだ進んでいない工程からは作り直せません。');
 const target=copy?await duplicateCharacter(root,id,{suffix,name}):id,c=characterIn(root,target);
 await c.held(async()=>{
  const {project,stamp}=await readProject(c);
  rewind(project,from,kinds);
  await saveLocked(c,project,null,{expected:stamp});   // a new generation: the old results stay one step back
 });
 // What the last job made is off now, so there is nothing of it to take back.
 if(!copy)await requestStore(root).letGo(id);
 return target;
}
