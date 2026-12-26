# Deploying the Studio to the k3s cluster

The user asked for this plan on 2026-12-23: the Studio on their own k3s cluster, namespace `aaa-studio`, at `https://studio3d.alandev.io.vn`. **Status: done on 2026-12-23.** The site runs, with the user's data and backups. How to run it is in [the Studio on the server](../operations/hosted.md).

What comes after it, more than one person on this site with PostgreSQL and SeaweedFS in the cluster, is [the hosted Studio for friends](hosted-accounts.md). It took this one's place on 2026-12-24: the login beside the Studio, the SQLite store and the nightly copies described below are what the site had until then.

This is a smaller job than [Cloud](cloud.md), which stays on hold: one user, one server process, the same SQLite store. No PostgreSQL, no S3, no accounts of our own. The approval lifts two lines for this deployment only: "Do not turn on remote services or change cluster configuration" in the [roadmap](../roadmap.md), and "Out of scope" in [AAA Studio local](../operations/local.md).

## Decided by the user (2026-12-23)

1. **The landing page is public; the Studio opens only for the user**, signed in with their GitHub account.
2. **HIYUKI's model may be on the server**, on the volume and behind the login. It stays out of Git, the image, GitHub Actions and the public page's program.
3. **The 98 reference effects of 00GameDevs may be distributed**, so they run on the server. The 66 material samples were not part of that answer and stay off.

## What was checked

