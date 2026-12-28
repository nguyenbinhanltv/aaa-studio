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
| Needs | This repository on the computer; the Studio running (`npm run dev`) only for your open window and for the links | A sign-in in the browser; Premium to change something |
| Best for | Your daily work | Friends, another computer, away from home |

## Connect once

**This computer.** One command, in the folder of this repository (`git clone` and the two `npm ci` of the [README](../../README.md) come first):

```bash
node tools/studio/connect.mjs
```

It connects Claude Code and Codex, whichever are here, for every folder. It first asks the Studio one question, to see that it answers, then shows each command before it runs it, and ends with the sentence to say. It uses the programs' own `mcp add` and writes no settings file itself.

The connection starts the Node.js that ran the command, by its path, and the command says which one it is. Another `node` on this computer does no harm then, except to an agent opened in this repository (below). Run the command again after you change to another Node.js: it renews its own connection without `--replace`. When the new connection cannot be written, the old one is put back.

| | |
|---|---|
| `--try` | Shows what it would write, and writes nothing |
| `--remove` | Takes back what it added; an entry of another kind stays |
| `--replace` | Also where something of yours would be lost: another entry named `aaa-studio`, or comments in the list of servers in Codex's settings file, which Codex drops whenever it writes that list. Without it the command stops there and says so |

Opened in this repository, both programs find the connection by themselves as well; allow it when they ask. That one starts the first `node` in your PATH, which has to be Node.js 24.14 or newer, below 27, as well: when it is not, the command says so, and which folder to put first in PATH. Claude Code's `mcp list` warns there that the name is defined in two scopes. With the right `node` both start the same server, and there is nothing to do.

**The server.** A friend needs no repository: https://studio3d.alandev.io.vn/agents (in Vietnamese at `/vi/agents`) has the commands and what to say. They install a small package from this repository, with the connection and a page for the agent on how to use it, and download only its folders. With the repository there is a shorter way:

```bash
node tools/studio/connect.mjs --online
```

Either way the browser opens, you sign in, and you choose the projects and whether the agent may edit. `--remove` and `--try` work with `--online` too; what you signed in is listed on the site's page **Programs and keys** until you disconnect it there.

Start a new conversation afterwards: a running one does not see a new connection.

## What to say

One sentence is enough, in any language the agent speaks. Name the project when you have several, and the character, move or frame when you know it. The names in the table are made up: put yours in their place.

| You want | Say |
|---|---|
| To know something | Use AAA Studio: how long is Keeper's Slash, and at which frame does it hit? |
| To see something | Use AAA Studio: show me Keeper at frame 40 of Slash from behind, on a dark ground. |
| What it costs | Use AAA Studio: what does the fireball on Keeper cost in a frame? |
| An effect | Use AAA Studio: put a fireball on Keeper from frame 20 of Slash and save it. |
| Sound | Use AAA Studio: turn the parry clang down to 80%. |
| A motion that is missing | Use AAA Studio: write the motion "yawn with a hand on the chin" for the grey figure, look at it and check it. |
| A project online | Use AAA Studio: send my project Harbour online. |
| The same one again | Use AAA Studio: I changed two sounds in Harbour. Send it again. |
| The online one here | Use AAA Studio: bring my online project Harbour back to this computer. |
| Your notes | Use AAA Studio: which of my notes has nobody answered? Do not answer them yet. |
| To take it back | Undo what you just changed. |

Three things to add when they matter:

- **"Change nothing"** when you only ask.
- **"Try it first and tell me"** to hear what a change would do before it is saved.
- **"In the window I have open"** when it should show you, not only itself.

### A motion that is missing

The Studio writes this request for you, and you paste it to the agent. It names the place, and the page that tells the agent how a motion is written. The buttons are where you miss the motion:

| Where | Button | What the request says |
|---|---|---|
| **Motion library**, when your words match no motion | **Ask an agent to write it** | Your words, for the character on the stage, or for the grey figure when that one takes no motions |
| **Add a motion** in **Animation**, when your words match no motion | **Ask an agent to write it** | The same |
| **Motion library**, tab **Selected motion** (or press `J` there) | **Ask an agent** | Nothing yet: say what you want, or press **Like this, but sitting**, **standing** or **with the other hand**, where that fits the motion. The agent can also show you how the motion is written. A motion from a file has no button, because only its movement is known |
| **Animation**, tab **Reference**, with a picture kept with the clip | **Ask an agent to write this pose** | The pose in the picture. Switch on **Agents may see it** first: the picture then goes to the company that runs the agent's model |

The sentence in the box is yours to change. Close the window without a change and it is forgotten; what you wrote yourself waits there until you copy it. The agent needs **Agents may edit this project** to give the motion to a character. On the server an agent has no pictures, so it cannot look at what it wrote: look yourself. In a project that somebody shared with you these buttons are not there.

## What you switch on yourself

An agent looks from the start and changes nothing until you say so. Both switches are in the Studio, panel **Assets**, **Agents**:

- **Agents may edit this project**: for this project, until you switch it off. Each change is listed there with **Undo**.
- **Let an agent use this window**: for this window, until it closes. **Esc** stops the agent.

**Sending a project online** needs none of the two. It needs both connections, Premium, and for the program "May edit" and all projects on the site's page **Programs and keys**; to send again, the one project is enough. You say yes to it on the site, where you first read what comes. The first time open the agent's link on this computer, in the browser where you use the site: so the Studio here learns which account is yours. The first sending makes a new project online; the one here stays as it is.

**Sending it again** changes only what differs from the last time. The project online has to let agents edit: tick it on the page of the first sending, or switch it on there under **Assets**, **Agents**. The page lists what will change, and where you changed the same thing on both sides, you choose which one stays. One **Undo** online takes it back, except characters and notes.

**Bringing one back** works with any plan, and the program online needs no more than to see the project. Open the agent's link on the computer the project should come to, in the browser where you use the site, and say yes. It becomes a new project there, or goes into the one it came from: then a second page, of that computer, lists what will change, and you choose where you changed the same thing on both sides. That project has to let agents edit. The project online stays as it is.

**What goes,** either way: everything you saved in the project, its models and the characters of the workshop. Notes on frames go only when you ask for that: "send my notes too".

Sharing, publishing, approving, deleting for good and paid services stay yours. An agent says what it would do, and you do it.

## When it does not work

| The agent | Do |
|---|---|
| Looks for files or opens a browser, and knows no `studio_start` | It is not connected. Run `node tools/studio/connect.mjs` again: it says what is there and what is missing. Then start a new conversation |
| Was connected, and is not any more | The repository was moved or deleted. Run the command in its new place, with `--replace` |
| Says that AAA Studio needs Node.js 24.14 or newer, below 27 | Install Node.js 26 and run `node tools/studio/connect.mjs` again with it. Opened in the repository itself, an agent takes the first `node` in your PATH instead: that one has to be right too |
| Says that the Studio does not run | `npm run dev` in the repository; only your open window and the links need it |
| Says that it may only look | Switch on **Agents may edit this project** |
| Speaks of a picture you do not see | Ask for its file: every picture is also a file on this computer |
| Has no picture | Its sandbox may keep a browser from starting. It gives you the link to the place instead; allow the browser when it asks |
| Knows no `receive_project` | The server is not connected, or the program there may not edit or has not all projects: page **Programs and keys** |
| Does not find a project | It may be in the other Studio: say "online", or leave it out |
