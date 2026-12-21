#!/usr/bin/env node
// The expression request for the agent (.agents/skills/avatar-expression-authoring).
// CHARACTER is the id (c_...), the character folder or its project.json; run from the repo root.
//   node pipelines/avatar/expressions.mjs init CHARACTER [--config CONFIG.json]   working copy in work/expression-authoring
//   node pipelines/avatar/expressions.mjs register CHARACTER [--work WORK]          after helper.save(export=True): keep the
//                                                                         expressions, put them on the body and write
//                                                                         the review VRM (one Blender start)
//   node pipelines/avatar/expressions.mjs finish CHARACTER                         only the second half again (when it failed)
// Editing in Blender uses pipelines/avatar/expression-lab.mjs open WORK and pipelines/avatar/expression-studio.py as before.
import fs from 'node:fs/promises';
import {cli,openCharacter} from './late/blender.mjs';
import {initExpressions,registerExpressions,finishVRM} from './late/expressions.mjs';
const usage='Usage: node pipelines/avatar/expressions.mjs init|register|finish CHARACTER [options]';
cli({
 init:async(args,option)=>{const file=option('config'),config=file?JSON.parse(await fs.readFile(file,'utf8')):{};return initExpressions(await openCharacter(args[0]),{config});},
 register:async(args,option)=>{
  const work=option('work'),registered=await registerExpressions(await openCharacter(args[0]),{work});
  return {...registered,...await finishVRM(await openCharacter(args[0]))};
 },
 finish:async([c])=>finishVRM(await openCharacter(c))
},usage);
