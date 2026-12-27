# Agents: which picture shows it

Which picture shows a fault, from which side, and from the same place again after a repair. How `take_picture` works at all is on [pictures](pictures.md). [Start](../agents.md)

| What may be wrong | The picture |
|---|---|
| The whole pose: balance, where it faces, one side against the other | `round: [0, 90, 180, 270]` at that frame |
| A wrist folds or twists | `camera` at `"left_arm"` or `"right_arm"`, with `frames` through the movement; then that hand at the worst frame |
| A hand beside its hilt, its fingers | `"left_hand"` or `"right_hand"`; with `round`, leave out the side where the body is in between: 90 for the right hand, 270 for the left |
| An arm goes into the body | `"left_arm"` or `"right_arm"` at that frame, then with `round: [0, 180]` |
| A foot slides | `feet`, with `frames` while the foot should stand. The Studio holds every clip on the spot, so a planted foot goes back evenly, and one that stands still in the picture slides. In the user's window `play.still` lets a clip travel, and once more ends that: then a planted foot stays at one place of each cell |
| A foot is in the ground or over it | `feet`, with `round: [0, 90]` at the frame it lands |
| A coat, a skirt or hair goes through the body | `round: [0, 90, 180, 270]` at the widest step, then `frames` around it |
| The form itself: a dent, a fold, a limb that is too thin, two versions of a model | `show: "clay"` with `round: [0, 90, 180, 270]`, then near the place; two versions from one `spot`. No texture hides or fakes anything there |
| Too few or too many triangles, a fold that has none | `show: "wireframe"`, close to that part |

- **Compare only pictures from the same spot.** Keep the `spot` of the picture that shows the fault, and take the same frame [from there](#from-the-same-spot-again) after the repair.
- **After three tries at one fault without gain, stop.** Say what is left, and give the user the picture.
- **What no picture showed is "not seen".** Say so; do not call it right.

## From several sides

`round` with up to 4 numbers gives one picture with a cell for each, its number over it: degrees round the figure from its own front, 0 the front, 90 its own left, 180 behind, 270 its own right, and any between. With `camera` it goes round that part. It shows one moment, so it does not go with `frames`; what plays waits. In the user's window the camera turns for a moment, and then stands where it was. If the user does something there meanwhile, you get no picture: ask again.

## From the same spot again

Each answer has a `spot`: where the camera stood and what it looked at, in metres from the item and turned with it. With `round` each of the `sides` has its own; with `frames` each of the `moments` where the camera went along with an arm or a hand. Give one back as `spot`, with the item, the clip and frame or the move and step, and the ground, and the picture is from exactly there: after a repair, after other items, in another browser. A weapon that turned meanwhile shows the same side, in other light.

Without it an arm or a hand is seen from another side as soon as its pose changes.

## In clay or as a wireframe

`show` draws the item in another look for that picture only: `clay` in one matt colour, `wireframe` as its triangles, `original` in its own look. It goes with everything here but `note`. If the user has such a look on in their window, every picture is in it, and says so under `drawn` and in `shown`. What a project draws by its own code, as harbour's crane, has its own look alone.

Parts that the user has hidden in their window are missing from every picture of it, and `away` says how many. Do not judge the whole model then: ask them to press **Show all**, or take the picture with `hidden: true`. To look under a coat yourself, `window_state` with `commands: "part"` gives the ids for `parts.toggle` and `parts.only`; `parts.all` brings everything back.

## The place of a note

`note` with the id of a note, and nothing else, shows its place as the user saw it: their clip, frame, camera and ground, in clay, as a wireframe or in the weights of a bone if they had that on, without the parts they had hidden, with the project as it is now. How they had it play, their settings and their panels do not come with it. Put it beside the picture that `read_note` gives. `gone` names what they saw and is not there any more. Shader values held in the note come back only in the hidden browser (`hidden: true`): the user's window keeps the ones it holds now, and `gone` says so. The parts that are hidden in it stay as they are in the same way. A note from an effect room is refused there while a drawing in such a room is not saved. Of a note with a private model there is no picture.
