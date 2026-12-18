// Compare two candidate sample arrays. Fails closed on sampling/clock changes.
import {readFileSync,writeFileSync} from "node:fs";
import {isDeepStrictEqual} from "node:util";
import {analyze} from "./motion-kit.mjs";

export function compare(best,candidate,tolerance={}){
  const reasons=[];
  if(best.hz!==candidate.hz || best.frames.length!==candidate.frames.length ||
      !isDeepStrictEqual(best.events,candidate.events) || !isDeepStrictEqual(best.mass,candidate.mass))
    throw Error("Review required: source clock, events, duration or weight model changed");
  if(!Array.isArray(best.events))throw Error("Supply explicit event arrays");
  const summarize=take=>{
    const {rows,issues,sheet}=analyze(take.frames,take.hz,take.mass,take.events,tolerance);
    const peak=sheet.find(s=>s.source==="measured");
    return {peak:peak.frame,issues,slip:rows.reduce((n,r)=>Math.max(n,...Object.values(r.drift)),0),
            maxJump:rows.reduce((n,r)=>Math.max(n,r.tipJump??0),0)};
  };
  const before=summarize(best),after=summarize(candidate);
  for(const [i,f] of best.frames.entries()){
    const g=candidate.frames[i];
    if(!isDeepStrictEqual(Object.keys(f.plants??{}).sort(),Object.keys(g.plants??{}).sort()))
      reasons.push("Plant schedule changed at "+i);
    if(best.events.some(e=>e.frame===i)){
      const offset=Math.hypot(...f.tip.map((p,k)=>p-g.tip[k]));
      if(offset>(tolerance.eventMeters??.001))reasons.push("Protected tip changed at "+i);
    }
  }
  if(after.slip>before.slip+(tolerance.extraSlipMM??0))reasons.push("Increased drift");
  if(after.maxJump>before.maxJump+(tolerance.extraJump??0))reasons.push("Increased jump");
  if(Math.abs(after.peak-before.peak)>(tolerance.peakFrames??0))reasons.push("Peak timing moved");
  for(const issue of after.issues)
    if(!before.issues.some(p=>p.i===issue.i && p.reason===issue.reason))
      reasons.push(issue.reason+" at "+issue.i);
  return {before,after,reasons,status:"pending user review"};
}
if(process.argv[1] && (await import("node:url")).pathToFileURL(process.argv[1]).href===import.meta.url){
  const [a,b,out]=process.argv.slice(2);
  const read=p=>JSON.parse(readFileSync(p,"utf8"));
  const report=compare(read(a),read(b));
  writeFileSync(out,JSON.stringify(report,null,2),{flag:"wx"});
  if(report.reasons.length)process.exitCode=1;
}
