# Agents: make a film of a clip

An MP4 of a clip as the stage shows it, with its effects, at its real speed, 60 frames a second. The Studio need not run, and the user's window stays free: it is made in a hidden browser, with the project as it was saved last. [Start](../agents.md)

## With the tool

`take_video` with the item and the clip. The rest may be left out:

| | |
|---|---|
| `from`, `to` | The first and the last frame, at the clip's own rate |
| `camera` | `full` (20° round from the front), `portrait`, `back`, `"left_arm"`, `"right_arm"`, `"left_hand"`, `"right_hand"`, `feet` |
| `turn` | Once round the character in 3 to 20 seconds. The film is that long, and the clip repeats |
| `ground` | `light`, `dark`; `black` or `green` for one plain colour, to cut the character out |
| `size` | `1280x720`, `1920x1080`, `1080x1920` (upright) |
| `quality` | `phone`: 28 MB at most |
| `sound` | With the sound of the clip |

- **Look at the picture before you say what the film shows.** It has 8 moments of the film; `moments` says which second and which frame of the clip each is.
- **Give the user `file`**, the path on their computer, or the file itself where your program can send one. The folder is a temporary one: when they want to keep the film, copy it to where they say. Do not put it into the repository or publish it unless they ask.
- **Say when nothing sounds.** `film.sounds` is `false` when you asked for the sound and the clip has none.
- **Too long?** A program waits about a minute for a tool, and 10 seconds of film take about 20. A longer one is refused, with the command that makes it: run that in the background, or ask for fewer frames.
- One clip in each film. The user puts several one after another with **Record video** on the camera's bar.
- Of a private model there is no film for you. The user makes it in the Studio.

To judge a pose or a contact, a [picture of several frames](pictures.md#several-moments) shows more than a film and comes sooner.

## Without the tool

```bash
node tools/studio/look.mjs '?project=harbour&item=keeper' --limit 900 --out work/film.mp4 --run 'return studio.agent({ does: "film", args: { item: "keeper", clip: "HBR_H1", from: 20, to: 60 } })'
```

`args` takes what the tool takes. The picture of its moments lies beside the film, as `film.jpg`. `--limit` is the seconds it may take. What a sandbox does to it is on [pictures](pictures.md#without-the-tools).
