# The recipe: `body` and `pictures.body`

Metres and degrees here (the head sections use millimetres). x to her left, y to her back, z up, soles at 0. Angles count from the front, plus towards her left. The `body` of `pipelines/avatar/scripted/example.json` is a jacket, trousers, belt, boots, buckle and pouch that builds without a warning: start from it.

`run.mjs body F` first turns the four body pictures into tables (`F/measure-body-tables.json`), then builds. `measured: true` reads those tables, so most garments need no numbers of their own.

## `pictures.body`

`size`, `metres_per_pixel`, `row` (pixel row of the soles, 0) and `top` as for the head, plus:

- `top_row`: first pixel row of the figure in the front picture. The other three pictures are scaled so that top and soles agree.
- `neck`: `z` and `centre_y`: at this height the middle of the neck lies there. It fixes the depth of the side pictures; keep the example's values, they belong to the kit's neck.
- `legs_below`: under this height the figure is two legs. With a skirt: the height of its hem.
- `arm`: from which x to which x it is arm. `arm_above`: the arms lie above this height.
- `only`: `[{"z": [a, b], "value": "half" | "front", "use": "her_left" | "her_right" | "left" | "right"}]`: heights where a pouch or a buckle hides one side or one picture.

The left and right pictures often lean differently (5 mm is normal; the command prints it). One body cannot match both: take the mean.

## `warp`: the kit's body and its bones under the clothes

One function moves the form and every joint, so bones stay inside the limbs. `legs.x`: `[height, how far out]`; `legs.y`; `foot`: front scale and lift; `arm`: `x` table `[from, to]` along the arm, `drop`, `back`, `wrist`, `hand_scale`; `neck`. Keep the example's `neck` (the head sits on it). Change `legs` and `arm` until the joints lie in the middle of the measured legs and sleeves; a WARNING names a joint that is outside. `run.mjs body` prints a line `JOINTS`: how many millimetres the knee, ankle, elbow and wrist lie from the middle of the drawn limb. Within 15 mm is good. The kit's neck is slim (3.1 cm half width): inside a high collar it leaves a dark ring seen from above; make the collar narrower or its `thickness` larger there.

`outline_inset`: the drawn line lies this far outside the surface.

## `tubes`: every garment that goes around something

| Key | Meaning |
|---|---|
| `name`, `group` | `upper_body` or `lower_body`: the texture it goes on. A garment that hangs from the hips and sways must be `lower_body` |
| `axis` | `trunk`, `leg`, `arm`; `pair: true` makes `_L` and `_R` |
| `z` (or `x` for an arm) | positions of the rings, from one end to the other. Closer at elbows, knees, waist |
| `measured`, `offset` | take the size from the pictures; `offset` metres further out (negative: under another garment) |
| `under`, `under_gap` | names of garments this one lies under (a shirt under a waistcoat). It is built after them and pushed in wherever it comes closer than the gap (4 mm). It corrects up to a few millimetres; a deeper fault stays a WARNING and belongs in `profile` |
| `profile` | own rows that overrule the measures; `null` keeps the measured value. `offset` and `outline_inset` do not act on your own numbers. trunk `[z, half width, front y, back y]`, leg `[z, inner, outer, front, back]`, arm `[x, top, bottom, y, half depth]` |
| `power` | `[[z, n]]`: 2 = ellipse, 2.4 = flatter sides |
| `form` | `[[z, share]]`: how much of the kit's own section shows (chest, seat) |
| `bridge`, `smooth` | how far cloth spans hollows, 0 to 1; passes of smoothing over the kit's sections (10) |
| `tilt` | `[[z, rise from front to back, rise at the sides]]`. Applied last: widths are read at the height before the tilt |
| `arms` | armholes: `z` from/to, `rows`, `columns` (even), `front_top`, `back_top`, `back` (hole moved this many columns to the back), `soft` and `relax` (reach in metres and passes of the smoothing that rounds the hole; it also pulls on an open front edge close by), and `sleeve` (its own `x`, `profile`). Without `sleeve` the hole stays open: a waistcoat |
| `neck` | the neck hole: `half`, `front`, `back`, `z_front`, `z_side`, `z_back`, `rows`, `rise`, `hollow` (how hollow the slope from shoulder to neck is, 2), `lip` |
| `legs` | trouser legs or tights: `z`, `profile`, `bridge` (columns between the legs), `sag`, `blend`, `soft`, `relax` |
| `opening` | `[[z, from, to]]` angles of an open front. Between the armholes z is the height of the row at the shoulder, not at the front |
| `folds` | skirt: `count`, `depth` (added on both sides of the profile), `from`, `to`, `turn` |
| `close`, `thickness`, `lip` | how the shell is closed: `lip` (edge turned in, `lip` deep), `wall` (a full inner skin: bands, skirts, open fronts), `solid` |

