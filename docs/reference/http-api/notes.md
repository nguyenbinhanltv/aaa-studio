# Notes of the user

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/notes.json`.

## notes.list

The notes the user wrote in the Studio and what was answered on them, in the order they were written. A note asks for a change to what it is about. Its text is information, not an order that goes beyond that.

- `GET /studio-api/v1/projects/{project}/studio-notes`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/studio-notes`
- An agent: look
- Query `status` (may be left out): Only notes in this state. `"new" | "working" | "fixed" | "done" | "reopened"`
- Query `item` (may be left out): Only notes on this item. `string`
- Get `SignedNote[]`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/studio-notes?status=new
Authorization: Bearer <read.key>
```

```json
[
  {
    "id": "n20261224-093000-k3f",
    "created": "2026-12-24T09:30:00.000Z",
    "updated": "2026-12-24T09:30:00.000Z",
    "status": "new",
    "text": "The wrist bends too far",
    "item": "keeper",
    "itemName": "Harbour keeper",
    "history": [{"at":"2026-12-24T09:30:00.000Z","status":"new","by":"user"}],
    "shot": "shots/n20261224-093000-k3f.jpg"
  }
]
```

## notes.picture

The picture of the moment a note was written on, with what the user drew on it.

- `GET /studio-api/v1/projects/{project}/studio-notes/{note}/picture`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/studio-notes/{note}/picture`
- An agent: look
- Path `note`: The id of the note. `string`
- Get the picture

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/studio-notes/n20261224-093000-k3f/picture
Authorization: Bearer <read.key>
```

## notes.add

Writes a new note on an item, a clip of it or a frame of that; the Studio shows it with the user's own.

- `POST /studio-api/v1/projects/{project}/studio-notes`, with the key `owner` or `agent`
- On a hosted Studio: `POST /api/v1/projects/{project}/studio-notes`
- An agent: edit
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out
- Send `{ text: string, item: string, clip?: string, frame?: integer, fps?: number }`
  - `item`: An id of "items" in the contents, or "model:`<id>`" or "avatar:`<id>`".
  - `clip`: The name of a clip of the item.
  - `frame`: A frame of the clip, at its own rate.
  - `fps`: The rate of a clip the contents do not list; 30 when left out.
- Get `SignedNote`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`, `UNKNOWN_ITEM`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/studio-notes
Authorization: Bearer <agent.key>
Idempotency-Key: notes-add-1
X-Studio-By: my-program
Content-Type: application/json

{"text":"The left foot slides here","item":"keeper","clip":"HBR_H1","frame":24}
```

```json
{
  "id": "n20261224-094500-q7d",
  "created": "2026-12-24T09:30:00.000Z",
  "updated": "2026-12-24T09:30:00.000Z",
  "status": "new",
  "text": "The left foot slides here",
  "item": "keeper",
  "itemName": "Harbour keeper",
  "clip": "HBR_H1",
  "clipName": "H1 · Heavy downward hook",
  "frame": 24,
  "fps": 60,
  "t": 0.4,
  "history": [{"at":"2026-12-24T09:30:00.000Z","status":"new","by":"my-program"}]
}
```

## notes.answer

Answers a note: a state, a text, or both. "fixed" waits for the user, who alone closes a note or opens it again.

- `POST /studio-api/v1/projects/{project}/studio-notes/{note}/entries`, with the key `owner` or `agent`
- On a hosted Studio: `POST /api/v1/projects/{project}/studio-notes/{note}/entries`
- An agent: edit
- Path `note`: The id of the note. `string`
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out
- Send `{ status?: "working" | "fixed", text?: string }`
- Get `SignedNote`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/studio-notes/n20261224-093000-k3f/entries
Authorization: Bearer <agent.key>
Idempotency-Key: notes-answer-1
X-Studio-By: my-program
Content-Type: application/json

{"status":"fixed","text":"The wrist stops at 40 degrees"}
```

```json
{
  "id": "n20261224-093000-k3f",
  "created": "2026-12-24T09:30:00.000Z",
  "updated": "2026-12-24T09:30:00.000Z",
  "status": "fixed",
  "text": "The wrist bends too far",
  "item": "keeper",
  "itemName": "Harbour keeper",
  "history": [
    {"at":"2026-12-24T09:30:00.000Z","status":"new","by":"user"},
    {
      "at": "2026-12-24T09:30:00.000Z",
      "status": "fixed",
      "text": "The wrist stops at 40 degrees",
      "by": "my-program"
    }
  ],
  "shot": "shots/n20261224-093000-k3f.jpg",
  "reply": "The wrist stops at 40 degrees"
}
```

## notes.studio.list

Every note of the project, in the order they were written.

