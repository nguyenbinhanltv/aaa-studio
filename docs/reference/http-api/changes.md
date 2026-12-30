# What agents change

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/changes.json`.

## changes.read

What an agent can change in the project, as it is now, whether the user lets agents change it, and the files in its inbox. With "motion" also how one motion is written. The saved models are in the contents, the notes at studio-notes.

- `GET /studio-api/v1/projects/{project}/settings`, with the key `owner` or `read`
- On a hosted Studio: `GET /api/v1/projects/{project}/settings`
- An agent: look
- Query `motion` (may be left out): The id of a motion of the library, or of a text of this project. `string`
- Get `{ project: string, revision: integer, agents: "look" | "edit", note: string, levels: { <string>: number }, skillPresets: { <string>: SkillPreset | any }, shaderPresets: { <string>: ShaderPreset | any }, placedEffects: { <string>: PlacedEffect | any }, placedSounds: { <string>: PlacedSound | any }, effects: { <string>: EffectSettings | any }, motions: ({ item: string, id: string, name?: string, kind: "library" | "set" | "file" | "text" })[], motion?: { id: string, name?: string, text: any }, inbox: { folder: string, files: { name: string, bytes: integer, tooLarge?: true, model?: id }[] } }`
  - `agents`: "edit": the user lets agents change this project.
  - `note`: The project's note.
  - `levels`: The sounds that are not as made, by their "level".
  - `skillPresets`: By name.
  - `shaderPresets`: By name.
  - `placedEffects`: The effects placed on items, by their ids.
  - `placedSounds`: The sounds placed on clips, by their ids.
  - `effects`: The effects that have colours or numbers of their own here, by their ids.
  - `motions`: The motions given to characters, beside those that every character has; the moves of a set come with it and are not named. The clip is called as the id.
  - `motions[].name`: Left out for an item the user keeps to themself.
  - `motion`: The one that was asked for.
  - `motion.text`: As the change "given" takes it: what a pose leaves out is as in standing.
  - `inbox.folder`: Where a model is put for the change "model", and a .vrma for "given".
  - `inbox.files[].tooLarge`: A model above 90 MB, or a motion file above 64 MiB.
  - `inbox.files[].model`: The saved model that has this very file.
- Refused with `NEWER_PART`, `BAD_EXTENSION`, `UNKNOWN_MOTION`

```http
GET http://127.0.0.1:47831/studio-api/v1/projects/harbour/settings?motion=own-0a1b2c3d
Authorization: Bearer <read.key>
```

```json
{
  "project": "harbour",
  "revision": 11,
  "agents": "edit",
  "note": "Second pass on the sword",
  "levels": {"clang":0.8},
  "skillPresets": {},
  "shaderPresets": {},
  "placedEffects": {"5f0c2a71":{"effect":"fireball","item":"keeper","clip":"HBR_H1","frame":20,"offset":[0,0,0],"scale":0.5}},
  "placedSounds": {"91b3e0d4":{"sound":"slot:clang","item":"keeper","clip":"HBR_H1","frame":24,"level":1}},
  "effects": {"eteru-heavy-slash":{"rate":0.5}},
  "motions": [{"item":"figure","id":"own-0a1b2c3d","name":"A nod","kind":"text"}],
  "motion": {"id":"own-0a1b2c3d","name":"A nod","text":{"pose":{"head":[14,0,0]}}},
  "inbox": {"folder":"<AAA_HOME>/projects/harbour/inbox","files":[{"name":"crate.glb","bytes":48213}]}
}
```

## changes.make

Changes single things of the project, as one new revision of the working document. They are put on the newest document, so what the user saved in the meantime stays. All of them are made, or none. A model from the inbox is always private: only the user marks it "redistributable". So is a motion file, which goes on the project's shelf of motions.

- `POST /studio-api/v1/projects/{project}/changes`, with the key `agent`
- On a hosted Studio: `POST /api/v1/projects/{project}/changes`
- An agent: edit
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out
- Send `{ changes: ({ change: "level", sound: string, level: number | null } | { change: "name", model: id, name: string } | { change: "skill-preset", name: string, value: SkillPreset | null } | { change: "shader-preset", name: string, value: ShaderPreset | null } | { change: "note", text: string, passage?: string } | { change: "model", file: string, name: string, author: string, source: string, licence: string, replace?: id } | { change: "placed-effect", placed?: string, remove?: true, effect?: string, item?: string, clip?: string | null, frame?: integer, anchor?: "socket" | "pos" | "clip" | null, bone?: string | null, offset?: [number, number, number], scale?: number } | { change: "placed-sound", sound?: string, item?: string, clip?: string, frame?: integer, level?: number, variant?: integer, placed?: string, remove?: true } | { change: "effect", effect: string, settings: { colors?: [string | null, string | null, string | null] | null, scale?: number | null, density?: number | null, turbulence?: number | null, rate?: number | null, seed?: integer | null } | null } | { change: "given", item: string, motion?: string, set?: string, text?: { pose?: MotionPose, sway?: number, sword?: "left" | "right", keys?: { t: number, pose: MotionPose, hit?: true }[], loop?: true, goes?: [number, number], gait?: MotionGait, stand?: { pose: MotionPose, sway?: number }, start?: MotionGait, stop?: MotionGait, turn?: number }, name?: string, reference?: string, rights?: { author: string, source: string, licence: string }, remove?: true })[], try?: boolean }`
  - `changes`: Made together, in this order, or not at all.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `AGENTS_LOOK_ONLY`, `HAS_BY_ITSELF`, `KEY_CONFLICT`, `NEWER_PART`, `NO_SUCH_PASSAGE`, `EXTENSION_LIMIT`, `BAD_EXTENSION`, `EXTERNAL_URI`, `INVALID_GLB`, `NO_MOTIONS`, `NO_SUCH_FRAME`, `NOT_A_MOTION`, `NOT_GIVEN`, `NOT_IN_INBOX`, `NOT_PLACED`, `TOO_MANY_PLACED`, `UNKNOWN_EFFECT`, `UNKNOWN_ITEM`, `UNKNOWN_MODEL`, `UNKNOWN_MOTION`, `UNKNOWN_PICTURE`, `UNKNOWN_PRESET`, `UNKNOWN_SET`, `UNKNOWN_SOUND`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/changes
Authorization: Bearer <agent.key>
Idempotency-Key: changes-make-1
X-Studio-By: my-program
Content-Type: application/json

{"changes":[{"change":"level","sound":"slot:clang","level":0.6}]}
```

