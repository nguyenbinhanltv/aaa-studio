# Agents: sound levels, names and presets

Single values that a project keeps. The project has to be open to agents ([start](../agents.md), which also says how to try a change and take it back).

| To change | Tool |
|---|---|
| How loud a sound is | `set_sound_levels` with the sound and its level: 1 is as made, 0.8 is 80%, 0 is silent |
| The name of a saved model | `rename_model` |
| The project's one note | `edit_project_note` adds to it, or replaces a passage |
| The look of one move: speed, layers, colours | `save_preset`, kind `skill` |
| Held shader values | `save_preset`, kind `shader` |
| An effect on a character, or an effect's colours | [Effects](effects.md) |
| A sound on a frame of a clip | [Sounds](sounds.md) |

- `find` with a word such as `clang` gives the sounds. Only one with a `level` has a volume to change. When several fit, choose by the name, and ask when it does not decide.
- `read_settings` shows everything as it is now, a preset too when you name it. Begin a new preset from one that is there: only the open Studio knows the keys inside.
- `leftOut` beside a preset says how many of its values are held on a model the user keeps to themself, or do not say on which. They are not told, so save what you make of it under a new name: under the same one they are lost.
- The user may work in the project meanwhile. Neither change is lost.
- Tell the user the value before and after; the answer of each tool has both.
- What the user wrote on a frame is not the project's note: see [notes](notes.md).
