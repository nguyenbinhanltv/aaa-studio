# AAA Studio roadmap

This page records only upcoming work. What exists and the decisions still in force are in the [status](overview/current-state.md). The history of finished loops is in Git.

## Done

Studio v3 is complete (startup and the error screen, the game removed from the page, the shared stage, seven workspaces, no errors on a sweep, Vietnamese text and accessibility, the move to the `apps/`, `packages/`, `projects/` structure). The standalone editor now creates local projects with a neutral stage, import, playback, the character workshop, save and restore. The optional Studio Demo package supplies the arena and game content. See the [ownership checks](planning/studio-demo.md).

## Next

### 1. Pay down open debt

Nothing is open. What the sweep still leaves out is listed at the end of the [audit](research/studio-audit.md).

### 2. Xưởng nhân vật

Turn Charakuru into a real Studio workspace: the kit's workflow kept exactly, the interface built on the Studio's system, data kept per project, and a finished character becoming an item of the project. Ten rounds A0–A9 in the [plan](planning/charakuru.md), approved on 2026-12-21.

The [Character Wizard](planning/character-wizard.md) adds local reviews and corrections to these steps, from the source picture to opening the reviewed version in Character or Animation.

### 3. Projects and data

| Milestone | Output |
|---|---|
| P7 | Extend the local model library with thumbnails, dependency editing, rights controls and a browsable revision history ([plan](planning/model-library.md), approved 2026-12-23; the history came with [HU14](planning/humanoit.md#hu14--go-back-to-any-save)) |
| P8 | A standalone worker for licensed pipelines, with reports and step-by-step review |
| P9 | Grant MCP write access when approved, separate creating from publishing ([plan](planning/agent-access.md), approved 2026-12-23). Next, [a project goes online through agents](planning/project-online.md): approved 2026-12-24; a project can be sent, and sent again with its characters and notes (AX13 to AX16); single models and the way back are next |
| P11 | Move data in groups with reconciliation, drop redundant sources once nothing depends on them |
| P12 | The hosted Studio for friends: accounts, a free and a Premium plan, a personal API and MCP, on PostgreSQL (CloudNativePG) and SeaweedFS in the user's cluster ([plan](planning/hosted-accounts.md), on the site since 2026-12-24; open before the first friend: restores practised in the real cluster, the alarm on the phone, copies outside the cluster; payment waits for payOS) |

### 4. Code structure

| Task | Done when |
|---|---|
| Check import direction | `layout.mjs` blocks reverse imports by the rules in the [architecture](architecture/overview.md); the existing count of reverse imports goes to 0 |
| Stop using `packages/core` as a catch-all | Its code moves to the right packages; no import cycles between packages |
| One shared GPU lock | `queued.sh` and `work/.perf-lock` share one lock |
| Organize `work/` | Each pipeline has one input folder with an owner; the cleanup of 2026-12-22 and what is left are in the cleanup record among Studio Demo's documents; the rules are in [keeping `work/` small](production/assets.md#keeping-work-small) |

### 5. Studio upgrade

The deep dive of every Studio feature (2026-12-22, [findings](research/studio-features.md)) produced the [upgrade plan](planning/studio-upgrade.md): U0 correctness quick wins, U1 feedback and safety, U2 tools that work on today's content, U3 an interface pass per workspace, U4 structure. A [redesign with light and dark themes](planning/studio-redesign.md) replaced U3 (approved 2026-12-22). Both are merged (2026-12-23); the rounds and what they left open are in the [loop state](studio-loop-state.md).

The VFX library gets two effects 00GameDevs published since and up to 120 from a second source, Eteru: [plan](planning/vfx-library.md). Rounds V1 to V7 were approved on 2026-12-23 and are built: 100 effects of the first source, 120 of Eteru's with their measured GPU time, filters, and Eteru's colours and numbers can be changed, and 23 effects can follow a character's move on the stage (its blade, its hand, its feet).

Next, approved on 2026-12-25: [film, motion check, compare and timeline](planning/studio-next.md), 13 rounds.

Approved on the same day for its stages 1 and 2: the [motion library](planning/motion-library.md), poses, base motions and movesets that any character can take. Its rounds are ML1a to ML12; the plan marks each one that is done.

Approved on 2026-12-26, first its priority P0 and then all of it; these priorities are not the milestones P7 to P12 above: [what the Studio takes from humanoit](planning/humanoit.md), 23 rounds HU1 to HU23, built by 2026-12-27 but for HU17, whose trial failed. The motion library comes next. The first eight: repairs, a guard over what gets into Git, exact values and views, clay, better pictures for agents, saving with a key, and a workshop that says what really happened.

Suggested order: debt first, then U0 and U1 of the Studio upgrade, then P7. P8 and P9 come after P7. P11 comes last. P10, packages for the game Tu Tiên, was dropped by the user on 2026-12-23.

## Shared constraints

- Do each task on its own branch and worktree, pass the gate (`bash tools/test/suite.sh <tên>`) and compare golden images when it touches visuals, then open a PR into `main`. See [coordinating work](development/studio-agents.md).
- Do not move production data to SQLite yet. Do not turn on remote services or change cluster configuration, except as [the deployment plan](planning/deploy.md) says. [Cloud](planning/cloud.md) is on hold; its database, files, sign-in and remote MCP are now planned in [the hosted Studio for friends](planning/hosted-accounts.md).
