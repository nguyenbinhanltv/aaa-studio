# The recipe

One JSON file. Lengths are millimetres unless a line says metres. x points to her left, y to her back, z up; the soles are at z = 0. `pipelines/avatar/scripted/example.json` is a whole recipe: `run.mjs example F` makes a build folder of it (with outlines in place of the body drawings), `run.mjs base F`, `head F` and `body F` build it. Copy it and replace it section by section. Every script says in its first lines what it reads.

## `pictures`: how pixels become millimetres

```json
"pictures": {
 "head": {"size": 1254, "metres_per_pixel": 0.00035, "row": [803, 1.4955], "chin": 1.4865, "middle": 630.5, "head_height": 0.248,
          "landmarks": {"iris_L": [741, 547], "mouth_L": [674, 709]}, "colours": {"hair": [24, 62, 62], "skin": [250, 214, 190]}},
 "body": {"size": 1254, "metres_per_pixel": 0.001333, "row": [1210, 0], "top": 1.505, "bands": {"waist": [1.24, 1.03]}, "colours": {}}
}
```

- `size`: width of the square picture. `row`: a pixel row of the front picture and its height in metres. For the head use the chin at 1.4955: then the head fits the neck of the kit. For the body use the soles at 0.
- `metres_per_pixel` of the head: the distance from the chin to the middle of the eyes is about 0.0895 m on an adult anime head of this kit. Of the body: neck cut (about 1.51 m) to soles.
- `middle`: the column of the middle of the face in the front picture. `middle_left` and `middle_right`: the columns of y = 0 in the side pictures (default: the middle of the picture).
- `chin` (head) and `top` (body), metres: the outline is compared only above the chin and below the top of the collar.
- `landmarks`: pixels in the front picture of `iris_L`, `iris_R`, `nose_base`, `mouth_L`, `mouth_R`, `chin`, `eye_inner_L`, `eye_outer_L`, … (L is her left, on the right of the picture).
- `colours`: a few main colours, to measure and compare areas such as hair and skin apart.
- `elevation`: `{"above": 14}`: how far down a picture really looks, in degrees. Image tools rarely draw the 35 degrees of the default: try 10, 20 and 30 and keep the one where chin, eyes and crown sit as in the picture.

**When pictures disagree**, and drawn pictures always do by some millimetres: the front picture wins for width and heights, the mean of left and right for depth, the back for the outline of the hair behind. Angled pictures only show where the form is wrong. `look` prints `moved … mm` when it had to slide a picture sideways: over 8 mm that picture was drawn with another depth, so do not chase its outline.

`middle_left` and `middle_right`: in the side picture, find the front of the ear canal or the tip of the nose, and compare with the same place of the built head (`run.mjs head F --no-hair`, then `look`); the difference in pixels is the correction.

## `face`

- `points`: `[place on the kit's head, where it goes, name]`. The kit's face bends smoothly through all of them; a point with x > 0 also works mirrored. `rbf_c`: how far a point reaches, in mm (18). Keep the first column. Move the second one until the profile (from `measure`, side pictures) and the front fit. Neighbouring points should move alike: a point that jumps makes a dent.
- `brow`: `inner`, `mid`, `outer` as `[x, z]`, `thick` (1 = as the kit), `off` the skin.
- `iris`: `centre` `[x, z]`, `r` `[half width, half height]`, `recess` behind the lids, `dish`, `turn` (degrees the outer edge goes further back than the lids: the iris gets wider from the side and stands in front of the white beside it). `pupil`: `centre`, `r`, `front`.
- `strokes`: the two strokes of the lash above the eye, `[lower by, back by]`. `lower_lash`: height of the lashes under the eye (1 = as the kit). `white_gap`: distance from the iris to the eye white; keep it above 3, or the iris sinks in when the eyes turn. `white_tuck` (2.5): how far the white goes on behind the lids above and below the iris, so that one does not look past it into the head at 45 to 60 degrees. A hole that is left from 75 degrees needs `iris.turn`. `specks`: size of the loose crumb of lash below the inner corner (1 as the kit, 0 hidden in the lashes).
- `upper_lash`: `{"lift": 1, "from": 39, "level": 0.7, "slim": 0.2, "short": 0.7, "ahead": 1, "hair": 0.5}` lays the lash and the crease on the skin, so that they do not stand off in side view. `from` is the x where the inner end starts; there `slim` scales its thickness, `short` its length, `lift` raises it, `level` (0 to 1) keeps it from following the lid down, `ahead` brings it forward. Without `level` the inner end is a lump from the side. `hair`: length of the single hairs (0 hides them).
- `mouth_corner`: lifts or lowers the corners of the mouth, mm.
- `marks`: beauty marks: `{"at": [x, z], "r": 1.2, "colour": [70, 40, 40]}`. x > 0 is her left, x < 0 her right: a mark is on one side only.

The lids decide the look of the eyes: the points named `lower lid …`, `upper lid …`, `eye, inner corner`, `eye, outer corner`. If the white shows in front of the iris from the side, `eye, inner corner` and `upper lid, inner` stand too far forward: move both back alike.

## `hair`

