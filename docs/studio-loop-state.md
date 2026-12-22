# Studio upgrade loop · state

The loop that upgrades the Studio one module at a time, from the [upgrade plan](planning/studio-upgrade.md) and the [deep dive findings](research/studio-features.md). This page records which modules are done, in progress or blocked, so no round repeats another. Update it in place in each round's PR.

## The round

Each round takes exactly one unfinished module through one closed cycle (user, 2026-12-22):

1. **Deep dive and audit.** Read the module's current code. Name the architectural bottlenecks, edge cases, logic, performance and UI/UX problems. Prefer a dense interface that reads equally well in the light and the dark theme, and smooth handling for 3D, VFX and animation work.
2. **Upgrade plan.** Fix a short plan: scope, files touched, risks, acceptance criteria.
3. **Implement.** Follow the plan, keep type safety, break no other module. Run the relevant checks (`npx tsc --noEmit -p .`, `npm run check:layout`, a build into `work/<name>`, the module's tests) and fix failures.
4. **Ship.** Branch `feat/studio-<module>-<round>` from `main`, commits in Conventional Commits form, push, and open a PR into `main` with the summary and the test results.
5. **Merge gate.** Merge only when the GitHub checks pass and there is no conflict. Stop instead if a check or a local test fails, or if the change touches a migration (`apps/api` schema, SQLite) or a breaking change (a locked `window.__studio` member in `tests/contracts/studio-api.json`, a public protocol, a `data-*` hook a test or skill relies on). Write the blocker in the PR and in the table below, then move to the next round.

The loop may merge its own PRs under this gate (user, 2026-12-22). Everything else still reaches `main` through a PR the user merges.

## Modules

Status: `todo`, `doing`, `merged`, `blocked`, `redesign`. The plan items are the IDs in the upgrade plan.

`redesign` belongs to the [interface redesign](planning/studio-redesign.md) (approved 2026-12-22, rounds UX3 to UX15), which runs beside this loop: do not take those modules here. The redesign waits for **subject** (UX9) and **vfx-sources** (UX10), so they come first. **studio-split** and **one-shell** wait until UX4, the new shell, is merged.

| Module | Scope | Plan items | Status | Round | PR |
|---|---|---|---|---|---|
| animation | Hoạt ảnh: clip list, Tham khảo, Dòng thời gian lanes, stage backdrop key | U0.2, U0.3, U0.6, U0.7 | merged | 3 | #17 |
| characters | Nhân vật readouts and Xưởng nhân vật safety | U0.1, U0.5 | merged | 2 | #15 |
| vfx-rooms | Thư viện VFX room open and close | U0.4 | merged | 1 | #14 |
| errors | Error channel, lazy-load error states, toasts | U1.1, U1.2, U1.3 | merged | 4 | #18 |
| tasks | Long tasks and the hold safety | U1.4, U1.7 | merged | 6 | #21 |
| notes | Notes freshness and keyboard | U1.5 | merged | 7 | #20 |
| links | Deep link hygiene | U1.6 | todo | | |
| subject | Subject adapter for the measuring tools | U2.1, U2.8 | merged | 12 | #26 |
| vfx-sources | VFX tools keyed on source kind, fighter-only UI retired | U2.2, U2.5 | merged | 13 | #31 |
| project-models | Project models as items, local GLB clips, one VRM look | U2.3, U2.6, U2.7 | todo | | |
| shader | Stable shader material keys | U2.4 | todo | | |
| workspace-chrome | Workspace-aware controls, empty states, tools reachable at 1366 | U3.1, U3.4 | redesign | UX4, UX9 | |
| transport | Transport with the scrub first, a timeline that scrubs | U3.2, U3.3 | merged | 8 | #23 |
| practice | Phòng tập panel and the leftover game strings | U3.5, U3.7 | redesign | UX13 | built on `feat/studio-practice-room` |
| audio | Bảng âm lượng on the kit, the audition panel | U3.6, U3.11 | redesign | UX12 | |
| vfx-library | Thư viện VFX layout | U3.8 | redesign | UX11 | |
| assets | Tài nguyên and the project panel on the kit | U3.9 | redesign | UX6 | |
| character-sheet | Sổ nhân vật and Hiệu năng | U3.10 | redesign | UX7 | |
| palette | Command palette quality | U3.12 | merged | 9 | #22 |
| render-hooks | Render-hook registry | U4.1 | todo | | |
| studio-split | Split `apps/studio/studio.ts`, split the VFX host | U4.2, U4.3 | todo | | |
| undo | Scoped undo | U4.4 | todo | | |
| project-lifecycle | Project lifecycle v2 | U4.5 | todo | | |
| fighter | One fighter contract | U4.6 | todo | | |
| sound-registry | A sound registry per project | U4.7 | todo | | |
| one-shell | One shell for both editors | U4.8 | todo | | |
| avatar-client | One HTTP client for the workshop | U4.9 | merged | 10 | #24 |
| hooks-colours | Hooks documented, tokens for canvas colours | U4.10 | todo | | |
| project-independence | Projects independent of the Studio: one registry, one boot, capability API and session, project-owned practice, attachments, controls, effects, sounds and data, boundary tests by code class | outside the plan (user task, 2026-12-22); overlaps U4.5, U4.6, U4.7 | doing | 5 | not self-merged: waits for the user |

The plan's U0.8 (two docs check errors) was fixed on `main` by PR #11 and #12 before the loop reached it.

## Follow-ups found by the rounds

- **avatar-client** (round 2): the server route behind Xuất VRM (`apps/api/avatar/server-late.mjs`) still writes an empty author when called directly; only the Studio's button and command are guarded.

- **tasks** (round 6): no standard end toast for a task yet (A Tasks L3); the agent task's Dừng stops at once while Shift+X asks first (UI 2); the direct `__studio` APIs (`compare.save`, `qa.sequence`, `motion.scan`) are not gated, only the commands; the top bar is hidden while the Phòng tập has the controls, so a task started there has no indicator; the Về khung field is still a raw number input, not `numberField` with a `max` (D Player UI 1), outcomes and layers are hand-built (UI 2), `.st-scrub` is still selected by class (L3), `tick()` wraps non-looping own-clock sources (L4). On `main` after PR #20, `check-ui.mjs` reported one `terms` finding: "Chờ duyệt" in `apps/studio/vfx/dossier.ts` (a glossary row PR #20 added); round 9 fixed it (**Chờ bạn duyệt**).

- **notes** (round 7): the shots route (`tools/vite-studio-notes.ts`) sends `Cache-Control: no-store` although each picture URL carries the note's update time, so a recreated card or a reload fetches every picture again; `where()` in Xưởng nhân vật and the libraries still records the put-away item (A Notes L3); a note's text cannot be edited or deleted (UI 4); `tools/studio-note.mjs` writes the notes file in place, not atomically (the panel keeps its list when a read catches it half written); the top bar's open count refreshes only while Ghi chú shows.

- **avatar-client** (round 10): the agent's own failure text still shows as the agent wrote it (`Lỗi: …` in Nhật ký, "Agent báo lỗi: …" in the notice), possibly in English; no push from the dev server yet and no "agent last heard N s ago" clock (Requests UI2); `loadDetail` failures stay silent (Thông tin VRM shows empty); the mock ignores the AbortSignal; a Nhân vật item's VRM load failure still toasts the loader's raw `o.error` (`studio.ts`, B Characters); the project-registry words are written from the code names alone, check them against round 5's messages when it lands.

- **transport** (round 8): U2.1 will let the transport and the lanes ask the subject for `now`, `seek` and `rate` instead of the six-way branch in `studio.ts` (`nowOf`, the timeline host); with Lặp off the bar still jumps back to frame 0 at the clip's end and shows Dừng (research Transport logic 1; holding the last frame needs a Phòng tập guard); the bar's ticks are still bare `<i>` with `onclick`, not commands (logic 3); the transport scrub seeks on every input event (the lanes' scrub seeks once per frame); the notes key string in `studio.ts` is still rebuilt every frame (Lanes logic 3); choosing the shot you are on no longer resets the orbit from the select (the palette's **Góc máy** still does), a camera reset command belongs to the camera round.

- **palette** (round 9): the row label still comes from the first `[data-cmd]` button's text (`buttonName()`), which can change with the button's state (A Palette L5); keys show Ctrl on macOS although ⌘ works (UI 3); `keys.single` in `ui/keymap.ts` still writes localStorage unguarded; a room's commands registered after a room opens are checked for key conflicts only in a dev build's warning, not by the keys part.

- **subject** (round 12): the VFX player's clip list (`studio.ts` `vfx.clips`, `playClip`, `seekClip`) and So sánh's `movePlan` still branch on `apart()` and `avatarOn()`, U2.2's to move onto the subject; HIYUKI's walk travels on a straight line at one speed (`travel: [0, 14.92]`, `projects/studio-demo/content/characters/hiyuki-performance/index.ts`), so Đo clip này reports her left foot skating about 1.4 m (the right 0.2 m) with the travel on, which is the content's, not the lab's; Đo clip này always plays with the travel, so its Mang column is near 0 on a stand (Soi clip's Khóa chân with Tại chỗ on gives the carry), an "on the spot" recording would need a choice in the panel; Quét tất cả on HIYUKI walks 125 clips (minutes), a group or search filter would help; the stands still stand 300 m up on the shared stage (the subject's root and feet are both read there, so the measures agree); `__studio.subject()` is not in `tests/contracts/studio-api.json` yet. After the theme merge, `tests/studio-ui.mjs a11y dark` failed once on the palette (group headings and a hint, #7e828e on #323338, 3.28:1) and passed on the rerun and on `main`: a flake that depends on the row under the pointer, for the redesign loop (`ui/palette.ts`, `ui/ui.css`). Round 5's project capability can supply a `SubjectKind` (`apps/studio/subject.ts`) in front of the built-in ones.

- **vfx-sources** (round 13): **Đo tất cả** (`perf.measureAll`, the Hiệu năng tab, the redesign's character-sheet module) still plays only the fight's moves, so on HIYUKI it does nothing; it could walk the item's takes through `apps/studio/vfx/sources.ts` as So sánh does. So sánh's picker lists all 105 of HIYUKI's takes in one group (a search or the take groups of the move list would help), and still calls a baseline "mốc", which the glossary keeps for timeline marks (So sánh UI1). The take groups in the move list still have no counts and only the first opens (Move list UI3, `apps/studio/vfx/browser.ts`, a round 5 file). A speed curve started by a take keeps running if a fighter clip that is not a source plays before it ends (it ends with the item). The Kỹ năng tab's empty head still says "Chưa chọn chiêu". `shoot()` in So sánh waits for a room to close only through `ready()`; a room source is compared only while its room is open, which So sánh's workspace never has. Round 5's project `effects` capability supplies the sources by filling `SourceHost.moves()` and `sources()` (its moves, takes and rooms); nothing that compares, curves or measures changes.

- **errors** (round 4): localStorage writes are unguarded (`ui/shell.ts` `open()` saves before `layout()`; `ui/palette.ts` guarded in round 9), so a quota error leaves the layout half applied; Thử lại leaves focus on the page body; the tree's keyboard step in `studio-ui fields` is flaky under parallel load.

- **project-independence** (round 5): the two editor flows (`editor.html` and the Studio page) are not one shell yet (U4.8 one-shell, after UX4); `tests/studio-avatar-steps13.mjs` Ctrl+Z on Làm lại cả ảnh failed in 2 of 5 runs (history steps back, the marks come back after a frame: a save and reload race in `apps/studio/avatar/steps/steps13.ts`); `projectKey()` in `apps/studio/project/storage.ts` takes only names listed in `CONTENT`, so a tool with its own browser key still edits it; `tools/studio/import-skills.mjs` names demo videos; `packages/vfx` has no `package.json`; `dummy.glb`, `katana.glb` and `saya.glb` have no recorded origin or licence (`projects/studio-demo/catalog/sources.json`, `rights: unrecorded`); `audio.mute` (M) still clicks the project page's `#mute`; `__studio.subject()` and the new `__studio.project`, `__studio.timeline` members are not in `tests/contracts/studio-api.json`; `npm run local:verify` from a worktree needs `AAA_GAME` (the connector finds `tutien3d` next to the repo); `tests/audio-clock.mjs` was already broken (a missing import, 27 slots expected, 15 present).

## Round log

| Round | Date | Module | Branch | Result |
|---|---|---|---|---|
| 1 | 2026-12-22 | vfx-rooms | `feat/studio-vfx-rooms-1` | Room open and close undo every step on a throw and toast the reason; `tests/vfx-prism.mjs` part `fail` |
| 2 | 2026-12-22 | characters | `feat/studio-characters-2` | Rig overlays carry `userData.studio` and leave Sổ nhân vật, Vật liệu and the GPU memory unchanged; Xuất VRM needs an author, Hoàn tất asks first, Chép lời nhờ copies only an accepted request |
| 3 | 2026-12-22 | animation | `feat/studio-animation-3` | Clip list groups once and its search ignores marks; Tham khảo reads the clip's own frame rate and writes no DOM while held; the Hit-stop lane name shows; `scene.backdrop` goes through the Phòng tập rule |
| 4 | 2026-12-22 | errors | `feat/studio-errors-4` | One error channel with Chép chi tiết for commands, keys, effects, restore parts and unhandled rejections; lazy parts show Không mở được with Thử lại; toasts in one live region with timers that pause and last by length |
| 6 | 2026-12-22 | tasks | `feat/studio-tasks-6` | Tasks are `exclusive` or `background`: the stage jobs (Đo tất cả, Quét tất cả, Đo clip này, Lấy mọi frame, Chuỗi frame, So sánh) are off while another runs, from any button, key or Ctrl+K, naming it; the agent's request locks nothing; the top bar shows the task while the bottom panel is closed; a Về khung hold ends on leaving Kỹ năng VFX or changing item, with the transport chip "Đang giữ khung N · Tiếp"; `tests/studio-ui.mjs` part `tasks` |
| 7 | 2026-12-22 | notes | `feat/studio-notes-7` | Ghi chú reads the list every 4 s while shown and at once on show, nothing while hidden, no DOM writes when unchanged; an agent's fix or close is told with Xem; cards are rows (`notes.go`, arrows by `data-rows`, focus kept through redraws); closing a typed note asks; offline pictures in IndexedDB per project; `tests/studio-notes.mjs` |
| 8 | 2026-12-22 | transport | `feat/studio-transport-8` | The scrub takes 314 of the 766 px transport row at 1366x768 (41%, about 115 px before); one shot select, speed, Lặp and Tại chỗ in one group, the readout opens a typed frame field (`time.goto`); Dòng thời gian scrubs from the ruler and the lanes (pointer, ← →, one seek per frame), the lane marks left the Tab order, an idle clip shows no empty combat lane; `tests/studio-ui.mjs` part `dock`; PR #23 |
| 9 | 2026-12-22 | palette | `feat/studio-palette-9` | Typing ranks Ctrl+K in one Khớp nhất list (prefix, word start, initials, inside, keywords; recent a little higher; locked last) with the matched letters marked, rows moved only when the order changes; Vừa dùng keyed by the choice's argument (`camera.shot#portrait`), stored as `{ v: 2, rows }`, its write guarded; `__studio.commands.conflicts()` and the keys part fail on two commands sharing a key where both work; "Chờ duyệt" in Hồ sơ became Chờ bạn duyệt (check-ui 0); `tests/studio-ui.mjs` part `palette` |
| 10 | 2026-12-22 | avatar-client | `feat/studio-avatar-client-10` | `avatar/api.ts` is the one client: `avatarRoutes().call()` for every `/avatars` route (the workshop, Nhân vật's versions, the data-only editor), `fileBytes()` for a character's files, one `AvatarError`; `errorWords()` covers the registry codes in both cases and never passes a code, HTTP status or English; the workshop polls through `poll()` (`ui/store.ts`): one read at a time, 2 s after the last, up to 16 s after failures, a 10 s limit, aborted on leaving, paused on a hidden page, `refresh()` coalesced; `tests/studio-avatar-client.mjs`; PR #24 |
| 13 | 2026-12-22 | vfx-sources | `feat/studio-vfx-sources-13` | `apps/studio/vfx/sources.ts`: a source is pure, resim or live; So sánh, the speed curve, the seed's runs, Phát lại and step 20 take every entry of the item (its moves and every pure or resim source: HIYUKI's takes, the sample, a room's), `refusal()` says what a kind cannot do. On HIYUKI's take HYK_CHAIN_1: a baseline of 7 steps, 0 % changed played again, a curve slowing after half way changes only the later steps (4.2 to 7.4 %); the curve takes exactly the frames worked out (171 for 113 steps); step 20 measures the take whole (4 runs). U2.5: Hình nộm, Hit-stop, Rung, Lớp and Kiếm hidden where they do nothing, the move head above the takes, no control off on HIYUKI; `tests/studio-lab.mjs` part `compare`, `tests/studio-workshops.mjs` part `skill`, `tests/studio-vfx.mjs` part `jobs`; PR #31 |
| 12 | 2026-12-22 | subject | `feat/studio-subject-12` | `apps/studio/subject.ts`: one kind per item kind (prop, VRM stand, boss, fighter) gives root, clips, now, play, seek, Tại chỗ and settle; an attached clip and an effect's own clip borrow the bar in front; the timeline, Chuyển động, Soi clip's foot markers and Số đo take it, the six-way branch and the fighter's `host.pos` are gone. On HIYUKI: Đo clip này measures walk (14.6 m) and jog with foot-lock spans on each foot, Khóa chân on the spot finds 19/12 and 5/4 spans with a carry of 1.33 and 2.21 m/s, Quét tất cả returns its clips; a run without feet says so. U2.8: the stage floor follows a stand whose clip travels, the 14.92 m walk stays on the grid (0 m off); `tests/studio-lab.mjs` part `motion`, `tests/studio-workshops.mjs` part `inspect` judge them again; PR #26 |
| 5 | 2026-12-22 | project-independence | `feat/studio-project-independence-5` | One project registry (`apps/api/registry.ts`) behind Vite, the API, the avatar routes and every CLI (`tools/project-cli.mjs`); one Studio-owned boot and generated page; `packages/project-api` capabilities (characters, practice, effects, audio, controls, environment) with a session lifecycle and a neutral stage, so a project with none opens; practice rules, weapon attachments (none, left, right, two, non-humanoid), HUD controls, the screen grade, move layers, shader tune, takes, rooms and sounds are the project's; each tool's saved data is a versioned document extension; boundary checks by code class report 0 references. Tạ Hồi Yến with the approved VRM: 900, 1100, 1800 (3800). Full gate 70 of 70, matrix A to C 115 of 115; PR open, merged only by the user |
