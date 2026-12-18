# P2 · Motion selection experiments

## 1. Motion matching

[Epic's Game Animation Sample](https://dev.epicgames.com/documentation/unreal-engine/game-animation-sample-project-in-unreal-engine) illustrates trajectory queries and animation selection. Begin with a measurable gap such as run-to-stop transitions at diagonal headings. Keep a small authored state machine as baseline.

1. Index candidate frames with root-relative foot positions and velocities, facing and future ground trajectory. Use identical axes, sampling offsets and units for indexing and live queries. Exclude incomplete future samples at clip boundaries unless the loop is valid.
2. Filter by legal stance, contact and equipment first. Normalize features using database statistics with a floor on variance. Score weighted squared differences. Compare the best candidate with continuing the current segment, including switch cost. Inspect the individual feature costs before retuning.
3. Replay identical inputs for stop, pivot, reversal, abrupt camera turn and transition into attack. Log search time, switches per second, memory, plant drift and input latency. Include held-out directions. Check whether frequent switches hide a missing clip.
4. Keep hit IDs, attack windows and cancel permissions independent from the search. Restrict the first experiment to locomotion. Prefer a new authored transition if it fixes the measured gap more simply.

## 2. Learned motion matching

[Holden et al., Learned Motion Matching](https://www.theorangeduck.com/media/uploads/other_stuff/Learned_Motion_Matching.pdf) describe a decompressor for pose reconstruction, a stepper for temporal evolution and a projector approximating a database match. This is a research option for a sufficiently representative licensed motion corpus.

Before training, benchmark ordinary search on the target device. Split training and evaluation by whole sequences or performers to avoid adjacent-frame leakage. Measure reconstruction on held-out poses, long rollout drift without resets and retrieval under abrupt changes separately. Compare end-to-end download size, decoded memory, p95 frame time, foot contacts and time to regain control against the same baseline inputs. Include preprocessing and inference overhead. Keep a deterministic recovery path for invalid poses or unsupported inputs. A smaller network alone does not demonstrate better play.
