// Independent synthetic GLB. No character files or browser required.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

function fixture(mode) {
  // Zero tangents give the cubic x(t) = 3t² - 2t³.
  const data = new Float32Array(mode==="CUBICSPLINE"
    ? [0,1, 0,0,0, 0,0,0, 0,0,0, 0,0,0, 1,0,0, 0,0,0]
    : [0,1,0,0,0,1,0,0]);
  const json = JSON.stringify({
    asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:"Root",children:[1,2]},{name:"Grip"},{name:"Tip",translation:[0,1,0]}],
    buffers:[{byteLength:data.byteLength}],
    bufferViews:[{buffer:0,byteLength:8},{buffer:0,byteOffset:8,byteLength:data.byteLength-8}],
    accessors:[{bufferView:0,componentType:5126,count:2,type:"SCALAR",min:[0],max:[1]},
      {bufferView:1,componentType:5126,count:(data.length-2)/3,type:"VEC3"}],
    animations:[{name:"Move",channels:[{sampler:0,target:{node:0,path:"translation"}}],
      samplers:[{input:0,output:1,interpolation:mode}]}]
  });
  const n = Math.ceil(json.length/4)*4;
  const b = Buffer.alloc(n+28+data.byteLength,32);
  b.write("glTF"); b.writeUInt32LE(2,4); b.writeUInt32LE(b.length,8);
  b.writeUInt32LE(n,12); b.write("JSON",16); b.write(json,20);
  b.writeUInt32LE(data.byteLength,n+20); b.write("BIN\0",n+24);
  Buffer.from(data.buffer).copy(b,n+28);
  return b;
}

const dir = mkdtempSync(join(tmpdir(),"vesper-sample-"));
const file = join(dir,"test.glb"), config = join(dir,"config.json"), trace = join(dir,"trace.json");
function call(name,args,status=0) {
  const script = fileURLToPath(new URL(name,import.meta.url));
  const res = spawnSync(process.execPath,[script,...args],{encoding:"utf8"});
  assert.equal(res.status,status,res.stderr);
  if (!status) return JSON.parse(res.stdout);
}
const settings = {clip:"Move",hz:4,base:"Grip",tip:"Tip",plants:[{node:"Grip",start:0,end:0.5}]};
try {
  writeFileSync(config,JSON.stringify(settings));
  for (const mode of ["LINEAR","STEP","CUBICSPLINE"]) {
    writeFileSync(file,fixture(mode));
    const rows = call("sample-glb.mjs",[file,config]);
    assert.equal(rows.length,5);
    if (mode==="CUBICSPLINE") assert.equal(rows[1].base[0],0.15625);
    assert.deepEqual(rows[2].tip,[mode==="STEP"?0:0.5,1,0]);
    assert.deepEqual(rows.at(-1).base,[1,0,0]);
    writeFileSync(trace,JSON.stringify(rows));
    const report = call("trace.mjs",[trace]);
    assert.equal(report.plants[0].driftMm,mode==="STEP"?0:500);
    assert.equal(report.peakTip.mps,{STEP:4,LINEAR:1,CUBICSPLINE:1.375}[mode]);
  }
  const offset = [0,-.1,.2];
  const plant = {...settings.plants[0],offset};
  writeFileSync(config,JSON.stringify({...settings,plants:[plant]}));
  assert.deepEqual(call("sample-glb.mjs",[file,config])[2].plants["Grip#0"],[.5,-.1,.2]);
  for (const bad of [{clip:"Absent"},{tip:"Missing"},{hz:0},{plants:[{...plant,offset:[1]}]}]) {
    writeFileSync(config,JSON.stringify({...settings,...bad}));
    call("sample-glb.mjs",[file,config],2);
  }
  console.log("Passed LINEAR, STEP, CUBICSPLINE, missing clip, missing node and invalid sampling rate.");
} finally {
  for (const path of [file,config,trace]) rmSync(path,{force:true});
  rmdirSync(dir);
}