```json
{
  "project": "harbour",
  "revision": 12,
  "saved": true,
  "changes": [{"change":"level","id":"clang","name":"Hook strikes (clang)","how":"changed","from":0.8,"to":0.6}]
}
```

## changes.undo

Undoes what an agent changed with one revision, as a new revision. Only what is still as that revision left it is put back. What the user undid, only the user brings again.

- `POST /studio-api/v1/projects/{project}/changes/undo`, with the key `agent`
- On a hosted Studio: `POST /api/v1/projects/{project}/changes/undo`
- An agent: edit
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out
- Send `{ revision: integer, try?: boolean }`
  - `revision`: The revision the changes made.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `AGENTS_LOOK_ONLY`, `ALREADY_UNDONE`, `CHANGED_SINCE`, `KEY_CONFLICT`, `NOT_A_CHANGE`, `UNKNOWN_MODEL`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/changes/undo
Authorization: Bearer <agent.key>
Idempotency-Key: changes-undo-1
X-Studio-By: my-program
Content-Type: application/json

{"revision":12}
```

```json
{
  "project": "harbour",
  "revision": 13,
  "saved": true,
  "changes": [{"change":"level","id":"clang","name":"Hook strikes (clang)","how":"changed","from":0.6,"to":0.8}],
  "left": []
}
```

## projects.add

Makes a new, empty project beside this one. It starts closed to agents, as every project: the user opens it.

- `POST /studio-api/v1/projects/{project}/projects`, with the key `agent`
- On a hosted Studio: `POST /api/v1/projects/{project}/projects`
- An agent: edit
- Header `X-Studio-By` (may be left out): who writes, percent-encoded, at most 80 characters; "agent" when left out
- Send `{ name: string }`
- Get `{ id: string, name: string }`
- Refused with `AGENTS_LOOK_ONLY`, `KEY_CONFLICT`, `NAME_TAKEN`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/projects
Authorization: Bearer <agent.key>
Idempotency-Key: projects-add-1
X-Studio-By: my-program
Content-Type: application/json

{"name":"My other game"}
```

