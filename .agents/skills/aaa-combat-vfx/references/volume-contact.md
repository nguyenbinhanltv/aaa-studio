# Shape, parallax and soft contact in Three.js

Use when a vortex looks like a rotating decal, a shield turns opaque at grazing angles or mist cuts through scenery. First freeze the effect clock and orbit the camera. Then lock the camera and advance the effect. Separate view artifacts from authored motion before increasing detail.

## Production evidence and transfer

- [Kuro Games on Wuthering Waves](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes platform-specific tree representations and orienting billboards toward the light during shadow rendering. For VFX, identify which features may follow the viewer and which must stay fixed in world space. Check shadows separately for any shadow-casting proxy.
- [4Gamer's GDC report on Genshin Impact](https://www.4gamer.net/games/486/G048621/20210724002/) describes artists authoring cloud silhouettes and change keyframes before generating runtime data. Transfer this to three readable silhouette states for an ability. Test them without scrolling textures.
- [Guerrilla on Horizon Forbidden West and Burning Shores](https://blog.playstation.com/?p=377555) describes changing cloud representation as the viewer gained access to cloud interiors. Let the closest permitted camera position determine the need for interior structure.
- [Maxime Catel's tornado breakdown](https://80.lv/articles/creating-a-tornado-in-unity) uses shaped cylinders, blurred moving displacement and dissolving outer meshes around an exposed core. This is an artist's Unity study. The game sources above discuss environments. The combat construction below is an original proposal.

## Choose by what can be revealed

| Camera access | Start with | Check before adding cost |
| --- | --- | --- |
| Distant or fixed shot | A shaped ribbon with a few camera-facing flecks | Does a permitted side view collapse the entire silhouette? |
| Free orbit outside | Open, tapered mesh strips at different radii plus a visible interior | Can the back curl move behind the front lip without disappearing or becoming a solid disc? |
| Camera can cross the boundary | Test a near-camera fade for decorative shells and independent inner wisps | Can a player inside still see the exit, attack direction and warning perimeter? |
| A continuous interior is essential | Evaluate a bounded density field with depth-limited integration | Compare against sparse meshes at the same projected size. Measure GPU cost on target hardware before choosing. |

A real volume is useful when the path through the medium changes the image materially. A thin blade trail can stay a swept surface from every angle. Keep ground danger boundaries independent of decorative transparency.

## Worked study — Wind chime

A gust winds up from the floor and breaks into crescent-shaped gusts. Use the approved ground center, up axis and heading. Align the local Y axis with the intended vortex axis. Retain the host's radius and active interval.

1. **Gather.** Draw a squat asymmetric cup. Leave a broad opening toward the intended discharge, fixed in the caster's initial heading. One thin inner thread rises through the opening. Keep the base at the ground center.
2. **Lift.** Narrow the waist and lean the mouth into the release direction. Put a long uninterrupted highlight on one lip. Break the rear band into shorter hooks. Let the inner thread lead the outer wash in height. Test with solid unlit colors before adding noise.
3. **Release.** Open the upper lip first. Detach the hooks with tangential velocity in world space. Let the base lose density last unless a new attack requires a clear lane. Cancel stops new emissions. The host ends the hazard independently.

For a procedural strip, let h run from root to mouth and u across an open angular sector. In local space use:

~~~glsl
float theta = startAngle + u * sweep + twist * h + phase;
float radius = mix(rootRadius, lipRadius, h*h)
             * (1.0 + 0.11*h*sin(3.0*theta - phase));
vec3 localPoint = vec3(radius*cos(theta) + lean*h*h,
                       height*h, radius*sin(theta));
~~~

Keep a fixed directional gap by holding geometry phase constant on the warning layer. Move pigment in UV space instead. For a rotating decorative sector, the derivative of the circular component gives tangent (-sin(theta), 0, cos(theta)) times signed angular speed and radius. Add axial drift separately. Transform directions without translation. For a deformed or moving parent, estimate launch velocity from successive world positions on the same material point. Reset history on teleports.

- Let the main curve survive with noise disabled. Put large shape changes in vertices, narrower ink breaks in the fragment shader and occasional accents in detached geometry.
- Choose angular subdivisions by silhouette error. For a locally circular arc of projected radius R pixels and allowable sagitta e, a starting bound is Δθ ≤ 2 acos(1 − e/R) for 0 < e < R. At R=180 and e=1 a 270° sector needs 23 intervals. Recheck the deformed tip and the steepest view. Expand [BufferGeometry bounds](https://threejs.org/docs/pages/BufferGeometry.html) to include displacement, since the CPU cannot see shader motion.
- For a thin open veil first test one visible side. For a visibly hollow shell compare separate back and front draws. [Three.js Material](https://threejs.org/docs/pages/Material.html) documents double-sided transparent rendering and forceSinglePass. A single pass can change overlapping surfaces. Depth testing against opaque objects and disabling transparent depth writes alone cannot resolve self-sorting.
- On a constrained tier remove small detached sparks and reduce covered screen area first. Retain the heading gap and outer boundary. Lowering triangle count alone does little for many full-screen blended layers.

## Soft contact with opaque scenery

[NVIDIA GPU Gems 3, chapter 23](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles) describes intersection fading and halos from reduced-resolution depth. Apply this to mist or smoke. Keep rigid spikes, weapon edges and gameplay markers on their own contact policy.

Render opaque depth into a [DepthTexture](https://threejs.org/docs/pages/DepthTexture.html) on a [RenderTarget](https://threejs.org/docs/pages/RenderTarget.html). Read that completed texture from a different draw target. Preserve opaque visibility by sharing compatible depth through a safe copy, or use explicit depth rejection. Never sample an attachment while drawing to that same framebuffer. Exclude the soft layer from the depth prepass.

The fragment helper assumes standard WebGL depth in [0,1], clear depth 1, NDC z in [−1,1], matching projections and a depth texture spanning the whole active view. Set uInvProjection from camera.projectionMatrixInverse after projection updates. In the vertex stage assign vViewZ from the final view-space position, including displacement. Set uFade in view-space distance units.

~~~glsl
uniform sampler2D uOpaqueDepth;
uniform mat4 uInvProjection;
uniform vec4 uViewport; // bottom-left x, y, physical width, height
uniform float uFade;
varying float vViewZ; // signed view-space z after vertex deformation
float softVisibility() {
  vec2 uv = (gl_FragCoord.xy - uViewport.xy) / uViewport.zw;
  float d = texture2D(uOpaqueDepth, uv).r;
  if (d >= 1.0) return 1.0;
  vec4 p = uInvProjection * vec4(2.0*uv - 1.0, 2.0*d - 1.0, 1.0);
  float gap = vViewZ - p.z/p.w;
  return smoothstep(0.0, max(uFade, 0.0001), gap);
}
~~~

For a particle at z=−5 and a wall at z=−5.25, gap is +0.25. With uFade=1 the visibility is 0.15625. A wall nearer the camera yields zero. For straight alpha multiply alpha by visibility. For premultiplied output multiply both RGB and alpha. For unattenuated additive emission explicitly scale emitted RGB. Avoid applying the same factor twice.

This measures separation along the view axis. It cannot locate the actual contact patch, measure distance to a sloped surface normal or replace collision queries. A transparent shield missing from opaque depth needs a separate representation if it must occlude. For reversed depth, logarithmic depth, packed RGBA, stereo subviews or depth atlases verify the matching decoder and UV mapping before reuse. Without sampleable depth keep normal hardware depth testing and taper the decorative geometry locally.

### Isolated numerical check

Three.js r180, WebGL in headless Chrome, 64 × 64 depth target and offset viewport in a separate 128 × 128 output. Perspective and orthographic cameras both produced 8-bit center samples [0, 0, 40, 127, 255, 255, 255] for gaps [−1, 0, 0.25, 0.5, 1, 2, clear], within one code value of expectation. This tests the fragment helper on planes. It does not measure artistic quality, GPU throughput, depth-edge behavior or the complete vortex.

## Isolate the failure

- **A halo follows the wall.** Check depth UV alignment and near/far conventions with a hard step. Compare full-resolution nearest depth against the reduced pass. If the silhouette alone fails, keep edges full resolution or refine near discontinuities.
- **The shell pops during orbit.** Freeze displacement, draw front and rear sectors in distinct colors and check winding, sorting and bounds. If the entire shape disappears near the screen edge, inspect displaced bounds first.
- **The core vanishes when the camera enters.** Hide outer layers one at a time. Fade only the nearest decorative surface and retest the exit cue. Check the near plane separately.
- **The skill floats on stairs.** Compare the base with surface samples around its circumference. Split at height discontinuities. Use the host footprint for the warning. Depth fading alone cannot fix misplaced geometry.

Record the first failing view, the changed variable and the result. For a real implementation compare a front, side, rear and elevated view plus a crossing if allowed. Repeat against a foreground pillar and a sloped floor with glow disabled. Use [reference matching](reference-matching.md) for camera constraints and [verification](verification.md) for measured runs.
