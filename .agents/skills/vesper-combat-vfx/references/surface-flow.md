# Energy on curved and moving surfaces

Use when an infusion slides off a sword, a shield shows a vertical cut, a coil pulses at its loop point or energy crawls backwards. Identify the single motion the player must interpret. Give gameplay timing and decorative circulation separate controls.

## What transfers from production

- [Kuro Games on Wuthering Waves](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-US) describes spiral absorption and shared material control for Echo states. Transfer the idea of one recognizable direction across layers. No UV implementation is specified.
- [Genshin Impact version 2.6](https://genshin.hoyoverse.com/en/news/detail/104226) describes Ayato's fast Hydro attacks during a state and falling blades within an area. This is gameplay evidence. Use it to distinguish an infusion attached to a moving weapon from a field emitting independently in world space.
- [Alex Vlachos, Valve water flow presentation, slides 22–38](https://cdn.cloudflare.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf#page=23) explains short distortion intervals, overlapping phases and noise for reducing repetition and pulsing. [Catlike Coding](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/) derives the triangular weights. Apply the technique to animated pigment where a continuous impression matters more than following one identifiable mark.
- [Soenke Seidel's combat VFX breakdown](https://80.lv/articles/creating-stylized-combat-vfx-in-the-zelda-style) describes reusing a flow and dissolve shader for a brief drawn flash. His interpretation of another game's clouds is a hypothesis. Use his own effect as the production example.

## Assign a coordinate frame

| Layer | Coordinate and clock | Diagnostic |
| --- | --- | --- |
| Blade engraving | Rest UV or bind-space coordinate, held through deformation | With time frozen, an engraved notch stays on the same vertex neighborhood during a swing |
| Single charge front | Arc length from guard to tip along the authored rail, driven by the approved phase | Crosses each landmark once even when playback speed changes |
| Circulating pigment | Periodic surface coordinate, integrated signed phase | Keeps moving during a sustained state only if the chosen clock advances |
| Detached spark | World position and velocity at release | Stops following the hand when the caster reverses direction |
| Ground field | Fixed cast transform or explicit moving owner | Turning the character does not rotate an already committed world field |

First paint a stationary dot and a moving stripe. Move only the object, then only the camera, then only the shader clock. A sliding dot indicates an anchor or projection error. A stable dot with uneven stripe speed suggests UV stretch. Fix the first failed test before adding detail.

## Control speed and direction

For a blade with nonuniform UVs, store accumulated physical distance s along the centerline on each pair of edge vertices. Use (s − frontDistance) / bandWidth for a single pulse. A symmetric mask such as 1 − smoothstep(0, 1, abs(offset)) peaks at contact with the front. Gate it on the active phase. Leave the charge cleared after cancellation. Avoid wrapping the front with fract since that invents another pass.

For a cylindrical sleeve with U around the circumference and V along its axis, decide between equal angular speed and equal linear speed. For radius r and tangential speed v, turns per second = v / (2πr). At 1 unit/s, radii 0.10 and 0.20 need about 1.59 and 0.80 turns/s. A rigid crest spanning both rings should instead share angular speed to avoid shearing. Near a tip, taper the circulating layer away before the radius collapses. For a sphere, hide a UV pole under a quiet cap or change the mapping there. A periodic U alone cannot repair collapsed triangles.

When speed varies, integrate rate over the approved delta or sample an authored integrated curve for deterministic seeking. Multiplying absolute time by a changing speed produces phase jumps. A field lookup at uv − velocity × time moves a feature toward positive velocity. Check the sign with one stripe and repeat on mirrored islands.

## Two-phase procedural pigment

This original fragment helper uses [Three.js ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial.html) and needs no texture. Pass UV, accumulated cycles and local UV displacement per cycle. Start with travel = vec2(0.115, 0.18) as a test input. Use the result for interior pigment and keep the structural edge independently masked.

~~~glsl
const float TAU_FX = 6.28318530718;
float fleck(vec2 q) {
  float a = TAU_FX * (3.0*q.x - 1.6*q.y);
  float b = TAU_FX * (7.0*q.x + 2.3*q.y);
  return smoothstep(-0.25, 0.88, sin(a) + 0.32*cos(b));
}
float spiral(vec2 uv, float cycles, vec2 travel) {
  float angle = TAU_FX * uv.x;
  float jitter = 0.08*sin(angle + 3.0*uv.y);
  vec2 field = travel * (0.8 + 0.2*cos(2.0*angle - uv.y));
  float p = fract(cycles + jitter);
  float q = fract(p + 0.5);
  float w = 1.0 - abs(2.0*p - 1.0);
  float a = fleck(uv - field*(p - 0.5));
  float b = fleck(uv - field*(q - 0.5));
  return mix(b, a, w);
}
~~~

At p=0 the first sample resets with weight zero. At p=0.5 the other sample resets while the first has weight one. The centered offset bounds deformation. Integer U frequencies keep both ends of the cylinder aligned. The jitter and velocity field must also agree at the seam. The resulting pattern repeats each cycle. A distinct glyph will crossfade into a duplicate, so use a single moving coordinate for symbols or an arrival cue. For a constant direction without distortion a plain periodic translation is cheaper and preserves identity.

**Texture variant.** Store signed directions in RG, decode with 2 × RG − 1 and preserve magnitude when it represents speed. Use [Three.js Texture](https://threejs.org/docs/pages/Texture.html) with NoColorSpace for vector data. Check neutral texels after quantization. In unsigned 8-bit, 128 decodes to approximately +0.00392. Apply a small documented dead zone if a stationary region creeps. Avoid normalizing tiny vectors. Repeat only along authored tileable axes. A clamped blade end needs a taper or padded border. For a custom uniform sampler, apply the intended UV transform explicitly. When sampling a repeating texture, let sampler wrapping handle unbounded UVs. A manual fract before implicit mip selection can cause a derivative discontinuity. Test the seam at several distances.

## Worked study — Kiln spiral

A staff stores energy in a tapered ceramic collar. The player should read charge direction and know when the tip is ready.

1. Keep one dark break aligned with the guard. Raise a single ivory front along measured length. Leave the tip dim until the approved ready marker.
2. Put a broken turquoise double helix behind the front. Use the helper on the interior only. Narrow the high-value area as the helix approaches the tip. Keep the opening aligned when the staff rotates.
3. On release, stop the front. Let the inner wash erode toward the guard while a detached stroke leaves the tip. For a miss retain the launch, suppress the contact burst. For a cancel clear the ready mark and stop pending release emissions.
4. Freeze the weapon just before readiness and disable pigment. If charge direction becomes unreadable, restore the single front before touching bloom. If the tip appears ready early, reduce the leading highlight or shorten the luminous band. Orbit behind the staff to inspect the longitudinal seam.

## Evidence and limits

An isolated Three.js r180 WebGL test in headless Chrome compared 256 × 32 grayscale samples on a UV plane at cycles 0, 0.13, 0.49, 0.5, 0.93 and 0.9999. Maximum 8-bit differences were 1 for U versus U+1, 0 for a full time cycle and 0 for zero travel across phases. Crossing 0.5 and 1.0 by ±0.00001 cycles changed samples by at most 1. A quarter-cycle comparison with nonzero travel changed some samples by 131, ruling out a constant result. This verifies numerical periodicity for the stated inputs. It does not verify an imported mesh, perceptual continuity, mip behavior or GPU performance.

For a real asset, inspect duplicate seam vertices, mirrored UV orientation, low-resolution filtering and a paused orbit. Compare one-phase translation and two-phase flow at equal coverage. Keep the simpler variant if the second sample adds no visible benefit. See [volume and contact](volume-contact.md) for view changes and [strike flow](strike-flow.md) for detached trails.
