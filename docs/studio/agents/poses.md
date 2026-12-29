# Agents: write a motion

[Start](../agents.md)

1. Use `find` in `motions`. If found, go to 4. Else `read_settings` on the closest `motion` (`akimbo-1`: hands on hips).
2. `give_motion` to `figure` with a `name` and `text`.
3. `take_picture` with `round: [0, 90, 180]` or several `frames`, then `check_motion`. Keep the clip by sending new `text` with `motion: "own-…"`. After three tries at one fault, stop and report it.
4. `give_motion` to a workshop character or saved VRM with `motion` alone. For `moves`, `set` plays all three attacks. Each also has a clip.

**Never a sexual pose. Never poses in bulk from a gallery.** Use only a user-supplied picture, with its id as `reference` in `take_picture`.

## The form

`{"pose": {…}}` holds and breathes. `{"keys": [{"t": 0, "pose": {…}}, …]}` moves from 0 s at 60 fps (at most 80 keys and 30 s). Add `"loop": true`, its last pose the first again, or `"goes": [x, z]`, how far on the last one stands. **Omitted parts reset to standing at each key.**

Metres scale with leg length. For a leg of 0.767 m, hips 0.87 high, chest 1.06, shoulders 1.25 at x ±0.14, head 1.36, crown 1.55, arm 0.47. +x is its left (your right facing it), +y up, +z forward.

- `hips` [x, y, z]: how far from where they stand.
- `pelvis`, `chest`, `head` add [bow forward, turn left, lean right] in degrees, in order.
- Legs `l`, `r` use `toe` [x, z] at the ball of the foot (standing `l` [0.1, 0.15], `r` [-0.12, 0.06]) or raised `ankle` [x, height above floor, z]. Positive `yaw` turns left, `pitch` lifts the heel (degrees). `knee` gives direction. Use room axes. Repeat `toe` to plant.
- Set `sits` (seat), `down` (floor) or `wall` (lean back) to `true` per key.
- For arms `L`, `R`, `at` [x, y, z] locates the **wrist** relative to `from`.
  - `hips`, `chest`, `head` use metres in that part's axes.
  - `shoulder` uses arm lengths in chest axes. [0, 0, 1] points ahead.
  - `leftKnee`, `rightKnee`, `otherHand` or the floor below (default) use metres in room axes.

`elbow`, `fingers`, `palm` point along [x, y, z] in **room axes**. `palm` [0, 0, 1] faces forward. Use `curl` from 0 (flat) to 1 (fist) or `shape`: `point`, `two`, `thumb`, `spread`, `grip`. `rest`: `head`, `trunk`, `leg`, `arm`, `hand`, `floor`: the hand moves palm-first to contact. `behind: true` reaches behind. `"near"`, `from: "hips"`: z from what is worn there.

Unreachable hands stop short silently. Mirror by swapping sides and negating x, turn, lean and `yaw`.

For a **sword**, put `"sword": "right"` or `"left"` beside `pose` or `keys` with `shape: "grip"` on that arm. For orthogonal unit vectors `B` (blade) and `E` (edge), `fingers` = 0.41 `B` + 0.91 `E`, `palm` = `B` × `E` in the right hand, `E` × `B` in the left. Add `"hit": true` to the impact key.

For an **arm from a picture**, use upper arm and forearm unit vectors `u`, `f` [x, y, depth]. Set `from: "shoulder"`, `elbow` = `u`, `at` = 0.53 `u` + 0.47 `f` (y × 1.115 when over 0). In `wrist: {"roll": 0, "bend": [0, 0]}`, `roll`, up to ±80° (+ palm down if pointing forward). `bend` is [up, forward] in degrees. For `a` = `pelvis`'s turn + 0.65 of `chest`'s, `at` is [x cos a - z sin a, y, x sin a + z cos a].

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