- `centre`: a point inside the head. Locks turn their outer side away from it.
- `cap`: a closed shell on the scalp under the locks. `edge`: the hairline as `[angle, height angle]` seen from `cap.centre`; -90 is the front, 0 the side, 90 the back.
- `sheets`: the main tool. Each is a surface through guide curves that lie side by side, cut into locks.
  - `guides`: two or more curves from root to tip, each a list of `[x, y, z]`. Neighbouring guides start and end at similar heights. Take the outer ones from `measure`: front pictures give x, side pictures give y.
  - `locks`: a number, or a list `[from, to, layer, length, highlight]` with from/to between 0 (first guide) and 1 (last guide), layer in mm outwards, length 0…1, highlight as mm from the root.
  - `mirror`: also build it for her right side (names get L and R). `closed`: the last guide joins the first (a tail, a bun).
  - `out`: `"own"` turns the locks away from the middle of this sheet instead of the head. Use it for a tail.
  - `thick`, `taper` (where a lock starts to get narrow, 0…1), `tip` (width left at the end), `power`, `overlap`, `layers`, `uneven`, `ends` (how uneven the tips are), `slant`, `sink` (how deep the locks sit in the sheet), `round` (radius over which a wide lock bends), `rings`, `least` (smallest half width, mm), `root` (thickness at the root, 0…1), `highlight`, `column` (0–5 a lock, 6 dark inner hair, 7 braid).
  - `clear`: `1.1` pushes whole rings of a lock outwards until they are that many mm off the skin. Use it on every lock that lies on the forehead, the cheek or the neck.
  - `wave`: `[mm to the side at the tip, waves over the length]`: loose hair instead of a comb. `root_width`, `root_length`: a lock that starts narrow and widens.
  - `hub`: `[[x, y, z], …]` the line the locks turn their back to, from root to tip, where neither the head nor `"own"` is right (a narrow lock with `"own"` turns inside out: leave `out` away).
- `combs`: hair combed back from the hairline to a tie. No guides needed:

```json
"combs": [{"name": "Comb", "locks": 30, "lift": 3.6,
  "hairline": [[0,-62,1661], [25,-60,1660], [57,-36,1633], [70,-7,1604], [80,25,1604], [82,54,1594], [65,65,1550], [36,67,1520], [0,69,1512]],
  "outline": [[1728,1,26,28], [1704,63,-33,88], [1668,87,-61,113], [1620,96,-73,127], [1572,78,-60,111], [1524,47,-40,70], [1490,20,0,40]],
  "tie": {"centre": [0,88,1712], "axis": [0,0.56,0.83], "radius": 28},
  "droop": [[0,0], [55,15], [95,5], [140,11], [180,0]]}]
```

  `hairline`: from the middle of the forehead, over the ear, to the middle of the nape, on her left; the other side is mirrored. `outline`: `[z, half width, front y, back y]` of the combed head, from `measure` (front and side). `tie`: centre, direction of the tail and radius. `droop`: `[angle, degrees]` how far the strands hang on their way (0 is the front). The scalp `cap` ends 5 to 10 degrees inside the hairline.
- `tails`: a tied tail, built as an outer sheet and a dark inner one:

```json
"tails": [{"name": "Tail", "wave": [12, 1.15],
  "outer": [[62,1728], [97,1765], [157,1735], [192,1615], [200,1528], [150,1414]],
  "inner": [[104,1700], [121,1686], [122,1656], [118,1585], [94,1490], [130,1420]],
  "side":  [[25,83,1714], [48,118,1725], [54,150,1655], [59,156,1590], [84,146,1488], [36,140,1416]]}]
```

  `outer` and `inner` are `[y, z]` of its far and near line in the side picture, `side` is `[x, y, z]` of its left edge. All three have the same number of rows, from the tie to the tip (12 to 15 rows for a good curve). Keys of a sheet may be added; `under` changes the inner one.
- `braids`: `path`, `scale` `[share of the length, size]`, `amp`, `strand`, `period`, `face` (the direction it faces).
- `rings` (`centre`, `axis`, `R`, `r`, `colour`) and `bands` (`centre`, `axis`, `R` two half widths, `height`, `thick`, `colour`): metal rings, ribbons, ties. `colour` names an entry of `colour`.

What works: large masses first, few guides, at most 30 locks in a sheet. Fringe: guides from the parting down to the brow. Bob: guides around the head from one side over the back to the other. Swept fringe: one sheet for the mass, then two or three single locks (`[[0, 1, layer, 1, highlight]]`) a little further out. Under a sheet that hangs free, add a second one with `column: 6` and smaller radius, or one looks through it.

## `colour`

RGB as in the pictures. `skin`, `skin_shade` (multiplier in the shade), `lash`, `brow`, `crease`, `white`, `mouth`, `iris` (`top`, `mid`, `low`, `ring`, `pupil`, `light`), `hair` (`mid`, `root`, `tip`, `line`, `soft`, `light`, `dark`, `shade`, `seed`), `paint` (soft details on the skin), and one entry for each `colour` that rings and bands name, with `<name>_shade`.

`paint`: `under_jaw` with `jaw_amount` (0 to 1) and `jaw_line` `[[x, z]]`: the shade under the jaw stays below this line; `fringe_shadow` with `fringe_amount`; `blush` with `blush_amount`; `neck_amount`; `folds` (the inner corner and the lid); `lip`, `mouth_line`, `nostril`, `nose_light`, `lid`. `fringe_from`: where the shade of the fringe begins, mm above the middle of the brow (-14; higher keeps it off the lids). `lid_shade` `{"height": 3, "amount": 0.4}`: the shade above the fold follows the fold and fades out over `height` mm (`look` prints where a third of it is left, about half of `height`); without it a band at a fixed height. `mouth_middle` (1): strength of the mouth line in its middle, `mouth_fade` (0.45) how wide that part is.

`hair`: `line_tip` (1) is what is left of the dark borders of a lock at its tip, `line_fade` (0.3) the share of the length over which they fade.

## `body`, `pictures.body` and `sway`

See [recipe-body.md](recipe-body.md).
