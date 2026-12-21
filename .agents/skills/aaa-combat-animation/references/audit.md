# Automatic GLB animation QA · steps 19–20

## Separate format, motion and runtime evidence

1. Run the [Khronos validator](https://github.com/KhronosGroup/glTF-Validator/blob/main/ISSUES.md) locally on the exact candidate when available. Record validator version, file hash, errors and unsupported extensions. Check time ordering, accessor ranges, quaternions and skin bindings. Never upload a private asset for validation without authorization.
2. Use [glTF animation semantics](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#animations) for STEP, LINEAR and CUBICSPLINE. For cubic keys distinguish derivatives from values. Normalize evaluated rotation values, never the derivative vectors. A sign change alone is not evidence of a visible flip. Measure consecutive orientations with 2 acos(clamp(abs(dot(q0,q1)),0,1)) for unit quaternions. Inspect cubic tangents before any sign correction.
3. Sample the candidate separately from gameplay. The helper uses [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) on a transform-only copy in memory. It does not write to the GLB. Use Node with the repository's Three.js dependency. It requires a self-contained GLB 2 with JSON and BIN, a named TRS clip, all its animated transforms in the default scene, and unique named markers. It is not a validator or renderer.
4. Review flagged times in the [visual loop](visual-loop.md). Compare the fully loaded asset against the DCC source and the final gameplay trace. Mesh deformation, constraints, runtime root travel, dynamic grip attachment, blending, gameplay events and VFX need their own checks.

## Run on an authorized candidate

For gait, see [sole contacts and subframe sampling](gait.md). Each plant can include an optional local `offset` vector.

Create a config in a scratch folder. Replace the example labels and intervals with actual authored ones. Times are seconds from clip zero, inclusive. Use base and tip together, plants alone or both. A plant should reference a heel or ball marker rather than the ankle. Each interval is tracked independently.

```json
{"clip":"Cut","hz":60,"base":"Grip","tip":"Tip","plants":[{"node":"Heel_L","start":0.1,"end":0.3}]}
```

PowerShell from the project root, using a fresh output path.

```powershell
$s = ".agents/skills/aaa-combat-animation/scripts"
$rows = node "$s/sample-glb.mjs" candidate.glb config.json
if ($LASTEXITCODE -ne 0) { throw "Sampling failed" }
[IO.File]::WriteAllText((Join-Path $PWD 'take.json'), $rows)
node "$s/trace.mjs" take.json
```

For a smoke test run `node .agents/skills/aaa-combat-animation/scripts/test-sampling.mjs`. This creates and removes synthetic fixtures only.

The last sample is the exact clip end even for looping animations. Read timestamps from the trace. A short final interval can distort per-frame differences. Check loop seams separately by sampling the next cycle. Rerun suspicious sweeps at higher sampling rates. STEP changes can show an arbitrarily high apparent speed as sample spacing shrinks. The [trace metrics](mechanics.md) report sample indices, not source key numbers. A static in-place foot can slide after gameplay travel is added. Never claim in-game foot lock from this tool alone.
