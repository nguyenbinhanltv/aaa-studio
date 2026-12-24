# Catalogue

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/catalogue.json`.

## assets.list

The assets of the project by id, 50 at a time, each at its newest version.

- `GET /studio-api/v1/projects/{project}/assets`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/assets`
- An agent: look
- Query `q` (may be left out): Only ids that hold this text. `string`
- Query `cursor` (may be left out): "next" of the page before. `string`
- Get `{ items: ({ asset: id, head: integer, hash: sha256, created: integer, scope: "private" | "local-test" | "redistributable" })[], next: id | null }`
  - `items[].created`: Milliseconds since 1970.

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/assets?q=sword
Authorization: Bearer <read.key>
```

```json
{
  "items": [
    {
      "asset": "sword",
      "head": 3,
      "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
      "created": 1798000000000,
      "scope": "redistributable"
    }
  ],
  "next": null
}
```

## assets.read

One version of an asset: its files by name, size and SHA-256, its rights and what it depends on.

- `GET /studio-api/v1/projects/{project}/assets/{asset}/versions/{rev}`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/assets/{asset}/versions/{rev}`
- An agent: look
- Path `asset`: The id of the asset. `id`
- Path `rev`: The number of its version, from 1. `integer`
- Get `Revision`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/assets/sword/versions/3
Authorization: Bearer <read.key>
```

```json
{
  "project": "studio-demo",
  "asset": "sword",
  "rev": 3,
  "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
  "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
  "metadata": {},
  "created": 1798000000000,
  "scope": "redistributable",
  "proof": "Made for this game",
  "files": [
    {
      "name": "sword.glb",
      "hash": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
      "bytes": 8,
      "missing": false
    }
  ],
  "dependencies": []
}
```

## assets.save

Saves a new version of an asset. The same content again answers with the version it already has. In a project of the Studio the ids "studio-editor" and "local-…" are the working document's.

- `POST /studio-api/v1/projects/{project}/assets/{asset}/versions`, with the key `owner`
- An agent: never
- Path `asset`: The id of the asset. `id`
- Header `If-Match`: "`<base>`": the newest version you read, 0 for the first
- Send `{ base: integer, source: string, scope?: "private" | "local-test" | "redistributable", proof: string, metadata?: object, dependencies?: { asset: id, rev: integer }[], files: { name: string, base64: base64 }[] }`
- Get `Revision`
- Refused with `KEY_CONFLICT`, `BASE_REQUIRED`, `STALE_BASE`, `DEPENDENCY_CYCLE`, `DUPLICATE_DEPENDENCY`, `DUPLICATE_FILE`, `EMPTY_FILE`, `RESERVED_ASSET`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/assets/sword/versions
Authorization: Bearer <owner.key>
Idempotency-Key: assets-save-1
If-Match: "2"
Content-Type: application/json

{
  "base": 2,
  "source": "Blender",
  "scope": "redistributable",
  "proof": "Made for this game",
  "files": [{"name":"sword.glb","base64":"Z2xURgIAAAA="}]
}
```

```json
{
  "project": "studio-demo",
  "asset": "sword",
  "rev": 3,
  "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
  "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
  "metadata": {},
  "created": 1798000000000,
  "scope": "redistributable",
  "proof": "Made for this game",
  "files": [
    {
      "name": "sword.glb",
      "hash": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
      "bytes": 8,
      "missing": false
    }
  ],
  "dependencies": []
}
```

## remarks.list

The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio.

- `GET /studio-api/v1/projects/{project}/revision-remarks`, with the key `owner`
- An agent: never
- Query `asset`: The id of the asset. `id`
- Query `rev`: The number of its version, from 1. `integer`
- Get `{ seq: integer, project: string, asset: id, rev: integer, frame: integer, body: string, created: integer }[]`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/revision-remarks?asset=sword&rev=3
Authorization: Bearer <owner.key>
```

```json
[
  {
    "seq": 1,
    "project": "studio-demo",
    "asset": "sword",
    "rev": 3,
    "frame": 12,
    "body": "The guard is too thin",
    "created": 1798000000000
  }
]
```

## remarks.add

Writes a remark on one version of an asset.

- `POST /studio-api/v1/projects/{project}/revision-remarks`, with the key `owner`
- An agent: never
- Send `{ asset: id, rev: integer, frame: integer, body: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/revision-remarks
Authorization: Bearer <owner.key>
Idempotency-Key: remarks-add-1
Content-Type: application/json

{"asset":"sword","rev":3,"frame":12,"body":"The guard is too thin"}
```

```json
{"saved":true}
```

## remarks.old.list

The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio.

An old address: use [remarks.list](#remarkslist).

- `GET /studio-api/v1/projects/{project}/notes`, with the key `owner`
- An agent: never
- Query `asset`: The id of the asset. `id`
- Query `rev`: The number of its version, from 1. `integer`
- Get `{ seq: integer, project: string, asset: id, rev: integer, frame: integer, body: string, created: integer }[]`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/notes?asset=sword&rev=3
Authorization: Bearer <owner.key>
```

```json
[
  {
    "seq": 1,
    "project": "studio-demo",
    "asset": "sword",
    "rev": 3,
    "frame": 12,
    "body": "The guard is too thin",
    "created": 1798000000000
  }
]
```

## remarks.old.add

Writes a remark on one version of an asset.

An old address: use [remarks.add](#remarksadd).

- `POST /studio-api/v1/projects/{project}/notes`, with the key `owner`
- An agent: never
- Send `{ asset: id, rev: integer, frame: integer, body: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/notes
Authorization: Bearer <owner.key>
Idempotency-Key: remarks-old-add-1
Content-Type: application/json

{"asset":"sword","rev":3,"frame":12,"body":"The guard is too thin"}
```

```json
{"saved":true}
```

## Shapes

- **Revision**: One saved version of an asset. It never changes; a change is a new version. `{ project: string, asset: id, rev: integer, hash: sha256, contract: sha256, metadata: object, created: integer, scope: "private" | "local-test" | "redistributable", proof: string, files: { name: string, hash: sha256, bytes: integer, missing: boolean }[], dependencies: { asset: id, rev: integer }[] }`
  - `created`: Milliseconds since 1970.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
