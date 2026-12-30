# Projects

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/projects.json`.

## projects.create

Makes a new, empty project. The local API takes the key in `<AAA_HOME>/sessions/create.key`, which can do nothing else, and at most 1 KB.

- `POST /studio-api/v1/editor-projects`, with the key `create`
- On the Studio's own server: `POST /__studio/projects`
- An agent: never
- Send `{ name: string }`
- Get `{ id: string, name: string }`
- Refused with `PROJECT_CREATE_FAILED`

```http
POST http://127.0.0.1:47831/studio-api/v1/editor-projects
Authorization: Bearer <create.key>
Content-Type: application/json

{"name":"New game"}
```

```json
{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"New game"}
```

## capabilities

What this project is and what your key may do in it.

- `GET /studio-api/v1/projects/{project}/capabilities`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/capabilities`
- An agent: look
- Get `{ project: string, contract: sha256, version: 1, runners: string[], storage: "sqlite" | "postgresql", access: "owner" | "read" | "agent", kind: "package" | "local" | "listed", editable: boolean, features: ("vfx-library" | "vfx-jobs" | "asset-budgets" | "practice" | "avatar" | "audio")[] }`
  - `storage`: Where the project is kept: on this computer, or on a hosted Studio.
  - `editable`: It has a working document.

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/capabilities
Authorization: Bearer <read.key>
```

```json
{
  "project": "harbour",
  "contract": "cc8321d6375c494d043fdd0260f21bc0ec51dacc9f6abb7f909cdcd3041b78bf",
  "version": 1,
  "runners": ["verify"],
  "storage": "sqlite",
  "access": "read",
  "kind": "package",
  "editable": true,
  "features": ["vfx-library","avatar"]
}
```

## contents

What a project contains, by id: its items with their clips and moves, the arenas, the effects, the sounds, the Motion library, and the models and characters saved in it. All of it is about 110 KB: ask for one list, or for one item. The grey figure's clips include the motions it was given in this project.

- `GET /studio-api/v1/projects/{project}/contents`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/contents`
- An agent: look
- Query `only` (may be left out): One of the lists. `"items" | "arenas" | "rooms" | "sounds" | "effects" | "motions" | "models" | "characters"`
- Query `item` (may be left out): One of "items", with its clips and moves. `string`
- Get `Contents`
- Refused with `CHECKSUM_FAILED`, `MISSING_ARTIFACT`, `BAD_MODEL`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/contents?only=items
Authorization: Bearer <read.key>
```

```json
{
  "project": "harbour",
  "items": [
    {
      "id": "keeper",
      "name": "Harbour keeper",
      "kind": "character",
      "clips": [{"name":"HBR_H1","label":"H1 · Heavy downward hook","fps":60,"frames":90,"seconds":1.5,"hits":[36]}],
      "moves": []
    },
    {
      "id": "crane",
      "name": "Quay crane",
      "kind": "character",
      "clips": [],
      "moves": [{"id":"drop","name":"Drops the crate","nameVi":"Thả thùng","fps":60,"frames":96}]
    }
  ]
}
```

## history

When the working document was saved and who said they saved it, newest first, 50 at a time.

- `GET /studio-api/v1/projects/{project}/history`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/history`
- An agent: look
- Query `before` (may be left out): "next" of the page before. `integer`
- Get `{ project: string, revisions: ({ revision: integer, at: integer, by: string | null, action: "save" | "reset" | "restore" | "change" | "undo" | "deliver" | null, changes?: Change[], undoes?: integer })[], next: integer | null }`
  - `revisions[].at`: Milliseconds since 1970.
  - `revisions[].by`: "Studio" for its own page, else the name the program gave; null when it gave none.
  - `revisions[].action`: "deliver": the project came whole from another Studio.
  - `revisions[].changes`: What an agent changed with this one, or what undoing one changed back.
  - `revisions[].undoes`: The revision this one undid.

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/history?before=9
Authorization: Bearer <read.key>
```

```json
{
  "project": "harbour",
  "revisions": [{"revision":8,"at":1798000000000,"by":"Studio","action":"save"}],
  "next": null
}
```

## sending.read

How it stands with sending this project to the user's account online; with nothing on its way, what would go. It asks nobody and sends nothing.

- `GET /studio-api/v1/projects/{project}/sending`, with the key `owner` or `read`
- An agent: look
- Get `Sending`
- Refused with `SEND_UNSAVED`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/sending
Authorization: Bearer <read.key>
```

