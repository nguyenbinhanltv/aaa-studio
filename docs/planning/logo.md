# Logo and icons, sketched with Codex

The user asked for this plan on 2026-12-23: use Codex to make the pictures for the Studio's logo and icons. **Status: B1 and B2 are done and B3 is drawn (2026-12-23, files in `work/logo/`). The user picked the second direction, three cuts, in the variant with curved blades (2A-3); waiting for the approval of its vector.**

## What there is today

- **One mark, in one place.** `index.html` (the project list) draws two slashes and an A, "AAA", in the accent colour. It reads well at 48 px; at 16 px the slashes run together. Nothing else uses it: the landing page writes "AAA Studio" in Phudu, the Studio itself shows neither.
- **No tab icon.** `index.html`, `editor.html`, `projects/studio-demo/index.html`, `projects/studio-demo/landing/page.html` and the page `tools/project-packages.ts` writes all say `<link rel="icon" href="data:,">`.
- **No picture for a shared link**, none on the sign-in page of [the hosted Studio](deploy.md), none on its GitHub app.
- **51 interface icons** in `apps/studio/ui/icons.ts`, lines drawn at 16 px from Lucide, coloured by the theme.

## What Codex does and does not do

| Codex on this Mac | What it means here |
|---|---|
| `codex-cli` 0.171.0, signed in with ChatGPT, image generation on, skill `imagegen` installed | No API key is needed. The pictures count toward the plan's Codex limits, on average three to five times faster than ordinary turns ([OpenAI](https://learn.chatgpt.com/docs/image-generation.md)). `codex exec` makes a picture in about 30 seconds, with a model named for the run (`-m gpt-6-luna`): the one in the user's settings, `gpt-5.4`, is refused with a ChatGPT sign-in |
| It makes bitmaps | A logo needs a vector: sharp at 16 px and at 2 m, one colour or two, coloured by the theme. So **Codex sketches, and the chosen sketch is drawn again as SVG by hand** |
| Its own skill says not to use it to extend an SVG icon set | The 51 interface icons stay as they are. A bitmap at 16 px blurs and cannot follow light and dark |
| It draws letters unreliably, Vietnamese marks more so | No words in any generated picture. "AAA Studio" is set in Phudu 700, the landing page's face |

## Directions to sketch

All four keep the vermilion of the interface (`--st-accent-fill`: `#d3300b` light, `#cf3a14` dark) and avoid gradients, glow and 3D.

1. **Seal** (recommended). Today's two slashes and A, cut out of a solid vermilion square with slightly uneven edges, like a stamp in cinnabar paste. A filled square is what a tab icon and an app icon want, and the slashes get room at 16 px. The colour already comes from there.
2. **Three cuts.** Three sword strokes, each lighter than the last, that together read as A A A. The nearest to the work itself; the hardest to keep clear when small.
3. **Keyframe.** An A whose tip is the diamond of a key on the timeline. Says "animation tool" at once; the least warm.
4. **Moon.** One crescent sweep, as in Hồng Nguyệt, that closes into an A. The most like a game; may read as a C or a moon first.

**One thing to stay away from:** red letters AAA with an oval or an orbit are the registered marks of the American Automobile Association ([one record](https://trademarks.justia.com/868/94/aaa-86894143.html)). No oval, no ring, no three plain letters in a row in red. The user should search for look-alikes before the mark is used beyond this site; this plan is not legal advice.

## Rounds

| Round | Work | Who | Done when |
|---|---|---|---|
| B1 · done | 12 sketches: four directions, three each, on white, one call a picture. A sheet shows them at 256, 48 and 16 px on light and dark | Codex, then a script | The user picks one direction, or asks for another 12 |
| B2 · done | Four variants of the pick: heavier strokes, cleaner tips, a curve like a blade's, and the mark in a square | Codex | The user picks one |
| B3 · drawn | The pick drawn as SVG: the mark, the filled icon, one line with "AAA Studio" in Phudu; each in one colour too | The agent, by hand | Laid over the sketch it matches; three strokes can be counted at 16 px, for which the icon gets its own drawing with wider gaps (every sketch blurs there); contrast of at least 3:1 on both themes; the user approves |
| B4 | In use: tab icon on every page, the project list, the landing page's bar, the top of the Studio's rail, the start screen, the sign-in page. PNG at 180 and 512 px, made from the SVG by a script | The agent | `studio-ui` checks, landing and boot tests and the gate pass; the public page asks for no file outside `/landing/` |
| B5 | A 1200 × 630 picture for shared links: the mark over real pictures from the landing page, not generated art | The agent | Link previews show it; the user uploads the 512 px icon to the GitHub app and the repository, which only they can do |
| B6 · optional | Seven larger pictures, one a workspace, 256 px and up, for empty screens | Codex | They look like one family in both themes; none replaces an icon in the interface |

B1 and B2 are 16 pictures. Each run is started only after the user says so: it spends their Codex limits.

**The vector of B3**, in `work/logo/b3/`: `mark.svg` (49 × 30, three curves, 97% of its ink on the sketch's; the first two blades are one shape moved by 11.3), `lockup.svg` (the name as outlines of Phudu 700), `icon-app.svg` (from 48 px up) and `icon-small.svg` (16 × 16 with steeper blades and wider gaps; at 16 px the three strokes stand apart in 8 of the drawing's 10 rows). Contrast: white on the red square 5.0, the square on the dark ground 3.9, the mark on the dark ground 7.5.

## The brief for Codex

It runs in an empty folder, `work/logo/`, outside Git, so it cannot touch the code. The sketches stay there; only the SVG and what is made from it enter the repository. For B1, the shared part is sent once with each direction's own lines:

```text
$imagegen
Use case: logo-brand
Asset type: sketch for a software logo that must survive as a 16 px tab icon
Primary request: <direction>
Style/medium: flat vector-like shape, solid fill, hard edges, no outline
Composition/framing: one mark, centred, square canvas, a quarter of the width left empty on each side
Color palette: vermilion #D3300B and plain white, nothing else
Constraints: at most four separate shapes; every gap at least as wide as half a stroke; readable when shrunk to 16 pixels
Avoid: any word or letter besides the shape itself, ovals, rings, orbits, swooshes, gradients, shadows, glow, 3D, texture, mockups, watermark
```

| Direction | Its request |
|---|---|
| Seal | A square seal stamp: two parallel slanted bars and a capital A without a crossbar, all leaning the same way, cut out in white from a solid vermilion square whose edges are very slightly uneven, as if pressed by hand |
| Three cuts | Three rising sword strokes of the same slant, side by side, each sharpened at one end; the third bends at the top to come down again, so the three read as A A A |
| Keyframe | A bold capital A without a crossbar whose tip is a separate small diamond, the key of an animation timeline, floating just above the two legs |
| Moon | One thick crescent sweep that starts low on the left, rises to a point and falls to the right, so its outline reads as a capital A; a small gap where the crossbar would be |

B2 sends the chosen sketch back as the image to edit, changes one thing a call and says to keep the rest.

## Decisions for the user

1. **Which direction leads.** All four are sketched; the seal is recommended.
2. **What "icon" covers.** Recommended: the logo and the tab and app icons (B1 to B5); the 51 interface icons stay; B6 only if wanted.
3. **Who starts Codex.** Recommended: the agent, through `codex exec` in `work/logo/`. If that cannot make pictures, the user pastes the brief into the Codex app.
