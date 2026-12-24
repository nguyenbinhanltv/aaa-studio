# Agents: add a model, make a project

Both need a project that is open to agents ([start](../agents.md)).

## Add a model from a file

A GLB or VRM with everything inside it, at most 90 MB.

1. `read_settings` names the project's inbox folder. Copy the file there.
2. `add_model` with the file's name, the model's name, and who made it (`author`), where it came from (`source`: a page, a path or a sentence) and its `licence`.
3. Give the user the link in the answer; it opens the model.

- **Never guess a licence.** Write each of the three as you were told or as the file says. When you do not know, write "not stated" and tell the user.
- The model is always **Only here** (`private`), and only the user changes that.
- With `replace` the file becomes the next version of a model that is there.

## Make a project

`make_project` with a name no project has yet. It answers with the id and the link.

To see that it opens, with a running Studio: `node tools/studio/look.mjs '?project=<id>' --out work/project.png`. An empty project opens in **Character**, and its stage says where a model comes from.

It starts closed to agents: the user opens it before you can change anything in it.
