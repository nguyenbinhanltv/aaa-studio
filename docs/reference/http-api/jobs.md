# Jobs

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/jobs.json`.

## jobs.plan

Shows the check a job would run on a version, and starts nothing.

- `POST /studio-api/v1/projects/{project}/plans`, with the key `owner` or `read`
- An agent: look
- Send `{ asset: id, rev: integer }`
- Get `Plan`
- Refused with `MISSING_ARTIFACT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/plans
Authorization: Bearer <read.key>
Content-Type: application/json

{"asset":"sword","rev":3}
```

```json
{
  "kind": "verify",
  "input": {"asset":"sword","rev":3},
  "revisionHash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
  "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
  "files": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],
  "cost": 0
}
```

## jobs.submit

Puts a check of a version in the queue. The answer names its address in Location.

- `POST /studio-api/v1/projects/{project}/jobs`, with the key `owner`
- An agent: never
- Send `{ asset: id, rev: integer }`
- Get (202) `Job`
- Refused with `KEY_CONFLICT`, `MISSING_ARTIFACT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/jobs
Authorization: Bearer <owner.key>
Idempotency-Key: jobs-submit-1
Content-Type: application/json

{"asset":"sword","rev":3}
```

```json
{
  "project": "studio-demo",
  "id": "6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11",
  "request_key": "jobs-submit-1",
  "payload": {
    "kind": "verify",
    "input": {"asset":"sword","rev":3},
    "revisionHash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
    "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "files": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],
    "cost": 0
  },
  "kind": "verify",
  "status": "queued",
  "attempt": 0,
  "created": 1798000000000,
  "report": null
}
```

## jobs.read

How a job stands, and its report once it is done.

- `GET /studio-api/v1/projects/{project}/jobs/{job}`, with the key `owner` or `read`
- An agent: look
- Path `job`: `id`
- Get `Job`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/jobs/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11
Authorization: Bearer <read.key>
```

```json
{
  "project": "studio-demo",
  "id": "6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11",
  "request_key": "jobs-submit-1",
  "payload": {
    "kind": "verify",
    "input": {"asset":"sword","rev":3},
    "revisionHash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
    "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "files": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],
    "cost": 0
  },
  "kind": "verify",
  "status": "succeeded",
  "attempt": 1,
  "created": 1798000000000,
  "report": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}]
}
```

## jobs.cancel

Stops a job: at once while it waits, at its next heartbeat while it runs.

- `POST /studio-api/v1/projects/{project}/jobs/{job}/cancel`, with the key `owner`
- An agent: never
- Path `job`: `id`
- Send `{}`
- Get `Job`
- Refused with `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/jobs/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11/cancel
Authorization: Bearer <owner.key>
Idempotency-Key: jobs-cancel-1
Content-Type: application/json

{}
```

```json
{
  "project": "studio-demo",
  "id": "6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11",
  "request_key": "jobs-submit-1",
  "payload": {
    "kind": "verify",
    "input": {"asset":"sword","rev":3},
    "revisionHash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
    "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "files": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],
    "cost": 0
  },
  "kind": "verify",
  "status": "cancelled",
  "attempt": 0,
  "created": 1798000000000,
  "report": null
}
```

## worker.claim

The worker takes the oldest waiting job for 30 seconds; null when there is none.

- `POST /studio-api/v1/projects/{project}/worker/claim`, with the key `worker`
- An agent: never
- Send `{ worker: id }`
- Get `{ job: string, worker: id, attempt: integer, token: uuid, payload: Plan } | null`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/worker/claim
Authorization: Bearer <worker.key>
Content-Type: application/json

{"worker":"worker-1"}
```

```json
{
  "job": "6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11",
  "worker": "worker-1",
  "attempt": 1,
  "token": "c2a9e6d4-3b17-4d80-9f52-7a1e8b0c6d35",
  "payload": {
    "kind": "verify",
    "input": {"asset":"sword","rev":3},
    "revisionHash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
    "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "files": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],
    "cost": 0
  }
}
```

## worker.report

The worker's side of a job it took: input gives the files, heartbeat asks for 30 more seconds, and complete, fail or cancel ends it.

- `POST /studio-api/v1/projects/{project}/attempts/{job}/{action}`, with the key `worker`
- An agent: never
- Path `job`: `id`
- Path `action`: `"input" | "heartbeat" | "complete" | "fail" | "cancel"`
- Send `{ worker: id, attempt: integer, token: uuid, report?: { name: string, hash: sha256, bytes: integer }[] }`
- Get `{ files: { name: string, base64: string }[] } | { status: "running" | "cancelling" | "cancelled" | "succeeded" | "failed" }`
- Refused with `CANCELLING`, `CHECKSUM_FAILED`, `LEASE_LOST`, `MISSING_ARTIFACT`, `BAD_ACTION`, `WRONG_BYTES`, `WRONG_OUTPUT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/attempts/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11/complete
Authorization: Bearer <worker.key>
Content-Type: application/json

{
  "worker": "worker-1",
  "attempt": 1,
  "token": "c2a9e6d4-3b17-4d80-9f52-7a1e8b0c6d35",
  "report": [{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}]
}
```

```json
{"status":"succeeded"}
```

## Shapes

- **Job** `{ project: string, id: string, request_key: string, payload: Plan, kind: "verify", status: "queued" | "running" | "cancelling" | "cancelled" | "succeeded" | "failed", attempt: integer, created: integer, report: { name: string, hash: sha256, bytes: integer }[] | null }`
  - `created`: Milliseconds since 1970.
- **Plan**: What a job would do: check that every file of a version is what the store says. `{ kind: "verify", input: { asset: id, rev: integer }, revisionHash: sha256, contract: sha256, files: { name: string, hash: sha256, bytes: integer }[], cost: 0 }`

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
