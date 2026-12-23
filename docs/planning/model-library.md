# Model library: pictures, versions, rights

**Status: approved by the user on 2026-12-23, with the three proposals below. M1 to M4 are built; M5 waits for P10.** This is milestone P7 of the [roadmap](../roadmap.md): "thumbnails, dependency editing, rights controls and a browsable revision history".

The library is the **Assets** window: the models a project saved, its packaged models, clips and sounds. It works, but every model looks the same in it, an old file cannot be brought back, and nobody can see what a model may be used for.

## What is there today

Read in the code and in this Mac's store on 2026-12-23.

| | Today | Where |
|---|---|---|
| 1 | **A card showed an icon, not the model** (M1 changed this). The Character screen does have pictures, but it photographs a model only after it stood on the stage, and keeps the picture in that one browser. The project page, another browser and the server have none | `apps/studio/project/panel.ts`, `apps/studio/characters/pictures.ts` |
| 2 | **Every file ever saved is still kept, and the window did not say so** (M2 changed this). **Replace the file** makes version 2 and version 1 stays in the store. The only way back was a backup, and only a reset makes one | `apps/api/catalog.ts` (`loadRevision`), `apps/api/editor.ts` |
| 3 | **Delete kept the file forever** (M2 changed this). The model left the list; its bytes stayed, and nothing could remove them | no code deleted a version or a file |
| 4 | **Rights were stored and never shown** (M3 changed this). Each version has a scope (private, test only, may be redistributed) and a proof. The Studio always wrote "private" and "Local workspace only" | table `rights` |
| 5 | **Publishing refused a private file, but took one that is for testing only** (M3 changed this). Every file of a package was checked; "test only" passed the check | `apps/api/catalog.ts` (`readClosure`, `RIGHTS_DENIED`) |
| 6 | **A VRM says what is allowed in the file itself** (author, licence address, redistribution, commercial use, modification, credit), and nothing read it (M3 reads the maker, the licence and redistribution). A GLB says nothing | the VRM 1.0 `meta` block |
| 7 | **Characters finished in the workshop are not in Assets.** They have versions of their own, with a picker, in other tables | `apps/api/avatars.ts` (`avatar_versions`, `avatar_current`) |
| 8 | **Links between versions work and are empty.** A version can name the versions it needs, and publishing follows them. No screen shows or sets one; this Mac's store has none | table `dependencies` |

So most of the store is ready. What is missing is mostly the window.

## What the user gets

- **A picture on every card**, the same on the project page, in every browser and on the server.
- **A Versions list** for each model: picture, date, size, triangles. Look at an old one in 3D, go back to it, compare two.
- **A Rights card**: who made it, under which licence, and one of three answers in plain words: **Only here** · **For testing** · **May be shared**.
- **One list for all models**, those from files and those finished in the workshop.

## Rounds

Each round is one pull request with its own tests, and is useful alone.

| Round | Contents | Done when |
|---|---|---|
| **M1 · Pictures** · done | The Studio draws a model once, whole body, turned a little, on nothing, so the card's ground shows in both themes, and stores the picture beside the project's files under the model file's own SHA-256. It draws the missing ones, one after another, while this window is open in the Studio: after a model is added or its file replaced, and for the models already there. The packaged models have theirs too. The project page only shows pictures. A picture is derived: it is no version, a lost one is drawn again, and backups leave it out | Every saved and packaged model has a picture on the project page of a fresh browser; a replaced file gets its own; a file nothing can be drawn from keeps its icon |
| **M2 · Versions** · done | The chosen model's versions, newest first, each with its picture and date, the one in use marked. Choosing an older one shows its picture, puts its size, triangles, bones and clips beside those of the one in use, and offers **View in 3D** and **Use this version**. Going back adds no file: the project points at the older version, as the workshop's characters do. Deleted models stand in **Removed** with **Put back** and **Delete for good** (proposal 1) | Replace a file twice, go back to the first, reload: the first is on the stage and all three are listed. Two windows doing it at once are asked, as for any other clash. Deleted for good, its files are gone from the disk, except one another model has too |
| **M3 · Rights** · done | The Rights card. A VRM's own terms fill it in when the file is added; for a GLB the user writes author, source and licence. A change is a new version of the record with the same file, so the list shows when it changed and from what. **May be shared** needs an author and a licence, and is refused when the file itself forbids redistribution. Publishing refuses a package that holds anything not marked **May be shared**; today only a private file stops it. The connector's own test package keeps its way | The rules hold in the API, not only in the window; a real package with a "for testing" file in it is refused; a model with no answer stays **Only here** |
| **M4 · One list** · done | Finished characters stand in Assets beside the saved models, with the same card, picture, versions and rights; the workshop stays the place to change them. A filter by rights. For each model, what in the project uses it: the saved view, notes, presets | A character finished in the workshop shows in Assets with the version in use; deleting a model names what would lose it |
| **M5 · Goes with** | Link a model to what it needs: a clip file, a weapon, an outfit. Shown both ways, set by hand, checked for circles by the store as today. Publishing takes them along | A linked weapon travels with its character in a test package |

M1 to M4 are what the user meets every day. M5 serves publishing to Tu Tiên (P10) and waits until that starts.

## Decided by the user (2026-12-23)

1. **Delete for good.** Today nothing is ever removed. **Delete** keeps meaning "off the list, can be put back", and **Removed** gets **Delete for good**, which asks first, names the size, and frees the file when no other version uses it. A project's backups that need the file block it.
2. **What a new model may be used for.** Always **Only here** until someone changes it, also when its VRM allows sharing.
3. **M5** is built with P10, not now.

## Rules that hold

- Private models stay out of Git and off the public site, whatever their Rights card says. The card is a record and a check on publishing; it is not legal advice.
- Versions are never changed in place. Where the store needs a new table, it gets a numbered migration ([rules](../architecture/local.md)); an older Studio is not asked to read it.
- No paid service is called. Pictures are drawn on the user's own machine.
- Every word in English and Vietnamese, both themes, keyboard and screen reader as in the rest of the window ([studio-ui](../../.agents/skills/studio-ui/SKILL.md)).

## Risks

- **Drawing on the project page.** That page loads no 3D code. M1 therefore draws only inside the Studio; a model added on the project page has its icon until this window opens in the Studio once.
- **Large files.** A 22 MiB model takes a moment to read. Pictures are drawn one at a time, after the save, and never hold it up.
- **Two kinds of versions.** M4 shows both tables in one list and does not merge them: moving the workshop's versions would touch every character for no gain the user sees.

## Left out

A shared online library, ratings, tags by AI, automatic licence detection for GLB files, and a new file format. None of them is needed for the four results above.
