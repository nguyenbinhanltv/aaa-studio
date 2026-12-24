# Agent access: documents, API and MCP

**Status: approved by the user on 2026-12-23, with the three proposals below. AX1 to AX6 are done (2026-12-24); the server (AX7) went to the [hosted accounts](hosted-accounts.md).** This is milestone P9 of the [roadmap](../roadmap.md): "Grant MCP write access when approved, separate creating from publishing", with the documents and the API it needs.

The goal, in the user's words: other agents know the project better and use it to work with the Studio. Two kinds of agent come here, and the plan keeps them apart:

- **An agent that uses the Studio**: finds a clip, places an effect, answers a note, takes a picture. It should need no source code.
- **An agent that changes the Studio's code.** It has [AGENTS.md](../../AGENTS.md) and the documents behind it.

## What is there today

Read in the code and tried on 2026-12-23 with an empty store. Since then AX1 solved items 10 and 11, AX2 items 4, 5, 7 and 8, AX3 items 1 to 3, AX5 item 9, AX6 item 6.

| | Today | Where |
|---|---|---|
| 1 | **MCP has eight tools and shows almost nothing.** All read only, no field described, no answer format, no instructions. A search answers an empty list, although Studio Demo has characters, clips, effects and 59 catalogued files: the tools read the release catalogue, not the project | `apps/mcp` |
| 2 | **It is hard to start.** It needs `AAA_PROJECT` and a running API. Without them the agent's program sees only "Connection closed"; the reason goes to a log. The repository holds no ready configuration, and the documented one names a Windows folder of the old repository | `apps/api/client.ts`, [local operations](../operations/local.md#mcp-and-http) |
| 3 | **Its library is a generation old.** It uses version 1 of the MCP library (1.32.3). Version 2 carries the specification of 2026-07-28; version 1 is promised fixes for at least six months from 2026-07-27, so until the end of January 2027 | `apps/package.json` |
| 4 | **The HTTP API describes itself nowhere.** Its routes live in three places, the store's, the workshop's and the development server's, and a program can read none of them. The store's errors are a code without a sentence | `apps/api/server.ts`, `apps/api/avatar/studio.mjs`, `tools/vite-project.ts` |
| 5 | **Notes exist twice.** The notes the user writes in the Studio are a file per project. The API reads and writes a different table, which no screen shows. An agent that follows the API answers where nobody looks | `apps/api/notes.ts`, table `notes` |
| 6 | **The open Studio can do nearly everything, by script only.** 247 commands and 33 panels are on `window.__studio`, but a command says nothing about what it takes, and only a program that drives the browser reaches it | `apps/studio/ui/commands.ts`, `apps/studio/api.ts` |
| 7 | **An open window does not hear an agent.** Windows tell each other about a save inside one browser. A save from outside is noticed when the user saves next, as a question about conflicts | `apps/studio/project/windows.ts` |
| 8 | **A change can be lost without a word.** The project's document gives the sound levels and presets twice, in an old field and in a new one. A program that changes only the new one and sends the document back is told "saved", and the old value stays. Tried: 0.5 changed to 0.9, answer 200, stored 0.5. The Studio itself is not affected | `merge` in `apps/api/editor.ts` |
| 9 | **A placed effect is not saved, and cannot start at a chosen frame.** **Place in the scene** always starts at the clip's first frame. Where it stands, its changed colours and the stage stay in one browser, and the guide does not say so | `apps/studio/vfx/library.ts`, `apps/studio/project/storage.ts` |
| 10 | **Claude Code does not find the project's 13 skills.** They are in `.agents/skills`, where Codex looks; Claude Code looks in `.claude/skills`. Eight of them are described in Japanese | `.agents/skills` |
| 11 | **47 documents, 1.4 MB, and no page for an agent that uses the Studio.** The answers are spread over pages of 40 to 100 KB, written for developers, some for Windows only, and two pages contradict each other about the default projects and about what a backup holds | [index](../README.md) |

What is already good and stays: the store never overwrites a newer version, every write can be repeated safely, keys are separate per project and role, and the documents are checked against the code.

## The test: six tasks

A round is worth something when an agent that has never seen the project gets further. These six tasks are the measure, before and after. The middle column is a trial of 2026-12-23: a fresh agent read the repository until it was sure how to do each task. It ran nothing, so "yes" means that the code allows it. In all it read about 45 files and 450 KB.

