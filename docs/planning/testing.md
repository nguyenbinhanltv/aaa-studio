# Testing speed · plan

**Why.** The full gate (`tools/test/suite.sh`) now decides how fast every change lands, and it is too slow. Run alone it takes more than ten minutes. On 2026-12-21, while three to five gates shared the machine, one gate took 56 to 92 minutes, and the four rounds A2, A4, A5 and A6 of [Xưởng nhân vật](charakuru.md) took 2.5 to 3 hours each. Most of their failures came from the shared machine, not from their code. This page records the causes and the plan (user request, 2026-12-22). How to run the gate today is in [testing](../development/testing.md).

## What was seen on 2026-12-21

- **Load.** Five gates at once (four rounds plus another session's gate), with 58 Chrome and 60 Node processes; other sessions' gates also ran that evening.
- **Failures caused by the machine, not the change.** Each passed when run again alone:
  - `tests/studio-workshops.mjs … arena`: "the fill light did not fade to 0", in three gates that did not share any code. The fade follows the clock but is only written when a frame is drawn (`packages/core/lights.ts`), so a busy main thread leaves it partway.
  - `tests/studio-sfx.mjs`: the Foley bank had not loaded in time.
  - The avatar engine test (on the Xưởng nhân vật branch): ECONNRESET.
  - *projects/studio-demo/tests/browser/practice.mjs*: an 8.5 s gameplay wait ran out.
  - *tests/studio-charakuru.mjs* (removed in round A9): a 60 s wait for the old workshop ran out.
- **Shared state between gates.** Every gate writes to the same `work/` folder:
  - `tools/test/docs.mjs` failed while another gate's files under `work/` were missing.
  - `tests/vfx-job.mjs` uses a fixed folder that another gate removed.
  - Tests with fixed ports collided (one round picked 14296, which `tests/studio-sweep.mjs` uses; 14271 was taken by another gate).
- **A hung step.** One `tests/studio-ui.mjs … viewport` run sat for over ten minutes. Nothing stopped it, and it held its slot.
- **Whole gate again for one failure.** There was no way to run only the failed steps, so a round fixed one step and ran all 59 again.

## Causes, largest first

1. **Every step waits for the one before.** The gate is one list of 59 steps. Six test slots exist, but a gate on its own uses one, so its time is the sum of every step.
2. **Every browser step starts from nothing.** Each test launches Chrome and loads the whole Studio build (115 MB, compressed assets up to 5 MB), often several times: the tests make 74 page loads and 64 browser contexts. `tests/studio-ui.mjs` alone is started 11 times, one Chrome each.
3. **Four frame-time steps take the whole machine.** `tests/studio.mjs`, `tests/studio-lab.mjs`, `tests/studio-vfx.mjs` and the `qa` part of `tests/studio-workshops.mjs` each wait for every slot to empty and then hold all of them (*tests/team.mjs* was a fifth until it left with Qingxiao on 2026-12-21). With five gates that is 20 points where the machine drains, which is why gates side by side are slower than gates one after another.
4. **Every change runs everything.** A round that only touched the new workshop folder (apps/studio/avatar on the Xưởng nhân vật branch) still ran the frame-time tests, the combat tests and every VFX room.
5. **No time limits, no partial reruns.** Phase 0 below adds both.
6. **Tests that assume an idle machine.** Waits are fixed (173 `waitForTimeout` calls, about 115 s in all) and some checks follow the clock (the light fade). Under load they fail, the run is repeated, and the load grows.
7. **The gate only grows.** `tools/test/suite.sh` changed in 85 commits between 2026-12-15 and 2026-12-21. Each round adds steps and none are retired or merged.
8. **No numbers.** The log had no times, so nobody could tell which step costs the most. Phase 0 adds them.
9. **Each gate type-checks and builds on its own,** even when several gates build the same code.

## Phases

| Phase | What | Done when |
|---|---|---|
| 0 · Measure and stop hangs · **done 2026-12-22** | `tools/test/step.mjs` runs each step with a time limit and stops its whole process tree, browsers included. Step times go on the `--- exit` line and into `work/logs/<name>.times.tsv`, summed by `tools/test/times.mjs`. `--failed` and `--only` run only some steps again. | A hung step is stopped with its browsers (checked with a hanging Chrome: exit 124, none left); a rerun of the failed steps needs no full gate |
| 1 · A baseline | Run the gate alone on an idle machine, then once with two gates, and record the step table here. | The 10 slowest steps and the share of exclusive, slot and plain steps are known |
| 2 · Three levels of gate | **Quick** (type-check, docs, layout, deadcode, Node tests; under 3 minutes) for use while working. **By area**: a table maps folders to the browser tests that cover them, and the gate runs those plus a short smoke set. **Full**: once before a merge or a PR. The frame-time steps become a **perf** level of their own, run when rendering or performance code changes. | A change in one workspace folder runs in 10 to 15 minutes; the full gate keeps every step |
| 3 · A runner that runs steps side by side | A Node runner in place of the step list in `suite.sh`: Node steps run in parallel up to the CPU count, browser steps fill the free slots, and the exclusive steps run together in one window at the end. At most two gates take the machine at once; more wait their turn. The labels, the log and `work/logs/<name>.failed` keep their form. | A full gate alone runs in under 20 minutes; two gates side by side are not slower than one after the other |
| 4 · Cheaper browser steps | One Chrome and one static server per gate, shared by its browser steps; `tests/studio-ui.mjs` runs its 11 parts in one process; waits on a ready signal from the Studio instead of fixed sleeps; a build is reused when the source tree is the same. | The browser steps' total run time halves from the phase 1 baseline |
| 5 · Isolation and flaky tests | Each gate gets its own temporary folders under `work/<name>/` and ports from its slot range only (no fixed ports in tests). Time-based checks such as the arena light read the light's own clock. Known flaky steps go on a list, are run once more, and are reported. | Five gates at once give the same verdict as one gate alone |

## Order and rules

- Phase 1 needs an idle machine: no other gate running.
- Phases 2 and 3 change how every agent runs tests, so [testing](../development/testing.md), the `studio-ui` skill and the round briefs change with them.
- No step is dropped from the full gate without the user's approval. Moving a step to another level is allowed when the level that covers its folder still runs it.
