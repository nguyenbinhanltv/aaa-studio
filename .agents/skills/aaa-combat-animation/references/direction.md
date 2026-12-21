# Anime combat choreography · one exchange

## Learn a principle from each source

- [PlatinumGames' animator](https://www.platinumgames.com/official-blog/article/1334) describes combining ballet and dance ideas with input from stunt performers and acrobats. Borrow a rule of balance or rhythm. Create an independent motif for the character.
- [Sucker Punch](https://blog.playstation.com/2020/06/23/ghost-of-tsushima-mastering-the-katana/) found captured strikes could be too fast to react to. Separate player response from enemy warning. Measure when the attack direction first becomes legible, not just when movement begins.
- [Capcom's attack timing lesson](https://game.capcom.com/cfn/sfv/column/131611?lang=en) discusses remaining active and recovery frames. Translate this into the actual action rules of the target game. Do not import fighting-game numbers.

## Diagnose a fast sequence

[Jason de Heras](https://x.com/jasondeheras/status/1362294053841215494) discusses changing cadence and emphasizing a finisher. [Adam Turnbull](https://x.com/animturnbull/status/1116028893125677057) describes a different goal, learning a repeatable pattern from anticipation poses. Choose the intended reading before proposing retiming.

Count distinguishable strokes at 1× without effects. Shuffle silent cuts ending just before each cue, record predicted direction and uncertainty, then reveal the continuation and [compare the trace](visual-loop.md). Compare the first legible preparation with the preceding recovery. Separate visible reversals from authored cue intervals. For an ambiguous pair try changing pose contrast while holding clocks fixed. Preserve a predictable repeating rhythm when it reads well.

When a preparatory pose disappears, [test the sightline](visual-loop.md#is-the-weapon-hidden-or-foreshortened) through the approach as well as on the marked frame. An obscured torso, a short blade projection and an occluded tip call for different revisions.

## Design both sides together

For a proposed new move, use an original motif such as a still upper body over a rotating support step. Block the attacker and receiver together with no effects. Mark input, first visible response, directional cue, active interval, actual contact, receiver reaction, earliest branch and full recovery. Keep authored frames, display timestamps and simulation ticks in separate columns. For a fixed clip preserve established gates.

| Beat | Attacker | Receiver and camera | Test |
|---|---|---|---|
| Load | Pivot under a quiet shoulder | Clear the attacking hand from the torso silhouette | Can someone identify the line with the next frames hidden? |
| Release | Accelerate the blade across the target plane | Keep the target visible at gameplay distance | Does a fast slash still have a clear direction? |
| Contact | Continue the hand into a controlled overshoot | React along the confirmed impulse | Does a miss suppress the reaction? |
| Exit | Brake on the new support foot | Recover or remain in stun according to gameplay | Does the earliest legal follow-up preserve the grip? |

Try two versions with identical contact time. In A reveal the elbow earlier. In B open the blade silhouette earlier. Show randomized silent cuts ending before contact. Ask reviewers to predict direction and intended threat. Record correct answers and uncertainty. For solo review label the result as self-assessment. Do not present it as a player test.

On the receiver timeline compare first legal defensive action to the attacker's next legal hit. Recalculate on late contact, block and miss. Include hitstop and input buffers using actual controller semantics. Test whether a visually continuous chain really connects and whether the intended escape still exists. Repeat from behind, both flanks and near a wall. Restore trails and camera accents only after the clean exchange reads.