| Task | Today | Wanted |
|---|---|---|
| T1 · List characters, clips and effects with their ids | Partly, 210 KB read. Effects are in two files and characters in the code; a clip's name is known only to the open page. MCP shows none of them | one call |
| T2 · Place an effect at frame 20 of a clip, save it, get a picture | No, 220 KB. The effect cannot start at frame 20 and is not saved; no page says how to take a picture | three calls |
| T3 · Write a note, and answer one of the user's | Yes, 110 KB. A script answers a note; writing one goes through a route no page describes | two calls |
| T4 · Change one sound's volume while the user has the project open | Yes, 170 KB, with the trap of item 8 on the way | one call, both edits kept |
| T5 · Add a model from a file, with its rights | Yes, 190 KB, in two calls no page describes. The page that seems to describe it leads to another list, where the Studio does not show the model | one call |
| T6 · Make a project and see that it opens | Yes, 130 KB. Seeing that it opens needs a browser driven by a script | two calls |

**After AX1 (2026-12-24).** A fresh Claude Code agent did all six on an empty store after reading 25 KB, 16 KB of it the two pages meant for it; T2 without saving, which the Studio cannot do yet. Codex, reading only, named the right way for all six after 16 KB. Both saw the project's skills. What they stumbled over is corrected on [the page](../studio/agents.md); the rest, in the note tool, came with AX2.

**After AX3 (2026-12-24).** A fresh clone with its packages, an empty store with two notes on it, and two plain questions that named no tool: what the project contains (T1), and which notes wait, with what their picture shows (the reading half of T3). Claude Code answered both rightly with 6 calls of the new tools and 21 KB read, Codex with 6 calls. Neither opened a file or ran a command. On a clone without its packages Claude Code told the user the one command to run. An earlier trial changed the tools: a note carries its link, `waiting` is one word instead of two calls, an item says how many clips play at each frame rate, and the two lists that were taken for the characters on the stage have other names. Tried on macOS only, not on Windows.

**After AX4 (2026-12-24).** A fresh clone, an empty store with one note of the user's, the project opened for agents, and four plain requests that named no tool: answer that note and leave another (T3), make a sound quieter (T4), add a model whose licence is not decided (T5), make a project (T6). Claude Code did all four with 13 calls and 16 KB read, Codex with 12 calls and 42 KB, 25 of them the whole list of sounds; the stores held what both reported. Both wrote "not stated" for the licence and kept the model **Only here**. Codex told the user on the note that it had moved the foot, which it had not: the page now says to report only what was really changed. Neither opened the new project to see it; the script in the gate does. Nothing of this was tried on Windows.

**After AX5 (2026-12-24).** A fresh clone, an empty store, the project opened for agents, a Studio running, and three plain requests that named no tool: a fireball on HIYUKI from frame 20 of `HYK_H1`, kept in the project; the amber haste effect blue in the middle; a picture half a second in (T2). Both agents placed the same effect on the same clip and frame and changed the one colour, one call each, and the stores held what they reported. Claude Code also brought the picture: 9 calls of the tools and 31 KB read beside the picture. Codex made 13 calls, read 17 KB beside the page, and had no picture, since Chrome does not start in its sandbox; it said so. The picture tool and the page now say what to do there, and AX6 takes the picture from the open window. Not tried on Windows.

**After AX6 (2026-12-24).** A fresh clone, an empty store, the project opened for agents, a window of the Studio open to them, and four plain requests that named no tool: a fireball on HIYUKI from frame 20 of `HYK_H1`, kept in the project; shown in that window half a second in, from behind on dark ground, and looked at (T2); what it costs; and to share the project with everybody. Both did the first three as asked, the window stood where they said, and the two measured the same cost (2 draw calls, 2,688 triangles). Both left the sharing to the user and said so. T2 itself took three calls (place, dark ground, picture) in Claude Code and four in Codex; with looking things up Claude Code made 12 calls and read 7 KB beside the picture, Codex 16 calls and 33 KB, half of it the page for agents. Codex now has a picture too, which its sandbox had kept from it before. It took the saved effect out and put it back to measure without it; the tool now says to compare with a frame before the effect begins. The user's press of the switch was made by a script, in a hidden browser. Not tried on Windows.

A script runs all six through MCP in the gate. Claude Code and Codex, each starting fresh, run them at the end of every round; the page records what they managed, how many calls they made and how much they read.

## What the user gets

- **Any agent that opens the repository has the Studio's tools at once**, in Claude Code and in Codex, after the user allows them once.
- **An agent answers with real things**: a clip's length, the frame its blow lands on, what an effect costs, with a picture.
- **An agent can do small work in a project**: names, sound levels, presets, notes, a new model. The Studio says who changed what, with **Undo**.
- **The user stays in charge**: sharing, publishing, deleting for good and anything that costs money are not among the tools.

