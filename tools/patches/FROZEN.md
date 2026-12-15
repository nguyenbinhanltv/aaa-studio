# Patch scripts are frozen (since 2026-12-16)

Until 2026-12-16, every change to a shared file went through a re-runnable script in this folder:
an exact text swap with a backup in `work/kit/backup-*/` and a `--remove` to take it out. The project
now has local git, and the user approved (2026-12-16) freezing these scripts so the big files can be
split and tidied.

- **Frozen at git tag `patches-frozen`.** Every script that was installed then is part of the code
  from that tag on. To see or undo what one did, use git: `git log -S "<its marker>" -- src/`,
  `git show <commit>`, `git revert <commit>`.
- **Do not run `--remove` or re-run these scripts on files changed after the tag.** Their anchors
  are exact text; once code moves between files they report "expected one … found 0" and stop
  (they never write half a change), or, worse, a marker may now live in another file.
- **The scripts and their backups stay** as a record of what each round changed and why: the
  docstring at the top of each one is its write-up.
- **New changes:** edit the files directly and commit each change on its own, with the reason in
  the commit message. Commit only your own files: other agents may be editing this folder.
- Installers that copy whole assets (`wire-qxp*.py` and similar) still work as before: they compare
  md5 and copy files, and do not depend on code anchors.
