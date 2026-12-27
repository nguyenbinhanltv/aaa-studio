#!/usr/bin/env node
// Every step of a character built by scripts, as one command per step. FOLDER is the build folder: recipe.json, pictures/ and
// everything the steps write. CHARACTER is the character's folder in the workshop.
//
//   node pipelines/avatar/scripted/run.mjs example FOLDER           example.json as a build folder, to see how a recipe works
//   node pipelines/avatar/scripted/run.mjs base FOLDER              the two base files out of the kit's body (base/)
//   node pipelines/avatar/scripted/run.mjs measure FOLDER head|body [--step 10] [--columns]   the pictures in millimetres
//   node pipelines/avatar/scripted/run.mjs head FOLDER [--no-hair]  recipe.json -> head.blend
//   node pipelines/avatar/scripted/run.mjs body FOLDER              recipe.json -> body.blend
//   node pipelines/avatar/scripted/run.mjs look FOLDER head|body    renders and the comparison with the pictures (look/<part>/); head: every feature of the face too
//   node pipelines/avatar/scripted/run.mjs export FOLDER [--size 4096]   FBX files, one picture per texture group, joints, parts.json
//   node pipelines/avatar/scripted/run.mjs models CHARACTER FOLDER [head|body]    both meshes, or just the mesh to remake
//   node pipelines/avatar/scripted/run.mjs materials CHARACTER FOLDER   parts, texture groups, assembly, the head on the body
//   node pipelines/avatar/scripted/run.mjs rig CHARACTER FOLDER         joints, weights, swaying parts, springs, review VRM
//   node pipelines/avatar/scripted/run.mjs stances CHARACTER FOLDER     four stances on one sheet (look/stances.png)
//   node pipelines/avatar/scripted/run.mjs face CHARACTER FOLDER        26 expressions and the gaze, review VRM
//
// BLENDER names another Blender, AVATAR_PYTHON a Python with Pillow and NumPy (`measure`, `body`, `look`, `example`). Stops at the first fault with
// the end of the log; logs are in FOLDER/log. No service is called.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {findBlender} from '../../../apps/api/avatar/server-jobs.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url)),UP=path.dirname(HERE),here=f=>path.join(HERE,f);
const [step,...args]=process.argv.slice(2);
const TWO=['models','materials','rig','stances','face'],ONE=['example','base','measure','head','body','look','export'];
const stop=message=>{console.error(message);process.exit(1);};
if(![...TWO,...ONE].includes(step)||!args[0]||TWO.includes(step)&&!args[1])stop('Usage: run.mjs example|base|measure|head|body|look|export FOLDER, or run.mjs models|materials|rig|stances|face CHARACTER FOLDER');
const F=path.resolve(TWO.includes(step)?args[1]:args[0]),C=TWO.includes(step)?path.resolve(args[0]):null,at=(...p)=>path.join(F,...p);
if(!fs.existsSync(F))stop('No such folder: '+F);
fs.mkdirSync(at('log'),{recursive:true});
const need=f=>fs.existsSync(f)||stop('Missing: '+f);
if(C)need(path.join(C,'project.json'));

/** Runs one program; its whole output goes to the log, the lines that say something go to the screen. */
function run(name,program,list,say){
 const r=spawnSync(program,list,{encoding:'utf8',maxBuffer:1<<28}),out=(r.stdout||'')+(r.stderr||'');fs.writeFileSync(at('log',name+'.log'),out);
 if(r.error||r.status!==0){console.error('FAILED '+name+(r.error?': '+r.error.message:''));console.error(out.slice(-1800));process.exit(1);}
 console.log('ok '+name);if(say)for(const line of out.split('\n'))if(say.test(line))console.log('  '+line.slice(0,600));
}
const BLENDER=await findBlender();
const blender=(name,file,script,list,say)=>run(name,BLENDER||stop('Blender 5.2 or newer was not found. BLENDER can name it.'),['--background',...(file?[file]:['--factory-startup']),'--disable-autoexec','--python-exit-code','1','--python',script,'--',...list],say);
const node=(name,file,...list)=>run(name,process.execPath,[file,...list],/^WARNING|^\s*"message": /);
function python(){
 const win=process.platform==='win32',own=path.join(os.homedir(),'.venvs','aaa-studio',win?'Scripts/python.exe':'bin/python');
 return process.env.AVATAR_PYTHON||(fs.existsSync(own)?own:win?'python':'python3');
}

