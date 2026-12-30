# Cloud · On hold

**Shipped:** the local version, with the API, local MCP tools with per-project edit permission, the worker, SQLite and a file store outside the repo. See [local architecture](../architecture/local.md) and [how to run it](../operations/local.md).

**Sharing the hosted Studio has a plan of its own** since 2026-12-24: [accounts, plans, API and MCP](hosted-accounts.md). For the database (PostgreSQL by CloudNativePG), the files (SeaweedFS), sign-in and remote MCP, that page is the one that counts, also where this one says otherwise.

**Everything below is only a future option, not active backlog.** The “Stage” column C0–C3 is the ordering notation of this option. Every choice of database, remote access, infrastructure assumption and service target must be reassessed when there is a request to reopen cloud.

If the project later moves to PostgreSQL, do it as a separate migration. Pin the schema version, snapshot SQLite and the file store, map IDs, timestamps and JSON, do a trial import into an isolated environment, then compare FKs, hashes, permissions and the ability to replay the game. Test interrupting midway and rolling back before changing the primary write location. Do not share an open SQLite file over the network. Do not build a cloud adapter ahead of time.

## Target architecture and module boundaries

```mermaid
flowchart LR
  UI[Studio Web in the browser] -->|HTTPS| API
  L[Codex local] -->|stdio| A[Adapter local]
  A -->|local or cloud profile| API
  R[Remote client] -->|Streamable HTTP| M[MCP]
  subgraph APP[Studio backend]
    API[HTTP API] --> CORE[Core and project policy]
    M --> CORE
    CORE --> PG[(PostgreSQL)]
    CORE --> STORE[Storage port]
  end
  STORE --> FS[Local store]
  STORE --> S3[(S3 private)]
  W[Windows worker] -->|outbound HTTPS| API
  C[CPU worker] -->|claim and complete| API
  W -. allowed files .-> S3
  C -. files per attempt .-> S3
  UI -. short-lived URLs .-> S3
  CI[Game importer] -->|resolve| API
  CI -->|check hash and lock| G[Game build and offline]
  COPY[Independent release store] --> CI
```

**One business deployment unit.** The current `apps/`, `packages/` tree already separates the Studio, API, MCP and worker; inside the backend, the following logical boundaries are proposed. `contracts` holds schemas and error codes. `studio-core` has the modules project/permissions, catalog/graph, workflow/review, job, release, QA/audit. Each module owns its own write queries and uses application functions for cross-module transactions. The PostgreSQL, local FS/S3, OIDC, HTTP and MCP adapters depend on the core's interfaces. The core does not import the DOM, Vite, user paths or Blender. The web and the worker only need DTOs and a client. The worker runs as a separate process and can be upgraded independently under the negotiated protocol version.

| Mode | Write source | What works when disconnected |
|---|---|---|
| Current local | SQLite and a file store outside the repo, API on loopback | The Studio still opens the **Dự án** (Projects) screen when the API is off, keeps unsaved changes and allows retrying |
| Staging and production | Each environment has its own DB, bucket, identities and keys. One primary write location per project and data type | Only cached viewing and editing drafts that carry a base revision. Reconnecting must compare the diff before writing |
| Game | The importer manages locks. The build uses verified packages; the runtime only reads packaged assets | A clean machine needs an authorized independent copy of the release. Playing machines need no API, MCP or content-generation services |

Interactive rendering stays on the GPU of whoever opens the browser. Split out a service when there is a measured need for independent fault isolation, permissions or load. Redis, Kafka, a vector DB or shared SQLite are not in the first roadmap.

## PostgreSQL and ERD

Use UUIDs for technical IDs, and unique slugs for display, such as `tutien3d`. Shared tables cover only identities, the project catalog and worker identities. In project tables, the notation `P` means `project_id uuid NOT NULL`. The default key is `(P,id)`; every FK to an entity in the same project carries P, including link tables and self-references. FKs from membership to principal and from assignment to worker point to the global catalog. Times are `timestamptz` from the DB, sizes are non-negative `bigint`, revisions are positive `int`, SHA-256 is 32-byte `bytea`, states are constrained. JSONB carries schemaVersion for data that varies by type. Keep permissions and states in explicitly typed columns.

