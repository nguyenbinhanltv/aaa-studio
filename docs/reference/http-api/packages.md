# Packages

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/packages.json`.

## bundles.validate

Shows the package a version would make, and saves nothing.

- `POST /studio-api/v1/projects/{project}/bundles/validate`, with the key `owner` or `read`
- An agent: look
- Send `{ asset: id, rev: integer }`
- Get `Package`
- Refused with `RIGHTS_DENIED`, `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `STALE_CANDIDATE`, `DUPLICATE_FILE`, `MIXED_CONTRACT`, `MIXED_REVISIONS`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/bundles/validate
Authorization: Bearer <read.key>
Content-Type: application/json

{"asset":"sword","rev":3}
```

```json
{
  "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "summary": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ]
  },
  "preview": "5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"
}
```

## bundles.prepare

Makes the package and opens its two reviews.

- `POST /studio-api/v1/projects/{project}/bundles/prepare`, with the key `owner`
- An agent: never
- Send `{ asset: id, rev: integer }`
- Get `Package`
- Refused with `RIGHTS_DENIED`, `CHECKSUM_FAILED`, `KEY_CONFLICT`, `MISSING_ARTIFACT`, `STALE_CANDIDATE`, `DUPLICATE_FILE`, `MIXED_CONTRACT`, `MIXED_REVISIONS`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/bundles/prepare
Authorization: Bearer <owner.key>
Idempotency-Key: bundles-prepare-1
Content-Type: application/json

{"asset":"sword","rev":3}
```

```json
{
  "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "summary": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ]
  },
  "preview": "5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"
}
```

## reviews.read

A package with every decision about it.

- `GET /studio-api/v1/projects/{project}/reviews/{bundle}`, with the key `owner` or `read`
- An agent: look
- Path `bundle`: "bundle" of the package. `sha256`
- Get `Review`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/reviews/1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc
Authorization: Bearer <read.key>
```

```json
{
  "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "summary": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ]
  },
  "steps": [
    {"step":"content","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"},
    {"step":"publish","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}
  ],
  "history": [],
  "qa": [
    {
      "seq": 1,
      "project": "studio-demo",
      "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
      "result": "{\"preview\":\"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092\",\"validation\":\"passed\"}",
      "created": 1798000000000
    }
  ]
}
```

## reviews.decide

The user's decision on a package: first on its content, then on publishing it.

- `POST /studio-api/v1/projects/{project}/reviews/{bundle}/decisions`, with the key `owner`
- An agent: never
- Path `bundle`: "bundle" of the package. `sha256`
- Send `{ step: "content" | "publish", decision: "approved" | "changes_requested", preview: sha256 }`
- Get `Review`
- Refused with `RIGHTS_DENIED`, `CONTENT_REQUIRED`, `KEY_CONFLICT`, `STALE_CANDIDATE`, `STALE_PREVIEW`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/reviews/1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc/decisions
Authorization: Bearer <owner.key>
Idempotency-Key: reviews-decide-1
Content-Type: application/json

{
  "step": "content",
  "decision": "approved",
  "preview": "5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"
}
```

```json
{
  "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "summary": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ]
  },
  "steps": [
    {"step":"content","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"},
    {"step":"publish","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}
  ],
  "history": [
    {
      "seq": 1,
      "project": "studio-demo",
      "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
      "step": "content",
      "preview": "5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092",
      "actor": "local-owner",
      "decision": "approved",
      "created": 1798000000000
    }
  ],
  "qa": [
    {
      "seq": 1,
      "project": "studio-demo",
      "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
      "result": "{\"preview\":\"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092\",\"validation\":\"passed\"}",
      "created": 1798000000000
    }
  ]
}
```

## releases.publish

Publishes an approved package under the next number.

- `POST /studio-api/v1/projects/{project}/releases`, with the key `owner`
- An agent: never
- Send `{ bundle: sha256, version: integer }`
- Get `{ hash: sha256, manifest: Manifest }`
- Refused with `RIGHTS_DENIED`, `APPROVAL_CHANGED`, `APPROVAL_REQUIRED`, `KEY_CONFLICT`, `STALE_CANDIDATE`, `STALE_PREVIEW`, `VERSION_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/releases
Authorization: Bearer <owner.key>
Idempotency-Key: releases-publish-1
Content-Type: application/json

{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","version":1}
```

```json
{
  "hash": "a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829",
  "manifest": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ],
    "schema": "tt-bundle/1",
    "bundleId": "sword",
    "version": 1,
    "studioCommit": "4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d",
    "sourceFingerprint": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
    "exporterVersion": "1.0.0",
    "sdkRange": "1.x",
    "approvals": [1,2]
  }
}
```

## releases.read

A published package: its hash and its manifest, after every file was checked.

