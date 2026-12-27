# Making a character

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/making.json`.

## wizard.read

The local review graph for this character. A character without one keeps the original steps. Each node says what it needs, what can be done now and which comparison the owner has reviewed. Send the revision back on every change after start. The reviewed version is the number of the saved VRM matching the approved output, even if a different version is in use.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/wizard`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `{ character: string, active: boolean, exists: boolean, revision?: sha256, reviewedVersion?: integer, nodes?: object, … }`
  - `character`: The id of the character.
- Refused with `hosted`, `missing_file`, `broken`, `broken_file`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/wizard
Authorization: Bearer <owner.key>
```

```json
{"character":"c_4k2m9x1a","active":false,"exists":false}
```

## wizard.change

Start, pause, resume or leave a Wizard, keep references, queue work, submit a comparison or record a human decision. A picture is the hash returned by wizard.upload. The images action assigns uploaded PNGs to head and body views or fitting guides in a single save. Approve and reject require the comparison id. Confirm the checks for fitting and the final result. Leaving keeps the review history and turns off its gates.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/wizard`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ action: "start" | "pause" | "resume" | "leave" | "reference" | "remove-reference" | "images" | "queue" | "unqueue" | "feedback" | "submit" | "approve" | "reject", revision?: sha256, picture?: sha256, comparison?: uuid, view?: "front" | "left" | "right" | "back", slots?: { slot: string, picture: sha256 }[], node?: "ideation" | "preview" | "body" | "head" | "hair" | "clothing" | "fitting" | "result", note?: string, checks?: boolean }`
  - `view`: The approved picture against which a part was checked.
- Get `{ ok: true }`
- Refused with `invalid_image`, `hosted`, `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/wizard
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"start"}
```

```json
{"ok":true}
```

## wizard.upload

Keep a local picture to attach to a reference, comparison or comment.

- `PUT /studio-api/v1/projects/{project}/avatars/{character}/wizard/pictures`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send a PNG, JPEG or WebP up to 20 MB
- Get `{ picture: sha256 }`
- Refused with `invalid_image`, `hosted`, `bad_stage`, `missing_file`, `broken`, `broken_file`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/wizard/pictures
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< front.png
```

```json
{"picture":"e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468"}
```

## wizard.picture

Read a picture of this Wizard by its hash.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/wizard/pictures/{picture}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `picture`: `sha256`
- Get the private picture
- Refused with `invalid_image`, `hosted`, `bad_stage`, `missing_file`, `broken`, `broken_file`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/wizard/pictures/e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468
Authorization: Bearer <owner.key>
```

## steps.read

What the first four steps hold: the source picture, the drawn images, the marks, the model candidates and the proportions.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/early`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `EarlySteps`
- Refused with `broken`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early
Authorization: Bearer <read.key>
```

```json
{
  "id": "c_4k2m9x1a",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "source": {
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "width": 1024,
    "height": 1536
  },
  "features": "Long hair",
  "meshSource": "tripo",
  "images": {"head-front":null},
  "marks": {"seq":0,"items":[]},
  "threeViews": {},
  "threeView": {},
  "production": null,
  "candidates": null,
  "assembled": [],
  "placements": {},
  "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
}
```

## steps.save

Saves what the user set in those steps. Send at least one field.

- `PATCH /studio-api/v1/projects/{project}/avatars/{character}/early`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ features?: string, marks?: any, proportion?: { bodyScale: number, bodyOff: { x: number, y: number, z: number }, headScale: number, headOff: { x: number, y: number, z: number } }, threeView?: any, meshSource?: "tripo" | "agent" | "file", turn?: "head" | "body" }`
  - `features`: What of the picture has to stay.
  - `marks`: Places on the images to change, with a note each.
  - `threeView`: How the three-view guide is shown.
  - `meshSource`: Where the meshes come from; chosen in the images step.
  - `turn`: Turns the user's own model a quarter.
- Get `EarlySteps`
- Refused with `bad_model`, `rigged_model`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early
Authorization: Bearer <owner.key>
Content-Type: application/json

