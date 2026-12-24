# Asking an agent to work in the Studio

For the person who asks. Connect once, then say **"Use AAA Studio:"** and what you want, in your own words, from any folder. The agent's own page is [Using the Studio as an agent](agents.md); you need not send it.

## This computer or the server

There are two Studios, each with its own projects. A change in one does not show in the other, also when both hold a project of the same name.

| | On this computer | On the server |
|---|---|---|
| Name of the connection | `aaa-studio` | `aaa-studio-online` |
| Say | "Use AAA Studio: …" | "Use AAA Studio online: …" |
| Projects | Those in the store of this computer | Those of your account on the site |
| Look things up, read and answer notes, sound levels, presets, effects on a character | Yes | Yes |
| Take pictures, work in your open window, add a model from a file, the Character workshop | Yes | No, it gives you links |
| Needs | This repository on the computer; the Studio running (`npm run dev`) for pictures and the window only | A sign-in in the browser; Premium to change something |
| Best for | Your daily work | Friends, another computer, away from home |

## Connect once

**This computer.** One command, in the folder of this repository (`git clone` and the two `npm ci` of the [README](../../README.md) come first):

```bash
node tools/studio/connect.mjs
```

It connects Claude Code and Codex, whichever are here, for every folder. It first asks the Studio one question, to see that it answers, then shows each command before it runs it, and ends with the sentence to say. It uses the programs' own `mcp add` and writes no settings file itself.

| | |
|---|---|
| `--try` | Shows what it would write, and writes nothing |
| `--remove` | Takes back what it added; an entry of another kind stays |
| `--replace` | Also where something of yours would be lost: another entry named `aaa-studio`, or comments in the list of servers in Codex's settings file, which Codex drops whenever it writes that list. Without it the command stops there and says so |

Opened in this repository, both programs find the connection by themselves as well; allow it when they ask. Claude Code's `mcp list` then warns there that the name is defined in two scopes: both start the same server, and there is nothing to do.

**The server.** A friend needs no repository: https://studio3d.alandev.io.vn/agents (in Vietnamese at `/vi/agents`) has the commands and what to say. They install a small package from this repository, with the connection and a page for the agent on how to use it, and download only its folders. With the repository there is a shorter way:

```bash
node tools/studio/connect.mjs --online
```

Either way the browser opens, you sign in, and you choose the projects and whether the agent may edit. `--remove` and `--try` work with `--online` too; what you signed in is listed on the site's page **Programs and keys** until you disconnect it there.

Start a new conversation afterwards: a running one does not see a new connection.

## What to say

One sentence is enough. Name the project when you have several, and the character, move or frame when you know it.

| You want | Say | Nói |
|---|---|---|
| To know something | Use AAA Studio: how long is HIYUKI's move H1, and at which frame does it hit? | Dùng AAA Studio: đòn H1 của HIYUKI dài bao lâu, chém trúng ở khung nào? |
| To see something | Use AAA Studio: take a picture of HIYUKI at frame 40 of H1, with the camera behind (`back`). | Dùng AAA Studio: chụp HIYUKI ở khung 40 của đòn H1, camera từ phía sau (`back`). |
| An effect | Use AAA Studio: put a fireball on HIYUKI from frame 20 of H1 and save it. | Dùng AAA Studio: đặt quả cầu lửa lên HIYUKI từ khung 20 của đòn H1 rồi lưu. |
| Sound | Use AAA Studio: turn the parry clang down to 80%. | Dùng AAA Studio: giảm tiếng đỡ đòn (keng) còn 80%. |
| Your notes | Use AAA Studio: which of my notes has nobody answered? Do not answer them yet. | Dùng AAA Studio: ghi chú nào của tôi chưa ai trả lời? Đừng trả lời vội. |
| To take it back | Undo what you just changed. | Hoàn tác thay đổi vừa rồi. |

Three things to add when they matter:

- **"Change nothing"** when you only ask.
- **"Try it first and tell me"** to hear what a change would do before it is saved.
- **"In the window I have open"** when it should show you, not only itself.

## What you switch on yourself

An agent looks from the start and changes nothing until you say so. Both switches are in the Studio, panel **Assets**, **Agents**:

- **Agents may edit this project**: for this project, until you switch it off. Each change is listed there with **Undo**.
- **Let an agent use this window**: for this window, until it closes. **Esc** stops the agent.

Sharing, publishing, approving, deleting for good and paid services stay yours. An agent says what it would do, and you do it.

## When it does not work

| The agent | Do |
|---|---|
| Looks for files or opens a browser, and knows no `studio_start` | It is not connected. Run `node tools/studio/connect.mjs` again: it says what is there and what is missing. Then start a new conversation |
| Was connected, and is not any more | The repository was moved or deleted. Run the command in its new place, with `--replace` |
| Says that the Studio does not run | `npm run dev` in the repository; only pictures and the window need it |
| Says that it may only look | Switch on **Agents may edit this project** |
| Shows a picture from the wrong side | Say it with the camera's own name: `full`, `portrait` or `back`. An agent that uses another word gets the usual view, and may not notice |
| Does not find a project | It may be in the other Studio: say "online", or leave it out |
