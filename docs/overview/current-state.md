# AAA Studio status

The user works in Vietnamese. This page records what is true now: standing decisions, what has shipped, open debt and how to test. Upcoming work is in the [roadmap](../roadmap.md); rules for agents are in [AGENTS.md](../../AGENTS.md). History is in Git.

## On main

- **Studio v3 is complete** (PR #3 on GitHub, merged 2026-12-21). The Studio is the default page; there is no standalone game any more.
- **Opens empty, ships only studio-demo.** `/` and `/studio` open the project page. Choose **Studio Demo → Mở dự án** (open project) to reach the content; a link with `?project=studio-demo` opens it directly. The bundled demo is edited and saved straight into SQLite on the machine. Each project's browser data is kept apart by project id. See the [plan for the empty Studio](../planning/studio-demo.md) and the [demo content](../../projects/studio-demo/README.md).
- **Folder layout:** `apps/` (studio, api, mcp, worker), `packages/` (core, renderer, animation, audio, vfx, runtime), `projects/studio-demo/`, `integrations/tutien3d/`, `pipelines/`, `tools/`, `tests/`. See the [architecture](../architecture/overview.md).
- **Interface:** seven workspaces (Nhân vật, Xưởng Charakuru, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập) on one shared stage with a light and a dark mode (Sáng, Tối). Every action is a command, reachable from the Ctrl+K command palette. All the main tasks can be done with the keyboard alone. Axe reports 0 serious violations. See the [Studio guide](../studio/guide.md).
- **Phòng tập** (practice room) loads the fight only when needed. The fight HUD shows only in Phòng tập or with `?qa`. Tạ Hồi Yến fights there with Xuyên Vũ when she is on stage; any other item hands the controls to a stand-in fighter with no moves (`projects/studio-demo/content/practice/stand-in.ts`).
- **Local:** SQLite, an API on the machine, a read-only MCP, a worker that checks files. Two test packages passed backup, restore and rollback. See [local operations](../operations/local.md).
- **Interface skill:** every change to the Studio interface follows [`$studio-ui`](../../.agents/skills/studio-ui/SKILL.md).

## The user's standing decisions

| Topic | Decision |
|---|---|
| Changes to main | Only through a GitHub PR that the user merges (user, 2026-12-21; replaces the old "merge when the gate is green"). Each piece of work goes on its own branch and worktree, passes the gate, then the branch is pushed and a PR opened. Agents never merge into or push `main` themselves. |
| Build | Never build into `dist/` unless the user says so. Build trials into `work/<name>`. |
| `public/` | Writing or deleting files there needs approval each time. |
| Large models | Models of 5 MB or more stay out of Git and are rebuilt from their pipeline. See [assets](../production/assets.md). |
| Paid services | Ask before each run of Tripo, Dreamina or fal.ai. The Tripo plan was bought again on 2026-12-20. |
| Game sound while testing | Always muted. The rule is in `AGENTS.md`. |
| Audio | High-quality SFX files may be mixed with sound synthesized in code. The source library is 53 CC0 Foley samples; synthesized sound stays as the fallback. Do not download voice files. |
| Performance | Keep 60–120 FPS. |
| VFX | Reach the quality of the reference videos without copying another game's characters, moves or lines. Do not download wiki data. |
| Cutscenes | Do not use video clips showing a character's face for close-ups. |
| Xiao, Suhsin, Tuyết Ly | Removed at the user's word (2026-12-21): Qingxiao, Suhsin (both forms, duel and colossal), Tuyết Ly and the swords Kiếm linh and Đại kiếm Thiên Sương left studio-demo with their public files, Blender pipelines, tools and tests. The fight layer stays, with a stand-in fighter (`projects/studio-demo/content/practice/stand-in.ts`) for every item other than Tạ Hồi Yến, who keeps her own fighter; it has no moves until a new fighter is chosen. Models and work folders are archived in `D:\claude-archive\xiao-removed`; the committed files are at git tag `before-xiao-removal`. Do not bring them back unless the user says so. |
| Charakuru | The kit's author gave the user full rights on 2026-12-10 to customize the kit and bring it into the Studio, and allows releasing it with the Studio. The kit lives at `D:\METAGRIT\charakuru`, its data in `%APPDATA%\Charakuru`. The workshop becomes the Studio's own Xưởng nhân vật (character workshop): the kit's workflow 1:1 with a new Studio interface, see the plan in `docs/planning/charakuru.md` on branch `charakuru-plan`. Record provenance in `LICENSES/` when kit files move into the repo. Never delete or overwrite project `c_i34pcif2` (the HIYUKI copy being rigged) without asking the user. |
| Removed for good | Rin and four cutscenes, Kaede and the scythe, the trailer, the NPR layer, the standalone game, the story, background music, Suhsin's second phase. Do not rebuild them unless the user says so. Restore points: tags `game-final`, `rin-before-removal`, `vfx-library-frozen`, `patches-frozen`. |
| Kept folders | The `rin*` folders in `work/` that pipelines can still read are kept by the user's "Giữ lại" (keep) decision (list in [assets](../production/assets.md)). Do not delete them in a cleanup. |
| Documentation | One current page per topic, written in English (user, 2026-12-21). Chat with the user and the Studio's interface text stay Vietnamese, so docs quote UI labels as they appear on screen. No numbered pages or copies. |

## Open debt

- Opening Studio Demo without `item` still loads the fight (29.3 MB in the load budget). The project page `/` is ready in 0.1–0.2 s and does not load the game.
- A VFX preset saved right after the Studio is ready can be overwritten by `resumeProject` (`apps/studio/studio.ts`).
- Waiting for the user to listen to the audio again.
- Waiting for the user to choose on the two listening pages `work/sfx-pilot/index.html` and `work/sfx-pilot/library.html`. The katana part is chosen. See the [audio plan](../planning/audio.md).
- The 153-row parity table between the Charakuru workshop and the kit has not been redone since commit `dd64ba5`.
- The **Xóa** (clear) button of the Hiệu năng (performance) panel cannot be undone yet.
- The VFX test rooms do not apply the main scene's color grading yet, so their framing does not match the main stage.
- The sweep does not reach yet: 52 commands of the palette, actions inside tabs (drags, sliders, buttons with parameters), direct control in Phòng tập, file pickers, downloads, the clipboard and the inside of the Charakuru workshop. See the [audit](../research/studio-audit.md).
- The import direction in the [architecture](../architecture/overview.md) is not checked automatically (`layout.mjs` only checks that imports exist). Backward imports exist: `packages` → demo content (14), demo content → `apps/studio/ui` (10), `apps/studio` → `.agents`, `tools`, `vendor` (7), `tools` → `tests/lib` (10); inside `packages`, `core` and `renderer`, `vfx` import each other.
- `activeProject()` is still fixed to `studio-demo`. Notes with images still write files through Vite, not into SQLite. The worker only has the `verify` runner.
- It is not known which pipelines still read the `rin*` folders in `work/` after Rin's removal. The "Giữ lại" decision still holds.
- `tools/studio/merge-batch.sh` still fast-forwards the local `main` when the gate is green, against the PR-only rule. It should only run the gate and leave the batch branch for a PR.
- Code that disagrees with the docs: `pipelines/audio/pack-foley.py` still writes the Foley library into `packages/audio/`, while the library in use is in `projects/studio-demo/content/audio/`; `pipelines/twin-casts/compare.ps1` uses `-b:a` with AAC (FFmpeg 9.1 hangs on that combination); the header comments of `tests/studio.mjs`, `tools/studio/golden.mjs`, `tools/studio/main-inventory.mjs` and `apps/studio/project/storage.ts` still point at old rounds or docs.
- Codex's worktree `D:\METAGRIT\aaa-studio-check` and branch `codex/studio-layout-wip` are still on the machine. Their content is in main; leave them until the user says to clean up.

## In progress (2026-12-21)

- **Xưởng nhân vật:** plan approved (rounds A0–A9), on local branch `charakuru-plan`, file `docs/planning/charakuru.md` (to be translated into English and rebased after this PR); A0 starts after this PR.
- **Workshop bug fixes:** branch `claude/adoring-volhard-e0013a` fixes three blocking bugs in the current workshop (shelf scroll, the "Thêm" fold, the step strip). It is local only: not pushed, no PR yet.

## How to test

[Studio testing](../development/testing.md) lists each test and the shared gate. [Verification and handoff](../operations/verification.md) records how work is accepted and the latest evidence.
