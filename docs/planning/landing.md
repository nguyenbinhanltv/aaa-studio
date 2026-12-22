# Landing page: concept and plan

A page shown before the Studio: what AAA Studio is, what it feels like, and the way in. **Status: concept, waiting for the user's approval (2026-12-22). Nothing is built.** The work is guided by the Hallmark design skill, installed on the user's Mac only and kept out of Git; inside the Studio, `$studio-ui` stays the only guide.

## Idea

**The page is a timeline.** The act a Studio user repeats most is scrubbing one move, stopping on one frame and changing it. The landing page hands that act to the visitor before any text explains it: the first screen is one move of the project's own Huyết Hoa effect, live, with its timeline under it. The page then follows a move through motion, effect and sound to the seven workspaces.

- **Visitor:** someone who makes games or characters and opens the project for the first time; and the user, daily.
- **Job:** try, then enter. The one main action is **Vào Studio**.
- **Tone:** exact and calm. The effect is the only loud thing.

## Choices

| | |
|---|---|
| Shape | Custom direction, one idea from top to bottom; seven parts |
| Look | The Studio's own tokens (`apps/studio/styles/tokens.css`), light and dark, accent Đỏ son. No second palette |
| Heading face | Phudu 700 (SIL OFL): drawn from old Vietnamese hand-lettered shop signs, capitals only, full Vietnamese marks. Landing page only |
| Text face | Be Vietnam Pro 400 and 600 (SIL OFL). Both faces are served from the repository, never from a font host |
| Signature | The live move and its timeline, first screen |
| Pictures | Real Studio screens only, each in light and dark. No browser frames, no drawn illustrations |
| Movement | The timeline only. No reveal on scroll, no parallax |

## The page, part by part

| # | Part | Copy (draft) | What is shown | What it does |
|---|---|---|---|---|
| 1 | Opening | "Dừng chiêu đúng khung nó nở" / "AAA Studio là xưởng làm nhân vật và chiêu thức 3D, chạy ngay trong trình duyệt. Kéo thanh thời gian để tua từng khung." | `rose`, frames 0 to 212; marks at 55 (Chớp sáng), 72 (Hoa nở), 93 (Viền tan) | Blooms once to frame 72 and holds. Drag, touch or arrow keys scrub; **Phát** plays; **Vào Studio** enters |
| 2 | Ten moves | "Đổi chiêu, thanh tua vẫn vậy." | A still of each of the ten moves | A click puts that move in part 1, held on its main mark |
| 3 | Motion | "Thấy đòn đánh trúng ở khung nào." | The timeline of Strike Parry: 38 frames at 30 fps, the swing and the hit | **Mở khung này** opens Hoạt ảnh at 1.13 s |
| 4 | Effects | "Vẽ một nét, chiêu đổi theo." | Long Ấn and Nguyệt Môn with their paint pads; the largest pictures of the page | Opens that room |
| 5 | Sound | "Nghe đúng lúc kiếm chạm." | Waveform, spectrum and measurements of the parry sound | The page is silent; **Nghe** plays it once |
| 6 | Seven workspaces | "Mỗi việc một màn." | A type-only list, a rest after three parts with pictures | Each line opens its workspace |
| 7 | Closing frame | "Tới lượt chiêu của bạn." | The move at its last frame | **Vào Studio** and the three install commands |

Facts used: 10 moves, 7 workspaces, 15 effect rooms, 166 sounds. A number that changes with the project is read from the catalog at build time or left out.

### Left out on purpose

- HIYUKI and Tạ Hồi Yến (private models, public repository).
- The 98 reference effects: they are 00GameDevs' work (MIT), not the Studio's.
- Testimonials, user counts, customer logos, prices: none exist.

## Behaviour

- **Themes.** The page follows the Studio's saved theme and offers the same switch. The effect was checked on both grounds and reads on both.
- **Phone.** Effect, timeline, then text and button. The page says beside the button that the Studio needs a wide screen.
- **Reduced motion.** The flower stands on frame 72; scrubbing still works.
- **Without WebGL or JavaScript.** A still picture, all text and all links remain.
- **Flashes.** The `eclipse` move has strong flashes: it runs with `reducedMotion: true`, and no move but `rose` ever starts by itself. The page must stay under three flashes a second.
- **Weight.** three.js with the effect is 129 KB gzipped (measured 2026-12-22, esbuild). Target: under 500 KB before scrolling, 3D loaded after the text, pictures below the first screen loaded lazily.
- **Accessibility.** The timeline is a native range input that announces its frame; contrast at least 4.5:1 in both themes; axe with no serious finding; everything by keyboard.

## Addresses

| Address | Today | After |
|---|---|---|
| `/` | Project list | Landing page |
| `/studio` | Project list (same page) | Project list, unchanged |
| `/?project=<id>` | Opens the project | Unchanged |
| `/?project=<id>&ws=…` | Opens a place in the Studio | Unchanged; the landing page's buttons use it |

Checked on 2026-12-22 against a build of `main` at `15c3c9e0`:

- `?ws=animation&item=tacet&clip=Strike_Parry&t=1.13` opens the clip and holds that frame.
- `?ws=library&room=huyet-hoa&src=lib:huyet-hoa:rose&t=1.2` opens the right move but plays on, and shows "Không khôi phục được clip." The room does not hold the asked time. L4 fixes it.

## Rights

| Material | Origin | On the page |
|---|---|---|
| Huyết Hoa, Long Ấn, Nguyệt Môn | Made in this repository | Yes |
| Parry sound | Synthesised here with CC0 Foley samples | Yes, after its licence record is checked again |
| Tacet Construct (`dummy.glb`) | Unrecorded in [the data notes](../operations/data.md) | No, until the user records its origin. Part 3 shows the timeline alone |
| HIYUKI, Tạ Hồi Yến | Private | No |

## Steps

One pull request each, after approval.

| Step | Work | Done when |
|---|---|---|
| L1 | Landing entry at `/`, project list at `/studio`; route plugin in `vite.config.ts`; links back to the list; tests that open `/` | Every old address in the table behaves as written, in dev, preview and build |
| L2 | Opening: text, timeline, effect, still picture, both themes, phone | Headline, button, effect and timeline are all visible at 1280x800; scrubbing works by mouse, touch and keys |
| L3 | Parts 2 to 7; a capture script that retakes every Studio picture in both themes | No sideways scroll at 320 to 1920 px; pictures retaken by one command |
| L4 | Rooms hold the time a link asks for; the page's buttons open the frame shown | A link from part 1 opens the Studio on the same move and frame, paused |
| L5 | Weight entry in the load budget, contrast, axe, flashes, Hallmark's checks, full gate | All green on macOS; Windows tried by its own session |

Tests that touch the address `/`: `tests/project-server.mjs`, `project-registry.mjs`, `independent.mjs`, `no-game.mjs`, `projects-matrix.mjs`, `studio-boot.mjs`, `practice.mjs`, `studio-kit.mjs`.

## For the user to decide

1. **The construct on the page.** Its parry is the strongest picture taken, but the model's origin is unrecorded. Proposed: leave it out until recorded.
2. **Local or published.** Proposed: a local start page first. Publishing is separate work, since a public build must not contain HIYUKI.
3. **The root address.** Proposed: the landing page takes `/`; `/studio` is the daily bookmark.
4. **Phudu for headings.** Proposed: yes. The quieter choice is Be Vietnam Pro throughout.
