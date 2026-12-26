# Agents: take a picture

A picture of an item at a frame, and questions to the page itself. The Studio need not run: without one, both ways below start a hidden one of their own and end it. [Start](../agents.md)

## With the tools

`take_picture` with the item, the clip and the frame, or a move and its step. `camera` is `full` (all of it, 20° round from the front), `portrait` (close), `back` (from behind), or close to a part, from where it is seen best: `"left_arm"`, `"right_arm"`, `"left_hand"`, `"right_hand"`, `feet`. `ground` is `light` or `dark`: there is no other colour. The answer says from where the picture was taken.

- With no window open to you it uses a hidden browser and shows the project as it was saved last. With [an open window](window.md) it takes the picture there, and the user sees that place too; `hidden` leaves the window alone.
- The user may not see the picture that you see. `file` is the same picture on their computer: give them that path.
- The first picture without a running Studio takes longest. If the answer says that it was not ready in time, ask once more.
- Some moves bring a dark sky of their own. `shown` says so, and `ground` changes nothing there.
- To find a fault, compare before and after, see up to four sides at once or the form in clay, or stand at a note's place: [which picture shows it](sides.md).
- From above: `camera.from.above` in [an open window](window.md), then the picture without `camera`.
- A picture of a private model does not come. Give the user the link.
- To see how a clip moves, take a picture of [several moments](#several-moments); for a film of it, see [films](film.md).
- An effect only begins at the frame it was placed on: take the picture some frames later.

**Look at the picture before you say how something looks or send it on.**

## Several moments

`frames` in place of `frame`: up to 8 frames of a clip in one picture, each with its number over it. Take them where the movement turns (the start, the strike, the end), not at even steps. An arm or a hand is followed; at the feet the camera stands still.

## Beside the user's reference video

`reference: true` puts the frame of the video that goes with each moment to the right of the stage, by the offset the user set. Use it whenever you make or change a clip after a video, and compare pose by pose: the body's lean, the feet, the hands, the blade.

- `window_state` and every picture say under `reference` whether the clip has a video, and whether it is `open` to you.
- **Only the user opens it**: workspace Animation, panel Reference, **Keep with this clip** and **Agents may see it**. When it is not open, ask them; do not look for the file.
- `moments` in the answer lists the frame of the video beside each frame of the clip; `null` where the video has none.
- The two cameras differ. Judge the pose and the timing by it, not the distance or the angle.

## Without the tools

Any link gives a picture. `--stage` leaves out the panels and everything that lies over the stage:

```bash
node tools/studio/look.mjs '?project=harbour&ws=vfx&item=crane&fx=raise&step=30' --out work/look.png --stage
```

What the link can say is on [Look things up](look-up.md#a-link-for-the-user). It is a hidden, silent browser of its own, never the user's window, and it closes itself.

**In a sandbox,** as Codex has one, Chrome closes as it starts. Ask the user to allow this command outside the sandbox. Without that, `take_picture` answers with the link to the place: give it to the user, and say that you have no picture. The link needs the user's own Studio (`npm run dev`).

## Ask the page something

For what no tool answers, `--run` takes a script that gets the Studio as `studio` and prints what it returns. This one names the commands that have to do with the camera:

```bash
node tools/studio/look.mjs '?project=harbour&ws=animation&item=keeper' --run 'return studio.commands.list().filter((c) => c.id.startsWith("camera.")).map((c) => c.id)'
```

- `studio.commands.list()` names everything the Studio can do, and `studio.commands.run(id, args)` does it.
- All of `studio` is in the [script interface](../../development/studio-hooks.md#window__studio), a long page: read only that heading.
- The browser is thrown away afterwards. Never save the project from it.
