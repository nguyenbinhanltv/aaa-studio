// A job of the agent can be taken back (HU10). The state from before it (project.request.json, kept at begin) stays until the
// next one begins, and taking back exchanges the two byte by byte: what the job made then stands where the state from before
// stood, so it can come back the same way. Neither is a new generation. The papers of the requests (store.mjs) say of which job
// it is and which of the two the character has now, with a short digest of each part a person can change, for saying what they
// changed since.
//
// This is what the two states say when they are compared; nothing here is written.
import {digest} from '../store/atomic.mjs';
import {imageStamp} from '../../../../packages/avatar/journey.mjs';
import {selectedCandidates} from '../../../../packages/avatar/production.mjs';
import {currentReviewVRM} from '../../../../packages/avatar/review-vrm.mjs';
import {IMAGE_KEYS,meshSourceOf,slotOf,marksOf} from '../../../../packages/avatar/steps/early-data.mjs';
import {progressOf} from '../store/progress.mjs';

const short=v=>digest(JSON.stringify(v??null)).slice(0,12);
const imageOf=(p,key)=>{const l=p.imageLibrary;return l?.versions.find(v=>v.id===l.slots[slotOf(key)]?.adopted)?.sha256??null;};
/** The model a step shows for the head or the body: its file, how it was turned, and the pictures on it. */
const model=m=>m&&[m.sha256,m.orientation??null,(m.resources??[]).map(r=>r.sha256)];
const meshOf=(p,part)=>{
 const w=p.production,shown=w&&(selectedCandidates(p)[part]??w.candidates[part].at(-1)),roles=part==='head'?['head_neutral','hair']:['body'];
 return [model(shown)??null,...roles.map(role=>model(p.assets.find(a=>a.role===role))??null)];
};
const vrmOf=p=>[currentReviewVRM(p)?.sha256??null,p.vrmExport?.sha256??p.vrmExport?.path??null];

/** What a person changes in the workshop, each as a short digest. */
const PARTS={
 name:p=>p.name,features:p=>p.app?.features||'',marks:p=>marksOf(p).items,source:p=>p.assets.find(a=>a.path===p.sourceImage)?.sha256,meshSource:meshSourceOf,
 images:imageStamp,meshes:p=>['head','body'].map(part=>meshOf(p,part)),proportion:p=>p.placements,info:p=>p.vrmMetadata,gaze:p=>p.gazeScale??1,
 step:p=>{const {step,finished}=progressOf(p);return [step,finished];}
};
export const SINCE=Object.freeze(Object.keys(PARTS));
export const sealOf=p=>Object.fromEntries(Object.entries(PARTS).map(([k,of])=>[k,short(of(p))]));
/** The parts that are not as they were. */
export const changedSince=(seal,p)=>{const now=sealOf(p);return SINCE.filter(k=>seal?.[k]&&seal[k]!==now[k]);};

/** What the job made that a step shows: the pictures by their key, the head or the body in Meshes, and the model with its bones. */
export function differs(a,b){
 const other=of=>JSON.stringify(of(a))!==JSON.stringify(of(b));
 return {images:IMAGE_KEYS.filter(k=>other(p=>imageOf(p,k))),meshes:['head','body'].filter(part=>other(p=>meshOf(p,part)[0])),vrm:other(vrmOf)||other(p=>p.expressionAuthoring??null)};
}
