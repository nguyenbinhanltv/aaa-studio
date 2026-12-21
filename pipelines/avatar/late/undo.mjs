// ⑥ What remake (作り直す) takes off for the rigging, expression and VRM requests. Kept apart
// from the Blender plumbing so the request registry can import it without three.js.

// Back to the placed parts before a rig (main's checkpoint for the rig request). The spring
// classification of the assembly (weightTransferPlan) stays: the next rig needs it.
export function resetForRig(p){
 const w=p.workflow;
 if(p.mode==='parts'&&!p.updatedModel&&!p.springSetup&&!p.reviewVRM&&(!w||w.phase==='parts'))return false;
 p.mode='parts';p.updatedModel=null;delete p.rigGuide;
 p.workflow={version:1,rigging:'tripo',phase:'parts',attachHair:false,boneMap:{}};
 for(const k of ['springSetup','springVerification','reviewVRM','vrmExport','sourceBlend'])delete p[k];
 return true;
}

// The records the VRM step replaced (pipelines/avatar/late/expressions.mjs keeps them in
// expressionAuthoring.integration.before, so the store keeps their files too).
export const RIG_RECORDS=Object.freeze(['updatedModel','springSetup','sourceBlend','reviewVRM','springVerification']);
// Take the expressions off the body again: the rig's model, Blend and review VRM (without
// faces) come back. The faces of a redo that was registered but not yet put on the body
// (expressionAuthoring.rigBefore) come off the same way.
export function undoVRM(p){
 delete p.vrmExport;
 const e=p.expressionAuthoring,a=e?.integration||e?.adoption,before=a?.before||e?.rigBefore;
 if(before){for(const k of RIG_RECORDS){if(before[k]==null)delete p[k];else p[k]=structuredClone(before[k]);}if(before.workflowPhase&&p.workflow)p.workflow.phase=before.workflowPhase;}
 if(e){delete e.integration;delete e.adoption;delete e.rigBefore;}
 return !!before;
}
// Take the expressions off entirely (back to the rig): first off the body, then the registration.
export function undoExpressions(p){undoVRM(p);delete p.expressionAuthoring;delete p.expressionEditor;}
