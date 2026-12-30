# Motion library: poses, base motions, movesets

**Status: approved for stages 1 and 2, 2026-12-25** ([the answers](#what-the-user-decided)). Asked for the same day ("triển khai thành tính năng motion/moveset/base animation"), with WaveSpeed's [pose gallery](https://wavespeed.ai/free-tools/ai-pose-gallery) named as the thing to clone. It takes the place of "motion for any character", which waited in [the plan before it](studio-next.md). The numbers come from trials outside the repository, whose code lies in `work/motion-library/ma-thu` of the main folder, on this computer only.

The Studio gets a **Motion library** (**Thư viện động tác**): look at poses and motions, try one on the character on stage, keep it. A character made in the workshop stands, walks and runs as soon as it is there. It takes moves from HIYUKI or from a file, and a whole set of moves for a weapon.

The gallery itself is not cloned. Its terms forbid it, also to an AI agent, and it holds pictures and films only, nothing that could be put on a character. Instead there are poses, motions and movesets of our own, and an agent writes a pose after one picture the user saved by hand ([why and how](#what-the-gallery-holds-and-what-may-be-taken-from-it)).

**To follow it, three parts are enough:** [What the user gets](#what-the-user-gets), [Rounds](#rounds) and [What the user decided](#what-the-user-decided). The rest is for the agents that build it.

## What the user gets

- **Every character moves at once.** A character from the workshop, or a saved VRM, opens standing and breathing, not with its arms out. Walk, run, jump, sit, wave and bow are in its list. Today it has one clip.
- **HIYUKI's moves on a character of one's own**, and motions from a file, one clip at a time. The motion of body and fingers comes over. This is the weakest part today: in the trial the feet slid 3 to 5 cm more than on HIYUKI, and 24 and 43 cm in the big sword move on two bodies of another build. ML4 repairs this and is measured on the five bodies of the gate; the user does not try moves first. For every move a bar says how far the feet slide, and the user keeps it or not. The sword, the effects and the sounds stay with HIYUKI. 110 of the 125 clips are sword clips, and in those the hand is empty until ML10 puts a plain sword into it. These moves stay on this computer: a friend with a link does not see them. They go online only with ML19, after a question, and those that stand on Tripo's motion only if Tripo allows it (point 8 of [the decisions](#what-the-user-decided)).
- **Poses**: 120 in seven groups, for portraits, covers and reference sheets. One press puts one on the character. The Studio can also save one picture of the character in that pose from the front, from three quarters and from the side.
- **The pose that is missing.** Say it in a sentence, or hand an agent one picture you saved yourself. It writes the pose, and the pose stays in that project. A picture with three sides works best, as the gallery's do. From one side the arms came out about 20° off, and a photo of a dressed person was not tried. A film does not become a motion.
- **Base motions**: 69 in seven groups. One can be used as the character's own way to stand (ML3), and to walk, run and jump as soon as keys and mouse move the character (ML11).
- **Movesets**: 8 weapons with 10 motions each: stance, a chain of three, heavy, skill, dodge, guard, hurt, win. Kept in one press, and played with keys and mouse in any project.
- **All of the Studio's tools on each of them**, because each is a clip like any other: timeline, effects and sounds on a frame, motion check, compare, versions, film. And a way out: any of them can be saved as a VRMA file.
- **Not for HIYUKI and Tạ Hồi Yến in Studio Demo.** Both keep the motions they have. HIYUKI gives moves to others and takes none, because the cape and the hair are baked into the clips. The rounds are tried on the bodies of the gate and on the sample VRM of the tests; characters made in the workshop are private and stay with the user.

These numbers are the goal for the end of stage 3. After stages 1 and 2, which this plan advises, there are 40 poses, 45 base motions and one moveset.

## What the gallery holds, and what may be taken from it

Read on 2026-12-25 in the browser. Nothing was downloaded.

| | |
|---|---|
| Poses | 491 in 15 groups. Each is a faceless figure from the front, three quarters and the side, with line art. Pictures only, no 3D data |
| Motions | 76 clips of about 5 s in 7 groups, one camera. Video only |
| What the FAQ allows | Looking, searching and saving single clips free of charge, also for commercial work, as a reference for one's own characters. Not selling them on as a pack |
| What the [terms](https://wavespeed.ai/static/terms) forbid (section 8.5, updated 2026-11-01) | Harvesting the material systematically or automatically, whether a person, a bot or an AI agent does it. Taking the code, the models, the prompts, or the data files, presets and templates behind the tools at all. Getting around the limits on access. Studying the site in order to rebuild or imitate one of its tools, features, pages or designs. Using its material, or anything derived from it, for a product that replicates or competes with a part of the site. What an agent does counts as done by the person who asked for it |

So the gallery is not cloned: not its files, not its list, names or groups, and not its page. The page planned here is built from the parts of the Studio's own effect library. There is a second reason: the gallery holds no motion that could be put on a character, only pictures and films of one. What the user wants from it comes in three other ways:

- **A · A library of our own.** Written by us, or from packs whose licence lets it be passed on. This is what the Studio ships.
- **B · Your own clip.** The user saves one picture or one film by hand, as the FAQ allows. After a **picture** an agent writes the pose for the character (ML9). That works best when the picture shows three sides, as the gallery's do. From one side the arms came out about 20° off, and a photo of a dressed person was not tried. A **film** only stands beside a clip to compare, as (**Reference** in Animation); the Studio does not turn it into a motion. The text says which picture it was written after and stays in that project: the library and the build refuse it.
- **C · Permission.** WaveSpeed is asked in writing. With a yes, a round can be added. The plan does not wait for it.

No agent lists or fetches the gallery again. The groups made to be sexual (glamour, boudoir, flirting, on a bed) are left out by every way, and HIYUKI's `allure_*` clips stay with HIYUKI.

## What is there today

| | Today | Where |
|---|---|---|
| 1 | A character finished in the workshop, or a saved VRM, has one clip: the kit's walk. The stage asks it for a clip `idle` on arrival, finds none, and shows it with its arms out | `apps/studio/characters/project.ts` (`WALK_ROWS`), `apps/studio/mount/cast.ts` |
| 2 | All files of a character load in one go, the list is fixed when it comes in, and one file that fails takes the whole character with it | `apps/studio/vrm-stand.ts` |
| 3 | A project has a shelf for motion files, used only by the workshop's test run. A name and a date: no source, no licence, no new name, no way to take one out. A list that cannot be read counts as empty, and the next file added writes over it | `apps/api/routes/workshop.ts`, `apps/api/avatar/store/folders.mjs` |
| 4 | Motion does not move between characters. HIYUKI's 125 clips fit HIYUKI, and are only in Studio Demo | *projects/studio-demo/* |
| 5 | A moveset is code. A fighter is a module of its own, and the Training room exists only in Studio Demo | *projects/studio-demo/content/practice/fighters/* |
| 6 | The motion check, film, compare, versions, effects and sounds work on every clip on stage | [the four features](studio-next.md) |

## Two kinds of motion

The trials of this day decided how the library is built.

**Written.** A pose is a small text: how hips, chest and head are turned, where hands and feet are, which way elbows and knees point. A motion is a few such poses with their times, or a formula (a walk is about twenty numbers). The text is **solved on the body it plays on**. Nothing is moved from another character, so a planted foot stays and a loop has no seam. The library is made of this.

**Recorded.** A clip in a file: from an open pack, from another character, from the user. It is made for one body and has to be **moved to another**. HIYUKI's moves and every import go through this.

| Measured on four bodies: a faceless figure, a real VRM character with hair and cape, a figure of boxes, a small body with a large head | Written | Recorded |
|---|---|---|
| A planted foot | the toe joint stays within 0.3 mm on the two bodies whose shoe bends, and moves 8 to 28 mm on the two whose stiff shoe rolls over its tip. The shoe around it still slides: up to 17 mm in a walk, 3 cm if it does not bend | 3 to 5 cm more than in the original on the real character. In the big sword move 43 cm on the figure of boxes and 24 cm on the small body. A coarse measure |
| Loop seam | 0.005 mm | as the file has it |
| Time to make it ready on a body | 1 to 22 ms a motion | 29 to 65 ms for 9 s |
| Size | 0.3 to 5 KB of text | 1 to 8 KB a second |
| Hands that touch | written as a place on the body; in 1 of 20 poses, the hand on the chin, the arm lies 2 to 5 cm inside the chest | 3.5 to 6 cm off; after a solve of their own within 1 cm in at least half of the frames, and more in the worst |
| By eye, in stills | 20 poses, a sword combo of three cuts, nine ways of going, a starter set of twelve: each reads as what it is on all four | 10 clips of HIYUKI on three bodies read as the original |

So HIYUKI's moves on another body are the weak side today. ML4 has to repair the feet, and the big sword moves are the hard case.

What the trials also showed:

- **The eye is not enough.** Everything written looked right in pictures. Measuring found wrists folded to 175°, forearms wrung by 180° (the fault the user's own notes complain of) and feet sliding by 1 cm. A reader told to look for faults then found worse ones. The third cut drove the sword 40 cm into the floor. Hands hung inside the skirt. The legs went through each other in one walk. The left hand stayed behind the back for a third of a second. The floor of the pictures could be seen through, so nobody had noticed. On the four bodies all of it but the feet is repaired, measured again on the skin, and filmed on a solid floor. The shoe of a planted foot still slides, as the points below say. Each fault is now a rule of [the gate](#the-gate-every-entry-passes).
- **Four bodies are not every body.** The figure has HIYUKI's skeleton, and the real character is HIYUKI in another dress. The other two are made in code. On two more real characters, measured and not pictured, the blade stays above the floor, but three things go wrong. The hands hang up to 15 cm inside a wide coat, 26 cm in the jump, and 5 cm inside a robe. A soft shoe drags its tip 1.4 cm deep through the floor and slides up to 30 cm with it. One file rests lying down, so everything was wrong until its standing clip was taken as the rest.
- **The foot is held at the wrong place.** The trial pins the toe joint, measured the toe joint, and found nothing. Read on the skin, the shoe slides up to 17 mm in a walk as the heel rises and the tip leaves the floor, and 3 cm if it does not bend. ML1a rolls the shoe on its own sole, and no sole slides any more.
- **Written motion is clean, and may be plain.** Nobody has judged it in motion yet: the agent that wrote it looked at single frames of the films. Whether it is beautiful enough is the user's to say, and that comes first, before a hundred entries are made.
- **Hair and capes went 36 cm through the floor** in poses near the ground. One plane for the springs brings that to 2 to 4 cm, without a measurable cost.
- **A program reads pictures and films badly.** From one picture the arms were 23 to 35° off, from a film of one camera 25 to 35°, with left and right exchanged. Three pictures from known sides gave 7 to 8°.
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
| Use as | Dùng làm | Its way to stand, walk, run or jump |
| Take control | Tự điều khiển | Keys and mouse move the character |
| Grey figure | Người mẫu xám | The body on the cards, and the one agents work on |

A thing one picks is **động tác** everywhere, also in the workshop's test run, which says **chuyển động** today. **Dáng** is the user's word for a pose, and the few places that say **tư thế** today follow. **Chuyển động** stays the name of the tab that measures.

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

**Where they come from.** Poses and movesets are written by us: no pack that may be passed on has katana sets, anime victories and model poses, seiza, or fighting for a slender body. One pack under CC0 holds 117 still poses (MakeHuman Community). Nobody has looked at them yet; they are the second source if written poses fail in ML7. Base motions are written too, at least 45 of them. The rest are slow to write (lying down, falling, getting up, pushing) and may come from packs under CC0, which asks for no credit: Quaternius' Universal Animation Library, only its free Standard clips, as its author has asked of another site; the clips Mesh2Motion made itself; eight made for VRM by fumi2kick. They are taken only where they look better beside ours.

**Not for the library**, only as a file a person opens in their own project: Mixamo, Rokoko, Truebones, the VRoid pack, ActorCore, Fab, Unity. Presets of Tripo need a written answer first. Clips of Meshy's library may be used only on characters made with Meshy and are never handed out by themselves: one that comes in with such a character is marked as staying with it.

## How it is kept

```ts
// Metres on a leg of 0.767 m, and degrees. +x is the character's left, +z its front. Scaled to the body when it is solved.
// A hand with `rest` lies on that part of the body: `at` then says about where, and the solver lays it on the skin it finds.
// `lift` raises the shoulder. A hand with a `shape` points, shows two fingers or the thumb, or spreads them.
type V3 = [number, number, number]
interface Arm { at?: V3; from?: 'floor' | 'hips' | 'chest' | 'shoulder' | 'head' | 'leftKnee' | 'rightKnee' | 'otherHand'; rest?: 'floor' | 'head' | 'trunk' | 'leg' | 'arm' | 'hand'; lift?: [up: number, front: number]; elbow?: V3; fingers?: V3; palm?: V3; wrist?: { roll: number; bend: [up: number, front: number] }; curl?: number; shape?: HandShape; behind?: true | 'near' }
// A foot that `lies` rests on the floor, or against the wall, wherever this body's shoe meets it.
interface Leg { toe?: [x: number, z: number]; ankle?: V3; yaw?: number; pitch?: number; toes?: number; knee?: V3; lies?: true; tip?: number }
// `sits`: the seat stands wherever this body needs it, and so does the wall of `wall`. `down`: the body sits or kneels on the floor, and its hips go as low as the skin lets them.
// Steps and tables come with the poses that lean on them.
interface Pose { hips: V3; pelvis?: V3; chest?: V3; head?: V3; L: Arm; R: Arm; l: Leg; r: Leg; sits?: true; down?: true; wall?: true }
type Text =
  | { pose: Pose }                       // a loop that breathes
  | { gait: Gait }                       // about 20 numbers: length of a step, lean, bounce, swing of the arms
  | { keys: { t: number; pose: Pose; hit?: true }[]; sword?: 'left' | 'right'; loop?: true; goes?: [left: number, ahead: number] } // t in seconds. A leg with a `toe` stands there, one with an `ankle` is in the air. `loop`: the last pose is the first one again. `goes`: it ends so far from where it began. `hit`: here a blow lands. `sword`: the hand that holds one, also beside a `pose`
  | { stand: { pose: Pose }; start: Gait } | { stand: { pose: Pose }; stop: Gait } | { stand: { pose: Pose }; turn: number } // out of a stand into a gait, back again, or round on the spot by so many degrees
  | { set: Moveset }
/** Who made it and under which licence, by the names the record of a saved model has (apps/api/rights.ts): `source` is the page. `seen` names the picture or film a text was written after, and keeps it out of the library. */
interface Source { author: string; source: string; licence: string; seen?: string }
/** On the library's shelf. */
interface Entry { id: string; name: { en: string; vi: string }; order: number; is: Text | { file: string; sha256: string }; from: Source; follows?: string; as?: 'stand' | 'walk' | 'run' | 'jump'; gone?: true }
/** On the project's shelf for motion files. A new one is `private`, which the Studio calls Only here. */
interface MotionFile { id: string; name: string; createdAt: string; sha256: string; rights: { scope: 'private' | 'local-test' | 'redistributable'; author: string; source: string; licence: string }; takenOut?: string }
/** In the project's document, one for each motion a character was given. It names a library entry or a file, or holds a text. With a `file` the record on the shelf counts, so there is no `from`. */
interface Given { item: string; motion?: string; file?: string; text?: Text; name?: string; from?: Source; as?: 'stand' | 'walk' | 'run' | 'jump'; order: number }
/** Beside them, for a character whose arms were corrected by hand: how far they hang from the body, in centimetres. */
interface Fit { item: string; arms: number }
```

- **The library is text** in `packages/animation`, with a sheet of pictures for each group. It loads when a character that can take motions is on stage, and adds nothing to the start of the Studio. The whole of it stays under 5 MB in Git.
- **A motion becomes an ordinary clip** when it is first picked: solved once, at 60 frames a second. From there the timeline, the film, the motion check, effects and notes treat it like any other clip and need no change.
- **Time does not change with the body.** A loop has the same number of frames on every character, 64 for the walk and 40 for the run. A longer leg makes longer steps, not a longer cycle. The trial scaled the time, so in its films the small body steps faster. Then frame 20 would be another moment on each body, and again another one after a new version of the character, and every effect on it would be off. With one length for all, the list can also show it before the motion is solved.
- **A free hand hangs from the shoulder.** Its place is written in lengths of the arm, seen as the chest is turned, so every body bends its elbow alike. A hand that touches something has its place on the thing it touches.
- **Key poses say where, the solver finds how.** Between two of them everything goes over evenly, and no number swings past the pose it goes to. A foot stands from the first pose that puts its toe on the floor to the last one, and its shoe rolls as the pitch changes. While neither foot stands the body flies, and gravity says how high the hips are. A hand that lies on something is moved the way its palm looks until its skin meets the skin or the clothes there, leans with them, opens its fingers as far as they ask for, and glides over them to the next place.
- **The seat fits the body.** A pose says that it sits, not on what. The seat's top is the underside of the thighs, read off the skin, and it ends before the calves. It has round edges, because a coat of a few bones is laid through a sharp one.
- **The project keeps one part in its document**, `motion.given`. It is a map, so joining two windows, Undo, history and the way online come with it. The key is the item, a space and the id of the motion, for example `avatar:c_1a2b3c4d wave-1`. The item tells two characters of one project apart. Two windows that give the same motion to the same character write the same entry, and a motion that was taken out and is kept again finds its effects, sounds and notes where they were. A move in the list writes only the `order` of the row that moved, a number between its neighbours.
- **The name of a clip on the stage is the id of its motion**, because effects, sounds, notes and marks find a clip by its name alone. The list shows the `name`. A library motion has the id of its entry, a word and a number (`wave-1`). A file has the id it has on the shelf (`m_` and ten signs). A text of the project gets one when it is kept (`own-` and eight signs). `walk` belongs to the kit's walk, so no entry may have it.
- **Base motions are not written there.** Each character has them by itself, and the chooser marks them as there already. One gets an entry only when **Use as** or its place in the list is set, and it cannot be taken out. The library names one entry for each use: stand, walk, run, jump. What the user chose with **Use as** goes before it. If two entries of the project have the same use, as after two windows, the one with the lower `order` counts. `stand` is the clip a character opens on, and the only use that does something in ML3. The others are read by the sets (ML10) and **Take control** (ML11).
- **The place in the list.** The list shows each shelf as a group, and `order` counts inside a group. In the library it is a thousand after the last entry of the shelf, and it never changes. Two are different: a newer entry gets the number of the one it follows plus one, so it stands right under it, and the kit's walk has 1,000,000, so it stays last. A row takes its number from the library until the user moves it, so a moved row stays where it is when ML6 and ML12 add more. A file or a text of the project gets a number a thousand after the last one of its group. If two rows have the same number, the id decides.
- **Ids are for ever.** Effects, sounds, notes, versions and links hang on the name of a clip and on its frame. So a text does not change once it is out. A better walk is a new entry that names the one it follows. On a motion the user kept, the list then offers **Take the newer one**; the first round that writes such an entry brings the button. A base motion has no entry in the project, so nobody can tell who had the older one. So every character gets the newer one too, under the older one, and the older one stays in use until **Use as** says otherwise. A base motion never goes. Any other entry that goes stays solvable for those who have it. Ids of the library use letters, digits and hyphens only.
- **Numbers are pinned.** Beside each shelf lies one file with the length and the gate's numbers of its entries. A change of the solver that moves an approved motion shows there as a red test, not as a surprise on a character.
- **Yes and no are kept** beside the shelf, with the date. What the user struck out does not come back, and nobody asks twice.
- **One number belongs to the character**: how far the arms hang from the body. It is measured on the clothes when the character loads (3, 0, 3, 0 and 12 cm on the five bodies of the gate, 4 cm on the real character), and nothing is written. Corrected by hand (ML3), it is a `Fit` in the same map, under the item alone. It holds for every motion of that character.
- **A motion that is bad on one body** says so in the list: **Not made for this body**, with the rule of [the gate](#the-gate-every-entry-passes) it breaks and the number. The page reads the rules when it first solves a motion on a character, so ML1a writes them as functions that the page and the test both call. A marked motion still plays, unless it could not be solved. It can be copied into the project (**Keep as my own**, ML14) and corrected there. The library's text stays as it is.
- **Files** stay on the motion shelf that exists. Each gets the record a saved model has: author, source, licence, and how far it may go.

## Movesets, and playing them

A set names its stance, the arms laid over the shared walk and run, and its moves. Each move says which motion it plays, which move may follow, and between which times. The hit is a key pose of the motion itself and the swing is measured from the speed of the blade, so a time is never written twice.

1. **On the timeline.** A chain of moves is a clip of its own: stance, cut, cut, cut, stance. Swing, hit and cancel are marked. An effect or a sound that lies on a cut plays in the chain as well.
2. **Take control**, in every project: `WASD`, `Shift`, mouse. A post stands at the measured reach and shakes when it is hit. A press 0.18 s early is kept, as in the fight today. The last run stays as a clip, so a fault that was felt can be looked at.
3. **Training room**, in a project that has one: the character with its set fights there, beside the fighters made in code.

The weapon is a plain grey one at first, then a weapon model of the project with its grip guessed and three controls to correct it. One small state machine plays all three ways and the tests.

What stands since ML10:

- **A set is plain JSON** (`packages/animation/moveset.ts`): the motions by their ids, from when a move takes the next press and may be left, and what each press leads to. `packages/animation/playset.ts` is the machine and `chain.ts` writes down as one motion what it does when somebody attacks three times. Its length, blows and parts lie in `shelf/sword-set.json`, so the list shows them before anything is worked out.
- **On a character it is one row** of `motion.given`, `{ item, set, order }`. The chain and the ten moves follow from it: they come, go and move past other motions together, and one Undo takes all of them back. A move that was kept alone too is in the list once, with the set, and keeps its own row in the document. The way to stand can be the stance of the set and not the set, because nobody stands in a chain of blows. A move used that way has a row of its own for as long as it is used, unless it was kept alone too.
- **What lies on a cut** is found again by the parts of the chain (`Clip.parts`, `apps/studio/project/starts.ts`), for effects, sounds and their rows on the timeline alike. In the chain such a row stays where it is and says on which motion it lies.
- **The sword in the hand** (`apps/studio/motions/sword.ts`) is seen where the character has no weapon of its own in that hand. Whether it has one is a guess, by how far a thing or a part of the skin stands out from the hand.

What stands since ML11:

- **Who has the keys** is one switch for all (`apps/studio/arenas/hands.ts`): the page, the fight of the Training room, or a set. While a set has them, the page's own keys are off but Esc, M and Ctrl+S, a field that is written in keeps its own, and the workspace stays the one it was.
- **One press** goes from `apps/studio/motions/take/keys.ts` to the machine of ML10 (`take/drive.ts`), which plays on the character by the clock of the pictures. `take/index.ts` joins them with the camera, the bar and the way back.
- **The post** (`take/post.ts`) stands where the first cut has its point as it lands, so it is as far away as this body reaches. It shows through while it hides who plays. The machine knows nothing of it.
- **The last run** (`apps/studio/motions/last.ts`) is kept as what was pressed and when, one for each character, on the page alone. Its clip is worked out between pictures. No link, no save and no note names it: they say the move that is seen.

## Motion from elsewhere

One door for a clip of another character and for a file (`.vrma`, `.glb`, `.gltf`, `.fbx`, and `.bvh` when somebody has one): choose, see it on the character with its numbers (feet, floor, wrists), **Keep** or **Back**.

- **How it is moved.** The turn of each bone away from a T-pose, the hips by the length of the leg, planted feet held on one spot, touching hands solved again. The body and fingers only: face, hair and cloth stay the character's own.
- **The engine is in `packages/animation`.** `sourceOf` reads a skeleton as a person (`names.ts` holds the one table of names), `recordedOf` says what a clip does free of that skeleton, `givenTo` puts it on a body as the same `Motion` a text gives, and `fileOf` and `openMotion` write and read it as a file. `gate/given.ts` has the rules for it, and `tests/motion-transfer.mjs` runs them. On the page a clip is read off the character while it plays (`apps/studio/motions/passing.ts`), so a clip that a program plays goes over like one that lies in a file.
- **What a file does not say is found out.** A foot stands while its heel, ball or tip is near the floor and nearly still. A hand lies on a part when its skin does, and on a skeleton without a skin when its palm looks straight at the part from near by. Two fists that stay as they are to each other hold one thing. A clip is a loop when its last pose is its first one within 4° and 2 cm, after the way straight on or to one side is taken out; that way is its speed ahead or to its left. One that comes to rest at both ends of its way, such as a hop, is no loop. Many programs leave the last key of a loop out, so a clip that ends one key before its first pose is a loop too.
- **What a recording does itself is told.** `own` holds how far its planted feet slide, how deep it goes into the floor and into its own trunk, how far a wrist goes past its limit, and its largest jerk. On the new body feet, floor, arms and wrists are put right; a jerk stays, and the rule for an even motion allows a tenth more than the source has. The rules for a hand held behind the chest and for the record of a library entry are not asked of a recording.
- **Three clips on the five bodies of the gate**, and on the real character. Feet: the most that a planted sole slides. Arms: the most that a palm, a wrist or a forearm is in the trunk or the head. None of the three clips has a hand that lies on something.

  | Clip | Body | Feet now, in the source | Floor now, in the source | Arms now, in the source | Wrist past its limit now, in the source |
  |---|---|---|---|---|---|
  | `greet`, 2.4 s | the five | 0 mm, 0 mm | 0 mm, 4 mm | 0 cm, 1.9 cm | 0°, 0° |
  | | the real one | 0.2 mm, 0 mm | 0 mm, 4 mm | 0 cm, 1.9 cm | 0°, 0° |
  | `evade_side`, 0.9 s | the five | 0.1 mm, 0.7 mm | 0 mm, 4 mm | 0 cm, 0 cm | 0°, 18° |
  | | the real one | 0.5 mm, 0.7 mm | 0 mm, 4 mm | 0 cm, 0 cm | 0°, 18° |
  | `ue_katana_iai`, 9.9 s | figure, stiff shoe | 6.8 and 5.6 mm, 94 mm | 0 mm, 41 mm | 0 cm, 7.3 cm | 0°, 97° |
  | | robe, small, coat | 7.2, 4.1 and 7.4 mm, 94 mm | 0 mm, 41 mm | 0 cm, 7.3 cm | 0°, 97° |
  | | the real one | 6.6 mm, 94 mm | 0 mm, 41 mm | 0 cm, 7.3 cm | 0°, 97° |

  Every rule is kept, but for one: in `ue_katana_iai` the hair or the cloth of the real character goes 3.1 cm into the floor, where 2 cm are allowed. That clip jerks by 50 cm from one frame to the next in the source, and so it does on every body.
- **The nine faults of the trial's code**, which the package does not have: the leg is solved to the ankle, so the toes sink when the heel is up; a knee that is almost straight takes its side by chance; a VRM 0.x comes out turned round; a skeleton under a scaled armature is scaled twice; each format has its own table of bone names; the offset of a foot ignores a turn of the body; the scale comes from one leg; a missing last bone of the spine; the last frame is rounded away.
- **Where it may go.** Author, page and licence are asked for, and "not said" is an answer. It starts as **Only here**, like a new model. Before ML19 a link hands on no motion file, whatever its licence. From then on it hands on a file only when the user has said yes to that file, and only if the file is the user's own or its licence allows passing it on. A move of HIYUKI that stands on Tripo's motion waits for Tripo's answer (point 8 of the decisions).
- **What stays.** A clip can be marked as staying with its character. It is then never offered to another. The `allure_*` clips are marked so.
- **Between projects.** HIYUKI is in Studio Demo only. **Save as a file** there and open it in the other project. The file carries its origin, its clip, its SHA-256, how far it may go, and the notes on its hips and its sword (ML4). When it is opened, the stricter rule wins (`stricter`).
- **Files of other programs** (`packages/animation/open.ts`). The bytes say what a file is, not its name. Of a character that comes along, only the skeleton and the pose its skin was made in are used. Files that Blender 5.3 wrote with its usual settings are read within 0.3°, which is what its fewer keys cost, and with a key on every frame within 0.01°. A skeleton without a skin whose pose in the file is a moment of the clip, with bent knees or elbows, is refused (`rest`): nothing says how it rests. Between keys a curve is taken as a straight line. A take in several layers counts with its first.
- **The file** is a VRM animation (`.vrma`) that other programs open too: one body in its T-pose, a key where a bone would otherwise be 0.2° off, the credit in `asset.copyright`, and our record in `extras.motion`. It takes about 18 KB for the skeleton and 1 to 12 KB for each second. A file of another program is read as well, and what its `extras` say counts only where it makes sense. Without a word on its rights it is **Only here**. No length, count or index in a file is believed. A file is refused with one word: `format`, `broken`, `skeleton` (with the bones that are missing), `clip`, or `long` for more than ten minutes, or for more frames times bones than two minutes of a person with fingers have.
- HIYUKI gives but does not receive, because the cape is baked into the clips.
- **HIYUKI's clips, by origin.** `idle`, `walk`, `cheer` and `wave_goodbye_01` are presets of Tripo, and `ue_katana_iai` was captured from a film. The others were made for HIYUKI in code, but not all from nothing. The eight gestures and stances (`greet`, `listen`, `evade_side` and so on) begin from the first frame of `idle`. The draw of the sword (`HYK_IN`) begins in its pose and the sheathing (`HYK_OUT`) ends in it, also in the routine `HYK_DEMO`. The six `allure_*` lie over its loop. The jog and `walk_jog` lie over the walk. Some sword sets, among them the five Twin sets, Lôi Trảm and Thủy Trảm, take the lean of the body from films. All may be used on the user's own characters here. None enters the library, and going online with them is asked first.

## Agents, API and MCP

- **Read.** Lists, search and descriptions know the library, its tags and the motions of a character.
- **Write and give.** One tool, `give_motion`, puts a motion on a character or on the grey figure and takes it off again: an entry of the library, a file of the project, or a text of the agent's own. One call is one Undo. A wrong text is answered with what is wrong and an example, not with a longer description in the list of tools.
- **The list of tools.** There are 33 tools, and the test holds the number with the reason beside it. The limit that matters is 53,000 bytes for the whole list. The list is within 500 bytes of it, so the words of a next tool have to be saved elsewhere.
- **Look.** Agents may not check or photograph a character marked **Only here**, which every new one is. So the grey figure is an item of every project, with skin, shoes, and a skirt and a cape to put on, so that the checks can read it: an agent writes, tries on the figure, runs the motion check, films it, corrects, and only then gives it to the character.
- **The server checks the form, a browser does the rest.** Solving, checking and filming happen in the hidden browser that `check_motion` and `take_video` open today, on the project as it was last saved, so no window has to be open. A server that solves would have to carry `three` in its image.
- **One page for agents**: the form, the sign of every number, which numbers turn with the body, three worked examples, no sexual poses, nothing taken in bulk from a gallery. The six agents of the trial asked for exactly the signs and the turning.

## Online

| | Free | Premium |
|---|---|---|
| The library, trying, keeping, a copy of a text corrected by hand, Take control | yes | yes |
| A motion that an agent writes or gives | no, programs only look there | yes, without pictures, motion check and film |
| Motion files | count to the storage as today: 500 MB, 25 MB a file | 10 GB, 64 MB a file, the limit of the motion shelf today |

Motions are solved in the visitor's browser and cost the server nothing. Somebody with a link sees the library's motions on the characters they are shown. A motion file that lies on this computer does not travel with a sent project until ML19, and then only the ones the user names.

Writing, looking and correcting (ML9) works on the user's own computer, and so does a picture or a film kept beside a clip: the online Studio keeps none. What was written at home goes online with the project.

## Rights

The repository is public, so merging is publishing.

- **Ours.** The texts go out under CC0 (point 4 of the decisions), in a file for motions beside the other licences and with a row in the README. ML1a brings both.
- **From a pack.** Each clip has a record: the author's own zip, the licence as it stood that day, the dated page, the SHA-256. The records stand in one file in `packages/animation`. Quaternius has had a second, stricter licence since 2026-08-28, so the proof has to be ours. No pose is named after a known character.
- **From a file.** Only in its project. Whoever edits a project with the user gets its files, so the invitation says so.
- **The build stops** on a motion file without a record, as `tools/host-image.mjs` stops on a `.vrm` today. It looks at every `.vrma` and `.bvh` in the finished folder and goes by the SHA-256, because a built file has another name. HIYUKI's packed clips (`.json.gz` and `.bin.gz`) stay out of this check until point 8 of the decisions is answered.
- **The kit's walk** came from the kit's author, but where the motion itself comes from is not recorded ([LICENSES/charakuru.md](../../LICENSES/charakuru.md)), and every build ships it. So it gets the first record, which says so, and it is the only file that may have such a record. It stays on every workshop character and saved VRM, because effects, notes, links, reference films and tests hang on its name `walk`. It is the last row under **Base motions** and is called **Workshop walk** (**Đi bộ của xưởng**), so that **Walk** is ours. An agent that writes `walk` still gets the kit's.
- **Found on the way: HIYUKI's clips are public already.** Three files in the repository hold Tripo's motion. `acting.json.gz` has the four presets, the eight gestures and stances and the six `allure_*` clips. `gait.json.gz` beside it has the jog and `walk_jog`. `motion.bin.gz` of the combat set has the draw and the sheathing. The code loads all three in every build, the hosted one too. That is no part of this feature, and it needs the user's word (point 8 of the decisions).
- **Guests.** The online Studio still has no words on what a guest may bring and no way to block one file ([hosted accounts](hosted-accounts.md)). Both come before ML19.

## The gate every entry passes

A test in Node, without a graphics card, on five bodies made in code, so that no private model is needed: a VRM 1.0 with fingers and a shoe that bends; a VRM 0.x with a stiff shoe; one without fingers or upper chest, in a robe and soft shoes whose tip hangs; a short one with a large head and Mixamo's names under a scaled armature; a tall one in heels and a wide long coat. Every fault that the table marks **not yet** for ML1a shows on one of them. They have skin, shoes and clothes, because the trial measured joints first and missed what the shoe and the skirt did. The test runs with the other checks on GitHub, and the page calls the same rules.

The worst frame counts, not the average. What cannot be read counts as failed. A rule that is not there yet is named as missing in the gate's answer, never as passed. Each rule has a broken example that has to fail. Where a text can still bring the fault, as with legs that cross, it is a text. Where the solver prevents it, as with a seam or a wrung forearm, it is a finished clip with the fault in it. A planted foot is read on the skin of the shoe: it slides when no spot of the sole that lies within 3 mm of the floor keeps its place, added up over one stance, and it has to be on the floor in every frame where the motion says that it stands. A number that is none fails every rule. A character is read alike when it was turned and moved on its stage, when its clothes took the place of its skin, when they have few faces, and when it holds something; the test has such bodies too.

| Rule | From | Limit | The trial after its repairs | ML1a: the eight loops at worst on the five bodies, and on the real character |
|---|---|---|---|---|
| A planted foot stays: heel, ball and tip of the shoe | ML1a | 2 mm for what we write, the limit of the [animation skill](../../.agents/skills/aaa-combat-animation/SKILL.md). 2 cm for a clip from elsewhere; one that slides more says so and is nobody's default | **not yet**: up to 17 mm in a walk, 3 cm with a shoe that does not bend, up to 30 cm with a soft shoe whose tip hangs | 0.2 mm; 0.1 mm |
| No sole under the floor | ML1a | 3 mm lower than at rest | 3 mm at worst on the four bodies; **not yet** with a soft shoe, 1.4 cm | 0.7 mm; 0 |
| A loop closes | ML1a | 0.01 mm and 0.01° | 0.005 mm | 0: the last frame is the first one |
| No folded hand, no arm in the body | ML1a | the motion check's two rules, no place at all | one pose left: with the hand on the chin the arm is 2 to 5 cm inside the chest | none; none |
| A free hand stays outside leg, skirt and coat | ML1a | 1 cm | 3 mm inside at worst on the four bodies; **not yet** in a robe, 5 cm, and in a wide coat, 15 cm, in the jump 26 cm | 1 mm outside; 5 mm inside |
| The legs never come closer than they are thick | ML1a | 0 cm | at least 3 cm apart, 0.5 cm on the small body | 1.5 cm apart; 5 cm |
| No wrung forearm | ML1a | 80° about the forearm, 80° of bend, 40° sideways | kept; two key poses of the sword ask for 11° and 20° more and stop at the limit | kept, 12° to spare; 15° |
| The off hand is not held behind the chest, unless the text says so | ML1a | 0.1 s in a stand, a guard, a seat or a cut | kept; in a walk, a run or a jump the arms swing there, as arms do | kept |
| The motion is even: the change of a joint's step from one frame to the next, knees, feet and head too, and how head, hands and feet turn | ML1a | 1 cm in a stand, 3 in a walk or a gesture, 6 in a jog, a run or a sprint, 13 in a jump, 16 in a cut, until clips the user likes set them | 0.1 cm in a stand, 2.3 in a walk, 2.9 in a wave, 5.8 in a sprint, 12.7 in a jump, 15.2 in a cut; **not yet** in the sprint of the small body, 12.6 | 0.02 cm in a stand, 1.6 in a walk, 3.6 in a run; 0, 1.9 and 2.6. ML6: 1.5 in a gesture, 8.4 in a jump; 0.9 and 8 |
| It says where it comes from | ML1a | author and licence, and no picture it was written after | | kept |
| Hair, cape and skirt lie on floor and seat | ML1b, the seat ML6 | 2 cm, after a second of settling | 2 to 4 cm; the cape still goes through the front of a stool | ML6: 1.3 cm. On the real character 2.3 cm for a moment in the jump and as it stands up, 3.1 cm as it sits down, and kept in the other eleven |
| A hand that should touch does, and is not in what it touches | ML6 | 1 cm for what we write. On the page, on any character, 3 cm before the row says so | not yet for written poses: with the hand on the chin the arm is too deep | 9 mm, in the bow; 2 mm |
| Whoever sits is on the seat, whoever kneels on the floor, whoever leans on the wall, and nobody goes through them on the way | ML6, floor and wall ML7 | 1 cm | not tried | 4 mm; 3 mm |
| Nothing shows that should not | ML6 | every seat, kneel, bow and high step is looked at on a short skirt, from the card's camera | not tried | ML6: seat and bow looked at from the front, the side and the back: knees together, hands in the lap, the skirt over the thighs |
| The card shows it | ML7 | hand, foot or head at least 10 cm from the rest pose | one of the first strips failed here | kept by all 85 |
| The blade points forward in a guard, clears head and legs, and stays above the floor | ML10 | 45° from the front; no touch; its point never under the floor; in a cut the edge looks at most 40° off the way it goes, in a thrust the point | kept; the point stays 14 to 23 cm above the floor | ML10: 44°, in the guard; 1 cm from the body, in the heavy cut and the thrust; 7 cm above the floor; 32° |

Three of these rules are faults the user has sent back before (`notes/studio/notes.md`, 2026-12-15): the forearm turned round, the hand behind the body, the sword held the wrong way. A fourth one, wide sleeves in the skirt while running, depends on the clothes: the user sees it on their own character, and one number gives the arms more room.

Then an eye. The agent that made it draws the worst frame of every rule from three sides, on a solid floor, and looks before the user does. Then the user's eye: each batch comes as one or two numbered sheets of at most 24 poses, or as one or two films of at most a minute, on the character of the user's choice. The user names only the numbers to do again.

## Rounds

Each round is one pull request with its own tests. There are 25, and the first comes in two halves, so that the motion can be judged before it is built into the Studio. After each round the user gets three lines in Vietnamese, a link that opens the place, one film, and how many minutes the look takes. After each stage the work can stop and what is there stays useful.

In the tables, **Contents** and most of **Done when** are for the agents. What the user has to do always names the user. Since the answer of 2026-12-25 the work does not wait for these looks: the user gets the film or the sheet, the next round goes on, and what the user names is written again or taken out. Some words come back. **Written** motion is described by an agent in words and numbers, not recorded, and this description is called a **text**. The **solver** turns a text into a motion on one body. The **gate** is the automatic test that measures feet, hands, floor and weapon before the user looks. A **loop** is a motion that repeats, such as a walk. A **record** says who made a motion and what may be done with it.

**Stage 1 · Characters that move.** This is item 4 as it was.

| Round | Contents | Done when |
|---|---|---|
| **ML1a · The solver and the gate** · done | The solver as a module, written anew from the trial, with the shoe rolling on its own sole and the arms outside the clothes. Eight loops: stand, at ease, walk, walk back, jog, run, tired walk, proud walk. The gate with its first rules; the two rules of the motion check move into the package, so that the gate and the page measure the same. The licence of the texts. Nothing to see in the Studio yet, so the film is made with the trial's page | The gate passes on five bodies, and by numbers on the real characters of point 7 of the decisions. The user gets one film of the eight loops; the next rounds do not wait for a word on it, and what the user names is written again |
| **ML1b · Every character stands, walks and runs** · done | Every workshop character and saved VRM has the loops under **Base motions** in its clip list and opens in **Stand**, breathing, blinking where the model can close its eyes and looking a little about. A motion that cannot be solved, or that breaks a rule of the gate on this body, marks its own row (**Not made for this body**) and not the character. **In place** takes out only the way a written motion says it travels, so that a standing foot stays. A file that says nothing of its way has its hips held as today. Planted feet show on the timeline. A floor for hair and capes. The kit's walk is the last row | A workshop character, a VRM 1.0 and a VRM 0.x open standing and facing the camera. The rule for planted feet holds on the stage too: for every loop with **In place** off, and for Stand and at ease also with it on. With it on, a walk or a run is read with the way it travels added back. **Check for faults** finds nothing. An effect on frame 20 of Run is there after a reload and plays at the same moment on two bodies, also after a new version of the character with longer legs. A film and a picture of one frame show the same eyes. Load time, memory and frame time before and after, 2026-12-28, medians of 7 on a real character of 58,000 vertices, a build in headless Chrome: from choosing the saved VRM to its first standing frame 965 ms (700 ms to its first frame at rest before); the page's JS heap 13.2 MB (11.1); the work of a frame while it stands 1.9 ms (1.1 at rest before). With the workshop's walk playing a frame takes 1.8 ms (1.9 before; medians of 5). All of them ran at 100 frames a second |
| **ML2 · A shelf that can be trusted** · done | API only, nothing to see. Author, source, licence and how far it may go for a motion file, a new name, taking out and putting back. A list that cannot be read refuses a new file instead of losing the old ones. The server learns the new part of the document. A link hands on only the parts the server knows, and of the motions only those of the characters it shows, without the picture a text was written after. An entry that names a file is left out whole, and with it the effects, sounds and marks that lie on its clip, and a saved view that shows it. The build refuses a motion file without a record | The files of today still play. A broken list refuses the next file and loses nothing (only the store in folders has such a list). A file that was taken out comes back by a second call, with the same id and SHA-256, for as long as a deleted model can. The download of an account has a list beside the motion files that says author, source, licence and how far each may go. A `.vrma` without a record stops the build. **After it the user presses the release button of the online Studio**, so that it knows about motions before ML3 saves the first one |
| **ML3 · Keep a motion on a character** · done | **Add a motion** in Animation and in `Ctrl+K`: a chooser over the library and the project's shelf, the bar with **Keep** and **Back**, **Use as**, order, **Take out**, and the number for the arms. Rows come and go while the character stands there, and each file loads by itself | Kept, reloaded, still there, also with two windows open and after a new version of the character. One Undo takes it away. A motion whose file is gone says so and the others play. A full browser store says so and loses nothing. The tests of HIYUKI and Tạ Hồi Yến pass unchanged |
| **ML4 · HIYUKI's moves on a character of one's own** · done | The transfer, with the faults of the trial repaired, planted feet held, touching hands solved again. On a clip: **Give to another character**. Body and fingers only, so the hand is empty in a sword move. The file notes what HIYUKI's own stage knows of the clip: whether **In place** may hold its hips, which hand holds the sword and how it lies there, and from which frame to which it is drawn. So **In place** does to it what it does on HIYUKI, and ML10 finds the sword. The bar says how far the feet slide now and in the original, both read with **In place** off. **Save as a file**, with the credit inside, carries it into another project | Three clips of HIYUKI (`greet`, `evade_side` and the iai `ue_katana_iai`) are measured on all five bodies of the gate, and the numbers are written here: touching hands within 1 cm, planted feet within 2 cm. Where a foot slides more, the bar says so. The user tries no moves in this round (point 3 of the decisions). The saved file gives the same turns in a second project and is still **Only here** there. Nothing was written before **Keep** |
| **ML5 · A motion from a file** · done | The same door for `.vrma`, `.glb`, `.gltf` and `.fbx`. A `.vrma` or `.fbx` can also be dropped on the stage. A `.glb` or `.gltf` dropped there opens as a model, as today, so a motion from one comes in through the chooser. A file with many clips shows a list. A skeleton that does not rest standing is put on its feet first. Author, source and licence are asked. The skill's page on motion sources gets the limits of each tool's licence | Files in a foreign shape come back within 2°: names of VRM, VRoid, Mixamo and Unreal, arms at 45°, lying at rest, centimetres, an armature scaled by 0.01, a VRM 0.x, no fingers, 24 and 30 frames, sliding feet. An unknown skeleton is refused in one clear sentence and changes nothing. A file of each kind made in the test plays |
| **ML6 · Motions from key poses** · done | The second kind of text, and the rest of the starter set: jump, sit down, seated, stand up, wave, bow. A plain seat stands under a character that sits. The rule for hands that touch | The gate passes, now with touching hands and seats. All 14 are on every character. The user gets one film of half a minute, and what they name is redone or out |

**Stage 2 · The library and the first moveset.**

| Round | Contents | Done when |
|---|---|---|
| **ML7 · The grey figure and 40 poses** · done | The figure, made in code, as an item agents may see. A first sheet of 24, the 20 of the trial among them, then 16 more, in the chooser of ML3. Shoulders that can be raised, which the text could not say. Tags. The picture from three sides. The tool that draws the sheets | The gate passes. The user gets a numbered sheet of the first 24 and one of the other 16. What they strike out is written once more, and then it stays out. If the user finds fewer than 15 of the first 24 right, written poses stop here, and files and packs lead. An agent gets a picture of the figure. A new project still opens on its empty stage with its words |
| **ML8 · The page** · done | The workspace: groups, cards, search, trying, keeping, **Use as** | From opening the page to a kept pose in three presses, or by keyboard. At 1366 × 768 at least 12 whole cards; one sheet of pictures at most 1.5 MB; scrolling as smooth as in the effect library. The rail shows eight buttons at all twelve sizes it is tested at. Both themes, both languages |
| **ML9 · The pose you miss** · done | The tool `give_motion` and [the page for agents](../studio/agents/poses.md): one pose, key poses, a loop, or keys that lead somewhere; a wrong text is refused in words that name its place. What an agent wrote is worked out on each body like the library, on the user's stage without a reload, and `check_motion` reads it by the rules of the library. **Ask an agent to write it**, from an empty search, from a card ("like this, but sitting") or for a picture. **Reference** takes a picture too, chosen, dropped or pasted, kept with the clip; once the user lets agents see it, it stands beside the pose in the agent's own picture. The inbox folder of the agents takes `.vrma`, `.fbx`, `.glb` and `.gltf` too. What a page can say in 4,300 bytes leaves out gaits and the steps out of a stand: `read_settings` with a motion of the library shows how those are written. Not planned, and in it since ML10 came first: an agent gives the sword set as `set`, one row and one undo, and writes a move of its own with `sword` and `hit` | An agent that reads only that page writes a wave, corrects it by the check, films it on the figure and gives it to a character, with no script of its own. From a picture with three sides the arms are within 15° of a pose whose angles are known. The user hands over one saved picture and sees their character in that pose, with the source beside it; one Undo takes it back |
| **ML10 · One-handed sword** · done | A set as data, its check, blending, the chain as a clip, the grey sword, **Keep the set**. The grey sword also goes into the hand in a sword move that came from HIYUKI, by the notes in its file, and is not shown while it is in the scabbard. Stance, three cuts, heavy, skill, dodge, guard, hurt, win. What lies on a cut plays in the chain | The chain read by seeking equals the chain played. Each hit comes once at 30, 60 and 120 frames a second. A spark on frame 22 of the first cut is seen there in the chain, once, also at half speed. The blade never enters the floor or the body. An effect that follows the move follows the grey blade. One sword move of HIYUKI from ML4 plays with the grey sword in the hand. Keep and one Undo leave nothing behind. The user says yes to the look, move by move, on one film. No second set before that. **What turned out different:** the chain is 160 frames long and ends 24 frames after its last move, on every body. No sword move of HIYUKI was found on this computer, so the sword by the notes of a file is held by files made in the test (`tests/studio-sword.mjs`), and nobody has looked at a real one. On another body than those of the gate the blade can still meet the body: the row then names the move, and by how much. An effect or a sound cannot be laid on a motion that is only tried. What is wrong in a set has its words in both languages, and the page says them from ML15 on. An agent gives no set yet: that comes with the tool of ML9. **The user's yes** to the look came on 2026-12-29, on the film of the ten moves and the chain: they stay as they are |
| **ML11 · Take control** · done | Keys and mouse in every project, the post, the last run as a clip | One press gives one move. A press 0.18 s early is kept, one 0.3 s early is not. `Esc` gives everything back as it was. The Training room stays shut. The user has played it for some minutes and says where it sticks. **What turned out different:** a run is kept as what was pressed and when, and the clip is made of it afterwards: ten minutes take 3 s between pictures, and the last minute stays. No blade trail follows while somebody plays, since a trail is read ahead; the last run has it. The post is pushed along by the hips, because the first two cuts carry the character 2.6 m ahead, and it shows through where it stands between the camera and the character. Where a browser does not catch the mouse, the arrows and the middle button turn the picture. An effect in the library cannot be placed on the last run, on the move itself it can. The Training room and a set share one switch for the keys. **Still open:** the user's minutes of play |
| **ML12 · Everyday motions** · done | Content: base motions from 14 to 45: 4 more ways to stand, 10 of going, 3 of jumping and dodging, 5 of getting down and up, 9 among people. Steps to the side are a gait of their own, and start, stop and turns have a formula (`paces.ts`). A text by key poses may go round, as talking does, or end elsewhere than it began, as a hop does. A start leads into the walk and a stop out of it, not a run. The turns and the quick side step go to the left only. **In place** takes out a way to the side, a start and a hop as well, and the page says where a motion ends. The cards show the last moment of a motion that is done once, which was drawn as its first one | The gate passes for all 85 poses and motions, and so do [the joins](../development/testing.md): a motion begins and ends in the frame where the loop beside it goes on, within 3 mm and 1.5°. The five older ones that are done once miss the breath of Stand by up to 12 mm and 4°, and stay. All 45 cards are one picture of 570 kB. The user gets two films, and what they name is redone or out |

**Stage 3 · Wide and deep.** In the order the user likes; most of it can run side by side.

| Round | Contents | Done when |
|---|---|---|
| **ML13 · Katana** | Both hands on the hilt, draw and sheathe, the project's own weapon in place of the grey one. The two armed characters of Studio Demo carry a katana, and no open pack has one | The second hand is within 1 cm of its place, or the page says by how much the arm is short |
| **ML14 · Make it yours** | Strength, left and right exchanged, only the arms or only the legs, room for wide sleeves, 16 shapes of the hand, a frame of any clip saved as a pose. **Keep as my own**: a copy of a motion in the project, to be corrected there. **Manner** (**Phong thái**): seven numbers that colour how one character stands, walks and runs. They leave the number of frames as it is, so effects stay on their steps | Contacts are solved again after every change and the gate holds from 0 to 100 %. Two characters can be told apart by their walk |
| **ML15 · Change a set** | Times as bars that are dragged, moved by arrows or typed. Another motion for a move, a set made from this one | Each change is one Undo and is there after a reload. A set that points at a move that is gone cannot be kept, and the words name it. Moves that live in code stay read-only and say why |
| **ML16 · Your character in the Training room** | The room takes a character with a set. Effects and sounds that lie on a move play there and under the keys as well | It passes the same contract test as the two fighters of today. Each hit lands once, and only when the blade meets the body |
| **ML17 · Open packs** | Clips of the CC0 packs beside ours: twelve first, and twelve more only if the user likes those. Base motions to 69 | The user has said yes to the download, by name, address and size. Each clip passes the gate, names its source, and looked better than ours or fills a gap |
| **ML18 · Poses to 80, then to 120** | Content, guided by what was searched for and not found | The user has seen two sheets for each batch, and what they named is redone or out |
| **ML19 · Files online** | Motion files go with a sent project after a question that names each, and come back | The same bytes there and back. An older hosted Studio refuses in clear words. A visitor gets no file the user did not allow |
| **ML20 to ML25 · Six more sets** | Bare hands, two short blades, spear, bow, staff and casting, sword and shield, one at a time, and only those the user names | As ML10 |

**What runs side by side.** ML1a with ML2. Then ML1b. Then ML3. Then ML4, ML6 and ML7 at once, with ML7 merged after ML6, because its poses sit, kneel and touch and need the seat and the rules that ML6 brings. ML5 after ML4, ML8 after ML7. Then ML9, ML10 and ML12 at once, ML11 after ML10. If the user chooses stage 1 alone, ML7 waits.

**Beside [the plan from humanoit](humanoit.md),** which goes first, whole (user, 2026-12-26): HU4 is merged before ML1a begins or after it is in, because both change `apps/studio/faults.ts`; HU7 and HU8 are not open beside ML2, and HU5 not beside ML5. The eyes that look about and the blink of ML1b show in **Test run** and **Finished** of the workshop too. The figure of ML7 takes the light and the roughness of the clay of HU5 and stays grey. In stage 3 only ML13, ML15 and ML16 wait for one another where they touch the same files. The further sets come after them, one at a time.

**How long.** The plan before this one took about 1.4 hours of agent work a round: twelve rounds in 4 hours and 40 minutes, three or four at a time, all merged after 7 hours and 50 minutes (2026-12-25). At this pace, with the rounds side by side as above:

| | Hours on the clock | Rounds that wait for one another | Work of all agents added up |
|---|---|---|---|
| The first thing the user can use (ML1b) | 3 | 2 | 4 hours, with ML2 beside it |
| Stage 1 | 7 | 5 | 10 hours |
| Stages 1 and 2 | 10 | 7 | 18 hours |
| All three | 14 | 10 | 28 hours |
| Each further set | 1.4 more | 1 | 1.4 hours |

A planted shoe holds the 2 mm on every body measured so far. On the user's own characters the page says the number and marks a motion from 2 cm on, the limit for a clip from elsewhere. The user's looks and merges come on top.

## What each round touches

For the agents that build it. Stage 3 gets its list when its turn comes. Rounds that run at once share a few lines of the same files: `apps/studio/lang/vi.json`, `apps/studio/agent/marks.ts`, `apps/studio/studio.ts`, `tools/test/suite.sh`, `docs/development/testing.md`, `docs/development/studio-hooks.md`, `docs/studio/guide.md` and the [word list](../../.agents/skills/studio-ui/references/terms.md). Every new command needs its mark in `marks.ts`, or `tests/studio-agent.mjs` fails.

| Round | New | Changed | Watch out |
|---|---|---|---|
| ML1a | In `packages/animation`: body, solve, gait, clip, the shelf of gaits, the two rules of the motion check, the gate. The licence of the motions | `apps/studio/faults.ts`, `tools/test/deadcode.mjs`, `.github/workflows/studio.yml`, `README.md` | The trial lies in `work/motion-library/ma-thu` of the main folder, on this computer only, because Git ignores `work`. Its `src` holds the loops, the solver and the measures. The files with `before` in their names are older versions with the faults, and the broken clips can be made with them. The page that makes the films is there too; its scripts name a temporary folder, so their paths have to be changed first. The numbers are in its notes, the last ones at the end. A package may not import from `apps`, so the two rules move into the package and the page takes them from there. `tools/test/deadcode.mjs` runs on GitHub and refuses a file or an export of a package that no page reaches. The solver reaches the page only in ML1b, and the gate only in part. So the program that runs the gate in Node becomes an entry point of that check, for files and for exports |
| ML1b | A mount for the base rows | `apps/studio/vrm-stand.ts`, `apps/studio/characters/project.ts` and `saved.ts`, `apps/studio/mount/cast.ts`, `packages/project-api/characters.ts` | **In place** is on by default. For a clip without a speed it holds the hips still and moves the feet instead, up to 5.6 cm in Stand. The stand stretches its floor by the way a clip travels, so a way back turns the floor over. How many cycles a loop travels before it jumps back stands there under the names `walk` and `run`; the row says it from now on. Five checks change. Four count on a character with one clip: one in `tests/studio-project-models.mjs`, two in `tests/studio-faults.mjs`, one in `tests/studio-video.mjs`; they ask by name from now on. One in `tests/studio-avatar-project.mjs` sets a blink by hand, which Stand writes over |
| ML2 | One migration, the file of records | `apps/api/avatar/server-late.mjs`, `folders.mjs` and `rows.mjs` in `apps/api/avatar/store`, `apps/api/routes/workshop.ts`, `apps/studio/avatar/api.ts`, `apps/api/export.ts`, `apps/api/move.ts`, `apps/api/tidy.ts`, `tools/host-image.mjs`, `tools/test/deadcode.mjs`, `tests/api-calls.mjs` with `tests/fixtures/api-calls.json` and `tests/lib/api-examples.mjs`, the pages in `docs/reference/http-api`, `docs/reference/mcp-tools.md`. For the new part: `packages/project-api/join.ts`, `apps/api/changes.ts`, `apps/api/joining.ts`, `apps/api/shared.ts`, `apps/studio/project/parts.ts`, `storage.ts`, `session.ts`, `agents.ts`, `docs/architecture/local.md`, the contract pages in both languages | A new kind needs its words in `apps/api/joining.ts` too, in both languages. `apps/api/shared.ts` copies every part into a link and thins out only those it knows by name; the parts a link may hand on are those of `MAPS` in `join.ts` and `prism.presets`, which is no map. A file that was taken out counts to the storage until `apps/api/tidy.ts` takes it away. The dead code check has to let the file of records through, as it does `packages/avatar/PROVENANCE.json` |
| ML3 | A folder for motions in `apps/studio`: given, trying, chooser | `apps/studio/vrm-stand.ts`, `apps/studio/mount/cast.ts`, `apps/studio/project/parts.ts`, `laid.ts` | The motion check, the pose tool and links pick a clip, seek and read in one go: a row may show only when its clip can be played, or the pose of another clip is read under its name. Writing to a full browser store throws. A new version of a character empties its list |
| ML4 | transfer, touch, vrma; give | `packages/project-api/characters.ts`, *projects/studio-demo/studio/avatar.ts*, `apps/studio/mount/clipbar.ts` | A character of a project tells the names and lengths of its clips, not their motion. What it hands out goes into the contract first, because the Studio may not import from a project |
| ML5 | names, open | `apps/studio/characters/drop.ts`, `apps/studio/mount/character.ts`, `.agents/skills/aaa-combat-animation/references/motion-sources.md` | The model in an FBX is read by `packages/avatar/fbx.mjs`, its curves by `packages/animation/fbx.ts`: three.js pairs the keys of the three angles of a joint by their number, which put a file of Blender's usual export up to 97° off. `tests/studio-character.mjs` holds that a `.glb` dropped in Animation opens as a model |
| ML6 | keys, the shelves for air, seats and people | the solver and the gate of ML1a | |
| ML7 | figure, the shelf of poses, the sheet tool | `apps/studio/mount/cast.ts`, `apps/studio/mount/startup.ts`, `apps/api/registry.ts`, `apps/api/contents.ts` | The row of the empty stage is there only while a project lists nothing. The figure comes after it and is not in the tree until it is asked for (`cast.find` knows it all the same). What each entry does lies in `packages/animation/shelf/tags.json`, a file of its own, because the numbers of the gate are not for the page. Somebody with a link is put on the first item after the empty stage, so the figure has to be passed over there. `tests/independent.mjs`, `tests/studio-one-shell.mjs`, `tests/mcp.mjs` and `apps/api/tests/contents.test.ts` count the items |
| ML8 | page, with its pictures beside it | `apps/studio/workspaces.ts`, `apps/studio/tabnames.ts`, `apps/studio/project/capabilities.ts`, `apps/studio/styles/shell.css`, `apps/mcp/window.ts` with `docs/reference/mcp-tools.md`, `tests/lib/studio-ui-workspaces.mjs`, `tests/lib/studio-ui-shell.mjs`, `tests/lib/studio-ui-palette.mjs`, `tests/lib/studio-ui-a11y.mjs`, `tests/studio-one-shell.mjs`, `tests/studio-agent.mjs`, `docs/studio/guide.md` with `apps/docs/nav.mjs`, and three pages of `apps/docs` in both languages (interface, glossary, overview), which say seven | With an eighth button the rail is too tall for windows of 560 and 520 px today. `tests/lib/studio-ui-shell.mjs` tests twelve sizes and names the seven workspaces twice, and the other tests named here have such a list too. `apps/docs/nav.mjs` names every heading of the guide, and the docs check on GitHub stops when the two differ. `tools/test/deadcode.mjs` knows pictures only in the folder of the code that shows them |
| ML9 | `amiss.ts`: what the types of a text cannot say | For the tool: `apps/api/changes.ts`, `apps/api/faults.ts`, `apps/api/routes/store.ts`, `apps/api/remote.ts`, `apps/api/contents.ts`, `apps/mcp/tools.ts`, `apps/mcp/changes.ts`, `docs/reference/mcp-tools.md`, the pages in `docs/reference/http-api`, `tests/api-calls.mjs`, `tests/lib/api-examples.mjs`, `tests/mcp.mjs`. For the picture: `apps/studio/refvideo.ts`, `apps/studio/project/references.ts`, `apps/api/references.ts`, `apps/api/backup.ts`, `tools/vite-references.ts`, `apps/studio/agent/act.ts`, `apps/mcp/window.ts`. For the request: `apps/studio/mount/ask.ts`, `apps/studio/agent/words.ts` | The form of a text stands twice, in `apps/api/motion-text.ts` for whoever sends one and in the types and `amiss.ts` of the package for whoever solves it, because the server carries no `three`. `tests/motion-text.mjs` compares them, field by field: whoever gives the text a new field (ML10 has three) gives it to both, then runs `tools/motion/texts.mjs --write`. A Studio from before this round stops at a project or a backup that holds a reference picture |
| ML10 | moveset, blend, the shelf of the sword; sets, chain, weapon | `apps/studio/vfx/scene.ts`, `place.ts` and `follow.ts`, `apps/studio/sfx/player.ts`, `apps/studio/ui/bars.ts`, `apps/studio/timeline.ts`, `apps/studio/vrm-stand.ts`, `apps/studio/motions`, `packages/project-api/scene.ts`, `apps/api/motions.ts` | The scene and the player compared the name of one clip, so what lay on a cut was silent in the chain. A finished character went at the square of the speed on the bar, a quarter at 0.5x (`apps/studio/mount/cast.ts`). A cut goes half a metre from one frame to the next, so the blade is read 240 times a second for a trail |
| ML11 | control, post | `apps/studio/ui/keymap.ts`, `apps/studio/mount/playback.ts` | `apps/studio/arenas/mode.ts` is the switch of the Training room, and `apps/studio/mount/router.ts` opens the room with it. Taking control needs a switch of its own |
| ML12 | paces, the shelves for standing, going, paces and the ground | the gaits, keys and clip of the package, `apps/studio/vrm-stand.ts`, `apps/studio/motions/onbody.ts` and `page.ts`, the foot-lock rings (`apps/studio/footlocks.ts`), `tools/motion`, `tests/motion-transfer.mjs`, `apps/api/library.json` | How far the arms hang from a body is measured on the first eight loops only, so a new motion cannot move an old one |

## Settled without asking

- The name, the words in both languages, and a workspace of its own.
- The base motions belong to every workshop character and saved VRM by themselves. HIYUKI and Tạ Hồi Yến keep their own lists in Studio Demo as they are.
- Written loops and key motions run at 60 frames a second, files at their own rate.
- No new dependency: the readers for FBX and BVH are in what the Studio has.
- Cards and tests never show a character of the user's. Films made for the user's eye stay on this computer.
- No picture and no motion is made by a paid service.

## What the user decided

On 2026-12-25, in one sentence: leave out point 3, trying the moves, and do the rest.

1. **The look of written motion: yes.** An agent describes the motion in words and numbers; nothing is recorded or copied. The answer was given on two films, one minute together, that lie on this computer in `work/motion-library/phim` of the main folder. They stay out of Git, because they show a private character. Three faults were known and are repaired in the rounds: the shoes slide a little on the floor (ML1a), the small body steps faster than the others (ML1a), and the cape goes through the seat (ML6). After each round with new motion the user gets a film. What the user names is written again; the next round does not wait.
2. **How far: stages 1 and 2, then look again.**

   | | What there is afterwards | Hours on the clock | Work of all agents |
   |---|---|---|---|
   | Stage 1 | Every character stands, walks and runs, has 14 base motions, and takes motions from files and HIYUKI's moves, the sword moves with an empty hand. No poses and no movesets | 7 | 10 hours |
   | Stages 1 and 2 | 40 poses, 45 base motions, the one-handed sword, the page, poses an agent writes, keys and mouse | 10 | 18 hours |
   | All three | Katana, the Training room, up to 120 poses, 69 base motions, 8 movesets | 14, and 1.4 for each of the six further sets | 28 hours, and 1.4 for each of the six |

3. **Trying three moves of HIYUKI on another character first: left out.** ML4 is built and measured on the five bodies of the gate. Moves of HIYUKI on another body are the weak side, and the bar says the number for each clip.
4. **The licence of our own poses and motions: CC0.** Each is a short text of words and numbers, and the repository is public. Anybody may take them, change them, sell them and use them in a product like this one, without naming the user. This cannot be taken back for what is already public. The user's characters and clips stay all rights reserved, as the [README](../../README.md) says.

These stand as well:

5. **The way around the gallery**: a library of our own, and single pictures the user saves by hand, after which an agent writes a pose. The gallery's 76 motions are films, and the Studio does not turn a film into a motion: a saved film only stands beside a clip to compare, as today. What another program makes of a film is a file, and a file can be opened (ML5). A letter that asks WaveSpeed for permission is drafted: `work/motion-library/thu-gui-wavespeed.md` in the main folder. Only the user sends it.
6. **Approval by numbers.** The animation skill waits for a yes to each clip on its own. For the library a numbered sheet or a film of a minute is enough, as it was for the effects, and the work goes on while the user looks. Signature moves of a character keep the old rule.
7. **Characters for measuring.** Tạ Hồi Yến is a test body on this computer, beside the five made in code, and so is a VRM 0.x if the user names one. The trial also measured the old files of Qingxiao and Tuyết Ly, which the user had taken out of the Studio on 2026-12-21: the robe with the soft shoe and the wide coat. They were only read. They are used again only if the user says so. The paths stand in a file in `work`, which Git ignores, and on GitHub the gate says that no real body was measured. Only numbers leave this computer: no picture and no file of theirs in Git or in a pull request.

Beside the feature, when the user has a moment:

8. **HIYUKI's clips that are public already.** The public repository holds the four Tripo presets and everything that stands on them: the eight gestures and stances, the draw and the sheathing of the sword, the jog, and the six `allure_*` clips. They lie in three files, and by the code the online Studio loads all three. Tripo's terms for developers let people sell what it made for them, and do not mention the presets. Advice: ask Tripo in writing, and leave everything as it is until the answer. Taking them out of the online build at once has a price. Taking out the four alone is not enough, and without all of them HIYUKI cannot stand or walk there, and has no gestures and no jog. The draw and the sheathing lie in one file with the other moves of the Combat set, so that file has to be made again without them. The `allure_*` clips can go out of the online build on their own, whenever the user wants. With every choice the files stay in the public repository. Taking them out there is a step of its own, and old commits still hold them. No round waits for this.

Asked when the round comes: the downloads (ML17), HIYUKI's clips online (ML19), which further sets are wanted (ML20 and after).

## Risks

| Risk | What is done |
|---|---|
| Written motion looks stiff or plain | The user gets a film after each round with new motion and names what to write again. **Manner** gives each character a way of its own. Packs and files are the second source |
| A hundred middling entries | Small batches, numbers to redo, two tries, then out. The count is never a reason to keep one |
| A long sleeve in the skirt, a cape through a chair | The library cannot repair clothes. One number for the arms, floor and seat for springs, and the motion check says where |
| A body or clothes nobody measured | Real characters beside the five made in code, and the words **Not made for this body** instead of a bad motion |
| Names hang on names | Ids and their numbers are pinned by a test, and a better motion is a new entry |
| Loading gets slower | Nothing is loaded at the start; ML1b measures before and after and writes it here |
| Two hands on one hilt with short arms | The page says by how much; the grip moves closer |
| Rights | No entry without author and licence, none written after a picture: the gate and the build refuse it |
| The feature is several projects in one | Three stages with a stop after each |

## Where this meets older decisions

- [Four features next](studio-next.md) leaves out correcting single poses and cutting and joining clips. That stays: strength, sides and body parts act on a whole pose, and there is no editor of joints. The chain of a set joins its own moves and is no clip cutter.
- The same plan keeps Hit, Swing and Cancel read-only, because they live in the code of a move. That stays for moves in code. A set of the library is data and its times stand in one place, so ML15 lets them be moved.
- [Model library](model-library.md) does not build M5, linking a model to a clip file for publishing. This is something else: a character's own list, which publishes nothing.
- The gait motion study and its approved walk and jog stay HIYUKI's. The formulas here are for everybody else, and follow the same order: the shoe first, then the hips, then the leg.

## Editable copies

The later local authoring work extends the original library plan. See [Edit a copy](../studio/guide.md#edit-a-copy) for the controls. An edit refers to original sources. The library, a recorded motion, a project text and a kept edit keep separate identities. Editing a kept copy clones its recipe with a fresh id. A layer cannot point at another edit.

- **Storage.** `packages/animation/edit.ts` validates version 1. `apps/studio/project/edits.ts` registers a private, entry-based extension, `motion.layers`, with a 500,000-character budget. Each entry binds a project item, rig identity, source id and revision, timing, layers, pins and grips. Pose and layer inputs retain their source identities. Missing or changed inputs invalidate playback. Check current rights again at export. The most restrictive input applies. Revision keys detect local changes and never authorize a read.

- **Invited editors.** The server authorizes each project with `AAA_MOTION_PROJECTS`. An editor explicitly selects `?motionEdit=team` and saves the project to sync a separate `motion.team` entry map. Version 1 requires redistributable library origins for the base clip, layers and pasted poses. The API checks each against `packages/animation/motion-origins.json`, generated with the motion texts by `node tools/motion/texts.mjs --write`. The target must be the figure, a saved model or a current finished avatar. The player checks the rig and sources again. Normal per-entry joins handle conflicts. Removing a project from the allowlist hides the team map and preserves it on ordinary saves. Public links and delivery packs omit it. Private drafts and local profiles do not seed this map.
- **Evaluation.** Source frame rate is metadata. The Studio samples the result at 60 Hz. Ranges use seconds and exclude the end. Keys have one owner per joint, layer and tick. A monotone clock may hold time. An incoming aligned take owns root motion after the blend crosses halfway. World pins include accumulated travel. The solver works in metres and unit quaternions, evaluates drivers before followers and checks actual post-solve coordinates. Blade checks use the drawn socket within each interval. The joined motion reports contacts, per-occurrence hits and changes at the seam.
- **Lifetime.** A prepared solution can replace the current trial only while the item, source, session and timeline are current. Unkept working poses and reference photos stay in the window. Keeping groups an edit with approved cues. Project Undo checks the previous values before writing. A future or malformed part stays opaque. The source file, older projects and the 60 Hz gameplay rules stay independent of the copy.
- **Files.** JSON retains editable constraints. VRMA bakes the humanoid channels. Only a single compatible socket can be described in a sword note. A local animated GLB preserves the matching model and appends a take or replaces one selected index. Optional baked spring curves require one fully mapped VRM 1.0 take. The Neko reader accepts pins in the active clip of a version 1 `.nekoanim` file or its project JSON. Spine 4.1 exchange covers events. The interchange readers do not run other applications.
- **Agents.** Read a permitted source with `motion.review` through `window_run`. `motion.propose` uses its revision, a unique request id and up to eight operations in 16 KiB. It permits 3,600 intervals at 60 Hz, one job at a time and 128 successful request ids per window session. Only a human can accept and keep. A disconnected or expired request discards its unconfirmed preview. See [window_run](../reference/mcp-tools.md#window_run) for the transport.

### Review through the open window

In a local Animation window open to agents, select one library or written motion on the figure or an allowed model. Call `window_run` with `{"command":"motion.review"}`. Read `project`, `item`, `clip` and `revision` from the answer. With edit permission, use those four values in the next call. For example, a foot on the floor from frame 7 through 17 could look like this.

```json
{
  "command": "motion.propose",
  "args": {
    "project": "harbour", "item": "figure", "clip": "stand-1",
    "revision": "<from motion.review>", "request": "plant_1",
    "changes": [{ "op": "pin", "frame": 7, "to": 18, "bone": "leftFoot", "floor": true }]
  }
}
```

Give a request 1–64 letters from the English alphabet, digits, underscores or hyphens. Changes run in order on the copy. Frames count from zero at 60 Hz. Each range starts at `frame` and ends just before `to` on the current clock.

| Operation | Fields beside the range |
|---|---|
| `pin` | `bone` is leftFoot, rightFoot, leftHand or rightHand. Omit the target to hold the current contact, give `target` as world XYZ in metres or give a foot `floor: true`. |
| `offset` | `metres` is a hips delta in XYZ, at most 0.5 per axis in either direction. Optional `fade` in frames can occupy up to half the range at each end. |
| `layer` | A permitted `clip`, a `mask` of all, upper, lower, arms or hands, and `weight` from 0 to 1. |
| `retime` | `rate` from 0.25 to 4. Check the new duration before a later change. |
| `fit` | Only `frame` and `views`. One or two OpenPose documents, each for one person with canvas dimensions, body and optional hand points. The Studio's camera and depth hints are allowed. Never send a picture or a path. |

`pending_review` means the trial is visible. Compare an allowed picture before and after it. `maxError` picks the worst fully held sample relative to the 2 mm and 0.5° limits. A missing reading is null. `remaining` lists up to five findings. Leave Accept, Discard and Keep to the person. An identical request id and body are acknowledged once. A reused id with a different body is refused. After `stale`, read the source again. A timeout or lost permission discards the trial before acceptance.

## Left out

- Anything sexual, from any source.
- The gallery's files, pictures, names and order.
- Models that are no VRM. A GLB with a skeleton keeps playing the clips inside it, as today; it gets no base motions, because its bones have no names the Studio can rely on.
- Poses of two people. Each needs two bodies of different size to meet, and no free source has them. Later, if wanted.
- Motion from a film by the Studio itself. It was measured and is not good enough. What another program makes of a film is a file, and a file can be opened (ML5).
- Editing the original joint curves in place. Local changes use a separate copy.
- Faces beyond the expressions a VRM has.
