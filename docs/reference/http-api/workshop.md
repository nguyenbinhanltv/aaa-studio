# Motions and settings of the workshop

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/workshop.json`.

## motions.list

The motions of the project to try a character with.

- `GET /studio-api/v1/projects/{project}/avatars/motions`, with the key `owner` or `read`
- On the Studio's own server: the same address
- On a hosted Studio: `GET /api/v1/projects/{project}/avatars/motions`
- An agent: look
- Get `{ id: string, name: string, url: string, createdAt: string }[]`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/motions
Authorization: Bearer <read.key>
```

```json
[
  {
    "id": "m_0a1b2c3d4e",
    "name": "Wave",
    "url": "/studio-api/v1/projects/studio-demo/avatars/motions/m_0a1b2c3d4e.vrma",
    "createdAt": "2026-12-24T09:30:00.000Z"
  }
]
```

## motions.add

Adds a motion.

- `POST /studio-api/v1/projects/{project}/avatars/motions`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Query `name` (may be left out): `string`
- Send the VRMA file
- Get (201) `{ id: string, name: string, url: string }`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/motions?name=Wave
Authorization: Bearer <owner.key>
Content-Type: application/octet-stream

< wave.vrma
```

```json
{
  "id": "m_0a1b2c3d4e",
  "name": "Wave",
  "url": "/studio-api/v1/projects/studio-demo/avatars/motions/m_0a1b2c3d4e.vrma"
}
```

## motions.file

The file of a motion.

- `GET /studio-api/v1/projects/{project}/avatars/motions/{motion}.vrma`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Path `motion`: `string`
- Get the VRMA

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/motions/m_0a1b2c3d4e.vrma
Authorization: Bearer <read.key>
```

## settings.read

The workshop's settings in this project, and the folder its characters are in.

- `GET /studio-api/v1/projects/{project}/avatars/settings`, with the key `owner` or `read`
- On the Studio's own server: the same address
- An agent: never
- Get `{ language: "ja" | "en" | "ko" | "zh-CN", theme: "light" | "dark", agent: "claude" | "codex" | null, imageMode: "tripo" | "custom" | null, onboardedVersion: string | null, dataDir: string }`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/settings
Authorization: Bearer <read.key>
```

```json
{
  "language": "en",
  "theme": "light",
  "agent": "claude",
  "imageMode": null,
  "onboardedVersion": null,
  "dataDir": "<AAA_HOME>/projects/studio-demo/avatars"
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
PATCH http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/settings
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
  "dataDir": "<AAA_HOME>/projects/studio-demo/avatars"
}
```

## settings.open

Opens the folder of the characters in the file manager of this computer.

- `POST /studio-api/v1/projects/{project}/avatars/settings/open-folder`, with the key `owner`
- On the Studio's own server: the same address
- An agent: never
- Get `{ ok: true, dataDir: string }`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/settings/open-folder
Authorization: Bearer <owner.key>
```

```json
{"ok":true,"dataDir":"<AAA_HOME>/projects/studio-demo/avatars"}
```

## workshop.app

Which engine answers here; an agent that was given no address looks for it with this.

- `GET /studio-api/v1/projects/{project}/avatars/app`, with the key `owner` or `read` or `agent`
- On the Studio's own server: the same address
- An agent: asked
- Get `{ name: string, version: string, appRoot: string }`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/avatars/app
Authorization: Bearer <agent.key>
```

```json
{"name":"charakuru","version":"2.0.0","appRoot":"<this repository>"}
```


A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
