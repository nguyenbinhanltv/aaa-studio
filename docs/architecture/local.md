# AAA Studio local architecture

The Studio stores project data in SQLite and a file store on the machine. It needs no Docker, database server, cloud account or Internet. Running, backup and restore: [AAA Studio local](../operations/local.md). Data ownership: [data](../operations/data.md). The Studio as a whole: [architecture](overview.md). Cloud: [postponed](../planning/cloud.md).

## Processes and writers

```mermaid
flowchart LR
  UI[Studio in the browser] -->|/__studio/projects/.../editor| Vite[Plugin Vite]
  UI -->|/studio-api/v1/projects/.../avatars| Vite
  Agent[Agent CLI] -->|the address in the request| Vite
  Vite --> Editor[editor.ts]
  Vite --> Avatars[avatar/studio.mjs]
  Avatars -->|when the backend holds the write lock| API
  Avatars --> Store
  Console[Admin page] -->|loopback, owner key| API[server.ts]
  MCP[MCP stdio] -->|loopback, read key| API
  W[Worker] -->|loopback, worker key| API
  Editor -->|when the backend holds the write lock| API
  Editor --> Store
  API --> Store[(Store: SQLite and file store)]
  Store --> R[Release folder]
  R --> I[Game importer]
```

In the diagram: the Studio in the browser calls the Vite plugin, for the working document and for the characters; the agent CLI calls back the address its request names; the admin page uses the owner key, MCP the read key and the worker the worker key, all over loopback; the editor and the character routes go through the API when the backend holds the write lock; the Store (SQLite and the file store) writes the release folder, which the game's importer reads.

