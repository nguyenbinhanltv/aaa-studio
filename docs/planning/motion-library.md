# Motion library: poses, base motions, movesets

**Status: for the user to decide, 2026-12-25.** Asked for the same day ("triển khai thành tính năng motion/moveset/base animation"), with WaveSpeed's [pose gallery](https://wavespeed.ai/free-tools/ai-pose-gallery) named as the thing to clone. It takes the place of "motion for any character", which waited in [the plan before it](studio-next.md). Nothing is built yet. The numbers come from trials outside the repository.

The Studio gets a **Motion library** (**Thư viện động tác**): look at poses and motions, try one on the character on stage, keep it. A character made in the workshop stands, walks and runs as soon as it is there. It takes moves from HIYUKI or from a file, and a whole set of moves for a weapon.

## What the user gets

- **Every character moves at once.** One finished in the workshop, or a saved VRM, opens standing and breathing, not with its arms out. Walk, run, jump, sit, wave and bow are in its list. Today it has one clip.
- **HIYUKI's moves on a character of one's own**, and motions from a file.
- **Poses**: 120 in seven groups, for portraits, covers and reference sheets. One press puts one on the character. A picture from the front, three quarters and the side, which is what a pose gallery is mostly used for.
- **The pose that is missing.** Say it in a sentence, or hand an agent one picture you saved yourself. It writes the pose, and the pose stays in that project.
- **Base motions**: 69 in seven groups. One can be used as the character's own way to stand, walk or run.
- **Movesets**: 8 weapons with 10 motions each: stance, a chain of three, heavy, skill, dodge, guard, hurt, win. Kept in one press, and played with keys and mouse in any project.
- **All of the Studio's tools on each of them**, because each is a clip like any other: timeline, effects and sounds on a frame, motion check, compare, versions, film. And a way out: any of them can be saved as a VRMA file.

## What the gallery holds, and what may be taken from it

Read on 2026-12-25 in the browser. Nothing was downloaded.

