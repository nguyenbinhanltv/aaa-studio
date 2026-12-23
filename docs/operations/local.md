# AAA Studio local · Windows

Studio Demo saves directly to SQLite and a per-project file store. When the Vite interface runs, the handler on the machine opens the store while it serves a request. If the standalone API is already open on the same store, the interface uses that API. Read and write tasks accept only same-origin requests over loopback. The owner key lives on the server side. MCP is read-only over stdio. The Windows worker verifies bytes and SHA-256.

A fresh install has only studio-demo. Start the interface as the [README](../../README.md) says. This page covers the admin page, MCP, the worker, backup and integration tests.

## Running

You need Node 24.14–24.x (tested with 24.22.3), Git and PowerShell. The integration test also needs the tutien3d game repo (Three r187, dependencies installed) and Chrome. From the worktree root, install only when dependencies are missing:

```powershell
Set-Location -LiteralPath .\apps
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd start
```

The terminal prints the address and the key path of each project, in the form `<AAA_HOME>\sessions\studio-demo\owner.key`. Open [Studio local](http://127.0.0.1:47831), pick the project and paste the contents of that file. The key is regenerated on every start and kept only in the page's memory. Use this only on a trusted personal machine and folder: anyone who can read files under the same Windows account can read both the store and the key. Do not put this folder in Git, a synced drive or a shared folder.

The worker runs in another terminal, in the same folder: `$env:AAA_PROJECT='studio-demo'` then `npm.cmd run worker`, or `node worker/index.ts --once` to take one job and exit. Stop the worker first and the backend second, with Ctrl+C. When the backend restarts, the key changes: restart the client and the worker.

| Variable | Default and role |
|---|---|
| AAA_HOME | `%LOCALAPPDATA%\AAAStudio\local`. Each store has only one writer. Put it outside the repo, on a local drive |
| AAA_PORT | 47831, host fixed at 127.0.0.1 |
| AAA_PROJECT | Required when running MCP or the worker; without it the command stops and asks you to pick a project |
| AAA_PROJECTS | The backend's project list, comma-separated. Defaults to AAA_PROJECT if set, otherwise studio-demo |
| AAA_GAME | The tutien3d repo, by default next to the Studio repo. Used only by the integration test commands |

### On macOS

The same commands run in zsh with plain `npm`: `npm ci`, then `npm --prefix apps ci --ignore-scripts`, from the repo root. `npm run dev` starts the Studio, `npm --prefix apps start` the local API, and `AAA_PROJECT=studio-demo npm --prefix apps run worker` the worker. AAA_HOME defaults to `~/AAAStudio/local`. No folder on its path may be a symlink (UNSAFE_PATH), and `/tmp` and `$TMPDIR` are behind one: name `/private/tmp` or `/private/var` instead. The tests and the gate run with the bash that comes with macOS.

## Working in the store

To test isolation, stop the API, point AAA_HOME at a new test folder, set AAA_PROJECTS to `tutien3d,sandbox-b` and run the API again. The terminal prints a separate key for each project. Set the environment variables back to their defaults after the test.

1. Test in `sandbox-b` with a JSON file such as **sample.json**. Ids use lowercase letters, digits, underscores or hyphens. For a new item, pick base revision 0 and enter the source, rights and evidence. The default is private. Each request is at most 32 MiB, base64 included.
2. Select an asset to see each revision, hash, rights, dependencies and missing files. Add notes per frame. Send the worker a file check and watch its status. Cancelling while it runs waits for a reply or for the 30-second lease to expire. Only pure read tasks are requeued, at most three times.
3. Check and freeze exactly the newest revision. A private revision or one with an outdated dependency is blocked. Read the evidence, approve the content, then approve the release; the release is refused while any file in the package is not marked **May be distributed**. After a change request, both approvals must be given again. Release numbers start at 1, separately for each id. Each bundle has a manifest, per-file rights, two approval IDs and an independent hash in **published.json**.
4. The tutien3d project accepts only opponent template releases that have **body.glb**, **clips.json**, **effects.json** and **cues.json**. The contract is in [motion.json](../../integrations/tutien3d/motion.json). The bundle uses embedded clips, four sockets and six slots, and loads no external URIs. Effect and sound parameters apply only to the existing sweep move. The browser shows the evidence as data; check visuals and motion in the test game.

## Characters (Xưởng nhân vật)

Each project keeps its characters in `<AAA_HOME>\projects\<project>\avatars\` (round A2 of the [plan](../planning/charakuru.md)): one folder `c_xxxxxxxx` per character with its `project.json` (the kit's `charakit` format, so an exported `.charakit` still opens in the Charakuru kit), plus `.trash\` (deleted characters), **settings.json** (the agent and the image mode), **request.json** (the one agent request of the project) and `motions\`. The Studio no longer reads `%APPDATA%\Charakuru`. Since round A9 nothing reads `studio.local.json` either (it named the kit folder for the old VRM workshop): a copy left at the repo root can be deleted. The routes and the SQLite index are described in the [architecture](../architecture/local.md#characters).

- **Where they are served.** `npm run dev` and `npm run preview` answer `/studio-api/v1/projects/<project>/avatars/...` for the projects in `projects/` and in AAA_PROJECTS. When `npm start` in `apps` holds the store, the Vite server forwards these routes to it with the project's owner key, so there is still one writer.
- **The agent.** A request's text ends with `node pipelines/avatar/agent-session.mjs begin <address> <request>`, where the address is the project's routes on the server the screen used, for example `http://127.0.0.1:5173/studio-api/v1/projects/studio-demo/avatars`. Run it from the repo root. If the address is the local API's (port AAA_PORT), the command reads the owner key from `<AAA_HOME>\sessions\<project>\owner.key`; set AAA_HOME the same as the backend.
- **The index.** After each change the server updates the `avatars` and `avatar_versions` tables; the local API also does it for every project when it starts, which covers changes made while the store was held by another process.
- **Backup.** The snapshot (below) holds the index, the finished VRM versions (they are objects) and the character folders `projects\<project>\avatars`. One made before 2026-12-23 has no character folders.

### Copying the kit's old characters

The kit's characters are copied, never moved: each goes through a `.charakit` built in memory from the kit's folder, which is only read. The copy gets a new folder id; the original keeps its own. A character already copied (same `project.json` id) is skipped, so the command can be run again. Stop `npm start` first, or the index is updated at its next start. From the repo root:

```powershell
node pipelines/avatar/import-legacy.mjs --project studio-demo --dry-run c_6omuh0o7 c_qels1j72 c_i34pcif2
node pipelines/avatar/import-legacy.mjs --project studio-demo c_6omuh0o7 c_qels1j72 c_i34pcif2
```

`--from <folder>` names another kit data folder (default `%APPDATA%\Charakuru`). Each line of the output is `{"from":"c_…","to":"c_…","name":"…"}`, or `{"from":"c_…","skipped":"…"}`. The three ids are the user's choice of 2026-12-21: `c_6omuh0o7` (the source of HIYUKI), `c_qels1j72`, and a copy of `c_i34pcif2` (the HIYUKI being rigged, which stays untouched in the kit's folder). The copies do not carry the kit's thumbnails; the source picture stands in until a new thumbnail is set.