| Component | File | Role |
|---|---|---|
| Project registry | `apps/api/registry.ts` | The one list of projects and the one policy ([Projects](#projects)). Vite, the API, the avatar routes, MCP, the worker and the command line all ask it |
| Store | `apps/api/db.ts` | Opens `studio.sqlite`, runs migrations, reads and writes the file store. Every write goes through here |
| HTTP backend | `apps/api/server.ts` | Listens on `127.0.0.1`, port `AAA_PORT` (default 47831). Serves the API and the admin page |
| Editor | `apps/api/editor.ts` | Working documents of local and installed projects. The `tools/vite-project.ts` plugin calls it in dev and preview |
| Characters | `apps/api/avatar/studio.mjs`, `apps/api/avatars.ts` | The character workshop's routes for each project and their SQLite index ([Characters](#characters)). The `tools/vite-avatars.ts` plugin and `server.ts` mount them |
| Node client | `apps/api/client.ts` | HTTP client with a session key, used by MCP, the worker and the editor |
| MCP | `apps/mcp/index.ts` | Eight read-only tools over stdio |
| Worker | `apps/worker/index.ts` | Takes file-check jobs, sends reports |
| Backup | `apps/api/backup.ts` | Snapshot, check, restore. Works while the server is stopped |

**One writer per data folder.** The Store holds an exclusive transaction on `writer.lock`. A second process that opens the same folder gets `WRITER_BUSY`. When the backend is not running, the Vite plugin opens the Store itself for each editor request. When the backend is running, the editor forwards requests to the backend with the owner key. MCP and the worker never open SQLite: they only call HTTP.

## Projects

One registry, `apps/api/registry.ts`, decides which projects exist and which a process may open. It has no dependency beyond Node, so the Vite config bundles it and a clone without `apps/node_modules` still builds. Its users: `tools/project-packages.ts` (Vite: build inputs, optional plugins, `studioRegistry()`), `tools/vite-project.ts` (editor and decision routes), `tools/project-scope.ts` (notes, QA, VFX jobs, asset budgets), `tools/vite-avatars.ts` and `apps/api/avatar/studio.mjs` (characters), `apps/api/packages.ts` and `server.ts` (the API's sessions), `apps/api/client.ts` (MCP and the worker) and `tools/project-cli.mjs` (command-line tools).

| Status | What it is | Opened |
|---|---|---|
| installed | `projects/<id>/project.json` with `"integration": "studio/index.ts"`: trusted code checked into the repository | Yes, unless the allow list leaves it out. Has a working document |
| local | A project made in this editor: `local-<uuid>`, a row of `editor_projects` in `AAA_HOME` | Yes. Data only; has a working document |
| listed | An id the owner names in `AAA_PROJECTS` that is neither of the above (a game profile such as `tutien3d`, a character store) | Yes, data only: catalog API and characters, no working document (`NOT_EDITABLE` in Vite, `FORBIDDEN` in the API) |
| not authorized | An installed package the allow list leaves out | No: `403 PROJECT_NOT_AUTHORIZED` on every route |
| unsupported | `project.json` without an integration | No: `404 PROJECT_UNSUPPORTED` on every route, unless listed |
| invalid | A manifest that claims an integration but breaks a rule; two packages with `"legacy": true` | No: `422 PROJECT_INVALID`; a build stops on it |
| missing, bad id | No such project; an id that is not `[a-z0-9][a-z0-9_-]{0,63}` | No: `404 PROJECT_NOT_FOUND`, `400 BAD_PROJECT_ID` |

**Policy.** With no `AAA_PROJECTS` (or `AAA_PROJECT`), every installed package and every local project is opened. When it is set, it is the owner's allow list: only the packages it names, the data-only ids it names, and the local projects (made by the owner through the create capability). Nothing is authorized because a folder appeared in `projects/` or `AAA_HOME`; no module is ever loaded from `AAA_HOME`. The API opens sessions for exactly the projects the Vite routes accept (`backendProjects`), so an installed package works the same with the API off, on with its default, and on with an allow list. When the API holds the Store but has no session for an authorized project (started with another `AAA_PROJECTS`), the editor and character routes answer `503 PROJECT_NOT_OPEN_IN_API` instead of writing around the one writer.

**The manifest.** `projects/<id>/project.json`, checked by `parseManifest`; an unknown field is an error, so a typo does not silently drop a service:

| Field | Rule |
|---|---|
| `id`, `name` | The folder's name; a text of 1 to 80 characters |
| `integration` | `"studio/index.ts"`, which must exist. Without it the folder is unsupported |
| `entry` | Optional. `"/projects/<id>/index.html"` when the package ships its own page; left out, the Studio supplies a page at that URL (`studioPage()` in `tools/project-packages.ts`: in the build and on the dev server, nothing written into the package) |
| `front` | Optional, at most one package: an HTML page of the package (not `index.html`) served at `/` alone, in dev, preview and build. `/studio` stays the project list, and any query at `/` works as without it. The page belongs to the project, so it imports nothing from `apps/`; where it writes `<!-- studio front -->` the Studio links its tokens and wires every `[data-page-theme]` button (`tools/project-packages.ts`). Without such a package, and in the standalone editor, `/` is the project list. Studio Demo's is the [landing page](../planning/landing.md) |
| `capabilities` | Optional, default none: `vfx-library` (the reference effects of 00GameDevs and Eteru and the material samples, SHA-256 and licence checked, and their thumbnails), `vfx-jobs` (`/__studio/vfx`), `asset-budgets` (`/__studio/assets`; needs `catalog/sources.json` and `catalog/budgets.json`), `practice` (a Phòng tập: `capture`, `probe`, `trace`), `avatar`, `audio` |
| `legacy` | `true` for at most one package: old URLs without a project (`/__studio/notes`, `?qa`, `?teamQA`) and old command lines without `--project` mean it |
| `lightItem`, `storage`, `catalog` | An item id; `"local"`; a JSON file inside the package |
| `qa.golden` | The items `tools/studio/golden.mjs` films, so the tool names no project content |

**Optional services follow capabilities.** `vite.config.ts` starts the VFX library plugin, its thumbnails, the VFX jobs and the asset budgets only when an installed package declares the capability. Without `vfx-library` the two virtual catalogues are empty and nothing under `vendor/` is read, so a project without VFX builds on a machine without `vendor/`; with it, a missing manifest or a wrong SHA-256 stops the build as before. Notes and QA (Studio's own) open for installed and local projects.

**Routes.** `GET /__studio/projects/<id>` answers the decision (`{id, status, kind, editable, capabilities, code, message}`); `GET /__studio/registry` lists every project known here with its decision; `GET /__studio/projects` still lists only the local projects (`[{id, name}]`). The API's `capabilities` adds `kind`, `editable` and `features` (the declared capabilities).

**Command line.** `tools/project-cli.mjs` `cliProject()` takes `--project <id>` or `AAA_PROJECT`, checks it with the same registry and the capabilities a tool needs, and gives write paths under `work/<id>/`. There is no hidden default project. Tools written before projects keep one documented fallback, the legacy package, and say on stderr which project they took: `tools/capture.mjs`, `tools/probe.mjs`, `tools/trace.mjs` (need `practice`), `tools/studio/golden.mjs`, `tools/studio/manifest.mjs` (and the catalog tools through `tools/studio/selected-package.mjs`), `tools/studio-note.mjs` (also local projects). MCP and the worker have no fallback: `AAA_PROJECT` is required.

Tests: `apps/api/tests/registry.test.ts` (manifest rules, every status, the policy) and `tests/project-registry.mjs` (two non-legacy packages, a manifest-only folder, a wrong id and an excluded package through the Vite editor, character, notes and VFX routes with the API off, on by default and on with allow lists; open, save and reopen per project; a full build of a tree without `vendor/` and with a package without its own page; the VFX library's checks).

## Store

- **Data root.** `AAA_HOME`, default `%LOCALAPPDATA%\AAAStudio\local`. The Store refuses a root inside the repo or on a UNC network path.
- **Connection.** `foreign_keys=ON`, `journal_mode=WAL`, `synchronous=FULL`, `busy_timeout=2500`. The Store checks FK and WAL again after turning them on. Each write transaction opens with `BEGIN IMMEDIATE`. A lock wait timeout returns `BUSY` (409, with `retryable`).
- **Migrations.** Seven files, `001-catalog.sql`, `002-release.sql`, `003-jobs.sql`, `004-requests.sql`, `005-avatars.sql`, `006-avatar-current.sql`, `007-editor-projects.sql`, each in one transaction. `schema_migrations` stores a checksum after normalizing line endings. The Store refuses an edited migration (`MIGRATION_CHANGED`), a schema newer than the code (`NEWER_SCHEMA`) or a missing step (`MIGRATION_GAP`). Before upgrading an old store, the Store copies the DB to `before-v<N>-<uuid>.sqlite` with `VACUUM INTO`.
- **Files.** Every path goes through `guardPath`: it refuses symlinks, junctions and paths with the wrong letter case. New files are created with the `wx` flag, mode 0600, and `fsync`. Overwrites use a temporary file and then a rename. Reading an object always checks its SHA-256 (`CHECKSUM_FAILED`, `MISSING_ARTIFACT`).

### Tables

27 business tables, all `STRICT`, plus `schema_migrations`. Every project table uses a composite key that starts with `project`, so two projects with the same asset id cannot read each other's data.

```mermaid
erDiagram
  PROJECTS ||--o{ PROJECT_PROFILES : defines
  PROJECT_PROFILES ||--o{ MOVE_CONTRACTS : pins
  PROJECTS ||--o{ ASSETS : owns
  ASSETS ||--o{ ASSET_VERSIONS : revisions
  ASSET_VERSIONS ||--|| RIGHTS : scope
  ASSET_VERSIONS ||--o{ VERSION_FILES : contains
  BLOBS ||--o{ VERSION_FILES : stores
  ASSET_VERSIONS ||--o{ DEPENDENCIES : uses
  BUNDLES ||--|{ BUNDLE_ITEMS : freezes
  ASSET_VERSIONS ||--o{ BUNDLE_ITEMS : selects
  BUNDLES ||--o{ REVIEWS : steps
  REVIEWS ||--o{ APPROVALS : records
  BUNDLES ||--o{ QA_RUNS : checks
  BUNDLES ||--o{ RELEASES : publishes
  RELEASES ||--o{ RELEASE_PINS : retains
  PROJECTS ||--o{ JOBS : requests
  JOBS ||--o{ JOB_ATTEMPTS : tries
  JOB_ATTEMPTS ||--o| JOB_OUTPUTS : reports
  ASSET_VERSIONS ||--o{ NOTES : annotates
  ASSETS ||--o| AVATARS : indexes
  AVATARS ||--o{ AVATAR_VERSIONS : finished
  BLOBS ||--o{ AVATAR_VERSIONS : stores
```

| Migration | Tables | Main constraints |
|---|---|---|
| `001-catalog.sql` | `projects`, `project_profiles`, `move_contracts`, `assets`, `asset_versions`, `rights`, `blobs`, `version_files`, `dependencies`, `import_map`, `audit_events` | A revision is unique per project, asset and hash. Rights are `private`, `local-test` or `redistributable`, with evidence. Dependencies point to a specific revision |
| `002-release.sql` | `bundles`, `bundle_items`, `reviews`, `approvals`, `qa_runs`, `releases`, `release_pins` | A review decision is `approved` or `changes_requested`, append-only, never edited. A release is in the state `publishing`, `published` or `revoked` |
| `003-jobs.sql` | `jobs`, `job_attempts`, `job_inputs`, `job_outputs`, `notes` | A job is unique per project and request key. An attempt stores the worker, the token hash and the lease expiry. Notes are tied to a revision and a frame |
| `004-requests.sql` | `requests` | Results of write commands by `Idempotency-Key` |
| `005-avatars.sql` | `avatars`, `avatar_versions` | One row per character of a project, tied to its asset: name, state (`active`, `broken`, `trashed`), step, level, finished, the request on it. A finished VRM is unique per character and hash, numbered from 1, and points to a blob |
| `006-avatar-current.sql` | `avatar_current` | The version of each character the project uses, pointing to one of its `avatar_versions`; without a row, the newest is used |
| `007-editor-projects.sql` | `editor_projects` | Local project IDs and display names, linked to projects |

## File store

```text
<AAA_HOME>/
  studio.sqlite  writer.lock  last-backup.json  before-v<N>-<uuid>.sqlite
  sessions/<project>/owner.key  read.key  worker.key
  projects/<project>/objects/<sha256>
  projects/<project>/staging/<uuid>/                 release being built
  projects/<project>/staging/<job>/<attempt>/report.json
  projects/<project>/releases/<name>/<version>/      manifest.json and the package files
  projects/<project>/published.json                  list of published releases
  projects/<project>/backups/<uuid>.json             copy taken before the working document is reset
  projects/<project>/annotations/                    Studio notes and images
  projects/<project>/pictures/<sha256>               a model's picture, by the SHA-256 of its file; drawn again when lost, in no backup
  projects/<project>/avatars/c_xxxxxxxx/             one character: project.json and its files
  projects/<project>/avatars/settings.json  request.json  motions/  .trash/
```

The notes in the tree, in order: the release being built; manifest.json and the bundle's files; the list of published releases; a copy taken before the working document is reset; Studio notes and images; one character's folder; the project's workshop settings, its one agent request, its motions and its deleted characters.

Objects are stored by SHA-256, once per project. The integration run creates its own store in `pilot/run-*` next to AAA_HOME.

## Catalog and revisions

`loadRevision()` in `apps/api/catalog.ts` takes a list of files (base64), metadata, rights, evidence, dependencies and the base revision.

1. Compute the SHA-256 of each file, check that JSON is valid, and refuse empty files and duplicate names.
2. Walk the dependency tree and refuse cycles (`DEPENDENCY_CYCLE`).
3. The revision hash covers the contract, metadata, rights, evidence, dependencies and the file list. If the hash already exists, return the old revision and write `import_map`. Importing the same data again creates no duplicate.
4. If it does not exist yet, the base revision must equal the head (`STALE_BASE`, 412). Write the objects first, then raise the head conditionally in one transaction. If two sessions both edit revision 7, only one reaches 8.

Over HTTP, the create-revision command also needs an `If-Match` header equal to the base revision. Only the editor may write the `studio-editor` and `local-*` assets of an editable project.

## Studio working document

`tools/vite-project.ts` accepts installed packages and IDs from `editor_projects`. A read-only listing leaves an absent store untouched. If the local API owns the writer lock, the bridge uses the local create key for `POST /studio-api/v1/editor-projects`. The new project gets independent role keys. Project credentials and the create key stay on the machine. The per-project owner route handles saves and rejects stale revisions.

`editor()` in `apps/api/editor.ts` saves the state of the selected project as a `private` revision of the `studio-editor` asset, in the file workspace.json. The shared document holds what every project has: the note, labels, removed catalog items, the view and the model list; the revision, backups and permissions are the store's. Each tool's data is a part of it ([document extensions](#document-extensions)).

A saved model is an asset `local-<uuid>` of its own, one revision a file, and the document names the revision in use: replacing the file adds one, going back to an older one or putting a deleted model back only changes the document. `apps/api/models.ts` lists the revisions with what each file holds (`versions`), the models no document names any more (`deleted`), and deletes one of those for good (`purge`): its revisions, and each file and picture nothing else has. It refuses while the document, a backup of it, a package, a job or a note needs the model.

What a model may be used for is the `rights` of its revision (`apps/api/rights.ts`): `private`, `local-test` or `redistributable`, with its maker, source and licence in the revision's metadata. A new file starts as `private`, with the names its own VRM terms give. A save may carry `rights`, each for the file it was written for (`hash`; another file in its place answers `RIGHTS_STALE`): a record that differs makes a revision with the same file. `redistributable` needs a maker and a licence (`RIGHTS_INCOMPLETE`) and a file whose terms allow it (`RIGHTS_FORBIDDEN`; a VRM 1.0 that does not say so does not). Approving a package for release and publishing it need every file in it to be `redistributable`; the connector's test package (`fixture-test`) holds only `local-test` ones.

The characters finished in the workshop stand in the same list without being in the document. `characters` names each with its version in use, and `model` and `versions` take a character's id and a version number and read `avatar_versions`; nothing here changes them. A record of what one may be used for is a catalog revision of the character's own asset, with the same file: of several for one file the newest counts, and a file nobody has written about is `private`. The save names it by its file, as for a model.

- **Save** names the base revision and a request id. Repeating the same request id returns the revision already written. An uploaded GLB model becomes a `local-<uuid>` asset, up to 22 MB, with no external URIs.
- **Reset** writes a copy of the current document to `backups/`, checks its hash, writes an `editor-reset` event to `audit_events`, then saves an empty document.
- **Restore** only accepts a revision that has a copy from an earlier reset.
- **A save from an older revision** answers `STALE_BASE` (412). The Studio then reads the newer document and joins the two ([two windows](#two-windows)); another client reads it again and repeats its change.
- Every write command is refused when less than 128 MB of disk is left (`DISK_FULL`, 507).

### Document extensions

A tool's data is a part, `extensions[id] = { version, data }`. The contract is `DocumentExtension` in `apps/studio/project/extensions.ts`: an `id` (lowercase words joined by dots, never renamed), a `label` for messages, the `version` it writes, a `limit`, `empty()`, `valid(data)`, an optional `upgrade(data, from)` for parts saved at a lower version, and optional `apply(data)` (an opened document reaches the tool), `capture()` (the tool's data on save), and `entries`, `words()` and `kept` for [two windows](#two-windows). A tool calls `registerExtension()` from its own module; it edits neither the document type (`apps/studio/project/session.ts`) nor the API schema.

- **The server** checks only a part's id, its version (an integer from 1) and its size: at most 500,000 characters (a string's length, other data's JSON), at most 64 parts. It never reads the data and keeps every part it holds or is sent. A bad id or shape answers `BAD_EXTENSION` (422), a part or count over the limit `EXTENSION_LIMIT` (413); the whole save is refused and the document stays at its revision.
- **The Studio** saves each registered tool's `capture()` and every other part exactly as it came, so a part whose tool is not installed on the page survives the save and comes back when the tool returns. A part that is too large or fails `valid()` keeps its saved value and the panel names it in Vietnamese after the save; a part saved by a newer version of its tool is kept and not overwritten.
- **The Studio's own parts** (`apps/studio/project/parts.ts`): `cue-levels` (the project's level of each sound, 0 to 2, by key of its sound registry (Studio Demo: `projects/studio-demo/content/audio/registry.ts`), set in the project panel or Thư viện SFX and applied through `Integration.resources().levels` on every play path) and four that tools keep in this browser, mirrored to the browser key whether or not the tool's code is loaded: the presets `vfx.presets` (Kỹ năng VFX), `shader.presets` (Shader) and `prism.presets` (the Prism room), and `vfx.effects` (what was changed in the effects of Thư viện VFX). On a Studio page an opened document fills those keys, with this browser's unsaved presets on top, and a save reads them; the launcher reads them only for a project's first save.
- **Format 1.** Before parts, `cue-levels` and the three presets were fields of workspace.json (`cues`, `presets`, `shaders`, `prism`). They stay the stored form of their parts at version 1: a document that uses no other part is written byte for byte as before and older builds still open it. Other parts, or one of the four at another version or with data a format 1 field cannot hold, go under `extensions` after the format 1 fields. Reading format 1 is the migration: each field becomes its part. The API still sends the four fields for older readers and accepts them on save: a field that is sent and differs from the held part replaces it at version 1, a field that is left out keeps the part, and a save without `extensions` keeps every part held. The Studio sends only `extensions`, and when an older editor server sends no `extensions` it reads and saves the four fields instead.
- **Backups.** A reset copies the stored document (format 1 fields and `extensions`) to `backups/`; restore brings every part back exactly. No SQL migration was added: the order stays `001` to `007`.

### Two windows

The store takes one save per revision, so two windows on one project meet at the save (U4.5, `apps/studio/project/session.ts`). `saveDocument()` is the one way the Studio saves: **Tài nguyên** and the **Thư viện SFX** both call it.

- **Told at once.** A window that saved posts `{ type: 'saved', project, revision, from }` on the `BroadcastChannel` `aaa-project:<id>` (`apps/studio/project/windows.ts`). The others read the document again, take it with their unsaved work on top, and say what changed. The message never carries the document. The channel belongs to the project session (`session.own()`) or to the panel on the project page, and closes with it. Another browser or a tool is not on the channel: its save is found by the next `STALE_BASE`.
- **Rebase.** `rebase(base, mine, theirs)` in `apps/studio/project/rebase.ts` is a three-way join: `base` is the document the window's edits started from. One side's change is taken, the same change on both is no question, and two different changes of one field come back as a conflict with its name and both values. Nothing is settled without a choice: the dialog of `apps/studio/project/conflicts.ts` asks, and the save goes again from the store's revision, at most five times. The fields are the note, each asset's name, each removed asset, each model (its name, its version, and whether it is there), the view, and each part. A part is one value unless its extension sets `entries` (its data is a map, or the JSON text of one, whose entries stand alone); then each entry is a field. A model one window deleted and the other changed can still be kept: the store has its file.
- **What is unsaved.** `unsaved()` names it: the view (`apps/studio/project/place.ts` says what counts as another place), each part whose tool holds other data than the document, and work a tool declares with `trackUnsaved()`. **Đóng dự án** asks when it is not empty.
- **Kept in the browser.** An extension with `kept` reads its data from this browser (the presets). `synced` holds what that data started from, so an opened document no longer replaces a preset that was never saved: the two are joined, and the unsaved one stays unsaved. `left` holds the view of a page that went away unsaved, offered once when the project opens from the list. Both are browser data of the project (`projectKey()`), not part of the document; the saved format and the API are as before.

## Review and release

In `apps/api/release.ts`:

1. `candidate()` takes the exact set of revisions and dependencies of an asset and computes the bundle hash and the preview hash. For `tutien3d`, the bundle must have exactly body.glb, clips.json, effects.json and cues.json, match the motion contract, have every socket and a valid node tree.
2. `prepare()` writes the bundle, the two review steps `content` and `publish` tied to the preview hash, and one QA run.
3. `decide()` adds a decision. A changed preview returns `STALE_PREVIEW`. The `publish` step needs the `content` step approved.
4. `publish()` writes a `publishing` release, builds the folder in `staging/`, writes manifest.json, renames it to the release folder, checks every file again, then commits `published` and updates published.json.
5. `revoke()` moves a release to `revoked`. At startup, `reconcile()` handles releases left unfinished in `publishing`.

The game only reads committed release folders and never opens the Studio's DB.

## Jobs and workers

In `apps/api/jobs.ts`. There is currently only the `verify` runner: it checks the hash and byte count of the files in a revision.

1. `plan()` returns a plan: the revision, the file list, cost 0. It writes nothing.
2. `submit()` creates a `queued` job by request key. The same key with different content returns `KEY_CONFLICT`.
3. `claim()` picks the oldest `queued` job in a `BEGIN IMMEDIATE` transaction, moves it to `running` conditionally, and creates an attempt with a token (only its hash is stored) and a 30 s lease.
4. The worker fetches files through `input`, sends `heartbeat` to extend the lease, then `complete`, `fail` or `cancel`. The backend only accepts results from the current attempt, while the lease is valid, with the right token, and the report must match exactly the planned file list.
5. When the lease expires, the job returns to `queued`; after the third time it becomes `failed`. A job in `cancelling` becomes `cancelled`.

`apps/worker/index.ts` repeats claim every 1.5 s, writes reports to its own temporary folder, and stops when the job is cancelled. The `--once` flag runs one round.

## HTTP API

Root: `/studio-api/v1/projects/<project>/`. On each start, the server creates three random keys per project and writes them to `sessions/<project>/`. Projects come from the registry's policy ([Projects](#projects)): every installed package and local project, or the allow list in `AAA_PROJECTS` (or `AAA_PROJECT`) plus the local projects. `tutien3d` is registered with the contract `integrations/tutien3d/motion.json`.

| Key | May call |
|---|---|
| `read` | GET `capabilities`, `assets` (search, pagination), `assets/<asset>/versions/<rev>`, `reviews/<bundle>`, `releases/<name>/<version>` and `.../manifest`, `jobs/<id>`. POST `bundles/validate`, `plans` |
| `owner` | Everything `read` can, plus GET `notes`. POST `assets/<asset>/versions`, `bundles/prepare`, `reviews/<bundle>/decisions`, `releases`, `releases/<name>/<version>/revoke`, `jobs` (returns 202 and `Location`), `jobs/<id>/cancel`, `notes`, `qa-runs`. GET and POST `editor`, for installed and local editor projects |
| `worker` | Only POST `worker/claim` and `attempts/<job>/<input\|heartbeat\|complete\|fail\|cancel>` |

- The server checks that `Host` and `Origin` are exactly `127.0.0.1:<cổng>` (`<cổng>` = the port), accepts only GET and POST, JSON bodies up to 32 MB, a 30 s timeout, and sends a strict CSP. `/health` needs no key.
- Owner write commands must have an `Idempotency-Key`. Results are stored in `requests`. Sending the same key again returns the old result. The same key with different content returns `KEY_CONFLICT`.
- Errors return `{code, requestId, retryable, fieldErrors}`: 401 missing key, 403 wrong permission or wrong origin, 404 not found or outside the project, 409 conflict or busy, 412 wrong base revision, 413 body too large, 415 wrong type, 422 invalid data, 507 disk full.
- The admin page (`apps/api/index.html`, `apps/api/app.js`, `apps/api/style.css`) is at the backend's `/`. The machine owner pastes the owner key to view the catalog, prepare bundles, review, release, submit jobs and write notes.

## Characters

Round A2 of the [character workshop plan](../planning/charakuru.md) puts each project's characters in its own store and mounts the avatar engine (`apps/api/avatar`, from the Charakuru kit 2.0.0) under the project. `apps/api/avatar/studio.mjs` maps the routes to the engine's handlers; the engine's own server (`apps/api/avatar/server.mjs`, `/api` on port 8766) stays for tests and agents without the Studio.

- **Store.** `AAA_HOME/projects/<project>/avatars/` holds the character folders directly (`store/paths.mjs` `isProjectStore`). Writing a character follows the engine's rule: files first with their SHA-256, then `project.json` in one rename, refused when it changed since it was read. `project.json` stays the kit's `charakit` format (version 4–6), so a `.charakit` exported here opens in the kit. A project's store defaults its agent texts to English.
- **Where it runs.** On the Vite server in dev and preview (`tools/vite-avatars.ts`), for the projects of `projects/` and AAA_PROJECTS, only through `fromStudio` (loopback, same origin), and every write must carry `X-Studio: 1`. When another process holds `writer.lock` and the local API answers `/health`, Vite forwards the request to the API with the project's owner key and `X-Avatar-Callback` (its own address). On the local API the routes need the project's owner key (the read key may only GET); they also take PUT, PATCH, DELETE and HEAD, and bodies that are not JSON. Vite no longer takes `/api`, `/__vrm/api` or, since round A9, any `/__vrm/` route.
- **Callback.** A request's text names the exact address to call back: the project's routes on the server the screen used (`http://<host>/studio-api/v1/projects/<project>/avatars`). `pipelines/avatar/agent-session.mjs` takes that address, sends `X-Studio: 1`, and adds the owner key from `AAA_HOME/sessions/<project>/owner.key` when the address is the local API's port.
- **Index.** After every write that succeeds, and for every project when the local API starts, `syncIndex()` reads the store (characters and **request.json**) and `indexAvatars()` updates `assets` (head 0 until the character has catalog revisions) and `avatars`; a character gone from the store is marked `trashed`. **Hoàn tất**, and an agent's `complete` on a finished character, keep the finished VRM (the same bytes as `export.vrm`) as an object and a numbered row in `avatar_versions`. The index is derived: the folders are the source of truth.
- **Versions** (round A8). The version just kept, or the one that already had the same bytes, becomes the character's version in use (`avatar_current`). Going back to an earlier version is picking it (`POST <base>/<id>/versions/<n>/pick`); the next finished change is numbered after the newest and is in use again. The versions stay when the character is deleted (`trashed`). The Nhân vật and Hoạt ảnh workspaces open the version in use of every character that has one (`apps/studio/characters/project.ts`). A request for the versions waits for the writes before it to reach the index, so a list read right after Hoàn tất has the new version.
- **Request state across processes.** The request store re-reads **request.json** when it changed on disk, so Vite and the local API can serve a project one after the other.
- **Time limit (round A7, not in the kit).** A request waiting on the agent (`copied`, `lock`, `run`) with no sign from it for `REQUEST_LIMIT_MS` (30 minutes; `apps/api/avatar/requests/store.mjs`) is stale: the request and the list's `job` carry `seenAt` (the copy, a begin, a resumed begin or a progress), `staleAt` and `stale`. Nothing ends by itself: the screen either cancels it (the character goes back as at begin) or closes it (`close`: ended as `expired`, what the agent saved stays, like a failure). A later report on a closed request gets the code `cancelled` ("Timed out…"), so `agent-session.mjs` stops with exit 2.

Routes, under `/studio-api/v1/projects/<project>/avatars` (`<base>`). Errors are `{error: {code, message}}` with the engine's codes; the guards' refusals (403) use the same shape on Vite and the backend's `{code}` shape on the local API.

| Method and path | Body | Answer |
|---|---|---|
| GET `<base>` | — | the characters, newest first: `{id, name, updatedAt, step, level, finished, thumb: {kind, url}, job}` |
| POST `<base>` | `{name?}` | 201, the new character |
| POST `<base>/import` | `.charakit` bytes | 201, the imported character (new id) |
| GET, PATCH, DELETE `<base>/<id>` | PATCH `{name}` | GET adds `files: {source, vrm, expressions}`, `info`, `vrmSize`, `gazeScale`, `integrated`, `warnings`; DELETE moves it to `.trash` and answers `{ok, id}` |
| POST `<base>/<id>/restore` | — | the character, back from `.trash` with everything its folder held (the one deleted last under this id); 404 when there is none, 409 when the id is in use |
| POST `<base>/<id>/duplicate` | `{name?}` (the copy's name) | 201, the copy |
| PUT `<base>/<id>/thumbnail?kind=custom\|snapshot` | image or video bytes | the character |
| GET `<base>/<id>/files/<path>` | — | a file the character lists (Range supported) |
| GET `<base>/<id>/export.vrm`, `<base>/<id>/export.charakit` | — | downloads |
| POST `<base>/<id>/remake` | `{from, copy, name?}` | the character (201 for a copy) |
| GET, PATCH `<base>/<id>/early` | `{features?, marks?, proportion?, threeView?, meshSource?, turn?}`; `meshSource` is `tripo`, `agent` or `file` (step Ảnh only), `turn` (`head` or `body`) turns the user's own file a quarter | the data of steps 1–4 |
| PUT `<base>/<id>/early/source` | PNG, JPEG or WebP bytes; `X-Filename` (URL-encoded) | the data of steps 1–4 |
| PUT `<base>/<id>/early/model/<head or body>` | binary FBX bytes, up to 256 MB; `X-Filename` | the data of steps 1–4; `bad_model` or `rigged_model` when it cannot be used. Mesh source `file` only |
| POST `<base>/<id>/early/model` | `{}` | on to Kiểm mesh with the two files; `not_ready` without both |
| PUT `<base>/<id>/early/overlay/<key>` | PNG bytes (empty removes) | `{ok}` |
| PATCH `<base>/<id>/info` | part of the VRM information | `{info}` |
| PATCH `<base>/<id>/gaze` | `{scale}` (0.5–2.5) | `{gazeScale}` |
| POST `<base>/<id>/review`, `<base>/<id>/finish` | — | `{ok, id, step: "review"}`, `{ok, id, finished: true}` |
| POST `<base>/requests` | `{characterId, kind, input?, id?, text?, preview?}` | `{request, text}`: 200 for a draft, 201 when copied |
| GET `<base>/requests/current` | — | the request or `null` |
| PUT `<base>/requests/<rid>/attachment` | PNG, JPEG or WebP bytes | `{ok, name}` |
| POST `<base>/requests/<rid>/cancel`, `.../dismiss` | `{}` | `null` |
| POST `<base>/requests/<rid>/close` | `{}` | `null`; only a stale request (`bad_stage` before the time limit) |
| POST `<base>/requests/<rid>/begin`, `.../progress`, `.../complete`, `.../fail` | the agent's side | as `agent-session.mjs` prints |
| GET, POST `<base>/motions`, GET `<base>/motions/<mid>.vrma` | POST: VRMA bytes, the name as the `name` query | the motions, `{id, name, url}` |
| GET, PATCH `<base>/settings`, POST `<base>/settings/open-folder` | PATCH: `{language?, theme?, agent?, imageMode?, onboardedVersion?}` | the settings with `dataDir` |
| GET `<base>/app` | — | `{name: "charakuru", version, appRoot}` |
| GET `<base>/versions` | — | the characters with at least one finished VRM: `{id, name, status, current, versions: [{version, hash, bytes, created, url}]}`, versions newest first (read from SQLite, not the engine) |
| GET `<base>/<id>/versions/<n>.vrm` | — | that version's VRM from `objects/`, `ETag` its hash (304 when unchanged) |
| POST `<base>/<id>/versions/<n>/pick` | `{}` | the character as in `<base>/versions`, with `current` = n; 404 for a version it does not have |
| GET `<base>/<id>/versions/<n>/lod/<1 or 2>.glb` | — | a lower level of that version, with an `ETag`; 404 until `pipelines/avatar/lod.mjs` made it. `<base>/versions` then lists the version's `levels` (URL, distance, triangles) |

Old characters of the kit are copied in by `pipelines/avatar/import-legacy.mjs` ([operations](../operations/local.md#copying-the-kits-old-characters)). Tests: `tests/avatar-store.mjs` (two projects, the import, dev, preview and the local API, the index), `tests/avatar-versions.mjs` (the versions on the local API and in SQLite), `tests/avatar-requests.mjs` (every state of a request with a simulated agent, the time limit, the errors) and `tests/studio-guard.mjs` (the refusals).

## MCP

`apps/mcp/index.ts` uses the `read` key of the project in `AAA_PROJECT` (required, no default; a project the API did not open says so instead of a file error). Eight tools, all marked read-only: `studio_capabilities`, `asset_search`, `asset_inspect`, `bundle_validate`, `review_get`, `bundle_resolve`, `request_plan`, `job_status`. Errors return the backend's code or `BACKEND_UNAVAILABLE`. There are no tools to write, review, release, submit jobs or run commands.

## Backup and checks

`apps/api/backup.ts`:

- **Snapshot** uses the SQLite Backup API and refuses while any release is still `publishing`. It copies objects, release folders, notes and the editor's copies with their hashes, then writes last-backup.json.
- **Restore** only goes into a new local folder that does not exist yet. It checks every file's hash, `integrity_check`, `foreign_key_check`, and compares the state with the backed-up copy.
- **Check** reports free space, WAL size, the last backup, expired leases, missing objects and orphan objects, along with an integrity check.

Commands: [AAA Studio local](../operations/local.md).

## Tu Tiên integration

`node tools/connector-host.ts tutien3d` runs the integration on a test store in `pilot/run-*`, using the game repo at `AAA_GAME` (default: the `tutien3d` folder next to the repo). The run takes fixtures from the game, loads two revisions of the `guardian` bundle, runs a check job, reviews, releases, backs up and restores. Adding `--verify` then has the game's importer load the bundle from the restored store. The game owns the importer, cache, lock and rollback: [Tu Tiên](../../integrations/tutien3d/README.md).

## Current limits

- Local projects and packages save their working document and character index in SQLite. Notes with screenshots stay under the project's annotations folder. Finished VRM versions have their own index.
- The backup holds the character index and the finished VRM versions, not the character folders.
- If the Vite server's own index write and an editor save meet on `writer.lock` in the same instant, one of them is skipped (the index catches up at the next change) or answers `STORE_UNAVAILABLE`.
- The worker only has the `verify` runner. MCP has no write tools.
- One Windows user, many projects. Isolation per project is logical: anyone who can read the DB file can read every project.