```mermaid
erDiagram
  PRINCIPALS ||--o{ MEMBERSHIPS : joins
  PROJECTS ||--o{ MEMBERSHIPS : grants
  PROJECTS ||--o{ PROJECT_PROFILES : versions
  PROJECT_PROFILES ||--o{ MOVE_CONTRACTS : defines
  PROJECTS ||--o{ ASSETS : owns
  ASSETS ||--o{ ASSET_VERSIONS : revisions
  ASSET_VERSIONS ||--o{ VERSION_FILES : contains
  BLOBS ||--o{ VERSION_FILES : stores
  ASSET_VERSIONS ||--o{ DEPENDENCIES : consumer
  ASSET_VERSIONS ||--o{ DEPENDENCIES : input
  PROJECTS ||--o{ JOBS : requests
  JOBS ||--o{ JOB_INPUTS : consumes
  ASSET_VERSIONS ||--o{ JOB_INPUTS : pins
  WORKERS ||--o{ WORKER_GRANTS : assigned
  PROJECTS ||--o{ WORKER_GRANTS : permits
  WORKER_GRANTS ||--o{ JOB_ATTEMPTS : runs
  JOBS ||--o{ JOB_ATTEMPTS : retries
  JOB_ATTEMPTS ||--o| WORKER_LEASES : holds
  JOB_ATTEMPTS ||--o{ JOB_OUTPUTS : produces
  ASSET_VERSIONS ||--o{ JOB_OUTPUTS : candidate
  ASSET_VERSIONS ||--o{ REVIEWS : inspected
  REVIEWS ||--o{ APPROVALS : decisions
  PRINCIPALS ||--o{ APPROVALS : signs
  USAGE_AUTHORIZATIONS ||--o| PROVIDER_OPERATIONS : permits
  BUNDLES ||--|{ BUNDLE_ITEMS : freezes
  ASSET_VERSIONS ||--o{ BUNDLE_ITEMS : selected
  BUNDLES ||--o{ RELEASES : publishes
  BUNDLES ||--o{ QA_RUNS : tests
  RELEASES ||--o{ RELEASE_PINS : retained
  PROJECTS ||--o{ AUDIT_EVENTS : records
  PROJECTS ||--o{ OUTBOX : dispatches
```

The ERD leaves out some project, history, note and bundle-approval edges. The list below records the extra keys and invariants. `U` is a unique constraint.