## MCP and HTTP

Start the stdio process with `node mcp/index.ts` once the backend is ready. In the configuration below, replace the path with the output of `(Resolve-Path .\mcp\index.ts).Path` in the apps folder, with backslashes changed to forward slashes. Do not copy the key into the configuration.

```json
{
  "mcpServers": {
    "aaa-local": {
      "command": "node",
      "args": ["D:/METAGRIT/aaa-game-threejs/apps/mcp/index.ts"],
      "env": { "AAA_PROJECT": "studio-demo" }
    }
  }
}
```

Eight tools: `studio_capabilities`, `asset_search`, `asset_inspect`, `bundle_validate`, `review_get`, `bundle_resolve`, `request_plan`, `job_status`. They have no right to approve, run a shell, submit, cancel or publish. Set `AAA_HOME` and `AAA_PORT` the same as the backend if you change the defaults.

The HTTP contract is in [server.ts](../../apps/api/server.ts), the client in [client.ts](../../apps/api/client.ts), and a working example in [api.test.ts](../../apps/api/tests/api.test.ts). The prefix is `/studio-api/v1/projects/{project}`, with a separate bearer per project and role. Writes use JSON with a unique `Idempotency-Key`; an identical payload may be resent with the same key. Importing a revision needs `If-Match` in the form `"0"` matching the base. Code 412 means read the head again; for code 409, look at the specific error code. Revoke with POST `releases/{name}/{version}/revoke` and the body `{}`. Rights are checked on install or rollback. HTML builds already delivered and network-independent caches do not receive a later revocation.

