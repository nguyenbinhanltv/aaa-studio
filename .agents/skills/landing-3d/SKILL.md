---
name: landing-3d
description: How to change the scene of the site's front page (apps/landing/scene), the story of one sword strike drawn live with Three.js in ink, moulded plastic and cut paper. Use this skill whenever you add, change, move or fix a chapter, a camera shot, a material, a shader, the cut between two chapters, the move of the fighter, what the visitor's hands do in the picture, the still pictures for reduced motion, the picture on a phone, or the speed of that page, also when the request only says "the landing page", "trang chủ", "make the opening stronger" or "the picture covers the words". Covers the one idea and what must never come back, the map of files, the contract of a chapter, the steps to change or add one, the rules and budgets, and how to check. Not for the Studio's own interface (studio-ui), not for a character, a clip or an effect of a project, and not for the docs site.
---

# The front page's scene

The plan, with the story, the budgets and the reasons, is [docs/planning/landing.md](../../../docs/planning/landing.md). Read its story table before you change a chapter, and correct it in the same change.

## 1. The one idea

One stroke of ink becomes a strike. The fighter, the pose and the move stay the same from the first screen to the last; the material changes: ink for the drawing, plastic for the body, cut paper for the frames, vermilion for the effect, the same line shivering for the sound. The cut, a thin vermilion line that leans like the strokes of the mark, is the only transition. Paper white, ink black, one vermilion; the same picture in light and dark.

**Never bring back:**

- A screenshot, a loop, a video, a photo or a model file. Every picture is computed on the page.
- A character, a clip or an effect of a project. The fighter is made for this page and has no face.
- The look of the user's personal site, alandev.io.vn: a night rooftop, a round hall, blue wire lines, clouds of particles, thin wide white type.
- Fades, fly-throughs from place to place, a camera that rolls, sound before a button is pressed.

## 2. The files

Paths are written in full: `tools/test/docs.mjs` then finds one that no longer exists.

| File | Holds |
|---|---|
| `apps/landing/page.html` | Every word in both languages, the eight chapters with their length `--len` and resting place `--rest`, in hundredths of a window's height |
| `apps/landing/page.css` | Where the words of each chapter stand; the modes `.scene`, `.story.live`, `.still` |
| `apps/landing/page.ts` | Chooses the mode, turns what the visitor does into `hands`, marks the job, the step or the fact that is told with `data-on` |
| `apps/landing/blow.ts` | The two sounds, made in the browser |
| `apps/landing/scene/world.ts` | What all worlds share: `View`, `Chapter`, `SIDE`, `Shot`, `along`, `ease`, `MEET`, `place`, `slim` |
| `apps/landing/scene/story.ts` | Which world draws which chapter; `JOINED`, `FILLED`, `fit` |
| `apps/landing/scene/stage.ts` | The canvas: one picture a frame, the cut, warming, the governor, a lost context |
| `apps/landing/scene/scroll.ts` | The place in the story, with a spring |
| `apps/landing/scene/still.ts` | One picture a chapter, without motion |
| `apps/landing/scene/hands.ts` | What passes between the page and its pictures |
| `apps/landing/scene/strike.ts` | The move: `pose(f)`, 36 frames, the hit on 13 |

| Ink | Holds |
|---|---|
| `apps/landing/scene/ink/ink.ts`, `apps/landing/scene/ink/shaders.ts` | The pot: strokes, sorting, one draw |
| `apps/landing/scene/ink/figure.ts`, `apps/landing/scene/ink/sweep.ts`, `apps/landing/scene/ink/sound.ts` | The fighter, the red strokes, the line of the sound |
| `apps/landing/scene/ink/opening.ts`, `apps/landing/scene/ink/action.ts`, `apps/landing/scene/ink/seal.ts` | Chapters 0 and 1, 4 and 5, 7 |

