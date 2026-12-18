# Production tools by decision

Use the [workflow](workflow.md) before these tools. Work on one authorized step. The combined test fixture only verifies tools. Never run the fixture as a production plan. Scripts write studies, evidence or measurements. The user alone approves each decision. Preserve originals and save candidates outside the skill. No game installation or new dependencies in the game are required.

## Every step · identity, preview and regression

Keep one approved source per feature, one stable camera set per comparison and a revision history per form. Store reference crops, palette and approved dimensional landmarks as separate files so an eyelash change need not invalidate a costume. Use fixed pose, expression, output transform, resolution, camera and seed. Freeze the approved reference and protected-region masks. Save each version under a fresh path. In a working folder prepare this example JSON with actual paths relative to the JSON file.

```json
{
  "step":"04b","revision":"v03",
  "identity":{"face":"approved-face.png","palette":"colors.json"},
  "lock":"../v02/review/report.json",
  "views":{"yaw45":{"reference":"ref.png","best":"previous.png","candidate":"new.png",
                    "protected_mask":"locked.png","max_channel_delta":2}},
  "max_iou_drop":0.005,
  "self_review":"Far lash touched the cheek at 45 degrees.",
  "correction":"Wrapped outer lash around the temple.",
  "retest":"Checked both profiles, 35/45/55 degrees and the neutral gaze.",
  "limits":"Back lighting untested."
}
```

Run from the project root with Python, Pillow and NumPy. Omit lock only for a baseline. Point it to the last user-approved evidence for the same identity. For a first comparison use a real baseline candidate as best and disclose that there is no approved prior model. For text-only decisions set text_only to true, fingerprint the controlling brief and present the actual document.

```powershell
$s = '.agents/skills/aaa-character-3d/scripts'
python "$s/review_pack.py" spec.json review
```

- [Review pack](../scripts/review_pack.py) writes pending report.json and contact sheets of up to four views. Send the relevant sheets, original-resolution close-ups and any required motion. Include the most difficult angle. Label unavailable evidence. Keep the preview accessible until the decision.
- Use same-size RGBA plates with foreground alpha at least 128 and transparent margins. For semi-transparent hair use a separate opaque diagnostic pass. Use an aligned white-on-black grayscale mask for protected pixels. Red marks missing silhouette and cyan excess. Inspect actual features even with identical silhouettes. RGB MAE covers the union of visible pixels and can respond to lighting. It is not a perceptual color or likeness score.
- Exit 2 reports changed or missing identity keys, protected-pixel changes or silhouette IoU falling beyond tolerance. Compare with the signed approval record, diagnose, correct and regenerate in a new folder. Hash checks protect the files named in the manifest. They cannot recognize identity from pixels or verify a claim of approval. Review lighting differences independently. On acceptance record scope and hashes in the authorized log. Never promote a pending report automatically.

## Blender operations · 03–11

Use a fresh Blender process with --factory-startup and --disable-autoexec. Set $b to the Blender executable. Copy example inputs from the synthetic checks only as schema examples. Keep personal references local. For a new head, consult [portrait fitting](portrait-fit.md) first.

```powershell
& $b -b --factory-startup --disable-autoexec --python-exit-code 11 -P "$s/form_study.py" -- parts.json study.blend
& $b -b --factory-startup --disable-autoexec source.blend --python-exit-code 11 -P "$s/fit_head.py" -- fit.json candidate.blend
& $b -b --factory-startup --disable-autoexec candidate.blend --python-exit-code 11 -P "$s/contact_check.py" -- pairs.json contacts.json
```

### 04 · Multi-view landmarks

[Fit head](../scripts/fit_head.py) operates on a single-user rest mesh with a painted vertex group. Work in local model units. Disable pose, subdivision-dependent landmark indices, view drivers and corrective shapes while registering. Use anatomical correspondences such as canthi, mouth corners and tip of chin. A silhouette tangent can change vertex between views. Mark ambiguous or occluded observations with zero weight and finite placeholder pixels.

```json
{
  "mesh":"Face","group":"CheekFit","vertices":[21,47],
  "radius":0.025,"max_offset":0.002,
  "views":[
    {"matrix":[[1000,0,0,256],[0,0,-1000,256]],"pixels":[[239,241],[270,241]]},
    {"matrix":[[0,1000,0,256],[0,0,-1000,256]],"pixels":[[217,241],[216,241]],"weights":[1,0.8]},
    {"matrix":[[600,800,0,256],[0,0,-1000,256]],"pixels":[[215,241],[233,241]],"holdout":true}
  ]
}
```

Matrices are illustrative local XYZ1 to top-left pixel affine maps. Obtain real rows by projecting the origin and the three local unit axes through object world transform and the matching orthographic camera. Multiply normalized x by image width, invert normalized y before multiplying by height. Subtract the origin projection from each projected axis for the first three columns and put the origin in column four. Check known points after crop and padding. Reject perspective footage for this affine solve.

The solver stacks weighted observations per vertex, requires three independent spatial constraints and excludes held-out cameras from the solve. It interpolates displacements with a compact radial kernel, limits them with the vertex group and maximum offset, and warps corresponding shape keys. Check reported weighted pixel RMS on every view. Reject poor unseen-view performance, folds, damaged expressions and unexpected neutral changes. Reopen, inspect the full turn and test protected areas. If cameras are unreliable, return to section fitting. Automatic landmark detection is outside this solver.

### 04 · Static facial topology

