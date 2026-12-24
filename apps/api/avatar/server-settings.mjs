// /api/settings: app settings and opening the data folder.
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {dataRoot} from './store/paths.mjs';
import {shelfOf} from './store/folders.mjs';
import {readSettings,patchSettings} from './store/settings.mjs';
import {sendJSON,sendError,readJSON,ApiError} from './server-api.mjs';

export function openInFileManager(dir){
 const [command,args]=process.platform==='win32'?['explorer.exe',[dir]]:process.platform==='darwin'?['open',[dir]]:['xdg-open',[dir]];
 const child=spawn(command,args,{detached:true,stdio:'ignore',shell:false});
 child.on('error',e=>console.warn('フォルダを開けませんでした: '+e.message));
 child.unref();
}

export function createSettingsHandler({root=dataRoot(),openFolder=openInFileManager}={}){
 return async function handle(req,res,pathname){
  if(pathname!=='/api/settings'&&pathname!=='/api/settings/open-folder')return false;
  try{
   if(pathname==='/api/settings'&&req.method==='GET')return sendJSON(res,200,await readSettings(root)),true;
   if(pathname==='/api/settings'&&req.method==='PATCH'){
    return sendJSON(res,200,await patchSettings(root,await readJSON(req))),true;
   }
   if(pathname==='/api/settings/open-folder'&&req.method==='POST'){
    const {dir}=shelfOf(root);if(!dir)throw new ApiError('not_found');
    await fs.mkdir(dir,{recursive:true});
    await openFolder(dir);
    return sendJSON(res,200,{ok:true,dataDir:dir}),true;
   }
   throw new ApiError('method_not_allowed');
  }catch(e){await sendError(res,e,root);return true;}
 };
}
