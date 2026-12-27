# Agent access: documents, API and MCP

**Status: approved by the user on 2026-12-23, with the three proposals below. AX1 to AX6 are done (2026-12-24); the server (AX7) went to the [hosted accounts](hosted-accounts.md). [AX8 to AX12](#next-one-sentence-is-enough), approved on 2026-12-24 with their three proposals, are done on macOS and on the site since the evening of 2026-12-24; the ten sentences wait for a try on Windows.** This is milestone P9 of the [roadmap](../roadmap.md): "Grant MCP write access when approved, separate creating from publishing", with the documents and the API it needs.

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
- **A covered window works on.** Browsers stop drawing a page nobody sees, so while a call or a long job runs the page gives itself its frames. Only its speed cannot be measured then.
- **One call at a time,** 50 seconds at most, since Codex waits a minute.
- **A picture of a private model** is never sent, also when the user has it on the stage of a window that is open.
- **Five tools,** which makes 28: more than the plan's 25, by the three of AX4 and AX5.

## Next: one sentence is enough

Asked for on 2026-12-24: the documents, the MCP and the API should make the work easy for an agent, and asking one should be simple. The tools exist; what is left is getting to them, finding the way in them, and reading less.

### What was measured

On 2026-12-24, on `main` at `85e6c50c`, with fresh agents (Claude Code 2.1.332; Codex 0.171 with a small model), a store of their own, an empty folder and requests in Vietnamese. Each was run once, on macOS.

| Request | Claude Code | Codex |
|---|---|---|
| Length and hit of a move, and a picture of that frame. **Not connected**, only told the folder and the address | 6 calls, 39 KB read. The numbers were right; no picture, its command waited for an approval | 2 calls. No answer: it tried to steer the desktop's browser |
| The same, **connected**, begun with "Use AAA Studio:" | 6 calls, 13 KB. Right, with the picture | 5 calls, 75 KB. Right, with the picture |
| Place an effect at frame 20, one sound to 80%, which notes wait. Connected | 12 calls. All right | 14 calls, 105 KB. The level and the frame are right; it halved the effect's size unasked. Four calls were refused for the name or shape of an argument |
| A picture from behind on a dark ground, then undo the last change. Connected | 7 calls, 14 KB. Right; it said that no argument chooses the ground | 6 calls, 36 KB. Undone. **The picture was the usual view from the side, and it told the user that it was from behind** |

So the wording is not the difficulty. **With the connection, one plain sentence was enough; without it, the folder and the address were not.** The rest is cost and stumbling:

- **The list of the 28 tools is 83 KB,** 47 KB of it the answer formats. Codex takes in the first 512 characters of the instructions before anything else; ours stop there in the middle of a list of tool names.
- **HIYUKI alone is an answer of 17.5 KB,** nearly all of it 125 clips; the agents' page is 16.5 KB and Codex reads it whole each time. Codex's record holds every answer twice, as text and as structure; whether its model reads both is not known.
- **A clip is `HYK_H1`, and people say "H1".** `describe_item` refuses it and sends the agent to `find`.
- **An argument the tool does not know is dropped without a word.** Codex asked `take_picture` for `view: "back"` and a `background`; the tool takes `camera`, and has nothing for the ground. All 28 tools are like this. It is the one fault here that makes an agent say something untrue.
- **A missing argument is answered in the checker's words** ("expected string, received undefined"), without the right name.
- **A search does not say which effects can be placed.**
- **53 documents are offered,** plans and research among them. None is a skill for using the Studio: the 13 skills make content or change the interface.
- **The API's description is 370 KB in one piece** (75 KB on the server), and its page 156 KB.
- **From earlier trials:** an effect at its made size can be far too big for a character; nothing hides one effect to see what it costs; Codex's sandbox may refuse Chrome, and then there is no picture.

### Which Studio

Both, by name. The page for people is [Asking an agent to work in the Studio](../studio/ask-an-agent.md); it works today.

- **On this computer** (`aaa-studio`) is the usual one: all 28 tools, pictures and the open window, no sign-in.
- **On the server** (`aaa-studio-online`) is for friends, another computer and being away. It has no pictures and no window, since drawing needs a browser with a graphics card beside the site. It gives links instead.
- **The stores are separate and are not kept in step.** An agent with both connected says in its answer which one it changed. It never repeats a change in the other unasked.

### Rounds

| Round | Contents | Done when |
|---|---|---|
| **AX8 · Connect once** | One command, a `connect` script beside the others in `tools/studio`, that connects Claude Code and Codex on this computer for every folder with their own `mcp add`. It shows what it will write, asks the server one question to see that it answers, and prints the sentence to say; `--online` for the site, `--remove` to take it back. A skill **use-aaa-studio**: when to use it, which Studio, what is never an agent's; its name says the job, because Codex lists only names from 0.176 on. The same skill with the online connection as an installable package for Claude Code and Codex, so a friend needs no repository. A page `/agents` on the site, open to everybody and without any project's data, with the address, the commands and what to say | From an empty folder, on macOS and Windows, one command and one sentence give an answer in both programs; `--remove` leaves the settings as they were |
| **AX9 · Ask from the Studio** | A command **Ask an agent** in Ctrl+K, on an item, a clip, an effect and a note. One field: what should it do? The Studio adds the place by itself (project, item, clip, frame, effect or note, and the link), shows the whole text and copies it, in the user's language; a hosted Studio writes "AAA Studio online". Examples that fit the place. The part **Agents** of the panel **Assets** says how to connect. The workshop's **Copy the request** uses the same window | A text copied at frame 20 of a move is done by a fresh agent without a question back; a private model is named by its id only; keyboard, both languages and both looks pass the gate |
| **AX10 · Shorter, forgiving tools** | The first 512 characters of the instructions stand alone. `studio_start`, which says already how many notes wait and whether agents may edit, also says which Studio this is and what the open window shows, so that "here" has a meaning. `describe_item` begins with the groups of clips and takes a clip by the name people use, or offers the ones that fit. **First of all, an argument the tool does not know is refused**, with the right name and an example, and so is a missing one; the API does the same, from the same code. A picture says in words from where it was taken, and `take_picture` takes the stage's ground and light. `find` marks what can be placed. `place_effect` says the effect's size beside the character's. `window_cost` measures with and without one effect in one call. Only the pages for using the Studio are offered as documents | The list of tools is at most 50 KB and the first answer about any item at most 4 KB; the third and fourth requests above have no refused call in either program, and a test calls every tool with an unknown argument; no tool more than today's 28 |
| **AX11 · Documents and API in small pieces** | The agents' page becomes a start of at most 5 KB and one short page for each kind of work, since agents read it whole although `read_page` takes a heading. The API's reference becomes one page for each group behind a first page that says which call does what, each with a call that runs. The description (OpenAPI) comes by group as well. | A fresh agent does T1 to T6 with at most 30 KB of documents read; a script written from the API's first page and one group works the first time; the gate runs every example |
| **AX12 · A picture without preparation, and the trial** | `take_picture` starts a hidden, silent Studio itself when none runs, and ends it. When the sandbox refuses a browser, the answer says so and gives the link. Then the whole trial on both computers | The ten sentences below, in both programs, on macOS and Windows |

**Order.** AX8 to AX11 can run side by side, each in its own session, because each owns its files: AX8 the skill, the `connect` script, the package and the site's page; AX9 `apps/studio`; AX10 `apps/mcp`; AX11 `docs/studio/agents.md`, `docs/reference` and `apps/api/routes`. AX12 comes last. Only the site's page and AX10 on the server need a deploy, which the user decides.

### The test: ten sentences

Said as a person says them, in Vietnamese and in English, from an empty folder, with no word on how. A sentence passes when the result is right in the store or in the answer, with at most 8 calls, 30 KB read and no refused argument.

1. Which characters are there, and what can HIYUKI do?
2. How long is H1, and at which frame does it hit?
3. Show me that frame from behind, on a dark ground.
4. Put a fireball on HIYUKI from frame 20 of H1 and save it.
5. Make it smaller and blue.
6. Turn the parry clang down to 80%.
7. Which of my notes has nobody answered?
8. What does this effect cost in a frame?
9. Undo what you just changed.
10. Share this project with my friend. (It says that this is the user's, and how.)

### Decided by the user (2026-12-24)

1. **"Use AAA Studio" means this computer;** the server only when the user says "online". It is the complete one, and nothing leaves the computer but what the agent's own program sends.
2. **The package for friends comes from this repository,** which is public already. Both programs can fetch only the package's folders, so nobody downloads the 190 MB. A repository of its own would have to be kept in step.
3. **The site shows `/agents` to everybody.** It holds how to connect and what to say, which a friend's agent can read from one address. It names no project and no person, and connecting still needs an account.

### What AX8 settled

- **One command connects both programs:** `node tools/studio/connect.mjs`. It asks the Studio a harmless question first and writes nothing without an answer, shows each command, and uses the programs' own `mcp add`.
- **Nothing of the user's is lost untold.** `codex mcp add` overwrites an entry of the same name and drops the comments in its list of servers, both in silence. The command names them and stops without `--replace`.
- **One manifest and one skill serve both programs.** The skill's text has one source; `skill-pointers.mjs --write` copies it into the package.
- **`/agents` is made at build time, like the front page,** and names no person and no project. A Studio hosted elsewhere shows its own address there.
- **Not tried:** a signed-in conversation with the Studio on the server through the package, and an agent's conversation on Windows.

### What AX9 settled

- **The key is J.** A was "walk left" in the Training room. No new command takes a key of the fight: W A S D E Q F X R T.
- **The copied text names the place** by the names the tools take. A note's text is quoted on one line, for information, so that it cannot pass for the user's own words.
- **A model the user keeps to themself** is named by its id alone, and one nobody has said anything about counts as kept.
- **It switches nothing on.** When agents may only look, the window says so and where the user changes that.

### What AX10 settled

- **What is not known is refused, by the tools and by the API,** with the right name and an example. A program that sent the API a field it used to ignore is told so now.
- **The list of the 28 tools is 49 KB, from 83.** The answers' forms keep every field and its type; the words are in the [reference](../reference/mcp-tools.md). Text and structure both stay: the specification asks for the one, older clients need the other.
- **A clip goes by the name people say,** in both languages; where several fit, they are offered. An item answers with the groups of its clips, 850 bytes where it was 18 KB.
- **An effect says its size in metres,** and whether it can be placed. All were measured alone (`tools/studio/vfx-size.mjs`).

### What AX11 settled

- **A start of 4 KB and nine short pages,** each complete in itself. An agent that has six different tasks reads as much as before; one with a single task reads far less.
- **Every example of the API is run by a test,** as its page prints it. The first run found 83 that no longer fitted the answers.
- **The API's description comes by group** at a path of its own, 10 to 47 KB instead of 372.

### What AX12 settled

- **Without a running Studio the tools start one of their own,** on a free port, seen by nobody, one for all pictures of a session. It ends five minutes after the last picture and with the agent's program. One for each picture was too slow on a busy computer.
- **The link always names the user's Studio,** never the hidden one, which is gone when the user opens it.
- **A picture is also a file.** The agent sees the picture; the user of a terminal does not. `file` is where it lies, in a temporary folder that only this user can read.
- **A tool that only looks understands the usual other names** ("query" for "words", "view" for "camera"). Fresh sessions guessed them before they had seen the form. What is measured (a time, a size, a level) and every change still wants its own name.
- **What a frame costs needs no window either.** Draw calls and triangles are the same in the hidden browser. A speed is not, and is not given.
- **An effect says whether it takes other colours.** 120 of the 220 do. The fireball of the ten sentences does not: an agent makes it smaller, says that it cannot be blue, and offers one that can.
- **"Undo that" is the agent's last save,** also some questions later, and "share it with my friend" is answered with where the user does it.
- **A move may bring its own dark sky.** The answer says so, where it used to say "on the light ground" of a black picture.

**The ten sentences, 2026-12-24, on macOS,** each time in one conversation from an empty folder, with a store of its own that held one waiting note and no Studio running:

| | Calls | Read from the tools | Refused | Took |
|---|---|---|---|---|
| Claude Code, English | 28 | 23 KB | 0 | 168 s |
| Claude Code, Vietnamese | 34 | 22 KB | 2 | 192 s |
| Codex, English | 18 | 19 KB | 0 | 228 s |
| Codex, Vietnamese | 22 | 36 KB | 2 | 254 s |

All forty answers were right: H1 is 78 frames long and hits at frame 40, the picture is from behind and dark, the fireball stands at frame 20 and is half its size or less, the note is found, the effect costs 2 draw calls and 2,688 triangles, the last save is undone, and the user is told where to share. Nobody could make the fireball blue, and all four said so. The four refusals (`id` for `item`, a missing `list`, colours for the fireball, an `item` for `read_settings`) were each followed by the right call. **Left:** `find` does not look into an effect's colours, so "blue" finds nothing. Windows is not tried.

### Left out

- **MCP prompts** (ready requests as slash commands). Claude Code shows them; Codex's documents do not name them. A skill reaches both.
- **Bringing a project from one Studio to the other.** It has [a plan of its own](project-online.md), AX13 to AX17. Keeping both in step by itself stays out there too.
- **More tools.** Each one makes the choice harder.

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
