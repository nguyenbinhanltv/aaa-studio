# P2 · Motion selection experiments

## Before adding clips or search

[Dan Lowe on motion coverage](https://x.com/danlowlows/status/1093209026563895301) recommends matching capture paths to actual movement and retaining context at both ends. Test authored coverage first. For each direction, equipment state and legal branch:

1. Define phase zero and a complete same-foot period. Sample requests across it, including just after each legal entry. Log the foot actually down at the request, first response and lower-body transfer separately. Check double support and flight. Require pose, velocity and contact compatibility before counting a live join.
2. Import `coverage` from [coverage.mjs](../scripts/coverage.mjs). Example for a periodic source:

```js
import {coverage} from './coverage.mjs' // from the scripts directory
coverage({cycleSeconds: 0.8, requests: [0, .25, .5, .75],
  gates: [{entry: .25, support: 'L', transferSeconds: .16}]})
```

Phases are fractions in [0,1). Each gate is an allowed response onset with a later transfer onto the given support. The helper models waiting at constant cadence for the next listed onset. Group comparable inputs before calling. Empty gates return missing waits. Report immediate availability, wait distribution, response-to-transfer time and impossible cases separately. A model based on a baked sequence describes timing opportunities only. Replay transitions to measure actual latency. Use a full repeat period if alternate strides differ, and a timestamped simulation for nonperiodic movement.

3. If a legal phase is absent, try an authored bridge on that side before tuning search. A reflected clip needs new grip, asymmetry, contact and clearance checks. Compare on held-out requests.

## 1. Motion matching

[Epic's Game Animation Sample](https://dev.epicgames.com/documentation/unreal-engine/game-animation-sample-project-in-unreal-engine) illustrates trajectory queries and animation selection. Begin with a measurable gap such as run-to-stop transitions at diagonal headings. Keep a small authored state machine as baseline.

1. Index candidate frames with root-relative foot positions and velocities, facing and future ground trajectory. Use identical axes, sampling offsets and units for indexing and live queries. Exclude incomplete future samples at clip boundaries unless the loop is valid.
2. Filter by legal stance, contact and equipment first. Normalize features using database statistics with a floor on variance. Score weighted squared differences. Compare the best candidate with continuing the current segment, including switch cost. Inspect the individual feature costs before retuning.
3. Replay identical inputs for stop, pivot, reversal, abrupt camera turn and transition into attack. Log search time, switches per second, memory, plant drift and input latency. Include held-out directions. Check whether frequent switches hide a missing clip.
4. Keep hit IDs, attack windows and cancel permissions independent from the search. Restrict the first experiment to locomotion. Prefer a new authored transition if it fixes the measured gap more simply.

## 2. Learned motion matching

[Holden et al., Learned Motion Matching](https://www.theorangeduck.com/media/uploads/other_stuff/Learned_Motion_Matching.pdf) describe a decompressor for pose reconstruction, a stepper for temporal evolution and a projector approximating a database match. This is a research option for a sufficiently representative licensed motion corpus.

Before training, benchmark ordinary search on the target device. Split training and evaluation by whole sequences or performers to avoid adjacent-frame leakage. Measure reconstruction on held-out poses, long rollout drift without resets and retrieval under abrupt changes separately. Compare end-to-end download size, decoded memory, p95 frame time, foot contacts and time to regain control against the same baseline inputs. Include preprocessing and inference overhead. Keep a deterministic recovery path for invalid poses or unsupported inputs. A smaller network alone does not demonstrate better play.
