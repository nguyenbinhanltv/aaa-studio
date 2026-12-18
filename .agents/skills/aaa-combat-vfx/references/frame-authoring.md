# Writing an effect as a function of the frame

Use this at steps 11–18 of the [workflow](workflow.md). The effect takes a clip frame and an outcome and draws exactly that frame. It keeps no simulation state.

This buys four things at once: the effect lines up with the target by construction, any frame can be captured again for review, hit-stop and slow motion need no special case, and a skipped frame cannot drop or repeat a layer. The [sample](../assets/effect.sample.mjs) shows the whole contract in about a hundred lines; `scripts/seek-check.mjs` tests it.

## Contract

```js
const fx = create(T, options)      // build geometry, materials and pools once
fx.seek(frame, { outcome, cancelAt })   // draw that clip frame; "hit", "miss", "cancel" or "block"
fx.root                             // one Group to attach
fx.frames, fx.fps, fx.markers       // length, clip frame rate, visual markers in frame order
fx.dispose()
```

- `seek` may be called with any frame in any order. Calling it twice with the same arguments gives the same picture.
- The host owns time. It passes the clip frame it is showing, including during hit-stop. A layer that must keep moving through hit-stop takes a second, real-time argument and still stays a pure function of both.
- An outcome is an argument, not a mode switched on earlier. Contact-only layers are multiplied by `outcome === "hit"`. A cancel fades every layer from `cancelAt`.

## Characters with their own toolbox

Some characters already draw every move as a function of the clip frame through a shared toolbox, with miss and cancel applied by the stage around it. Rin04 under `src/rin04/vfx/` is one. Write a new effect for such a character in that form, so step 21 is a one-line change. A character can have more than one form, such as hand-written move functions and data-driven layers: use the one the move's current effect has and name it in the brief. The rules of this page still hold: keys in frame numbers, no state carried between frames, particles in closed form. `seek-check.mjs` reads the `create` contract only. For a toolbox effect run the character's own VFX test instead and report that seek-check did not run.

## Key by frame number

Write every envelope against the frames in the [spec](effect-spec.md), with a few helpers.

| Helper | Shape | Typical use |
| --- | --- | --- |
| `smooth(a, b, f)` | 0 before a, 1 after b | growth, travel |
| `windowed(a, b, c, d, f)` | rise, hold, fall | a layer's whole life |
| `bell(c, w, f)` | bump at c | a flash, a peak of light |
| `kick(f - c, k)` | 1 at c, then decay | impact response |

Keep the numbers as frames in the source (`windowed(88, 101, 140, 164, f)`). Comparing with the target is then a matter of reading two frame counters. Convert to seconds only for physics inside a shader.

## Place by anchor, then by image point

1. Prefer a socket or a key point of the clip sampled at that frame: weapon base and tip, hand, ground centre, the target's frame.
2. For a layer with no anchor in the rig, take its image point from the target and cast it through the recorded camera onto the layer's depth constraint, using `pointOnPlane` from [reference matching](reference-matching.md). Do this once at authoring time or at cast time, and store a world or actor-space point. A layer that keeps following the camera is a screen layer and must be declared as one.
3. Store sizes in character heights and multiply by `unit.H`.

## Particles without simulation

- Author every particle up front with a seeded generator: birth frame, start point, velocity, life, size, colour.
- Compute position in the vertex shader in closed form: start + velocity × age, gravity as ½gt², drag as `(1 − e^(−kt)) / k`, one ground bounce by solving for the landing time. Cull with `age < 0 || age >= life`.
- Sort rows by birth frame. The live set at frame f is then a contiguous range: set the draw range, or bin rows per frame and upload only the visible ones.
- Use one generated noise texture for all turbulence, flicker and erosion.

Trails are the exception worth naming: a ribbon that follows a weapon is a function of the clip's sampled socket path over the last n frames. Sample the path from the clip data at the frames you need. Do not accumulate it from previous calls.

## Light and warm-up

- Pass a small fixed array of effect lights as uniforms and set them in `seek`. Reset all of them at the start of each call.
- Compile programs by seeking to the hero frame and rendering once into a small target behind the loading screen, then seek back to 0.
- Build everything in `create`. `seek` allocates nothing.

## Checks before step 19

- `node scripts/seek-check.mjs <module>` passes: revisiting a frame restores the same state, every matrix and uniform is finite, markers are in order, `dispose` leaves nothing attached.
- Step with the review keys through every accent in both directions.
- Seek to the hero frame from a cold start and compare with the same frame reached by playing.
- Run each outcome at the same frames: hit, miss, cancel before contact, cancel after contact.
