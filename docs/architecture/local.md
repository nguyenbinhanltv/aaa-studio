# AAA Studio local architecture

The Studio stores project data in SQLite and a file store on the machine. It needs no Docker, database server, cloud account or Internet. Running, backup and restore: [AAA Studio local](../operations/local.md). Data ownership: [data](../operations/data.md). The Studio as a whole: [architecture](overview.md). Every address with an example: [the HTTP API](../reference/http-api.md). Cloud: [postponed](../planning/cloud.md).

## Processes and writers

```mermaid
flowchart LR
  UI[Studio in the browser] -->|/__studio/projects/.../editor| Vite[Plugin Vite]
  UI -->|/studio-api/v1/projects/.../avatars| Vite
  Agent[Agent CLI] -->|the address in the request| Vite
  Vite --> Editor[editor.ts]
  Vite --> Avatars[avatar/studio.mjs]
  Vite --> Notes[notes.ts]
  API --> Notes
  Store -.->|events.ts: a save| UI
  Avatars -->|when the backend holds the write lock| API
  Avatars --> Store
  Console[Admin page] -->|loopback, owner key| API[server.ts]
  MCP[MCP stdio] -->|loopback, read or agent key| API
  W[Worker] -->|loopback, worker key| API
  Editor -->|when the backend holds the write lock| API
  Editor --> Store
  API --> Store[(Store: SQLite and file store)]
  Store --> R[Release folder]
  R --> I[Game importer]
```

In the diagram: the Studio in the browser calls the Vite plugin, for the working document and for the characters; the agent CLI calls back the address its request names; the admin page uses the owner key, MCP the read key (and the agent key to change something) and the worker the worker key, all over loopback; the editor and the character routes go through the API when the backend holds the write lock; the Store (SQLite and the file store) writes the release folder, which the game's importer reads. The user's notes are files that the Vite plugin, the API and the command line all keep through `notes.ts`. A save in the Store reaches every open window through `events.ts`.