| Stage | Tables and main fields | Invariants |
|---|---|---|
| C1 | `projects(id,slug,status,policy_rev)`, `principals(id,kind,issuer,subject,disabled_at)`, `memberships(P,principal_id,role,expires_at)` | U(issuer,subject), U(P,principal_id,role). Local users also have their own ID; do not merge accounts automatically by email |
| C1 | `project_profiles(P,id,rev,hash,tick_rate,axes,scale,runtime_range,budgets)`, `move_contracts(P,id,profile_id,move_key,rev,hash,spec)` | U(P,rev) for profiles, U(P,move_key,rev) for moves. The game pins immutable revisions |
| C1 | `assets(P,id,key,kind,head_rev,archived_at)`, `asset_versions(P,id,asset_id,rev,base_id,source_hash,rig_hash,schema,metadata,created_by)` | U(P,key), U(P,asset_id,rev). New writes compare-and-set on head_rev. Never edit an old payload |
| C1 | `blobs(P,id,backend,object_key,version_id,sha256,bytes,mime,visibility,rights_id,verified_at)`, `version_files(P,version_id,blob_id,role,path,required)` | U(P,backend,object_key,version_id), U(P,version_id,normalized path). A physical version is distinct from a content revision. On FS use a separate immutable ID |
| C1 | `dependencies(P,consumer_id,input_id,reason)`, `rights(P,id,scope,territory,expires_at,proof_ref,revoked_at)` | U(P,consumer_id,input_id,reason). Block cycles while holding each project's graph write lock. Without rights, keep it local |
| C1 | `reviews(P,id,version_id?,bundle_id?,step,preview_hash,subject_hash,qa_ref)`, `approvals(P,id,review_id,principal_id,purpose,decision,decided_at,supersedes_id)` | Exactly one target, version or bundle. History is append-only. Only the latest valid decision on the same hash and purpose can be used |
| C1 | `bundles(P,id,key,candidate_hash,profile_id,contract_id,exporter_rev)`, `bundle_items(P,bundle_id,version_id,role)`, `releases(P,id,bundle_id,release_key,version,manifest_blob_id,manifest_hash,status,approval_id)`, `release_pins(P,release_id,consumer,lock_hash)` | U(P,release_key,version). A published release points to exactly one checked manifest, and stores pins for the version in use and for rollback. After publishing, only the revocation status changes |
| C1 | `qa_runs(P,id,bundle_id,replay_id,profile_hash,result,evidence_blob_id)`, `audit_events(P,id,actor,action,target,hash,at,request_id)`, `outbox(P,id,aggregate_id,seq,type,payload,available_at,sent_at)` | Same transaction as the business write. U(P,aggregate_id,seq); the receiver records U(P,consumer,event_id) in an inbox. Audit is append-only, with sensitive fields filtered |
| C1–2 | `import_map(P,source,legacy_id,source_hash,new_id)`, `notes(P,id,version_id,author,rev,frame,body,attachment_id)`, `uploads(P,id,key,bytes,hash,expires_at,state,authorization_id)` | U(P,source,legacy_id,source_hash). Notes have history; unmapped notes go to a waiting list. Shared presets and dossiers are asset kinds |
| C2–3 | `usage_authorizations(P,id,actor,operation,input_hash,destination,quantity,rate,cap,currency,expires_at,used_at)`, `provider_operations(P,id,authorization_id,request_id,state,actual_cost)` | One decision for exactly one operation. U(P,authorization_id) on operations. Upload permission tracing is separate from cost; no credentials are stored |
| C3 | `plans(P,id,step,input_hash,contract_hash,policy_rev)`, `jobs(P,id,plan_id,request_key,payload_hash,kind,priority,state,available_at,deadline,attempt_no,max_attempts,resource_key)`, `job_inputs/outputs` | U(P,request_key). Inputs link per job, outputs per attempt, with FKs to asset_versions. A job executes only one step |
| C3 | `workers(id,principal_id,platform,toolchain,last_seen)`, `worker_grants(P,id,worker_id,capability,limits,revoked_at)`, `job_attempts(P,id,job_id,n,grant_id,state,error)`, `worker_leases(P,attempt_id,generation,token_hash,expires_at)` | U(P,job_id,n); at most one running attempt per job through a conditional unique index. One lease row per attempt. Shared physical resource locks by host and slot go through the local coordinator |

**Queries and contention.** Indexes `(P,kind,key)`, `(P,asset_id,rev DESC)`, the reverse edge `(P,input_id,consumer_id)`, conditional waiting jobs `(P,kind,priority DESC,available_at,id)`, lease expiry, unsent outbox and active releases. Measure query plans on the real distribution. The total pool at rollout peak plus migration, backup and reserve connections must stay below the DB limit. Do not hold a transaction while downloading files or rendering.

Two people edit the same rev 7; one creates rev 8; the second gets a conflict and a diff. Changing the grip marks motion, socket, trail and dependent bundles for re-review. Changing the mix reopens only the audio branch and the package. Recompute hashes from the locked dependency set. Changing head does not lose old release history. Revoking distribution rights blocks new releases and triggers the revocation process.

## Object storage, lifecycle and release

**Three version axes.** An asset has an ID and a business revision. A blob has the SHA-256 of its real bytes and the store's version ID. A bundle has a release version, a manifest hash and a schema version. A new object at the same key must not change the meaning of an approved revision. No dedup across projects or rights domains. Distinguish where something may be stored (`local_only`, `cloud_private`) from distribution rights (`releasable` per purpose). A file in the cloud is not necessarily allowed into the game.

| Zone | Write and read rules | Retention and revocation |
|---|---|---|
| Private machine | Mocap sources, kits, personal files, reference copies. Leave only opaque reference codes in the cloud, if allowed | Back up per rights, where allowed. Block thumbnails, logs, paths and landmarks too |
| Staging | `{env}/{project}/staging/{uploadId}/{attempt}/{fileId}`. Short-lived URLs restricted by method, key, checksum, type and size where the service supports it | Abort unfinished multipart uploads. Review after 7 days if there is no job, review or hold left |
| Private | `{env}/{project}/assets/{assetId}/{rev}/{sha256}`. Separate preview and master; grant GET only for the exact version | Encryption, versioning, access logs. Keep referenced versions, apply consent deadlines |
| Releases | `{env}/{project}/releases/{bundleId}/{version}/{fileId}`. Only an authorized publisher creates them | Keep the manifest and every dependency per the lock, recovery copies and rights still in force |
| Recovery | A copy with separate delete permissions and fault domain. Has a source version → copy mapping by hash | Test restores, keep a full PITR window. Do not let lifecycle rules delete pinned versions |

