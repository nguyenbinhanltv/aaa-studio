# Working document

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/document.json`.

## document.read

The working document at its newest revision.

- `GET /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `GET /__studio/projects/{project}/editor`
- An agent: never
- Get `Document`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `PROFILE_CONFLICT`, `PROJECT_CONFLICT`, `BAD_MODEL`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
```

```json
{
  "project": "harbour",
  "revision": 7,
  "state": {
    "note": "Second pass on the sword",
    "removed": [],
    "labels": {"keeper":"Lead"},
    "cues": {},
    "presets": "",
    "shaders": "",
    "prism": "",
    "view": "",
    "models": [{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],
    "extensions": {"cue-levels":{"version":1,"data":{"clang":0.8}}}
  },
  "modelHashes": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"
  },
  "modelRights": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": {"scope":"private","author":"","source":"","licence":"","forbids":false}
  },
  "backups": [],
  "backupTimes": [],
  "savedAt": 1798000000000
}
```

## document.events

Tells each save of the working document as it happens, whoever made it, until the caller hangs up. The first event is the save the project has now; a project never saved has none yet. Read the document again when "revision" is above the one you have. A client that lost the line calls again and is told the newest.

- `GET /studio-api/v1/projects/{project}/events`, with the key `owner` or `read`
- On the Studio's own server: `GET /__studio/projects/{project}/events`
- An agent: look
- Get Server-Sent Events named `saved`; the data of each is `{project, revision, at, by}`, as in history

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/events
Authorization: Bearer <read.key>
```

## document.save

Saves the working document as a new revision; with "upload", also a new model, or a new version of one. A change nobody has seen is never lost: a save from an older revision is refused, and "request" (a UUID of yours) makes a save that is sent twice count once. "upload" names a file sent before by its "hash", or holds a small one as "base64". Send the whole "state": what is left out of it is refused, except "extensions" and the four old fields. A model may be marked "redistributable" only by the user. An invited writer cannot change the private parts motion.layers and shader.actors. Send motion.team changes only when the document includes motionTeam. Omit that part to preserve it or send an empty entry map to clear it.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "save", base: integer | 0, request?: uuid, state: { note: string, removed: id[], labels: { <id>: string }, view: string, models: { id: id, label: string, rev: integer }[], cues?: { <id>: number }, presets?: string, shaders?: string, prism?: string, extensions?: any }, upload?: { label: string, hash?: sha256, base64?: base64, replace?: id }, rights?: ({ scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, id: id, hash: sha256 })[] }`
  - `state.extensions`: Every tool's part: { "`<id>`": { "version": 1, "data": … } }. Left out, the parts stay as they are.
  - `upload.hash`: Of a file sent before (POST .../models).
  - `upload.base64`: Or the file itself, for a small one.
- Get `Document`
- Refused with `MISSING_ARTIFACT`, `RIGHTS_STALE`, `STALE_BASE`, `EXTENSION_LIMIT`, `JSON_LIMIT`, `BAD_EXTENSION`, `EXTENSION_CONFLICT`, `EXTERNAL_URI`, `INVALID_GLB`, `RIGHTS_FORBIDDEN`, `RIGHTS_INCOMPLETE`, `UNKNOWN_MODEL`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{
  "action": "save",
  "base": 7,
  "request": "e4b7c1a8-92d3-4f05-8a6b-1c3d5e7f9a20",
  "state": {
    "note": "Second pass on the sword",
    "removed": [],
    "labels": {"keeper":"Lead"},
    "view": "",
    "models": [{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],
    "extensions": {"cue-levels":{"version":1,"data":{"clang":0.8}}}
  }
}
```

```json
{
  "project": "harbour",
  "revision": 8,
  "state": {
    "note": "Second pass on the sword",
    "removed": [],
    "labels": {"keeper":"Lead"},
    "cues": {},
    "presets": "",
    "shaders": "",
    "prism": "",
    "view": "",
    "models": [{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],
    "extensions": {"cue-levels":{"version":1,"data":{"clang":0.8}}}
  },
  "modelHashes": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"
  },
  "modelRights": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": {"scope":"private","author":"","source":"","licence":"","forbids":false}
  },
  "backups": [],
  "backupTimes": [],
  "savedAt": 1798000000000
}
```

## document.reset

Empties the working document, after keeping a copy of it.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "reset", base: integer, request?: uuid }`
- Get `Document`
- Refused with `STALE_BASE`, `BACKUP_FAILED`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"reset","base":8}
```

```json
{
  "project": "harbour",
  "revision": 9,
  "state": {
    "note": "",
    "removed": [],
    "labels": {},
    "cues": {},
    "presets": "",
    "shaders": "",
    "prism": "",
    "view": "",
    "models": [],
    "extensions": {}
  },
  "modelHashes": {},
  "modelRights": {},
  "backups": [8],
  "backupTimes": [1798000000000],
  "savedAt": 1798000000000
}
```

## document.restore

Brings back a save that is still kept, as a new revision. None is taken away. A model that was deleted for good since is left out; "saved" names it before.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "restore", base: integer, revision: integer, request?: uuid }`
- Get `Document`
- Refused with `STALE_BASE`, `NO_BACKUP`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"restore","base":9,"revision":8}
```

```json
{
  "project": "harbour",
  "revision": 10,
  "state": {
    "note": "Second pass on the sword",
    "removed": [],
    "labels": {"keeper":"Lead"},
    "cues": {},
    "presets": "",
    "shaders": "",
    "prism": "",
    "view": "",
    "models": [{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],
    "extensions": {"cue-levels":{"version":1,"data":{"clang":0.8}}}
  },
  "modelHashes": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"
  },
  "modelRights": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": {"scope":"private","author":"","source":"","licence":"","forbids":false}
  },
  "backups": [8],
  "backupTimes": [1798000000000],
  "savedAt": 1798000000000
}
```

