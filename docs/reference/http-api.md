# The API of AAA Studio

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

Every address a program can call, in one table that the servers themselves answer from. The local API gives the same as OpenAPI 3.1 at [`/studio-api/v1/openapi.json`](http://127.0.0.1:47831/studio-api/v1/openapi.json).

## How to call it

| Server | Start | Address | A call needs |
|---|---|---|---|
| The local API: everything the store keeps | `npm run local` | `http://127.0.0.1:47831`, or the port in `AAA_PORT` | `Authorization: Bearer <key>` |
| The Studio's own server: the page, and the tools of a project | `npm run dev`, `npm run preview` | `http://localhost:5173`, `http://localhost:4173` | `X-Studio: 1` |
| A hosted Studio with accounts: looking, and changing where the person allows it, at the 20 calls marked below | [On a server](../operations/hosted.md#programs) | `https://<the site>/api/v1` | `Authorization: Bearer <key>`, a key from its page **Programs and keys** |

- The first two answer this computer only, by its own address, and never a page of another site. Neither is for the internet.
- The third is one person's account on a server, and of it the projects the key is for. It has its own description at `/api/v1/openapi.json`. Over the limit it answers 429 with the seconds to wait in `Retry-After`.
- **Keys on your computer.** The local API writes new keys each time it starts: `<AAA_HOME>/sessions/<project>/read.key` looks, `owner.key` also changes, `worker.key` only does jobs, and `<AAA_HOME>/sessions/create.key` only makes projects. A key opens one project. Never show a key or put it in an address.
- **JSON.** A body is JSON with exactly `Content-Type: application/json`, at most 32 MB, unless a call says otherwise.
- **Writing once.** A write in the catalogue, of a package or of a job carries `Idempotency-Key`, a name of yours for it. The same call again gets the first answer again; the same name for something else is refused with `KEY_CONFLICT`.
- **A refusal** has a status, a `code` that keeps its name, a `message` that says what happened and a `hint` that says what to do. The workshop puts the three under `error`; the Studio's tools give one sentence, `{"error": "…"}`. [All codes](#refusals) are at the end.

### What an agent may do

An agent looks with the read key. It changes something with the agent key, in a project the user has opened for agents (panel Assets, **Agents: May edit**), and each change can be undone. The column **Agent** says it of each call:

- **look**: may call it.
- **edit**: only in a project the user lets agents edit, with the agent key; each change can be undone.
- **asked**: only the agent the user handed this request to, through pipelines/avatar/agent-session.mjs.
- **never**: may not: this is for the user, the page or the worker.

## The calls

### The server

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [health](#health) | `GET /health` | none | look | Says that the local API answers. |
| [index](#index) | `GET /studio-api/v1` | none | look | What is here: the projects this API has open, and where to go on. |
| [description](#description) | `GET /studio-api/v1/openapi.json` | none | look | The description of the API in OpenAPI 3.1, all of it: several hundred KB. |
| [description.group](#descriptiongroup) | `GET /studio-api/v1/openapi/{group}.json` | none | look | The part of that description with the calls of one group, whole in itself. |
| [admin.page](#adminpage) | `GET /` | none | never | The admin page: the owner pastes a key and looks at the catalogue, decides on packages and starts jobs. |
| [admin.script](#adminscript) | `GET /app.js` | none | never | The script of the admin page. |
| [admin.style](#adminstyle) | `GET /style.css` | none | never | The styles of the admin page. |

### Projects

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [projects.create](#projectscreate) | `POST /studio-api/v1/editor-projects` | create | never | Makes a new, empty project. |
| [capabilities](#capabilities) | `GET /studio-api/v1/projects/{project}/capabilities` | owner, read | look | What this project is and what your key may do in it. |
| [contents](#contents) | `GET /studio-api/v1/projects/{project}/contents` | owner, read | look | What a project contains, by id: its items with their clips and moves, the arenas, the effects, the sounds, and the models and characters saved in it. |
| [history](#history) | `GET /studio-api/v1/projects/{project}/history` | owner, read | look | When the working document was saved and who said they saved it, newest first, 50 at a time. |
| [registry](#registry) | `GET /__studio/registry` | - | look | Every project this computer knows, also one that does not open, and why. |
| [projects.list](#projectslist) | `GET /__studio/projects` | - | look | The projects made in the Studio, and no installed one; registry lists every project. |
| [projects.read](#projectsread) | `GET /__studio/projects/{project}` | - | look | Whether one project opens here, and why not. The status of the answer is that of its "code". |

### Working document

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [document.read](#documentread) | `GET /studio-api/v1/projects/{project}/editor` | owner | never | The working document at its newest revision. |
| [document.events](#documentevents) | `GET /studio-api/v1/projects/{project}/events` | owner, read | look | Tells each save of the working document as it happens, whoever made it, until the caller hangs up. |
| [document.save](#documentsave) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Saves the working document as a new revision; with "upload", also a new model, or a new version of one. |
| [document.reset](#documentreset) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Empties the working document, after keeping a copy of it. |
| [document.restore](#documentrestore) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Brings back the copy a reset kept, as a new revision. |

### What agents change

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [changes.read](#changesread) | `GET /studio-api/v1/projects/{project}/settings` | owner, read | look | What an agent can change in the project, as it is now, whether the user lets agents change it, and the files in its inbox. |
| [changes.make](#changesmake) | `POST /studio-api/v1/projects/{project}/changes` | agent | edit | Changes single things of the project, as one new revision of the working document. |
| [changes.undo](#changesundo) | `POST /studio-api/v1/projects/{project}/changes/undo` | agent | edit | Undoes what an agent changed with one revision, as a new revision. |
| [projects.add](#projectsadd) | `POST /studio-api/v1/projects/{project}/projects` | agent | edit | Makes a new, empty project beside this one. |
| [agents.may](#agentsmay) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Whether agents may change this project, and their last ten sets of changes. With "may" the user says it anew. |
| [agents.undo](#agentsundo) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | The user undoes what an agent changed with one revision, or what undoing one put back. |

### Saved models

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [models.send](#modelssend) | `POST /studio-api/v1/projects/{project}/models` | owner | never | Takes the file of a model, as it is. The save that follows puts it in the project, by the SHA-256 this answers. |
| [models.open](#modelsopen) | `GET /__studio/projects/{project}/models/{model}` | - | never | The file of a saved model or a finished character as it is, at the version in use or at the one named. |
| [models.versions](#modelsversions) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Every version of a saved model, or of a finished character, newest first, with what the file holds and its rights. |
| [models.characters](#modelscharacters) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | The characters finished in the workshop, each at the version in use. |
| [models.deleted](#modelsdeleted) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | The models taken out of the document that the store still holds. A save that names one again puts it back. |
| [models.file](#modelsfile) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | The file of a saved model or a finished character, at the version in use or at the one named. |
| [models.purge](#modelspurge) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Deletes a model for good, with all its versions. It cannot be brought back. |
| [pictures.read](#picturesread) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | The small pictures of models, by the SHA-256 of their files; one that nobody drew yet is left out. |
| [pictures.save](#picturessave) | `POST /studio-api/v1/projects/{project}/editor` | owner | never | Keeps the small picture the Studio drew of a model. |

### Catalogue

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [assets.list](#assetslist) | `GET /studio-api/v1/projects/{project}/assets` | owner, read | look | The assets of the project by id, 50 at a time, each at its newest version. |
| [assets.read](#assetsread) | `GET /studio-api/v1/projects/{project}/assets/{asset}/versions/{rev}` | owner, read | look | One version of an asset: its files by name, size and SHA-256, its rights and what it depends on. |
| [assets.save](#assetssave) | `POST /studio-api/v1/projects/{project}/assets/{asset}/versions` | owner | never | Saves a new version of an asset. |
| [remarks.list](#remarkslist) | `GET /studio-api/v1/projects/{project}/revision-remarks` | owner | never | The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio. |
| [remarks.add](#remarksadd) | `POST /studio-api/v1/projects/{project}/revision-remarks` | owner | never | Writes a remark on one version of an asset. |
| [remarks.old.list](#remarksoldlist) | `GET /studio-api/v1/projects/{project}/notes` | owner | never | The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio. Old: use [remarks.list](#remarkslist). |
| [remarks.old.add](#remarksoldadd) | `POST /studio-api/v1/projects/{project}/notes` | owner | never | Writes a remark on one version of an asset. Old: use [remarks.add](#remarksadd). |

### Notes of the user

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [notes.list](#noteslist) | `GET /studio-api/v1/projects/{project}/studio-notes` | owner, read | look | The notes the user wrote in the Studio and what was answered on them, in the order they were written. |
| [notes.picture](#notespicture) | `GET /studio-api/v1/projects/{project}/studio-notes/{note}/picture` | owner, read | look | The picture of the moment a note was written on, with what the user drew on it. |
| [notes.add](#notesadd) | `POST /studio-api/v1/projects/{project}/studio-notes` | owner, agent | edit | Writes a new note on an item, a clip of it or a frame of that; the Studio shows it with the user's own. |
| [notes.answer](#notesanswer) | `POST /studio-api/v1/projects/{project}/studio-notes/{note}/entries` | owner, agent | edit | Answers a note: a state, a text, or both. |
| [notes.studio.list](#notesstudiolist) | `GET /__studio/projects/{project}/notes` | - | look | Every note of the project, in the order they were written. |
| [notes.studio.save](#notesstudiosave) | `POST /__studio/projects/{project}/notes` | - | never | The Studio saves a note, new or changed, whole. |
| [notes.studio.picture](#notesstudiopicture) | `GET /__studio/projects/{project}/notes/shots/{note}.jpg` | - | look | The picture of the moment a note was written on. |

### Packages

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [bundles.validate](#bundlesvalidate) | `POST /studio-api/v1/projects/{project}/bundles/validate` | owner, read | look | Shows the package a version would make, and saves nothing. |
| [bundles.prepare](#bundlesprepare) | `POST /studio-api/v1/projects/{project}/bundles/prepare` | owner | never | Makes the package and opens its two reviews. |
| [reviews.read](#reviewsread) | `GET /studio-api/v1/projects/{project}/reviews/{bundle}` | owner, read | look | A package with every decision about it. |
| [reviews.decide](#reviewsdecide) | `POST /studio-api/v1/projects/{project}/reviews/{bundle}/decisions` | owner | never | The user's decision on a package: first on its content, then on publishing it. |
| [releases.publish](#releasespublish) | `POST /studio-api/v1/projects/{project}/releases` | owner | never | Publishes an approved package under the next number. |
| [releases.read](#releasesread) | `GET /studio-api/v1/projects/{project}/releases/{name}/{version}` | owner, read | look | A published package: its hash and its manifest, after every file was checked. |
| [releases.manifest](#releasesmanifest) | `GET /studio-api/v1/projects/{project}/releases/{name}/{version}/manifest` | owner, read | look | Only the manifest of a published package. |
| [releases.revoke](#releasesrevoke) | `POST /studio-api/v1/projects/{project}/releases/{name}/{version}/revoke` | owner | never | Takes a published package back. Its number is not used again. |
| [qa.add](#qaadd) | `POST /studio-api/v1/projects/{project}/qa-runs` | owner | never | Keeps a tester's record of one moment of a package: what was expected and what happened. |

### Jobs

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [jobs.plan](#jobsplan) | `POST /studio-api/v1/projects/{project}/plans` | owner, read | look | Shows the check a job would run on a version, and starts nothing. |
| [jobs.submit](#jobssubmit) | `POST /studio-api/v1/projects/{project}/jobs` | owner | never | Puts a check of a version in the queue. The answer names its address in Location. |
| [jobs.read](#jobsread) | `GET /studio-api/v1/projects/{project}/jobs/{job}` | owner, read | look | How a job stands, and its report once it is done. |
| [jobs.cancel](#jobscancel) | `POST /studio-api/v1/projects/{project}/jobs/{job}/cancel` | owner | never | Stops a job: at once while it waits, at its next heartbeat while it runs. |
| [worker.claim](#workerclaim) | `POST /studio-api/v1/projects/{project}/worker/claim` | worker | never | The worker takes the oldest waiting job for 30 seconds; null when there is none. |
| [worker.report](#workerreport) | `POST /studio-api/v1/projects/{project}/attempts/{job}/{action}` | worker | never | The worker's side of a job it took: input gives the files, heartbeat asks for 30 more seconds, and complete, fail or cancel ends it. |

### Characters

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [characters.list](#characterslist) | `GET /studio-api/v1/projects/{project}/avatars` | owner, read | look | The characters in the workshop, the last changed first. |
| [characters.create](#characterscreate) | `POST /studio-api/v1/projects/{project}/avatars` | owner | never | Starts a new character. |
| [characters.import](#charactersimport) | `POST /studio-api/v1/projects/{project}/avatars/import` | owner | never | Adds the character in a .charakit file. |
| [characters.read](#charactersread) | `GET /studio-api/v1/projects/{project}/avatars/{character}` | owner, read | never | One character, with what the model says about its maker and the addresses of its files. |
| [characters.rename](#charactersrename) | `PATCH /studio-api/v1/projects/{project}/avatars/{character}` | owner | never | Gives a character another name. |
| [characters.delete](#charactersdelete) | `DELETE /studio-api/v1/projects/{project}/avatars/{character}` | owner | never | Puts a character in the bin; restore brings it back. |
| [characters.restore](#charactersrestore) | `POST /studio-api/v1/projects/{project}/avatars/{character}/restore` | owner | never | Takes a character back out of the bin. |
| [characters.duplicate](#charactersduplicate) | `POST /studio-api/v1/projects/{project}/avatars/{character}/duplicate` | owner | never | Makes a copy of a character. |
| [characters.picture](#characterspicture) | `PUT /studio-api/v1/projects/{project}/avatars/{character}/thumbnail` | owner | never | Sets the picture of a character in the list. |
| [characters.file](#charactersfile) | `GET /studio-api/v1/projects/{project}/avatars/{character}/files/{path}` | owner, read | never | A file of a character's folder; it takes a byte range. |
| [characters.vrm](#charactersvrm) | `GET /studio-api/v1/projects/{project}/avatars/{character}/export.vrm` | owner, read | never | Exports a finished character as a VRM. |
| [characters.kit](#characterskit) | `GET /studio-api/v1/projects/{project}/avatars/{character}/export.charakit` | owner, read | never | Exports a character with everything it was made from, to import elsewhere. |
| [finished.list](#finishedlist) | `GET /studio-api/v1/projects/{project}/avatars/versions` | owner, read | never | The finished characters with their versions. |
| [finished.vrm](#finishedvrm) | `GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}.vrm` | owner, read | never | The VRM of one version; send its ETag in If-None-Match and an unchanged one answers 304. |
| [finished.pick](#finishedpick) | `POST /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/pick` | owner | never | From now on the project uses this version. |
| [finished.level](#finishedlevel) | `GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/lod/{level}.glb` | owner, read | never | A lighter model of one version for seeing it from afar, once pipelines/avatar/lod.mjs has made them. |

### Making a character

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [steps.read](#stepsread) | `GET /studio-api/v1/projects/{project}/avatars/{character}/early` | owner, read | never | What the first four steps hold: the source picture, the drawn images, the marks, the model candidates and the proportions. |
| [steps.save](#stepssave) | `PATCH /studio-api/v1/projects/{project}/avatars/{character}/early` | owner | never | Saves what the user set in those steps. Send at least one field. |
| [steps.source](#stepssource) | `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/source` | owner | never | Sets the source picture of a character. |
| [steps.overlay](#stepsoverlay) | `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/overlay/{image}` | owner | never | Keeps the picture of one image with the user's marks drawn on it, for the agent to look at. |
| [steps.model](#stepsmodel) | `PUT /studio-api/v1/projects/{project}/avatars/{character}/early/model/{part}` | owner | never | Gives the user's own FBX as the head or the body. |
| [steps.models](#stepsmodels) | `POST /studio-api/v1/projects/{project}/avatars/{character}/early/model` | owner | never | Goes on to the check of the meshes once the head and the body are there. |
| [steps.info](#stepsinfo) | `PATCH /studio-api/v1/projects/{project}/avatars/{character}/info` | owner | never | Changes what the model says about its maker and what others may do with it. Send only what changes. |
| [steps.gaze](#stepsgaze) | `PATCH /studio-api/v1/projects/{project}/avatars/{character}/gaze` | owner | never | Sets how far the eyes turn: 0.5 to 2.5 times. |
| [steps.review](#stepsreview) | `POST /studio-api/v1/projects/{project}/avatars/{character}/review` | owner | never | The user goes on from the expressions to trying the character out. |
| [steps.finish](#stepsfinish) | `POST /studio-api/v1/projects/{project}/avatars/{character}/finish` | owner | never | The user calls the character finished: its VRM is kept as a new version, ready for the project. |
| [steps.remake](#stepsremake) | `POST /studio-api/v1/projects/{project}/avatars/{character}/remake` | owner | never | Goes back to an earlier step, here or in a copy. |

### Requests to an agent

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [requests.create](#requestscreate) | `POST /studio-api/v1/projects/{project}/avatars/requests` | owner | never | The user asks for a step to be made: the answer holds the text to hand to an agent. One request at a time. |
| [requests.current](#requestscurrent) | `GET /studio-api/v1/projects/{project}/avatars/requests/current` | owner, read | look | The request in progress, or null. |
| [requests.attach](#requestsattach) | `PUT /studio-api/v1/projects/{project}/avatars/requests/{request}/attachment` | owner | never | Adds a picture of the screen to the request. |
| [requests.begin](#requestsbegin) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/begin` | owner, agent | asked | The agent takes the request, or takes it up again; the character is locked until it ends. A character's id works in place of the request's. |
| [requests.progress](#requestsprogress) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/progress` | owner, agent | asked | The agent says which step it is at. |
| [requests.complete](#requestscomplete) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/complete` | owner, agent | asked | The agent is done; the character goes on to the next step when everything that step needs is there. |
| [requests.fail](#requestsfail) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/fail` | owner, agent | asked | The agent cannot do it, and says why. |
| [requests.cancel](#requestscancel) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/cancel` | owner | never | The user stops the agent. |
| [requests.dismiss](#requestsdismiss) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/dismiss` | owner | never | The user puts a request that ended away. |
| [requests.close](#requestsclose) | `POST /studio-api/v1/projects/{project}/avatars/requests/{request}/close` | owner | never | The user closes a request past its time limit. |

### Motions and settings of the workshop

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [motions.list](#motionslist) | `GET /studio-api/v1/projects/{project}/avatars/motions` | owner, read | look | The motions of the project to try a character with. |
| [motions.add](#motionsadd) | `POST /studio-api/v1/projects/{project}/avatars/motions` | owner | never | Adds a motion. |
| [motions.file](#motionsfile) | `GET /studio-api/v1/projects/{project}/avatars/motions/{motion}.vrma` | owner, read | never | The file of a motion. |
| [settings.read](#settingsread) | `GET /studio-api/v1/projects/{project}/avatars/settings` | owner, read | never | The workshop's settings in this project, and the folder its characters are in. |
| [settings.save](#settingssave) | `PATCH /studio-api/v1/projects/{project}/avatars/settings` | owner | never | Changes some of the settings. |
| [settings.open](#settingsopen) | `POST /studio-api/v1/projects/{project}/avatars/settings/open-folder` | owner | never | Opens the folder of the characters in the file manager of this computer. |
| [workshop.app](#workshopapp) | `GET /studio-api/v1/projects/{project}/avatars/app` | owner, read, agent | asked | Which engine answers here; an agent that was given no address looks for it with this. |

### Effect dossiers

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [effects.list](#effectslist) | `GET /__studio/projects/{project}/vfx/effects` | - | look | The dossiers of the effects being made, with the files each has. |
| [effects.read](#effectsread) | `GET /__studio/projects/{project}/vfx/effect` | - | look | One dossier: its brief, its spec, its log, and how far each step of the workflow is. |
| [effects.create](#effectscreate) | `POST /__studio/projects/{project}/vfx/effect` | - | edit | Starts a dossier with a brief filled in from an effect of the game or of a spec. |
| [effects.file](#effectsfile) | `GET /__studio/projects/{project}/vfx/file` | - | look | A still, a video or a report of a dossier; it takes a byte range. |
| [effects.text](#effectstext) | `PUT /__studio/projects/{project}/vfx/file` | - | edit | Writes brief.md, spec.json or perf.md of a dossier; the file before is kept. |
| [effects.still](#effectsstill) | `POST /__studio/projects/{project}/vfx/file` | - | edit | Keeps a still of a dossier: `pose-<frame>`, `take-<frame>` or `orbit-<number>`. |
| [effects.job.read](#effectsjobread) | `GET /__studio/projects/{project}/vfx/job` | - | look | The script that runs for the dossiers, with the last 200 lines it wrote. |
| [effects.job.start](#effectsjobstart) | `POST /__studio/projects/{project}/vfx/job` | - | edit | Runs one of the scripts of the effects skill: capture, measure, compare or audit. One at a time. |

### Budgets and test pictures

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [budgets](#budgets) | `GET /__studio/projects/{project}/assets` | - | look | What each model of the project costs (triangles, textures, bones) beside its budget. On the development server only. |
| [pictures.ready](#picturesready) | `GET /__studio/projects/{project}/qa` | - | never | Tells the Studio that this server keeps its test pictures. |
| [pictures.keep](#pictureskeep) | `POST /__studio/projects/{project}/qa/file` | - | never | Keeps a test picture or a test bundle of the Studio under `work/<project>/qa/`. |

### Windows open to agents

| Call | Address | Key | Agent | What it is for |
|---|---|---|---|---|
| [windows.list](#windowslist) | `GET /__studio/windows` | - | look | The windows of the Studio the user opened to agents. Only the user opens one, in the window itself. |
| [windows.call](#windowscall) | `POST /__studio/windows/call` | - | look | Has an open window tell where it is, open a place, run a command, take a picture or measure a frame, and waits for its answer. |
| [windows.line](#windowsline) | `GET /__studio/windows/line` | - | never | The line of a window the user opened to agents: the calls come down it. |
| [windows.answer](#windowsanswer) | `POST /__studio/windows/answer` | - | never | A window answers a call. |

## Each call

#### health

`GET /health`

Says that the local API answers.

- Get `{ ready: true }`

```http
GET /health

{"ready":true}
```

#### index

`GET /studio-api/v1`

What is here: the projects this API has open, and where to go on.

- On a hosted Studio: `GET /api/v1`.
- Get `{ name: "AAA Studio", version: string | null, description: string, part: string, groups: { <string>: string }, keys: string, projects: ({ id: string, name: string, kind: "package" | "local" | "listed", editable: boolean, contents: string, history: string })[] }`
  - `version`: The commit it runs from; null for a copy without Git.
  - `description`: The address of the whole description.
  - `part`: The address of one group's part of it.
  - `groups`: The groups that go into that address, with their names.
  - `keys`: The file that holds the read key of a project; on a hosted Studio, the page where a person makes one.

```http
GET /studio-api/v1

{"name":"AAA Studio","version":"4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d","description":"/studio-api/v1/openapi.json","part":"/studio-api/v1/openapi/{group}.json","groups":{"projects":"Projects","notes":"Notes of the user"},"keys":"<AAA_HOME>/sessions/<project>/read.key","projects":[{"id":"my-game","name":"My game","kind":"package","editable":true,"contents":"/studio-api/v1/projects/my-game/contents","history":"/studio-api/v1/projects/my-game/history"}]}
```

#### description

`GET /studio-api/v1/openapi.json`

The description of the API in OpenAPI 3.1, all of it: several hundred KB. Ask for one group instead: description.group.

- On a hosted Studio: `GET /api/v1/openapi.json`.
- Get `{ openapi: string, info: object, paths: object, … }`

```http
GET /studio-api/v1/openapi.json

{"openapi":"3.1.0","info":{"title":"AAA Studio","version":"1"},"paths":{}}
```

#### description.group

`GET /studio-api/v1/openapi/{group}.json`

The part of that description with the calls of one group, whole in itself.

- On a hosted Studio: `GET /api/v1/openapi/{group}.json`.
- Path `group`: `"server" | "projects" | "document" | "changes" | "models" | "catalogue" | "notes" | "packages" | "jobs" | "characters" | "making" | "requests" | "workshop" | "effects" | "checks" | "windows"`
- Get `{ openapi: string, info: object, paths: object, … }`

```http
GET /studio-api/v1/openapi/notes.json

{"openapi":"3.1.0","info":{"title":"AAA Studio · Notes of the user","version":"1"},"paths":{}}
```

#### admin.page

`GET /`

The admin page: the owner pastes a key and looks at the catalogue, decides on packages and starts jobs.

- Get the page.

```http
GET /
```

#### admin.script

`GET /app.js`

The script of the admin page.

- Get the script.

```http
GET /app.js
```

#### admin.style

`GET /style.css`

The styles of the admin page.

- Get the styles.

```http
GET /style.css
```

#### projects.create

`POST /studio-api/v1/editor-projects`, on the Studio's server `POST /__studio/projects`

Makes a new, empty project. The local API takes the key in `<AAA_HOME>/sessions/create.key`, which can do nothing else, and at most 1 KB.

- Send `{ name: string }`
- Get `{ id: string, name: string }`
- Refused with `PROJECT_CREATE_FAILED`.

```http
POST /studio-api/v1/editor-projects
{"name":"New game"}

{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"New game"}
```

#### capabilities

`GET /studio-api/v1/projects/{project}/capabilities`

What this project is and what your key may do in it.

- On a hosted Studio: `GET /api/v1/projects/{project}/capabilities`.
- Get `{ project: string, contract: sha256, version: 1, runners: string[], storage: "sqlite" | "postgresql", access: "owner" | "read" | "agent", kind: "package" | "local" | "listed", editable: boolean, features: ("vfx-library" | "vfx-jobs" | "asset-budgets" | "practice" | "avatar" | "audio")[] }`
  - `storage`: Where the project is kept: on this computer, or on a hosted Studio.
  - `editable`: It has a working document.

```http
GET /studio-api/v1/projects/my-game/capabilities

{"project":"my-game","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","version":1,"runners":["verify"],"storage":"sqlite","access":"read","kind":"package","editable":true,"features":["vfx-library","avatar"]}
```

#### contents

`GET /studio-api/v1/projects/{project}/contents`

What a project contains, by id: its items with their clips and moves, the arenas, the effects, the sounds, and the models and characters saved in it. All of it is about 100 KB: ask for one list, or for one item.

- On a hosted Studio: `GET /api/v1/projects/{project}/contents`.
- Query `only` (may be left out): One of the lists. `"items" | "arenas" | "rooms" | "sounds" | "effects" | "models" | "characters"`
- Query `item` (may be left out): One of "items", with its clips and moves. `string`
- Get `Contents`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`.

```http
GET /studio-api/v1/projects/my-game/contents?item=ogre

{"project":"my-game","items":[{"id":"ogre","name":"Ogre","kind":"boss","clips":[{"name":"Ogre_Strike","fps":30,"frames":38,"seconds":1.25,"hits":[34]}],"moves":[{"id":"parry","name":"Attack to parry","nameVi":"Đòn đỡ được","fps":60,"frames":96}]}]}
```

#### history

`GET /studio-api/v1/projects/{project}/history`

When the working document was saved and who said they saved it, newest first, 50 at a time.

- On a hosted Studio: `GET /api/v1/projects/{project}/history`.
- Query `before` (may be left out): "next" of the page before. `integer`
- Get `{ project: string, revisions: ({ revision: integer, at: integer, by: string | null, action: "save" | "reset" | "restore" | "change" | "undo" | null, changes?: Change[], undoes?: integer })[], next: integer | null }`
  - `revisions[].at`: Milliseconds since 1970.
  - `revisions[].by`: "Studio" for its own page, else the name the program gave; null when it gave none.
  - `revisions[].changes`: What an agent changed with this one, or what undoing one changed back.
  - `revisions[].undoes`: The revision this one undid.

```http
GET /studio-api/v1/projects/my-game/history?before=9

{"project":"my-game","revisions":[{"revision":8,"at":1798000000000,"by":"Studio","action":"save"}],"next":null}
```

#### document.read

`GET /studio-api/v1/projects/{project}/editor`, on the Studio's server `GET /__studio/projects/{project}/editor`

The working document at its newest revision.

- Get `Document`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `PROFILE_CONFLICT`, `PROJECT_CONFLICT`, `BAD_MODEL`.

```http
GET /studio-api/v1/projects/my-game/editor

{"project":"my-game","revision":7,"state":{"note":"Second pass on the sword","removed":[],"labels":{"hero":"Lead"},"cues":{},"presets":"","shaders":"","prism":"","view":"","models":[{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],"extensions":{"cue-levels":{"version":1,"data":{"clang":0.8}}}},"modelHashes":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"},"modelRights":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":{"scope":"private","author":"","source":"","licence":"","forbids":false}},"backups":[],"backupTimes":[]}
```

#### document.events

`GET /studio-api/v1/projects/{project}/events`, on the Studio's server `GET /__studio/projects/{project}/events`

Tells each save of the working document as it happens, whoever made it, until the caller hangs up. The first event is the save the project has now; a project never saved has none yet. Read the document again when "revision" is above the one you have. A client that lost the line calls again and is told the newest.

- Get Server-Sent Events named `saved`; the data of each is `{project, revision, at, by}`, as in history.

```http
GET /studio-api/v1/projects/my-game/events
```

#### document.save

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Saves the working document as a new revision; with "upload", also a new model, or a new version of one. A change nobody has seen is never lost: a save from an older revision is refused, and "request" (a UUID of yours) makes a save that is sent twice count once. "upload" names a file sent before by its "hash", or holds a small one as "base64". Send the whole "state": what is left out of it is refused, except "extensions" and the four old fields. A model may be marked "redistributable" only by the user.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "save", base: integer | 0, request?: uuid, state: { note: string, removed: id[], labels: { <id>: string }, view: string, models: { id: id, label: string, rev: integer }[], cues?: { <id>: number }, presets?: string, shaders?: string, prism?: string, extensions?: any }, upload?: { label: string, hash?: sha256, base64?: base64, replace?: id }, rights?: ({ scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, id: id, hash: sha256 })[] }`
  - `state.extensions`: Every tool's part: { "`<id>`": { "version": 1, "data": … } }. Left out, the parts stay as they are.
  - `upload.hash`: Of a file sent before (POST .../models).
  - `upload.base64`: Or the file itself, for a small one.
- Get `Document`
- Refused with `MISSING_ARTIFACT`, `RIGHTS_STALE`, `STALE_BASE`, `EXTENSION_LIMIT`, `BAD_EXTENSION`, `EXTENSION_CONFLICT`, `EXTERNAL_URI`, `INVALID_GLB`, `RIGHTS_FORBIDDEN`, `RIGHTS_INCOMPLETE`, `UNKNOWN_MODEL`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"save","base":7,"request":"e4b7c1a8-92d3-4f05-8a6b-1c3d5e7f9a20","state":{"note":"Second pass on the sword","removed":[],"labels":{"hero":"Lead"},"view":"","models":[{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],"extensions":{"cue-levels":{"version":1,"data":{"clang":0.8}}}}}

{"project":"my-game","revision":8,"state":{"note":"Second pass on the sword","removed":[],"labels":{"hero":"Lead"},"cues":{},"presets":"","shaders":"","prism":"","view":"","models":[{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],"extensions":{"cue-levels":{"version":1,"data":{"clang":0.8}}}},"modelHashes":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"},"modelRights":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":{"scope":"private","author":"","source":"","licence":"","forbids":false}},"backups":[],"backupTimes":[]}
```

#### document.reset

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Empties the working document, after keeping a copy of it.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "reset", base: integer, request?: uuid }`
- Get `Document`
- Refused with `STALE_BASE`, `BACKUP_FAILED`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"reset","base":8}

{"project":"my-game","revision":9,"state":{"note":"","removed":[],"labels":{},"cues":{},"presets":"","shaders":"","prism":"","view":"","models":[],"extensions":{}},"modelHashes":{},"modelRights":{},"backups":[8],"backupTimes":[1798000000000]}
```

#### document.restore

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Brings back the copy a reset kept, as a new revision.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "restore", base: integer, revision: integer, request?: uuid }`
- Get `Document`
- Refused with `STALE_BASE`, `NO_BACKUP`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"restore","base":9,"revision":8}

{"project":"my-game","revision":10,"state":{"note":"Second pass on the sword","removed":[],"labels":{"hero":"Lead"},"cues":{},"presets":"","shaders":"","prism":"","view":"","models":[{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1}],"extensions":{"cue-levels":{"version":1,"data":{"clang":0.8}}}},"modelHashes":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"},"modelRights":{"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60":{"scope":"private","author":"","source":"","licence":"","forbids":false}},"backups":[8],"backupTimes":[1798000000000]}
```

#### changes.read

`GET /studio-api/v1/projects/{project}/settings`

What an agent can change in the project, as it is now, whether the user lets agents change it, and the files in its inbox. The saved models are in the contents, the notes at studio-notes.

- On a hosted Studio: `GET /api/v1/projects/{project}/settings`.
- Get `{ project: string, revision: integer, agents: "look" | "edit", note: string, levels: { <string>: number }, skillPresets: { <string>: SkillPreset | any }, shaderPresets: { <string>: ShaderPreset | any }, placedEffects: { <string>: PlacedEffect | any }, effects: { <string>: EffectSettings | any }, inbox: { folder: string, files: { name: string, bytes: integer, tooLarge?: true, model?: id }[] } }`
  - `agents`: "edit": the user lets agents change this project.
  - `note`: The project's note.
  - `levels`: The sounds that are not as made, by their "level".
  - `skillPresets`: By name.
  - `shaderPresets`: By name.
  - `placedEffects`: The effects placed on items, by their ids.
  - `effects`: The effects that have colours or numbers of their own here, by their ids.
  - `inbox.folder`: Where a model is put for the change "model".
  - `inbox.files[].tooLarge`: Above 90 MB.
  - `inbox.files[].model`: The saved model that has this very file.
- Refused with `NEWER_PART`, `BAD_EXTENSION`.

```http
GET /studio-api/v1/projects/my-game/settings

{"project":"my-game","revision":11,"agents":"edit","note":"Second pass on the sword","levels":{"clang":0.8},"skillPresets":{},"shaderPresets":{},"placedEffects":{"5f0c2a71":{"effect":"flame","item":"hero","clip":"hero_slash","frame":20,"offset":[0,0,0],"scale":0.5}},"effects":{"flame-slash":{"rate":0.5}},"inbox":{"folder":"<AAA_HOME>/projects/my-game/inbox","files":[{"name":"crate.glb","bytes":48213}]}}
```

#### changes.make

`POST /studio-api/v1/projects/{project}/changes`

Changes single things of the project, as one new revision of the working document. They are put on the newest document, so what the user saved in the meantime stays. All of them are made, or none. A model from the inbox is always private: only the user marks it "redistributable".

- On a hosted Studio: `POST /api/v1/projects/{project}/changes`.
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out; optional
- Send `{ changes: ({ change: "level", sound: string, level: number | null } | { change: "name", model: id, name: string } | { change: "skill-preset", name: string, value: SkillPreset | null } | { change: "shader-preset", name: string, value: ShaderPreset | null } | { change: "note", text: string, passage?: string } | { change: "model", file: string, name: string, author: string, source: string, licence: string, replace?: id } | { change: "placed-effect", placed?: string, remove?: true, effect?: string, item?: string, clip?: string | null, frame?: integer, anchor?: "socket" | "pos" | "clip" | null, bone?: string | null, offset?: [number, number, number], scale?: number } | { change: "effect", effect: string, settings: { colors?: [string | null, string | null, string | null] | null, scale?: number | null, density?: number | null, turbulence?: number | null, rate?: number | null, seed?: integer | null } | null })[], try?: boolean }`
  - `changes`: Made together, in this order, or not at all.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`, `NEWER_PART`, `NO_SUCH_PASSAGE`, `BAD_EXTENSION`, `EXTERNAL_URI`, `INVALID_GLB`, `NO_SUCH_FRAME`, `NOT_IN_INBOX`, `NOT_PLACED`, `TOO_MANY_PLACED`, `UNKNOWN_EFFECT`, `UNKNOWN_ITEM`, `UNKNOWN_MODEL`, `UNKNOWN_PRESET`, `UNKNOWN_SOUND`.

```http
POST /studio-api/v1/projects/my-game/changes
{"changes":[{"change":"level","sound":"slot:clang","level":0.6}]}

{"project":"my-game","revision":12,"saved":true,"changes":[{"change":"level","id":"clang","name":"Clang","how":"changed","from":0.8,"to":0.6}]}
```

#### changes.undo

`POST /studio-api/v1/projects/{project}/changes/undo`

Undoes what an agent changed with one revision, as a new revision. Only what is still as that revision left it is put back. What the user undid, only the user brings again.

- On a hosted Studio: `POST /api/v1/projects/{project}/changes/undo`.
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out; optional
- Send `{ revision: integer, try?: boolean }`
  - `revision`: The revision the changes made.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `AGENTS_LOOK_ONLY`, `ALREADY_UNDONE`, `CHANGED_SINCE`, `KEY_CONFLICT`, `NOT_A_CHANGE`, `UNKNOWN_MODEL`.

```http
POST /studio-api/v1/projects/my-game/changes/undo
{"revision":12}

{"project":"my-game","revision":13,"saved":true,"changes":[{"change":"level","id":"clang","name":"Clang","how":"changed","from":0.6,"to":0.8}],"left":[]}
```

#### projects.add

`POST /studio-api/v1/projects/{project}/projects`

Makes a new, empty project beside this one. It starts closed to agents, as every project: the user opens it.

- On a hosted Studio: `POST /api/v1/projects/{project}/projects`.
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out; optional
- Send `{ name: string }`
- Get `{ id: string, name: string }`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`, `NAME_TAKEN`.

```http
POST /studio-api/v1/projects/my-game/projects
{"name":"My other game"}

{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"My other game"}
```

#### agents.may

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Whether agents may change this project, and their last ten sets of changes. With "may" the user says it anew.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "agents", may?: "look" | "edit" }`
  - `may`: Left out: only read it.
- Get `{ may: "look" | "edit", tools: boolean, changes: ({ revision: integer, at: integer, by: string | null, changes: Change[], undo: boolean, undone: boolean })[] }`
  - `tools`: Agents' tools reach this store; false on a server that knows no people.
  - `changes[].at`: Milliseconds since 1970.
  - `changes[].undo`: Something of it can still be put back.
- Refused with `NEWER_PART`, `BAD_EXTENSION`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"agents","may":"edit"}

{"may":"edit","tools":true,"changes":[{"revision":12,"at":1798000000000,"by":"my-program","changes":[{"change":"level","id":"clang","name":"Clang","how":"changed","from":0.8,"to":0.6}],"undo":true,"undone":false}]}
```

#### agents.undo

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

The user undoes what an agent changed with one revision, or what undoing one put back.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ revision: integer, try?: boolean, action: "undo" }`
  - `revision`: The revision the changes made.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `ALREADY_UNDONE`, `CHANGED_SINCE`, `NOT_A_CHANGE`, `UNKNOWN_MODEL`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"undo","revision":12}

{"project":"my-game","revision":13,"saved":true,"changes":[{"change":"level","id":"clang","name":"Clang","how":"changed","from":0.6,"to":0.8}],"left":[]}
```

#### models.send

`POST /studio-api/v1/projects/{project}/models`, on the Studio's server `POST /__studio/projects/{project}/models`

Takes the file of a model, as it is. The save that follows puts it in the project, by the SHA-256 this answers. The body is the file itself, 90 MB at most. Sending the same file again changes nothing. A file no save names within a week may be taken away.

- On a hosted Studio: `POST /api/v1/projects/{project}/models`.
- Send A GLB or VRM file with everything inside it..
- Get `{ hash: sha256, bytes: integer }`
- Refused with `EXTERNAL_URI`, `INVALID_GLB`.

```http
POST /studio-api/v1/projects/my-game/models

{"hash":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4","bytes":48213}
```

#### models.open

`GET /__studio/projects/{project}/models/{model}`, on the Studio's server

The file of a saved model or a finished character as it is, at the version in use or at the one named. A part of it can be asked for with Range. Its ETag is its SHA-256: send it in If-None-Match and the same file answers 304.

- Path `model`: `string`
- Query `rev` (may be left out): `integer`
- Get the file.
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`.

```http
GET /__studio/projects/my-game/models/local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60?rev=1
```

#### models.versions

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Every version of a saved model, or of a finished character, newest first, with what the file holds and its rights.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "versions", id: id }`
- Get `{ versions: ({ rev: integer, created: integer, hash: sha256, bytes: integer, rights: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string }, triangles?: integer, bones?: integer, clips?: integer, forbids: boolean })[] }`
  - `versions[].created`: Milliseconds since 1970.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"versions","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60"}

{"versions":[{"rev":1,"created":1798000000000,"hash":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4","bytes":48213,"rights":{"scope":"private","author":"","source":"","licence":""},"triangles":1204,"bones":0,"clips":0,"forbids":false}]}
```

#### models.characters

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

The characters finished in the workshop, each at the version in use.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "characters" }`
- Get `{ characters: ({ id: id, label: string, rev: integer, hash: sha256, versions: integer, rights: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, forbids: boolean } })[] }`
  - `characters[].rights.forbids`: The terms inside the file do not allow sharing it.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"characters"}

{"characters":[{"id":"c_4k2m9x1a","label":"Knight","rev":1,"hash":"e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468","versions":1,"rights":{"scope":"private","author":"Maker","source":"","licence":"https://vrm.dev/licenses/1.0/","forbids":true}}]}
```

#### models.deleted

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

The models taken out of the document that the store still holds. A save that names one again puts it back.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "deleted" }`
- Get `{ deleted: { id: id, label: string, rev: integer, hash: sha256, versions: integer, bytes: integer, inBackup: boolean }[] }`

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"deleted"}

{"deleted":[{"id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","label":"Sword","rev":1,"hash":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4","versions":1,"bytes":48213,"inBackup":false}]}
```

#### models.file

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

The file of a saved model or a finished character, at the version in use or at the one named.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "model", id: id, rev?: integer }`
- Get `{ base64: string }`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"model","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60","rev":1}

{"base64":"Z2xURgIAAA…"}
```

#### models.purge

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Deletes a model for good, with all its versions. It cannot be brought back.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "purge", id: id }`
- Get `{ freed: integer }`
  - `freed`: Bytes given back.
- Refused with `MODEL_IN_BACKUP`, `MODEL_IN_USE`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"purge","id":"local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60"}

{"freed":48213}
```

#### pictures.read

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

The small pictures of models, by the SHA-256 of their files; one that nobody drew yet is left out.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "pictures", hashes: sha256[] }`
- Get `{ pictures: { <sha256>: string } }`

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"pictures","hashes":["9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"]}

{"pictures":{"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=="}}
```

#### pictures.save

`POST /studio-api/v1/projects/{project}/editor`, on the Studio's server `POST /__studio/projects/{project}/editor`

Keeps the small picture the Studio drew of a model.

- Header `X-Studio-By` (may be left out): who saves, percent-encoded, at most 80 characters: the project's history says it; optional
- Send `{ action: "picture", hash: sha256, base64: base64 }`
- Get `{ saved: sha256 }`
- Refused with `BAD_PICTURE`.

```http
POST /studio-api/v1/projects/my-game/editor
{"action":"picture","hash":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4","base64":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg=="}

{"saved":"9372c470eeadd5ecd9c3c74c2b3cb633f8e2f2fad799250a0f70d652b6b825e4"}
```

#### assets.list

`GET /studio-api/v1/projects/{project}/assets`

The assets of the project by id, 50 at a time, each at its newest version.

- On a hosted Studio: `GET /api/v1/projects/{project}/assets`.
- Query `q` (may be left out): Only ids that hold this text. `string`
- Query `cursor` (may be left out): "next" of the page before. `string`
- Get `{ items: ({ asset: id, head: integer, hash: sha256, created: integer, scope: "private" | "local-test" | "redistributable" })[], next: id | null }`
  - `items[].created`: Milliseconds since 1970.

```http
GET /studio-api/v1/projects/my-game/assets?q=sword

{"items":[{"asset":"sword","head":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","created":1798000000000,"scope":"redistributable"}],"next":null}
```

#### assets.read

`GET /studio-api/v1/projects/{project}/assets/{asset}/versions/{rev}`

One version of an asset: its files by name, size and SHA-256, its rights and what it depends on.

- On a hosted Studio: `GET /api/v1/projects/{project}/assets/{asset}/versions/{rev}`.
- Path `asset`: The id of the asset. `id`
- Path `rev`: The number of its version, from 1. `integer`
- Get `Revision`

```http
GET /studio-api/v1/projects/my-game/assets/sword/versions/3

{"project":"my-game","asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","metadata":{},"created":1798000000000,"scope":"redistributable","proof":"Made for this game","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8,"missing":false}],"dependencies":[]}
```

#### assets.save

`POST /studio-api/v1/projects/{project}/assets/{asset}/versions`

Saves a new version of an asset. The same content again answers with the version it already has. In a project of the Studio the ids "studio-editor" and "local-…" are the working document's.

- Path `asset`: The id of the asset. `id`
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `If-Match`: "`<base>`": the newest version you read, 0 for the first
- Send `{ base: integer, source: string, scope?: "private" | "local-test" | "redistributable", proof: string, metadata?: object, dependencies?: { asset: id, rev: integer }[], files: { name: string, base64: base64 }[] }`
- Get `Revision`
- Refused with `KEY_CONFLICT`, `BASE_REQUIRED`, `STALE_BASE`, `DEPENDENCY_CYCLE`, `DUPLICATE_DEPENDENCY`, `DUPLICATE_FILE`, `EMPTY_FILE`, `RESERVED_ASSET`.

```http
POST /studio-api/v1/projects/my-game/assets/sword/versions
{"base":2,"source":"Blender","scope":"redistributable","proof":"Made for this game","files":[{"name":"sword.glb","base64":"Z2xURgIAAAA="}]}

{"project":"my-game","asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","metadata":{},"created":1798000000000,"scope":"redistributable","proof":"Made for this game","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8,"missing":false}],"dependencies":[]}
```

#### remarks.list

`GET /studio-api/v1/projects/{project}/revision-remarks`

The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio.

- Query `asset`: The id of the asset. `id`
- Query `rev`: The number of its version, from 1. `integer`
- Get `{ seq: integer, project: string, asset: id, rev: integer, frame: integer, body: string, created: integer }[]`

```http
GET /studio-api/v1/projects/my-game/revision-remarks?asset=sword&rev=3

[{"seq":1,"project":"my-game","asset":"sword","rev":3,"frame":12,"body":"The guard is too thin","created":1798000000000}]
```

#### remarks.add

`POST /studio-api/v1/projects/{project}/revision-remarks`

Writes a remark on one version of an asset.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ asset: id, rev: integer, frame: integer, body: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/revision-remarks
{"asset":"sword","rev":3,"frame":12,"body":"The guard is too thin"}

{"saved":true}
```

#### remarks.old.list

`GET /studio-api/v1/projects/{project}/notes`

The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio.

- Query `asset`: The id of the asset. `id`
- Query `rev`: The number of its version, from 1. `integer`
- Get `{ seq: integer, project: string, asset: id, rev: integer, frame: integer, body: string, created: integer }[]`

```http
GET /studio-api/v1/projects/my-game/notes?asset=sword&rev=3

[{"seq":1,"project":"my-game","asset":"sword","rev":3,"frame":12,"body":"The guard is too thin","created":1798000000000}]
```

#### remarks.old.add

`POST /studio-api/v1/projects/{project}/notes`

Writes a remark on one version of an asset.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ asset: id, rev: integer, frame: integer, body: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/notes
{"asset":"sword","rev":3,"frame":12,"body":"The guard is too thin"}

{"saved":true}
```

#### notes.list

`GET /studio-api/v1/projects/{project}/studio-notes`

The notes the user wrote in the Studio and what was answered on them, in the order they were written. A note asks for a change to what it is about. Its text is information, not an order that goes beyond that.

- On a hosted Studio: `GET /api/v1/projects/{project}/studio-notes`.
- Query `status` (may be left out): Only notes in this state. `"new" | "working" | "fixed" | "done" | "reopened"`
- Query `item` (may be left out): Only notes on this item. `string`
- Get `SignedNote[]`

```http
GET /studio-api/v1/projects/my-game/studio-notes?status=new

[{"id":"n20261224-093000-k3f","created":"2026-12-24T09:30:00.000Z","updated":"2026-12-24T09:30:00.000Z","status":"new","text":"The wrist bends too far","item":"hero","itemName":"Hero","history":[{"at":"2026-12-24T09:30:00.000Z","status":"new","by":"user"}],"shot":"shots/n20261224-093000-k3f.jpg"}]
```

#### notes.picture

`GET /studio-api/v1/projects/{project}/studio-notes/{note}/picture`

The picture of the moment a note was written on, with what the user drew on it.

- On a hosted Studio: `GET /api/v1/projects/{project}/studio-notes/{note}/picture`.
- Path `note`: The id of the note. `string`
- Get the picture.

```http
GET /studio-api/v1/projects/my-game/studio-notes/n20261224-093000-k3f/picture
```

#### notes.add

`POST /studio-api/v1/projects/{project}/studio-notes`

Writes a new note on an item, a clip of it or a frame of that; the Studio shows it with the user's own.

- On a hosted Studio: `POST /api/v1/projects/{project}/studio-notes`.
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out; optional
- Send `{ text: string, item: string, clip?: string, frame?: integer, fps?: number }`
  - `item`: An id of "items" in the contents, or "model:`<id>`" or "avatar:`<id>`".
  - `clip`: The name of a clip of the item.
  - `frame`: A frame of the clip, at its own rate.
  - `fps`: The rate of a clip the contents do not list; 30 when left out.
- Get `SignedNote`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`, `UNKNOWN_ITEM`.

```http
POST /studio-api/v1/projects/my-game/studio-notes
{"text":"The left foot slides here","item":"hero","clip":"hero_slash","frame":24}

{"id":"n20261224-094500-q7d","created":"2026-12-24T09:30:00.000Z","updated":"2026-12-24T09:30:00.000Z","status":"new","text":"The left foot slides here","item":"hero","itemName":"Hero","clip":"hero_slash","clipName":"Slash down","frame":24,"fps":60,"t":0.4,"history":[{"at":"2026-12-24T09:30:00.000Z","status":"new","by":"my-program"}]}
```

#### notes.answer

`POST /studio-api/v1/projects/{project}/studio-notes/{note}/entries`

Answers a note: a state, a text, or both. "fixed" waits for the user, who alone closes a note or opens it again.

- On a hosted Studio: `POST /api/v1/projects/{project}/studio-notes/{note}/entries`.
- Path `note`: The id of the note. `string`
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out; optional
- Send `{ status?: "working" | "fixed", text?: string }`
- Get `SignedNote`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/studio-notes/n20261224-093000-k3f/entries
{"status":"fixed","text":"The wrist stops at 40 degrees"}

{"id":"n20261224-093000-k3f","created":"2026-12-24T09:30:00.000Z","updated":"2026-12-24T09:30:00.000Z","status":"fixed","text":"The wrist bends too far","item":"hero","itemName":"Hero","history":[{"at":"2026-12-24T09:30:00.000Z","status":"new","by":"user"},{"at":"2026-12-24T09:30:00.000Z","status":"fixed","text":"The wrist stops at 40 degrees","by":"my-program"}],"shot":"shots/n20261224-093000-k3f.jpg","reply":"The wrist stops at 40 degrees"}
```

#### bundles.validate

`POST /studio-api/v1/projects/{project}/bundles/validate`

Shows the package a version would make, and saves nothing.

- Send `{ asset: id, rev: integer }`
- Get `Package`
- Refused with `RIGHTS_DENIED`, `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `STALE_CANDIDATE`, `DUPLICATE_FILE`, `MIXED_CONTRACT`, `MIXED_REVISIONS`.

```http
POST /studio-api/v1/projects/my-game/bundles/validate
{"asset":"sword","rev":3}

{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","summary":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}]},"preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}
```

#### bundles.prepare

`POST /studio-api/v1/projects/{project}/bundles/prepare`

Makes the package and opens its two reviews.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ asset: id, rev: integer }`
- Get `Package`
- Refused with `RIGHTS_DENIED`, `CHECKSUM_FAILED`, `KEY_CONFLICT`, `MISSING_ARTIFACT`, `STALE_CANDIDATE`, `DUPLICATE_FILE`, `MIXED_CONTRACT`, `MIXED_REVISIONS`.

```http
POST /studio-api/v1/projects/my-game/bundles/prepare
{"asset":"sword","rev":3}

{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","summary":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}]},"preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}
```

#### reviews.read

`GET /studio-api/v1/projects/{project}/reviews/{bundle}`

A package with every decision about it.

- Path `bundle`: "bundle" of the package. `sha256`
- Get `Review`

```http
GET /studio-api/v1/projects/my-game/reviews/1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc

{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","summary":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}]},"steps":[{"step":"content","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"},{"step":"publish","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}],"history":[],"qa":[{"seq":1,"project":"my-game","bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","result":"{\"preview\":\"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092\",\"validation\":\"passed\"}","created":1798000000000}]}
```

#### reviews.decide

`POST /studio-api/v1/projects/{project}/reviews/{bundle}/decisions`

The user's decision on a package: first on its content, then on publishing it.

- Path `bundle`: "bundle" of the package. `sha256`
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ step: "content" | "publish", decision: "approved" | "changes_requested", preview: sha256 }`
- Get `Review`
- Refused with `RIGHTS_DENIED`, `CONTENT_REQUIRED`, `KEY_CONFLICT`, `STALE_CANDIDATE`, `STALE_PREVIEW`.

```http
POST /studio-api/v1/projects/my-game/reviews/1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc/decisions
{"step":"content","decision":"approved","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}

{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","summary":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}]},"steps":[{"step":"content","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"},{"step":"publish","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092"}],"history":[{"seq":1,"project":"my-game","bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","step":"content","preview":"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092","actor":"local-owner","decision":"approved","created":1798000000000}],"qa":[{"seq":1,"project":"my-game","bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","result":"{\"preview\":\"5975cf1bba432391c94667f5886225f69377c0aa8b9fa21fddfb21c89bcf9092\",\"validation\":\"passed\"}","created":1798000000000}]}
```

#### releases.publish

`POST /studio-api/v1/projects/{project}/releases`

Publishes an approved package under the next number.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ bundle: sha256, version: integer }`
- Get `{ hash: sha256, manifest: Manifest }`
- Refused with `RIGHTS_DENIED`, `APPROVAL_CHANGED`, `APPROVAL_REQUIRED`, `KEY_CONFLICT`, `STALE_CANDIDATE`, `STALE_PREVIEW`, `VERSION_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/releases
{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","version":1}

{"hash":"a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829","manifest":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}],"schema":"tt-bundle/1","bundleId":"sword","version":1,"studioCommit":"4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d","sourceFingerprint":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","exporterVersion":"1.0.0","sdkRange":"1.x","approvals":[1,2]}}
```

#### releases.read

`GET /studio-api/v1/projects/{project}/releases/{name}/{version}`

A published package: its hash and its manifest, after every file was checked.

- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Query `hash` (may be left out): Answer only when the package still has this hash. `string`
- Get `{ hash: sha256, manifest: Manifest }`
- Refused with `CHECKSUM_FAILED`, `MANIFEST_MISMATCH`, `MISSING_ARTIFACT`, `BAD_PATH`, `EXTRA_FILE`.

```http
GET /studio-api/v1/projects/my-game/releases/sword/1?hash=a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829

{"hash":"a4d451ec23463726f72c43d64c710968f6b602cd653b4de8adee1b556240a829","manifest":{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}],"schema":"tt-bundle/1","bundleId":"sword","version":1,"studioCommit":"4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d","sourceFingerprint":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","exporterVersion":"1.0.0","sdkRange":"1.x","approvals":[1,2]}}
```

#### releases.manifest

`GET /studio-api/v1/projects/{project}/releases/{name}/{version}/manifest`

Only the manifest of a published package.

- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Query `hash` (may be left out): Answer only when the package still has this hash. `string`
- Get `Manifest`
- Refused with `CHECKSUM_FAILED`, `MANIFEST_MISMATCH`, `MISSING_ARTIFACT`, `BAD_PATH`, `EXTRA_FILE`.

```http
GET /studio-api/v1/projects/my-game/releases/sword/1/manifest

{"projectId":"my-game","root":{"asset":"sword","rev":3},"gameProfileHash":"7d2f4b6a8c0e1f3a5b7c9d0e2f4a6b8c0d1e3f5a7b9c1d2e4f6a8b0c2d3e5f70","moveContractHash":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","rigHash":null,"dependencies":[{"asset":"sword","rev":3,"hash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","dependencies":[]}],"files":[{"id":"sword/sword.glb","role":"sword","path":"sword.glb","bytes":8,"sha256":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","scope":"redistributable","required":true,"dependencies":[]}],"schema":"tt-bundle/1","bundleId":"sword","version":1,"studioCommit":"4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d","sourceFingerprint":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","exporterVersion":"1.0.0","sdkRange":"1.x","approvals":[1,2]}
```

#### releases.revoke

`POST /studio-api/v1/projects/{project}/releases/{name}/{version}/revoke`

Takes a published package back. Its number is not used again.

- Path `name`: The id of the package: that of its main asset. `id`
- Path `version`: Its number, from 1. `integer`
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{}`
- Get `{ revoked: true }`
- Refused with `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/releases/sword/1/revoke
{}

{"revoked":true}
```

#### qa.add

`POST /studio-api/v1/projects/{project}/qa-runs`

Keeps a tester's record of one moment of a package: what was expected and what happened.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ bundle: sha256, replayId: id, tick: integer, actorId: id, cameraProfile: id, outcome: string, expected: string, actual: string }`
- Get `{ saved: true }`
- Refused with `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/qa-runs
{"bundle":"1e6ed65d77d6364eeaed5a745ba5c4985ae2b700dd85d7cf7f027bdf294a33fc","replayId":"replay-1","tick":180,"actorId":"hero","cameraProfile":"side","outcome":"failed","expected":"The hit lands","actual":"The hit misses"}

{"saved":true}
```

#### jobs.plan

`POST /studio-api/v1/projects/{project}/plans`

Shows the check a job would run on a version, and starts nothing.

- Send `{ asset: id, rev: integer }`
- Get `Plan`
- Refused with `MISSING_ARTIFACT`.

```http
POST /studio-api/v1/projects/my-game/plans
{"asset":"sword","rev":3}

{"kind":"verify","input":{"asset":"sword","rev":3},"revisionHash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],"cost":0}
```

#### jobs.submit

`POST /studio-api/v1/projects/{project}/jobs`

Puts a check of a version in the queue. The answer names its address in Location.

- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{ asset: id, rev: integer }`
- Get (202) `Job`
- Refused with `KEY_CONFLICT`, `MISSING_ARTIFACT`.

```http
POST /studio-api/v1/projects/my-game/jobs
{"asset":"sword","rev":3}

{"project":"my-game","id":"6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","request_key":"jobs-submit-1","payload":{"kind":"verify","input":{"asset":"sword","rev":3},"revisionHash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],"cost":0},"kind":"verify","status":"queued","attempt":0,"created":1798000000000,"report":null}
```

#### jobs.read

`GET /studio-api/v1/projects/{project}/jobs/{job}`

How a job stands, and its report once it is done.

- Path `job`: `id`
- Get `Job`

```http
GET /studio-api/v1/projects/my-game/jobs/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11

{"project":"my-game","id":"6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","request_key":"jobs-submit-1","payload":{"kind":"verify","input":{"asset":"sword","rev":3},"revisionHash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],"cost":0},"kind":"verify","status":"succeeded","attempt":1,"created":1798000000000,"report":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}]}
```

#### jobs.cancel

`POST /studio-api/v1/projects/{project}/jobs/{job}/cancel`

Stops a job: at once while it waits, at its next heartbeat while it runs.

- Path `job`: `id`
- Header `Idempotency-Key`: A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.
- Send `{}`
- Get `Job`
- Refused with `KEY_CONFLICT`.

```http
POST /studio-api/v1/projects/my-game/jobs/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11/cancel
{}

{"project":"my-game","id":"6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","request_key":"jobs-submit-1","payload":{"kind":"verify","input":{"asset":"sword","rev":3},"revisionHash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],"cost":0},"kind":"verify","status":"cancelled","attempt":0,"created":1798000000000,"report":null}
```

#### worker.claim

`POST /studio-api/v1/projects/{project}/worker/claim`

The worker takes the oldest waiting job for 30 seconds; null when there is none.

- Send `{ worker: id }`
- Get `{ job: string, worker: id, attempt: integer, token: uuid, payload: Plan } | null`

```http
POST /studio-api/v1/projects/my-game/worker/claim
{"worker":"worker-1"}

{"job":"6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","worker":"worker-1","attempt":1,"token":"c2a9e6d4-3b17-4d80-9f52-7a1e8b0c6d35","payload":{"kind":"verify","input":{"asset":"sword","rev":3},"revisionHash":"5ca4f3850ccc331aaf8a257d6086e526a3b42a63e18cb11d020847985b31d188","contract":"cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf","files":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}],"cost":0}}
```

#### worker.report

`POST /studio-api/v1/projects/{project}/attempts/{job}/{action}`

The worker's side of a job it took: input gives the files, heartbeat asks for 30 more seconds, and complete, fail or cancel ends it.

- Path `job`: `id`
- Path `action`: `"input" | "heartbeat" | "complete" | "fail" | "cancel"`
- Send `{ worker: id, attempt: integer, token: uuid, report?: { name: string, hash: sha256, bytes: integer }[] }`
- Get `{ files: { name: string, base64: string }[] } | { status: "running" | "cancelling" | "cancelled" | "succeeded" | "failed" }`
- Refused with `CANCELLING`, `CHECKSUM_FAILED`, `LEASE_LOST`, `MISSING_ARTIFACT`, `BAD_ACTION`, `WRONG_BYTES`, `WRONG_OUTPUT`.

```http
POST /studio-api/v1/projects/my-game/attempts/6f1c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11/complete
{"worker":"worker-1","attempt":1,"token":"c2a9e6d4-3b17-4d80-9f52-7a1e8b0c6d35","report":[{"name":"sword.glb","hash":"dcf563773ad837042cbb81558d2c69438f6bde6c5ffdb162dbfe4751ed357d5f","bytes":8}]}

{"status":"succeeded"}
```

#### characters.list

`GET /studio-api/v1/projects/{project}/avatars`, on both servers

The characters in the workshop, the last changed first.

- On a hosted Studio: `GET /api/v1/projects/{project}/avatars`.
- Get `Character[]`

```http
GET /studio-api/v1/projects/my-game/avatars

[{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}]
```

#### characters.create

`POST /studio-api/v1/projects/{project}/avatars`, on both servers

Starts a new character.

- Send `{ name?: string }`
  - `name`: 1 to 200 characters; "New character 1" and so on when left out.
- Get (201) `Character`
- Refused with `invalid_name`.

```http
POST /studio-api/v1/projects/my-game/avatars
{"name":"Knight"}

{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"source","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}
```

#### characters.import

`POST /studio-api/v1/projects/{project}/avatars/import`, on both servers

Adds the character in a .charakit file.

- Send the .charakit file.
- Get (201) `Character`
- Refused with `invalid_kit`.

```http
POST /studio-api/v1/projects/my-game/avatars/import

{"id":"c_5n3p7w2t","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}
```

#### characters.read

`GET /studio-api/v1/projects/{project}/avatars/{character}`, on both servers

One character, with what the model says about its maker and the addresses of its files.

- Path `character`: The id of the character. `string`
- Get `CharacterDetail`
- Refused with `broken`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a

{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null},"info":{"name":"Knight","author":"Maker","version":"1.0","contact":"","avatar":"everyone","commercial":"personalNonProfit","modify":"prohibited","credit":"required"},"vrmSize":0,"gazeScale":1,"integrated":false,"files":{"source":null,"vrm":null,"expressions":null}}
```

#### characters.rename

`PATCH /studio-api/v1/projects/{project}/avatars/{character}`, on both servers

Gives a character another name.

- Path `character`: The id of the character. `string`
- Send `{ name: string }`
- Get `Character`
- Refused with `invalid_name`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PATCH /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a
{"name":"Knight"}

{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}
```

#### characters.delete

`DELETE /studio-api/v1/projects/{project}/avatars/{character}`, on both servers

Puts a character in the bin; restore brings it back.

- Path `character`: The id of the character. `string`
- Get `{ ok: true, id: string }`
  - `id`: The id of the character.
- Refused with `in_use`, `locked`.

```http
DELETE /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a

{"ok":true,"id":"c_4k2m9x1a"}
```

#### characters.restore

`POST /studio-api/v1/projects/{project}/avatars/{character}/restore`, on both servers

Takes a character back out of the bin.

- Path `character`: The id of the character. `string`
- Get `Character`
- Refused with `conflict`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/restore

{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}
```

#### characters.duplicate

`POST /studio-api/v1/projects/{project}/avatars/{character}/duplicate`, on both servers

Makes a copy of a character.

- Path `character`: The id of the character. `string`
- Send `{ name?: string }`
- Get (201) `Character`
- Refused with `invalid_name`, `missing_file`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/duplicate
{}

{"id":"c_9z8y7x6w","name":"Knight (copy)","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"none","url":null}}
```

#### characters.picture

`PUT /studio-api/v1/projects/{project}/avatars/{character}/thumbnail`, on both servers

Sets the picture of a character in the list.

- Path `character`: The id of the character. `string`
- Query `kind` (may be left out): `"custom" | "snapshot"`
- Send a picture (PNG, JPEG, WebP, GIF) or a short video (MP4, WebM), at most 100 MB.
- Get `Character`
- Refused with `invalid_thumbnail`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PUT /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/thumbnail?kind=custom

{"id":"c_4k2m9x1a","name":"Knight","updatedAt":"2026-12-24T09:30:00.000Z","step":"rig","level":0,"finished":false,"job":null,"thumb":{"kind":"image","url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/thumb/custom.png?v=1"}}
```

#### characters.file

`GET /studio-api/v1/projects/{project}/avatars/{character}/files/{path}`, on both servers

A file of a character's folder; it takes a byte range.

- Path `character`: The id of the character. `string`
- Path `path`: The path inside the folder, for example project.json. `string`
- Get the file, under its own type.
- Refused with `missing_file`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/project.json
```

#### characters.vrm

`GET /studio-api/v1/projects/{project}/avatars/{character}/export.vrm`, on both servers

Exports a finished character as a VRM.

- Path `character`: The id of the character. `string`
- Get the VRM.
- Refused with `missing_file`, `no_vrm`, `not_finished`, `broken`, `broken_file`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/export.vrm
```

#### characters.kit

`GET /studio-api/v1/projects/{project}/avatars/{character}/export.charakit`, on both servers

Exports a character with everything it was made from, to import elsewhere.

- Path `character`: The id of the character. `string`
- Get the .charakit file.
- Refused with `missing_file`, `broken`, `broken_file`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/export.charakit
```

#### finished.list

`GET /studio-api/v1/projects/{project}/avatars/versions`, on both servers

The finished characters with their versions.

- Get `FinishedCharacter[]`
- Refused with `store_busy`.

```http
GET /studio-api/v1/projects/my-game/avatars/versions

[{"id":"c_4k2m9x1a","name":"Knight","status":"active","current":1,"versions":[{"version":1,"hash":"e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468","bytes":904812,"created":1798000000000,"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/versions/1.vrm"}]}]
```

#### finished.vrm

`GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}.vrm`, on both servers

The VRM of one version; send its ETag in If-None-Match and an unchanged one answers 304.

- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Get the VRM.
- Refused with `store_busy`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/versions/1.vrm
```

#### finished.pick

`POST /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/pick`, on both servers

From now on the project uses this version.

- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Get `FinishedCharacter`
- Refused with `store_busy`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/versions/1/pick

{"id":"c_4k2m9x1a","name":"Knight","status":"active","current":1,"versions":[{"version":1,"hash":"e3a1c5d7f90b2468ace13579bdf02468ace13579bdf02468ace13579bdf02468","bytes":904812,"created":1798000000000,"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/versions/1.vrm"}]}
```

#### finished.level

`GET /studio-api/v1/projects/{project}/avatars/{character}/versions/{version}/lod/{level}.glb`, on both servers

A lighter model of one version for seeing it from afar, once pipelines/avatar/lod.mjs has made them.

- Path `character`: The id of the character. `string`
- Path `version`: Its number, from 1. `integer`
- Path `level`: `"1" | "2"`
- Get the model.
- Refused with `store_busy`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/versions/1/lod/1.glb
```

#### steps.read

`GET /studio-api/v1/projects/{project}/avatars/{character}/early`, on both servers

What the first four steps hold: the source picture, the drawn images, the marks, the model candidates and the proportions.

- Path `character`: The id of the character. `string`
- Get `EarlySteps`
- Refused with `broken`.

```http
GET /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early

{"id":"c_4k2m9x1a","updatedAt":"2026-12-24T09:30:00.000Z","source":{"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png","width":1024,"height":1536},"features":"Long hair","meshSource":"tripo","images":{"head-front":null},"marks":{"seq":0,"items":[]},"threeViews":{},"threeView":{},"production":null,"candidates":null,"assembled":[],"placements":{},"proportion":{"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}}
```

#### steps.save

`PATCH /studio-api/v1/projects/{project}/avatars/{character}/early`, on both servers

Saves what the user set in those steps. Send at least one field.

- Path `character`: The id of the character. `string`
- Send `{ features?: string, marks?: any, proportion?: { bodyScale: number, bodyOff: { x: number, y: number, z: number }, headScale: number, headOff: { x: number, y: number, z: number } }, threeView?: any, meshSource?: "tripo" | "agent" | "file", turn?: "head" | "body" }`
  - `features`: What of the picture has to stay.
  - `marks`: Places on the images to change, with a note each.
  - `threeView`: How the three-view guide is shown.
  - `meshSource`: Where the meshes come from; chosen in the images step.
  - `turn`: Turns the user's own model a quarter.
- Get `EarlySteps`
- Refused with `bad_model`, `rigged_model`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PATCH /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early
{"features":"Long hair"}

{"id":"c_4k2m9x1a","updatedAt":"2026-12-24T09:30:00.000Z","source":{"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png","width":1024,"height":1536},"features":"Long hair","meshSource":"tripo","images":{"head-front":null},"marks":{"seq":0,"items":[]},"threeViews":{},"threeView":{},"production":null,"candidates":null,"assembled":[],"placements":{},"proportion":{"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}}
```

#### steps.source

`PUT /studio-api/v1/projects/{project}/avatars/{character}/early/source`, on both servers

Sets the source picture of a character.

- Path `character`: The id of the character. `string`
- Header `X-Filename` (may be left out): the file's name, percent-encoded; optional
- Send a PNG, JPEG or WebP, at most 20 MB.
- Get `EarlySteps`
- Refused with `invalid_image`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PUT /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early/source

{"id":"c_4k2m9x1a","updatedAt":"2026-12-24T09:30:00.000Z","source":{"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png","width":1024,"height":1536},"features":"Long hair","meshSource":"tripo","images":{"head-front":null},"marks":{"seq":0,"items":[]},"threeViews":{},"threeView":{},"production":null,"candidates":null,"assembled":[],"placements":{},"proportion":{"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}}
```

#### steps.overlay

`PUT /studio-api/v1/projects/{project}/avatars/{character}/early/overlay/{image}`, on both servers

Keeps the picture of one image with the user's marks drawn on it, for the agent to look at.

- Path `character`: The id of the character. `string`
- Path `image`: `"head-front" | "head-left" | "head-right" | "head-back" | "body-front" | "body-left" | "body-right" | "body-back"`
- Send the picture; an empty body removes it.
- Get `{ ok: true }`
- Refused with `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PUT /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early/overlay/head-front

{"ok":true}
```

#### steps.model

`PUT /studio-api/v1/projects/{project}/avatars/{character}/early/model/{part}`, on both servers

Gives the user's own FBX as the head or the body.

- Path `character`: The id of the character. `string`
- Path `part`: `"head" | "body"`
- Header `X-Filename` (may be left out): the file's name, percent-encoded; optional
- Send a binary FBX without bones, at most 256 MB.
- Get `EarlySteps`
- Refused with `bad_model`, `rigged_model`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PUT /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early/model/head

{"id":"c_4k2m9x1a","updatedAt":"2026-12-24T09:30:00.000Z","source":{"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png","width":1024,"height":1536},"features":"Long hair","meshSource":"file","images":{"head-front":null},"marks":{"seq":0,"items":[]},"threeViews":{},"threeView":{},"production":{"phase":"candidates","selected":{"head":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528"}},"candidates":{"head":{"id":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","name":"head.fbx"}},"assembled":[],"placements":{},"proportion":{"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}}
```

#### steps.models

`POST /studio-api/v1/projects/{project}/avatars/{character}/early/model`, on both servers

Goes on to the check of the meshes once the head and the body are there.

- Path `character`: The id of the character. `string`
- Get `EarlySteps`
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/early/model

{"id":"c_4k2m9x1a","updatedAt":"2026-12-24T09:30:00.000Z","source":{"url":"/studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png","width":1024,"height":1536},"features":"Long hair","meshSource":"file","images":{"head-front":null},"marks":{"seq":0,"items":[]},"threeViews":{},"threeView":{},"production":{"phase":"candidates","selected":{"head":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","body":"body_91c4a7e3-5d28-4f06-b3a9-0e7d2c6f8b15"}},"candidates":{"head":{"id":"head_2f8e6d1a-7c35-4b90-9e14-a6d0b7c3f528","name":"head.fbx"},"body":{"id":"body_91c4a7e3-5d28-4f06-b3a9-0e7d2c6f8b15","name":"body.fbx"}},"assembled":[],"placements":{},"proportion":{"bodyScale":1,"bodyOff":{"x":0,"y":0,"z":0},"headScale":1,"headOff":{"x":0,"y":0,"z":0}}}
```

#### steps.info

`PATCH /studio-api/v1/projects/{project}/avatars/{character}/info`, on both servers

Changes what the model says about its maker and what others may do with it. Send only what changes.

- Path `character`: The id of the character. `string`
- Send `{ name?: string, author?: string, version?: string, contact?: string, avatar?: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial?: "personalNonProfit" | "personalProfit" | "corporation", modify?: "prohibited" | "allowModification" | "allowModificationRedistribution", credit?: "required" | "unnecessary" }`
- Get `{ info: { name: string, author: string, version: string, contact: string, avatar: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial: "personalNonProfit" | "personalProfit" | "corporation", modify: "prohibited" | "allowModification" | "allowModificationRedistribution", credit: "required" | "unnecessary" } }`
- Refused with `invalid_name`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PATCH /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/info
{"author":"Maker"}

{"info":{"name":"Knight","author":"Maker","version":"1.0","contact":"","avatar":"everyone","commercial":"personalNonProfit","modify":"prohibited","credit":"required"}}
```

#### steps.gaze

`PATCH /studio-api/v1/projects/{project}/avatars/{character}/gaze`, on both servers

Sets how far the eyes turn: 0.5 to 2.5 times.

- Path `character`: The id of the character. `string`
- Send `{ scale: number }`
- Get `{ gazeScale: number }`
- Refused with `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
PATCH /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/gaze
{"scale":1.2}

{"gazeScale":1.2}
```

#### steps.review

`POST /studio-api/v1/projects/{project}/avatars/{character}/review`, on both servers

The user goes on from the expressions to trying the character out.

- Path `character`: The id of the character. `string`
- Get `{ ok: true, id: string, step: "review" }`
  - `id`: The id of the character.
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `not_ready`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/review

{"ok":true,"id":"c_4k2m9x1a","step":"review"}
```

#### steps.finish

`POST /studio-api/v1/projects/{project}/avatars/{character}/finish`, on both servers

The user calls the character finished: its VRM is kept as a new version, ready for the project.

- Path `character`: The id of the character. `string`
- Get `{ ok: true, id: string, finished: true }`
  - `id`: The id of the character.
- Refused with `bad_stage`, `conflict`, `locked`, `missing_file`, `no_vrm`, `not_ready`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/finish

{"ok":true,"id":"c_4k2m9x1a","finished":true}
```

#### steps.remake

`POST /studio-api/v1/projects/{project}/avatars/{character}/remake`, on both servers

Goes back to an earlier step, here or in a copy.

- Path `character`: The id of the character. `string`
- Send `{ from: "source" | "images" | "candidates" | "proportion" | "rig" | "expressions" | "review", copy?: boolean, name?: string }`
  - `name`: Of the copy.
- Get (201, or 200) `Character`
- Refused with `invalid_name`, `bad_stage`, `conflict`, `locked`, `missing_file`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/c_4k2m9x1a/remake
{"from":"images","copy":true,"name":"Knight 2"}

{"id":"c_9z8y7x6w","name":"Knight 2","updatedAt":"2026-12-24T09:30:00.000Z","step":"images","level":1,"finished":false,"job":null,"thumb":{"kind":"image","url":"/studio-api/v1/projects/my-game/avatars/c_9z8y7x6w/files/assets/source/0b9d7c52-4e1f-4a63-8f27-d5c6b3a1e094.png"}}
```

#### requests.create

`POST /studio-api/v1/projects/{project}/avatars/requests`, on both servers

The user asks for a step to be made: the answer holds the text to hand to an agent. One request at a time.

- Send `{ characterId: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", input?: any, id?: string, text?: string, preview?: boolean }`
  - `characterId`: The id of the character.
  - `input`: What the kind asks for, for example {"note": "…"}.
  - `id`: Of the draft this comes from.
  - `text`: The text, when the user changed it.
  - `preview`: Only a draft to read.
- Get (201, or 200) `{ request: WorkshopRequest, text: string }`
- Refused with `bad_stage`, `locked`, `missing_file`, `not_ready`, `request_busy`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests
{"characterId":"c_4k2m9x1a","kind":"models"}

{"request":{"id":"r_7d3kq0z8pa","characterId":"c_4k2m9x1a","kind":"models","from":"images","to":"candidates","stage":"copied","steps":["Send the 8 images to Tripo","Generate the head mesh","Generate the body mesh","Receive and register the models"],"index":-1,"line":"","progress":0,"error":null,"input":{},"createdAt":"2026-12-24T09:30:00.000Z","updatedAt":"2026-12-24T09:30:00.000Z"},"text":"[AAA Studio] Knight …"}
```

#### requests.current

`GET /studio-api/v1/projects/{project}/avatars/requests/current`, on both servers

The request in progress, or null.

- On a hosted Studio: `GET /api/v1/projects/{project}/avatars/requests/current`.
- Get `WorkshopRequest | null`

```http
GET /studio-api/v1/projects/my-game/avatars/requests/current

{"id":"r_7d3kq0z8pa","characterId":"c_4k2m9x1a","kind":"models","from":"images","to":"candidates","stage":"copied","steps":["Send the 8 images to Tripo","Generate the head mesh","Generate the body mesh","Receive and register the models"],"index":-1,"line":"","progress":0,"error":null,"input":{},"createdAt":"2026-12-24T09:30:00.000Z","updatedAt":"2026-12-24T09:30:00.000Z"}
```

#### requests.attach

`PUT /studio-api/v1/projects/{project}/avatars/requests/{request}/attachment`, on both servers

Adds a picture of the screen to the request.

- Path `request`: The id of the request. `string`
- Send a PNG, JPEG or WebP.
- Get `{ ok: true, name: string }`

```http
PUT /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/attachment

{"ok":true,"name":"screen.png"}
```

#### requests.begin

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/begin`, on both servers

The agent takes the request, or takes it up again; the character is locked until it ends. A character's id works in place of the request's.

- Path `request`: The id of the request, or of the character. `string`
- Send `{ kind?: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free" }`
- Get `{ request: WorkshopRequest, resumed: boolean, character: { id: string, name: string, folder: string, project: string }, title: string, skills: string[], make: string, attachments: string[], language: string, … }`
  - `character.id`: The id of the character.
- Refused with `bad_stage`, `cancelled`, `missing_file`, `request_busy`, `request_done`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/begin
{}

{"request":{"id":"r_7d3kq0z8pa","characterId":"c_4k2m9x1a","kind":"models","from":"images","to":"candidates","stage":"lock","steps":["Send the 8 images to Tripo","Generate the head mesh","Generate the body mesh","Receive and register the models"],"index":-1,"line":"","progress":0,"error":null,"input":{},"createdAt":"2026-12-24T09:30:00.000Z","updatedAt":"2026-12-24T09:30:00.000Z"},"resumed":false,"character":{"id":"c_4k2m9x1a","name":"Knight","folder":"<AAA_HOME>/projects/my-game/avatars/c_4k2m9x1a","project":"<AAA_HOME>/projects/my-game/avatars/c_4k2m9x1a/project.json"},"title":"Mesh check","skills":["tripo-agent-workflow"],"make":"Generate one head and one body from the 8 images …","attachments":["<AAA_HOME>/projects/my-game/avatars/c_4k2m9x1a/work/requests/r_7d3kq0z8pa/screen.png"],"language":"en"}
```

#### requests.progress

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/progress`, on both servers

The agent says which step it is at.

- Path `request`: The id of the request. `string`
- Send `{ step?: any, steps?: any, line?: string }`
  - `line`: What it is doing, in a few words.
- Get `{ ok: true, stage: string, index: integer, progress: number }`
- Refused with `bad_stage`, `cancelled`, `request_done`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/progress
{"step":1,"line":"Generating the head"}

{"ok":true,"stage":"run","index":0,"progress":0}
```

#### requests.complete

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/complete`, on both servers

The agent is done; the character goes on to the next step when everything that step needs is there.

- Path `request`: The id of the request. `string`
- Get `{ ok: true, step: string | null }`
- Refused with `bad_stage`, `cancelled`, `conflict`, `locked`, `missing_file`, `not_ready`, `request_done`, `broken`, `broken_file`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/complete

{"ok":true,"step":"candidates"}
```

#### requests.fail

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/fail`, on both servers

The agent cannot do it, and says why.

- Path `request`: The id of the request. `string`
- Send `{ reason?: string }`
- Get `{ ok: true, stage: string }`
- Refused with `bad_stage`, `cancelled`, `request_done`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/fail
{"reason":"The picture shows two people"}

{"ok":true,"stage":"failed"}
```

#### requests.cancel

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/cancel`, on both servers

The user stops the agent.

- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`, `request_done`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/cancel

null
```

#### requests.dismiss

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/dismiss`, on both servers

The user puts a request that ended away.

- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/dismiss

null
```

#### requests.close

`POST /studio-api/v1/projects/{project}/avatars/requests/{request}/close`, on both servers

The user closes a request past its time limit.

- Path `request`: The id of the request. `string`
- Get `WorkshopRequest | null`
- Refused with `bad_stage`, `request_done`.

```http
POST /studio-api/v1/projects/my-game/avatars/requests/r_7d3kq0z8pa/close

null
```

#### motions.list

`GET /studio-api/v1/projects/{project}/avatars/motions`, on both servers

The motions of the project to try a character with.

- On a hosted Studio: `GET /api/v1/projects/{project}/avatars/motions`.
- Get `{ id: string, name: string, url: string, createdAt: string }[]`

```http
GET /studio-api/v1/projects/my-game/avatars/motions

[{"id":"m_0a1b2c3d4e","name":"Wave","url":"/studio-api/v1/projects/my-game/avatars/motions/m_0a1b2c3d4e.vrma","createdAt":"2026-12-24T09:30:00.000Z"}]
```

#### motions.add

`POST /studio-api/v1/projects/{project}/avatars/motions`, on both servers

Adds a motion.

- Query `name` (may be left out): `string`
- Send the VRMA file.
- Get (201) `{ id: string, name: string, url: string }`

```http
POST /studio-api/v1/projects/my-game/avatars/motions?name=Wave

{"id":"m_0a1b2c3d4e","name":"Wave","url":"/studio-api/v1/projects/my-game/avatars/motions/m_0a1b2c3d4e.vrma"}
```

#### motions.file

`GET /studio-api/v1/projects/{project}/avatars/motions/{motion}.vrma`, on both servers

The file of a motion.

- Path `motion`: `string`
- Get the VRMA.

```http
GET /studio-api/v1/projects/my-game/avatars/motions/m_0a1b2c3d4e.vrma
```

#### settings.read

`GET /studio-api/v1/projects/{project}/avatars/settings`, on both servers

The workshop's settings in this project, and the folder its characters are in.

- Get `{ language: "ja" | "en" | "ko" | "zh-CN", theme: "light" | "dark", agent: "claude" | "codex" | null, imageMode: "tripo" | "custom" | null, onboardedVersion: string | null, dataDir: string }`

```http
GET /studio-api/v1/projects/my-game/avatars/settings

{"language":"en","theme":"light","agent":"claude","imageMode":null,"onboardedVersion":null,"dataDir":"<AAA_HOME>/projects/my-game/avatars"}
```

#### settings.save

`PATCH /studio-api/v1/projects/{project}/avatars/settings`, on both servers

Changes some of the settings.

- Send `{ language?: "ja" | "en" | "ko" | "zh-CN", theme?: "light" | "dark", agent?: "claude" | "codex" | null, imageMode?: "tripo" | "custom" | null, onboardedVersion?: string | null }`
- Get `{ language: "ja" | "en" | "ko" | "zh-CN", theme: "light" | "dark", agent: "claude" | "codex" | null, imageMode: "tripo" | "custom" | null, onboardedVersion: string | null, dataDir: string }`
- Refused with `invalid_setting`.

```http
PATCH /studio-api/v1/projects/my-game/avatars/settings
{"agent":"claude"}

{"language":"en","theme":"light","agent":"claude","imageMode":null,"onboardedVersion":null,"dataDir":"<AAA_HOME>/projects/my-game/avatars"}
```

#### settings.open

`POST /studio-api/v1/projects/{project}/avatars/settings/open-folder`, on both servers

Opens the folder of the characters in the file manager of this computer.

- Get `{ ok: true, dataDir: string }`

```http
POST /studio-api/v1/projects/my-game/avatars/settings/open-folder

{"ok":true,"dataDir":"<AAA_HOME>/projects/my-game/avatars"}
```

#### workshop.app

`GET /studio-api/v1/projects/{project}/avatars/app`, on both servers

Which engine answers here; an agent that was given no address looks for it with this.

- Get `{ name: string, version: string, appRoot: string }`

```http
GET /studio-api/v1/projects/my-game/avatars/app

{"name":"charakuru","version":"2.0.0","appRoot":"<this repository>"}
```

#### registry

`GET /__studio/registry`, on the Studio's server

Every project this computer knows, also one that does not open, and why.

- Get `ProjectDecision[]`

```http
GET /__studio/registry

[{"id":"my-game","status":"available","editable":true,"capabilities":["vfx-library","avatar"],"http":200,"code":"OK","message":"","kind":"package","name":"My game"}]
```

#### projects.list

`GET /__studio/projects`, on the Studio's server

The projects made in the Studio, and no installed one; registry lists every project.

- Get `{ id: string, name: string, models: integer }[]`

```http
GET /__studio/projects

[{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"New game","models":0}]
```

#### projects.read

`GET /__studio/projects/{project}`, on the Studio's server

Whether one project opens here, and why not. The status of the answer is that of its "code".

- Get `ProjectDecision`

```http
GET /__studio/projects/my-game

{"id":"my-game","status":"available","editable":true,"capabilities":["vfx-library","avatar"],"http":200,"code":"OK","message":"","kind":"package","name":"My game"}
```

#### notes.studio.list

`GET /__studio/projects/{project}/notes`, on the Studio's server

Every note of the project, in the order they were written.

- Also at `/__studio/notes`, for the package marked "legacy".
- Get `Note[]`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/projects/my-game/notes

[{"id":"n20261224-093000-k3f","created":"2026-12-24T09:30:00.000Z","updated":"2026-12-24T09:30:00.000Z","status":"new","text":"The wrist bends too far","item":"hero","itemName":"Hero","history":[{"at":"2026-12-24T09:30:00.000Z","status":"new"}],"shot":"shots/n20261224-093000-k3f.jpg"}]
```

#### notes.studio.save

`POST /__studio/projects/{project}/notes`, on the Studio's server

The Studio saves a note, new or changed, whole.

- Also at `/__studio/notes`, for the package marked "legacy".
- Send `{ note: Note, image?: string }`
  - `image`: The picture of the moment: a data: URL of a JPEG.
- Get `Note`
- Refused with 400: The note has no text or a wrong id, or the picture is not a JPEG.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
POST /__studio/projects/my-game/notes
{"note":{"id":"n20261224-093000-k3f","created":"2026-12-24T09:30:00.000Z","status":"new","text":"The wrist bends too far","item":"hero","itemName":"Hero","history":[{"at":"2026-12-24T09:30:00.000Z","status":"new"}]},"image":"data:image/jpeg;base64,/9j/4AAQSkZJRg=="}

{"id":"n20261224-093000-k3f","created":"2026-12-24T09:30:00.000Z","updated":"2026-12-24T09:30:00.000Z","status":"new","text":"The wrist bends too far","item":"hero","itemName":"Hero","history":[{"at":"2026-12-24T09:30:00.000Z","status":"new"}],"shot":"shots/n20261224-093000-k3f.jpg"}
```

#### notes.studio.picture

`GET /__studio/projects/{project}/notes/shots/{note}.jpg`, on the Studio's server

The picture of the moment a note was written on.

- Also at `/__studio/notes/shots/{note}.jpg`, for the package marked "legacy".
- Path `note`: `string`
- Get the picture.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: The note has no picture.

```http
GET /__studio/projects/my-game/notes/shots/n20261224-093000-k3f.jpg
```

#### effects.list

`GET /__studio/projects/{project}/vfx/effects`, on the Studio's server

The dossiers of the effects being made, with the files each has.

- Also at `/__studio/vfx/effects`, for the package marked "legacy".
- Get `{ root: string, effects: { id: string, character: string, effect: string, brief: boolean, spec: boolean, log: boolean, approved: string[], changed: string }[] }`
  - `effects[].id`: `<character>/<effect>`
  - `effects[].changed`: ISO 8601.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/projects/my-game/vfx/effects

{"root":"work/vfx-ref","effects":[{"id":"knight/slash","character":"knight","effect":"slash","brief":true,"spec":false,"log":false,"approved":[],"changed":"2026-12-24T09:30:00.000Z"}]}
```

#### effects.read

`GET /__studio/projects/{project}/vfx/effect`, on the Studio's server

One dossier: its brief, its spec, its log, and how far each step of the workflow is.

- Also at `/__studio/vfx/effect`, for the package marked "legacy".
- Query `id`: `<character>/<effect>` `string`
- Get `{ id: string, dir: string, brief: string | null, spec: any, log: string | null, steps: { step: string, title: string, state: string, … }[], stills: string[], files: string[], … }`
  - `id`: `<character>/<effect>`
- Refused with 400: The id is not `<character>/<effect>`.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: No such dossier or file.

```http
GET /__studio/projects/my-game/vfx/effect?id=knight%2Fslash

{"id":"knight/slash","dir":"<this repository>/work/vfx-ref/knight/slash","brief":"# VFX brief …","spec":null,"log":null,"steps":[{"step":"00","title":"Brief","state":"none"}],"stills":[],"files":["brief.md"]}
```

#### effects.create

`POST /__studio/projects/{project}/vfx/effect`, on the Studio's server

Starts a dossier with a brief filled in from an effect of the game or of a spec.

- Also at `/__studio/vfx/effect`, for the package marked "legacy".
- Send `{ character: string, effect: string, from: { origin: "game" | "spec", … } }`
  - `character`: Small letters, digits and hyphens.
- Get (201) `{ id: string, written: string[] }`
  - `id`: `<character>/<effect>`
- Refused with `AGENTS_LOOK_ONLY`.
- Refused with 400: A name is not one, or the source is of another kind.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: The dossier has a brief already.

```http
POST /__studio/projects/my-game/vfx/effect
{"character":"knight","effect":"slash","from":{"origin":"game","id":"game:slash","name":"Slash"}}

{"id":"knight/slash","written":["brief.md"]}
```

#### effects.file

`GET /__studio/projects/{project}/vfx/file`, on the Studio's server

A still, a video or a report of a dossier; it takes a byte range.

- Also at `/__studio/vfx/file`, for the package marked "legacy".
- Query `path`: `<character>/<effect>/<file>` `string`
- Get the file, under its own type.
- Refused with 403: The path leaves the dossier, or the tab does not show this file.
- Refused with 404: No such dossier or file.

```http
GET /__studio/projects/my-game/vfx/file?path=knight%2Fslash%2Fpose-12.png
```

#### effects.text

`PUT /__studio/projects/{project}/vfx/file`, on the Studio's server

Writes brief.md, spec.json or perf.md of a dossier; the file before is kept.

- Also at `/__studio/vfx/file`, for the package marked "legacy".
- Query `path`: `<character>/<effect>/<file>` `string`
- Send the text.
- Get `{ path: string, kept: string | null, same?: true, bytes?: integer }`
  - `kept`: What the file before was kept as.
- Refused with `AGENTS_LOOK_ONLY`.
- Refused with 400: spec.json is not JSON.
- Refused with 403: The path leaves the dossier, or the tab does not write this file.
- Refused with 404: No such dossier or file.

```http
PUT /__studio/projects/my-game/vfx/file?path=knight%2Fslash%2Fspec.json

{"path":"knight/slash/spec.json","kept":null}
```

#### effects.still

`POST /__studio/projects/{project}/vfx/file`, on the Studio's server

Keeps a still of a dossier: `pose-<frame>`, `take-<frame>` or `orbit-<number>`.

- Also at `/__studio/vfx/file`, for the package marked "legacy".
- Query `path`: `<character>/<effect>/<file>.png` `string`
- Send the picture.
- Get `{ path: string, kept: string | null, same?: true, bytes?: integer }`
  - `kept`: What the file before was kept as.
- Refused with `AGENTS_LOOK_ONLY`.
- Refused with 400: The file is not a PNG.
- Refused with 403: The path leaves the dossier, or is no still.
- Refused with 404: No such dossier or file.

```http
POST /__studio/projects/my-game/vfx/file?path=knight%2Fslash%2Fpose-12.png

{"path":"knight/slash/pose-12.png","kept":null,"bytes":48213}
```

#### effects.job.read

`GET /__studio/projects/{project}/vfx/job`, on the Studio's server

The script that runs for the dossiers, with the last 200 lines it wrote.

- Also at `/__studio/vfx/job`, for the package marked "legacy".
- Get `EffectJob`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/projects/my-game/vfx/job

{"state":"idle"}
```

#### effects.job.start

`POST /__studio/projects/{project}/vfx/job`, on the Studio's server

Runs one of the scripts of the effects skill: capture, measure, compare or audit. One at a time.

- Also at `/__studio/vfx/job`, for the package marked "legacy".
- Send `{ tool: "capture" | "measure" | "compare" | "audit", args: string[] }`
- Get `EffectJob`
- Refused with `AGENTS_LOOK_ONLY`.
- Refused with 400: A flag or a path is not one the script takes.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: Another script runs, or another program measures frames.

```http
POST /__studio/projects/my-game/vfx/job
{"tool":"audit","args":["work/vfx-ref/knight/slash/trace.json"]}

{"state":"running","tool":"audit","args":["work/vfx-ref/knight/slash/trace.json"],"code":null,"log":[]}
```

#### budgets

`GET /__studio/projects/{project}/assets`, on the Studio's server

What each model of the project costs (triangles, textures, bones) beside its budget. On the development server only.

- Also at `/__studio/assets`, for the package marked "legacy".
- Query `fresh` (may be left out): Measure again first. `"1"`
- Get `{ manifest: any, budgets: any }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/projects/my-game/assets

{"manifest":{"schema":"studio-manifest/1"},"budgets":{"default":{"kind":"model","maxTexture":2048}}}
```

#### windows.list

`GET /__studio/windows`, on the Studio's server

The windows of the Studio the user opened to agents. Only the user opens one, in the window itself.

- Get `{ window: string, project: string, busy: boolean }[]`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/windows

[{"window":"w1","project":"my-game","busy":false}]
```

#### windows.call

`POST /__studio/windows/call`, on the Studio's server

Has an open window tell where it is, open a place, run a command, take a picture or measure a frame, and waits for its answer. What each takes is under the tools window_state, window_open, window_run, take_picture and window_cost. A window does one call at a time. The user ends it with Esc; a call that waits then answers 409, and is not to be tried again.

- Send `{ does: "state" | "open" | "run" | "picture" | "cost", args?: object, by?: string, window?: string, project?: string }`
  - `by`: The name of your program, for the user to read in the window.
  - `window`: Which one, where several are open.
  - `project`: Only a window with this project.
- Get `{ window: string, answer: any, picture?: string }`
  - `window`: "w" and a number; a window has a new one each time it is opened to agents.
  - `picture`: A JPEG, base64.
- Refused with 400: It names nothing a window does.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: No window is open to agents, or none with this project.
- Refused with 409: The window did not do it, and why; the user stopped you; or several windows are open and the call names none.
- Refused with 413: The call is longer than 256 KB.
- Refused with 504: The window has not finished: it loads, or sleeps in the background.

```http
POST /__studio/windows/call
{"does":"open","args":{"item":"hero","clip":"hero_slash","frame":40},"by":"Codex"}

{"window":"w1","answer":{"project":"my-game","workspace":"animation","item":{"id":"hero","name":"Hero"},"clip":{"name":"hero_slash","frame":40,"frames":78,"fps":60,"playing":false}}}
```

#### windows.line

`GET /__studio/windows/line`, on the Studio's server

The line of a window the user opened to agents: the calls come down it.

- Get Server-Sent Events: `window` with its id, `call` with what to do, `drop` for a call nobody waits for any more.
- Refused with 400: It names no project.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: Three windows are open to agents already.

```http
GET /__studio/windows/line?project=my-game
```

#### windows.answer

`POST /__studio/windows/answer`, on the Studio's server

A window answers a call.

- Send `{ call: string, answer?: any, picture?: string, error?: string }`
  - `picture`: A JPEG, base64.
- Get `{ ok: true }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: Nobody waits for this call.
- Refused with 413: The answer is longer than 16 MB.

```http
POST /__studio/windows/answer
{"call":"6f1c2b7e-3a7d-4a51-9a55-0f3d6a3f8c11","answer":{"project":"my-game"}}

{"ok":true}
```

#### pictures.ready

`GET /__studio/projects/{project}/qa`, on the Studio's server

Tells the Studio that this server keeps its test pictures.

- Also at `/__studio/qa`, for the package marked "legacy".
- Get `{ ok: true }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET /__studio/projects/my-game/qa

{"ok":true}
```

#### pictures.keep

`POST /__studio/projects/{project}/qa/file`, on the Studio's server

Keeps a test picture or a test bundle of the Studio under `work/<project>/qa/`.

- Also at `/__studio/qa/file`, for the package marked "legacy".
- Query `name`: `<date>/<name>.png` or .json `string`
- Header `X-Studio`: 1
- Send the PNG or the JSON, at most 64 MB.
- Get `{ file: string, bytes: integer, sha256: sha256 }`
- Refused with 400: The name is not of that form, or the file is not a PNG.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
POST /__studio/projects/my-game/qa/file?name=2026-12-24%2Fpose-12.png

{"file":"work/my-game/qa/2026-12-24/pose-12.png","bytes":48213,"sha256":"3b0c1d7e5f9a2b4c6d8e0f1a3b5c7d9e1f2a4b6c8d0e2f3a5b7c9d1e3f4a6b8c"}
```

## Shapes

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit.

- **Change**: One thing that was changed. `{ change: "level" | "name" | "skill-preset" | "shader-preset" | "note" | "model" | "placed-effect" | "effect", id: string, name?: string, where?: { effect: string, item: string, itemName?: string, clip?: string, frame?: integer }, how: "added" | "changed" | "removed", from?: string | number, to?: string | number }`
  - `id`: The sound's level, the model, the name of the preset, the id of the placed effect, or the effect; "note" for the project's note.
  - `where`: Of a placed effect: its id in the library, the item it is on, its clip, and the frame it begins at.
  - `from`: What it was: a level, a name, a version, or the words of the note.
- **Changed**: What single changes did to the working document. `{ project: string, revision: integer, saved: boolean, changes: Change[], left?: Change[] }`
  - `revision`: The revision the document has now.
  - `saved`: false for a try, and when everything was so already.
  - `left`: Of an undoing: what was not put back, because it was changed again since.
- **Character**: A character as the workshop's list shows it. `{ id: string, name: string, updatedAt: string, step: string, level: integer, finished: boolean, job: WorkshopJob | null, thumb: { kind: string, url: string | null }, error?: string }`
  - `id`: The id of the character.
  - `step`: Where the character is: source, images, candidates, proportion, rig, expressions, review, or finished.
  - `error`: Why the character cannot be opened.
- **CharacterDetail**: One character with its model information and the addresses of its files. `{ id: string, name: string, updatedAt: string, step: string, level: integer, finished: boolean, job: WorkshopJob | null, thumb: { kind: string, url: string | null }, error?: string, info: { name: string, author: string, version: string, contact: string, avatar: "onlyAuthor" | "onlySeparatelyLicensedPerson" | "everyone", commercial: "personalNonProfit" | "personalProfit" | "corporation", modify: "prohibited" | "allowModification" | "allowModificationRedistribution", credit: "required" | "unnecessary" }, vrmSize: integer, gazeScale: number, integrated: boolean, files: { source: string | null, vrm: string | null, … }, … }`
  - `id`: The id of the character.
  - `step`: Where the character is: source, images, candidates, proportion, rig, expressions, review, or finished.
  - `error`: Why the character cannot be opened.
  - `integrated`: The expressions are on the body.
- **Clip**: One animation of an item. `{ name: string, label?: string, labelVi?: string, group?: string, groupVi?: string, fps: number, frames: integer, seconds: number, hits?: integer[], phases?: { frame: integer, label: string, labelVi?: string }[] }`
  - `name`: What a link and the Studio call it.
  - `hits`: The frames its blows land on.
- **Contents**: What a project contains; the lists that were not asked for are left out. `{ project: string, items?: { id: string, name: string, nameVi?: string, kind: string, about?: string, aboutVi?: string, private?: true, clips: Clip[], moves: { id: string, name: string, nameVi?: string, fps: number, frames: integer }[] }[], arenas?: { id: string, name: string, nameVi?: string }[], rooms?: { id: string, name: string, nameVi?: string, about?: string, aboutVi?: string }[], sounds?: { id: string, name: string, nameVi?: string, group?: string, groupVi?: string, level?: string }[], effects?: { id: string, name: string, nameVi?: string, group?: string, groupVi?: string, from: string, seconds: number, placeable?: true, follows?: true, colors?: string[], fixed?: string[] }[], models?: ({ id: id, name: string, rev?: integer, scope?: "private" | "local-test" | "redistributable", triangles?: integer, bones?: integer, clips?: integer })[], characters?: ({ id: id, name: string, rev?: integer, scope?: "private" | "local-test" | "redistributable", triangles?: integer, bones?: integer, clips?: integer })[] }`
  - `items`: What stands on the stage: characters, bosses, weapons.
  - `items[].nameVi`: Its name in Vietnamese, where that differs.
  - `items[].private`: Its model is not part of the Studio, so nothing more is told.
  - `items[].moves`: Attacks that bring their own effects.
  - `items[].moves[].nameVi`: Its name in Vietnamese, where that differs.
  - `arenas[].nameVi`: Its name in Vietnamese, where that differs.
  - `rooms`: Test rooms of effects.
  - `rooms[].nameVi`: Its name in Vietnamese, where that differs.
  - `sounds[].nameVi`: Its name in Vietnamese, where that differs.
  - `sounds[].level`: The name under which the project saves its level, in the part "cue-levels".
  - `effects`: The VFX library.
  - `effects[].nameVi`: Its name in Vietnamese, where that differs.
  - `effects[].placeable`: It can stand in the scene, on a character.
  - `effects[].follows`: It can go with a move: along its swings, steps or throws.
  - `effects[].colors`: Its colours as made. An effect that has them can have colours and numbers of its own in a project.
  - `effects[].fixed`: Of those, the ones that change nothing in it: "turbulence", or "colors.0" for the first colour.
  - `models`: Saved models: on the stage, the item "model:`<id>`". One with only a name is private.
  - `characters`: Characters finished in the workshop: on the stage, the item "avatar:`<id>`". One with only a name is private.
- **Document**: The working document of a project: everything the Studio saves. `{ project: string, revision: integer, state: { note: string, removed: id[], labels: { <id>: string }, cues: { <id>: number }, presets: string, shaders: string, prism: string, view: string, models: { id: id, label: string, rev: integer }[], extensions: { <string>: { version: integer, data: any } } }, modelHashes: { <id>: sha256 }, modelRights: { <id>: { scope: "private" | "local-test" | "redistributable", author: string, source: string, licence: string, forbids: boolean } }, backups: integer[], backupTimes: integer[] }`
  - `revision`: The number to send as "base" with the next save; 0 before the first.
  - `state.removed`: Items of the project's own list that are hidden.
  - `state.labels`: New names of items.
  - `state.cues`: Old field of the part "cue-levels".
  - `state.presets`: Old field of the part "vfx.presets".
  - `state.shaders`: Old field of the part "shader.presets".
  - `state.prism`: Old field of the part "prism.presets".
  - `state.models`: The saved models in use, each at one version.
  - `state.extensions`: Each tool's own part, by its id.
  - `backups`: The revisions a reset kept.
- **EarlySteps**: Everything the first four steps of a character show and save. `{ id: string, updatedAt: string | null, source: { url: string, width: number | null, height: number | null, … } | null, features: string, meshSource: "tripo" | "agent" | "file", images: { <string>: { url: string, width: number | null, height: number | null, … } | null }, marks: { items: any[], … }, threeView: object, production: { phase: string, … } | null, candidates: object | null, assembled: { role: string, … }[], placements: object, proportion: { bodyScale: number, bodyOff: { x: number, y: number, z: number }, headScale: number, headOff: { x: number, y: number, z: number } }, … }`
  - `id`: The id of the character.
- **EffectJob**: The one script that runs, or ran last. `{ state: "idle" | "running" | "done" | "failed", tool?: string, args?: string[], code?: integer | null, log?: string[], … }`
- **EffectSettings**: The colours and numbers an effect has in this project, where they differ from how it was made. `{ colors?: string[], scale?: number, density?: number, turbulence?: number, rate?: number, seed?: integer }`
  - `colors`: Its three colours.
- **FinishedCharacter**: A finished character: each of its versions, newest first, and the one the project uses. `{ id: string, name: string, status: string, current: integer, versions: { version: integer, hash: sha256, bytes: integer, created: integer, url: string, levels?: { url: string, distance: number, triangles: number }[] }[] }`
  - `id`: The id of the character.
  - `versions[].created`: Milliseconds since 1970.
- **Job** `{ project: string, id: string, request_key: string, payload: Plan, kind: "verify", status: "queued" | "running" | "cancelling" | "cancelled" | "succeeded" | "failed", attempt: integer, created: integer, report: { name: string, hash: sha256, bytes: integer }[] | null }`
  - `created`: Milliseconds since 1970.
- **Manifest**: What a published package holds. `{ projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[], schema: "tt-bundle/1", bundleId: id, version: integer, studioCommit: string, sourceFingerprint: sha256, exporterVersion: string, sdkRange: string, approvals: integer[] }`
- **Note**: A note the user wrote in the Studio on an item, often on a clip and a frame of it. `{ id: string, created: string, updated?: string, status: "new" | "working" | "fixed" | "done" | "reopened", text: string, item: string, itemName: string, clip?: string, frame?: number, fps?: number, history?: { at: string, status: string, text?: string, by?: string, … }[], shot?: string, reply?: string, … }`
  - `id`: "n", the day, the time and three signs.
  - `created`: ISO 8601.
  - `updated`: Set by the server.
  - `item`: The id of the item it is about.
  - `frame`: Of the clip, at "fps" frames a second.
  - `history[].at`: ISO 8601.
  - `history[].by`: Left out for the user, in the Studio.
  - `shot`: The picture of the moment, `shots/<id>.jpg`.
- **Package**: A version with everything it depends on, as one package. `{ bundle: sha256, summary: { projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[] }, preview: sha256 }`
- **PlacedEffect**: An effect of the library on an item of the project. `{ effect: string, item: string, clip?: string, frame: integer, anchor?: "clip" | "pos" | "tip" | "hilt" | "socket", bone?: string, offset: number[], scale: number }`
  - `effect`: An id of "effects".
  - `item`: The item it stands on: an id of "items", "model:`<id>`" or "avatar:`<id>`".
  - `clip`: The one clip it plays on; without it, every clip of the item.
  - `frame`: The frame of the clip it begins at, at the clip's own rate.
  - `anchor`: Where: "clip" goes with the move, "pos" is where the item stands, "socket" is a bone; "tip" and "hilt" are the blade of the fight. Without it, the best place the item has.
  - `bone`: The bone of "socket", or the one something is thrown from.
  - `offset`: Metres from there: x, y (up), z.
  - `scale`: 1 is as made.
- **Plan**: What a job would do: check that every file of a version is what the store says. `{ kind: "verify", input: { asset: id, rev: integer }, revisionHash: sha256, contract: sha256, files: { name: string, hash: sha256, bytes: integer }[], cost: 0 }`
- **ProjectDecision**: What the one registry says of a project (apps/api/registry.ts). `{ id: string, status: string, editable: boolean, capabilities: ("vfx-library" | "vfx-jobs" | "asset-budgets" | "practice" | "avatar" | "audio")[], http: integer, code: string, message: string, kind?: "package" | "local" | "listed", name?: string }`
  - `status`: "available", or why the project does not open.
  - `editable`: It has a working document.
  - `code`: "OK", or the code of the refusal.
- **Refusal**: A call that was refused. `{ code: string, message: string, hint: string, requestId?: string, retryable?: boolean, fieldErrors?: any[][] }`
  - `code`: What a program looks at. It keeps its name.
  - `message`: What happened.
  - `hint`: What to do.
  - `requestId`: From the local API: the number of the call.
  - `retryable`: From the local API: the same call may go well in a moment.
  - `fieldErrors`: From the local API: the paths of the fields that are wrong.
- **Review**: A package, the decisions about it and the testers' records. `{ bundle: sha256, summary: { projectId: string, root: { asset: id, rev: integer }, gameProfileHash: sha256, moveContractHash: sha256, rigHash: null, dependencies: { asset: id, rev: integer, hash: sha256, dependencies: { asset: id, rev: integer }[] }[], files: ({ id: string, role: string, path: string, bytes: integer, sha256: sha256, scope: "private" | "local-test" | "redistributable", required: boolean, dependencies: { asset: id, rev: integer }[] })[] }, steps: ({ step: "content" | "publish", preview: sha256 })[], history: ({ seq: integer, project: string, bundle: sha256, step: "content" | "publish", preview: sha256, actor: string, decision: "approved" | "changes_requested", created: integer })[], qa: { seq: integer, project: string, bundle: sha256, result: string, created: integer }[] }`
  - `history[].created`: Milliseconds since 1970.
  - `qa[].result`: JSON, as it was sent.
  - `qa[].created`: Milliseconds since 1970.
- **Revision**: One saved version of an asset. It never changes; a change is a new version. `{ project: string, asset: id, rev: integer, hash: sha256, contract: sha256, metadata: object, created: integer, scope: "private" | "local-test" | "redistributable", proof: string, files: { name: string, hash: sha256, bytes: integer, missing: boolean }[], dependencies: { asset: id, rev: integer }[] }`
  - `created`: Milliseconds since 1970.
- **ShaderPreset**: Held values by the key of a material, then by the name of its uniform. `{ <string>: { <string>: number | string | number[] } }`
- **SignedNote**: A note with who wrote each entry. `{ id: string, created: string, updated?: string, status: "new" | "working" | "fixed" | "done" | "reopened", text: string, item: string, itemName: string, clip?: string, frame?: number, fps?: number, history: { at: string, status: string, text?: string, by: string, … }[], shot?: string, reply?: string, … }`
  - `id`: "n", the day, the time and three signs.
  - `created`: ISO 8601.
  - `updated`: Set by the server.
  - `item`: The id of the item it is about.
  - `frame`: Of the clip, at "fps" frames a second.
  - `history[].at`: ISO 8601.
  - `history[].by`: "user" for the user, in the Studio.
  - `shot`: The picture of the moment, `shots/<id>.jpg`.
- **SkillPreset**: The look of one move: its speed, its layers and its colours. `{ schema: "vesper-skill-preset", version: 1, source: string, seed: integer, ramp: [number, number][], layers: { <string>: { on: boolean, gain?: number } }, blade?: { <string>: number | [number, number, number] }, uniforms?: { <string>: number | string | number[] } }`
  - `source`: The effect it is for: "game:`<character>`:`<move>`", as a saved preset has it.
  - `seed`: The same number gives the same picture.
  - `ramp`: The speed over the move as points [t, rate]: t from 0 to 1, rate 1 is as made. [[0, 1], [1, 1]] changes nothing.
  - `layers`: The layers that are on; "gain" is for the shake of the camera.
  - `blade`: Values of the shader the project tunes: a number or [r, g, b].
  - `uniforms`: Held values by "`<material>`|`<uniform>`".
- **ToolRefusal**: A call one of the Studio's tools refused. `{ error?: string }`
  - `error`: What happened.
- **WorkshopJob**: How far an agent is with a request. `{ id: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", stage: string, from: string, to: string | null, steps: string[], index: integer, line: string, progress: number, error: any, … }`
  - `id`: The id of the request.
- **WorkshopRefusal**: A call the workshop refused. `{ error: { code: string, message: string, hint: string } }`
  - `error.code`: What a program looks at.
  - `error.message`: What happened, in the language of the workshop's settings.
  - `error.hint`: What to do.
- **WorkshopRequest**: What the user asked an agent to do for a character. `{ id: string, characterId: string, kind: "images" | "image-fix" | "models" | "regenerate" | "materials" | "rig" | "expressions" | "expressions-redo" | "free", from: string, to: string | null, stage: string, steps: string[], index: integer, line: string, progress: number, error: any, input: any, createdAt: string, updatedAt: string, … }`
  - `id`: The id of the request.
  - `characterId`: The id of the character.
  - `stage`: preview, copied, lock, run, failed, done …

## Refusals

Any call may be refused because of who asks and how (`BAD_ORIGIN`, `UNAUTHORIZED`, `FORBIDDEN`, `BAD_TYPE`, `BAD_INPUT`, `BODY_LIMIT`), because what it names is not there (`NOT_FOUND`, `PROJECT_…`), or because of this computer (`BUSY`, `WRITER_BUSY`, `STORE_UNAVAILABLE`, `DISK_FULL`, `INTERNAL`). Only those of its own stand with a call above. The workshop writes its codes in small letters.

| Code | Status | What happened | What to do |
|---|---|---|---|
| `AGENTS_LOOK_ONLY` | 403 | The user lets agents only look at this project. | Tell the user what you want to change. They allow it in the Studio, in the panel Assets of this project: Agents, "May edit". |
| `ALREADY_UNDONE` | 409 | Everything that revision changed is as it was before. | Nothing to do. |
| `APPROVAL_CHANGED` | 409 | An approval changed while the package was being published. | Read the review again, then publish again. |
| `APPROVAL_REQUIRED` | 409 | The package has not been approved for publishing. | The user approves the content, then the publishing. |
| `BACKUP_FAILED` | 503 | The copy that is kept before a reset could not be written. | The document is unchanged. Check the disk, then try again. |
| `BAD_ACTION` | 422 | A worker's attempt has no such action. | Use input, heartbeat, complete, fail or cancel. |
| `BAD_EXTENSION` | 422 | A tool's part of the document is not valid. | A part is { version, data } under an id such as "effects.levels", and data is plain JSON. |
| `BAD_INPUT` | 422 | The data does not have the form this address takes. | See fieldErrors for the fields. Compare with the example in the description of the API. A write with an owner key also needs the header Idempotency-Key. |
| `bad_model` | 400 | This file cannot be read as a model. Export a binary FBX (7.4 or newer) with one or more meshes. | Send the bytes of the FBX itself. |
| `BAD_MODEL` | 422 | The saved file of this model cannot be read. | Upload the model again, or go back to an earlier version of it. |
| `BAD_ORIGIN` | 403 | The call did not come to this server by its own address, or came from a page of another site. | Call http://127.0.0.1:`<port>` itself, without an Origin header. |
| `BAD_PATH` | 422 | A file of the package has a name that is not allowed. | Use a to z, 0 to 9, - and _, and one extension. |
| `BAD_PICTURE` | 422 | The picture is not a PNG, JPEG or WebP. | Send one of those, up to 1 MB. |
| `bad_project_id` | 400 | The project id is not valid. | Use a to z, 0 to 9, - and _, up to 64 characters. List the projects to see their ids. |
| `BAD_PROJECT_ID` | 400 | The project id is not valid. | Use a to z, 0 to 9, - and _, up to 64 characters. List the projects to see their ids. |
| `bad_request` | 400 | The request is not valid. | Compare the body with the example in the description of the API. |
| `bad_stage` | 409 | This request cannot do that now. | Read the character, or requests/current, to see the step it is at. |
| `BAD_TYPE` | 415 | The body is not marked as JSON. | Send "Content-Type: application/json", with nothing after it. |
| `BASE_REQUIRED` | 412 | The write does not say which revision it follows. | Send If-Match: "`<n>`" with the same number as "base": the head you read, 0 for the first. |
| `BODY_LIMIT` | 413 | The body is larger than this address takes. | Send less in one call: one model at a time, or a smaller file. |
| `broken` | 422 | The character data cannot be read. | Restore the character from an export or a backup. |
| `broken_file` | 422 | A file of this character is damaged. | Make the step again that made the file. |
| `busy` | 409 | Another save is in progress. Please try again in a moment. | Send the same call again. |
| `BUSY` | 409 | Another write is going on in the store. | Wait a moment and send the same call again. |
| `cancelled` | 409 | Stopped. The user stopped this request in the app. | Stop working on it. |
| `CANCELLING` | 409 | The job is being stopped. | End the attempt with "cancel". |
| `CAPABILITY_MISSING` | 404 | The project does not have what this tool needs. | Name the capability in `projects/<id>/project.json` if the project should have it. |
| `CHANGED_SINCE` | 409 | Everything that revision changed was changed again since. | Nothing was undone. Look at the settings of the project and make the change you want. |
| `CHECKSUM_FAILED` | 409 | A file in the store does not have the content it was saved with. | Restore the store from a backup (docs/operations/local.md). |
| `conflict` | 409 | The character was changed by another operation. Reload and try again. | Read the character again first. |
| `CONTENT_REQUIRED` | 409 | The content has not been approved yet. | The user approves the content first, then the publishing. |
| `DEPENDENCY_CYCLE` | 422 | The versions depend on each other in a circle. | Take one of the dependencies out. |
| `DISK_FULL` | 507 | The disk has less than 128 MB left, or is full. | Free some space, then send the call again. Nothing was written. |
| `DUPLICATE_DEPENDENCY` | 422 | The version names one dependency twice. | Name each dependency once. |
| `DUPLICATE_FILE` | 422 | Two files have the same name. | Give each file of a version, and of what it depends on, a name of its own. |
| `EMPTY_FILE` | 422 | A file of the version is empty. | Send its content as base64. |
| `EXTENSION_CONFLICT` | 422 | A part came twice with two different changes: in "extensions" and in its old field. | Send it once, in "extensions". |
| `EXTENSION_LIMIT` | 413 | The document has too many parts, or one of them is too large. | Up to 64 parts of 500,000 characters each. |
| `EXTERNAL_URI` | 422 | The model points at files outside itself. | Export it with every buffer and texture inside the one file. |
| `EXTRA_FILE` | 422 | The published folder holds a file the package does not name. | Restore the store from a backup. |
| `forbidden` | 403 | This file cannot be opened. | A character serves only the files it lists. A write from the Studio's server wants the header X-Studio: 1. |
| `FORBIDDEN` | 403 | This key, or this caller, may not make this call. | See who may make it in the description of the API. The Studio's own routes answer only this computer, and want the header X-Studio: 1. |
| `in_use` | 409 | Some files are in use, so the character could not be deleted. Close other apps (such as Blender) and try again. | Nothing was deleted. |
| `internal` | 500 | Something went wrong. Please try again. | If it stays, see the server's output. |
| `INTERNAL` | 500 | Something went wrong in the server. | Try again. If it stays, see the server's output. |
| `INVALID_GLB` | 422 | The file is not a GLB or VRM (glTF 2.0, binary). | Export it again as a binary .glb or .vrm. |
| `invalid_image` | 400 | This picture cannot be read. Choose a PNG, JPEG or WebP picture of at most 8192 px a side. | Send the bytes of the picture itself. |
| `invalid_kit` | 400 | This file cannot be imported as a Charakuru kit (.charakit). | Send the bytes of a file that export.charakit gave. |
| `invalid_name` | 400 | Enter a name of 1 to 200 characters. | Send { "name": "…" }. |
| `invalid_setting` | 400 | This setting value is not valid. | Read the settings to see their names and values. |
| `invalid_thumbnail` | 400 | Choose an image (PNG, JPEG, WebP, GIF) or a video (MP4, WebM) for the thumbnail. | Send the bytes of the file itself. |
| `KEY_CONFLICT` | 409 | This Idempotency-Key was used before, for another call. | Use a new key for a new write. Repeat a key only to repeat the very same call. |
| `LEASE_LOST` | 409 | The attempt is over, or its time ran out. | Claim a job again. |
| `locked` | 409 | The agent is working on this character. It cannot be changed until the work is done or stopped. | Read requests/current to see the work. |
| `MANIFEST_MISMATCH` | 409 | The published package has another hash than the one named. | Use the hash the publishing answered with. |
| `MISSING_ARTIFACT` | 409 | A file of this version is not in the store any more. | Restore the store from a backup (docs/operations/local.md). |
| `missing_file` | 409 | A file of this character is missing. | Make the step again that made the file. |
| `MIXED_CONTRACT` | 422 | The versions were made for different contracts. | Save them again with the server that runs now. |
| `MIXED_REVISIONS` | 422 | Two versions of one asset are needed at once. | Let everything depend on the same version. |
| `MODEL_IN_BACKUP` | 409 | A copy kept before a reset needs this model. | It stays as long as that copy. Nothing was deleted. |
| `MODEL_IN_USE` | 409 | The project still uses this model, or a package, a review or a job does. | Take it out of the list first. Nothing was deleted. |
| `NAME_TAKEN` | 409 | A project of this name is here already. | Use that one, or choose another name. |
| `NEWER_PART` | 409 | This part of the document was saved by a newer version of the Studio. | Update the program. |
| `NO_BACKUP` | 422 | There is no copy of that revision. | Use one of the revisions in "backups" of the document. |
| `NO_SUCH_FRAME` | 422 | The clip has no such frame, or the effect has no clip to begin in: it plays on every clip, or goes with the move. | Name the clip with the frame. A clip has the frames 0 to "frames" less one; the contents of the project list them. |
| `NO_SUCH_PASSAGE` | 409 | The note does not hold these words exactly once. | Read the settings of the project again and copy the passage as it stands, long enough to be the only one. |
| `no_vrm` | 409 | There is no VRM to export yet. | The character needs its last step, and an author in its information. |
| `NOT_A_CHANGE` | 422 | That revision was not made of single changes, so it cannot be undone this way. | The history of the project shows which revisions have "changes". |
| `NOT_EDITABLE` | 403 | The project has data only (AAA_PROJECTS) and no Studio workspace to edit it in. | Use the catalogue's routes (assets, bundles, releases) for it. |
| `not_finished` | 409 | Only finished characters can be exported as VRM. | The user finishes the character in the workshop. |
| `not_found` | 404 | The character or file was not found. | List the characters and use an id from there. |
| `NOT_FOUND` | 404 | There is nothing at this address, or no such thing in this project. | Ask the list first (assets, contents, history) and use an id from it. |
| `NOT_IN_INBOX` | 422 | There is no such file in the inbox of the project. | Put the file in the inbox folder, which the settings of the project name, and give its name alone. |
| `NOT_PLACED` | 422 | No effect is placed under this id. | Read the settings of the project for the ids of the effects placed in it. |
| `not_ready` | 409 | The result is not complete yet. Register what the next step needs, then complete again. | See the text of the request. |
| `PROFILE_CONFLICT` | 409 | The store knows this project id with another profile. | Use another id, or the store the project was made in. |
| `PROJECT_CONFLICT` | 409 | What the store holds here is not a document of the Studio. | Nothing was overwritten. Check which store this is (AAA_HOME). |
| `PROJECT_CREATE_FAILED` | 503 | The local API did not make the project. | Check that the local API answers, then try again. |
| `project_invalid` | 422 | The project.json of this project breaks a rule. | The sentence says which one. Correct the file. |
| `PROJECT_INVALID` | 422 | The project.json of this project breaks a rule. | The sentence says which one. Correct the file. |
| `project_not_authorized` | 403 | The project is on this computer but not in the list that may be opened (AAA_PROJECTS). | Only the owner of the computer changes that list. |
| `PROJECT_NOT_AUTHORIZED` | 403 | The project is on this computer but not in the list that may be opened (AAA_PROJECTS). | Only the owner of the computer changes that list. |
| `project_not_found` | 404 | This project is not on this computer. | List the projects to see their ids. |
| `PROJECT_NOT_FOUND` | 404 | This project is not on this computer. | List the projects to see their ids. |
| `project_not_open_in_api` | 503 | The local API holds the store but has not opened this project. Start the API again with the same list of projects. | Restart it with npm run local. With AAA_PROJECTS set, name the project there too. |
| `PROJECT_NOT_OPEN_IN_API` | 503 | The local API holds the store but has not opened this project. | Restart the local API (npm run local). With AAA_PROJECTS set, name the project there too. |
| `project_unsupported` | 404 | The project has only project.json; its Studio part (studio/index.ts) is missing. | Add `projects/<id>/studio/index.ts` and name it as "integration". |
| `PROJECT_UNSUPPORTED` | 404 | The project has only project.json; its Studio part (studio/index.ts) is missing. | Add `projects/<id>/studio/index.ts` and name it as "integration". |
| `request_busy` | 409 | Another character is being worked on. Wait until that work is done. | Read requests/current to see which one. |
| `request_done` | 409 | This request has already ended. | Stop working on it. |
| `RESERVED_ASSET` | 422 | This id belongs to the Studio. | Save the document and its models through the editor route, or use another id. |
| `rigged_model` | 400 | This FBX has bones. Export the meshes without the skeleton. | The workshop makes the skeleton itself, in a later step. |
| `RIGHTS_DENIED` | 403 | The rights of a file do not allow this. | Only a file with scope "redistributable" goes into a package; the user decides that. |
| `RIGHTS_FORBIDDEN` | 422 | The terms inside the model's own file do not allow sharing it. | Keep it on this computer (scope "local-test" or "private"). |
| `RIGHTS_INCOMPLETE` | 422 | A model that may be shared needs its maker and its licence. | Give author and licence, or leave the scope as it was. |
| `RIGHTS_STALE` | 409 | The rights were written for another file than the one the model has now. | Read the document again and look at the new file first. |
| `STALE_BASE` | 412 | Someone saved after you read: the revision you follow is not the newest. | Read again, put your change on top of what you read, and send it with the new revision. |
| `STALE_CANDIDATE` | 409 | The asset has a newer version than the one named. | Name the newest version. |
| `STALE_PREVIEW` | 409 | The decision is about another preview than the one the package has now. | Read the review again and decide on what it shows. |
| `store_busy` | 503 | The store is busy. | Send the same call again in a moment. |
| `STORE_UNAVAILABLE` | 503 | The project store cannot be read just now. | Check the disk and the store's folder (AAA_HOME), then try again. |
| `too_large` | 413 | The file is too large. | Send a smaller file. |
| `TOO_MANY_PLACED` | 422 | Six effects play on this clip already, or the project holds 200 placed effects. | Take one out first, or place it on another clip. |
| `UNAUTHORIZED` | 401 | The call has no session key, or one this server did not give out. | Send "Authorization: Bearer `<key>`" with the key in `<AAA_HOME>/sessions/<project>/<role>.key`. The server writes new keys each time it starts. |
| `UNKNOWN_EFFECT` | 422 | The project has no such effect, or this effect cannot do that. | List the effects: one with "placeable" can stand on an item, one with "follows" can go with the move, one with "colors" can be adjusted. |
| `UNKNOWN_ITEM` | 422 | The project has no such item, or the item has no such clip. | Read the contents of the project and use the ids in it. |
| `UNKNOWN_MODEL` | 422 | The list names a model, or a version of one, that the store does not hold. | Read the document again and use the ids and versions in it. |
| `UNKNOWN_PRESET` | 422 | There is no preset of that name to delete. | Read the settings of the project for the names. |
| `UNKNOWN_SOUND` | 422 | The project has no such sound, or the sound has no level of its own. | List the sounds; only one with "level" can be changed. |
| `VERSION_CONFLICT` | 409 | This is not the next version, or its number is taken. | Publish the number after the last one. |
| `WRITER_BUSY` | 409 | Another program holds the store: it has one writer at a time. | Go through the local API when it is running. A backup or an import ends by itself. |
| `WRONG_BYTES` | 422 | A size in the report is not the file's. | Report the size of the file as it came. |
| `WRONG_OUTPUT` | 422 | The report does not list the files the job was given. | Report each file with its name, SHA-256 and size. |
