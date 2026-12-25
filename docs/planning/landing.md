# Landing page: concept and plan

A page shown before the Studio: what is made in it, and the way in. **Status: approved by the user and built on 2026-12-22.** The page is `apps/landing/`, the site's own since 2026-12-26: a Studio on your computer opens the project list at `/`. An earlier concept, one timeline around the Huyết Hoa flower, was turned down; the user chose a wall of works in the spirit of niji・journey, without the red flower and with characters.

The work is guided by the Hallmark design skill, installed on the user's Mac only and kept out of Git; inside the Studio, `$studio-ui` stays the only guide.

## Idea

**Every picture is a door into the Studio.** The first screen is the work itself: twelve moments made in the Studio around its name, a few words and one button. Each picture opens the Studio on that move, held on the frame just seen.

- **Visitor:** someone who makes games or characters and opens the project for the first time; and the user, daily.
- **Job:** look, then enter. The one main action is **Vào Studio**.
- **Tone:** the pictures are loud, everything else is quiet.

## Choices

| | |
|---|---|
| From niji | Works fill the first screen, very few words, a flat ground, one accent. Its name, logo and pictures are not used |
| Look | The Studio's own tokens (`apps/studio/styles/tokens.css`), light and dark, accent Đỏ son. No second palette |
| Heading face | Phudu 700 (SIL OFL): drawn from old Vietnamese hand-lettered shop signs, capitals only, full Vietnamese marks. Landing page only |
| Text face | Be Vietnam Pro 400 and 600 (SIL OFL). Both faces are served from the repository, never from a font host |
| Signature | The wall, with HIYUKI's Hồng Nguyệt as its largest picture |
| Pictures | Captured from the Studio. No browser frames, no drawn illustrations |

## The page, part by part

| # | Part | Copy | What it shows and does |
|---|---|---|---|
| 1 | The wall | "Làm nhân vật. Dựng chiêu. Đánh thử." / "Xưởng 3D chạy ngay trong trình duyệt của bạn." | Twelve pictures around the headline and **Vào Studio**, bleeding to both edges. One picture moves at a time; pointer, touch or focus chooses which. Names always show |
| 2 | From picture to Studio | "Bấm một hình, chỉnh đúng khung đó." | One move beside the real Hoạt ảnh screen with its timeline and hit marks, in the visitor's theme |
| 3 | HIYUKI | "Một nhân vật, hơn một trăm động tác." | A large portrait and the clip groups (expressions, movement, sword, combinations); a group changes the portrait to one of its clips |
| 4 | Seven workspaces | "Mỗi việc một màn." | A type-only list, no cards or icons; the line under the pointer shows its screen, a click opens it |
| 5 | Way in | "Tới lượt chiêu của bạn." | **Vào Studio**, the three install commands, a short footer |

### The wall

| Picture | Source | Moves |
|---|---|---|
| HIYUKI | `guard_idle`, portrait shot, light stage | No |
| Hồng Nguyệt (largest) | `Hiyuki_Moon`, 1.0 to 3.4 s | Yes |
| Ngọc Liệt | `Hiyuki_Jade`, 10.0 to 11.2 s | Yes |
| Hồng Tinh | `Hiyuki_Rose`, 2.0 to 3.5 s | Yes |
| Lôi Giáng | `Hiyuki_Loi_Giang`, 4.0 to 5.8 s | Yes |
| Hỏa Luân | `Hiyuki_Hoa_Luan`, 1.2 to 3.0 s | Yes |
| Tinh Liên | `Hiyuki_Star`, 1.75 to 2.45 s, cropped to head and sword | Yes |
| Thủy Trảm | `Hiyuki_Water`, 5.0 to 6.8 s | Yes |
| Lôi Trảm | `Hiyuki_Lightning`, 2.6 to 4.1 s | Yes |
| Long Ấn, Nguyệt Môn, Tứ Linh | Effect rooms `wyrm`, `moon`, `bloom` | Yes |

The exact times, crops and frame rates are `apps/landing/works.json`, the one list behind the wall, the four groups of HIYUKI and the screens. The landing pipeline of Studio Demo (its *capture.mjs*, called with a build and the names) makes every still, loop and screen again from a build that has HIYUKI's model (needs ffmpeg). After changing the list, change the same link in `apps/landing/page.html`; `tests/landing.mjs` fails while they differ.

Ảnh Liệt is not used: its opponent is the construct. Pictures of HIYUKI are action or portrait shots, never suggestive ones.

## Rights

