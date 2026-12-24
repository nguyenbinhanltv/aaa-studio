// Copy characters of the Charakuru kit's data folder into a Studio project's store (round A2 of
// docs/planning/charakuru.md). Each character goes through a .charakit, as an export from the kit and an import here
// would: the copy gets a new folder id, the original is only read (never locked, written, moved or swept).
//
//   node pipelines/avatar/import-legacy.mjs [--project studio-demo] [--from <kit data folder>] [--dry-run] c_xxxxxxxx ...
//
// --from     the kit's data folder (default %APPDATA%\Charakuru); characters are read from <from>/characters/<id>
// --project  the Studio project (default studio-demo); the store is AAA_HOME/projects/<project>/avatars
// --dry-run  only says what would be copied
// A character already copied (the same project.json id in the store) is skipped, so running it again copies nothing
// twice. Afterwards the project's SQLite index is brought up to date, unless the local API holds the Store (then the
// API does it when it next starts). Prints one JSON line per character: {from, to, name} or {from, skipped}.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {characterFolder,importCharacter,listCharacters} from '../../apps/api/avatar/store/characters.mjs';
import {readProject,writeKit} from '../../apps/api/avatar/store/project-folder.mjs';
import {characterIn} from '../../apps/api/avatar/store/folders.mjs';
import {validId} from '../../apps/api/avatar/store/paths.mjs';
import {cliProject,orExit,projectArg,ProjectChoiceError} from '../../tools/project-cli.mjs';
import {avatarRoot,localIndex,projectAccess,syncIndex} from '../../apps/api/avatar/studio.mjs';

const USAGE='Usage: node pipelines/avatar/import-legacy.mjs [--project <id>] [--from <kit data folder>] [--dry-run] c_xxxxxxxx ...';
// The project: --project, AAA_PROJECT or the legacy package, accepted when the avatar routes accept it (projectAccess:
// installed packages, projects made in this editor, and the stores AAA_PROJECTS lists), so the copy lands where the
// Studio will list it.
const asked=orExit(()=>projectArg().id),access=asked?await projectAccess(asked):null;
const picked=orExit(()=>{
 try{return cliProject({tool:'import-legacy',fallback:'legacy',local:true});}
 catch(e){
  if(!(e instanceof ProjectChoiceError))throw e;
  if(access?.status==='available')return {id:asked,args:projectArg().rest};
  throw e;
 }
});
const args=picked.args,ids=[];
const project=picked.id;
let from=path.join(process.env.APPDATA||path.join(process.env.USERPROFILE||'.','AppData','Roaming'),'Charakuru'),dry=false;
for(let i=0;i<args.length;i++){
 const a=args[i];
 if(a==='--from')from=args[++i];
 else if(a==='--dry-run')dry=true;
 else if(validId(a))ids.push(a);
 else{console.error(USAGE);process.exit(1);}
}
if(!ids.length||!project||!from){console.error(USAGE);process.exit(1);}

// The kit's layout: <from>/characters/<id>. A folder named like a Studio store is refused, so a copy never reads
// from (or writes back into) a project's own store.
const source=path.resolve(from);
const store=avatarRoot(project);
if(path.resolve(store).toLowerCase()===source.toLowerCase()||path.basename(path.dirname(path.dirname(source)))==='projects'){console.error('--from names a Studio store, not the kit\'s data folder.');process.exit(1);}

// The project.json ids already in the store.
async function copiedIds(){
 const known=new Map();
 for(const c of await listCharacters(store))try{known.set(JSON.parse((await characterIn(store,c.id).state()).toString('utf8')).id,c.id);}catch{}
 return known;
}

let failed=false;
const known=await copiedIds();
for(const id of ids){
 try{
  const folder=characterFolder(id,source);
  const {project:p}=await readProject(folder);   // reads project.json only
  if(known.has(p.id)){console.log(JSON.stringify({from:id,skipped:`already copied as ${known.get(p.id)}`}));continue;}
  if(dry){console.log(JSON.stringify({from:id,name:p.name,dryRun:true}));continue;}
  // Writes the listed files into a .charakit and reads it; checks every file's sha256 both times.
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'aaa-legacy-'));let to;
  try{
   const kit=path.join(temp,'kit'),h=await fs.open(kit,'wx');
   try{await writeKit(folder,part=>h.appendFile(part));}finally{await h.close();}
   to=await importCharacter(store,kit);
  }finally{await fs.rm(temp,{recursive:true,force:true});}
  known.set(p.id,to);
  console.log(JSON.stringify({from:id,to,name:p.name}));
 }catch(e){failed=true;console.error(`${id}: ${e.message}`);}
}
if(!dry){
 await fs.mkdir(store,{recursive:true});
 const indexed=await syncIndex(localIndex,project,store).then(()=>true,e=>(console.error('index: '+e.message),false));
 if(!indexed)failed=true;
}
process.exit(failed?1:0);