```json
{
  "project": "harbour",
  "state": "look",
  "name": "Harbour",
  "revision": 8,
  "saved": "2026-12-24T09:00:00.000Z",
  "bytes": 192,
  "models": [],
  "characters": [],
  "notes": {"count":0,"go":false},
  "online": {"project":"harbour","link":"https://studio3d.alandev.io.vn/studio?project=harbour"}
}
```

## sending.begin

Sends this project to the user's account online, with a ticket of receive_project there. Without one it goes on with a sending that stopped, or says what would go. It answers as soon as the user is needed, within 20 seconds; the rest goes on by itself while the API runs, and with its next start. Nothing but the ticket leaves this computer before the user has shown whose account it is, and no file before their yes on the site. The site is the one this computer was connected with (tools/studio/connect.mjs). A delivery in either direction excludes motion.layers, motion.team and shader.actors and preserves those parts at the destination.

- `POST /studio-api/v1/projects/{project}/sending`, with the key `owner` or `read`
- An agent: look
- Send `{ ticket?: string, without?: id[], notes?: boolean }`
  - `ticket`: From receive_project, as it is.
  - `without`: Ids of models and characters that stay on this computer. They stay for this delivery, also when a later call leaves this out or empty; a new one begins with everything.
  - `notes`: Whether the notes on frames go too, with their pictures and answers. It counts for this delivery, also when a later call leaves it out; a new one begins without them.
- Get `Sending`
- Refused with `TICKET_REFUSED`, `ALL_PROJECTS`, `PLAN_EDITS`, `PROGRAM_LOOKS`, `DELIVERY_AGREED`, `SEND_ACCOUNT`, `SEND_BUSY`, `SEND_SHIPPED`, `SEND_UNSAVED`, `SITE_OLDER`, `TICKET_USED`, `SEND_TICKET`, `UNKNOWN_MODEL`, `SITE_SILENT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/sending
Authorization: Bearer <read.key>
Content-Type: application/json

{}
```

```json
{
  "project": "harbour",
  "state": "look",
  "name": "Harbour",
  "revision": 8,
  "saved": "2026-12-24T09:00:00.000Z",
  "bytes": 192,
  "models": [],
  "characters": [],
  "notes": {"count":0,"go":false},
  "online": {"project":"harbour","link":"https://studio3d.alandev.io.vn/studio?project=harbour"}
}
```

## fetching.read

How it stands with a project that comes from the user's account online to this computer. There is one at a time, whichever project the address names.

- `GET /studio-api/v1/projects/{project}/fetching`, with the key `owner` or `read`
- An agent: look
- Get `Fetching`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/fetching
Authorization: Bearer <read.key>
```

```json
{"state":"none"}
```

## fetching.begin

Brings a project from the user's account online to this computer, with a ticket of send_project there. Without one it goes on with what stopped. It goes into the project here that was sent there or came from there before, else it becomes a new one. Any project that is open here may stand in the address: its key opens this. Nothing comes before the user has said yes on the site, in a browser on this computer; and nothing changes in a project that is here before they have said yes on the page of "link" once more.

- `POST /studio-api/v1/projects/{project}/fetching`, with the key `owner` or `read`
- An agent: look
- Send `{ ticket?: string, into?: id }`
  - `ticket`: From send_project there, as it is.
  - `into`: The project here that it goes into, in place of the one that is found.
- Get `Fetching`
- Refused with `TICKET_REFUSED`, `AGENTS_LOOK_ONLY`, `DELIVERY_ELSEWHERE`, `DELIVERY_KIND`, `SEND_ACCOUNT`, `SEND_BUSY`, `TICKET_USED`, `SEND_TICKET`, `SITE_SILENT`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/fetching
Authorization: Bearer <read.key>
Content-Type: application/json

{}
```

```json
{"state":"none"}
```

## registry

Every project this computer knows, also one that does not open, and why.

- `GET /__studio/registry`, on the Studio's own server
- An agent: look
- Get `ProjectDecision[]`

```http
GET http://localhost:5173/__studio/registry
X-Studio: 1
```

```json
[
  {
    "id": "harbour",
    "status": "available",
    "editable": true,
    "capabilities": ["vfx-library","avatar"],
    "http": 200,
    "code": "OK",
    "message": "",
    "kind": "package",
    "name": "Harbour"
  }
]
```

## projects.list

The projects made in the Studio, and no installed one; registry lists every project.

