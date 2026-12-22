# Interface languages: English and Vietnamese

The plan for an interface in two languages, English by default (user, 2026-12-22). **Status: approved by the user on 2026-12-22, with both choices at the end. Built: L0 to L8. English is the default; Vietnamese is one click away.**

## What was measured

On the landing page's branch, 2026-12-22, by reading every string literal of the TypeScript, HTML and project JSON files.

| Area | Vietnamese texts |
|---|---|
| `apps/studio/vfx` (Kỹ năng VFX, Thư viện VFX, test rooms) | 1,021 |
| `apps/studio/*.ts` (frame of the Studio, clips, notes, measuring, commands) | 912 |
| `apps/studio/avatar` (Xưởng nhân vật) | 832 |
| `apps/studio/ui` (shell, palette, the kit's demo page) | 331 |
| `characters`, `project`, `sfx`, `mount`, `arenas`, `stagekit`, the two pages | 399 |
| Studio Demo: names, controls, fight HUD, sounds | 358 |
| Landing page, local API | 90 |
| **To translate** | **about 3,940** |
| Pipelines (command-line output, chapters; never on screen) | 241, left alone |

355 of them are sentences with values inside, where word order and English plurals matter. 82 test files contain Vietnamese and about 512 of their lines read a label or assert on one.

**Vietnamese names are also identifiers**, which is the main risk:

- A tab is known by its label: `{ id: "Soi clip" }`, `pane("Ghi chú")`, `tab:Ghi chú`, `dock:Hiệu năng`, and the contract of each workspace in `workspaces.ts`.
- The label goes into addresses (`&tab=Soi+clip`) and into every saved state that carries `tab` or `dock`: notes, snapshots, QA bundles.
- Command groups are compared by their words (`ORDER` in `guide.ts`), and tests open tabs by name.

Translating a label today would break old links and notes. So identifiers come first.

Also found: dates and numbers are fixed to Vietnamese formats in about 20 places; `check-ui.mjs` rejects English words that the glossary lists as "Không dùng"; the workshop's kit has a language setting of its own (`apps/api/avatar/store/settings.mjs`), English for a project's store.

## Decisions in this plan

| Topic | Choice | Why |
|---|---|---|
| Default | English in every browser until the user picks another. The browser's own language is not followed | The user's word |
| Where the choice lives | This browser, for every project, like the theme. Never in a link, a note or a project | A link from one person must not change another's language |
| How it is written | The English text stands in the code: `t("Timeline")`. One file, `apps/studio/lang/vi.json`, maps English to Vietnamese | Code reads in the default language; a missing translation shows English, never a key or a blank |
| Same English, two meanings | A context: `t("Light", "stage")` and `t("Light", "theme")` | "Sáng" and "Nhẹ" are both "Light" |
| Values and plurals | `t("{n} frames at {fps} FPS", { n, fps })`, `tn("{n} frame", "{n} frames", n)` | No glued fragments, so each language keeps its word order. Vietnamese uses one form |
| Dates and numbers | `Intl` through one helper: `en-US`, `vi-VN` | Replaces the fixed places |
| Loading | A Vietnamese page gets the words as one plain script before its modules (`studioWords` in `vite.config.ts`, from `apps/studio/lang/vi.json`); English loads nothing extra | No flash of the other language, and `t()` works anywhere. One more file at start-up. An awaited import was tried first: one top-level `await` made Rollup cut the Studio into 19 more files |
| Switching | The page reloads on the same item, clip, frame and camera, through the state the address already carries. Unsaved work asks first, as when a project closes | Redrawing 3,900 texts live would touch every panel; a reload cannot leave half a screen behind |
| No library | About 100 lines of our own | Two languages, no grammar beyond a plural |
| Project content | A project writes its labels with `say("Crimson vortex", "Xoáy đỏ")` of `packages/project-api/words.ts`, which gives the text of the page's language. A plain string shows as it is | A project written in one language keeps working, and every place that takes a label still takes a string |
| What the user wrote | Notes, project names, presets and characters are never translated | |
| Requests to an agent | In the interface's language. The kit's own setting follows it | The user reads them before copying |

**Names that stay as they are in both languages:** HIYUKI, Tạ Hồi Yến, Tacet Construct, Charakuru, clip codes, and the names of moves (Hồng Nguyệt, Ngọc Liệt). In English a move's name carries its meaning under it, on the landing page and in the move list ("Crimson Moon").

### Main terms

The glossary (`.agents/skills/studio-ui/references/terms.md`) is the source for both languages. Its main terms:

| Vietnamese | English | Id |
|---|---|---|
| Nhân vật | Character | `character` |
| Xưởng nhân vật | Character workshop | `charakuru` |
| Hoạt ảnh | Animation | `animation` |
| Kỹ năng VFX | Skill VFX | `vfx` |
| Phòng tập | Training room | `arena` |
| Thư viện SFX | SFX library | `sfx` |
| Thư viện VFX | VFX library | `library` |
| Dòng thời gian | Timeline | `timeline` |
| Soi clip | Clip inspector | `clip` |
| Ghi chú | Notes | `notes` |
| Hiệu năng | Performance | `performance` |
| Trúng đòn, Vung, Hủy đòn | Hit, Swing, Cancel | |
| Theo máy, Sáng, Tối | System, Light, Dark | |

## Rounds

The interface stayed Vietnamese by default until L8, so `main` never showed half a translation. L0 and L2 to L6 went in as one pull request, the others one each.

| Round | Work | Done when |
|---|---|---|
| L0 | **Identifiers.** Fixed ids for tabs and dock tabs (`apps/studio/tabnames.ts`); labels apart from them. Old names stay as aliases for links, notes, snapshots and `__studio.ui` | An old link and an old note with `tab=Soi clip` open the same place; no id contains a Vietnamese letter |
| L1 | **Language core.** `apps/studio/lang/`, the switch (rail foot, project list, Ctrl+K), `lang` on `<html>`, dates and numbers, the checker below | Both languages switch and come back after a reload on the same frame; load budget kept |
| L2 | **Frame.** Shell, rail, top bar, palette, commands, guide, dialogs, errors, start-up, project list, project panel | The palette finds a command by its name in either language |
| L3 | **Nhân vật, Hoạt ảnh.** Book, rig, materials, clip list, transport, timeline, clip inspector, notes, measuring | |
| L4 | **VFX.** Kỹ năng VFX (moves, shader, dossier, compare), then Thư viện VFX and its rooms: two pull requests | |
| L5 | **Xưởng nhân vật.** Seven steps, marks, requests to an agent, error words | An agent request is complete in each language |
| L6 | **Sounds, practice, Studio Demo.** Thư viện SFX, Phòng tập, fight HUD, the project's labels through `Text` | A package with plain strings still passes `projects-matrix.mjs` |
| L7 | **Landing page.** Both languages in the page, the wrong one hidden before the first paint, English without scripts. Done | `tests/landing.mjs` passes in both; the headline fits from 320 px |
| L8 | **English by default.** API messages, the guide, README, `$studio-ui`, the landing page's pictures of the Studio; the default flips; the full gate and the whole-Studio sweep in both languages | No Vietnamese on an English screen outside names and what the user wrote |

L2 to L7 each end with the same check in both languages: no text cut off at 1024x700, 1366x768 and 1920x1080, axe clean, light and dark. English is often longer on buttons and shorter in sentences, so widths are measured, not assumed.

## Checks

- **`tools/test/words.mjs`, part of the gate.** Reads the code's syntax tree: every `t()` has a Vietnamese entry with the same `{values}`, no entry is unused, and the count of Vietnamese literals left in each folder may only go down. That last rule keeps new Vietnamese text out while other sessions work.
- **`tests/studio-ui.mjs` `screens`, light and dark.** Opens every workspace, tab and test room in both languages: no Vietnamese on an English screen but names, no text or placeholder cut off, axe clean, and the same parts under each move. This took the place of the planned test language with stretched English, which measures invented widths.
- **Existing tests** choose Vietnamese in one shared place, `tests/lib/vietnamese.mjs`: every browser context starts with it unless the test asks for `studioLang: 'en'`, or `null` for a browser that never chose. A test that looks for a control should use its command or `data-*` hook, never its words.
- **What no check sees: a wrong meaning.** One Vietnamese word can need two English ones: "Đỉnh" is a vertex of a mesh and the peak of a sound, "Làm lại" is Redo and Go back. Read the English on the screen it stands on.

## Working beside the upgrade loop

Both sessions write new texts through `t()`, with the Vietnamese in *vi.json*, in the block of the folder the text stands in. Two branches that add entries to the same block meet in a conflict that keeps both lines.

## Decided by the user (2026-12-22)

1. **Names of moves in English:** the name stays ("Hồng Nguyệt") with its English meaning under it.
2. **English becomes the default in L8**, when every screen is translated.