[Form study](../scripts/form_study.py) generates only requested study components. Coordinates are fractions of standing height, +Z up, front −Y. Supply features as a list of objects with name and rings. Trace the inner aperture and two or more surrounding loops. Sample an equal even count of at least eight per loop. Align corners and preserve upper and lower contours. The generator makes static quad strips. Bridge the outer boundary on a copy, preserve mouth cavity and eye clearance, and reroute poles away from folds. Check both profile and diagonal views.

### 05 · Hair construction

```json
{"height":1.7,"locks":[{"name":"Fringe.L","path":[[0,0,1],[0.02,-0.07,0.97],[0.05,-0.04,0.88]],"widths":[0.01,0.016,0.001],"across":[1,0,0],"twist":25}]}
```

Design each group in profile and rear silhouette first. Set roots on the scalp, define a broad bend and add closely spaced stations where tangent changes fastest. Widths are positive half-widths. Project the previous width axis onto each new tangent plane. Rotate the flattened section gradually with twist in degrees. Avoid abrupt turns and an across vector parallel to the path. Stagger taper and leave negative space. Check both sides, head turns, nape and shoulder contacts before adding small locks. Keep the guide data for edits. Preserve any accepted generated base unless replacement is authorized.

### 06–07 · Body and layers

```json
{"height":1.7,"body":{"heads":7.5,"shoulders":0.226,"hips":0.18}}
```

Height is in meters. Shoulders and hips are full width fractions. This generates a segmented standing blockout including a head proxy, torso, limbs, hands, separate fingers and feet. Use target measurements, compare knees and elbows as well as width, then refine anatomical transitions manually on a copy. Keep the approved head. The proxy has no deformation rig.

For layered garments add `"cloth":{"gaps":[0.01,0.025]}` to a body study. Use increasing positive fractions of height. Inspect the separate shells and hem thickness in section, front, profile and low-angle views. Adjust clearances and panel shape before handing off. No dynamics are added.

### 05–11 · Static contact checks

```json
{"frames":[1,2,3],"pairs":[["Fringe.L","Face"],["Skirt.0","Skirt.1"],["Skirt.0","Skirt.0"]]}
```

[Contact check](../scripts/contact_check.py) compares evaluated world triangles. Specify the approved neutral frame. Inspect reported triangle pairs for overlaps, intended joins and intersections. Same-object pairs skip triangles sharing vertices. Zero intersections cannot rule out containment. Repeat on LODs and the static export.

## 09 · Directional anime face shading

Use [face-light.glsl](../assets/face-light.glsl) in a WebGL2 fragment shader. Load the snippet as text ahead of main. Supply linear albedo, linear shadow tint and rim, a normalized view-space normal and direction toward the eye. Transform the world direction toward the light through the inverse unit head rotation into +X right, +Y up, +Z forward. Account for Blender axes on import. Keep light and face in that same frame.

Paint an unlit data texture with Three.js NoColorSpace. R/G store the largest normalized azimuth still lit for negative/positive lateral light. Paint larger values where light should persist through the turn. Match the two channels near the nose. B controls fringe occlusion and A permits rim. Start with softness 0.01 and fringeStrength 0.5. Tune around the eye sockets with outlines and bloom disabled. The shader filters the threshold using screen derivatives, blends overhead illumination across the pole and attenuates the shadow-side rim with a mask. Tone-map and encode once downstream. Test left, right, front, top and back plus rotating the head independently. If an overhead shadow sticks to moving bangs, update the occlusion input or replace it with a projected fringe mask. Do not treat a fixed texture as dynamic occlusion.

## 10 · LOD geometry and preview

For reduction trials use [LOD study](../scripts/lod_study.py) on a saved copy. Example input for the synthetic study is `{"parts":["HeadProxy","Lid","Torso","Skirt.0"],"keep":["Torso"],"ratios":[0.55,0.25]}`.

```powershell
& $b -b --factory-startup --disable-autoexec study.blend --python-exit-code 11 -P "$s/lod_study.py" -- lod.json variants.blend
```

The script creates hidden collections in a new file. It uses reversible collapse modifiers before armature deformation, leaves protected parts, morphs and complex stacks unreduced, and prints evaluated counts. Original parents and armature links remain shared. Isolate one collection at a time for review while keeping dependencies active. Inspect UV seams, material borders, weight sums, silhouette and clip extremes before any manual export. Never export the entire comparison scene. For facial morphs retopologize separately and transfer the approved expressions.

Use [screen LOD](../scripts/screen_lod.mjs) only on separately approved preview roots. First simplify copies and verify the part list and silhouette using [model and export checks](model-export.md). Configure thresholds at the first screen size where a visible defect appears. Test a turn and both zoom directions.

```js
const choose = screenLOD([closeRoot, playRoot, farRoot], [700, 180], 0.12);
// Each preview frame, after camera projection and character matrices update
const result = choose(camera, worldBounds, renderer.getDrawingBufferSize(size).y);
```

Use one world-space enclosing sphere for all levels including hair and props. Inspect the selected copy at several camera distances. The selector uses vertical projection scale, pixel height and sphere depth with hysteresis. It only toggles preview visibility. Keep all runtime changes outside this workflow.

## Reproduce isolated checks

Run [study tests](../scripts/check_studies.py) with Python, NumPy, Pillow and Blender, and [render tests](../scripts/check_render.mjs) with project Node dependencies, Three.js, playwright-core and Chrome. Use a new temporary folder.

```powershell
python -B "$s/check_studies.py" $b (Join-Path $env:TEMP ([guid]::NewGuid()))
node "$s/check_render.mjs"
```

The tests exercise synthetic input changes, one-point held-out fitting, insufficient angles, static geometry persistence, assembly and layered garment clearance, shader response and LOD transitions. They cannot establish likeness, art quality, real combat stability or FPS.
