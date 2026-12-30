# Landing page: one stroke

The site's front page as a story in space, drawn live with Three.js. **Status: asked for by the user on 2026-12-26; P0 to P2 are built.** It replaces the wall of pictures and loops of 2026-12-22. The page is `apps/landing/`; a Studio on your own computer opens the project list at `/`.

What the user asked for, and what each point means here:

| Asked | Means |
|---|---|
| A Three.js page that tells a story by scrolling, with real depth and animation of its own | One scene behind the words, a camera on a written path, one move of one fighter from the first screen to the last |
| No screenshot, no video capture, no still taken from the Studio or an editor | Every picture is computed on the page: strokes, parts, sheets and light. The build holds no photo, video or model file, and a test says so |
| Unique, new, completely different from alandev.io.vn, and fit for the Studio | No night, no blue wire lines, no clouds of particles, no lamps, no thin white capitals on black, no control strip along the bottom |
| Research, then skills, then a plan in P0 to P2, then code | The four parts of this page |

## The idea

**One stroke of ink becomes a strike.** The Studio's mark is three rising strokes of a sword. The page takes one of them and follows it: it is a drawing, then a body, then a row of frames, then a hit, then a sound. The fighter, their pose and the move stay the same; what changes is the material, because each room of the Studio works on another part of the same strike.

| Material | Stands for | Room of the Studio |
|---|---|---|
| Black ink, a brush stroke with thickness | The drawing it starts from | Character workshop, step 1 |
| Moulded white plastic, parts and joints | The body | Character, Character workshop |
| Cut paper, one sheet a frame | Time | Animation |
| Vermilion ink | The effect | Skill VFX, VFX library |
| The same line, plucked | The sound | SFX library |

Two rules hold it together:

1. **The cut is the only transition.** A thin vermilion line, tilted like the strokes of the mark, crosses the screen; behind it the same pose goes on in the next material, and the words are cut along the same line. No fades, no fly-throughs from place to place.
2. **Flat, then deep.** At a cut the picture is a print: the fighter straight from the side, through a long lens, in the same place on both sides. Then the camera comes near and goes round, and the print turns out to be a space. The last two cuts, to the box and to the empty sheet, change the picture too.

Paper white, ink black, one vermilion. Three styles were built as real frames before this was chosen: a model kit, one brush stroke, and time cut through paper. Each is the strongest at one thing, so each became the material of its chapter.

## Research

Read and checked at the source on 2026-12-26 by one reader and one sceptic for each topic: 100 facts, 25 of them corrected. What could not be opened is not in this table.

