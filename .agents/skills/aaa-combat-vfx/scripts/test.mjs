import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { audit } from "./audit.mjs";
const sample = JSON.parse(readFileSync(new URL("../assets/trace.json",import.meta.url)));
const run = edit => {
  const trace = structuredClone(sample);
  edit(trace.events);
  return audit(trace);
};
assert.deepEqual(audit(sample),{casts:2,delaysMs:[5],errors:[]});
assert.equal(run(e=>e.splice(2,2)).errors.length,0);
assert.equal(run(e=>e.splice(3,0,{...e[2],target:"other"},{...e[3],target:"other"})).errors.length,0);
for (const [reason,edit] of [
  ["unconfirmed",e=>e.splice(2,1)],
  ["duplicate impact",e=>e.splice(3,0,e[3])],
  ["missing impact",e=>e.splice(3,1)],
  ["late",e=>e[3].ms=138],
  ["unreleased",e=>e.splice(5,1)],
  ["event after exit",e=>e.push({...e[2],ms:400,cast:"b"})],
  ["missing exit",e=>e.pop()]
]) assert(run(edit).errors.some(x=>x.msg.includes(reason)),reason);
assert.throws(()=>run(e=>e.reverse()),/time order/);
console.log("11 synthetic VFX trace checks passed");

// ---- Pipeline tools: spec, seek and compare ----
const { check: specCheck, toReference } = await import("./spec-check.mjs");
const { retime, plan, table, markdown } = await import("./compare.mjs");
const spec = JSON.parse(readFileSync(new URL("../assets/spec.sample.json",import.meta.url)));
const broken = edit => { const s = structuredClone(spec); edit(s); return specCheck(s).errors; };
assert.deepEqual(specCheck(spec),{layers:3,errors:[]});
for (const [reason,edit] of [
  ["birth <= peak <= end",s=>s.layers[0].end=5],
  ["is not defined",s=>s.layers[0].beat="travel"],
  ["screen space and screen depth",s=>s.layers[0].space="screen"],
  ["screenReason",s=>Object.assign(s.layers[0],{space:"screen",depth:"screen"})],
  ["only show on hit",s=>s.layers[1].outcomes.push("miss")],
  ["not a palette role",s=>s.layers[2].color="glow"],
  ["reduced is missing",s=>delete s.layers[2].reduced],
  ["uv needs",s=>delete s.layers[0].uv],
  ["overlaps",s=>s.beats[1].from=30],
  ["accents must be increasing",s=>s.accents.reverse()],
  ["must increase in both columns",s=>s.reference.map[2][1]=3],
  ["cover the clip",s=>s.reference.map.pop()],
  ["out of frame order",s=>s.markers.reverse()],
  ["over peakCoverage",s=>s.budget.peakCoverage=0.1],
  ["draw calls",s=>s.budget.drawCalls=2],
  ["camera needs",s=>s.camera.space="screen"]
]) assert(broken(edit).some(x=>x.includes(reason)),reason);
assert.equal(broken(s=>{s.route="R3";delete s.reference;s.layers.forEach(l=>delete l.uv);}).length,0);
assert.throws(()=>specCheck([]),/JSON object/);
assert.deepEqual([0,10,40,46,120].map(f=>toReference(spec,f)),[0,4,16,18.4,48]);

assert.equal(retime(spec),"(if(lt(N,4),0+(N-0)*2.5,if(lt(N,16),10+(N-4)*2.5,if(lt(N,48),40+(N-16)*2.5,120))))/(60*TB)");
const p = plan(spec,{ref:"ref.mp4",take:"take.mp4",out:"out",lead:12});
assert(p.movie.join(" ").includes("trim=start_frame=12") && p.movie.includes("121"));
assert(p.sheet.join(" ").includes("select='eq(n,10)+eq(n,40)+eq(n,46)',tile=1x3"));
const rows = table(spec,{"shock-ring":{birth:41,peak:46,end:66,sizeH:[4.68,0.1],coverage:0.176}});
assert.deepEqual(rows[1],{layer:"shock-ring",shared:false,birth:1,peak:0,end:-4,length:0.9,thickness:1,coverage:0.8});
assert(rows[0].missing && markdown(spec,rows).includes("| shock-ring | +1 | 0 | -4 | 0.9 | 1 | 0.8 |"));

let T = null;
try { T = await import("three"); } catch { console.log("three is not installed here: seek checks skipped"); }
if (T) {
  const { check: seekCheck } = await import("./seek-check.mjs");
  const { create } = await import("../../../../packages/vfx/frame-sample.mjs");
  assert.deepEqual(seekCheck(T,()=>create(T,{impact:40})).errors,[]);
  // An effect that keeps state between calls must be caught.
  const stateful = () => { const fx = create(T,{impact:40}), seek = fx.seek; let calls = 0; fx.seek = (f,s) => { seek(f,s); fx.root.position.x = ++calls; return fx; }; return fx; };
  assert(seekCheck(T,stateful).errors.some(x=>x.includes("differ")));
  const unsafe = () => { const fx = create(T,{impact:40}), seek = fx.seek; fx.seek = (f,s) => { seek(f,s); if (f === 50) fx.root.scale.x = NaN; return fx; }; return fx; };
  assert(seekCheck(T,unsafe).errors.some(x=>x.includes("non-finite")));
  assert.throws(()=>seekCheck(T,()=>({})),/must return/);
}
console.log("Pipeline tool checks passed" + (T ? "" : " (without seek checks)"));