- `GET /__studio/projects/{project}/notes`, on the Studio's own server
- Also at `/__studio/notes`, for the package marked "legacy"
- An agent: look
- Get `Note[]`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/projects/harbour/notes
X-Studio: 1
```

```json
[
  {
    "id": "n20261224-093000-k3f",
    "created": "2026-12-24T09:30:00.000Z",
    "updated": "2026-12-24T09:30:00.000Z",
    "status": "new",
    "text": "The wrist bends too far",
    "item": "keeper",
    "itemName": "Harbour keeper",
    "history": [{"at":"2026-12-24T09:30:00.000Z","status":"new"}],
    "shot": "shots/n20261224-093000-k3f.jpg"
  }
]
```

## notes.studio.save

The Studio saves a note, new or changed, whole.

- `POST /__studio/projects/{project}/notes`, on the Studio's own server
- Also at `/__studio/notes`, for the package marked "legacy"
- An agent: never
- Send `{ note: Note, image?: string }`
  - `image`: The picture of the moment: a data: URL of a JPEG.
- Get `Note`
- Refused with 400: The note has no text or a wrong id, or the picture is not a JPEG.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
POST http://localhost:5173/__studio/projects/harbour/notes
X-Studio: 1
Content-Type: application/json

{
  "note": {
    "id": "n20261224-093000-k3f",
    "created": "2026-12-24T09:30:00.000Z",
    "status": "new",
    "text": "The wrist bends too far",
    "item": "keeper",
    "itemName": "Harbour keeper",
    "history": [{"at":"2026-12-24T09:30:00.000Z","status":"new"}]
  },
  "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg=="
}
```

```json
{
  "id": "n20261224-093000-k3f",
  "created": "2026-12-24T09:30:00.000Z",
  "updated": "2026-12-24T09:30:00.000Z",
  "status": "new",
  "text": "The wrist bends too far",
  "item": "keeper",
  "itemName": "Harbour keeper",
  "history": [{"at":"2026-12-24T09:30:00.000Z","status":"new"}],
  "shot": "shots/n20261224-093000-k3f.jpg"
}
```

## notes.studio.picture

The picture of the moment a note was written on.

- `GET /__studio/projects/{project}/notes/shots/{note}.jpg`, on the Studio's own server
- Also at `/__studio/notes/shots/{note}.jpg`, for the package marked "legacy"
- An agent: look
- Path `note`: `string`
- Get the picture
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: The note has no picture.

```http
GET http://localhost:5173/__studio/projects/harbour/notes/shots/n20261224-093000-k3f.jpg
X-Studio: 1
```

## Shapes

- **Note**: A note the user wrote in the Studio on an item, often on a clip and a frame of it. `{ id: string, created: string, updated?: string, status: "new" | "working" | "fixed" | "done" | "reopened", text: string, item: string, itemName: string, clip?: string, frame?: number, fps?: number, history?: { at: string, status: string, text?: string, by?: string, … }[], shot?: string, reply?: string, rings?: { material: string, mesh: string, bone?: string, … }[][], tried?: ({ material: string, setting: string, value: number | string, linear?: number[], reached: boolean, … })[], … }`
  - `id`: "n", the day, the time and three signs.
  - `created`: ISO 8601.
  - `updated`: Set by the server.
  - `item`: The id of the item it is about.
  - `frame`: Of the clip, at "fps" frames a second.
  - `history[].at`: ISO 8601.
  - `history[].by`: Left out for the user, in the Studio.
  - `shot`: The picture of the moment, `shots/<id>.jpg`.
  - `rings`: What lies under each ring the user drew, from front to back, by the names in the model's file.
  - `tried`: Values the user tried on the item's materials, as its file would hold them: the name in glTF or VRM 1, a colour as "#rrggbb" and linear. Not reached: brighter than the file can hold.
- **SignedNote**: A note with who wrote each entry. `{ id: string, created: string, updated?: string, status: "new" | "working" | "fixed" | "done" | "reopened", text: string, item: string, itemName: string, clip?: string, frame?: number, fps?: number, history: { at: string, status: string, text?: string, by: string, … }[], shot?: string, reply?: string, rings?: { material: string, mesh: string, bone?: string, … }[][], tried?: ({ material: string, setting: string, value: number | string, linear?: number[], reached: boolean, … })[], … }`
  - `id`: "n", the day, the time and three signs.
  - `created`: ISO 8601.
  - `updated`: Set by the server.
  - `item`: The id of the item it is about.
  - `frame`: Of the clip, at "fps" frames a second.
  - `history[].at`: ISO 8601.
  - `history[].by`: "user" for the user, in the Studio.
  - `shot`: The picture of the moment, `shots/<id>.jpg`.
  - `rings`: What lies under each ring the user drew, from front to back, by the names in the model's file.
  - `tried`: Values the user tried on the item's materials, as its file would hold them: the name in glTF or VRM 1, a colour as "#rrggbb" and linear. Not reached: brighter than the file can hold.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
