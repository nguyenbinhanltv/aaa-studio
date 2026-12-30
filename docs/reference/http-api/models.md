# Saved models

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/models.json`.

## models.send

Takes the file of a model, as it is. The save that follows puts it in the project, by the SHA-256 this answers. The body is the file itself, 90 MB at most. Sending the same file again changes nothing. A file no save names within a week may be taken away.

- `POST /studio-api/v1/projects/{project}/models`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/models`
- On a hosted Studio: `POST /api/v1/projects/{project}/models`
- An agent: never
- Send A GLB or VRM file with everything inside it.
- Get `{ hash: sha256, bytes: integer }`
- Refused with `JSON_LIMIT`, `EXTERNAL_URI`, `INVALID_GLB`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/models
Authorization: Bearer <owner.key>
Content-Type: model/gltf-binary

< model.glb
```

```json
{"hash":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4","bytes":48213}
```

## models.open

The file of a saved model or a finished character as it is, at the version in use or at the one named. A part of it can be asked for with Range. Its ETag is its SHA-256: send it in If-None-Match and the same file answers 304.

- `GET /__studio/projects/{project}/models/{model}`, on the Studio's own server
- An agent: never
- Path `model`: `string`
- Query `rev` (may be left out): `integer`
- Get the file
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`

```http
GET http://localhost:5173/__studio/projects/harbour/models/local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60?rev=1
X-Studio: 1
```

## models.versions

Every version of a saved model, or of a finished character, newest first, with what the file holds and its rights.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "versions", id: id }`
- Get `{ versions: ({ rev: integer, created: integer, hash: sha256, bytes: integer, rights: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string }, triangles?: integer, bones?: integer, clips?: integer, unread?: ModelFact[], forbids: boolean })[] }`
  - `versions[].created`: Milliseconds since 1970.
  - `versions[].unread`: What the Studio cannot read in the file; left out when there is nothing.

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"versions","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60"}
```

```json
{
  "versions": [
    {
      "rev": 1,
      "created": 1798000000000,
      "hash": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4",
      "bytes": 48213,
      "rights": {"scope":"private","author":"","source":"","licence":""},
      "triangles": 1204,
      "bones": 0,
      "clips": 0,
      "forbids": false
    }
  ]
}
```

## models.characters

The characters finished in the workshop, each at the version in use.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "characters" }`
- Get `{ characters: ({ id: id, label: string, rev: integer, hash: sha256, versions: integer, rights: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, forbids: boolean } })[] }`
  - `characters[].rights.forbids`: The terms inside the file do not allow sharing it.

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"characters"}
```

```json
{
  "characters": [
    {
      "id": "c_4k2m9x1a",
      "label": "Knight",
      "rev": 1,
      "hash": "e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468",
      "versions": 1,
      "rights": {
        "scope": "private",
        "author": "Maker",
        "source": "",
        "licence": "https://vrm.dev/licenses/1.0/",
        "forbids": true
      }
    }
  ]
}
```

## models.deleted

The models taken out of the document that the store still holds. A save that names one again puts it back.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "deleted" }`
- Get `{ deleted: { id: id, label: string, rev: integer, hash: sha256, versions: integer, bytes: integer, inBackup: boolean }[] }`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"deleted"}
```

```json
{
  "deleted": [
    {
      "id": "local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60",
      "label": "Sword",
      "rev": 1,
      "hash": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4",
      "versions": 1,
      "bytes": 48213,
      "inBackup": false
    }
  ]
}
```

## models.file

The file of a saved model or a finished character, at the version in use or at the one named.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "model", id: id, rev?: integer }`
- Get `{ base64: string }`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"model","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","rev":1}
```

```json
{"base64":"Z2xURgIAAA…"}
```

## models.purge

Deletes a model for good, with all its versions. It cannot be brought back.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "purge", id: id }`
- Get `{ freed: integer }`
  - `freed`: Bytes given back.
- Refused with `MODEL_IN_BACKUP`, `MODEL_IN_USE`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"purge","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60"}
```

```json
{"freed":48213}
```

## pictures.read

The small pictures of models, by the SHA-256 of their files; one that nobody drew yet is left out.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "pictures", hashes: sha256[] }`
- Get `{ pictures: { <sha256>: string } }`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"pictures","hashes":["9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"]}
```

```json
{
  "pictures": {
    "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=="
  }
}
```

## pictures.save

Keeps the small picture the Studio drew of a model.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "picture", hash: sha256, base64: base64 }`
- Get `{ saved: sha256 }`
- Refused with `BAD_PICTURE`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{
  "action": "picture",
  "hash": "9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4",
  "base64": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=="
}
```

```json
{"saved":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"}
```

## Shapes

- **ModelFact**: Something in a model that the Studio cannot read: packed with a method it has no decoder for, a VRM whose own part is damaged or of another version, a VRM without a needed bone, needed extensions it does not know (five by name, `more` counts the others), or room for more than four bones a point. `{ is: "packed", with: string[] } | { is: "vrm" } | { is: "bones", bones: string[] } | { is: "unknown", extensions: string[], more?: integer } | { is: "weights" }`

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
