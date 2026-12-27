# Agents: put an effect on a character

An effect of the library on an item, from a frame of a clip on, and its colours, size and speed. The project has to be open to agents ([start](../agents.md)).

## With the tools

1. `find` gives the effect and `describe_item` the clip, with its frames and the ones blows land on. Only an effect marked `placeable` can be placed.
2. `place_effect` with the effect, the item, the clip and the frame it begins at. It holds on to the hand with the weapon unless you say another `place`. It is saved with the project, so the user sees it at once and on every computer that has the project. The answer has the link to that frame, and says how large the effect is in metres beside the character.
3. `take_picture` some frames later ([pictures](pictures.md)).

- To move one or take it out, give `place_effect` its id as `placed`; `read_settings` lists what is placed.
- `adjust_effect` gives an effect other colours, another size or speed, wherever the project shows it.
- At most six effects play on one clip.
- Every project has the library, also one made in the Studio. There the item is a saved model (`model:<id>`) or a finished character (`avatar:<id>`), and `describe_item` does not know its clips: take the clip's name and frame from the user or from `window_state` (with `commands` "clip.play" it lists them), and write the name exactly. It has the base motions, at 60 frames a second: `stand-1`, `ease-1`, `walk-1`, `back-1`, `jog-1`, `run-1`, `tired-1` and `proud-1`.
- An effect is as large as it was made. Give another `scale` only when the user asked for a size; tell them how large it is.

## What to look for in the picture

- **Nothing there:** many effects show nothing in their first half second or fly in from outside the view (`ice-shard` is empty at frame 30 and full at frame 90). Try a later frame.
- **The character is hidden:** say so, and offer a smaller `scale`. At 1 `fireball` hides a person's head and shoulders.

## Try one without saving

In a hidden browser. Here the effect begins at frame 20 of a clip of 60 frames a second and is seen 30 frames later:

```bash
node tools/studio/look.mjs '?project=harbour&ws=library&item=keeper&clip=HBR_BELL&t=0.3333' --out work/effect.png --stage --run '
  while (!studio.vfx.library()) await new Promise((done) => setTimeout(done, 100))
  const library = studio.vfx.library()
  await library.pick("fireball")
  await library.place({ kind: "socket", offset: [0, 0, 0], scale: 0.5 })
  studio.timeline.seek(50 / 60)
  await new Promise((done) => setTimeout(done, 500))
  return library.placed()'
```

- `kind` is where it holds on: `pos` (where the character stands), `socket` (a hand or grip, `bone` names another), `tip` and `hilt` (a sword), `clip` (follows the move).
- `draws` in the answer counts what is drawn at that moment.
