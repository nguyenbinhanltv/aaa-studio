# Motions and settings of the workshop

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/workshop.json`.

## motions.list

The motions of the project to try a character with.

- `GET /studio-api/v1/projects/{project}/avatars/motions`, with the key `owner` or `read`
- On the Studio's own server: the same address
- On a hosted Studio: `GET /api/v1/projects/{project}/avatars/motions`
- An agent: look
- Query `takenOut` (may be left out): Those that were taken out, in place of the others. `"1"`
- Get `MotionFile[]`
- Refused with `broken_motions`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions
Authorization: Bearer <read.key>
```

```json
[
  {
    "id": "m_0a1b2c3d4e",
    "name": "Wave",
    "url": "/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e.vrma",
    "createdAt": "2026-12-24T09:30:00.000Z",
    "sha256": "7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d",
    "rights": {"scope":"private","author":"","source":"","licence":""}
  }
]
```

## motions.add

Adds a motion. Say who made it, under which licence, and what it may be used for, as far as it is known. A file of which nothing is said is "private": only for this project. A file saved by the Studio says these things itself: it fills what is left out, and its own word on what it may be used for counts when it is the stricter one.

- `POST /studio-api/v1/projects/{project}/avatars/motions`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Query `name` (may be left out): Its name, cut at 80 characters; its id when left out. `string`
- Query `scope` (may be left out): What the file may be used for; private when left out. `"private" | "local-test" | "redistributable"`
- Query `author` (may be left out): Who made it. `string`
- Query `source` (may be left out): Where it is from, for example the address of a page. `string`
- Query `licence` (may be left out): What its maker allows. `string`
- Send the VRMA file
- Get (201) `MotionFile`
- Refused with `broken_motions`, `RIGHTS_INCOMPLETE`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions?name=Wave
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< wave.vrma
```

```json
{
  "id": "m_0a1b2c3d4e",
  "name": "Wave",
  "url": "/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e.vrma",
  "createdAt": "2026-12-24T09:30:00.000Z",
  "sha256": "7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d",
  "rights": {"scope":"private","author":"","source":"","licence":""}
}
```

## motions.change

Changes the name of a motion, or what is known of its maker and what it may be used for. Send only what changes; the rights go together.

- `PATCH /studio-api/v1/projects/{project}/avatars/motions/{motion}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `motion`: The id of the motion. `string`
- Send `{ name?: string, rights?: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string } }`
  - `name`: 1 to 200 characters.
- Get `MotionFile`
- Refused with `invalid_name`, `broken_motions`, `RIGHTS_INCOMPLETE`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e
Authorization: Bearer <owner.key>
Content-Type: application/json

{
  "name": "Wave",
  "rights": {"scope":"redistributable","author":"Maker","source":"https://example.com/wave","licence":"CC0"}
}
```

```json
{
  "id": "m_0a1b2c3d4e",
  "name": "Wave",
  "url": "/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e.vrma",
  "createdAt": "2026-12-24T09:30:00.000Z",
  "sha256": "7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d",
  "rights": {"scope":"redistributable","author":"Maker","source":"https://example.com/wave","licence":"CC0"}
}
```

## motions.delete

Takes a motion out of the project; restore puts it back, with the same id and the same file. A hosted Studio keeps it as long as a deleted character, which the plan of the account says, and then takes it away for good. Until then its file counts to the storage.

- `DELETE /studio-api/v1/projects/{project}/avatars/motions/{motion}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `motion`: The id of the motion. `string`
- Get `{ ok: true, id: string }`
- Refused with `broken_motions`

```http
DELETE http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e
Authorization: Bearer <owner.key>
```

```json
{"ok":true,"id":"m_0a1b2c3d4e"}
```

## motions.restore

Puts back a motion that was taken out.

- `POST /studio-api/v1/projects/{project}/avatars/motions/{motion}/restore`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `motion`: The id of the motion. `string`
- Get `MotionFile`
- Refused with `broken_motions`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e/restore
Authorization: Bearer <owner.key>
```

```json
{
  "id": "m_0a1b2c3d4e",
  "name": "Wave",
  "url": "/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e.vrma",
  "createdAt": "2026-12-24T09:30:00.000Z",
  "sha256": "7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d7c1b9e52a4f0836d",
  "rights": {"scope":"redistributable","author":"Maker","source":"https://example.com/wave","licence":"CC0"}
}
```

## motions.file

The file of a motion.

- `GET /studio-api/v1/projects/{project}/avatars/motions/{motion}.vrma`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `motion`: The id of the motion. `string`
- Get the VRMA

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/motions/m_0a1b2c3d4e.vrma
Authorization: Bearer <read.key>
```

## settings.read

The workshop's settings in this project, and the folder its characters are in.

- `GET /studio-api/v1/projects/{project}/avatars/settings`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Get `{ language: "ja" | "en" | "ko" | "zh-CN", theme: "light" | "dark", agent: "claude" | "codex" | null, imageMode: "tripo" | "custom" | null, onboardedVersion: string | null, dataDir: string }`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/settings
Authorization: Bearer <read.key>
```

```json
{
  "language": "en",
  "theme": "light",
  "agent": "claude",
  "imageMode": null,
  "onboardedVersion": null,
  "dataDir": "<AAA_HOME>/projects/harbour/avatars"
}
```

## settings.save

Changes some of the settings.

- `PATCH /studio-api/v1/projects/{project}/avatars/settings`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Send `{ language?: "ja" | "en" | "ko" | "zh-CN", theme?: "light" | "dark", agent?: "claude" | "codex" | null, imageMode?: "tripo" | "custom" | null, onboardedVersion?: string | null }`
- Get `{ language: "ja" | "en" | "ko" | "zh-CN", theme: "light" | "dark", agent: "claude" | "codex" | null, imageMode: "tripo" | "custom" | null, onboardedVersion: string | null, dataDir: string }`
- Refused with `invalid_setting`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/settings
Authorization: Bearer <owner.key>
Content-Type: application/json

{"agent":"claude"}
```

```json
{
  "language": "en",
  "theme": "light",
  "agent": "claude",
  "imageMode": null,
  "onboardedVersion": null,
  "dataDir": "<AAA_HOME>/projects/harbour/avatars"
}
```

## settings.open

Opens the folder of the characters in the file manager of this computer.

- `POST /studio-api/v1/projects/{project}/avatars/settings/open-folder`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Get `{ ok: true, dataDir: string }`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/settings/open-folder
Authorization: Bearer <owner.key>
```

```json
{"ok":true,"dataDir":"<AAA_HOME>/projects/harbour/avatars"}
```

## workshop.app

Which engine answers here; an agent that was given no address looks for it with this.

- `GET /studio-api/v1/projects/{project}/avatars/app`, with the key `owner` or `read` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Get `{ name: string, version: string, appRoot: string }`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/app
Authorization: Bearer <agent.key>
```

```json
{"name":"charakuru","version":"2.0.0","appRoot":"<this repository>"}
```

## Shapes

- **MotionFile**: A motion file of the project, with what it may be used for and who made it. `{ id: string, name: string, url: string, createdAt: string, sha256?: sha256, rights: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string }, takenOut?: string }`
  - `sha256`: Of the file; missing when the file itself is.
  - `takenOut`: When it was taken out; missing for one that is not.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
