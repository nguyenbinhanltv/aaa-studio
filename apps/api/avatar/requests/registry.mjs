// The request kinds (plan.md section 4): one file per kind under kinds/, listed here.
// To add a kind, write kinds/<name>.mjs with defineKind() (see kind.mjs) and add it below.
import images from './kinds/images.mjs';
import imageFix from './kinds/image-fix.mjs';
import models from './kinds/models.mjs';
import regenerate from './kinds/regenerate.mjs';
import materials from './kinds/materials.mjs';
import rig from './kinds/rig.mjs';
import expressions from './kinds/expressions.mjs';
import expressionsRedo from './kinds/expressions-redo.mjs';
import free from './kinds/free.mjs';
import {STEP_ORDER} from './kind.mjs';

export const KINDS=Object.freeze(Object.fromEntries([images,imageFix,models,regenerate,materials,rig,expressions,expressionsRedo,free].map(k=>[k.kind,k])));
export const kindOf=name=>Object.hasOwn(KINDS,name)?KINDS[name]:null;

// Going back to `step` undoes every kind whose result comes after it, latest first.
export function kindsAfter(step,kinds=KINDS){
 const at=STEP_ORDER.indexOf(step);
 return Object.values(kinds).filter(k=>k.to&&STEP_ORDER.indexOf(k.to)>at).sort((a,b)=>STEP_ORDER.indexOf(b.to)-STEP_ORDER.indexOf(a.to));
}
