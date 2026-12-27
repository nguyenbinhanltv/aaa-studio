# Studio deep dive and upgrade plan

This plan has two parts: a deep dive that studies each Studio feature in detail, then a plan to upgrade the logic and the interface (UI/UX) from what the deep dive found. The findings themselves are reference material in [Studio feature deep dive](../research/studio-features.md); this page keeps only the method and the open work.

## Part 1 · The deep dive

### Scope

The study covers every feature a person or an agent reaches in the Studio on `main`, grouped into five areas that each hold about 8–20k lines:

| Area | Features | Main code |
|---|---|---|
| A. Shell and platform | startup and loading screen, project page and lifecycle (create, open, save, close, restore), the region grid and panel sizes, rail and workspaces, command palette and keys, undo and redo, deep links, notes, toasts and dialogs, long tasks and jobs, the signal store, accessibility | `apps/studio/{boot,boot-screen,home,editor,state,notes,toast,guide,workspaces,words}.ts`, `apps/studio/ui/`, `apps/studio/project/`, `apps/api/`, `packages/project-api/` |
| B. Characters | **Nhân vật**: item tree, Sổ nhân vật, Rig, Vật liệu, LOD, Hiệu năng; local models and **Tài nguyên**; **Xưởng nhân vật**: the seven steps, VRM versions, Đã xong, agent requests | `apps/studio/{tree,inspect,rig,perf,perfhud,weapons,vrm-stand}.ts`, `apps/studio/characters/`, `apps/studio/avatar/`, `packages/avatar/` |
| C. Animation | **Hoạt ảnh**: clip list, transport row, timeline, camera and Xoay, Tham khảo (reference video), Soi clip, Chuyển động, Số đo, replay | `apps/studio/{timeline,camera,refvideo,motion,measure,replay,compare,stage}.ts`, `apps/studio/stagekit/`, `packages/animation/` |
| D. Effects | **Kỹ năng VFX**: move list, Shader, Kỹ năng, So sánh, Hồ sơ (dossier) and VFX jobs; **Thư viện VFX**: test rooms, test sources, the 98 reference effects | `apps/studio/vfx/`, `apps/studio/{shaderlab,skill-viewer}.ts`, `packages/vfx/` |
| E. Sound and practice | **Thư viện SFX**: sound list, Âm đang chọn, Đo âm; the volume panel and mute; **Phòng tập**: fighter, opponent, Tacet Construct, stand-in, HUD, test backdrop, `?qa` | `apps/studio/sfx/`, `packages/audio/`, `apps/studio/arenas/`, *projects/studio-demo/content/* |

### What each feature gets

1. **Purpose and user flow.** What the user does with it, step by step, as the [user guide](../studio/guide.md) describes it, and where the guide and the code disagree.
2. **How it works.** Entry points, the main modules and their sizes, data flow, state and where it persists (localStorage, SQLite, files), the commands and keys, the `window.__studio` members and `data-*` hooks.
3. **Coverage.** Which tests in [Studio testing](../development/testing.md) exercise it and what the sweep does not reach.
4. **Logic findings.** Bugs, dead or duplicated paths, coupling (especially through `apps/studio/studio.ts`), missing error handling, performance risks, state that can drift.
5. **UI/UX findings.** Judged from the code, the guide and sweep screenshots at 1366x768 and 1920x1080: discoverability, labels against the glossary, feedback and empty states, consistency with the kit in `apps/studio/ui/`, keyboard reach and accessibility, layout density.
6. **Score.** Maturity 1–5 for logic and for UI/UX, and the three most valuable fixes, each with effort S, M or L.

### Method

- One research pass per area, run in parallel, reading the code and docs only; nothing in the repository changes.
- One build of `main` into `work/deepdive` and a sweep in `record shots` mode give screenshots of every workspace for the UI/UX review.
- The findings are merged into [Studio feature deep dive](../research/studio-features.md), one section per area, and cross-checked: every claimed bug cites a file and line.

### Done when

Every feature in the scope table has the six parts above, and every finding cites code or a screenshot.

## Part 2 · The upgrade plan

Part 1 ran on 2026-12-22 on `main` at PR #11. Its findings are in [Studio feature deep dive](../research/studio-features.md). The finding codes below (A, B, C, D, E for the area, then the feature or `X` for cross-cutting) point into that page.

### What the deep dive found

- **The tools did not follow the content.** Since Qingxiao and her swords left, the Studio's measuring and VFX tools still take their subject from the fight's hidden fighter and from game moves. Chuyển động, Khóa chân and Vết return nothing for every character (C-X1). So sánh, the speed curve, Về khung and Hồ sơ step 20 refuse HIYUKI's takes (D-X3). Imported models never become items (B Tài nguyên). The tests were relaxed to "recorded, not judged", so the gate stays green.
- **Errors do not reach the user.** After start-up, a failing command, effect, lazy chunk or room lands only in the console (A-X1, D-X4). A room that fails to open freezes the Studio (D Rooms L1).
- **State lives in the wrong scope.** There is one undo stack for every workspace and item. Links carry per-browser defaults. The current item leaks across workspaces: HIYUKI stands in Thư viện VFX and Phòng tập, and the transport runs a clip in an empty Xưởng nhân vật (A-X2, screenshots G3, G4).
- **The old game is still inside the Studio.** The volume layer, fight buttons and HUD are game markup, moved by id and translated by a MutationObserver. This is where every English string on screen comes from: "Reset", "Free training", "BREAK", "Hybrid · 15 slots", the `#mute` name "Mute" (E-X1).
- **Coupling in one file.** `apps/studio/studio.ts` (2,168 lines) holds the item-kind if-chain about ten times (C-X2). Its VFX host carries about 25 callbacks (D-X2). At least eight modules chain `scene.onBeforeRender` and `onAfterRender` in construction order (B-X4, C-X4, D-X1).
- **UI/UX is the weaker half.** UI/UX scores 2–3 against 3–4 for logic. At 1366x768 the scrub bar is about 115 px and the bottom panel is closed, so three of the four animation tools are hidden (C-X9). Many panels show controls that do nothing for the item on stage, and empty states are missing or repeated.

### Principles

- **Fix what lies before what looks.** Wrong numbers and silent failures come first; layout follows.
- **One subject per item kind.** Tools ask the item for its root, clips, time and sources and never reach into the fight.
- **Every control applies, or says why not.** A workspace hides or disables what does not apply to the current item, with a reason.
- **No relaxed tests.** Each fix that revives a tool also restores the assertion that was turned into "recorded, not judged".
- **Studio rules hold.** Every interface change follows [`$studio-ui`](../../.agents/skills/studio-ui/SKILL.md): kit components, commands, glossary, `data-*` hooks, and guide updates in the same commit. Each milestone is its own branch, passes the gate and lands through a PR.

### U0 · Correctness quick wins

Small fixes for wrong output. Each is effort S.

| # | Task | Done when | From |
|---|---|---|---|
| U0.1 | Mark Studio overlays with `userData.studio`; `readModel`, rig `find()` and perf readers skip them | With Trọng số or Wireframe on, Sổ nhân vật shows the same mesh and triangle counts as with it off, and Vật liệu has no "(không tên)" card | B Sổ L1, Rig L1 |
| U0.2 | Group the clip list before drawing; fold diacritics in its search | "Biểu cảm" appears once; "bieu cam" finds it | C Picker L1–L2, shots A1 |
| U0.3 | Tham khảo uses the clip's frame rate; writes its readout only when the text changes | On a 60 fps clip, the clip frame matches the timeline frame; a loaded video makes 0 childList records while paused | C Tham khảo L1, C-X5 |
| U0.4 | Room open and close are transactional | A room whose `mount` throws leaves no panel, view or rate 0 behind and toasts the reason; `closeRoom` always restores | D Rooms L1–L2 |
| U0.5 | Workshop safety: **Xuất VRM** needs an author, **Hoàn tất** asks first, **Chép lời nhờ** copies only after the server accepts | Each case has a test | B Shell L1, Requests L1 |
| U0.6 | The Hit-stop lane label shows | The lane's name is readable at 1920 (`dock.css`) | C Lanes UI 1, shots V2 |
| U0.7 | `scene.backdrop` goes through `allowedKey` | Đấu trường cũ cannot be set outside Phòng tập | C Stage L2 |
| U0.8 | Fix the two docs check errors already on `main` | `node tools/test/docs.mjs` reports 0 wrong (*docs/production/huyet-hoa.md*, the glossary's old fight path) | E-X6 |

### U1 · Feedback and safety

| # | Task | Done when | Effort | From |
|---|---|---|---|---|
| U1.1 | **Error channel**: `unhandledrejection` and failed button commands become an error toast with **Chép chi tiết**; parts `restore()` skips are named; each effect is caught on its own | A forced throw in a command, an effect and a restore part each show a toast; the strict sweep still has 0 console errors | S | A-X1, A Store L1 |
| U1.2 | **Lazy loads with error states**: library, dossier, rooms and vendor cards show "Không mở được …" with **Thử lại**; vendor picks carry a sequence token | Blocking a chunk in a test shows the state; fast card picks always show the last pick | S | D-X4, D Library L1–L3 |
| U1.3 | **Toasts**: one persistent live region, timers that pause on hover and focus, duration by length, action toasts never pushed out by plain ones | Checked by a toast test with axe | S | A Toasts L1–L2 |
| U1.4 | **Tasks**: `exclusive` and `background` kinds with locking derived from the kind; a top-bar indicator when the bottom panel is closed | Lấy mọi frame and Chuỗi frame are locked during a job; an agent request no longer locks Đo tất cả | S | A Tasks L1–L3 |
| U1.5 | **Notes freshness and keyboard**: reload while shown (`every`), a toast when an agent marks a note done, cards as focusable rows, offline pictures out of localStorage | A note changed on disk shows within 5 s; cards work by keyboard only | S | A Notes L1, L4, UI 1–2 |
| U1.6 | **Link hygiene**: fixed defaults instead of per-browser memory, a list of kept parameters (`manage` and `model` dropped after use), `project` in every URL, `item` applied before `ws` | Round-trip tests for each case in A Deep links | S | A Deep links L1–L3 |
| U1.7 | **Hold safety**: the "back to frame N" hold ends on a workspace or item change, or shows a transport chip "Đang giữ khung N · Tiếp" | No hold survives leaving Kỹ năng VFX | S–M | D Player L1–L2 |

### U2 · Tools that work on today's content

| # | Task | Done when | Effort | From |
|---|---|---|---|---|
| U2.1 | **Subject adapter**: each item kind supplies `root`, `feet`, `clips`, `inPlace`, `now`, `play`, `seek`; the timeline, motion, inspect and measure hosts take it; no fighter fallback; VRM stands stay on the floor | Khóa chân spans and carry are non-zero on HIYUKI's walk and jog; Quét tất cả returns N > 0; `tests/studio-lab.mjs` and `tests/studio-workshops.mjs` judge them again | M | C-X1, C-X2 |
| U2.2 | **VFX tools key on the source kind**: So sánh, Kỹ năng (curve, seed) and step 20 accept every pure or resim source (HIYUKI takes, spec, room); live-only features say so | So sánh records a baseline on a HIYUKI take; the curve changes it | M | D-X3, D Kỹ năng L1, So sánh L1, Hồ sơ L3 |
| U2.3 | **Project models become items**: models saved through Tài nguyên appear in the tree, load through the VRM-aware loader, and survive reload; `__studio.characters.show()` | Importing a VRM and reloading shows it in Nhân vật and Hoạt ảnh with its clips | M | B Tài nguyên L1, Local L1 |
| U2.4 | **Stable shader material keys** (scene path, name, uuid fallback); presets and `held=` links report unmatched keys; held maps pruned on dispose | Toggling visibility does not change a key; a preset applied after a reload hits the same material | M | D Shader L1–L2 |
| U2.5 | **Retire the fighter-only UI**: hide Hình nộm, the Kiếm section and the blade hold until a fighter or blade exists; the effect source head moves above the takes | No control in Kỹ năng VFX is inert on HIYUKI | S | D Move list L1, Kỹ năng L2 |
| U2.6 | **Local GLB clips in the packaged Studio**, reusing the editor's mixer timeline | A local GLB's clips list in Hoạt ảnh | M | C Picker L3 |
| U2.7 | **One VRM look**: the MToon compensation moves into `apps/studio/characters/vrm.ts` and the workshop uses it | The same VRM matches in Xưởng nhân vật and Nhân vật within the image-compare threshold | M | B-X2 |
| U2.8 | **Floor that follows the subject** while travel is on | A 14.92 m walk stays on the grid | S | C Stage L1 |

### U3 · Interface pass per workspace

Replaced by the rounds of the [interface redesign](studio-redesign.md) (approved 2026-12-22), which take these tasks over; the table stays as their source.

| # | Task | Done when | Effort | From |
|---|---|---|---|---|
| U3.1 | **Workspace-aware controls and empty states**: the workspace contract also names which transport and panel controls apply; the transport hides in an empty Xưởng nhân vật; Thư viện VFX with no room and Hiệu ứng with nothing chosen get one empty state each; the stage clears the character where the workspace has its own subject | Screenshots G3, G4, G6, C1 and L4 are fixed; a sweep check fails on a visible control whose command is disabled without a reason | M | B-X8, shots G3–G6 |
| U3.2 | **Transport with the scrub first**: at 1366 the scrub takes at least 40% of the row; the shots become one select; speed, Lặp and Tại chỗ go into a compact group; a typed frame field | The scrub is ≥ 300 px at 1366x768 | S–M | C Transport UI 1, C-X9 |
| U3.3 | **Dòng thời gian that scrubs**: the ruler and lanes scrub with the pointer and arrows; empty lanes collapse | Clicking the ruler seeks; an idle clip shows no empty combat lanes | S–M | C Lanes UI 1–2 |
| U3.4 | **Tools reachable at 1366x768**: a visible handle or count on the closed bottom panel, Soi clip earlier in Hoạt ảnh, a workspace-specific default tab (not Ghi chú) | Each animation tool opens in one action from the default layout | S | C-X9, shots G5, A3 |
| U3.5 | **Leftover game strings in Vietnamese**: the fight notices, BREAK, PARRY, DODGE, "Lv.", the volume layer's labels, a Vietnamese `aria-label` and `aria-pressed` on `#mute`; *projects/studio-demo/tests/browser/practice.mjs* checks the new text | No English text in Phòng tập or the volume layer; axe passes | S | E-X1, A Accessibility |
| U3.6 | **Bảng âm lượng on the kit**: one name, kit sliders with number fields, dragging never unmutes, Lời thoại and Nhạc buses | The layer has no game markup; dragging Tổng while muted stays muted | M | E Volume L1–L4, UI 3–5 |
| U3.7 | **Phòng tập panel**: one switch for boss attacks (the opponent chip), the opponent saved per project, an "Đấu sĩ vào trận" list that says what will fight, wider cards, a real button for Đặt lại, HUD bars on every backdrop | Screenshots P1–P5 are fixed; the chip and T cannot disagree | M | E Practice L1–L3, UI 1–3 |
| U3.8 | **Thư viện VFX layout**: room controls in a Thuộc tính tab, the open room marked, topics instead of lab codes, Vietnamese names for the 81 English cards | Screenshots L1–L3 are fixed | M | D Rooms UI 1–4, Library UI 1 |
| U3.9 | **Tài nguyên and project panel on the kit**: commands, `dialog`, `dataTable`, category tabs, queued uploads, thumbnails, dated backups, "Đặt lại dự án" wording | No raw dialog or uppercase label; every action is a command | M–L | B Tài nguyên UI 1–4, A Project UI 1–6 |
| U3.10 | **Sổ nhân vật and Hiệu năng**: technical facts folded into "Kỹ thuật", the version and date on Phiên bản; Hiệu năng gets an item-cost mode in Nhân vật, and Đo tất cả is disabled without moves | No inert button in Nhân vật | M | B Sổ UI 1–4, Hiệu năng UI 1 |
| U3.11 | **Âm đang chọn as an audition panel**: "Nghe mẫu" and "Nghe như trong trận" (through the engine with the project level), Mức phát in place, a key for Nghe | A level set here plays the same in Phòng tập | M | E Âm đang chọn L1–L2, project levels L1–L2 |
| U3.12 | **Palette quality**: recents keyed by command and arguments, ranked matching with highlights, a check for key conflicts | A key conflict fails a test | S–M | A Palette L1–L2 |

### U4 · Structure

Long work that makes the rest cheaper. It overlaps "Code structure" in the [roadmap](../roadmap.md); these rows replace its "Split `apps/studio/studio.ts`" row.

| # | Task | Done when | Effort | From |
|---|---|---|---|---|
| U4.1 | **Render-hook registry** with named phases (after pose, overlay, measure) replacing every `onBeforeRender` and `onAfterRender` chain | No module assigns `scene.onBeforeRender`; the order is declared | M | B-X4, C-X4, D-X1 |
| U4.2 | **Split `apps/studio/studio.ts`**: pure modules first (targets, loading, state host), then the stand interface and a playback router built on U2.1, then one module per workspace with enter and leave | The file is under 600 lines; golden images and the gate unchanged | L | A studio.ts L1–L4, C-X2 |
| U4.3 | **Split the VFX host** into a narrow player host and a room host; drop the pre-shell `.vx-stage` path | `studioVfx` takes two hosts of ≤ 10 members each | M | D-X2 |
| U4.4 | **Scoped undo**: entries carry `{ project, ws, item }`; Ctrl+Z acts on the current scope and skips out-of-scope entries with a notice; typed scene settings replace `press()` | Ctrl+Z in Nhân vật cannot undo a workshop field | M | A Undo L1–L2, L5 |
| U4.5 | **Project lifecycle v2**: a Studio-wide dirty model (view, presets, selection) with a draft or a close prompt, a cross-window notice via `BroadcastChannel`, field-wise rebase on `STALE_BASE`, precise error messages | Closing with a changed view asks; a second window is told at once | M–L | A Project L1–L5 |
| U4.6 | **One fighter contract**: `PracticeFighter` for everyone, the stand-in implements it, `party` removed, boss stats and moves as data; the HUD, `__qa` and the hit-stop probe read the contract | A new fighter needs one data file and one module; boss stats are defined once | L | E-X3 |
| U4.7 | **A sound registry per project**: one table per sound (source, recipe or file, reverb send, Foley map, level, owner); the hand-kept uses table and label parsing removed; levels reach every play path | Adding a sound is one table row; the library lists recorded audio too | L | E-X2, E project levels L3–L4 |
| U4.8 | **One shell for both editors**: the data-only `editor.ts` becomes a mode of the docked shell | Area A exists once: one top bar, palette, guide, notes, undo | L | A-X3 |
| U4.9 | **One HTTP client** for `/avatars`; workshop polling single-flight or pushed from the dev server | No raw error code reaches a toast | S–M | B-X3, Shell L4 |
| U4.10 | **Hooks and colours**: document the missing `data-*` hooks, move tests off class selectors, read canvas colours from the tokens | `docs/development/studio-hooks.md` lists every hook a test uses; no hex in TypeScript | S–M | C-X7, C-X8, D-X6 |

### Order and dependencies

1. **U0**: all of it, in one or two PRs.
2. **U1**, together with **U2.5**.
3. **U2.1**, then **U4.1**. The subject adapter and the hook registry together unblock U2.6, U3.2–U3.4 and U4.2.
4. **U2.2–U2.4, U2.7–U2.8**, in any order.
5. **U3** by workspace. Each workspace is one PR, with screenshots before and after at 1366x768 and 1920x1080.
6. **U4**. U4.6 must come before any new fighter is built; U4.7 before the next audio round.

### Decisions for the user

- "Cho boss đánh" is gone; the opponent card is the only switch (U3.7, built in UX13 of [the redesign](studio-redesign.md)).
- One product name for the interface (A-X3): answered on 2026-12-23 with [the logo](logo.md). It is "AAA Studio"; "Studio Demo" stays the sample project's name.
- Should Thư viện SFX's viewport show a waveform or spectrogram instead of the 3D stage (E idea 10)?
- Should **Nhờ agent** in Xưởng nhân vật start an agent session directly, keeping copy and paste as the fallback (B idea 16)?
- BREAK, PARRY and DODGE read "PHÁ THẾ", "ĐỠ" and "NÉ" in the HUD (U3.5, UX13); say so if other words fit better.