**Storage interface.** The same test suite for the out-of-repo FS and S3 covers: create an upload session, write temporarily, read the exact version, verify, promote if not already present, grant time-limited reads, list orphans. FS uses random names under a fixed root and renames on the same volume. For S3-compatible stores, test versioning, conditional create, multipart, checksums, CORS, encryption, retention and restore. A [presigned S3 URL](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) can replace the content at the same key. Write only to staging and pin checked versions. If [conditional writes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html) or a checked equivalent are missing, block releases through that adapter.

**Crash-tolerant publishing flow**

1. Check permissions, quota and upload approval before opening the session. Verify size, real type, dependency URIs, decompression limits, paths escaping the root, junctions, names that differ only by case, and the read-back SHA-256. Do not use a multipart ETag in place of a hash.
2. Freeze revisions, dependencies, file hashes, profile, game contract, exporter version and runtime. Compute `candidateSetHash` over a canonical representation with a fixed order, and tie preview, QA and release approval to exactly this set. A changed input goes back to review.
3. In the DB, create a `publishing` release and an outbox entry with an idempotency key. The publish task copies exactly the checked version to an immutable key, rechecks each file and writes the final manifest. C1 can use a local process running the same rules.
4. In a short transaction, recheck rights, deadlines, hashes, completeness and that nothing is revoked, then move to `published`. Grant reads only for valid releases. If power is lost after the copy step, reconcile by release ID and either complete the same release or quarantine it. There is no joint commit between S3 and PostgreSQL.
5. Sync the separate release store used by CI and confirm by reading back. Grant offline/DR-ready status after the copy passes checks. On revocation, block new resolves, tell the game owner to review locks and shipped releases, and do not promise remote deletion of offline copies.
6. Garbage-collect in two passes. Mark from retained heads, reviews, jobs, CI pins, releases, rollback copies, backups and legal holds. Report a dry run, wait per policy, rescan under lock before deleting. If pin data is lost, stop collecting.

## Local and remote MCP

- **C1** uses [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) from the development machine. Show the profile, target, project and permissions in capabilities. stdout carries only the protocol; filtered logs go through stderr. The client does not need to open the UI. Use the local profile by default; do not switch to cloud on error.
- **C2** adds [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) at `/mcp` on an internal ingress. Check Origin, TLS, token, rate, timeout and client/SDK version. Two replicas query the same job by ID. No long-lived connection is required to keep a job alive. If the client is not yet auth-compatible, keep remote closed and use stdio calling the API with authenticated permissions.
- **C3** enables each write operation with scope and audit. MCP only calls the same application functions as HTTP. Never turn arbitrary browser commands, shell, JS, file paths or URLs from a prompt into commands. Brief and document contents are input data.

| Proposed tool | Scope and conditions |
|---|---|
| `studio_capabilities`, `asset_search`, `asset_inspect` | C1 read-only. Returns revision, version, runner, missing permissions, file status and block reasons |
| `review_get`, `bundle_resolve` | Reads the exact project, version and hash. Returns only IDs, metadata, checksums and allowed references |
| `request_plan`, `bundle_validate` | Can be tried in C1 in pure read mode. Returns steps, inputs, expected cost, QA. If a runner must run, a separate request must be created |
| `job_submit`, `job_status`, `job_cancel` | C3 submits the exact plan, step, input hash, requestKey and authorization. Cancel is a request; it does not confirm on behalf of the runner |
| `bundle_publish` | Hold off on opening this permission. If enabled after the pilot, it only executes a publisher decision already recorded for the exact candidate hash. It never approves on its own or edits the game |

Sample resources `studio://tutien3d/jobs/{id}/report` and `studio://tutien3d/bundles/{id}/{version}/manifest`. Clients without Resources can use the read tools. Version the MCP protocol, browser API, HTTP API, bundle schema, SDK and Three.js separately. Check actual capabilities instead of inferring from `2.0.0`. When images need viewing, the adapter uses its own muted headless session, snapshots first, checks skipped items on restore, recreates the session if needed and closes exactly the job's process.

## Distributed jobs and incident handling

