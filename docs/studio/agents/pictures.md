# Agents: take a picture

A picture of an item at a frame, and questions to the page itself. The Studio need not run: both ways start a hidden one then. [Start](../agents.md)

## With the tools

`take_picture` with the item, the clip and the frame, or a move and its step. `camera` is `full` (all of it, 20° round from the front), `portrait` (close), `back` (from behind), or close to a part, from where it is seen best: `"left_arm"`, `"right_arm"`, `"left_hand"`, `"right_hand"`, `feet`. `ground` is `light` or `dark`: there is no other colour.

- With no window open to you it uses a hidden browser and shows the project as it was saved last. With [an open window](window.md) it takes the picture there, and the user sees that place too; `hidden` leaves the window alone.
- The user may not see the picture you see. `file` is its path on their computer: give them that.
- What plays stands still for the picture, and a turning camera stops when you name `camera`. If the user goes elsewhere meanwhile, or begins a note, there is no picture: ask again.
- Not ready in time? Ask once more.
- Some moves bring a dark sky of their own (`shown` says so), and `ground` changes nothing there.
- To find a fault, compare before and after, see four sides or the form in clay, or stand at a note's place: [which picture shows it](sides.md).
- From above: `camera.from.above` in [an open window](window.md), then the picture without `camera`.
- A picture of a private model does not come. Give the user the link.
- To see how a clip moves, take a picture of [several moments](#several-moments); for a film of it, see [films](film.md).

**Look at the picture before you say how something looks or send it on.**

## Several moments

`frames` in place of `frame`: up to 8 frames of a clip in one picture, each with its number over it. Take them where the movement turns (the start, the strike, the end), not at even steps. An arm or a hand is followed; at the feet the camera stands still.

## Beside the user's reference video

`reference: true` puts what the user keeps with the clip beside the stage: of a video the frame that goes with each moment, by the offset the user set; or a **picture**, once, also with `frames` or `round`. The `id` of a picture (`ref-…`) in place of `true` puts that one beside any clip. Use it for a clip made after one, and compare pose by pose: the body's lean, the feet, the hands, the blade.

- `window_state` and every picture say under `reference` whether the clip has one, and whether it is `open` to you.
- **Only the user opens it**: workspace Animation, panel Reference, **Keep with this clip** and **Agents may see it**. If not, ask them; do not look for the file.
- `moments` lists the frame of the video beside each frame of the clip; `null` where it has none. A video does not go with `round`.
- The cameras differ: judge pose and timing by it, not distance or angle.

## Without the tools

Any link gives a picture. `--stage` leaves out the panels and everything that lies over the stage:

```bash
node tools/studio/look.mjs '?project=harbour&ws=vfx&item=crane&fx=raise&step=30' --out work/look.png --stage
```

What the link can say is on [Look things up](look-up.md#a-link-for-the-user). It is a hidden, silent browser of its own, never the user's window, and it closes itself.

**In a sandbox,** as Codex has one, Chrome closes as it starts. Ask the user to allow this command outside the sandbox. Without that, `take_picture` answers with the link to the place: give it to the user (it needs their own Studio, `npm run dev`), and say that you have no picture.

## Ask the page something

For what no tool answers, `--run` takes a script that gets the Studio as `studio` and prints what it returns. This one names the commands that have to do with the camera:

```bash
node tools/studio/look.mjs '?project=harbour&ws=animation&item=keeper' --run 'return studio.commands.list().filter((c) => c.id.startsWith("camera.")).map((c) => c.id)'
```

- `studio.commands.list()` names everything the Studio can do, and `studio.commands.run(id, args)` does it.
- All of `studio` is in the [script interface](../../development/studio-hooks.md#window__studio), a long page: read only that heading.
- The browser is thrown away afterwards. Never save the project from it.
