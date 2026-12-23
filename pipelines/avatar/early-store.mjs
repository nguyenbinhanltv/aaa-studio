// ⑤ One change to a character from a command (its id or folder) or a route: load project.json and its files, apply the change,
// save with the stamp that was read. A save that lost a race with another writer (the screen's autosave, say) is
// redone once from the new state; the change functions are written to be safe to run again.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolveCharacter} from '../../apps/api/avatar/store/characters.mjs';
import {loadProject,saveProject,StoreError} from '../../apps/api/avatar/store/project-folder.mjs';

export async function updateCharacter(target,change,{snapshot=true,root,retries=2}={}){
 const folder=typeof target==='string'?resolveCharacter(target,root):target;
 for(let attempt=0;;attempt++){
  const {project,files,stamp}=await loadProject(folder);
  const result=await change(project,files,folder);
  if(result===false)return {folder,project,saved:false};
  try{const saved=await saveProject(folder,project,files,{expected:stamp,snapshot});return {folder,project:saved.project,saved:true,result};}
  catch(e){if(e instanceof StoreError&&(e.code==='conflict'||e.code==='busy')&&attempt<retries)continue;throw e;}
 }
}
export const idOf=folder=>path.basename(folder);
// The idempotency key prefix for Tripo (tripo.md §5.2): charakuru-<the 8 characters of the id>.
export const keyPrefix=folder=>'charakuru-'+idOf(folder).replace(/^c_/,'');
export async function readStdin(){let text='';for await(const chunk of process.stdin)text+=chunk;return text;}
export const isMain=url=>!!process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(url);
