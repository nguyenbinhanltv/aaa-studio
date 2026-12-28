# Agents: look things up

Characters, clips, frames, effects and sounds, and a link for the user. Nothing here needs a running Studio. [Start](../agents.md)

## With the tools

- `find` looks for a word of a name, in English or Vietnamese: the quickest way to one thing.
- `list_contents` gives a whole list: `items`, `effects`, `sounds` and more.
- `describe_item` gives an item's clips with frame rate, length and the frames its blows land on; of an item with many clips first their groups. Name a `group` for its clips, or the `clip` for all about that one: its name, or what people call it, such as "H1".
- `read_settings` shows what the project has changed, and `project_history` who saved when. Both know what was saved, not what the user still has unsaved in an open window. `window_state` names that under `unsaved` when the window is open to you; a dot on **Project** marks it there, and only the user saves it, with **Ctrl+S**.

Use the ids they give; do not guess one. `skill:<name>` is a reference video of a move, not a model. Of a private model only the id and the name are told.

Several sounds can fit what the user said (one hook that swings, one that strikes): choose by the name, and ask when it does not decide. A sound's `level` is the key of its volume; one without it has no volume of its own.

## Without the tools

The project's id stands in the address the user has open. A package keeps the same lists in a file, except for the models the user added; the effects and the grey figure (`figure`, a plain person to try motions on) are the same in every project. The clips as item, name, label, frame rate and seconds, then the effects, then the sounds:

```bash
node -e 'for (const f of ["projects/harbour/catalog/contents.json", "apps/api/library.json"]) for (const i of JSON.parse(fs.readFileSync(f)).items) for (const c of i.clips) console.log([i.id, c.name, c.label, c.fps, c.seconds].join(" | "))'
node -e 'for (const e of JSON.parse(fs.readFileSync("apps/api/library.json")).effects) console.log([e.id, e.name, e.group, e.seconds, e.placeable ? "can be placed" : "-"].join(" | "))'
node -e 'for (const s of JSON.parse(fs.readFileSync("projects/harbour/catalog/contents.json")).sounds) console.log([s.id, s.name, s.level ?? "-"].join(" | "))'
```

Each prints a long list: add `| grep -i <word>`.

A project made in the Studio has no such file. Its page gives the items, the grey figure only once it is on the stage, and with an `item` in the address the clips of that one, with frame rate and seconds:

```bash
node tools/studio/look.mjs '?project=harbour&item=keeper' --run 'return { items: [...new Set([...document.querySelectorAll("[data-item]")].map((e) => e.dataset.item))], clips: studio.timeline.list().map((c) => [c.name, c.fps, c.dur]) }'
```

## A link for the user

`describe_item` and `list_notes` give it ready. By hand it is `/?project=harbour&ws=animation&item=keeper&clip=idle&t=0.5` behind the Studio's address:

- `ws` is the workspace: `character`, `animation`, `vfx`, `library`.
- `t` is in seconds: the frame divided by the clip's frame rate. A move has `fx=raise&step=30` instead of clip and time.
- `shot=back` looks from behind (`full`, `portrait`), `arena=neutral-grid:dark` puts it on dark ground.
- `mode=clay` shows the form alone, in one matt colour without textures; `mode=wire` shows the triangles, `mode=weight&bone=Head` what one bone pulls. Leave it out for the model's own look.
- `row=shader:<material>|<uniform>` or `row=rig:<mesh>|<blendshape>` goes to one setting: its tab is open and its row marked. Take the place from a link or a note of the user's; do not make one up.

All parameters are in the [guide](../guide.md#deep-links), a very long page: read only that heading.