## Verification

From the worktree root, with a temporary store (not the real store):

```powershell
$env:AAA_HOME = Join-Path $env:TEMP "aaa-check-$(Get-Date -Format 'yyyyMMdd-HHmmss')\local"
$env:AAA_GAME = 'D:\METAGRIT\tutien3d'
npm.cmd run local:check
npm.cmd run local:verify
```

- `local:check` runs `tsc --noEmit` and the 11 tests in `apps/api/tests` (loopback, isolation, lease, half-finished release, migration, worker recovery, edit in place, backup, repeated save). It takes about 30 seconds.
- `local:verify` creates a new folder `pilot\run-*` next to AAA_HOME. It uses the game's procedural model, exports the tracks per tick, measures the error on reload, and creates two revisions that differ only in sweep color and cue frequency. Only the local-test data the test creates is approved, under the name fixture-test. The test stops the writer before opening the restored copy, then calls tools/assets/local-check.ts in the tutien3d repo: empty cache, rights error, wrong bytes, wrong pin, rollback, replay hits and misses at 30/60/120 FPS, over loopback HTTP and offline files, with headless Chrome muted and external connections blocked. It takes about 30 seconds. Both repos must be at the same contract version.
- The test run folder holds **fixture.json**, **game-check.json**, **pins.json**, `offline.png`, **guardian-1.html**, **guardian-2.html**, **rollback.html**, the Studio store (`studio`), `backup`, `restore` and `game-cache`. The `negative-tests` folder holds deliberately broken files: do not use them as a release source.

In the `apps` folder, the matching commands are `npm.cmd run check`, `npm.cmd test` and `npm.cmd run verify`. `npm.cmd run demo` does the store-building part of verify and stops after the restore step. To open the store of a test run, point AAA_HOME at that run's `studio` folder and run `npm.cmd start`. Do not use a test DB as the real store.

### Installing bundles from the game side

In the tutien3d repo, use the pins from the verify run you chose. `$run` is the full path to that run. The cache and build files stay in the test run, outside the game repo.

```powershell
Set-Location D:\METAGRIT\tutien3d
$source = Join-Path $run 'restore\projects\tutien3d'
$cache = Join-Path $run 'manual-cache'
$pins = Get-Content -Raw -LiteralPath (Join-Path $run 'pins.json') | ConvertFrom-Json
foreach ($pin in $pins) {
  node ./tools/assets/local.ts install $cache $source $pin.name $pin.version $pin.hash
}
node ./tools/assets/local.ts build $cache (Join-Path $run 'manual.html')
node ./tools/assets/local.ts rollback $cache $source
```

The importer checks the published catalog, manifest, schema, hash, usage scope, file set and rig, and loads the model before it changes the lock. The game uses an internal adapter, with no cross-repo imports. The HTML embeds the pinned bytes and does not need the Studio to play. Keep the game's defaults when launching through the original entry.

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

Switch the writer to the restored store only after comparing revision counts, approvals and hashes and running the game. To go back, stop the backend and point AAA_HOME at the old store. If the new store has already been written to, compare the audit first; do not merge two stores yourself. Do not copy the main sqlite file alone while it is open. Migration keeps the pre-upgrade DB on the same drive; the object store must be kept as well. Disk-full errors, missing files, half-finished releases and unknown files are kept for reconciliation, not deleted automatically. A backup on the same machine does not protect against losing the machine.

## Out of scope

The Studio on a server is another program with its own rules: [deployment plan](../planning/deploy.md).

Not included: moving production data into the store (except the characters copied by `import-legacy.mjs`), Blender automation, mocap or GPU, uploads, paid services, multi-user accounts, a standalone release SDK, 3D preview in the admin page, art review. Sound is checked only at the cue configuration level, not by listening. Headless Chrome measurements are results of the test machine. Cloud is on hold.