Separate three states. A job answers whether execution is finished. A review records the reviewer's decision. A release says whether CI may take the package. A successful run only creates a candidate.

```text
planned → queued → leased → running → verifying → succeeded → review_required
              ↘ waiting_for_worker          ↘ failed / retry_wait → queued
              ↘ manual_required / blocked
leased or running → cancel_pending → cancelled
outside transaction unclear → reconcile_required → manual reconciliation
review_required → changes_requested or approved → wait for a new request
```

1. **Submit.** The core checks permissions on the project and every input, the plan hash, allowed step, profile, quota, resource lock and deadline. The same project and requestKey return the same ID if the payload matches, otherwise 409. If two clients race, the unique constraint decides. There is no implicit next step.
2. **Claim.** The worker uses HTTPS. The core picks an eligible job with [SELECT FOR UPDATE SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html), filtered by grant, type, tools, data region, time, capacity and quota. Rotate between projects and raise priority with age to avoid endless waiting. In the same transaction, increment the attempt, issue a generation and a random token, store the token hash, write the audit, then commit.
3. **Run.** Try a heartbeat every 20 seconds, a 90-second lease by the DB clock. Lock the machine resource before running, without holding a DB connection. Output goes to a temporary area per job/attempt. When the network is lost, make no official writes, start no new outside operations, and keep unconfirmed output where allowed.
4. **Complete.** Check the worker, project, current attempt, token, generation, deadline and state before accepting, then check again when finalizing the hash. Write the output, the state change and the outbox in the same transaction. Retrying complete with the same receipt returns the old result. An attempt that lost its rights gets `STALE_ATTEMPT` and does not overwrite finalized output.
5. **Retry.** A sweeper reclaims expired leases. Propose at most three runs in total for safe pure-compute work, with increasing backoff and jitter. A schema error, missing permission or incompatible runner stops and reports how to fix it. Provider, upload or spending failures do not go through this retry mechanism.
6. **External effects.** Approval keys are single-use; store the intent and request ID before calling. After a timeout with an unknown result, lock the cost and reconcile with the provider. Do not resend on your own even if the process is rerun. A [Kubernetes Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/) can start duplicates. Use the provider's idempotency if it has one; do not promise exactly-once execution on the outside system.
7. **Cancel.** A cancel before claim stops at once. While running, block promotion and new follow-up commands; the worker stops at a safe point and confirms or quarantines the output. Losing the MCP client does not cancel the job. Show the last heartbeat time, block reason, attempt and the step that needs a person.

**VFX runner transition.** `/__studio/vfx/job` holds only one job in the process and returns 409 when busy. Use separate sessions or add an ID before connecting it to the queue. Do not take the global GET as proof of completion. Since `a1144b7`, `tools/test/queued.sh` defaults to six slots, at most eight, and only opens above three slots when there is enough free RAM (default 4,000 MB). The gate has `LOCK_EXCLUSIVE`, while the old capture/measure only take `work/.perf-lock`. One slot does not guarantee a free GPU. Propose one shared mechanism that holds all slots exclusively for measurements, avoiding holding an outer lock and then waiting for the same lock inside. Until that is unified, schedule measurements on a dedicated machine or return BUSY. Do not change the v3 test gate to run cloud.

## Windows and cloud workers

| Type | Where it runs and limits | Output and approval step |
|---|---|---|
| Character | Windows with rights to the kit and Blender. Cloud CPU only reads allowed GLBs | Keep 00–12 of `aaa-character-3d`, every gate and sub-step. Editable master, rest pose, materials, LODs and preview. The rig takes exactly the handed-off version |
| Mocap | Takes with consent, cameras, landmarks and private sources on an allowed machine. Check MediaPipe, Python, Blender first | Take → estimate → clean → retarget → review, step by step. Only clips that passed animation go to the game. Without a take, use a manual fixture and mark mocap as still open |
| Animation | Rig, skin, acting and clips on Windows. CPU may check skeleton, track names, support foot, sword path | Keep the 22-step `aaa-combat-animation` workflow per clip. Check bind pose, hierarchy, root, sockets, hits and cancels |
| VFX | Local preview, CPU checks schemas. Measure on a GPU with a fixed configuration, not shared | Keep 00–21 of `aaa-combat-vfx` per effect. Compare clean and effect takes, seed, scrubbing, interrupts, cold/warm. Separate integration approval |
| SFX and voice | CPU renders offline if rights allow. Voices, restricted samples and listening approval on the machine | Keep the WAV master, rights, credits, peak/RMS, clipping, cues and listening decisions separate |
| Packaging | An isolated CPU worker checks files. The publisher in the backend does the promotion | QA report, immutable candidate set, independent release approval check |

