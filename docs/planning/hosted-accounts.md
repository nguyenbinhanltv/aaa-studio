# The hosted Studio for friends: accounts, plans, API and MCP

**Status: the site runs with accounts since 2026-12-24, 17:15; nobody but the owner is invited yet ([what is open](#open-decisions)).**

**How it came there. Round H0 is done: the cluster was measured, read only ([what it found](#what-h0-found)). Round H1 is done: the store stands on two ports ([what it built](#what-h1-built)). Rounds H2 and H4 are done: the same store on PostgreSQL and SeaweedFS ([what H2 built](#what-h2-built), [what H4 built](#what-h4-built)). The code of round H5 is done: the server runs on either store, and a program moves one to the other ([what it built](#what-h5-built)). The code of rounds H6 to H9 is done too, and comes into use on one day with the move ([what H6](#what-h6-built), [H7](#what-h7-built), [H8](#what-h8-built) and [H9 built](#what-h9-built)). So is the code of H10, payment ([what it built](#what-h10-built)): it sells nothing until the user gives the server the keys of payOS. The files of round H3 are written and rehearsed in a throwaway cluster, with a restore from all three layers of backups ([what it built](#what-h3-built)). The user had them installed in the cluster the same day ([how it stands](../operations/hosted-data.md)). The same afternoon the user said to switch at once, and [the store went over](../operations/hosted.md#the-day-of-the-switch) with nothing different in it.** The user asked for the Studio on the server to be shared with friends: a sign-in, a free and a Premium plan, and a personal API and MCP. The same day the user chose the database and the storage and, after H0, the copy outside the cluster, the plans with their price, the local store and the licence ([decisions](#decided-by-the-user-2026-12-24)). The same day the user gave the word to work through the whole plan, round by round; what still needs the user is under [Open decisions](#open-decisions).

This page replaces two lines of older plans: "[Cloud](cloud.md) is on hold", for the parts named here, and "the server (AX7) waits" in [agent access](agent-access.md). Until the switch the site was as [the deployment plan](deploy.md) describes it: one user, one SQLite store.

## Decided by the user (2026-12-24)

1. **Database: PostgreSQL, a cluster made by the CloudNativePG operator** in the user's own Kubernetes cluster.
2. **Files: SeaweedFS, self-hosted in the same cluster**, through its S3 interface.

After [H0](#what-h0-found), the same day:

3. **The copy outside the cluster is in two places, both encrypted.** The user's Mac keeps the database dumps and the user's own account. Cloudflare R2 holds everything from the day the first friend comes in, because the Mac is not always on and has no room for full accounts. R2 has 10 GB free, then 0.015 USD per GB and month: about 1.7 USD a month for 125 GB. Only this copy leaves the user's own machines, readable only with the user's key.
4. **The plans and the price** are those of [the table](#free-and-premium), with a limit on deleted versions: at most 10 Premium and 50 Free accounts at first, 99,000 đ a month or 990,000 đ a year, nothing charged before H10. Everything promised then fits on 69 % of the space for accounts.
5. **The local Studio stays on SQLite**, with no database server, Docker or account. The price is two adapters, held together by one set of tests.
6. **The repository stays public, with AGPL-3.0 for the code:** whoever offers a changed Studio as a service must give its users the changed source. Models, pictures and sound stay outside that licence, each under its own terms. The author of Charakuru agreed the same day that others may reuse the kit's parts under it (told by the user).

## In short

- One Studio service for everyone. Every row and every file belongs to an account, and the database itself refuses a row of another account.
- PostgreSQL holds everything that is a record. SeaweedFS holds everything that is a file. The Studio's pod keeps nothing.
- A Studio on a person's own computer stays as it is: SQLite and a folder, with no Docker, account or Internet. Both kinds run the same code on two sets of adapters.
- Friends come in by invitation first. Money comes last.
- The cluster has one node with one disk. PostgreSQL and SeaweedFS on it do not survive the loss of that disk, so a copy outside the cluster is part of the plan and not an extra.
- That disk carries **18 full Premium accounts, or 363 full Free ones, or a mix** such as 10 and 163 ([how it was counted](#how-many-accounts)).

## What stands in the way today

Read in the code of `main` at `8e911e81`, before H1. H1 took away rows 2 and 4, H2 rows 3 and half of 7, H4 row 5.

| | Today | Where |
|---|---|---|
| 1 | One store for one person. Whoever passes the login can change every project and load the private models, so adding names to the login's list is not a way to share | `apps/host/server.ts`, `k8s/studio.yaml` |
| 2 | *Gone with H1.* The database is called synchronously, on about 140 lines in 14 files. A PostgreSQL client is asynchronous, so every caller changes, not only `db.ts` | `apps/api/db.ts`, `apps/api/catalog.ts`, `apps/api/release.ts`, `apps/api/jobs.ts` |
| 3 | *Gone with H2, on the server's store.* One writer per store, held by `writer.lock`. Nothing in the code had to think about two writers | `apps/api/db.ts` |
| 4 | *Gone with H1.* Files are written while a transaction is open: a save stores the model and the document inside it | `editor` in `apps/api/editor.ts` |
| 5 | *Gone with H4, on the server's store.* Characters, notes and their pictures are folders, not rows. The character engine reads its files synchronously and replaces `project.json` by a rename | `apps/api/avatar/store/project-folder.mjs`, `apps/api/notes.ts` |
| 6 | `studio-demo` is the same project ID for everyone, so a project ID alone cannot say whose row it is | `apps/api/registry.ts` |
| 7 | *Gone with H2 and H5.* A model travelled as base64 inside JSON and could have 22 MB; since H8 it may have 90 | `checkGlb` in `apps/api/uploads.ts` |
| 8 | The network policy lets the pods talk to nothing in the cluster | `k8s/network.yaml` |

## What H0 found

Read on 2026-12-24 with `get`, `top`, `logs` and `get --raw` only. Nothing in the cluster was changed. Figures marked *estimate* were not measured.

### The node

| | Measured |
|---|---|
| Kubernetes | 1.37, the K3s distribution, one node, amd64 |
| Processor | 20 cores; pods ask for 3.7; 0.7 in use |
| Memory | 31.3 GiB; pods ask for 2.5 and may take 9.4; 8.8 in use, 22.5 available |
| System disk | 97.9 GiB, 64.7 free. Images, logs and K3s' own records are here |
| Longhorn's disk | 687.9 GiB, 687.3 free. One volume exists, the Studio's 20 GiB |
| What Longhorn may still give out | 667.9 GiB: it promises no more than the disk has, and takes no new volume once less than 25 % is free |
| Copies | One of each volume. No backup target is set |

**All of it is one disk.** The system disk and Longhorn's are two logical volumes of one volume group, and every byte written to either was counted on the same block device. Separate volumes for PostgreSQL, its WAL and SeaweedFS therefore keep one from filling another, but none of them survives that disk. Whether it is an SSD, and how healthy it is, cannot be read from Kubernetes.

### What is there and what is missing

| Part | State | What follows |
|---|---|---|
| CloudNativePG, the Barman Cloud plugin | Not installed: no operator, `Cluster` or `ScheduledBackup`, and none of their resource types | A fresh installation, no version to respect |
| SeaweedFS, or any other S3 store | Not installed; no program uses one | An installation of its own; there is nothing to share |
| cert-manager | 1.21, working, certificates renewed by DNS | What the Barman Cloud plugin needs is there |
| Prometheus, Alertmanager | Not installed; only metrics-server | **Nothing can raise the alarm at 75 %.** H3 has to bring it |
| Network policies | Enforced, by the controller inside K3s: its counters show it at work, and the policy was tried from another pod on 2026-12-23 | The closed policy of `aaa-studio` will also stop PostgreSQL until it is [let through](#what-each-part-needs) |
| Storage classes | Two are marked as the default, `local-path` and `longhorn`; both delete the data with the claim | Every claim names its class, and the databases get a class that keeps the data |
| Longhorn's own checks | It warns that `multipathd` on the node is known to disturb its volumes | Settle this on the node before H3 |

### The Studio's server

The pod in the cluster used 101 MiB and 0.001 of a core with nobody working; its login 7 MiB.

On a Mac (M4, other work running), the folder of `tools/host-image.mjs` on a temporary store. `tests/hosted.mjs` passed, both parts.

| | Memory of the process | Speed |
|---|---|---|
| Just started | 56 MiB | |
| 20 people load the whole build at once (829 MiB sent) | 82 MiB at most | 1.2 s of processor time |
| 20 people read documents without a pause | 88 MiB at most | About 300 answers a second, on one core |
| 10 people save without a pause | 94 MiB | Half within 65 ms, 95 % within 210 ms |
| 10 models of 21 MiB at once | **323 MiB at most** (626 MiB of resident memory in another run) | The slowest took 0.9 s |
| 100 open pages waiting for news of saves | 155 MiB | |

A small document costs 3.7 KiB for each save, a new project 13 KiB. So neither processor nor memory limits the number of accounts. Only uploads needed memory, because a model travelled as base64; H2 ended that. How fast the site's own Internet line sends was not measured, and a first visit loads tens of megabytes.

### How many accounts

Nothing is oversold: every account can fill its whole storage. All in GiB.

```text
ceiling          C = 0.75 × 687.9                                  = 516
other volumes    V = 20 today's store + 10 PostgreSQL + 10 WAL
                   + 5 filer + 1 master + 10 monitoring            =  56
SeaweedFS        S = C − V, rounded down                           = 450
for accounts     A = 0.9 × S − 40 PostgreSQL's backups − 2 vacuum  = 363
one account      a = storage × (1 + d) ÷ (1 − g)
                 Free     0.47 × 1.5 ÷ 0.7                         =   1.0
                 Premium  9.31 × 1.5 ÷ 0.7                         =  20.0
the rule         20 × Premium + 1 × Free ≤ 363
```

| Premium, all full | 0 | 5 | 10 | 15 | 18 |
|---|---|---|---|---|---|
| Free, all full, beside them | 363 | 263 | 163 | 63 | 3 |

The user's own account is one of the Premium ones. For the first friends the user chose at most 10 Premium and 50 Free, which is 69 % of A.

The assumptions, all estimates:

- **d = 0.5:** deleted versions of the last 30 days take at most half of an account's storage. This holds only if the Studio enforces it ([the rule](#free-and-premium)). Without it one person could fill the disk by uploading and deleting.
- **g = 0.3:** SeaweedFS gives space back only when 30 % of a volume is garbage, its default.
- **0.9:** uploads stop when SeaweedFS' volume is 90 % full.
- **40 for PostgreSQL's backups:** 15 base backups of a database of up to 5 GiB and 14 days of WAL, both compressed.
- **Longhorn does not take freed blocks back by itself.** Today's store has 56 MiB of files on 525 MiB of blocks. A weekly trim of the volumes is part of H3.
- PostgreSQL holds records only. At 10 MiB for each account, 10 GiB is enough for several hundred.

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
| Operator | CloudNativePG 1.31.0 (2026-12-10) with the Barman Cloud plugin 0.16.0, both in the namespace `cnpg-system` | The only line that supports the cluster's Kubernetes 1.37; for 1.30 it is "tested, but not supported". 1.31 ends about June 2027, so an update every few months is part of running it. The project tests plain Kubernetes only, not K3s |
| PostgreSQL | 18, from 18.7 | Inside the supported range, with a year of fixes behind it and more until November 2030. 19.0 came out on 2026-11-19 |
| Place | The `Cluster` in the namespace `aaa-studio` | The operator puts the application's password in a Secret beside the cluster, and a pod reads only its own namespace's Secrets |
| Instances | 1 while there is one node | A second instance on the same disk protects from nothing. With three nodes: 3 instances, each with its own disk |
| Storage | 10 GiB for data, 10 GiB for WAL, on Longhorn with one replica, through a storage class of our own that keeps the data when a claim is deleted | CloudNativePG advises against copies in both layers. A volume can grow but never shrink, so it starts small. By default a WAL file of 16 MiB may leave every 5 minutes, 4.5 GiB a day: 10 GiB lasts two days when SeaweedFS is away, and then PostgreSQL stops |
| Memory | 1 GiB, asked for and limit alike | *Estimate*, measured again in H3 |
| Pooler | None at first; the service keeps a small pool | Notifications need a direct connection. PgBouncer in transaction mode can be added later for the rest |
| Deletion | `Prune=false,Delete=false` for Argo CD on the cluster and its volumes | The same protection the present volume has |

### Tenants

- **Every project table starts its key with `tenant`**, a UUID, before `project`. Foreign keys carry it too, so a row cannot point into another account even by a mistake in the code.
- **Row-level security is on and forced.** Each request opens a transaction, sets `app.tenant` for that transaction only, and sees nothing else. With no tenant set, every table is empty.
- **Two database roles.** *studio_migrate* owns the tables and is used only by the migration job. *studio_app* reads and writes rows and can neither change the schema nor pass row security. A third one for the user's own page was planned and is not needed: the page opens each account in turn and shows its counts, never the contents of a project.
- **The tenant comes from the session, the key or the token.** It is never read from the address, the body or a header.

### Tables

The 27 tables of today keep their names and rules. What changes in their form: times stay as milliseconds in `bigint` so that both adapters give the same answers; JSON text that is searched becomes `json`, not `jsonb`, which would put its fields in another order and so change answers; words in keys are ordered by their bytes, as SQLite does; `tenant` stands first in every key and last among the columns, filled in by the database, so that the rules never name it. The PostgreSQL migrations are in `apps/api/postgres`, with their own numbers and the same checksum rule, and run as a job before a new version starts.

New tables:

| Table | Holds |
|---|---|
| `accounts`, `identities`, `sessions`, `verifications` | A person, the Google or GitHub identities they signed in with, their open sessions, and sign-ins under way |
| `invites` | Code (hashed), for whom, until when, who used it. Each works once |
| `api_keys` | Name, first characters, hash, scopes, expiry, last use, revoked |
| `oauth_clients`, `oauth_grants`, `oauth_tokens` | The programs a person connected by MCP, and what each may do |
| `grants` | One row for each stretch of Premium: source, start, end ([below](#one-rule-for-every-kind-of-premium)) |
| `codes`, `redemptions`, `referrals` | Gift and discount codes, and who used them |
| `rate_windows` | Calls of the day by API and by MCP |
| `characters`, `character_files` | A character's `project.json`, the one before it and the one before a request that runs, and the files it holds. The JSON is `text`: the stamp a save names is the SHA-256 of exactly these bytes |
| `workshop_papers`, `motions` | The workshop's settings and its one request, and the motions of a project |
| `studio_notes` | The notes people write in the Studio, one row each with its history in it |
| `private_files` | Which account may load which file that is in no build, such as HIYUKI's model |
| `deliveries` | A project on its way here from the person's computer: the program, the ticket (hashed), the list of what comes, how it stands ([AX13](project-online.md)) |
| `orders`, `transfers` | What somebody wants to buy, and each bank transfer payOS told of ([H10](#what-h10-built)) |

What people are, from `accounts` to `redemptions`, stands in a schema of its own, `people`: there the server has to find a person before it knows whose rows to open, so row security by `tenant` cannot be the lock. Only `deliveries` holds something of a project there: the names, sizes and makers on its list, until 30 days after it came.

### Several writers

`writer.lock` has no counterpart on the server. What takes its place:

| Case | Rule |
|---|---|
| Any write | Each transaction that writes first takes a lock on its account (`pg_advisory_xact_lock`), so an account's writes stand in a line, on one server or on several, and two accounts never wait for each other. Reading waits for nobody. This is the rule the store had with `writer.lock`, now one per account, and the cases below rest on it |
| Two saves of one document | The check that exists: raise `head` only where it is still the base. The second gets `STALE_BASE` and the Studio asks |
| A character | Reading, checking the stamp and saving are one transaction, and so is every step of a request |
| The next number of a finished character, or of a release | Counted in the transaction that writes it |
| A job taken by a worker | Taken only where it is still `queued` |
| A file deleted while another save names it | The file goes inside a transaction that looks again whether a row names it |
| Quota | Counted from the rows at the end of the transaction that writes, inside the account's lock; over the limit it is undone. A table `usage` was planned: it would have been a second number that can be wrong |
| Migrations | One advisory lock, so two pods cannot both migrate |

## Files in SeaweedFS

### The installation

| Setting | Proposal | Why |
|---|---|---|
| How | Files of our own (`k8s/data/seaweedfs.yaml`) through Argo CD, in the namespace `seaweedfs`: SeaweedFS 4.59, the version H2 tests | The project's chart makes a pod for each part and lets them talk over the cluster's network. For one node one pod is enough, and then only S3 can be reached from outside it |
| Not the defaults | S3 has keys, one for each program and its bucket; 10 % is kept free instead of 1 %; its telemetry is off | Without keys every pod that reaches the port may read the files, and by default it reports the installation to its makers |
| Size | 200 GiB at first, in steps up to 450 GiB | [The disk's budget](#how-many-accounts). A volume can grow but never shrink |
| Parts | One master, one volume server, one filer with S3 in one program; its admin and a worker beside it, only for the rule that removes old versions | Without those two SeaweedFS takes the 30-day rule and never carries it out |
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
  t/<tenant>/projects/<project>/objects/<sha256>            models, documents, finished VRMs
  t/<tenant>/projects/<project>/pictures/<sha256>           a model's picture, by the SHA-256 of its file
  t/<tenant>/projects/<project>/backups/<uuid>.json         copies taken before a reset
  t/<tenant>/projects/<project>/releases/<name>/<version>/  release packages
  t/<tenant>/projects/<project>/inbox/<name>                as on a computer; programs send a model instead (H9)
  t/<tenant>/projects/<project>/avatars/files/<sha256>      the characters' files, once for the project
  t/<tenant>/projects/<project>/annotations/shots/<note>.jpg  pictures of notes
  t/<tenant>/private/<sha256>                               files listed in private_files
```

The tree in words: each account has its own prefix; under it the names are those of the folders in AAA_HOME: each project has its objects by SHA-256, its models' pictures, its copies from before a reset, its releases, its characters' files and its notes' pictures, and later its inbox; private files of the account stand beside the projects.

Files are never shared between accounts, not even equal ones. Otherwise a person could learn that somebody else has a file by uploading it.

### Reading and writing

1. **Upload.** The Studio takes the raw file, not base64, writes it to its temporary volume, counts the bytes, computes the SHA-256 and checks what kind of file it is.
2. **Object first.** It puts the object with `If-None-Match: *`. SeaweedFS makes the check and the write one step, so two equal uploads cannot spoil each other.
3. **Row second.** One short transaction takes the account's lock, writes the row and checks the quota. No file is written while a transaction is open.
4. **What is left over.** An upload that fails between 2 and 3 leaves an object no row names. A nightly sweep lists such objects and removes those older than seven days, after asking the database again.
5. **Download.** Always through the Studio, which checks the account first and answers with `Cache-Control: private`, a strong ETag and byte ranges. No signed links: a link that works for whoever holds it is a leak waiting to happen, and it would need a public address for SeaweedFS.

Cloudflare's free plan stops a request at 100 MB, so a single file stays under 90 MB. Larger files need an upload in parts; that waits until somebody needs it.

### Characters and notes

The character engine is written once above a *shelf*, one project's characters, and there are two kinds of shelf: folders, as the kit has them, and rows with files in the bucket. The engine's rules, the `.charakit` format and the kit's test data are the same on both, and an exported character still opens in the kit ([what H4 built](#what-h4-built)).

What an agent does with Blender still runs on the person's own computer, in a folder. The server never runs a script of a user. It opens no FBX either, because a small one can take a thousand times its size in memory: giving a mesh file, turning it, and choosing another source for a character that has meshes are refused there with the code `hosted`, and the page says to use the Studio on one's own computer.

## Accounts and sign-in

- **Google and GitHub, no passwords.** The library is Better Auth, because it also gives the OAuth server that MCP needs and works with PostgreSQL. The version is pinned, and round H6 begins with a trial.
- **By invitation.** A code is used once and ends after 14 days. Without a code, a sign-in ends on a page that says so and makes no account.
- **Two identities are never joined by e-mail address alone.** A person adds the second one while signed in with the first.
- **Sessions** are rows, so signing out everywhere works at once. The cookie is `__Host-`, `Secure`, `HttpOnly` and `SameSite=Lax`.
- **The account page:** plan, storage, open sessions, API keys, connected programs, export of everything, deletion of the account.
- **The user's page:** invite, block, give Premium, see use. It does not open other people's projects.
- **The user's own data** becomes the first account, with HIYUKI and Tạ Hồi Yến in its private files. Other people see Studio Demo without them, so the item list must leave out what an account has no file for, instead of opening an empty stage.

## Free and Premium

The user chose these numbers on 2026-12-24. In the code they stand in one file, `apps/api/plans.ts`. The largest model a project takes, on every computer, is Premium's largest file: 90 MB.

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
| Sharing a project | 1 link to look | 100 links to look, 5 people for a project who may edit |
| Export of your data, deletion of your account | Yes | Yes |
| Studio on your own computer | Yes, without limits | Yes, without limits |

- **Only what the server controls is sold.** The code is public, so a lock in the page would be no lock. Storage, counts, history and writing through the API are checked on the server.
- **Safety is never Premium.** Sign-in security, export and deletion are the same for all.
- **The end of Premium loses nothing.** After 14 days of grace, what is above the free limits can be read and exported but not changed. Nothing is deleted.
- **Bytes are counted from the rows, not from the disk**, so a person can check them. Backups do not count.
- **What is deleted counts until its 7 or 30 days are over**, because it can still be brought back. Then it goes, and the file store keeps its versions for up to 30 more days.
- **Those versions have a limit of their own:** half of the account's storage. Above it the oldest go first, and the account page says so.
- **The disk is the real limit.** A full Premium account takes 20 GiB of it with its deleted versions, a full Free one 1 GiB. The server itself keeps to the numbers the user chose after H0: at most 10 large accounts and 60 in all.

### One rule for every kind of Premium

An account is Premium while one of its rows in `grants` is running. A trial, a gift, a referral and a payment only differ in the row's source, so there is one place to check and one place to end it.

| Way | As built in H8 |
|---|---|
| Gift | From the user, 1, 6 or 12 months |
| Trial | 14 days, no card, once for each account |
| Code | 1, 3, 6 or 12 months, with an end date and a number of uses, once for each account; for the first friends 6 months |
| Referral | One month for both, once the new person has saved a project; at most 6 months for one account. The user makes the invitation and says whose friend it is for, so the Studio stays by invitation only |
| Code for a lower price | 10, 20, 30, 50 or 90 % off, with an end date and a number of uses, once for each account (H10) |
| Payment | 99,000 đ for a month or 990,000 đ for twelve, by bank transfer, paid ahead (H10) |

The Studio speaks of Premium at 80 % and 100 % of a limit, and when somebody presses something that needs it. It never opens a dialog over work in progress.

## Personal API and MCP

**API**, at `/api/v1` on the same address.

- `Authorization: Bearer`, with a key the person makes on the page Programs and keys. It is shown once; the database keeps a hash.
- A key looks, or looks and edits, for all projects or for chosen ones. It has an end date, 90 days unless chosen otherwise.
- The cookie of the page does not work here and a key does not work on the page, so another site cannot use a person's session.
- Over the limit: 429, with the time to wait.
- The routes, their descriptions and OpenAPI come from the one table that round AX2 of [agent access](agent-access.md) made ([PR 102](https://github.com/nguyenbinhanltv/aaa-studio/pull/102), merged on 2026-12-24). Each row says what an agent may do with it, and the server keeps to that.

**MCP**, at `/mcp`, over Streamable HTTP.

- A person adds the address to Claude or Codex. The browser opens, they sign in and choose what the program may do. No key is copied.
- The server follows the authorization rules of the 2026-07-28 specification: it publishes where to sign in, a token names the server it is for, and one made for another server is refused. Programs are known by a client metadata document. Dynamic registration is deprecated in that version, so it is on only if a program people use still needs it, and then with a limit on calls.
- The tools are those of AX3 and AX4. The server adds no tool of its own.
- An agent edits when the person let it, in a project they opened for agents, and that needs Premium. Else it looks.
- Never a tool: sharing, publishing, deleting for good, payments, account settings.

## Backups

The three layers protect from different things. The first two lie on the same disk as the data.

| Layer | Protects from | How |
|---|---|---|
| Point in time | A bad release, a wrong command | The Barman Cloud plugin sends PostgreSQL's WAL all the time and a base backup every night to `studio-postgres`; 14 days kept |
| Versions of objects | A file deleted or replaced by mistake | Versioning in `studio-files`, 30 days |
| **Outside the cluster** | The loss of the disk, the node or the cluster | Every day a dump of the database, then a mirror of the objects, encrypted before they leave |

- **The order matters.** Dump first, objects second. Objects never change and the sweep waits seven days, so every file the dump names is in the mirror.
- **Encrypted for one reader.** The Mac keeps only the public key, and what comes from the cluster is encrypted before it is written there. The secret key is in the user's password manager. Today's daily copies on [the user's Mac](../operations/hosted.md#the-copies-on-the-users-mac) are readable; with other people's work in them that is no longer right.
- **Compressed.** The plugin sends WAL and base backups uncompressed unless told otherwise. 14 days of WAL could then be 63 GiB, so compression is on for both.
- **Room at the other end.** The mirror has to hold every file of every account: 125 GB for 10 full Premium and 50 full Free ones. The user's Mac does not have that much free, so the whole mirror goes to R2.
- **The plugin, not the old setting.** CloudNativePG drops its built-in Barman support in 1.32.
- **SeaweedFS is not on the plugin's list of tried providers.** The backup and the restore were therefore tried before any data moves: both work, with the plugin's two checksum settings on `when_required`.
- **One account alone** can be brought back: its rows from a restored copy of the database, its files by their hash. H6 tests it with two accounts and shows that the other did not change.
- **A restore is practised** after H3, H5 and H6, and then every three months. A backup nobody has restored does not count.

## Moving the user's hosted store

There is one store to move, that of the server. The stores on the user's computers stay.

1. Close the site and take a last snapshot with `apps/api/backup.ts`, which now holds the character folders too. HIYUKI's model is in no snapshot: take it from the private folder and check it against the catalogue's SHA-256.
2. `apps/api/move.ts import` reads the snapshot, never the live store. It writes the objects first and checks each SHA-256, then all rows for the user's account in one transaction. The commands are in [operations](../operations/hosted.md#the-store-on-postgresql-and-seaweedfs).
3. Compare, which the import does by itself and `move.ts compare` does again: every row, every file read back from the bucket, and the answers of both stores to what the page reads of each project.
4. Bring the new version up. The old volume stays for 30 days, with that last snapshot in it.
5. Open both characters, save, reload, restore an earlier version.

The move and the switch to accounts are one day, not two: with nobody invited but the owner, the site is as closed as behind the login of today, and it is away only once. [The steps](../operations/hosted.md#the-day-of-the-switch) are a script, `k8s/accounts/move.sh`, and the rehearsal goes through it.

**Going back** is the earlier image with the old volume. What was saved after the switch is then missing from it, so the comparison comes before the site opens again. The import can be repeated: a run that was stopped is started again, and one on an account that has projects writes nothing and only compares. A rehearsal uses a database and a bucket of its own, which are deleted whole afterwards.

## What H1 built

Nothing a person or a program can see has changed: the 507 recorded API calls answer as before, and what is stored is the same byte for byte.

| | Where |
|---|---|
| **The two ports.** `Tx`: rows to read and write, files to read. `Store`: the same, and files to write | `apps/api/db.ts` |
| **The local side of them:** SQLite, folders in `AAA_HOME`, `writer.lock`, the migrations | `apps/api/local.ts` |
| **Files first, then the rows.** `keeping()` runs the work in a transaction. When it asks for files the store does not have, the work is undone, the files are written, and it runs again. So every check is made in the transaction that counts, and no file is written while one is open | `apps/api/catalog.ts` |
| **Turns.** Calls no longer end before the next begins, so the API lets one write of a project through at a time, and one program that opens the store twice waits for itself | `inTurn` and `withStore` in `apps/api/local.ts` |

- A function that takes a `Tx` cannot write a file: the type has no way to. One that writes files takes a `Store`.
- A forgotten `await` is the mistake this change invites, because a promise is always true. `ensure()` refuses one, and `apps/api/tests/promises.test.ts` looks for the rest in the code and its tests.
- `apps/api/tests/store.test.ts` sends saves at the same moment: one is kept whole, the others are told `STALE_BASE`, and a disk that fails leaves no row.
- **Left for later:** the characters' folders and the user's notes went round the ports until H4. "Something was saved" (`apps/api/events.ts`) still watches SQLite's own counter; its counterpart for PostgreSQL came with H2.

## What H2 built

The store a second time, for the server. The hosted server can run on it since H5. On a person's computer one thing changed: a model's file goes to the store as it is.

| | Where |
|---|---|
| **Rows in PostgreSQL.** A `ServerStore` is one account's. Every transaction sets the account, and the database keeps the rows of others out of it | `apps/api/postgres.ts`, the tables in `apps/api/postgres/001-tables.sql` |
| **Files in a bucket.** S3 with signed requests. The server checks each file against its SHA-256, and one kept by its content is written once (`If-None-Match`). A file on the disk is sent from there with `http.request`: Node's `fetch` keeps all it has sent in memory until the answer | `apps/api/bucket.ts` |
| **One SQL.** The rules above are the same lines for both databases; what only SQLite understood was written in another way | `apps/api/*.ts` |
| **"Something was saved".** The database tells it when a save's transaction ends, to every server that listens; after a lost line the server reads what it missed | `apps/api/saves.ts` |
| **Models as files.** `POST .../models` takes the raw file by way of the temporary folder, and the save names it by its SHA-256. The base64 form stays for programs | `apps/api/uploads.ts` |
| **What agents change.** The same lines on both: a set of changes is one transaction on the newest document, and the inbox is a folder of the store's own names, so on the server it is a place in the bucket. No tool reaches the server's store before H9 | `apps/api/changes.ts` |
| **Leftover files.** `sweep()` removes files older than a week that no row names, after asking the database again. Since H5 the server calls it every night | `apps/api/catalog.ts` |

`node tests/server-store.mjs` starts PostgreSQL 18 and SeaweedFS 4.59 in containers, makes the roles as in the cluster and runs the rules' own tests on them, then those only this store needs. Both the gate and GitHub run it. What they showed:

- Two accounts with the same project: in each table neither finds, changes or deletes a row of the other, a query with no account finds nothing, and the Studio's role cannot switch the rule off.
- Two servers on one account: of four saves at once one is kept and three are told `STALE_BASE`; eight finished characters get the numbers 1 to 8; four jobs go to six workers once each; a model deleted for good while the other server puts it back never leaves a document that names a file that is gone.
- On the Mac, in those containers, a save takes about 28 ms and a single read 1 ms. In the cluster this is measured again in H3.

**Left for later:** the session keys are those of the local API and stay with it; the hosted Studio gets personal keys in H7. The characters and the notes came with H4, and models read as files with H5.

## What H4 built

The workshop and the notes on the server's store. The hosted server can run on it since H5. On a person's computer nothing changed: the same folders, and the same answers to the 507 recorded calls.

| | Where |
|---|---|
| **One engine above a shelf.** Creating, saving, requests, remaking, copies, the bin, thumbnails and motions ask a shelf or a character on it. A script still names a character by its folder | `apps/api/avatar/store/folders.mjs` says what both kinds answer to and is the kind for folders |
| **Characters as rows.** What belongs together is one transaction: a save, a step of a request, the list and the project's index of it. A character without a folder says so to an agent (`folder: null`) and gives its pictures as addresses | `apps/api/avatar/store/rows.mjs`, `apps/api/postgres/002-workshop.sql` |
| **Files once for a project.** By their SHA-256, so a copy of a character adds rows and no bytes. A file goes when no row of the project names it any more; one that a stopped save left goes after a week | the same |
| **A `.charakit` is never whole in memory,** because a small ZIP can hold a thousand times its size. Its files are unpacked one after the other through `/tmp`, one at a time in the whole server and none over 90 MB. What the plan does not allow is refused before a file is stored | `apps/api/avatar/store/kit.mjs`, `keeping()` in `apps/api/catalog.ts` |
| **Notes as rows.** Read, change and write is one transaction | `apps/api/notes-rows.ts`, next to the folder in `apps/api/notes.ts` |

`apps/api/tests/workshop.test.ts` asks the workshop's routes on both stores, as the screen and an agent do. What it showed:

- The kit's workflow data (`tests/fixtures/avatar-workflow.json`): each of the 9 kinds of request from its step to the next, each change of a request's stage and each refusal with its code, and what remaking from each step undoes.
- A finished character leaves the server as a `.charakit`, becomes a folder on another computer and comes back: the same files with the same bytes. A damaged one leaves nothing behind, and neither does one that says it is smaller than it is.
- Two servers on one account: twelve small saves at once are all kept, of four requests one runs, a request that is stopped on one server and completed on the other ends once, and a file let go by one character while another takes it is still there.

**Left for later:** an agent on the person's own computer needs the character's folder there, and no route gives it yet; no round has it. Until then a hosted Studio refuses the steps that make a character, as it does today.

## What H5 built

The server that the site runs can stand on PostgreSQL and a bucket, and a program moves a store of folders there. The site itself was not changed: with `AAA_HOME` set the server is the one of before.

| | Where |
|---|---|
| **Whose store.** Every route of the Studio asks a *home* for its projects, documents, model files, notes and workshop. On a person's computer there is one; on the server it is an account's. H6 only has to say which account a request belongs to | `apps/api/home.ts`, `apps/api/account.ts`, `tools/vite-home.ts` |
| **The server on either store**, chosen by its environment: a folder, or a database, a bucket and an account. `/healthz` says that the program runs, `/readyz` that both servers behind it answer | `apps/host/server.ts` |
| **Models as files, out too.** `GET .../models/<model>` sends the file as it is, with ranges and its SHA-256 as ETag, 4 MB at a time. A damaged file breaks off before its last part. The versions of a finished character go the same way | `apps/api/ranges.ts` |
| **Private files.** One account's own, out of the bucket, and only when it is the file the catalogue means | `private_files` in `apps/api/postgres/003-move.sql` |
| **The move.** Import and compare. A file the program does not know stops it, and so does a character that is in the bin and out of it | `apps/api/move.ts` |
| **The nightly sweep** of files that no row names | `sweepAccount()` in `apps/api/account.ts` |

`tests/hosted-store.mjs` runs all of it from the folder of the image: a store is filled through its addresses, its nightly copy is moved, and 38 addresses answer on two new servers as they did on the old one. Then the two work on the account together: of two saves on one revision one is kept and the other is told, a save on one is heard on the other, and one stops while the other goes on. `apps/api/tests/move.test.ts` moves a store with something of everything, such as releases, approvals, jobs and finished characters, works on in the new place, and finds each kind of difference.

**Left for later:** the readiness check, the environment and the policy of the Studio's pod, which came with [H6](#what-h6-built).

## What H3 built

Installed on 2026-12-24, after the user's yes, and in use since the switch that day. The files are in `k8s/data`, the steps, the exact list and the restores in [The data services](../operations/hosted-data.md). A K3s in a container took the same files and [passed](../operations/hosted-data.md#the-rehearsal): a database and its volumes were deleted and brought back from SeaweedFS with the last row, a deleted file from its versions, and both from an encrypted copy after nothing was left.

The rehearsal and a look at the real node found what reading had not:

- **The operator takes the right to connect from everybody but the owner.** `studio_app` could not sign in; one line at the making of the database gives it back.
- **The disk that matters is not in the usual figures.** The kubelet leaves Longhorn's disk out and shows the node's loop images as always full. The alarm at 75 % reads Longhorn's own records instead, with the right to read them and nothing more.
- **A deleted file has two entries,** the mark and the version. The first script for bringing one back removed the wrong one, which is why there is a script and a test for it.
- **After a restore there is no base backup** until night. The steps make one at once.

**Left for later:** the mirror of all files on R2, the daily job on the Mac and the Studio's pod on the new store, which came with [H6](#what-h6-built).

## What H6 built

People sign in to the hosted server themselves, each to an account with a plan. The site runs it since [the switch](../operations/hosted.md#the-day-of-the-switch). On a person's own computer nothing changed.

| | Where |
|---|---|
| **The door.** Every address first asks who it is; without an answer a page goes to `/sign-in` and a call gets `SIGN_IN` | `apps/host/people.ts` |
| **Sign-in.** Better Auth 1.7.31, called by the server only: of its own addresses just the two that Google and GitHub send people back to are open. No password, no token of Google or GitHub and no Internet address is kept | `apps/api/signin.ts` |
| **People,** their identities, sessions, invitations and stretches of Premium | `apps/api/people.ts`, `apps/api/postgres/004-people.sql` |
| **The pages:** sign-in, account, the owner's page and the one about personal data, in both languages, without a script | `apps/host/pages.ts` |
| **The limits.** Checked at the end of every transaction that writes, so no route can forget them. A small save may go a tenth over, so that a full account can still be emptied | `apps/api/plans.ts`, `apps/api/usage.ts` |
| **The night's work:** what was deleted long enough ago, older history, versions of files above their limit, and what is left of an account that was deleted | `apps/api/tidy.ts` |
| **Everything in one file** to take away: each project in a folder with its document, history, models, characters and notes as ordinary files, and every row of the database beside them | `apps/api/export.ts` |
| **One account back** as it was at an earlier moment, from a restored copy of the database | `apps/api/bring-back.ts` |
| **What an account does not have.** A project asks `lacks()` and leaves an item out instead of opening an empty stage | `packages/project-api`, `projects/studio-demo/studio/scene.ts` |

`tests/hosted-accounts.mjs` runs it from the folder of the image, with stand-ins for Google and GitHub, and `apps/api/tests/plans.test.ts` the limits and the night. What they showed:

- **Two accounts and every address.** 92 calls to all 49 addresses that the hosted Studio has, each on the other's work, got nothing, and nothing of the other changed.
- Of two people with one invitation one gets in. Of two last projects made at once one is kept. An invitation is not used up by a sign-in that was broken off.
- Two identities with the same e-mail address stay two; the second is added from the account page.
- An account that was brought back is what it was, with its files, while the other went on working and did not change.
- In Chrome, from the link of an invitation into the Studio; a friend sees Studio Demo without HIYUKI and Tạ Hồi Yến. The four pages at three widths, in both languages, have nothing cut off and no accessibility fault.

The second part of the round is the cluster's side, rehearsed like H3's and not installed:

| | Where |
|---|---|
| **The Studio's pod with accounts:** the tables brought up to date before it starts, the readiness check, the two network labels, no login beside it. One line turns it on | `k8s/accounts` |
| **The day of the switch** as a script that refuses while something is missing and opens the old Studio again when the move fails | `k8s/accounts/move.sh` |
| **The copy of everything outside the cluster,** every night, encrypted for a key the cluster does not have, with an alarm when it stays away | `k8s/mirror`, `apps/api/mirror.ts`, `apps/api/copies.ts` |
| **A database beside the real one,** for one account's return | `k8s/data-beside` |

**Left for later:** the real Google, GitHub and R2, which need the user's own accounts there; blocking one file, not only a person.

## What H7 built

Programs of a person look at their projects on the hosted server. On the site since [the switch](../operations/hosted.md#the-day-of-the-switch); [how it is run](../operations/hosted.md#programs).

| | Where |
|---|---|
| **The doors for programs:** `/api/v1`, `/mcp`, and the few addresses at which a program finds the way and gets its token. They answer before anybody is asked for a cookie, and a cookie opens none of them | `apps/host/programs.ts` |
| **Two pages,** in both languages, without a script: Programs and keys, and the question before a program is connected. That one names the address the program comes from and where the answer goes, and warns when that is a program on this computer, which can call itself anything | `apps/host/pages.ts` |
| **Keys, connected programs, and how often they call.** Of a key and of a token only a fingerprint is kept | `apps/api/programs.ts`, `apps/api/postgres/005-programs.sql` |
| **What a program from outside may ask:** 13 addresses of the one table, each marked `remote`. Anything else is not there | `apps/api/routes`, `apps/api/remote.ts` |
| **The same answers for both servers:** the local API and this one share the code that looks | `apps/api/looking.ts` |
| **The same tools for both servers:** they reach the store over HTTP on a person's computer, and inside the server when hosted | `apps/mcp/reach.ts`, `apps/mcp/build.ts`, `apps/mcp/hosted.ts` |

The authorization server is Better Auth's, with its packages for OAuth, MCP and client metadata documents at the same exact version. A program is known by the document at its own address. Dynamic registration stays off: neither Claude nor Codex needs it.

`tests/hosted-programs.mjs` runs it from the folder of the image. What it showed:

- Each of the 13 addresses and 10 tools answers with the account's own work, and with the projects chosen for the key or the program. Another person's project gets the answer of one that never was.
- A key or a token that ended, was removed, or belongs to a closed account opens nothing, from the next call on.
- A token is for `/mcp` alone and a key for `/api/v1` alone. A stolen code, a code used twice, another program's token, another server's address, a changed or repeated question: each gets nothing.
- Of ten calls at the same moment with five left for the day, five are answered.

**A second reading for security** (by another agent, 2026-12-24) found two faults of middle weight and a few small ones. Each was mended, and the test fails without the mending:

- An "allow" whose last step failed left a consent for *all* projects. A consent now opens no project until the person's choice is written, and what an earlier time left over goes first.
- A program whose address did not answer for a while lost its connection. For 24 hours it now goes by what was read there last.
- The question showed `cursor://claude.ai/…` as "claude.ai". It now says that this is a program on this computer.
- A link with a mistake in it sent a signed-in person on to any program's address. Only a program the person connected is answered now.
- The encrypted answer to a renewal, which the library keeps for half a minute, stayed for up to 30 days. It goes with the next renewal, or in the night.
- The programs have database connections of their own, so a flood of wrong keys keeps nobody from signing in.

After yes or no a page of ours sends the browser on to the program. Before, the form led there directly, and the page's rules had to name every address on the way.

**The real programs were tried too, by hand, on 2026-12-24:** Claude Code 2.1.332 on a Linux computer in a container and Codex 0.171.0 on the Mac, each with its own published document. Both signed in to a throwaway server without a change to it and called `/mcp` with their token; Codex listed the 10 tools and 53 documents. (That was before the page that sends the browser on; since then only the test's Chrome went that way.) The Claude app and claude.ai call from Anthropic's servers, so they can only be tried when the site is there.

**Left for later:** editing, which came with [H9](#what-h9-built). A plan that shrinks keeps the keys it has until they end; only new ones are refused.

## What H8 built

Premium for a time, without money. On the site since [the switch](../operations/hosted.md#the-day-of-the-switch); [how it is run](../operations/hosted.md#accounts).

| | Where |
|---|---|
| **The four ways to Premium,** all ending in the one table: gift, trial, code, friend. What is had once stands in a table of its own, and one is given after the other on all servers, so that the last place is given once | `apps/api/premium.ts`, `apps/api/postgres/006-premium.sql` |
| **The numbers:** length of the trial, months for friends, what a code can be made for, places on the disk | `apps/api/plans.ts` |
| **The pages:** Get Premium on a person's account, codes and "Friend of" on the user's | `apps/host/pages.ts`, `apps/host/people.ts` |
| **What was saved or deleted during Premium keeps Premium's time,** so going back to Free shortens nothing that was made before | `apps/api/tidy.ts` |
| **A model of 90 MB** instead of 22, here and on a person's own computer | `apps/api/uploads.ts`, `apps/studio/project/panel.ts` |

What the tests showed (`apps/api/tests/plans.test.ts`, `tests/hosted-accounts.mjs`):

- Up to Premium, filled above Free, and down again: every project, model and version is there, readable and exportable; only adding is refused.
- A trial or code pressed twice, also at the same moment, counts once. A code for one person does not serve two. With ten large accounts the next is refused, and its code is still good afterwards.
- The month for a friend comes with the first saved project, for both, and never again for the same two.
- A model of 90 MB (2 million triangles) was added in the Studio, saved in a second on the same computer, and shown. The hosted server took one and gave it back byte for byte.

Two faults came up on the way and were mended: a large file sent to a slow reader left one listener behind for every part, and nothing kept several large uploads from filling the server's `/tmp`.

## What H9 built

Two pull requests: programs that edit, then sharing. On the site since [the switch](../operations/hosted.md#the-day-of-the-switch).

**Programs that edit** ([how it is run](../operations/hosted.md#programs)):

| | Where |
|---|---|
| **Three yeses:** the person's to this program, Premium, and the project's own switch **May edit**. Each is asked again at every change | `apps/api/remote.ts`, `apps/host/programs.ts`, `apps/api/postgres/007-editing.sql` |
| **The same changes for both servers:** the local API and this one share the code that changes, as they share the code that looks | `apps/api/changing.ts` |
| **Six addresses more,** marked `remote` in the one table: changes, undo, a model's file, a note, an answer, a new project. A write sent twice with the same key is done once | `apps/api/routes`, `apps/api/remote.ts` |
| **The tools of AX4,** offered only to a program that may edit. `add_model` stays on a person's computer, where the file is; a script sends the file first and then names it | `apps/mcp/hosted.ts` |
| **The choice,** when a program is made or connected, and a switch beside each one later | `apps/host/pages.ts` |

What `tests/hosted-programs.mjs` showed:

- With one yes missing nothing is written, whichever it is, and the answer names it.
- Two programs changed one project 24 times while its person saved the whole document 8 times: every line and every name was there afterwards. In the open Studio a program renamed a model while a note was being typed there; both were kept.
- A program's name stands at each change, and the person undoes it in the Studio. Another account's project gets the answer of one that never was, for a change as for a look.

**Sharing** ([how it is run](../operations/hosted.md#sharing)):

| | Where |
|---|---|
| **One home for each request.** Whose project an address means is settled at the door. Everything behind it gets that one home: the person's own, or the one project that is open to them, with what they may do in it. The addresses stay the same, so the Studio, the workshop and the table of routes know nothing of accounts | `apps/host/sharing.ts`, `apps/api/shared.ts` |
| **A link to look,** without an account: 7, 30, 90 or 365 days. The browser keeps its code in a cookie, so it stands in no address of the Studio. It shows the document as it is now, without the notes, earlier versions, what was deleted, and the models marked **Only here** unless the person said so | The same, `apps/api/sharing.ts`, `apps/api/postgres/008-sharing.sql` |
| **People who edit together:** an invitation for one person, 14 days, to one project. Each save and each note carries the name of who made it. The owner alone deletes for good, resets, says what a model may be used for, opens the project to agents and lets others in | The same |
| **The page Sharing,** and the Studio as a guest finds it: what is not theirs to do is not offered, and a message says whose project it is | `apps/host/pages.ts`, `apps/studio/project/shared.ts` |

- **What a guest adds counts for the owner's account,** and by the owner's plan. Without the owner's Premium the people who edited look, until it is back.
- **Through one link at most 3 GB a day are read.** Then it rests until tomorrow, so that a link on a busy page does not take the line from everybody.
- **A person's programs stay in the person's own projects.** A project somebody shares with them has no address there.
- **A link always ends.** The first idea, one that stays until it is removed, was dropped: a forgotten one would stay open for ever.

What `tests/hosted-sharing.mjs` showed:

- Each address of the table that names a project was called by somebody with a link, with and without an account, by a stranger, and by a member for the owner's other project: 414 calls. Nothing changed, nothing hidden was told, and another project answers as one that never was.
- Owner and member saved 12 models and 12 notes at the same time: all were there, each under its name. A member who writes a note's history anew changes nothing of what others wrote, and cannot write in their name.
- A removed link, one whose time is over, a removed member and a closed account find nothing at the next request.
- In Chrome a visitor sees the first model on the stage at once, and no error.

## What H10 built

Premium that is paid for, by bank transfer through payOS. It is one row of `grants` more, as every other way is. Without payOS's three keys nothing of it is there: no price, no address. [How it is run](../operations/hosted.md#payment).

| | Where |
|---|---|
| **payOS:** a page to pay on, what came for an order, cancelling, and the signature on each message and answer. Written against its documentation; its published example is one of the tests | `apps/api/payos.ts` |
| **An order:** one at a time for an account, for 1 or 12 months, open for an hour. It holds a place on the server for that time, so nobody pays and then finds no room | `apps/api/orders.ts`, `apps/api/postgres/009-payment.sql` |
| **The address `/payos`,** where payOS tells of a transfer. Only its signature opens it | `apps/host/people.ts` |
| **The pages:** the two prices, the order and what was paid on a person's account; on the user's page the last payments, and first of all what waits for them | `apps/host/pages.ts` |
| **Codes that lower the price,** beside those that give months | `apps/api/premium.ts` |

- **When Premium begins:** when the transfers of an order reach its price, as payOS signed it. What a browser says when it comes back from paying is not read.
- **payOS is asked as well,** because it does not say whether it repeats a message that nobody heard: when the person opens their account page while an order is open, and at night. Its answer has the same signature. This is more than the plan had, and gives nobody a second way in.
- **payOS cannot give money back,** and this server never moves any. The user sends it back in the app of their bank and says so on **People**. Then that Premium ends, and what was to begin after it moves up.
- **Kept:** the order's number, price, dates, and the bank's number of each transfer. Not who sent it, though payOS tells that. When an account is deleted, its orders that brought money stay without the name, because the user has to account for the money.

What `tests/hosted-payment.mjs` showed, with a stand-in for payOS:

| Tried | What happened |
|---|---|
| **Paid twice** | The same message ten times at once is one payment. A second transfer gives nothing more and waits for the user |
| **Too little** | Premium waits. The rest, later, completes it. When the time is over first, the user begins it or gives the money back |
| **Too late** | After the order was cancelled or had ended, the money counts all the same. Without a free place it waits for the user |
| **Given back** | That Premium ends today, and a month paid for after it begins now |
| **Forged** | A wrong key, a changed amount, no signature, two fields that read as one: refused, and not a row was written |
| **payOS away, or silent** | The page opens all the same. What was paid meanwhile is found at the next look or at night |

[The rehearsal](../operations/hosted-data.md#the-rehearsal) was repeated with all rounds together, H1 to H10, and passed: the installation, the day of the switch, payOS's keys and the returns.

**Not tried: payOS itself.** It has no test mode, so the first real payment is the test: [how to make it a small one](../operations/hosted.md#payment). Three things its documentation leaves open are only seen then: whether it tells of every transfer that is too small or too large, whether its page takes the rest of a payment, and whether it repeats a message.

## Rounds

Each round is one pull request or one approved change of the cluster. The letter H keeps them apart from the rounds of other plans.

| Round | Work | Done when |
|---|---|---|
| **H0 · Measure and decide** · done 2026-12-24 | Read the cluster: Kubernetes version, free disk and memory, whether the operator and SeaweedFS are there. Settle the open decisions and the rights below | The number of accounts the node carries is written here with how it was measured |
| **H1 · Ports** · done 2026-12-24 | The store's database and file calls become asynchronous behind two ports, still on SQLite and folders | The full gate passes and every recorded API call answers as before; nothing visible changed |
| **H2 · Adapters** · done 2026-12-24 | PostgreSQL and S3 adapters, the tables with `tenant` and row security, uploads without base64 | The same tests pass on both sets, on throwaway PostgreSQL and SeaweedFS containers; the race tests of [several writers](#several-writers) pass |
| **H3 · The cluster** · installed 2026-12-24; the alarm on the phone and the restores there are open | Operator, PostgreSQL, SeaweedFS, keys, network policies, all three backups, a storage class that keeps data, the weekly trim, monitoring with the alarm at 75 %. No Studio traffic before H6 | A database is deleted and brought back from each layer that should be able to do it; the alarm has been seen to arrive |
| **H4 · Characters and notes** · done 2026-12-24 | Both move onto the ports | The kit's workflow data and the `.charakit` round trip pass on both sets |
| **H5 · The move** · done 2026-12-24; the restore in the real cluster is open | The user's hosted store goes to PostgreSQL and SeaweedFS; the nightly sweep runs; models are read as files too, with ranges, not as base64 | The comparison is clean (it was) and a restore of the new setup has been practised (open in the real cluster) |
| **H6 · Accounts** · on the site since 2026-12-24; Google and the first friends are open | Sign-in, invitations, quotas, account page, the user's page. oauth2-proxy goes | Two accounts try every route and every file of each other and get nothing; **the first friends are invited** |
| **H7 · API and MCP, reading** · on the site since 2026-12-24; no program has connected yet | Keys, limits, OAuth for MCP | Claude and Codex connect from another computer. Needs AX2 and AX3 |
| **H8 · Premium without money** · on the site since 2026-12-24 | Grants, trial, codes, referrals | Up and down between the plans loses nothing ([what it built](#what-h8-built)) |
| **H9 · Editing and sharing** · on the site since 2026-12-24 | Agents may edit, links, people who may edit together | A person and an agent change one project at once and nothing is lost ([what it built](#what-h9-built)). Needs AX4 |
| **H10 · Payment** · code done 2026-12-24, sells when the user gives it payOS's keys | payOS with VietQR, paid ahead for 1 or 12 months | Paid twice, too little, too late, refunded, and a forged message are each tried ([what it built](#what-h10-built)) |

H1 is the largest and is useful alone. H3 touches other files than H2 and can run beside it. Nothing touches the cluster before the user says so, and the user types every secret.

**Payment.** Premium starts only when payOS's signed word arrives and the amount fits the order; the same message twice counts once. The browser's return page changes nothing. payOS offers a free package to private persons since 2026-01-23; its terms are to be read when signing up. Paddle or Polar could take cards from abroad; whether they pay out to Vietnam was not confirmed.

## What each part needs

The Studio's row follows from H0's measurements, the operator's is what its own manifest asks for, the rest are *estimates* that H3 measures.

| Part | Memory asked / limit | Used in the rehearsal | Disk |
|---|---|---|---|
| Studio service | 256 MiB / 1 GiB | *estimate* | 1 GiB temporary, on the system disk |
| PostgreSQL with the backup beside it | 1.1 GiB / 1.3 GiB | 90 MB | 10 GiB, and 10 GiB for WAL |
| SeaweedFS and its two helpers | 608 MiB / 2.5 GiB | 180 MB | 200 GiB at first, at most 450; filer 5 GiB, master 1 GiB |
| Operator | 100 MiB / 200 MiB | 45 MB | None |
| Backup plugin | 64 MiB / 256 MiB | 25 MB | None |
| Prometheus, Alertmanager, kube-state-metrics | 320 MiB / 1 GiB | 230 MB | 10 GiB |

Together they ask for 2.4 GiB and may take 6.2 GiB. With the 8.8 GiB in use today that is half of the node's memory. The rehearsal had one small store in it: what the parts use in the cluster is measured there.

New network paths, each with its own policy:

- Studio to PostgreSQL (5432) and SeaweedFS (8333), and to Google and GitHub over HTTPS.
- PostgreSQL to SeaweedFS (8333), to the cluster's DNS, and **to the Kubernetes API**, which each instance needs to report its state and to read its Secrets. The closed policy of the namespace stops this today.
- The operator to PostgreSQL (5432, 8000), from its own namespace.

## Before anybody else comes in

| Subject | What is missing |
|---|---|
| Rights | Tacet Construct's mesh, the katana and the scabbard are [the user's own and stay](#rights-of-the-three-files) |
| Private models | HIYUKI and Tạ Hồi Yến only in the user's account; a stranger's and a friend's request are both tried |
| Personal data | Vietnam's law on personal data, in force since 2026-01-01, asks for consent and for a report within 72 hours of a leak. A privacy page in both languages says what is kept, where, for how long, and that copies leave the cluster |
| Reports | An address for abuse and copyright, and a way to block an account or a file |
| Tax | Sources disagree about the threshold. Ask an accountant before payOS's keys go in, also whether a site that sells has to be registered |

### Rights of the three files

`dummy.glb` (Tacet Construct), `katana.glb` and `saya.glb` were `unrecorded` in `projects/studio-demo/catalog/sources.json`, and H0 found no proof of who made them. **The user made all three, with Tripo and Meshy, and keeps them** (user, 2026-12-24). The [record](../../LICENSES/user-models.md) says so, and the catalogue points to it.

Both accounts were on a paid plan at the time (user, 2026-12-24), so nothing about these files holds up inviting friends.

## Risks

| Risk | Answer |
|---|---|
| A mistake in one query shows another person's work | Row security in the database, the tenant in every key, and a test that calls every route of the table as a stranger |
| One node, one disk, also for the backups inside the cluster | The copy outside the cluster, proven by a restore before the first friend comes in. A second node is the real answer when people pay |
| The disk fills | Quotas, a limit on deleted versions, an alarm at 75 %, no new uploads at 90 %. PostgreSQL has its own volume, so files cannot stop it |
| Two databases drift apart | One set of rules, one set of tests on both |
| SeaweedFS answers differently from S3 | Only put, get, head, delete, list and conditional put are used. The same tests can run on another S3 store, so it can be replaced |
| The move takes long while others change `apps/api` | H1 lands in small steps, by module, and not beside AX2 |

## Open decisions

The four questions of H0 are [answered](#decided-by-the-user-2026-12-24). What is left needs the user, not a choice between ways:

- **The rest of [H3's installation](../operations/hosted-data.md#installing):** the alarm to the user's phone, written for a Telegram bot of the user's own, and the three restores practised in the real cluster.
- **Copies outside the cluster:** [on the Mac](../operations/hosted-data.md#the-copies-on-the-mac) now, with a key that goes into the user's password manager, and [on R2](../operations/hosted-data.md#the-copy-of-everything-on-r2) before the first friend.
- **An app at Google**, before somebody without a GitHub account is invited.
- **Before Premium is sold:** the accountant's word on tax and registration, then the keys of payOS ([how](../operations/hosted.md#payment)).

## Not checked

- The disk itself: SSD or not, its health, and how fast it confirms a write, which PostgreSQL depends on. It needs a command on the node or a test pod.
- The speed of the site's Internet line.
- That a version of a file is really gone after 30 days. SeaweedFS has the rule and the worker for it; the first can be seen a month after the installation.
- On the site the owner signed in with the real GitHub on 2026-12-24 and found their work. Google, a second person, a program with a key, a shared project and a payment were tried only against stand-ins, in containers on the Mac and on GitHub. In the real cluster no restore was tried.
- The Claude app and claude.ai against `/mcp`: they call from the Internet, and none has called the site yet.
- The user's real store was small when it went over: one project, one character, four files. Larger ones were only made by the tests.

## Sources

Read on 2026-12-24.

- CloudNativePG: [supported releases](https://github.com/cloudnative-pg/cloudnative-pg/blob/main/docs/src/supported_releases.md), [releases](https://github.com/cloudnative-pg/cloudnative-pg/releases), [ports and the calls to the Kubernetes API](https://github.com/cloudnative-pg/cloudnative-pg/blob/main/docs/src/security.md), [WAL every five minutes](https://github.com/cloudnative-pg/cloudnative-pg/blob/main/docs/src/postgresql_conf.md), [storage](https://cloudnative-pg.io/documentation/current/storage/), [1.31.0 and the end of built-in Barman support](https://www.postgresql.org/about/news/cloudnativepg-1310-and-1303-released-3480/), [Barman Cloud plugin](https://cloudnative-pg.io/plugin-barman-cloud/docs/usage/), [its installation](https://cloudnative-pg.io/plugin-barman-cloud/docs/installation/), [its compression](https://github.com/cloudnative-pg/plugin-barman-cloud/blob/main/web/docs/compression.md)
- PostgreSQL: [versions and their end](https://www.postgresql.org/support/versioning/)
- SeaweedFS: [S3 interface](https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API), [conditional operations](https://github.com/seaweedfs/seaweedfs/wiki/S3-Conditional-Operations), [lifecycle](https://github.com/seaweedfs/seaweedfs/wiki/S3-Lifecycle), [production setup](https://github.com/seaweedfs/seaweedfs/wiki/Production-Setup), [Helm chart](https://github.com/seaweedfs/seaweedfs/tree/master/k8s/charts/seaweedfs), [releases](https://github.com/seaweedfs/seaweedfs/releases), [when space is given back](https://github.com/seaweedfs/seaweedfs/wiki/Optimization)
- Rights: [Meshy's terms](https://www.meshy.ai/terms-of-use), last updated 2026-12-04; [Tripo's help page on commercial use](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially), known from a search result only
- Sign-in: [MCP authorization, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [Better Auth for MCP](https://better-auth.com/docs/plugins/mcp)
- Services: [R2 prices](https://developers.cloudflare.com/r2/pricing/), [payOS](https://payos.vn/cong-thanh-toan-mien-phi-2026/), [the law on personal data](https://luattri.com/library/luat/91-2025-qh15-bao-ve-du-lieu-ca-nhan)
