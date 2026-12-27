# Characters

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/characters.json`.

## characters.list

The characters in the workshop, the last changed first.

- `GET /studio-api/v1/projects/{project}/avatars`, with the key `owner` or `read`
- On the Studio's own server: the same address
- On a hosted Studio: `GET /api/v1/projects/{project}/avatars`
- An agent: look
- Get `Character[]`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars
Authorization: Bearer <read.key>
```

```json
[
  {
    "id": "c_4k2m9x1a",
    "name": "Knight",
    "updatedAt": "2026-12-24T09:30:00.000Z",
    "step": "rig",
    "level": 0,
    "finished": false,
    "job": null,
    "thumb": {"kind":"none","url":null}
  }
]
```

## characters.create

Starts a new character.

- `POST /studio-api/v1/projects/{project}/avatars`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Send `{ name?: string }`
  - `name`: 1 to 200 characters; "New character 1" and so on when left out.
- Get (201) `Character`
- Refused with `invalid_name`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars
Authorization: Bearer <owner.key>
Content-Type: application/json

{"name":"Knight"}
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "source",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null}
}
```

## characters.import

Adds the character in a .charakit file.

- `POST /studio-api/v1/projects/{project}/avatars/import`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Send the .charakit file, at most 1 GB, also unpacked
- Get (201) `Character`
- Refused with `invalid_kit`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/import
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< knight.charakit
```

```json
{
  "id": "c_5n3p7w2t",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null}
}
```

## characters.read

One character, with what the model says about its maker and the addresses of its files.

- `GET /studio-api/v1/projects/{project}/avatars/{character}`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `CharacterDetail`
- Refused with `broken`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a
Authorization: Bearer <read.key>
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null},
  "info": {
    "name": "Knight",
    "author": "Maker",
    "version": "1.0",
    "contact": "",
    "avatar": "everyone",
    "commercial": "personalNonProfit",
    "modify": "prohibited",
    "credit": "required"
  },
  "vrmSize": 0,
  "gazeScale": 1,
  "integrated": false,
  "files": {"source":null,"vrm":null,"expressions":null}
}
```

## characters.rename

Gives a character another name.

- `PATCH /studio-api/v1/projects/{project}/avatars/{character}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ name: string }`
- Get `Character`
- Refused with `invalid_name`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a
Authorization: Bearer <owner.key>
Content-Type: application/json

{"name":"Knight"}
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null}
}
```

## characters.delete

Puts a character in the bin; restore brings it back.

- `DELETE /studio-api/v1/projects/{project}/avatars/{character}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `{ ok: true, id: string }`
  - `id`: The id of the character.
- Refused with `in_use`, `locked`

```http
DELETE http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a
Authorization: Bearer <owner.key>
```

```json
{"ok":true,"id":"c_4k2m9x1a"}
```

## characters.restore

Takes a character back out of the bin.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/restore`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `Character`
- Refused with `conflict`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/restore
Authorization: Bearer <owner.key>
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null}
}
```

## characters.duplicate

Makes a copy of a character.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/duplicate`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ name?: string }`
- Get (201) `Character`
- Refused with `invalid_name`, `missing_file`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/duplicate
Authorization: Bearer <owner.key>
Content-Type: application/json

{}
```

```json
{
  "id": "c_9z8y7x6w",
  "name": "Knight (copy)",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"none","url":null}
}
```

## characters.picture

Sets the picture of a character in the list.

- `PUT /studio-api/v1/projects/{project}/avatars/{character}/thumbnail`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Query `kind` (may be left out): `"custom" | "snapshot"`
- Send a picture (PNG, JPEG, WebP, GIF) or a short video (MP4, WebM), at most 100 MB
- Get `Character`
- Refused with `invalid_thumbnail`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/thumbnail?kind=custom
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< picture.png
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "rig",
  "level": 0,
  "finished": false,
  "job": null,
  "thumb": {"kind":"image","url":"/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/thumb/custom.png?v=1"}
}
```

## characters.file

A file of a character's folder; it takes a byte range.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/files/{path}`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `path`: The path inside the folder, for example project.json. `string`
- Get the file, under its own type
- Refused with `missing_file`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/project.json
Authorization: Bearer <read.key>
```

## characters.vrm

Exports a finished character as a VRM.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/export.vrm`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get the VRM
- Refused with `missing_file`, `no_vrm`, `not_finished`, `broken`, `broken_file`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/export.vrm
Authorization: Bearer <read.key>
```

## characters.kit

Exports a character with everything it was made from, to import elsewhere.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/export.charakit`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get the .charakit file
- Refused with `missing_file`, `broken`, `broken_file`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/export.charakit
Authorization: Bearer <read.key>
```

## finished.list

The finished characters with their versions.

- `GET /studio-api/v1/projects/{project}/avatars/versions`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Get `FinishedCharacter[]`
- Refused with `store_busy`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/versions
Authorization: Bearer <read.key>
```