{"features":"Long hair"}
```

```json
{
  "id": "c_4k2m9x1a",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "source": {
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "width": 1024,
    "height": 1536
  },
  "features": "Long hair",
  "meshSource": "tripo",
  "images": {"head-front":null},
  "marks": {"seq":0,"items":[]},
  "threeViews": {},
  "threeView": {},
  "production": null,
  "candidates": null,
  "assembled": [],
  "placements": {},
  "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
}
```

## steps.source

Sets the source picture of a character.

- `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/source`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Header `X-Filename` (may be left out): the file's name, percent-encoded
- Send a PNG, JPEG or WebP, at most 20 MB
- Get `EarlySteps`
- Refused with `invalid_image`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early/source
Authorization: Bearer <owner.key>
X-Filename: front.png
Content-Type: application/octet-stream

< front.png
```

```json
{
  "id": "c_4k2m9x1a",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "source": {
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "width": 1024,
    "height": 1536
  },
  "features": "Long hair",
  "meshSource": "tripo",
  "images": {"head-front":null},
  "marks": {"seq":0,"items":[]},
  "threeViews": {},
  "threeView": {},
  "production": null,
  "candidates": null,
  "assembled": [],
  "placements": {},
  "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
}
```

## steps.overlay

Keeps the picture of one image with the user's marks drawn on it, for the agent to look at.

- `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/overlay/{image}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `image`: `"head-front" | "head-left" | "head-right" | "head-back" | "body-front" | "body-left" | "body-right" | "body-back"`
- Send the picture; an empty body removes it
- Get `{ ok: true }`
- Refused with `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early/overlay/head-front
Authorization: Bearer <owner.key>
Content-Type: image/png

< marks.png
```

```json
{"ok":true}
```

## steps.model

Gives the user's own FBX as the head or the body.

- `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/model/{part}`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Path `part`: `"head" | "body"`
- Header `X-Filename` (may be left out): the file's name, percent-encoded
- Send a binary FBX without bones, at most 256 MB
- Get `EarlySteps`
- Refused with `bad_model`, `rigged_model`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PUT http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early/model/head
Authorization: Bearer <owner.key>
X-Filename: head.fbx
Content-Type: application/octet-stream

< head.fbx
```

```json
{
  "id": "c_4k2m9x1a",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "source": {
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "width": 1024,
    "height": 1536
  },
  "features": "Long hair",
  "meshSource": "file",
  "images": {"head-front":null},
  "marks": {"seq":0,"items":[]},
  "threeViews": {},
  "threeView": {},
  "production": {"phase":"candidates","selected":{"head":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528"}},
  "candidates": {"head":{"id":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","name":"head.fbx"}},
  "assembled": [],
  "placements": {},
  "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
}
```

## steps.models

Goes on to the check of the meshes once the head and the body are there.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/early/model`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `EarlySteps`
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/early/model
Authorization: Bearer <owner.key>
```

```json
{
  "id": "c_4k2m9x1a",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "source": {
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "width": 1024,
    "height": 1536
  },
  "features": "Long hair",
  "meshSource": "file",
  "images": {"head-front":null},
  "marks": {"seq":0,"items":[]},
  "threeViews": {},
  "threeView": {},
  "production": {
    "phase": "candidates",
    "selected": {"head":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","body":"body_91c4a7e3-5d28-4f06-b3a9-0e7d2c6f8b15"}
  },
  "candidates": {
    "head": {"id":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","name":"head.fbx"},
    "body": {"id":"body_91c4a7e3-5d28-4f06-b3a9-0e7d2c6f8b15","name":"body.fbx"}
  },
  "assembled": [],
  "placements": {},
  "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
}
```

## steps.info

Changes what the model says about its maker and what others may do with it. Send only what changes.

- `PATCH /studio-api/v1/projects/{project}/avatars/{character}/info`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ name?: string, author?: string, version?: string, contact?: string, avatar?: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial?: "personalNonProfit" | "personalProfit" | "corporation", modify?: "prohibited" | "allowModification" | "allowModificationRedistribution", credit?: "required" | "unnecessary" }`
- Get `{ info: { name: string, author: string, version: string, contact: string, avatar: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial: "personalNonProfit" | "personalProfit" | "corporation", modify: "prohibited" | "allowModification" | "allowModificationRedistribution", credit: "required" | "unnecessary" } }`
- Refused with `invalid_name`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/info
Authorization: Bearer <owner.key>
Content-Type: application/json

{"author":"Maker"}
```

