// The avatar engine's JSON API on its own (the kit's server.mjs without the kit UI): the 2.0.0 flow on
// 127.0.0.1:PORT (8766), data in CHARAKURU_DATA_DIR or the kit's data folder. The Studio mounts the same
// handlers per project on its Vite server (tools/vite-avatars.ts); this server is for agents and tests.
//   node apps/api/avatar/server.mjs
import http from 'node:http';
import {sameOrigin} from './server-jobs.mjs';
import {createSettingsHandler} from './server-settings.mjs';
import {createCharactersHandler} from './server-characters.mjs';
import {createEarlyHandler} from './server-early.mjs';   // ⑤
import {createLateHandler} from './server-late.mjs';   // ⑥
import {createRequestsHandler} from './server-requests.mjs';
import {dataRoot,pathWarning} from './store/paths.mjs';
import {ROOT as root} from '../../../pipelines/avatar/layout.mjs';
const port=Number(process.env.PORT||8766);
// 2.0.0: characters and settings live in the app data location (CHARAKURU_DATA_DIR overrides it).
const data=dataRoot(),handleSettings=createSettingsHandler({root:data}),handleCharacters=createCharactersHandler({root:data});
const handleEarly=createEarlyHandler({root:data});   // ⑤ the early steps' data and autosave (refused while a request runs)
const handleLate=createLateHandler({root:data});   // ⑥ info, finish, attachment, motions
// ④ the request flow (/api/requests, remake, /api/app).
const handleRequests=createRequestsHandler({root:data,kit:root,port,version:'2.0.0'});
const longPath=pathWarning(data);if(longPath)console.warn('[警告 / Warning] '+longPath);
http.createServer(async(req,res)=>{const send=(status,data,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);};try{
 if(!sameOrigin(req))return send(403,JSON.stringify({error:'Local access only'}));
  const route=new URL(req.url,'http://localhost');
 if(await handleSettings(req,res,route.pathname))return;
 if(await handleEarly(req,res,route.pathname))return;   // ⑤ before /api/characters
 if(await handleLate(req,res,route.pathname))return;   // ⑥
 if(await handleRequests(req,res,route.pathname))return;
 if(await handleCharacters(req,res,route.pathname))return;
 return send(404,JSON.stringify({error:{code:'not_found',message:'Not found'}}));
 }catch(e){send(e.code==='ENOENT'?404:400,JSON.stringify({error:e.message}));}
}).listen(port,'127.0.0.1',()=>{console.log(`avatar API http://127.0.0.1:${port}`);});