// ---- Measure ----
const { analyze, pixelsPerH, plan: measurePlan } = await import("./measure.mjs");
assert(broken(s=>s.layers[0].region=[0.7,0.6,0.3,0.85]).some(x=>x.includes("region must be")));
assert(rows.length === 3 && table(spec,{sparks:{missing:true}})[2].missing);
{
  // 64 x 36 frames; a 20 x 4 block lights up inside the shock ring's window from frame 42 to 60, brightest area at 46.
  const W = 64, Hh = 36, frames = Array.from({length:121},(_,f)=>{
    const px = new Uint8Array(W*Hh);
    if (f >= 42 && f <= 60) { const w = f === 46 ? 24 : 20; for (let y = 26; y < 30; y++) for (let x = 20; x < 20+w; x++) px[y*W+x] = 200; }
    if (f >= 41 && f <= 80) for (let y = 12; y < 16; y++) for (let x = 25; x < (f === 50 ? 37 : 35); x++) px[y*W+x] = 90;   // sparks, in their own window
    return px;
  });
  const m = analyze(spec,frames,W,Hh);
  assert.deepEqual([m["shock-ring"].birth,m["shock-ring"].peak,m["shock-ring"].end],[42,46,60]);
  assert.equal(m["shock-ring"].coverage,+(24*4/(W*Hh)).toFixed(4));
  assert.equal(m["shock-ring"].sizeH[0],+(24/pixelsPerH(spec,Hh)).toFixed(3));
  assert(m["shock-ring"].sizeH[1] === null && m["shock-ring"].shared === true);   // the warning ring uses the same ground just before
  assert(m["warning-ring"].shared === true && m["warning-ring"].birth === 42);       // so it picks up the shock ring: flagged, not hidden
  assert.deepEqual([m.sparks.birth,m.sparks.peak,m.sparks.end,m.sparks.shared],[41,50,80,false]);
  assert(analyze(spec,frames.map(()=>new Uint8Array(W*Hh)),W,Hh).sparks.missing);
  const all = structuredClone(spec); all.layers.forEach(l=>delete l.region);
  assert(analyze(all,frames,W,Hh).sparks.shared === true);
  assert.equal(table(spec,m)[1].peak,0);
  assert(markdown(spec,table(spec,m)).includes("| warning-ring (shared window) | +32 |"));
}
assert.equal(Math.round(pixelsPerH(spec,360)),108);   // 1.7 / (2 * 7.816 * tan 20 deg) * 360
const mp = measurePlan(spec,{clean:"clean.mp4",take:"ref.mp4",target:true,mode:"diff"});
assert(mp.width === 320 && mp.height === 180 && mp.args.join(" ").includes("blend=all_mode=difference") && mp.args.join(" ").includes("setpts='(if(lt(N,4)"));
assert(measurePlan(spec,{clean:"c.mp4",take:"t.mp4",takeLead:5}).args.join(" ").includes("[0:v]trim=start_frame=5,setpts=PTS-STARTPTS,fps=60"));
console.log("Measure checks passed");

// ---- Capture ----
const { byClipFrame, dropped, cost } = await import("./capture.mjs");
const { strip } = await import("./compare.mjs");
{
  const a = strip("d",["before","after"],[23,27],"d/strip.png",200), g = a[a.indexOf("-filter_complex")+1];
  assert.equal(a.filter(x=>x === "-i").length,4);
  assert(a[1].endsWith("before-23.png") && a[7].endsWith("after-27.png") && a.at(-1) === "d/strip.png");
  assert(g.includes("[s0][s1]hstack=inputs=2[r0]") && g.includes("[r0][r1]vstack=inputs=2[v]") && g.includes("scale=-2:200"));
  const one = strip("d",["after"],[27],"o.png"); assert(one[one.indexOf("-filter_complex")+1].endsWith("[s0]null[r0];[r0]null[v]"));
}
{
  // ticks 3 and 4 repeat clip frame 3 (hit-stop); tick 7 jumps from 5 to 7
  const ticks = [0,1,2,3,3,3,4,5,7,8].map((f,i)=>({f,calls:100+i,tris:10*i}));
  const pick = byClipFrame(ticks,8);
  assert.deepEqual(pick,[0,1,2,3,6,7,8,8,9]);
  assert.deepEqual(dropped(ticks,pick),[4,5]);
  assert.deepEqual(cost(ticks),{ticks:10,callsMean:104.5,callsMax:109,trianglesMax:90});
  assert.deepEqual(byClipFrame([{f:0.2},{f:1.4}],3),[0,1,1,1]);
  const config = JSON.parse(readFileSync(new URL("../assets/capture.json",import.meta.url),"utf8"));
  for (const [who,c] of Object.entries(config)) {
    assert(typeof c.layer === "string" && c.layer,who+" has no effect layer");
    for (const [name,m] of Object.entries(c.moves)) assert(typeof m.press === "string" && m.distance > 0 && Object.values(m.set ?? {}).every(v=>typeof v !== "object"),who+" "+name);
  }
}
console.log("Capture checks passed");
