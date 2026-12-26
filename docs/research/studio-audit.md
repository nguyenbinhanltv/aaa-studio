# Startup and workspace audit

The list of faults that the sweep `tests/studio-sweep.mjs` found in the Studio, and the current result for each one. The numbering is fixed: code and tests cite faults by row number. Overall status is on the [overview page](../overview/current-state.md); how to run the sweep is in the [testing process](../development/testing.md).

## The sweep

```
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 2400 node tests/studio-sweep.mjs work/<name> strict boot ui items commands controls dev
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 900 node tests/studio-sweep.mjs work/<name> record shots --shots work/<name>/shots
```

The gate runs the sweep in blocking mode (`strict`): red on a page error, a console error, HTTP ≥ 400, a command that throws or is still running after 25 s, a dialog, a file download, a covered overlay, a panel canvas drawing outside its panel, or the HUD or old game text showing outside **Phòng tập** (practice room). Steps over 15 s are only logged. The latest sweep in the gate: 0 faults, one slow step logged (`fx.again` 15.0 s, replaying Qingxiao's Thiên Sương Vạn Kiếm, since removed, looping at ¼ speed).

The sweep does not run commands that enter Phòng tập's direct control (`practice.enter`), open a file picker, download files, write the clipboard or run VFX skill scripts (`dossier.*`, already checked in `tests/studio-vfx.mjs`).

## Fault list

| # | Fault when found | Current result |
|---|---|---|
| 1 | The loading screen is the game's ("V E S P E R / Synchronizing…"); the Studio has no loading screen of its own. | **Closed.** A static Studio frame in `index.html` shows at 0.5 s, a step-by-step loading screen in `apps/studio/boot-screen.ts`; `tests/studio-boot.mjs` is in the gate. |
| 2 | No Studio frame before ready: `#studio` not shown at 0.5 s, 1.5 s, 3 s. | **Closed.** `#studio` shows from 0.5 s. |
| 3 | The old game page (`#panel`, HUD "Lv. 80", "Lv. 90") shows after the loading screen while loading. | **Closed.** The HUD and fight panels are built in code, only present in `?qa` and Phòng tập. |
| 4 | Slow load that also loads the old fight: `/` ready at 15–18 s. | **Partial.** `/` is the project page, "Mở dự án" (Open project) shows at 0.1–0.2 s, no GLB, no game. `?project=studio-demo` is ready at 3.5–11.0 s (median 3.7 s) but still loaded the fight chunk and Suhsin's two GLBs, 46.3 MB, through `startSet` in *projects/studio-demo/content/items.ts*; `&item=hiyuki` 4.7–7.3 s, 73 MB. Since 2026-12-21 Suhsin and Qingxiao are gone and a page without `?item` loads the fight alone (29.3 MB in the load budget). **Left:** open Studio Demo without a named item without loading the fight. |
| 5 | The tab title is the game's while loading. | **Closed.** "Vesper Studio" while loading, "Vesper Studio · <mục>" (item) when ready. |
| 6 | The fight HUD shows in the Studio on the old Đấu trường (Arena). | **Closed.** The HUD shows only in Phòng tập when "HUD trận đấu" (fight HUD) is on. |
| 7 | The "Nền tối" (dark background) button of the **Số đo** (measurements) tab opens the old Đấu trường instead of the dark background. | **Closed.** `measure.dark` switches the shared stage to Tối (dark). |
| 8 | The **Cảnh** (scene) overlay carries fight buttons (choose boss, Cho boss đánh (let the boss attack), Đặt lại trận đấu (reset fight)) in every workspace. | **Closed.** These buttons are in Phòng tập's browser pane (*projects/studio-demo/tests/browser/practice.mjs*). |
| 9 | Every workspace shows the same item tree. | **Closed.** Each workspace has its own browser-pane contract (`apps/studio/workspaces.ts`). |
| 10 | The sidebar lacks Xưởng Charakuru and Thư viện SFX. | **Closed.** Seven workspaces; Xưởng Charakuru has a place even on the build (it says `npm run dev` is needed). |
| 11 | Thư viện VFX (VFX library): the viewer is the character on the main stage; reference cards are drawn on their own dark background. | **Closed.** The test room is only in Thư viện VFX. The 98 card images were recaptured on the shared stage (Tối) with `tools/studio/vfx-thumbs.mjs`; the sha256 of the 98 effects is unchanged (`tests/vfx-library.mjs`). The reference room has a floor that does not write depth (`solid: false`), so the below-ground part of fire-explosion, energy-burst and shockwave shows again (`tests/vfx-vendor-all.mjs` 98/98). |
| 12 | Thư viện VFX card names are cut off at the bottom at 1920x1080. | **Closed.** One row of cards fits the dock. |
| 13 | Kỹ năng VFX (VFX skills) duplicates buttons with Thư viện VFX. | **Closed.** The two workspaces share only Ghi chú (notes) and Hiệu năng (performance) (`tests/lib/studio-ui-workspaces.mjs`). |
| 14 | The Shader tab opens on a material that does not belong to the item being viewed. | **Closed.** The Shader tab opens on the item's currently shown material. |
| 15 | Sổ nhân vật (character register): the label column is too narrow, labels break word by word. | **Closed.** No label wraps at 1366x768 and 1920x1080 (`tests/studio-character.mjs`). |
| 16 | Nhân vật (Characters) has no Vật liệu (materials) and LOD tabs. | **Closed.** It has both; `__studio.ui.list()` lists every tab in the workspace contract, so the sweep opens them. |
| 17 | There is no Thư viện SFX yet. | **Closed.** Thư viện SFX: 146 sounds, listened to under `#mute`, measured offline (`tests/studio-sfx.mjs`). |
| 18 | Each place has its own backdrop: main scene, library cards, VFX room, VRM workshop. | **Closed.** One shared stage for every item, the VRM workshop, the reference room and every VFX room (`apps/studio/vfx/labhost.ts` builds the stage with `look`). `tests/studio-stagekit.mjs` part 7 (`__studio.vfx.roomStage()`): 12 rooms in Tối and Sáng (light) differ by 0–2 levels in frame corners from the main scene, except Tứ Linh. Off the stage by design: the Nhật thực duel scene and the three film rooms. |
| 19 | Phòng tập: the browser pane is the full item tree; no opponent choice, test backdrop or HUD switch yet. | **Closed.** The browser pane is a control panel: fighter, opponent, test backdrop, fight buttons, "HUD trận đấu". |
| 20 | Xưởng Charakuru covers the viewer but does not own the Studio frame, interface and its own stage. | **Closed.** The workshop is a workspace, opens under the top bar, stage through `look`; the Cảnh and Âm thanh (audio) overlays open over the workshop. |
| 21 | The item tree on the dev machine has the extra groups "Skill của tôi" (my skills) and "Công cụ" (tools). | **Closed.** The "Công cụ" group was removed. "Skill của tôi" exists only on the dev machine by design, in the tree of Kỹ năng VFX. |

## Not yet swept

- 52 commands never open: they need a parameter that the command palette does not offer a choice for (`item.choose`, `skill.layer`, `rig.mode`, `ref.mode`, `vfx.pick`, `notes.accept`…) or they are only enabled while something is open (`time.mark*`, `anim.markers.*`, `practice.leave`, `task.cancel`…). The full list is in the "not run" lines of the log and `commands.disabled` in the JSON report.
- Inside the tabs: drag and drop, and the picture cards of Thư viện VFX. The part `controls` (2026-12-23) moves every slider, list and switch it can see in the panels and puts it back, and presses each command button once with the argument its panel gives it; it skips the commands the sweep never runs and those that change the scene or the workspace (`item.choose`, `ui.show`, `ui.toggle`, `avatar.*`).
- Phòng tập in direct-control mode, file pickers, file downloads, the clipboard.
- Inside Xưởng nhân vật: the sweep only opens the workspace on the dev server; its steps belong to the `tests/studio-avatar*.mjs` tests (the old workshop and *tests/studio-charakuru.mjs* were removed in round A9).
