# Landing page: one stroke

The site's front page as a story in space, drawn live with Three.js. **Status: asked for by the user on 2026-12-26, in work.** It replaces the wall of pictures and loops of 2026-12-22. The page is `apps/landing/`; a Studio on your own computer opens the project list at `/`.

What the user asked for, and what each point means here:

| Asked | Means |
|---|---|
| A Three.js page that tells a story by scrolling, with real depth and animation of its own | One scene behind the words, a camera on a written path, one move of one fighter from the first screen to the last |
| No screenshot, no video capture, no still taken from the Studio or an editor | Every picture is computed on the page: strokes, plates, sheets and light. The build holds no photo, video or model file, and a test says so |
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
2. **Flat, then deep.** Each chapter opens like a print, seen through a long lens from the side, and turns out to be a space as the camera comes near and goes round.

Paper white, ink black, one vermilion. Three styles were built as real frames before this was chosen: a model kit, one brush stroke, and time cut through paper. Each is the strongest at one thing, so each became the material of its chapter.

## Research

Read and checked at the source on 2026-12-26 by one reader and one sceptic for each topic: 100 facts, 25 of them corrected. What could not be opened is not in this table.

| Reference | Technique | Performance risk | Ours |
|---|---|---|---|
| [drei ScrollControls](https://github.com/pmndrs/drei/blob/master/src/web/ScrollControls.tsx) | Damped scroll drives camera and HTML together | A scrolling box of its own over the canvas: the page itself no longer scrolls; needs React | The page scrolls by itself. One sticky canvas reads the position once a frame |
| [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) | `scrub` as the seconds an animation takes to catch up | 46.5 KB; its [terms](https://gsap.com/community/standard-license/) do not fit a page under AGPL-3.0 | A spring in closed form, 20 lines, the same at 30 and 120 Hz |
| [Critically damped springs](https://theorangeduck.com/page/spring-roll-call) | Exact at any frame time; trails by half-life / ln 2 | None | Half-life 0.08 s for a wheel, 0.05 s for a finger |
| [WebGL-Scroll-Sync](https://github.com/lusionltd/WebGL-Scroll-Sync) | Why words and picture drift apart while scrolling | Its cure draws half as many pixels again | Words and canvas are both pinned while a chapter plays, so nothing can drift |
| [Oryzo, making-of](https://blog.lusion.co/oryzo-bts-part-2-7-3d-design-and-motion-graphics) | The camera path is known, so detail goes where it looks | Its splats and textures are large | Bristles, bevels and small parts only where the camera rests; bare paper between |
| [Inkwell](https://www.awwwards.com/inkwell-a-scroll-driven-narrative-for-ais-most-stealth-player.html) | Acts in one scroll, a map that shows the place | A physics engine and 90 pictures | The map is a frame ruler whose ticks are links |
| [Scrolljacking, NN/g](https://www.nngroup.com/articles/scrolljacking-101/) | Long hijacked stretches disorient people, phones worst | – | Never slow, snap or take over the scroll; something always answers a gesture |
| [Sphere occlusion](https://iquilezles.org/articles/sphereao/) and [fog](https://iquilezles.org/articles/fog/), Inigo Quilez | Contact shade and distance by formula | Cost grows with each sphere | Fog to the exact colour of the page, so the canvas has no edge |
| [Wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/), Lagarde | One value darkens and glosses a wet surface | Two blends | Ink is black and shiny where the brush pressed, dry and streaked where it ran |
| [Translucency](https://colinbarrebrisebois.com/2011/03/07/gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look/), DICE | Light through thin parts from one thickness value | One read | The cut edges of the paper and the clear parts carry light |
| [Banding](https://loopit.dk/banding_in_games.pdf), Gjøl | Noise of one step before the 8-bit write | Two random values a pixel | One dither at the end of every shader; white gradients need it most |
| [Globe of GitHub](https://github.blog/engineering/engineering-principles/how-we-built-the-github-globe/) | Steps quality down when frames are missed | A phone in Low Power Mode holds 30 on purpose and looks slow | A governor that lowers resolution first, knows a steady 30, and stops after two changes of mind |
| [Vietnamese Typography](https://www.vietnamesetypography.com/design-challenges/) | Marks need room; stacked capitals reach 1.01 em | Clipped lines | Headline lines at 1.12, both languages composed on their own |
| [Your House](https://olafureliasson.net/artwork/your-house-2006/), Eliasson | A room cut out of 454 sheets | Hundreds of layers of overdraw | 36 sheets, met one after the other by each pixel's ray in one draw, and it stops at the first full one |
| [Spatial Calligraphy](https://www.teamlab.art/w/spatialcalligraphy-forest/), teamLab | A brush stroke with depth and force | One ribbon | Not the idea of a stroke, but what it turns into: a fighter with 36 poses, then a kit, then paper |
| [three.js showcase](https://threejs.org/), [Der Baukasten](https://www.der-baukasten.com/), [Cascadeur](https://cascadeur.com/) | What this field looks like today: places to walk through, toys on black, editor videos | 12 video tags on one front page | White, few and large shapes, nothing pre-recorded |
| [Picture tests of three.js](https://github.com/mrdoob/three.js/blob/dev/test/e2e/puppeteer.js) | Frozen clock, seeded chance, software renderer | A developer's graphics card differs in a third of the pixels | The same hook: chapter, time and seed are set from outside |

What the research decided:

| Question | Decision | Rejected |
|---|---|---|
| Renderer | `WebGLRenderer` of three 0.180, shaders of our own in GLSL | WebGPU with TSL: 85 KB more, still experimental by three's own [manual](https://threejs.org/manual/pages/webgpurenderer.html), no gain here |
| Scroll | Native, `position: sticky`, own driver | ScrollControls, GSAP, Lenis, Theatre.js (no release since May 2024) |
| Colour | No tone mapping. Paper, ink and vermilion leave the shader as the page's own tokens | ACES and AgX grey the paper and bend the red |
| Depth of field | Inside the ink's own shader, by distance. Never on what the words speak of | A blur pass over the picture: 41 reads a pixel |
| Shadows and occlusion | Plastic: one shadow map and one occlusion pass. Paper and ink: by formula | Screen-space passes for everything |
| Type | Words are HTML, always. Phudu 700 and Be Vietnam Pro, as before | Words only in WebGL; new fonts |
| Models | None. Shapes are computed in the browser, part by part, between frames | GLB with a decoder; the workshop's characters |

## Skills

What is in `.agents/skills` and the environment, and who does what. No skill there covers a story camera, shaders for a web page or their tests, so one is proposed.

| Phase | Work | Skill |
|---|---|---|
| Research, story | Reading, checking, words in two languages | `workflow-authoring` for readers with sceptics |
| P0, P1 | Timing of the strike: wind-up, contact, follow-through | `aaa-combat-animation` (its timing and contact parts; no rig, no clip) |
| P0, P1 | Sweep, splash, dissolves, cost of each shader | `aaa-combat-vfx` (its frame contract `seek(frame)`, swept ribbons, GPU attribution; it leaves site graphics out, so nothing else of it) |
| P1 | Parts, bevels, panel lines, levels of detail | `aaa-character-3d` (its hard-surface part) |
| P0 to P2 | Tokens, buttons, focus, wording rules | `studio-ui` (tokens and accessibility; the page is not the Studio's interface) |
| P2 | Bugs, repetition, safety | `code-review`, `simplify`, `security-review` |
| P2 on | Everything after this round | **New: `landing-3d`** |

**`landing-3d`**, to be written in P2 beside the others:

| | |
|---|---|
| Trigger | A change to the front page's scene: chapter, camera, material, cut, sound, its budgets or its pictures. Not the Studio's interface, not a character, not an effect of the library |
| Input | The chapter and what it should say; the frames as they are now |
| Output | Frames of every chapter it touched (both themes, desktop and phone), the budget table, the changed words in both languages |
| References | `story.md` (table, camera, cut), `materials.md` (the five materials and their rules), `checks.md` (pictures, budgets, accessibility) |
| Checklist | Pose and lens agree on both sides of a cut · nothing important under the words · both languages, both themes, 320 px to 2560 px · still pose for reduced motion · budgets hold · no picture file in the build |

## Architecture

```mermaid
flowchart LR
  scroll[Page scroll] --> driver
  pointer[Pointer, keys, buttons] --> state
  subgraph page["HTML and CSS: every word, works alone"]
    chapters[Chapters, pinned by CSS]
    drawing[Line drawings, SVG]
  end
  chapters -- "tops, cached" --> driver[Driver: one read a frame, spring]
  driver -- "chapter, 0 to 1" --> story[Story table: pose, camera, words]
  state[State: paused, theme, choices] --> story
  story --> rig[Camera rig: long lens, near lens, portrait]
  story --> cut[The cut]
  rig --> ink & plastic & paper
  strike["strike(f): 36 poses"] --> ink & plastic & paper
  cut -- "stencil: this side, that side" --> ink & plastic & paper
  cut -- "clip-path" --> chapters
  ink[Ink] --> canvas
  plastic[Plastic] --> canvas
  paper[Paper] --> canvas
  canvas[One canvas] --> governor[Governor: frame times]
  governor -- "resolution, detail" --> canvas
  canvas -. "no WebGL, context lost twice" .-> drawing
```

- **The page comes first.** Headline, words, links and install commands are HTML and are painted before any of this loads. Three arrives when the page is idle. Nobody waits: the paper is empty for a moment, then the fighter is painted on it, stroke by stroke.
- **One source of motion.** `strike(f)` gives the joints at any frame, from the original move made for this page. Ink, plastic and paper are three ways to draw it, so a cut always finds the same pose on both sides.
- **Two sides of one screen.** During a cut both materials are drawn, each through its half of the stencil. The words are clipped by the same line.

### Story

A chapter is pinned while it plays and overlaps the next by one screen, in which the cut passes. *t* runs 0 to 1 inside a chapter.

| # | Chapter | Arc | What happens | Camera | Eye rests on | Sound, if on |
|---|---|---|---|---|---|---|
| 0 | **Make characters. Build moves. Fight.** | Hook | The fighter is painted in twelve strokes; the strike runs once and freezes on the hit. The headline is cut by it: its halves stand a few pixels apart, and part as you scroll | Side, lens 9°, 11 m away: a print | The vermilion stroke, then the headline | Brush, blade |
| 1 | **One strike is four jobs.** | Problem, depth | The print turns: strokes are solids with metres between them. Body, motion, effect and sound come apart in depth; the line that is read is the layer that is inked | Goes round by 60°, lens 9° to 34° | The layer named | – |
| 2 | **A drawing becomes a body.** | Core craft | Cut: ink to plastic. The frame of parts stands behind; parts snap off, fly in and click together | Side, then near and low; drag or arrow keys turn the figure | Hat, blade, joints | Clicks |
| 3 | **Thirty-six frames. Stand in any of them.** | Core craft | Cut: plastic to paper. One sheet for each frame, the figures cut out of them opposite. Scroll or the ruler picks the frame; then the camera goes through the hole of the hit | Flat on the first sheet, along the row, through frame 13 | The sheet of the frame picked | Paper |
| 4 | **Frame 13. The hit.** | Core craft, stage | Cut: paper to ink. Vermilion floods the picture, drops fly, the stroke thins into a line and the line sounds. A button plays the whole strike in its own time | Close, low, the stroke passes the lens | Tip of the blade | The strike, its hit on frame 13 |
| 5 | **Do it yourself, or ask.** | Proof | A second hand draws in grey what it would change: a wider cut, two frames later. Allowed, it turns to ink; **Undo** runs the stroke backwards | Still, long lens | The change | – |
| 6 | **What you get.** | Proof, architecture | Numbers, files, licence, where the work is kept. The kit laid out as a drawing | Slow, along the parts | The table | – |
| 7 | **Your move.** | Way in | An empty sheet. Draw a stroke: it becomes a strike. Install commands, docs, GitHub | Flat | The visitor's own stroke | Theirs |

Transition curve: the camera holds for about 40 % of a chapter and travels on a plain smoothstep; the spring rounds its corners. A jump of more than one chapter cuts, it never flies. Roll stays under 3°.

### Assets without a screenshot

| Rule | |
|---|---|
| Scale, origin | 1 unit = 1 metre. The fighter is 1.75 m tall, stands on y = 0 at the origin, faces +z; their left is +x. Sword about 1 m. The page's camera looks from −x, so the fighter faces right |
| Clock | 30 frames a second, 36 frames, the hit on 13. Everything is a function of *f*; no simulation, so any frame can be drawn at any time, forward and back |
| Ink | Strokes swept along curves on the joints; one buffer, one draw, sorted by depth. Bristles are one tile computed once |
| Plastic | 32 parts from planes, lathes and shells, made one at a time while the page is idle, in two levels of detail. One mesh, moved by a matrix for each part |
| Paper | 36 silhouettes as distances in one texture array, drawn from polygons at the start |
| Textures | Computed, never downloaded, so there is nothing to compress: 8-bit where 8 bits do, half size on phones |
| Letting go | A world that is more than one chapter away gives back its targets; `dispose()` for each on leaving; everything can be made again after a lost context |
| Fallback | Line drawings in SVG, made from the same strokes, for no JavaScript, no WebGL, a software renderer or a second lost context |

| Budget | Desktop, 1440 × 900 | Phone, 390 × 844 |
|---|---|---|
| Before scrolling, everything | 400 KB compressed (868 KB before) | 400 KB |
| Of it before the scene | 130 KB | 130 KB |
| Draw calls a frame | 60 | 40 |
| Triangles a frame | 150,000 | 60,000 |
| Textures and targets | 110 MB | 50 MB |
| Pixel ratio | up to 2 | up to 1.5 |
| Frame | median 8 ms on an M1 | measured in P2, or said to be unmeasured |

### Modes

| | Moving | Paused (button in the bar) | Still (reduced motion) | Page only |
|---|---|---|---|---|
| Scroll | Drives the story | Drives the story | Chapters in normal flow | Normal flow |
| By itself | Tails in the wind, the first strike | Nothing | Nothing | – |
| Picture | Every frame | On change | One key pose a chapter, no cut | Line drawings |

Sound is off until a button is pressed, and is made in the browser: no files. The page sends no measurements anywhere; what it measures stays in the visitor's browser and shows only when `perf` stands in the address. A counter on the server would need the user's decision.

## Steps

| | Work | Done when |
|---|---|---|
| **P0** | Page in both languages with every word, working without a script · stage, driver, story table, camera rig, cut, governor, lost context · ink and the first two chapters · the docs' pictures move to `apps/docs`, the folder of pictures and loops goes with its list · test that the build holds no picture, video or model | The page reads from top to bottom in both languages without JavaScript; the first chapters run; the gate for pictures is green |
| **P1** | Plastic, paper, vermilion, the line that sounds · choreography of all eight chapters · turning the figure, the frame ruler, playing the strike, ask and undo, the visitor's stroke | Every chapter has its frames in both themes, on desktop and phone, and one thing to do with your hands |
| **P2** | Grain, blur, small motion · measuring in an overlay of the page's own, budgets in the test · share picture from the scene, structured data ([S3](seo.md#rounds)) · accessibility, speed, reviews · the skill, documents | The checklist below |

## Risks

| Risk | Way out |
|---|---|
| A weak phone cannot fill the screen with ink | Governor: resolution to 1, then the half-size bristle tile, then no second look into a stroke. Under 24 frames a second for three seconds: still mode |
| Android compiles shaders on the main thread | Six programs in all, made one at a time behind the finished page; a chapter's programs before it is reached |
| Two materials during a cut cost double | Each draws only its half: the stencil stops the rest before the shader runs |
| A picture behind words is hard to read | Words have a side of their own in every composition; contrast is tested on the rendered page, 4.5 : 1 |
| Scrolling makes someone ill | The page's own scroll, no roll, no lens kicks, a pause button, still mode that follows the system's setting live |
| Red flashes | One flood in the whole page, slower than a flash; tested against three a second |
| Safari's bars move the layout | The canvas box is 100lvh, words sit inside 100svh, height-only changes are ignored |
| The look of a known painter or game | Own move, own figure without a face, no crane, mountain, bamboo or red sun |
| The docs show the Studio's screens out of this page's folder | They move to `apps/docs` before the folder is emptied |
| Search engines and assistants see less | They see more: every word is HTML, one language an address ([seo.md](seo.md)) |

## Before the first line of code

- [x] Research read, checked and in the table above
- [x] Three styles built as frames and compared; one chosen
- [x] What binds the page is known: languages cut by `tools/front-page.ts`, files under `/landing/`, the theme script, `tests/landing.mjs`, `tests/hosted.mjs`, `tools/host-check.mjs`, the docs' pictures
- [x] Skills assigned, the missing one described
- [x] The user's rules: work on a branch, a PR they merge; silent tests; no new character, no model file, no paid service

## Accepted when

- [ ] The build of the page holds no `.jpg`, `.png`, `.webp`, `.mp4`, `.glb` or the like, apart from the Studio's icon and the share picture, which is drawn by this scene
- [ ] Both languages, both themes, 320 to 2560 px: no sideways scroll, no word under the picture
- [ ] Without JavaScript, without WebGL, with reduced motion and after a lost context the whole story can be read
- [ ] Every chapter can be reached and used by keyboard; axe finds nothing serious; motion can be paused; no sound before a button
- [ ] The headline is the largest contentful paint; no layout shift; budgets hold
- [ ] At most three flashes a second at any scroll speed
- [ ] The frames of all chapters were looked at in both themes on desktop and phone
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
