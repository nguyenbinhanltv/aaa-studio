// Where a character is in the 7 steps, for the home list. All of the mapping from
// project.json (1.1.x journey/production/workflow data) is in progressOf(), so later
// work can adjust it in one place.
//
//   step      the screen that shows the newest result (the user checks it there and
//             makes the next request from it)
//   level     how far the home display stand has grown: 0 empty, 1 source picture,
//             2 textured model, 3 bones, 4 expressions
//   finished  the user marked it finished (project.json app.finished), or a 1.1.x
//             project that already exported its VRM (vrmExport) and has no app record
import {sourceStamp,imageCount,hasCandidates,hasAssembly,isWeighted} from '../../../../packages/avatar/journey.mjs';
import {currentExpressions,currentExpressionIntegration} from '../../../../packages/avatar/expression-authoring.mjs';

export const STEPS=Object.freeze(['source','images','candidates','proportion','rig','expressions','review']);

function facts(p){
 const safe=fn=>{try{return !!fn(p);}catch{return false;}};
 return {
  source:safe(sourceStamp),
  images:safe(p=>imageCount(p)>0),
  candidates:safe(hasCandidates),
  // Head and body are assembled (a 1.1.x parts project without production data
  // counts once both exist).
  assembled:safe(hasAssembly),
  rigged:safe(isWeighted),
  expressions:safe(p=>currentExpressions(p)||currentExpressionIntegration(p)),
 };
}
export function isFinished(p){
 if(typeof p?.app?.finished==='boolean')return p.app.finished;
 return !!p?.vrmExport&&Array.isArray(p.documents)&&p.documents.some(d=>d.path===p.vrmExport.path);
}
// ④ requests: project.json app.step is the step the agent last moved the character to
// (agent-session complete) or the step a remake went back to. Data without it (1.1.x,
// characters made before 2.0.0 requests) falls back to the guess below.
export const savedStep=p=>STEPS.includes(p?.app?.step)?p.app.step:null;
export function progressOf(p){
 const f=facts(p),finished=isFinished(p);
 let step='source';
 if(finished)step='review';
 else if(savedStep(p))step=savedStep(p);
 else if(f.expressions)step='expressions';
 else if(f.rigged)step='rig';
 else if(f.assembled)step='proportion';
 else if(f.candidates)step='candidates';
 else if(f.images)step='images';
 const level=f.expressions?4:f.rigged?3:(f.assembled||f.candidates)?2:f.source?1:0;
 return {step,level,finished};
}
