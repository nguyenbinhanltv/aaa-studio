# Agents: write a motion

For a pose or a motion the library does not have. [Start](../agents.md)

1. `find` it in the list `motions` first; if it is there, go to 4. `read_settings` with `motion` shows how one is written: begin from the nearest (`akimbo-1`: hands on hips).
2. `give_motion` to the item `figure`, with a `name` and your `text`.
3. Look: `take_picture` of the clip with `round: [0, 90, 180]`, or `frames` of one that moves; beside the user's picture with its id as `reference`. Then `check_motion`. To correct it, send the new `text` with `motion: "own-…"`: the clip stays. After three tries at one fault, stop and say so.
4. `give_motion` to the character, with that `motion` alone.

**Never a sexual pose. Never poses in bulk from a gallery:** only a picture the user gave you, named in `reference`.

## The form

`{"pose": {…}}` is held and breathes. `{"keys": [{"t": 0, "pose": {…}}, …]}` moves: `t` in seconds, the first 0, at most 60 keys and 30 s; frame = `t` × 60. **A part you leave out is as in standing**, in every key.

Metres on a leg of 0.767 m; a longer leg takes more. `x` + is **its** left (right in a picture from the front), `y` + up, `z` + its front. The figure: hips 0.87 high, chest 1.06, shoulders 1.25 at x ±0.14, head 1.36, crown 1.55, arm 0.47.

- `hips` [x, y, z]: how far from where they stand.
- `pelvis`, `chest`, `head` [bow forward, turn to its left, lean to its right], degrees, each on top of the one before.
- `l`, `r`, the legs: `toe` [x, z], where the ball of the foot stands (at rest [±0.1, 0.1]), or `ankle` [x, y, z] in the air, y from the floor. `yaw` + to its left, `pitch` + heel up, degrees; `knee`: where it points. None of it turns with the body. The same `toe` in two keys keeps the foot there.
- `sits` (a seat comes under it), `down` (sinks to the floor), `wall` (leans back): `true`, in each key.
- `L`, `R`, the arms: `at` [x, y, z] is the **wrist**, seen from `from`:

| `from` | `at` |
|---|---|
| `hips`, `chest`, `head` | metres, turned with that part |
| `shoulder` | in arm lengths, turned with the chest: [0, 0, 1] is straight ahead |
| `leftKnee`, `rightKnee`, `otherHand` | metres, not turned |
| left out | metres from the floor under the body, not turned |

`elbow`, `fingers`, `palm`: the way each points, [x, y, z] of the room, **never turned with the body**: `palm` [0, 0, 1] looks to the front. `curl` 0 flat, 1 fist; or `shape`: `point`, `two`, `thumb`, `spread`. `rest`: `head`, `trunk`, `leg`, `arm`, `hand`, `floor`: the hand goes on where its palm looks until it touches. `behind: true`: behind the back.

A hand out of reach stops short and no check says so: look. To mirror, swap left and right everywhere and turn the sign of each x, turn, lean and `yaw`.

**An arm from a picture:** read where upper arm (`u`) and forearm (`f`) point, each [x, y, z] of length 1, z the depth. Then `from: "shoulder"`, `elbow` = `u`, `at` = 0.53 `u` + 0.47 `f` (y × 1.115 when over 0), and `wrist: {"roll": 0, "bend": [0, 0]}` in place of `fingers` and `palm`, which can push the elbow away; `roll`, up to ±80, turns the palm: + down when the forearm points ahead. On a turned body, `a` = `pelvis`'s turn + 0.65 of `chest`'s: `at` is [x cos a - z sin a, y, x sin a + z cos a].

## Examples

A hand up:

```json
{"pose":{"head":[0,4,8],"R":{"from":"shoulder","at":[-0.4,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}}
```

Sitting:

```json
{"pose":{"hips":[0,-0.38,-0.42],"sits":true,"pelvis":[-6,0,0],"chest":[8,0,-4],"head":[0,4,8],"R":{"from":"shoulder","at":[-0.4,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1},"L":{"from":"leftKnee","at":[0,0.1,-0.14],"rest":"leg","elbow":[1,0,-1],"fingers":[-0.2,0,1],"palm":[0,-1,0]}}}
```

A wave:

```json
{"keys":[{"t":0,"pose":{}},
{"t":0.4,"pose":{"head":[0,0,6],"R":{"from":"shoulder","at":[-0.3,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}},
{"t":0.65,"pose":{"head":[0,0,6],"R":{"from":"shoulder","at":[-0.5,0.3,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}},
{"t":0.9,"pose":{"head":[0,0,6],"R":{"from":"shoulder","at":[-0.3,0.4,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}},
{"t":1.15,"pose":{"head":[0,0,6],"R":{"from":"shoulder","at":[-0.5,0.3,0.3],"elbow":[-1,-1,0],"palm":[0,0,1],"curl":0.1}}},
{"t":1.8,"pose":{}}]}
```
