# Effect spec

One JSON file per effect, written at step 10 of the [workflow](workflow.md) and kept beside the effect. It is the single place for the numbers that tie the target, the clip and the real-time effect together. Start from the [sample](../assets/spec.sample.json) and check it with `node scripts/spec-check.mjs <effect>/spec.json`.

All frame values are **clip frames** of the approved animation at `fps`. The target clip has its own frame rate; `reference.map` converts.

## Top level

| Field | Meaning |
| --- | --- |
| `id`, `character`, `clip` | Effect name, owner and the animation clip it follows |
| `route` | `R1`, `R2` or `R3` |
| `fps`, `frames` | Clip frame rate and length |
| `reference` | `file`, its `fps`, and `map`: pairs `[clipFrame, referenceFrame]`, increasing in both, at least the first and last frame plus every accent you measured. Omit for R3 |
| `hero` | The frame that best shows the whole effect. Used for warm-up, thumbnails and the orbit check |
| `beats` | Ordered, non-overlapping `{name, from, to}`. Use `anticipation`, `motion`, `impact`, `secondary`, `dissipation` where they apply |
| `accents` | Increasing frames where something visibly starts, peaks or lands. Sound cues and frame-step review use the same list |
| `camera` | `position`, `target`, `fov` (vertical, degrees), `aspect`, `space` (`world` or `actor`). Copied from the clean take |
| `unit.H` | Character height in scene units. Sizes below are in H |
| `palette` | Role to theme key, or to the colour constant the character's effects already use. Layers name roles, never colours |
| `layers` | See below |
| `markers` | Visual events for review and sound: `{frame, kind, anchor, radiusH}`. Gameplay hits stay in the kit |
| `budget` | `drawCalls`, `instances`, `peakCoverage` (fraction of the screen at the hero frame) |

## Layer

| Field | Meaning |
| --- | --- |
| `name` | Unique |
| `beat` | One of the beat names |
| `family` | Technique family, for example `ribbon`, `ring`, `sdf-disc`, `decal`, `sparks`, `smoke`, `flare`, `light`, `screen` |
| `owner` | What ends it: `cast`, `hit`, `target`, `world` |
| `space` | `world`, `actor`, `weapon`, `target`, `ground` or `screen` |
| `anchor` | Socket, key point or image point it is placed from |
| `clock` | `clip` (follows clip time and hit-stop) or `real` (keeps running through hit-stop) |
| `birth`, `peak`, `end` | Frames, `birth <= peak <= end` |
| `endRule` | `fade`, `cut`, `detach` or `pool` |
| `sizeH` | `[length, thickness]` in H at the peak |
| `coverage` | Fraction of the screen at the peak, 0 to 1 |
| `uv` | Image points `[u, v]` on the target frame at the peak, origin top left |
| `region` | Optional `[u0, v0, u1, v1]` window that `measure.mjs` reads this layer in. Give one to every layer that shares its frames with another |
| `depth` | The constraint that gives it a place in 3D: `socket`, `ground-plane`, `target-frame`, `host-path`, `fixed-distance` or `screen` |
| `evidence` | `observed` (read from the target), `inferred` (a judgement about depth or hidden parts) or `designed` (not in the target) |
| `color` | Palette role |
| `outcomes` | Which of `hit`, `miss`, `cancel`, `block` show this layer. Use only the outcomes the character's stage has |
| `reduced` | What the reduced-cost version does |

A `screen` layer must use `depth: "screen"` and give a `screenReason`. Contact-only layers list `hit` alone.

## Reading the target into the spec

1. Step through the target at each accent. Name a layer for each thing that has its own start, its own end or its own space.
2. Take `birth`, `peak` and `end` from the target and convert with `reference.map`. Where the kit fixes a frame, the kit wins and the difference goes in `compare.md`.
3. Measure `sizeH` against the character in the same frame and `coverage` at the peak. `node scripts/measure.mjs --target` gives first numbers from the clip and the clean take; confirm them on the frames, since a generated clip repaints the whole picture.
4. Choose `depth` from the cause of the layer, not from where it appears on screen.
5. Mark `evidence` honestly. An occluded tip, anything behind the character and every distance along the view ray is `inferred`.
