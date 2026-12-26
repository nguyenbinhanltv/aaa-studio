# Agents: the window the user has open

The user can open one window of the Studio to you: panel **Assets**, **Agents**, **Let an agent use this window**, or that command in Ctrl+K. Only they can. [Start](../agents.md)

While it is on, the top bar says so and names what you do. **Esc** or **Stop** ends it, also in the middle of a call, and it goes off when the window closes or loads again. Then stop, and ask before you go on.

| Tool | What it does there |
|---|---|
| `window_state` | Says where the window is: item, clip and frame, effects, camera, long jobs, and under `unsaved` what the user has not saved yet. With `commands` it finds the Studio's commands by a word (`camera`, `ground`, `loop`) and says what each takes |
| `window_open` | Shows an item at a frame of a clip or a step of a move |
| `window_run` | Runs one command |
| `take_picture` | Brings the picture of a place in one call ([pictures](pictures.md)) |
| `window_cost` | Measures a frame: draw calls, triangles, memory, speed |

- **It is the user's window.** They are looking: take them where the talk is, not on a tour. They may move something between two of your calls, so each answer says where the window is now.
- **A command** is for looking, for changing, or not for you. One that changes something needs **May edit** as well, is not saved, and is undone by the user with Ctrl+Z. To change what the project keeps, use the tools for [effects](effects.md), [settings](settings.md) and [notes](notes.md).
- **What a placed effect costs** is the difference between a frame where it shows and one before it begins. Do not take it out of the project to measure.
- **One call after another.** A call waits for the one before it. If that one is not done after 20 seconds, because a file it needs does not load say, it is stopped and yours goes on.
- The window is silent while you work in it.
- **No window open?** Say where the switch is and go on without it: a picture needs none.
