// Offline transform sampling only. See references/audit.md for scope and JSON.
import { readFileSync } from "node:fs";
import { AnimationMixer, LoopOnce, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

function check(ok, message) {
  if (!ok) throw Error(message);
}

// Retain only the default scene's node hierarchy and one TRS animation.
// Rebuild in memory so textures, external URIs and meshes never load.
function subset(b, clip) {
  check(b.toString("ascii",0,4)==="glTF" && b.readUInt32LE(4)===2 &&
    b.readUInt32LE(8)===b.length && b.toString("ascii",16,20)==="JSON", "Expected GLB 2");
  const end = 20 + b.readUInt32LE(12);
  const g = JSON.parse(b.toString("utf8",20,end));
  check(b.toString("ascii",end+4,end+8)==="BIN\0" &&
    end+8+b.readUInt32LE(end)===b.length && !g.buffers.some(x=>x.uri!==undefined),
    "Expected self-contained JSON + BIN");
  const matches = g.animations.filter(a=>a.name===clip);
  check(matches.length===1, "Need exactly one named clip: " + clip);
  const a = matches[0];
  const channels = a.channels.filter(c=>["translation","rotation","scale"].includes(c.target.path));
  check(channels.length, "No transform animation");
  const data = {
    asset:g.asset, buffers:g.buffers, bufferViews:g.bufferViews, accessors:g.accessors,
    extensionsUsed:g.extensionsUsed?.filter(x=>x==="EXT_meshopt_compression"),
    scenes:[{nodes:g.scenes[g.scene??0].nodes}],
    nodes:g.nodes.map(({children,translation,rotation,scale,matrix},i)=>
      ({name:"node"+i,children,translation,rotation,scale,matrix})),
    animations:[{name:clip,channels,samplers:a.samplers}]
  };
  const json = Buffer.from(JSON.stringify(data));
  const len = Math.ceil(json.length/4)*4;
  const out = Buffer.alloc(20+len+b.length-end,32);
  b.copy(out,0,0,20);
  out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(len,12);
  json.copy(out,20);
  b.copy(out,20+len,end);
  return { bytes:out.buffer, nodes:g.nodes };
}

async function run() {
  const [file,config] = process.argv.slice(2);
  check(file && config, "Usage: node sample-glb.mjs model.glb config.json");
  const {clip,hz=60,base,tip,plants=[]} = JSON.parse(readFileSync(config,"utf8"));
  check(typeof clip==="string" && clip && Number.isInteger(hz) && hz>0 &&
    Array.isArray(plants) && ((base===undefined)===(tip===undefined)) &&
    (base!==undefined || plants.length), "Invalid sample config");
  const {bytes,nodes} = subset(readFileSync(file),clip);
  const {scene,animations:[take]} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,"");
  const duration = take.duration;
  check(duration>0 && Number.isFinite(duration), "Invalid duration");
  for (const track of take.tracks) {
    check(track.times.every((t,i)=>Number.isFinite(t) && t>=0 && (!i || t>track.times[i-1])) &&
      track.values.every(Number.isFinite), "Invalid track "+track.name);
    check(scene.getObjectByName(track.name.split(".")[0]),"Animated node outside default scene");
  }
  function resolve(name) {
    const ids = nodes.flatMap((n,i)=>n.name===name?[i]:[]);
    const obj = scene.getObjectByName("node"+ids[0]);
    check(typeof name==="string" && name && ids.length===1 && obj,"Missing or ambiguous node "+name);
    return obj;
  }
  const blade = base===undefined ? [] : [resolve(base),resolve(tip)];
  const locks = plants.map(({node,start,end,offset=[0,0,0]},i)=>{
    check(Number.isFinite(start) && start>=0 && start<=end && Number.isFinite(end) &&
      end<=duration+1e-6, "Invalid plant interval "+i);
    check(Array.isArray(offset) && offset.length===3 && offset.every(Number.isFinite),"Invalid local offset "+i);
    return {obj:resolve(node),label:node+"#"+i,start,end,offset};
  });
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(take).setLoop(LoopOnce,1).play();
  action.paused = true;
  const rows = [];
  const pos = (obj,offset=[0,0,0]) => {
    const v = new Vector3().fromArray(offset).applyMatrix4(obj.matrixWorld).toArray();
    check(v.every(Number.isFinite),"Nonfinite position "+obj.name);
    return v;
  };
  const count = Math.max(1,Math.ceil(duration*hz-1e-5));
  for (let i=0;i<=count;i++) {
    const t = i===count ? duration : i/hz;
    action.time = t;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    const row = {t,plants:{}};
    if (blade.length) [row.base,row.tip] = blade.map(obj=>pos(obj));
    for (const lock of locks) if (t>=lock.start-1e-6 && t<=lock.end+1e-6)
      row.plants[lock.label] = pos(lock.obj,lock.offset);
    rows.push(row);
  }
  for (const lock of locks) check(rows.some(r=>lock.label in r.plants),"Unsampled plant "+lock.label);
  console.log(JSON.stringify(rows));
}

run().catch(error=>{ console.error(error.message); process.exitCode=2; });
