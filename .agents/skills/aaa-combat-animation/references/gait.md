# Gait analysis · walking, jogging and transitions

Use inside [workflow](workflow.md) 00/08/09 or 18–20. Start with the current approved motion and one visible rig. Keep a separate review copy. [Nabe's article](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) and [Gait Motion](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) illustrate one character and a simpler educational skeleton. Use their phase relationships as hypotheses. Remeasure the target. See [local study and source commands](../../../../docs/planning/gait-motion.md).

Use [Gait Motion Lab](gait-lab.md) for Nabe’s second article and 60 Hz exports. Keep the 30 Hz reference below separate.

## Reference and tests

From the repository root, set $s to .agents/skills/aaa-combat-animation/scripts in PowerShell.

```powershell
$s = '.agents/skills/aaa-combat-animation/scripts'
node "$s/test-gait.mjs"
node "$s/test-sampling.mjs"
# Optional, provide a local 0.1.0 output directory with all three BVH/CSV pairs
node "$s/gait-reference.mjs" $sample
node "$s/test-gait.mjs" $sample
```

The [reference reader](../scripts/gait-reference.mjs) reads the exported keys in centimetres at 30 Hz, reconstructs FK, compares both knees and three sole landmarks against every CSV row and checks the original fixture timings. It is specific to this sample. Do not apply its dimensions, thresholds or frame numbers to other rigs.

## Beat sheet and solver order

1. Record asset hashes, final action source, rest axes, parent transforms, scale, hip/knee/ankle pivots and both segment lengths in 3D. Check front and profile. Bind heel, ball and tip on each actual shoe. Pin vertex indices to the exact mesh revision. Recalibrate on topology or footwear changes.
2. Mark contact, loading, mid stance, terminal stance, pre-swing, early/mid/late swing. Count a cycle from one same-side touchdown to the next. A body loop can contain several cycles and a face clip can span several body loops. Measure cadence, root travel and the supporting foot separately.
3. Start from distance per cycle and time. For a jog author loading, compression, push-off, flight if intended, heel recovery and placement. Offset opposite limbs by half a cycle as a starting point. Track pelvis translation, tilt and twist independently. Distribute counter-rotation over the actual spine by cumulative fraction and convert world aims through updated parents. Keep gaze, breath, weapon, sleeves and hair independent.
4. Solve the supporting shoe around its active pivot. For segment lengths a,b and knee flexion k, squared reach is a²+b²+2ab cos(k). Subtract squared horizontal offset before taking the square root for rise. Account for pelvis rotation. Correct overreach before [two-link IK](procedural.md). Preserve toe articulation and pole continuity. Never pull a flying pair down to the floor.
5. Register the common support interval of both clips. Lead with chest and arms, transfer lower pose in that interval, remeasure both soles after blending. Keep travel continuous. Review both sides, interrupted transitions, wrap, seek and stop. Check the seam across two samples on each side in unwrapped time.
6. Compare source, baked keys, fractional times and final playback. Try a local extra key only if the source and output disagree. Preserve the original if the difference is imperceptible. Check deep knee flexion and clothing from a rear oblique angle before adjusting weights or adding correctives.

For on-demand switching run the [coverage test](selection.md) in both directions. In a changing cadence, invert the authored phase clock to locate the onset and end of each layer. Verify support over the entire lower-body interval with the skinned soles. A lead from the upper body can begin on the opposite foot. A clean loop alone gives no bound on response to a request.

## Measurement contract

[Sampling](audit.md) accepts an optional plant offset [x,y,z] in the node's local coordinates before its world matrix. The existing trace output stays compatible. For a skinned shoe, measure actual vertices after pose updates.

Use the [gait analyzer](../scripts/gait.mjs) via auditGait(rows,options) or run node "$s/gait.mjs" take.json. Example in metres and seconds, Y up, +Z travel. low is signed sole clearance from the floor. pin and point identify a fixed material point during the authored interval.

```json
{"options":{"enter":0.0005,"leave":0.001},"rows":[
  {"t":0,"travel":[0,0,0],"L":{"low":0,"pin":"heel","point":[0,0,0]},"R":{"low":0.03}},
  {"t":0.01,"travel":[0,0,0.01],"L":{"low":0,"pin":"heel","point":[0,0,-0.01]},"R":{"low":0.02}}
]}
```

Use unwrapped projected travel for an in-place take with known motion. Supply world points without travel when the root has already moved. For turns, first apply the full world transform. Convert to floor space for moving platforms. Split on teleports. Feed consecutive cycles without a duplicate endpoint so a crossing pin continues. Change pin on a new pivot, omit it at release. One sample yields unknown drift. Never follow the minimum vertex for horizontal slip.

Report inclusive sample ranges, actual timestamps, signed minimum and maximum of the lower sole, missed expected supports, max horizontal offset and accumulated path per span (mm), P50/P95 speed (m/s) and observed sample counts per foot. enter and leave are adjustable height thresholds with hysteresis. Set them equal for a strict threshold. A geometric gap is not proof of intentional flight. Inspect the weakest frame at 1× and slow speed and report unresolved proxies.