| | |
|---|---|
| Poses | 491 in 15 groups. Each is a faceless figure from the front, three quarters and the side, with line art. Pictures only, no 3D data |
| Motions | 76 clips of about 5 s in 7 groups, one camera. Video only |
| What the FAQ allows | Looking, searching and saving single clips free of charge, also for commercial work, as a reference for one's own characters. Not selling them on as a pack |
| What the [terms](https://wavespeed.ai/static/terms) forbid (section 8.5, updated 2026-11-01) | Copying or extracting the material in bulk, by hand, by a bot or by an AI agent. Using it, or anything derived from it, for a product that replicates or competes with a part of the site. What an agent does counts as done by the person who asked for it |

So the gallery is not cloned: not its files, and not its list, names or groups. There is a second reason: it holds no motion that could be put on a character, only pictures and films of one. What the user wants from it comes in three other ways:

- **A · A library of our own.** Written by us, or from packs whose licence lets it be passed on. This is what the Studio ships.
- **B · Your own clip.** One picture or film the user saved by hand, as the FAQ allows. A film stands beside a clip today (**Reference** in Animation), a picture will too (ML9). An agent writes the pose after looking at it. The text says which picture it was written after and stays in that project: the library and the build refuse it.
- **C · Permission.** WaveSpeed is asked in writing. With a yes, a round can be added. The plan does not wait for it.

No agent lists or fetches the gallery again. The groups made to be sexual (glamour, boudoir, flirting, on a bed) are left out by every way, and HIYUKI's `allure_*` clips stay with HIYUKI.

## What is there today

| | Today | Where |
|---|---|---|
| 1 | A character finished in the workshop, or a saved VRM, has one clip: the kit's walk. The stage asks it for a clip `idle` on arrival, finds none, and shows it with its arms out | `apps/studio/characters/project.ts` (`WALK_ROWS`), `apps/studio/mount/cast.ts` |
| 2 | All files of a character load in one go, the list is fixed when it comes in, and one file that fails takes the whole character with it | `apps/studio/vrm-stand.ts` |
| 3 | A project has a shelf for motion files, used only by the workshop's test run. A name and a date: no source, no licence, no new name, no way to take one out. A list that cannot be read counts as empty, and the next file added writes over it | `apps/api/routes/workshop.ts`, `apps/api/avatar/store/folders.mjs` |
| 4 | Motion does not move between characters. HIYUKI's 125 clips fit HIYUKI, and are only in Studio Demo | `projects/studio-demo/` |
| 5 | A moveset is code. A fighter is a module of its own, and the Training room exists only in Studio Demo | `projects/studio-demo/content/practice/fighters/` |
| 6 | The motion check, film, compare, versions, effects and sounds work on every clip on stage | [the four features](studio-next.md) |

## Two kinds of motion

The trials of this day decided how the library is built.

**Written.** A pose is a small text: how hips, chest and head are turned, where hands and feet are, which way elbows and knees point. A motion is a few such poses with their times, or a formula (a walk is about twenty numbers). The text is **solved on the body it plays on**. Nothing is moved from another character, so a planted foot stays and a loop has no seam. The library is made of this.

**Recorded.** A clip in a file: from an open pack, from another character, from the user. It is made for one body and has to be **moved to another**. HIYUKI's moves and every import go through this.

| Measured on four bodies: a faceless figure, a real VRM character with hair and cape, a figure of boxes, a small body with a large head | Written | Recorded |
|---|---|---|
| A planted foot | the toe joint stays within 0.1 mm; the shoe around it still slides 5 to 16 mm as the heel rises and the tip leaves the floor | 3 to 5 cm more than in the original, at worst, by a coarse measure |
| Loop seam | 0.005 mm | as the file has it |
| Time to make it ready on a body | 1 to 41 ms a motion | 29 to 65 ms for 9 s |
| Size | 0.3 to 5 KB of text | 1 to 8 KB a second |
| Hands that touch | written as a place on the body; the hand lies 1 to 5 cm too deep in 2 of 20 poses | within 1 cm after a solve of their own, 3.5 to 6 cm off without |
| By eye, in stills | 20 poses, a sword combo of three cuts, nine ways of going, a starter set of twelve: each reads as what it is on all four | 10 clips of HIYUKI on three bodies read as the original |

What the trials also showed:

- **The eye is not enough.** Everything written looked right in pictures. Measuring found wrists folded to 175°, forearms wrung by 180° (the fault the user's own notes complain of) and feet sliding by 1 cm. A reader told to look for faults then found worse ones: the third cut drove the sword 40 cm into the floor, hands hung inside the skirt, the legs went through each other in one walk, and the left hand stayed behind the back for a third of a second. The floor of the pictures could be seen through, so nobody had noticed. All of it is repaired, measured again on the skin, and filmed on a solid floor. Each fault is now a rule of [the gate](#the-gate-every-entry-passes).
- **Four bodies are not every body.** The figure has HIYUKI's skeleton and so has the real character, and the other two are made in code. On two more real characters, measured and not pictured, soles and blade stay above the floor, but three things go wrong: the hands hang up to 15 cm inside a wide coat, a soft shoe drags its tip through the floor, 1.3 cm deep, and one file rests lying down, so everything was wrong until its standing clip was taken as the rest.
- **The foot is held at the wrong place.** The trial pins the toe joint and measured the toe joint, and found nothing. Read on the skin, the shoe slides 5 to 16 mm as the heel rises and the tip leaves the floor, and 3 cm if it does not bend. ML1 rolls the shoe on its own sole, and solves the three things above.
- **Written motion is clean, and may be plain.** Nobody but the author has seen it move. Whether it is beautiful enough is the user's to say, and that comes first, before a hundred entries are made (ML1).
- **Hair and capes went 36 cm through the floor** in poses near the ground. One plane for the springs brings that to 2 to 4 cm, without a measurable cost.
- **A program reads pictures and films badly.** From one picture the arms were 23° off, from a film of one camera 25 to 35°, with left and right exchanged. Three pictures from known sides gave 7 to 8°.
- **An agent copies a pose from a picture well, if it can draw its attempt and look.** Six agents each got a picture of a grey figure whose angles were known, up to five tries and about two minutes. With three sides in the picture the arms came out 3 to 11° off, the legs 1 to 2°, the back and head 2 to 3°. With one side only the arms were 19 and 21° off. The result is text of the same form as the library's. A dressed person in a photograph was not tried.

## The page

The eighth workspace, in the rail's group **Library** beside the sounds and the effects, `Alt+8`. It is built from the parts of the effect library: groups on the left, a grid of cards, search, a large view on the right.

| Word | Vietnamese | What it is |
|---|---|---|
| Motion library | Thư viện động tác | The page |
| Poses | Dáng | Held, with breath. Pause stops it dead |
| Base motions | Động tác cơ bản | What a character does without a weapon |
| Movesets | Bộ chiêu | A stance and its moves, with the times that join them |
| In this project | Của dự án này | From files, from other characters, from agents |
| Try, Keep, Back | Thử, Giữ, Trả lại | The bar under the character while something is tried |
| Use as | Dùng làm | Its way to stand, walk, run, jump and so on |
| Take control | Tự điều khiển | Keys and mouse move the character |
| Grey figure | Người mẫu xám | The body on the cards, and the one agents work on |

A thing one picks is **động tác** everywhere, also in the workshop's test run, which says **chuyển động** today. **Chuyển động** stays the name of the tab that measures.

- **Cards.** A pose card is one upright picture. A motion card is one wide picture with four moments of the motion; in the trial walk, jog, jump and sword combo were told apart at once this way. Small gestures get their moments chosen by hand. All cards show the same grey figure from one fixed camera at the height of the hips, never a character of the user's. No film and no second 3D view in a card: the moving preview is the character on stage.
- **Trying.** A press on a card, and the page steps back: the character on stage does it. Next and previous go through the group. **Keep** adds it to the character's list, **Back** leaves no trace. On an empty stage the grey figure stands in.
- **Finding.** Search reads both languages, with or without tone marks, and the tags. Tags are worked out from the solved body (sits, kneels, one hand up, in the air), so nobody types them. Each entry is in `Ctrl+K`. A search that finds nothing offers **Ask an agent to write it**.
- **On the right.** Length, speed, what it touches, who made it and under which licence, **Use as**, **Save as a file**, and the list of the character's motions with order and **Take out**. One Undo a step.
- **Picture of a pose.** Front, three quarters and side in one picture on a plain ground, for a reference sheet.

## What stands on the shelves

The list is ours, made from what a character in a game or a film has to do. The numbers are a goal, not a promise. An entry that fails the user's eye twice is dropped, and the next batch is written only when some of the last one was used.

| Shelf | Groups | Number |
|---|---|---|
| **Base motions** | Standing 6: neutral, at ease, on guard, tired, hands behind the back, looking about. Going 16: walk, jog, run, sprint, back, sideways left and right, crouched, tired, proud, graceful, sneaking, start, stop, turn by 90° and 180°. Jumping and dodging 7: jump, fall, land, hop, hop back, side step, roll. Down and up 12: chair (down, seated, up), floor (down, seated, up), kneel (down, held), lie (down, held), up from the back, up from the front. Hurt 6: light from front and back, heavy, knocked down, stunned, falls for good. Among people 14: wave, bow, nod, shake the head, point, clap, cheer, two of talking, listen, think, laugh, cry, shrug. With the hands 8: pick up, open, push, pull, carry, drink, read, throw | 69 |
| **Poses** | Model sheet 8. Standing 20. Sitting and kneeling 28. Greeting, hands and face 20. Action 20. Weapon stances 16. With a thing (wall, table, stairs, seat) 8 | 120 |
| **Movesets** | One-handed sword. Katana and two-handed sword. Bare hands. Two short blades. Spear. Bow. Staff and casting. Sword and shield | 8 sets, 80 motions |

**Where they come from.** Poses and movesets are written by us: no pack that may be passed on has katana sets, anime greetings and victories, seiza, or fighting for a slender body. Base motions are written too, at least 45 of them. The rest are slow to write (lying down, falling, getting up, pushing) and may come from two packs under CC0, which asks for no credit: Quaternius' Universal Animation Library and the clips Mesh2Motion made itself. They are taken only where they look better beside ours.

**Not for the library**, only as a file a person opens in their own project: Mixamo, Rokoko, Truebones, the VRoid pack, ActorCore, Fab, Unity. Presets of Meshy and Tripo need a written answer first.

## How it is kept

```ts
// Metres on a leg of 0.767 m, and degrees. +x is the character's left, +z its front. Scaled to the body when it is solved.
type V3 = [number, number, number]
interface Arm { at?: V3; from?: 'floor' | 'hips' | 'chest' | 'head' | 'leftKnee' | 'rightKnee' | 'otherHand'; rest?: BodyPart; shoulder?: [up: number, front: number]; elbow?: V3; fingers?: V3; palm?: V3; shape?: HandShape }
interface Leg { toe?: [x: number, z: number]; ankle?: V3; yaw?: number; pitch?: number; knee?: V3 }
interface Pose { hips: V3; pelvis?: V3; chest?: V3; head?: V3; L: Arm; R: Arm; l: Leg; r: Leg; thing?: 'seat' | 'wall' | 'step' | 'table' }
type Text =
  | { pose: Pose }                       // a loop that breathes
  | { gait: Gait }                       // about 20 numbers: length of a step, lean, bounce, swing of the arms
  | { keys: { t: number; pose: Pose; plant?: ('l' | 'r')[]; hit?: true }[]; loop?: true }
  | { set: Moveset }
/** On the library's shelf. */
interface Entry { id: string; name: { en: string; vi: string }; is: Text | { file: string }; from: Source; follows?: string; gone?: true }
/** Who made it and under which licence. `seen` names the picture or film a text was written after, and keeps it out of the library. */
interface Source { by: string; licence: string; page?: string; sha256?: string; seen?: string }
/** In the project's document: one for each motion a character was given. It names a library entry, a file of the project, or holds a text. */
interface Given { item: string; motion?: string; file?: string; text?: Text; name?: string; from?: Source; as?: Slot; order: number }
/** Beside them, one for a character that needs it: how far its arms hang from the body, in centimetres. */
interface Fit { item: string; arms: number }
```

- **The library is text** in `packages/animation`, with a sheet of pictures for each group. It loads when a character that can take motions is on stage, and adds nothing to the start of the Studio. The whole of it stays under 5 MB in Git.
- **A motion becomes an ordinary clip** when it is first picked: solved once, at 60 frames a second. From there the timeline, the film, the motion check, effects and notes treat it like any other clip and need no change.
- **The project keeps one part in its document**, `motion.given`. It is a map, so joining two windows, Undo, history and the way online come with it. Each entry names its character, so a link that shows some characters hands on only their motions. The base motions are not written there: each character has them by itself.
- **Ids are for ever.** Effects, sounds, notes, versions and links hang on the name of a clip and on its frame. So a text does not change once it is out. A better walk is a new entry that names the one it follows, and a character changes to it only when the user presses **Take the newer one**. An entry that goes stays solvable for those who have it. Ids use letters, digits and hyphens only.
- **Numbers are pinned.** Beside each shelf lies one file with the length and the gate's numbers of its entries. A change of the solver that moves an approved motion shows there as a red test, not as a surprise on a character.
- **Yes and no are kept** beside the shelf, with the date. What the user struck out does not come back, and nobody asks twice.
- **One number belongs to the character**: how far the arms hang from the body. It is measured on the clothes (1, 8, 0 and 2 cm on the four bodies) and can be corrected by hand. It holds for every motion of that character.
- **A motion that is bad on one body** says so in the list (**Not made for this body**, with the reason). It can be copied into the project (**Keep as my own**) and corrected there. The library's text stays as it is.
- **Files** stay on the motion shelf that exists, with author, page and licence beside them.

## Movesets, and playing them

A set names its stance, the arms laid over the shared walk and run, and its moves. Each move says which motion it plays, which move may follow, and between which times. The hit is a key pose of the motion itself and the swing is measured from the speed of the blade, so a time is never written twice.

1. **On the timeline.** A chain of moves is a clip of its own: stance, cut, cut, cut, stance. Swing, hit and cancel are marked. An effect or a sound that lies on a cut plays in the chain as well.
2. **Take control**, in every project: `WASD`, `Shift`, mouse. A post stands at the measured reach and shakes when it is hit. A press 0.18 s early is kept, as in the fight today. The last run stays as a clip, so a fault that was felt can be looked at.
3. **Training room**, in a project that has one: the character with its set fights there, beside the fighters made in code.

The weapon is a plain grey one at first, then a weapon model of the project with its grip guessed and three controls to correct it. One small state machine plays all three ways and the tests.

## Motion from elsewhere

One door for a clip of another character and for a file (`.vrma`, `.glb`, `.gltf`, `.fbx`, and `.bvh` when somebody has one): choose, see it on the character with its numbers (feet, floor, wrists), **Keep** or **Back**.

- **How it is moved.** The turn of each bone away from a T-pose, the hips by the length of the leg, planted feet held on one spot, touching hands solved again. The body and fingers only: face, hair and cloth stay the character's own.
- **The seven faults of the trial's code**, to be repaired in those rounds: a VRM 0.x comes out turned round; a skeleton under a scaled armature is scaled twice; each format has its own table of bone names; the offset of a foot ignores a turn of the body; the scale comes from one leg; a missing last bone of the spine; the last frame is rounded away.
- **Where it may go.** Author, page and licence are asked for, and "not said" is an answer. It starts as **Only here**, like a new model. It is never behind a link, unless its licence allows passing it on.
- **What stays.** A clip can be marked as staying with its character. It is then never offered to another. The `allure_*` clips are marked so.
- **Between projects.** HIYUKI is in Studio Demo only. **Save as a file** there and open it in the other project. The file carries its origin, its clip, its SHA-256 and how far it may go, and when it is opened the stricter rule wins. HIYUKI gives but does not receive, because the cape is baked into the clips.
- **HIYUKI's clips, by origin.** `idle`, `walk`, `cheer` and `wave_goodbye_01` are presets of Tripo and `ue_katana_iai` was captured from a film. The others were made for her. All may be used on the user's own characters here. None enters the library, and going online with them is asked first.

## Agents, API and MCP

- **Read.** Lists, search and descriptions know the library, its tags and the motions of a character.
- **Write and give.** One new tool, `give_motion`, puts a motion on a character or on the grey figure and takes it off again: an entry of the library, a file of the project, or a text of the agent's own. One call is one Undo. A wrong text is answered with what is wrong and an example, not with a longer description in the list of tools.
- **The list of tools.** The test allows 32 tools and 32 exist: the number goes to 33 with the reason beside it. The limit that matters, 53,000 bytes for the whole list, stays. The list is within 2,000 bytes of it, so the new tool's words have to be saved elsewhere.
- **Look.** Agents may not check or photograph a character marked **Only here**, which every new one is. So the grey figure is an item of every project, with skin, shoes, and a skirt and a cape to put on, so that the checks can read it: an agent writes, tries on the figure, runs the motion check, films it, corrects, and only then gives it to the character.
- **The server checks the form, the open window does the rest.** Solving, checking and filming happen in the window, as `take_video` does today. A server that solves would have to carry `three` in its image.
- **One page for agents**: the form, the sign of every number, which numbers turn with the body, three worked examples, no sexual poses, nothing taken in bulk from a gallery. The six agents of the trial asked for exactly the signs and the turning.

## Online

| | Free | Premium |
|---|---|---|
| The library, trying, keeping, own texts, Take control | yes | yes |
| Motion files | count to the storage as today: 500 MB, 25 MB a file | 10 GB, 90 MB a file |

Motions are solved in the visitor's browser and cost the server nothing. Somebody with a link sees the library's motions on the characters they are shown. A motion file that lies on this computer does not travel with a sent project until ML19, and then only the ones the user names.

## Rights

The repository is public, so merging is publishing.

- **Ours.** The texts go out under CC0 (point 6 of the decisions), in a file for motions beside the other licences and with a row in the README, before ML1 is merged.
- **From a pack.** Each clip has a record: the author's own zip, the licence as it stood that day, the dated page, the SHA-256. Quaternius has had a second, stricter licence since 2026-08-28, so the proof has to be ours. No pose is named after a known character.
- **From a file.** Only in its project. Whoever edits a project with the user gets its files, so the invitation says so.
- **The build stops** on a motion file without a record, as `tools/host-image.mjs` stops on a `.vrm` today.
- **The kit's walk** has no recorded source ([LICENSES/charakuru.md](../../LICENSES/charakuru.md)). New characters get our own. The kit's stays only where an effect or a note hangs on it.
- **Found on the way: HIYUKI's clips are public already.** `acting.json.gz` lies in the repository with the four Tripo presets and the six `allure_*` clips, and the code loads it in every build, the hosted one too. That is no part of this feature, and it needs the user's word (point 8 of the decisions).
- **Guests.** The online Studio still has no words on what a guest may bring and no way to block one file ([hosted accounts](hosted-accounts.md)). Both come before ML19.

## The gate every entry passes

A test in Node, without a graphics card, on five bodies made in code, so that no private model is needed: VRM 1.0 with fingers, VRM 0.x, one without fingers or upper chest, a short one with Mixamo's names under a scaled armature, a tall one in heels and a long coat. They have skin, shoes and clothes, because the trial measured joints first and missed what the shoe and the skirt did. It runs with the other checks on GitHub.

The worst frame counts, not the average. What cannot be read counts as failed. Each rule has a broken text that has to fail, and the trial left one for nearly every rule.

| Rule | Limit | The trial after its repairs |
|---|---|---|
| A planted foot stays: heel, ball and tip of the shoe | 2 mm for what we write, the limit of the [animation skill](../../.agents/skills/aaa-combat-animation/SKILL.md). 2 cm for a clip from elsewhere; one that slides more says so and is nobody's default | **not yet**: 5 to 16 mm, 3 cm with a shoe that does not bend |
| No sole under the floor | 3 mm lower than at rest | 3 mm at worst |
| A loop closes | 0.01 mm and 0.01° | 0.005 mm |
| No folded hand, no arm in the body | the motion check's two rules, no place at all | one pose left: with the hand on the chin the arm is 2 to 5 cm inside the chest |
| A free hand stays outside leg, skirt and coat | 1 cm | 3 mm inside at worst; **not yet** on a wide coat, 15 cm |
| The legs never come closer than they are thick | 0 cm | at least 3 cm apart, 0.5 cm on the small body |
| No wrung forearm | 80° about the forearm, 80° of bend, 40° sideways | kept; two key poses of the sword ask for 11° and 20° more and stop at the limit |
| The off hand is not held behind the chest | 0.1 s in a stand, a guard, a seat or a cut | kept; in a walk, a run or a jump the arms swing there, as arms do |
| The blade points forward in a guard, clears head and legs, and stays above the floor | 45° from the front; no touch; its point 2 cm under the floor at most | kept; the point stays 14 to 23 cm above the floor |
| The motion is even: the change of a joint's step from one frame to the next, knees, feet and head too | 1 cm in a stand, 3 in a walk, 6 in a run, 16 in a cut, until ML6 sets them from clips the user likes | 0.1 cm in a stand, 2.3 in a walk, 5.7 in a run, 15.2 in a cut |
| A hand that should touch does | 1 cm | not yet for written poses: two are too deep |
| Hair, cape and skirt lie on floor and seat | 2 cm, after a second of settling | 2 to 4 cm; the cape still goes through the front of a stool |
| Nothing shows that should not | every seat, kneel, bow and high step is looked at on a short skirt, from the card's camera | not tried |
| The card shows it | no picture equals the rest pose | one of the first strips failed here |
| It says where it comes from | author and licence, and no picture it was written after | |

Three of these rules are faults the user has sent back before (`notes/studio/notes.md`, 2026-12-15): the forearm turned round, the hand behind the body, the sword held the wrong way. A fourth one, wide sleeves in the skirt while running, depends on the clothes: the user sees it on their own character, and one number gives the arms more room.

Then an eye. The agent that made it draws the worst frame of every rule from three sides, on a solid floor, and looks before the user does. Then the user's eye: each batch comes as one numbered sheet of at most 20 poses, or one film of at most a minute, on the character of the user's choice. The user names only the numbers to do again.

## Rounds

Each round is one pull request with its own tests, and is useful alone. After each merge the user gets three lines in Vietnamese, a link that opens the place, one film, and how many minutes the look takes. After each stage the work can stop and what is there stays useful.

**Stage 1 · Characters that move.** This is item 4 as it was.

| Round | Contents | Done when |
|---|---|---|
| **ML1 · Every character stands, walks and runs** | The solver as a module, written anew from the trial, with the shoe rolling on its own sole, and the gate. Eight loops: stand, at ease, walk, walk back, jog, run, tired walk, proud walk. Every workshop character and saved VRM has them under **Base motions** in its clip list and opens in **Stand**, breathing, blinking where the model can close its eyes and looking a little about. A file that does not rest standing is put on its feet first. The arms hang outside the clothes. A row that fails marks itself, not the character. Planted feet show on the timeline. A floor for hair and capes. The kit's walk stays as a row of its own, because effects and notes may hang on it | A workshop character, a VRM 1.0 and a VRM 0.x open standing and facing the camera. The gate passes on five bodies, and by numbers on three real characters of the user's that are not HIYUKI. **Check for faults** finds nothing. An effect on frame 40 of Run is there after a reload. A film and a picture of one frame show the same eyes. Load time, memory and frame time before and after are written here. **The user has seen it on a character of their own and says the look may stay** |
| **ML2 · A shelf that can be trusted** | API only, nothing to see. Author, page, licence and how far it may go for a motion file, a new name, taking out and putting back. A download says all of it. A list that cannot be read refuses a new file instead of losing the old ones. The server learns the new part of the document, and a link hands on only the parts the server knows. The build refuses a motion file without a record | The files of today still play. A broken list loses nothing, in both stores. A file taken out comes back with Undo. A link shows no motion of a character it does not show, and names no file. A `.vrma` without a record stops the build. The online Studio runs it before ML3 writes the first entry |
| **ML3 · Keep a motion on a character** | **Add a motion** in Animation and in `Ctrl+K`: a chooser over the library and the project's shelf, the bar with **Keep** and **Back**, **Use as**, order, **Take out**. Rows come and go while the character stands there, and each file loads by itself | Kept, reloaded, still there, also with two windows open and after a new version of the character. One Undo takes it away. A motion whose file is gone says so and the others play. A full browser store says so and loses nothing. The tests of HIYUKI and Tạ Hồi Yến pass unchanged |
| **ML4 · HIYUKI's moves on a character of one's own** | The transfer, with the faults of the trial repaired, planted feet held, touching hands solved again. On a clip: **Give to another character**. The bar says how far the feet slide now and in the original. **Save as a file**, with the credit inside, carries it into another project | Three clips of HIYUKI the user names stand on a character of theirs, and the user finds them right: touching hands within 1 cm, planted feet within 2 cm, or the bar says why not. The saved file gives the same turns in a second project and is still **Only here** there. Nothing was written before **Keep** |
| **ML5 · A motion from a file** | The same door for `.vrma`, `.glb`, `.gltf` and `.fbx`, dropped on the window or put in the inbox folder. A file with many clips shows a list. Author, page and licence are asked. The skill's page on motion sources gets the limits of each tool's licence | Files in a foreign shape come back within 2°: names of VRM, VRoid, Mixamo and Unreal, arms at 45°, centimetres, an armature scaled by 0.01, a VRM 0.x, no fingers, 24 and 30 frames, sliding feet. An unknown skeleton is refused in one clear sentence and changes nothing. One file of the user's plays |
| **ML6 · Motions from key poses** | The second kind of text, and the rest of the starter set: jump, sit down, seated, stand up, wave, bow. A plain seat stands under a character that sits. The two rules of the motion check move into the package, so that the gate and the page measure the same | The gate passes, with the rule for evenness added. All 14 are on every character. The user has seen one film of half a minute, and what they named is redone or out |

**Stage 2 · The library and the first moveset.**

| Round | Contents | Done when |
|---|---|---|
| **ML7 · The grey figure and 40 poses** | The figure, made in code, as an item agents may see. A first sheet of 24, the 20 of the trial among them, then 16 more, in the chooser of ML3. Shoulders that can be raised, which the text could not say. Tags. The picture from three sides. The tool that draws the sheets | The gate passes. Of the first 24 the user finds 20 right at first sight and the rest after one repair. Under 15, written poses stop here, and files and packs lead. What is struck out stays out. An agent gets a picture of the figure. A new project still opens on its empty stage with its words |
| **ML8 · The page** | The workspace: groups, cards, search, trying, keeping, **Use as** | From opening the page to a kept pose in three presses, or by keyboard. At 1366 × 768 at least 12 whole cards; one sheet of pictures at most 1.5 MB; scrolling as smooth as in the effect library. The rail shows eight buttons at all twelve sizes it is tested at. Both themes, both languages |
| **ML9 · The pose you miss** | The new tool and the page for agents. **Ask an agent to write it**, from an empty search or from a card ("like this one, but sitting"). **Reference** takes a picture too, and one the user saved goes to the agent with the request | An agent that reads only that page writes a wave, corrects it by the check, films it on the figure and gives it to a character, with no script of its own. From a picture with three sides the arms are within 15° of a pose whose angles are known. The user hands over one saved picture and sees their character in that pose, with the source beside it; one Undo takes it back |
| **ML10 · One-handed sword** | A set as data, its check, blending, the chain as a clip, the grey sword, **Keep the set**. Stance, three cuts, heavy, skill, dodge, guard, hurt, win. What lies on a cut plays in the chain | The chain read by seeking equals the chain played. Each hit comes once at 30, 60 and 120 frames a second. A spark on frame 22 of the first cut is seen there in the chain, once, also at half speed. The blade never enters the floor or the body. An effect that follows the move follows the grey blade. Keep and one Undo leave nothing behind. The user says yes to the look, move by move, on one film. No second set before that |
| **ML11 · Take control** | Keys and mouse in every project, the post, the last run as a clip | One press gives one move. A press 0.18 s early is kept, one 0.3 s early is not. `Esc` gives everything back as it was. The Training room stays shut. The user has played it for some minutes and says where it sticks |
| **ML12 · Everyday motions** | Content: base motions from 14 to 45. Side steps, start, stop and turns get formulas of their own | The gate passes. The user has seen two films, and what they named is redone or out |

**Stage 3 · Wide and deep.** In the order the user likes; most of it can run side by side.

| Round | Contents | Done when |
|---|---|---|
| **ML13 · Katana** | Both hands on the hilt, draw and sheathe, the project's own weapon in place of the grey one. The two armed characters of Studio Demo carry a katana, and no open pack has one | The second hand is within 1 cm of its place, or the page says by how much the arm is short |
| **ML14 · Make it yours** | Strength, left and right exchanged, only the arms or only the legs, room for wide sleeves, 16 shapes of the hand, a frame of any clip saved as a pose. **Manner** (**Phong thái**): seven numbers that colour how one character stands, walks and runs | Contacts are solved again after every change and the gate holds from 0 to 100 %. Two characters can be told apart by their walk |
| **ML15 · Change a set** | Times as bars that are dragged, moved by arrows or typed. Another motion for a move, a set made from this one | Each change is one Undo and is there after a reload. A set that points at a move that is gone cannot be kept, and the words name it. Moves that live in code stay read-only and say why |
| **ML16 · Your character in the Training room** | The room takes a character with a set. Effects and sounds that lie on a move play there and under the keys as well | It passes the same contract test as the two fighters of today. Each hit lands once, and only when the blade meets the body |
| **ML17 · Open packs** | Clips of the two CC0 packs beside ours: base motions to 69 | The user has said yes to the download, by name, address and size. Each clip passes the gate, names its source, and looked better than ours or fills a gap |
| **ML18 · Poses to 80, then to 120** | Content, guided by what was searched for and not found | Two sheets a batch seen, what was named is redone or out |
| **ML19 · Files online** | Motion files go with a sent project after a question that names each, and come back | The same bytes there and back. An older hosted Studio refuses in clear words. A visitor gets no file the user did not allow |
| **ML20 to ML25 · Six more sets** | Bare hands, two short blades, spear, bow, staff and casting, sword and shield, one at a time, and only those the user names | As ML10 |

**What runs side by side.** ML1 with ML2. Then ML3. Then ML4, ML6 and ML7 at once, ML5 after ML4, ML8 after ML7. Then ML9, ML10 and ML12 at once, ML11 after ML10. In stage 3 only ML13, ML15 and ML16 wait for one another where they touch the same files.

**How long.** The plan before this one gave twelve rounds in 4 hours and 40 minutes of agent work, three or four at a time, and all were merged after 7 hours and 50 minutes (2026-12-25). That is about 1.4 hours a round. At this pace stage 1 takes 5 to 6 hours, because four of its rounds wait for one another, stage 2 about 5 and stage 3 about 6. The user's looks and merges come on top, and they decide the real length.

## What each round touches

For the agents that build it. Stage 3 gets its list when its turn comes. Rounds that run at once share only lines of `apps/studio/lang/vi.json`.

| Round | New | Changed | Watch out |
|---|---|---|---|
| ML1 | In `packages/animation`: body, solve, gait, clip, the shelf of gaits. A mount for the base rows. The gate | `apps/studio/vrm-stand.ts`, `apps/studio/characters/project.ts` and `saved.ts`, `apps/studio/mount/cast.ts`, `packages/project-api/characters.ts`, `.github/workflows/studio.yml` | The stand stretches its floor by the way a clip travels, so a way back turns the floor over. Four checks count on a character with one clip: one in `tests/studio-project-models.mjs`, two in `tests/studio-faults.mjs`, one in `tests/studio-video.mjs`; they ask by name from now on |
| ML2 | One migration | `apps/api/avatar/server-late.mjs`, `folders.mjs` and `rows.mjs` in `apps/api/avatar/store`, `apps/api/routes/workshop.ts`, `apps/api/export.ts`, `apps/api/move.ts`, `tools/host-image.mjs`. For the new part: `packages/project-api/join.ts`, `apps/api/changes.ts`, `apps/api/joining.ts`, `apps/api/shared.ts`, `apps/studio/project/parts.ts`, `storage.ts`, `agents.ts`, the contract pages in both languages | A new kind needs its words in `apps/api/joining.ts` too, in both languages. `apps/api/shared.ts` copies every part into a link and thins out only those it knows by name |
| ML3 | A folder for motions in `apps/studio`: given, trying, chooser | `apps/studio/vrm-stand.ts`, `apps/studio/mount/cast.ts`, `apps/studio/project/parts.ts`, `laid.ts` | The motion check, the pose tool and links pick a clip, seek and read in one go: a row may show only when its clip can be played, or the pose of another clip is read under its name. Writing to a full browser store throws. A new version of a character empties its list |
| ML4 | transfer, touch, vrma; give | `apps/studio/mount/clipbar.ts`, `projects/studio-demo/studio/avatar.ts` | |
| ML5 | names, open | `.agents/skills/aaa-combat-animation/references/motion-sources.md` | FBX is read by `packages/avatar/fbx.mjs` as it is |
| ML6 | keys, the shelves for air, seats and people | `apps/studio/faults.ts` | A package may not import from `apps`, so the slabs of the torso move into the package and the page takes them from there |
| ML7 | figure, the shelf of poses, the sheet tool | `apps/studio/mount/cast.ts`, `apps/api/registry.ts`, `apps/api/contents.ts` | The row of the empty stage is there only while a project lists nothing. The figure comes after it and is not in the tree until it is asked for. `tests/independent.mjs`, `tests/studio-one-shell.mjs` and `tests/mcp.mjs` count the items |
| ML8 | page, with its pictures beside it | `apps/studio/workspaces.ts`, `apps/studio/tabnames.ts`, `apps/studio/project/capabilities.ts`, `apps/studio/styles/shell.css`, `tests/lib/studio-ui-workspaces.mjs`, `docs/studio/guide.md` | With an eighth button the rail is too tall for windows of 560 and 520 px today. `tools/test/deadcode.mjs` knows pictures only in the folder of the code that shows them |
| ML9 | the page for agents | `apps/mcp/tools.ts`, `apps/mcp/changes.ts`, `apps/api/contents.ts`, `apps/studio/refvideo.ts`, `tests/mcp.mjs` | **Reference** takes films only today. On the online Studio an agent cannot read the motion shelf of a project made there: `apps/api/remote.ts` asks for a capability such a project does not have |
| ML10 | moveset, blend, the shelf of the sword; sets, chain, weapon | `apps/studio/vfx/scene.ts`, `apps/studio/sfx/player.ts`, `apps/studio/subject.ts` | Both compare the name of one clip today, so what lies on a cut would be silent in the chain |
| ML11 | control, post | `apps/studio/ui/keymap.ts`, `apps/studio/mount/playback.ts` | `apps/studio/arenas/mode.ts` is the switch of the Training room, and `apps/studio/mount/router.ts` opens the room with it. Taking control needs a switch of its own |
| ML12 | shelves only | the gaits | |

## Settled without asking

- The name, the words in both languages, and a workspace of its own.
- The base motions belong to every workshop character and saved VRM by themselves. HIYUKI and Tạ Hồi Yến keep their own lists as they are.
- Written loops and key motions run at 60 frames a second, files at their own rate.
- No new dependency: the readers for FBX and BVH are in what the Studio has.
- Cards and tests never show a character of the user's. Films made for the user's eye stay on this computer.
- No picture and no motion is made by a paid service.

## For the user to decide

Before ML1:

1. **The look.** Two films show the trial: nine ways of going, a sword combo and a jump (39 s), and the starter set of twelve (24 s), on four bodies. If the style is not good enough, the plan changes here: HIYUKI's moves, files and open packs lead, and written motion is only for poses.
2. **How far**: stage 1, stages 1 and 2, or all. Advice: stages 1 and 2, then look again.
3. **Whom we look at.** Which character is judged on, in which project, and which three clips of HIYUKI come first. Default: the VRM in the films, which would be added to a project of the user's for it, and `greet`, `listen` and `evade_side`, which were made for HIYUKI.

These stand unless the user says otherwise:

4. **The way around the gallery**: a library of our own, and single pictures or films the user saves by hand. A letter that asks WaveSpeed for permission is drafted, and only the user sends it.
5. **Approval by numbers.** The animation skill waits for a yes to each clip on its own. For the library a numbered sheet or a film of a minute is enough, as it was for the effects. Signature moves of a character keep the old rule.
6. **The licence of our own entries.** The code is under AGPL-3.0, and somebody who takes a walk into their own game should not fall under it. The texts of the library go out under CC0, so that anyone may use what they export. That cannot be taken back.
7. **Characters for measuring.** Three more of the user's characters and one VRM 0.x serve as test bodies on this computer. Only numbers leave it: no picture and no file of theirs in Git or in a pull request.

Beside the feature, when the user has a moment:

8. **HIYUKI's four Tripo presets** are in the public repository and, by the code, in the online Studio. Leave them, ask Tripo in writing, or take them out of the online build. Advice: out of the online build until Tripo has answered. No round waits for it.

Asked when the round comes: the downloads (ML17), HIYUKI's clips online (ML19), which further sets are wanted (ML20 and after).

## Risks

| Risk | What is done |
|---|---|
| Written motion looks stiff or plain | The user judges after ML1, before the rest is built. **Manner** gives each character a way of its own. Packs and files are the second source |
| A hundred middling entries | Small batches, numbers to redo, two tries, then out. The count is never a reason to keep one |
| A long sleeve in the skirt, a cape through a chair | The library cannot repair clothes. One number for the arms, floor and seat for springs, and the motion check says where |
| A body or clothes nobody measured | Three real characters beside the five made in code, and the words **Not made for this body** instead of a bad motion |
| Names hang on names | Ids and their numbers are pinned by a test, and a better motion is a new entry |
| Loading gets slower | Nothing is loaded at the start; ML1 measures before and after and writes it here |
| Two hands on one hilt with short arms | The page says by how much; the grip moves closer |
| Rights | No entry without author and licence, none written after a picture: the gate and the build refuse it |
| The feature is several projects in one | Three stages with a stop after each |

## Where this meets older decisions

- [Four features next](studio-next.md) leaves out correcting single poses and cutting and joining clips. That stays: strength, sides and body parts act on a whole pose, and there is no editor of joints. The chain of a set joins its own moves and is no clip cutter.
- The same plan keeps Hit, Swing and Cancel read-only, because they live in the code of a move. That stays for moves in code. A set of the library is data and its times stand in one place, so ML15 lets them be moved.
- [Model library](model-library.md) does not build M5, linking a model to a clip file for publishing. This is something else: a character's own list, which publishes nothing.
- [Gait motion](gait-motion.md) and its approved walk and jog stay HIYUKI's. The formulas here are for everybody else, and follow the same order: the shoe first, then the hips, then the leg.

## Left out

- Anything sexual, from any source.
- The gallery's files, pictures, names and order.
- Poses of two people. Each needs two bodies of different size to meet, and no free source has them. Later, if wanted.
- Motion from a film by the Studio itself. It was measured and is not good enough. What another program makes of a film is a file, and a file can be opened (ML5).
- An editor of joints, and curves.
- Faces beyond the expressions a VRM has.
