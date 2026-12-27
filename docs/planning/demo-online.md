# Studio Demo leaves the source and stays online

The user asked on 2026-12-26: take the project `studio-demo` out of the source, bring all documents up to date, and keep Studio Demo only in the cloud. The same day they chose the widest form: source, image **and Git's history**. **Status on 2026-12-26: SD0 to SD5 are done; the source holds nothing of Studio Demo. SD6, the history, waits for the user's own steps.** The user put them off the same day ("Thay repo để sau đi") until [the plan from humanoit](humanoit.md) leaves a day without an open round. Until then the demo's old files can still be read in the public commits and in the old image. What is settled and what only the user can do is under [Decisions](#decisions).

Paths in `code` are in this source; paths in *italics* were in it until SD5, or are in the private repository.

## What there is afterwards

| Where | Before | Afterwards |
|---|---|---|
| A clone of this repository | Studio, front page, docs, and Studio Demo with HIYUKI's clips, the fight, its effects and sounds | Studio, front page, docs. The project list is empty and offers **New project**. The library of 220 effects is there |
| <https://studio3d.alandev.io.vn> | The same, and the private models on its volume | No change for anybody who signs in: Studio Demo under the same id, with the same saved work |
| The source of Studio Demo | *projects/studio-demo* and *public/assets*, public | A private GitHub repository. Its root is the package's folder, so installing it is a plain `git clone` into *projects/studio-demo* |
| The image the server runs | Public on GHCR, with the demo inside | A private image. Today's answers to anybody (its versions were listed without signing in, 2026-12-26) |

Studio Demo is **code**: its fight, characters and rooms are compiled into the Studio. It cannot live only as data in an account. "Only in the cloud" therefore means that its source is private and is joined to the Studio when the server's image is built.

## What was measured

