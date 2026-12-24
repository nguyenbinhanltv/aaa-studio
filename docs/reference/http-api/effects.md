# Effect dossiers

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/effects.json`.

## effects.list

The dossiers of the effects being made, with the files each has.

- `GET /__studio/projects/{project}/vfx/effects`, on the Studio's own server
- Also at `/__studio/vfx/effects`, for the package marked "legacy"
- An agent: look
- Get `{ root: string, effects: { id: string, character: string, effect: string, brief: boolean, spec: boolean, log: boolean, approved: string[], changed: string }[] }`
  - `effects[].id`: `<character>/<effect>`
  - `effects[].changed`: ISO 8601.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/projects/studio-demo/vfx/effects
X-Studio: 1
```

```json
{
  "root": "work/vfx-ref",
  "effects": [
    {
      "id": "knight/slash",
      "character": "knight",
      "effect": "slash",
      "brief": true,
      "spec": false,
      "log": false,
      "approved": [],
      "changed": "2026-12-24T09:30:00.000Z"
    }
  ]
}
```

## effects.read

One dossier: its brief, its spec, its log, and how far each step of the workflow is.

- `GET /__studio/projects/{project}/vfx/effect`, on the Studio's own server
- Also at `/__studio/vfx/effect`, for the package marked "legacy"
- An agent: look
- Query `id`: `<character>/<effect>` `string`
- Get `{ id: string, dir: string, brief: string | null, spec: any, log: string | null, steps: { step: string, title: string, state: string, … }[], stills: string[], files: string[], … }`
  - `id`: `<character>/<effect>`
- Refused with 400: The id is not `<character>/<effect>`.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: No such dossier or file.

```http
GET http://localhost:5173/__studio/projects/studio-demo/vfx/effect?id=knight%2Fslash
X-Studio: 1
```

```json
{
  "id": "knight/slash",
  "dir": "<this repository>/work/vfx-ref/knight/slash",
  "brief": "# VFX brief …",
  "spec": null,
  "log": null,
  "steps": [{"step":"00","title":"Brief","state":"none"}],
  "stills": [],
  "files": ["brief.md"]
}
```

## effects.create

Starts a dossier with a brief filled in from an effect of the game or of a spec.

- `POST /__studio/projects/{project}/vfx/effect`, on the Studio's own server
- Also at `/__studio/vfx/effect`, for the package marked "legacy"
- An agent: edit
- Send `{ character: string, effect: string, from: { origin: "game" | "spec", … } }`
  - `character`: Small letters, digits and hyphens.
- Get (201) `{ id: string, written: string[] }`
  - `id`: `<character>/<effect>`
- Refused with `AGENTS_LOOK_ONLY`
- Refused with 400: A name is not one, or the source is of another kind.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: The dossier has a brief already.

```http
POST http://localhost:5173/__studio/projects/studio-demo/vfx/effect
X-Studio: 1
Content-Type: application/json

{"character":"knight","effect":"slash","from":{"origin":"game","id":"game:slash","name":"Slash"}}
```

```json
{"id":"knight/slash","written":["brief.md"]}
```

## effects.file

A still, a video or a report of a dossier; it takes a byte range.

- `GET /__studio/projects/{project}/vfx/file`, on the Studio's own server
- Also at `/__studio/vfx/file`, for the package marked "legacy"
- An agent: look
- Query `path`: `<character>/<effect>/<file>` `string`
- Get the file, under its own type
- Refused with 403: The path leaves the dossier, or the tab does not show this file.
- Refused with 404: No such dossier or file.

```http
GET http://localhost:5173/__studio/projects/studio-demo/vfx/file?path=knight%2Fslash%2Fpose-12.png
X-Studio: 1
```

## effects.text

Writes brief.md, spec.json or perf.md of a dossier; the file before is kept.

- `PUT /__studio/projects/{project}/vfx/file`, on the Studio's own server
- Also at `/__studio/vfx/file`, for the package marked "legacy"
- An agent: edit
- Query `path`: `<character>/<effect>/<file>` `string`
- Send the text
- Get `{ path: string, kept: string | null, same?: true, bytes?: integer }`
  - `kept`: What the file before was kept as.
- Refused with `AGENTS_LOOK_ONLY`
- Refused with 400: spec.json is not JSON.
- Refused with 403: The path leaves the dossier, or the tab does not write this file.
- Refused with 404: No such dossier or file.

```http
PUT http://localhost:5173/__studio/projects/studio-demo/vfx/file?path=knight%2Fslash%2Fspec.json
X-Studio: 1
Content-Type: text/plain

< spec.json
```

```json
{"path":"knight/slash/spec.json","kept":null}
```

## effects.still

Keeps a still of a dossier: `pose-<frame>`, `take-<frame>` or `orbit-<number>`.

- `POST /__studio/projects/{project}/vfx/file`, on the Studio's own server
- Also at `/__studio/vfx/file`, for the package marked "legacy"
- An agent: edit
- Query `path`: `<character>/<effect>/<file>.png` `string`
- Send the picture
- Get `{ path: string, kept: string | null, same?: true, bytes?: integer }`
  - `kept`: What the file before was kept as.
- Refused with `AGENTS_LOOK_ONLY`
- Refused with 400: The file is not a PNG.
- Refused with 403: The path leaves the dossier, or is no still.
- Refused with 404: No such dossier or file.

```http
POST http://localhost:5173/__studio/projects/studio-demo/vfx/file?path=knight%2Fslash%2Fpose-12.png
X-Studio: 1
Content-Type: image/png

< pose.png
```

```json
{"path":"knight/slash/pose-12.png","kept":null,"bytes":48213}
```

## effects.job.read

The script that runs for the dossiers, with the last 200 lines it wrote.

- `GET /__studio/projects/{project}/vfx/job`, on the Studio's own server
- Also at `/__studio/vfx/job`, for the package marked "legacy"
- An agent: look
- Get `EffectJob`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/projects/studio-demo/vfx/job
X-Studio: 1
```

```json
{"state":"idle"}
```

## effects.job.start

Runs one of the scripts of the effects skill: capture, measure, compare or audit. One at a time.

- `POST /__studio/projects/{project}/vfx/job`, on the Studio's own server
- Also at `/__studio/vfx/job`, for the package marked "legacy"
- An agent: edit
- Send `{ tool: "capture" | "measure" | "compare" | "audit", args: string[] }`
- Get `EffectJob`
- Refused with `AGENTS_LOOK_ONLY`
- Refused with 400: A flag or a path is not one the script takes.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: Another script runs, or another program measures frames.

```http
POST http://localhost:5173/__studio/projects/studio-demo/vfx/job
X-Studio: 1
Content-Type: application/json

{"tool":"audit","args":["work/vfx-ref/knight/slash/trace.json"]}
```

```json
{"state":"running","tool":"audit","args":["work/vfx-ref/knight/slash/trace.json"],"code":null,"log":[]}
```

## Shapes

- **EffectJob**: The one script that runs, or ran last. `{ state: "idle" | "running" | "done" | "failed", tool?: string, args?: string[], code?: integer | null, log?: string[], … }`

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
