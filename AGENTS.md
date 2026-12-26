# Rules for agents working in this folder

## Start here

- **You use the Studio** (look at a character, a clip or an effect, take a picture, answer a note, change a project): read [Using the Studio as an agent](docs/studio/agents.md), then the one short page it names for your work, and nothing else.
- **You write a program that calls it:** read [the API](docs/reference/http-api.md), then the page of the group of calls you need.
- **You change the files of this repository** (code, documents, content): this page, then [the current state](docs/overview/current-state.md), then the skill below that fits. Claude Code lists the same skills through the small files in `.claude/skills`; edit a skill only in `.agents/skills`, then run `node tools/studio/skill-pointers.mjs --write`.

## Character design, animation and effects

For character design, modeling, materials, static LODs and rest-pose model export, use [`$aaa-character-3d`](.agents/skills/aaa-character-3d/SKILL.md). Respect the current stage and user approvals.

For rigging, skinning, facial controls, acting, animation, movesets, transitions and animated export, use [`$aaa-combat-animation`](.agents/skills/aaa-combat-animation/SKILL.md).

For ability effects, weapon trails, impacts, cinematic VFX and effect performance, use [`$aaa-combat-vfx`](.agents/skills/aaa-combat-vfx/SKILL.md). For mixed requests, use each skill only for its assigned work. Preserve approved handoffs.

## Studio interface and front page

For the scene of the site's front page (its chapters, cameras, materials, cuts, pictures on a phone), use [`$landing-3d`](.agents/skills/landing-3d/SKILL.md).

For Studio interface work (panels, commands, keys, wording, `data-*` hooks, accessibility), use [`$studio-ui`](.agents/skills/studio-ui/SKILL.md). The other skills belong to requests from the Character workshop; their request names them.

## Keep the game silent while testing

The user works next to these sessions and must not hear the game.

- **In a browser you can see or that stays open** (a browser pane, Chrome, a preview): mute before you start the game. Press `M` or click the speaker button in the top bar (`#mute`). The setting is saved per origin in localStorage (`vesper_audio_mix_v1`, field `muted`), so each port (`5173`, `5174`, a preview port) needs it once. Check the button shows muted before starting a fight or a cutscene.
- **Playwright tests and capture scripts** (`tests/*.mjs`, `work/kit/*.mjs`): run them headless, as they are. Headless Chrome is started with `--mute-audio`. If you launch a headed browser, pass `args: ["--mute-audio"]`.
- **When you finish**: close every game tab you opened and stop every dev or preview server you started, and say so in your report. A hidden tab keeps playing music.
- Do not change the game's default audio mix or add a mute switch to the code for this.

## Changing shared code

The folder has git with a GitHub remote (`origin`). Edit files directly, commit each change on its own with only your own files, and undo with git. Changes reach `main` only through a GitHub pull request that the user merges (user, 2026-12-21): work on a branch, run the gate, push the branch and open the PR. Never merge into `main` or push `main` yourself.

No model, no source of one, no key and no file of 5 MB or more goes into this repository: it is public, and what was pushed once can be read by anybody. `.gitignore` leaves them out of `git add`; do not force-add them. Run `node tools/test/layout.mjs` before the first push of a branch: it finds one that is staged or committed, and lists the few that are here on purpose. A package keeps its own large models out in the `.gitignore` of its folder and rebuilds them from their pipeline (see `docs/production/assets.md`).

What lies in `projects/` is installed from other repositories and is not part of this one. Studio Demo is private: do not bring its files, models or documents back into this source.

## Where things stand

`docs/overview/current-state.md` records the user's standing decisions, what is shipped, what is still open and how changes are tested. Read it before you change the code, documents or content of this repository, and keep it current when asked to save state. To use the Studio, also to change a project in it, you do not need it.

## Project organization

Start at [docs/README.md](docs/README.md) and [the roadmap](docs/roadmap.md). Each topic has one current home. Update that file in place. Never create a numbered, old, final or copied variant to track edits. Keep history in Git. Preserve compatibility identifiers in public protocols, migration ordering and pinned assets. When removing superseded material, migrate live references and outstanding decisions first. Run `node tools/test/docs.mjs` and `node tools/test/layout.mjs` after changing paths. Keep generated builds and local databases outside tracked source.