| Material | On the page |
|---|---|
| HIYUKI | **Pictures and short loops only** (user, 2026-12-22). The model file never enters Git or a public build. The pictures are public once pushed, because the repository is |
| Swordsman of Nguyệt Môn, casters of Long Ấn and Tứ Linh | Yes, made in this repository |
| Tạ Hồi Yến, Tacet Construct | No: not allowed by the user |
| The 98 reference effects of 00GameDevs | No: not the Studio's work |
| Phudu, Be Vietnam Pro | Yes, SIL OFL 1.1 (`LICENSES/phudu.txt`, `LICENSES/be-vietnam-pro.txt`): Latin and Vietnamese subsets from the `@fontsource` packages 5.3.1 |
| Testimonials, user counts, customer logos, prices | None exist, none shown |

## Behaviour

- **Themes.** The page follows the Studio's saved theme and offers the same switch.
- **Motion.** Loops are muted, short and one at a time, with a **Dừng hình** button. With reduced motion every picture stands still.
- **Flashes.** White-out frames are cut when the loop is captured (Ngọc Liệt ends before its flash). Each loop must stay under three flashes a second.
- **Phone.** Hồng Nguyệt first, then name and button, then two columns. The language stays in the bar; the theme goes to the foot. The page says beside the button that the Studio needs a wide screen.
- **Without JavaScript.** Pictures, names, text and links remain.
- **Weight.** Loops are 720 px, H.264, 84 to 277 KB; each loads only when about to play. 868 KB before scrolling, under the target of 900. No three.js on this page.
- **Accessibility.** Contrast at least 4.5:1 in both themes, names over a dark veil, axe with no serious finding, everything by keyboard.

## Addresses

| Address | Before | Now |
|---|---|---|
| `/` | Project list | Landing page |
| `/studio` | Project list (same page) | Project list, unchanged |
| `/?project=<id>` | Opens the project | Unchanged |
| `/?project=<id>&ws=…` | Opens a place in the Studio | Unchanged; the pictures use it |

Checked on 2026-12-22 against a build of `main` at `15c3c9e0`: clip links open and hold the frame (`?ws=animation&item=hiyuki&clip=Hiyuki_Moon&t=1.4`). Room links hold it too when they name the clip as the Studio's own links do (`?ws=library&item=hiyuki&room=wyrm&clip=lib:wyrm&src=lib:wyrm&t=2.2`); an earlier version of this page said they play on, from an address without `clip`.

On a machine without HIYUKI's model the clip links would open Hoạt ảnh with an empty stage, so a click on one of HIYUKI's pictures first says that her model is missing and which pictures open without it (`page.ts`, asked for at the first click). The page itself does not depend on the model.

## Steps

One pull request, a commit for each piece.

| Step | Work | Done when |
|---|---|---|
| L1 | Landing entry at `/`, project list at `/studio`; route plugin in `vite.config.ts`; links back to the list; tests that open `/` | Every address in the table behaves as written, in dev, preview and build |
| L2 | A capture script with one list of pictures (clip, time, crop); loops and stills; the rights of the new files recorded in the project's catalog | One command remakes every picture |
| L3 | The wall: both themes, phone, keyboard, one loop at a time | Headline, button and at least six pictures visible at 1280x800; no sideways scroll at 320 to 1920 px |
| L4 | Parts 2 to 5; links to the exact frame; rooms hold the time a link asks for | Each picture opens the Studio on the same move and frame, paused |
| L5 | Load budget, contrast, axe, flashes, Hallmark's checks, full gate | All green on macOS; Windows tried by its own session |

## Decided and open

- **Decided by the user (2026-12-22):** the wall with Hồng Nguyệt as its largest picture, the landing page at `/` with `/studio` as the daily bookmark, and a local start page first.
- **Phòng tập's picture shows the stand-in.** The only fighter there is Tạ Hồi Yến, who may not appear on the page.
- **Two languages** ([plan](languages.md), L7): both stand in `apps/landing/page.html`, `data-l="en"` and `data-l="vi"`, and `tools/front-page.ts` makes a page of each: English at `/`, Vietnamese at `/vi`, neither with a word of the other ([why](seo.md)). The language button is a link to the other page and keeps the choice for the Studio; whoever chose Vietnamese gets it at `/` too. A move keeps its name in English, with its meaning under it. The pictures of the Studio's screens are taken in both languages and both themes (`man-<id>-<en|vi>-<light|dark>.jpg`), and the page shows the one that fits.
- **Publishing on the web** (the user, 2026-12-23): the landing page alone is public, from its own build (`VITE_FRONT_ONLY=1`) with no model in it and a line that says the Studio there is private; the Studio is behind a login. See [the deployment plan](deploy.md).
