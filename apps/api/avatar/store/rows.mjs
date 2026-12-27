// A project's characters on the server: rows in PostgreSQL (../../postgres/002-workshop.sql) and files in the account's
// bucket. The other kind, and what both answer to, is folders.mjs.
//
// A piece of work that changes something is one transaction, and everything it calls belongs to it: an account's writers wait
// for each other in the database, on one server or on several, so nothing is saved over a newer state and no request runs
// twice. The files stand once for the project, by their SHA-256: a copy of a character costs rows, no bytes. New ones are
// written before the rows that name them (keeping, ../../catalog.ts); then the work runs again, so it asks for the same files
// each time. One that no row names any more goes after the transaction.
import {AsyncLocalStorage} from 'node:async_hooks';
import fs from 'node:fs/promises';
import {Readable} from 'node:stream';
import {keeping} from '../../catalog.ts';
import {digest as sha256,ensure,id as projectId,nameOf} from '../../db.ts';
import {UNSAID} from '../../rights.ts';
import {MODEL_LIMIT} from '../../uploads.ts';
import {hashFile} from './atomic.mjs';
import {newId,StoreError,PROJECT_FILE,PREVIOUS_FILE,REQUEST_BASE_FILE} from './paths.mjs';
import {CharacterFiles} from './folders.mjs';

const PART=4*1024**2,WEEK=7*24*3600*1000;
const COLUMNS={[PROJECT_FILE]:'state',[PREVIOUS_FILE]:'previous',[REQUEST_BASE_FILE]:'base'};
// The files of a character that is not in the bin.
const FILES='from character_files f join characters c on c.project=f.project and c.id=f.character and c.trashed is null where f.project=? and f.character=?';
/** A file of this computer, for keep: read from the disk as it is sent. */
const onDisk=async file=>({hash:await hashFile(file),bytes:(await fs.stat(file)).size,check:async()=>{},onDisk:work=>work(file)});
const buffer=b=>Buffer.isBuffer(b)?b:Buffer.from(b.buffer,b.byteOffset,b.byteLength);
/** The record of a motion file, as the list of a folder has it. */
const motionOf=m=>({
 id:m.id,name:m.name,createdAt:m.created,sha256:m.hash,rights:{scope:m.scope,author:m.author,source:m.source,licence:m.licence},
 ...(m.trashed===null?{}:{takenOut:new Date(Number(m.trashed)).toISOString()}),
});

// The answers of has and get are promises here.
class RowFiles extends CharacterFiles{
 async has(name){return this.staged.has(name)||!this.removed.has(name)&&(await this.character.stats([name])).size>0;}
 async get(name){return this.staged.get(name)?.bytes??(this.removed.has(name)?undefined:await this.character.read(name)??undefined);}
}

class RowCharacter{
 constructor(shelf,id){this.shelf=shelf;this.id=id;}
 same(other){return other instanceof RowCharacter&&other.shelf===this.shelf&&other.id===this.id;}
 files(){return new RowFiles(this);}
 /** A question about this character: the project and its id come first. */
 #get(sql,...args){return this.shelf.rows.get(sql,this.shelf.project,this.id,...args);}
 #all(sql,...args){return this.shelf.rows.all(sql,this.shelf.project,this.id,...args);}

