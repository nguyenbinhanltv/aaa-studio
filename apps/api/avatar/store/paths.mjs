// Where Charakuru keeps its data. The data root survives replacing the kit with a
// newer version, because it lives in the app data location, not in the kit folder.
//
//   <root>/settings.json           app settings
//   <root>/characters/c_xxxxxxxx/  one folder per character (see characters.mjs)
//   <root>/characters/.trash/      deleted characters
//   A Studio project's store (AAA_HOME/projects/<project>/avatars) keeps the character folders and
//   .trash directly in <root> (isProjectStore).
//
// CHARAKURU_DATA_DIR replaces <root> (tests and portable setups must set it, so
// nothing touches the real AppData).
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';

export class StoreError extends Error{constructor(code,message,detail){super(message);this.code=code;if(detail)this.detail=detail;}}

// What a character folder holds beside its files (project-folder.mjs). While the agent works, the project.json from before
// the request is kept too, so that stopping the work can put it back (requests/store.mjs).
export const PROJECT_FILE='project.json',PREVIOUS_FILE='project.prev.json',REQUEST_BASE_FILE='project.request.json';
/** The state from before a job while it changes places with project.json (folders.mjs, exchange); there for longer only when that was stopped. */
export const ASIDE_FILE='project.aside.json';
/** The folders whose files project.json lists; a file in them that no generation lists goes. */
export const MANAGED=['assets','images','documents'];

export const PRODUCT='Charakuru';
export function dataRoot(env=process.env,platform=process.platform){
 if(env.CHARAKURU_DATA_DIR)return path.resolve(env.CHARAKURU_DATA_DIR);
 if(platform==='win32')return path.join(env.APPDATA||path.join(os.homedir(),'AppData','Roaming'),PRODUCT);
 if(platform==='darwin')return path.join(os.homedir(),'Library','Application Support',PRODUCT);
 return path.join(env.XDG_DATA_HOME||path.join(os.homedir(),'.local','share'),PRODUCT);
}
// A Studio project's store (round A2): AAA_HOME/projects/<project>/avatars holds the character folders
// itself, next to settings.json, request.json and motions/ (apps/api/avatar/studio.mjs).
export function isProjectStore(root){
 const r=path.resolve(root);
 return path.basename(r)==='avatars'&&path.basename(path.dirname(path.dirname(r)))==='projects';
}
export const charactersDir=(root=dataRoot())=>isProjectStore(root)?path.resolve(root):path.join(root,'characters');
export const trashDir=(root=dataRoot())=>path.join(charactersDir(root),'.trash');

// Character ids are short on purpose: Windows paths stay under 260 characters.
export const ID_PATTERN=/^c_[0-9a-z]{8}$/;
const ALPHABET='0123456789abcdefghijklmnopqrstuvwxyz';
export function newId(){const bytes=randomBytes(8);return 'c_'+Array.from(bytes,b=>ALPHABET[b%36]).join('');}
export const validId=id=>typeof id==='string'&&ID_PATTERN.test(id);

// Paths inside a character folder are made by the registration scripts, e.g.
// documents/production/<uuid>/<file name> or documents/source-blend/<sha256>.blend
// (about 90-110 characters, at most 5 levels). RELATIVE_BUDGET is the room the
// data root must leave for them under the classic Windows limit (MAX_PATH).
export const MAX_PATH=259,RELATIVE_BUDGET=160;
export function pathRoom(root=dataRoot()){
 const base=path.join(charactersDir(root),'c_00000000').length+1;
 return {base,room:MAX_PATH-base,budget:RELATIVE_BUDGET};
}
// A warning (not an error) when the data root is too long for Blender and Python to
// open every file reliably on Windows. Returns null when there is enough room.
export function pathWarning(root=dataRoot(),platform=process.platform){
 if(platform!=='win32')return null;
 const {room}=pathRoom(root);
 if(room>=RELATIVE_BUDGET)return null;
 return `保存場所のパスが長すぎます（${root}）。キャラクターのファイルが Windows のパスの長さの上限（260文字）を超え、Blender などで開けなくなるおそれがあります。CHARAKURU_DATA_DIR で短い場所を指定してください。`
  +` / The data folder path is too long (${root}). Character files may exceed the Windows path limit (260 characters) and fail to open in Blender. Set CHARAKURU_DATA_DIR to a shorter folder.`;
}
