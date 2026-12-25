# AAA Studio

A Three.js editor for characters, motion, VFX and audio. The interface is in English or Vietnamese (a button on the left rail switches), with a **Training room** to test content in combat. The Studio's inputs are models and data cleared for use.

[Read the docs](docs/README.md) · [Roadmap](docs/roadmap.md) · [Status](docs/overview/current-state.md) · [Agent rules](AGENTS.md) · [Using the Studio as an agent](docs/studio/agents.md)

## Run

With Node 24.14–24.x, run these commands at the root of a fresh clone to open the Studio interface (Windows shown). Check the [required assets](docs/production/assets.md) before you run. A worktree made with `bash tools/studio/worktree.sh add <name>` shares `node_modules` and `apps/node_modules` through links, so skip the install step.

```powershell
npm.cmd ci
npm.cmd --prefix apps ci --ignore-scripts
npm.cmd run dev
```

On macOS, run the same three commands with `npm` ([macOS notes](docs/operations/local.md#on-macos)).

Open the address Vite prints. The path / opens the landing page, whose **Open the Studio** button leads to the project list; /studio opens that list directly, so bookmark it for daily use. On the card **Studio Demo** choose **Open the project** to enter the seven workspaces, or **Assets** to edit its catalog directly. In the Studio, **Project · Studio Demo** at the head of the rail opens the same panel, with **Save the project** and **Close the project**. A link without `?project=studio-demo` stops at the project page. See the [user guide](docs/studio/guide.md) and the [test suite](docs/development/testing.md).

An agent opened in this folder, Claude Code or Codex, has the Studio's tools at once ([MCP](docs/operations/local.md#mcp)). The SQLite asset store and the worker run on their own. See [local setup](docs/operations/local.md) to import, review, export and restore packages. Cloud is on hold.

Choose **Training room** to pick an opponent, change the backdrop and turn the HUD on or off. Press **Enter the fight** to take control. **Esc** or **Leave control** gives back the camera angle and the clip you were watching. **Alt+2** opens the **Character workshop**.

## Find the right place to edit

| Task | Start at |
|---|---|
| Use the Studio from an agent or a script | [Using the Studio as an agent](docs/studio/agents.md) |
| Interface and viewing stage | [apps/studio](apps/studio) |
| API and SQLite store | [apps/api](apps/api) |
| Control through MCP or the worker | [apps/mcp](apps/mcp) and [apps/worker](apps/worker) |
| Runtime, animation, renderer, audio and effects | [packages](packages) |
| Creating and checking assets | [pipelines](pipelines) and [tools](tools) |
| Sample game data and content | [studio-demo](projects/studio-demo) |
| Tests and samples | [tests](tests) |
| Source data, cache and rights | [Data management](docs/operations/data.md) |

Technical version information lives in the contracts and migrations. Use Git to look up old content. Keep only one default version of each document and module.

## Licence

The code of AAA Studio is free software under the [GNU Affero General Public License, version 3](LICENSE) (user, 2026-12-24). You may use, change and share it. Whoever offers a changed Studio over a network must give its users the changed source. This includes the parts that came from the Charakuru kit, by its author's [permission](LICENSES/charakuru.md).

The licence does not cover:

| What | Terms |
|---|---|
| Characters, models, pictures, clips, sound and voices: `public`, the content data in `projects/studio-demo/content`, and the pictures in `docs` | All rights reserved unless a file's own record says otherwise ([rights of the public files](docs/operations/data.md), [voice and foley](LICENSES/foley.md)) |
| Motions of the Motion library: the texts in `packages/animation/shelf`, and the clips made from them | Free for any use without credit: [CC0 1.0](LICENSES/motions.md) (user, 2026-12-25) |
| Third-party code, effects, fonts and icons: `vendor`, `LICENSES` | Each under the licence that lies beside it |
