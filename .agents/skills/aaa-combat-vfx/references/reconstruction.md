# Reconstructing an editable effect

Use only the section for the active [workflow](workflow.md) step. These checks fit the existing decisions. They grant no approval. The observation and model-selection methods draw on GameFXAI's [Reverse FX Everything](https://github.com/GameFXAI/reverse-fx-everything/blob/b615af1ef1a72d7dfc0b47d64eee37f0f3ff7dd2/reverse-fx-everything/SKILL.md) and [field guide](https://github.com/GameFXAI/reverse-fx-everything/blob/b615af1ef1a72d7dfc0b47d64eee37f0f3ff7dd2/reverse-fx-everything/references/field-guide.md). Use the project's character and animation handoffs. No external skill installation, model creation or service call is implied.

## 00 · Define the match

Read the requested output and existing context before asking. For an editable skill in Three.js, plan one replayable cast with adjustable layers. A request to study a clip, extract a matte or add an existing preview to a gallery has a different finish line. If the distinction changes the work and the request is ambiguous, resolve it in the brief.

| Requested result | What the user should be able to do | Evidence to keep |
| --- | --- | --- |
| Matched preview | Compare at the same playback speed and framing | Source and output frame ranges, time map, any reused pixels |
| Compositing plates | Place layers on contrasting backgrounds | Straight or premultiplied alpha, blend operation, contaminated edges, deliberately opaque frames |
| Editable 2D effect | Change an anchor, radius or palette at runtime | Source and controls, behavior on resize, rule for scaling against viewport or world |
| Spatial effect | Recast elsewhere and inspect a new view | Source, emitter basis, depth interaction, side view and replay from a fixed seed |

Separate screen scale (pixels and normalized coverage), timing (presentation times and clip events) and measured world dimensions. A cropped screenshot supports visible proportions only. A single view leaves depth uncertain even when projected contours coincide. Keep approved kit distances and hit events authoritative. Do not promise exact hidden geometry or assign invented frame rates to image sequences.

## 02 · Locate changes

Watch the complete authorized take at speed. Identify cuts, retimes, independent movement and the frames immediately before and after each change. Check a second stationary landmark to distinguish pan from expansion. Inspect short events consecutively, then revisit their edges at native resolution. For a still, label motion and duration as hypotheses.

From the skill folder, with FFmpeg and Pillow, choose a new output file in the current effect's `_tmp`. The tool reads a local clip silently, labels frames in presentation order and prints JSON. It also works on the already aligned `compare.mp4` at 19.

```powershell
python -B scripts/frame_window.py source.mp4 _tmp/release.png --start 168 --count 15 --mark 172
```

Indices above are illustrative and zero-based. The mark is an observation of interest, never a hit inferred by the tool. Labels use source presentation seconds. Subtract the first chosen timestamp for local time. Keep the original frame index and timestamp for any constant-rate conversion. A trimmed file starts at its own frame zero. Record its original offset separately. Stop at a cut before estimating velocity. Use [camera calibration](reference-matching.md) only where a spatial constraint exists.

Record one row per observed change in `evidence.md` and connect it to the later layer table. Example with synthetic timings:

| Source frame / PTS | Visible feature and position | Competing explanation | Next discriminating observation |
| --- | --- | --- | --- |
| 40 / 0.667 s | Needle reaches floor at (614, 518) px | Beam crosses in front of floor | Inspect contact shadow and first reflected light |
| 41 / 0.683 s | Whole picture inverts, including horizon | Lens or edit rather than beam widening | Exclude inversion from beam width and inspect 40 and 42 |
| 42 / 0.700 s | Bright ellipse expands around contact | Camera push | Compare stationary floor marks against both axes |

## 09 · Choose a model

Choose the fewest independent clocks that explain visible differences. Each layer needs a parent or release transform, unit, editable parameter and observation that would reject the model. Carry these into `layers.md` without adding unsupported fields to the spec.

| Evidence | Candidate in Three.js | Test and correction |
| --- | --- | --- |
| Trail retains earlier turns | Ribbon sampled from socket history, tapered by age | Reverse direction abruptly. If the old stroke follows the wrist, store released samples in world space |
| Column with luminous edges and a quiet interior | Swept shell along the cast axis, separate core and noise phase | Compare side and end views with bloom off. If the center fills, measure inner and outer radii independently |
| Dark orb with an orbiting rim | Depth-tested sphere, separate emissive shell and local debris orbits | Move a blocker through it. If foreground debris disappears with the rear arc, split their depth treatment |
| Dust ring and persistent floor cracks | Expanding surface band and a receiver-local mark at contact | Move the caster after contact. Check slope clipping and whether the mark follows only its receiver |
| Sparks turn into falling fragments | Seeded initial velocities with gravity and a first-contact event | Compare apex, landing time and spread. Change drag or launch direction before increasing count |
| Cloud with moving holes | Advected noise in a bounded volume or layered shells | Track two interior holes and the outer edge. Distinguish bulk drift from radial growth |
| Flash, shake or heat ripple | Separate view pass driven by projected event position | Move the camera. Inspect displacement of an unrelated landmark and its return to rest |

For a multi-phase cast such as eclipse → beam → color changes → blast → embers, keep one cast clock. Reuse the beam if its axis and cross section persist. Give a delayed shock, fragments and residual heat their own start offsets. A full-frame inversion can be a screen event without creating damage. Keep requested sound accents on the same event table, preserving the project's synthesized audio policy.

## 11–18 · Author the current layer

At blockout, use the actual runtime geometry and neutral materials. Verify gaps, width and depth before increasing emission. At the relevant later steps compare neutral, locally lit and final passes with exposure locked. Check nearby material response separately from glow. Keep reference pixels outside editable reconstructions. For loops, test a stable per-particle phase across multiple periods and initialize already-live particles at zero. Compare the seam against ordinary frame-to-frame change.

## 19–21 · Verify the claimed output

At 19 compare the same implementation used for handoff. Remove access to the reference media in the test harness. Change one exposed control and verify that the intended layer responds. Seek in both directions across release. For spatial work, rotate the cast, translate the emitter after release, orbit the camera and test interruption. An attached aura should follow its owner, a launched bolt should keep its release basis and a landed mark should remain on its receiver. Keep the side view labeled inferred unless separately observed.

For matched frames use [revision diagnostics](verification.md). Inspect false additions inside intentionally empty areas, omissions at tips, travel direction and the largest remaining error independently. Never report a pixel overlap percentage as overall fidelity. For unrelated backgrounds use landmark tracks and timings instead of a shared clean subtraction. Preserve the stronger prior candidate if the revision regresses another cue.

At 20 measure the target renderer with the approved camera and overlap case. At 21 include editable source, control units, replay settings, the synchronized comparison and explicit untested views in the existing handoff. Keep authorization for integration separate.
