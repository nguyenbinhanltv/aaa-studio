# HIYUKI swordplay reference videos

Analysis of the videos the user provided, used to build the sword sets of [HIYUKI](../production/character/hiyuki.md). The original videos and comparison images stay on the machine only, never in git or the Studio's assets. HIYUKI's motion, effects and sound are new builds that follow the timing and layout; they do not copy the videos' images or sound.

## Conventions and limits

- **F** is a frame of the original video, F0 is the first image; ranges include both ends. **f** is a frame on HIYUKI's clip. Clip frame = source F minus the segment's first frame.
- Brightness is measured on downscaled images: count the pixels with a channel above a threshold (the threshold is recorded in each set's measuring script). This number includes the floor, costume and full-screen flashes: compare it only within the same scene, and do not treat it as blade area, damage zone or GPU cost. Brightness peaks, sound peaks and the moment of contact can differ.
- Poses come from MediaPipe Pose Landmarker Heavy run locally (shoulders and hips at visibility 0.55; wrists and ankles 0.60). Swing, flight and landing phases often miss the threshold: use the standing landmarks at the start and end to set the scale, and place keys by hand for the rest. Do not infer wrist twist, depth or grip position from 2D points, and do not merge camera angles from different passes into one 3D path.
- A light streak does not prove damage, stun or invincibility frames. Do not set combat rules from brightness peaks.
- Most videos are silent (samples all zero). The sound of the HIYUKI sets is newly synthesized.

| Video | ID | Image | Used for |
|---|---|---|---|
| Student 10 | GnoA5k-ktdM | 2560 × 1440, 60 fps, 2,873 frames | Lôi Giáng, Ảnh Liệt, Hỏa Luân (R1) |
| Unity Sword Slash Skill Effect | aMqSlPjJdoM | 3840 × 2160, 60 fps, 994 frames | Tinh Liên |
| Slash Sword VFX Sound Design | MMSEi_SnSlQ | 1920 × 1080, 60 fps, 360 frames, with sound | Tử Đoạn |
| UE5 Sword Slash VFX | nYz4OSqgwFs | 1728 × 1080, 30 fps, 913 frames | Hồng Nguyệt |
| Jade Guardian’s Rift Execution | PdHngb5xoW4 | 3840 × 2160, 60 fps, 3,547 frames | Ngọc Liệt |
| Unity Katana Slash | cWzdRVobGro | 2560 × 1440, 60 fps, 425 frames | Hồng Tinh |
| Water Slash | sWmOa9It3bs | 60 fps, first 18 s used | Thủy Trảm ([pipeline](../../projects/studio-demo/pipelines/hiyuki-water/README.md)) |
| Cool Katana Sword Combat Animations V3 | qmX7ETjLtuo | 2560 × 1348, 60 fps | Combat: order of force transfer |
| Cool Katana Sword Combat Animations Preview | Ss47yIYonP4 | 2560 × 1382, 60 fps | Combat: order of force transfer |
| Epic 3D Katana Fight Animation | ymxQZRC013g | 1080 × 1920, 30 fps | Combat: pauses, two-person reactions |
| GhostSamurai Katana FX Skill V1 | 8uH32su3Zx8 | 1920 × 1080, 30000/1001 fps | Combat: light layers of the streak |

## Student 10

All 2,873 frames measured, PTS evenly 1/60 s. Seven moves, five image groups:

| Segment | Source F | What to look at |
|---|---|---|
| Ảnh liệt | 0–450 | Guided shots, six streaks crossing the frame, hang then drop |
| Lôi tuyến | 451–779 | Electricity under the feet turns into an aimed beam |
| Lục trụ | 780–1139 | Six lightning legs sweep outward |
| Địa nha | 1140–1536 | Center strike, wait, raise a stone ring |
| Hỏa luân A | 1537–1787 | Curl left, dash right, explode on the ground |
| Hỏa luân B | 1788–2043 | Repeat pass for comparing sound |
| Lôi giáng | 2044–2459 | Sword chain, jump, drop, recover |
| Tinh ấn | 2460–2872 | Central axis passes light to both sides |

**Lôi giáng** (f = F − 2044, 416 frames). The contact at F2275 (f231) must read even with the lightning column turned off; thunder and the big flash come 7 frames later, at F2282 (f238). The white area grows almost tenfold in 117 ms (1.33 % to 12.91 %).

| Source F | f | On screen |
|---|---|---|
| 2044–2070 | 0–26 | Standing on the left, the stage open to the right |
| 2071–2111 | 27–67 | Ground electricity, small flash F2089–2090 |
| 2112–2134 | 68–90 | Low crouch before the advance |
| 2135–2171 | 91–127 | Diagonal right, reversal F2149, purple axis F2163 |
| 2172–2234 | 128–190 | Gather electricity, long ring F2198, crossing near the ground F2206 |
| 2235–2258 | 191–214 | Jump, branching electricity F2249 |
| 2259–2274 | 215–230 | Star at the apex, a gap then a curved arc F2273 |
| 2275–2281 | 231–237 | Lightning touches the ground before the burst |
| 2282–2327 | 238–283 | White pillar, electric pool, debris |
| 2328–2459 | 284–415 | Step back left, recover, dark streak remains |

**Ảnh liệt.** Six light streaks cross the frame at F195, 204, 212, 221, 231, 240, 133–167 ms apart, with axes of 135°, 17°, 54°, 72°, 89°, 107° in turn (measured with Hough, clockwise from the horizontal axis). For six accents in 0.75 s not to run together, each light blade lives only 2–3 images. F254–285 hangs high, F288 impact, F290 at 27 % bright.

**Hỏa luân.** F1544 two fire arcs sweep backward, F1571 raises a tilted ring, contact F1605, maximum white F1609, widest halo F1616, black mark F1755. Pass B (F1788–2043) matches pass A's images at an offset of 245 frames (mean RGB difference 1.5/255): the same motion, two ways of mixing sound. The Studio keeps both (A swirling wind, B impact).

**Lôi tuyến, Lục trụ, Địa nha, Tinh ấn** are not built yet. Main notes: Lôi tuyến signals its ring at F514, upright beam F548, charge F623–684; Lục trụ places six points F879, columns F882, withdraws F1035; Địa nha center impact F1224, outer ring blooms F1316 (92 frames later, needs two separate warning images); Tinh ấn is very faintly bright (highest 2.54 %), its main signal is thinness and rotation rhythm.

Measure again: `projects/studio-demo/pipelines/hiyuki-student10/` (`measure.py`, `pose.py`, `score.py`, `publish.py`), output in `work/vfx-ref/hiyuki/student10`.

## Tinh Liên, Tử Đoạn, Hồng Nguyệt

**Tinh Liên** (60 fps). F0–339 is the main angle, F340–652 a fixed angle, from F653 on a technical breakdown. The offset between the two angles is uneven (379 frames at the start, 368–370 later): align landmark by landmark. The first strike moves the body; the chain after F170 fires from saved target points. Inverted-color flash F153–169.

| Range | Key frame | Phase |
|---|---|---|
| F0–21 | F20 | Gather force, three targets on the floor |
| F22–32 | F30 | Dash to the middle target |
| F33–42 | F36 | Impact up high |
| F43–64 | F51 | Contracting ring |
| F65–77 | F74 | Change target |
| F78–93 | F88 | Return to the foreground |
| F94–100 | F99 | Brake, sweep along the floor |
| F101–152 | F136 | Close-up |
| F153–169 | F158 | Inverted-color flash |
| F170–192 | F188 | Delayed strike chain on the far targets |
| F193–203 | F198 | Two locking arcs |
| F204–210 | F204 | Finishing cleave |
| F211–339 | F239 | Recovery |

**Tử Đoạn** (60 fps, with sound). Flick the pillar up, spin in the air, slam down, then let the pillar fall freely. In F61–220, 94/160 images are almost unchanged from the previous image: hold the stopped poses for 2–3 images; do not treat 60 images as 60 poses. F198–207 turns black and white for 10 images; the slash, the flash and the impact sound are three separate landmarks. The largest sound peak is F210, energy concentrated below 150 Hz (core near 39 Hz).

| Range | Key frame | Phase |
|---|---|---|
| F0–50 | F42 | Raise the sword |
| F51–65 | F61 | Opening cut |
| F66–90 | F81 | Hold the arc |
| F91–115 | F99 | Return sweep |
| F116–131 | F120 | Diagonal cut |
| F132–150 | F149 | Low crouch |
| F151–165 | F156 | Flick the pillar up |
| F166–180 | F179 | Spin in the air |
| F181–197 | F191 | Circular cleave |
| F198–207 | F203 | Freeze frame |
| F208–220 | F210 | Slam down |
| F221–262 | F247 | Aftershock |
| F263–359 | F296 | Stand still |

**Hồng Nguyệt** (30 fps, each frame equals two 60 Hz frames: F46 is f92). Three versions V01 (F0–249), V02 (F250–557), V03 (F558–912), each with two passes at the same timing. Use one rig and three parameter sets (color, raggedness, ray direction, ring-out); the number of rays varies even within one version.

| Label | Pass | Diagonal | Upright | Horizontal | Retract |
|---|---:|---:|---:|---:|---:|
| V01 | 1 | 21 | 46 | 65 | 110 |
| V01 | 2 | 147 | 172 | 190 | 235 |
| V02 | 1 | 284 | 308 | 327 | 370 |
| V02 | 2 | 438 | 463 | 481 | 524 |
| V03 | 1 | 622 | 647 | 665 | 708 |
| V03 | 2 | 775 | 800 | 818 | 864 |

Measure again and compare: `projects/studio-demo/pipelines/hiyuki-twin/` (`slash_pose.py`, `compare.py`, `revision.py`), results in `work/hiyuki-twin/<bộ>/` (`frames.csv`, `peaks.csv`). Last comparison: in the 30 measuring windows of `peaks.csv`, all 30 brightness peaks fall on the same frame; the shape, width and position of the bright area still differ.

## Ngọc Liệt and Hồng Tinh

The headings of the segments below are sub-segment names in the Studio: `projects/studio-demo/pipelines/hiyuki-twin/studio.mjs` reads them. Keep the exact form `### <mã> · <tên> · F…` when editing.

**Ngọc Liệt.** Two close angles F0–144; black frames F145, F1138, F2008 separate the passes. The main pass is F146–1137 (992 frames, f = F − 146); the second pass is offset by about 946 frames; the slow-motion pass stretches unevenly, so align landmark by landmark. The white peak at F828 covers about 66 % of the image.

### J01 · Rút kiếm · F146–326

Key frame F295. The body lowers before the right hand brings the sword up; the left hand locks at the scabbard mouth.

### J02 · Vòng dựng đứng · F327–373

Key frame F339. A curved streak glides from high to low, leaving a very thin straight line at the right edge.

### J03 · Quét trả · F374–423

Key frame F385. The floor glow fires first, a second arc pulls from low to high, a secondary ray level with the ground at F393 (not a new impact).

### J04 · Đâm xuyên · F424–459

Key frame F424. A pointed line dives down to the right F428–436, with an air ring and a dark mark on the floor.

### J05 · Chém xiên · F460–499

Key frame F471. A streak from upper left to lower right; a thick black part remains when the core goes out.

### J06 · Vòng ngang rộng · F500–607

Key frame F500. The opening ring goes past the frame (the visible radius is only a lower bound), floating particles F548.

### J07 · Tụ ngọc · F608–727

Key frame F652. Two diagonal smoke streams under the feet, particles curving into the center.

### J08 · Phá tâm · F728–753

Key frame F729. White at the center, then green shards spread to the edges F735.

### J09 · Quỹ đạo cầu · F754–825

Key frame F784. Many arcs run on tilted planes around a center that still reads.

### J10 · Xé không gian · F826–885

Key frame F828. White frames F826–828, a straight cut line covering the screen, a new ray cluster F852; at F873 only thin strokes remain.

### J11 · Dư chấn · F886–1137

Key frame F975. Dark strokes stay on the floor for a long time, then fade; F1138 cuts to black.

**Hồng Tinh.** Uses all of F0–424; there is no slow pass. The camera changes at F170 and F197 are not the character jumping. Six peaks F87, 112, 125, 134, 150, 165, spaced 25, 13, 9, 16, 15 frames; F204 goes fully dark, then F209 is about 17 % bright: the short silence makes the finisher stand out.

### U01 · Nén và rút · F0–82

Key frame F64. Low stance, a small pink point at the hilt F63–68.

### U02 · Cung mở · F83–107

Key frame F87. A wide band sweeps horizontally, a flash on the left, then a hollow band at F94.

### U03 · Chéo lên · F108–120

Key frame F112. A line rising to the right replaces the horizontal arc.

### U04 · Cắt ngược · F121–129

Key frame F125. A ray from upper left to lower right cuts across the old streak.

### U05 · Vòng thấp · F130–146

Key frame F134. A nearly horizontal arc while the diagonal is still bright, 150 ms after the previous peak.

### U06 · Xiên trả · F147–160

Key frame F150. A streak cutting up to the right, light shards spreading from the lower left.

### U07 · Quét tới máy · F161–170

Key frame F165. A pink rim right up against the camera; the character's size changes sharply around F170.

### U08 · Ép lực lần hai · F171–205

Key frame F196. Close-up of the knee dropping, ring of dust, a white-pink sphere in front of the body; nearly out at F204.

### U09 · Bổ kết · F206–220

Key frame F209. A light cluster grows from the floor F206, peak F209, dense shards from F212.

### U10 · Mọc tinh thể · F221–277

Key frame F229. Pink shards stand along the front arc F229–248; the floor streak lasts until F278.

### U11 · Thu kiếm · F278–324

Key frame F301. A horizontal flash close to the hand F300–303 when sheathing.

### U12 · Hồi thế · F325–424

Key frame F354. The body returns to standing and holds still to the end.

## The four Combat videos

V and P (60 fps) decide the order of force transfer; B (30 fps) gives pauses and the receiver's reactions; X (30000/1001 fps; read as 30 fps it would be about 67 ms early at F2017) gives the light layering. When landmarks conflict, prioritize the feet, the real blade path and confirming target contact on HIYUKI.

| Source and frames | Observation | Used for |
|---|---|---|
| V F1140–1272 | Blade comes down level with the body F1175–1179, reaches back F1188 only 100 ms later | A1 → A2 |
| V F1452–1614 | Turns across the back, down near the knee, pulls up to the apex F1554, cleaves F1572 | S1 → S2 |
| V F1800–1932 | Body folds about 333 ms after the heavy cut, releases one hand F1890 | H1 brake window |
| V F2382–2454 | Opens the left hand, scoops from low to high | C1 uses the left hand as counterweight |
| V F2850–2976 | High, low, high, low, then springs again | J1 → J2, only one rebound |
| P F444–522 | Opens across the body in 133 ms, then holds the horizontal direction for about 300 ms | A1: short sweep, long brake |
| P F522–606 | Leaves the floor F540, folds F564, low F576–588 | J1: straight spring, separate the moment the sword passes the target from the landing |
| P F762–878 | Knee near the ground for about 600 ms | A3: low body, counterweight arm |
| B F220–321 | Land → absorb → recover, F250–260 is 333 ms | J1 |
| B F322–387 | Two people, weapon between the two bodies F337 | D1 → C1 |
| B F388–528 | The receiver's first reaction is separate from the later fall | H1's target reaction |
| X F578–635 | Three blue peaks 367 and 534 ms apart | Compare with A1–A3 timing (350 and 583 ms) |
| X F2017 | 8.8 % white in one frame loses the silhouette | H1 brightness limit |

Accent rhythm of B's audio (spectral-flux peaks, F337–524): two medians of about 175 and 347 ms. This is the rhythm of the mixed track; it is not enough to infer BPM or the number of hits.
