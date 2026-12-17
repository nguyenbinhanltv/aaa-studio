# Thin energy in motion

Use when diagonal sparks crawl, a seal flickers on zoom or a stopped attack leaves a false second strike. Identify what must remain precise (tip, warning boundary, impact) and what may stretch (wash, fringe, dust). Keep that distinction through every quality tier.

## Diagnose before filtering

| Controlled comparison | Likely cause | First correction |
| --- | --- | --- |
| Freeze the simulation. Offset the camera by quarter pixels. Edge intensity jumps. | Spatial undersampling | Inspect rasterized coverage and test the directional band below. |
| Lock the camera. Step time. A bright line skips across a gap while each still looks clean. | Motion undersampling | Measure travel during exposure and sweep only the secondary shape. |
| Turn off history. A duplicate vanishes after an occluder crosses the effect. | Invalid history | Check reprojection and reject stale samples. |
| Remove bloom. Silhouette stays correct but the halo beats in time with the gaps. | Unstable emissive coverage or threshold crossing | Filter the emission before bloom and compare the [color controls](color-bloom.md). |
| Turn the camera along the tangent. No fragments remain. | Geometry collapse or clipping | Return to [swept geometry](swept-ribbons.md). A fragment filter requires a rasterized surface. |

Test one variable at a time. Use actual render-target pixels, including the active viewport and resolution scale. A CSS pixel is an unreliable sampling unit. Keep camera jitter, exposure and output transform identical across variants.

## 1. Directional coverage for an oblique lip