| Plastic | Holds |
|---|---|
| `apps/landing/scene/plastic/solids.ts`, `apps/landing/scene/plastic/fighter.ts` | The shapes, the 34 parts |
| `apps/landing/scene/plastic/table.ts`, `apps/landing/scene/plastic/shaders.ts` | The lamp, the floor and the passes |
| `apps/landing/scene/plastic/wake.ts`, `apps/landing/scene/plastic/print.ts` | The sweep, the printed sheet with the mark, the name and the numbers |
| `apps/landing/scene/plastic/body.ts`, `apps/landing/scene/plastic/box.ts` | Chapters 2 and 6 |

| Paper | Holds |
|---|---|
| `apps/landing/scene/paper/figure.ts`, `apps/landing/scene/paper/sheets.ts` | The outlines, the distances to them |
| `apps/landing/scene/paper/stack.ts` | The shader of the stack |
| `apps/landing/scene/paper/time.ts` | Chapter 3 |

Units are metres, y up. The fighter stands at the origin and faces +z; seen from az -90 they face right.

## 3. The contract

- **`Chapter`** is `warm()`, `draw(t, view)` and `dispose()`. `t` runs 0 to 1 while the chapter is pinned. `draw` must give the same picture for the same `t`, `view` and `hands`, in any order, forward and back: no simulation, no `Math.random()`. Only a frame that is picked on the slider is gone to in its own time. It makes what is still missing itself.
- **The cut comes in during the first screen of a chapter,** until t = 100 / `--len`. Over that time the chapter before it is drawn at t = 1. So a chapter that is cut to holds its first shot until then, and one that is cut away from ends on its last.
- **`MEET`** names the shots two materials share: `strike` on frame 13, `guard` on frame 0. Both sides of such a cut use the same shot and the same pose. A chapter in `JOINED` goes on in the picture before it, and only the words are cut: its first shot is the last one there.
- **`place(camera, shot, view)`** is the only way to set a camera. It keeps a narrower window from cutting the sides off, leans with the pointer and applies `View.fit`.
- **`SIDE`** is the last thing in a shader that draws on the canvas: copy `view.side` into `uSide` and multiply the premultiplied colour and its alpha by `side()`. Set the scissor to `view.box`, which is in pixels of the buffer; `setScissor` wants them divided by the pixel ratio. Leave the render target, `autoClear` and the scissor as you found them.
- **Tall windows** have a composition of their own (`view.tall`, the `tall` shots, drawn for 390 by 844). `FILLED` in `apps/landing/scene/story.ts` says which part of its height the picture fills; `fit()` moves and scales that part into the place the words leave. Change `FILLED` with the shot.
- **`hands`** is written by `apps/landing/page.ts`, followed by `touch()`, and read by the chapters. The other way go only `step`, `frame`, `layers` and `layer`, so that the words can follow the picture. A chapter never touches the page.

## 4. Change a chapter

1. Read its row in the plan and look at it as it is, in both forms, at t = 0, at its rest, at 1 and in both cuts.
2. Change the shots first, then the pose or the timing, then the material. Write a path as `[t, shot]` and name a shot twice where the camera should rest.
3. Keep the side of the words empty (`apps/landing/page.css`, "Where the words stand"). Chapter 3 also reckons with the place of its words in `apps/landing/scene/paper/time.ts`, where the stack leaves a window for them. If the words change, change both languages.
4. Look at the cut on both sides again. Into chapters 2, 3 and 4 the figure and the floor must meet on the line. Into 6 and 7 the picture changes: there neither side may stay empty while the line crosses.
5. Correct the plan's row.

## 5. Add a chapter

1. `apps/landing/page.html`: a `section.chapter` with an id, `--len`, `--rest` and `.words` in both languages, and its link in `.ruler`.
2. `apps/landing/page.css`: `.scene #<id> .words`, once for wide and once for tall.
3. `apps/landing/scene/story.ts`: the id in `WORLDS` and `FILLED`; in `JOINED` if it goes on in the picture before.
4. The world: a file for the chapter beside the others of its material, returned from the file that gathers them (`apps/landing/scene/ink/chapters.ts`, `apps/landing/scene/plastic/chapters.ts`). A new material is a folder of its own, loaded with `import()`.
5. `apps/landing/scene/hands.ts` and `apps/landing/page.ts`, if hands have work there. A slider or a button, so that a keyboard can do it too; it is hidden without motion.
6. `apps/landing/page.ts` (`told`, `label`) and `tests/landing.mjs` ask for some chapters by their number: a chapter put in the middle moves them. The test also counts eight.
7. Both neighbours: the shot they hand over has changed.

