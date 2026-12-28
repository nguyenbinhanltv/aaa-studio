# Agents: when something says no

A refusal is a sentence that says what to do. These need more than the sentence. [Start](../agents.md)

| Answer | Meaning and what to do |
|---|---|
| `look: nothing answers at …` | No Studio runs at the address you gave with `--at` or `STUDIO`. Leave both out: `look.mjs` then starts one for itself |
| `PROJECT_NOT_FOUND` | No such project here. `studio_start` lists them |
| The user lets agents only look | Tell the user what you want to change and where the switch is: panel **Assets**, **Agents**, **May edit**. Then stop until they answer |
| Something was changed again since | The user or another agent changed it after you. Look at it as it is now, and ask before you change it again |
| `No window of the Studio is open to agents` | Tell the user where the switch is ([the window](window.md)), and go on without it: a picture needs none |
| `The user stopped you, or closed this window to agents` | Stop. Say what is done and what is not, and wait for the user |
| `give_motion did nothing. "text.pose.R.at": …` | The words in quotes are the place in your text. Correct that one and send all of the text again |
| `No picture: the user keeps this model to themself` | So it is with every new character. Write and check a motion on `figure`, then give the character the same one and the user the link |
| `UNKNOWN_PICTURE` | The user has not let agents see the picture, or it is a film. Ask them to turn on **Agents may see it** beside it: **Animation**, **Reference** |
| `NO_MOTIONS` | A character that the project's own code draws takes none. Leave the motion on `figure`, and tell the user which characters could have it |
| `UNKNOWN_SET` | Only an entry of `motions` that has `moves` is a set. One motion alone is given as `motion` |
| `HAS_BY_ITSELF` | Every character walks, runs and stands without being given it: play the clip of that name |
| Packages are missing | Ask the user to run `npm --prefix apps ci --ignore-scripts` in the repository and to start your program again |
| `PROJECT_NOT_OPEN_IN_API` (503) | The separate API holds the store without this project. Ask the user to restart it |
| Chrome closes as it starts | A sandbox. See [pictures](pictures.md#without-the-tools) |

On a server:

| Answer | Meaning and what to do |
|---|---|
| `KEY_REFUSED`, `TOKEN_REFUSED` (401) | The person removed you, or the key ended. Ask them to connect you again |
| `CALLS_USED_UP`, `TOO_FAST` (429) | The day's or the minute's calls are used up. Say so, and go on after the time it names |

Every code of the API is on [its own page](../../reference/http-api/refusals.md).