```json
{
  "info": {
    "name": "Knight",
    "author": "Maker",
    "version": "1.0",
    "contact": "",
    "avatar": "everyone",
    "commercial": "personalNonProfit",
    "modify": "prohibited",
    "credit": "required"
  }
}
```

## steps.gaze

Sets how far the eyes turn: 0.5 to 2.5 times.

- `PATCH /studio-api/v1/projects/{project}/avatars/{character}/gaze`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ scale: number }`
- Get `{ gazeScale: number }`
- Refused with `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
PATCH http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/gaze
Authorization: Bearer <owner.key>
Content-Type: application/json

{"scale":1.2}
```

```json
{"gazeScale":1.2}
```

## steps.review

The user goes on from the expressions to trying the character out.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/review`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `{ ok: true, id: string, step: "review" }`
  - `id`: The id of the character.
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/review
Authorization: Bearer <owner.key>
```

```json
{"ok":true,"id":"c_4k2m9x1a","step":"review"}
```

## steps.finish

The user calls the character finished: its VRM is kept as a new version, ready for the project.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/finish`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ revision?: sha256 }`
  - `revision`: Current revision of an active Wizard after approval of the final comparison. Omit for the original steps.
- Get `{ ok: true, id: string, finished: true }`
  - `id`: The id of the character.
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `no_vrm`, `not_ready`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/finish
Authorization: Bearer <owner.key>
Content-Type: application/json

{}
```

```json
{"ok":true,"id":"c_4k2m9x1a","finished":true}
```

## steps.remake

Goes back to an earlier step, here or in a copy.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/remake`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ from: "source" | "images" | "candidates" | "proportion" | "rig" | "expressions" | "review", revision?: sha256, copy?: boolean, name?: string }`
  - `revision`: Current Wizard revision when going back on the original character.
  - `name`: Of the copy.
- Get (201, or 200) `Character`
- Refused with `invalid_name`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/remake
Authorization: Bearer <owner.key>
Content-Type: application/json