## document.saves

When the working document was saved and who said they saved it, newest first, 50 at a time: each save that can be brought back. An account online keeps as many as its plan says; everywhere else all of them stay.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "saves", before?: integer }`
- Get `{ project: string, revisions: ({ revision: integer, at: integer, by: string | null, action: "save" | "reset" | "restore" | "change" | "undo" | "deliver" | null, changes?: Change[], undoes?: integer })[], next: integer | null }`
  - `revisions[].at`: Milliseconds since 1970.
  - `revisions[].by`: "Studio" for its own page, else the name the program gave; null when it gave none.
  - `revisions[].action`: "deliver": the project came whole from another Studio.
  - `revisions[].changes`: What an agent changed with this one, or what undoing one changed back.
  - `revisions[].undoes`: The revision this one undid.

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"saves","before":9}
```

```json
{"project":"harbour","revisions":[{"revision":8,"at":1798000000000,"by":null,"action":"save"}],"next":null}
```

## document.saved

The working document as one save left it, to hold it against the present one before it is brought back.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "saved", revision: integer }`
- Get `SavedDocument`
- Refused with `MISSING_ARTIFACT`, `BAD_MODEL`, `NO_BACKUP`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"saved","revision":7}
```

```json
{
  "project": "harbour",
  "revision": 7,
  "state": {
    "note": "Second pass on the sword",
    "removed": [],
    "labels": {"keeper":"Lead"},
    "cues": {},
    "presets": "",
    "shaders": "",
    "prism": "",
    "view": "",
    "models": [{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],
    "extensions": {"cue-levels":{"version":1,"data":{"clang":0.8}}}
  },
  "modelHashes": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"
  },
  "modelRights": {
    "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60": {"scope":"private","author":"","source":"","licence":"","forbids":false}
  },
  "backups": [],
  "backupTimes": [],
  "savedAt": 1798000000000,
  "gone": []
}
```

## Shapes

- **Change**: One thing that was changed. `{ change: "level" | "name" | "skill-preset" | "shader-preset" | "note" | "model" | "placed-effect" | "placed-sound" | "effect" | "given" | "asset-name" | "asset" | "part" | "meant" | "motion-edit", id: string, name?: string, where?: { effect?: string, sound?: string, item: string, itemName?: string, clip?: string, frame?: integer }, how: "added" | "changed" | "removed", from?: string | number, to?: string | number }`
  - `id`: The sound's level, the model, the name of the preset, the id of the placed effect or sound, of the mark, or the effect; a motion given, as "`<item>` `<motion>`", or the item alone for how far its arms hang from the body; the asset; the part of a tool; "note" for the project's note.
  - `where`: Of a placed effect or sound: its id in the library, the item it is on, its clip, and the frame it begins at. Of a mark: the item, the clip and the worst frame. Of a motion given: the item.
  - `from`: What it was: a level, a name, a version, or the words of the note.
- **Document**: The working document of a project: everything the Studio saves. `{ project: string, revision: integer, state: { note: string, removed: id[], labels: { <id>: string }, cues: { <id>: number }, presets: string, shaders: string, prism: string, view: string, models: { id: id, label: string, rev: integer }[], extensions: { <string>: { version: integer, data: any } } }, modelHashes: { <id>: sha256 }, modelRights: { <id>: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, forbids: boolean } }, backups: integer[], backupTimes: integer[], motionTeam?: true, savedAt?: integer }`
  - `revision`: The number to send as "base" with the next save; 0 before the first.
  - `state.removed`: Items of the project's own list that are hidden.
  - `state.labels`: New names of items.
  - `state.cues`: Old field of the part "cue-levels".
  - `state.presets`: Old field of the part "vfx.presets".
  - `state.shaders`: Old field of the part "shader.presets".
  - `state.prism`: Old field of the part "prism.presets".
  - `state.models`: The saved models in use, each at one version.
  - `state.extensions`: Each tool's own part, by its id.
  - `backups`: The revisions a reset kept.
  - `motionTeam`: Present only for a project enabled for Team copies. A public link never includes it. It grants no write access.
  - `savedAt`: When this revision was saved; left out before the first save.
- **SavedDocument**: The working document as an earlier save left it. `{ project: string, revision: integer, state: { note: string, removed: id[], labels: { <id>: string }, cues: { <id>: number }, presets: string, shaders: string, prism: string, view: string, models: { id: id, label: string, rev: integer }[], extensions: { <string>: { version: integer, data: any } } }, modelHashes: { <id>: sha256 }, modelRights: { <id>: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, forbids: boolean } }, backups: integer[], backupTimes: integer[], motionTeam?: true, savedAt?: integer, gone: { id: id, label: string }[] }`
  - `revision`: The number to send as "base" with the next save; 0 before the first.
  - `state.removed`: Items of the project's own list that are hidden.
  - `state.labels`: New names of items.
  - `state.cues`: Old field of the part "cue-levels".
  - `state.presets`: Old field of the part "vfx.presets".
  - `state.shaders`: Old field of the part "shader.presets".
  - `state.prism`: Old field of the part "prism.presets".
  - `state.models`: The saved models in use, each at one version.
  - `state.extensions`: Each tool's own part, by its id.
  - `backups`: The revisions a reset kept.
  - `motionTeam`: Present only for a project enabled for Team copies. A public link never includes it. It grants no write access.
  - `savedAt`: When this revision was saved; left out before the first save.
  - `gone`: Models of that save that were deleted for good since. They are left out here, and would be when it is brought back.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
