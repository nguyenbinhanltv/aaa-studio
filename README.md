# AAA Studio

A Three.js editor for characters, motion, VFX and audio. The interface is in English or Vietnamese (a button on the left rail switches). A project with code of its own also gets a **Training room** to test content in combat. The Studio's inputs are models and data cleared for use.

[Read the docs](docs/README.md) · [Roadmap](docs/roadmap.md) · [Status](docs/overview/current-state.md) · [Agent rules](AGENTS.md) · [Using the Studio as an agent](docs/studio/agents.md)

## Run

With Node 24.14–26.x, run these commands at the root of a fresh clone to open the Studio interface (Windows shown). Nothing else has to be downloaded. A worktree made with `bash tools/studio/worktree.sh add <name>` shares `node_modules` and `apps/node_modules` through links, so skip the install step.

```powershell
npm.cmd ci
npm.cmd --prefix apps ci --ignore-scripts
npm.cmd run dev
```

On macOS, run the same three commands with `npm` ([macOS notes](docs/operations/local.md#on-macos)).

Open the address Vite prints. It is the project list, also at /studio. The landing page belongs to the site and has a build of its own ([deployment](docs/planning/deploy.md)). In the card **New project** enter a name and choose **Create an empty project**: it opens with five workspaces, an empty stage and the VFX library with 226 effects and the **Celestial Arts** test room. **Assets** takes your own GLB or VRM. The **Project** button at the head of the rail opens the same panel, with **Save the project** and **Close the project**. The [Quickstart](https://studio3d.alandev.io.vn/docs/start/quickstart) goes through it step by step. See also the [user guide](docs/studio/guide.md) and the [test suite](docs/development/testing.md).

An agent opened in this folder, Claude Code or Codex, has the Studio's tools at once ([MCP](docs/operations/local.md#mcp)). The SQLite asset store and the worker run on their own. See [local setup](docs/operations/local.md) to import, review, export and restore packages. Cloud is on hold.

**Alt+2** opens the **Character workshop**. Three more workspaces, **Skill VFX**, **SFX library** and **Training room**, belong to projects with code of their own under `projects/<id>`. A clone has none: such a package comes from a repository of its own and is put into that folder. Studio Demo, the one on the Studio's site, is private.

## Find the right place to edit

| Task | Start at |
|---|---|
| Use the Studio from an agent or a script | [Using the Studio as an agent](docs/studio/agents.md) |
| Interface and viewing stage | [apps/studio](apps/studio) |
| API and SQLite store | [apps/api](apps/api) |
| Control through MCP or the worker | [apps/mcp](apps/mcp) and [apps/worker](apps/worker) |
| Runtime, animation, renderer, audio and effects | [packages](packages) |
| Creating and checking assets | [pipelines](pipelines) and [tools](tools) |
| A project with code of its own | `projects/<id>`, by the [Project API](docs/architecture/overview.md#project-api) and the [contracts](https://studio3d.alandev.io.vn/docs/contracts/overview) |
| Tests and samples | [tests](tests) |
| Source data, cache and rights | [Data management](docs/operations/data.md) |

Technical version information lives in the contracts and migrations. Use Git to look up old content. Keep only one default version of each document and module.

## Licence

The code of AAA Studio is free software under the [Apache License 2.0](LICENSE) (user, 2026-12-30). You may use, change, share and sell it, as long as the licence text and the [NOTICE](NOTICE) stay with it and changed files say that they were changed. This includes the parts that came from the Charakuru kit, by its author's [permission](LICENSES/charakuru.md). Copies from before that day stay under the GNU Affero General Public License, version 3.

The licence does not cover:

| What | Terms |
|---|---|
| Pictures, clips and characters: the ones of the docs site in `apps/docs/media`, which show the user's own character HIYUKI, and the pictures in `docs` | All rights reserved unless a file's own record in `LICENSES` says otherwise |
| A package in `projects` | Its own terms, in its `catalog/sources.json` ([how](docs/operations/data.md#public-sources)) |
| Motions of the Motion library: the texts in `packages/animation/shelf`, and the clips made from them | Free for any use without credit: [CC0 1.0](LICENSES/motions.md) (user, 2026-12-25) |
| Third-party code, effects, fonts and icons: `vendor`, `LICENSES` | Each under the licence that lies beside it. A build writes the notices of the npm packages in it, and of the code and icons of others, to `assets/licenses.md` |
