# The hosted Studio for friends: accounts, plans, API and MCP

**Status: plan, 2026-12-24. Nothing here is built.** The user asked for the Studio on the server to be shared with friends: a sign-in, a free and a Premium plan, and a personal API and MCP. The same day the user chose the database and the storage. The rest is a proposal; what still needs an answer is under [Open decisions](#open-decisions).

This page replaces two lines of older plans once it is approved: "[Cloud](cloud.md) is on hold", for the parts named here, and "the server (AX7) waits" in [agent access](agent-access.md). Until then the site stays as [the deployment plan](deploy.md) describes it: one user, one SQLite store.

## Decided by the user (2026-12-24)

1. **Database: PostgreSQL, a cluster made by the CloudNativePG operator** in the user's own Kubernetes cluster.
2. **Files: SeaweedFS, self-hosted in the same cluster**, through its S3 interface.

## In short

- One Studio service for everyone. Every row and every file belongs to an account, and the database itself refuses a row of another account.
- PostgreSQL holds everything that is a record. SeaweedFS holds everything that is a file. The Studio's pod keeps nothing.
- A Studio on a person's own computer stays as it is: SQLite and a folder, with no Docker, account or Internet. Both kinds run the same code on two sets of adapters.
- Friends come in by invitation first. Money comes last.
- The cluster has one node. PostgreSQL and SeaweedFS on it do not survive the loss of its disk, so a copy outside the cluster is part of the plan and not an extra.

## What stands in the way today

Read in the code of `main` at `8e911e81`.

| | Today | Where |
|---|---|---|
| 1 | One store for one person. Whoever passes the login can change every project and load the private models, so adding names to the login's list is not a way to share | `apps/host/server.ts`, `k8s/studio.yaml` |
| 2 | The database is called synchronously, on about 140 lines in 14 files. A PostgreSQL client is asynchronous, so every caller changes, not only `db.ts` | `apps/api/db.ts`, `apps/api/catalog.ts`, `apps/api/release.ts`, `apps/api/jobs.ts` |
| 3 | One writer per store, held by `writer.lock`. Nothing in the code had to think about two writers | `apps/api/db.ts` |
| 4 | Files are written while a transaction is open: a save stores the model and the document inside it | `editor` in `apps/api/editor.ts` |
| 5 | Characters, notes and their pictures are folders, not rows. The character engine reads its files synchronously and replaces `project.json` by a rename | `apps/api/avatar/store/project-folder.mjs`, `tools/studio-notes-core.mjs` |
| 6 | `studio-demo` is the same project ID for everyone, so a project ID alone cannot say whose row it is | `apps/api/registry.ts` |
| 7 | A model travels as base64 inside JSON and may be 22 MB at most | `checkGlb` in `apps/api/editor.ts` |
| 8 | The network policy lets the pods talk to nothing in the cluster | `k8s/network.yaml` |

## Architecture

```mermaid
flowchart LR
  B[Browser] --> CF[Cloudflare]
  A[Claude, Codex, scripts] --> CF
  CF --> I[ingress-nginx]
  I -->|/, /vi, /landing| L[Front page]
  I -->|everything else| S[Studio service]
  subgraph NS[Namespace aaa-studio]
    S
    PG[(PostgreSQL, CloudNativePG)]
  end
  subgraph SW[Namespace seaweedfs]
    S3[(SeaweedFS, S3)]
  end
  S -->|5432| PG
  S -->|8333| S3
  PG -->|WAL and base backups| S3
  PG -. encrypted copy, daily .-> OUT[Outside the cluster]
  S3 -. encrypted copy, daily .-> OUT
```

In the diagram: people and programs reach one address through Cloudflare. The front page answers alone. The Studio service signs people in, checks the plan, and is the only program that reaches the database and the files. PostgreSQL also writes its own backups to SeaweedFS. Every day both are copied, encrypted, to a place outside the cluster.

The Studio service takes the place of oauth2-proxy and of the present `studio` program. It has four parts in one process: sign-in, entitlements (what the account may do), the Studio's routes, and MCP.

### One code, two sets of adapters

| Port | On a person's computer | On the server |
|---|---|---|
| Records | SQLite, as today | PostgreSQL |
| Files | Folders in AAA_HOME, as today | SeaweedFS through S3 |
| Who is asking | The one owner | An account from a session, an API key or an MCP token |
| "Something was saved" | Within the process | `LISTEN`/`NOTIFY` in PostgreSQL, so it also reaches a second replica |

The ports are asynchronous in both. The rules (revisions, rights, releases) are written once above them. One set of tests runs against both adapters, and a difference fails the gate. Making everybody run PostgreSQL would be less code, but then the local Studio would need a database server, which is against [its first rule](../architecture/local.md).

## Data in PostgreSQL

### The cluster

| Setting | Proposal | Why |
|---|---|---|
| Operator | CloudNativePG 1.31, or the version already installed if it is still supported | 1.31 supports Kubernetes 1.35 to 1.37 and PostgreSQL 15 to 19; 1.30 supports Kubernetes 1.34 to 1.36 and ends on 2027-03-10 |
| PostgreSQL | 18 | Inside the supported range, with a year of fixes behind it |
| Place | The `Cluster` in the namespace `aaa-studio` | The operator puts the application's password in a Secret beside the cluster, and a pod reads only its own namespace's Secrets |
| Instances | 1 while there is one node | A second instance on the same disk protects from nothing. With three nodes: 3 instances, each with its own disk |
| Storage | Longhorn with one replica, WAL on its own volume | CloudNativePG advises against copies in both layers |
| Pooler | None at first; the service keeps a small pool | Notifications need a direct connection. PgBouncer in transaction mode can be added later for the rest |
| Deletion | `Prune=false,Delete=false` for Argo CD on the cluster and its volumes | The same protection the present volume has |

### Tenants

- **Every project table starts its key with `tenant`**, a UUID, before `project`. Foreign keys carry it too, so a row cannot point into another account even by a mistake in the code.
- **Row-level security is on and forced.** Each request opens a transaction, sets `app.tenant` for that transaction only, and sees nothing else. With no tenant set, every table is empty.
- **Three database roles.** *studio_migrate* owns the tables and is used only by the migration job. *studio_app* reads and writes rows and can neither change the schema nor pass row security. *studio_admin* reads counts for the user's own page: accounts, plans and bytes, never the contents of a project.
- **The tenant comes from the session, the key or the token.** It is never read from the address, the body or a header.

### Tables

The 27 tables of today keep their names and rules. What changes in their form: times stay as milliseconds in `bigint` so that both adapters give the same answers; JSON text that is searched becomes `jsonb`; `insert or ignore` becomes `on conflict do nothing`. The files of PostgreSQL migrations live beside the SQLite ones under their own numbers, with the same checksum rule, and run as a job before a new version starts.

New tables:

| Table | Holds |
|---|---|
| `accounts`, `identities`, `sessions` | A person, the Google or GitHub identities they signed in with, and their open sessions |
| `invites` | Code (hashed), how many uses are left, until when, who used it |
| `api_keys` | Name, first characters, hash, scopes, expiry, last use, revoked |
| `oauth_clients`, `oauth_grants`, `oauth_tokens` | The programs a person connected by MCP, and what each may do |
| `grants` | One row for each stretch of Premium: source, start, end ([below](#one-rule-for-every-kind-of-premium)) |
| `codes`, `redemptions`, `referrals` | Gift and discount codes, and who used them |
| `usage` | Bytes, projects and characters in use for each account, one row that a write locks |
| `rate_windows` | Calls of the day by API and by MCP |
| `characters`, `character_files` | A character's `project.json` as `jsonb` with its revision, and the files it names |
| `studio_notes`, `studio_note_entries` | The notes people write in the Studio, now files |
| `private_files` | Which account may load which file that is in no build, such as HIYUKI's model |
| `orders`, `payments` | Only from the payment round on |

### Several writers

`writer.lock` has no counterpart on the server. What takes its place:

| Case | Rule |
|---|---|
| Two saves of one document | The check that exists: raise `head` only where it is still the base. The second gets `STALE_BASE` and the Studio asks |
| A character | Its revision is raised the same way; a request of an agent locks that one row |
| The next number of a finished character | Lock the character's row, then count |
| A job taken by a worker | `for update skip locked` |
| Quota | Lock the account's row in `usage` in the same transaction that adds the file |
| Migrations | One advisory lock, so two pods cannot both migrate |

## Files in SeaweedFS

### The installation

| Setting | Proposal | Why |
|---|---|---|
| How | The project's own Helm chart through Argo CD, version pinned (4.59 was the newest on 2026-12-21), in the namespace `seaweedfs` | Other programs of the user can use it later; the Studio has only its own key |
| Parts | One master, one volume server, one filer with S3 | The project's own advice for a small installation. One node gives nothing to more of them |
| Copies | `000`, one copy, while there is one node | A second copy on the same disk protects from nothing. With a second node: `001` |
| The filer's own records | Its built-in store on its own volume, **not our PostgreSQL** | PostgreSQL's backups lie in SeaweedFS. If SeaweedFS needed PostgreSQL to start, neither could be restored |
| Reach | Inside the cluster only, S3 with keys on, a network policy that lets in the Studio and PostgreSQL | No public address for the files, no second place to guard |

### Buckets

| Bucket | Contents | Who has a key |
|---|---|---|
| `studio-files` | Everything of the accounts. Versioning on; a deleted object can be brought back for 30 days | Studio: read, write, delete |
| `studio-postgres` | PostgreSQL's WAL and base backups | PostgreSQL only |

```text
studio-files/
  t/<tenant>/p/<project>/objects/<sha256>            models, documents, finished VRMs
  t/<tenant>/p/<project>/characters/<c_id>/<sha256>  a character's files, by content
  t/<tenant>/p/<project>/shots/<note>.jpg            pictures of notes
  t/<tenant>/p/<project>/releases/<name>/<version>/  release packages
  t/<tenant>/private/<sha256>                        files listed in private_files
```

The tree in words: each account has its own prefix; under it, each project has its objects by SHA-256, its characters' files, its notes' pictures and its releases; private files of the account stand beside the projects.

Files are never shared between accounts, not even equal ones. Otherwise a person could learn that somebody else has a file by uploading it.

### Reading and writing

1. **Upload.** The Studio takes the raw file, not base64, writes it to its temporary volume, counts the bytes, computes the SHA-256 and checks what kind of file it is.
2. **Object first.** It puts the object with `If-None-Match: *`. SeaweedFS makes the check and the write one step, so two equal uploads cannot spoil each other.
3. **Row second.** One short transaction locks the account's `usage`, checks the quota, and writes the row. No file is written while a transaction is open.
4. **What is left over.** An upload that fails between 2 and 3 leaves an object no row names. A nightly sweep lists such objects and removes those older than seven days, after asking the database again.
5. **Download.** Always through the Studio, which checks the account first and answers with `Cache-Control: private`, a strong ETag and byte ranges. No signed links: a link that works for whoever holds it is a leak waiting to happen, and it would need a public address for SeaweedFS.

Cloudflare's free plan stops a request at 100 MB, so a single file stays under 90 MB. Larger files need an upload in parts; that waits until somebody needs it.

### Characters and notes

These are the largest change, since their code works on folders. The character engine gets a file interface of its own, asynchronous, with two versions: the folder as it is now, and PostgreSQL with SeaweedFS. `project.json` becomes a row, so a save changes one row instead of renaming a file. The engine's rules, the `.charakit` format and the kit's test data stay the same, and an exported character still opens in the kit.

What an agent does with Blender still runs on the person's own computer. The server never runs a script of a user.

## Accounts and sign-in

- **Google and GitHub, no passwords.** The library is Better Auth, because it also gives the OAuth server that MCP needs and works with PostgreSQL. The version is pinned, and round H6 begins with a trial.
- **By invitation.** A code is used once and expires. Without a code, a sign-in ends on a page that says so and makes no account.
- **Two identities are never joined by e-mail address alone.** A person adds the second one while signed in with the first.
- **Sessions** are rows, so signing out everywhere works at once. The cookie is `__Host-`, `Secure`, `HttpOnly` and `SameSite=Lax`.
- **The account page:** plan, storage, open sessions, API keys, connected programs, export of everything, deletion of the account.
- **The user's page:** invite, block, give Premium, see use. It does not open other people's projects.
- **The user's own data** becomes the first account, with HIYUKI and Tạ Hồi Yến in its private files. Other people see Studio Demo without them, so the item list must leave out what an account has no file for, instead of opening an empty stage.

## Free and Premium

Every number is a proposal and stands in one file of the code.

| | Free | Premium |
|---|---|---|
| Seven workspaces, reference effects, training room | All | All |
| Projects | 2 | 30 |
| Storage | 500 MB | 10 GB |
| One file | 25 MB | 90 MB |
| Characters in the workshop | 1 | 20 |
| Steps that need an agent and Blender | On your own computer | The same |
| History of a project | The last 10 versions | 90 days |
| Bringing back deleted work | 7 days | 30 days |
| MCP | Read, 300 calls a day | Read and edit, 5,000 calls a day |
| API keys | 1, read | 5, read and edit |
| Sharing a project (last round) | 1 link to look | Any number of links, 5 people who may edit |
| Export of your data, deletion of your account | Yes | Yes |
| Studio on your own computer | Yes, without limits | Yes, without limits |

- **Only what the server controls is sold.** The code is public, so a lock in the page would be no lock. Storage, counts, history and writing through the API are checked on the server.
- **Safety is never Premium.** Sign-in security, export and deletion are the same for all.
- **The end of Premium loses nothing.** After 14 days of grace, what is above the free limits can be read and exported but not changed. Nothing is deleted.
- **Bytes are counted from the rows, not from the disk**, so a person can check them. Backups and deleted versions do not count.
- **The disk is the real limit.** Ten Premium accounts may fill 100 GB, before deleted versions and backups. The number of invitations follows the disk measured in H0.

### One rule for every kind of Premium

An account is Premium while one of its rows in `grants` is running. A trial, a gift, a referral and a payment only differ in the row's source, so there is one place to check and one place to end it.

| Way | Proposal |
|---|---|
| Trial | 14 days, no card, once for each account |
| The first friends | A code for 6 months |
| Referral | One month for both, once the new person has saved a project; at most 6 months for one account |
| Discount code | With an end date and a number of uses, once for each account |
| Price | 99,000 đ a month or 990,000 đ a year |

The Studio speaks of Premium at 80 % and 100 % of a limit, and when somebody presses something that needs it. It never opens a dialog over work in progress.

## Personal API and MCP

**API**, at `/api/v1` on the same address.

- `Authorization: Bearer`, with a key the person makes on the account page. It is shown once; the database keeps a hash.
- Scopes are read and edit, for all projects or for chosen ones. A key has an end date, 90 days unless chosen otherwise.
- The cookie of the page does not work here and a key does not work on the page, so another site cannot use a person's session.
- Over the limit: 429, with the time to wait.
- The routes, their descriptions and OpenAPI come from the one table that round AX2 of [agent access](agent-access.md) makes ([PR 102](https://github.com/nguyenbinhanltv/aaa-studio/pull/102), open on 2026-12-24). Each row says what an agent may do with it, and the server keeps to that.

**MCP**, at `/mcp`, over Streamable HTTP.

- A person adds the address to Claude or Codex. The browser opens, they sign in and choose what the program may do. No key is copied.
- The server follows the authorization rules of the 2026-07-28 specification: it publishes where to sign in, a token names the server it is for, and one made for another server is refused. Programs are known by a client metadata document. Dynamic registration is deprecated in that version, so it is on only if a program people use still needs it, and then with a limit on calls.
- The tools are those of AX3 and AX4. The server adds no tool of its own.
- An agent only looks until the person opens a project for editing, and editing needs Premium.
- Never a tool: sharing, publishing, deleting for good, payments, account settings.

## Backups

The three layers protect from different things. The first two lie on the same disk as the data.

| Layer | Protects from | How |
|---|---|---|
| Point in time | A bad release, a wrong command | The Barman Cloud plugin sends PostgreSQL's WAL all the time and a base backup every night to `studio-postgres`; 14 days kept |
| Versions of objects | A file deleted or replaced by mistake | Versioning in `studio-files`, 30 days |
| **Outside the cluster** | The loss of the disk, the node or the cluster | Every day a dump of the database, then a mirror of the objects, encrypted before they leave |

- **The order matters.** Dump first, objects second. Objects never change and the sweep waits seven days, so every file the dump names is in the mirror.
- **Encrypted for one reader.** The cluster holds only the public key. The daily copies go to the user's Mac today, readable; with other people's work in them that is no longer right.
- **The plugin, not the old setting.** CloudNativePG drops its built-in Barman support in 1.32.
- **SeaweedFS is not on the plugin's list of tried providers.** The backup and the restore are therefore proven in H3, before any data moves. The plugin's two checksum settings (`when_required`) are the known remedy for stores that refuse the newer checksums.
- **One account alone** can be brought back: its rows from a restored copy of the database, its files by their hash. H6 tests it with two accounts and shows that the other did not change.
- **A restore is practised** after H3, H5 and H6, and then every three months. A backup nobody has restored does not count.

## Moving the user's hosted store

There is one store to move, that of the server. The stores on the user's computers stay.

1. Put the site in maintenance and take a last snapshot with `apps/api/backup.ts`, which now holds the character folders too. HIYUKI's model is in no snapshot: take it from the private folder and check it against the catalogue's SHA-256.
2. An import program reads the snapshot, never the live store. It writes the objects first and checks each SHA-256, then all rows for the user's account in one transaction.
3. Compare: the counts of every table, every hash, and the answers of the old and the new server to the same reading calls.
4. Open both characters, save, reload, restore an earlier version.
5. Switch the ingress. The old volume stays untouched for 30 days.

**Going back** is the earlier image with the old volume. What was saved after the switch is then missing from it, so the comparison comes before the site opens again. The import can be repeated: a second run finds the same hashes and adds nothing.

## Rounds

Each round is one pull request or one approved change of the cluster. The letter H keeps them apart from the rounds of other plans.

| Round | Work | Done when |
|---|---|---|
| **H0 · Measure and decide** | Read the cluster: Kubernetes version, free disk and memory, whether the operator and SeaweedFS are there. Settle the open decisions and the rights below | The number of accounts the node carries is written here with how it was measured |
| **H1 · Ports** | The store's database and file calls become asynchronous behind two ports, still on SQLite and folders | The full gate passes and every recorded API call answers as before; nothing visible changed |
| **H2 · Adapters** | PostgreSQL and S3 adapters, the tables with `tenant` and row security, uploads without base64 | The same tests pass on both sets, on throwaway PostgreSQL and SeaweedFS containers; the race tests of [several writers](#several-writers) pass |
| **H3 · The cluster** | Operator, PostgreSQL, SeaweedFS, keys, network policies, all three backups. No Studio traffic | A database is deleted and brought back from each layer that should be able to do it |
| **H4 · Characters and notes** | Both move onto the ports | The kit's workflow data and the `.charakit` round trip pass on both sets |
| **H5 · The move** | The user's hosted store goes to PostgreSQL and SeaweedFS; oauth2-proxy still in front, one account | The comparison is clean and a restore of the new setup has been practised |
| **H6 · Accounts** | Sign-in, invitations, quotas, account page, the user's page. oauth2-proxy goes | Two accounts try every route and every file of each other and get nothing; **the first friends are invited** |
| **H7 · API and MCP, reading** | Keys, limits, OAuth for MCP | Claude and Codex connect from another computer. Needs AX2 and AX3 |
| **H8 · Premium without money** | Grants, trial, codes, referrals | Up and down between the plans loses nothing |
| **H9 · Editing and sharing** | Agents may edit, links, people who may edit together | A person and an agent change one project at once and nothing is lost. Needs AX4 |
| **H10 · Payment** | payOS with VietQR, paid ahead for 1 or 12 months | Paid twice, too little, too late, refunded, and a forged message are each tried |

H1 is the largest and is useful alone. H3 touches other files than H2 and can run beside it. Nothing touches the cluster before the user says so, and the user types every secret.

**Payment.** Premium starts only when payOS's signed message arrives and the amount fits the order; the same message twice counts once. The browser's return page changes nothing. payOS offers a free package to private persons since 2026-01-23; its terms are to be read when signing up. Paddle or Polar could take cards from abroad; whether they pay out to Vietnam was not confirmed.

## What each part needs

Starting values, not measurements. H0 replaces them.

| Part | Memory asked / limit | Disk |
|---|---|---|
| Studio service | 256 MiB / 1 GiB | 1 GiB temporary |
| PostgreSQL | 512 MiB / 1 GiB | 10 GiB, and 5 GiB for WAL |
| SeaweedFS | 512 MiB / 1.5 GiB | From the disk that is free, and an alarm at 75 % |
| Operator and backup plugin | 200 MiB / 400 MiB | None |

New network paths, each with its own policy: Studio to PostgreSQL (5432) and SeaweedFS (8333); PostgreSQL to SeaweedFS (8333); the operator to PostgreSQL (5432, 8000); Studio to Google and GitHub over HTTPS.

## Before anybody else comes in

| Subject | What is missing |
|---|---|
| Rights | Tacet Construct's mesh and the katana and scabbard made with Meshy have no recorded licence (`projects/studio-demo/catalog/sources.json`). Verify or replace them |
| Private models | HIYUKI and Tạ Hồi Yến only in the user's account; a stranger's and a friend's request are both tried |
| Personal data | Vietnam's law on personal data, in force since 2026-01-01, asks for consent and for a report within 72 hours of a leak. A privacy page in both languages says what is kept, where, for how long, and that copies leave the cluster |
| Reports | An address for abuse and copyright, and a way to block an account or a file |
| Tax | Sources disagree about the threshold. Ask an accountant before H10 |

## Risks

| Risk | Answer |
|---|---|
| A mistake in one query shows another person's work | Row security in the database, the tenant in every key, and a test that calls every route of the table as a stranger |
| One node, one disk | The copy outside the cluster. A second node is the real answer when people pay |
| The disk fills | Quotas, an alarm at 75 %, no new uploads at 90 %. PostgreSQL has its own volume, so files cannot stop it |
| Two databases drift apart | One set of rules, one set of tests on both |
| SeaweedFS answers differently from S3 | Only put, get, head, delete, list and conditional put are used. The same tests can run on another S3 store, so it can be replaced |
| The move takes long while others change `apps/api` | H1 lands in small steps, by module, and not beside AX2 |

## Open decisions

1. **The copy outside the cluster:** the user chose their Mac on 2026-12-23 ([how it works](../operations/hosted.md#the-copies-on-the-users-mac)). It can stay, with the copies encrypted. Proposed: add Cloudflare R2 (10 GB free, then 0.015 USD per GB and month) once friends are in, because the Mac is not always on. Only this copy would leave the user's own machines.
2. **The numbers and the price** in the table of plans.
3. **The local Studio stays on SQLite.** Proposed: yes.
4. **The public repository.** Proposed: stay public, and give it a licence, which it does not have today.

## Not checked

- The cluster could not be read from the Windows computer on 2026-12-24: the server refused its saved sign-in. Whether the operator or SeaweedFS is installed, the Kubernetes version and the free disk are not known. One node, Longhorn and Argo CD are from [the deployment plan](deploy.md) of 2026-12-23.
- No part of this was run: not PostgreSQL, not SeaweedFS, not Better Auth, not the backup plugin against SeaweedFS.

## Sources

Read on 2026-12-24.

- CloudNativePG: [supported releases](https://cloudnative-pg.io/documentation/current/supported_releases/), [storage](https://cloudnative-pg.io/documentation/current/storage/), [1.31.0 and the end of built-in Barman support](https://www.postgresql.org/about/news/cloudnativepg-1310-and-1303-released-3480/), [Barman Cloud plugin](https://cloudnative-pg.io/plugin-barman-cloud/docs/usage/)
- SeaweedFS: [S3 interface](https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API), [conditional operations](https://github.com/seaweedfs/seaweedfs/wiki/S3-Conditional-Operations), [lifecycle](https://github.com/seaweedfs/seaweedfs/wiki/S3-Lifecycle), [production setup](https://github.com/seaweedfs/seaweedfs/wiki/Production-Setup), [Helm chart](https://github.com/seaweedfs/seaweedfs/tree/master/k8s/charts/seaweedfs)
- Sign-in: [MCP authorization, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [Better Auth for MCP](https://better-auth.com/docs/plugins/mcp)
- Services: [R2 prices](https://developers.cloudflare.com/r2/pricing/), [payOS](https://payos.vn/cong-thanh-toan-mien-phi-2026/), [the law on personal data](https://luattri.com/library/luat/91-2025-qh15-bao-ve-du-lieu-ca-nhan)