```json
{"id":"local-2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11","name":"My other game"}
```

## agents.may

Whether agents may change this project, and their last ten sets of changes. With "may" the user says it anew.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ action: "agents", may?: "look" | "edit" }`
  - `may`: Left out: only read it.
- Get `{ may: "look" | "edit", tools: boolean, changes: ({ revision: integer, at: integer, by: string | null, changes: Change[], undo: boolean, undone: boolean })[] }`
  - `tools`: Agents' tools reach this store; false on a server that knows no people.
  - `changes[].at`: Milliseconds since 1970.
  - `changes[].undo`: Something of it can still be put back.
- Refused with `NEWER_PART`, `BAD_EXTENSION`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"agents","may":"edit"}
```

```json
{
  "may": "edit",
  "tools": true,
  "changes": [
    {
      "revision": 12,
      "at": 1798000000000,
      "by": "my-program",
      "changes": [{"change":"level","id":"clang","name":"Hook strikes (clang)","how":"changed","from":0.8,"to":0.6}],
      "undo": true,
      "undone": false
    }
  ]
}
```

## agents.undo

The user undoes what an agent changed with one revision, or what undoing one put back.

- `POST /studio-api/v1/projects/{project}/editor`, with the key `owner`
- On the Studio's own server: `POST /__studio/projects/{project}/editor`
- An agent: never
- Header `X-Studio-By`: optional author label for history, percent-encoded, at most 80 characters. It grants no permissions
- Send `{ revision: integer, try?: boolean, action: "undo" }`
  - `revision`: The revision the changes made.
  - `try`: true: say what it would do, and save nothing.
- Get `Changed`
- Refused with `ALREADY_UNDONE`, `CHANGED_SINCE`, `NOT_A_CHANGE`, `UNKNOWN_MODEL`

```http
POST http://127.0.0.1:47831/studio-api/v1/projects/harbour/editor
Authorization: Bearer <owner.key>
Content-Type: application/json

{"action":"undo","revision":12}
```

```json
{
  "project": "harbour",
  "revision": 13,
  "saved": true,
  "changes": [{"change":"level","id":"clang","name":"Hook strikes (clang)","how":"changed","from":0.6,"to":0.8}],
  "left": []
}
```

## Shapes

- **Change**: One thing that was changed. `{ change: "level" | "name" | "skill-preset" | "shader-preset" | "note" | "model" | "placed-effect" | "placed-sound" | "effect" | "given" | "asset-name" | "asset" | "part" | "meant" | "motion-edit", id: string, name?: string, where?: { effect?: string, sound?: string, item: string, itemName?: string, clip?: string, frame?: integer }, how: "added" | "changed" | "removed", from?: string | number, to?: string | number }`
  - `id`: The sound's level, the model, the name of the preset, the id of the placed effect or sound, of the mark, or the effect; a motion given, as "`<item>` `<motion>`", or the item alone for how far its arms hang from the body; the asset; the part of a tool; "note" for the project's note.
  - `where`: Of a placed effect or sound: its id in the library, the item it is on, its clip, and the frame it begins at. Of a mark: the item, the clip and the worst frame. Of a motion given: the item.
  - `from`: What it was: a level, a name, a version, or the words of the note.
- **Changed**: What single changes did to the working document. `{ project: string, revision: integer, saved: boolean, changes: Change[], left?: Change[], unread?: { model: string, says: string }[] }`
  - `revision`: The revision the document has now.
  - `saved`: false for a try, and when everything was so already.
  - `left`: Of an undoing: what was not put back, because it was changed again since.
  - `unread`: What the Studio cannot read in a model that came with this call. It is saved all the same, and this is said only here.
  - `unread[].model`: Its name.
- **EffectSettings**: The colours and numbers an effect has in this project, where they differ from how it was made. `{ colors?: string[], scale?: number, density?: number, turbulence?: number, rate?: number, seed?: integer }`
  - `colors`: Its three colours.
