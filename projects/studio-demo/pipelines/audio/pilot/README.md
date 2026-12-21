# Local SFX listening room

Open `work/sfx-pilot/index.html` in Chrome or Edge. The page contains its own sound, needs no server and does not autoplay. Use it only for private evaluation. Do not put the HTML with embedded sound, the source samples or the results folder into Git, a CC0 page or a release package. See [open work and terms of use](../../../../../docs/planning/audio.md).

## How to listen

1. Pick the current pair against trial 1. Listen with A and B. Choose “Chỉ nghe đoạn chính” (main section only) and “Lặp” (loop) to compare the same short section. “Đổi cùng mốc” (switch at the same mark) keeps the position if the sound is playing. Listen to the whole scene again, then score. Mark a tie if the two versions sound equivalent.
2. Compare against trial 2. To tell apart the effect of changing samples from the effect of adjusting the mix, also try the reworked CC0 pair against the current winner. A and B are shuffled independently per scene and per pair. Scores are saved locally, separately for each mode.
3. You can turn on ABX for each pair. X is randomly the same as A or B. Each group has eight rounds alternating between two scenes. The 7/8 target only confirms that the two can be told apart. The early-results button asks before showing the answers.
4. Export the JSON sheet to collect the choices you scored. The sheet contains the answers, so export it after listening. Redo resets only the pair and mode that are open.

## Scope of the trial

The current version uses `9f58e6b`. The two trial versions use take a and take b of each code, respectively. The reworked CC0 version is a free option made from the current bank itself. There are no samples from Explore yet.

| Code | Scenes | CC0 rework | Trials 1 and 2 |
|---|---|---|---|
| R1 | Xích Kiếm (removed from the Studio), Liên kích | Drop the belt buckle | Replace the buckle with a chain, placed at 52% of the swing sound |
| X1 | Cổ cầm, Kiếm bay | Short cloth friction | String-end friction, high-pass at 1,350 Hz, at most 45 ms |
| P1 | Lực va, Đỡ và phản đòn | Lower the extra tap to 52% | Keep the lowered tap level, replace the punch body |
| H1 | Iai, Hồng Tinh | Reduce the rock in the Iai burst, try CC0 ice on the crystal wall | Keep the same clean-up, change the crack at f88 and f212 |

The six combat scenes are a deliberate check schedule run through the real engine, keeping the layers outside the group under test unchanged. Iai takes the first six seconds with the original voice, scheduled offline by frame. Hồng Tinh uses the pre-encode mix, changes only a 350 ms window confirmed to have no voice, and compares the decoded control PCM with the Studio MP3. Two scenes use the VOICEVOX:九州そら voice.

## Rebuilding on a machine with the private sources

Run from the repo root; you need Node, esbuild, playwright-core, Chrome, FFmpeg, Python, NumPy and SciPy. You need eight original sound files with the .audio extension plus a manifest in `work/sfx-pilot/private/`, and the saved mix and voice in `work/audio-plan/studio/unity/`. These commands contain no sound generation, payment or API call.

```powershell
python projects/studio-demo/pipelines/audio/pilot/prepare.py
node projects/studio-demo/pipelines/audio/pilot/render.mjs
python projects/studio-demo/pipelines/audio/pilot/pack.py
node projects/studio-demo/pipelines/audio/pilot/check.mjs
```

The prepare step saves the hashes and cut points. The render step checks the sources, the schedule and the maximum error between two control renders. The pack step levels each whole scene to about −20 LUFS, re-measures each 16-bit WAV and saves the measurements in the render folder. The last step checks in headless Chrome with `--mute-audio`, including decoding all 32 versions, the listening controls, saving and exporting the sheet.

## Katana and the free library

Two extra pages use the same interface but have their own keys for saving sheets. Open them directly from this machine or use the links above the title. Do not upload the HTML with embedded sound to the web.

