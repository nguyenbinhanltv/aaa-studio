# AAA Studio

A Three.js editor for characters, motion, VFX and audio. The interface is in English or Vietnamese (a button on the left rail switches), with a **Training room** (Phòng tập) to test content in combat. The Studio's inputs are models and data cleared for use.

[Read the docs](docs/README.md) · [Roadmap](docs/roadmap.md) · [Status](docs/overview/current-state.md) · [Agent rules](AGENTS.md)

## Run on Windows

With Node 24.14–24.x, run these commands at the root of a fresh clone to open the Studio interface. Check the [required assets](docs/production/assets.md) before you run. A worktree made with `bash tools/studio/worktree.sh add <tên>` shares `node_modules` and `apps/node_modules` through junctions, so skip the install step.

```powershell
npm.cmd ci
npm.cmd --prefix apps ci --ignore-scripts
npm.cmd run dev
```

On macOS, run the same three commands with `npm` ([macOS notes](docs/operations/local.md#on-macos)).

Open the address Vite prints. The path / opens the landing page, whose **Vào Studio** button leads to the project list; /studio opens that list directly, so bookmark it for daily use. Choose **Studio Demo → Mở dự án** (open project) to enter the seven workspaces. Choose **Tài nguyên** (assets) to edit the local catalog directly. In the editor, open **Dự án → Lưu trên máy** (Project → save locally), then **Đóng dự án** (close project). A link without `?project=studio-demo` stops at the project page; choose **Mở dự án** to continue. See the [user guide](docs/studio/guide.md) and the [test suite](docs/development/testing.md).

The SQLite asset store, the worker and MCP run on their own. See [local setup](docs/operations/local.md) to import, review, export and restore packages. Cloud is on hold.

Choose **Phòng tập** to pick an opponent, change the arena and turn the HUD on or off. Press **Lên sân** (take the field) to take control. **Esc** or **Thoát điều khiển** (exit control) gives back the camera angle and the clip you were watching. **Alt+2** opens Xưởng nhân vật (the character workshop).

## Find the right place to edit

| Task | Start at |
|---|---|
| Interface and viewing stage | [apps/studio](apps/studio) |
| API and SQLite store | [apps/api](apps/api) |
| Control through MCP or the worker | [apps/mcp](apps/mcp) and [apps/worker](apps/worker) |
| Runtime, animation, renderer, audio and effects | [packages](packages) |
| Creating and checking assets | [pipelines](pipelines) and [tools](tools) |
| Sample game data and content | [studio-demo](projects/studio-demo) |
| Contracts for separately connected games | [integrations](integrations) |
| Tests and samples | [tests](tests) |
| Source data, cache and rights | [Data management](docs/operations/data.md) |

Technical version information lives in the contracts and migrations. Use Git to look up old content. Keep only one default version of each document and module.