In a throwaway copy without `projects/` and *public/* (2026-12-26):

- **Works:** both type checks, the project boundary, dead code, words, the interface check, and the build of the Studio (2.9 MB).
- **Red:** `tools/test/docs.mjs` with 399 faults in 67 documents, `tools/test/layout.mjs` with 72.
- **Wrong without a word:** the build of the public front page still ends well, but `/` is then the Studio's own shell, with no `robots.txt` and no sitemap, because the front page belongs to the demo.

| Part | Files | Size |
|---|---|---|
| *projects/studio-demo* | 482 | 33.0 MB |
| of these the front page, which stays public | 73 | 6.2 MB |
| *public/assets*, all of it the demo's | 13 | 9.2 MB |
| The whole checkout | 2,172 | 112 MB |

So 36 MB leave the checkout. The first download of a clone is near 200 MB today, and about 61 MB once the history is written anew.

## What hangs on the demo without being the demo

These come first, while the demo is still here, or they break with it.

| # | What | Why | Where |
|---|---|---|---|
| 1 | **The library of effects** in every project, also the user's own | It is on only when an installed package declares `vfx-library`, and the list of its 220 effects is read from the demo's catalogue | `apps/api/registry.ts`, `apps/studio/project/installed.ts`, `vite.config.ts`, `apps/host/server.ts` |
| 2 | **The public front page**, `/vi`, `/agents`, `robots.txt`, the sitemap | They are made from the `front` page of a package | `vite.config.ts`, `tools/front-page.ts`, the demo's folder *landing* |
| 3 | **Pictures of the docs site** and its share pictures | They show the demo's screens and were kept with the front page; the docs build stops without them. They have a folder of their own now | `apps/docs/media`, `apps/docs/src/shots.ts` |
| 4 | **The server's image and the site check** | Both list the folder `projects` and stop when it is gone | `tools/host-image.mjs`, `tools/host-check.mjs`, `tests/e-sources.mjs` |
| 5 | **The pages of the API** | Printed with names out of the demo's `examples.json`; the tool stops without one | `tools/studio/api-doc.mjs`, `tests/api-calls.mjs` |
| 6 | **Public files** | Served and copied from one *public/* at the root, for whichever package | `vite.config.ts`, `tools/studio/manifest.mjs`, `tools/studio/sources-check.mjs` |
| 7 | **99 of the 140 steps of the gate** | See [Tests](#tests) | `tools/test/suite.sh` |

## Rounds

Each round is a pull request of its own, green on its own, and the site keeps running through all of them. The demo leaves in SD5, when nothing else needs it.

### SD0 · The private home

1. The private repository gets *projects/studio-demo* and *public/assets* with their history, as its own root. Proposed: `aaa-studio-demo-assets`, which exists, is private and holds the two private models in a release.
2. Its `main` gets the source by a pull request, so that a plain clone is the package.
3. The user's local store holds one saved revision of Studio Demo and one model. Both are compared with the site by SHA-256. The local copy stays where it is.

**Done when** a clone of the private repository into an empty *projects/studio-demo* gives the same build, file for file. Tried on 2026-12-26 with the branch `studio-demo` there: 168 files, all the same.

### SD1 · The Studio stands alone

- **Library:** the Studio's own, always on. Its list of 220 effects moves out of the demo's `contents.json` to `apps/api/library.json`. The capability `vfx-library` goes; `project.schema.json` and the contract page follow.
- **Front page:** moves to `apps/landing`, with its fonts. It has no picture files any more: [its own code draws what it shows](landing.md), and no character of the demo is in it. The key `front` leaves the registry and the schema. Only the front-only build has the page, and stops with an error without it. On a person's own computer `/` becomes the project list; the front page is for the site.
- **A package brings its own public files:** *projects/&lt;id&gt;/public*, at the same addresses as today (`/assets/…`) and under the same names in the catalogue, in development and in the build. The files in *public/* stay where they are until SD5: every change there is the user's to approve. In the private repository they already stand in the package's own folder.
- **No package is a normal state:** `tools/host-image.mjs`, `tests/e-sources.mjs`, `tools/studio/contents.mjs` and the tools that fall back to the "legacy" package say what is missing instead of stopping or passing on nothing. `tools/host-check.mjs` says when it could not ask for the demo's private addresses, and does not call that `0 wrong`.
- `/projects/` goes into `.gitignore` in SD5: from then on the folder is what is installed on this computer.

**Done when** the full gate is green with the demo, and a copy without it has the library, builds the right front page and builds the image. The second half was tried on 2026-12-26: a copy without `projects/` and *public/* builds the image with the real front page (137 MB, not 170), and the Studio in it makes, saves and restores a project with the 220 effects at hand.

### SD2 · A small package for the tests

A fixture, *tests/fixtures/projects/harbour*, under the name the docs already use for a made-up project. The gate copies it into `projects/` before it builds and takes it out afterwards. It is made by the generators in the repository (`tests/lib/clip-glb.mjs`, `tests/lib/rigged-glb.mjs`, `packages/avatar/sample-vrm.mjs`), a few hundred kB, with nothing of HIYUKI:

- `legacy: true`, the capabilities `vfx-jobs`, `asset-budgets`, `audio` and `avatar`, and all five catalogue files;
- a humanoid with feet, a hand socket and blendshapes: clips at 60 and 30 fps, one of about 18 s, one with hits, one without marks, two with Vietnamese names, one with a sound;
- an item without a skeleton with two moves in layers, a weapon that belongs to the character, one private item, a few sounds.

Then the steps move over in four tracks that touch different files: **SD2a** server, API, agents and hosted tests with the pages of the API; **SD2b** the interface tests, undo, notes and the character workshop's steps; **SD2c** timeline, effects, sound, video and the motion check, and the tests that read a Git tag the new history will not have; **SD2d** the workshops of the stage, the character view, the lab, and the demo's own tests.

What only the demo can show moves into the package's own folder: tests that need Node alone to *tests/*, where the private repository's release runs them too, tests that need a browser or a build to *tests/browser/*. They leave with it in SD5 and still run wherever it is installed.

A test that opens a package's file asks `sourceFile` (`apps/api/registry.ts`) where it is. Eight still open `public/assets/…` at the root: `project`, `project-lifecycle`, `studio-character`, `studio-workshops`, `studio-lab`, `combat-assets`, `hosted` and the palette's part of `studio-ui`. With the demo installed from its own repository they fail.

**Done when** the gate is green in a copy without *projects/studio-demo*, and each step that moved still goes red for the fault it was written for.

### SD3 · The documents

The steps change first, to ones that are true with and without the demo. The sentences about what a clone holds change in SD5, in the same commit as the removal.

| What | Files | How |
|---|---|---|
| Moves to the private repository | 14, and 12 READMEs of the package | HIYUKI, cast, Huyết Hoa, animation, audio, the motion studies, `LICENSES/foley.md`, `LICENSES/user-models.md`. General parts (measuring motion, packing GLB files, `packages/audio`) stay here in the pages they belong to |
| Rewritten: docs site | 15 pages in two languages | **Quickstart** makes a project of its own, then opens the library and Blazing Fireball. Training room, Skill VFX and the sound library say that they need a project with code of its own, and that Studio Demo online is one. The Blender and foley pages keep the method and lose the demo's commands |
| Rewritten: repository | 19 | `README.md`, the guide, six pages for agents, testing, architecture, current state, assets, VFX, local and hosted operation, `docs/planning/studio-demo.md`, the shader lab of the VFX skill |
| Printed by a tool | 17 | The pages of the API, from the fixture's names |
| Small edits | 43 | One link, path or name each |
| History and decisions | 21 | The text stays. Links that lead into the demo become plain names |

Pictures of the docs site stay as they are: they show Studio Demo, and the text beside them says so.

`layout.mjs` joins the checks of a pull request on GitHub with SD4, so HU2 of [the plan from humanoit](humanoit.md#hu2--model-and-key-files-stay-out-of-git-licence-notices-go-with-the-build) finds the step there. `docs.mjs` follows in SD5: on GitHub it misses *HIYUKI.glb*, which is outside Git and which the demo's pages name (17 faults in a clean clone).

**Done when** both are green without the demo, and the Quickstart is followed word for word on a fresh clone in both languages.

### SD4 · The site is built from both

**The release runs in the private repository**, not here. A workflow of a public repository would make the image public, because [a new package takes the visibility of the repository whose workflow makes it](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions), and [public is for good](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility). The log of its runs, which names the demo's files, would be open to anybody as well. This way no secret stands in the public repository at all.

- **Here:** the checks of `.github/workflows/studio.yml` also run on every commit that reaches `main`. The job `release` leaves. `k8s/` names the new image.
- **There:** *release.yml*, started by hand. It takes this repository's `main`, refuses a commit whose checks are not green, puts the package into *projects/studio-demo*, runs the types, the demo's boundary check and its catalogue, and makes the image *aaa-studio-online*, private from its first version. Its cache is in the same private registry.
- **The manifest** goes to a branch `deploy` of the private repository. Argo CD follows that one. Its commit names both revisions, so a version can be built again and gone back to.
- **The cluster** gets two things that only read: a pull secret for the image, and a deploy key for the private repository. A script puts them there, as `k8s/secrets.sh` does with the others.
- **Cost:** none today. Private images on GHCR [are free at present](https://docs.github.com/en/billing/concepts/product-billing/github-packages), and a release takes some ten of the about 2,000 minutes a month that [a free account has for private repositories](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Without a card on file GitHub stops and does not bill.

The order that keeps the old way open until the new one is proven: the private repository's `main` gets the source and the workflow; a first run makes only the image (`deploy` off, from the branch of this round); the two keys go to the cluster and a pod fetches the image once; then this repository's part is merged, and the first release brings it to the site.

The site is deployed once this way **while the demo is still in both places**, and the two builds are compared. That proves the road before the old one is closed.

**Done on 2026-12-26.** Release `6a1addd718a8-23cad04c1275`, with the demo still in both places, took the site over in 17 seconds, and the front page answered all the time. The Studio's 167 files on the site were the same, byte for byte, as a build of `main` on the Mac; `host-check` said `0 wrong`.

**Done when** the site runs on the private image, a stranger cannot fetch that image, `host-check` says `0 wrong` with the demo's addresses asked, HIYUKI and Tạ Hồi Yến open in the user's account, and saved work is unchanged.

### SD5 · The demo goes

*projects/studio-demo* and the root's *public/* left the source, with the demo's own tests, the documents about HIYUKI, the demo's figures, sounds and voices, and the rights to its models. All of it is in the private repository, with its history. `/projects/` and `/public/` are in `.gitignore`. What had to change with it:

- **Public files come only from the package.** The fallback to a *public/* of the repository is gone from the store (`sourceFile` in `apps/api/registry.ts`) and from the build.
- **The gate asks an installed package for its own steps,** in the package's *tests/gate.sh*. A clone has none, and harbour stands for them.
- **An installed package is a Git repository of its own,** so `tools/studio/worktree.sh` gives each new worktree a worktree of it, and stops before it removes one with work that is not committed.
- **A Studio without a project answers its agents.** `studio_start` refused where there is no project, or several, and `tools/studio/connect.mjs` took that for a Studio that does not answer.
- **The documents** say what a clone holds: `README.md`, [the current state](../overview/current-state.md), [the folders](../architecture/overview.md), [production assets](../production/assets.md), the Quickstart in both languages.

**Done when** the full gate is green without the demo; a fresh clone installs, builds, makes a project and opens it again; the site still has Studio Demo, for the user and for a second account; `tests/independent.mjs` finds no name of the demo's files in the public build.

### SD6 · The history, and what is left behind

**A forced push is not enough.** GitHub keeps every old commit under the 176 pull requests of this repository, open to anybody, and the owner cannot remove those references. Support [removes them for data that is a danger](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) and says that it does not for other data. So the repository is replaced:

1. **The new history** is written on a copy. It holds only the paths that are in the source after SD5. A list of what to keep cannot miss a file; a list of what to delete can, because before 2026-12-21 the demo lay in several hundred places of an older game. Tried on 2026-12-26 with `main` as SD5 left it:

   | | Before | After |
   |---|---|---|
   | Commits on `main` | 2,846 | 2,223 (the others touched only the demo or files that are gone) |
   | Files of today that stay | – | the same, byte for byte |
   | Versions of the demo's files in the history | 948 | 0 |
   | Download of a clone | about 200 MB | 25 MB |

   It takes a few seconds. *history/write.sh* in the private repository does it: it makes the history, compares it, and leaves a repository that is ready to be pushed, or stops and says what is wrong.
   Before this step no test may need an old commit: `tests/lib/frozen.mjs` and the three tests of the vendored effects compare with the tags `vfx-library-frozen` and `game-final`, which are not carried over. They get the hashes they compare with as a file (SD2).
2. **The user** renames this repository to *aaa-studio-archive* and makes it private. It keeps all commits, pull requests and their talk. On 2026-12-26 it had no fork and no issue, and two stars, which stay with it.
3. **The user** makes a new, empty, public repository with the old name and pushes `main` to it. That is a first push, not a forced one. All links to files keep working, because the address is the same.
4. The new repository gets the rule that `main` changes only by pull request. It needs no key.
5. The clone on the user's computer gets the new `main`. Work that has not landed by then is carried over as patches, so no other session works on the repository that day.

**Lost in public:** the pages of the pull requests, the runs of the checks, and links to single commits. History of a file that moved begins at its present place. All of it stays in the archive.

Then, each on the user's word: the old public image and its versions on GHCR are deleted, and `work/` and the saved copy of Studio Demo in `AAA_HOME` on the user's computer are looked through.

**Done when** a fresh clone of the new repository holds no version of a file of the demo, by the comparison above; an old commit's address answers 404 to a stranger; the site deploys from it.

## Tests

By reading, not yet by running. 140 steps:

| Class | Steps | What happens |
|---|---|---|
| Do not need the demo | 41 | Nothing |
| Need some project, not this one | 62 | Move to the fixture (SD2) |
| Both | 33 | Split: the Studio's half to the fixture, the demo's half to its repository |
| The demo's own: practice, fighter contract, sound registry, front page | 4 | Three go with the demo; the front page's test, `tests/landing.mjs`, stays and needs nothing of the demo |

Twelve tests outside the gate (`tests/hiyuki-*.mjs` and others) and the six that `tools/test/projects.mjs` lists for the demo are sorted the same way.

**What this repository no longer sees:** whether a change in `packages/` breaks the demo. `tools/test/public-api.json` keeps the names it uses from being deleted, and the release stops when the demo no longer compiles. Its browser tests run where it is cloned: `npm run test:project`.

## Order and time

| | Round | After | Beside | Clock |
|---|---|---|---|---|
| 1 | SD0, SD1 | – | – | 2 h, and the gate |
| 2 | SD2, first the fixture, then three tracks | SD1 | SD3, SD4 | 3 h in three sessions |
| 3 | SD3 in two sessions: docs site, repository | SD1 | SD2, SD4 | 1.5 h |
| 4 | SD4 | SD0, SD1 | SD2, SD3 | 1 h, and the user's token and key |
| 5 | SD5 | all | – | 1.5 h, and the gate |
| 6 | SD6 | SD5 deployed | nothing else | 1 h, most of it the user's steps and the checks |

About a day on the clock. The rounds are a rough guess; the gate is measured, one and a half hours when the computer is not short of memory. It runs three times: after SD1, after SD2 and SD3 together, and in SD5. More than two browser tests at once do not fit in the memory, so more sessions speed up the writing, not the gate.

**The [motion library](motion-library.md) waits for SD5, or at least for SD1.** Its rounds change *projects/studio-demo/studio/avatar.ts* and the same registry. On 2026-12-26 no open pull request and no session of the app worked on it. ML4 gives HIYUKI's moves to other characters: for that round the demo has to be cloned on the computer again.

## Decisions

| | Settled on 2026-12-26 | By |
|---|---|---|
| How closed | Source, image and Git's history | The user |
| How the history goes | The repository is replaced (SD6); a forced push would leave it readable | Proposed after reading GitHub's pages; the user does steps 2 and 3, so nothing happens without them |
| The private repository | `aaa-studio-demo-assets`, which exists | Told to the user, no objection |
| Where the release runs | In the private repository (SD4). First planned here with a key to the private one; GitHub's pages say that image would have been public | Proposed on 2026-12-26 |
| The docs' pictures of the Studio's screens | Keep HIYUKI in the public source (`apps/docs/media`): everybody sees them on the site. The front page shows no character since it is drawn by code | Told to the user, no objection |

**Only the user can do:** rename and close the old repository, make the new one and push to it, delete the old images. The two keys that only read are in place since 2026-12-26 ([which ones](../operations/hosted.md#the-keys-the-cluster-reads-with)).

## Risks

| Risk | What is done |
|---|---|
| Saved work on the site loses its project | The id `studio-demo` stays. SD4 is tried with the demo in both places, on a copy of the store first |
| The demo breaks unseen after a change here | The release compiles it before it makes an image, and stops |
| Something of the demo stays public by oversight | The check of names in the public build; a search of the repository for its ids in SD5; the image's package is private from its first version |
| A test turns green because it finds nothing | Each moved step is tried once against its own fault. "No installed project" is an error in the gate, not a pass |
| The site is down while the image moves | It is away for less than a minute, as at every deploy. Before that a pod of the cluster fetches the private image once, to see that the pull secret works. Going back is the commit before on `deploy`, and the old image stays until SD6 |
| The new repository misses something | The archive holds everything. Until the old name is taken again, renaming it back undoes the step |

## Not planned

- Turning Studio Demo into a project made in the Studio. Its fight, rooms, sounds and moves are code, and a project of that kind holds data only.
- Another sample project for a clone. The library, the workshop and **New project** are the beginning; the fixture is for the tests and is not shown.
- Anything about who may see Studio Demo online, or its private models. Both stay as they are.
