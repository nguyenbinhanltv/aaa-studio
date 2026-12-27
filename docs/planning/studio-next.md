# Four features next: film, motion check, compare, timeline

**Status: approved by the user on 2026-12-25 ("Duyệt làm 1,2,3,5 trước").** A fifth, motion for any character, has a plan of its own since the same day: the [motion library](motion-library.md).

The Studio is strong at looking and measuring. It is weak at the two ends of the work: a fault does not show itself before the user sees it, and a finished thing cannot leave. The four features close those two gaps and suit the way the user works: agents make, the user looks at the result once.

## Where this comes from

An analysis on 2026-12-25, on `main` at PR 154: the user's own messages and notes, nineteen jobs tried in the Studio, the code, the work done outside it, and comparable tools. Twelve ideas were tried in the real code and then argued against. What was measured:

| | Found | Where |
|---|---|---|
| 1 | No part of the Studio records video; a frame sequence ends at 240 pictures, 4 seconds. The user asked for films again and again, and an agent wrote a script each time | `apps/studio/qa.ts` (`MOST`), *projects/studio-demo/pipelines/* |
| 2 | 42 places in 21 of HIYUKI's 47 own clips where the hand lies folded back along the forearm (over 130° for 3 frames or more), and 5 where an arm is inside the chest. 17 of the 42 and all 5 were looked at and are real. No check stops this | a scan by seeking: 124 clips, 17,332 frames, 2.6 s |
| 3 | The reference video is an object URL: gone after a reload, and no agent can see the frame that belongs to a clip frame | `apps/studio/refvideo.ts` |
| 4 | A placed effect was not on the timeline, no sound could be put on a frame, and a project made in the Studio has neither library | `apps/studio/ui/lanes.ts`, `apps/studio/project/installed.ts` |

## Rounds

One pull request each, useful alone, with its own tests.

### Film

| Round | Contents | Done when |
|---|---|---|
| **VD1 · A clip as MP4** · done | **Record video** in the camera's bar and in Ctrl+K: the clip or a range of its frames, 1920×1080, 1280×720 or 1080×1920, 60 frames a second, with the size in MB before and after. The stage steps frame by frame, so none is lost; progress, Stop, the film to look at, Save. The stage moves in fixed steps and does not seek, so hair and effects move as they do on the stage; the size is measured from three short pieces of the clip; a film **For a phone** stays under 28 MB | Every frame of the range is in the file, H.264 in MP4, `yuv420p`, limited range, plays from its start without the whole file; a browser without an encoder says so |
| **VD2 · Turn and ground** · done | One turn round the model in 4, 6, 8 or 12 s while the clip plays; the ground as it is, black, or green to cut the figure out; several clips in one film, a group with one box. A move's own floor says that it is one (`userData.floor`), so it goes with the stage | The turn closes on its first picture; nothing of the stage shows on a plain ground |
| **VD3 · Sound** · done | The clip's sound in the film while the speakers stay silent and the stored mute does not change. The clip plays once more at its own speed for it; the mix is taken before the speakers, and every frame drawn says where on the mixer's clock the clip is. A move that sounds from one file plays it from its samples meanwhile, as an element began 12 to 19 ms late. Measured on one move of each family: 0 to 10 ms from its place. The encoder begins with silence of its own, 44 ms in the Chrome of 2026-12-26: it is measured once a page, and the file names it, so that players leave it out | Each sound starts within a frame of its place on the clip |
| **VD4 · For agents** · done | `take_video` through the hidden browser of `take_picture`: the path of the film and a sheet of its frames. The page makes about 85 frames a second, at 1920×1080 too, so what fits the minute a program waits is some 45 s of film; the pace shows after 1.5 s, and a longer one is refused then with the command for a shell. The list of tools has a limit of 51 KB, so an answer's form that several tools share is told once | An agent makes a film of a move without a script of its own |

### Motion check

| Round | Contents | Done when |
|---|---|---|
| **MC1 · Two rules and a tool** · done | A scan of every clip by seeking, in seconds: hand folded at the wrist over 130° for 3 frames or more, hand or forearm inside the torso by more than 1 cm for 2 frames or more. A table with the worst first, copies in chains and cut pieces folded into the clip they come from; a row goes to the frame with the camera close to the arm. The same rows for an agent through MCP, and the animation skill asks for a clean scan before an agent says a clip is done. HIYUKI: 47 places in 23 of 124 clips, in about 3 seconds. `check_motion` tells nothing of a model that is private or not listed, and `take_picture` has a camera close to either arm | HIYUKI gives the 42 and the 5; walk, jog, idle and greeting give none; the clip, frame and camera of the user come back after the scan |
| **MC2 · Since last time** · done | The last check of each character stays in this browser, and the next one says how many places are gone and which are new, worse or better. A row can be marked as meant: saved with the project, left out for agents too, told again when it gets worse; only the user sets the mark. Skeletons with the bone names of VRM, VRoid and Mixamo are read without a map | Three files with different names are scanned or say why not |

The check finds and does not repair. A new rule comes only when pictures prove it: five of the eight first rules gave hundreds of false rows (fast twist, elbow past straight among them). Cloth and hair are not looked at, and the table says so.

### Compare on one clock

| Round | Contents | Done when |
|---|---|---|
| **CP1 · The reference stays** · done | **Keep with this clip** stores the reference video in the project on this computer with its offset, frame rate and height line; it is there when the clip is opened again; remove with Undo | It survives a reload, a backup and a restore, and is never in what is sent online |
| **CP2 · Agents see the pair** · done | The stage and the video frame that belongs to it in one picture, and a strip of up to 8 moments | An agent gets the pair without ffmpeg |
| **CP3 · Old and new** · done | **Versions** in the bottom panel of Animation: **Keep this version** holds how a clip moves, in this browser; a note on a clip keeps it by itself. After a change the clip as it was stands over the character, in one colour and only where it differs, or beside it, on one clock and one camera; or a clip in a file, such as an agent's candidate. A table says which bones, how many degrees or centimetres, on which frames. An answered note has **Before and now** | The same frame of both at every speed; a file with other bones says so |

### Timeline

| Round | Contents | Done when |
|---|---|---|
| **TL1 · The effect library in every project** · done | A project made in the Studio has the VFX library: choose, place on a character, change, save. No switch, and no code from the project: the library is the Studio's own. Its files load when it is opened or an effect is placed there. Somebody who only looks sees the placed effects and cannot open it. An effect begins at the frame the clip was held at, also when it was tried on the stage first | An effect placed in a new project is there after a reload, from the store |
| **TL2 · Effects as rows** · done | Each placed effect is a bar under the ruler of any clip: drag, arrow keys, delete, undo, **Put an effect here**. The real frame rate of a saved GLB, with older placements kept where they are | The picture follows the drag; the frame reads back the same after a reload |
| **TL3 · Sounds on frames** · done | A sound of the library on a frame of a clip, with its own level; silent on pause, seek and mute, never doubled on a loop, right at half and quarter speed | The start of each sound against the clip's clock, measured |
| **TL4 · For agents** · done | Agents place, move and take out both, `place_effect` and `place_sound`, each call with one undo; the open window has it at once and says who did it | One call, one undo |

Hit, Swing, Cancel and Hit-stop stay read-only: they live in the code of a move, and a second copy beside it would lie.

## Settled without asking

- **The reference video stays on this computer.** It is never sent online with a project. Its limit is its own, not the 90 MB of a model.
- **An agent sees a kept video only when its switch is on**, because a picture an agent looks at goes to the company that runs its model. The switch is asked for when the video is kept, and is off at first.
- **Recording is not the trailer** that was removed for good: it makes a film of what stands on the stage.
- **No new dependency.** Chrome has the encoders; the MP4 writer is a short file of our own.

## Open for the user

- Whether an agent repairs the 42 folded wrists once MC1 is in.
- Whether other projects may use the sounds made for Studio Demo (TL3 works in Studio Demo without this answer).

## Motion for any character

Clips of HIYUKI, or a motion file, on another character: the user asked on 2026-12-25 to have it as a feature with poses, base motions and movesets. It is planned in [the motion library](motion-library.md), with what the first trial and the later ones measured.

## Left out

Turning a weapon in the hand by hand (most "sword held backwards" faults came from the arm, not the grip), correcting single poses (none of the 42 wrists could be cured that way with the hand still on the hilt), cutting and joining clips, named variants of library effects, a page where others comment.