```json
[
  {
    "id": "c_4k2m9x1a",
    "name": "Knight",
    "status": "active",
    "current": 1,
    "versions": [
      {
        "version": 1,
        "hash": "e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468",
        "bytes": 904812,
        "created": 1798000000000,
        "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/versions/1.vrm"
      }
    ]
  }
]
```

## finished.vrm

The VRM of one version; send its ETag in If-None-Match and an unchanged one answers 304.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}.vrm`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Get the VRM
- Refused with `store_busy`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/versions/1.vrm
Authorization: Bearer <read.key>
```

## finished.pick

From now on the project uses this version.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/pick`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Get `FinishedCharacter`
- Refused with `store_busy`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/versions/1/pick
Authorization: Bearer <owner.key>
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "status": "active",
  "current": 1,
  "versions": [
    {
      "version": 1,
      "hash": "e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468",
      "bytes": 904812,
      "created": 1798000000000,
      "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/versions/1.vrm"
    }
  ]
}
```

## finished.level

A lighter model of one version for seeing it from afar, once pipelines/avatar/lod.mjs has made them.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/lod/{level}.glb`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Path `level`: `"1" | "2"`
- Get the model
- Refused with `store_busy`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/versions/1/lod/1.glb
Authorization: Bearer <read.key>
```

## Shapes

- **Character**: A character as the workshop's list shows it. `{ id: string, name: string, updatedAt: string, step: string, level: integer, finished: boolean, job: WorkshopJob | null, ended?: EndedJob[], kept?: KeptJob, thumb: { kind: string, url: string | null }, error?: string }`
  - `id`: The id of the character.
  - `step`: Where the character is: source, images, candidates, proportion, rig, expressions, review, or finished.
  - `ended`: How its last requests ended, the newest first, on the user's own computer. A project keeps 30 in all.
  - `kept`: Its last job, when it can still be taken back, on the user's own computer.
  - `error`: Why the character cannot be opened.
- **CharacterDetail**: One character with its model information and the addresses of its files. `{ id: string, name: string, updatedAt: string, step: string, level: integer, finished: boolean, job: WorkshopJob | null, ended?: EndedJob[], kept?: KeptJob, thumb: { kind: string, url: string | null }, error?: string, info: { name: string, author: string, version: string, contact: string, avatar: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial: "personalNonProfit" | "personalProfit" | "corporation", modify: "prohibited" | "allowModification" | "allowModificationRedistribution", credit: "required" | "unnecessary" }, vrmSize: integer, gazeScale: number, integrated: boolean, files: { source: string | null, vrm: string | null, … }, … }`
  - `id`: The id of the character.
  - `step`: Where the character is: source, images, candidates, proportion, rig, expressions, review, or finished.
  - `ended`: How its last requests ended, the newest first, on the user's own computer. A project keeps 30 in all.
  - `kept`: Its last job, when it can still be taken back, on the user's own computer.
  - `error`: Why the character cannot be opened.
  - `integrated`: The expressions are on the body.
- **EndedJob**: How a request to an agent ended. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", end: "finished" | "stopped" | "withdrawn" | "failed" | "expired", to?: "source" | "images" | "candidates" | "proportion" | "rig" | "expressions" | "review", discarded?: boolean, at: string, same?: string[] }`
  - `id`: The id of the request.
  - `end`: finished; stopped by the user while the agent worked, or withdrawn before it began (the character is as it was); failed, and the user closed it; expired: closed after 30 minutes without a report. The original steps keep partial saves after failure or expiry.
  - `to`: Destination when it differs from the original steps. A Wizard edit on a finished character returns to Test run.
  - `discarded`: A failed or overdue Wizard job was discarded. The character is unchanged.
  - `same`: What the job had to make again and that is as it was before: pictures by their key (head-front, body-back …), head or body, expressions, or model. Left out when there is nothing to name.
- **FinishedCharacter**: A finished character: each of its versions, newest first, and the one the project uses. `{ id: string, name: string, status: string, current: integer, versions: { version: integer, hash: sha256, bytes: integer, created: integer, url: string, levels?: { url: string, distance: number, triangles: number }[] }[] }`
  - `id`: The id of the character.
  - `versions[].created`: Milliseconds since 1970.
- **KeptJob**: The last job of an agent on a character, while the state from before it is kept, and which of the two states the character has now. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", end: "finished" | "failed" | "expired", at: string, side: "before" | "after" }`
  - `id`: The id of the request.
  - `side`: before: as the character was when the job began; after: with what the job made.
- **WorkshopJob**: How far an agent is with a request. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", stage: string, from: string, to: string | null, steps: string[], index: integer, line: string, progress: number, error: any, … }`
  - `id`: The id of the request.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