- `GET /__studio/projects`, on the Studio's own server
- An agent: look
- Get `{ id: string, name: string, models: integer }[]`

```http
GET http://localhost:5173/__studio/projects
X-Studio: 1
```

```json
[{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"New game","models":0}]
```

## projects.read

Whether one project opens here, and why not. The status of the answer is that of its "code".

- `GET /__studio/projects/{project}`, on the Studio's own server
- An agent: look
- Get `ProjectDecision`

```http
GET http://localhost:5173/__studio/projects/harbour
X-Studio: 1
```

```json
{
  "id": "harbour",
  "status": "available",
  "editable": true,
  "capabilities": ["vfx-library","avatar"],
  "http": 200,
  "code": "OK",
  "message": "",
  "kind": "package",
  "name": "Harbour"
}
```

## Shapes

- **Change**: One thing that was changed. `{ change: "level" | "name" | "skill-preset" | "shader-preset" | "note" | "model" | "placed-effect" | "placed-sound" | "effect" | "given" | "asset-name" | "asset" | "part" | "meant" | "motion-edit", id: string, name?: string, where?: { effect?: string, sound?: string, item: string, itemName?: string, clip?: string, frame?: integer }, how: "added" | "changed" | "removed", from?: string | number, to?: string | number }`
  - `id`: The sound's level, the model, the name of the preset, the id of the placed effect or sound, of the mark, or the effect; a motion given, as "`<item>` `<motion>`", or the item alone for how far its arms hang from the body; the asset; the part of a tool; "note" for the project's note.
  - `where`: Of a placed effect or sound: its id in the library, the item it is on, its clip, and the frame it begins at. Of a mark: the item, the clip and the worst frame. Of a motion given: the item.
  - `from`: What it was: a level, a name, a version, or the words of the note.
- **Clip**: One animation of an item. `{ name: string, label?: string, labelVi?: string, group?: string, groupVi?: string, fps: number, frames: integer, seconds: number, hits?: integer[], phases?: { frame: integer, label: string, labelVi?: string }[] }`
  - `name`: What a link and the Studio call it.
  - `hits`: The frames its blows land on.
- **Contents**: What a project contains; the lists that were not asked for are left out. `{ project: string, items?: { id: string, name: string, nameVi?: string, kind: string, about?: string, aboutVi?: string, private?: true, tall?: number, clips: Clip[], moves: { id: string, name: string, nameVi?: string, fps: number, frames: integer }[] }[], arenas?: { id: string, name: string, nameVi?: string }[], rooms?: { id: string, name: string, nameVi?: string, about?: string, aboutVi?: string }[], sounds?: { id: string, name: string, nameVi?: string, group?: string, groupVi?: string, level?: string }[], effects?: { id: string, name: string, nameVi?: string, group?: string, groupVi?: string, from: string, seconds: number, placeable?: true, size?: number[], largest?: number[], follows?: true, colors?: string[], fixed?: string[] }[], motions?: { id: string, name: string, nameVi?: string, group?: string, groupVi?: string, about?: string, aboutVi?: string, fps: number, frames: integer, seconds: number, base?: true, moves?: string[] }[], models?: ({ id: id, name: string, rev?: integer, scope?: "private" | "local-test" | "redistributable", triangles?: integer, bones?: integer, clips?: integer })[], characters?: ({ id: id, name: string, rev?: integer, scope?: "private" | "local-test" | "redistributable", triangles?: integer, bones?: integer, clips?: integer })[] }`
  - `items`: What stands on the stage: characters, bosses, weapons.
  - `items[].nameVi`: Its name in Vietnamese, where that differs.
  - `items[].private`: Its model is not part of the Studio, so nothing more is told.
  - `items[].tall`: How high it is, in metres.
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
  - `effects[].size`: How wide and high it is there for most of its time, in metres at scale 1.
  - `effects[].largest`: The same at its largest, where that is much more.
  - `effects[].follows`: It can go with a move: along its swings, steps or throws.
  - `effects[].colors`: Its colours as made. An effect that has them can have colours and numbers of its own in a project.
  - `effects[].fixed`: Of those, the ones that change nothing in it: "turbulence", or "colors.0" for the first colour.
  - `motions`: The Motion library, for the grey figure ("figure"), the workshop's characters and saved models that are a VRM. The clip is called as the id. The settings give the text of one of them, with "motion".
  - `motions[].nameVi`: Its name in Vietnamese, where that differs.
  - `motions[].base`: Every character has it by itself; the others it is given (the change "given").
  - `motions[].moves`: Of a set of moves: the motions that come with it. It is given as "set", and its clip plays three attacks in a row.
  - `models`: Saved models: on the stage, the item "model:`<id>`". One with only a name is private.
  - `characters`: Characters finished in the workshop: on the stage, the item "avatar:`<id>`". One with only a name is private.
