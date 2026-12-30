# The face, feature by feature

For steps 04a to 04e and 09, and for every face that a script builds. The outline of the head can agree to 99% while the eyes, the lash or the mouth read wrong: those shapes are one to five millimetres. Fit the whole head first ([multi-angle fitting](portrait-fit.md)), then go through this page once per revision. The way of measuring follows [a published study of one anime head](https://note.com/charm_lab/n/n81d6928105bb) and what it showed on our own example head.

## How to work

1. **One scale.** Bring picture and model to the same distance between the pupils and the same camera. Give every number in millimetres of the head or in shares of that distance, never in pixels of a crop.
2. **All views before the first change.** Write down each feature at the front, near 35°, 45°, 75° and 90°. Features break between the usual angles: a brow end sticks out at 60°, the size of the iris jumps at 75°.
3. **Find the cause before you correct.** The same fault can come from four places. Test them apart:
   - *form*: look at the clay picture;
   - *paint*: show the plain texture without light and without drawn edges;
   - *light or line*: turn the toon shade, then the outline, off;
   - *place in the texture map*: does the patch follow the borders of faces? Then another part of the mesh lies on the same place of the map.
4. **Follow one point through all views.** The inner end of a lash can be right from the front and millimetres too deep from the side.
5. **Correct one thing, then measure every view again.** Drop a correction that makes another view worse, also when the view you aimed at got better.
6. **Keep two entries:** the value that measured best and the value that was chosen by eye. They are often not the same, and the next person must know which one is in the file.

The right amount always comes from the pictures of this character. The numbers of another character are no target.

## Checklist

| Feature | Measure | Usual cause | Correction | Trap |
| --- | --- | --- | --- | --- |
| Edge of the face | Distance between both edges row by row, in every view, without hair | Sections were fitted to one view | Fit front, oblique and side together | A better front edge can cost the oblique one |
| Eyeball | From 75° and 90°: what comes first, and how wide iris and white show | Inner corner of the lids too far forward, or a flat iris | Set the inner corner back, turn the iris outwards, keep the iris in front of the white beside it | The iris sinks into the white when the eyes turn: check the gaze to all sides |
| Eye opening | Can one see past the white into the head at 45° to 75°? | The white ends at the lids and lies far behind them | Let the white go on behind the lids; for a hole that is left from 75° turn the iris outwards too | It does not show from the front |
| Lid | Height of the shade above the fold | The shade sits at a fixed height, or the shade of the fringe covers it | Let the shade follow the fold, keep the fringe shade above it | A deeper eye socket does not help when the depth is already right. The shade is painted on the skin: look at the closed eye too |
| Upper lash | Depth and thickness of the inner end from 75° and 90° | The end follows the lid downwards and folds up into a lump | Level, thin and shorten the inner end, bring it forward a little | Compare the front again: the end must not float off the eye |
| Brow | Share of each brow that shows, left and right apart | Fringe in front | Move the fringe or the brow. Drawing it through the hair needs a test of its own | One number for both sides hides the covered one |
| Nose | Length of the line in the oblique view, shape of the profile | Line and form are mixed up | Correct them apart | Shortening the line by moving the tip spoils the profile |
| Mouth | First the gap between the lips, then the strength of the line in the middle and at the ends | A dark middle can be the inside of the mouth | Close the lips, then paint the line, weaker in the middle | A darker line on an open gap |
| Fringe | Width of the dark lines at the border of two locks and at the tips | Lines are a fixed share of the lock | Full width at the border, down to nothing at the tip | The drawn edge of a preview is not in the finished file |
| Small dark specks | Close-up from every side | Loose hairs, crossing faces | Hide or remove them | They look like dirt at play distance |

## What not to take over

- Nose or mouth lines that change with the angle of the camera. The standard material of a VRM cannot do it, and a mesh that depends on the camera is not a model ([diagnosis](portrait-fit.md#diagnose-the-first-failing-frame)).
- Agreement that was only measured on the pictures used for fitting. Keep one view aside.
- A figure for the whole head with its hair as proof for the face.

## Tools

- A head built by scripts ([agent-built-character](../../agent-built-character/SKILL.md)): `run.mjs look F head` writes `F/look/head/close.png` (seven angles, picture, model, both laid over each other, without drawn edges) and `F/look/head/features.json`, and prints the edge of the face per view. Its lines that start with `WARNING` are faults that no picture asks for.
- Any other head: the clay and shaded crops of [portrait tools](portrait-tools.md) at the same angles, with the outline off once.