## 6. Rules

- **Colour:** premultiplied sRGB straight to the canvas, no tone mapping, no colour conversion by three. The paper is the page's own background, so the canvas has no edge. The colours stand in `COLOURS` (`apps/landing/scene/ink/ink.ts`, `apps/landing/scene/plastic/table.ts`), `THEMES` (`apps/landing/scene/paper/time.ts`) and the line in `apps/landing/scene/stage.ts`: change them together with `apps/studio/styles/tokens.css`. End a gradient with a dither.
- **Everything can be thrown away and made again.** Each buffer, texture, target and material is disposed; after a lost context the whole scene is built anew.
- **`warm()` in pieces:** one program, one part, one sheet a call, short enough to fit between two frames, true when nothing is left.
- **No new objects in every frame** where it can be avoided. In ink put strokes into `ink.group(key, …)`: a group is painted again only when its key changes; those that change most stand last.
- **Budgets:** 60 draw calls a frame on a desktop, 40 on a phone; median 8 ms a frame on an M1; 150 MB of textures and targets, 50 on a phone; pixel ratio at most 2, on a phone 1.75; 400 KB compressed before scrolling. `view.low` asks for less detail.
- **At most 3 flashes a second,** at any scroll speed.
- **Pause** stops all that moves by itself: only `view.time` may drive it. **Reduced motion** gets one picture a chapter, drawn at `--rest`: that moment must say what the chapter says.
- **Both themes, both languages, tall and wide:** nothing is done in one of them.
- **The visitor keeps their place.** Whatever changes the length of the page or the mode goes through `mode()` in `apps/landing/page.ts`, which goes back to the chapter and the moment in it. Do not call `scrollTo` with a height you have kept.
- **Nothing jumps when the scene comes:** the first chapter has the class `first` from the start. A rule for its words is written for `#top.first`, not for `.scene #top`.
- **Words that are cut away are clipped, never hidden** (`data-away`): a screen reader reads them, and a search in the page finds them where their chapter rests.
- No downloads, no new library, no font.

## 7. Check

Run from the root of the repository, headless and muted. To look at it while you work, `VITE_FRONT_ONLY=1 npx vite` serves the page; a browser that draws in software needs `/?scene`. Give the server a port of its own and stop it afterwards.

1. **Look at the pictures,** before any test: 1440 × 900, 390 × 664, 320 × 640 and 834 × 1112; light and dark; every chapter you touched at its rest; both sides of each cut it has, early, in the middle and late. Look for words on the figure, a figure cut off by the window, a jump of the figure or the floor at the line, an edge of the canvas against the page.
2. `npx tsc --noEmit`.
3. `node tests/landing.mjs work/<name> <part>`, against a build of the Studio (`npx vite build --outDir work/<name>`); the test builds the page itself. The parts share nothing, so run those you need (below), and all of them, with no part named, at the end.
4. `node tools/test/words.mjs` after a change of words, `node tools/test/docs.mjs` after one of the plan.

| Changed | Parts |
|---|---|
| A shot, a pose, a material | `story` (each chapter at its rest, words that can be read on the picture, draw calls and triangles), `cuts` (both sides of every cut), `flashes` |
| Words, or where they stand | `files`, `widths` (320 to 2560 px, played and still), `story`, `plain` |
| What hands do | `hands` (by keyboard; also the pause and a lost WebGL context) |
| The modes, the length of a chapter, `apps/landing/scene/scroll.ts` | `places` (links, reload, back, a turned phone, a lost card, a search in the page) |
| `apps/landing/scene/still.ts`, `--rest` | `still`, `plain`, `widths` |
| Imports, a new world, weight | `page` (what loads before scrolling, axe), `dev` |

Say what you looked at and what you could not measure. A frame time from a software renderer says nothing about a graphics card.
