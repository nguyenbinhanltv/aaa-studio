# Agents: find faults in motion

Whether an arm goes wrong anywhere in a character's clips. Use it when the user asks what is wrong with a character's motion, and **each time you made or changed a clip, before you say that it is done**. [Start](../agents.md)

## Review a motion and propose a preview

1. Ask the user to open the local Animation window to agents and select a single supported library or written clip. Use `window_state` to identify the window and available commands. These commands run through `window_run` on this computer.
2. Call `window_run` with `{"command":"motion.review"}`. Read `project`, `item`, `clip` and `revision` from `gave`. If the clip is busy or unsupported, stop and explain why.
3. With edit permission, use those four values in `args` for `motion.propose`. Include a fresh `request` id and up to eight changes. See the [pin example and operation limits](../../planning/motion-library.md#review-through-the-open-window). Review again if the revision changes.
4. Tell the user what the preview changes. Only the user accepts and keeps the copy. Stop if they close access or reject it. A preview alone saves nothing.

## With the tools

1. `check_motion` with the item, and `clips` for only some of them. It poses every clip frame by frame in a hidden browser, takes some seconds, and changes nothing.
2. Look at its picture first: the first 8 places of the list, each arm close at its worst frame. Over each stand its number in the list, clip, frame, side, and the degrees or cm. `pictured` says how many are in it, and `said` why, when they are fewer; the list is whole either way.
3. Ask for a picture of the others only, and of a place you are going to repair: `take_picture` with its clip, `worst` as the frame, and `"left_arm"` or `"right_arm"` as `camera`, as `side` says. Keep the `spot` of the answer.
4. For an authored source, repair the original where it was made and check again. When the user asks for a Studio copy, [propose a preview](#review-a-motion-and-propose-a-preview). Take the same frame with that `spot`: the arm's camera goes by the pose, so after a repair it stands elsewhere, and two such pictures say nothing about each other. Tell the user the count before and after, and give them both pictures.
5. **After three tries at one fault without gain, stop** and say what is left.

| `what` | What it means | Listed from |
|---|---|---|
| `wrist` | The hand lies back along its forearm; `degrees` between the two, 180 is flat on it | over 130° for 3 frames |
| `inside` | The hand or the forearm is in the body; `cm` under the skin | over 1 cm for 2 frames |

- `also` names clips with the same frames: a chain of moves, or a piece cut from this clip. Repair the one in `clip`, and the others are right once they are built from it.
- **A place is something to look at, not a verdict.** When the user says that one is meant, leave it, and ask them to tick **Meant** in its row (**Animation**, bottom panel, **Motion**): the mark is theirs to set. The tool then leaves the place out and says only how many there are (`meant`), until it gets worse.
- Made after a video or a picture of the user's? Compare the two as well: [beside the reference video](pictures.md#beside-the-users-reference-video).
- **An empty list says nothing about** cloth, hair, the blade, the feet (but see [below](#a-motion-written-as-text)), or a fault of another kind. Look at the clip all the same: [which picture shows it](sides.md). What no picture showed is "not seen", not right.
- **It reads the clips of the Studio that runs** (`STUDIO`), and those of this checkout when none does. When you changed a clip in another worktree, let the Studio of that one run and name its address, or you check the old clip.
- It needs a character whose arm bones the Studio knows: one from the Character workshop, a VRM, or a file with the bone names of one of these, of VRoid or of Mixamo. For another it says so.
- Of a private model, or one the project does not list, nothing is told. The user checks it themself: **Animation**, bottom panel, **Motion**, **Check for faults**.

## A motion written as text

Those of [`give_motion`](poses.md) (`own-…`), and of the library what you name in `clips`, are read by the library's rules too, on this body. A set of moves is named by its own id: each of its moves is read, and `move` says which one breaks a rule. `ruled` names those that were read. `rules` lists what is wrong, the worst first (`says`, `much` against `limit`, `frame`, `side`): a foot that slides, hangs or sinks, a body off its seat, a hand off what it rests on or in the clothes, a leg in the other, a jerk, an end that misses its beginning, a blade in the body or under the floor. Look there, for a foot with `camera: "feet"`, and correct the text. `unread`: nobody could look. `unruled`: there was no time, so name them alone. **No rule sees** a hand that stops short, or a pose that is not the one meant.

## Without the tools

```bash
node tools/studio/look.mjs '?project=harbour&item=keeper' --run 'return (await studio.agent({ does: "faults", args: { item: "keeper", clips: ["HBR_H1"] } })).answer'
```

Leave out `clips` for all of them. The picture of the first 8 is beside `answer`, as `picture`: a JPEG in base64.