- **MotionArm**: Where a wrist is, seen from "from", and which way the elbow, the fingers and the palm point. `{ at: [number, number, number], from?: "floor" | "hips" | "chest" | "shoulder" | "head" | "leftKnee" | "rightKnee" | "otherHand", rest?: "head" | "trunk" | "leg" | "arm" | "hand" | "floor", elbow?: [number, number, number], fingers?: [number, number, number], palm?: [number, number, number], wrist?: { roll: number, bend: [number, number] }, curl?: number, shape?: "point" | "two" | "thumb" | "spread" | "grip", lift?: [number, number], behind?: true | "near" }`
- **MotionGait**: A way of going: one cycle of two steps, which goes on and on. `{ frames: integer, speed: number, stance: number, front: number, wide: number, strike: number, off: number, lift: number, bob: number, low: number, mid: number, sway: number, yaw: number, list: number, lean: number, chest: number, twist: number, swing: number, run?: true, nod?: number, back?: true, hang?: true, surge?: number, aside?: "left" | "right", bent?: number, loose?: number, hands?: { roll: number, bend: [number, number] } }`
- **MotionLeg**: Where a foot stands ("toe"), or where it is in the air ("ankle"). `{ toe?: [number, number], ankle?: [number, number, number], lies?: true, yaw?: number, pitch?: number, tip?: number, toes?: number, knee?: [number, number, number] }`
- **MotionPose**: A pose: "L" and "R" are the arms, "l" and "r" the legs, metres and degrees. What is left out is as in standing. `{ hips?: [number, number, number], pelvis?: [number, number, number], chest?: [number, number, number], head?: [number, number, number], L?: MotionArm, R?: MotionArm, l?: MotionLeg, r?: MotionLeg, sits?: true, down?: true, wall?: true }`
- **PlacedEffect**: An effect of the library on an item of the project. `{ effect: string, item: string, clip?: string, frame: integer, rated?: true, anchor?: "clip" | "pos" | "tip" | "hilt" | "socket", bone?: string, offset: number[], scale: number }`
  - `effect`: An id of "effects".
  - `item`: The item it stands on: an id of "items", "model:`<id>`" or "avatar:`<id>`".
  - `clip`: The one clip it plays on; without it, every clip of the item.
  - `frame`: The frame of the clip it begins at, at the clip's own rate.
  - `rated`: On a clip of a saved model: the frame is counted at the rate of its file. Without it, at 30 frames a second, as the Studio once did.
  - `anchor`: Where: "clip" goes with the move, "pos" is where the item stands, "socket" is a bone; "tip" and "hilt" are the blade of the fight. Without it, the best place the item has.
  - `bone`: The bone of "socket", or the one something is thrown from.
  - `offset`: Metres from there: x, y (up), z.
  - `scale`: 1 is as made.
- **PlacedSound**: A sound of the project on a frame of a clip. `{ sound: string, variant?: integer, item: string, clip: string, frame: integer, rated?: true, level: number }`
  - `sound`: An id of "sounds".
  - `variant`: Which of its takes, from 0; without it, the first.
  - `item`: The item the clip is of: an id of "items", "model:`<id>`" or "avatar:`<id>`".
  - `clip`: The clip it is heard on.
  - `frame`: The frame of the clip it begins at, at the clip's own rate.
  - `rated`: As of a placed effect.
  - `level`: 1 is as loud as the library plays it.
- **ShaderPreset**: Held values by the key of a material, then by the name of its uniform. `{ <string>: { <string>: number | string | number[] } }`
- **SkillPreset**: The look of one move: its speed, its layers and its colours. `{ schema: "vesper-skill-preset", version: 1, source: string, seed: integer, ramp: [number, number][], layers: { <string>: { on: boolean, gain?: number } }, blade?: { <string>: number | [number, number, number] }, uniforms?: { <string>: number | string | number[] } }`
  - `source`: The effect it is for: "game:`<character>`:`<move>`", as a saved preset has it.
  - `seed`: The same number gives the same picture.
  - `ramp`: The speed over the move as points [t, rate]: t from 0 to 1, rate 1 is as made. [[0, 1], [1, 1]] changes nothing.
  - `layers`: The layers that are on; "gain" is for the shake of the camera.
  - `blade`: Values of the shader the project tunes: a number or [r, g, b].
  - `uniforms`: Held values by "`<material>`|`<uniform>`".

A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