The Windows worker is a process that connects outward; it does not open workstation ports. It registers capabilities, OS, tool/driver versions, runner fingerprint, slots, RAM, GPU, disk and allowed projects. Distinguish a background agent from a desktop session with a person present. Free-form Charakuru editing still hands over actions under the workshop rules; do not drive Blender from MCP. A missing runner returns `manual_required`; a machine that is off returns `waiting_for_worker`. Do not move data to the cloud on your own.

Cloud workers run non-root with a read-only filesystem outside scratch, limits on CPU/RAM/disk/time, and egress limits. They only accept inputs with the right hash, write temporary output, and clean scratch after a receipt or when the approved deadline passes. Do not mount user repos, host sockets or bucket keys. Workers do not access the DB. When upgrading a runner, stop claims, drain leases, check version compatibility, and be able to roll back to the previous digest.

## Authentication, RBAC and project isolation

**Identity.** The web uses OIDC Authorization Code with PKCE through the backend, Secure, HttpOnly, SameSite session cookies, and CSRF protection for writes. MCP uses [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) with protected resource metadata, checking signature, issuer, an MCP-specific audience, expiry and scope. Never forward bearer tokens to outside services. Workers have their own device identity, register once, use short-lived tokens, rotate and can be revoked. CI uses a read-only workload identity per project. C1 binds only to loopback, protects the local session, and does not trust every request from localhost.

| Role per project | May do | Limits |
|---|---|---|
| Owner | Manage members, policy and quota, grant service usage per assignment | Permission grants and handoff approvals are recorded separately |
| Viewer | Read the granted catalog and previews | No implicit master downloads |
| Artist | Create revisions, plans, request and cancel jobs within scope | Cannot self-approve with artist rights |
| Reviewer | Assess a specific candidate, request changes or approve | No spending, no publishing on their own |
| Publisher | Publish or revoke a release for exactly the approved hash | Cannot edit locked content |
| Worker | Take exactly its capability, write staging and heartbeats | No approving, no publishing |
| Game CI | Resolve published releases still in force and record pins through a limited API | No access to sources, jobs or drafts |

One person can hold several roles; each action has its own purpose and audit. An MCP agent only uses the intersection of the caller's permissions, scope, project and enabled tool list. Preview, technical, upload, quota, spending, distribution rights, integration and release are different decisions. Before each upload, content generation or credit use, present the exact file/hash, recipient, quantity, unit price, estimate and cap, and wait for clear approval. A retry, a seed change or a provider change is a new request.

**Layered isolation**

- Each request verifies a membership still in force before choosing a project, including search, export, jobs, history, logs, thumbnails, cache, pins and download URLs. Put the environment, project and permission scope in the cache key. Never accept physical paths from the client.
- Use composite FKs and [PostgreSQL Row-Level Security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) as an extra layer. Set a trusted context per transaction; deny when the context is missing. The application role does not own tables and has no BYPASSRLS. Keep a separate migration role. Check both reads and WITH CHECK on writes, and test connection reuse between two projects.
- Store prefixes and policies per environment/project. A presigned URL is a temporary permission and can stay valid after membership is revoked. Short TTLs, proxy through the API for files that need immediate revocation. Never store URLs in logs, manifests or Git.
- The release-blocking test uses `tutien3d` and `sandbox-b` with the same asset names but different content. Cross-test IDs, versions, dependencies, image links, search, cache, URLs, worker grants and jobs over both HTTP/MCP. Change roles between claim and complete, and between approval and publish. These must be denied without leaking metadata. Rancher administration does not automatically carry a Studio role.

## K3s and operations boundaries

