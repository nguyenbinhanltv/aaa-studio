#!/usr/bin/env node
// The rigging step for the agent (.agents/skills/avatar-rigging). CHARACTER is the id (c_...),
// the character folder or its project.json; run from the repo root.
//   node pipelines/avatar/rig.mjs export CHARACTER        the placed head and body for Tripo (work/rig/head-body.fbx)
//   node pipelines/avatar/rig.mjs bones CHARACTER [--fbx FILE] [--orientation X,Y,Z]
//                                                the bone layout of Tripo's rigged return (default: work/tripo/rig.fbx
//                                                from tripo-receive, MCP orientation 0,0,-90; a file saved from
//                                                Tripo Studio's page: --orientation 0,0,0)
//   node pipelines/avatar/rig.mjs weights CHARACTER       body weights from the bundled donor → work/character.blend
//   node pipelines/avatar/rig.mjs finish CHARACTER [--blend FILE] [--fbx FILE]
//                                                register the saved rig with its swaying parts and write the review VRM
//   node pipelines/avatar/rig.mjs edit CHARACTER          a free edit: the current avatar's source Blend as work/character.blend
import {cli,openCharacter} from './late/blender.mjs';
import {exportForTripo,importBones,transferWeights,finishRig,prepareEdit} from './late/rig.mjs';
const usage='Usage: node pipelines/avatar/rig.mjs export|bones|weights|finish|edit CHARACTER [options]';
const angles=v=>{if(v===undefined)return undefined;const a=v.split(',').map(Number);if(a.length!==3||!a.every(Number.isFinite))throw Error('--orientation は X,Y,Z（度）で指定してください。');return a;};
cli({
 export:async([c])=>exportForTripo(await openCharacter(c)),
 bones:async(args,option)=>{const fbx=option('fbx'),orientation=angles(option('orientation'));return importBones(await openCharacter(args[0]),{fbx,orientation});},
 weights:async([c])=>transferWeights(await openCharacter(c)),
 edit:async([c])=>prepareEdit(await openCharacter(c)),
 finish:async(args,option)=>{const blend=option('blend'),fbx=option('fbx');return finishRig(await openCharacter(args[0]),{blend,fbx});}
},usage);
