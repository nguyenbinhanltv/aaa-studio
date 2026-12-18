# Local portrait tools

[Upstream tools and presets](https://github.com/ycwdjb599-hub/anime-character-studio/tree/3aa91990d03097249467a0c4fd301e08d36badee/skills/anime-character-studio) run from a separate checkout. The inspected revision has no top-level license file. Keep the upstream files separate from project deliverables. Vesper's [camera check](../scripts/orbit_check.py) also works independently.

## Prepare

PowerShell from the project root. Use a fresh absolute work directory for each run. Only the first clone requires network access. Keep the checkout clean, inspect any changes before execution and stop on a revision mismatch. Use Python 3.10+, Blender with NumPy, FFmpeg and ffprobe. Override BLENDER_BIN, FFMPEG_BIN or FFPROBE_BIN in the current session for custom installations.

```powershell
$rev = '3aa91990d03097249467a0c4fd301e08d36badee'
$repo = "$HOME/.cache/vesper/acs-$rev"
if (!(Test-Path -LiteralPath $repo)) {
  git clone --no-checkout https://github.com/ycwdjb599-hub/anime-character-studio.git $repo
  if ($LASTEXITCODE) { throw 'Clone failed' }
  git -C $repo checkout --detach $rev
  if ($LASTEXITCODE) { throw 'Checkout failed' }
}
if ((git -C $repo rev-parse HEAD) -ne $rev -or (git -C $repo status --porcelain)) { throw 'Verify portrait tools' }
$acs = "$repo/skills/anime-character-studio"
$bin = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$run = Join-Path $env:TEMP ("portrait-" + [guid]::NewGuid())
python "$acs/scripts/studio.py" doctor
# Optional isolated regression test
python "$repo/tests/smoke.py"
```

Use only the requested operations below. Stop on nonzero exit. Keep final editable work in the assigned character folder. Never enable embedded auto-execution on an unknown file.

## Sample or compare

```powershell
python "$acs/scripts/studio.py" sample "input/turn.mp4" "$run/picks" -n 25
python "$acs/scripts/studio.py" compare "input/aligned.png" "renders/matched.png" "$run/pair"
```

Review sheet.jpg then full frames. Fill views.csv using the [evidence procedure](portrait-fit.md). Sample more densely near occlusion changes. Compare only matched camera and crop. Inspect compare.html and signed offsets in rows.csv. The scan estimates the outer envelope against each margin on a padded 512-square image. Blank margins, consistent opaque backgrounds and unclipped hair matter. Test threshold sensitivity. Ignore unreliable rows and manually inspect the eyes, crown and internal shapes.

## Optional parametric study

Start in an empty Blender process only. Choose indigo for tied hair and ornaments or copper for a short bob as a pipeline test. For character work edit a separate JSON copy. Use the midpoint between eye centers as origin and half face width at eye level as unit. X goes right, Z up, front toward −Y. Divide measurements by that unit. Use half the center spacing for eye_gap, half aperture width for eye_half, pupil-area iris radius for iris and a negative lip_z. Set width_mm from scale evidence. Fit jaw and chin separately from height and depth. Derive nose relief from profile. Choose knot, double, bob, cap or none and position ornament centers and stroke paths in model coordinates. Inspect penetration after resizing.

```powershell
$model = "$run/study.blend"
& $bin -b --factory-startup --disable-autoexec --python-exit-code 11 -P "$acs/scripts/portrait.py" -- $model --profile "$acs/assets/copper.json"
```

The generator uses numeric sections and local facial relief, painted mesh colors, layered eyes, tapered strokes and a two-bone bust. It cannot estimate identity automatically. The embedded Design.json records starting settings. Editing that text alone does not rebuild geometry. Test float controls Blink.L, Blink.R, Smile, Talk, Gaze and LookUp on Portrait Controls. For imported models use existing controls instead.

## Verify in fresh processes

```powershell
& $bin -b --factory-startup --disable-autoexec $model --python-exit-code 11 -P "$acs/scripts/review.py" -- "$run/check" --tilt --expressions
& $bin -b --factory-startup --disable-autoexec $model --python-exit-code 11 -P "$acs/scripts/review.py" -- "$run/orbit" --only-orbit --orbit 192 --size 640 --samples 8
python "$acs/scripts/studio.py" viewer "$run/orbit" "$run/view" --fps 24 --movie
& $bin -b --factory-startup --disable-autoexec $model --python-exit-code 11 -P .agents/skills/vesper-character-vfx/scripts/orbit_check.py -- --mesh Face --center 0 0 0
```

- For another model, omit --expressions and provide --center X Y Z and --span S in world units to both review calls. Use --offset for a different front, --frame for a fixed pose, or --audit-only for dependency inspection. Check review.json for invalid drivers and unpacked paths. Confirm external paths resolve. Diagnostic orthographic Cycles output may differ from production shaders. Verify actual lighting and exported runtime separately.
- The orbit example produces eight seconds at 24 fps. Viewer and movie play rendered frames. Verify continuity separately from pose animation.
- For orbit_check replace Face and origin with the actual mesh names and head pivot. Use a static unparented active camera, horizontally offset, and fixed pose. The check rotates around world Z, compares evaluated world vertices by index and object matrices with the initial state, then restores the camera in memory. It saves nothing. The default 1e-5 tolerance applies to scene-unit distances and matrix elements. Inspect each deviation for vertex reordering, adaptive modifiers or deliberate corrections before editing. Test intentional correctives disabled first. A clean check only covers sampled geometry at the current frame.