**A build alone is not enough.** On 2026-12-23 the build of `main` (222 files, 53 MB, 9.4 MB of it HIYUKI's model) was served by a plain static host, without the model, as a public site would have to be:

| Page | Without a server and without HIYUKI |
|---|---|
| `/`, the landing page | Works |
| `/studio` | Studio Demo is listed; "The project store does not answer yet"; no project can be made |
| Animation, HIYUKI | Opens on an empty stage with three messages: the model is missing, the item could not be restored, the project's data could not be loaded |
| VFX library | The test rooms are listed; the 98 reference cards have no picture |
| Training room | Opens with the stand-in fighter. Tạ Hồi Yến is in the list, but her model is in the project store, which is not there |

Saving, notes, projects and saved models all go through routes that exist only on the Vite server (`tools/vite-project.ts`, `tools/vite-studio-notes.ts`, `tools/vite-avatars.ts`). They have no login. What protects them is `tools/vite-local-guard.ts`: loopback only, same origin only. Putting them on the Internet as they are would let anyone read and write the store.

**The cluster has what this needs.** One amd64 node with room to spare, Argo CD, ingress-nginx, cert-manager with a Let's Encrypt issuer (DNS challenge through Cloudflare), Longhorn volumes, and Cloudflare in front. Another site of the user is already delivered there by GitHub Actions → GHCR → a `deploy` branch → Argo CD; this plan does the same. Missing today: a DNS record for `studio3d`, and a backup target for Longhorn.

## Design

```text
browser ─ Cloudflare ─ ingress-nginx (TLS, one address)
                          │
   /  /vi  /landing/…                    everything else
   /robots.txt  /sitemap.xml                  │
                          │                    │
        landing (public)  │                    │  studio: one pod, one replica
   the front page's own ──┘                    └─ login   oauth2-proxy, GitHub sign-in, one allowed user
   small build: no store,                            │ 127.0.0.1
   no secret, no volume                           studio  the build + the store's routes, on loopback only
                                                     │
                                                  volume: AAA_HOME (SQLite, objects, characters) + private/
```

One image holds both programs, `apps/host/server.ts` bundled into one file; the word after it says which one runs.

- **The front page is a build of its own** (`VITE_FRONT_ONLY=1`): all its files are under `/landing/` but the two pages, `/` in English and `/vi` in Vietnamese, `robots.txt` and the sitemap. The site's address in them comes from `AAA_SITE`, which the workflow reads from `k8s/ingress.yaml`. Its program has no other file to give, so a mistake in the ingress cannot show the Studio through it. It holds no picture, video or model file but the Studio's icon ([its plan](landing.md)). Its last chapter says that this Studio is private and gives the commands for a copy.
- **A Studio link, `/?project=…`, goes to `/studio` with the same query.** The login proxy and the ingress choose by path alone, so the front page's program sends it on. Any other query stays on the front page: other sites add words of theirs to the links people follow (`opensStudio` in `tools/project-route.ts`). `/studio?project=…` opened the same pages already (`tools/project-route.ts`, one rule for the Vite servers and this one).
- **The login is in the same pod as the Studio.** The Studio keeps listening on `127.0.0.1`, so its loopback rule stays true and nothing in the cluster or on the network can reach it around the login. An ingress-level login would leave the Service open inside the cluster.
- **One replica, strategy Recreate.** The store has one writer (`writer.lock`). A deploy means a few seconds without the server; what is unsaved stays in the open page.
- **A server of our own, not `vite preview`.** It serves the build and mounts the middlewares the Vite plugins already have, unchanged. Vite's documentation says its preview server is not meant for production.
- **The guard knows one address.** `AAA_ORIGIN=https://studio3d.alandev.io.vn` replaces this machine's names as the only Host and the only Origin accepted. Unset, as on the user's machines, nothing changes. Writes still need `X-Studio: 1` or a JSON body.
- **Every answer of the Studio is `Cache-Control: private`.** Cloudflare caches `.js`, `.jpg`, `.mp4`, `.webp` and others by extension: without this header it could hand a signed-in user's file to anyone. A cache rule that bypasses `/studio`, `/assets`, `/vfx-vendor`, `/__studio` and `/studio-api` is the second lock. The front page's files are `public` and named by content.
- **The health port answers one address**, `/healthz`: 503 when the store's folder cannot be written. The cluster cannot ask the Studio's own port, which is on loopback.

### Private files

| File | Where it is | Never in |
|---|---|---|
| *HIYUKI.glb* | On the volume (`AAA_PRIVATE`), served at its usual address after login, only when its SHA-256 is the catalogue's | Git, the image, GitHub Actions |
| Tạ Hồi Yến's model | In the project store on the volume, as on the user's machine | the same |
| GitHub client secret, cookie secret | A Kubernetes Secret the user creates | the same, and the `deploy` branch |

The repository is public, and so is the image, so the build in CI runs without the private model; the package's list of sources already names it as optional.

### What runs there

| Part | On the server |
|---|---|
| Landing page, themes, languages | Yes, for everyone |
| Project list, the seven workspaces | Yes, after login |
| Projects, saving, backups of a project, notes | Yes |
| Finished characters (versions in use) | Yes |
| QA pictures and bundles | The browser downloads them, as on any static host |
| Xưởng nhân vật | Look and manual steps only. Steps an agent does need Blender, Python and the agent on the user's machine, and the agent has no login here. The server refuses them and the message says why |
| VFX skill jobs, the Dossier tab | No: they run scripts in the checkout |
| The 98 reference effects | Yes, after login |
| The 66 material samples | No, until the user says so. The room **Material Samples** says that it could not open |
| Local API on port 47831, MCP, worker | No |

## Rounds

Each round is one pull request or one approved change on the cluster.

| Round | Work | Done when |
|---|---|---|
| D0 · done | The app on GitHub (callback `https://studio3d.alandev.io.vn/oauth2/callback`), the DNS record made like the ones of the other sites | The app exists; the name resolves |
| D1 · done | The two programs; `AAA_ORIGIN` in the guard; `/healthz`; private file folder; cache headers; the front page's own build; the interface explains what does not run there, and no longer says "on this machine" of the store | A test runs it on a temporary store: another Host, another Origin, a write without `X-Studio` and a path outside the build are refused; saving, notes and HIYUKI work; `npm run dev` behaves as before |
| D2 · done | `Dockerfile` (Node 24, linux/amd64, two stages) and `k8s/` (Kustomize): namespace with the `restricted` pod security level, two Deployments and Services, the Ingress with its public paths, volume claim, network policy | The image runs in Docker on the Mac as a non-root user with a read-only root; a scan finds no VRM, no *HIYUKI.glb*, no key and no path of a personal machine in it |
| D3 · done | GitHub Actions (`.github/workflows/studio.yml`; since 2026-12-26 the button is in the private repository, [why](demo-online.md)): on a pull request, types, the quick checks, the server's own test on the folder the image is made of, and the image itself; on a button, image → GHCR → the `deploy` branch | The first run of the button writes a manifest that names the image by commit |
| D4 · done | First start on the cluster with an empty store: namespace, Secret (typed by the user), the Argo CD application, certificate | Signed out: the front page opens; every other address answers with the login page or 401, also for a picture fetched a minute earlier while signed in. A second GitHub account is refused. The Studio opens signed in |
| D5 · done | The private data: a snapshot of the user's store (`apps/api/backup.ts`) restored on the volume, the character folders `projects/<project>/avatars` copied beside it (a snapshot leaves them out), and *HIYUKI.glb* copied with its SHA-256 checked | Same record counts and hashes as the source; both characters open; a saved change is still there after the pod restarts |
| D6 · done | Backup and care: a nightly copy with the character folders, made while the server runs (`apps/host/nightly.ts`); each copy brought to the user's Mac every day (the user's choice; `tools/host-copies.mjs`); how to go back to a copy or a version ([the Studio on the server](../operations/hosted.md)) | The first copy was restored on the Mac and, sent back, on the server: the same counts as the store in use |

D2 and D3 can go side by side. Nothing touches the cluster before D4, and D4 starts only on the user's word.

### What is in the image

`tools/host-image.mjs <folder>` makes the folder the image runs from, and `tests/hosted.mjs` runs that same folder: the two builds, `apps/host/server.ts` in one file, the modules the server imports by path and what they import, the projects' manifests and catalogues, the 98 effects with their cards. About 2,450 files and 124 MB before compression. It takes the catalogues' optional files out of the build and stops when a VRM, a `.blend`, a key or one of those files is left. `.dockerignore` and `.gitignore` keep them out of the build's input too.

