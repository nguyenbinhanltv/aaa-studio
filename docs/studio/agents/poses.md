# Agents: write a motion

For a missing motion. [Start](../agents.md)

1. Search `motions` with `find`. If found, go to 4. Else use `read_settings` with the closest `motion` (e.g. `akimbo-1`).
2. `give_motion` to `figure` with a `name` and `text`.
3. Use `take_picture` with `round: [0, 90, 180]` or `frames` and the user's `reference` id. Run `check_motion`. Send corrections as new `text` with `motion: "own-…"`. Stop and report after three tries at one fault.
4. `give_motion` with just that `motion` to a finished workshop character or saved VRM. For an entry with `moves`, use `set`. This gives three attacks in sequence and one clip per move.

**Never a sexual pose. Never poses in bulk from a gallery:** only a picture the user gave you, named in `reference`.

## The form

`{"pose":{…}}` holds and breathes. `{"keys":[{"t":0,"pose":{…}}, …]}` moves. Use seconds from 0, 60 FPS, up to 80 keys and 30 s. Add `"loop":true` with matching endpoints or `"goes":[x,z]` for travel. Missing parts default to standing in every key.

Metres on a leg of 0.767 m; more on a longer one. `x` + is **its** left (right in a front view), `y` + up, `z` + its front. Figure heights in metres, hips 0.87, chest 1.06, shoulders 1.25 (x ±0.14), head 1.36, crown 1.55. Arm length 0.47.

- `hips` [x, y, z]: how far from where they stand.
- `pelvis`, `chest`, `head` [bow forward, turn to its left, lean to its right], degrees, each on top of the one before.
- `l`, `r`, the legs: `toe` [x, z], where the ball of the foot stands (standing: `l` [0.1, 0.15], `r` [-0.12, 0.06]), or `ankle` [x, y, z] in the air, y from the floor. `yaw` + to its left, `pitch` + heel up, degrees; `knee`: where it points. None turns with the body; the same `toe` in two keys keeps it there.
- `sits` (a seat comes under it), `down` (sinks to the floor), `wall` (leans back): `true`, in each key.
- `L`, `R`, the arms: `at` [x, y, z] is the **wrist**, seen from `from`:
  - `hips`, `chest`, `head`: metres, turned with that part
  - `shoulder`: arm lengths, turned with the chest: [0, 0, 1] is straight ahead
  - `leftKnee`, `rightKnee`, `otherHand`: metres, not turned
  - left out: metres from the floor under it, not turned

`elbow`, `fingers`, `palm`: the way each points, [x, y, z] of the room, **never turned with the body**: `palm` [0, 0, 1] looks to the front. `curl` 0 flat, 1 fist; or `shape`: `point`, `two`, `thumb`, `spread`, `grip`. `rest`: `head`, `trunk`, `leg`, `arm`, `hand`, `floor`: the hand goes on where its palm looks until it touches. `behind: true`: behind the back; `"near"`, `from: "hips"`: z from what is worn there.

Check reach by eye. To mirror, swap sides and negate x, turn, lean and `yaw`.

**A sword:** `"sword": "right"` or `"left"` beside `pose` or `keys`, and in that arm `shape: "grip"`. `B` is where the blade points, `E` where its edge looks, square to `B`, both of length 1: `fingers` = 0.41 `B` + 0.91 `E`; `palm` = `B` × `E` in the right hand, `E` × `B` in the left. `"hit": true` on a key: a blow lands there.

**An arm from a picture:** `u` and `f` are where upper arm and forearm point, [x, y, z] of length 1, z the depth. Then `from: "shoulder"`, `elbow` = `u`, `at` = 0.53 `u` + 0.47 `f` (y × 1.115 when over 0), and `wrist: {"roll": 0, "bend": [0, 0]}`; its `roll`, up to ±80, turns the palm: + down when the forearm points ahead. `bend`: [up, to the front], degrees. On a turned body, `a` = `pelvis`'s turn + 0.65 of `chest`'s: `at` is [x cos a - z sin a, y, x sin a + z cos a].

## Examples

A hand up

```json
{"pose":{"head":[0,4,8],"R":{"from":"shoulder","at":[-0.4,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}}
```

Seated

```json
{"pose":{"hips":[0,-0.38,-0.42],"sits":true,"pelvis":[-6,0,0],"chest":[8,0,-4],"head":[0,4,8],"R":{"from":"shoulder","at":[-0.4,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1},"L":{"from":"leftKnee","at":[0,0.1,-0.14],"rest":"leg","elbow":[1,0,-1],"fingers":[-0.2,0,1],"palm":[0,-1,0]}}}
```

A wave

```json
{"keys":[{"t":0,"pose":{}},
{"t":0.4,"pose":{"R":{"from":"shoulder","at":[-0.3,0.4,0.3],"elbow":[-1,-1,0]}}},
{"t":0.65,"pose":{"R":{"from":"shoulder","at":[-0.5,0.3,0.3],"elbow":[-1,-1,0]}}},
{"t":1.1,"pose":{}}]}
```
