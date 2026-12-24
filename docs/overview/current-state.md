# AAA Studio status

The user works in Vietnamese. This page records what is true now: standing decisions, what has shipped, open debt and how to test. Upcoming work is in the [roadmap](../roadmap.md); rules for agents are in [AGENTS.md](../../AGENTS.md). History is in Git.

## Studio

- **Studio v3 is complete** (PR #3 on GitHub, merged 2026-12-21). The Studio is the default page; there is no standalone game any more.
- **Landing page.** `/` shows a wall of works made in the Studio (concept approved by the user, 2026-12-22); **Vào Studio** and `/studio` open the project list. A build published on the web must not contain HIYUKI's model. See [the page's plan](../planning/landing.md).
- **Independent editor.** The project list opens before any scene. A new project has a neutral stage, local models, a timeline and Xưởng nhân vật. The bundled sample registers its scene through `projects/studio-demo/studio/index.ts`. Its default item defers combat. Project data, workshop versions, annotations and backups are scoped by ID. See [ownership and verification](../planning/studio-demo.md).
- **Folder layout:** `apps/` (studio, api, mcp, worker), `packages/` (core, renderer, animation, audio, vfx, project-api), `projects/studio-demo/`, `pipelines/`, `tools/`, `tests/`. See the [architecture](../architecture/overview.md).
- **Interface:** seven workspaces (Nhân vật, Xưởng nhân vật, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập) on one shared stage with a light and a dark mode (Sáng, Tối). Every action is a command, reachable from the Ctrl+K command palette. All the main tasks can be done with the keyboard alone. Axe reports 0 serious violations. See the [Studio guide](../studio/guide.md).
- **Phòng tập** (practice room) loads the fight only when needed. The fight HUD shows only in Phòng tập or with `?qa`. Tạ Hồi Yến fights there with Xuyên Vũ when she is on stage; any other item hands the controls to a stand-in fighter with no moves (`projects/studio-demo/content/practice/stand-in.ts`).
- **Local:** SQLite, an API on the machine, an MCP server that shows an agent what a project contains and, where the user has switched **May edit** on, lets it change single things, an effect on a character among them, each with **Undo**, a worker that checks files. Two test packages passed backup, restore and rollback. See [local operations](../operations/local.md).
- **On the web since 2026-12-23:** <https://studio3d.alandev.io.vn> on the user's k3s cluster. The landing page is public; the Studio opens by invitation, each person signs in with GitHub to an account of their own, and its store is PostgreSQL and SeaweedFS in the cluster (since 2026-12-24, 17:15; before that it was the user's alone, on SQLite). Only the user has an account. A deploy is a button, not every merge. The database is copied every night inside the cluster; copies on the user's Mac have to be set up anew. See [how to run it](../operations/hosted.md).
- **Sharing the hosted Studio with friends** is built and on the site, with nobody invited yet ([plan](../planning/hosted-accounts.md)): accounts, two plans, a personal API and MCP. H0 measured the cluster, H1 put the store's rows and files behind two ports, H2 built the server's side of them, PostgreSQL and S3, H4 brought the characters and the notes there, with H5 the server can run on it and a program moves a store to it, and with H6 people sign in with Google or GitHub by invitation, each to an account with a plan ([what it built](../planning/hosted-accounts.md#what-h6-built)). H7 lets their programs look: Claude and Codex at `/mcp`, a script at `/api/v1` ([how](../operations/hosted.md#programs)). H8 gives Premium for a time without money: a gift, a trial, a code, a friend ([how](../operations/hosted.md#accounts)); a model may now have 90 MB, everywhere. With H9 a program may also edit, when its person let it, has Premium and opened the project to agents, and a person lets others into a project: with a link to look, or by invitation to edit together ([how](../operations/hosted.md#sharing)). H10 sells Premium by bank transfer through payOS, once the user gives the server payOS's keys ([how](../operations/hosted.md#payment)). [The switch](../operations/hosted.md#the-day-of-the-switch) was on 2026-12-24. **Before the first friend:** practise the restores in the real cluster, the alarm on the user's phone, the copies on the Mac and on R2 ([data services](../operations/hosted-data.md)). Payment waits for the user's accountant and payOS.
- **Interface skill:** every change to the Studio interface follows [`$studio-ui`](../../.agents/skills/studio-ui/SKILL.md).

## The user's standing decisions

| Topic | Decision |
|---|---|
| Changes to main | Only through a GitHub PR that the user merges (user, 2026-12-21; replaces the old "merge when the gate is green"). Each piece of work goes on its own branch and worktree, passes the gate, then the branch is pushed and a PR opened. Agents never merge into or push `main` themselves, except the Studio upgrade loop, which merges its own PRs when the checks pass and there is no conflict (user, 2026-12-22; rules in [the loop state](../studio-loop-state.md)). |
| Build | Never build into `dist/` unless the user says so. Build trials into `work/<name>`. |
| `public/` | Writing or deleting files there needs approval each time. |
| Landing page | Of the characters only HIYUKI may appear, as pictures and short loops, never the model file; not Tạ Hồi Yến or Tacet Construct (user, 2026-12-22). |
| Large models | Models of 5 MB or more stay out of Git and are rebuilt from their pipeline. See [assets](../production/assets.md). |
| Paid services | Ask before each run of Tripo, Dreamina or fal.ai. The Tripo plan was bought again on 2026-12-20. |
| Game sound while testing | Always muted. The rule is in `AGENTS.md`. |
| Audio | High-quality SFX files may be mixed with sound synthesized in code. The source library is 53 CC0 Foley samples; synthesized sound stays as the fallback. Do not download voice files. |
| Performance | Keep 60–120 FPS. |
| VFX | Reach the quality of the reference videos without copying another game's characters, moves or lines. Do not download wiki data. |
| Cutscenes | Do not use video clips showing a character's face for close-ups. |
| Xiao, Suhsin, Tuyết Ly | Removed at the user's word (2026-12-21): Qingxiao, Suhsin (both forms, duel and colossal), Tuyết Ly and the swords Kiếm linh and Đại kiếm Thiên Sương left studio-demo with their public files, Blender pipelines, tools and tests. The fight layer stays, with a stand-in fighter (`projects/studio-demo/content/practice/stand-in.ts`) for every item other than Tạ Hồi Yến, who keeps her own fighter; it has no moves until a new fighter is chosen. Models and work folders are archived in `D:\claude-archive\xiao-removed`; the committed files are at git tag `before-xiao-removal`. Do not bring them back unless the user says so. |
| Interface look | Light and dark themes (user, 2026-12-22, [plan](../planning/studio-redesign.md)): the accent is Đỏ son; the first start follows the computer; the light stage has a light floor, the dark stage keeps the dark one (UX14, pictures approved 2026-12-22); Thư viện SFX drops the 3D stage (UX11). |
| Charakuru | The kit's author gave the user full rights on 2026-12-10 to customize the kit and bring it into the Studio, and allows releasing it with the Studio. The kit lives at `D:\METAGRIT\charakuru`, its data in `%APPDATA%\Charakuru`. The workshop is now the Studio's own Xưởng nhân vật (character workshop): the kit's workflow 1:1 with a new Studio interface, see the plan in `docs/planning/charakuru.md`. Record provenance in `LICENSES/` when kit files move into the repo. Never delete or overwrite project `c_i34pcif2` (the HIYUKI copy being rigged) without asking the user. |
| Removed for good | Rin and four cutscenes, Kaede and the scythe, the trailer, the NPR layer, the standalone game, the story, background music, Suhsin's second phase. Do not rebuild them unless the user says so. Restore points: tags `game-final`, `rin-before-removal`, `vfx-library-frozen`, `patches-frozen`. |
| Game Tu Tiên | The Studio does not deliver to it: the trial connector, its commands and milestone P10 are gone (user, 2026-12-23). They are in Git history up to `dc4c2087`. |
| Rin's work folders | Deleted from `work/` on 2026-12-22 at the user's word, which replaces the earlier "Giữ lại" (keep) decision. The rest of that cleanup and what is left are in the [cleanup record](../planning/work-cleanup.md). |
| Documentation | One current page per topic, written in English (user, 2026-12-21). Chat with the user stays Vietnamese. The Studio speaks English by default and Vietnamese by choice (user, 2026-12-22, [plan](../planning/languages.md)); older pages quote its labels in Vietnamese, and the [glossary](../../.agents/skills/studio-ui/references/terms.md) gives both. No numbered pages or copies. |

## Open debt

- Waiting for the user to listen to the audio again.
- Waiting for the user to choose on the two listening pages `work/sfx-pilot/index.html` and `work/sfx-pilot/library.html`. The katana part is chosen. See the [audio plan](../planning/audio.md).
- The sweep moves the sliders, lists and switches in the panels and presses their command buttons. It leaves out drags, the picture cards of the library, direct control in Phòng tập, file pickers, downloads, the clipboard and the steps of Xưởng nhân vật, which have tests of their own or none yet. See the [audit](../research/studio-audit.md).
- Notes with screenshots remain files in the project's private folder. The worker has only the `verify` runner. See [local architecture](../architecture/local.md) for backup coverage.
- Codex's worktree `D:\METAGRIT\aaa-studio-check` and branch `codex/studio-layout-wip` are still on the machine. Their content is in main; leave them until the user says to clean up.

## Character workshop (2026-12-22)

- **Xưởng nhân vật** reached main in PR #10 at `2a5f175`. Rounds A0–A9 of the [plan](../planning/charakuru.md) are done: the engine is in the repo, characters are stored per project with VRM versions in SQLite, the seven steps, Đã xong and the agent requests run in the new workspace on the project's routes (`?avatars=mock` for the in-browser mock), and finished characters open in Nhân vật and Hoạt ảnh. Round A9 (2026-12-22) removed the old VRM workshop: *apps/studio/vrm/*, the `vrm.legacy` command, `__studio.vrm`, the `__studio.charakuru` alias, the `/__vrm/` routes and *tools/studio/charakuru-config.mjs* (nothing reads `studio.local.json` any more); the avatar routes are served by `tools/vite-avatars.ts`.
- **Old workshop bug fixes:** branch `claude/adoring-volhard-e0013a` fixed three bugs in the old workshop (shelf scroll, the "Thêm" fold, the step strip). That workshop is gone since A9, so the branch is obsolete; it is local only, never pushed.

## How to test

[Studio testing](../development/testing.md) lists each test and the shared gate. [Verification and handoff](../operations/verification.md) records how work is accepted and the latest evidence.
