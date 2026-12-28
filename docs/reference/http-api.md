# The API of AAA Studio

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

Every address a program can call. This page says how to call and which call does what. Each group of calls has a page of its own with their addresses, what goes in, what comes out and an example that runs: read this page, then the one of the group you need.

## How to call

| Server | Start | Address | A call needs |
|---|---|---|---|
| The local API: everything the store keeps | `npm run local` | `http://127.0.0.1:47831`, or the port in `AAA_PORT` | `Authorization: Bearer <key>` |
| The Studio's own server: the page, and the tools of a project | `npm run dev`, `npm run preview` | `http://localhost:5173`, `http://localhost:4173` | `X-Studio: 1` |
| A hosted Studio with accounts: the 20 calls marked **hosted** below | [On a server](../operations/hosted.md#programs) | `https://<the site>/api/v1` in place of `/studio-api/v1` | `Authorization: Bearer <key>`, a key from its page **Programs and keys** |

The first two answer this computer only, by its own address, and never a page of another site. The third is one person's account, and of it the projects the key is for; over its limit it answers 429 with the seconds to wait in `Retry-After`.

**Keys on your computer** are files in `<AAA_HOME>/sessions/<project>/`. `<AAA_HOME>` is the variable `AAA_HOME`, else `AAAStudio/local` in your home folder (on Windows in `%LOCALAPPDATA%`). The local API writes new keys each time it starts. A key opens one project. Never show a key or put it in an address.

| Key | What it opens |
|---|---|
| `read.key` | Looking |
| `agent.key` | Looking, and the changes an agent may make |
| `owner.key` | What the user does. An agent never uses it |
| `worker.key` | Only doing jobs |
| `<AAA_HOME>/sessions/create.key` | Only making a project |

- **JSON.** A body is JSON with exactly `Content-Type: application/json`, at most 32 MB, unless a call says otherwise.
- **Writing once.** Where an example has `Idempotency-Key`, the call needs one: a name of yours for this write, of small letters, digits, `-` and `_`. The same call again gets the first answer again; the same name for something else is refused with `KEY_CONFLICT`.
- **A refusal** has a status, a `code` that keeps its name, a `message` that says what happened and a `hint` that says what to do. The workshop of characters puts the three under `error`; the Studio's tools give one sentence, `{"error": "…"}`. The answer says enough to go on; [all codes](http-api/refusals.md) are for a program that treats some of them.

**What an agent may do** is said of each call:

- **look**: may call it.
- **edit**: only in a project the user lets agents edit, with the agent key; each change can be undone.
- **asked**: only the agent the user handed this request to, through pipelines/avatar/agent-session.mjs.
- **never**: may not: this is for the user, the page or the worker.

## A script that works

It looks into a project, then tries a change without making it. Put the id of yours in place of `harbour`: it stands in the address of its page, after `?project=`. Save the script in a file that ends in `.mjs`, start the local API and run it with `node`.

```js
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const project = 'harbour'
const home = process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local')
const api = `http://127.0.0.1:${process.env.AAA_PORT || 47831}/studio-api/v1/projects/${project}/`
const key = (name) => readFileSync(join(home, 'sessions', project, name + '.key'), 'utf8')

async function call(method, address, { key: which = 'read', body, headers } = {}) {
  const answer = await fetch(api + address, {
    method,
    headers: { Authorization: 'Bearer ' + key(which), ...(body && { 'Content-Type': 'application/json' }), ...headers },
    body: body && JSON.stringify(body),
  })
  const said = await answer.json()
  if (!answer.ok) throw Error(`${answer.status} ${said.code}: ${said.message} ${said.hint}`)
  return said
}

const { items } = await call('GET', 'contents?only=items')
for (const { id, name, clips } of items) console.log(id, name, clips.length + ' clips')

const { agents } = await call('GET', 'settings')
if (agents === 'look') console.log('Only the user lets agents change this project: in the Studio, panel Assets, "Agents: May edit".')
else {
  const body = { try: true, changes: [{ change: 'note', text: 'Written by a script' }] }
  const headers = { 'Idempotency-Key': 'note-' + Date.now(), 'X-Studio-By': 'my-program' }
  console.log((await call('POST', 'changes', { key: 'agent', body, headers })).changes)
}
```

## The same for a program

The local API gives all of this in OpenAPI 3.1, by group: `http://127.0.0.1:47831/studio-api/v1/openapi/<group>.json`, where the group is the name of its page below without `.md`. Everything in one file, several hundred KB, is at `/studio-api/v1/openapi.json`. A hosted Studio has the same two addresses under `/api/v1`, with the calls it takes. None of them needs a key on your computer.

## Which call does what

An example is a request as it is sent. `<read.key>` stands for what is in that file, and a body that is only `<` and a name for what is in a file of yours. The effects in the examples come with the Studio. The project `harbour` and what it contains are those of the Studio's own tests (`tests/fixtures/projects/harbour`): put the id of yours there, and the ids that `contents` says. An id of something you make is in the answer that made it.

### [The server](http-api/server.md)

| Call | Agent | What it is for |
|---|---|---|
| health | look | Says that the local API answers. |
| index | look, hosted | What is here: the projects this API has open, and where to go on. |
| description | look, hosted | The description of the API in OpenAPI 3.1, all of it: several hundred KB. |
| description.group | look, hosted | The part of that description with the calls of one group, whole in itself. |
| admin.page | never | The admin page: the owner pastes a key and looks at the catalogue, decides on packages and starts jobs. |
| admin.script | never | The script of the admin page. |
| admin.style | never | The styles of the admin page. |
| online.open | never | Leads the user's browser to the page of the Studio online where they read what comes, so that this computer learns whose account it goes to. |
| online.answer | never | The form of that page: what the user chose for a project that comes into one on this computer, or that they stop it. |

### [Projects](http-api/projects.md)

| Call | Agent | What it is for |
|---|---|---|
| projects.create | never | Makes a new, empty project. |
| capabilities | look, hosted | What this project is and what your key may do in it. |
| contents | look, hosted | What a project contains, by id: its items with their clips and moves, the arenas, the effects, the sounds, the Motion library, and the models and characters saved in it. |
| history | look, hosted | When the working document was saved and who said they saved it, newest first, 50 at a time. |
| sending.read | look | How it stands with sending this project to the user's account online; with nothing on its way, what would go. It asks nobody and sends nothing. |
| sending.begin | look | Sends this project to the user's account online, with a ticket of receive_project there. Without one it goes on with a sending that stopped, or says what would go. |
| fetching.read | look | How it stands with a project that comes from the user's account online to this computer. There is one at a time, whichever project the address names. |
| fetching.begin | look | Brings a project from the user's account online to this computer, with a ticket of send_project there. Without one it goes on with what stopped. |
| registry | look | Every project this computer knows, also one that does not open, and why. |
| projects.list | look | The projects made in the Studio, and no installed one; registry lists every project. |
| projects.read | look | Whether one project opens here, and why not. The status of the answer is that of its "code". |

### [Working document](http-api/document.md)

| Call | Agent | What it is for |
|---|---|---|
| document.read | never | The working document at its newest revision. |
| document.events | look | Tells each save of the working document as it happens, whoever made it, until the caller hangs up. |
| document.save | never | Saves the working document as a new revision; with "upload", also a new model, or a new version of one. |
| document.reset | never | Empties the working document, after keeping a copy of it. |
| document.restore | never | Brings back a save that is still kept, as a new revision. None is taken away. |
| document.saves | never | When the working document was saved and who said they saved it, newest first, 50 at a time: each save that can be brought back. |
| document.saved | never | The working document as one save left it, to hold it against the present one before it is brought back. |

### [What agents change](http-api/changes.md)

| Call | Agent | What it is for |
|---|---|---|
| changes.read | look, hosted | What an agent can change in the project, as it is now, whether the user lets agents change it, and the files in its inbox. With "motion" also how one motion is written. |
| changes.make | edit, hosted | Changes single things of the project, as one new revision of the working document. |
| changes.undo | edit, hosted | Undoes what an agent changed with one revision, as a new revision. |
| projects.add | edit, hosted | Makes a new, empty project beside this one. |
| agents.may | never | Whether agents may change this project, and their last ten sets of changes. With "may" the user says it anew. |
| agents.undo | never | The user undoes what an agent changed with one revision, or what undoing one put back. |

### [Saved models](http-api/models.md)

| Call | Agent | What it is for |
|---|---|---|
| models.send | never, hosted | Takes the file of a model, as it is. The save that follows puts it in the project, by the SHA-256 this answers. |
| models.open | never | The file of a saved model or a finished character as it is, at the version in use or at the one named. |
| models.versions | never | Every version of a saved model, or of a finished character, newest first, with what the file holds and its rights. |
| models.characters | never | The characters finished in the workshop, each at the version in use. |
| models.deleted | never | The models taken out of the document that the store still holds. A save that names one again puts it back. |
| models.file | never | The file of a saved model or a finished character, at the version in use or at the one named. |
| models.purge | never | Deletes a model for good, with all its versions. It cannot be brought back. |
| pictures.read | never | The small pictures of models, by the SHA-256 of their files; one that nobody drew yet is left out. |
| pictures.save | never | Keeps the small picture the Studio drew of a model. |

### [Catalogue](http-api/catalogue.md)

| Call | Agent | What it is for |
|---|---|---|
| assets.list | look, hosted | The assets of the project by id, 50 at a time, each at its newest version. |
| assets.read | look, hosted | One version of an asset: its files by name, size and SHA-256, its rights and what it depends on. |
| assets.save | never | Saves a new version of an asset. |
| remarks.list | never | The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio. |
| remarks.add | never | Writes a remark on one version of an asset. |
| remarks.old.list | never | The remarks on one version of an asset, written on the admin page. They are not the notes the user writes in the Studio. Old: use remarks.list. |
| remarks.old.add | never | Writes a remark on one version of an asset. Old: use remarks.add. |

### [Notes of the user](http-api/notes.md)

| Call | Agent | What it is for |
|---|---|---|
| notes.list | look, hosted | The notes the user wrote in the Studio and what was answered on them, in the order they were written. |
| notes.picture | look, hosted | The picture of the moment a note was written on, with what the user drew on it. |
| notes.add | edit, hosted | Writes a new note on an item, a clip of it or a frame of that; the Studio shows it with the user's own. |
| notes.answer | edit, hosted | Answers a note: a state, a text, or both. |
| notes.studio.list | look | Every note of the project, in the order they were written. |
| notes.studio.save | never | The Studio saves a note, new or changed, whole. |
| notes.studio.picture | look | The picture of the moment a note was written on. |

### [Packages](http-api/packages.md)

| Call | Agent | What it is for |
|---|---|---|
| bundles.validate | look | Shows the package a version would make, and saves nothing. |
| bundles.prepare | never | Makes the package and opens its two reviews. |
| reviews.read | look | A package with every decision about it. |
| reviews.decide | never | The user's decision on a package: first on its content, then on publishing it. |
| releases.publish | never | Publishes an approved package under the next number. |
| releases.read | look | A published package: its hash and its manifest, after every file was checked. |
| releases.manifest | look | Only the manifest of a published package. |
| releases.revoke | never | Takes a published package back. Its number is not used again. |
| qa.add | never | Keeps a tester's record of one moment of a package: what was expected and what happened. |

### [Jobs](http-api/jobs.md)

| Call | Agent | What it is for |
|---|---|---|
| jobs.plan | look | Shows the check a job would run on a version, and starts nothing. |
| jobs.submit | never | Puts a check of a version in the queue. The answer names its address in Location. |
| jobs.read | look | How a job stands, and its report once it is done. |
| jobs.cancel | never | Stops a job: at once while it waits, at its next heartbeat while it runs. |
| worker.claim | never | The worker takes the oldest waiting job for 30 seconds; null when there is none. |
| worker.report | never | The worker's side of a job it took: input gives the files, heartbeat asks for 30 more seconds, and complete, fail or cancel ends it. |

### [Characters](http-api/characters.md)

| Call | Agent | What it is for |
|---|---|---|
| characters.list | look, hosted | The characters in the workshop, the last changed first. |
| characters.create | never | Starts a new character. |
| characters.import | never | Adds the character in a .charakit file. |
| characters.read | never | One character, with what the model says about its maker and the addresses of its files. |
| characters.rename | never | Gives a character another name. |
| characters.delete | never | Puts a character in the bin; restore brings it back. |
| characters.restore | never | Takes a character back out of the bin. |
| characters.duplicate | never | Makes a copy of a character. |
| characters.picture | never | Sets the picture of a character in the list. |
| characters.file | never | A file of a character's folder; it takes a byte range. |
| characters.vrm | never | Exports a finished character as a VRM. |
| characters.kit | never | Exports a character with everything it was made from, to import elsewhere. |
| finished.list | never | The finished characters with their versions. |
| finished.vrm | never | The VRM of one version; send its ETag in If-None-Match and an unchanged one answers 304. |
| finished.pick | never | From now on the project uses this version. |
| finished.level | never | A lighter model of one version for seeing it from afar, once pipelines/avatar/lod.mjs has made them. |

### [Making a character](http-api/making.md)

| Call | Agent | What it is for |
|---|---|---|
| wizard.read | never | The local review graph for this character. A character without one keeps the original steps. |
| wizard.change | never | Start, pause, resume or leave a Wizard, keep references, queue work, submit a comparison or record a human decision. |
| wizard.upload | never | Keep a local picture to attach to a reference, comparison or comment. |
| wizard.picture | never | Read a picture of this Wizard by its hash. |
| steps.read | never | What the first four steps hold: the source picture, the drawn images, the marks, the model candidates and the proportions. |
| steps.save | never | Saves what the user set in those steps. Send at least one field. |
| steps.source | never | Sets the source picture of a character. |
| steps.overlay | never | Keeps the picture of one image with the user's marks drawn on it, for the agent to look at. |
| steps.model | never | Gives the user's own FBX as the head or the body. |
| steps.models | never | Goes on to the check of the meshes once the head and the body are there. |
| steps.info | never | Changes what the model says about its maker and what others may do with it. Send only what changes. |
| steps.gaze | never | Sets how far the eyes turn: 0.5 to 2.5 times. |
| steps.review | never | The user goes on from the expressions to trying the character out. |
| steps.finish | never | The user calls the character finished: its VRM is kept as a new version, ready for the project. |
| steps.remake | never | Goes back to an earlier step, here or in a copy. |
| steps.before | never | The state of a character from before the last job of an agent, to look at beside the one it has now. It is kept until the next job begins. |
| steps.back | never | Takes the last job of an agent back, or brings its result back: the two states change places, with what the user changed in each. The project uses the finished version again that it had with that state. |

### [Requests to an agent](http-api/requests.md)

| Call | Agent | What it is for |
|---|---|---|
| requests.create | never | Prepare the text to hand to an agent. One request can be open per project. |
| requests.current | look, hosted | The request in progress, or null. |
| requests.attach | never | Adds a picture of the screen to the request. |
| requests.begin | asked | Start or resume the request. The character stays locked until it ends. |
| requests.progress | asked | The agent says which step it is at. |
| requests.complete | asked | Check the required output and advance the character. The answer names any unchanged results. |
| requests.fail | asked | The agent reports why it cannot finish the job. |
| requests.cancel | never | The user stops the agent. |
| requests.dismiss | never | The user puts a request that ended away. |
| requests.close | never | Close an overdue request. Wizard jobs discard unfinished changes. The original steps keep partial saves. |

### [Motions and settings of the workshop](http-api/workshop.md)

| Call | Agent | What it is for |
|---|---|---|
| motions.list | look, hosted | The motions of the project to try a character with. |
| motions.add | never | Adds a motion. |
| motions.change | never | Changes the name of a motion, or what is known of its maker and what it may be used for. Send only what changes; the rights go together. |
| motions.delete | never | Takes a motion out of the project; restore puts it back, with the same id and the same file. |
| motions.restore | never | Puts back a motion that was taken out. |
| motions.file | never | The file of a motion. |
| settings.read | never | The workshop's settings in this project, and the folder its characters are in. |
| settings.save | never | Changes some of the settings. |
| settings.open | never | Opens the folder of the characters in the file manager of this computer. |
| workshop.app | asked | Which engine answers here; an agent that was given no address looks for it with this. |

### [Effect dossiers](http-api/effects.md)

| Call | Agent | What it is for |
|---|---|---|
| effects.list | look | The dossiers of the effects being made, with the files each has. |
| effects.read | look | One dossier: its brief, its spec, its log, and how far each step of the workflow is. |
| effects.create | edit | Starts a dossier with a brief filled in from an effect of the game or of a spec. |
| effects.file | look | A still, a video or a report of a dossier; it takes a byte range. |
| effects.text | edit | Writes brief.md, spec.json or perf.md of a dossier; the file before is kept. |
| effects.still | edit | Keeps a still of a dossier: `pose-<frame>`, `take-<frame>` or `orbit-<number>`. |
| effects.job.read | look | The script that runs for the dossiers, with the last 200 lines it wrote. |
| effects.job.start | edit | Runs one of the scripts of the effects skill: capture, measure, compare or audit. One at a time. |

### [Budgets and test pictures](http-api/checks.md)

| Call | Agent | What it is for |
|---|---|---|
| budgets | look | What each model of the project costs (triangles, textures, bones) beside its budget. On the development server only. |
| pictures.ready | never | Tells the Studio that this server keeps its test pictures. |
| pictures.keep | never | Keeps a test picture or a test bundle of the Studio under `work/<project>/qa/`. |

### [Windows open to agents](http-api/windows.md)

| Call | Agent | What it is for |
|---|---|---|
| windows.list | look | The windows of the Studio the user opened to agents. Only the user opens one, in the window itself. |
| windows.call | look | Has an open window tell where it is, open a place, run a command, take a picture or measure a frame, and waits for its answer. |
| windows.line | never | The line of a window the user opened to agents: the calls come down it. |
| windows.answer | never | A window answers a call. |