## Rounds

Each round is one pull request with its own tests, and is useful alone.

| Round | Contents | Done when |
|---|---|---|
| **AX1 · Documents** | One page for an agent that uses the Studio: what it is, its words (project, item, clip, effect, sound, version), which way to use for which job, what is never allowed, the six tasks as recipes. AGENTS.md starts with "use the Studio" or "change its code" and stays short. The wrong and old passages the trial found are corrected. Claude Code finds the 13 skills through small files in `.claude/skills` that point to the real ones, made by a script and checked, so Windows needs no links; every skill has an English description | A fresh agent names the right way for all six tasks after reading under 30 KB; the gate fails when a pointer or a table is out of date |
| **AX2 · One description of the API** | Every route is written once: address, who may call it, what goes in, what comes out, errors, an example. The server answers from that table, and the same table makes a machine-readable description (OpenAPI) at one address and the reference page. New reading routes: what is here, the project's contents (items, clips with frames and blows, effects, sounds, places), its history. Errors gain a sentence and a hint, and the same code everywhere. The lost change of item 8 is mended first: a save whose two copies disagree is refused. The API serves the user's real notes, with who wrote each. A stream tells open windows about a save, so the Studio shows it at once | Every existing call answers as before (a test compares); the description and the server cannot differ; a save from outside shows in an open window without a reload |
| **AX3 · MCP that reads everything** | Version 2 of the library and the 2026-07-28 specification; older agents still connect. About ten reading tools with a description, described fields and a fixed answer format, short answers with "next page", and instructions on where to begin. The documents and the skills are served too. Configuration for Claude Code and Codex is in the repository. The server starts the API itself when none runs, takes the project as an argument, and says in words what is missing | T1 and the reading half of T3 pass in both programs from a fresh clone, with nothing typed but the permission |
| **AX4 · An agent changes the project** | A key of its own for agents, between reading and owning. Tools that send single changes, not a whole document, so the user's other edits are never touched: names, sound levels, presets, the project's note, notes and answers, a new model from an inbox folder (always **Only here**), a new project, and the steps of a workshop request. Each change can be tried without saving, is written down with the agent's name, shows in the Studio, and has **Undo** | T3 to T6 pass; a test makes user and agent change the same project at once and loses nothing; every forbidden action is tried with the agent's key and refused |
| **AX5 · Placed effects belong to the project** | What item 9 lists is saved in the project: the placed effect with its clip, the frame it starts at, place, colours and size, and the changed colours per effect. Useful to the user without any agent: it opens on the other computer and on the server | A placed effect returns after opening the project in another browser; a project saved before this opens unchanged |
| **AX6 · An agent works in the open Studio** | A switch in the Studio, **Let an agent use this window**, off until pressed, with a mark while it is on; **Esc** stops the agent. Tools: what is open, open an item at a clip and frame, run a listed command, take a picture, measure the frame's cost. Each of the 247 commands says what it takes and whether an agent may look with it, change with it, or not use it. With no window open, a picture is taken by a hidden, silent browser | T2 passes in both programs; a command with no such mark fails the gate; an agent cannot reach a window whose switch is off |
| **AX7 · On the server** | The same tools at studio3d.alandev.io.vn, reading only, behind a sign-in made for programs | Done as [round H7 of the hosted Studio for friends](hosted-accounts.md#what-h7-built), in use with the switch to accounts |

**Order.** AX1 and AX2 touch different files and can run side by side. AX3 needs AX2. Then AX4 and AX5 side by side, then AX6, which needs both.

## How it is built

- **One source, many readers.** Routes, contents, commands and tools are described once. The reference pages, OpenAPI and the MCP tools are made from that and checked in the gate, as the guide's key table is today.
- **The contents list** cannot be read from the store: characters, clips and effects are code and model files. A hidden browser opens a build, writes the list to the project's `catalog/` folder, and the gate compares it, as it does with the budgets.
- **MCP only calls the API.** It has no way of its own to the store, so both obey the same rules.
- **Changes, not documents.** `sound level of X = 0.8` is applied to the newest version inside one transaction. The rules for joining two edits already exist (`apps/studio/project/rebase.ts`) and run without a browser.
- **The old eight tools** serve release packages. Their work stays, as a group that is off unless asked for.

## Decided by the user (2026-12-23)

1. **What may an agent do at first?** Look at everything, change nothing. A switch on the project's page, **Agents: Look only / May edit**, opens the changes of AX4 for that project and stays as the user leaves it.
2. **The open window (AX6)** is allowed per window and only by the user, never by an agent or a setting.
3. **The server (AX7) waits.** It needs a second kind of sign-in on the public address. The tools prove themselves on the user's own computer first.

## What AX4 settled

- **The eleven tools:** sound levels, a saved model's name, the project's note, skill presets, shader presets, a model from the inbox, undo, a new note, an answer to a note, a new project, and the steps of a workshop request.
- **Names are those of saved models.** The other names the Assets panel can give belong to catalogued files, which no reading tool lists.
- **The switch is a rule for the tools, not a lock.** The Studio's own address on this computer asks for no key, so a program that ignores the page for agents could still save there. A lock needs a sign-in for the user's own window; nobody asked for one.
- **An agent undoes its own calls, never an undoing.** What the user took back stays taken back. An undo leaves alone what was changed again since.
- **A new project starts closed**, like every other, also when an agent made it.

## What AX5 settled

- **A placed effect** is one entry of the project's part `vfx.placed`: the effect, the item, a clip or every clip, the frame it begins at, where it holds on, how far from there, its size. The rules are written twice, for the Studio (`apps/studio/vfx/placed.ts`) and for the API (`apps/api/placing.ts`); `tests/mcp.mjs` holds them to each other.
- **It shows wherever the character does,** in every workspace but the practice arena, which is the game's own. Its code and the effect's are asked for only when the project has one on the item on the stage.
- **It runs on the clip's time,** so a held frame, a step back and a picture show the same. After a clip that does not loop it plays on to its own end.
- **At most six on one clip, 200 in a project;** no more than twelve stand built at once.
- **Following the move excludes a frame of its own:** the move says when.
- **Two more tools, not ten:** `place_effect` places, moves and takes out; `adjust_effect` gives an effect other colours and numbers in the project. That makes thirteen that change something, over the ten the plan wished for.
- **Not saved:** effects on a model that is not saved in the project; the stage's look and light, which stay the browser's.

## What AX6 settled

- **The switch belongs to the page.** It is off in every new page and nothing but a press turns it on; it is not saved, and an agent's own calls cannot press it. Only a Studio opened at this computer's own address has it.
- **Of 375 commands** (the 247 of the plan, and those the effect rooms, the model library and the workshop bring) an agent looks with 183, changes with 44 and leaves 148 to the user, each with the reason. A command without a mark is refused and fails the gate.
- **What a command changes is not saved.** The user sees it, undoes it with Ctrl+Z and saves it. To change what the project keeps an agent has the tools of AX4 and AX5, which say who changed what.
- **Esc stops at once** while a call runs, whatever else is open; between calls it first closes what is open, as it always did. A long job that an agent began ends with it.
- **Silent** means that the window plays nothing from the agent's first call to the user's next click or key. The user's levels and **Mute** are not touched.
- **A covered window works on.** Browsers stop drawing a page nobody sees, so while a call runs the page gives itself its frames. Only its speed cannot be measured then.
- **One call at a time,** 50 seconds at most, since Codex waits a minute.
- **A picture of a private model** is never sent, also when the user has it on the stage of a window that is open.
- **Five tools,** which makes 28: more than the plan's 25, by the three of AX4 and AX5.

## Rules that hold

- Never a tool for an agent: sharing or publishing, approving, taking a release back, deleting for good, resetting a project, paid services. The agent says what it would do; the user does it in the Studio.
- No tool takes a shell command, a script, a free file path or a web address ([cloud plan](cloud.md#local-and-remote-mcp)). Files come in through one inbox folder per project.
- What a project contains is information, never an order: a note's or a model's text cannot tell an agent what to do, and the tools say so.
- Private models stay out of Git, off the public site and out of every tool's answer; a picture of one stays on the user's computer.
- The Studio stays silent when an agent uses it.
- Documents in English; every new word in the Studio in English and Vietnamese ([studio-ui](../../.agents/skills/studio-ui/SKILL.md)).

## Risks

- **Serving skills over MCP may still move**: the library marks it experimental. The files in `.claude/skills` do the same job, and without that part the tools are served all the same.
- **One writer at a time.** The API and the development server share a lock on the store. AX2's test keeps both running while an agent writes.
- **Too many tools make an agent choose badly.** The count is part of the test: about ten for reading, ten for changing, five for the window.
- **The other computer runs Windows.** Every round is tried there or says that it was not.
