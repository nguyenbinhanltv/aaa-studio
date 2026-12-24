# Budgets and test pictures

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/checks.json`.

## budgets

What each model of the project costs (triangles, textures, bones) beside its budget. On the development server only.

- `GET /__studio/projects/{project}/assets`, on the Studio's own server
- Also at `/__studio/assets`, for the package marked "legacy"
- An agent: look
- Query `fresh` (may be left out): Measure again first. `"1"`
- Get `{ manifest: any, budgets: any }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/projects/studio-demo/assets
X-Studio: 1
```

```json
{"manifest":{"schema":"studio-manifest/1"},"budgets":{"default":{"kind":"model","maxTexture":2048}}}
```

## pictures.ready

Tells the Studio that this server keeps its test pictures.

- `GET /__studio/projects/{project}/qa`, on the Studio's own server
- Also at `/__studio/qa`, for the package marked "legacy"
- An agent: never
- Get `{ ok: true }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/projects/studio-demo/qa
X-Studio: 1
```

```json
{"ok":true}
```

## pictures.keep

Keeps a test picture or a test bundle of the Studio under `work/<project>/qa/`.

- `POST /__studio/projects/{project}/qa/file`, on the Studio's own server
- Also at `/__studio/qa/file`, for the package marked "legacy"
- An agent: never
- Query `name`: `<date>/<name>.png` or .json `string`
- Header `X-Studio`: 1
- Send the PNG or the JSON, at most 64 MB
- Get `{ file: string, bytes: integer, sha256: sha256 }`
- Refused with 400: The name is not of that form, or the file is not a PNG.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
POST http://localhost:5173/__studio/projects/studio-demo/qa/file?name=2026-12-24%2Fpose-12.png
X-Studio: 1
Content-Type: application/octet-stream

< picture.png
```

```json
{
  "file": "work/studio-demo/qa/2026-12-24/pose-12.png",
  "bytes": 48213,
  "sha256": "3b0c1d7e5f9a2b4c6d8e0f1a3b5c7d9e1f2a4b6c8d0e2f3a5b7c9d1e3f4a6b8c"
}
```


A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
