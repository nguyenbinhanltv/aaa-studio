# The local store: API, admin page, MCP, worker and backup

Every project saves directly to SQLite and a per-project file store. When the Vite interface runs, the handler on the machine opens the store while it serves a request. If the standalone API is already open on the same store, the interface uses that API. Read and write tasks accept only same-origin requests over loopback. The owner key lives on the server side. MCP, over stdio, only looks until the user lets agents edit a project. The worker verifies bytes and SHA-256.

A fresh install has no project. A package with code of its own is there once its folder lies in `projects/`, which Git leaves out. Start the interface as the [README](../../README.md) says; an agent that uses the Studio starts at [its own page](../studio/agents.md). This page covers the admin page, MCP, the worker and backup. The commands are for PowerShell on Windows; [on macOS](#on-macos) says what differs.

## Running

You need Node 24.14–26.x (tested with 24.22.3, 25.9.0 and 26.0.0), Git and PowerShell. From the worktree root, install only when dependencies are missing:

```powershell
Set-Location -LiteralPath .\apps
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd start
```

The terminal prints the address and the key path of each project, in the form `<AAA_HOME>\sessions\<project>\owner.key`. Open [Studio local](http://127.0.0.1:47831), pick the project and paste the contents of that file. The key is regenerated on every start and kept only in the page's memory. Use this only on a trusted personal machine and folder: anyone who can read files under the same Windows account can read both the store and the key. Do not put this folder in Git, a synced drive or a shared folder.

The worker runs in another terminal, in the same folder: `$env:AAA_PROJECT='<project>'` then `npm.cmd run worker`, or `node worker/index.ts --once` to take one job and exit. Stop the worker first and the backend second, with Ctrl+C. When the backend restarts, the key changes: restart the client and the worker.

| Variable | Default and role |
|---|---|
| AAA_HOME | `%LOCALAPPDATA%\AAAStudio\local`. Each store has only one writer. Put it outside the repo, on a local drive |
| AAA_PORT | 47831, host fixed at 127.0.0.1 |
| AAA_PROJECT | Required when running the worker; without it the command stops and asks you to pick a project. For MCP, the project its tools mean when a call names none |
| AAA_MOTION_PROJECTS | Comma-separated project ids for [Team copies](hosted.md#team-copies). Empty by default. This setting does not add projects or grant access. |
| AAA_PROJECTS | The backend's project list, comma-separated. When set, only these packages and the projects made in the Studio are opened. Defaults to AAA_PROJECT if set, otherwise every installed package and every project made in the Studio ([policy](../architecture/local.md#projects)) |

### On macOS

The same commands run in zsh with plain `npm`: `npm ci`, then `npm --prefix apps ci --ignore-scripts`, from the repo root. `npm run dev` starts the Studio, `npm --prefix apps start` the local API, and `AAA_PROJECT=<project> npm --prefix apps run worker` the worker. `<project>` is the ID of a package, or that of a project made in the Studio, `local-…`, as the address bar has it. AAA_HOME defaults to `~/AAAStudio/local`. No folder on its path may be a symlink (UNSAFE_PATH), and `/tmp` and `$TMPDIR` are behind one: name `/private/tmp` or `/private/var` instead. The tests and the gate run with the bash that comes with macOS. A backup, in the `apps` folder with the backend stopped: `node api/backup.ts check`, then `node api/backup.ts <new folder>`; to restore, `AAA_HOME=<new folder> node api/backup.ts restore <backup>`, then `check` with the same `AAA_HOME`. The rules under [Backup and restore](#backup-and-restore) are the same.

## Working in the store

This is the store of reviewed assets, with its own admin page. It is not the **Assets** panel of the Studio: a model loaded here does not appear on the Studio's stage, and one added in the Studio is not reviewed here. To give a project a model, use **Assets** in the Studio or [the agents' way](../studio/agents/models.md#add-a-model-from-a-file).

To test isolation, stop the API, point AAA_HOME at a new test folder, set AAA_PROJECTS to `sandbox-a,sandbox-b` and run the API again. The terminal prints a separate key for each project. Set the environment variables back to their defaults after the test.

1. Test in `sandbox-b` with a JSON file such as **sample.json**. Ids use lowercase letters, digits, underscores or hyphens. For a new item, pick base revision 0 and enter the source, rights and evidence. The default is private. Each request is at most 32 MiB, base64 included.
2. Select an asset to see each revision, hash, rights, dependencies and missing files. Add notes per frame. Send the worker a file check and watch its status. Cancelling while it runs waits for a reply or for the 30-second lease to expire. Only pure read tasks are requeued, at most three times.
3. Check and freeze exactly the newest revision. A private revision or one with an outdated dependency is blocked. Read the evidence, approve the content, then approve the release; the release is refused while any file in the package is not marked **May be distributed**. After a change request, both approvals must be given again. Release numbers start at 1, separately for each id. Each bundle has a manifest, per-file rights, two approval IDs and an independent hash in **published.json**.

## Characters (Xưởng nhân vật)

Each project keeps its characters in `<AAA_HOME>\projects\<project>\avatars\` (round A2 of the [plan](../planning/charakuru.md)): one folder `c_xxxxxxxx` per character with its `project.json` (the kit's `charakit` format, so an exported `.charakit` still opens in the Charakuru kit), plus `.trash\` (deleted characters), **settings.json** (the agent and the image mode), **request.json** (the one agent request of the project) and `motions\`. The Studio no longer reads `%APPDATA%\Charakuru`. Since round A9 nothing reads `studio.local.json` either (it named the kit folder for the old VRM workshop): a copy left at the repo root can be deleted. The routes and the SQLite index are described in the [architecture](../architecture/local.md#characters).

- **Where they are served.** `npm run dev` and `npm run preview` answer `/studio-api/v1/projects/<project>/avatars/...` for the projects in `projects/` and in AAA_PROJECTS. When `npm start` in `apps` holds the store, the Vite server forwards these routes to it with the project's owner key, so there is still one writer.
- **The agent.** A request's text ends with `node pipelines/avatar/agent-session.mjs begin <address> <request>`, where the address is the project's routes on the server the screen used, for example `http://127.0.0.1:5173/studio-api/v1/projects/<project>/avatars`. Run it from the repo root. If the address is the local API's (port AAA_PORT), the command reads the agent key from `<AAA_HOME>\sessions\<project>\agent.key`; set AAA_HOME the same as the backend.
- **The index.** After each change the server updates the `avatars` and `avatar_versions` tables; the local API also does it for every project when it starts, which covers changes made while the store was held by another process.
- **Backup.** The snapshot (below) holds the index, the finished VRM versions (they are objects) and the character folders `projects\<project>\avatars`. One made before 2026-12-23 has no character folders.

### Copying the kit's old characters

The kit's characters are copied, never moved: each goes through a `.charakit` built in the temporary folder from the kit's folder, which is only read. The copy gets a new folder id; the original keeps its own. A character already copied (same `project.json` id) is skipped, so the command can be run again. Stop `npm start` first, or the index is updated at its next start. From the repo root:

```powershell
node pipelines/avatar/import-legacy.mjs --project <project> --dry-run c_6omuh0o7 c_qels1j72 c_i34pcif2
node pipelines/avatar/import-legacy.mjs --project <project> c_6omuh0o7 c_qels1j72 c_i34pcif2
```

`--from <folder>` names another kit data folder (default `%APPDATA%\Charakuru`). Each line of the output is `{"from":"c_…","to":"c_…","name":"…"}`, or `{"from":"c_…","skipped":"…"}`. The three ids are the user's choice of 2026-12-21: `c_6omuh0o7` (the source of HIYUKI, for Studio Demo), `c_qels1j72`, and a copy of `c_i34pcif2` (the HIYUKI being rigged, which stays untouched in the kit's folder). The copies do not carry the kit's thumbnails; the source picture stands in until a new thumbnail is set.

## MCP

For [Team copies](hosted.md#team-copies), set `AAA_MOTION_PROJECTS` only for the approved project ids. Leave it unset to keep the feature off. When MCP starts the local API, the API inherits the server environment. A separately running API needs the same setting in its own process. Restart it after a change and reopen the project.

An agent opened in the repository has the Studio's tools at once: `.mcp.json` tells Claude Code and `.codex/config.toml` tells Codex to start the server `aaa-studio`. Both ask you once: Claude Code for the server, Codex whether the folder is trusted. Nothing else has to run; the server starts the API itself. What the tools are: [MCP tools](../reference/mcp-tools.md).

For every other folder of this computer, run `node tools/studio/connect.mjs` once: it connects Claude Code and Codex with their own `mcp add`, and `--remove` takes that back ([what it does](../studio/ask-an-agent.md#connect-once)). The connection names the Node.js that ran the command by its path; the ones of the repository say `node`, the first in PATH. The local entry records `AAA_HOME`, `AAA_PORT`, `AAA_PROJECT`, `AAA_PROJECTS`, `AAA_MOTION_PROJECTS` and `STUDIO` when set. Run the command again after changing them.

For another program, give it this command, with the full path of the repository in place of `<repository>` (forward slashes on Windows too):

```json
{ "mcpServers": { "aaa-studio": { "command": "node", "args": ["<repository>/apps/mcp/index.mjs"] } } }
```

- `--project <id>` after the path names the project the tools mean when a call names none; `AAA_PROJECT` does the same. With neither, the local server chooses the sole installed package or, failing that, the only available project. If `studio_start` gives no default, pass `project` with each call.
- **The tools only look** until you allow more, project by project: panel **Assets**, **Agents**, **May edit** ([guide](../studio/guide.md)). What an agent changed is listed there with **Undo**.
- **A window of the Studio** opens to agents with **Let an agent use this window**, in the same place, until you press **Esc** or close it. The tools look for it at `STUDIO`.
- `--packages` adds the eight tools for release packages.
- With a store or a port of your own, give the server the same `AAA_HOME` and `AAA_PORT` as the Studio. `STUDIO` is the address its links begin with, when that is not `http://127.0.0.1:5173`. Never copy a key into a configuration.
- **It says that packages are missing:** run `npm --prefix apps ci --ignore-scripts` in the repository and start the program again.
- **A backup says `WRITER_BUSY`** while an agent is connected: its server holds the store through the API for up to five minutes after the last call, and for as long as a project is on its way online. Close the agent's program first.
- **A project sent online** goes on only while the agent's program is open and the computer is awake; else with the next use of the Studio. Which account is yours stands in `<AAA_HOME>/online.json`; `node tools/studio/connect.mjs --online --remove` forgets it.

## HTTP

Every call is in [the reference of the API](../reference/http-api.md), the server is [server.ts](../../apps/api/server.ts), the client [client.ts](../../apps/api/client.ts), and a working example in [api.test.ts](../../apps/api/tests/api.test.ts). The prefix is `/studio-api/v1/projects/{project}`, with a separate bearer per project and role. Writes use JSON with a unique `Idempotency-Key`; an identical payload may be resent with the same key. Importing a revision needs `If-Match` in the form `"0"` matching the base. Code 412 means read the head again; for code 409, look at the specific error code. Revoke with POST `releases/{name}/{version}/revoke` and the body `{}`. Rights are checked on install or rollback. HTML builds already delivered and network-independent caches do not receive a later revocation.

## Verification

From the worktree root, with a temporary store (not the real store):

```powershell
$env:AAA_HOME = Join-Path $env:TEMP "aaa-check-$(Get-Date -Format 'yyyyMMdd-HHmmss')\local"
npm.cmd run local:check
```

`local:check` runs `tsc --noEmit` and the tests in `apps/api/tests` (loopback, isolation, lease, half-finished release, migration, worker recovery, edit in place, backup, repeated save). It takes about 30 seconds.

In the `apps` folder, the matching commands are `npm.cmd run check` and `npm.cmd test`. Do not use a test DB as the real store.

### Backup and restore

Run this in the `apps` folder. Stop the worker and the backend. Point AAA_HOME at the store to back up. Choose a new destination folder, on another drive if you have one.

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "D:\AAAStudioBackups\$stamp"
node api/backup.ts check
node api/backup.ts $backup
$env:AAA_HOME = Join-Path $env:LOCALAPPDATA "AAAStudio\restore-$stamp"
node api/backup.ts restore $backup
node api/backup.ts check
```

- `check` reports free space, WAL, the last backup, overdue jobs, missing files, unreferenced blobs, the record count per table and the file count. The two `check` runs before and after restoring must give the same record counts.
- The snapshot includes SQLite, objects (with the finished VRM versions of the characters), manifests, and the demo's notes and images; and the character folders in `projects\<project>\avatars`. It does not contain session keys.
- Restore only into a folder that does not exist yet: an existing destination is refused with `NEW_LOCAL_DIRECTORY_REQUIRED`.

Switch the writer to the restored store only after comparing revision counts, approvals and hashes and opening a project in it. To go back, stop the backend and point AAA_HOME at the old store. If the new store has already been written to, compare the audit first; do not merge two stores yourself. Do not copy the main sqlite file alone while it is open. Migration keeps the pre-upgrade DB on the same drive; the object store must be kept as well. Disk-full errors, missing files, half-finished releases and unknown files are kept for reconciliation, not deleted automatically. A backup on the same machine does not protect against losing the machine.

## Out of scope

The Studio on a server is another program with its own rules: [deployment plan](../planning/deploy.md).

Not included: moving production data into the store (except the characters copied by `import-legacy.mjs`), Blender automation, mocap or GPU, uploads, paid services, multi-user accounts, a standalone release SDK, 3D preview in the admin page, art review. Sound is checked only at the cue configuration level, not by listening. Headless Chrome measurements are results of the test machine. Cloud is on hold.