{"from":"images","copy":true,"name":"Knight 2"}
```

```json
{
  "id": "c_9z8y7x6w",
  "name": "Knight 2",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "images",
  "level": 1,
  "finished": false,
  "job": null,
  "thumb": {
    "kind": "image",
    "url": "/studio-api/v1/projects/harbour/avatars/c_9z8y7x6w/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png"
  }
}
```

## steps.before

The state of a character from before the last job of an agent, to look at beside the one it has now. It is kept until the next job begins.

- `GET /studio-api/v1/projects/{project}/avatars/{character}/before`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Get `{ job: { id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", end: "finished" | "failed" | "expired", at: string }, side: "before" | "after", since: ("name" | "features" | "marks" | "source" | "meshSource" | "images" | "meshes" | "proportion" | "info" | "gaze" | "step")[], step: string, finished: boolean, changed: { images: string[], meshes: string[], vrm: boolean }, early: EarlySteps, files: { source: string | null, vrm: string | null, expressions: string | null, … }, gazeScale: number }`
  - `job.id`: The id of the request.
  - `side`: before: as the character was when the job began; after: with what the job made.
  - `since`: What a person changed since the job ended, or since it was taken back.
  - `step`: Of the other state, as everything below.
  - `changed`: What is not the same in the two: pictures by their key, the mesh of the head or the body, and the model with its bones and expressions.
- Refused with `nothing_kept`, `broken`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/before
Authorization: Bearer <read.key>
```

```json
{
  "job": {"id":"r_7d3kq0z8pa","kind":"models","end":"finished","at":"2026-12-24T09:30:00.000Z"},
  "side": "after",
  "since": [],
  "step": "images",
  "finished": false,
  "changed": {"images":[],"meshes":["head","body"],"vrm":false},
  "early": {
    "id": "c_4k2m9x1a",
    "updatedAt": "2026-12-24T09:30:00.000Z",
    "source": {
      "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
      "width": 1024,
      "height": 1536
    },
    "features": "Long hair",
    "meshSource": "tripo",
    "images": {"head-front":null},
    "marks": {"seq":0,"items":[]},
    "threeViews": {},
    "threeView": {},
    "production": null,
    "candidates": null,
    "assembled": [],
    "placements": {},
    "proportion": {"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}
  },
  "files": {
    "source": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png",
    "vrm": null,
    "expressions": null
  },
  "gazeScale": 1
}
```

## steps.back

Takes the last job of an agent back, or brings its result back: the two states change places, with what the user changed in each. The project uses the finished version again that it had with that state.

- `POST /studio-api/v1/projects/{project}/avatars/{character}/take-back`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Path `character`: The id of the character. `string`
- Send `{ job: string, to: "before" | "after" }`
  - `job`: The id of the request.
  - `to`: before: as the character was when the job began; after: with what the job made.
- Get `Character`
- Refused with `conflict`, `locked`, `missing_file`, `nothing_kept`, `request_waiting`, `broken`, `broken_file`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/take-back
Authorization: Bearer <owner.key>
Content-Type: application/json

{"job":"r_7d3kq0z8pa","to":"before"}
```

```json
{
  "id": "c_4k2m9x1a",
  "name": "Knight",
  "updatedAt": "2026-12-24T09:30:00.000Z",
  "step": "images",
  "level": 1,
  "finished": false,
  "job": null,
  "thumb": {
    "kind": "image",
    "url": "/studio-api/v1/projects/harbour/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png"
  },
  "ended": [{"id":"r_7d3kq0z8pa","kind":"models","end":"finished","at":"2026-12-24T09:30:00.000Z"}],
  "kept": {"id":"r_7d3kq0z8pa","kind":"models","end":"finished","at":"2026-12-24T09:30:00.000Z","side":"before"}
}
```

## Shapes

- **Character**: A character as the workshop's list shows it. `{ id: string, name: string, updatedAt: string, step: string, level: integer, finished: boolean, job: WorkshopJob | null, ended?: EndedJob[], kept?: KeptJob, thumb: { kind: string, url: string | null }, error?: string }`
  - `id`: The id of the character.
  - `step`: Where the character is: source, images, candidates, proportion, rig, expressions, review, or finished.
  - `ended`: How its last requests ended, the newest first, on the user's own computer. A project keeps 30 in all.
  - `kept`: Its last job, when it can still be taken back, on the user's own computer.
  - `error`: Why the character cannot be opened.
- **EarlySteps**: Everything the first four steps of a character show and save. `{ id: string, updatedAt: string | null, source: { url: string, width: number | null, height: number | null, … } | null, features: string, meshSource: "tripo" | "agent" | "file", images: { <string>: { url: string, width: number | null, height: number | null, … } | null }, marks: { items: any[], … }, threeView: object, production: { phase: string, … } | null, candidates: object | null, assembled: { role: string, … }[], placements: object, proportion: { bodyScale: number, bodyOff: { x: number, y: number, z: number }, headScale: number, headOff: { x: number, y: number, z: number } }, … }`
  - `id`: The id of the character.
- **EndedJob**: How a request to an agent ended. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", end: "finished" | "stopped" | "withdrawn" | "failed" | "expired", to?: "source" | "images" | "candidates" | "proportion" | "rig" | "expressions" | "review", discarded?: boolean, at: string, same?: string[] }`
  - `id`: The id of the request.
  - `end`: finished; stopped by the user while the agent worked, or withdrawn before it began (the character is as it was); failed, and the user closed it; expired: closed after 30 minutes without a report. The original steps keep partial saves after failure or expiry.
  - `to`: Destination when it differs from the original steps. A Wizard edit on a finished character returns to Test run.
  - `discarded`: A failed or overdue Wizard job was discarded. The character is unchanged.
  - `same`: What the job had to make again and that is as it was before: pictures by their key (head-front, body-back …), head or body, expressions, or model. Left out when there is nothing to name.
- **KeptJob**: The last job of an agent on a character, while the state from before it is kept, and which of the two states the character has now. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", end: "finished" | "failed" | "expired", at: string, side: "before" | "after" }`
  - `id`: The id of the request.
  - `side`: before: as the character was when the job began; after: with what the job made.
- **WorkshopJob**: How far an agent is with a request. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", stage: string, from: string, to: string | null, steps: string[], index: integer, line: string, progress: number, error: any, … }`
  - `id`: The id of the request.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