- **Fetching**: How it stands with a project that comes from the user's account online. `{ state: "none" | "asked" | "coming" | "compare" | "stopped" | "done" | "ended", name?: string, account?: { name: string, email: string }, into?: string, project?: string, same?: true, link?: string, until?: string, bytes?: integer, why?: string }`
  - `state`: "none": nothing comes, and nothing came within a day. "asked": the user opens "link" on this computer, reads on the site what goes, and says yes there. "coming": the files come, or are put in place. "compare": all is here, and "link" shows what changes in the project on this computer; the user says yes there. "stopped": see "why"; the same call goes on. "done": it is in "project". "ended": nothing was changed here.
  - `account`: Whose account it comes from.
  - `account.email`: Shortened by the site.
  - `into`: The project here that it goes into; without it, it becomes a new one.
  - `project`: In the state "done": where it is.
  - `same`: All of it was here already.
  - `link`: For the user to open themselves, in a browser on this computer.
  - `until`: When the site stops waiting (ISO 8601).
  - `bytes`: All that comes, once that is known.
  - `why`: What stands in the way, or what ended it, in words.
- **ProjectDecision**: What the one registry says of a project (apps/api/registry.ts). `{ id: string, status: string, editable: boolean, capabilities: ("vfx-library" | "vfx-jobs" | "asset-budgets" | "practice" | "avatar" | "audio")[], http: integer, code: string, message: string, kind?: "package" | "local" | "listed", name?: string }`
  - `status`: "available", or why the project does not open.
  - `editable`: It has a working document.
  - `code`: "OK", or the code of the refusal.
- **Sending**: How it stands with sending a project to the user's account online. `{ project: string, state: "look" | "account" | "listed" | "sending" | "stopped" | "done" | "ended", name: string, revision: integer, saved: string, bytes: integer, models: { id: id, name: string, bytes: integer, onlyHere: boolean, cannot?: string }[], characters: { id: id, name: string, bytes: integer, finished: boolean, cannot?: string }[], notes: { count: integer, go: boolean }, online?: { project: string, link: string, sent?: string, changed?: boolean }, into?: string, account?: { name: string, email: string }, link?: string, until?: string, sent?: integer, of?: integer, why?: string }`
  - `state`: "look": nothing is on its way, this is what would go. "account": the user still has to show, through "link", whose account it goes to. "listed": the site has the list and waits for their yes. "sending": files go, or the list does. "stopped": see "why"; the next call without a ticket goes on. "done": it is there. "ended": nothing was made.
  - `revision`: The saved revision that goes. What was saved later does not.
  - `saved`: When it was saved, as text (ISO 8601); of a project that never was, when it was made.
  - `bytes`: All that goes: the document, and each file once.
  - `models[].onlyHere`: Marked "Only here": it goes to the user's own account and to nobody else.
  - `models[].cannot`: Why it cannot go, in words.
  - `characters`: Characters of the workshop: each goes with its files, its picture and the finished version in use.
  - `characters[].finished`: Whether it was finished in the workshop; an unfinished one goes with its step.
  - `characters[].cannot`: Why it cannot go, in words.
  - `notes`: How many notes the project has, and whether they go with their pictures and answers. They stay unless that is asked for.
  - `online`: In the state "look", and in "done" when something was saved since: where the project is online already. One that comes with the Studio is always there.
  - `online.project`: Its id there: what receive_project takes as "project".
  - `online.sent`: When it went there last from this computer (ISO 8601).
  - `online.changed`: Whether what is saved here is another since.
  - `into`: The id of the project online that it goes into; without it, it becomes a new one there.
  - `account`: Whose account it goes to; only once this computer knows that it is the user's.
  - `account.email`: Shortened by the site.
  - `link`: For the user to open: the page where they read what comes and say yes, or the project once it is there.
  - `until`: When the site stops waiting (ISO 8601).
  - `sent`: Bytes the site has, or that are on the line.
  - `of`: Bytes in all.
  - `why`: What stands in the way, or what ended it, in words.

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
