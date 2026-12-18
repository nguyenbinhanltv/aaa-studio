# Color and bloom across changing backgrounds

Use when a magical stroke disappears against sky, turns white in a crowd or washes over the face. Decide which contour must survive, where the hue should be visible and which nearby feature must remain readable. Inspect the same pose over light and dark backgrounds before tuning glow.

## What transfers from production

- [Kuro Games on WuWa](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves) describes curves controlling character brightness through the day and artistic control over sky colors. Test foreground and environment together across lighting transitions.
- [4Gamer's report on miHoYo's GDC 2021 talk](https://ddo.4gamer.net/games/486/G048621/20210724002/) describes authored face-shadow masks for different light directions and separate rendering paths for Genshin characters and backgrounds. Treat the face as a protected area when composing effects. This evidence concerns character lighting. It does not establish a combat shader or require a new render pass.
- [Riot on VALORANT shaders](https://www.riotgames.com/en/news/valorant-shaders-and-gameplay-clarity) describes independent adjustment of highlights, midtones, shadows and their transitions. Transfer that control to a painted effect by separating line width, pigmented area and radiance.
- [Real Time VFX artist discussion](https://realtimevfx.com/t/diving-into-color-tips-tricks-i-use-for-using-color/16220) proposes a saturated darker perimeter with a brighter interior over bright terrain. Test this against additive blending with the same source pixels. A dark surround may make a delicate healing effect look heavy.

## Paint the value structure

For an original tide spell, draw a translucent blue-green crest with a narrow pearl highlight. Let one long contour describe the direction and break the opposite edge into short hooks. Leave a gap where the weapon passes the face. Reserve the pearl for the moving tip. Keep the turquoise band broad enough to survive a reduced viewport. If the result reads as a white tube, first disconnect portions of the highlight and expose the colored band.

1. Paint a silhouette mask, a body mask inside it and discontinuous highlights inside the body. Preview each channel separately. Treat masks as data. Convert color art from its declared color space into linear working values. See [Three.js color management](https://threejs.org/manual/en/color-management.html).
2. On light terrain, let the colored perimeter remove some background energy. On dark terrain, judge the body and highlight first. Avoid a black outline surrounding every spark. A shared contour around the main shape keeps fragments subordinate.
3. Add bloom last. Lower the emitting area if multiple intersections turn white. If neighboring scenery blooms too, isolate contribution in a test before proposing a production pass. A global threshold selects brightness across the frame, including unrelated highlights.
4. Keep environment lighting, character materials and exposure unchanged during comparisons. For approved adaptive variants, interpolate local effect parameters with an existing continuous lighting signal. Check transitions in both directions. Flicker when crossing a doorway is a reason to revert to a fixed palette.

## Controlled shader test

This original WebGL2 fragment body substitutes straight UV bands for art to isolate blending. Use a transparent Three.js ShaderMaterial, depthWrite false, premultipliedAlpha true, UV varying vUv and NormalBlending. For the control change only blending to AdditiveBlending. With premultiplied output, normal blending retains a fraction (1 − a) of the background. Additive retains all of it. Multiplying RGB by alpha again weakens the perimeter. This example emits linear HDR to an intermediate target.

~~~glsl
float d = abs(vUv.x - 0.5);
float rim = 1.0 - smoothstep(0.105, 0.11, d);
float body = 1.0 - smoothstep(0.070, 0.075, d);
float core = 1.0 - smoothstep(0.012, 0.016, d);
vec3 pigment = mix(vec3(0.012, 0.038, 0.095),
                   vec3(0.025, 0.52, 0.66), body);
float a = 0.86 * rim;
vec3 radiance = core * vec3(1.6, 2.4, 2.5);
gl_FragColor = vec4(a * (pigment + radiance), a);
~~~

In a painted version replace rim, body and core with the mask channels. Keep RGB zero outside coverage. For a standalone direct-to-screen shader handle display conversion according to the host. In the test chain [UnrealBloomPass](https://threejs.org/docs/pages/UnrealBloomPass.html) preceded [OutputPass](https://threejs.org/docs/pages/OutputPass.html), which handled tone mapping and display conversion once.

### Measured example

Isolated Three.js r180 WebGL render in headless Chrome, full-screen plane, 256 × 128, pixel ratio 1, ACESFilmicToneMapping, exposure 1. Neutral linear RGB backgrounds 0.02 and 0.80. EffectComposer with RenderPass, optional UnrealBloomPass at threshold 1 and radius 0.3, then OutputPass. Read pixels after display conversion. Each cell gives signed rim minus background luma at x=150 and x=40 on row 64. Compute Y′ = (0.2126 R′ + 0.7152 G′ + 0.0722 B′) / 255 from display bytes. Negative means a darker rim. These are display differences, not physical luminance, perceptual thresholds or GPU timing.

| Background | Blend | Bloom off | Strength 0.18 | Strength 0.55 |
| --- | --- | ---: | ---: | ---: |
| Light | Additive | +0.004 | +0.018 | +0.054 |
| Light | Normal premultiplied | −0.426 | −0.390 | −0.199 |
| Dark | Additive | +0.117 | +0.153 | +0.319 |
| Dark | Normal premultiplied | +0.049 | +0.095 | +0.295 |

For this strip, prefer the premultiplied perimeter on bright terrain. At strength 0.55 bloom erased roughly half its dark separation compared with 0.18. On dark terrain the additive rim was brighter at each setting. More apparent rim contrast can also come from spill. In the dark premultiplied test the distant background sample itself rose from 0.078 without bloom to 0.242 at 0.55. Check a protected feature against a clean frame before accepting the stronger setting. This simple strip cannot predict artist preference, animated readability or behavior at another resolution.

## Diagnose the first lost feature

| Observation | Controlled test | Next decision |
| --- | --- | --- |
| Sky eats the outline | Disable bloom and compare identical pigment under both blends | If only additive fails, use a local premultiplied perimeter on the main shape |
| Hue turns white in a combo | Render one and then several overlapping strokes with bloom off | If the single stroke works, retire overlapping cores or reduce shared coverage before changing hue |
| Face becomes flat | Compare clean, pigment only, emission without bloom and full effect | If pigment hides the eyes, reshape the gap. If only bloom does, move or narrow the emitting tip |
| Deep blue barely blooms | Compare pre-bloom luminance of equal-peak blue and green swatches | Test a small lighter accent while preserving the blue body. Avoid globally lowering the threshold without checking scenery |
| Fine trim flickers | Pause time and move the camera, then hold the camera and advance time | For distance loss simplify the contour or improve filtering. For temporal loss inspect animated thresholds and changing exposure |

Review a dark interior, pale sky, similarly colored foliage and a moving day-to-night transition. Include reduced resolution, crowded casts and bloom disabled. Record which edge survives at speed, whether the character's expression and hostile warning remain legible, and the weakest setting that meets those goals. For research alone label unrendered cases as proposed.