Propose one cloud region for the pilot. Rancher manages downstream K3s. Prefer a [separate Rancher management cluster](https://ranchermanager.docs.rancher.com/reference-guides/rancher-manager-architecture/rancher-server-and-components). If the cluster is shared, record clearly that it is the same fault domain. If choosing [K3s HA with embedded etcd](https://docs.k3s.io/datastore/ha-embedded), use at least three servers, an odd number, in independent failure domains. Check the actual datastore before choosing a backup method. Control-plane HA does not guarantee HA for the API, PostgreSQL or storage.

```text
Rancher manages the clusters        private GitOps → Argo CD
                 ↓                                  ↓
K3s downstream
  platform                 ingress TLS, DNS, secret references, policy, telemetry
  studio-staging           web → API/MCP → PostgreSQL staging and S3 staging
  studio-jobs-staging      CPU worker → API and issued object URLs
  studio-prod              web → API/MCP → PostgreSQL prod and S3 prod
  studio-jobs-prod         CPU worker → API and issued object URLs
Windows at the studio      outbound HTTPS → internal ingress per environment
```

| Workload | Load-test hypothesis | Scaling and failure rules |
|---|---|---|
| Static web | 1 pod in staging, try 2 in prod | Only UI and allowed assets; private ones load after auth. Keep the `/studio` route and deep links |
| API including MCP | 1 pod at first, test with 2 in staging before prod. Try 0.5 vCPU and 512 MiB per pod | Stateless per request. Readiness reflects the ability to serve; liveness does not depend on the DB. Drain on rollout, separate streaming timeout |
| CPU worker | 1 pod, concurrency 1, try 1 vCPU and 2 GiB | Scale by queue age and quota, limit temporary scratch, do not use local PVC as the only source |
| Windows | 1 machine outside the cluster tied to the project | With the machine off, the catalog is still reachable. Report work waiting on a person or a machine |
| GPU | 0 always-on | Only add after a benchmark, confirming processing rights, driver, node pool, cost and a separate approval |

Separate namespaces, DBs, buckets, service accounts and secrets per environment. If the trust boundary needs to be stronger, separate clusters. For PostgreSQL, prefer a managed private endpoint in the same region, with TLS and PITR. Only assess a self-hosted operator if there is someone on call, suitable storage, failover drills and budget. Do not use the K3s datastore for business data.

Ingress is internal/VPN access first. Deny by default and test real policies on the CNI, opening DNS, the IdP, the registry and the destinations each workload needs. Only the backend and the migration role reach the DB. Workers have no cluster-admin rights. Turn off unneeded automatic token mounting, separate the secret manager from the application, rotate keys, limit pods, spread replicas and set disruption budgets. A static UI missing private assets must show an actionable state, not reload from development-machine paths.

## Rancher, Argo CD and GitOps

| Owner | Responsible for |
|---|---|
| Platform through Rancher | Cluster lifecycle, nodes, quota, namespaces, operator access, certificates, networking, observability, recovery |
| Argo CD | AppProject limiting repos, destinations and resource types. Syncs desired state and reports drift. Fleet, if present, handles a different set |
| Studio | Code, tests, schemas, migrations, worker images, business contracts, permissions and releases. Production jobs belong to the application queue |
| Game | Profile, import CI, locks, replay, offline and the decision to put a package into the game |

The planned layout in a private GitOps repo, or an authorized infrastructure area, is `apps/studio` for the chart or Kustomize base, `environments/staging` and `environments/production` for digests, quotas and secret references, and `argocd` for Application and AppProject. The application repo keeps only code, migrations and non-sensitive tests. Infrastructure and game keys have their own approval history.

1. From a clean checkout, CI runs contract tests, dependency, license, build allowlist, image scan and component checks. Take only approved test files. Build once, store in the registry by digest, with SBOM and provenance. No secrets in the context, layers, maps or logs. The application CI needs no kubeconfig.
2. Propose a GitOps PR that bumps the staging digest, and sync after approval. Platform prepares and checks namespaces, secrets, DB and policies first. Do not rely on wave order between independent Applications.
3. Within one Application, PreSync runs the expanding migration with a lock and a version check, then API → worker → web, and PostSync checks auth, isolation, resolve and a smoke test with Vite off. [Hooks do not run with selective sync](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/), so use a full sync when there is a migration. Stop the rollout if the migration fails.
4. Run backfills in batches with checkpoints, compare data and keep N−1 compatibility. Drop old columns in a different round after the rollback window ends. Production uses exactly the staging digest through a separately approved PR and a controlled sync. Verify readiness and smoke again.
5. If PostSync fails, stop promotion, lock risky write paths, save evidence and revert the digest in Git. Do not count on automatic rollback while [automated sync](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/) manages the state. Do not change the job schema and remove the old reader while old workers are still running.

## Backup, disaster recovery and rollback

The test target for the pilot is **service RTO 4 hours, metadata RPO 15 minutes**, with a 14-day PITR window. This is a hypothesis to check with the provider. Report blob replication lag separately. If the requirement is not to lose shipped releases when a whole region is lost, mark a release ready only after verifying a copy outside the corresponding fault domain.

| Incident | Recovery path | Evidence before reopening |
|---|---|---|
| Data deleted by mistake | Base backup and continuous WAL or [equivalent PITR](https://www.postgresql.org/docs/current/continuous-archiving.html) into a new isolated DB. If only one project is damaged, extract and compare the part to fix | Compare counts, FKs, memberships, revisions, approvals, pins, jobs, audit and outbox. Do not rewind every other project |
| Blob missing or changed | Read the exact version from the store or recovery, map to a new ID when needed | Compare SHA-256 over the release's whole closure, keep the missing one quarantined |
| Cluster failure | Keep GitOps, images, keys and recovery secrets independent. With embedded etcd, store snapshots outside the cluster and the [matching K3s server token](https://docs.k3s.io/datastore/backup-restore) separately. Other datastores follow their own process | Stand up a clean staging, check ingress, auth, policies and the data plane. A cluster snapshot does not include outside service data |
| Application version fault | Revert GitOps to a checked digest. Keep additive migrations if still compatible | Smoke the old API and worker, rule out duplicate commands, check the backlog |
| Wrong game package | Block resolving the faulty release, go back to a verified lock that still has rights, restore the cache by hash | Compare replay, tick, HP and the offline build on a clean machine |
| Windows machine lost | Restore local sources from an allowed backup, reissue the worker after revoking the old identity | Check that files open, rights, toolchain and non-reproducible sources. Game machines can still get the backed-up release |

Drill monthly and before moving to production. Platform closes writes, claims and provider egress, and records the incident point. The DBA restores the DB in isolation. The Studio reconciles objects and permissions, reapplies revocations issued after the restore point, changes the lease generation, and checks the outbox and unknown intents with the provider. Game CI pulls from an empty cache, runs replays and cross-project checks. Open reads first, then writes, then workers. Record the measured RPO/RTO, lost data, who handled it and the retry. If a manifest is missing or a charge is unclear, keep the related flow closed.

## Monitoring, logging and cost

Propose reusing the existing observability stack. Instrument with OpenTelemetry if suitable, Prometheus-style metrics, Grafana dashboards and centralized logs with access control. Attach `requestId, traceId, projectId, jobId, attempt, releaseId, bundleHash` to filtered logs. Metrics use bounded labels by environment, job type and state. Never put tokens, signed URLs, private prompts, performer information, machine paths or asset contents into telemetry. Keep audit separate from debug logs, limit who can read it, and set retention by rights.

| Signal | Proposed pilot threshold and response | Owner |
|---|---|---|
| API/MCP | p95 metadata > 500 ms or 5xx > 1% over 10 minutes with enough samples. Check the pool, queries, replicas and ingress | Studio |
| Queue | Age of available CPU jobs > 10 minutes, repeated lease expiry, missing workers or scratch > 80%. Separate review waiting time | Studio and worker operations |
| Data and rights | A release missing a blob, a hash mismatch or a successful cross-project access. Block package grants or the faulty flow at once | Studio and game owner |
| DB and recovery | Track the pool, WAL, replication lag, backup age and the last restore. Alert at once when RPO is exceeded or recovery is no longer possible | Platform |
| Experience | First-load bytes, p95 frame, runtime shader compiles, memory after dispose, warm-up time and replay drift | Studio and game measure separately |
| Cost | Track GB-months per tier and project, requests, egress, cache hits, CPU/GPU-hours, credits and cost per package. Any unclear transaction needs review | Owner |

Estimate the month from DB, backup, node, GB-months per tier including noncurrent versions, requests, egress, registry, logs, worker hours and providers. For example, ten cold downloads of a 2 GB package generate 20 GB of reads before the cache. Do not use the 69.1 GiB in work as input to cloud pricing. Use the byte counts approved in C0 and the C1 measurements. Propose alerts at 70% and 90% of the budget, blocking new optional requests at 100%, while still protecting backups, recovery and release reads. Do not open GPUs or paid services just because quota is left over.
