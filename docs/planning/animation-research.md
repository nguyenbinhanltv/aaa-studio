# Researching posts on X to upgrade the animation skill

**Proposed on 2026-12-21 · project baseline `ab61dc5` · test character HIYUKI.** The sources have been screened and compared with the [current skill](../../.agents/skills/aaa-combat-animation/SKILL.md). The experiments below have not been run. Keep the [00–21 workflow](../../.agents/skills/aaa-combat-animation/references/workflow.md), the approved acting and the Studio as they are.

## Questions to decide

1. **When can walk ↔ run switch?** Both directions of `walk_jog` switch while the left foot is supporting. Find out exactly which phases already have data, and the delay if the transition has to wait for a suitable phase.
2. **Can the viewer see where the force comes from?** For a landing with a sword, tell apart the moment the foot braces, the moment the sword touches and the moment the other foot comes down, even with effects turned off.
3. **Can each strike of a fast combo be read?** Separate the timing of the body and sword from the sound and light cues. Only propose a fix if a problem shows at normal speed.

## Choosing sources

Search in English and Japanese on X and in thread archives. Start from the phrases `locomotion transition coverage`, `foot contact phase`, `combat posing weight transfer`, `combo cadence anticipation`, `歩行 走行 切り替え 接地` and `剣 アニメーション 予備動作`. Prefer posts by the people who did the work and describe the technique, or pose-by-pose breakdowns that can be checked. Search further by author name, code links, corrections the authors posted themselves and counterexamples. Count one thread as one source. Stop when there is a test that can tell the hypotheses apart, or when the missing evidence is clearly recorded.

Only pick a post when all four conditions hold: the author and the original post can be identified, it makes a claim that can be checked, it addresses a specific gap in the project, and it can be tested locally on existing assets. Drop duplicate reposts, showcase clips without explanation, tool advertising and tips that already have the same test in the skill. Likes and recency do not decide priority.

Post ids, authors and UTC dates were checked against FxTwitter's public data. Because direct access to X is limited, the text of the threads was read through Thread Reader. The links below go to both the original post and the reader version. The attached videos have not been checked frame by frame. Before using a conclusion that depends on images, the original material must be checked; if it is missing, keep the conclusion as a hypothesis.