- `GET /studio-api/v1/projects/{project}/releases/{name}/{version}`, with the key `owner` or `read`
- An agent: look
- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Query `hash` (may be left out): Answer only when the package still has this hash. `string`
- Get `{ hash: sha256, manifest: Manifest }`
- Refused with `CHECKSUM_FAILED`, `MANIFEST_MISMATCH`, `MISSING_ARTIFACT`, `BAD_PATH`, `EXTRA_FILE`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/releases/sword/1?hash=a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829
Authorization: Bearer <read.key>
```

```json
{
  "hash": "a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829",
  "manifest": {
    "projectId": "studio-demo",
    "root": {"asset":"sword","rev":3},
    "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
    "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
    "rigHash": null,
    "dependencies": [
      {
        "asset": "sword",
        "rev": 3,
        "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
        "dependencies": []
      }
    ],
    "files": [
      {
        "id": "sword/sword.glb",
        "role": "sword",
        "path": "sword.glb",
        "bytes": 8,
        "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
        "scope": "redistributable",
        "required": true,
        "dependencies": []
      }
    ],
    "schema": "tt-bundle/1",
    "bundleId": "sword",
    "version": 1,
    "studioCommit": "4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d",
    "sourceFingerprint": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
    "exporterVersion": "1.0.0",
    "sdkRange": "1.x",
    "approvals": [1,2]
  }
}
```

## releases.manifest

Only the manifest of a published package.

- `GET /studio-api/v1/projects/{project}/releases/{name}/{version}/manifest`, with the key `owner` or `read`
- An agent: look
- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Query `hash` (may be left out): Answer only when the package still has this hash. `string`
- Get `Manifest`
- Refused with `CHECKSUM_FAILED`, `MANIFEST_MISMATCH`, `MISSING_ARTIFACT`, `BAD_PATH`, `EXTRA_FILE`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/releases/sword/1/manifest
Authorization: Bearer <read.key>
```

```json
{
  "projectId": "studio-demo",
  "root": {"asset":"sword","rev":3},
  "gameProfileHash": "7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70",
  "moveContractHash": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
  "rigHash": null,
  "dependencies": [
    {
      "asset": "sword",
      "rev": 3,
      "hash": "5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188",
      "dependencies": []
    }
  ],
  "files": [
    {
      "id": "sword/sword.glb",
      "role": "sword",
      "path": "sword.glb",
      "bytes": 8,
      "sha256": "dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f",
      "scope": "redistributable",
      "required": true,
      "dependencies": []
    }
  ],
  "schema": "tt-bundle/1",
  "bundleId": "sword",
  "version": 1,
  "studioCommit": "4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d",
  "sourceFingerprint": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "exporterVersion": "1.0.0",
  "sdkRange": "1.x",
  "approvals": [1,2]
}
```

## releases.revoke

Takes a published package back. Its number is not used again.

- `POST /studio-api/v1/projects/{project}/releases/{name}/{version}/revoke`, with the key `owner`
- An agent: never
- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Send `{}`
- Get `{ revoked: true }`
- Refused with `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/releases/sword/1/revoke
Authorization: Bearer <owner.key>
Idempotency-Key: releases-revoke-1
Content-Type: application/json

{}
```

```json
{"revoked":true}
```

## qa.add

Keeps a tester's record of one moment of a package: what was expected and what happened.

- `POST /studio-api/v1/projects/{project}/qa-runs`, with the key `owner`
- An agent: never
- Send `{ bundle: sha256, replayId: id, tick: integer, actorId: id, cameraProfile: id, outcome: string, expected: string, actual: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/studio-demo/qa-runs
Authorization: Bearer <owner.key>
Idempotency-Key: qa-add-1
Content-Type: application/json

{
  "bundle": "1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc",
  "replayId": "replay-1",
  "tick": 180,
  "actorId": "hiyuki",
  "cameraProfile": "side",
  "outcome": "failed",
  "expected": "The hit lands",
  "actual": "The hit misses"
}
```

```json
{"saved":true}
```

## Shapes

- **Manifest**: What a published package holds. `{ projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[], schema: "tt-bundle/1", bundleId: id, version: integer, studioCommit: string, sourceFingerprint: sha256, exporterVersion: string, sdkRange: string, approvals: integer[] }`
- **Package**: A version with everything it depends on, as one package. `{ bundle: sha256, summary: { projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[] }, preview: sha256 }`
- **Review**: A package, the decisions about it and the testers' records. `{ bundle: sha256, summary: { projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[] }, steps: ({ step: "content" | "publish", preview: sha256 })[], history: ({ seq: integer, project: string, bundle: sha256, step: "content" | "publish", preview: sha256, actor: string, decision: "approved" | "changes_requested", created: integer })[], qa: { seq: integer, project: string, bundle: sha256, result: string, created: integer }[] }`
  - `history[].created`: Milliseconds since 1970.
  - `qa[].result`: JSON, as it was sent.
  - `qa[].created`: Milliseconds since 1970.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
