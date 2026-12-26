# Agents: put a sound on a frame

A sound of the project's library on a frame of a clip. The Studio plays it each time the clip gets there, and a film of the clip has it. The project has to be open to agents ([start](../agents.md)). How loud a sound is everywhere is another thing: [levels](settings.md).

## With the tools

1. `find` with a word such as `clang` gives the sounds, and `describe_item` the clip with `hits`, the frames blows land on.
2. `place_sound` with the sound, the item, the clip and the frame it begins at. It is saved with the project, so an open Studio has it at once. The answer has the link to that frame.
3. Tell the user what you put where, and ask them to listen: **you cannot hear it.** `take_video` with `sound` gives them a film to play ([film](film.md)).

- To move one, make it louder or take it out, give `place_sound` its id as `placed`; `read_settings` lists them under `sounds`. What you leave out stays, but on another clip it begins at the first frame unless you give one.
- A blow is heard when it lands: put the sound of a hit on a frame of `hits`, and a swing a few frames before.
- `level` counts for this one place only: 1 is as the library plays it. Give it when the user asked for louder or softer.
- `variant` is another take of the same sound, from 0. Only the Studio shows how many a sound has: leave it out unless the user names one.
- At most 24 sounds lie on one clip.
- Only a project with sounds of its own has any to place; `studio_start` counts them. One made in the Studio has none.
- Sounds that belong to a move are in its code and stay; `place_sound` adds beside them. Listen for a doubled hit.