const steps={
 example(){run('example',python(),['-I',here('example.py'),F],/^EXAMPLE/);},
 base(){fs.mkdirSync(at('base'),{recursive:true});blender('base',path.join(UP,'..','..','packages','avatar','assets','donor','weighted-body.blend'),here('base.py'),[at('base')],/^BASE/);},
 measure(){const part=args[1]==='body'?'body':'head';need(at('recipe.json'));run('measure-'+part,python(),['-I',here('measure.py'),at('pictures'),at('measure-'+part+'.json'),'--frame',part,'--recipe',at('recipe.json'),...args.slice(2)],/./);
  if(part==='body'&&JSON.parse(fs.readFileSync(at('recipe.json'),'utf8')).pictures?.body)run('measure-body-tables',python(),['-I',here('body_measure.py'),at('pictures'),at('recipe.json'),at('measure-body-tables.json')],/./);   // trunk, legs, arms
 },
 head(){need(at('recipe.json'));need(at('base','base-head.blend'));blender('head',at('base','base-head.blend'),here('head.py'),[at('recipe.json'),at('head.blend'),...args.slice(1)],/^(HEAD|WARNING)/);},
 body(){
  need(at('recipe.json'));need(at('base','base-body.blend'));const tables=at('measure-body-tables.json');
  run('measure-body-tables',python(),['-I',here('body_measure.py'),at('pictures'),at('recipe.json'),tables],/^left and right/);
  blender('body',at('base','base-body.blend'),here('body.py'),[at('recipe.json'),at('pictures'),tables,at('body.blend')],/^(BODY|WARNING|JOINTS|under)/);
 },
 look(){
  const part=args[1]==='body'?'body':'head',out=at('look',part);need(at(part+'.blend'));fs.mkdirSync(out,{recursive:true});
  blender('render-'+part,at(part+'.blend'),here('render.py'),[out,'--frame',part,'--recipe',at('recipe.json'),'--pictures',at('pictures')],/^RENDERED/);
  const marks=path.join(out,'landmarks.json');
  if(part==='head'){
   blender('landmarks',at('head.blend'),here('landmarks.py'),[at('base','landmarks.json'),marks]);
   blender('render-face',at('head.blend'),here('render.py'),[out,'--frame','face','--recipe',at('recipe.json'),'--pictures',at('pictures')]);
   blender('features',at('head.blend'),here('features.py'),[at('recipe.json'),at('base','landmarks.json'),path.join(out,'features.json')],/^(FACE|WARNING)/);
  }
  run('compare-'+part,python(),['-I',here('compare.py'),at('pictures'),out,out,'--frame',part,'--recipe',at('recipe.json'),...(part==='head'?['--landmarks',marks]:[])],/./);
 },
 export(){for(const f of ['head.blend','body.blend'])need(at(f));blender('export',null,here('export.py'),[at('head.blend'),at('body.blend'),F,'--face',at('base','face.json'),...args.slice(1)],/^(EXPORTED|WARNING)/);},
 models(){node('models',here('intake.mjs'),'models',C,F,...args.slice(2));},
 materials(){node('materials',here('intake.mjs'),'materials',C,F);},
 rig(){
  const work=(...p)=>path.join(C,'work',...p);need(at('joints.fbx'));
  node('joints',here('intake.mjs'),'joints',C,F);
  node('weights',path.join(UP,'rig.mjs'),'weights',C);
  blender('sway',work('weighted.blend'),here('sway.py'),[C,at('recipe.json')],/^SWAY/);
  blender('springs',work('scripted','sway-start.blend'),path.join(UP,'spring-setup.py'),['setup',work('scripted','spring-config.json'),work('character.blend'),work('spring-plan.json')],/WARNING/);
  if(fs.existsSync(work('scripted','skirt-config.json'))){   // the legs push the skirt
   blender('skirt',work('character.blend'),path.join(UP,'apply-skirt-colliders.py'),[work('scripted','skirt-config.json')],/WARNING/);
   fs.copyFileSync(work('scripted','skirt.blend'),work('character.blend'));
  }
  node('finish',path.join(UP,'rig.mjs'),'finish',C);
 },
 stances(){blender('stances',path.join(C,'work','character.blend'),here('stances.py'),[at('look','stances.png')],/^STANCES/);},
 face(){
  const work=(...p)=>path.join(C,'work',...p);need(at('parts.json'));
  fs.rmSync(work('expression-authoring'),{recursive:true,force:true});fs.mkdirSync(work('scripted'),{recursive:true});fs.writeFileSync(work('scripted','expressions.json'),'{"objects":["Head"]}');
  node('start',path.join(UP,'expressions.mjs'),'init',C,'--config',work('scripted','expressions.json'));
  blender('shapes',work('expression-authoring','current.blend'),here('face.py'),[C,F],/^FACE/);
  node('register',path.join(UP,'expressions.mjs'),'register',C);
 }
};
steps[step]();
