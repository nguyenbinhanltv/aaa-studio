# Logo and icons, sketched with Codex

The user asked for this plan on 2026-12-23: use Codex to make the pictures for the Studio's logo and icons. **Status: B1 to B4 are done (2026-12-23). The user picked the second direction, three cuts, in the variant with curved blades (2A-3), and approved its vector. Open: B5, and B6 if wanted.**

## Where the logo lives

| File | Where it shows |
|---|---|
| `apps/studio/brand/mark.svg` | The mark, 49 × 30: the class `.brand-mark` (`apps/studio/styles/tokens.css`) paints it in the theme's accent on the project list, the landing page's bar, the start screen and the top of the Studio's rail |
| `apps/studio/brand/icon.svg` | The tab icon: its own drawing, 16 × 16, with steeper blades and wider gaps |
| `apps/studio/brand/touch.png` | A phone's home screen, 180 px: the mark at two thirds of a full red square |
| `k8s/sign-in.svg` | The mark and the name, over the button of the hosted Studio's sign-in page |
| `apps/landing/scene/plastic/print.ts`, `apps/landing/scene/ink/seal.ts` | The mark in the front page's scene: printed on the lid of the box, and pressed on the paper as strokes of ink. Both hold its shape themselves and change with it |

`index.html`, `editor.html` and the landing page (`apps/landing/page.html`) link the two icons themselves; `tools/project-packages.ts` puts them in the head of every project's page. The 51 interface icons in `apps/studio/ui/icons.ts` are Lucide's lines and are not part of this.

The interface has one name with it: **AAA Studio**. "Vesper Studio" is gone from the start screen, the tab's title and the error details, which answers A-X3 of [the upgrade plan](studio-upgrade.md).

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
| B3 · done | The pick drawn as SVG: the mark, the filled icon, one line with "AAA Studio" in Phudu; each in one colour too | The agent, by hand | Laid over the sketch it matches; three strokes can be counted at 16 px, for which the icon gets its own drawing with wider gaps (every sketch blurs there); contrast of at least 3:1 on both themes; the user approves |
| B4 · done | In use: tab icon on every page, the project list, the landing page's bar, the top of the Studio's rail, the start screen, the sign-in page. PNG at 180 and 512 px, made from the SVG by a script | The agent | `studio-ui` checks, landing and boot tests and the gate pass; the public page asks for no file outside `/landing/` |
| B5 | A 1200 × 630 picture for shared links: the mark over a picture drawn by the [landing page's scene](landing.md), not generated art | The agent | Link previews show it; the user uploads the 512 px icon to the GitHub app and the repository, which only they can do |
| B6 · optional | Seven larger pictures, one a workspace, 256 px and up, for empty screens | Codex | They look like one family in both themes; none replaces an icon in the interface |

B1 and B2 are 16 pictures. Each run is started only after the user says so: it spends their Codex limits.

**The vector of B3:** three curves with 97% of their ink on the sketch's; the first two blades are one shape moved by 11.3. In the small icon the three strokes stand apart in 8 of the drawing's 10 rows at 16 px. The name is Phudu 700 (SIL OFL) as outlines. Contrast: white on the red square 5.0, the square on the dark ground 3.9, the mark on the dark ground 7.5.

## The brief for Codex

It runs in an empty folder of its own (`logo`, in `work/`), outside Git, so it cannot touch the code. The sketches stay there; only the SVG and what is made from it enter the repository. For B1, the shared part is sent once with each direction's own lines:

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

## Decisions

The user chose the direction and the variant, and approved the vector (2026-12-23). "Icon" covers the logo, the tab icon and the app icon; the 51 interface icons stay. The agent starts Codex, each run after a yes.
