# P0 · Readable attacks

Sources identify the underlying technique or precedent. The implementation choices and tests are proposed exercises for Three.js. Work in linear color, distinguish color textures from data masks and apply the display transform once.

## 01 · Stylized shader

[Three.js ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial)

Start with a solid silhouette. Split a normalized intensity field into a dark backing, colored body and narrow luminous core. Use smooth thresholds with a minimum derivative width in the fragment shader. Keep phase and intensity as uniforms. Use a shared shader program with per-instance attributes for simultaneous casts.

**Check.** Disable bloom and inspect on white, charcoal and busy backgrounds. If the shape vanishes, restore value separation before adding brightness.

## 02 · UV scrolling

[Unity tiling and offset](https://docs.unity3d.com/ja/Packages/com.unity.shadergraph%4010.0/manual/Tiling-And-Offset-Node.html)

Use UV × tiling + velocity × effect age. For a repeating map let the sampler wrap and bound the uniform offset periodically. Avoid per-fragment fract before implicit mip selection. Keep speed in cycles per second and orient U along travel.

**Check.** Compare direction on mirrored UVs and inspect seams under minification. Freeze the effect clock to test hitstop.

## 03 · UV distortion

[Catlike Coding flow maps](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/)

Decode signed RG from a linear data texture. Offset a second UV set by flow × phase × amplitude. For continuous flow crossfade two samples half a cycle apart with triangular weights. Mask displacement at fixed attachment edges.

**Check.** Pause at both wrap points. Reduce the offset or replace the second lookup with a scrolling normal when the field stretches.

## 04 · Dissolve

[Shader Learn edge construction](https://www.shader-learn.com/guides/dissolve-burning-edge)

For noise n and threshold t, form d=n−t. Keep positive d with an antialiased step and isolate the surviving edge where d is between zero and width. Animate slightly outside the noise range for clean endpoints. Apply the same discard in depth and shadow variants when relevant.

**Check.** Inspect both endpoints and back faces. Restore original visibility and material parameters on interruption. Check for ghost shadows.

## 05 · Fresnel rim

[Unity Fresnel node](https://docs.unity3d.com/ja/Packages/com.unity.shadergraph%4010.0/manual/Fresnel-Effect-Node.html)

Use pow(1−clamp(dot(N,V),0,1),p) with normalized vectors in one space and positive p. Transform normals correctly under nonuniform scale. For a two-sided shell choose an explicit backface policy. Multiply by a local energy mask.

**Check.** Orbit the camera. A fully glowing rear face often signals a flipped normal. Tighten the rim before raising intensity.

## 06 · Gradient mapping

[Unity Sample Gradient](https://docs.unity3d.com/ja/Packages/com.unity.shadergraph%4010.0/manual/Sample-Gradient-Node.html)

Map a scalar field to a one-dimensional ramp. Reserve separate controls for ramp coordinate, coverage and HDR gain. For an atlas sample texel centers inside the selected row. Decode authored color once, leaving masks linear.

**Check.** Inspect a grayscale ramp for banding and palette leakage. A small analytic two-stop mix is sufficient for distant effects.

## 07 · Noise and fBm

[The Book of Shaders](https://thebookofshaders.com/13/)

Sum weighted octaves in object space for attached energy and world space for lingering haze. Normalize by total amplitude for stable dissolve thresholds. Drop octaves above the pixel footprint or bake a tileable noise atlas.

**Check.** Orbit, pause and change resolution. Look for crawling and threshold changes at LOD switches. Do not reseed every frame.

## 08 · Mesh slash

[Real Time VFX artist workflow](https://realtimevfx.com/t/tutorial-for-creating-non-destructive-attack-swipe-meshes-in-maya-maya/11561?u=soraskyfly)

Author an open crescent strip with U along the sweep and V across thickness. Taper ends with vertex color. Move a reveal window along U, let its back edge erode and align the local plane with the authored cut. Reserve this shape for designed arcs.

**Check.** Overlay the actual weapon path from two angles. Use a tracked ribbon when the crescent visibly diverges from the blade.

## 09 · Ribbon trail

[Epic trail attachment points](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine?lang=en-US)

Store base, tip and time after posing in a bounded ring. Join adjacent pairs with consistent winding. Use accumulated distance for UV length and age for fade. Resample the pose on fast rotation. Split on discontinuity, teleport, cancellation or weapon swap.

**Check.** Freeze during hitstop to detect duplicated segments. Check reverse swings and rapid camera turns. Avoid bridging a missing socket to world origin.

## 10 · Flipbook animation

[Unity Flipbook node](https://docs.unity3d.com/cn/Packages/com.unity.shadergraph%4010.5/manual/Flipbook-Node.html)

For N valid tiles choose min(N−1,floor(clamp(phase,0,1)×N)). Compute column by modulo and row by integer division. Handle vertical origin once. Extrude gutters for filtering and mip levels. Blend adjacent frames only when the art tolerates it.

**Check.** Test partial last rows, first and last frames and small screen size. Prefer hard cuts for ink accents and impact drawings.

## 11 · Particle system

[Three.js PointsMaterial](https://threejs.org/docs/pages/PointsMaterial.html)

Separate continuous rate from discrete bursts. Accumulate fractional births from elapsed seconds, sample a seeded distribution and store age and lifetime in fixed capacity buffers. Use points for small sparks and instanced quads for stretched or large sprites.

**Check.** Compare counts over equal time at different FPS. Test hardware point-size caps and pool exhaustion. Drop distant decoration first.

## 12 · Animation event sync

[Epic animation notifies](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-notifies-in-unreal-engine)

Use one playback ID and monotonically increasing loop index. Fire zero markers on entry, consume markers in (previous,current] in order and split loops. Sample posed anchors after world transforms. Queue confirmed contact by hit ID, target and action instance. Preview seeking rebuilds visuals without gameplay side effects.

**Check.** Test skipped markers, reverse seeking, cancellation before contact and repeated holds. An event fired during a blend must belong to a live owner.

## 13 · Impact design

[Blizzard Diablo IV animated payloads](https://news.blizzard.com/en-us/article/23746639/diablo-iv-quarterly-updatedecember-2021)

Obtain confirmed point, surface normal, relative velocity and material. Place a short core at contact, align a fan to outgoing impulse and move debris into world space. Distinguish shield deflect, flesh, metal and ground. Share a cap across simultaneous hits.

**Check.** Miss retains travel but suppresses contact. Multi-target strikes need distinct positions. Verify the reaction is on the struck side even when the camera crosses the axis.

## 14 · VFX timing

[Riot artist education](https://www.riotgames.com/en/artedu/visual-effects)

Plot separate curves for anticipation, travel, impact and residual energy. Tie release to animation phase, impact to confirmation and decay to an explicit clock. Keep the sharpest change near the decisive event. Offset secondary peaks so they do not obscure the next input cue.

**Check.** Review a muted normal-speed replay, then frame-step. Compare a shorter tail against the original with identical contact timing. Test cancellation at every phase.

## 15 · Visual hierarchy

[Riot clarity guidelines](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)

Rank immediate threats, player feedback and decoration for the current encounter. Use distinct silhouettes and motion as well as hue. Preserve negative space around faces, target and warning boundaries. Bind a damaging ring to gameplay radius and separate harmless fallout by value.

**Check.** Try grayscale, bright and dark arenas, overlapping actors and lowest LOD. Ask a reviewer to mark the dangerous area before showing the debug overlay.
