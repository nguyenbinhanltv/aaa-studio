# Agents: the user's notes

The user writes a note on a frame, with a picture, to ask for a change. To answer or write one the project has to be open to agents ([start](../agents.md)).

## With the tools

- `list_notes` with `waiting` gives those nobody answered, each with the link to its place. `read_note` shows one with the picture the user drew on, and `take_picture` with that `note` its place as it is now ([more](sides.md#the-place-of-a-note)).
  `rings` names what lies under each ring the user drew, from front to back, by the names in the model's file; an empty one is a ring beside the model. `tried` has the values they tried on its materials ([how to use them](models.md#a-look-the-user-tried)). Of a model the user keeps to themself you get neither.
- `answer_note` answers one. The state `working` says that you are at it, `fixed` that it is done and the user should look: write what you changed, in which file. Only the user moves a note to `done`.
- `add_note` writes one on an item, a clip and a frame of it.

The Studio shows both at once, with your program's name.

**Write only what was really changed.** When somebody else did it, or you do not know what it was, say that. A note that needs no change gets `fixed` too, with the reason.

## Without the tools

```bash
node tools/studio-note.mjs list new --project harbour
node tools/studio-note.mjs add keeper "The left foot slides here" --clip idle --frame 30 --project harbour --by agent
```

`node tools/studio-note.mjs set <id> fixed "what changed, in which file" --project harbour --by <your name>` answers one.

With `STUDIO` set the command asks that Studio; without it, it opens the store in `AAA_HOME` itself. It says which one it used.
