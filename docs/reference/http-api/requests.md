# Requests to an agent

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/requests.json`.

## requests.create

Prepare the text to hand to an agent. One request can be open per project. With a Wizard, send the current input.wizard.revision and input.wizard.node in the draft and the copy. For a Tripo step set input.wizard.confirm only after the owner confirms preparing the request. The agent must still ask before each paid operation or external upload.

- `POST /studio-api/v1/projects/{project}/avatars/requests`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Send `{ characterId: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", input?: any, id?: string, text?: string, preview?: boolean }`
  - `characterId`: The id of the character.
  - `input`: What the kind asks for, for example {"note": "…"}.
  - `id`: Of the draft this comes from.
  - `text`: The text, when the user changed it.
  - `preview`: Only a draft to read.
- Get (201, or 200) `{ request: WorkshopRequest, text: string }`
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `request_busy`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests
Authorization: Bearer <owner.key>
Content-Type: application/json

{"characterId":"c_4k2m9x1a","kind":"models"}
```

```json
{
  "request": {
    "id": "r_7d3kq0z8pa",
    "characterId": "c_4k2m9x1a",
    "kind": "models",
    "from": "images",
    "to": "candidates",
    "stage": "copied",
    "steps": [
      "Send the 8 images to Tripo",
      "Generate the head mesh",
      "Generate the body mesh",
      "Receive and register the models"
    ],
    "index": -1,
    "line": "",
    "progress": 0,
    "error": null,
    "input": {},
    "createdAt": "2026-12-24T09:30:00.000Z",
    "updatedAt": "2026-12-24T09:30:00.000Z"
  },
  "text": "[AAA Studio] Knight …"
}
```

## requests.current

The request in progress, or null.

- `GET /studio-api/v1/projects/{project}/avatars/requests/current`, with the key `owner` or `read`
- On the Studio's own server: the same address
- On a hosted Studio: `GET /api/v1/projects/{project}/avatars/requests/current`
- An agent: look
- Get `WorkshopRequest | null`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/current
Authorization: Bearer <read.key>
```

```json
{
  "id": "r_7d3kq0z8pa",
  "characterId": "c_4k2m9x1a",
  "kind": "models",
  "from": "images",
  "to": "candidates",
  "stage": "copied",
  "steps": [
    "Send the 8 images to Tripo",
    "Generate the head mesh",
    "Generate the body mesh",
    "Receive and register the models"
  ],
  "index": -1,
  "line": "",
  "progress": 0,
  "error": null,
  "input": {},
  "createdAt": "2026-12-24T09:30:00.000Z",
  "updatedAt": "2026-12-24T09:30:00.000Z"
}
```

## requests.attach

Adds a picture of the screen to the request.

- `PUT /studio-api/v1/projects/{project}/avatars/requests/{request}/attachment`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `request`: The id of the request. `string`
- Send a PNG, JPEG or WebP
- Get `{ ok: true, name: string }`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/attachment
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< screen.png
```

```json
{"ok":true,"name":"screen.png"}
```

## requests.begin

Start or resume the request. The character stays locked until it ends. For a Wizard request, always use the request ID. Pass the full character.folder path to the registration scripts. It is private to this job. A second begin on the same live request returns the same working folder and attachments.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/begin`, with the key `owner` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Path `request`: The request ID. Only the original steps also accept a character ID. `string`
- Send `{ kind?: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free" }`
- Get `{ request: WorkshopRequest, resumed: boolean, character: { id: string, name: string, folder: string, project: string }, title: string, skills: string[], make: string, attachments: string[], language: string, … }`
  - `character.id`: The id of the character.
- Refused with `bad_stage`, `cancelled`, `conflict`, `locked`, `missing_file`, `not_ready`, `request_busy`, `request_done`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/begin
Authorization: Bearer <agent.key>
Content-Type: application/json

{}
```

```json
{
  "request": {
    "id": "r_7d3kq0z8pa",
    "characterId": "c_4k2m9x1a",
    "kind": "models",
    "from": "images",
    "to": "candidates",
    "stage": "lock",
    "steps": [
      "Send the 8 images to Tripo",
      "Generate the head mesh",
      "Generate the body mesh",
      "Receive and register the models"
    ],
    "index": -1,
    "line": "",
    "progress": 0,
    "error": null,
    "input": {},
    "createdAt": "2026-12-24T09:30:00.000Z",
    "updatedAt": "2026-12-24T09:30:00.000Z"
  },
  "resumed": false,
  "character": {
    "id": "c_4k2m9x1a",
    "name": "Knight",
    "folder": "<AAA_HOME>/projects/harbour/avatars/c_4k2m9x1a",
    "project": "<AAA_HOME>/projects/harbour/avatars/c_4k2m9x1a/project.json"
  },
  "title": "Mesh check",
  "skills": ["tripo-agent-workflow"],
  "make": "Generate one head and one body from the 8 images …",
  "attachments": ["<AAA_HOME>/projects/harbour/avatars/c_4k2m9x1a/work/requests/r_7d3kq0z8pa/screen.png"],
  "language": "en"
}
```

## requests.progress

The agent says which step it is at.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/progress`, with the key `owner` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Path `request`: The id of the request. `string`
- Send `{ step?: any, steps?: any, line?: string }`
  - `line`: What it is doing, in a few words.
- Get `{ ok: true, stage: string, index: integer, progress: number }`
- Refused with `bad_stage`, `cancelled`, `request_done`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/progress
Authorization: Bearer <agent.key>
Content-Type: application/json

{"step":1,"line":"Generating the head"}
```

```json
{"ok":true,"stage":"run","index":0,"progress":0}
```

## requests.complete

Check the required output and advance the character. The answer names any unchanged results. For a Wizard job this is the only operation that publishes the working files. The request must have started, the original character revision must still match and the files must pass the checks. A change to a finished character returns it to Test run for review.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/complete`, with the key `owner` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Path `request`: The id of the request. `string`
- Get `{ ok: true, step: string | null, same?: string[] }`
  - `same`: What the job had to make again and that is as it was before: pictures by their key (head-front, body-back …), head or body, expressions, or model. Left out when there is nothing to name.
- Refused with `bad_stage`, `cancelled`, `conflict`, `locked`, `missing_file`, `not_ready`, `request_done`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/complete
Authorization: Bearer <agent.key>
```

```json
{"ok":true,"step":"candidates"}
```

## requests.fail

The agent reports why it cannot finish the job. A Wizard job discards its working files without changing the live character. The error stays until the owner dismisses it.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/fail`, with the key `owner` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Path `request`: The id of the request. `string`
- Send `{ reason?: string }`
- Get `{ ok: true, stage: string }`
- Refused with `bad_stage`, `cancelled`, `request_done`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/fail
Authorization: Bearer <agent.key>
Content-Type: application/json

{"reason":"The picture shows two people"}
```

```json
{"ok":true,"stage":"failed"}
```

## requests.cancel

The user stops the agent.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/cancel`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`, `request_done`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/cancel
Authorization: Bearer <owner.key>
```

```json
null
```

## requests.dismiss

The user puts a request that ended away.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/dismiss`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/dismiss
Authorization: Bearer <owner.key>
```

```json
null
```

## requests.close

Close an overdue request. Wizard jobs discard unfinished changes. The original steps keep partial saves.

- `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/close`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`, `request_done`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/requests/r_7d3kq0z8pa/close
Authorization: Bearer <owner.key>
```

```json
null
```

## Shapes

- **WorkshopRequest**: What the user asked an agent to do for a character. `{ id: string, characterId: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", from: string, to: string | null, stage: string, steps: string[], index: integer, line: string, progress: number, error: any, input: any, createdAt: string, updatedAt: string, … }`
  - `id`: The id of the request.
  - `characterId`: The id of the character.
  - `stage`: preview, copied, lock, run, failed, done …

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
