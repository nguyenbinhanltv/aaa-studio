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

**This computer.** Opened in this repository, Claude Code and Codex find the connection by themselves; allow it when they ask. For every other folder, run one of these from the repository:

```bash
claude mcp add --scope user aaa-studio -- node "$PWD/apps/mcp/index.mjs"
```

```bash
codex mcp add aaa-studio -- node "$PWD/apps/mcp/index.mjs"
```

**The server.** The page **Programs and keys** of the site shows both commands with its address. The browser opens, you sign in, and you choose the projects and whether the agent may edit.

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
| Looks for files or opens a browser, and knows no `studio_start` | It is not connected. `claude mcp list` or `codex mcp list` shows it; connect, then start a new conversation |
| Says that the Studio does not run | `npm run dev` in the repository; only pictures and the window need it |
| Says that it may only look | Switch on **Agents may edit this project** |
| Shows a picture from the wrong side | Say it with the camera's own name: `full`, `portrait` or `back`. An agent that uses another word gets the usual view, and may not notice |
| Does not find a project | It may be in the other Studio: say "online", or leave it out |