- **Katana** at `work/sfx-pilot/katana.html`. The default pair compares [Samurai](https://elevenlabs.io/sound-effects/samurai) with four Explore WAVs supplied by the user. You can switch to the CC0 control. Scenes 01–08 change only the layer under test. Scenes 09 and 10 replace all four layers at once. These are scenes built for listening, not recordings of a fight. The CC0 and Samurai versions use sword draw, wind, steel clash and a cut on wooden armor. The Explore version tries a fast katana stroke after the opening latch, a blade whoosh on the wind layer, a ringing blade on the steel layer and a stab hit on the impact layer. When evaluating, check whether the ringing makes a miss sound like a hit.
- **Thư viện miễn phí** (free library) at `work/sfx-pilot/library.html`. Two candidates per layer, taken from the public ElevenLabs catalog. There are nine comparison pairs: the two candidates against each other, and each candidate against the four versions from the first round. See [how the decision is made](../../../../../docs/planning/audio.md). The export files have different names on the three pages.

After building the first round, you need three subfolders of `work/sfx-pilot/private/` on the machine. The katana folder holds four Samurai MP3s named draw, swing, clash and wood. The explore folder keeps the original names of the four WAVs. The library folder holds eight inputs named by the codes R1, X1, H1 and P1, with suffix a or b and extension .audio. Each folder needs its own manifest recording names and SHA-256. The steps below only read the saved copies and download nothing again.

```powershell
python -B projects/studio-demo/pipelines/audio/pilot/katana.py
python -B projects/studio-demo/pipelines/audio/pilot/prepare.py --library
node projects/studio-demo/pipelines/audio/pilot/render.mjs --library
python projects/studio-demo/pipelines/audio/pilot/pack.py --library
node projects/studio-demo/pipelines/audio/pilot/check.mjs --katana
node projects/studio-demo/pipelines/audio/pilot/check.mjs --library
```

## Iai in the local Studio

The exported katana sheet (katana-explore.json) picks Samurai in the two sword-draw scenes and Explore in the other eight scenes. To listen together with the picture, open [Iai · Explore](http://localhost:5173/?project=studio-demo&item=hiyuki&iai=explore) while Vite is running. The clip waits on the first frame. Click a mix name to replay from the start, keeping the selected speed. If the Studio is muted, turn sound back on with the speaker button.

- **Explore** uses all four WAVs for the fast swing, the whoosh, the steel ring and the hit.
- **Theo phiếu** (by the sheet) switches the opening to Samurai. This is the choice when Iai is opened from the list on a machine that has the trial set.
- **Gốc** (original) keeps the current CC0 samples and synthesized sound.

The two trial versions share 19 sound marks and differ only in `cut1-air`. The other 39 marks and the Sora voice are unchanged. The software picks the buffer per mark of the clip, including when scrubbing or slowing down. Only the Vite dev build on the local machine has the selector. If data is missing, Iai still plays the original version.

To rebuild only the Studio listening part, you need the four WAVs in `private/explore`, `private/katana/draw.mp3` and the two manifests named above. From the project root, run

```powershell
node projects/studio-demo/pipelines/audio/pilot/iai.mjs
node projects/studio-demo/pipelines/audio/pilot/check-iai.mjs
```

The first step checks SHA-256, mixes and measures the SFX at 1× speed with FFmpeg before writing one file, `work/sfx-pilot/iai/mix.bin`. The measurement does not include the voice or the Studio's output processing. The second step checks sample playback, version switching, VFX and the missing-file case in muted headless Chrome. Do not put the trial set into a release.

The three HTML pages and the Iai trial set work independently of the intermediate files in `render`. After checking, you can clean up the PCM, F32 and MP3 files of the Unity scenes and the test images in that folder. Keep the JSON files, the inputs in `private`, the three HTML pages and `iai/mix.bin`. When you need to repack the library, rebuild the first round first, because the library also uses that round's PCM.