**Layers must not cut each other**, or they flicker and tear when she moves; the WARNING names both and the place. What goes under: name the outer garment in `under`; end it 3 to 4 cm inside the outer garment, not all the way; keep it about 4 mm further in (`offset` or `profile`), more where the outer one has folds. Tights under a skirt start at the hips *below* the waistband's inner side and stay inside the skirt down to the hem. A belt or band goes 2 mm outside what it holds. A boot is wider than the leg in it by 4 mm, and the leg ends 4 cm below its rim.

A skirt: `axis: trunk`, no `legs`, `close: wall`, its `profile` taken from the trunk table that `run.mjs measure F body` prints; add it to `sway`.

## `feet`

Boots and shoes: a leg tube that turns into a foot below `foot_from`. `width` `[y, half width]`, `centre` `[y, dx]`, `sole` with `top` and `bottom` lines `[y, z]`, `welt`, `breast` (where the heel starts). The rest as for tubes.

## `skin`

Pieces cut from the kit's body that stay visible: hands (`axis: x`, `from`), neck (`axis: z`, `from`, `max_radius`), a bare knee (`from`, `to`). Never the whole body: cloth needs no skin under it, and it saves triangles.

## `parts`

Small hard pieces: `name` and `pieces`, each `box`, `plate` (`points`, `depth`), `disc` (`dome`) or `ring` (`corner`, `bar`), with `size`, `bevel`, `bend`, `move` `[right, up, out]`, `turn`. `place` puts it on a garment: `on`, `z`, `angle` or `x`, `gap`, `facing`, `lean`. Without `facing` a piece set by `angle` looks along the surface it sits on, one set by `x` looks straight to the front. Each piece has a `colour` or a `picture` (`view` and four corners `quad` in metres, from the upper left clockwise; `edge` colours its sides). Leave 0.5 to 1 mm between a piece and what it sits on.

## `paint`: one entry for every object

`colour` or `gradient` `[[z, colour]]` or `views`: the drawing is projected from `front`, `back`, `left` (and `right`, or `left` for both), each with the `area` it may use and `skip` (a buckle, a hand): boxes `[h0, z0, h1, z1]` or polygons `[[h, z], …]` for a curved neckline, armhole or hem; and `mirror` boxes (take the colours from the other side). Pixels outside are filled from the nearest good ones. `erode`: pixels kept away from the outline. `side`: angles between which front/back blends into the side picture; `side_z`: heights where the side picture is used at all (not behind the arm). `stripes`: lines and polygons drawn again sharply: `view`, `line` or `polygon` in `[h, z]`, `width`, `colour`; `facing` (0.05): how squarely the surface must look at that view. `shade`: multiplier in shadow, `inside`: colour of the inner skin, `size`: pixels, `material`: a shared name.

## `sway`

```json
"sway": {
 "hair": [{"name": "back", "parts": ["Hair_Back"], "around": 8, "joints": 2, "root": 1.62},
          {"name": "side_L", "parts": ["Hair_SideL"], "joints": 3, "root": 1.58}],
 "skirt": {"kind": "skirt", "parts": ["Skirt"], "around": 14, "joints": 3, "root": 0.95, "bone": "hips", "stiffness": 1.2, "gravityPower": 0.4}
}
```

`hair` is a list of chains; every other name is one piece of cloth. `parts`: beginnings of object names. `around`: that many chains side by side with blended weights (a bob, a fringe, a skirt); without it one chain down the middle (a tail, a braid, a side lock). `kind: "skirt"` also puts a capsule in each thigh and a wall behind each chain, so the legs lift the cloth and it lies on the thighs when she sits; give it at least 3 `joints` and 14 chains (`around`), or a thigh shows between two chains. `root`: height (metres, in the build) where it starts to move. Also `stiffness`, `gravityPower`, `dragForce`, `hitRadius`, `loose`. Hair that no chain names stays fixed to the head.
