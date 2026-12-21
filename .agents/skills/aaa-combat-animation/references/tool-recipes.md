# Reproducible animation checks

Use each recipe only inside its current [approved scope](workflow.md). Commands assume PowerShell at project root, Python 3.10+, Blender with NumPy, FFmpeg/ffprobe, Pillow, SciPy, NumPy, Three.js and Node. Use local authorized inputs only. Provide fresh output folders. Check exit status and open actual outputs. Keep versions in separate working folders outside the skill. After sending a preview, stop.

## Blender operations

[blender_stage.py](../scripts/blender_stage.py) performs one operation per launch. Set $model to a disposable saved copy in the current approved step and $out to an unused directory. $spec is the path to a JSON file. Choose the actual Blender executable.

```powershell
$s = '.agents/skills/aaa-combat-animation/scripts'
$b = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$task = 'audit'
& $b -b --factory-startup --disable-autoexec $model --python-exit-code 11 -P "$s/blender_stage.py" -- $task $spec $out
```

Example spec, using only keys needed for the chosen task.

```json
{
  "rig":"Pilot","meshes":["Body","Arm"],
  "joints":{"elbow.L":[0.165,0.01,0.62]},
  "angles":[0,90,-45],"center":[0,0,1],"span":2.5,
  "start":1,"end":60,"size":640,
  "objects":["Body","Arm","Pilot"]
}
```

- audit reads the current scene without saving the model. Check audit.json. Nonmanifold counts include boundaries. Bone lengths are armature-local. A valid weight count cannot establish anatomical correctness.
- skeleton expects an unbound upright A-pose aligned to Blender Z up and front −Y, left at +X. Use body bounds excluding accessories. The origin is XY center at minimum Z. Joint overrides are world offsets divided by height. Supported centers are hips, waist, chest, neck, jaw, top and bilateral shoulder/elbow/wrist/hand/hip/knee/ankle/toe with .L or .R. Inspect the saved candidate.blend. Do not apply this template to an existing rig.
- skin requires a previously approved armature named by rig and fresh single-user meshes. repair requires the existing binding. Both write a new candidate.blend. Review audit.json, compare rest pose, heatmaps and bent joints. Do not use nearest-bone skinning for overlapping costume panels or complex accessories.
- preview uses the current scene action and inclusive start/end, renders fixed orthographic yaw views with slight elevation and numbers each view from zero. Use even size. The workbench pass cannot judge final materials. Inspect all angles for crop, visibility and the intended take before sending.
- export writes take.glb from the explicit named selection, using Blender's active export defaults plus animation, morph, skin and forced sampling. Include the rig and all needed children, check visibility, mute unrelated actions, inspect exported clip inventory and verify [GLB playback](audit.md). The source audit is not a reload report.

## Local clips and camera evidence

Run [footage.py](../scripts/footage.py) with one of these tasks. Paths in JSON resolve from the working directory. Use short trimmed clips because full decoded PNGs can be large.

```powershell
python "$s/footage.py" preview views.json review-v03
python "$s/footage.py" extract source.json picks-v03
```

For preview use the Blender output folder, view indices in the order of angles, actual source fps including fps_base, source start frame and optional zero-based sheet offsets. Frame samples appear in silent videos at original and half rate without synthesized frames.

```json
{"folder":"renders-v03","views":[0,1],"fps":60,"start":1,"frames":[0,10,20,30,40,59]}
```

For extract use the following format. First decode without seeds if necessary. Use pixels from the decoded images, origin top-left. Pick high-contrast unique features near joints. Seed entries are frame numbers. Label cuts manually. A cut clears all prior tracks before new seeds. Verify left/right and review overlaps. Search is the maximum patch displacement per axis per frame. Patch is half the odd window width. Values below 0.70 normalized correlation or within 0.04 of another distant match drop the point. Confidence is a matching score, not ground truth.

```json
{"source":"reference.mp4","patch":5,"search":18,"cuts":[36],"seeds":{"0":{"wrist.L":[240,175],"tip":[350,115]},"36":{"wrist.L":[196,135]}}}
```

Inspect tracks.json and the corresponding frame images. Use pts relative to the first valid frame for timing. Variable-rate footage requires explicit resampling before uniform motion analysis. Never pass raw image coordinates to a world-space analyzer. A missing landmark is unknown. When a weapon or hand rotates, reinitialize using a visible anchor. Report sampled intervals and blind spots. A generated reference or a screen-space estimate cannot establish exact gameplay events.

## Candidate evaluation

From a local Node ES module import [motion-kit.mjs](../scripts/motion-kit.mjs) and call analyze(frames,hz,mass,events). For the [comparison CLI](../scripts/compare-motion.mjs), provide a JSON object per revision. Each frame must include tip and all named segment centers. Use plants only during authored contact windows. Use contiguous uniform samples and the same named markers and units in both revisions.

```json
{
  "hz":60,"mass":{"trunk":40,"legs":20},
  "events":[{"name":"contact","frame":1}],
  "frames":[
    {"tip":[0,1,0],"trunk":[0,1,0],"legs":[0,0.5,0],"plants":{"L":[0,0,0]}},
    {"tip":[0.02,1,0],"trunk":[0,1,0],"legs":[0,0.5,0],"plants":{"L":[0,0,0]}},
    {"tip":[0.03,1,0],"trunk":[0,1,0],"legs":[0,0.5,0],"plants":{"L":[0,0,0]}}
  ]
}
```

```powershell
node "$s/compare-motion.mjs" approved.json candidate.json comparison.json
```

Exit 0 means no configured regression. A nonzero exit requires checking the report or the input error. The strict default flags any increase in worst slip, jump or change in peak frame, plus event tip displacement above 1 mm. For legitimate changes document a separate target revision. Never weaken a protected gameplay contract to obtain a pass. See [capabilities](capabilities.md) for context and [check-motion.mjs](../scripts/check-motion.mjs) for function calls.

## Isolated maintenance tests

Only for tool maintenance. [test-stages.py](../scripts/test-stages.py) creates geometric test objects and a six-frame synthetic take. It does not use project assets. Keep its outputs separate from production reviews.

```powershell
node "$s/test-sampling.mjs"
node "$s/test-blend.mjs"
node "$s/test-stroke.mjs"
node "$s/check-motion.mjs"
python -B "$s/test-stages.py" $b (Join-Path $env:TEMP ([guid]::NewGuid()))
python -B "$s/test_mocap.py" $b (Join-Path $env:TEMP ([guid]::NewGuid()))
```

These tests cover behavior on controlled inputs. They provide no evidence of character likeness, game performance, successful combat integration or artistic approval.