| Component | File | Role |
|---|---|---|
| Project registry | `apps/api/registry.ts` | The one list of projects and the one policy ([Projects](#projects)). Vite, the API, the avatar routes, MCP, the worker and the command line all ask it |
| Store | `apps/api/db.ts`, `apps/api/local.ts` | `db.ts` says what a store is: rows and files, behind the ports `Tx` and `Store`, which every rule stands on. `local.ts` is the one on this computer: it opens `studio.sqlite`, runs migrations, reads and writes the files, and lets one write through at a time. Every write goes through here |
| HTTP backend | `apps/api/server.ts` | Listens on `127.0.0.1`, port `AAA_PORT` (default 47831). Serves the API and the admin page |
| Table of routes | `apps/api/routes/` | Every address of the three servers, once ([HTTP API](#http-api)) |
| Table of refusals | `apps/api/faults.ts` | Every code with its status, sentence and hint |
| Contents and history | `apps/api/contents.ts` | What a project contains and when it was saved, for a caller that only reads |
| Notes | `apps/api/notes.ts` | The notes the user writes in the Studio ([Notes](#notes)) |
| Stream of saves | `apps/api/events.ts` | Tells each save to who listens ([Told at once](#two-windows)) |
| Editor | `apps/api/editor.ts` | Working documents of local and installed projects. The `tools/vite-project.ts` plugin calls it in dev and preview |
| Characters | `apps/api/avatar/studio.mjs`, `apps/api/avatars.ts` | The character workshop's routes for each project and their SQLite index ([Characters](#characters)). The `tools/vite-avatars.ts` plugin and `server.ts` mount them |
| Node client | `apps/api/client.ts` | HTTP client with a session key, used by MCP, the worker and the editor |
| MCP | `apps/mcp/index.mjs` | Local tools over stdio. The server uses the read key for inspection and the agent key for permitted changes ([MCP](#mcp)) |
| Worker | `apps/worker/index.ts` | Takes file-check jobs, sends reports |
| Backup | `apps/api/backup.ts` | Snapshot, check, restore. Works while the server is stopped |

**One writer per data folder.** The Store holds an exclusive transaction on `writer.lock`. A second process that opens the same folder gets `WRITER_BUSY`. When the backend is not running, the Vite plugin opens the Store itself for each editor request. When the backend is running, the editor forwards requests to the backend with the owner key. MCP and the worker never open SQLite: they only call HTTP.

## Projects

One registry, `apps/api/registry.ts`, decides which projects exist and which a process may open. It has no dependency beyond Node, so the Vite config bundles it and a clone without `apps/node_modules` still builds. Its users: `tools/project-packages.ts` (Vite: build inputs, optional plugins, `studioRegistry()`), `tools/vite-project.ts` (editor and decision routes), `tools/project-scope.ts` (notes, QA, VFX jobs, asset budgets), `apps/api/notes.ts` and `apps/api/events.ts` (where the store is), `tools/vite-avatars.ts` and `apps/api/avatar/studio.mjs` (characters), `apps/api/packages.ts` and `server.ts` (the API's sessions), `apps/api/client.ts` (MCP and the worker) and `tools/project-cli.mjs` (command-line tools).

| Status | What it is | Opened |
|---|---|---|
| installed | `projects/<id>/project.json` with `"integration": "studio/index.ts"`: trusted code checked into the repository | Yes, unless the allow list leaves it out. Has a working document |
| local | A project made in this editor: `local-<uuid>`, a row of `editor_projects` in `AAA_HOME` | Yes. Data only; has a working document |
| listed | An id the owner names in `AAA_PROJECTS` that is neither of the above (a character store, for example) | Yes, data only: catalog API and characters, no working document and no notes: `403`, with `NOT_EDITABLE`, except that the API says `FORBIDDEN` for the document |
| not authorized | An installed package the allow list leaves out | No: `403 PROJECT_NOT_AUTHORIZED` on every route |
| unsupported | `project.json` without an integration | No: `404 PROJECT_UNSUPPORTED` on every route, unless listed |
| invalid | A manifest that breaks a rule or is no JSON; a `catalog/assets.json` that is no JSON; two packages with `"legacy": true` | No: `422 PROJECT_INVALID` with the reason. The others open; a build and the hosted server stop on it |
| missing, bad id | No such project; an id that is not `[a-z0-9][a-z0-9_-]{0,63}` | No: `404 PROJECT_NOT_FOUND`, `400 BAD_PROJECT_ID` |

**Policy.** With no `AAA_PROJECTS` (or `AAA_PROJECT`), every installed package and every local project is opened. When it is set, it is the owner's allow list: only the packages it names, the data-only ids it names, and the local projects (made by the owner through the create capability). Nothing is authorized because a folder appeared in `projects/` or `AAA_HOME`; no module is ever loaded from `AAA_HOME`. The API opens sessions for exactly the projects the Vite routes accept (`backendProjects`), so an installed package works the same with the API off, on with its default, and on with an allow list. When the API holds the Store but has no session for an authorized project (started with another `AAA_PROJECTS`), the editor and character routes answer `503 PROJECT_NOT_OPEN_IN_API` instead of writing around the one writer.

**The manifest.** `projects/<id>/project.json`, checked by `parseManifest`; an unknown field is an error, so a typo does not silently drop a service:

| Field | Rule |
|---|---|
| `$schema` | Optional, for editors: the address of the [JSON Schema](../../apps/docs/src/schemas/project.schema.json) that completes and checks the file. Nothing here reads it |
| `id`, `name` | The folder's name; a text of 1 to 80 characters |
| `integration` | `"studio/index.ts"`, which must exist. Without it the folder is unsupported |
| `entry` | Optional. `"/projects/<id>/index.html"` when the package ships its own page; left out, the Studio supplies a page at that URL (`studioPage()` in `tools/project-packages.ts`: in the build and on the dev server, nothing written into the package) |
| `capabilities` | Optional, default none: `vfx-jobs` (`/__studio/vfx`), `asset-budgets` (`/__studio/assets`; needs `catalog/sources.json` and `catalog/budgets.json`), `practice` (a Phòng tập: `capture`, `probe`, `trace`), `avatar`, `audio` |
| `legacy` | `true` for at most one package: old URLs without a project (`/__studio/notes`, `?qa`, `?teamQA`) and old command lines without `--project` mean it |
| `lightItem`, `storage`, `catalog` | An item id; `"local"`; a JSON file inside the package |
| `qa.golden` | The items `tools/studio/golden.mjs` films, so the tool names no project content |

**A broken package stops nobody else.** `scanPackages` gives each one a name (the folder's when `project.json` has none), the reason in one line and the file to repair, as a path of the repository: a reason never holds a path of the computer, but it can hold words of the file, so a page puts it in as text. On a person's own computer (`npm run dev`) the package is left out: the terminal says folder and reason in one line, the project list has a card for it (`apps/studio/home.ts`, in the page's language through `apps/studio/project/broken.ts`), and each of its addresses leads to that list. `npm run preview` and the local API leave it out too, with a line in the terminal; the list of a preview is the one its build was made with. What is given to others is whole or not at all: `vite build` and `apps/host/server.ts` stop (`assertValid`). The project list and the terminal know what was wrong when the server started, so a repair shows after a restart. The command-line tools open a package whose catalogue is broken, because `tools/studio/project-catalog.mjs --write` is what repairs it.

**Optional services follow capabilities.** `vite.config.ts` starts the VFX jobs and the asset budgets only when an installed package declares the capability. The library of effects is the Studio's own: every project that opens has it, the registry says so in its answer (`vfx-library` in `capabilities`), no manifest declares it, and a missing manifest in `vendor/` or a wrong SHA-256 stops the build. The list of its effects is `apps/api/library.json`. Notes and QA (Studio's own) open for installed and local projects.

**Routes of the Studio's server** (`tools/vite-project.ts`), the same in dev, preview and on the hosted server. All ask for a call from this computer to its own address, and for the header `X-Studio: 1`; a refusal has the status, sentence and hint of its code in `apps/api/faults.ts`.

| Address | GET | POST |
|---|---|---|
| `/__studio/registry` | Every project known here, with its decision | - |
| `/__studio/projects` | The projects made in this editor: `[{id, name, models}]` | Makes one: `{name}` gives `{id, name}` |
| `/__studio/projects/<id>` | The decision: `{id, status, kind, editable, capabilities, http, code, message}`, with the status of its code | - |
| `/__studio/projects/<id>/editor` | The working document | A command of it: save, reset, restore, and what reads earlier saves and models |
| `/__studio/projects/<id>/models` | - | Takes a model's file as it is; the save that follows names it by its SHA-256 |
| `/__studio/projects/<id>/models/<model>` | The file of a saved model or of a finished character, an older one with `rev=<n>` in the query, with ranges and an ETag | - |
| `/__studio/projects/<id>/events` | Each save as it happens. Needs no header, because a page's `EventSource` cannot send one | - |

These routes, the notes and the workshop ask a home (`apps/api/home.ts`) for what they answer: this computer's store here, an account's on the server.

Another method answers `BAD_METHOD` (405). The API's `capabilities` adds `kind`, `editable` and `features` (the declared capabilities; of a local project the library of effects, where it is installed).

**Command line.** `tools/project-cli.mjs` `cliProject()` takes `--project <id>` or `AAA_PROJECT`, checks it with the same registry and the capabilities a tool needs, and gives write paths under `work/<id>/`. There is no hidden default project. Tools written before projects keep one documented fallback, the legacy package, and say on stderr which project they took: `tools/capture.mjs`, `tools/probe.mjs`, `tools/trace.mjs` (need `practice`), `tools/studio/golden.mjs`, `tools/studio/manifest.mjs` (and the catalog tools through `tools/studio/selected-package.mjs`), `tools/studio-note.mjs` (also local projects). MCP and the worker have no fallback: `AAA_PROJECT` is required.

Tests: `apps/api/tests/registry.test.ts` (manifest rules, every status, the policy, what is said of a broken package) and `tests/project-registry.mjs` (two non-legacy packages, a manifest-only folder, a wrong id and an excluded package through the Vite editor, character, notes and VFX routes with the API off, on by default and on with allow lists; open, save and reopen per project; a full build of a tree without `vendor/` and with a package without its own page; the VFX library's checks; a right package beside one for each rule, in the terminal, on the project list, for a build and the hosted server).

## Store

- **Data root.** `AAA_HOME`, default `%LOCALAPPDATA%\AAAStudio\local`, on macOS and Linux `~/AAAStudio/local`. The Store refuses a root inside the repo or on a UNC network path.
- **Connection.** `foreign_keys=ON`, `journal_mode=WAL`, `synchronous=FULL`, `busy_timeout=2500`. The Store checks FK and WAL again after turning them on. Each write transaction opens with `BEGIN IMMEDIATE`. A lock wait timeout returns `BUSY` (409, with `retryable`).
- **Migrations.** Seven files, `001-catalog.sql`, `002-release.sql`, `003-jobs.sql`, `004-requests.sql`, `005-avatars.sql`, `006-avatar-current.sql`, `007-editor-projects.sql`, each in one transaction. `schema_migrations` stores a checksum after normalizing line endings. The Store refuses an edited migration (`MIGRATION_CHANGED`), a schema newer than the code (`NEWER_SCHEMA`) or a missing step (`MIGRATION_GAP`). Before upgrading an old store, the Store copies the DB to `before-v<N>-<uuid>.sqlite` with `VACUUM INTO`.
- **Files.** Every path goes through `guardPath`: it refuses symlinks, junctions and paths with the wrong letter case. New files are created with the `wx` flag, mode 0600, and `fsync`. Overwrites use a temporary file and then a rename. Reading an object always checks its SHA-256 (`CHECKSUM_FAILED`, `MISSING_ARTIFACT`).

### Tables

28 business tables, all `STRICT`, plus `schema_migrations`. Every project table uses a composite key that starts with `project`, so two projects with the same asset id cannot read each other's data.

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
| `003-jobs.sql` | `jobs`, `job_attempts`, `job_inputs`, `job_outputs`, `notes` | A job is unique per project and request key. An attempt stores the worker, the token hash and the lease expiry. `notes` holds the remarks of the admin page on a revision and a frame, not the [notes of the user](#notes) |
| `004-requests.sql` | `requests` | Results of write commands by `Idempotency-Key` |
| `005-avatars.sql` | `avatars`, `avatar_versions` | One row per character of a project, tied to its asset: name, state (`active`, `broken`, `trashed`), step, level, finished, the request on it. A finished VRM is unique per character and hash, numbered from 1, and points to a blob |
| `006-avatar-current.sql` | `avatar_current` | The version of each character the project uses, pointing to one of its `avatar_versions`; without a row, the newest is used |
| `007-editor-projects.sql` | `editor_projects` | Local project IDs and display names, linked to projects |

## File store

```text
<AAA_HOME>/
  studio.sqlite  writer.lock  last-backup.json  before-v<N>-<uuid>.sqlite
  online.json                                        the Studio online this one sends to, and whose account there is the user's
  sessions/sending.json                              the project on its way online, with its ticket; gone when it is over
  sessions/<project>/owner.key  read.key  agent.key  worker.key
  projects/<project>/inbox/                          files an agent may add as models or motions
  projects/<project>/objects/<sha256>
  projects/<project>/staging/<uuid>/                 release being built
  projects/<project>/staging/<job>/<attempt>/report.json
  projects/<project>/releases/<name>/<version>/      manifest.json and the package files
  projects/<project>/published.json                  list of published releases
  projects/<project>/backups/<uuid>.json             copy taken before the working document is reset
  projects/<project>/annotations/                    the user's notes: notes.json, notes.md, shots/<note>.jpg
  projects/<project>/references/                     videos and pictures kept with clips: <sha256>.mp4, .webm, .png, .jpeg or .webp, and one .json for each clip
  projects/<project>/pictures/<sha256>               a model's picture, by the SHA-256 of its file; drawn again when lost, in no backup
  projects/<project>/avatars/c_xxxxxxxx/             one character: project.json and its files
  projects/<project>/avatars/settings.json  request.json  motions/  .trash/
```

The notes in the tree, in order: the folder an agent takes models and motion files from, made when the user lets agents edit; the release being built; manifest.json and the bundle's files; the list of published releases; a copy taken before the working document is reset; the user's notes, the same to read, and their pictures; the reference videos and pictures (`apps/api/references.ts`: each file once, a taken-away one for a day, in a backup, never in the working document, a package or what moves to an account); the models' pictures; one character's folder; the project's workshop settings, its one agent request, its motions and its deleted characters.

Objects are stored by SHA-256, once per project. The integration run creates its own store in `pilot/run-*` next to AAA_HOME.

## Catalog and revisions

`loadRevision()` in `apps/api/catalog.ts` takes a list of files (base64), metadata, rights, evidence, dependencies and the base revision.

1. Compute the SHA-256 of each file, check that JSON is valid, and refuse empty files and duplicate names.
2. Walk the dependency tree and refuse cycles (`DEPENDENCY_CYCLE`).
3. The revision hash covers the contract, metadata, rights, evidence, dependencies and the file list. If the hash already exists, return the old revision and write `import_map`. Importing the same data again creates no duplicate.
4. If it does not exist yet, the base revision must equal the head (`STALE_BASE`, 412). The objects are written first; then the rows, with the head raised conditionally, in one transaction (`keeping()`). If two sessions both edit revision 7, only one reaches 8.

Over HTTP, the create-revision command also needs an `If-Match` header equal to the base revision. Only the editor may write the `studio-editor` and `local-*` assets of an editable project.

## Studio working document

`tools/vite-project.ts` accepts installed packages and IDs from `editor_projects`. A read-only listing leaves an absent store untouched. If the local API owns the writer lock, the bridge uses the local create key for `POST /studio-api/v1/editor-projects`. The new project gets independent role keys. Project credentials and the create key stay on the machine. The per-project owner route handles saves and rejects stale revisions.

A saver may say who it is in the header `X-Studio-By`: a name of at most 80 characters, percent-encoded. The Studio sends `Studio`. The name and the command stand in the metadata of the revision, `GET .../history` lists them, and a window tells them when another program saved. A name proves nothing: whoever has the key may write any. A save without one is stored exactly as before.

`editor()` in `apps/api/editor.ts` saves the state of the selected project as a `private` revision of the `studio-editor` asset, in the file workspace.json. The shared document holds what every project has: the note, labels, removed catalog items, the view and the model list; the revision, backups and permissions are the store's. Each tool's data is a part of it ([document extensions](#document-extensions)).

A saved model is an asset `local-<uuid>` of its own, one revision a file, and the document names the revision in use: replacing the file adds one, going back to an older one or putting a deleted model back only changes the document. `apps/api/models.ts` lists the revisions with what each file holds (`versions`), the models no document names any more (`deleted`), and deletes one of those for good (`purge`): its revisions, and each file and picture nothing else has. It refuses while the document, a backup of it, a package, a job or a note needs the model.

What a model may be used for is the `rights` of its revision (`apps/api/rights.ts`): `private`, `local-test` or `redistributable`, with its maker, source and licence in the revision's metadata. A new file starts as `private`, with the names its own VRM terms give. A save may carry `rights`, each for the file it was written for (`hash`; another file in its place answers `RIGHTS_STALE`): a record that differs makes a revision with the same file. `redistributable` needs a maker and a licence (`RIGHTS_INCOMPLETE`) and a file whose terms allow it (`RIGHTS_FORBIDDEN`; a VRM 1.0 that does not say so does not). Approving a package for release and publishing it need every file in it to be `redistributable`; the connector's test package (`fixture-test`) holds only `local-test` ones.

The characters finished in the workshop stand in the same list without being in the document. `characters` names each with its version in use, and `model` and `versions` take a character's id and a version number and read `avatar_versions`; nothing here changes them. A record of what one may be used for is a catalog revision of the character's own asset, with the same file: of several for one file the newest counts, and a file nobody has written about is `private`. The save names it by its file, as for a model.

- **Save** names the base revision and a request id. Repeating the same request id returns the revision already written. A GLB model becomes a `local-<uuid>` asset, up to 90 MB, with no external URIs. The Studio sends its file first, as it is, to `POST .../models` (`apps/api/uploads.ts`): the file goes to this computer's temporary folder while its bytes are counted and its SHA-256 is made, is looked at, and is put with the project's objects; the save then names it by that SHA-256 (`upload.hash`). A program may still put a small file into the save itself (`upload.base64`).
- **Reset** writes a copy of the current document to `backups/`, checks its hash, writes an `editor-reset` event to `audit_events`, then saves an empty document.
- **Restore** takes any revision that is still there and writes its contents as a new one; none is removed. A model that was purged since is left out, with a view that stands on it. `saves` lists the revisions, 50 at a time, as `GET .../history` does, and `saved` reads one as it would come back, with the names of the models that would not (`gone`). A revision that an account's plan has cleared away (`apps/api/tidy.ts`) answers `NO_BACKUP`. Of a shared project only the owner may ask any of the three (`apps/api/shared.ts`).
- **A save from an older revision** answers `STALE_BASE` (412). The Studio then reads the newer document and joins the two ([two windows](#two-windows)); another client reads it again and repeats its change.
- Every write command is refused when less than 128 MB of disk is left (`DISK_FULL`, 507).

### Document extensions

A tool's data is a part, `extensions[id] = { version, data }`. The contract is `DocumentExtension` in `apps/studio/project/extensions.ts`: an `id` (lowercase words joined by dots, never renamed), a `label` for messages, the `version` it writes, a `limit`, `empty()`, `valid(data)`, an optional `upgrade(data, from)` for parts saved at a lower version, and optional `apply(data)` (an opened document reaches the tool), `capture()` (the tool's data on save), and `entries`, `words()` and `kept` for [two windows](#two-windows). A tool calls `registerExtension()` from its own module; it edits neither the document type (`apps/studio/project/session.ts`) nor the API schema.

- **The server** checks a part's id, its version (an integer from 1) and its size: at most 500,000 characters (a string's length, other data's JSON), at most 64 parts. An entry of `motion.given` may take 64,000 characters, room for about 100 key poses of a written motion (`ENTRY_LIMITS` in `packages/project-api/join.ts`), and one nested so deep that it could not be written again is over the limit too. Team copies have additional checks below. A bad id or shape answers `BAD_EXTENSION` (422), a part or count over the limit `EXTENSION_LIMIT` (413); the whole save is refused and the document stays at its revision.
- **The Studio** saves each registered tool's `capture()` and every other part exactly as it came, so a part whose tool is not installed on the page survives the save and comes back when the tool returns. A part that is too large or fails `valid()` keeps its saved value and is named after the save; one that is too large stays with its tool as it is, so it is still named as not saved, and goes in once it is small enough, joined with what other windows saved meanwhile; a part saved by a newer version of its tool is kept and not overwritten.
- **Visibility.** The owner keeps private drafts (`motion.layers`) and character material profiles (`shader.actors`). An invited writer cannot see or replace them. Ordinary member saves preserve them. The authenticated invitation determines this restriction. `X-Studio-By` labels history only.
- **Team copies.** `apps/api/team-edits.ts` checks the project against `AAA_MOTION_PROJECTS`. On enabled projects the editor returns `motionTeam: true` to the owner and invited writers. For changed entries of `motion.team` the server checks the target in the project, the redistributable scope and the library clip ids and hashes for the source, layers and poses. Omitting the map on save preserves it. An explicit empty map clears the entries when enabled.
- **Sharing and delivery.** Team entries can merge independently inside the working document. Public views omit the capability and all three parts. A project transfer in either direction excludes all three and preserves the destination's own entries. See [Team copies](../operations/hosted.md#team-copies).
- **The Studio's own parts** (`apps/studio/project/parts.ts`): `cue-levels` (the project's level of each sound, 0 to 2, by key of the project's own list of sounds, set in the project panel or Thư viện SFX and applied through `Integration.resources().levels` on every play path) and eight that tools keep in this browser, mirrored to the browser key whether or not the tool's code is loaded: the presets `vfx.presets` (Kỹ năng VFX), `shader.presets` (Shader) and `prism.presets` (the Prism room), `vfx.effects` (what was changed in the effects of Thư viện VFX), `vfx.placed` (the effects placed on the items: clip, first frame, place, size; `apps/studio/vfx/placed.ts`), `sfx.placed` (the sounds laid on their clips: first frame, take, loudness; `apps/studio/sfx/placed.ts`), `motion.meant` (the places of the motion check the user marked as meant: clip, fault, side, frames, how much; `apps/studio/faultkept.ts`) and `motion.given` (the motions given to the characters, below). On a Studio page an opened document fills those keys, with this browser's unsaved presets on top, and a save reads them; the launcher reads them only for a project's first save.
- **The motions given to the characters**, `motion.given`, are a map. A motion stands under its item, a space and its own id (`avatar:c_1a2b3c4d wave-1`), which is also the name of its clip on the stage: `{ item, motion | file | set | text, name?, from?, as?, used?, order }`, so it names an entry of the library, a file of [the project's shelf](#characters) or a set of moves, or holds a text. A set is one entry: its chain and its moves are worked out from it and stand nowhere else, but for a move that is used as the way to stand: its own entry has `as` and `used`, and goes when the character stands otherwise. Under the item alone stands `{ item, arms }`: how far the arms hang from the body, in centimetres, corrected by hand. The form is `Given` in `apps/api/motions.ts`. A text's own id is `own-` and eight hex digits, made of the text by the server; a row under any other name that holds a text is in no list, nor is one that names two things or has no number as its `order`; the server puts the latter right when it is given anew. The page and the server count with nothing in a text before they have asked it: a row that cannot be read stays as it is, says so where it stands, and the others work.
- **A motion written as text** has two readers. The form an agent sends (`apps/api/motion-text.ts`, without `three`, so it runs on a server too) refuses in words what cannot be solved and fills in what was left out, as in standing; what is kept is whole. The page solves it for each body (`apps/studio/motions/onbody.ts`, `packages/animation`) and lets the rules of the library read it there. `tests/motion-text.mjs` holds the two to the same fields and limits. `apps/api/giving.ts` has what a change does to the rows: a text that is corrected keeps its id, its place in the list and the picture it was written after; one that is given on by its id is copied, and each character has its own from then on. The names, lengths and texts of the library stand for the server in `apps/api/motion-library.json`, which `tools/motion/texts.mjs --write` makes from the shelf.
- **What goes to somebody else.** A link to look (`apps/api/shared.ts`) hands on the parts this server knows by name and leaves out any other, as nobody can say what is in it. Of the effects, sounds, marks and motions it has those on what it shows. A motion there has the fields above and nothing else, so not the picture its text was written after (`from.seen`). A motion file goes neither into a link nor to the user's other Studio (`apps/api/packing.ts`), so both leave out a motion that plays one, with the effects, sounds and marks on its clip; a link also leaves out a view that shows it. The project keeps all of it, and a delivery does not take what stayed behind for deleted.
- **Format 1.** Before parts, `cue-levels` and the three presets were fields of workspace.json (`cues`, `presets`, `shaders`, `prism`). They stay the stored form of their parts at version 1: a document that uses no other part is written byte for byte as before and older builds still open it. Other parts, or one of the four at another version or with data a format 1 field cannot hold, go under `extensions` after the format 1 fields. Reading format 1 is the migration: each field becomes its part. The API still sends the four fields for older readers and accepts them on save. Such a part arrives twice from a client that sends a whole answer back, so each side is compared with what is held and the side that was changed is kept: the field (at version 1) or the part. Both changed to different values is refused (`EXTENSION_CONFLICT`, 422), since nobody can tell which was meant. A field that is left out keeps the part, and a save without `extensions` keeps every part held. The Studio sends only `extensions`, and when an older editor server sends no `extensions` it reads and saves the four fields instead.
- **Backups.** A reset copies the stored document (format 1 fields and `extensions`) to `backups/`; restore brings every part back exactly. No SQL migration was added: the order stays `001` to `007`.

### Two windows

The store takes one save per revision, so two windows on one project meet at the save (U4.5, `apps/studio/project/session.ts`). `saveDocument()` is the one way the Studio saves. **Tài nguyên** calls it with its own edits and files. `saveWindow()` in `apps/studio/project/save.ts` calls it for everything else: Ctrl+S (the command `project.save`) and the button of the **Thư viện SFX**. While **Tài nguyên** is open, Ctrl+S presses its button.

- **Told at once.** A window that saved posts `{ type: 'saved', project, revision, from }` on the `BroadcastChannel` `aaa-project:<id>` (`apps/studio/project/windows.ts`). The others read the document again, take it with their unsaved work on top, and say what changed. The message never carries the document. The channel belongs to the project session (`session.own()`) or to the panel on the project page, and closes with it.
- **Told by the store.** A program, another browser or another computer is not on the channel. `apps/api/events.ts` tells of its save: `GET .../events` on the local API, the Studio's server and the hosted one is a stream (Server-Sent Events) of `{project, revision, at, by}`, first the save there is, then each new one. It looks at the time and size of the store's file twice a second, only while somebody listens, and reads the file when they changed; so it hears every writer, through the API or beside it. One window of a browser has the stream, held by a Web Lock, because a browser keeps at most six lines to a server; it passes on what it hears by the channel, and the next window takes over when it closes. A window treats such a save as another window's: the same reading, joining and message, with the name of a program that gave one. While the line is down, the save is found by the next `STALE_BASE`.
- **Rebase.** `rebase(base, mine, theirs)` in `apps/studio/project/rebase.ts` is a three-way join (its rules are `packages/project-api/join.ts`, which the server uses for [a project that is sent again](../planning/project-online.md)): `base` is the document the window's edits started from. One side's change is taken, the same change on both is no question, and two different changes of one field come back as a conflict with its name and both values. Nothing is settled without a choice: the dialog of `apps/studio/project/conflicts.ts` asks, and the save goes again from the store's revision, at most five times. The fields are the note, each asset's name, each removed asset, each model (its name, its version, and whether it is there), the view, and each part. A part is one value unless its extension sets `entries` (its data is a map, or the JSON text of one, whose entries stand alone); then each entry is a field. A model one window deleted and the other changed can still be kept: the store has its file.
- **What is unsaved.** `unsaved()` names it: the view (`apps/studio/project/place.ts` says what counts as another place, with numbers as an address keeps them), each part whose tool holds other data than the document, and work a tool declares with `trackUnsaved()`. **Đóng dự án** asks when it is not empty. Work with `outside` is what the document has no place for: a drawing in an effect room, a note being written. Two shorter lists stand beside it: `unsavedWork()`, for the dot on the Project button, leaves out the view (but for held shader values) and the work outside; `toSave()`, for Ctrl+S, is that work or a view other than the document's, also one the page was opened on by its address. When it is false nothing is sent, and `nothingWords()` in `save.ts` says so, or names the work outside.
- **Kept in the browser.** An extension with `kept` reads its data from this browser (the presets). `synced` holds what that data started from, the empty data where the document has no such part yet, so an opened document no longer replaces a preset that was never saved: the two are joined, and the unsaved one stays unsaved. `left` holds the view of a page that went away unsaved, offered once when the project opens from the list. Both are browser data of the project (`projectKey()`), not part of the document; the saved format and the API are as before.

## Review and release

In `apps/api/release.ts`:

1. `candidate()` takes the exact set of revisions and dependencies of an asset and computes the bundle hash and the preview hash.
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

## Notes

`apps/api/notes.ts` keeps the notes the user writes in the Studio, for the Vite plugin (`tools/vite-studio-notes.ts`), the API and `tools/studio-note.mjs`. In the project's `annotations/` folder, notes.json is the list, notes.md says the same to a reader, in English, and `shots/` has the picture of the moment of each note.

- **Who wrote it.** Each entry of a note's `history` carries `by`. The Studio writes none, because only the user writes there, and the API then answers `user`. A program is `agent` unless it gives a name (`X-Studio-By`, or `--by` on the command line).
- **Who closes it.** Through the API a program may set `working` or `fixed`. Only the user, in the Studio, sets a note to done or opens it again.
- **Several writers.** A change reads, edits and writes the list while it holds the file notes.lock, and puts the new file in place whole. A lock left by a program that was stopped is taken after two seconds.
- **An older copy.** The page sends its whole copy of a note, and an agent or another window may have answered since it read it. `saveNote()` joins the two, on a computer and on the server alike: every stored entry stays as it is, and what the user just did comes after them, so the state is the one they pressed. The page gets the joined note back and shows it. A state that a program sends without an entry is kept too, but not from a copy that is older than the stored note.
- **Clocks that are off.** A new entry gets the time of the server that keeps the note, or 1 ms after the last entry where a clock that was ahead wrote that one. The page's own time counts only for the first entry of a new note. So the times in every copy go up in the order of writing, and `joinNotes()`, which joins the two copies of a delivery, sorts by time alone, with equal times in a fixed order: this computer and the Studio online end with the same history and the same state. A history from before this rule may be out of order; its next delivery sorts it.

These are not the rows of the table `notes`: those are remarks on a revision, written on the admin page, at `.../revision-remarks`. Their first address, `.../notes`, still answers.

## HTTP API

`apps/api/routes/` is the one table of every address: who may call it, what it is for, what goes in, what comes out, its refusals and an example (`store.ts` for the local API, `workshop.ts` for the characters, `studio.ts` for what only the Studio's server has). Everything else reads it:

- `server.ts` finds the row of a call, checks the key, the path, the query and the body by it, and has one function per row; `avatar/studio.mjs` lets through only the addresses in it.
- `GET /studio-api/v1/openapi/<group>.json` gives one group of it as OpenAPI 3.1 (`openapi.ts`), `/studio-api/v1/openapi.json` all of it, without a key. The groups are `GROUPS` in `route.ts`.
- [The pages of the API](../reference/http-api.md), a first one and one for each group, are written from it by `node tools/studio/api-doc.mjs --write`; without `--write` the script checks them.
- `tests/api-calls.mjs` calls the addresses of the store and the Studio's server, compares the answers with those recorded before the table was made, and checks each against its row. Then it sends every example as its page prints it (`tests/lib/api-examples.mjs`).

A new address is a row and its function, and a place for its example in `tests/lib/api-examples.mjs`. One id in an example means one thing everywhere in the table; its other names (`my-game`, `hero`) stand for those of an installed project, given in `projects/<id>/catalog/examples.json`, and the pages print these. A row also says what an agent may do with the call (`agent`: `look`, `edit`, `asked` or `never`), and the agent key opens no more than that.

- **Keys.** On each start the server makes four random keys per project and writes them to `sessions/<project>/`: `read` looks, `agent` also changes what the user lets agents change, `owner` changes everything, `worker` only takes jobs. `sessions/create.key` only makes projects. The projects come from the registry's policy ([Projects](#projects)): every installed package and local project, or the allow list in `AAA_PROJECTS` (or `AAA_PROJECT`) plus the local projects.
- **Contents.** `GET .../contents` lists what a project has, by id. For an installed package the list is `projects/<id>/catalog/contents.json`, which `node tools/studio/contents.mjs <build> --write` reads from an open, hidden and muted page, because the clips and effects are code; the gate compares it with the build. A project made in the Studio has the effects of that list and nothing else of it (`shippedContents()` in `registry.ts`). Saved models and finished characters come from the store. A `private` one shows its id and its name, nothing more.
- The server checks that `Host` and `Origin` are exactly `127.0.0.1:<cổng>` (`<cổng>` = the port), accepts only GET and POST, JSON bodies up to 32 MB, a model's file up to 90 MB, a 30 s timeout, and sends a strict CSP. `/health`, `/studio-api/v1` and the description need no key.
- Owner write commands must have an `Idempotency-Key`, except those of the working document, which name a `request` instead. Results are stored in `requests`. Sending the same key again returns the old result. The same key with different content returns `KEY_CONFLICT`.
- A refusal returns `{code, message, hint, requestId, retryable, fieldErrors}`: a stable code, what happened, and what to do. `apps/api/faults.ts` is the one table of codes. A code has the same status, sentence and hint on the local API, the development server and the hosted server; the workshop's codes (lower case, `{error: {code, message, hint}}`) are in the same file.
- The admin page (`apps/api/index.html`, `apps/api/app.js`, `apps/api/style.css`) is at the backend's `/`. The machine owner pastes the owner key to view the catalog, prepare bundles, review, release, submit jobs and write remarks.

## Characters

Round A2 of the [character workshop plan](../planning/charakuru.md) puts each project's characters in its own store and mounts the avatar engine (`apps/api/avatar`, from the Charakuru kit 2.0.0) under the project. `apps/api/avatar/studio.mjs` maps the routes to the engine's handlers; the engine's own server (`apps/api/avatar/server.mjs`, `/api` on port 8766) stays for tests and agents without the Studio.

- **Store.** `AAA_HOME/projects/<project>/avatars/` holds the character folders directly (`store/paths.mjs` `isProjectStore`). The engine asks a shelf (`store/folders.mjs`), so the same code runs on the server's rows and bucket ([plan](../planning/hosted-accounts.md#what-h4-built)); scripts go on naming folders. Writing a character follows the engine's rule: files first with their SHA-256, then `project.json` in one rename, refused when it changed since it was read. `project.json` stays the kit's `charakit` format (version 4–6), so a `.charakit` exported here opens in the kit. A project's store defaults its agent texts to English.
- **Large files.** A `.charakit`, a thumbnail and a motion wait in the computer's temporary folder until they are there whole, never in memory (`bodyFile` in `apps/api/avatar/server-api.mjs`). Of a `.charakit` only the list of its files and `project.json` (8 MB at most) are read into memory; each file is then unpacked by itself, straight to where it goes, and checked against its size, CRC and SHA-256 (`store/kit.mjs`). So one of 1 GB needs hardly more memory than a small one. An FBX is still opened in memory, which is why the server's store refuses the user's own models with the code `hosted`.
- **Where it runs.** On the Vite server in dev and preview (`tools/vite-avatars.ts`), for the projects of `projects/` and AAA_PROJECTS, only through `fromStudio` (loopback, same origin), and every write must carry `X-Studio: 1`. When another process holds `writer.lock` and the local API answers `/health`, Vite forwards the request to the API with the project's owner key and `X-Avatar-Callback` (its own address). On the local API the routes need the project's owner key (the read key may only GET); they also take PUT, PATCH, DELETE and HEAD, and bodies that are not JSON. Vite no longer takes `/api`, `/__vrm/api` or, since round A9, any `/__vrm/` route.
- **Callback.** A request's text names the exact address to call back: the project's routes on the server the screen used (`http://<host>/studio-api/v1/projects/<project>/avatars`). `pipelines/avatar/agent-session.mjs` takes that address, sends `X-Studio: 1`, and adds the agent key from `AAA_HOME/sessions/<project>/agent.key` when the address is the local API's port.
- **Motion files.** `motions/motions.json` lists the files of the project's shelf (`apps/api/motions.ts`): name, SHA-256, how far each may go, its author, source and licence, by the names and rules of a model's rights. A new file that says something of itself in its `extras` answers what nobody said, and of the two words on how far it may go the stricter one counts. A list from before that says less is read as `private`, and the first change writes the rest down. A list that cannot be read refuses every change with `broken_motions`, and no file is touched. A file that is taken out stays in the list with its time and can be put back as it was. On this computer it stays until the project goes; on the server `apps/api/tidy.ts` clears it away with the deleted models, and until then it counts for the account. Somebody who edits a shared project adds, names and takes out files; how far one may go only the owner says.
- **Index.** After every write that succeeds, and for every project when the local API starts, `syncIndex()` reads the store (characters and **request.json**) and `indexAvatars()` updates `assets` (head 0 until the character has catalog revisions) and `avatars`; a character gone from the store is marked `trashed`. **Hoàn tất**, and an agent's `complete` on a finished character, keep the finished VRM (the same bytes as `export.vrm`) as an object and a numbered row in `avatar_versions`. The index is derived: the folders are the source of truth.
- **Versions** (round A8). The version just kept, or the one that already had the same bytes, becomes the character's version in use (`avatar_current`). Going back to an earlier version is picking it (`POST <base>/<id>/versions/<n>/pick`); the next finished change is numbered after the newest and is in use again. The versions stay when the character is deleted (`trashed`). The Nhân vật and Hoạt ảnh workspaces open the version in use of every character that has one (`apps/studio/characters/project.ts`). A request for the versions waits for the writes before it to reach the index, so a list read right after Hoàn tất has the new version.
- **Request state across processes.** The request store re-reads **request.json** when it changed on disk, so Vite and the local API can serve a project one after the other.
- **Time limit (round A7, not in the kit).** A request waiting on the agent (`copied`, `lock`, `run`) with no sign from it for `REQUEST_LIMIT_MS` (30 minutes; `apps/api/avatar/requests/store.mjs`) is stale: the request and the list's `job` carry `seenAt` (the copy, a begin, a resumed begin or a progress), `staleAt` and `stale`. Nothing ends by itself: the screen either cancels it (the character goes back as at begin) or closes it (`close`: ended as `expired`, what the agent saved stays, like a failure). A later report on a closed request gets the code `cancelled` ("Timed out…"), so `agent-session.mjs` stops with exit 2.
- **How a request ended (HU8, not in the kit).** The store keeps for each ended request its kind and its true `end` beside the kit's `reason`, which is `cancelled` for two different things: `finished`, `stopped` (while the agent worked), `withdrawn` (before it began), `failed` (the user closed the error) or `expired`. `complete` also compares what the kind had to make again (`made()` in `apps/api/avatar/requests/kinds`) with the state kept at begin, by SHA-256, and names what is the same (`same`) in its answer and in the kept entry; it refuses nothing for it. On this computer a character's row in the list carries its ended requests, the newest first (`ended`), so a page that did not read for a while can tell each of them; an entry from before this has no kind and is left out.

Every route, under `/studio-api/v1/projects/<project>/avatars` (`<base>`), with what it takes and answers: [characters](../reference/http-api/characters.md), [their steps](../reference/http-api/making.md), [requests to an agent](../reference/http-api/requests.md), [motions and settings](../reference/http-api/workshop.md). What that page does not say:

- An address that is not in the table answers 404 before the engine sees it. Refusals are `{error: {code, message, hint}}` on both servers; only a wrong key, `Host` or `Origin` on the local API answers in the API's own `{code}` form.
- A character made, imported or copied gets a new id. **Restore** brings back the one deleted last under its id with everything its folder held: 404 when there is none, 409 when the id is in use again.
- `<base>/versions` and what is below a version are read from SQLite, not from the engine's folders.
- A lower level of a version (`lod/<1 or 2>.glb`) answers 404 until `pipelines/avatar/lod.mjs` has made it; `<base>/versions` then lists its `levels` (URL, distance, triangles).

Old characters of the kit are copied in by `pipelines/avatar/import-legacy.mjs` ([operations](../operations/local.md#copying-the-kits-old-characters)). Tests: `tests/avatar-store.mjs` (two projects, the import, dev, preview and the local API, the index), `tests/avatar-versions.mjs` (the versions on the local API and in SQLite), `tests/avatar-requests.mjs` (every state of a request with a simulated agent, the time limit, the errors) and `tests/studio-guard.mjs` (the refusals).

## MCP

The server `aaa-studio` shows an agent what a project contains, and changes single things of it while the user lets it. Its tools are on [a page made from the code](../reference/mcp-tools.md); how to connect it is under [the local store](../operations/local.md#mcp). It speaks the specification of 2026-07-28 and the older handshake, through version 2 of the MCP library.

| File | Does |
|---|---|
| `index.mjs` | Starts it. Plain JavaScript with no package: on a clone without its packages, or with an older Node, it still answers, with one tool that says what to run |
| `server.ts` | Offers the tools, the documents (`studio://docs/…`) and the skills of `.agents/skills`; holds the words every agent reads first |
| `tools.ts` | The tools that look: name, description, what each takes and answers |
| `changes.ts` | Those that change something |
| `foreign.ts` | A motion file of another program for `give_motion`: made into a `.vrma` beside it for the length of the call (`tools/motion/vrma.mjs`) |
| `send.ts` | The one that sends a project to the user's account online; `receive.ts` is its other end, on a server |
| `pages.ts` | The documents by path, a long one by its headings |
| `packages.ts` | The eight tools for release packages, only with `--packages` |
| `window.ts` | Those that work in a window the user opened to agents, and the pictures, films and checks of the hidden browser |
| `kept.ts` | What a window tells of a model the user keeps to themself |
| `api.ts` | The one way to the store: HTTP with the project's `read` key for the rows of the route table marked `look`, with its `agent` key for `edit` and `asked`; a row marked `never` has no way at all |

- **It starts the API** (`apps/api/server.ts`) when none answers on `AAA_PORT`, as its child. The API ends with the server, also when that is killed, and after five minutes without a call and with no project on its way. The Studio's dev server uses it while it runs, as it does any other. Two servers share one API; when the first ends, the second starts its own.
- **The project** is an argument of every tool, else `--project` or `AAA_PROJECT`, else the one installed package.
- **A private model** is its id and its name. A note's picture is not sent when the note names such a model: a picture goes to whoever runs the agent's model.
- **Changes** ([changes.ts](../../apps/api/changes.ts)) are named one by one and made on the newest version of the working document, in one transaction: together or not at all. The new revision keeps in its metadata what changed, from what to what, and the name the agent's program gave when it connected. **Undo** is a new revision too: it puts back what is still as that call left it and names the rest. An agent never undoes an undoing.
- **Whether agents may** is the last `agents` line of the project's `audit_events`; none means they only look. The API refuses the agent key everything marked `edit` until then (`AGENTS_LOOK_ONLY`). The steps of a workshop request need no switch, because the user made the request. The Studio's own address asks for no key, so the switch is a rule for the tools and no wall against a program of this computer.
- **A model** comes from `projects/<project>/inbox` by its bare name, at most 90 MB, and is saved as `private` whatever the agent says. A **motion file** comes from there too: a `.vrma` as it is, an `.fbx`, `.glb` or `.gltf` only by the tools of this computer, with the rights that the agent names and what the file says itself.
- **An answer** stays under 24,000 characters, about 6,000 tokens. Lists have pages. A refusal is a sentence that says what to do.
- **An open window** ([`tools/vite-studio-window.ts`](../../tools/vite-studio-window.ts), only on the development and preview servers). A window whose switch is on holds one line open to the Studio's server (`/__studio/windows/line`); the server keeps the list of such windows in memory, hands one call at a time to the window and brings its answer back. A window that is not open to agents is in no list, so a call cannot reach it. The switch lives in the page alone: no setting, link or call turns it on. Esc, **Stop**, a reload or a closed tab end the line, and the call that waits is told so.
- **In the page** (`apps/studio/agent/`) `act.ts` does the call, `marks.ts` says for every command whether an agent may look with it, change with it or not use it, and `frames.ts` keeps the picture moving while the window is covered. A command without a mark is refused.
- **A picture** is the stage as JPEG, at most 1,280 pixels wide.
- **A model the user keeps to themself**, or one the project's lists do not know, is told by its id and its name: whatever an agent's program reads goes to whoever runs its model. Every answer of a window goes through `kept.ts` for that, and every refusal in the page's own words. The page marks a refusal that names nothing of who stands there, or is a command's own reason (`No.plain` in `act.ts`); the server of the windows marks its own. One without a mark, as an older Studio sends them, is told by a neutral sentence. The rights are asked once the answer is here, since the user may take them back or put another file in the model's place meanwhile; what a hidden browser made is judged the same way, and a film is deleted again. When they cannot be asked after a command has run, the answer says that it ran and tells no more.
- **Of the scene** the page tells an agent only what shows. Models that stood there before stay in it, hidden, and the Shader tab still holds their values: `shader.scan` gives an agent the materials that are drawn now, the link in an answer has the values held on those, and a job that began on another item is "a long job". The user's own list and link have all of it.

## Backup and checks

`apps/api/backup.ts`:

- **Snapshot** uses the SQLite Backup API and refuses while any release is still `publishing`. It copies objects, release folders, the characters' folders (without a file that is just being written), notes with their pictures, the reference videos and pictures, and the editor's copies, with their hashes, then writes last-backup.json. Left out: the models' pictures (`pictures/`, drawn again), the keys, and what is being built in `staging/`.
- **Restore** only goes into a new local folder that does not exist yet. It checks every file's hash, `integrity_check`, `foreign_key_check`, and compares the state with the backed-up copy.
- **Check** reports free space, WAL size, the last backup, expired leases, missing objects and orphan objects, along with an integrity check.

Commands: [AAA Studio local](../operations/local.md).

## Current limits

- Local projects and packages save their working document and character index in SQLite. Notes with pictures are files in the project's `annotations/`. Finished VRM versions have their own index.
- If the Vite server's own index write and an editor save meet on `writer.lock` in the same instant, one of them is skipped (the index catches up at the next change) or answers `STORE_UNAVAILABLE`.
- The worker only has the `verify` runner.
- One Windows user, many projects. Isolation per project is logical: anyone who can read the DB file can read every project.