The inexpensive [one-dimensional interval](swept-ribbons.md) uses the full projected span of a pixel and assumes uniform density along it. A diagonal line projects more pixel area near the middle of that span. For locally affine signed distance d, the two components of a uniform square pixel contribute independent uniform offsets of widths a and b, the absolute screen derivatives. Their sum has trapezoidal density, triangular when equal. Integrate its CDF at both edges of the band. This is an original application of the pixel-area reasoning in [NVIDIA's prefiltered lines](https://developer.nvidia.com/gpugems/gpugems2/part-iii-high-quality-rendering/chapter-22-fast-prefiltered-lines).

~~~glsl
float pixelCDF(float z, vec2 slope) {
  float a = max(max(slope.x, slope.y), 1e-6);
  float b = min(slope.x, slope.y);
  if (b < 1e-4*a) return clamp(0.5 + z/a, 0.0, 1.0);
  float edge = 0.5*(a+b);
  float r = abs(z);
  float u = max(0.0, edge-r);
  float tail = r <= 0.5*(a-b) ? 0.5-r/a : 0.5*u*u/(a*b);
  return z < 0.0 ? tail : 1.0-tail;
}
float pixelBand(float d, float h) {
  vec2 g = abs(vec2(dFdx(d), dFdy(d)));
  h = max(h, 0.0);
  return clamp(pixelCDF(h-d, g) - pixelCDF(-h-d, g), 0.0, 1.0);
}
~~~

Pass the signed transverse coordinate before abs or fract, and half-width in the same units. In a Three.js ShaderMaterial use highp and evaluate derivatives before discard or divergent control flow. The [GLSL ES derivative definition](https://docs.gl/el3/fwidth) explains why fwidth alone loses the split between the axes. Reuse the gradient for related bands when their offsets are locally constant. Apply coverage once to premultiplied RGB and alpha or directly to additive energy. Preserve rasterization padding beyond the drawn lip.

Use this for a narrow, visually important accent. Keep the cheaper interval for nearly axis-aligned strokes or soft interior pigment. The CDF adds arithmetic and conditional paths per covered fragment, with no texture reads. It assumes near-constant width and gradient across a pixel. Inspect sharp tips, discontinuous UVs and tight turns against supersampling. For an animated width that varies within a pixel, compare against separately filtered signed boundaries before relying on a center gradient.

## 2. Distinguish shape change from camera motion

Store previous positions for the **same material feature**. A newly tessellated vertex index can refer to another point. Use a persistent path ID, birth coordinate and rail side. For a moving seal use an unwrapped angular parameter. For a scrolling highlight include the previous phase. A static vertex can carry moving pigment.

Project previous and current deformed world positions with their own view-projection matrices. For a bottom-left UV convention, divide clip.xy by clip.w, map with 0.5 * ndc + 0.5 and subtract previous UV from current UV. Multiply by active target dimensions for pixel travel. Use unjittered matrices for artistic streak length. For history sampling follow the host jitter convention exactly once. A zoom changes projection even on a stationary seal. Reject behind-camera samples, clipped births and missing identities instead of dividing by tiny w. [GPU Gems on motion blur](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect) motivates the camera calculation. A deforming effect needs additional object correspondence.

## 3. Preserve the leading edge during fast motion

For a long straight feature, estimate normal travel D = abs(dot(pixelMotion, unitScreenNormal)) × shutterSeconds / frameSeconds. Measure endpoint travel separately since sliding along the tangent still moves a short tip. Ignore zero frame duration and split at cuts. A test shutter must stay within the available trajectory history.

- Under modest travel, try a small number of shutter samples at midpoint times (j+0.5)/N. For signed distance increasing in the screen normal direction, a past sample uses d + dot(pixelMotion, normal) × lookbackSeconds / frameSeconds in pixel units. Average by 1/N. Widen the geometry to include the past footprint. A larger sample count on an undersized quad cannot restore lost coverage.
- For rapid motion, build the secondary wash from the previous and current rails, subdividing with actual intermediate poses on bends. Cap the brightest leading line at the present position. If only endpoints exist and the trajectory is uncertain, shorten the wash. A wide continuous streak can falsely imply area damage.
- Clamp sampling to the active phase. Never sample future damage or pull a confirmed hit into anticipation. During a pose hold, keep a contact accent pinned. After cancellation retire the cue immediately and retain only permitted residue. For broad jumps compare a hand-shaped smear against many fragment evaluations.

## 4. Reject stale history on transparent layers

[Yang, Liu and Salvi's survey](https://onlinelibrary.wiley.com/doi/full/10.1111/cgf.14018) separates accumulation from history validation. [AMD's FSR2 documentation](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-temporal/) discusses reactive masks where alpha-blended particles lack reliable motion. [Three.js TAARenderPass](https://threejs.org/docs/pages/TAARenderPass.html) documents accumulation for a still scene. Do not assume that pass follows moving translucent strands.

When no trustworthy motion or depth exists, first compare compositing the crisp cue after the host temporal resolve in a compatible linear stage, before final output conversion. Preserve occlusion against the current camera and align depth sampling with the host jitter. If the host has no suitable insertion point, request its supported transparency path or use spatial filtering. Avoid adding full-frame history solely to repair one narrow line.

For an existing temporal pipeline, reproject to previous UV, reject invalid IDs, out-of-view samples, disocclusion, camera cuts and reset events. Compare expected previous depth with sampled previous depth in matching units. Clear stale coverage on both the old and new silhouettes of disappearing particles. A reactive mask confined to the new silhouette can leave the old tip visible. For valid history, a proposed weight is exp(−deltaSeconds/tau) × (1−reactivity), with tau positive and reactivity clamped to [0,1]. Mix current toward validated history in linear space. Set weight zero for the first confirmed impact and expired threat. Reinitialize on incompatible viewport or resolution changes. Use separate read and write targets. Two RGBA16F histories at 1920 × 1080 alone consume about 31.6 MiB before depth or motion. Verify floating-point renderability and filtering on the target device.

Epic's localized guidance is one source in multiple languages. See [Japanese convergence notes](https://dev.epicgames.com/documentation/ja-jp/unreal-engine/temporal-super-resolution-in-unreal-engine), [Chinese depth and velocity discussion](https://dev.epicgames.com/documentation/zh-cn/unreal-engine/temporal-super-resolution-in-unreal-engine) and [Korean intermediate-buffer inspection](https://dev.epicgames.com/documentation/ko-kr/unreal-engine/temporal-super-resolution-in-unreal-engine). Transfer the diagnostic approach. Record current, reprojected, rejected and resolved views at the same tick. These are proposed host integrations, not claims of Three.js feature parity.

## Original exercise — Needle eclipse

A narrow silver edge rotates on a broken indigo seal while the camera pushes in. The gap indicates the launch direction. At release leave one short tapered wash behind the departing needle and preserve a clear wedge in front. At contact reserve the first bright notch for the current instant. Sweep the wash alone. Cross a pillar, cancel mid-turn and replay a miss. If the gap closes, shorten the wash. If a second notch survives, inspect history rejection. On a constrained tier drop the trailing filaments before erasing the gap.

Reference candidates include the [WuWa Hsin showcase](https://www.youtube.com/watch?v=CXiEM43zR6M) and [Genshin Clorinde demo](https://www.youtube.com/watch?v=ua6Mo672HrU). Only listings were accessible. No game frames, timings or internal algorithms were measured. With accessible footage follow [reference matching](reference-matching.md) and exclude edited cuts from motion estimates.

## Isolated evidence and limits

Three.js r180, headless Chrome WebGL2, 96 × 64 RGBA8, no history or bloom. A synthetic shader compared hard threshold, the previous fwidth interval and the CDF against 16 × 16 centered subpixel samples per boundary pixel for 24 frames per case. Coordinates p are pixels from image center, f runs from 0 through 23, half-width is 0.29 in field units.

- Diagonal field = dot(p, (0.6, 0.8)) − 1.31(f−12).
- Deforming loop field = length(p)/(1+0.024f) − 14 − 2 sin(3 atan2(p.y,p.x)+0.24f). This models apparent zoom analytically. It is not a camera capture.

Spatial error is the sum of absolute coverage differences divided by total reference coverage. Change error sums absolute frame-to-frame changes of the signed residual over the same denominator. Lower is better. Neither is a perceptual quality percentage.

| Case and metric | Hard | Interval | CDF |
| --- | ---: | ---: | ---: |
| Diagonal spatial | 0.817 | 0.371 | 0.011 |
| Diagonal change | 1.490 | 0.542 | 0.019 |
| Loop spatial | 0.683 | 0.204 | 0.014 |
| Loop change | 0.885 | 0.266 | 0.019 |

A separate CPU experiment integrated a 0.58-pixel axis-aligned band across 32 subpixel offsets against 512 shutter midpoints. At 1, 4 and 12 pixels of travel, four midpoint samples gave normalized absolute errors of 0.015, 0.066 and 1.075. Eight gave 0.004, 0.013 and 0.420. Increasing samples alone was a poor trade at the longest travel in this test. No GPU cost, battle readability or history implementation was validated.

Next open question — when two translucent trails cross a moving opaque silhouette, how much ghosting remains after a current-only mask versus a mask covering both footprints? Compare at matched exposure and measure missing highlights alongside ghost duration before recommending a host strategy.