Tried in Docker on the Mac on 2026-12-23 (linux/amd64, user 10001, read-only root, no capabilities), with the login beside it on placeholder keys. Signed out, every address but the front page answered with the sign-in page (403) or 401, also with forged `X-Forwarded-User` headers and a made-up cookie; the return address of a sign-in cannot leave the site. Inside, a project, a character and a note were saved.

### The first start (D4)

1. `kubectl --context alandev apply -f k8s/namespace.yaml`
2. The user runs `sh k8s/secrets.sh` and types the client id and the client secret of the app on GitHub. Nobody else sees or handles them. The user's app is a **GitHub App**, which needs Account permissions > Email addresses > Read-only: without it a sign-in ends in "500 Internal Server Error" and the login's log says "Resource not accessible by integration". An OAuth App needs no such setting.
3. [A new version](../operations/hosted.md#a-new-version), and [the keys](../operations/hosted.md#the-keys-the-cluster-reads-with) the cluster fetches it with. On 2026-12-23 the image was public and needed none.
4. `kubectl --context alandev apply -f k8s/argocd.yaml`
5. `node tools/host-check.mjs https://studio3d.alandev.io.vn`, then the checks that need a person: sign in, sign in with a second account.

`tools/host-check.mjs` visits the site as a stranger: the front page in both languages and its files must open, also with another site's words on the link, and name their own address to search engines; every other address must give 401 or the sign-in page, asked twice, with and without forged headers, and never from Cloudflare's cache. Run it after every deploy and every change to the login.

**Done on 2026-12-23.** The stranger check found nothing wrong: 64 files of the front page open, 27 private addresses closed, none from the cache. The user signed in. The lock was tried with the cluster's own login settings against a stand-in GitHub: only `nguyenbinhanltv` got in; four other names, one of them the same name in other capitals, ended on an error page (500, "missing github user") with no session. From the front page's pod nothing of the Studio's pod answers. Still open: a second real account.

**The storage had to be mended first.** The Studio's volume was the first one ever made with Longhorn on this cluster, and it could not attach. Longhorn had been installed half an hour before its disk was mounted over `/var/lib/longhorn`, so its engine program lay hidden under the mount. With the user's word, the pods `engine-image-…` and `instance-manager-…` in `longhorn-system` were restarted; both now see the disk. After mounting a disk there again, restart both.

### The private data (D5)

Done on 2026-12-23, while the store on the server was still empty: `node apps/api/backup.ts <folder>` on the user's machine, the folder copied to the volume with `kubectl exec` and `tar`, restored there into a new folder with the same command, and swapped in only after the counts matched; then *HIYUKI.glb* into `private/assets/hiyuki/`, and a restart, because the server reads the private files when it starts. All SHA-256 are the same on both sides, also after a second restart: 2 models and documents, no characters, no notes. HIYUKI and Tạ Hồi Yến were both seen on the server's stage. A stranger still gets the sign-in page for the model.

From that day there are two stores, and nothing syncs them.

**Deploying is a button, not every merge.** Two machines merge into `main` several times a day, and the full browser gate does not run on GitHub. The user picks the commit.

**Going back**, and everything else about running it, is in [the Studio on the server](../operations/hosted.md).

**Sizes to start with.** Studio: 100m CPU and 256 MiB requested, 1 GiB limit. Login: 10m and 32 MiB, 128 MiB limit. Volume: 20 GiB, can grow. The user's store is 16 MB today.

## Risks

| Risk | Answer |
|---|---|
| Two stores drift apart: the user's machine and the server | They are separate copies; nothing syncs or merges them. The user names the one they work in. Models and projects move by export and import |
| The one node or its disk fails | The volume has one copy on that disk, and the nightly copies are beside it. The user's Mac holds the newest fourteen; up to a day of work, or longer while the Mac is off, can be lost |
| Large uploads | Cloudflare's free plan stops a request at 100 MB, and ingress-nginx at 1 MB unless told otherwise. The ingress is set to 100 MB; the workshop's 256 MB model step stays on the user's machine |
| The login proxy is misconfigured | `--github-user` allows one name. D4's checks run signed out, with other account names and against the edge cache, and are repeated after every change to the login |
| A new release breaks saving | Snapshot before every deploy, then a save and a reload as the smoke test |

## If the Studio itself should be public later

A public Studio cannot be this server. It needs a build without the private model whose links open something else than HIYUKI, no saving, and a look at Tacet Construct's mesh, the katana and the scabbard: their origin and rights are recorded since 2026-12-24, in Studio Demo's page on user models, on the user's word.

## Open

- The 66 material samples (`vendor/00gamedevs-materials`, same source and MIT notice as the 98 effects): on the server too, or not.
