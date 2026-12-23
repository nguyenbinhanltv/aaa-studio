# Deploying the Studio to the k3s cluster

The user asked for this plan on 2026-12-23: the Studio on their own k3s cluster, namespace `aaa-studio`, at `https://studio3d.alandev.io.vn`. **Status: proposed. Nothing is deployed and no code has changed.** The decisions at the end are open.

This is a smaller job than [Cloud](cloud.md), which stays on hold: one user, one server process, the same SQLite store. No PostgreSQL, no S3, no accounts of our own. Approving this plan lifts two lines for this deployment only: "Do not turn on remote services or change cluster configuration" in the [roadmap](../roadmap.md), and "Out of scope" in [AAA Studio local](../operations/local.md).

## What was checked

**A build alone is not enough.** On 2026-12-23 the build of `main` (222 files, 53 MB, 9.4 MB of it HIYUKI's model) was served by a plain static host, without the model, as a public site would have to be:

| Page | Without a server and without HIYUKI |
|---|---|
| `/`, the landing page | Works |
| `/studio` | Studio Demo is listed; "The project store on this machine does not answer yet"; no project can be made |
| Animation, HIYUKI | Opens on an empty stage with three messages: the model is missing, the item could not be restored, the project's data could not be loaded |
| VFX library | The test rooms are listed; the 98 reference cards have no picture |
| Training room | Opens with the stand-in fighter. Tạ Hồi Yến is in the list, but her model is in the project store, which is not there |

Saving, notes, projects and saved models all go through routes that exist only on the Vite server (`tools/vite-project.ts`, `tools/vite-studio-notes.ts`, `tools/vite-avatars.ts`). They have no login. What protects them is `tools/vite-local-guard.ts`: loopback only, same origin only. Putting them on the Internet as they are would let anyone read and write the store.

**The cluster has what this needs.** One amd64 node with room to spare, Argo CD, ingress-nginx, cert-manager with a Let's Encrypt issuer (DNS challenge through Cloudflare), Longhorn volumes, and Cloudflare in front. Another site of the user is already delivered there by GitHub Actions → GHCR → a `deploy` branch → Argo CD; this plan does the same. Missing today: a DNS record for `studio3d`, and a backup target for Longhorn.

## Design

```text
browser ─ Cloudflare ─ ingress-nginx (TLS) ─ Service ─┐
                                                      │ one pod, one replica
             ┌────────────────────────────────────────┴───┐
             │ login   oauth2-proxy, GitHub sign-in,       │
             │         one allowed user                    │
             │    │ 127.0.0.1                              │
             │ studio  Node 24: the build + the store's    │
             │         routes, listens on loopback only    │
             └────┬───────────────────────────────────────┘
                  volume: AAA_HOME (SQLite, objects, characters) + private/HIYUKI.glb
```

- **The login is in the same pod as the Studio.** The Studio keeps listening on `127.0.0.1`, so its loopback rule stays true and nothing in the cluster or on the network can reach it around the login. An ingress-level login would leave the Service open inside the cluster.
- **One replica, strategy Recreate.** The store has one writer (`writer.lock`). A deploy means a few seconds without the server; what is unsaved stays in the open page.
- **A server of our own, not `vite preview`.** A small entry point serves the build and mounts the same handlers the Vite plugins use, moved out of the plugins where they are private to them. Vite's documentation says its preview server is not meant for production.
- **The guard learns one address.** `AAA_ORIGIN=https://studio3d.alandev.io.vn` adds that Host and that Origin to the two loopback ones. Unset, as on the user's machines, nothing changes. Writes still need `X-Studio: 1`.
- **Every answer is `Cache-Control: private`.** Cloudflare caches `.js`, `.jpg`, `.mp4`, `.webp` and others by extension: without this header it could hand a signed-in user's file to anyone. A cache rule that bypasses the host is the second lock.

### Private files

| File | Where it is | Never in |
|---|---|---|
| `HIYUKI.glb` | On the volume, read by the server at its usual address, after login | Git, the image, GitHub Actions |
| Tạ Hồi Yến's model | In the project store on the volume, as on the user's machine | the same |
| GitHub client secret, cookie secret | A Kubernetes Secret the user creates | the same, and the `deploy` branch |

The repository is public, and so is the image, so the build in CI runs without the private model; `sources.json` already lists it as optional.

### What runs there

| Part | On the server |
|---|---|
| Landing page, the seven workspaces, themes, languages | Yes, after login |
| Projects, saving, backups of a project, notes | Yes |
| Finished characters (versions in use) | Yes |
| QA pictures and bundles | The browser downloads them, as on any static host |
| Xưởng nhân vật | Look and manual steps only. Steps an agent does need Blender, Python and the agent on the user's machine, and the agent has no login here. They say so instead of offering the button |
| VFX skill jobs, the Dossier tab | No: they run scripts in the checkout |
| The 98 reference effects and 66 materials | No. Dev and preview only, by the user's earlier decision; redistribution rights have not been checked |
| Local API on port 47831, MCP, worker | No |

## Rounds

Each round is one pull request or one approved change on the cluster.

| Round | Work | Done when |
|---|---|---|
| D0 | The user's decisions, the GitHub OAuth app (callback `https://studio3d.alandev.io.vn/oauth2/callback`), the DNS record made like the ones of the other sites | The app exists; the name resolves |
| D1 | The hosted server: build + project, notes and character routes; `AAA_ORIGIN` in the guard; `/healthz`; private file folder; cache headers; the interface hides or explains what does not run there, and no longer says "on this machine" | A test runs it on a temporary store: another Host, another Origin, a write without `X-Studio` and a path outside the build are refused; saving, notes and HIYUKI work; `npm run dev` behaves as before |
| D2 | `Dockerfile` (Node 24, linux/amd64, two stages) and `k8s/` (Kustomize): namespace with the `restricted` pod security level, Deployment, Service, Ingress, volume claim, network policy | The image runs in Docker on the Mac as a non-root user with a read-only root; a scan finds no VRM, no `HIYUKI.glb`, no key and no path of a personal machine in it |
| D3 | GitHub Actions: on a pull request, types, the quick checks and an image build; on a button, build → GHCR → the `deploy` branch | A run on a test tag writes a manifest that names the image by commit |
| D4 | First start on the cluster with an empty store: namespace, Secret (typed by the user), the Argo CD application, certificate | Signed out: every address answers with the login page or 401, also for a picture fetched a minute earlier while signed in. A second GitHub account is refused. The Studio opens signed in |
| D5 | The private data: a snapshot of the user's store (`apps/api/backup.ts`) restored on the volume, the character folders `projects/<project>/avatars` copied beside it (a snapshot leaves them out), and `HIYUKI.glb` copied with its SHA-256 checked | Same record counts and hashes as the source; both characters open; a saved change is still there after the pod restarts |
| D6 | Backup and care: a nightly snapshot with the character folders, made by the running server (today's command wants it stopped), copied off the node; a restore drill; how to go back a version; [operations](../operations/local.md) gets its own page for this | A snapshot restored into a second volume opens with the same counts |

D1 is most of the work. D2 and D3 can go side by side after it. Nothing touches the cluster before D4, and D4 starts only on the user's word.

**Deploying is a button, not every merge.** Two machines merge into `main` several times a day, and the full browser gate does not run on GitHub. The user picks the commit.

**Going back.** Revert the commit on the `deploy` branch; Argo CD puts the earlier image back. A database migration does not go back with it: the store keeps the database from before an upgrade, so D6 says how to use it.

**Sizes to start with.** Studio: 100m CPU and 256 MiB requested, 1 GiB limit. Login: 10m and 32 MiB, 128 MiB limit. Volume: 20 GiB, can grow. The user's store is 16 MB today.

## Risks

| Risk | Answer |
|---|---|
| Two stores drift apart: the user's machine and the server | They are separate copies; nothing syncs or merges them. The user names the one they work in. Models and projects move by export and import |
| The one node or its disk fails | The volume has one copy on that disk. Until D6 copies snapshots elsewhere, the store on the user's machine is the only other copy |
| Large uploads | Cloudflare's free plan stops a request at 100 MB, and ingress-nginx at 1 MB unless told otherwise. The ingress is set to 100 MB; the workshop's 256 MB model step stays on the user's machine |
| The login proxy is misconfigured | `--github-user` allows one name. D4's checks run signed out, with a second account and against the edge cache, and are repeated after every change to the login |
| A new release breaks saving | Snapshot before every deploy, then a save and a reload as the smoke test |

## If it should be public later

A public site cannot be this server. It needs a build without the private model whose links open something else than HIYUKI, no saving, and an answer for three files whose rights are not recorded: Tacet Construct's mesh, and the katana and scabbard made with Meshy (`projects/studio-demo/catalog/sources.json`). The landing page alone could be public now, from its own small build.

## Open decisions

1. **Who may open it.** Proposed: only the user, with their GitHub account; the whole address is behind the login, the landing page too. The other way: the landing page public, the Studio behind the login; that is one more round, because the two share an address and a folder of files.
2. **HIYUKI's model on the server.** Proposed: yes, on the volume behind the login. The user's rule is "Không đăng tải công khai bản build chứa HIYUKI"; this keeps it, but it is the first time the file leaves the user's machines.