 async state(which=PROJECT_FILE){
  const row=await this.#get(`select ${COLUMNS[which]} text from characters where project=? and id=? and trashed is null`);
  return row?.text?Buffer.from(row.text):null;
 }
 async keepState(which,bytes){
  if(!await this.shelf.change(({t})=>t.run(`update characters set ${COLUMNS[which]}=?,updated=? where project=? and id=? and trashed is null`,bytes?bytes.toString('utf8'):null,Date.now(),this.shelf.project,this.id)))throw new StoreError('not_found','キャラクターが見つかりません。');
 }
 /** project.json and the state from before a job change places, each byte as it was. */
 async exchange(){
  const [one,two]=[PROJECT_FILE,REQUEST_BASE_FILE].map(which=>COLUMNS[which]);
  await this.shelf.change(({t})=>t.run(`update characters set ${one}=${two},${two}=${one},updated=? where project=? and id=? and trashed is null and ${two} is not null`,Date.now(),this.shelf.project,this.id));
 }
 async writtenAt(){return new Date((await this.#get('select updated from characters where project=? and id=?')).updated);}
 held(work){return this.shelf.change(work);}

 async stats(names){
  const asked=new Set(names);
  return new Map((await this.#all('select f.path,f.bytes,f.written '+FILES)).filter(f=>asked.has(f.path)).map(f=>[f.path,{size:f.bytes,at:f.written}]));
 }
 #hash(name){return this.#get(`select f.hash,f.bytes ${FILES} and f.path=?`,name);}
 async read(name){const f=await this.#hash(name);return f?this.shelf.rows.files.get(this.shelf.fileOf(f.hash)):null;}
 /** Its SHA-256; nothing when there is no such file. */
 async hashOf(name){return (await this.#hash(name))?.hash;}
 async file(name){
  const f=COLUMNS[name]?null:await this.#hash(name);
  if(f)return {size:f.bytes,stream:(start,end)=>Readable.from(this.#parts(f.hash,start,end))};
  const text=COLUMNS[name]&&await this.state(name);
  return text?{size:text.length,stream:(start,end)=>Readable.from([text.subarray(start,end+1)])}:null;
 }
 async *#parts(hash,start,end){
  for(let at=start;at<=end;at+=PART)yield await this.shelf.rows.files.part(this.shelf.fileOf(hash),at,Math.min(PART,end-at+1));
 }
 async list(dir){
  return (await this.#all(`select f.path,f.bytes,f.written ${FILES} order by f.path`)).filter(f=>f.path.startsWith(dir+'/')).map(f=>({name:f.path,size:f.bytes,at:f.written}));
 }

 async write(name,bytes){
  const data=buffer(bytes);
  await this.shelf.change(async work=>this.#name(work,name,await work.keep(data),data.length));
 }
 async unpack(name,packed){await this.shelf.change(async work=>this.#name(work,name,await work.keep(packed),packed.bytes));}
 /** Many at once, a few statements for all of them: `files` as {name,hash,bytes}, whose content is kept already. */
 async unpackAll(files){
  await this.shelf.change(async({t,keep,gone})=>{
   const {project}=this.shelf,had=new Map((await this.#all('select f.path,f.hash '+FILES)).map(f=>[f.path,f.hash]));
   for(const f of files)await keep(f);
   const other=[...new Map(files.map(f=>[f.name,f])).values()].filter(f=>had.get(f.name)!==f.hash);
   for(let i=0;i<other.length;i+=100){
    const some=other.slice(i,i+100),now=Date.now();
    await t.run(`delete from character_files where project=? and character=? and path in (${some.map(()=>'?')})`,project,this.id,...some.map(f=>f.name));
    await t.run(`insert into character_files(project,character,path,hash,bytes,written) values ${some.map(()=>'(?,?,?,?,?,?)')}`,...some.flatMap(f=>[project,this.id,f.name,f.hash,f.bytes,now]));
    for(const f of some)if(had.has(f.name))gone.add(had.get(f.name));
   }
  });
 }
 async take(name,source){
  const file=await onDisk(source);
  await this.shelf.change(async work=>this.#name(work,name,await work.keep(file),file.bytes));
 }
 async copy(name,from){
  await this.shelf.change(async work=>{const f=await from.#hash(name);await this.#name(work,name,f.hash,f.bytes);});
 }
 async #name({t,gone},path,hash,bytes){
  const old=await this.#hash(path),{project}=this.shelf;
  if(old)await t.run('update character_files set hash=?,bytes=?,written=? where project=? and character=? and path=?',hash,bytes,Date.now(),project,this.id,path);
  else await t.run('insert into character_files(project,character,path,hash,bytes,written) values(?,?,?,?,?,?)',project,this.id,path,hash,bytes,Date.now());
  if(old&&old.hash!==hash)gone.add(old.hash);
 }
 async remove(name){
  await this.shelf.change(async({t,gone})=>{
   const old=await this.#hash(name);if(!old)return;
   await t.run('delete from character_files where project=? and character=? and path=?',this.shelf.project,this.id,name);
   gone.add(old.hash);
  });
 }
 async tidy(){}
}

export class RowShelf{
 studio=true;
 /** The largest file taken out of a .charakit: it stands in the temporary folder for a moment (kit.mjs). */
 most=MODEL_LIMIT;
 #store;#inside=new AsyncLocalStorage();
 /** The characters of one project in an account's store. */
 constructor(store,project){this.#store=store;this.project=projectId.parse(project);}
 fileOf(hash){return nameOf(this.project,'avatars','files',sha256.parse(hash));}
 /** Where to ask: in the transaction that is open here, else in the store. */
 get rows(){return this.#inside.getStore()?.t??this.#store;}
 /** All of the work or none of it, and nobody else's between. `keep` takes a file, `gone` the hashes of those let go. */
 async change(work){
  const open=this.#inside.getStore();
  if(open)return work(open);
  const gone=new Set(),written=new Set();
  const out=await keeping(this.#store,this.project,async(t,keep)=>{
   gone.clear();
   const mine={t,keep,gone};
   return this.#inside.run(mine,async()=>{
    await t.run('insert into projects values(?,?) on conflict do nothing',this.project,Date.now());
    return work(mine);
   });
  },undefined,h=>this.fileOf(h),h=>written.add(h)).catch(async e=>{
   // What was written for rows that are not there now takes room that nobody sees.
   if(written.size)await this.#forget(written).catch(()=>{});
   throw e;
  });
  if(gone.size)await this.#forget(gone).catch(e=>console.warn(`${gone.size} files of the workshop were not taken away: ${e.message}`));
  return out;
 }
 alone(work){return this.change(work);}
 /** The work as a part of the transaction `t`, whose end is somebody else's. The files it names are here already; those it lets
  *  go are taken away by the sweep. */
 within(t,work){
  let here;
  const keep=async f=>{
   here??=new Set((await t.files.list(nameOf(this.project,'avatars','files'))).map(f=>f.name.split('/').at(-1)));
   ensure(here.has(f.hash),'DELIVERY_FILES');return f.hash;
  };
  return this.#inside.run({t,keep,gone:new Set()},work);
 }
 /** The character with this id, to be written into: the one that is there, or was in the bin, or a new one without a state. */
 take(id){
  return this.change(async({t})=>{
   if(!await t.run('update characters set trashed=null where project=? and id=?',this.project,id))
    await t.run("insert into characters(project,id,state,updated) values(?,?,'',?)",this.project,id,Date.now());
   return this.character(id);
  });
 }
 /** In one transaction: a server that read earlier never writes later. */
 indexed(index,read,write){return this.change(async({t})=>write(t,await read()));}
 // Asked and done in one transaction: a save that counts on such a file at the same moment comes before, and keeps it, or
 // after, and writes it again.
 async #forget(hashes){
  let n=0;
  for(const h of hashes)await this.#store.tx(async t=>{
   for(const table of ['character_files','motions'])if(await t.get(`select 1 from ${table} where project=? and hash=?`,this.project,h))return;
   await this.#store.files.remove(this.fileOf(h));n++;
  });
  return n;
 }
 /** Files that a stopped save wrote and no row names, a week later. */
 async sweep(before=Date.now()-WEEK){
  const folder=nameOf(this.project,'avatars','files');
  return this.#forget((await this.#store.files.list(folder)).filter(f=>f.at<before).map(f=>f.name.slice(folder.length+1)));
 }

 character(id){return new RowCharacter(this,id);}
 async ids(){return (await this.rows.all('select id from characters where project=? and trashed is null order by id',this.project)).map(r=>r.id);}
 add(fill){
  return this.change(async({t})=>{
   let id;do id=newId();while(await t.get('select 1 from characters where project=? and id=?',this.project,id));
   await t.run("insert into characters(project,id,state,updated) values(?,?,'',?)",this.project,id,Date.now());
   await fill(this.character(id));
   return id;
  });
 }
 /** Another one with all that this one has. `edit` gives its project.json. */
 copy(id,edit){
  return this.add(async c=>{
   const t=this.rows,row=await t.one('select state,updated from characters where project=? and id=?',this.project,id);
   await t.run('update characters set state=?,updated=? where project=? and id=?',edit(row.state),Date.now(),this.project,c.id);
   await t.run('insert into character_files(project,character,path,hash,bytes,written) select project,?,path,hash,bytes,written from character_files where project=? and character=?',c.id,this.project,id);
  });
 }
 async trash(id){
  if(!await this.change(({t})=>t.run('update characters set trashed=? where project=? and id=? and trashed is null',Date.now(),this.project,id)))throw new StoreError('not_found','キャラクターが見つかりません。');
 }
 async restore(id){
  if(!await this.change(({t})=>t.run('update characters set trashed=null where project=? and id=? and trashed is not null',this.project,id)))throw new StoreError('not_found','キャラクターが見つかりません。');
 }

 /** Deleted characters, the oldest first, and what takes one away for good. */
 /** What is in the bin, with the time it went there. */
 async bin(){return (await this.rows.all('select id,trashed from characters where project=? and trashed is not null order by trashed',this.project)).map(r=>({id:r.id,at:Number(r.trashed)}));}
 erase(id){
  return this.change(async({t,gone})=>{
   if(!await t.get('select 1 from characters where project=? and id=? and trashed is not null',this.project,id))return;
   for(const f of await t.all('select hash from character_files where project=? and character=?',this.project,id))gone.add(f.hash);
   await t.run('delete from character_files where project=? and character=?',this.project,id);
   await t.run('delete from characters where project=? and id=?',this.project,id);
  });
 }

 async paper(name){return (await this.rows.get('select body from workshop_papers where project=? and name=?',this.project,name))?.body??null;}
 /** Never the same: a row is as quick to read as its stamp. */
 async paperStamp(){return Symbol();}
 keepPaper(name,text){
  return this.change(async({t})=>{
   if(!await t.run('update workshop_papers set body=? where project=? and name=?',text,this.project,name))await t.run('insert into workshop_papers(project,name,body) values(?,?,?)',this.project,name,text);
  });
 }
 async motions(){return (await this.rows.all('select * from motions where project=? order by seq',this.project)).map(motionOf);}
 async motion(id){
  const m=await this.rows.get('select hash from motions where project=? and id=? and trashed is null',this.project,id);
  return m?this.rows.files.get(this.fileOf(m.hash)):null;
 }
 /** `file`: its bytes, or its path on this computer. */
 async addMotion({id,name,createdAt,rights=UNSAID},file){
  const given=typeof file==='string'?await onDisk(file):buffer(file),size=given.bytes??given.length;
  return this.change(async({t,keep})=>{
   const hash=await keep(given),{scope,author,source,licence}=rights;
   await t.run('insert into motions(project,id,name,hash,bytes,created,scope,author,source,licence) values(?,?,?,?,?,?,?,?,?,?)',this.project,id,name,hash,size,createdAt,scope,author,source,licence);
   return {id,name,createdAt,sha256:hash,rights};
  });
 }
 changeMotion(id,edit){
  return this.change(async({t})=>{
   const row=await t.get('select * from motions where project=? and id=?',this.project,id),is=row&&edit(motionOf(row));
   if(!is)throw new StoreError('not_found','モーションが見つかりません。');
   const {name,rights:{scope,author,source,licence},takenOut}=is;
   await t.run('update motions set name=?,scope=?,author=?,source=?,licence=?,trashed=? where project=? and id=?',name,scope,author,source,licence,takenOut?Date.parse(takenOut):null,this.project,id);
   return is;
  });
 }
 /** Takes one that was taken out away for good. */
 eraseMotion(id){
  return this.change(async({t,gone})=>{
   const m=await t.get('select hash from motions where project=? and id=? and trashed is not null',this.project,id);
   if(!m)return;
   await t.run('delete from motions where project=? and id=?',this.project,id);
   gone.add(m.hash);
  });
 }
}