| Priority and post | What the author describes or analyzes | What is proposed for the project |
|---|---|---|
| 1 · [Dan Lowe, 2019-02-06](https://x.com/danlowlows/status/1093209026563895301) · [reader version](https://threadreaderapp.com/thread/1093209026563895301.html) | Capture motion that matches the actual path, and leave extra motion at both ends when using short clips. | Build a coverage table by foot, phase and direction of speed change before deciding which clips to add. Keep manual clip selection as the baseline. |
| 2 · [Richmond Lee, 2020-02-07](https://x.com/Richmond_Lee/status/1225886892320641024) · [reader version](https://threadreaderapp.com/thread/1225886892320641024.html) | Compares the pushing leg, lean direction, twist and head position to analyze the feeling of force in two striking poses. | Add a way to score separately the weight-bearing leg, the direction of force transfer and the sword path from several angles. The original post analyzes a punch; check it again when applying it to a sword. |
| 3a · [Jason de Heras, 2021-02-18](https://x.com/jasondeheras/status/1362294053841215494) · [reader version](https://threadreaderapp.com/thread/1362294053841215494.html) | Analyzes the time gaps between attacks, the anticipation poses and the accent on the finishing beat. | Measure how distinct the strikes are while keeping the authored marks. Test the hypothesis of whether a final accent is needed for this combo. |
| 3b · [Adam Turnbull, 2019-04-10](https://x.com/animturnbull/status/1116028893125677057) · [reader version](https://threadreaderapp.com/thread/1116028893125677057.html) | In the author's example, a steady rhythm pattern and telegraphing poses help the player learn the combo. | Use as a comparison with 3a. Test how readable the repeated rhythm and the next direction are. Do not infer HIYUKI's difficulty from an enemy's attacks. |

**Control source.** [Nabe](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) and [the Gait Motion code](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) have already been [analyzed and measured on HIYUKI](gait-motion.md). Reuse the results; do not count them as a new finding.

**On hold.** [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) describes [aligning two characters before contact](https://threadreaderapp.com/thread/1581685116786864128.html). The [trajectory correction mechanics](../../.agents/skills/aaa-combat-animation/references/mechanics.md) already exist. Reopen this when there is an approved attack and hit-reaction pair with a spacing error. No investment in motion matching, training, full-body cloth simulation or VFX fixes in this round.

## How to proceed once the plan is approved

### A · Build an evidence record

For each post, record the link, author, date, the part viewed, the main idea, the conditions where it applies, one counterexample, the matching guidance in the skill and what is missing. Keep the author's claims, project measurements and new proposals apart. Check the technical documentation or source code again if there is a claim about an algorithm. Do not infer a solver from a video. Store the measurement tables and test images in `work/`, with links to the original sources. Only move a post to the next step when it has a clear rejection criterion.

### B · Test locomotion first, steps 09 and 18–20

- Reproduce the [approved baseline](gait-motion.md) with the exact model and acting pack. Use the [existing check](../../pipelines/hiyuki-iai/gait-check.mjs). Run two passes under the same conditions to know the variation. Sample geometry at 240 Hz and check playback at 30, 60 and 120 Hz.
- Place simulated requests at 8 evenly spaced phases of one cycle for each direction, walk → run and run → walk. Record the foot actually supporting, flight or double support. For each request, consider joining on the left foot and on the right foot separately. Mark the cell as missing when there is no valid join. Do not double the data by mirroring, because the sword and costume are asymmetric.
- Compare waiting for the approved join point with picking a join point from the available phases. Measure the waiting time separately from the blend time. Record the number of requests that have a join, the median and largest delay, P95 sliding velocity during support, anchor drift, floor penetration, overreach and jumps at the boundary. If there is only one join, report missing coverage; do not build a fake comparison.
- The baseline of the blended clip at 240 Hz is a maximum anchor drift of 0.139 mm and a maximum floor penetration of 0.164 mm. These are two different measurements. Compare again in the same contact window, keep the flight phases and check the ribbon at 4.67 s. Do not apply these numbers as general thresholds to other rigs.
- **Output**: a phase table, a delay chart and the weakest segment for review at 1× and 0.5×. If waiting for the join point is enough, keep the current solution. If the right foot is missing, present a proposal for a separate added segment. Only edit [gait](../../.agents/skills/aaa-combat-animation/references/gait.md) or [selection](../../.agents/skills/aaa-combat-animation/references/selection.md) when the phase table finds a case that per-clip checks miss.

### C · Check weight-bearing poses, steps 11–14 and 18

Pick [Hỏa Luân](../../pipelines/hiyuki-hoa-luan/README.md). View F66–74 at 60 Hz from a wide angle and from the move's camera, with effects and sound turned off. At F68 the left foot braces and the sword touches close to the floor. At F72 the right foot comes down. Score separately whether the support foot, body direction and sword direction can be recognized, before turning on the joint and trajectory overlays for verification. Do not take a 2D projection as a measurement of physical force.

**Output**: an image strip of the same frames, and a table of correct, wrong or unclear judgments by angle and occluded area. If only one camera causes confusion, record a viewing-angle problem. If both angles are hard to read, propose adjusting one pose on a copy. Add to the [direction guide](../../.agents/skills/aaa-combat-animation/references/direction.md) if the test can tell the two causes apart.

### D · Check the rhythm of the sword combo, steps 11, 13, 15 and 18

For [Ảnh Liệt](../../pipelines/hiyuki-anh-liet/README.md), mark the six marks F195, 204, 212, 221, 231 and 240. The gaps are 9, 8, 9, 10 and 9 frames. These are authored marks that need to be compared with the sword trajectory. [R1 in the Studio](../production/character/hiyuki.md#three-r1-moves) does not assign damage yet.

Watch one pass at full speed to count the strikes, then watch clips in shuffled order, stopping before each mark to predict the direction. Watch in slow motion after recording the judgments. Compare with the body's change of direction and the path of the sword tip. Record the first readable cue, strikes that get confused with each other and the confidence. State clearly if it is only a self-assessment. If the combo reads evenly, keep the rhythm. If strikes get confused, try changing the contrast between poses on an approved copy before considering a timing change.

**Output**: a rhythm table, a pose strip and a decision to keep or adjust. Do not change event marks, damage handling, cancel conditions or effects. Only add to the [review loop](../../.agents/skills/aaa-combat-animation/references/visual-loop.md) the per-strike measurement that the existing single-attack direction test does not cover.

### E · Upgrade decisions after each trial

| Result | Decision |
|---|---|
| Only opinions from X, or a technique that is already covered | Keep as reference and stop at the source record. |
| A specific fault is found, but it only applies to HIYUKI | Store it in the character profile, with the version and conditions. |
| The test is repeatable, tells good from bad samples and is useful on a second case | Propose a fix to the right specialist document. If it can be automated, add a test case that deliberately causes the fault and a control case. |
| The fix causes sliding, jitter, wrong marks or changes approved work | Revert the candidate and record why it was rejected. |

When changing tools, run the related tests in `.agents/skills/aaa-combat-animation/scripts/`: `test-gait.mjs`, `check-motion.mjs` and `test-sampling.mjs`. After each round, present the evidence table, before/after reviews, the weakest frame, what was not checked and the specific proposed change. Approve each clip or production change separately under the current workflow. Updating the skill and bringing motion into the Studio are two separate decisions.