| Reference | Technique | Performance risk | Ours |
|---|---|---|---|
| [drei ScrollControls](https://github.com/pmndrs/drei/blob/master/src/web/ScrollControls.tsx) | Damped scroll drives camera and HTML together | A scrolling box of its own over the canvas: the page itself no longer scrolls; needs React | The page scrolls by itself. One sticky canvas reads the position once a frame |
| [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) | `scrub` as the seconds an animation takes to catch up | 46.5 KB; its [terms](https://gsap.com/community/standard-license/) did not fit a page under AGPL-3.0, the licence at the time | A spring in closed form, 20 lines, the same at 30 and 120 Hz |
| [Critically damped springs](https://theorangeduck.com/page/spring-roll-call) | Exact at any frame time; trails by half-life / ln 2 | None | Half-life 0.08 s for a wheel, 0.05 s for a finger |
| [WebGL-Scroll-Sync](https://github.com/lusionltd/WebGL-Scroll-Sync) | Why words and picture drift apart while scrolling | Its cure draws half as many pixels again | Words and canvas are both pinned while a chapter plays, so nothing can drift |
| [Oryzo, making-of](https://blog.lusion.co/oryzo-bts-part-2-7-3d-design-and-motion-graphics) | The camera path is known, so detail goes where it looks | Its splats and textures are large | Bristles, bevels and small parts only where the camera rests; bare paper between |
| [Inkwell](https://www.awwwards.com/inkwell-a-scroll-driven-narrative-for-ais-most-stealth-player.html) | Acts in one scroll, a map that shows the place | A physics engine and 90 pictures | The map is a frame ruler whose ticks are links |
| [Scrolljacking, NN/g](https://www.nngroup.com/articles/scrolljacking-101/) | Long hijacked stretches disorient people, phones worst | – | Never slow, snap or take over the scroll; something always answers a gesture |
| [Sphere occlusion](https://iquilezles.org/articles/sphereao/) and [fog](https://iquilezles.org/articles/fog/), Inigo Quilez | Contact shade and distance by formula | Cost grows with each sphere | Fog to the exact colour of the page, so the canvas has no edge |
| [Wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/), Lagarde | One value darkens and glosses a wet surface | Two blends | Ink is black and shiny where the brush pressed, dry and streaked where it ran |
| [Translucency](https://colinbarrebrisebois.com/2011/03/07/gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look/), DICE | Light through thin parts from one thickness value | One read | The cut edges of the paper and the clear parts carry light |
| [Banding](https://loopit.dk/banding_in_games.pdf), Gjøl | Noise of one step before the 8-bit write | Two random values a pixel | One dither at the end of every shader; white gradients need it most |
| [Globe of GitHub](https://github.blog/engineering/engineering-principles/how-we-built-the-github-globe/) | Steps quality down when frames are missed | A phone in Low Power Mode holds 30 on purpose and looks slow | A governor that lowers the resolution in three steps, and goes back to full size for good when a smaller picture is not faster |
| [Vietnamese Typography](https://www.vietnamesetypography.com/design-challenges/) | Marks need room; stacked capitals reach 1.01 em | Clipped lines | Headline lines at 1.02 in English and 1.16 in Vietnamese; every width is tested in both |
| [Your House](https://olafureliasson.net/artwork/your-house-2006/), Eliasson | A room cut out of 454 sheets | Hundreds of layers of overdraw | 36 sheets, met one after the other by each pixel's ray in one draw, and it stops at the first full one |
| [Spatial Calligraphy](https://www.teamlab.art/w/spatialcalligraphy-forest/), teamLab | A brush stroke with depth and force | One ribbon | Not the idea of a stroke, but what it turns into: a fighter with 36 poses, then a kit of parts, then paper |
| [three.js showcase](https://threejs.org/), [Der Baukasten](https://www.der-baukasten.com/), [Cascadeur](https://cascadeur.com/) | What this field looks like today: places to walk through, toys on black, editor videos | 12 video tags on one front page | White, few and large shapes, nothing pre-recorded |
| [Picture tests of three.js](https://github.com/mrdoob/three.js/blob/dev/test/e2e/puppeteer.js) | Frozen clock, seeded chance, software renderer | A developer's graphics card differs in a third of the pixels | Chance is a formula, so a place in the story always gives the same picture; `/?scene` lets a software renderer draw it for the tests |

What the research decided:

| Question | Decision | Rejected |
|---|---|---|
| Renderer | `WebGLRenderer` of three 0.180, shaders of our own in GLSL | WebGPU with TSL: 85 KB more, still experimental by three's own [manual](https://threejs.org/manual/pages/webgpurenderer.html), no gain here |
| Scroll | Native, `position: sticky`, own driver | ScrollControls, GSAP, Lenis, Theatre.js (no release since May 2024) |
| Colour | No tone mapping. Paper, ink and vermilion leave the shader as the page's own tokens | ACES and AgX grey the paper and bend the red |
| Depth of field | Inside the shaders of the ink and of the open sheets, by distance. Never on what the words speak of | A blur pass over the picture: 41 reads a pixel |
| Shadows and occlusion | Plastic: one shadow map and one occlusion pass. Paper and ink: by formula | Screen-space passes for everything |
| Type | Words are HTML, always. Phudu 700 and Be Vietnam Pro, as before | Words only in WebGL; new fonts |
| Models | None. Shapes are computed in the browser, part by part, between frames | GLB with a decoder; the workshop's characters |

## Skills

Who does what. No skill covered a story camera, shaders for a web page or their tests, so this page got one of its own.

| Phase | Work | Skill |
|---|---|---|
| Research, story | Reading, checking, words in two languages | `workflow-authoring` for readers with sceptics |
| P0, P1 | Timing of the strike: wind-up, contact, follow-through | `aaa-combat-animation` (its timing and contact parts; no rig, no clip) |
| P0, P1 | Sweep, splash, dissolves, cost of each shader | `aaa-combat-vfx` (its frame contract `seek(frame)`, swept ribbons, GPU attribution; it leaves site graphics out, so nothing else of it) |
| P1 | Parts, bevels, panel lines, levels of detail | `aaa-character-3d` (its hard-surface part) |
| P0 to P2 | Tokens, buttons, focus, wording rules | `studio-ui` (tokens and accessibility; the page is not the Studio's interface) |
| P2 | Bugs, repetition, safety | `code-review`, `simplify`, `security-review` |
| After this round | Every change to the scene | [`landing-3d`](../../.agents/skills/landing-3d/SKILL.md): the idea, the files, the contract of a chapter, the rules, how to check |

## Architecture

```mermaid
flowchart LR
  scroll[Page scroll] --> driver
  hand[Pointer, keys, buttons] --> hands[hands.ts: what the visitor did]
  subgraph page["HTML and CSS: every word, works alone"]
    chapters[Eight chapters, pinned by CSS]
  end
  chapters -- "tops, cached" --> driver[scroll.ts: one read a frame, spring]
  driver -- "chapter, 0 to 1, cut" --> stage[stage.ts: one canvas]
  story[story.ts: which world draws a chapter, where the words leave room] --> stage
  stage -- "View: size, theme, time, side of the cut" --> ink & plastic & paper
  strike["strike.ts: pose(f), 36 frames"] --> ink & plastic & paper
  hands --> ink & plastic & paper
  ink[Ink] --> canvas
  plastic[Plastic] --> canvas
  paper[Paper] --> canvas
  stage -- "clip-path, the same line" --> chapters
  canvas[Canvas] --> governor[Governor: frame times]
  governor -- "resolution" --> stage
  story --> still[still.ts: one picture a chapter, no motion]
  still --> ink & plastic & paper
```

- **The page comes first.** Headline, words, links and install commands are HTML and are painted before any of this loads. Nobody waits: the paper is empty for a moment, then the fighter is painted on it, stroke by stroke. Ink comes with the scene; plastic and paper are fetched after it, the nearest chapter first, and made ready in small pieces while nothing moves.
- **One source of motion.** `pose(f)` gives the joints at any frame, from the original move made for this page. Ink, plastic and paper are three ways to draw it, so the cuts into chapters 2, 3 and 4 find the same pose on both sides.
- **Two sides of one screen.** During a cut both materials are drawn. Each gets its half-plane as a uniform (`uSide`), which the last shader of every world multiplies in (`SIDE` in `apps/landing/scene/world.ts`), so the edge is smooth. A scissor box round that half keeps the rest of the screen from being computed. The words are clipped by the same line.
- **A place for the words.** A wide window has them on one side, and the composition leaves that side empty. A tall one has them below: there the picture is moved and scaled into the room they leave (`fit()` in `apps/landing/scene/story.ts`, `View.fit`), and in a cut it goes from the room of one chapter to that of the next.
- **Words that do not fit are not squeezed.** When the words of one chapter are higher than the window, or a tall window leaves less than a quarter of its height for the picture, the whole page is the still one.

### Story

A chapter is pinned while it plays and overlaps the next by one screen, in which the cut passes. *t* runs 0 to 1 inside a chapter. The lens is given in degrees from top to bottom.

| # | Chapter | Arc | What happens | Camera | Hands |
|---|---|---|---|---|---|
| 0 | **Make characters. Build moves. Fight.** | Hook | The fighter is painted stroke by stroke, draws back, strikes once and stays on the hit. One great vermilion stroke comes from close to the eye, below the headline, and sweeps round the figure | Near the side, a little from below, 23° | – |
| 1 | **One strike is four jobs.** | Problem, depth | The same picture goes on, only the words are cut. Body, motion, effect and sound come apart in depth, each with its name; the one that is told is inked, the others are pale. Then they close again on frame 13 | Goes round towards the front, 26°, and back to the side | – |
| 2 | **A drawing becomes a body.** | Core craft | Cut: ink to plastic. The figure stands up, comes apart into its 34 parts, is numbered and measured, goes together in the order of a building sheet and takes its guard. The seven steps of the workshop are named beside it | Side, 14°, then round it at 20° to 22°, back to the side | A slider turns the figure |
| 3 | **Thirty-six frames. Stand in any of them.** | Core craft | Cut: plastic to paper. A stack of sheets, one for each frame, opens into a row. The eye passes between thin plies. Pale sheets stay close to the page colour as they lift away. The stack closes on frame 13 | Side, along the row, through the plies, side | A slider picks a frame; scrolling lets go of it |
| 4 | **Frame 13. The hit.** | Core craft, stage | Cut: paper to ink. The clip's timeline is painted at the fighter's feet: the bar of the effect, the line of the sound, the tick of frame 13 | Side, then near with a wider lens, 28°, a little from above | Two sliders move effect and sound; a button plays the strike with its two sounds, and the page says what comes too late or too early |
| 5 | **Do it yourself, or ask.** | Proof | The same picture goes on. A request changes the sweep: wider, two frames earlier, black | A little behind the side, 30°: the fighter stands on the left, the words on the right | Three requests; **Undo** takes the last one back |
| 6 | **What you get.** | Proof | Cut: ink to plastic. The open box of a model kit: the frame of parts lies down in its tray, the lid with the mark closes over it, the finished fighter stands beside it. The words are five facts | From the front, rising, 22° | – |
| 7 | **Your move.** | Way in | Cut: plastic to ink. The line of the sound runs over the ground and the mark is pressed on the paper, stroke after stroke. Install commands, docs, GitHub | Front, 23° | Draws on the paper, or a button paints a stroke |

On a phone the four jobs stand as a row of names and the five facts as a list, and the text of the one that is told stands below them. The facts do so in a window lower than 840 px too.

The camera rests on a shot that its path names twice, and goes from shot to shot on a plain smoothstep; the spring rounds its corners. A jump of more than 1.6 screens is taken at once, it never flies. The camera never rolls.

### Assets without a screenshot

| Rule | |
|---|---|
| Scale, origin | 1 unit = 1 metre. The fighter is 1.75 m tall, stands on y = 0 at the origin, faces +z; their left is +x. Sword about 1 m. The page's camera looks from −x, so the fighter faces right |
| Clock | 30 frames a second, 36 frames, the hit on 13. Everything is a function of *f*; no simulation, so any frame can be drawn at any time, forward and back |
| Ink | Strokes swept along curves on the joints; one buffer, one draw, sorted by depth, and a second draw for their shade on the ground. Bristles are one tile computed once |
| Plastic | 34 parts from planes, lathes and shells, made one at a time while the page is idle, in two levels of detail. One mesh, moved by a matrix for each part |
| Paper | 36 outlines, and the moments round the hit, as distances in two texture arrays, computed from polygons. The whole stack is one draw; when it is open, a small one before it finds how far each ray is free |
| Textures | Computed, never downloaded, so there is nothing to compress: 8-bit where 8 bits do, smaller on phones |
| Letting go | Every world has `dispose()`. After a lost context all of them are given back and made again; the still page gives its canvas back when its pictures are drawn |
| Fallback | Without JavaScript, without WebGL 2 or with WebGL in software only: the words, in the order of the page, without a picture |

| Budget | Desktop, 1440 × 900 | Phone, 390 × 844 |
|---|---|---|
| Before scrolling, everything | 400 KB compressed | 400 KB |
| Of it before the scene | 130 KB | 130 KB |
| Draw calls a frame | 60 | 40 |
| Triangles a frame | 150,000 | 60,000 |
| Textures and targets | 150 MB; measured: 119 at pixel ratio 1, 143 at 2 | 50 MB; measured: 42 |
| Pixel ratio | up to 2 | up to 1.75; 1.5 for still pictures |
| Frame | median 8 ms on an M1; measured: a whole ride at reading speed on 2880 × 1800 pixels keeps 60 a second, longest wait 19 ms | not measured on a real one; the governor lowers the resolution when frames come late |
| Flashes | at most 3 a second, at any scroll speed | the same |

### Modes

The mode is a set of classes on `<html>`, chosen by `page.ts` and again when the window or the setting of the system changes.

| | Moving: `scene story live` | Paused (button in the bar) | Still: `scene still` | Words only: no class |
|---|---|---|---|---|
| When | WebGL 2 on a graphics card, and the words fit | The visitor's choice | Reduced motion, or a window too low or too narrow for the words | No JavaScript, no WebGL 2 or only in software, or the graphics card is lost, until it is back |
| Scroll | Drives the story | Drives the story | Normal flow | Normal flow |
| By itself | Cloth in the wind, the first strike | Nothing | Nothing | – |
| Picture | Every frame | On change | One a chapter, drawn by the same worlds where the story would rest (`scene/still.ts`), no cut | None |
| Hands | All | All | Links | Links |

The modes differ in length, so a height in the page says nothing about the chapter. `page.ts` notes the chapter and the moment in it before a change of mode or of the window, and goes back there; it does the same for a link to a chapter, a reload and the way back from another page. The first chapter stands from the start where the scene will have it (`.first`), so nothing jumps when the scene comes. Words that are cut away stand where their chapter rests (`data-away`): a search in the page and a screen reader's cursor bring the page to the picture that belongs to them.

`/?scene` in the address lets a software renderer draw too: the tests need it.

Nothing is heard before **Play it, with sound** is pressed, and the two sounds are made in the browser (`apps/landing/blow.ts`): no files. The page sends no measurements anywhere. A counter on the server would need the user's decision.

## Steps

| | Work | Done when |
|---|---|---|
| **P0** · done | Page in both languages with every word, working without a script · stage, scroll, story table, camera, cut, governor, lost context · ink and the first two chapters · the docs' pictures move to `apps/docs`, the folder of pictures and loops goes with its list | The page reads from top to bottom in both languages without JavaScript; the first chapters run |
| **P1** · done | Plastic, paper, vermilion, the line that sounds · choreography of all eight chapters · turning the figure, picking a frame, playing the strike, ask and undo, the visitor's stroke · the still page | Every chapter has its picture in both themes, on desktop and phone |
| **P2** · done | Tests: no picture, video or model in the build, budgets, flashes, both sides of each cut · accessibility, speed, reviews · the skill, documents | The checklist below |
| Later | A share picture drawn by the scene, structured data ([S3](seo.md#rounds)) | With round S3 of that plan |

## Risks

| Risk | Way out |
|---|---|
| A weak phone cannot fill the screen with ink | The governor lowers the resolution in steps: 0.8, 0.64, 0.5 of its full size. A phone or a machine with little memory also gets smaller tiles, fewer sides on the parts and fewer samples (`slim()` in `apps/landing/scene/world.ts`) |
| Android compiles shaders on the main thread | Programs are made one at a time behind the finished page, a chapter's own before it is reached (`warm()`) |
| Two materials during a cut cost double | Each is computed only inside the scissor box of its half |
| A picture behind words is hard to read | Words have a side of their own in every composition; contrast is tested on the rendered page, 4.5 : 1 |
| Scrolling makes someone ill | The page's own scroll, no roll, no lens kicks, a pause button, still pictures that follow the system's setting live |
| Red flashes | No flood of red; every scroll speed is tested against three flashes a second |
| A file of the scene does not come | Its chapters keep their words, the others their pictures. Chrome does not ask for a failed module again, so nothing is tried twice |
| Safari's bars move the layout | The canvas box is 100lvh, words sit inside 100svh, small changes of the height alone are ignored on touch screens |
| The look of a known painter or game | Own move, own figure without a face, no crane, mountain, bamboo or red sun |
| The docs show the Studio's screens out of this page's folder | They have a folder of their own, `apps/docs/media` |
| Search engines and assistants see less | They see more: every word is HTML, one language an address ([seo.md](seo.md)) |

## Before the first line of code

- [x] Research read, checked and in the table above
- [x] Three styles built as frames and compared; one chosen
- [x] What binds the page is known: languages cut by `tools/front-page.ts`, files under `/landing/`, the theme script, `tests/landing.mjs`, `tests/hosted.mjs`, `tools/host-check.mjs`, the docs' pictures
- [x] Skills assigned, the missing one described
- [x] The user's rules: work on a branch, a PR they merge; silent tests; no new character, no model file, no paid service

## Accepted when

- [x] The build of the page holds no `.jpg`, `.png`, `.webp`, `.mp4`, `.glb` or the like, apart from the Studio's icon
- [x] Both languages, both themes, 320 to 2560 px: no sideways scroll, no word under the picture
- [x] Without JavaScript, without WebGL, with reduced motion and after a lost context the whole story can be read
- [x] Every chapter can be reached and used by keyboard; axe finds nothing serious; motion can be paused; no sound before a button
- [x] The headline is the largest contentful paint; no layout shift; budgets hold
- [x] At most three flashes a second at any scroll speed
- [x] The frames of all chapters were looked at in both themes on desktop and phone
- [ ] The full gate is green

## What may be shown

| Material | On the page |
|---|---|
| The fighter | Original, made for this page out of formulas, without a face |
| HIYUKI, Tạ Hồi Yến, Tacet Construct | No. The page shows no character of a project any more |
| The 220 effects of the library | Named with their number, never shown as the page's own work |
| Phudu, Be Vietnam Pro | Yes, SIL OFL 1.1 (`LICENSES/phudu.txt`, `LICENSES/be-vietnam-pro.txt`) |
| Testimonials, user counts, customer logos, prices | None exist, none shown |

## Addresses

| Address | On the site | In a Studio on your computer |
|---|---|---|
| `/` | This page, English | Project list |
| `/vi` | This page, Vietnamese | – |
| `/studio` | Project list, behind the login | Project list |

Both languages stand in `apps/landing/page.html`, `data-l="en"` and `data-l="vi"`, and `tools/front-page.ts` makes a page of each ([why](seo.md)). The language button is a link to the other page and keeps the choice for the Studio. The landing page alone is public, from its own build (`VITE_FRONT_ONLY=1`); the Studio is behind a login ([deployment](deploy.md)).
